import { amountToIndianWords, formatDate, formatIndianNumber } from './format.js';
import { assertValidTemplate } from './validation.js';
import type {
  ChequeData,
  ChequeLayout,
  ChequeLayoutOptions,
  ChequeTemplate,
  PositionedChequeField,
} from './types.js';

function fieldText(
  field: ChequeTemplate['fields'][number],
  data: ChequeData,
): string {
  if (field.kind === 'amount-in-words') {
    const configuredValue = field.dataKey ? data[field.dataKey] : undefined;
    if (typeof configuredValue === 'string') return configuredValue;
    const amount = typeof configuredValue === 'number' ? configuredValue : data.amount;
    return data.amountInWords ?? (amount === undefined ? '' : amountToIndianWords(amount));
  }

  const defaultDataKey = field.kind === 'date' ? 'date' : field.kind === 'amount' ? 'amount' : undefined;
  const value = data[field.dataKey ?? defaultDataKey ?? ''] ?? field.text;
  if (value === undefined || value === null) return '';
  if (field.kind === 'date') return value === '' ? '' : formatDate(value as string | Date, field.dateFormat);
  if (field.kind === 'amount') {
    if (typeof value !== 'number') throw new TypeError(`Field "${field.id}" expects a numeric amount`);
    return formatIndianNumber(value, field.amountFormat);
  }
  return String(value);
}

export function layoutCheque(
  template: ChequeTemplate,
  data: ChequeData,
  options: ChequeLayoutOptions = {},
): ChequeLayout {
  assertValidTemplate(template);
  const offsetX = (template.offsetXmm ?? 0) + (options.offsetXmm ?? 0);
  const offsetY = (template.offsetYmm ?? 0) + (options.offsetYmm ?? 0);
  if (!Number.isFinite(offsetX) || !Number.isFinite(offsetY)) {
    throw new RangeError('print offsets must be finite numbers');
  }

  const fields: PositionedChequeField[] = template.fields
    .filter((field) => field.visible !== false)
    .map((field) => ({
      id: field.id,
      kind: field.kind,
      text: fieldText(field, data),
      leftMm: field.xMm + offsetX,
      topMm: field.yMm + offsetY,
      widthMm: field.widthMm,
      heightMm: field.heightMm,
      fontSizePt: field.fontSizePt ?? 12,
      fontFamily: field.fontFamily,
      fontWeight: field.fontWeight ?? 'normal',
      color: field.color ?? '#000000',
      align: field.align ?? 'left',
    }));

  return {
    widthMm: template.widthMm,
    heightMm: template.heightMm,
    backgroundImageDataUrl: template.backgroundImageDataUrl,
    fields,
  };
}
