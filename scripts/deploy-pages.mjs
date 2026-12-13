/**
 * Zero-dependency GitHub Pages deployer for WindSim.
 * Publishes the compiled Vite `dist/` directory to the `gh-pages` branch
 * using an isolated temporary git repository so the working tree on `main`
 * is never touched or switched.
 *
 * Usage: npm run deploy
 */

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const rootDir = resolve(process.cwd());
const distDir = join(rootDir, 'dist');

if (
  !existsSync(join(distDir, 'index.html')) ||
  !existsSync(join(distDir, 'designer.html')) ||
  !existsSync(join(distDir, 'weather.html'))
) {
  console.error('dist/index.html, dist/designer.html, or dist/weather.html missing. Run `npm run build` first.');
  process.exit(1);
}

function git(args, cwd = rootDir) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

const remoteUrl = git(['remote', 'get-url', 'origin']);
const headSha = git(['rev-parse', '--short', 'HEAD']);
const userName = git(['config', 'user.name']);
const userEmail = git(['config', 'user.email']);

const stageDir = mkdtempSync(join(tmpdir(), 'windsim-gh-pages-'));
try {
  cpSync(distDir, stageDir, { recursive: true });
  // Disable Jekyll so GitHub Pages serves Vite assets immediately as-is
  writeFileSync(join(stageDir, '.nojekyll'), '');

  git(['init', '-b', 'gh-pages'], stageDir);
  if (userName) git(['config', 'user.name', userName], stageDir);
  if (userEmail) git(['config', 'user.email', userEmail], stageDir);
  // Use authenticated gh CLI credentials when available (prevents system GCM account mismatches)
  git(['config', '--local', 'credential.helper', ''], stageDir);
  git(['config', '--local', 'credential.https://github.com.helper', ''], stageDir);
  git(['config', '--local', '--add', 'credential.https://github.com.helper', '!gh auth git-credential'], stageDir);
  git(['add', '-A'], stageDir);
  git(['commit', '-m', `Deploy WindSim (${headSha}) to gh-pages`], stageDir);
  git(['remote', 'add', 'origin', remoteUrl], stageDir);

  console.log(`Pushing dist/ (from ${headSha}) to ${remoteUrl} [gh-pages]...`);
  execFileSync('git', ['push', '--force', 'origin', 'gh-pages'], {
    cwd: stageDir,
    stdio: 'inherit',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  console.log('Done! GitHub Pages will update shortly.');
} finally {
  rmSync(stageDir, { recursive: true, force: true });
}
