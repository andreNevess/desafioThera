namespace CrDigital.Core;

public sealed record PageRequest(int Pagina = 1, int Tamanho = 12)
{
    public int Offset => checked((Pagina - 1) * Tamanho);
}
public sealed record MeetingFilter(int? PlantaId, string? Nivel, string? Turno, PageRequest Page);
public sealed record PiapFilter(int? PlantaId, string? Status, bool? Top3, PageRequest Page);
public sealed record EscalationFilter(int? PlantaId, string? NivelOrigem, string? NivelDestino, PageRequest Page);
public sealed record QueryPage<T>(IReadOnlyList<T> Items, bool HasNext, long? TotalRecords = null);

public interface ICrDigitalQueries
{
    int QueryCount { get; }
    Task<bool> HealthAsync(CancellationToken ct);
    Task<IReadOnlyList<PlantDto>> GetPlantsAsync(CancellationToken ct);
    Task<QueryPage<MeetingDto>> GetMeetingsAsync(MeetingFilter filter, CancellationToken ct);
    Task<MeetingSummaryDto?> GetMeetingSummaryAsync(long id, CancellationToken ct);
    Task<DashboardDto?> GetDashboardAsync(int plantaId, int dias, CancellationToken ct);
    Task<QueryPage<PiapDto>> GetPiapsAsync(PiapFilter filter, CancellationToken ct);
    Task<PiapDto?> GetPiapAsync(long id, CancellationToken ct);
    Task<QueryPage<EscalationDto>> GetEscalationsAsync(EscalationFilter filter, CancellationToken ct);
}

