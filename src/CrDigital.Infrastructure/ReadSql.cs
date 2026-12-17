namespace CrDigital.Infrastructure;

// Each query enriches a bounded set. Child collections are never joined to each
// other, avoiding both network N+1 calls and inflated aggregates from 1:N joins.
internal static class ReadSql
{
    public const string Plants = "SELECT id, nome, codigo, COALESCE(ativa, false) AS ativa FROM planta ORDER BY nome, id";

    public const string Meetings = """
        WITH page AS (
            SELECT r.* FROM reuniao r
            WHERE (@planta::integer IS NULL OR r.planta_id = @planta)
              AND (@nivel::text IS NULL OR r.nivel = @nivel)
              AND (@turno::text IS NULL
                   OR (@turno = 'A' AND EXTRACT(HOUR FROM r.inicio) >= 6 AND EXTRACT(HOUR FROM r.inicio) < 14)
                   OR (@turno = 'B' AND EXTRACT(HOUR FROM r.inicio) >= 14 AND EXTRACT(HOUR FROM r.inicio) < 22)
                   OR (@turno = 'C' AND (EXTRACT(HOUR FROM r.inicio) >= 22 OR EXTRACT(HOUR FROM r.inicio) < 6)))
            ORDER BY r.id LIMIT @take OFFSET @skip
        )
        SELECT r.*, p.nome AS planta_nome, p.codigo AS planta_codigo,
            a.total_participantes, a.total_presentes, b.total_piaps, c.total_planos_abertos
        FROM page r
        LEFT JOIN planta p ON p.id = r.planta_id
        LEFT JOIN LATERAL (
            SELECT COUNT(*)::integer AS total_participantes,
                   COUNT(*) FILTER (WHERE presente)::integer AS total_presentes
            FROM reuniao_usuario WHERE reuniao_id = r.id
        ) a ON true
        LEFT JOIN LATERAL (
            SELECT COUNT(*)::integer AS total_piaps FROM piap WHERE reuniao_id = r.id
        ) b ON true
        LEFT JOIN LATERAL (
            SELECT COUNT(*) FILTER (WHERE NOT COALESCE(concluido, false)
                AND COALESCE(status, '') NOT IN ('CONCLUIDO', 'CANCELADO'))::integer AS total_planos_abertos
            FROM plano_acao WHERE reuniao_id = r.id
        ) c ON true
        ORDER BY r.id
        """;

    public const string Meeting = """
        SELECT r.*, p.nome AS planta_nome, p.codigo AS planta_codigo, COALESCE(p.ativa, false) AS planta_ativa
        FROM reuniao r LEFT JOIN planta p ON p.id = r.planta_id WHERE r.id = @id
        """;
    public const string Participants = """
        SELECT u.pessoa_id, u.presente, u.papel, p.nome, p.email, p.cargo
        FROM reuniao_usuario u LEFT JOIN pessoa p ON p.id = u.pessoa_id
        WHERE u.reuniao_id = @id ORDER BY p.nome, u.pessoa_id
        """;
    public const string Pillars = """
        SELECT r.pilar_id, p.descricao, p.ordem, r.timer_segundos, r.observacao
        FROM reuniao_pilar r JOIN pilar p ON p.id = r.pilar_id
        WHERE r.reuniao_id = @id ORDER BY p.ordem, p.id
        """;

