using CrDigital.Core;

namespace CrDigital.UnitTests;

public sealed class IndicatorPolicyTests
{
    [Theory]
    [InlineData("OEE", 85, 85, 75, "VERDE")]
    [InlineData("OEE", 100, 85, 75, "VERDE")]
    [InlineData("OEE", 80, 85, 75, "AMARELO")]
    [InlineData("OEE", 75, 85, 75, "AMARELO")]
    [InlineData("OEE", 74.99, 85, 75, "VERMELHO")]
    [InlineData("Delay", 5, 5, 8, "VERDE")]
    [InlineData("Delay", 0, 5, 8, "VERDE")]
    [InlineData("Speed Loss", 6, 3.5, 6, "AMARELO")]
    [InlineData("Waste", 4.01, 2, 4, "VERMELHO")]
    public void Classifies_boundaries_consistently(string name, double value, double green, double yellow, string expected)
        => Assert.Equal(expected, IndicatorPolicy.Classify(name, value, green, yellow));

    [Fact]
    public void Missing_measurements_and_invalid_limits_are_not_green()
    {
        Assert.Equal("INDISPONIVEL", IndicatorPolicy.Classify("OEE", null, 85, 75));
        Assert.Equal("INDISPONIVEL", IndicatorPolicy.Classify("OEE", double.NaN, 85, 75));
        Assert.Equal("INDISPONIVEL", IndicatorPolicy.Classify("OEE", 80, null, 75));
        Assert.Equal("INDISPONIVEL", IndicatorPolicy.Classify("OEE", 80, 75, 85));
        Assert.Equal("INDISPONIVEL", IndicatorPolicy.Classify("Delay", 3, 8, 5));
    }

    [Theory]
    [InlineData("80,5", 80.5)]
    [InlineData("80.5", 80.5)]
    [InlineData(" 0 ", 0)]
    [InlineData("-1,2", -1.2)]
    public void Parses_decimal_without_treating_comma_as_thousands(string input, double expected)
    {
        Assert.True(IndicatorPolicy.TryParseNumber(input, out var parsed));
        Assert.Equal(expected, parsed);
    }

    [Theory]
    [InlineData(null)] [InlineData("")] [InlineData("abc")]
    [InlineData("1.234,56")] [InlineData("1,234.56")]
    [InlineData("1,2,3")] [InlineData("NaN")] [InlineData("Infinity")]
    public void Rejects_invalid_or_ambiguous_numbers(string? input)
        => Assert.False(IndicatorPolicy.TryParseNumber(input, out _));

    [Fact]
    public void Zero_override_is_applied_and_real_is_not_mutated()
    {
        var result = IndicatorPolicy.Resolve(10, "0");
        Assert.Equal(0, result.Value);
        Assert.Equal(0, result.OverrideValue);
        Assert.Equal("APLICADO", result.OverrideStatus);
    }

    [Fact]
    public void Invalid_override_falls_back_with_explicit_audit_status()
    {
        var result = IndicatorPolicy.Resolve(80, "telemetria indisponível");
        Assert.Equal(80, result.Value);
        Assert.Null(result.OverrideValue);
        Assert.Equal("INVALIDO", result.OverrideStatus);
    }

    [Fact]
    public void Missing_measurement_never_becomes_zero()
    {
        Assert.Null(IndicatorPolicy.Resolve(null, null).Value);
        Assert.Null(IndicatorPolicy.Resolve(double.PositiveInfinity, null).Value);
        Assert.Equal("AUSENTE", IndicatorPolicy.Resolve(80, " ").OverrideStatus);
    }
}