public sealed record PlantDto
{
    public int Id { get; init; }
    public string Nome { get; init; } = "";
    public string Codigo { get; init; } = "";
    public bool Ativa { get; init; }
}
public sealed record PersonDto
{
    public int Id { get; init; }
    public string? Nome { get; init; }
    public string? Cargo { get; init; }
    public string? Email { get; init; }
    public int? PlantaId { get; init; }
}
public sealed record MeetingDto
{
    public long Id { get; init; }
    public int? PlantaId { get; init; }
    public string? PlantaNome { get; init; }
    public PlantDto? Planta { get; init; }
    public string Nivel { get; init; } = "";
    public string DataReuniao { get; init; } = "";
    public string? DiaSemana { get; init; }
    public string? Inicio { get; init; }
    public string? Fim { get; init; }
    public string? Status { get; init; }
    public int CampoTimerSegundos { get; init; }
    public string? ResumoTexto { get; init; }
    public int TotalParticipantes { get; init; }
    public int TotalPresentes { get; init; }
    public int TotalPiaps { get; init; }
    public int TotalPlanosAbertos { get; init; }
}
public sealed record ParticipantDto
{
    public int PessoaId { get; init; }
    public string? Nome { get; init; }
    public string? Email { get; init; }
    public string? Cargo { get; init; }
    public bool Presente { get; init; }
    public string? Papel { get; init; }
}
public sealed record PillarDto
{
    public int PilarId { get; init; }
    public string Descricao { get; init; } = "";
    public int Ordem { get; init; }
    public int TimerSegundos { get; init; }
    public string? Observacao { get; init; }
}
public sealed record CommentDto
{
    public long Id { get; init; }
    public string? Autor { get; init; }
    public string? Texto { get; init; }
    public string? CriadoEm { get; init; }
}
public sealed record IndicatorDto
{
    public long? Id { get; init; }
    public long? MedicaoId { get; init; }
    public int IndicadorId { get; init; }
    public string Nome { get; init; } = "";
    public string? Unidade { get; init; }
    public string? Periodo { get; init; }
    public double? Real { get; init; }
    public double? Acumulado { get; init; }
    public double? OverrideValor { get; init; }
    public string? OverrideOriginal { get; init; }
    public string? JustificativaOverride { get; init; }
    public string? OverrideSituacao { get; init; }
    public double? ValorEfetivo { get; init; }
    public double? Meta { get; init; }
    public string TipoPeriodo { get; init; } = "DIA";
    public double? LimiteVerde { get; init; }
    public double? LimiteAmarelo { get; init; }
    public string? Origem { get; init; }
    public string Semaforo { get; init; } = "INDISPONIVEL";
    public bool Disponivel { get; init; }
}
public sealed record ActionPlanDto
{
    public long Id { get; init; }
    public PersonDto? Dono { get; init; }
    public string? Descricao { get; init; }
    public string? Prazo { get; init; }
    public string? Status { get; init; }
    public string? Semaforo { get; init; }
    public bool Concluido { get; init; }
    public IReadOnlyList<CommentDto> Comentarios { get; init; } = [];
}
public sealed record PiapBriefDto
{
    public long Id { get; init; }
    public string? Problema { get; init; }
    public string? Status { get; init; }
    public int? PlantaId { get; init; }
}
public sealed record EscalationLinkDto
{
    public long Id { get; init; }
    public string? NivelOrigem { get; init; }
    public string? NivelDestino { get; init; }
    public long? CampoEscalonadoId { get; init; }
}
public sealed record EscalationDto
{
    public long Id { get; init; }
    public long PiapId { get; init; }
    public string? NivelOrigem { get; init; }
    public string? NivelDestino { get; init; }
    public long? CampoEscalonadoId { get; init; }
    public EscalationLinkDto? EscalonamentoAnterior { get; init; }
    public string? Motivo { get; init; }
    public string? CriadoEm { get; init; }
    public PiapBriefDto? PiapResumo { get; init; }
}
public sealed record PiapDto
{
    public long Id { get; init; }
    public int? PlantaId { get; init; }
    public long? ReuniaoId { get; init; }
    public int? CriadoPorId { get; init; }
    public PersonDto? CriadoPor { get; init; }
    public string? Problema { get; init; }
    public string? Impacto { get; init; }
    public string? AcaoImediata { get; init; }
    public bool Top3 { get; init; }
    public bool GoAndSee { get; init; }
    public bool SuporteSolicitado { get; init; }
    public string? Status { get; init; }
    public string? CriadoEm { get; init; }
    public IReadOnlyList<EscalationDto> Escalonamentos { get; init; } = [];
    public IReadOnlyList<CommentDto> Comentarios { get; init; } = [];
    public IReadOnlyList<string> AlertasRastreabilidade { get; init; } = [];
}
public sealed record SnapshotDto
{
    public long Id { get; init; }
    public int PlantaId { get; init; }
    public string Periodo { get; init; } = "";
    public double? Delay { get; init; }
    public double? SpeedLoss { get; init; }
    public double? Waste { get; init; }
    public double? Oee { get; init; }
    public string? Tendencia { get; init; }
    public bool Recalculado { get; init; }
    public IReadOnlyList<IndicatorDto> Kpis { get; init; } = [];
}
public sealed record DashboardDto
{
    public PlantDto Planta { get; init; } = new();
    public IReadOnlyList<SnapshotDto> Snapshots { get; init; } = [];
    public double TempoMs { get; init; }
    public int ConsultasSql { get; init; }
}
public sealed record MeetingSummaryDto
{
    public MeetingDto Reuniao { get; init; } = new();
    public int TempoTotalPilaresSegundos { get; init; }
    public IReadOnlyList<ParticipantDto> Participantes { get; init; } = [];
    public IReadOnlyList<PillarDto> Pilares { get; init; } = [];
    public IReadOnlyList<IndicatorDto> Indicadores { get; init; } = [];
    public IReadOnlyList<ActionPlanDto> PlanosAcao { get; init; } = [];
    public IReadOnlyList<PiapDto> Piaps { get; init; } = [];
    public IReadOnlyList<CommentDto> Comentarios { get; init; } = [];
    public double TempoMs { get; init; }
    public int ConsultasSql { get; init; }
}