    // For the meeting summary preserve all measurements. The reference's dataset
    // contains repeated readings of only one KPI per meeting; never invent values.
    public const string MeetingIndicators = """
        SELECT v.id AS medicao_id, v.indicador_id, i.nome, i.unidade, v.periodo,
               v.real, v.acumulado, v.override_valor, v.origem,
               v.payload->>'justificativa' AS justificativa,
               i.meta AS meta_padrao, i.limite_verde, i.limite_amarelo,
               m.valor AS meta_periodo, m.id AS meta_id
        FROM indicador_valor v JOIN indicador i ON i.id = v.indicador_id
        LEFT JOIN LATERAL (
            SELECT id, valor FROM meta_indicador
            WHERE planta_id = v.planta_id AND indicador_id = v.indicador_id
              AND periodo = v.periodo AND tipo_periodo = 'DIA'
            ORDER BY id DESC LIMIT 1
        ) m ON true
        WHERE v.reuniao_id = @id ORDER BY v.indicador_id, v.id
        """;
    public const string Plans = """
        SELECT a.*, p.nome AS dono_nome, p.cargo AS dono_cargo
        FROM plano_acao a LEFT JOIN pessoa p ON p.id = a.dono_id
        WHERE a.reuniao_id = @id ORDER BY a.prazo NULLS LAST, a.id
        """;
    public const string PiapSelect = """
        SELECT a.*, p.nome AS autor_nome, p.cargo AS autor_cargo
        FROM piap a LEFT JOIN pessoa p ON p.id = a.criado_por
        """;
    public const string PiapPage = PiapSelect + """

        WHERE (@planta::integer IS NULL OR a.planta_id = @planta)
          AND (@status::text IS NULL OR a.status = @status)
          AND (@top3::boolean IS NULL OR a.top3 = @top3)
        ORDER BY a.id LIMIT @take OFFSET @skip
        """;
    public const string PiapEscalations = """
        SELECT e.*, ant.id AS anterior_id, ant.nivel_origem AS anterior_origem, ant.nivel_destino AS anterior_destino,
               ant.campo_escalonado_id AS anterior_campo_escalonado_id
        FROM escalonamento e
        LEFT JOIN escalonamento ant ON ant.id = e.campo_escalonado_id AND ant.piap_id = e.piap_id
        WHERE e.piap_id = ANY(@ids) ORDER BY e.piap_id, e.id
        """;
    public const string Comments = """
        SELECT * FROM (
          SELECT c.*, p.nome AS autor,
                 row_number() OVER (PARTITION BY c.entidade_id ORDER BY c.criado_em DESC, c.id DESC) AS pos
          FROM comentario c LEFT JOIN pessoa p ON p.id = c.pessoa_id
          WHERE c.entidade_tipo = @tipo AND c.entidade_id = ANY(@ids)
        ) ranked WHERE @limite::integer IS NULL OR pos <= @limite
        ORDER BY entidade_id, criado_em DESC, id DESC
        """;
    public const string EscalationPage = """
        SELECT e.*, p.problema, p.status AS piap_status, p.planta_id,
               ant.id AS anterior_id, ant.nivel_origem AS anterior_origem, ant.nivel_destino AS anterior_destino,
               ant.campo_escalonado_id AS anterior_campo_escalonado_id
        FROM escalonamento e LEFT JOIN piap p ON p.id = e.piap_id
        LEFT JOIN escalonamento ant ON ant.id = e.campo_escalonado_id AND ant.piap_id = e.piap_id
        WHERE (@origem::text IS NULL OR e.nivel_origem = @origem)
          AND (@destino::text IS NULL OR e.nivel_destino = @destino)
          AND (@planta::integer IS NULL OR p.planta_id = @planta)
        ORDER BY e.id LIMIT @take OFFSET @skip
        """;
    public const string Snapshots = """
        SELECT id, planta_id, periodo, delay, speed_loss, waste, oee, recalculado,
               COALESCE(kpi_json->>'tendencia', kpi_json->>'trend', 'ESTAVEL') AS tendencia
        FROM dashboard_snapshot WHERE planta_id = @planta
        ORDER BY periodo DESC, id DESC LIMIT @take
        """;
    // Highest id is a documented deterministic tie-break, NOT proof of business recency.
    // Cross join produces one nullable measurement per indicator/date, including absent KPIs.
    public const string DashboardIndicators = """
        SELECT v.id AS medicao_id, i.id AS indicador_id, i.nome, i.unidade, dates.periodo,
               v.real, v.acumulado, v.override_valor, v.origem,
               v.payload->>'justificativa' AS justificativa,
               i.meta AS meta_padrao, i.limite_verde, i.limite_amarelo,
               m.valor AS meta_periodo, m.id AS meta_id
        FROM unnest(@periodos::date[]) AS dates(periodo) CROSS JOIN indicador i
        LEFT JOIN LATERAL (
            SELECT id, real, acumulado, override_valor, origem, payload FROM indicador_valor
            WHERE planta_id = @planta AND periodo = dates.periodo AND indicador_id = i.id
            ORDER BY id DESC LIMIT 1
        ) v ON true
        LEFT JOIN LATERAL (
            SELECT id, valor FROM meta_indicador
            WHERE planta_id = @planta AND periodo = dates.periodo AND indicador_id = i.id AND tipo_periodo = 'DIA'
            ORDER BY id DESC LIMIT 1
        ) m ON true
        WHERE i.ativo = true ORDER BY dates.periodo DESC, i.id
        """;
}
