SELECT * FROM (
  SELECT c.*, p.nome AS autor,
         row_number() OVER (PARTITION BY c.entidade_id ORDER BY c.criado_em DESC, c.id DESC) AS pos
  FROM comentario c LEFT JOIN pessoa p ON p.id = c.pessoa_id
  WHERE c.entidade_tipo = 'PIAP' AND c.entidade_id = ANY(ARRAY[1,2,3,4,5,6,7,8,9,10,11,12]::bigint[])
) ranked WHERE 5::integer IS NULL OR pos <= 5
ORDER BY entidade_id, criado_em DESC, id DESC;
