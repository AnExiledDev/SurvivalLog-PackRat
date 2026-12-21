using System.Collections.Generic;
using System.Text.Json.Nodes;
using PackRat.Core;
using Xunit;

namespace PackRat.Tests;

/// <summary>The names the plugin hands the tabs when the game shows a translation pack.</summary>
public class ShownNamesTests
{
    [Theory]
    [InlineData("en", false)]
    [InlineData("zh", false)]
    [InlineData("ko-KR", true)]
    [InlineData("zh-TW", true)]
    public void Only_a_pack_needs_names_from_the_game(string code, bool isNeeded)
    {
        Assert.Equal(isNeeded, ShownNames.IsNeeded(code));
    }

    [Fact]
    public void No_names_takes_the_last_ones_away()
    {
        Assert.Equal("window.__slpackratNames=null;", ShownNames.Script(null));
    }

    [Fact]
    public void The_names_reach_the_tabs_by_id_whatever_they_hold()
    {
        var names = new ShownNames(
            Items: new Dictionary<int, string> { [2] = "Quote \" and \\ slash", [1] = "</script>" },
            Bags: new Dictionary<int, string> { [1001] = "食器棚" },
            Furniture: new Dictionary<int, string>(),
            Categories: new Dictionary<int, string> { [1] = "食べ物" },
            SubCategories: new Dictionary<int, string> { [7] = "お菓子" });

        var script = ShownNames.Script(names);

        Assert.StartsWith("window.__slpackratNames=", script);
        Assert.EndsWith(";", script);
        Assert.DoesNotContain("</script>", script);

        var json = JsonNode.Parse(script["window.__slpackratNames=".Length..^1])!;

        Assert.Equal("Quote \" and \\ slash", (string?)json["items"]!["2"]);
        Assert.Equal("</script>", (string?)json["items"]!["1"]);
        Assert.Equal("食器棚", (string?)json["bags"]!["1001"]);
        Assert.Empty(json["furniture"]!.AsObject());
        Assert.Equal("食べ物", (string?)json["cats"]!["1"]);
        Assert.Equal("お菓子", (string?)json["subs"]!["7"]);
    }

    [Theory]
    [InlineData("Player - Veteran", "Veteran")]
    [InlineData("Kitten", "Kitten")]
    public void A_backpack_is_named_after_the_character_in_the_player_s_name(string playerName, string owner)
    {
        Assert.Equal(owner, ShownNames.OwnerOf(playerName));
    }

    [Fact]
    public void A_name_loses_its_zero_width_marks_and_end_spaces()
    {
        Assert.Equal("Backpack", ShownNames.Clean(" Back\u200Bpack\uFEFF "));
    }

    [Fact]
    public void An_owned_backpack_shows_its_owner_in_brackets()
    {
        Assert.Equal("Backpack (Veteran)", Texts.WithOwner.Say(false, "Backpack", "Veteran"));
    }
}
