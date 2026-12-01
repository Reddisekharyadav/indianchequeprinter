import { assertValidTemplate } from '../core/validation.js';
import type { ChequeField, ChequeTemplate, SupportedBank } from '../core/types.js';

export const SUPPORTED_BANKS: readonly SupportedBank[] = [
  'SBI',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Punjab National Bank',
  'Kotak Mahindra Bank',
  'Bank of Baroda',
  'Canara Bank',
];

export interface BlankTemplateOptions {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  bank?: SupportedBank;
}

export function createBlankTemplate(options: BlankTemplateOptions): ChequeTemplate {
  const template: ChequeTemplate = {
    ...options,
    fields: [],
  };
  assertValidTemplate(template);
  return template;
}

export function createBankTemplate(
  bank: SupportedBank,
  dimensions: { widthMm: number; heightMm: number; id?: string; name?: string },
): ChequeTemplate {
  return createBlankTemplate({
    ...dimensions,
    id: dimensions.id ?? `custom-${bank.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: dimensions.name ?? `${bank} custom layout`,
    bank,
  });
}

export function updateTemplateField(
  template: ChequeTemplate,
  fieldId: string,
  changes: Partial<Omit<ChequeField, 'id'>>,
): ChequeTemplate {
  assertValidTemplate(template);
  let found = false;
  const updated = cloneTemplate(template);
  updated.fields = updated.fields.map((field) => {
    if (field.id !== fieldId) return field;
    found = true;
    return { ...field, ...changes, id: field.id };
  });
  if (!found) throw new RangeError(`No field with id "${fieldId}" exists in template "${template.id}"`);
  assertValidTemplate(updated);
  return cloneTemplate(updated);
}

export function exportTemplate(template: ChequeTemplate): string {
  assertValidTemplate(template);
  return JSON.stringify(template, null, 2);
}

export function importTemplate(json: string): ChequeTemplate {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch (error) {
    throw new SyntaxError('Template JSON could not be parsed', { cause: error });
  }
  assertValidTemplate(value);
  return value;
}

function cloneTemplate(template: ChequeTemplate): ChequeTemplate {
  return {
    ...template,
    fields: template.fields.map((field) => ({
      ...field,
      amountFormat: field.amountFormat ? { ...field.amountFormat } : undefined,
    })),
  };
}

export class TemplateRegistry {
  private readonly templates = new Map<string, ChequeTemplate>();

  register(template: ChequeTemplate): void {
    assertValidTemplate(template);
    if (this.templates.has(template.id)) {
      throw new Error(`A template with id "${template.id}" is already registered`);
    }
    this.templates.set(template.id, cloneTemplate(template));
  }

  replace(template: ChequeTemplate): void {
    assertValidTemplate(template);
    if (!this.templates.has(template.id)) {
      throw new RangeError(`No template with id "${template.id}" is registered`);
    }
    this.templates.set(template.id, cloneTemplate(template));
  }

  get(id: string): ChequeTemplate | undefined {
    const template = this.templates.get(id);
    return template ? cloneTemplate(template) : undefined;
  }

  list(): ChequeTemplate[] {
    return [...this.templates.values()].map(cloneTemplate);
  }

  remove(id: string): boolean {
    return this.templates.delete(id);
  }
}
