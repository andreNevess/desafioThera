WITH page AS (
    SELECT r.* FROM reuniao r
    WHERE (1::integer IS NULL OR r.planta_id = 1)
      AND (NULL::text IS NULL OR r.nivel = NULL)
      AND (NULL::text IS NULL
           OR (NULL = 'A' AND EXTRACT(HOUR FROM r.inicio) >= 6 AND EXTRACT(HOUR FROM r.inicio) < 14)
           OR (NULL = 'B' AND EXTRACT(HOUR FROM r.inicio) >= 14 AND EXTRACT(HOUR FROM r.inicio) < 22)
           OR (NULL = 'C' AND (EXTRACT(HOUR FROM r.inicio) >= 22 OR EXTRACT(HOUR FROM r.inicio) < 6)))
    ORDER BY r.id LIMIT 13 OFFSET 0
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
ORDER BY r.id;
