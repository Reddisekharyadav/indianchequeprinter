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
} from '../public/js/store.js';

test('formatIndianNumber formats Indian Lakhs and Crores properly', () => {
  assert.equal(formatIndianNumber(18000), '18,000');
  assert.equal(formatIndianNumber(4046948), '40,46,948');
  assert.equal(formatIndianNumber(12543210.5), '1,25,43,210.50');
  assert.equal(formatIndianNumber(18000, { stripZeroDecimals: false }), '18,000.00');
});

test('amountToIndianWords converts numbers into Indian English words', () => {
  assert.equal(amountToIndianWords(0), 'Zero Only');
  assert.equal(amountToIndianWords(18000), 'Eighteen Thousand Only');
  assert.equal(
    amountToIndianWords(4046948),
    'Forty Lakh Forty Six Thousand Nine Hundred Forty Eight Only'
  );
  assert.equal(
    amountToIndianWords(12500000.75),
    'One Crore Twenty Five Lakh and Seventy Five Paise Only'
  );
});

test('wrapChequeWords splits cleanly at word boundaries', () => {
  const text = '**Forty Lakh Forty Six Thousand Nine Hundred Forty Eight Only/-';
  const { line1, line2 } = wrapChequeWords(text, 40);
  assert.ok(line1.length <= 40);
  assert.equal(`${line1} ${line2}`, text);
});

test('splitDateDigits extracts DD, MM, YYYY character arrays', () => {
  assert.deepEqual(splitDateDigits('2026-01-03'), {
    dd: ['0', '3'],
    mm: ['0', '1'],
    yyyy: ['2', '0', '2', '6'],
  });
});

test('getPostDatedStatus detects Today, Post-Dated, and past dates', () => {
  const ref = new Date(2026, 10, 30); // 2026-11-30
  assert.deepEqual(getPostDatedStatus('2026-11-30', ref), { status: 'Today', daysLeft: 0 });
  assert.deepEqual(getPostDatedStatus('2026-12-10', ref), { status: 'Post-Dated', daysLeft: 10 });
  assert.deepEqual(getPostDatedStatus('2026-11-15', ref), { status: '', daysLeft: null });
});

test('store analytics and CSV export work accurately', () => {
  const sample = [
    { sno: 1, date: '2026-01-10', name: 'Acme', amount: 1000, chequeType: 'A/c Payee' },
    { sno: 2, date: '2026-01-20', name: 'Acme', amount: 2500, chequeType: 'A/c Payee' },
    { sno: 3, date: '2026-03-05', name: 'Beta', amount: 500, chequeType: 'No' },
  ];
  const parties = getPartySummary(sample);
  assert.equal(parties.length, 2);
  assert.equal(parties[0].name, 'Acme');
  assert.equal(parties[0].totalAmount, 3500);
  assert.equal(parties[0].count, 2);

  const monthly = getMonthlyBreakdown(sample, 1, 2026);
  assert.equal(monthly.length, 12);
  assert.equal(monthly[0].totalAmount, 3500);
  assert.equal(monthly[2].totalAmount, 500);

  const csv = recordsToCsv(sample);
  assert.ok(csv.startsWith('S.No.,Date,Name,Amount'));
  assert.equal(csv.split('\n').length, 4);
});
