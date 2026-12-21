#!/usr/bin/env python3
"""Writes src/PackRat/Page/data.js, the names, icons, sizes and categories the Inventories and Items tabs show.

It reads a folder made by the Data Dump mod. Make the dump with only Data Dump turned on: a dump made with other mods
loaded carries their changes (Stacking's stack sizes, for one) into data.js. Run it again after every game update.

Run: python3 -I tools/gen_data.py <data-dump folder> src/PackRat/Page/data.js

Where each value comes from:
  items    Config_Item, in file order: ID, name and Chinese name (ItemName through lang-en.json and lang-zh.json),
           Size, weight, Category, SubCategory, WebIcon and StackLimit.
  cats     The text keys ConstantText_Text_ItemType<N>, one for each item category.
  subs     Config_ItemSubCategory, named by the text keys ItemSubCategory_Name_<ID>.
  bags     Config_Bag, in file order: ID, Name, Size and Burden. The rest comes from the Config_Furniture rows whose
           BagId is the bag: their ids and names (the first six, and how many there are), the first ICON that is set, and
           BagAcceptCategory, the one item category the bag takes (0 when it takes any).
"""
import json
import pathlib
import re
import sys
import unicodedata

RES = "../../Res/"

# How many furniture names a bag keeps. The page shows four and counts the rest.
PIECES_KEPT = 6

# No table ties the Sedan's inventory (bag 4) to a picture. This is the one its driving talents use
# (Config_Talent 10061 to 10063).
FIXED_ICONS = {4: "Vehicle/UI_Item_Icon_Vehicle_M_600100101.png"}

# The same groups as Categories.Of in Core/Inventories.cs and categoryOf in tab.js. The page works the group out
# again when it loads, so this only keeps the file easy to read.
VEHICLES = {3, 4, 1022, 1023, 115003}
KITTEN_BACKPACK = 1070

# The Veteran's backpack (12, and 13 to 15 as it grows) and the Kitten's share the game's name "Backpack" with the
# Wage Slave's, and the tab groups backpacks by name. They take their owner's name (Config_Player 1004 and 1005).
OWNERS = {12: 1004, 13: 1004, 14: 1004, 15: 1004, KITTEN_BACKPACK: 1005}

HEADER = ("// Names, icons, categories and groups of the game's inventories and items (game build {build}). "
          "Made by tools/gen_data.py. Items: [id, en, zh, w, h, grams, category, subcategory, icon, stack].\n"
          "// text-rules: the game's names, copied from its tables. With a translation pack, ShownNames sends the pack's.")


def main():
    if len(sys.argv) != 3:
        sys.exit("Run: python3 -I tools/gen_data.py <data-dump folder> src/PackRat/Page/data.js")

    folder = pathlib.Path(sys.argv[1])
    game_build = load(folder, "manifest.json")["gameVersion"]
    data = json.dumps(build(folder), ensure_ascii=False, separators=(",", ":"))

    with open(sys.argv[2], "w", encoding="utf-8", newline="\n") as out:
        out.write(HEADER.format(build=game_build) + "\n")
        out.write("window.__slpackratData=" + data + ";\n")


def build(folder):
    text = (load(folder, "lang-en.json"), load(folder, "lang-zh.json"))
    furniture = furniture_by_bag(rows(folder, "Config_Furniture"))
    bags = [bag(row, furniture.get(row["ID"], []), text) for row in rows(folder, "Config_Bag")]
    cats = categories(text)
    subs = subcategories(rows(folder, "Config_ItemSubCategory"), text)
    items = [item(row, text) for row in rows(folder, "Config_Item")]

    check_every_category_named(items, cats, subs)

    return {"bags": bags, "cats": cats, "subs": subs, "items": items}


