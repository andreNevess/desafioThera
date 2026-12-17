using System.Globalization;
using CrDigital.Core;
using Npgsql;
using NpgsqlTypes;

namespace CrDigital.Infrastructure;

/// <summary>Explicit, parameterized read models. Scoped lifetime keeps SQL telemetry request-local.</summary>
public sealed class PostgresQueries(NpgsqlDataSource dataSource) : ICrDigitalQueries
{
    public int QueryCount { get; private set; }

    public async Task<bool> HealthAsync(CancellationToken ct)
    {
        await using var command = dataSource.CreateCommand("SELECT 1");
        command.CommandTimeout = 3;
        QueryCount++;
        return (int?)await command.ExecuteScalarAsync(ct) == 1;
    }

    public async Task<IReadOnlyList<PlantDto>> GetPlantsAsync(CancellationToken ct) =>
        await ReadAsync(ReadSql.Plants, MapPlant, ct);

    public async Task<QueryPage<MeetingDto>> GetMeetingsAsync(MeetingFilter filter, CancellationToken ct)
    {
        var rows = await ReadAsync(ReadSql.Meetings, r => MapMeeting(r) with
        {
            TotalParticipantes = Int(r, "total_participantes"),
            TotalPresentes = Int(r, "total_presentes"),
            TotalPiaps = Int(r, "total_piaps"),
            TotalPlanosAbertos = Int(r, "total_planos_abertos")
        }, ct, P("planta", NpgsqlDbType.Integer, filter.PlantaId),
            P("nivel", NpgsqlDbType.Text, filter.Nivel), P("turno", NpgsqlDbType.Text, filter.Turno),
            P("take", NpgsqlDbType.Integer, filter.Page.Tamanho + 1), P("skip", NpgsqlDbType.Integer, filter.Page.Offset));
        return Page(rows, filter.Page);
    }

    public async Task<MeetingSummaryDto?> GetMeetingSummaryAsync(long id, CancellationToken ct)
    {
        var meetings = await ReadAsync(ReadSql.Meeting, r => MapMeeting(r) with
        {
            Planta = NullableInt(r, "planta_id") is { } plantId ? new PlantDto
            {
                Id = plantId, Nome = Text(r, "planta_nome") ?? "", Codigo = Text(r, "planta_codigo") ?? "",
                Ativa = Bool(r, "planta_ativa")
            } : null
        }, ct, Id(id));
        if (meetings.Count == 0) return null;
        var participants = await ReadAsync(ReadSql.Participants, r => new ParticipantDto
        {
            PessoaId = Int(r, "pessoa_id"), Nome = Text(r, "nome"), Email = Text(r, "email"),
            Cargo = Text(r, "cargo"), Presente = Bool(r, "presente"), Papel = Text(r, "papel")
        }, ct, Id(id));
        var pillars = await ReadAsync(ReadSql.Pillars, r => new PillarDto
        {
            PilarId = Int(r, "pilar_id"), Descricao = Text(r, "descricao") ?? "", Ordem = Int(r, "ordem"),
            TimerSegundos = Int(r, "timer_segundos"), Observacao = Text(r, "observacao")
        }, ct, Id(id));
        var indicators = await ReadAsync(ReadSql.MeetingIndicators, MapIndicator, ct, Id(id));
        var plans = await ReadAsync(ReadSql.Plans, r => new ActionPlanDto
        {
            Id = Long(r, "id"), Descricao = Text(r, "descricao"), Prazo = Date(r, "prazo"),
            Status = Text(r, "status"), Semaforo = Text(r, "semaforo"), Concluido = Bool(r, "concluido"),
            Dono = NullableInt(r, "dono_id") is { } ownerId ? new PersonDto
            { Id = ownerId, Nome = Text(r, "dono_nome"), Cargo = Text(r, "dono_cargo") } : null
        }, ct, Id(id));
        var piaps = await ReadAsync(ReadSql.PiapSelect + " WHERE a.reuniao_id = @id ORDER BY a.id", MapPiap, ct, Id(id));
        var escalations = await ReadEscalationsAsync(piaps.Select(x => x.Id).ToArray(), ct);
        var comments = await ReadAsync("""
            SELECT c.*, p.nome AS autor FROM comentario c LEFT JOIN pessoa p ON p.id = c.pessoa_id
            WHERE (c.entidade_tipo = 'REUNIAO' AND c.entidade_id = @id)
               OR (c.entidade_tipo = 'PLANO' AND c.entidade_id = ANY(@planos))
               OR (c.entidade_tipo = 'PIAP' AND c.entidade_id = ANY(@piaps))
            ORDER BY c.criado_em DESC, c.id DESC
            """, MapCommentRow, ct, Id(id), Ids("planos", plans.Select(x => x.Id).ToArray()), Ids("piaps", piaps.Select(x => x.Id).ToArray()));
        var groupedComments = comments.ToLookup(x => (x.Type, x.EntityId), x => x.Comment);
        var groupedEscalations = escalations.ToLookup(x => x.PiapId);
        var enrichedPiaps = piaps.Select(x => EnrichPiap(x, groupedEscalations[x.Id].ToArray(),
            groupedComments[("PIAP", x.Id)].ToArray())).ToArray();
        return new MeetingSummaryDto
        {
            Reuniao = meetings[0] with
            {
                TotalParticipantes = participants.Count, TotalPresentes = participants.Count(x => x.Presente),
                TotalPiaps = piaps.Count,
                TotalPlanosAbertos = plans.Count(x => !x.Concluido && x.Status is not ("CONCLUIDO" or "CANCELADO"))
            },
            TempoTotalPilaresSegundos = pillars.Sum(x => x.TimerSegundos), Participantes = participants,
            Pilares = pillars, Indicadores = indicators,
            PlanosAcao = plans.Select(x => x with { Comentarios = groupedComments[("PLANO", x.Id)].ToArray() }).ToArray(),
            Piaps = enrichedPiaps, Comentarios = groupedComments[("REUNIAO", id)].ToArray()
        };
    }

