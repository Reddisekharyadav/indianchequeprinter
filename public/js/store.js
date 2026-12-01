const STORAGE_KEY = 'opencheque_data_v1';

export const ACCOUNT_TYPES = [
  'Saving A/c',
  'Current A/c',
  'OD Account',
  'CC Account',
  'Loan A/c',
];

export const DEFAULT_SETTINGS = {
  selectedSno: 1,
  namePrefix: '**',
  nameSuffix: '**',
  amountPrefix: '**',
  amountSuffix: '/-',
  wordsPrefix: '**',
  wordsSuffix: '/-',
  textCase: 'normal', // 'normal' | 'capital' | 'title'
  rtgsMode: false,
  selfBankName: 'YOUR SELF BANK',
  showNotAbove: true,
  wordsMaxLine1: 48,
  // Calibration offsets in mm (CTS-2010 standard ~203mm x 92mm)
  calibration: {
    dateTop: 8,
    dateRight: 8,
    payeeTop: 22,
    payeeLeft: 20,
    wordsTop: 32,
    wordsLeft: 24,
    amountTop: 38,
    amountRight: 10,
    acPayeeTop: 8,
    acPayeeLeft: 12,
  },
};

const RECORD_TEXT_FIELDS = [
  'date', 'name', 'chequeType', 'chequeNo', 'remarks', 'billNo',
  'beneficiaryName', 'accountType', 'beneficiaryAccountNo', 'mobile',
  'bankName', 'ifscCode',
];
const OPTIONAL_RECORD_TEXT_FIELDS = RECORD_TEXT_FIELDS.filter((field) => !['date', 'name', 'chequeType'].includes(field));
const CALIBRATION_FIELDS = Object.keys(DEFAULT_SETTINGS.calibration);
const MAX_RECORDS = 10000;
const MAX_TEXT_LENGTH = 1000;

function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateRecord(record, index) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new TypeError(`records[${index}] must be an object`);
  }
  if (!Number.isSafeInteger(record.sno) || record.sno < 1) {
    throw new TypeError(`records[${index}].sno must be a positive safe integer`);
  }
  if (!isValidIsoDate(record.date)) throw new TypeError(`records[${index}].date must be a valid ISO date`);
  if (typeof record.name !== 'string' || record.name.length > MAX_TEXT_LENGTH) {
    throw new TypeError(`records[${index}].name must be a string of at most ${MAX_TEXT_LENGTH} characters`);
  }
  if (!Number.isFinite(record.amount) || record.amount < 0 || record.amount > 999999999999.99) {
    throw new TypeError(`records[${index}].amount must be a finite non-negative cheque amount`);
  }
  if (!['A/c Payee', 'No'].includes(record.chequeType)) {
    throw new TypeError(`records[${index}].chequeType is unsupported`);
  }

  const clean = {
    sno: record.sno,
    date: record.date,
    name: record.name,
    amount: record.amount,
    chequeType: record.chequeType,
  };
  for (const field of OPTIONAL_RECORD_TEXT_FIELDS) {
    const value = record[field] ?? '';
    if (typeof value !== 'string' || value.length > MAX_TEXT_LENGTH) {
      throw new TypeError(`records[${index}].${field} must be a string of at most ${MAX_TEXT_LENGTH} characters`);
    }
    clean[field] = value;
  }
  return clean;
}

