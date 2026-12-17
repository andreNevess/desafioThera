# Matriz de requisitos e evidências

Esta matriz liga o escopo do teste à implementação e às verificações reproduzíveis. A presença de um teste ou arquivo não equivale a uma execução aprovada: use os comandos do README, a saída de CI e os relatórios produzidos pela validação final para confirmar o resultado no ambiente avaliado.

## Requisitos formais

| Requisito | Implementação | Evidência automatizada / verificação |
|---|---|---|
| Backend C# em .NET 10 | `global.json`, `src/CrDigital.Api/CrDigital.Api.csproj` | Build da solução e imagem Docker |
| Health do serviço e banco | `GET /health` | `ApiTests.HealthChecksTheRealDatabase` |
| Consulta de reuniões com filtros | `GET /api/reunioes`; tela `/reunioes` | `MeetingFiltersAndAggregatesDoNotMultiplyChildren`, `PaginationIsStableAndDoesNotChangeTotalMeaning` |
| Dashboard dos quatro KPIs | `GET /api/dashboard/{plantaId}`; tela `/dashboard` | `OeeAndOverrideRulesAreConsistentAcrossEndpoints`, `EmptyHistoryRemainsEmptyRatherThanFabricatingMetrics` |
| Consulta de PIAPS | `GET /api/piaps`; telas `/piaps` e `/piaps/:id` | `PiapFiltersAndDetailPreserveTraceability` |
| Escalonamentos rastreáveis | `GET /api/escalonamentos`; tela `/escalonamentos` | `PiapFiltersAndDetailPreserveTraceability`, `EscalationPolicyTests` |
| Resumo completo e 404 | `GET /api/reunioes/{id}/resumo`; tela `/reunioes/:id` | `SummaryContainsAssociationsAndOrdersPillars`, `MissingResourceIs404` |
| Frontend integrado para candidatura fullstack | `web/src/features`, cliente `web/src/shared/api.ts` | Testes de componente e navegador; inspeção das jornadas com a API real |
| Eficiência de consultas e agregações | `ReadSql.cs`, `PostgresQueries.cs`, migração de índices | `QueryCountDoesNotGrowWithPageSize`; [relatório de desempenho](PERFORMANCE.md) |
| Testes unitários de regras e erros | `tests/CrDigital.UnitTests` | `IndicatorPolicyTests`, `QueryInputTests`, `EscalationPolicyTests` |
| Decisões e trade-offs | [DECISOES.md](../DECISOES.md) | Revisão das decisões contra código e planos de consulta |
| Execução e testes reproduzíveis | [README](../README.md), Compose, Dockerfiles, lockfiles | Execução dos comandos em ambiente limpo |

Os métodos `ApiTests` estão em `tests/CrDigital.IntegrationTests/ApiTests.cs`. As fixtures controladas ficam em `tests/CrDigital.IntegrationTests/Fixtures/data.sql`; o banco é isolado por Testcontainers.

## Correção e compatibilidade

| Cenário | Evidência |
|---|---|
| OEE na fronteira dos limites e caso 80/85/75 | Unitários de `IndicatorPolicy` e comparação dashboard/resumo na integração |
| Indicadores de perda com direção menor é melhor | Teorias de semáforo em `IndicatorPolicyTests` |
| Override zero, decimal com vírgula e inválido | Unitários do parser/resolução; fixtures de integração |
| Medição ausente não vira zero ou verde | Unitários e planta sem histórico na integração |
| Metas duplicadas têm seleção determinística | Fixture com duplicatas e meta esperada na integração |
| Contagens não multiplicam relações filhas | Fixture com múltiplos participantes, PIAPS e planos |
| Pilares seguem ordem configurada | Fixture com IDs e ordem diferentes |
| Filtros inválidos, IDs negativos e tamanhos excessivos | `QueryInputTests`, `InvalidParametersReturnStructured400` |
| Banco indisponível retorna 503 sem expor detalhes de conexão | `FailureTests.UnavailableDatabaseReturns503WithoutLeakingConnectionDetails`, em health e reuniões |
| Paginação mantém o significado de total | Teste de páginas consecutivas sem repetir IDs |
| Ciclos, referência ausente e PIAP cruzado | `EscalationPolicyTests` |
| Aumento do tamanho da página não cria N+1 | Integração compara `consultas_sql` em tamanhos diferentes |

## Revisão fullstack

As jornadas abaixo devem ser verificadas na aplicação completa, além dos testes de componente:

1. Selecionar uma planta no dashboard e conferir período, origem dos números e tratamento de indicadores indisponíveis.
2. Filtrar reuniões por planta/nível, mudar de página e abrir um resumo por URL direta.
3. Conferir presenças, ordem dos pilares, tempos registrados, indicadores, planos e comentários.
4. Consultar PIAPS por status/Top 3/planta e abrir um detalhe com cadeia de escalonamento.
5. Filtrar eventos de escalonamento e navegar para o PIAP correspondente.
6. Verificar carregamento, resultado vazio, 404 e falha recuperável; usar teclado e uma janela menor.

Os testes de navegador ficam em `tests/e2e` e exigem a aplicação real disponível. O frontend não deve depender de dados mockados para essas jornadas. Uma listagem paginada não deve sugerir que os itens carregados representam a base inteira.

## Evidências de execução

Os resultados efetivamente obtidos nesta entrega estão em [VERIFICACAO.md](VERIFICACAO.md), incluindo as contagens de testes e a execução em uma instalação Docker nova.

Comandos de validação: `dotnet test CrDigital.slnx -c Release`, lint/test/build do frontend e Playwright conforme o README. `scripts/verify.ps1` e `scripts/verify.sh` reúnem as verificações principais.

Resultados de latência e planos SQL devem ser lidos em [PERFORMANCE.md](PERFORMANCE.md), com dataset, ambiente, aquecimento, concorrência e limitações. Não há meta absoluta de latência ou percentual obrigatório de cobertura no material recebido. A aceitação deve considerar correção, execução reproduzível e redução de trabalho comprovada, sem interpretar uma contagem de comandos SQL como medida completa de custo.

## Delimitação documentada

São entregas adicionais de apoio: catálogo de plantas, detalhe de PIAP, paginação, OpenAPI e filtros de planta em ocorrências. Não são implementados comandos de criação/edição, reprocessamento histórico, cronômetro persistente, notificações ou autenticação; esses contratos não foram especificados. A interpretação e suas consequências estão em [DECISOES.md](../DECISOES.md), e a interface apresenta somente as operações efetivamente disponíveis.
