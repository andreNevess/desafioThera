# Desempenho e evidências

O objetivo é reduzir viagens ao banco e trabalho redundante, mantendo as entidades solicitadas e documentando as correções de comportamento. As medições HTTP abaixo e os planos SQL foram executados sobre a solução entregue, sem valores estimados.

## Ambiente e isolamento

- Legado .NET 8 em `http://localhost:3300`, banco `pgr_baseline`.
- Nova API .NET 10 em `http://localhost:5080`, banco `pgr_teste`.
- Ambos os bancos no container dedicado `cr-digital-postgres-1`, PostgreSQL 16, com os mesmos 14 CSVs originais e 424.425 registros.
- O baseline recebeu somente o schema original, carga e `ANALYZE`. O candidato recebeu os 11 índices aditivos de `database/migrations/001_read_indexes.sql`.
- As duas aplicações usam `PGR_DB_HOST=127.0.0.1`. Um smoke inicial com `localhost` revelou atraso de abertura de conexão neste Windows; foi descartado e os serviços reiniciados antes das medições finais. A comparação final não mistura essa penalidade de resolução/fallback com a otimização.
- Nenhuma alteração foi feita no PostgreSQL já instalado no computador do usuário.

As definições efetivas de índices e a versão do PostgreSQL estão em [environment.txt](performance/environment.txt). Os hashes SHA-256 dos CSVs e informações de máquina constam em cada JSON do benchmark HTTP.

## Método HTTP

O runner [compare.mjs](../benchmarks/compare.mjs) mede os seis endpoints obrigatórios, incluindo leitura completa do corpo HTTP. Aquecimento ocorre antes de cada variante/endpoint e é excluído das métricas. A carga usa concorrência fechada e controlada; cada trabalhador envia outra requisição após a anterior terminar.

São registrados p50/p95/p99, vazão, erros, bytes de resposta, tempo informado pelo servidor, comandos SQL por requisição e todas as amostras individuais. Percentis usam nearest-rank sobre respostas bem-sucedidas; erros/timeouts permanecem contabilizados separadamente. Com amostras pequenas, p99 pode equivaler ao máximo observado e não caracteriza a cauda de produção.

Comandos reproduzíveis:

```sh
node benchmarks/compare.mjs --samples 30 --warmup 5 --concurrency 1 --output benchmarks/results-c1.json
node benchmarks/compare.mjs --samples 40 --warmup 8 --concurrency 4 --output benchmarks/results-c4.json
```

Antes de executar, iniciar as duas APIs nos bancos indicados. O runner não cria nem reseta banco e termina com falha se ocorrerem erros ou diferenças nas identidades principais das respostas. Para recriar o baseline em ambiente dedicado, criar um banco novo e aplicar o mesmo `database/seed.sql`, com os CSVs montados em `/seed`, sem aplicar a migração de índices. Não reutilizar ou apagar um banco existente inadvertidamente.

## Resultados HTTP observados

Execução em 16/12/2026, entre 20:57 e 21:00 no fuso America/Sao_Paulo (23:57–00:00 UTC). Windows 10, Intel Core i5-11300H, 8 processadores lógicos, aproximadamente 32 GiB RAM, Node.js 24.24.0. Builds e testes de navegador foram pausados durante as duas janelas para reduzir interferência.

**Concorrência 1:** cinco aquecimentos e 30 amostras por endpoint/variante. Dados completos: [results-c1.json](../benchmarks/results-c1.json).

| Endpoint | p95 legado (ms) | p95 novo (ms) | SQL legado → novo | Bytes médios legado → novo |
|---|---:|---:|---:|---:|
| `/health` | 14,32 | 30,88 | não exposto | 141 → 57 |
| `/api/reunioes` | 1.119,93 | 16,21 | 61 → 1 | 5.580 → 5.668 |
| `/api/dashboard/1` | 1.511,11 | 12,14 | 96 → 3 | 18.728 → 17.372 |
| `/api/piaps` | 1.092,79 | 16,75 | 45 → 3 | 12.330 → 14.869 |
| `/api/escalonamentos` | 318,78 | 12,35 | 20 → 1 | 6.050 → 6.151 |
| `/api/reunioes/1/resumo` | 511,96 | 44,31 | 28 → 7 | 3.196 → 4.034 |

**Concorrência 4:** oito aquecimentos e 40 amostras por endpoint/variante. Dados completos: [results-c4.json](../benchmarks/results-c4.json).

| Endpoint | p50 legado → novo (ms) | p95 legado → novo (ms) | Vazão legado → novo (req/s) |
|---|---:|---:|---:|
| `/health` | 18,01 → 4,13 | 26,46 → 57,45 | 204,87 → 363,64 |
| `/api/reunioes` | 1.342,01 → 7,64 | 2.043,42 → 59,26 | 2,81 → 278,36 |
| `/api/dashboard/1` | 2.496,09 → 13,41 | 2.919,43 → 66,46 | 1,60 → 203,14 |
| `/api/piaps` | 1.113,19 → 16,40 | 1.650,75 → 65,60 | 3,37 → 182,16 |
| `/api/escalonamentos` | 396,03 → 6,82 | 490,02 → 30,98 | 9,84 → 334,27 |
| `/api/reunioes/1/resumo` | 678,75 → 17,20 | 934,60 → 76,08 | 5,61 → 150,52 |

