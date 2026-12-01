import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function runNpm(args, options = {}) {
  if (process.env.npm_execpath) {
    return spawnSync(process.execPath, [process.env.npm_execpath, ...args], {
      cwd: options.cwd ?? projectDir,
      encoding: 'utf8',
      ...options,
    });
  }
  return spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, {
    cwd: options.cwd ?? projectDir,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    ...options,
  });
}

test('packed library installs and works for ESM, CommonJS, and TypeScript consumers', { timeout: 60000 }, async (t) => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'indianchequeprinter-consumer-'));
  t.after(() => rm(tempDir, { recursive: true, force: true }));

  const sourceManifest = JSON.parse(await readFile(path.join(projectDir, 'package.json'), 'utf8'));
  const packed = runNpm(['pack', '--pack-destination', tempDir, '--json']);
  assert.equal(packed.status, 0, `${packed.stdout}\n${packed.stderr}`);
  const packOutput = JSON.parse(packed.stdout);
  const packInfo = Array.isArray(packOutput) ? packOutput[0] : packOutput;
  const packageId = packInfo.id ?? `${packInfo.name}@${packInfo.version}`;
  assert.equal(packageId, `${sourceManifest.name}@${sourceManifest.version}`);
  const paths = packInfo.files.map((file) => file.path);
  assert.equal(paths.some((file) => file.startsWith('examples/')), false, 'framework examples must not be published');
  assert.equal(paths.some((file) => file.startsWith('tests/')), false);
  assert.equal(paths.some((file) => file.endsWith('.map')), false);
  assert.equal(paths.includes('dist/esm/index.d.ts'), true);
  assert.equal(paths.includes('dist/cjs/index.d.cts'), true);
  assert.equal(paths.includes('dist/esm/layouts/index.d.ts'), true);

  const consumerDir = path.join(tempDir, 'consumer');
  const tarballPath = path.join(tempDir, packInfo.filename);
  const installed = runNpm([
    'install', '--prefix', consumerDir, '--no-audit', '--no-fund',
    tarballPath, 'react', 'pdf-lib', '@pdf-lib/fontkit', '@types/react',
  ], { cwd: projectDir });
  assert.equal(installed.status, 0, `${installed.stdout}\n${installed.stderr}`);

  const manifest = JSON.parse(await readFile(path.join(consumerDir, 'node_modules', sourceManifest.name, 'package.json'), 'utf8'));
  assert.equal(manifest.main, './dist/cjs/index.js');
  assert.equal(manifest.publishConfig.access, 'public');
  assert.equal(manifest.publishConfig.provenance, true);

  const esmSmoke = spawnSync(process.execPath, [
    '--input-type=module',
    '-e',
    `import { amountToIndianRupeesWords, renderChequeHtml } from 'indianchequeprinter';
     import { createBlankTemplate } from 'indianchequeprinter/templates';
     import { getBankLayout } from 'indianchequeprinter/layouts';
     import { generateChequePdf } from 'indianchequeprinter/pdf';
     const template = createBlankTemplate({ id: 'consumer', name: 'Consumer', widthMm: 203, heightMm: 92 });
     if (!amountToIndianRupeesWords(1).startsWith('Rupees ')) process.exit(1);
     if (!renderChequeHtml(template, {}).includes('@page{size:203mm 92mm;margin:0}')) process.exit(2);
     if (getBankLayout('Canara Bank').verified !== false) process.exit(3);
     const pdf = await generateChequePdf(template, {});
     if (new TextDecoder().decode(pdf.slice(0, 5)) !== '%PDF-') process.exit(4);`,
  ], { cwd: consumerDir, encoding: 'utf8' });
  assert.equal(esmSmoke.status, 0, `${esmSmoke.stdout}\n${esmSmoke.stderr}`);

  const commonJsSmoke = spawnSync(process.execPath, [
    '-e',
    `const core = require('indianchequeprinter');
     const layouts = require('indianchequeprinter/layouts');
     if (!core.formatIndianNumber || layouts.getBankLayout('SBI').verified !== false) process.exit(1);
     process.stdout.write(core.formatIndianNumber(123456.78));`,
  ], { cwd: consumerDir, encoding: 'utf8' });
  assert.equal(commonJsSmoke.status, 0, `${commonJsSmoke.stdout}\n${commonJsSmoke.stderr}`);
  assert.equal(commonJsSmoke.stdout, '1,23,456.78');

  await writeFile(path.join(consumerDir, 'consumer.mts'), `
import { amountToIndianRupeesWords, type ChequeData } from 'indianchequeprinter';
import { createBlankTemplate } from 'indianchequeprinter/templates';
import { getBankLayout, type VerifiedBankLayout } from 'indianchequeprinter/layouts';
const data: ChequeData = { amount: 25 };
const template = createBlankTemplate({ id: 'typed', name: 'Typed', widthMm: 203, heightMm: 92 });
const layout = getBankLayout('SBI');
const verified: VerifiedBankLayout | undefined = undefined;
console.log(amountToIndianRupeesWords(data.amount ?? 0), template.id, layout.verified, verified);
`);
  await writeFile(path.join(consumerDir, 'consumer.cts'), `
import { formatIndianNumber } from 'indianchequeprinter';
import { getBankLayout } from 'indianchequeprinter/layouts';
console.log(formatIndianNumber(10), getBankLayout('Axis Bank').verified);
`);
  await writeFile(path.join(consumerDir, 'tsconfig.json'), JSON.stringify({
    compilerOptions: {
      target: 'ES2022',
      module: 'NodeNext',
      moduleResolution: 'NodeNext',
      strict: true,
      skipLibCheck: true,
      noEmit: true,
    },
    include: ['consumer.mts', 'consumer.cts'],
  }, null, 2));
  const compiler = path.join(projectDir, 'node_modules', 'typescript', 'bin', 'tsc');
  const typecheck = spawnSync(process.execPath, [compiler, '--project', path.join(consumerDir, 'tsconfig.json')], {
    cwd: consumerDir,
    encoding: 'utf8',
  });
  assert.equal(typecheck.status, 0, `${typecheck.stdout}\n${typecheck.stderr}`);
});
