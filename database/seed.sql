\set ON_ERROR_STOP on
BEGIN;
\i /seed/schema.sql
\copy planta(id,nome,codigo,ativa) FROM '/seed/dados/planta.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy pessoa(id,nome,email,cargo,planta_id) FROM '/seed/dados/pessoa.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy pilar(id,descricao,ordem) FROM '/seed/dados/pilar.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy indicador(id,nome,unidade,meta,limite_verde,limite_amarelo) FROM '/seed/dados/indicador.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy reuniao(id,planta_id,nivel,data_reuniao,dia_semana,inicio,fim,status,campo_timer_segundos,resumo_texto) FROM '/seed/dados/reuniao.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy reuniao_usuario(reuniao_id,pessoa_id,presente,papel) FROM '/seed/dados/reuniao_usuario.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy reuniao_pilar(reuniao_id,pilar_id,timer_segundos,observacao) FROM '/seed/dados/reuniao_pilar.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy indicador_valor(id,planta_id,reuniao_id,indicador_id,periodo,real,acumulado,override_valor,origem,payload) FROM '/seed/dados/indicador_valor.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy meta_indicador(id,planta_id,indicador_id,periodo,valor,tipo_periodo) FROM '/seed/dados/meta_indicador.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy dashboard_snapshot(id,planta_id,periodo,delay,speed_loss,waste,oee,kpi_json,recalculado) FROM '/seed/dados/dashboard_snapshot.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy plano_acao(id,reuniao_id,planta_id,dono_id,descricao,prazo,status,semaforo,concluido) FROM '/seed/dados/plano_acao.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy piap(id,planta_id,reuniao_id,criado_por,problema,impacto,acao_imediata,top3,go_and_see,suporte_solicitado,status,criado_em) FROM '/seed/dados/piap.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy escalonamento(id,piap_id,nivel_origem,nivel_destino,campo_escalonado_id,motivo,criado_em) FROM '/seed/dados/escalonamento.csv' WITH (FORMAT csv, HEADER true, NULL '')
\copy comentario(id,entidade_tipo,entidade_id,pessoa_id,texto,criado_em) FROM '/seed/dados/comentario.csv' WITH (FORMAT csv, HEADER true, NULL '')
DO $$
DECLARE tablename text;
BEGIN
  FOREACH tablename IN ARRAY ARRAY['planta','pessoa','pilar','indicador','reuniao','indicador_valor','meta_indicador','dashboard_snapshot','plano_acao','piap','escalonamento','comentario']
  LOOP
    EXECUTE format('SELECT setval(pg_get_serial_sequence(%L, ''id''), COALESCE(MAX(id),1), COUNT(*) > 0) FROM %I', tablename, tablename);
  END LOOP;
END $$;
COMMIT;
ANALYZE;
