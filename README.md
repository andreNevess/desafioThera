# CR Digital

Solução fullstack para modernizar as consultas do sistema de rotinas industriais: reuniões N1–N5, indicadores, PIAPS, escalonamentos e planos de ação. Backend em **.NET 10**, interface em **React/TypeScript** e persistência em **PostgreSQL 16**.

A entrega implementa as seis rotas exigidas pelo desafio e duas consultas de apoio à interface. Centraliza regras de indicadores, elimina consultas por item e preserva a massa original. O frontend permite explorar dados reais, filtrar listagens e navegar entre reunião, problema e escalonamento.

## Executar a solução completa

Pré-requisito: Docker com suporte a containers Linux e Docker Compose, em execução. Na raiz do repositório:

```sh
docker compose up -d --build
```

Na primeira inicialização de um volume vazio, o PostgreSQL carrega os CSVs originais, ajusta as sequences, aplica os índices e atualiza as estatísticas. Aguarde a conclusão da carga; o serviço da API depende da disponibilidade do banco.

| Recurso | Endereço padrão |
|---|---|
| Interface | http://localhost:5173 |
| API | http://localhost:5080 |
| Disponibilidade | http://localhost:5080/health |
| Contrato OpenAPI | http://localhost:5080/openapi/v1.json |
| PostgreSQL local | 127.0.0.1:55432 |

```sh
docker compose ps
docker compose logs --tail 100 api
docker compose down
```

`docker compose down` encerra os serviços e **preserva o volume de dados**. Reiniciar o ambiente não regenera nem recarrega a massa. Os scripts de inicialização do PostgreSQL só executam automaticamente em um volume vazio. O ambiente de avaliação usa credenciais locais definidas em [.env.example](.env.example); copiar esse arquivo para `.env` é opcional quando se usam os valores padrão.

## Desenvolver localmente

Instale **.NET SDK 10**, **Node.js 24** e Docker. Confira `dotnet --version` e `node --version` antes de começar. A aplicação de referência usa .NET 8; a solução nova exige .NET 10.

Inicie somente o banco:

```sh
docker compose up -d postgres
```

Em um terminal na raiz:

```sh
dotnet run --project src/CrDigital.Api
```

Em outro terminal na raiz:

```sh
npm --prefix web ci
npm --prefix web run dev
```

O Vite encaminha `/api` e `/health` à API em `localhost:5080`. Se API e interface já estiverem no Compose, encerre esses dois serviços antes de iniciar as versões de desenvolvimento para liberar suas portas:

```sh
docker compose stop api web
```

Nesta máquina de desenvolvimento também foram preparados runtimes locais em `.tools/dotnet/dotnet.exe` e `.tools/node-v24.24.0-win-x64/`. A pasta `.tools` não é versionada nem necessária no Docker. Caso o `dotnet` do sistema seja antigo, execute o SDK local pelo caminho explícito ou instale o SDK 10. O mesmo vale para o Node 24; não usar o Node 20 instalado anteriormente para esta interface.

## Testes e verificações

Os testes de integração iniciam um PostgreSQL próprio com Testcontainers e fixtures pequenas. Precisam de Docker, mas não utilizam nem alteram o banco de desenvolvimento.

```sh
dotnet test CrDigital.slnx -c Release
npm --prefix web ci
npm --prefix web run lint
npm --prefix web test
npm --prefix web run build
```

Os scripts `scripts/verify.ps1` e `scripts/verify.sh` agrupam as verificações de backend e frontend. Os testes de navegador são uma etapa adicional, com a aplicação completa já disponível em `http://localhost:5173`:

```sh
cd tests/e2e
npm ci
npx playwright install chromium
npm test
```

Fixtures de regra e integração são independentes dos CSVs de carga: a massa fornecida tem incoerências conhecidas e não pode ser usada como única referência para validar fórmulas. A relação entre requisitos e evidências está em [docs/ACEITE.md](docs/ACEITE.md). As comparações de desempenho, condições e limitações ficam em [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

A [verificação desta entrega](docs/VERIFICACAO.md) registra 94 casos automatizados aprovados, a instalação Docker em volume novo e as condições em que os resultados foram obtidos.

## Arquitetura e navegação

```text
web/                         React, rotas e consultas tipadas
src/CrDigital.Api/           HTTP, validação, OpenAPI e composição
src/CrDigital.Core/          Contratos e políticas de domínio
src/CrDigital.Infrastructure/ SQL parametrizado e PostgreSQL
tests/                      Unitários, integração e navegador
database/                   Carga original e migrações de índices
referencia/                 Material recebido, preservado
```

A interface oferece dashboard por planta, listagem e resumo de reuniões, PIAPS com detalhe e consulta de escalonamentos. Planos de ação são exibidos no contexto da reunião. Indicadores ausentes aparecem como indisponíveis; overrides preservam o valor original e sua justificativa disponível.

Capturas da aplicação com dados reais da massa: [dashboard](docs/images/dashboard.png) e [reuniões em tela pequena](docs/images/reunioes-mobile.png). O [OpenAPI exportado](docs/openapi.json) permite inspecionar os contratos sem iniciar o serviço; a rota `/openapi/v1.json` é a versão gerada pela aplicação em execução.

O backend é um monólito modular com regras independentes de HTTP e banco. As consultas retornam projeções específicas; agregações evitam multiplicação de linhas entre relacionamentos. O acesso usa pool de conexões, execução assíncrona, cancelamento e número de comandos limitado por funcionalidade.

## Configuração

| Variável | Valor padrão / finalidade |
|---|---|
| `PGR_DB_HOST` | `127.0.0.1` em desenvolvimento; `postgres` no Compose |
| `PGR_DB_PORT` | `55432` local; o Compose usa `5432` internamente |
| `PGR_DB_NAME` | `pgr_teste` |
| `PGR_DB_USER` | `pgr_dev` |
| `PGR_DB_PASSWORD` | Credencial local de avaliação em `.env.example` |
| `ConnectionStrings__CrDigital` | Connection string completa; tem precedência sobre `PGR_DB_*` |
| `API_PORT` / `WEB_PORT` | Portas externas do Compose: `5080` / `5173` |
| `ASPNETCORE_URLS` | Endereço da API fora do Compose; padrão `http://localhost:5080` |
| `Cors__Origins__0` | Origem permitida para acesso direto à API; padrão `http://localhost:5173` |

Os serviços do Compose são publicados somente na interface local. A aplicação é uma entrega de avaliação; autenticação e autorização não foram especificadas no enunciado. Uma implantação exposta exigiria definir identidade, permissões por planta, segredos e política de operação.

## Escopo e decisões

Os contratos formais do teste são de consulta. A interface implementa navegação e filtros reais; não simula persistência com botões de cadastro ou edição. Comandos de criação, cronometragem ao vivo, reprocessamento de indicadores e notificações exigem contratos e regras adicionais.

Consulte [DECISOES.md](DECISOES.md) para as escolhas e trade-offs, e [docs/CONTRATOS.md](docs/CONTRATOS.md) para filtros, envelopes, nulidade, paginação e diferenças intencionais em relação ao legado. O documento [ANALISE_E_PLANO.md](ANALISE_E_PLANO.md) registra o diagnóstico anterior à implementação.
