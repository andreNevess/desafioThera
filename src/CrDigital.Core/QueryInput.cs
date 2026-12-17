using System.Globalization;

namespace CrDigital.Core;

public sealed class InvalidQueryException(string parameter, string message) : Exception(message)
{
    public string Parameter { get; } = parameter;
}

public static class QueryInput
{
    public static int Integer(string? raw, string name, int minimum, int maximum, int? fallback = null)
    {
        if (raw is null && fallback is { } defaultValue) return defaultValue;
        if (!int.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out var value)
            || value < minimum || value > maximum)
            throw new InvalidQueryException(name, $"{name} deve ser um inteiro entre {minimum} e {maximum}.");
        return value;
    }

    public static int? OptionalId(string? raw, string name = "plantaId") =>
        raw is null ? null : Integer(raw, name, 1, int.MaxValue);

    public static long Id(string? raw, string name = "id")
    {
        if (!long.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out var value) || value < 1)
            throw new InvalidQueryException(name, $"{name} deve ser um inteiro positivo.");
        return value;
    }

    public static PageRequest Page(string? pagina, string? tamanho, int defaultSize)
    {
        var size = Integer(tamanho, "tamanho", 1, 100, defaultSize);
        // Bound the SQL offset and prevent overflow even for adversarial requests.
        return new(Integer(pagina, "pagina", 1, 1_000_000, 1), size);
    }

    public static string? Level(string? raw, string name = "nivel")
    {
        if (raw is null) return null;
        var level = raw.Trim().ToUpperInvariant();
        if (level.Length != 2 || level[0] != 'N' || level[1] is < '1' or > '5')
            throw new InvalidQueryException(name, $"{name} deve ser N1, N2, N3, N4 ou N5.");
        return level;
    }

    public static string? Shift(string? raw)
    {
        if (raw is null) return null;
        return raw.Trim().ToUpperInvariant() switch
        {
            "A" or "MANHA" or "MANHÃ" => "A",
            "B" or "TARDE" => "B",
            "C" or "NOITE" => "C",
            _ => throw new InvalidQueryException("turno", "turno deve ser A, B ou C (manhã, tarde ou noite).")
        };
    }

    public static bool? Boolean(string? raw, string name)
    {
        if (raw is null) return null;
        return raw.Trim().ToLowerInvariant() switch
        {
            "true" or "1" => true,
            "false" or "0" => false,
            _ => throw new InvalidQueryException(name, $"{name} deve ser true ou false.")
        };
    }

    public static string? PiapStatus(string? raw)
    {
        if (raw is null) return null;
        var status = raw.Trim().ToUpperInvariant();
        return status is "ABERTO" or "EM_ANALISE" or "EM_TRATATIVA" or "CONCLUIDO"
            ? status : throw new InvalidQueryException("status", "status deve ser ABERTO, EM_ANALISE, EM_TRATATIVA ou CONCLUIDO.");
    }
}
