namespace CrDigital.Core;

public static class EscalationPolicy
{
    /// <summary>Reports broken ancestry without fabricating links or looping forever.</summary>
    public static IReadOnlyList<string> ValidateChain(IReadOnlyList<EscalationDto> events, long piapId)
    {
        var alerts = new HashSet<string>(StringComparer.Ordinal);
        var index = events.GroupBy(x => x.Id).ToDictionary(x => x.Key, x => x.First());
        foreach (var entry in events)
        {
            if (entry.PiapId != piapId) alerts.Add($"Evento {entry.Id} pertence a outro PIAP.");
            var seen = new HashSet<long>();
            var current = entry;
            while (true)
            {
                if (!seen.Add(current.Id))
                {
                    alerts.Add("Ciclo detectado na cadeia de escalonamento.");
                    break;
                }
                if (current.CampoEscalonadoId is not { } previous) break;
                if (!index.TryGetValue(previous, out var parent))
                {
                    alerts.Add($"Antecedente {previous} ausente da cadeia deste PIAP.");
                    break;
                }
                if (parent.PiapId != piapId)
                {
                    alerts.Add($"Antecedente {previous} pertence a outro PIAP.");
                    break;
                }
                if (parent.NivelDestino != current.NivelOrigem)
                    alerts.Add($"Níveis descontínuos entre os eventos {parent.Id} e {current.Id}.");
                current = parent;
            }
        }
        return alerts.Order(StringComparer.Ordinal).ToArray();
    }
}
