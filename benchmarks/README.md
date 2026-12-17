# Comparação de desempenho

O runner usa somente módulos nativos do Node.js. Requer as duas APIs já iniciadas e bancos isolados carregados com os mesmos CSVs. Ele não cria, modifica ou reseta bancos.

Com o container do projeto já iniciado, criar um banco **novo** para a referência. Estes comandos não devem ser usados para recarregar um banco existente:

```sh
docker exec cr-digital-postgres-1 createdb -U pgr_dev pgr_baseline
docker exec cr-digital-postgres-1 psql -U pgr_dev -d pgr_baseline -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/001-seed.sql
```

O segundo comando usa o mesmo schema e os mesmos CSVs do ambiente principal, sem executar `010-indexes.sh`. Se `createdb` indicar que o banco já existe, pare e verifique a origem dos dados; não apague nem recarregue automaticamente. A referência exige o runtime .NET 8, além do SDK .NET 10 usado para a solução nova.

Em um terminal PowerShell exclusivo para o legado:

```powershell
New-Item -ItemType Directory -Force .artifacts/legacy | Out-Null
Copy-Item referencia/pgr-teste-tecnico-senior/legado/*.cs .artifacts/legacy
Copy-Item referencia/pgr-teste-tecnico-senior/legado/Legado.csproj .artifacts/legacy
dotnet build .artifacts/legacy/Legado.csproj -c Release -p:TreatWarningsAsErrors=false -p:CheckEolTargetFramework=false -p:RestorePackagesWithLockFile=false
$env:PGR_DB_HOST = '127.0.0.1'
$env:PGR_DB_PORT = '55432'
$env:PGR_DB_NAME = 'pgr_baseline'
$env:PORT = '3300'
dotnet .artifacts/legacy/bin/Release/net8.0/Legado.dll
```

A compilação ocorre na cópia descartável para manter o material recebido intacto. As opções de aviso se aplicam somente ao baseline .NET 8, fora de suporte; a solução nova mantém avisos como erros. O executável `dotnet` usado para iniciar o baseline deve conseguir localizar o runtime 8.

Em outro terminal, iniciar a nova API conforme o README principal, com `PGR_DB_HOST=127.0.0.1`, `PGR_DB_NAME=pgr_teste` e porta HTTP 5080. Não herdar a configuração de banco do terminal do legado.

```sh
node benchmarks/compare.mjs --baseline http://localhost:3300 --candidate http://localhost:5080 --samples 30 --warmup 5 --concurrency 1 --output benchmarks/results.json
```

Opções: `--samples`, `--warmup`, `--concurrency`, `--timeout-ms`, `--baseline`, `--candidate` e `--output`. Todas recebem um valor. A concorrência é fechada: cada trabalhador envia a próxima requisição depois da anterior terminar. É possível executar outro cenário com concorrência maior, preservando um arquivo diferente.

Os seis endpoints obrigatórios são medidos. Cada variante recebe aquecimento antes das amostras. A duração inclui HTTP e leitura integral do corpo; o parse JSON ocorre depois da medição. Percentis usam nearest-rank sobre sucessos. Vazão considera sucessos/tempo total da fase; erros e timeouts são registrados individualmente. Não se misturam tempos de aquecimento com resultados.

O JSON inclui amostras, p50/p95/p99, vazão, erros, tamanho de resposta, contagem SQL fornecida pela API, hardware e SHA-256 de cada CSV. A checagem de identidade compara IDs e cardinalidades principais: ela **não prova equivalência integral de payload**. Correções de regras, seleção dos KPIs e extensões de contrato precisam ser avaliadas pelos testes e pelo registro de decisões.

O benchmark falha com exit code 1 em erros HTTP/rede, falhas de aquecimento ou divergência de identidades. Resultados parciais são salvos por endpoint para permitir diagnóstico.

Para regenerar os planos de execução das consultas representativas (somente leitura), com o Docker acessível:

```sh
node benchmarks/explain.mjs
```

Esse comando executa o SQL de `benchmarks/queries/` com `EXPLAIN (ANALYZE, BUFFERS, SETTINGS)` nos bancos `pgr_baseline` e `pgr_teste` do container `cr-digital-postgres-1`, gravando `docs/performance/`. Variáveis opcionais: `PGR_BENCH_CONTAINER`, `PGR_DB_USER`, `PGR_BASELINE_DB`, `PGR_DB_NAME`. Os bancos precisam existir previamente; o comando não altera dados nem índices. As consultas representam a seleção inicial do código entregue; alterações posteriores devem atualizar essas amostras junto com as medições.
