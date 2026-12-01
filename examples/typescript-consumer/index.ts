import {
  amountToIndianWords,
  formatDate,
  type ChequeData,
} from 'indianchequeprinter';
import { createBlankTemplate, TemplateRegistry } from 'indianchequeprinter/templates';
import { ChequePreview } from 'indianchequeprinter/react';
import { generateChequePdf } from 'indianchequeprinter/pdf';
import { getBankLayout, type VerifiedBankLayout } from 'indianchequeprinter/layouts';

const data: ChequeData = {
  date: formatDate('2026-11-30'),
  payee: 'Example supplier',
  amount: 12850,
};
const template = createBlankTemplate({
  id: 'billing-app',
  name: 'Billing app custom layout',
  widthMm: 203,
  heightMm: 92,
});
const registry = new TemplateRegistry();
registry.register(template);
const unverifiedSbi = getBankLayout('SBI');
const acceptsVerified: VerifiedBankLayout | undefined = undefined;

console.log(amountToIndianWords(data.amount ?? 0));
console.log(unverifiedSbi.verified, acceptsVerified);
void ChequePreview({ template, data });
void generateChequePdf(template, data);
