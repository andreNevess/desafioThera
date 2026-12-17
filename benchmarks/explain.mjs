import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const container = process.env.PGR_BENCH_CONTAINER ?? 'cr-digital-postgres-1';
const user = process.env.PGR_DB_USER ?? 'pgr_dev';
const databases = [process.env.PGR_BASELINE_DB ?? 'pgr_baseline', process.env.PGR_DB_NAME ?? 'pgr_teste'];
const output = resolve(root, 'docs/performance');
await mkdir(output, { recursive: true });
for (const name of (await readdir(resolve(root, 'benchmarks/queries'))).filter(x => x.endsWith('.sql')).sort()) {
  const sql = await readFile(resolve(root, 'benchmarks/queries', name), 'utf8');
  for (const database of databases) {
    const result = spawnSync('docker', ['exec', '-i', container, 'psql', '-X', '-U', user, '-d', database, '-v', 'ON_ERROR_STOP=1'], {
      input: `EXPLAIN (ANALYZE, BUFFERS, SETTINGS) ${sql}`, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024,
    });
    if (result.error || result.status !== 0) throw result.error ?? new Error(result.stderr);
    const filename = `${name.slice(0, -4)}-${database}.txt`;
    await writeFile(resolve(output, filename), `Database: ${database}\nQuery: benchmarks/queries/${name}\n\n${result.stdout}`);
    console.log(filename);
  }
}
