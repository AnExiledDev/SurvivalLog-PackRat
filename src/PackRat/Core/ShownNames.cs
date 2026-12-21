using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Json.Nodes;

namespace PackRat.Core;

/// <summary>
/// The names the tabs show when the game uses a translation pack, read from the game's text. data.js holds only the
/// English and the Chinese names, so without these a Korean player would see English item names in the tabs. Each
/// list is by id; a name the pack lacks is left out and the tab shows its English.
/// </summary>
public sealed record ShownNames(
    IReadOnlyDictionary<int, string> Items,
    IReadOnlyDictionary<int, string> Bags,
    IReadOnlyDictionary<int, string> Furniture,
    IReadOnlyDictionary<int, string> Categories,
    IReadOnlyDictionary<int, string> SubCategories)
{
    /// <summary>Where the tabs read the names.</summary>
    public const string Target = "window.__slpackratNames";

    /// <summary>The backpacks the tabs name after their owner, and the owner's row in the player table.</summary>
    public static readonly IReadOnlyDictionary<int, int> Owners = new Dictionary<int, int> { [12] = 1004, [13] = 1004, [14] = 1004, [15] = 1004, [1070] = 1005 };

    /// <summary>Whether the tabs need names from the game: only for a pack, since data.js has English and Chinese.</summary>
    public static bool IsNeeded(string languageCode) => languageCode != "en" && languageCode != "zh";

    /// <summary>The character's name from the game's "Player - Veteran", or the whole text when it has no dash.</summary>
    public static string OwnerOf(string playerName) => playerName.Split('-').Last().Trim();

    /// <summary>A name as the tabs show it: without the zero width marks some names carry, or spaces at either end.</summary>
    public static string Clean(string name) => new string(name.Where(ch => char.GetUnicodeCategory(ch) != UnicodeCategory.Format).ToArray()).Trim();

    /// <summary>The script that hands the tabs these names; null takes the last ones away.</summary>
    public static string Script(ShownNames? names) => Target + "=" + (names?.ToJson() ?? "null") + ";";

    private string ToJson() =>
        new JsonObject
        {
            ["items"] = ById(Items),
            ["bags"] = ById(Bags),
            ["furniture"] = ById(Furniture),
            ["cats"] = ById(Categories),
            ["subs"] = ById(SubCategories),
        }.ToJsonString();

    // The default encoder writes non-ASCII and '<' as \u escapes, so the JSON is safe to paste into a script.
    private static JsonObject ById(IReadOnlyDictionary<int, string> names)
    {
        var node = new JsonObject();

        foreach (var (id, name) in names.OrderBy(pair => pair.Key)) node[id.ToString(CultureInfo.InvariantCulture)] = name;

        return node;
    }
}
