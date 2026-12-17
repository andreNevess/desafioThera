import { performance } from 'node:perf_hooks';
import { createHash } from 'node:crypto';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = new Map();
for (let i = 2; i < process.argv.length; i += 2) {
  if (!process.argv[i]?.startsWith('--') || !process.argv[i + 1]) throw new Error('Use --option value. See benchmarks/README.md.');
  args.set(process.argv[i].slice(2), process.argv[i + 1]);
}
const integer = (name, fallback, max) => {
  const value = Number(args.get(name) ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > max) throw new Error(`Invalid --${name}`);
  return value;
};
const config = {
  baseline: args.get('baseline') ?? 'http://localhost:3300',
  candidate: args.get('candidate') ?? 'http://localhost:5080',
  samples: integer('samples', 30, 10000),
  warmup: integer('warmup', 5, 1000),
  concurrency: integer('concurrency', 1, 100),
  timeoutMs: integer('timeout-ms', 30000, 300000),
};
const output = resolve(root, args.get('output') ?? 'benchmarks/results.json');
const endpoints = ['/health', '/api/reunioes', '/api/dashboard/1', '/api/piaps', '/api/escalonamentos', '/api/reunioes/1/resumo'];
const digest = value => createHash('sha256').update(value).digest('hex');
const sortedIds = values => (values ?? []).map(x => x.id ?? x.medicao_id ?? x.pessoa_id ?? x.pilar_id).sort((a, b) => a - b);

// This verifies requested entity identity/cardinality, not full semantic parity.
// KPI policy, metadata and detail selection intentionally differ; integration
// tests and the decision log cover those changes separately.
function identity(path, body) {
  if (path === '/health') return { status: body.status };
  if (path.startsWith('/api/dashboard/')) return { planta: body.planta?.id, snapshots: sortedIds(body.snapshots) };
  if (path.endsWith('/resumo')) return {
    reuniao: body.reuniao?.id,
    participantes: sortedIds(body.participantes), pilares: sortedIds(body.pilares),
    indicadores: sortedIds(body.indicadores), planos: sortedIds(body.planos_acao),
    piaps: sortedIds(body.piaps), comentarios: sortedIds(body.comentarios),
  };
  return { ids: sortedIds(body.itens), total: body.total };
}

async function request(base, path) {
  const started = performance.now();
  try {
    const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(config.timeoutMs), headers: { accept: 'application/json' } });
    const text = await response.text();
    const durationMs = performance.now() - started;
    let body;
    try { body = JSON.parse(text); } catch { return { durationMs, status: response.status, error: 'Invalid JSON', bytes: Buffer.byteLength(text) }; }
    return {
      durationMs, status: response.status, bytes: Buffer.byteLength(text),
      queries: Number.isFinite(body.consultas_sql) ? body.consultas_sql : null,
      serverMs: Number.isFinite(body.tempo_ms) ? body.tempo_ms : null,
      identity: identity(path, body),
      identityHash: digest(JSON.stringify(identity(path, body))),
      error: response.status === 200 ? null : `HTTP ${response.status}`,
    };
  } catch (error) {
    return { durationMs: performance.now() - started, status: null, bytes: 0, error: `${error.name}: ${error.message}` };
  }
}

async function run(base, path, count, concurrency) {
  const results = Array(count);
  let next = 0;
  const started = performance.now();
  await Promise.all(Array.from({ length: Math.min(concurrency, count) }, async () => {
    while (next < count) {
      const index = next++;
      results[index] = await request(base, path);
    }
  }));
  return { results, elapsedMs: performance.now() - started };
}

const round = n => Math.round(n * 1000) / 1000;
const quantile = (values, fraction) => values.length ? values[Math.max(0, Math.ceil(values.length * fraction) - 1)] : null;
function summarize(phase) {
  const durations = phase.results.filter(x => !x.error).map(x => x.durationMs).sort((a, b) => a - b);
  const metrics = key => phase.results.filter(x => !x.error && Number.isFinite(x[key])).map(x => x[key]);
  const range = values => values.length ? { min: Math.min(...values), max: Math.max(...values), mean: round(values.reduce((a, b) => a + b) / values.length) } : null;
  return {
    successful: durations.length, errors: phase.results.length - durations.length,
    elapsedMs: round(phase.elapsedMs), throughputPerSecond: round(durations.length / (phase.elapsedMs / 1000)),
    latencyMs: { p50: quantile(durations, .5), p95: quantile(durations, .95), p99: quantile(durations, .99) },
    sqlCommands: range(metrics('queries')), responseBytes: range(metrics('bytes')), serverMs: range(metrics('serverMs')),
    identityStable: new Set(phase.results.filter(x => !x.error).map(x => x.identityHash)).size === 1,
    firstIdentity: phase.results.find(x => !x.error)?.identity ?? null,
  };
}

const csvDirectory = resolve(root, 'referencia/pgr-teste-tecnico-senior/sql/dados');
const dataset = [];
for (const name of (await readdir(csvDirectory)).filter(x => x.endsWith('.csv')).sort()) {
  const bytes = await readFile(resolve(csvDirectory, name));
  dataset.push({ file: name, bytes: bytes.length, sha256: digest(bytes) });
}
const report = {
  startedAt: new Date().toISOString(), config,
  machine: { node: process.version, platform: process.platform, release: os.release(), cpu: os.cpus()[0]?.model, logicalCpus: os.cpus().length, totalMemoryBytes: os.totalmem() },
  methodology: 'HTTP end-to-end through complete body read; nearest-rank percentiles over successful samples; controlled closed-loop concurrency, warmups excluded; variants sequential; identity checks do not assert full payload equivalence.',
  dataset,
  endpoints: [],
};
await mkdir(dirname(output), { recursive: true });
for (const path of endpoints) {
  const entry = { path };
  for (const variant of ['baseline', 'candidate']) {
    const warm = await run(config[variant], path, config.warmup, config.concurrency);
    const measured = await run(config[variant], path, config.samples, config.concurrency);
    entry[variant] = { warmupErrors: warm.results.filter(x => x.error).length, summary: summarize(measured), samples: measured.results };
    console.log(`${variant.padEnd(9)} ${path.padEnd(28)} p95=${entry[variant].summary.latencyMs.p95?.toFixed(2) ?? '-'}ms errors=${entry[variant].summary.errors} SQL=${entry[variant].summary.sqlCommands?.mean ?? '-'}`);
  }
  entry.identityMatches = JSON.stringify(entry.baseline.summary.firstIdentity) === JSON.stringify(entry.candidate.summary.firstIdentity)
    && entry.baseline.summary.firstIdentity !== null;
  report.endpoints.push(entry);
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
}
report.completedAt = new Date().toISOString();
await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Saved ${output}`);
if (report.endpoints.some(e => !e.identityMatches || e.baseline.summary.errors || e.candidate.summary.errors || e.baseline.warmupErrors || e.candidate.warmupErrors)) process.exitCode = 1;
