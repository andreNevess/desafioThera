INSERT INTO planta(id,nome,codigo) VALUES (1,'Planta de teste','TESTE'), (2,'Outra planta','OUTRA'), (3,'Planta sem histórico','VAZIA');
INSERT INTO pessoa(id,nome,email,cargo,planta_id) VALUES (1,'Ana','ana@example.test','Facilitadora',1),(2,'Bruno','bruno@example.test','Operador',1),(3,'Carla','carla@example.test','Gerente',2);
INSERT INTO pilar(id,descricao,ordem) VALUES (1,'Qualidade',2),(2,'Segurança',1);
INSERT INTO indicador(id,nome,unidade,meta,limite_verde,limite_amarelo) VALUES (1,'Delay','%',8,4,8),(2,'Speed Loss','%',10,5,10),(3,'Waste','%',5,2.5,5),(4,'OEE','%',85,85,75);
INSERT INTO reuniao(id,planta_id,nivel,data_reuniao,dia_semana,inicio,fim,status,campo_timer_segundos,resumo_texto) VALUES
(1,1,'N1','2026-06-01','segunda-feira','2026-06-01 08:00','2026-06-01 08:30','CONCLUIDA',1800,'Reunião com quatro indicadores e duas presenças'),
(2,1,'N2','2026-06-02','terça-feira','2026-06-02 08:00',NULL,'EM_ANDAMENTO',60,'Reunião sem indicadores'),
(3,2,'N1','2026-06-01','segunda-feira','2026-06-01 15:00','2026-06-01 15:30','CONCLUIDA',1800,'Outra planta');
INSERT INTO reuniao_usuario VALUES (1,1,true,'Facilitador'),(1,2,false,'Participante'),(3,3,true,'Facilitador');
INSERT INTO reuniao_pilar VALUES (1,1,90,'Observação qualidade'),(1,2,60,'Observação segurança');
INSERT INTO indicador_valor(id,planta_id,reuniao_id,indicador_id,periodo,real,acumulado,override_valor,origem,payload) VALUES
(1,1,1,1,'2026-06-01',5,5,NULL,'SENSOR','{}'),
(2,1,1,2,'2026-06-01',6,6,'0','MANUAL','{"justificativa":"Contingência verificada"}'),
(3,1,1,3,'2026-06-01',4,4,'2,5','MANUAL','{"justificativa":"Ajuste de laboratório"}'),
(4,1,1,4,'2026-06-01',80,80,NULL,'SENSOR','{}'),
(5,2,3,4,'2026-06-01',95,95,NULL,'SENSOR','{}');
INSERT INTO meta_indicador(id,planta_id,indicador_id,periodo,valor,tipo_periodo) VALUES
(1,1,4,'2026-06-01','81','DIA'),(2,1,4,'2026-06-01','86','DIA'),(3,1,4,'2026-06-01','99','MES');
INSERT INTO dashboard_snapshot(id,planta_id,periodo,delay,speed_loss,waste,oee,kpi_json) VALUES
(1,1,'2026-06-01',5,6,4,80,'{"tendencia":"ESTAVEL"}'),(2,1,'2026-06-01',5,6,4,80,'{}'),
(3,2,'2026-06-01',1,1,1,95,'{}');
INSERT INTO plano_acao(id,reuniao_id,planta_id,dono_id,descricao,prazo,status,semaforo,concluido) VALUES
(1,1,1,1,'Revisar procedimento','2026-06-10','EM_ANDAMENTO','VERDE',false),
(2,1,1,2,'Inspecionar linha','2026-06-11','CONCLUIDO','VERDE',true);
INSERT INTO piap(id,planta_id,reuniao_id,criado_por,problema,impacto,acao_imediata,top3,go_and_see,suporte_solicitado,status,criado_em) VALUES
(1,1,1,1,'Parada de linha','Perda de ritmo','Inspeção',true,true,true,'ABERTO','2026-06-01 09:00'),
(2,1,1,2,'Ajuste de sensor','Contingência','Ajuste',false,false,false,'EM_ANALISE','2026-06-01 09:10'),
(3,2,3,3,'Desvio em outra planta','Refugo','Contenção',false,false,false,'CONCLUIDO','2026-06-01 09:20');
INSERT INTO escalonamento(id,piap_id,nivel_origem,nivel_destino,campo_escalonado_id,motivo,criado_em) VALUES
(1,1,'N1','N2',NULL,'Necessidade de suporte','2026-06-01 09:30'),
(2,1,'N2','N3',1,'Aprovação de recursos','2026-06-01 10:00'),
(3,3,'N1','N2',NULL,'Avaliação da outra planta','2026-06-01 10:00');
INSERT INTO comentario(id,entidade_tipo,entidade_id,pessoa_id,texto,criado_em) VALUES
(1,'REUNIAO',1,1,'Comentário da reunião','2026-06-01 10:30'),
(2,'PIAP',1,2,'Comentário do PIAP','2026-06-01 10:31'),
(3,'PLANO',1,1,'Comentário do plano','2026-06-01 10:32');
ANALYZE;
