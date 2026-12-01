import type { ChequeTemplate } from './types.js';

export interface TemplateValidationResult {
  valid: boolean;
  errors: string[];
}

const fieldKinds = new Set(['text', 'date', 'amount', 'amount-in-words']);
const dateFormats = new Set(['DD/MM/YYYY', 'DD-MM-YYYY', 'YYYY-MM-DD']);
const alignments = new Set(['left', 'center', 'right']);
const imageDataUrlPattern = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export class TemplateValidationError extends Error {
  readonly errors: string[];

  constructor(errors: string[]) {
    super(`Invalid cheque template: ${errors.join('; ')}`);
    this.name = 'TemplateValidationError';
    this.errors = errors;
  }
}

export function validateTemplate(template: unknown): TemplateValidationResult {
  const errors: string[] = [];
  if (!template || typeof template !== 'object' || Array.isArray(template)) {
    return { valid: false, errors: ['template must be an object'] };
  }

  const value = template as Partial<ChequeTemplate>;
  if (typeof value.id !== 'string' || value.id.trim() === '') errors.push('id is required');
  if (typeof value.name !== 'string' || value.name.trim() === '') errors.push('name is required');
  if (!Number.isFinite(value.widthMm) || (value.widthMm ?? 0) <= 0) {
    errors.push('widthMm must be a positive finite number');
  }
  if (!Number.isFinite(value.heightMm) || (value.heightMm ?? 0) <= 0) {
    errors.push('heightMm must be a positive finite number');
  }
  if (value.offsetXmm !== undefined && !Number.isFinite(value.offsetXmm)) {
    errors.push('offsetXmm must be finite');
  }
  if (value.offsetYmm !== undefined && !Number.isFinite(value.offsetYmm)) {
    errors.push('offsetYmm must be finite');
  }
  if (value.bank !== undefined &&
      !['SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Punjab National Bank', 'Kotak Mahindra Bank', 'Bank of Baroda', 'Canara Bank'].includes(value.bank)) {
    errors.push('bank is not one of the supported blank template scaffolds');
  }
  if (value.backgroundImageDataUrl !== undefined &&
      (!imageDataUrlPattern.test(value.backgroundImageDataUrl) || value.backgroundImageDataUrl.length > 7_000_000)) {
    errors.push('backgroundImageDataUrl must be a base64 PNG, JPEG, or WebP under 5 MB');
  }
  if (!Array.isArray(value.fields)) {
    errors.push('fields must be an array');
    return { valid: false, errors };
  }

  const ids = new Set<string>();
  value.fields.forEach((field, index) => {
    const prefix = `fields[${index}]`;
    if (!field || typeof field !== 'object') {
      errors.push(`${prefix} must be an object`);
      return;
    }
    if (typeof field.id !== 'string' || field.id.trim() === '') {
      errors.push(`${prefix}.id is required`);
    } else if (ids.has(field.id)) {
      errors.push(`${prefix}.id must be unique`);
    } else {
      ids.add(field.id);
    }
    if (!fieldKinds.has(field.kind)) errors.push(`${prefix}.kind is unsupported`);
    if (!Number.isFinite(field.xMm) || field.xMm < 0) errors.push(`${prefix}.xMm must be non-negative and finite`);
    if (!Number.isFinite(field.yMm) || field.yMm < 0) errors.push(`${prefix}.yMm must be non-negative and finite`);
    if (Number.isFinite(field.xMm) && field.xMm > (value.widthMm ?? 0)) errors.push(`${prefix}.xMm is outside the template`);
    if (Number.isFinite(field.yMm) && field.yMm > (value.heightMm ?? 0)) errors.push(`${prefix}.yMm is outside the template`);
    if (field.widthMm !== undefined &&
        (!Number.isFinite(field.widthMm) || field.widthMm <= 0 || field.xMm + field.widthMm > (value.widthMm ?? 0))) {
      errors.push(`${prefix}.widthMm must fit within the template`);
    }
    if (field.heightMm !== undefined &&
        (!Number.isFinite(field.heightMm) || field.heightMm <= 0 || field.yMm + field.heightMm > (value.heightMm ?? 0))) {
      errors.push(`${prefix}.heightMm must fit within the template`);
    }
    if (field.fontSizePt !== undefined &&
        (!Number.isFinite(field.fontSizePt) || field.fontSizePt <= 0 || field.fontSizePt > 200)) {
      errors.push(`${prefix}.fontSizePt must be between 0 and 200`);
    }
    if (field.dataKey !== undefined && (typeof field.dataKey !== 'string' || field.dataKey.trim() === '')) {
      errors.push(`${prefix}.dataKey must be a non-empty string`);
    }
    if (field.text !== undefined && typeof field.text !== 'string') errors.push(`${prefix}.text must be a string`);
    if (field.dateFormat !== undefined && !dateFormats.has(field.dateFormat)) {
      errors.push(`${prefix}.dateFormat is unsupported`);
    }
    if (field.amountFormat !== undefined) {
      if (!field.amountFormat || typeof field.amountFormat !== 'object') {
        errors.push(`${prefix}.amountFormat must be an options object`);
      } else {
        const { minimumFractionDigits = 0, maximumFractionDigits = 2 } = field.amountFormat;
        if (!Number.isInteger(minimumFractionDigits) || !Number.isInteger(maximumFractionDigits) ||
            minimumFractionDigits < 0 || minimumFractionDigits > maximumFractionDigits || maximumFractionDigits > 2) {
          errors.push(`${prefix}.amountFormat must use between 0 and 2 fraction digits`);
        }
        if (field.amountFormat.prefix !== undefined && typeof field.amountFormat.prefix !== 'string') {
          errors.push(`${prefix}.amountFormat.prefix must be a string`);
        }
        if (field.amountFormat.suffix !== undefined && typeof field.amountFormat.suffix !== 'string') {
          errors.push(`${prefix}.amountFormat.suffix must be a string`);
        }
      }
    }
    if (field.align !== undefined && !alignments.has(field.align)) errors.push(`${prefix}.align is unsupported`);
    if (field.fontWeight !== undefined && field.fontWeight !== 'normal' && field.fontWeight !== 'bold') {
      errors.push(`${prefix}.fontWeight must be normal or bold`);
    }
    if (field.fontFamily !== undefined && (typeof field.fontFamily !== 'string' || field.fontFamily.trim() === '')) {
      errors.push(`${prefix}.fontFamily must be a non-empty string`);
    }
    if (field.color !== undefined && !/^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(field.color)) {
      errors.push(`${prefix}.color must be a 3- or 6-digit hex color`);
    }
  });

  return { valid: errors.length === 0, errors };
}

export function assertValidTemplate(template: unknown): asserts template is ChequeTemplate {
  const result = validateTemplate(template);
  if (!result.valid) throw new TemplateValidationError(result.errors);
}
