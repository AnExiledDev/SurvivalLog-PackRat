using ExiledToolkit.Web;
using Jint;
using Xunit;

namespace PackRat.Tests;

/// <summary>The two tabs drawn on FakePage.js with the real names and pictures: what the player sees, and what a click changes.</summary>
public class TabDrawingTests
{
    private const string SomeBags = """
        window.__slpackrat.data({
          bags: { 1: [8, 7, 9600], 2: [8, 8, 9600], 3: [12, 8, 18000], 1001: [8, 6, 0] },
          cats: { 1: 'bags', 2: 'bags', 3: 'vehicles', 1001: 'medium' },
          grids: { scale: {}, cats: {}, rows: {} }
        })
        """;

    [Fact]
    public void The_Inventories_tab_lists_each_inventory_with_its_size_and_weight_limit()
    {
        var page = Inventories();

        Assert.Contains("Backpack8x79.6 kg4 levels", page.Text("shownText(all('.pr-entry')[0])"));
        Assert.Contains("|Car Trunk10x8no limit|", page.Text("all('.pr-entry').map(shownText).join('|')"));
    }

    [Fact]
    public void Picking_an_inventory_shows_its_settings()
    {
        var page = Inventories();

        page.Run("click(button('entry', 'Shopping Cart'))");

        Assert.Equal("12", page.Text("boxOf('Columns', 1).value"));
        Assert.Equal("8", page.Text("boxOf('Rows', 1).value"));
        Assert.Equal("18.0", page.Text("boxOf('Weight limit').value"));
    }

    [Fact]
    public void A_new_size_is_saved_and_shows_beside_the_default()
    {
        var page = Inventories();

        page.Run("click(stepOf('Columns', 1, 1)); runTimers()");

        Assert.Equal("""slmod|packrat|grids|save|{"scale":{},"cats":{},"rows":{"1":{"w":9}}}""", page.LastSent);
        Assert.Contains("default 8", page.Text("shownText(lineOf('Columns')[1])"));
        Assert.Contains("8x79x7", page.Text("shownText(all('.pr-entry')[0])"));
    }

    [Fact]
    public void Going_back_to_the_default_size_leaves_nothing_in_the_file()
    {
        var page = Inventories();

        page.Run("typeIn(boxOf('Columns', 1), '12', 'change')");
        Assert.Contains("\"w\":12", page.Text("window.__slpackrat.gridsFile()"));

        page.Run("click(button('clear-row'))");
        Assert.Equal("""{"scale":{},"cats":{},"rows":{}}""", page.Text("window.__slpackrat.gridsFile()"));
        Assert.Equal("8", page.Text("boxOf('Columns', 1).value"));
    }

    [Fact]
    public void A_blanked_box_shows_the_setting_again()
    {
        var page = Inventories();

        page.Run("typeIn(boxOf('Rows', 1), '', 'change')");

        Assert.Equal("7", page.Text("boxOf('Rows', 1).value"));
        Assert.Equal("""{"scale":{},"cats":{},"rows":{}}""", page.Text("window.__slpackrat.gridsFile()"));
    }

    [Fact]
    public void Each_level_has_its_own_size()
    {
        var page = Inventories();

        page.Run("click(button('level', 'Level 2'))");

        Assert.Equal("8", page.Text("boxOf('Rows', 1).value"));

        page.Run("typeIn(boxOf('Rows', 1), '10', 'change')");

        Assert.Equal("""{"scale":{},"cats":{},"rows":{"5":{"h":10}}}""", page.Text("window.__slpackrat.gridsFile()"));
    }

    [Fact]
    public void Searching_and_the_filters_narrow_the_list()
    {
        var page = Inventories();

        page.Run("click(button('filter', 'Vehicles'))");
        Assert.StartsWith("Shopping Cart", page.Text("shownText(all('.pr-entry')[0])"));
        Assert.Equal("5", page.Text("all('.pr-entry').length"));

        page.Run("click(button('filter', 'All')); typeIn(all('.ex-find')[0].querySelector('input'), 'backpack kitten')");
        Assert.Equal("1", page.Text("all('.pr-entry').length"));
    }