def bag(row, used_by, text):
    size = row.get("Size") or [0, 0]

    return {
        "id": row["ID"],
        "grp": group(row["ID"]),
        "name": owned(text, row["ID"]) or name(text, row["Name"], row.get("Name_Local")),
        "w": size[0],
        "h": size[1],
        "burden": row.get("Burden", 0),
        "icon": FIXED_ICONS.get(row["ID"]) or next((icon(p["ICON"]) for p in used_by if p.get("ICON")), ""),
        "pieces": [dict(id=p["ID"], **name(text, p["Name"], p.get("Name_Local"))) for p in used_by[:PIECES_KEPT]],
        "npieces": len(used_by),
        "accept": next((p["BagAcceptCategory"] for p in used_by if p.get("BagAcceptCategory")), 0),
    }


def item(row, text):
    names = name(text, row["ItemName"], row.get("ItemName_Local"))
    size = row.get("Size") or [0, 0]

    return [row["ID"], names["en"], names["zh"], size[0], size[1], row["weight"], row["Category"], row["SubCategory"],
            icon(row.get("WebIcon") or ""), row["StackLimit"]]


def categories(text):
    numbered = (re.fullmatch(r"ConstantText_Text_ItemType(\d+)", key) for key in text[0])

    return {str(n): name(text, key, "") for n, key in sorted((int(m.group(1)), m.group(0)) for m in numbered if m)}


def subcategories(table, text):
    return {str(row["ID"]): name(text, "ItemSubCategory_Name_%d" % row["ID"], row["Name_Local"], row["Name"])
            for row in sorted(table, key=lambda r: r["ID"])}


def furniture_by_bag(table):
    pieces = {}

    for row in table:
        if row.get("BagId"):
            pieces.setdefault(row["BagId"], []).append(row)

    return pieces


def check_every_category_named(items, cats, subs):
    """Stops before writing a file whose page would show a number where a category name belongs."""
    unnamed_cats = sorted({it[6] for it in items if str(it[6]) not in cats})
    unnamed_subs = sorted({it[7] for it in items if str(it[7]) not in subs})

    if unnamed_cats:
        sys.exit("No text key ConstantText_Text_ItemType<N> for item categories " + ", ".join(map(str, unnamed_cats)))

    if unnamed_subs:
        sys.exit("No Config_ItemSubCategory row for subcategories " + ", ".join(map(str, unnamed_subs)))


def name(text, key, chinese, english=None):
    """The key's text in both languages. A key with no text falls back to the row's Chinese copy, as in game."""
    en, zh = text

    return {"en": clean(en.get(key) or english or chinese or key), "zh": clean(zh.get(key) or chinese or key)}


def owned(text, bag_id):
    """"Veteran's Backpack" for a backpack in OWNERS, from the owner's name with the game's "Player - " in front dropped."""
    if bag_id not in OWNERS:
        return None

    owner = name(text, "Player_Name_%d" % OWNERS[bag_id], "")
    en = owner["en"].split(" - ")[-1]
    zh = owner["zh"].split("-")[-1]

    return {"en": en + "'s Backpack", "zh": zh + "背包"}


# Curly quotes become the corner quotes the mod uses in Chinese, and straight ones elsewhere.
QUOTES = str.maketrans({"\u201c": "\u300c", "\u201d": "\u300d", "\u2018": "'", "\u2019": "'"})


def clean(words):
    """Drops the zero width spaces some Chinese names carry, spaces at either end, and curly quotes."""
    return "".join(ch for ch in words if unicodedata.category(ch) != "Cf").strip().translate(QUOTES)


def icon(path):
    """The icon's path under WebUI/Res, which is how the page finds it."""
    return path[len(RES):] if path.startswith(RES) else path


def group(bag_id):
    if bag_id in VEHICLES:
        return "vehicle"

    return "bag" if bag_id < 1000 or bag_id == KITTEN_BACKPACK else "storage"


def rows(folder, table):
    with (folder / (table + ".jsonl")).open(encoding="utf-8") as lines:
        return [json.loads(line) for line in lines if line.strip()]


def load(folder, file_name):
    with (folder / file_name).open(encoding="utf-8") as f:
        return json.load(f)


if __name__ == "__main__":
    main()