export function validateImportedBackup(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !Array.isArray(value.records)) {
    throw new TypeError('Backup must contain a records array');
  }
  if (value.records.length > MAX_RECORDS) throw new RangeError(`Backup cannot contain more than ${MAX_RECORDS} records`);
  const records = value.records.map(validateRecord);
  const sourceSettings = value.settings ?? {};
  if (!sourceSettings || typeof sourceSettings !== 'object' || Array.isArray(sourceSettings)) {
    throw new TypeError('Backup settings must be an object');
  }

  const settings = { ...clone(DEFAULT_SETTINGS) };
  const stringSettings = ['namePrefix', 'nameSuffix', 'amountPrefix', 'amountSuffix', 'wordsPrefix', 'wordsSuffix', 'selfBankName'];
  for (const field of stringSettings) {
    const setting = sourceSettings[field];
    if (setting === undefined) continue;
    if (typeof setting !== 'string' || setting.length > 200) {
      throw new TypeError(`settings.${field} must be a string of at most 200 characters`);
    }
    settings[field] = setting;
  }
  if (sourceSettings.textCase !== undefined) {
    if (!['normal', 'capital', 'title'].includes(sourceSettings.textCase)) {
      throw new TypeError('settings.textCase is unsupported');
    }
    settings.textCase = sourceSettings.textCase;
  }
  for (const field of ['rtgsMode', 'showNotAbove']) {
    if (sourceSettings[field] !== undefined && typeof sourceSettings[field] !== 'boolean') {
      throw new TypeError(`settings.${field} must be a boolean`);
    }
    if (sourceSettings[field] !== undefined) settings[field] = sourceSettings[field];
  }
  if (sourceSettings.wordsMaxLine1 !== undefined) {
    if (!Number.isInteger(sourceSettings.wordsMaxLine1) || sourceSettings.wordsMaxLine1 < 1 || sourceSettings.wordsMaxLine1 > 160) {
      throw new TypeError('settings.wordsMaxLine1 must be an integer between 1 and 160');
    }
    settings.wordsMaxLine1 = sourceSettings.wordsMaxLine1;
  }
  if (sourceSettings.calibration !== undefined) {
    if (!sourceSettings.calibration || typeof sourceSettings.calibration !== 'object' || Array.isArray(sourceSettings.calibration)) {
      throw new TypeError('settings.calibration must be an object');
    }
    for (const [field, number] of Object.entries(sourceSettings.calibration)) {
      if (!CALIBRATION_FIELDS.includes(field) || !Number.isFinite(number) || number < -100 || number > 300) {
        throw new TypeError(`settings.calibration.${field} must be a known finite millimeter position between -100 and 300`);
      }
      settings.calibration[field] = number;
    }
  }

  const selectedSno = sourceSettings.selectedSno;
  settings.selectedSno = Number.isSafeInteger(selectedSno) && records.some((record) => record.sno === selectedSno)
    ? selectedSno
    : records[0]?.sno ?? 1;
  return { records, settings };
}

