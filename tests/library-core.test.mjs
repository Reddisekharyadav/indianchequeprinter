import test from 'node:test';
import assert from 'node:assert/strict';
import {
  amountToIndianWords,
  amountToIndianRupeesWords,
  assertValidTemplate,
  formatChequeDateDigits,
  formatDate,
  formatIndianNumber,
  layoutCheque,
  renderChequeHtml,
  TemplateValidationError,
  validateTemplate,
} from '../dist/esm/index.js';
import {
  createBankTemplate,
  createBlankTemplate,
  exportTemplate,
  importTemplate,
  TemplateRegistry,
  updateTemplateField,
} from '../dist/esm/templates/index.js';

test('Indian amount utilities format rupees, paise, and large groups', () => {
  assert.equal(amountToIndianWords(0), 'Zero Only');
  assert.equal(amountToIndianWords(64500.5), 'Sixty Four Thousand Five Hundred and Fifty Paise Only');
  assert.equal(amountToIndianWords(10000000), 'One Crore Only');
  assert.equal(amountToIndianRupeesWords(0), 'Rupees Zero Only');
  assert.equal(amountToIndianRupeesWords(10000000), 'Rupees One Crore Only');
  assert.equal(amountToIndianRupeesWords(999999999.99),
    'Rupees Ninety Nine Crore Ninety Nine Lakh Ninety Nine Thousand Nine Hundred Ninety Nine and Ninety Nine Paise Only');
  assert.throws(() => amountToIndianRupeesWords(1000000000), RangeError);
  assert.equal(
    amountToIndianWords(9876543210),
    'Nine Arab Eighty Seven Crore Sixty Five Lakh Forty Three Thousand Two Hundred Ten Only',
  );
  assert.throws(() => amountToIndianWords(-1), RangeError);
  assert.equal(formatIndianNumber(12345678.5), '1,23,45,678.5');
  assert.equal(formatIndianNumber(12345678.5, { minimumFractionDigits: 2 }), '1,23,45,678.50');
});

test('date formatter accepts valid ISO dates and rejects invalid calendar dates', () => {
  assert.equal(formatDate('2026-02-28'), '28/02/2026');
  assert.equal(formatDate('2026-02-28', 'YYYY-MM-DD'), '2026-02-28');
  assert.throws(() => formatDate('2026-02-30'), RangeError);
  assert.throws(() => formatDate('28/02/2026'), TypeError);
  assert.throws(() => formatDate('2026-02-28', 'MM/DD/YYYY'), TypeError);
  assert.deepEqual(formatChequeDateDigits('2026-01-03'), ['0', '3', '0', '1', '2', '0', '2', '6']);
  const referenceDate = new Date(2026, 10, 30);
  assert.throws(() => formatDate('2026-12-01', 'DD/MM/YYYY', {
    rejectPostDated: true, referenceDate,
  }), /post-dated/);
  assert.throws(() => formatDate('2026-08-29', 'DD/MM/YYYY', {
    rejectStale: true, referenceDate,
  }), /more than 3 months old/);
  assert.equal(formatDate('2026-08-30', 'DD/MM/YYYY', {
    rejectStale: true, referenceDate,
  }), '30/08/2026');
});

test('rupee amount words satisfy output and maximum-value properties', () => {
  let state = 0x5eed1234;
  for (let index = 0; index < 256; index += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const paise = Math.floor((state / 0xFFFFFFFF) * 99_999_999_999);
    const amount = paise / 100;
    const words = amountToIndianRupeesWords(amount);
    assert.match(words, /^Rupees .+ Only$/);
    assert.doesNotMatch(words, /undefined|NaN/);
  }
});

test('blank bank templates contain no assumed coordinates and export/import cleanly', () => {
  const template = createBankTemplate('SBI', { widthMm: 203, heightMm: 92 });
  assert.equal(template.bank, 'SBI');
  assert.equal(createBankTemplate('SBI', {
    widthMm: 203,
    heightMm: 92,
    id: undefined,
    name: undefined,
  }).id, 'custom-sbi');
  assert.deepEqual(template.fields, []);
  assert.deepEqual(importTemplate(exportTemplate(template)), template);
  assert.throws(() => createBlankTemplate({
    id: 'bad',
    name: 'Bad',
    widthMm: -1,
    heightMm: 92,
  }), TemplateValidationError);
});

test('template validation detects duplicate fields and out-of-bounds positions', () => {
  const result = validateTemplate({
    id: 'custom',
    name: 'Custom',
    widthMm: 100,
    heightMm: 50,
    fields: [
      { id: 'payee', kind: 'text', dataKey: 'payee', xMm: 90, yMm: 4, widthMm: 20 },
      { id: 'payee', kind: 'text', dataKey: 'payee', xMm: 2, yMm: 3 },
    ],
  });
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /unique/);
  assert.match(result.errors.join(' '), /fit within/);
});

