# CR Digital — análise e proposta de entrega fullstack

Data: 16/12/2026. Contexto confirmado: candidatura fullstack com C#/.NET; sem prazo ou orientação adicional informados. Este documento é uma proposta anterior à implementação, não um registro de funcionalidades já desenvolvidas.

Foi feita análise estática do ZIP, dos documentos, do código, do esquema e dos CSVs. O original foi preservado e o conteúdo extraído em `referencia/pgr-teste-tecnico-senior/`. Não foram executados o legado, o banco ou os scripts recebidos; não há resultados de benchmark nesta etapa.

**O que o teste pede**

Modernizar o backend do CR Digital, sistema de rotinas industriais com reuniões N1–N5, indicadores, anomalias PIAPS, escalonamentos e planos de ação. A referência usa .NET 8; a nova implementação em C# deve usar .NET 10 LTS. Para esta candidatura fullstack, a interface é obrigatória.

| Entrega explícita | Aplicação ao nosso projeto |
|---|---|
| Novo backend em .NET 10 LTS ou Node.js/TypeScript | Escolher C#/.NET 10, conforme o perfil confirmado |
| Seis rotas de consulta em JSON | Implementar e verificar todas, incluindo filtros documentados |
| Eficiência em consultas e agregações | Eliminar N+1, reduzir trabalho repetido e medir resultados |
| Testes unitários de regras e erros | Cobrir decisões de domínio e casos de fronteira |
| Frontend para fullstack | Interface funcional integrada à API |
| DECISOES.md ou equivalente | Registrar alternativas, otimizações e limitações |
| Execução e testes reproduzíveis | README, configuração de exemplo, ambiente e comandos verificados |

Testes de integração são recomendados pelo enunciado. OpenAPI, CI, testes de contrato, testes de navegador e relatório de desempenho são diferenciais propostos por nós. O material não define SLO, percentual mínimo de cobertura, autenticação, implantação em nuvem ou arquitetura distribuída. Fontes: [desafio](referencia/pgr-teste-tecnico-senior/README.md) e [casos de uso](referencia/pgr-teste-tecnico-senior/docs/use-cases.md).

**Escopo funcional e limites**

| Endpoint obrigatório | Conteúdo e cuidado principal |
|---|---|
| `GET /health` | Estado do serviço e conexão com o banco |
| `GET /api/reunioes` | Reuniões, filtros por planta/nível e resumos agregados |
| `GET /api/dashboard/{plantaId}` | Snapshots e detalhes de Delay, Speed Loss, Waste e OEE |
| `GET /api/piaps` | Problemas, impacto, ação imediata, prioridade, autor e relacionamentos |
| `GET /api/escalonamentos` | Origem/destino e vínculo com o evento anterior |
| `GET /api/reunioes/{id}/resumo` | Presenças, pilares ordenados, indicadores, planos, PIAPS e comentários; 404 quando inexistente |

Os documentos descrevem também criação de registros, cronômetro ao vivo, overrides, reprocessamento e notificações. Entretanto, os contratos concretos só definem consultas, e o legado rejeita métodos diferentes de GET. A interpretação de trabalho é entregar as seis consultas com suas regras derivadas e uma interface de exploração dos dados. Operações de escrita e reprocessamento completo ficam como evolução a esclarecer, sem botões que aparentem persistir alterações inexistentes.

Para o frontend, propor uma pequena extensão de apoio: `GET /api/plantas`, retornando identificador, nome e código para seleção. Essa rota não é exigência do teste; evita duplicar no cliente o cadastro existente no banco. Outras extensões só entram se necessárias a uma jornada definida e documentadas como tal.

**Diagnóstico do material recebido**

A massa contém 14 tabelas/CSVs e 424.425 registros: 20.000 reuniões, 64.000 medições, 64.000 metas, 120.000 vínculos de pilares, 80.000 presenças, 25.000 comentários, 18.000 planos, 8.000 PIAPS, 13.223 escalonamentos, 12.000 snapshots, 180 pessoas, 12 plantas, 6 pilares e 4 indicadores.

