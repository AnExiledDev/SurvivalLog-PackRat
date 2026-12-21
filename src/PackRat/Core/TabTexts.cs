using System.Collections.Generic;
using System.Linq;
using ExiledToolkit.Kit;
using ExiledToolkit.Web;

namespace PackRat.Core;

/// <summary>
/// Every line the Inventories and Items tabs show, in English and Chinese. The tabs get both languages, since Mod
/// Manager has its own language switch. Item, inventory and furniture names come from the game.
/// </summary>
public static class TabTexts
{
    public static readonly Phrase InventoriesTab = new("Inventories", "库存");
    public static readonly Phrase ItemsTab = new("Items", "物品");
    public static readonly Phrase Loading = new("Loading the game's inventories and items...", "正在读取游戏的库存和物品...");
    public static readonly Phrase NotSavedShort = new("Not saved.", "未保存。");
    public static readonly Phrase FooterNotSaved = new("not saved: {0}", "未保存：{0}");
    public static readonly Phrase FooterSaving = new("saving", "正在保存");
    public static readonly Phrase FooterSaved = new("Saved to <b>{0}</b>. In a game, changes apply right away.", "保存在 <b>{0}</b>。游戏中立即生效。");
    public static readonly Phrase ClickAgain = new("CLICK AGAIN TO RESET", "再点一次以重置");
    public static readonly Phrase NothingMatches = new("Nothing matches.", "没有匹配项。");
    public static readonly Phrase Default = new("Default", "默认");
    public static readonly Phrase Custom = new("Custom", "自定义");
    public static readonly Phrase Reset = new("Reset", "重置");
    public static readonly Phrase Columns = new("Columns", "列");
    public static readonly Phrase Rows = new("Rows", "行");
    public static readonly Phrase Weight = new("Weight", "重量");
    public static readonly Phrase Changed = new("Changed", "已改");

    /// <summary>The inventory categories, the same as the plugin's (see <see cref="Inventories"/>).</summary>
    public static readonly Phrase[] Categories =
    {
        new("Bags", "背包"),
        new("Vehicles", "载具"),
        new("Small storage", "小型储物"),
        new("Medium storage", "中型储物"),
        new("Large storage", "大型储物"),
        new("Extra large storage", "超大型储物"),
    };

    /// <summary>The sample loads the grid preview packs.</summary>
    public static readonly Phrase[] Loads =
    {
        new("Scavenging run", "一次普通搜刮"),
        new("Food run", "一次食物采购"),
        new("Furniture", "家具包裹"),
        new("Empty", "空"),
    };

    public static readonly Phrase NoInventories = new("No inventories found.", "没有找到库存。");
    public static readonly Phrase ResetAllInventories = new("RESET ALL INVENTORIES", "全部恢复默认");
    public static readonly Phrase SizeMultiplier = new("SIZE MULTIPLIER", "大小倍率");
    public static readonly Phrase AllInventories = new("All inventories", "全部库存");
    public static readonly Phrase OwnMultiplierHint = new("Each category below can have its own multiplier.", "下方每个类别都可以单独设置倍率。");
    public static readonly Phrase Preview = new("Preview", "预览");
    public static readonly Phrase Search = new("Search", "搜索");
    public static readonly Phrase All = new("All", "全部");
    public static readonly Phrase Storage = new("Storage", "储物");
    public static readonly Phrase ChangedMark = new("CHANGED", "已改");
    public static readonly Phrase NoLimit = new("No limit", "无上限");
    public static readonly Phrase NoLimitShort = new("no limit", "无上限");
    public static readonly Counted Levels = new(new("{0} level", "{0} 级"), new("{0} levels", "{0} 级"));
    public static readonly Counted Pieces = new(new("{0} piece", "{0} 种家具"), new("{0} pieces", "{0} 种家具"));
    public static readonly Phrase AndMore = new("{0} and {1} more", "{0} 以及另外 {1} 种");
    public static readonly Phrase Level = new("Level {0}", "等级 {0}");
    public static readonly Phrase CategorySize = new("Category size", "类别大小");
    public static readonly Phrase CategoryMultiplier = new("Category multiplier ({0}x)", "类别倍率（{0}x）");
    public static readonly Phrase AllMultiplier = new("All multiplier ({0}x)", "全部倍率（{0}x）");
    public static readonly Phrase UsedBy = new("Used by {0}", "用于：{0}");
    public static readonly Phrase Only = new("{0} only", "仅限{0}");
    public static readonly Phrase ThisInventory = new("This inventory", "此库存");
    public static readonly Phrase WeightLimit = new("Weight limit", "负重上限");
    public static readonly Phrase Source = new("Source", "来源");
    public static readonly Counted Cells = new(new("<b>{0}</b> cell", "<b>{0}</b> 格"), new("<b>{0}</b> cells", "<b>{0}</b> 格"));
    public static readonly Phrase AsDefault = new("(default)", "（默认）");
    public static readonly Phrase FitsAt1080 = new("Fits on a 1080p screen", "1080p 屏幕可完整显示");
    public static readonly Phrase ScrollsAt1080 = new("May need scrolling at 1080p", "1080p 下可能需要滚动");
    public static readonly Phrase Auto = new("auto", "自动");
    public static readonly Phrase Category = new("Category", "类别");
    public static readonly Counted InventoryCount = new(new("{0} inventory", "{0} 个库存"), new("{0} inventories", "{0} 个库存"));
    public static readonly Phrase Multiplier = new("Multiplier", "倍率");
    public static readonly Phrase GameSize = new("default {0}", "默认 {0}");
    public static readonly Phrase EmptyLoad = new("Empty.", "空。");
    public static readonly Counted DontFit = new(new("{0} of {1} items doesn't fit.", "{1} 件物品中有 {0} 件放不下。"), new("{0} of {1} items don't fit.", "{1} 件物品中有 {0} 件放不下。"));
    public static readonly Phrase InShoppingBags = new("In a game, they go into the shopping bags in the living room.", "游戏中会装进客厅的购物袋。");
    public static readonly Counted AllFit = new(new("{0} item fits.", "{0} 件物品放得下。"), new("All {0} items fit.", "{0} 件物品全部放得下。"));
    public static readonly Counted CellsFree = new(new("{0} cell free.", "剩余 {0} 格。"), new("{0} cells free.", "剩余 {0} 格。"));

