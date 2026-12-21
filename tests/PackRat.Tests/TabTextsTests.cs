using System;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using ExiledToolkit.Web;
using PackRat.Core;
using Xunit;

namespace PackRat.Tests;

/// <summary>The tabs show only lines the plugin sends, so each one has its Chinese and a translation can reach it.</summary>
public class TabTextsTests
{
    [Fact]
    public void Every_line_the_tabs_show_is_one_the_plugin_sends()
    {
        var shown = ShownLines(TabScript());
        var sent = TabTexts.Words.ScriptForBoth();

        Assert.True(shown.Length > 80, "found only " + shown.Length + " lines in tab.js");
        Assert.Empty(shown.Where(line => !sent.Contains(JsText.Literal(line) + ":", StringComparison.Ordinal)));
    }

    /// <summary>A line the tabs no longer show is dead weight for a translator, so none is kept.</summary>
    [Fact]
    public void Every_line_the_plugin_sends_is_one_the_tabs_show()
    {
        var shown = ShownLines(TabScript());
        var sent = TabTexts.Words.Phrases.Select(phrase => phrase.En)
            .Concat(TabTexts.Words.Counts.SelectMany(counted => new[] { counted.One.En, counted.Many.En }));

        Assert.Empty(sent.Where(line => !shown.Contains(line)));
    }

    [Fact]
    public void The_tabs_keep_no_Chinese_of_their_own()
    {
        Assert.DoesNotMatch(@"[\u3000-\u9fff]", TabScript());
    }

    [Fact]
    public void The_categories_and_preview_loads_are_the_tabs_own()
    {
        var script = TabScript();

        Assert.Equal(ListedNames(script, "CATEGORIES", @"\]"), TabTexts.Categories.Select(phrase => phrase.En));
        Assert.Equal(ListedNames(script, "LOADS", @"\};"), TabTexts.Loads.Select(phrase => phrase.En));
    }

    // A line in either kind of quotes.
    private const string Quoted = @"(?:'((?:[^'\\]|\\.)*)'|""((?:[^""\\]|\\.)*)"")";

    // tr('...'), title('...'), counted('one', 'many', ...), and the category and load names the tabs pass to tr.
    private static string[] ShownLines(string script) =>
        Regex.Matches(script, @"\b(?:tr|title)\(" + Quoted).Select(match => Line(match, 1))
            .Concat(Regex.Matches(script, @"\bcounted\(" + Quoted + ", " + Quoted).SelectMany(match => new[] { Line(match, 1), Line(match, 3) }))
            .Concat(ListedNames(script, "CATEGORIES", @"\]"))
            .Concat(ListedNames(script, "LOADS", @"\};"))
            .Select(line => line.Replace("\\'", "'"))
            .Distinct()
            .ToArray();

    private static string Line(Match match, int group) => match.Groups[group].Success ? match.Groups[group].Value : match.Groups[group + 1].Value;

    private static string[] ListedNames(string script, string list, string end) =>
        Regex.Matches(Regex.Match(script, @"const " + list + @" = [\[{](.*?)\n  " + end, RegexOptions.Singleline).Groups[1].Value, @"\ben: '([^']*)'")
            .Select(match => match.Groups[1].Value)
            .ToArray();

    private static string TabScript()
    {
        using var stream = typeof(TabTextsTests).Assembly.GetManifestResourceStream("PackRat.tab.js") ?? throw new InvalidOperationException("tab.js is not embedded");
        using var reader = new StreamReader(stream);

        return reader.ReadToEnd();
    }
}
