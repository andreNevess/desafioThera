# Contratos HTTP

Base local: `http://localhost:5080`. Contrato gerado pela implementação: `/openapi/v1.json`. Respostas de negócio usam `snake_case`; parâmetros de consulta preservam os nomes documentados abaixo.

## Regras comuns

- IDs devem ser inteiros positivos. `plantaId` cabe em inteiro de 32 bits; IDs de reunião/PIAP em inteiro de 64 bits.
- Níveis aceitos: `N1` a `N5`, com normalização de espaços externos e maiúsculas.
- Listas vazias retornam 200; recursos consultados por ID inexistente retornam 404.
- Parâmetros inválidos retornam 400 com Problem Details e `errors` por parâmetro.
- Falha de consulta ao banco retorna 503; erro inesperado retorna 500. Detalhes internos ficam nos logs.
- Datas: `yyyy-MM-dd`. Timestamps: `yyyy-MM-ddTHH:mm:ss`, sem offset, porque a referência usa timestamp sem fuso.
- Valores ausentes são `null`. Coleções vazias são `[]`. Ausência de medição não significa zero nem semáforo verde.
- Métodos de alteração não são implementados. Não há persistência de comandos de cadastro/edição nesta API.

## Listagens e paginação

Reuniões, PIAPS e escalonamentos retornam o envelope abaixo. O exemplo é ilustrativo:

```json
{
  "total": 0,
  "tempo_ms": 8.42,
  "consultas_sql": 1,
  "itens": [],
  "paginacao": { "pagina": 1, "tamanho": 12, "tem_proxima": false },
  "total_registros": null
}
```

`total` é o número de itens retornados, preservando o significado do legado. O exemplo representa uma seleção vazia. `total_registros` é reservado e permanece `null`: não há contagem total a cada consulta. A próxima página é detectada buscando um item adicional.

`pagina` varia de 1 a 1.000.000 e começa em 1. `tamanho` varia de 1 a 100. Ordenação das três listagens: ID ascendente. Os limites padrão são 12 para reuniões/PIAPS e 15 para escalonamentos. A paginação usa offset; não promete estabilidade entre páginas se um agente externo modificar a base durante a navegação.

`tempo_ms` é o tempo interno de montagem da resposta, não a latência completa observada pelo cliente. `consultas_sql` é a quantidade de comandos executados pela consulta na requisição, não o número de linhas lidas nem a quantidade de operações físicas no plano.

## Rotas obrigatórias

| Método e rota | Parâmetros | Resposta |
|---|---|---|
| `GET /health` | Nenhum | Estado do serviço e conexão |
| `GET /api/reunioes` | `plantaId`, `nivel`, `turno`, `pagina`, `tamanho` | Envelope de reuniões |
| `GET /api/dashboard/{plantaId}` | `dias` | Planta e snapshots com KPIs detalhados |
| `GET /api/piaps` | `plantaId`, `status`, `top3`, `pagina`, `tamanho` | Envelope de PIAPS |
| `GET /api/escalonamentos` | `plantaId`, `nivelOrigem`, `nivelDestino`, `pagina`, `tamanho` | Envelope de eventos |
| `GET /api/reunioes/{id}/resumo` | ID na rota | Resumo completo |

**Health.** Saudável: HTTP 200 com `{"status":"ok","servico":"cr-digital","banco":"postgres"}`. Banco indisponível: HTTP 503 com `status: "erro"` e `banco: "offline"`. Não expõe exceções de conexão. A identidade do componente mudou em relação ao legado; os contadores globais de requisições foram removidos.

**Reuniões.** Cada item contém ID, planta, nível, data, dia da semana, início/fim, status, tempo registrado, resumo textual e contagens de participantes, presentes, PIAPS e planos abertos. `planta_nome` mantém o formato `nome (codigo)`. `turno` aceita A/MANHA/MANHÃ, B/TARDE e C/NOITE; as faixas são 06h–14h, 14h–22h e 22h–06h. Plano aberto significa não concluído e status diferente de CONCLUIDO/CANCELADO.