Foram 840 requisições medidas no total, além de 156 aquecimentos, sem erros HTTP/rede ou timeouts. As identidades principais foram estáveis e coincidentes em todas as comparações. p50/p95/p99, vazão, bytes e amostras individuais estão nos JSONs. O resumo da reunião 1 não possui PIAPS; por isso usa sete comandos. Reuniões com PIAPS usam até oito, mantendo o orçamento independente do número de registros filhos.

Os endpoints de negócio reduziram latência e comandos SQL nos cenários medidos. O healthcheck apresentou mediana e vazão melhores, mas **p95 maior no candidato** nas duas execuções; não há melhora uniforme de todos os percentis. As janelas do candidato são curtas e sensíveis a agendamento, GC e outros efeitos do ambiente. A vazão calculada não deve ser interpretada como capacidade sustentada de produção.

## Comparabilidade e mudanças intencionais

Os defaults de listagem preservam 12 reuniões, 12 PIAPS, 15 escalonamentos e 10 snapshots. A comparação confere IDs/cardinalidades principais; isso não constitui equivalência byte a byte ou prova completa das regras.

- O candidato acrescenta paginação e campos de diagnóstico/relacionamento, alterando o tamanho de resposta.
- O dashboard conserva os mesmos snapshots, mas entrega uma posição por indicador e data, selecionada deterministicamente pelo maior ID de medição, incluindo valores indisponíveis. O legado buscava até oito linhas arbitrárias sem ordenação.
- As metas passam a selecionar tipo DIA e maior ID para desempate; as cores usam a política central corrigida. A divergência conhecida de OEE no resumo é corrigida.
- O resumo mantém as medições da reunião e ordena os pilares pela ordem de negócio. Campos de meta e auditoria ficam disponíveis.
- PIAPS continuam com até cinco comentários recentes na listagem. O detalhe novo fornece a cadeia e comentários completos.
- O candidato mantém pool de conexões; o legado o desativa. Isso faz parte da otimização, não uma condição artificialmente igualada.

As métricas HTTP comparam a solução original com a solução entregue, incluindo código, runtime e índices. Elas não isolam a contribuição de cada fator. Os planos a seguir mantêm o mesmo SQL para observar especificamente o efeito dos índices.

## Planos de execução

Executado `EXPLAIN (ANALYZE, BUFFERS, SETTINGS)` sobre três consultas representativas do código novo, no banco sem índices adicionais e no banco com índices. O SQL está em [benchmarks/queries](../benchmarks/queries/). Cada arquivo contém a sondagem completa, incluindo planejamento, execução e buffers.

| Consulta | Sem índices adicionais | Com índices adicionais | Evidências |
|---|---:|---:|---|
| Reuniões da planta 1, primeira página | 83,928 ms | 11,180 ms | [baseline](performance/Meetings-pgr_baseline.txt), [candidato](performance/Meetings-pgr_teste.txt) |
| Detalhes de indicadores das datas recentes | 171,115 ms | 0,629 ms | [baseline](performance/DashboardIndicators-pgr_baseline.txt), [candidato](performance/DashboardIndicators-pgr_teste.txt) |
| Comentários recentes dos primeiros PIAPS | 13,451 ms | 0,380 ms | [baseline](performance/Comments-pgr_baseline.txt), [candidato](performance/Comments-pgr_teste.txt) |

Esses tempos são sondagens únicas de execução SQL, não médias nem latências de endpoint. A ordem de execução e o estado de cache influenciam os valores; interpretar junto com buffers e planos, sem extrapolar um fator de aceleração garantido.

O plano de reuniões usa índices de vínculos para contar filhos sem multiplicar relações. Dashboard usa índices para seleção por planta/período/indicador e meta. Comentários usam o índice de entidade/data. As PKs compostas de presenças e pilares já cobrem buscas por reunião; não foram duplicadas. Os índices de reuniões `(planta_id,id)` e `(planta_id,nivel,id)` atendem filtros/ordenações distintos, pois o nível é opcional.

Para regenerar os arquivos de plano: `node benchmarks/explain.mjs`. Reexecutar também a análise dos tempos desta tabela, pois os arquivos são substituídos por novas sondagens.

## Limites da avaliação

É um benchmark local com dados sintéticos, não um teste de capacidade de produção. As duas variantes compartilham hardware; outros processos e testes podem afetar resultados. Não mede latência externa de rede, armazenamento remoto, memória individual dos processos nem comportamento com escrita concorrente. As métricas e planos não justificam SLO universal ou promessa de velocidade fixa.