| Evidência estática | Implicação para a solução |
|---|---|
| `Program.cs:81` configura `Pooling=false` | Reativar reutilização de conexões e usar acesso assíncrono com descarte correto |
| A listagem executa uma consulta inicial e cinco por reunião | Com 12 registros, são 61 consultas no caminho normal; substituir por processamento em conjuntos |
| OEE 80, com limites 85/75, é amarelo no dashboard e verde no resumo | Compartilhar uma única política de semáforo e documentar a correção |
| Medições usam `LIMIT 8` sem ordenação | Definir seleção determinística; o limite não garante quatro KPIs |
| Metas usam `LIMIT 1` sem ordenação ou tipo de período | Fixar precedência explícita antes de otimizar |
| Não há índices secundários explícitos no esquema | Avaliar índices para os filtros e associações reais |
| Erros internos podem ser expostos, e algumas falhas são silenciadas | Respostas previsíveis e diagnóstico estruturado em logs |

Referências: [configuração do legado](referencia/pgr-teste-tecnico-senior/legado/Program.cs), [consultas e resumo](referencia/pgr-teste-tecnico-senior/legado/GerenciadorCrDigital.cs), [dashboard](referencia/pgr-teste-tecnico-senior/legado/MotorIndicadoresLegado.cs) e [schema](referencia/pgr-teste-tecnico-senior/sql/schema.sql). O número de consultas é uma contagem do fluxo do código, não uma medição de execução.

A massa serve para volume, mas não comprova as fórmulas de negócio. Todas as reuniões têm medições de apenas um indicador distinto; há 14.392 chaves de meta repetidas considerando planta, indicador, período e tipo. Os 12.000 snapshots ocupam apenas 3.487 combinações de planta/período. O gerador produz acumulados e snapshots com valores aleatórios independentes. Esses fatos exigem fixtures controladas para validar regras; não autorizam alterar silenciosamente os dados fornecidos.

Também existem presenças de pessoas de outra planta e planos com prazo anterior à reunião. Manter esses registros na referência e documentar o tratamento. Não criar restrições únicas em tabelas com duplicatas sem uma estratégia de migração. Contagens: linhas dos CSVs sem cabeçalho; verificações relacionais por leitura dos CSVs e agrupamento de chaves. Fontes: [gerador](referencia/pgr-teste-tecnico-senior/scripts/gerar-dados.js) e [massa original](referencia/pgr-teste-tecnico-senior/sql/dados/).

**Arquitetura recomendada**

Uma aplicação backend organizada por módulos de negócio, um frontend e um PostgreSQL. Os módulos são Reuniões, Indicadores e Ocorrências; PIAPS e escalonamentos pertencem a Ocorrências. Planos de ação aparecem inicialmente no contexto do resumo da reunião.

```mermaid
flowchart LR
    U[Usuário] --> W[React + TypeScript]
    W -->|HTTP / JSON| API[ASP.NET Core / .NET 10]
    API --> UC[Casos de uso por funcionalidade]
    UC --> R[Regras puras compartilhadas]
    UC --> Q[Consultas SQL parametrizadas]
    Q --> DB[(PostgreSQL 16)]
```

Esse diagrama representa o fluxo de execução. Nas dependências de código, o núcleo define regras e contratos de consulta; infraestrutura implementa esses contratos; API configura a composição. O núcleo não depende de ASP.NET, Npgsql ou React.

| Alternativa | Avaliação |
|---|---|
| Monólito modular com funcionalidades organizadas de ponta a ponta | Recomendado: limites claros, execução simples e SQL observável |
| Clean Architecture com projetos adicionais para cada camada | Viável, mas separar Application e Domain em assemblies distintos só se o crescimento justificar |
| Microserviços | Sem necessidade demonstrada: acrescentariam comunicação remota, implantação e consistência distribuída |
| Backend .NET com frontend Blazor | Alternativa válida se houver maior domínio dessa interface; não é exigida pelo material |

A escolha proposta para a interface é React + TypeScript. A escolha do framework frontend permanece uma decisão técnica proposta, pois o usuário confirmou C#/.NET, mas não informou preferência de interface. A divisão de responsabilidades deve se manter se o frontend mudar.

**Backend: componentes e responsabilidades**