**Dashboard.** Envelope `{ planta, snapshots, tempo_ms, consultas_sql }`. `dias` aceita 1–30, padrão 10, e significa **quantidade de snapshots**, não quantidade de dias distintos. Snapshots são ordenados por período/ID descendentes; duplicatas de data permanecem identificadas por ID. Uma planta sem histórico retorna `snapshots: []`.

Cada snapshot contém `id`, `planta_id`, `periodo`, `delay`, `speed_loss`, `waste`, `oee`, `tendencia`, `recalculado` e `kpis`. Os números do snapshot são a fonte sintética armazenada; os KPIs detalhados vêm das medições e podem divergir.

Cada KPI detalhado contém identificador/nome/unidade, período, `real`, `acumulado`, `override_valor`, `valor_efetivo`, `meta`, `tipo_periodo`, `origem` e `semaforo`. Extensões: `override_original`, `justificativa_override`, `override_situacao`, `limite_verde`, `limite_amarelo` e `disponivel`. `id` e `medicao_id` identificam a mesma medição; podem ser nulos para uma posição indisponível.

**PIAPS.** `status` aceita ABERTO, EM_ANALISE, EM_TRATATIVA e CONCLUIDO. `top3` aceita true/false ou 1/0. O item contém planta, reunião, autor, problema, impacto, ação imediata, marcadores, status, criação, escalonamentos e até cinco comentários recentes. Inclui `criado_por_id` e `alertas_rastreabilidade`. Filtrar `plantaId` atua no banco, sobre toda a seleção.

**Escalonamentos.** Cada item contém `id`, `piap_id`, `nivel_origem`, `nivel_destino`, `campo_escalonado_id`, `escalonamento_anterior`, `motivo`, `criado_em` e `piap_resumo`. O campo de rastreio identifica o evento anterior. O antecedente só é materializado se pertencer ao mesmo PIAP; o identificador original é preservado mesmo quando a referência está inconsistente.

**Resumo.** Envelope com `reuniao`, `tempo_total_pilares_segundos`, `participantes`, `pilares`, `indicadores`, `planos_acao`, `piaps`, `comentarios`, `tempo_ms` e `consultas_sql`. Pilares seguem `ordem` e ID; indicadores mantêm todas as medições da reunião. Planos incluem dono e comentários. PIAPS incluem sua cadeia e comentários. Reunião inexistente retorna 404.

## Consultas adicionais

| Método e rota | Motivo | Resposta |
|---|---|---|
| `GET /api/plantas` | Catálogo real para o seletor | Envelope com `itens` contendo `id`, `nome`, `codigo`, `ativa`; sem paginação |
| `GET /api/piaps/{id}` | Detalhe acessível por URL e cadeia completa | Um PIAP diretamente, com todos os comentários e alertas |

O catálogo inclui plantas mesmo sem reuniões ou snapshots. Não é deduzido de uma página parcial de reuniões. O detalhe de PIAP não depende de o registro estar na página atualmente carregada.

## Erros

Exemplo de parâmetro inválido; o identificador de correlação varia por requisição:

```json
{
  "type": "https://httpstatuses.com/400",
  "title": "Parâmetro inválido",
  "status": 400,
  "detail": "nivel deve ser N1, N2, N3, N4 ou N5.",
  "instance": "/api/reunioes",
  "errors": { "nivel": ["nivel deve ser N1, N2, N3, N4 ou N5."] },
  "traceId": "identificador-da-requisicao"
}
```

O cliente não deve depender do texto da mensagem para decidir seu fluxo; deve usar status e parâmetro. O header `X-Trace-Id` permite correlacionar a solicitação. O health tem seu próprio corpo de status documentado acima.

## Regras de indicador e compatibilidade

A política de cor é única em todos os endpoints. OEE=80 com limites 85/75 é amarelo; perdas usam a direção oposta. Override válido, inclusive zero, prevalece no valor efetivo; inválido mantém o real e informa a situação. Limites ausentes ou incoerentes produzem `INDISPONIVEL`.

Metas usam DIA, mesma data e maior ID como desempate; se não houver meta válida, usam a definição do indicador. Dashboard escolhe a medição de maior ID por indicador/data/planta; resumo mantém todas as vinculadas à reunião. Essas regras substituem a seleção arbitrária do legado e estão justificadas em [DECISOES.md](../DECISOES.md).