    public async Task<DashboardDto?> GetDashboardAsync(int plantaId, int dias, CancellationToken ct)
    {
        var plants = await ReadAsync("SELECT id, nome, codigo, COALESCE(ativa, false) AS ativa FROM planta WHERE id = @planta",
            MapPlant, ct, P("planta", NpgsqlDbType.Integer, plantaId));
        if (plants.Count == 0) return null;
        var snapshots = await ReadAsync(ReadSql.Snapshots, r => new SnapshotDto
        {
            Id = Long(r, "id"), PlantaId = Int(r, "planta_id"), Periodo = Date(r, "periodo") ?? "",
            Delay = Number(r, "delay"), SpeedLoss = Number(r, "speed_loss"), Waste = Number(r, "waste"), Oee = Number(r, "oee"),
            Tendencia = Text(r, "tendencia"), Recalculado = Bool(r, "recalculado")
        }, ct, P("planta", NpgsqlDbType.Integer, plantaId), P("take", NpgsqlDbType.Integer, dias));
        if (snapshots.Count == 0) return new DashboardDto { Planta = plants[0] };
        var periods = snapshots.Select(x => DateOnly.ParseExact(x.Periodo, "yyyy-MM-dd", CultureInfo.InvariantCulture)).Distinct().ToArray();
        var indicators = await ReadAsync(ReadSql.DashboardIndicators, MapIndicator, ct,
            P("planta", NpgsqlDbType.Integer, plantaId), P("periodos", NpgsqlDbType.Array | NpgsqlDbType.Date, periods));
        var grouped = indicators.ToLookup(x => x.Periodo);
        return new DashboardDto
        {
            Planta = plants[0], Snapshots = snapshots.Select(x => x with { Kpis = grouped[x.Periodo].ToArray() }).ToArray()
        };
    }

    public async Task<QueryPage<PiapDto>> GetPiapsAsync(PiapFilter filter, CancellationToken ct)
    {
        var rows = await ReadAsync(ReadSql.PiapPage, MapPiap, ct,
            P("planta", NpgsqlDbType.Integer, filter.PlantaId), P("status", NpgsqlDbType.Text, filter.Status),
            P("top3", NpgsqlDbType.Boolean, filter.Top3), P("take", NpgsqlDbType.Integer, filter.Page.Tamanho + 1),
            P("skip", NpgsqlDbType.Integer, filter.Page.Offset));
        var page = Page(rows, filter.Page);
        return page with { Items = await EnrichPiapsAsync(page.Items, 5, ct) };
    }

    public async Task<PiapDto?> GetPiapAsync(long id, CancellationToken ct)
    {
        var rows = await ReadAsync(ReadSql.PiapSelect + " WHERE a.id = @id", MapPiap, ct, Id(id));
        if (rows.Count == 0) return null;
        return (await EnrichPiapsAsync(rows, null, ct))[0];
    }

