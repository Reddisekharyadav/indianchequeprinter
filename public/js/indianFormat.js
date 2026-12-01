const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];

const TENS = [
  '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety',
];

function twoDigitsToWords(n) {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

function threeDigitsToWords(n) {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  const parts = [];
  if (h > 0) parts.push(`${ONES[h]} Hundred`);
  if (rem > 0) parts.push(twoDigitsToWords(rem));
  return parts.join(' ');
}

/**
 * Formats a number using the Indian numbering system (##,##,###.##).
 */
export function formatIndianNumber(value, { stripZeroDecimals = true } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '';
  const sign = num < 0 ? '-' : '';
  const fixed = Math.abs(num).toFixed(2);
  const [intPart, decPart] = fixed.split('.');

  let formattedInt = intPart;
  if (intPart.length > 3) {
    const lastThree = intPart.slice(-3);
    const rest = intPart.slice(0, -3);
    const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    formattedInt = `${groupedRest},${lastThree}`;
  }

  if (stripZeroDecimals && decPart === '00') {
    return `${sign}${formattedInt}`;
  }
  return `${sign}${formattedInt}.${decPart}`;
}

/**
 * Converts a numeric amount into Indian English words (Crore, Lakh, Thousand, Hundred, Paise).
 */
export function amountToIndianWords(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return '';
  if (num === 0) return 'Zero Only';

  const fixed = num.toFixed(2);
  const [intStr, decStr] = fixed.split('.');
  let integer = parseInt(intStr, 10);
  const paise = parseInt(decStr, 10);

  const parts = [];

  if (integer >= 10000000) {
    const crores = Math.floor(integer / 10000000);
    integer %= 10000000;
    // Support multi-digit crores cleanly (e.g., 125 Crore)
    parts.push(`${crores >= 100 ? threeDigitsToWords(crores) : twoDigitsToWords(crores)} Crore`);
  }
  if (integer >= 100000) {
    const lakhs = Math.floor(integer / 100000);
    integer %= 100000;
    parts.push(`${twoDigitsToWords(lakhs)} Lakh`);
  }
  if (integer >= 1000) {
    const thousands = Math.floor(integer / 1000);
    integer %= 1000;
    parts.push(`${twoDigitsToWords(thousands)} Thousand`);
  }
  if (integer > 0) {
    parts.push(threeDigitsToWords(integer));
  }

  let result = parts.join(' ').trim();
  if (paise > 0) {
    const paiseWords = twoDigitsToWords(paise);
    result = result ? `${result} and ${paiseWords} Paise` : `${paiseWords} Paise`;
  }
  return `${result} Only`.replace(/\s+/g, ' ').trim();
}

/**
 * Splits a long text string across 2 lines at a word boundary.
 */
export function wrapChequeWords(text, maxLine1 = 48) {
  const clean = String(text || '').trim();
  if (clean.length <= maxLine1) {
    return { line1: clean, line2: '' };
  }
  let splitIdx = clean.lastIndexOf(' ', maxLine1);
  if (splitIdx <= 0) {
    splitIdx = clean.indexOf(' ', maxLine1);
  }
  if (splitIdx <= 0) {
    return { line1: clean, line2: '' };
  }
  return {
    line1: clean.slice(0, splitIdx).trim(),
    line2: clean.slice(splitIdx + 1).trim(),
  };
}

/**
 * Splits an ISO YYYY-MM-DD date string into individual digit characters for CTS-2010 cheque boxes.
 */
export function splitDateDigits(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return { dd: ['', ''], mm: ['', ''], yyyy: ['', '', '', ''] };
  }
  const [y, m, d] = isoDate.split('-');
  return {
    dd: [d[0], d[1]],
    mm: [m[0], m[1]],
    yyyy: [y[0], y[1], y[2], y[3]],
  };
}

/**
 * Computes Post-Dated Cheque (PDC) status and days remaining relative to referenceDate.
 */
export function getPostDatedStatus(isoDate, referenceDate = new Date()) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return { status: '', daysLeft: null };
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const chequeUtc = Date.UTC(y, m - 1, d);
  const refUtc = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const diffDays = Math.round((chequeUtc - refUtc) / 86400000);
  if (diffDays === 0) return { status: 'Today', daysLeft: 0 };
  if (diffDays > 0) return { status: 'Post-Dated', daysLeft: diffDays };
  return { status: '', daysLeft: null };
}

export function applyTextCase(text, mode) {
  const str = String(text || '');
  if (mode === 'capital') return str.toUpperCase();
  if (mode === 'title') {
    return str.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
  }
  return str;
}
