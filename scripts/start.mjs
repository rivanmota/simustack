import { existsSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';

if (!existsSync('packages/web/dist/index.html')) {
  console.log('Building web UI (first run)...');
  const r = spawnSync('npm', ['run', 'build', '-w', '@simustack/web'], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
const args = ['tsx', 'packages/server/src/main.ts', ...process.argv.slice(2)];
spawn('npx', args, { stdio: 'inherit' }).on('exit', (c) => process.exit(c ?? 0));
