# Verificação da entrega

Execuções locais em 16/12/2026, no Windows com Docker Desktop usando containers Linux.

| Verificação | Resultado |
|---|---|
| Testes unitários .NET | 50 aprovados, sem falhas ou ignorados |
| Integração HTTP + PostgreSQL isolado | 24 aprovados, incluindo indisponibilidade do banco |
| Testes de frontend | 12 aprovados |
| Jornadas Playwright | 8 aprovadas em desenvolvimento e novamente na instalação Docker limpa |
| TypeScript/build, ESLint e Prettier | Aprovados |
| Builds Docker de API e interface | Aprovados, com restore/install a partir dos lockfiles |
| Inicialização do PostgreSQL em volume novo | Carga original e 11 índices aplicados; 20.000 reuniões e 12 plantas conferidas |
| Acessibilidade automatizada no dashboard | Nenhuma violação séria ou crítica no teste axe |
| Tela pequena | Viewport de 390 px, sem overflow horizontal da página; tabelas com rolagem própria |
| Integridade do material recebido | 27 arquivos originais conferidos por SHA-256 contra o ZIP; nenhuma alteração |
| Benchmark HTTP | 840 requisições medidas e 156 aquecimentos, sem erros/timeouts; ver [metodologia e resultados](PERFORMANCE.md) |

São **94 casos de teste automatizados distintos**: 50 + 24 + 12 + 8. Reexecuções de uma mesma suíte não aumentam essa contagem.

O teste de instalação utilizou um projeto Compose separado (`cr-digital-verificacao`) e um volume novo. A API e o frontend foram construídos a partir do código e dos lockfiles. As oito jornadas foram executadas contra o Nginx e a API em containers, incluindo abertura direta de detalhes, paginação, erro recuperável, 404 e navegação móvel. Os recursos temporários desse projeto foram removidos depois da validação; o ambiente principal foi mantido disponível.

As capturas em [images/dashboard.png](images/dashboard.png) e [images/reunioes-mobile.png](images/reunioes-mobile.png) vieram dessa execução. O documento [openapi.json](openapi.json) foi exportado da API final em execução.

Ferramentas utilizadas: SDK .NET 10.0.405, Node.js 24.24.0, PostgreSQL 16.16 e Playwright 1.66.0. O workflow GitHub Actions está configurado em `.github/workflows/ci.yml`; não houve execução remota porque a entrega não foi publicada em um repositório externo. Os comandos correspondentes foram executados localmente.

Para repetir as verificações, consultar o [README](../README.md). As fixtures de integração são independentes do banco de desenvolvimento. O teste de acessibilidade automatizado cobre o dashboard e não substitui uma auditoria manual completa de todas as telas.