    [Fact]
    public void A_reset_asks_for_a_second_click()
    {
        var page = Inventories();

        page.Run("typeIn(boxOf('Columns', 1), '12', 'change'); click(button('reset-grids'))");
        Assert.Contains("\"w\":12", page.Text("window.__slpackrat.gridsFile()"));
        Assert.Equal("Click again to reset", page.Text("shownText(button('reset-grids'))"));

        page.Run("click(button('reset-grids'))");
        Assert.Equal("""{"scale":{},"cats":{},"rows":{}}""", page.Text("window.__slpackrat.gridsFile()"));
    }

    /// <summary>Mod Manager reads clicks on its window as its own.</summary>
    [Fact]
    public void A_click_in_a_tab_never_reaches_the_Mod_Manager()
    {
        var page = Inventories();

        page.Run("click(all('.pr-entry')[1])");

        Assert.Equal("0", page.Text("clicksOutside"));
    }

    [Fact]
    public void The_Items_tab_draws_a_few_items_and_more_near_the_end()
    {
        var page = Items();

        Assert.Equal("40", page.Text("all('.pr-tile').length"));

        page.Run("reachEnds()");
        Assert.Equal("80", page.Text("all('.pr-tile').length"));
    }

    [Fact]
    public void An_item_s_own_size_is_saved_and_marked_as_the_one_in_use()
    {
        var page = Items();

        page.Run("click(all('.pr-tile')[0]); click(button('item-size', '2x2')); runTimers()");

        Assert.Matches(@"^slmod\|packrat\|items\|save\|.*""ids"":\{""\d+"":\{""size"":\[2,2\]\}\}", page.LastSent);
        Assert.Equal("This item2x2", page.Text("shownText(all('.pr-chain')[0].querySelectorAll('.on')[0])"));
    }

    [Fact]
    public void One_cell_and_half_size_are_one_choice()
    {
        var page = Items();

        page.Run("click(button('all-size', '1x1')); click(button('all-size', 'Half size')); runTimers()");

        Assert.Contains("\"allHalf\":true", page.LastSent);
        Assert.DoesNotContain("\"allOne\":true", page.LastSent);
    }

    [Fact]
    public void A_search_with_no_match_says_so()
    {
        var page = Items();

        page.Run("typeIn(all('.ex-find')[0].querySelector('input'), 'zzzz')");

        Assert.Equal("0", page.Text("all('.pr-tile').length"));
        Assert.Contains("Nothing matches", page.Text("shownText(host)"));
    }

    [Fact]
    public void The_other_language_draws_the_tab_again()
    {
        var page = Inventories();

        page.Run("openTab('grids', 'zh')");

        Assert.Contains("背包", page.Text("shownText(host)"));
        Assert.DoesNotContain("Columns", page.Text("shownText(host)"));
    }

    private static Page Inventories() => Open("grids");

    private static Page Items() => Open("items");

    private static Page Open(string tab)
    {
        var page = new Page();

        page.Run("openTab('" + tab + "')");
        page.Run(SomeBags);

        return page;
    }

    private sealed class Page
    {
        private readonly Engine _engine = new();

        public Page()
        {
            foreach (var name in new[] { "PackRat.Tests.FakePage.js", "ExiledToolkit.api.js", "ExiledToolkit.text.js", "ExiledToolkit.look.js" }) _engine.Execute(Resource(name));

            _engine.Execute(PackRat.Core.TabTexts.Words.ScriptForBoth());
            _engine.Execute(Resource("PackRat.data.js"));
            _engine.Execute(Resource("PackRat.tab.js"));
        }

        public string LastSent => Text("posted[posted.length - 1]");

        public void Run(string script) => _engine.Execute(script);

        public string Text(string expression) => _engine.Evaluate($"String({expression})").AsString();

        private static string Resource(string name)
        {
            using var stream = typeof(TabDrawingTests).Assembly.GetManifestResourceStream(name) ?? throw new InvalidOperationException(name + " is not embedded in the test assembly");
            using var reader = new StreamReader(stream);

            return reader.ReadToEnd();
        }
    }
}
