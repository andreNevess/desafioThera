using CrDigital.Core;

namespace CrDigital.UnitTests;

public sealed class QueryInputTests
{
    [Theory]
    [InlineData("0")] [InlineData("-1")] [InlineData("2147483648")]
    [InlineData("1 OR 1=1")] [InlineData("")] [InlineData("1.5")]
    public void Rejects_invalid_plant_ids(string value)
        => Assert.Throws<InvalidQueryException>(() => QueryInput.OptionalId(value));

    [Fact]
    public void Defaults_preserve_reference_page_sizes()
    {
        Assert.Equal(new PageRequest(1, 12), QueryInput.Page(null, null, 12));
        Assert.Equal(new PageRequest(1, 15), QueryInput.Page(null, null, 15));
        Assert.Equal(200, QueryInput.Page("3", "100", 12).Offset);
    }

    [Theory]
    [InlineData("0", "12")] [InlineData("1", "101")]
    [InlineData("1", "0")] [InlineData("2147483647", "100")]
    public void Pagination_is_bounded(string page, string size)
        => Assert.Throws<InvalidQueryException>(() => QueryInput.Page(page, size, 12));

    [Theory]
    [InlineData("N0")] [InlineData("N6")] [InlineData("1")]
    [InlineData("N1;DROP TABLE reuniao")] [InlineData("")]
    public void Rejects_unknown_levels(string level)
        => Assert.Throws<InvalidQueryException>(() => QueryInput.Level(level));

    [Fact]
    public void Normalizes_accepted_values_only()
    {
        Assert.Equal("N3", QueryInput.Level(" n3 "));
        Assert.Equal("A", QueryInput.Shift("manhã"));
        Assert.Equal("C", QueryInput.Shift("NOITE"));
        Assert.Equal("EM_ANALISE", QueryInput.PiapStatus("em_analise"));
        Assert.True(QueryInput.Boolean("1", "top3"));
        Assert.False(QueryInput.Boolean("false", "top3"));
        Assert.Null(QueryInput.Boolean(null, "top3"));
        Assert.Throws<InvalidQueryException>(() => QueryInput.Boolean("yes", "top3"));
        Assert.Throws<InvalidQueryException>(() => QueryInput.Shift("D"));
        Assert.Throws<InvalidQueryException>(() => QueryInput.PiapStatus("DESCONHECIDO"));
    }

    [Theory]
    [InlineData("0")] [InlineData("-2")] [InlineData("9223372036854775808")]
    public void Invalid_resource_ids_have_validation_errors(string id)
        => Assert.Throws<InvalidQueryException>(() => QueryInput.Id(id));
}