- ASP.NET Core com endpoints pequenos, DTOs tipados, validação de parâmetros e OpenAPI.
- Casos de uso explícitos por consulta, sem uma cadeia de classes que só repassam chamadas.
- Núcleo com política única de semáforo, resolução de valor efetivo e regras de interpretação documentadas.
- Npgsql com SQL parametrizado, projeções para leitura, pool de conexões, APIs assíncronas e cancelamento propagado. Dapper pode ser adotado se reduzir de fato o código de mapeamento; não é necessário combinar vários mecanismos de acesso a dados.
- SQL e migrações versionados; mudanças iniciais preferencialmente aditivas, preservando o esquema e os CSVs recebidos.
- Logs estruturados com correlação, duração e falhas; métricas de consulta usadas para diagnóstico e comparação.
- Configuração por ambiente, arquivo de exemplo sem segredos reais, mensagens de erro sem detalhes internos e política de CORS para a interface.

Não há motivo demonstrado para introduzir Redis, filas, event sourcing, Kubernetes ou um repositório genérico para esconder consultas. Cache de backend só seria considerado depois de medir a solução e definir validade dos dados.

Estrutura inicial proposta:

```text
src/
  CrDigital.Api/             # HTTP, contratos públicos e composição
  CrDigital.Core/            # módulos, casos de uso, regras e portas de consulta
  CrDigital.Infrastructure/  # implementações SQL e acesso PostgreSQL
web/
  src/
    app/                    # rotas, layout e configuração
    features/
      dashboard/
      reunioes/
      ocorrencias/
    shared/                 # cliente HTTP e componentes realmente compartilhados
tests/
  CrDigital.UnitTests/
  CrDigital.IntegrationTests/
  e2e/
database/migrations/
benchmarks/
docs/
README.md
DECISOES.md
compose.yaml
```

**Frontend: experiência proposta**

Interface de operação industrial com navegação clara, tabelas legíveis e contexto visível de planta e período. Priorizar desktop, mantendo uso funcional em telas menores.

| Tela | Jornada e conteúdo |
|---|---|
| Dashboard da planta | Selecionar planta, visualizar os quatro indicadores, metas, realizado, override e snapshots disponíveis; diferenciar resumo e detalhe |
| Reuniões | Filtrar por planta e nível, consultar presença e pendências, abrir resumo |
| Resumo da reunião | Presenças, pilares em ordem, tempos registrados, indicadores, planos, PIAPS e comentários |
| PIAPS | Consultar problema/impacto/ação, filtrar por status e Top 3, abrir detalhes dos relacionamentos retornados |
| Escalonamentos | Visualizar origem, destino, motivo, evento anterior e PIAP relacionado; indicar quando a cadeia não está completa nos dados carregados |

React com TypeScript e Vite é uma opção proporcional para esta aplicação interna sem requisito de renderização no servidor. Roteamento explícito e TanStack Query para estado vindo da API, com filtros e identificadores nas chaves de consulta. Estado local para seleção e expansão de detalhes. As regras de KPI permanecem no backend; o cliente apresenta o resultado.

Cuidados de implementação:

- Estados de carregamento, vazio, erro e nova tentativa em cada consulta.
- Rótulos e ícones junto às cores dos semáforos; ausência de informação nunca vira verde ou zero.
- Navegação por teclado, foco visível, contraste e tabelas com cabeçalhos adequados.
- Filtros relevantes na URL para navegação reproduzível; cancelamento de requisições obsoletas.
- Datas de período tratadas como datas de calendário, sem deslocamento acidental por fuso.
- Tipos de cliente derivados ou verificados contra OpenAPI para reduzir divergências.
- Gráficos apenas quando houver uma série e regra de seleção de snapshots bem definidas; não calcular OEE ou acumulados no navegador.
- Limites e paginação reais da API visíveis. Filtrar os 12 itens recebidos não equivale a pesquisar toda a base.

Na consulta de PIAPS, não mostrar um filtro global de planta como se o endpoint já o aplicasse. Se necessário à jornada, adicioná-lo como extensão documentada e testada. Para detalhes de um PIAP fora da página atual, avaliar uma consulta por ID; não fazer o cliente buscar toda a base para reconstruir a cadeia.

