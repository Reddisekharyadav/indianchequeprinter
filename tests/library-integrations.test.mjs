import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { isValidElement } from 'react';
import { createBlankTemplate } from '../dist/esm/templates/index.js';
import { ChequePreview } from '../dist/esm/react/index.js';
import { generateChequePdf, generateChequesPdf } from '../dist/esm/pdf/index.js';

const template = {
  ...createBlankTemplate({
    id: 'pdf-test',
    name: 'PDF test',
    widthMm: 203,
    heightMm: 92,
  }),
  fields: [{
    id: 'payee',
    kind: 'text',
    dataKey: 'payee',
    xMm: 10,
    yMm: 12,
    widthMm: 50,
    heightMm: 10,
    fontSizePt: 12,
    color: '#123456',
  }],
};

test('optional React preview renders physical millimeter dimensions', () => {
  const element = ChequePreview({ template, data: { payee: 'Example Ltd' }, className: 'preview' });
  assert.ok(isValidElement(element));
  assert.equal(element.props.className, 'preview');
  assert.equal(element.props.style.width, '203mm');
  assert.equal(element.props.style.height, '92mm');
});

test('PDF export preserves exact page dimensions and rejects overflowing text', async () => {
  const bytes = await generateChequePdf(template, { payee: 'Example Ltd' });
  assert.equal(new TextDecoder().decode(bytes.slice(0, 8)), '%PDF-1.7');
  const pdf = await PDFDocument.load(bytes);
  const pageSize = pdf.getPage(0).getSize();
  assert.ok(Math.abs(pageSize.width - (203 * 72 / 25.4)) < 0.01);
  assert.ok(Math.abs(pageSize.height - (92 * 72 / 25.4)) < 0.01);

  await assert.rejects(
    generateChequePdf(template, { payee: 'This text cannot fit into the measured cheque field' }),
    /exceeds its width/,
  );

  const edgeTemplate = {
    ...template,
    fields: [{ ...template.fields[0], xMm: 200, yMm: 12, widthMm: undefined, heightMm: undefined }],
  };
  await assert.rejects(generateChequePdf(edgeTemplate, { payee: 'Field runs beyond cheque edge' }), /exceeds its width/);
  const bottomTemplate = {
    ...edgeTemplate,
    fields: [{ ...edgeTemplate.fields[0], xMm: 10, yMm: 90 }],
  };
  await assert.rejects(generateChequePdf(bottomTemplate, { payee: 'x' }), /exceeds the available cheque height/);

  const secondTemplate = { ...template, id: 'second', widthMm: 200, heightMm: 90 };
  const multiPage = await generateChequesPdf([
    { template, data: { payee: 'First' } },
    { template: secondTemplate, data: { payee: 'Second' } },
  ]);
  const multiPageDocument = await PDFDocument.load(multiPage);
  assert.equal(multiPageDocument.getPageCount(), 2);
  assert.ok(Math.abs(multiPageDocument.getPage(1).getSize().width - (200 * 72 / 25.4)) < 0.01);
});

test('public TypeScript entry points type-check in an isolated consumer fixture', () => {
  const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const compiler = path.join(projectDir, 'node_modules', 'typescript', 'bin', 'tsc');
  const checked = spawnSync(process.execPath, [
    compiler,
    '--project',
    path.join(projectDir, 'examples', 'typescript-consumer', 'tsconfig.json'),
  ], { cwd: projectDir, encoding: 'utf8' });
  assert.equal(checked.status, 0, `${checked.stdout}\n${checked.stderr}`);
});