    public async Task<QueryPage<EscalationDto>> GetEscalationsAsync(EscalationFilter filter, CancellationToken ct)
    {
        var rows = await ReadAsync(ReadSql.EscalationPage, r => MapEscalation(r) with
        {
            PiapResumo = new PiapBriefDto
            {
                Id = Long(r, "piap_id"), Problema = Text(r, "problema"), Status = Text(r, "piap_status"),
                PlantaId = NullableInt(r, "planta_id")
            }
        }, ct, P("origem", NpgsqlDbType.Text, filter.NivelOrigem), P("destino", NpgsqlDbType.Text, filter.NivelDestino),
            P("planta", NpgsqlDbType.Integer, filter.PlantaId), P("take", NpgsqlDbType.Integer, filter.Page.Tamanho + 1),
            P("skip", NpgsqlDbType.Integer, filter.Page.Offset));
        return Page(rows, filter.Page);
    }

    private async Task<IReadOnlyList<PiapDto>> EnrichPiapsAsync(IReadOnlyList<PiapDto> rows, int? commentLimit, CancellationToken ct)
    {
        if (rows.Count == 0) return rows;
        var ids = rows.Select(x => x.Id).ToArray();
        var escalations = (await ReadEscalationsAsync(ids, ct)).ToLookup(x => x.PiapId);
        var comments = (await ReadAsync(ReadSql.Comments, MapCommentRow, ct, Ids("ids", ids),
            P("tipo", NpgsqlDbType.Text, "PIAP"), P("limite", NpgsqlDbType.Integer, commentLimit)))
            .ToLookup(x => x.EntityId, x => x.Comment);
        return rows.Select(x => EnrichPiap(x, escalations[x.Id].ToArray(), comments[x.Id].ToArray())).ToArray();
    }

    private async Task<List<EscalationDto>> ReadEscalationsAsync(long[] ids, CancellationToken ct) =>
        ids.Length == 0 ? [] : await ReadAsync(ReadSql.PiapEscalations, MapEscalation, ct, Ids("ids", ids));

    private static PiapDto EnrichPiap(PiapDto piap, IReadOnlyList<EscalationDto> escalations, IReadOnlyList<CommentDto> comments) =>
        piap with { Escalonamentos = escalations, Comentarios = comments,
            AlertasRastreabilidade = EscalationPolicy.ValidateChain(escalations, piap.Id) };

    private static QueryPage<T> Page<T>(List<T> rows, PageRequest request) =>
        new(rows.Take(request.Tamanho).ToArray(), rows.Count > request.Tamanho);

    private async Task<List<T>> ReadAsync<T>(string sql, Func<NpgsqlDataReader, T> map, CancellationToken ct,
        params NpgsqlParameter[] parameters)
    {
        await using var command = dataSource.CreateCommand(sql);
        command.Parameters.AddRange(parameters);
        QueryCount++;
        await using var reader = await command.ExecuteReaderAsync(ct);
        var rows = new List<T>();
        while (await reader.ReadAsync(ct)) rows.Add(map(reader));
        return rows;
    }

    private static PlantDto MapPlant(NpgsqlDataReader r) => new()
    { Id = Int(r, "id"), Nome = Text(r, "nome") ?? "", Codigo = Text(r, "codigo") ?? "", Ativa = Bool(r, "ativa") };

    private static MeetingDto MapMeeting(NpgsqlDataReader r) => new()
    {
        Id = Long(r, "id"), PlantaId = NullableInt(r, "planta_id"),
        PlantaNome = Text(r, "planta_nome") is { } plantName ?
            plantName + (Text(r, "planta_codigo") is { } code ? $" ({code})" : "") : null,
        Nivel = Text(r, "nivel") ?? "", DataReuniao = Date(r, "data_reuniao") ?? "", DiaSemana = Text(r, "dia_semana"),
        Inicio = Timestamp(r, "inicio"), Fim = Timestamp(r, "fim"), Status = Text(r, "status"),
        CampoTimerSegundos = Int(r, "campo_timer_segundos"), ResumoTexto = Text(r, "resumo_texto")
    };

    private static PiapDto MapPiap(NpgsqlDataReader r) => new()
    {
        Id = Long(r, "id"), PlantaId = NullableInt(r, "planta_id"), ReuniaoId = NullableLong(r, "reuniao_id"),
        CriadoPorId = NullableInt(r, "criado_por"),
        CriadoPor = NullableInt(r, "criado_por") is { } personId ? new PersonDto
        { Id = personId, Nome = Text(r, "autor_nome"), Cargo = Text(r, "autor_cargo") } : null,
        Problema = Text(r, "problema"), Impacto = Text(r, "impacto"), AcaoImediata = Text(r, "acao_imediata"),
        Top3 = Bool(r, "top3"), GoAndSee = Bool(r, "go_and_see"), SuporteSolicitado = Bool(r, "suporte_solicitado"),
        Status = Text(r, "status"), CriadoEm = Timestamp(r, "criado_em")
    };