    public static readonly Phrase ResetAllItems = new("RESET ALL ITEMS", "全部物品恢复默认");
    public static readonly Phrase AllOneByOne = new("All items 1x1", "所有物品1x1");
    public static readonly Phrase AllHalf = new("All items half size", "所有物品占格减半");
    public static readonly Phrase OverrideHint = new("Category and item settings below override these.", "下方的类别和物品设置会覆盖这两项。");
    public static readonly Phrase ItemWeight = new("Item weight", "物品重量");
    public static readonly Counted ItemSizes = new(new("Item sizes ({0} item)", "物品占格（共 {0} 件）"), new("Item sizes ({0} items)", "物品占格（共 {0} 件）"));
    public static readonly Phrase CategoryNumber = new("Category {0}", "类别 {0}");
    public static readonly Phrase Other = new("Other", "其他");
    public static readonly Phrase ShowMore = new("Show more ({0} left)", "显示更多（还有 {0} 件）");
    public static readonly Counted ItemCount = new(new("{0} item: {1}", "{0} 件：{1}"), new("{0} items: {1}", "{0} 件：{1}"));
    public static readonly Phrase CustomCount = new("{0} custom", "{0} 件自定义");
    public static readonly Phrase CategoryItemSize = new("Size for the whole category", "类别占格");
    public static readonly Phrase GroupItemSize = new("Size for the whole group", "分组占格");
    public static readonly Phrase SearchIn = new("Search {0}", "搜索{0}");
    public static readonly Phrase ClickAnItem = new("Click an item to change its size or weight.", "点击物品可修改它的占格或重量。");

    public static readonly Phrase ThisItem = new("This item", "此物品");
    public static readonly Phrase GameWeight = new("Default {0} kg", "默认 {0} kg");
    public static readonly Phrase GameWeightTimesAll = new("Default {0} kg (item weight multiplier applied)", "默认 {0} kg（已应用物品重量倍率）");
    public static readonly Phrase GameWeightTimesCategory = new("Default {0} kg (category multiplier applied)", "默认 {0} kg（已应用类别倍率）");
    public static readonly Phrase FitsInBackpack = new("Fits in a level 1 backpack", "1级背包可装");
    public static readonly Phrase OfThese = new("<b>{0}</b> of these", "<b>{0}</b> 件");
    public static readonly Phrase ByWeight = new("(limited by weight)", "（受重量限制）");
    public static readonly Phrase BySpace = new("(limited by space)", "（受空间限制）");
    public static readonly Phrase StacksTo = new("stacks to {0}", "堆叠上限 {0}");
    public static readonly Phrase Size = new("Size", "占格");
    public static readonly Phrase SizeSource = new("Size source", "占格来源");

    /// <summary>Every line above for the tabs, in both languages at once (see <see cref="PageWords.ScriptForBoth"/>).</summary>
    public static readonly PageWords Words = new("window.__slpackratWords", Lines(), Counts());

    private static IEnumerable<Phrase> Lines() =>
        new[]
        {
            InventoriesTab, ItemsTab, Loading, NotSavedShort, FooterNotSaved, FooterSaving, FooterSaved, ClickAgain, NothingMatches, Default, Custom,
            Reset, Columns, Rows, Weight, Changed, NoInventories, ResetAllInventories, SizeMultiplier, AllInventories, OwnMultiplierHint, Preview,
            Search, All, Storage, ChangedMark, NoLimit, NoLimitShort, AndMore, Level, CategorySize, CategoryMultiplier, AllMultiplier, UsedBy, Only,
            ThisInventory, WeightLimit, Source, AsDefault, FitsAt1080, ScrollsAt1080, Auto, Category, Multiplier, GameSize, EmptyLoad,
            InShoppingBags, ResetAllItems, AllOneByOne, AllHalf, OverrideHint, ItemWeight, CategoryNumber, Other, ShowMore, CustomCount,
            CategoryItemSize, GroupItemSize, SearchIn, ClickAnItem, ThisItem, GameWeight, GameWeightTimesAll, GameWeightTimesCategory,
            FitsInBackpack, OfThese, ByWeight, BySpace, StacksTo, Size, SizeSource, JoinTexts.ListComma,
        }.Concat(Categories).Concat(Loads);

    private static IEnumerable<Counted> Counts() => new[] { Levels, Pieces, Cells, InventoryCount, DontFit, AllFit, CellsFree, ItemSizes, ItemCount };
}
