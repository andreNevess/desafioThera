SELECT v.id AS medicao_id, i.id AS indicador_id, i.nome, i.unidade, dates.periodo,
       v.real, v.acumulado, v.override_valor, v.origem,
       v.payload->>'justificativa' AS justificativa,
       i.meta AS meta_padrao, i.limite_verde, i.limite_amarelo,
       m.valor AS meta_periodo, m.id AS meta_id
FROM unnest(ARRAY(SELECT DISTINCT periodo FROM (SELECT periodo FROM dashboard_snapshot WHERE planta_id = 1 ORDER BY periodo DESC, id DESC LIMIT 10) selected)::date[]) AS dates(periodo) CROSS JOIN indicador i
LEFT JOIN LATERAL (
    SELECT id, real, acumulado, override_valor, origem, payload FROM indicador_valor
    WHERE planta_id = 1 AND periodo = dates.periodo AND indicador_id = i.id
    ORDER BY id DESC LIMIT 1
) v ON true
LEFT JOIN LATERAL (
    SELECT id, valor FROM meta_indicador
    WHERE planta_id = 1 AND periodo = dates.periodo AND indicador_id = i.id AND tipo_periodo = 'DIA'
    ORDER BY id DESC LIMIT 1
) m ON true
WHERE i.ativo = true ORDER BY dates.periodo DESC, i.id;
