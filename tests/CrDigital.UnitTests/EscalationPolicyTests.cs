using CrDigital.Core;

namespace CrDigital.UnitTests;

public sealed class EscalationPolicyTests
{
    private static EscalationDto Event(long id, long? previous, string from, string to, long piap = 1) =>
        new() { Id = id, CampoEscalonadoId = previous, NivelOrigem = from, NivelDestino = to, PiapId = piap };

    [Fact]
    public void Complete_chain_is_valid_regardless_of_input_order()
        => Assert.Empty(EscalationPolicy.ValidateChain([
            Event(3, 2, "N3", "N4"), Event(1, null, "N1", "N2"), Event(2, 1, "N2", "N3")], 1));

    [Fact]
    public void Missing_ancestor_is_reported_without_inventing_a_link()
        => Assert.Contains(EscalationPolicy.ValidateChain([Event(2, 1, "N2", "N3")], 1), x => x.Contains("ausente"));

    [Fact]
    public void Cycles_terminate_and_are_reported()
        => Assert.Contains(EscalationPolicy.ValidateChain([Event(1, 2, "N1", "N2"), Event(2, 1, "N2", "N1")], 1), x => x.Contains("Ciclo"));

    [Fact]
    public void Links_to_another_piap_are_reported()
        => Assert.Contains(EscalationPolicy.ValidateChain([Event(1, null, "N1", "N2", 2), Event(2, 1, "N2", "N3")], 1), x => x.Contains("outro PIAP"));

    [Fact]
    public void Discontinuous_levels_are_reported()
        => Assert.Contains(EscalationPolicy.ValidateChain([Event(1, null, "N1", "N2"), Event(2, 1, "N3", "N4")], 1), x => x.Contains("descontínuos"));
}
