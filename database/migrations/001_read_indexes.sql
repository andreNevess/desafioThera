-- Additive, repeatable indexes for the supplied PostgreSQL 16 schema.
-- No UNIQUE constraint is added: the supplied fixture contains duplicate targets/snapshots.
-- Existing composite primary keys already index meeting attendance and pillars by reuniao_id.
CREATE INDEX IF NOT EXISTS ix_reuniao_planta_id ON reuniao (planta_id, id);
CREATE INDEX IF NOT EXISTS ix_reuniao_planta_nivel_id ON reuniao (planta_id, nivel, id);
CREATE INDEX IF NOT EXISTS ix_snapshot_planta_periodo_id ON dashboard_snapshot (planta_id, periodo DESC, id DESC);
CREATE INDEX IF NOT EXISTS ix_valor_planta_periodo_indicador ON indicador_valor (planta_id, periodo, indicador_id, id DESC);
CREATE INDEX IF NOT EXISTS ix_valor_reuniao ON indicador_valor (reuniao_id, indicador_id, id DESC);
CREATE INDEX IF NOT EXISTS ix_meta_planta_indicador_periodo_tipo ON meta_indicador (planta_id, indicador_id, periodo, tipo_periodo, id DESC);
CREATE INDEX IF NOT EXISTS ix_piap_reuniao ON piap (reuniao_id, id);
CREATE INDEX IF NOT EXISTS ix_piap_planta ON piap (planta_id, id);
CREATE INDEX IF NOT EXISTS ix_plano_reuniao ON plano_acao (reuniao_id, id);
CREATE INDEX IF NOT EXISTS ix_escalonamento_piap ON escalonamento (piap_id, id);
CREATE INDEX IF NOT EXISTS ix_comentario_entidade_data ON comentario (entidade_tipo, entidade_id, criado_em DESC, id DESC);
