'use server';

import { createBlankTemplate } from 'indianchequeprinter/templates';
import { generateChequePdf } from 'indianchequeprinter/pdf';

export async function createBlankChequePdf(widthMm: number, heightMm: number) {
  if (!Number.isFinite(widthMm) || !Number.isFinite(heightMm) ||
      widthMm < 1 || widthMm > 300 || heightMm < 1 || heightMm > 300) {
    throw new RangeError('Enter measured cheque dimensions between 1 and 300 mm.');
  }
  const template = createBlankTemplate({
    id: 'nextjs-measured',
    name: 'Next.js measured layout',
    widthMm,
    heightMm,
  });
  const bytes = await generateChequePdf(template, {});
  return Array.from(bytes);
}
