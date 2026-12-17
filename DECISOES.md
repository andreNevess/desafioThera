# Decisões técnicas

Este documento descreve a implementação entregue e os limites escolhidos para o desafio. A especificação formal é o material preservado em `referencia/pgr-teste-tecnico-senior`. Evidências de execução e desempenho são registradas separadamente; uma decisão arquitetural não constitui, por si só, comprovação de ganho.

## 1. Escopo de leitura e interface fullstack

O enunciado exige seis consultas HTTP e frontend para candidatura fullstack. As jornadas de domínio também mencionam escrita, cronômetro, overrides e notificações, porém não definem seus contratos, autorização, concorrência ou regras completas. O legado rejeita métodos diferentes de GET.

Implementamos as seis consultas e as jornadas de exploração da interface. Acrescentamos `GET /api/plantas` para fornecer o catálogo ao seletor e `GET /api/piaps/{id}` para acessar um problema e sua cadeia fora da página atual. Filtros por planta em ocorrências são extensões explícitas e executadas no banco. Planos de ação aparecem no resumo da reunião.

Essa delimitação permite concluir e verificar um fluxo completo. Criar operações de escrita exigiria definir validação de participantes por planta, transições de status, consistência de escalonamentos, vínculo de plano com PIAP e auditoria de alterações. O esquema atual não representa integralmente essas invariantes.

## 2. Monólito modular com três projetos de backend

Escolhemos ASP.NET Core em .NET 10, conforme a versão exigida para C#. `Core` contém contratos e políticas; `Infrastructure` implementa consultas; `Api` configura dependências e traduz HTTP. A interface React/TypeScript é um cliente separado.

As funcionalidades são agrupadas em reuniões, indicadores e ocorrências. Não criamos um projeto por entidade, um repositório genérico ou um mediator para chamadas que apenas delegam a uma consulta. A separação física das três responsabilidades mantém o núcleo sem dependências de ASP.NET ou Npgsql e torna os testes de regra rápidos.

Microserviços acrescentariam implantação, comunicação remota e consistência distribuída sem requisito que justificasse esse custo. Uma futura separação de serviços dependeria de necessidades operacionais ou de equipes independentes, não do número de tabelas.

## 3. SQL explícito, projeções e Npgsql

O problema predominante é de leitura e agregação. Escolhemos SQL parametrizado e mapeamento tipado com Npgsql para tornar visíveis filtros, cardinalidade e planos de execução. Não usamos ORM de entidades nem um repositório genérico sobre ele, pois não há fluxo transacional de escrita que se beneficie desse modelo no escopo atual.

`NpgsqlDataSource` é singleton e gerencia o pool; `ICrDigitalQueries` é scoped. O contador SQL pertence à requisição e não a estado global. Comandos e leitores são descartados, as operações são assíncronas e recebem o token de cancelamento HTTP. Não há conexão compartilhada manualmente entre requisições.

Em desenvolvimento, o host padrão do banco é `127.0.0.1`, coerente com a publicação IPv4 do PostgreSQL no Compose. Isso evita o atraso de fallback de resolução IPv6 observado com `localhost` no Windows. Dentro da rede do Compose, o host continua sendo o nome do serviço `postgres`. Comparações de desempenho usam a mesma configuração de endereço para as duas aplicações.

O legado desabilitava pooling e fazia consultas por item. A nova listagem seleciona primeiro a página e calcula seus agregados. Coleções filhas são carregadas em lote por identificadores, evitando tanto N+1 quanto um JOIN entre múltiplas relações 1:N que multiplicaria presenças, planos e comentários.

Os dados desta entrega são estáticos e não existem comandos de alteração na API. As coleções de um resumo são lidas em comandos separados; não há garantia de snapshot transacional entre eles se um processo externo alterar o banco simultaneamente. Caso a escrita seja introduzida, a necessidade de uma transação de leitura consistente deverá ser reavaliada.

## 4. Índices orientados às consultas

O esquema de referência só traz índices implícitos de chaves primárias e unicidade. A migração `001_read_indexes.sql` adiciona índices para reuniões filtradas, medições por reunião/planta/período, metas diárias, snapshots, planos, PIAPS, comentários e escalonamentos.