    private static EscalationDto MapEscalation(NpgsqlDataReader r) => new()
    {
        Id = Long(r, "id"), PiapId = Long(r, "piap_id"), NivelOrigem = Text(r, "nivel_origem"),
        NivelDestino = Text(r, "nivel_destino"), CampoEscalonadoId = NullableLong(r, "campo_escalonado_id"),
        EscalonamentoAnterior = NullableLong(r, "anterior_id") is { } previousId ? new EscalationLinkDto
        { Id = previousId, NivelOrigem = Text(r, "anterior_origem"), NivelDestino = Text(r, "anterior_destino"),
          CampoEscalonadoId = NullableLong(r, "anterior_campo_escalonado_id") } : null,
        Motivo = Text(r, "motivo"), CriadoEm = Timestamp(r, "criado_em")
    };

    private static IndicatorDto MapIndicator(NpgsqlDataReader r)
    {
        var real = Number(r, "real");
        var rawOverride = Text(r, "override_valor");
        var effective = IndicatorPolicy.Resolve(real, rawOverride);
        var name = Text(r, "nome") ?? "";
        var green = Number(r, "limite_verde");
        var yellow = Number(r, "limite_amarelo");
        var meta = IndicatorPolicy.Resolve(null, Text(r, "meta_periodo")).OverrideValue ?? Number(r, "meta_padrao");
        return new IndicatorDto
        {
            Id = NullableLong(r, "medicao_id"), MedicaoId = NullableLong(r, "medicao_id"),
            IndicadorId = Int(r, "indicador_id"), Nome = name, Unidade = Text(r, "unidade"), Periodo = Date(r, "periodo"),
            Real = real, Acumulado = Number(r, "acumulado"), OverrideValor = effective.OverrideValue,
            OverrideOriginal = rawOverride, JustificativaOverride = Text(r, "justificativa"), OverrideSituacao = effective.OverrideStatus,
            ValorEfetivo = effective.Value, Meta = meta, LimiteVerde = green, LimiteAmarelo = yellow,
            Origem = Text(r, "origem"), Semaforo = IndicatorPolicy.Classify(name, effective.Value, green, yellow),
            Disponivel = effective.Value.HasValue
        };
    }

    private sealed record CommentRow(string Type, long EntityId, CommentDto Comment);
    private static CommentRow MapCommentRow(NpgsqlDataReader r) => new(Text(r, "entidade_tipo") ?? "", Long(r, "entidade_id"), new()
    { Id = Long(r, "id"), Autor = Text(r, "autor"), Texto = Text(r, "texto"), CriadoEm = Timestamp(r, "criado_em") });

    private static NpgsqlParameter P(string name, NpgsqlDbType type, object? value) => new(name, type) { Value = value ?? DBNull.Value };
    private static NpgsqlParameter Id(long id) => P("id", NpgsqlDbType.Bigint, id);
    private static NpgsqlParameter Ids(string name, long[] ids) => P(name, NpgsqlDbType.Array | NpgsqlDbType.Bigint, ids);
    private static string? Text(NpgsqlDataReader r, string name) => r[name] is DBNull ? null : Convert.ToString(r[name], CultureInfo.InvariantCulture);
    private static int Int(NpgsqlDataReader r, string name) => NullableInt(r, name) ?? 0;
    private static int? NullableInt(NpgsqlDataReader r, string name) => r[name] is DBNull ? null : Convert.ToInt32(r[name], CultureInfo.InvariantCulture);
    private static long Long(NpgsqlDataReader r, string name) => NullableLong(r, name) ?? 0;
    private static long? NullableLong(NpgsqlDataReader r, string name) => r[name] is DBNull ? null : Convert.ToInt64(r[name], CultureInfo.InvariantCulture);
    private static bool Bool(NpgsqlDataReader r, string name) => r[name] is not DBNull && Convert.ToBoolean(r[name], CultureInfo.InvariantCulture);
    private static double? Number(NpgsqlDataReader r, string name)
    {
        if (r[name] is DBNull) return null;
        var value = Convert.ToDouble(r[name], CultureInfo.InvariantCulture);
        return double.IsFinite(value) ? value : null;
    }
    private static string? Date(NpgsqlDataReader r, string name) => r[name] switch
    {
        DBNull => null,
        DateOnly d => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        DateTime d => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        _ => throw new InvalidOperationException($"Unexpected database date type for {name}.")
    };
    // Source columns are timestamp WITHOUT time zone. Keep the wall-clock value;
    // a Z suffix would invent a timezone absent from the legacy contract/schema.
    private static string? Timestamp(NpgsqlDataReader r, string name) => r[name] is DBNull ? null :
        ((DateTime)r[name]).ToString("yyyy-MM-dd'T'HH:mm:ss", CultureInfo.InvariantCulture);
}
