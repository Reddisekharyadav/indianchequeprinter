import { createBankTemplate } from '../templates/index.js';
import { assertValidTemplate } from '../core/validation.js';
import type { ChequeField, ChequeTemplate, SupportedBank } from '../core/types.js';

export const CTS2010_BASELINE_DIMENSIONS_MM = Object.freeze({
  widthMm: 203,
  heightMm: 92,
  verified: false as const,
});

export interface UnverifiedBankLayout {
  bank: SupportedBank;
  template: ChequeTemplate;
  verified: false;
  note: string;
}

export interface MeasuredLayoutFixture {
  fixtureId: string;
  measuredFrom: string;
  measuredAt: string;
  widthMm: number;
  heightMm: number;
  fields: Array<Pick<ChequeField, 'id' | 'xMm' | 'yMm'> & Pick<ChequeField, 'widthMm' | 'heightMm'>>;
}

export interface VerifiedBankLayout {
  bank: SupportedBank;
  template: ChequeTemplate;
  verified: true;
  fixture: MeasuredLayoutFixture;
}

export function createUnverifiedBankLayout(bank: SupportedBank): UnverifiedBankLayout {
  const template = createBankTemplate(bank, {
    id: `${bank.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-cts2010-baseline`,
    name: `${bank} unverified CTS-2010 baseline`,
    widthMm: CTS2010_BASELINE_DIMENSIONS_MM.widthMm,
    heightMm: CTS2010_BASELINE_DIMENSIONS_MM.heightMm,
  });
  return {
    bank,
    template,
    verified: false,
    note: 'Reference dimensions only; measure the physical cheque and add field coordinates before production.',
  };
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

export function verifyLayoutAgainstFixture(
  template: ChequeTemplate,
  fixture: MeasuredLayoutFixture,
): VerifiedBankLayout {
  assertValidTemplate(template);
  if (!template.bank) throw new TypeError('A verified bank layout must identify its bank');
  if (!fixture || typeof fixture !== 'object' || Array.isArray(fixture)) {
    throw new TypeError('A measured layout fixture is required');
  }
  for (const [field, value] of Object.entries({
    fixtureId: fixture.fixtureId,
    measuredFrom: fixture.measuredFrom,
    measuredAt: fixture.measuredAt,
  })) {
    if (typeof value !== 'string' || value.trim() === '') throw new TypeError(`fixture.${field} is required`);
  }
  if (!Number.isFinite(Date.parse(fixture.measuredAt))) throw new TypeError('fixture.measuredAt must be a valid date');
  if (!Number.isFinite(fixture.widthMm) || !Number.isFinite(fixture.heightMm) ||
      fixture.widthMm !== template.widthMm || fixture.heightMm !== template.heightMm) {
    throw new RangeError('Fixture dimensions must match the measured template exactly');
  }
  if (!Array.isArray(fixture.fields) || fixture.fields.length === 0 ||
      fixture.fields.length !== template.fields.length) {
    throw new RangeError('Fixture must contain the measured coordinates for every template field');
  }

  const fixtureIds = new Set<string>();
  for (const [index, measured] of fixture.fields.entries()) {
    if (!measured || typeof measured !== 'object' || typeof measured.id !== 'string' || measured.id.trim() === '' ||
        fixtureIds.has(measured.id) || !Number.isFinite(measured.xMm) || measured.xMm < 0 ||
        !Number.isFinite(measured.yMm) || measured.yMm < 0 ||
        (measured.widthMm !== undefined && (!Number.isFinite(measured.widthMm) || measured.widthMm <= 0)) ||
        (measured.heightMm !== undefined && (!Number.isFinite(measured.heightMm) || measured.heightMm <= 0))) {
      throw new TypeError(`fixture.fields[${index}] must contain unique, finite measured coordinates`);
    }
    fixtureIds.add(measured.id);
  }

  const fieldsById = new Map(fixture.fields.map((field) => [field.id, field]));
  for (const field of template.fields) {
    const measured = fieldsById.get(field.id);
    if (!measured || measured.xMm !== field.xMm || measured.yMm !== field.yMm ||
        measured.widthMm !== field.widthMm || measured.heightMm !== field.heightMm) {
      throw new RangeError(`Fixture coordinates do not match field "${field.id}"`);
    }
  }
  return {
    bank: template.bank,
    template: cloneTemplate(template),
    verified: true,
    fixture: {
      ...fixture,
      fields: fixture.fields.map((field) => ({ ...field })),
    },
  };
}