As PKs de `reuniao_usuario` e `reuniao_pilar` já começam por `reuniao_id`; não criamos cópias redundantes. Não adicionamos restrições únicas sobre metas ou snapshots porque a massa contém duplicatas nessas chaves. Não criamos índice para cada coluna.

Índices ocupam espaço e aumentariam o custo de escrita. A fundamentação por planos e cenários comparáveis está em [docs/PERFORMANCE.md](docs/PERFORMANCE.md). Um scan sequencial não é automaticamente um defeito: sua adequação depende da seletividade e do plano completo.

## 5. Contratos preservados e extensões explícitas

Mantivemos as rotas obrigatórias, os campos de negócio e os envelopes do legado. `total` continua sendo a quantidade de itens retornados. Os limites padrão continuam em 12 reuniões, 12 PIAPS, 15 escalonamentos e 10 snapshots. Campos adicionais enriquecem auditoria e navegação.

Paginação utiliza `pagina`, `tamanho` e `paginacao.tem_proxima`. Busca-se um item adicional para descobrir se há próxima página; `total_registros` é `null` porque não se executa uma contagem total a cada consulta. A interface não apresenta esse campo como total geral.

Usamos `LIMIT/OFFSET` com ordenação determinística por ID. É simples, compatível com navegação por página e suficiente para o volume recebido. Páginas profundas demandam mais trabalho no banco; cursor por chave seria a evolução para grandes históricos ou leitura frequente durante inserções concorrentes. O tamanho é limitado a 100; a página é limitada e o offset não pode sofrer overflow.

Correções e mudanças intencionais:

- Parâmetros malformados retornam 400; não são ignorados silenciosamente.
- Recurso inexistente retorna 404; ausência de itens em uma lista retorna 200 com coleção vazia.
- Erros usam Problem Details e identificador de correlação, sem expor mensagens internas ao cliente.
- Health indisponível usa 503 e mantém o formato de status; o legado usava 500 e expunha detalhes de conexão.
- Health remove contadores globais e última requisição, que não são dados de negócio nem parte do contrato formal exigido.
- Timestamps são strings ISO locais com `T` e sem `Z`. As colunas originais não têm fuso; acrescentar UTC inventaria uma informação inexistente.
- Nulos continuam nulos quando significam ausência. Não inventamos zero, texto vazio ou status aberto para preencher dados ausentes.
- Ordenamos pilares pela ordem configurada. Ordenações de comentários incluem ID como desempate.

Os detalhes estão em [docs/CONTRATOS.md](docs/CONTRATOS.md).

## 6. Política única de indicadores

Dashboard e resumo utilizam `IndicatorPolicy`. Para OEE, valores maiores são melhores: verde quando o valor atinge o limite verde, amarelo quando atinge o limite amarelo, vermelho abaixo dele. Para perdas, a direção se inverte. Os limites são inclusivos. Valores ou limites ausentes/não finitos e faixas incoerentes retornam `INDISPONIVEL`.

Isso corrige o caso OEE=80, limites 85/75: o legado classificava o dashboard como amarelo e o resumo como verde. O comportamento correto escolhido é amarelo nos dois, coberto por testes unitários e de integração.

Meta de período e faixas de tolerância são conceitos distintos. O semáforo usa `limite_verde`/`limite_amarelo`; a meta é exposta separadamente. Não redefinimos as tolerâncias a partir da meta porque o material não especifica essa transformação.

Overrides válidos prevalecem no valor efetivo. `real` permanece intacto; o contrato expõe o texto original, o valor convertido, a justificativa existente no payload e a situação `AUSENTE`, `APLICADO` ou `INVALIDO`. Zero é um override válido.

O parser aceita decimal com ponto ou vírgula, sem separadores de milhar. Rejeita mistura ambígua de separadores, texto inválido e valores não finitos. Um override inválido preserva a medição original e expõe a ocorrência, em vez de converter para zero. Não aplicamos cortes arbitrários a valores negativos ou superiores a 100: o pacote não define uma política de saneamento para isso.

## 7. Seleção determinística, duplicatas e dados sintéticos

O legado escolhia metas com `LIMIT 1` sem ordenação e medições com `LIMIT 8` sem garantir os quatro indicadores. A massa contém duplicatas e foi gerada com relações artificiais. Foi necessário fixar uma política reproduzível:

- **Metas:** tipo `DIA`, mesma planta/indicador/data, maior ID como desempate. Se ausente ou inválida, usar a meta padrão da definição.
- **Dashboard:** para cada data dos snapshots, uma posição por indicador ativo; selecionar a medição de maior ID naquela planta/data/indicador. Se não houver medição, preservar a posição como indisponível.
- **Resumo de reunião:** preservar todas as medições vinculadas à reunião, ordenadas por indicador/ID.
- **Snapshots:** preservar os registros e duplicatas, ordenando por período descendente e ID descendente. `dias` continua sendo quantidade de snapshots, não um intervalo de calendário.

Maior ID é um desempate técnico documentado; não prova vigência nem horário da medição. O esquema não fornece uma versão de negócio mais confiável. A política pode ser trocada quando houver definição formal, mantendo o restante da arquitetura.

Valores agregados do snapshot são mantidos separados das medições detalhadas: o gerador os sorteia independentemente. `acumulado` é exposto como fornecido. O sistema não recalcula OEE, médias ponderadas ou acumulados históricos a partir de percentuais sem denominadores e fórmulas definidos.

Todas as reuniões da massa original têm medições de apenas um indicador distinto. Por isso os testes de integração criam uma reunião com os quatro indicadores e valores conhecidos. Não alteramos CSVs para esconder os problemas.

## 8. Rastreabilidade e comentários

`campo_escalonado_id` aponta para o escalonamento anterior, não para o PIAP. A consulta do antecedente exige também o mesmo `piap_id`, impedindo apresentar como válido um vínculo cruzado. Cadeias do PIAP são carregadas em lote.

`EscalationPolicy` detecta ciclos, antecedentes ausentes, vínculos com outro PIAP e descontinuidade de níveis. Os alertas são expostos e a navegação termina com segurança. Não reconstruímos ligações por semelhança de datas ou descrição.

A listagem de PIAPS retorna até cinco comentários recentes por item; o detalhe retorna todos. Resumos de reunião mantêm comentários de reunião, planos e PIAPS em suas coleções próprias. Status e semáforos dos planos são os valores persistidos; não recalculamos vencimento usando a data atual sobre um histórico sintético sem contrato para tal regra.

## 9. Frontend e estado

A aplicação é uma SPA interna de consulta, sem requisito de SEO ou renderização no servidor. React, TypeScript e Vite permitem uma interface simples de servir por Nginx, com fallback para as rotas do cliente. O cliente usa a mesma origem no Compose por proxy para a API.

TanStack Query gerencia carregamento, erro, atualização e cache local das consultas. Chaves incluem os filtros; estado de seleção e navegação pertence à interface. O cache do cliente reduz requisições de navegação, mas não é usado como evidência de melhoria do backend. As regras de KPI continuam no servidor.

A interface distingue vazio, falha e indisponibilidade. Filtros são aplicados no servidor e representados na URL. Semáforos têm rótulos além de cores. Datas de calendário são formatadas sem deslocamento de fuso; os gráficos não apresentam snapshots duplicados como se fossem medições independentes a somar.

## 10. Testes, operação e reprodução

Testes unitários cobrem políticas e validação. Testcontainers e WebApplicationFactory exercitam HTTP e PostgreSQL real, com fixtures próprias. Testes do frontend e de navegador verificam comportamento e navegação, não apenas renderização de componentes isolados.

A carga de desenvolvimento usa os CSVs originais, uma transação de carga, ajuste de sequences e `ANALYZE`. Não executa os scripts originais que regeneravam dados e truncavam tabelas. Arquivos de dependências e lockfiles são versionados; builds e testes devem ser reproduzidos pelos comandos do README.

Logs são estruturados, com correlação de requisições. Não adicionamos stack distribuída de observabilidade ou cache de servidor sem necessidade demonstrada. A contagem de comandos SQL e as medições externas são suficientes para investigar o problema proposto, com planos de execução para o banco.

Não há autenticação no escopo fornecido. O Compose publica os serviços em loopback e usa credenciais locais de avaliação. A solução não é apresentada como uma implantação pública pronta: identidade, autorização por planta, gestão de segredos, backups e monitoramento operacional dependem do contexto real.
