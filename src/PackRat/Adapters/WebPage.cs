using System;
using System.IO;
using ExiledToolkit.Game;
using ExiledToolkit.Web;
using PackRat.Core;
using ToolkitPage = ExiledToolkit.Web.WebPage;

namespace PackRat.Adapters;

/// <summary>
/// The mod's half in the game's web UI: tab.js and its styles, and bags.js (scrolling grids on the game's inventory
/// screens), run in the root document the Mod Manager and every screen sit in. The web view can reload at any time and
/// lose the scripts, so Exiled's Toolkit checks for them every couple of seconds and they are sent again when the page
/// says they are missing. The item and inventory names (data.js, about half a megabyte) are sent only when a tab asks
/// for them. The ScrollBars setting is sent after bags.js each time. The tabs' words (<see cref="TabTexts"/>) and the
/// names from a translation pack (<see cref="ShownNames"/>) go once per language and per page load.
/// </summary>
internal sealed class WebPage
{
    private readonly ToolkitPage _page;
    private string? _bags;
    private string? _css;
    private string? _data;
    private bool _scrollBars = true;

    // Both languages go at once, so the words are due again only when the page reloads or a translation changes.
    private readonly WordsDue _words = new(_ => TabTexts.Words.ScriptForBoth());

    // The language the page has the shown names for; null when it has none yet.
    private string? _namesFor;

    public WebPage(Action<string> log)
    {
        _page = new ToolkitPage(typeof(WebPage).Assembly, "PackRat.tab.js", "window.__slpackrat", PageCommand.Prefix + "noscript", log)
        {
            Name = "tab",
            ToolkitScripts = new[] { ToolkitPage.Text, ToolkitPage.Look },
        };
    }

    public void KeepInstalled(double now) => _page.KeepInstalled(now);

    /// <summary>bags.js first, then the styles and words tab.js reads as it starts, then tab.js itself.</summary>
    public void Install()
    {
        _words.Forget();
        _namesFor = null;
        _page.Run(_bags ??= Resource("PackRat.bags.js"));
        _page.Run(BagScroll.Script(_scrollBars));
        _page.Run(_css ??= "window.__slpackratCss=" + JsText.Literal(Resource("PackRat.tab.css")) + ";");
        _page.Run(_words.Take(false));
        _page.Install();
    }

    /// <summary>The ScrollBars setting: on, big grids scroll; off, the screen shrinks to fit.</summary>
    public void SetScrollBars(bool on)
    {
        _scrollBars = on;

        if (_page.HasWebView) _page.Run(BagScroll.Script(on));
    }

    public void SendNames() => _page.Run(_data ??= Resource("PackRat.data.js"));

    /// <summary>
    /// The names from the game's translation pack, when the language changed since the page last got them. Tried again
    /// at the next load when the game's tables are not there yet.
    /// </summary>
    public void SendShownNames()
    {
        var code = GameLanguage.Code();

        if (code == _namesFor) return;

        var names = ShownNames.IsNeeded(code) ? GameTables.ReadShownNames() : null;

        if (names == null && ShownNames.IsNeeded(code)) return;

        _page.Run(ShownNames.Script(names));
        _namesFor = code;
    }

    public void Call(string javaScript) => _page.Run(_words.Take(false) + javaScript);

    private static string Resource(string name)
    {
        using var stream = typeof(WebPage).Assembly.GetManifestResourceStream(name) ?? throw new InvalidOperationException(name + " is not embedded");
        using var reader = new StreamReader(stream);

        return reader.ReadToEnd();
    }
}
