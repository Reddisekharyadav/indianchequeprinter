import { assertValidTemplate } from './validation.js';
import type { ChequeLayoutOptions, ChequeTemplate } from './types.js';

export interface CalibrationSheetOptions extends ChequeLayoutOptions {
  gridMm?: number;
}

export function renderCalibrationSheetHtml(
  template: ChequeTemplate,
  options: CalibrationSheetOptions = {},
): string {
  assertValidTemplate(template);
  const { offsetXmm = 0, offsetYmm = 0, gridMm = 10 } = options;
  if (!Number.isFinite(offsetXmm) || !Number.isFinite(offsetYmm)) {
    throw new RangeError('print offsets must be finite numbers');
  }
  if (!Number.isInteger(gridMm) || gridMm < 1 || gridMm > 50) {
    throw new RangeError('gridMm must be an integer between 1 and 50');
  }
  if ((template.widthMm / gridMm) * (template.heightMm / gridMm) > 10_000) {
    throw new RangeError('Calibration grid is too dense for this template size');
  }

  const lines: string[] = [];
  for (let x = 0; x <= template.widthMm; x += gridMm) {
    const major = x % (gridMm * 5) === 0;
    lines.push(`<path d="M${x} 0V${template.heightMm}" stroke="${major ? '#334155' : '#cbd5e1'}" stroke-width="${major ? 0.2 : 0.1}"/>`);
  }
  for (let y = 0; y <= template.heightMm; y += gridMm) {
    const major = y % (gridMm * 5) === 0;
    lines.push(`<path d="M0 ${y}H${template.widthMm}" stroke="${major ? '#334155' : '#cbd5e1'}" stroke-width="${major ? 0.2 : 0.1}"/>`);
  }
  const offsetLabel = `X offset ${offsetXmm} mm; Y offset ${offsetYmm} mm`;
  const transform = `translate(${offsetXmm} ${offsetYmm})`;

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Cheque printer calibration</title>
<style>
@page{size:${template.widthMm}mm ${template.heightMm}mm;margin:0}
html,body{margin:0;padding:0}
.sheet{box-sizing:border-box;position:relative;width:${template.widthMm}mm;height:${template.heightMm}mm;overflow:hidden}
svg{position:absolute;inset:0;width:100%;height:100%}
.label{position:absolute;left:2mm;top:2mm;padding:.5mm 1mm;background:#fff;color:#111827;font:7pt sans-serif}
@media print{html,body{width:${template.widthMm}mm;height:${template.heightMm}mm}}
</style></head>
<body><main class="sheet"><svg viewBox="0 0 ${template.widthMm} ${template.heightMm}" xmlns="http://www.w3.org/2000/svg"><g transform="${transform}">${lines.join('')}<path d="M${template.widthMm / 2 - 3} ${template.heightMm / 2}h6m-3-3v6" stroke="#dc2626" stroke-width=".3"/></g></svg><span class="label">${offsetLabel}</span></main></body>
</html>`;
}

export function printCalibrationSheet(
  template: ChequeTemplate,
  options: CalibrationSheetOptions = {},
): Window {
  if (typeof window === 'undefined') throw new Error('printCalibrationSheet is only available in a browser');
  const printWindow = window.open('', '_blank');
  if (!printWindow) throw new Error('Unable to open calibration sheet; allow pop-ups for this site');

  printWindow.opener = null;
  printWindow.addEventListener('load', () => {
    printWindow.focus();
    printWindow.print();
  }, { once: true });
  printWindow.document.open();
  printWindow.document.write(renderCalibrationSheetHtml(template, options));
  printWindow.document.close();
  return printWindow;
}
