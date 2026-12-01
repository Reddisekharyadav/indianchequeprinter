import test from 'node:test';
import assert from 'node:assert/strict';

import {
  formatIndianNumber,
  amountToIndianWords,
  wrapChequeWords,
  splitDateDigits,
  getPostDatedStatus,
} from '../public/js/indianFormat.js';
import {
  getPartySummary,
  getMonthlyBreakdown,
  recordsToCsv,
  validateImportedBackup,
} from '../public/js/store.js';

test('formatIndianNumber formats Indian Lakhs and Crores correctly', () => {
  assert.equal(formatIndianNumber(18000), '18,000');
  assert.equal(formatIndianNumber(18000, { stripZeroDecimals: false }), '18,000.00');
  assert.equal(formatIndianNumber(4046948), '40,46,948');
  assert.equal(formatIndianNumber(12543210.5), '1,25,43,210.50');
  assert.equal(formatIndianNumber(500), '500');
});

test('amountToIndianWords converts numbers into Indian English words', () => {
  assert.equal(amountToIndianWords(0), 'Zero Only');
  assert.equal(amountToIndianWords(18000), 'Eighteen Thousand Only');
  assert.equal(amountToIndianWords(4046948), 'Forty Lakh Forty Six Thousand Nine Hundred Forty Eight Only');
  assert.equal(amountToIndianWords(10000000), 'One Crore Only');
  assert.equal(amountToIndianWords(64500.5), 'Sixty Four Thousand Five Hundred and Fifty Paise Only');
});

test('wrapChequeWords splits long text cleanly at word boundaries', () => {
  const short = wrapChequeWords('Eighteen Thousand Only', 48);
  assert.deepEqual(short, { line1: 'Eighteen Thousand Only', line2: '' });

  const long = wrapChequeWords('Forty Lakh Forty Six Thousand Nine Hundred Forty Eight Only', 35);
  assert.equal(long.line1, 'Forty Lakh Forty Six Thousand Nine');
  assert.equal(long.line2, 'Hundred Forty Eight Only');
});

test('splitDateDigits extracts DD MM YYYY digits', () => {
  assert.deepEqual(splitDateDigits('2026-01-03'), {
    dd: ['0', '3'],
    mm: ['0', '1'],
    yyyy: ['2', '0', '2', '6'],
  });
});

test('getPostDatedStatus computes Today, Post-Dated, and past dates', () => {
  const ref = new Date(2026, 10, 30); // 2026-11-30
  assert.deepEqual(getPostDatedStatus('2026-11-30', ref), { status: 'Today', daysLeft: 0 });
  assert.deepEqual(getPostDatedStatus('2026-12-10', ref), { status: 'Post-Dated', daysLeft: 10 });
  assert.deepEqual(getPostDatedStatus('2026-11-15', ref), { status: '', daysLeft: null });
});

test('analytics helpers aggregate party totals, monthly totals, and CSV', () => {
  const sample = [
    { sno: 1, date: '2026-11-10', name: 'Alpha', amount: 1000, chequeType: 'A/c Payee', chequeNo: '101', remarks: 'A' },
    { sno: 2, date: '2026-11-20', name: 'Alpha', amount: 2500, chequeType: 'A/c Payee', chequeNo: '102', remarks: 'B' },
    { sno: 3, date: '2026-12-01', name: 'Beta', amount: 500, chequeType: 'No', chequeNo: '103', remarks: 'C' },
  ];
  const parties = getPartySummary(sample);
  assert.deepEqual(parties, [
    { name: 'Alpha', totalAmount: 3500, count: 2 },
    { name: 'Beta', totalAmount: 500, count: 1 },
  ]);

  const months = getMonthlyBreakdown(sample, 11, 2026);
  assert.equal(months.length, 12);
  assert.equal(months[0].totalAmount, 3500);
  assert.equal(months[0].count, 2);
  assert.equal(months[1].totalAmount, 500);
  assert.equal(months[1].count, 1);

  const csv = recordsToCsv(sample);
  assert.ok(csv.includes('S.No.,Date,Name,Amount'));
  assert.ok(csv.includes('1,2026-11-10,Alpha,1000'));
});

test('imported backup records and display settings are validated and copied from an allowlist', () => {
  const backup = {
    records: [{ sno: 1, date: '2026-11-30', name: '<img src=x>', amount: 100, chequeType: 'A/c Payee' }],
    settings: { calibration: { payeeTop: 24 }, textCase: 'title', ignored: '<script>' },
  };
  const result = validateImportedBackup(backup);
  assert.equal(result.records[0].name, '<img src=x>');
  assert.equal(result.settings.calibration.payeeTop, 24);
  assert.equal(Object.hasOwn(result.settings, 'ignored'), false);
  assert.throws(() => validateImportedBackup({
    records: [{ ...backup.records[0], sno: '<img src=x onerror=alert(1)>' }],
  }), /sno must be a positive safe integer/);
  assert.throws(() => validateImportedBackup({
    records: backup.records,
    settings: { calibration: { payeeTop: '0; background:url(javascript:alert(1))' } },
  }), /known finite millimeter position/);
  assert.throws(() => validateImportedBackup({
    records: [{ ...backup.records[0], date: '2026-02-30' }],
  }), /valid ISO date/);
  const polluted = validateImportedBackup(JSON.parse('{"records":[],"settings":{"__proto__":{"polluted":true}}}'));
  assert.equal(Object.prototype.polluted, undefined);
  assert.equal(Object.hasOwn(polluted.settings, 'polluted'), false);
});

test('CSV export neutralizes formula-like text while preserving numeric values', () => {
  const csv = recordsToCsv([{
    sno: 1,
    date: '2026-11-30',
    name: '=HYPERLINK("https://example.invalid")',
    amount: -100,
    chequeType: 'A/c Payee',
    remarks: ' \t+SUM(1,2)',
    bankName: '\r\n@SUM(1,2)',
  }]);
  assert.match(csv, /,"'=HYPERLINK\(""https:\/\/example\.invalid""\)"/);
  assert.match(csv, /,-100,/);
  assert.match(csv, /,"' \t\+SUM\(1,2\)"/);
  assert.match(csv, /,"'\r\n@SUM\(1,2\)"/);
  assert.match(csv, /,A\/c Payee,/);
  assert.match(recordsToCsv([{ sno: 2, name: 'Alpha, "Beta"\r\nLtd', amount: 25 }]), /"Alpha, ""Beta""\r\nLtd"/);
});