test('layout applies explicit calibration offsets and safely renders positioned fields', () => {
  const template = createBlankTemplate({
    id: 'measured',
    name: 'Developer-measured layout',
    widthMm: 203,
    heightMm: 92,
  });
  template.offsetXmm = 1;
  template.fields = [
    { id: 'payee', kind: 'text', dataKey: 'payee', xMm: 10, yMm: 12, fontSizePt: 12 },
    { id: 'date', kind: 'date', dataKey: 'date', xMm: 10, yMm: 20 },
    { id: 'amount', kind: 'amount', dataKey: 'amount', xMm: 10, yMm: 30 },
    { id: 'words', kind: 'amount-in-words', dataKey: 'customAmount', xMm: 10, yMm: 40 },
  ];
  assertValidTemplate(template);

  const layout = layoutCheque(template, {
    payee: '<script>alert(1)</script>',
    date: '2026-11-30',
    amount: 1250,
  }, { offsetYmm: -1 });
  assert.equal(layout.fields[0].leftMm, 11);
  assert.equal(layout.fields[0].topMm, 11);
  assert.equal(layout.fields[1].text, '30/11/2026');
  assert.equal(layout.fields[2].text, '1,250');
  assert.equal(layout.fields[3].text, 'One Thousand Two Hundred Fifty Only');
  assert.equal(layoutCheque(template, { customAmount: 42 }, {}).fields[3].text, 'Forty Two Only');

  const html = renderChequeHtml(template, { payee: '<script>alert(1)</script>' });
  assert.match(html, /@page\{size:203mm 92mm;margin:0\}/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>alert/);
});

test('template registry isolates stored and returned template objects', () => {
  const template = createBlankTemplate({
    id: 'registry',
    name: 'Registry test',
    widthMm: 200,
    heightMm: 90,
  });

  template.fields.push({ id: 'name', kind: 'text', dataKey: 'payee', xMm: 3, yMm: 4 });
  const registry = new TemplateRegistry();
  registry.register(template);
  assert.throws(() => registry.register(template), /already registered/);

  const retrieved = registry.get('registry');
  assert.ok(retrieved);
  const moved = updateTemplateField(retrieved, 'name', { xMm: 5 });
  assert.equal(registry.get('registry')?.fields[0].xMm, 3);
  registry.replace(moved);
  assert.equal(registry.get('registry')?.fields[0].xMm, 5);

  const formatted = {
    ...retrieved,
    fields: [{
      ...retrieved.fields[0],
      amountFormat: { minimumFractionDigits: 2 },
    }],
  };
  const changedFormat = updateTemplateField(formatted, 'name', {
    amountFormat: { minimumFractionDigits: 0 },
  });
  assert.notEqual(changedFormat.fields[0].amountFormat, formatted.fields[0].amountFormat);
  assert.equal(formatted.fields[0].amountFormat.minimumFractionDigits, 2);
  assert.equal(registry.remove('registry'), true);
});

test('bank layout registry exposes blank, unverified templates and requires matching measurement fixtures', async () => {
  const { BANK_LAYOUTS, CTS2010_BASELINE_DIMENSIONS_MM, getBankLayout, listBankLayouts, verifyLayoutAgainstFixture } =
    await import('../dist/esm/layouts/index.js');
  assert.deepEqual(BANK_LAYOUTS, [
    'SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank',
    'Punjab National Bank', 'Bank of Baroda', 'Canara Bank',
  ]);
  assert.equal(CTS2010_BASELINE_DIMENSIONS_MM.verified, false);
  assert.equal(listBankLayouts().every((layout) => !layout.verified && layout.template.fields.length === 0), true);

  const layout = getBankLayout('SBI').template;
  layout.fields.push({ id: 'payee', kind: 'text', dataKey: 'payee', xMm: 10, yMm: 20 });
  const fixture = {
    fixtureId: 'test-measured-sample',
    measuredFrom: 'synthetic fixture for unit testing',
    measuredAt: '2026-11-30',
    widthMm: layout.widthMm,
    heightMm: layout.heightMm,
    fields: [{ id: 'payee', xMm: 10, yMm: 20 }],
  };
  assert.equal(verifyLayoutAgainstFixture(layout, fixture).verified, true);
  assert.throws(() => verifyLayoutAgainstFixture(layout, { ...fixture, fields: [] }), /measured coordinates/);
  assert.throws(() => verifyLayoutAgainstFixture(layout, {
    ...fixture,
    fields: [{ id: 'payee', xMm: 11, yMm: 20 }],
  }), /do not match/);
});

test('calibration sheet uses physical page dimensions and explicit offsets', async () => {
  const { renderCalibrationSheetHtml } = await import('../dist/esm/index.js');
  const template = createBlankTemplate({ id: 'calibration', name: 'Calibration', widthMm: 203, heightMm: 92 });
  const html = renderCalibrationSheetHtml(template, { offsetXmm: 1.5, offsetYmm: -2, gridMm: 10 });
  assert.match(html, /@page\{size:203mm 92mm;margin:0\}/);
  assert.match(html, /translate\(1\.5 -2\)/);
  assert.match(html, /X offset 1\.5 mm; Y offset -2 mm/);
  assert.throws(() => renderCalibrationSheetHtml(template, { gridMm: 0 }), /gridMm/);
});