**Compatibilidade e decisões de domínio a fechar antes da implementação**

O código real retorna envelopes, apesar de os documentos usarem a expressão lista. Reuniões, PIAPS e escalonamentos usam `{ total, tempo_ms, consultas_sql, itens }`; o dashboard usa `{ planta, tempo_ms, consultas_sql, snapshots }`. O resumo tem coleções próprias. `total` no legado é a quantidade devolvida, não a quantidade total filtrada no banco.

Caracterizar nomes, tipos, nulos, datas, ordenação e erros. Preservar o comportamento nominal e registrar correções intencionais. Não alterar a semântica de `total` nem substituir o envelope silenciosamente ao introduzir paginação. Uma extensão compatível pode manter os limites padrão e acrescentar parâmetros e metadados de navegação explícitos.

| Tema | Direção proposta / questão aberta |
|---|---|
| Semáforo | OEE usa direção maior é melhor; perdas usam menor é melhor. Testar igualdade nos limites e corrigir a divergência entre endpoints |
| Meta e tolerâncias | Meta do período e limites de cor são campos diferentes; documentar como se relacionam, sem equipará-los implicitamente |
| Override | Usar override válido como valor efetivo, preservar real e justificativa; testar zero, ausência, formato inválido, vírgula e ponto |
| Duplicatas de metas | Selecionar tipo/período explicitamente; usar desempate determinístico documentado se necessário, sem alegar que maior ID comprova vigência de negócio |
| Snapshots duplicados | Preservar e identificar os registros, ou definir uma projeção por data com desempate documentado; não somar snapshots como medições |
| Indicador ausente | Expor ausência/indisponibilidade, não fabricar medição nem classificar como saudável |
| Acumulados | Expor os valores disponíveis com sua origem; reprocessamento matemático exige fórmula e insumos que o pacote não fixa |
| Escalonamento | `campo_escalonado_id` aponta ao evento de escalonamento anterior; testar vínculo, referências ausentes e ciclos quando houver navegação recursiva |
| Pilares | Ordenar por `pilar.ordem` com desempate estável |
| Health e erros | Garantir 200 saudável e 404 para reunião inexistente; registrar qualquer evolução para readiness 503 ou novo formato de erros |

Os filtros adicionais do legado também merecem caracterização: `turno`, `dias`, `status`, `top3`, `nivelOrigem` e `nivelDestino`. Particularmente, `dias` limita a quantidade de snapshots entre 1 e 30; não representa um filtro real de intervalo de dias. Não mudar seu significado sem documentar.

**Plano de desempenho**

1. Fixar o dataset e capturar contratos e medições do legado em ambiente isolado.
2. Buscar primeiro a página de entidades principais e enriquecer seus IDs em lote. Para resumo de reunião, usar poucas consultas por coleção, em quantidade independente do número de filhos.
3. Pré-agregar presenças, planos e PIAPS antes de combinar resultados. Um JOIN entre várias coleções 1:N pode multiplicar contagens.
4. Tornar filtros e ordenação determinísticos. Preferir intervalo semiaberto de timestamp a aplicar cast na coluna filtrada quando apropriado.
5. Avaliar índices com `EXPLAIN (ANALYZE, BUFFERS)` e manter apenas os que sustentam os cenários medidos.
6. Comparar latência, vazão, erros, memória e comandos SQL por requisição, com mesmo volume de resposta e carga.

Índices candidatos: `dashboard_snapshot(planta_id, periodo DESC, id DESC)`, `indicador_valor(reuniao_id)`, `indicador_valor(planta_id, periodo, indicador_id)`, `piap(reuniao_id)`, `plano_acao(reuniao_id)`, `escalonamento(piap_id, id)` e `comentario(entidade_tipo, entidade_id, criado_em DESC, id DESC)`. Índices de reuniões e metas dependem dos filtros e da regra de seleção. As PKs de presenças e pilares já começam por reunião; não duplicar esses índices.

Registrar p50/p95/p99, concorrência, aquecimento, versões, recursos e número de amostras. Sempre que viável, separar ganhos do código e dos índices com três cenários: legado original, novo código sem novos índices e novo código com índices. Não há base nesta análise para prometer uma latência absoluta ou fator de aceleração.

