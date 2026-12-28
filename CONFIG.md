# Pack Rat settings

Settings live in `BepInEx\config\com.dev.survivallog.packrat.cfg`, created the first time the game starts with the mod. Change them in game on the Mod Manager's Mods screen, or edit the file while the game is closed. In a game, changes apply right away. Outside a game, they apply when you load a save. `UninstallPrep` is different, it always waits until you load a save. Delete the file to get the defaults back.

## Weight

| Setting | Default | What it does |
| --- | --- | --- |
| `CarryWeight` | `1` | How many times more weight every bag, storage piece and vehicle can hold. From 0.1 to 1000. |
| `ItemWeight` | `1` | How many times heavier every item is. 0.5 makes everything half as heavy. From 0.1 to 3. |
| `Overweight` | `Default` | What happens when you carry close to your weight limit. `Default`, `Custom` or `Hard limit`. |
| `SlowFrom` | `80` | With `Overweight` set to `Custom`: the slowdown starts at this percent of your weight limit. From 10 to 100. |
| `SlowBy` | `40` | With `Overweight` set to `Custom`: how much slower you move once the slowdown starts, in percent. From 0 to 90. |

`CarryWeight` at `1` is the game's carry weight. A value below 1 makes everything hold less. Anything that has no weight limit in the game still has none. Talents that raise your carry weight still add on top. A weight limit set for one bag on the Inventories tab replaces `CarryWeight` for that bag.

Very large `CarryWeight` values are capped, because the game can't store a bigger weight limit. At 1000x the backpack gets the full 1000x, but the hiking pack, warehouse bag, shopping cart and car stop at the cap (about 833x, 801x, 556x and 208x).

`Overweight` choices:

- `Default`: the game's slowdown, starting at 80% of your limit.
- `Custom`: you set where the slowdown starts (`SlowFrom`) and how strong it is (`SlowBy`). On the Mods screen these two show only when `Custom` is picked, under advanced settings.
- `Hard limit`: no slowdown at all, but you can't pick up more once you reach the limit.

## Screens

| Setting | Default | What it does |
| --- | --- | --- |
| `ScrollBars` | `true` | A bag or storage too big for the screen gets a scrollbar, so the rest of the screen keeps its size. Turn it off and the whole screen shrinks until it fits instead. |

With `ScrollBars` off, a very big bag can get too small to use, since the rest of the screen shrinks with it. `ScrollBars` applies right away, even on a screen that is already open.

## Uninstall

| Setting | Default | What it does |
| --- | --- | --- |
| `UninstallPrep` | `false` | Turn it on before you remove Pack Rat. The next save you load gets the game's sizes and weights back. |

With `UninstallPrep` on, items that no longer fit in a smaller bag go into the shopping bags in the living room, or onto the floor if those are full. After a load at home, a message says Pack Rat is safe to remove. A load while you're out doesn't reach your storage at home, so the message tells you to go home and save there first. Save the game, quit, and delete the mod.

## The Inventories and Items tabs

With Mod Manager installed, Pack Rat adds two tabs to it. They save to their own files in `BepInEx\config`:

- **Inventories** saves to `PackRat.Inventories.json`: the size multiplier for all inventories, the multiplier, columns and rows of each category you changed, and the columns, rows and weight limit of each inventory you changed.
- **Items** saves to `PackRat.Items.json`: the size for all items (default, 1x1 or half size), and the sizes and weights set for categories and single items.

Every inventory is in one of six categories, by its size in the game:

| Category | What is in it |
| --- | --- |
| Bags | Every backpack you wear, at every level |
| Vehicles | The shopping cart, the car and the trunks and trailer of the other vehicles |
| Small storage | Storage up to 24 cells, such as small boxes, worktops and robot holds |
| Medium storage | Storage from 25 to 60 cells, such as most cupboards, fridges and racks |
| Large storage | Storage from 61 to 140 cells, such as big cupboards, freezers and large racks |
| Extra large storage | Storage over 140 cells, such as the biggest racks and display cabinets |

For each side of an inventory's grid, the first of these that is set wins: the inventory's own columns or rows, then its category's columns or rows, then its category's multiplier, then the multiplier for all inventories. Columns or rows left on auto follow the multiplier. Setting a category's size gives every inventory in it the same size, so every level of a category like Bags ends up the same size. A multiplier keeps the levels different.

Each tab has a reset button that puts everything on it back to the default. Deleting a file does the same. If a file can't be read, Pack Rat uses the defaults for it and says why in `BepInEx\LogOutput.log`. Each time a tab saves, the old file is kept next to the new one with `.bak` added to its name.

The `Weight` box under "All items" on the Items tab is the same setting as `ItemWeight`.
