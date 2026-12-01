import { layoutCheque } from './layout.js';
import type { ChequeData, ChequeLayoutOptions, ChequeTemplate } from './types.js';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] as string);
}

function cssFontFamily(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  return `"${value.replace(/[\\"<>\r\n]/g, (character) => `\\${character}`)}"`;
}

export function renderChequeHtml(
  template: ChequeTemplate,
  data: ChequeData,
  options: ChequeLayoutOptions = {},
): string {
  const layout = layoutCheque(template, data, options);
  const background = layout.backgroundImageDataUrl
    ? `background-image:url("${layout.backgroundImageDataUrl}");background-size:100% 100%;`
    : '';
  const fields = layout.fields.map((field) => {
    const style = [
      'position:absolute',
      `left:${field.leftMm}mm`,
      `top:${field.topMm}mm`,
      `font-size:${field.fontSizePt}pt`,
      `font-weight:${field.fontWeight}`,
      `color:${field.color}`,
      `text-align:${field.align}`,
      field.widthMm === undefined ? '' : `width:${field.widthMm}mm`,
      field.heightMm === undefined ? '' : `height:${field.heightMm}mm`,
      field.fontFamily === undefined ? '' : `font-family:${cssFontFamily(field.fontFamily)}`,
      'white-space:pre',
    ].filter(Boolean).join(';');
    return `<span data-field="${escapeHtml(field.id)}" style="${escapeHtml(style)}">${escapeHtml(field.text)}</span>`;
  }).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cheque print preview</title>
<style>
@page{size:${layout.widthMm}mm ${layout.heightMm}mm;margin:0}
html,body{margin:0;padding:0}
.cheque{box-sizing:border-box;position:relative;overflow:hidden;width:${layout.widthMm}mm;height:${layout.heightMm}mm;${background}}
@media screen{body{padding:16px;background:#e5e7eb}.cheque{background-color:#fff;box-shadow:0 2px 12px #0002}}
@media print{html,body{width:${layout.widthMm}mm;height:${layout.heightMm}mm}.cheque{box-shadow:none}}
</style>
</head>
<body><main class="cheque">${fields}</main></body>
</html>`;
}

export function printCheque(
  template: ChequeTemplate,
  data: ChequeData,
  options: ChequeLayoutOptions = {},
): Window {
  if (typeof window === 'undefined') throw new Error('printCheque is only available in a browser');
  const printWindow = window.open('', '_blank');
  if (!printWindow) throw new Error('Unable to open print preview; allow pop-ups for this site');

  printWindow.opener = null;
  printWindow.addEventListener('load', () => {
    printWindow.focus();
    printWindow.print();
  }, { once: true });
  printWindow.document.open();
  printWindow.document.write(renderChequeHtml(template, data, options));
  printWindow.document.close();
  return printWindow;
}