export const SAMPLE_RECORDS = [
  {
    sno: 1,
    date: '2026-11-30',
    name: 'Activet Healthcare Private Limited',
    amount: 18000,
    chequeType: 'A/c Payee',
    chequeNo: '530307',
    remarks: 'Against Bill No. 39',
    billNo: '39',
    beneficiaryName: 'Activet Healthcare Private Limited',
    accountType: 'Current A/c',
    beneficiaryAccountNo: '102938475610',
    mobile: '9876543210',
    bankName: 'HDFC Bank',
    ifscCode: 'HDFC0000123',
  },
  {
    sno: 2,
    date: '2026-11-15',
    name: 'Rajesh Collection',
    amount: 4046948,
    chequeType: 'A/c Payee',
    chequeNo: '530308',
    remarks: 'Against Bill No. 25',
    billNo: '25',
    beneficiaryName: 'Rajesh Collection',
    accountType: 'CC Account',
    beneficiaryAccountNo: '445566778899',
    mobile: '9811223344',
    bankName: 'State Bank of India',
    ifscCode: 'SBIN0001234',
  },
  {
    sno: 3,
    date: '2026-12-10',
    name: 'Index Infratech Private Limited',
    amount: 125000,
    chequeType: 'A/c Payee',
    chequeNo: '530309',
    remarks: 'Advance Payment',
    billNo: '40',
    beneficiaryName: 'Index Infratech Private Limited',
    accountType: 'Current A/c',
    beneficiaryAccountNo: '998877665544',
    mobile: '9900112233',
    bankName: 'ICICI Bank',
    ifscCode: 'ICIC0000456',
  },
  {
    sno: 4,
    date: '2026-10-05',
    name: 'Onkar And Sons Private Limited',
    amount: 64500.5,
    chequeType: 'A/c Payee',
    chequeNo: '530310',
    remarks: 'Office Expense',
    billNo: '28',
    beneficiaryName: 'Onkar And Sons Private Limited',
    accountType: 'OD Account',
    beneficiaryAccountNo: '332211009988',
    mobile: '9822334455',
    bankName: 'Axis Bank',
    ifscCode: 'UTIB0000789',
  },
  {
    sno: 5,
    date: '2026-12-25',
    name: 'Manoj Singh',
    amount: 32000,
    chequeType: 'No',
    chequeNo: '530311',
    remarks: 'Salary Payment',
    billNo: '',
    beneficiaryName: 'Manoj Singh',
    accountType: 'Saving A/c',
    beneficiaryAccountNo: '554433221100',
    mobile: '9711223344',
    bankName: 'Kotak Mahindra Bank',
    ifscCode: 'KKBK0000321',
  },
];

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = {
        records: clone(SAMPLE_RECORDS),
        settings: clone(DEFAULT_SETTINGS),
      };
      saveState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    return validateImportedBackup(parsed);
  } catch {
    return {
      records: clone(SAMPLE_RECORDS),
      settings: clone(DEFAULT_SETTINGS),
    };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function nextSerialNo(records) {
  if (!records.length) return 1;
  return Math.max(...records.map((r) => Number(r.sno) || 0)) + 1;
}

export function getPartySummary(records) {
  const map = new Map();
  for (const r of records) {
    const party = (r.name || '').trim();
    if (!party) continue;
    const entry = map.get(party) || { name: party, totalAmount: 0, count: 0 };
    entry.totalAmount += Number(r.amount) || 0;
    entry.count += 1;
    map.set(party, entry);
  }
  return Array.from(map.values()).sort((a, b) => b.totalAmount - a.totalAmount);
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function getMonthlyBreakdown(records, startMonth = 1, startYear = new Date().getFullYear()) {
  const rows = [];
  for (let i = 0; i < 12; i++) {
    const totalMonths = (startYear * 12) + (startMonth - 1) + i;
    const year = Math.floor(totalMonths / 12);
    const month = (totalMonths % 12) + 1;
    const prefix = `${year}-${String(month).padStart(2, '0')}`;
    let totalAmount = 0;
    let count = 0;
    for (const r of records) {
      if ((r.date || '').startsWith(prefix)) {
        totalAmount += Number(r.amount) || 0;
        count += 1;
      }
    }
    rows.push({
      month,
      year,
      label: `${MONTH_NAMES[month - 1]} ${year}`,
      totalAmount,
      count,
    });
  }
  return rows;
}

export function recordsToCsv(records) {
  const headers = [
    'S.No.', 'Date', 'Name', 'Amount', 'Cheque Type', 'Cheque No.', 'Remarks',
    'Bill No.', 'Beneficiary Name', 'A/c Type', 'Beneficiary A/c No.',
    'Mobile', 'Bank Name', 'IFSC Code',
  ];
  const esc = (v, numeric = false) => {
    let s = String(v ?? '');
    if (!(numeric && typeof v === 'number' && Number.isFinite(v)) && /^[\s\u0000-\u001f\u007f\uFEFF]*[=+\-@]/.test(s)) {
      s = `'${s}`;
    }
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(esc).join(',')];
  for (const r of records) {
    lines.push([
      r.sno, r.date, r.name, r.amount, r.chequeType, r.chequeNo, r.remarks,
      r.billNo, r.beneficiaryName, r.accountType, r.beneficiaryAccountNo,
      r.mobile, r.bankName, r.ifscCode,
    ].map((value, index) => esc(value, index === 0 || index === 3)).join(','));
  }
  return lines.join('\n');
}
