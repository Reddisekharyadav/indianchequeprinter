export type DateFormat = 'DD/MM/YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';

export interface IndianNumberFormatOptions {
  minimumFractionDigits?: 0 | 1 | 2;
  maximumFractionDigits?: 0 | 1 | 2;
  prefix?: string;
  suffix?: string;
}

export interface DateValidationOptions {
  rejectStale?: boolean;
  rejectPostDated?: boolean;
  maxAgeMonths?: number;
  referenceDate?: Date;
}

const smallNumbers = [
  'Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const tensNames = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const indianUnits = ['', 'Thousand', 'Lakh', 'Crore', 'Arab', 'Kharab'];
const maxAmount = 999_999_999_999.99;

function twoDigitWords(value: number): string {
  if (value < 20) return smallNumbers[value] ?? '';
  const remainder = value % 10;
  return `${tensNames[Math.floor(value / 10)]}${remainder ? ` ${smallNumbers[remainder]}` : ''}`;
}

function threeDigitWords(value: number): string {
  const hundreds = Math.floor(value / 100);
  const remainder = value % 100;
  const parts: string[] = [];
  if (hundreds) parts.push(`${smallNumbers[hundreds]} Hundred`);
  if (remainder) parts.push(twoDigitWords(remainder));
  return parts.join(' ');
}

function integerToIndianWords(value: number): string {
  if (value === 0) return 'Zero';
  const groups = [value % 1000];
  let remainder = Math.floor(value / 1000);
  while (remainder > 0) {
    groups.push(remainder % 100);
    remainder = Math.floor(remainder / 100);
  }
  if (groups.length > indianUnits.length) throw new RangeError('Amount exceeds the supported Indian numbering range');

  return groups
    .map((group, index) => group ? `${index === 0 ? threeDigitWords(group) : twoDigitWords(group)}${indianUnits[index] ? ` ${indianUnits[index]}` : ''}` : '')
    .filter(Boolean)
    .reverse()
    .join(' ');
}

export function amountToIndianWords(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0 || amount > maxAmount) {
    throw new RangeError(`amount must be between 0 and ${maxAmount}`);
  }
  const totalPaise = Math.round((amount + Number.EPSILON) * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;
  const parts = [integerToIndianWords(rupees)];
  if (paise) parts.push(`and ${twoDigitWords(paise)} Paise`);
  return `${parts.join(' ')} Only`;
}

const maxChequeAmount = 999_999_999.99;

export function amountToIndianRupeesWords(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0 || amount > maxChequeAmount) {
    throw new RangeError(`amount must be between 0 and ${maxChequeAmount}`);
  }
  return `Rupees ${amountToIndianWords(amount)}`;
}

export function formatIndianNumber(value: number, options: IndianNumberFormatOptions = {}): string {
  if (!Number.isFinite(value)) throw new RangeError('value must be a finite number');
  const minimumFractionDigits = options.minimumFractionDigits ?? 0;
  const maximumFractionDigits = options.maximumFractionDigits ?? 2;
  if (minimumFractionDigits > maximumFractionDigits) {
    throw new RangeError('minimumFractionDigits cannot exceed maximumFractionDigits');
  }
  const number = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(value);
  return `${options.prefix ?? ''}${number}${options.suffix ?? ''}`;
}

function parseDateParts(value: string | Date): { year: number; month: number; day: number } {
  let year: number;
  let month: number;
  let day: number;
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) throw new RangeError('date must be valid');
    year = value.getFullYear();
    month = value.getMonth() + 1;
    day = value.getDate();
  } else {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) throw new TypeError('date must be a Date or an ISO YYYY-MM-DD string');
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
    const check = utcDate(year, month, day);
    if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
      throw new RangeError('date is not a valid calendar date');
    }
  }
  return { year, month, day };
}

function utcDate(year: number, month: number, day: number): Date {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

function daysInMonth(year: number, month: number): number {
  return utcDate(year, month + 1, 0).getUTCDate();
}

export function formatDate(
  value: string | Date,
  format: DateFormat = 'DD/MM/YYYY',
  options: DateValidationOptions = {},
): string {
  if (!['DD/MM/YYYY', 'DD-MM-YYYY', 'YYYY-MM-DD'].includes(format)) {
    throw new TypeError('format must be DD/MM/YYYY, DD-MM-YYYY, or YYYY-MM-DD');
  }
  const { year, month, day } = parseDateParts(value);
  if (options.rejectStale || options.rejectPostDated) {
    const reference = options.referenceDate ?? new Date();
    if (!(reference instanceof Date) || !Number.isFinite(reference.getTime())) {
      throw new RangeError('referenceDate must be a valid Date');
    }
    const referenceYear = reference.getFullYear();
    const referenceMonth = reference.getMonth() + 1;
    const referenceDay = reference.getDate();
    const candidateTime = utcDate(year, month, day).getTime();
    const referenceTime = utcDate(referenceYear, referenceMonth, referenceDay).getTime();

    if (options.rejectPostDated && candidateTime > referenceTime) {
      throw new RangeError('post-dated cheques are not allowed');
    }
    if (options.rejectStale) {
      const ageMonths = options.maxAgeMonths ?? 3;
      if (!Number.isInteger(ageMonths) || ageMonths < 0 || ageMonths > 120) {
        throw new RangeError('maxAgeMonths must be an integer between 0 and 120');
      }
      const targetMonthIndex = referenceYear * 12 + referenceMonth - 1 - ageMonths;
      const targetYear = Math.floor(targetMonthIndex / 12);
      const targetMonth = (targetMonthIndex % 12) + 1;
      const cutoffTime = utcDate(targetYear, targetMonth, Math.min(referenceDay, daysInMonth(targetYear, targetMonth))).getTime();
      if (candidateTime < cutoffTime) throw new RangeError(`cheque date is more than ${ageMonths} months old`);
    }
  }

  const parts = {
    DD: String(day).padStart(2, '0'),
    MM: String(month).padStart(2, '0'),
    YYYY: String(year).padStart(4, '0'),
  };
  return format.replace(/YYYY|MM|DD/g, (token) => parts[token as keyof typeof parts]);
}

export function formatChequeDateDigits(value: string | Date): string[] {
  return formatDate(value, 'DD/MM/YYYY').replace(/\//g, '').split('');
}
