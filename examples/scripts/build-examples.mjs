import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nextCli = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const viteCli = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const commands = [
  [process.execPath, ['--check', 'node-cli/index.mjs']],
  [process.execPath, ['index.mjs'], 'node-cli'],
  [process.execPath, [nextCli, 'build', 'nextjs']],
  [process.execPath, [viteCli, 'build', '--config', 'vite-react/vite.config.mjs']],
  [process.execPath, ['--check', 'express/index.mjs']],
  [process.execPath, ['scripts/test-express.mjs']],
];

for (const [command, args, directory = '.'] of commands) {
  const result = spawnSync(command, args, { cwd: path.join(root, directory), stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
