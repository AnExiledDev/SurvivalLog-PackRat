using System.Collections.Generic;
using ExiledToolkit.Kit;

namespace PackRat.Core;

/// <summary>Where Uninstall prep stands after a load.</summary>
public enum Prep
{
    /// <summary>Uninstall prep is off, or the load could not write the game's values.</summary>
    Off,

    /// <summary>The load was at home, so home storage and everything the player carries have the game's values.</summary>
    Done,

    /// <summary>The load was away from home. Home storage keeps Pack Rat's sizes until the player loads at home.</summary>
    NotHome,
}

/// <summary>What the player reads in toasts and tab replies, in English and Simplified Chinese.</summary>
public static class Texts
{
    public static readonly Phrase Source = new("Pack Rat", "背包达人");
    public static readonly Phrase Saved = new("Saved. Applies right away in a game, or when you load a save.", "已保存。游戏中立即生效，否则读档时生效。");
    public static readonly Phrase NotSaved = new("Not saved: {0}", "未保存：{0}");

    /// <summary>A settings file the tab could not use. {0} is the file's name, {1} what went wrong.</summary>
    public static readonly Phrase CouldNotRead = new("Could not read {0}, so its changes are left out: {1}", "无法读取 {0}，其中的修改未生效：{1}");
    public static readonly Phrase NotValidJson = new("{0} is not valid JSON, so its changes are left out: {1}", "{0} 不是有效的 JSON，其中的修改未生效：{1}");

    public static readonly Phrase SafeToRemove = new("Pack Rat is safe to remove", "背包达人可以安全移除了");
    public static readonly Phrase BackToGameValues = new("All sizes and weights are back to the game's values.", "所有大小和重量已恢复为游戏原值。");
    public static readonly Phrase SaveThenRemove = new("Save the game, then remove the mod.", "请先存档，再移除本模组。");
    public static readonly Phrase NotSafeYet = new("Pack Rat is not safe to remove yet", "背包达人还不能安全移除");
    public static readonly Phrase HomeWhenYouGoHome = new("Your storage at home gets the game's sizes and weights back when you go home.", "家里的储物家具要等你回家后才会恢复为游戏原值。");
    public static readonly Phrase SaveAtHome = new("Save at home, then remove the mod.", "回家后存档，再移除本模组。");

    /// <summary>
    /// A backpack only one character starts with, in the tabs with a translation pack. The game names it just
    /// "Backpack", so the tab adds the character: {0} is the backpack, {1} the character.
    /// </summary>
    public static readonly Phrase WithOwner = new("{0} ({1})", "{0}（{1}）");

    public static readonly Counted NoLongerFit = new(new("{0} item no longer fit", "{0} 件物品放不下了"), new("{0} items no longer fit", "{0} 件物品放不下了"));
    public static readonly Phrase ToShoppingBags = new("{0} went into the shopping bags in the living room.", "{0} 件装进了客厅的购物袋。");
    public static readonly Phrase ToFloor = new("{0} went on the floor.", "{0} 件放在了地上。");
    public static readonly Counted LeftInPlace = new(new("{0} stayed where it was.", "{0} 件留在了原来的背包里。"), new("{0} stayed where they were.", "{0} 件留在了原来的背包里。"));

    /// <summary>
    /// A load only brings back the storage of the map it loads, so the mod is safe to remove only after a load at
    /// home that wrote the game's values.
    /// </summary>
    public static Prep PrepAfterLoad(bool isUninstallPrep, bool isWritten, bool isHome) =>
        !isUninstallPrep || !isWritten ? Prep.Off : isHome ? Prep.Done : Prep.NotHome;

    /// <summary>The toast after a load, or null when nothing needs saying.</summary>
    public static (string Title, string? Body)? AfterLoad(Prep prep, int toShoppingBags, int toFloor, int leftInPlace, bool zh)
    {
        var moved = Moved(toShoppingBags, toFloor, leftInPlace, zh);

        if (prep == Prep.Done) return (SafeToRemove.Pick(zh), JoinTexts.Sentences(zh, new[] { BackToGameValues.Pick(zh), moved, SaveThenRemove.Pick(zh) }));
        if (prep == Prep.NotHome) return (NotSafeYet.Pick(zh), JoinTexts.Sentences(zh, new[] { HomeWhenYouGoHome.Pick(zh), moved, SaveAtHome.Pick(zh) }));
        if (moved.Length == 0) return null;

        return (NoLongerFit.Say(zh, toShoppingBags + toFloor + leftInPlace), moved);
    }

    /// <summary>One sentence for each place items went, or "" when nothing moved.</summary>
    private static string Moved(int toShoppingBags, int toFloor, int leftInPlace, bool zh)
    {
        var sentences = new List<string>();

        if (toShoppingBags > 0) sentences.Add(ToShoppingBags.Say(zh, toShoppingBags));
        if (toFloor > 0) sentences.Add(ToFloor.Say(zh, toFloor));
        if (leftInPlace > 0) sentences.Add(LeftInPlace.Say(zh, leftInPlace));

        return JoinTexts.Sentences(zh, sentences);
    }
}
