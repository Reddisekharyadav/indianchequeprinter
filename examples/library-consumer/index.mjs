import {
  amountToIndianWords,
  renderChequeHtml,
} from 'indianchequeprinter';
import { createBlankTemplate } from 'indianchequeprinter/templates';

const [widthArg, heightArg] = process.argv.slice(2);
const widthMm = Number(widthArg);
const heightMm = Number(heightArg);

if (!Number.isFinite(widthMm) || widthMm <= 0 || !Number.isFinite(heightMm) || heightMm <= 0) {
  throw new Error('Usage: node index.mjs <measured-width-mm> <measured-height-mm>');
}

const template = createBlankTemplate({
  id: 'my-measured-cheque',
  name: 'My measured cheque',
  widthMm,
  heightMm,
});
const previewHtml = renderChequeHtml(template, {
  payee: 'Example supplier',
  amount: 12850,
});

console.error(amountToIndianWords(12850));
process.stdout.write(previewHtml);
