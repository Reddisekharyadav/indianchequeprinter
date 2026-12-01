import { createAxisLayout } from './axis.js';
import { createBobLayout } from './bob.js';
import { createCanaraLayout } from './canara.js';
import { createHdfcLayout } from './hdfc.js';
import { createIciciLayout } from './icici.js';
import { createKotakLayout } from './kotak.js';
import { createPnbLayout } from './pnb.js';
import { createSbiLayout } from './sbi.js';
import type { UnverifiedBankLayout } from './baseline.js';
import type { SupportedBank } from '../core/types.js';

export {
  CTS2010_BASELINE_DIMENSIONS_MM,
  createUnverifiedBankLayout,
  verifyLayoutAgainstFixture,
} from './baseline.js';
export type { MeasuredLayoutFixture, UnverifiedBankLayout, VerifiedBankLayout } from './baseline.js';

const layoutFactories: Record<SupportedBank, () => UnverifiedBankLayout> = {
  'SBI': createSbiLayout,
  'HDFC Bank': createHdfcLayout,
  'ICICI Bank': createIciciLayout,
  'Axis Bank': createAxisLayout,
  'Kotak Mahindra Bank': createKotakLayout,
  'Punjab National Bank': createPnbLayout,
  'Bank of Baroda': createBobLayout,
  'Canara Bank': createCanaraLayout,
};

export const BANK_LAYOUTS: readonly SupportedBank[] = Object.freeze(Object.keys(layoutFactories) as SupportedBank[]);

export function getBankLayout(bank: SupportedBank): UnverifiedBankLayout {
  const factory = layoutFactories[bank];
  if (!factory) throw new RangeError(`No bank layout scaffold exists for "${bank}"`);
  return factory();
}

export function listBankLayouts(): UnverifiedBankLayout[] {
  return BANK_LAYOUTS.map(getBankLayout);
}
