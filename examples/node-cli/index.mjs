import { amountToIndianRupeesWords, renderChequeHtml } from 'indianchequeprinter';
import { createBlankTemplate } from 'indianchequeprinter/templates';

const widthMm = Number(process.argv[2] ?? 203);
const heightMm = Number(process.argv[3] ?? 92);
const template = createBlankTemplate({
  id: 'billing-integration',
  name: 'Caller-measured cheque',
  widthMm,
  heightMm,
});

console.log(`Template ${template.widthMm} × ${template.heightMm} mm`);
console.log(amountToIndianRupeesWords(12850));
console.log(`Print preview HTML generated: ${renderChequeHtml(template, {}).length} characters`);
