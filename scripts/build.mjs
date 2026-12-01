import { spawnSync } from 'node:child_process';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const compiler = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');

async function copyCommonJsDeclarations(sourceDirectory, destinationDirectory) {
  await mkdir(destinationDirectory, { recursive: true });
  for (const entry of await readdir(sourceDirectory, { withFileTypes: true })) {
    const sourcePath = path.join(sourceDirectory, entry.name);
    if (entry.isDirectory()) {
      await copyCommonJsDeclarations(sourcePath, path.join(destinationDirectory, entry.name));
    } else if (entry.name.endsWith('.d.ts')) {
      const declaration = await readFile(sourcePath, 'utf8');
      const cjsDeclaration = declaration.replace(/(['"])([^'"]+)\.js\1/g, '$1$2.cjs$1');
      await writeFile(path.join(destinationDirectory, entry.name.replace(/\.d\.ts$/, '.d.cts')), cjsDeclaration);
    }
  }
}

await rm(path.join(root, 'dist'), { recursive: true, force: true });

const result = spawnSync(process.execPath, [compiler, '--project', 'tsconfig.esm.json'], {
  cwd: root,
  stdio: 'inherit',
});
if (result.error) throw result.error;
if (result.status !== 0) process.exitCode = result.status ?? 1;
else {
  await build({
    entryPoints: [
      { in: 'src/index.ts', out: 'index' },
      { in: 'src/templates/index.ts', out: 'templates/index' },
      { in: 'src/layouts/index.ts', out: 'layouts/index' },
      { in: 'src/react/index.ts', out: 'react/index' },
      { in: 'src/pdf/index.ts', out: 'pdf/index' },
    ],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'node18',
    packages: 'external',
    outdir: path.join(root, 'dist', 'cjs'),
    absWorkingDir: root,
  });
  await build({
    entryPoints: ['src/pdf/index.ts'],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    external: ['@pdf-lib/fontkit', 'pdf-lib'],
    outfile: path.join(root, 'dist', 'browser', 'pdf', 'index.js'),
    absWorkingDir: root,
  });

  const cjsDir = path.join(root, 'dist', 'cjs');
  await mkdir(cjsDir, { recursive: true });
  await writeFile(path.join(cjsDir, 'package.json'), '{"type":"commonjs"}\n');
  await copyCommonJsDeclarations(path.join(root, 'dist', 'esm'), cjsDir);
}
