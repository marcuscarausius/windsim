import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { unlinkSync } from 'node:fs';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

const entry = process.argv[2];
if (!entry) {
  console.error('Usage: node bench/runTs.mjs <path-to-ts-file> [args...]');
  process.exit(1);
}

const outFile = join(tmpdir(), `windsim_${basename(entry, '.ts')}_${process.pid}.cjs`);
esbuild.buildSync({
  entryPoints: [entry],
  bundle: true,
  platform: 'node',
  target: 'node20',
  outfile: outFile,
});

const res = spawnSync(process.execPath, [outFile, ...process.argv.slice(3)], {
  stdio: 'inherit',
});

try {
  unlinkSync(outFile);
} catch {
  // ignore cleanup error
}

process.exit(res.status ?? 1);
