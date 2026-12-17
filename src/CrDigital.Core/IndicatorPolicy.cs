using System.Globalization;

namespace CrDigital.Core;

public sealed record EffectiveValue(double? Value, double? OverrideValue, string OverrideStatus);

/// <summary>One policy for all API projections. Missing measurements stay missing.</summary>
public static class IndicatorPolicy
{
    public static EffectiveValue Resolve(double? real, string? overrideRaw)
    {
        var original = Finite(real);
        if (string.IsNullOrWhiteSpace(overrideRaw)) return new(original, null, "AUSENTE");
        return TryParseNumber(overrideRaw, out var value)
            ? new(value, value, "APLICADO")
            : new(original, null, "INVALIDO");
    }

    // A single comma or dot is a decimal separator, never a thousands separator.
    // Ambiguous mixed separators and non-finite IEEE values are rejected explicitly.
    public static bool TryParseNumber(string? text, out double value)
    {
        value = 0;
        if (string.IsNullOrWhiteSpace(text)) return false;
        var normalized = text.Trim();
        if (normalized.Contains(',') && normalized.Contains('.')) return false;
        normalized = normalized.Replace(',', '.');
        return double.TryParse(normalized, NumberStyles.AllowLeadingSign | NumberStyles.AllowDecimalPoint,
            CultureInfo.InvariantCulture, out value) && double.IsFinite(value);
    }

    public static string Classify(string name, double? value, double? green, double? yellow)
    {
        if (Finite(value) is not { } actual || Finite(green) is not { } g || Finite(yellow) is not { } y)
            return "INDISPONIVEL";
        var higherIsBetter = string.Equals(name.Trim(), "OEE", StringComparison.OrdinalIgnoreCase);
        if (higherIsBetter)
        {
            if (g < y) return "INDISPONIVEL";
            return actual >= g ? "VERDE" : actual >= y ? "AMARELO" : "VERMELHO";
        }
        if (g > y) return "INDISPONIVEL";
        return actual <= g ? "VERDE" : actual <= y ? "AMARELO" : "VERMELHO";
    }

    private static double? Finite(double? value) => value is { } n && double.IsFinite(n) ? n : null;
}