Os scripts recebidos regeneram CSVs e truncam tabelas. Na futura preparação, carregar a massa original em banco dedicado e controlar resets explicitamente. O bootstrap proposto deverá fixar versões, atualizar estatísticas após carga e não regenerar a referência inadvertidamente. Atualizar sequences será necessário caso operações de inserção entrem no escopo.

**Testes e evidências que demonstraremos**

| Tipo | O que comprova |
|---|---|
| Unitários com xUnit | Fronteiras dos semáforos, override, ausência de dados, interpretação de números e regras de erro |
| Integração HTTP + PostgreSQL real | SQL, filtros, relações, cardinalidade, ordenação, 404, isolamento de consultas por planta e política para duplicatas |
| Contrato | Formato JSON e diferenças intencionais em relação à referência |
| Frontend por comportamento | Estados vazio/erro/carregamento, filtros, navegação e apresentação acessível de status |
| E2E com Playwright | Jornada planta → dashboard; reuniões → resumo; PIAPS/escalonamentos, além de uma falha recuperável |
| Desempenho | Mesmas respostas úteis, menos trabalho no banco e resultados reproduzíveis |

Usar fixtures pequenas, coerentes e verificáveis para regras e a massa fornecida para carga. Testcontainers com PostgreSQL 16 permite testar o comportamento do banco efetivo. O caso OEE=80 deve retornar a mesma cor em dashboard e resumo; uma fixture deve conter quatro indicadores em uma reunião para cobrir o cenário que a massa original não fornece. Cobertura será consequência de cenários relevantes, sem um percentual arbitrário como objetivo principal.

**Etapas de execução propostas**

1. Consolidar a matriz requisito → endpoint → tela → teste; registrar hipóteses de domínio e compatibilidade.
2. Preparar ambiente reproduzível, baseline do legado e contratos exemplificados.
3. Implementar uma primeira entrega integrada: reuniões e resumo, com backend, SQL, interface e testes.
4. Implementar dashboard e políticas compartilhadas de KPI, com fixtures de fronteira e inconsistências.
5. Implementar PIAPS e escalonamentos com navegação e rastreabilidade compatíveis com os dados.
6. Medir e otimizar consultas/índices; registrar comparações de desempenho.
7. Revisar acessibilidade, responsividade e falhas; concluir testes E2E, CI, README e DECISOES.md.
8. Ensaiar execução limpa e demonstração: contexto, problema encontrado, decisão tomada, teste e resultado medido.

Cada etapa deve produzir algo executável e verificável. A primeira tela integrada revela cedo problemas entre contrato, SQL e interface. Ausência de prazo informado não altera a necessidade de manter um escopo definido.

**Critério de conclusão**

As seis rotas obrigatórias e a interface integrada funcionam sobre a massa fornecida; regras centrais têm testes; bugs conhecidos são corrigidos com justificativa; resultados de desempenho são reproduzíveis; execução e testes funcionam a partir das instruções; limites e hipóteses estão documentados. O avaliador deve conseguir relacionar cada decisão a um problema real do desafio.

**Referências técnicas verificadas**

.NET 10 permanece uma versão LTS conforme a [política oficial de suporte](https://dotnet.microsoft.com/en-us/platform/support/policy). A API pode documentar seus contratos com o [suporte OpenAPI do ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/openapi/overview?view=aspnetcore-10.0).

A abordagem de conexão segue o [NpgsqlDataSource, pooling e APIs assíncronas documentados pelo Npgsql](https://www.npgsql.org/doc/basic-usage.html). A avaliação de consultas segue o [EXPLAIN do PostgreSQL 16](https://www.postgresql.org/docs/16/using-explain.html).

A documentação do React descreve a opção [Vite com TypeScript e seus trade-offs](https://react.dev/learn/build-a-react-app-from-scratch); o estado remoto pode ser gerido pelo [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview). A proposta de testes usa as capacidades documentadas de [integração ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/test/integration-tests?view=aspnetcore-10.0), [Testcontainers PostgreSQL](https://dotnet.testcontainers.org/modules/postgres/) e [Playwright](https://playwright.dev/docs/intro).
