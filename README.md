# indianchequeprinter

TypeScript-first cheque-printing utilities for billing, accounting, ERP, and business applications. The framework-independent core validates measured cheque templates, formats Indian amounts and dates, renders exact-size browser previews, and provides browser-print and PDF adapters. React and PDF integrations are optional peers; the core has no runtime dependencies.

## Authors and contributors

- **Marugani Reddi sekhar** — author
- **Vardhan Vangaveti** — contributor ([GitHub](https://github.com/vardhan1609), [npm](https://www.npmjs.com/~vardhan1609))

> Bank layouts are intentionally blank. Measure a physical cheque and configure its dimensions and field positions yourself. This package does not ship unverified bank coordinates.

## Install

```bash
npm install indianchequeprinter
```

The core supports Node.js 18+ and modern browsers. React components are an optional peer integration:

```bash
npm install react
```

PDF export is an optional adapter:

```bash
npm install pdf-lib
```

Browser build tools resolve `pdf-lib` from the consuming application; it is not bundled into this package's browser PDF entry.

For Unicode PDF fonts, also install `@pdf-lib/fontkit` and pass the font bytes to the PDF adapter.

## Core usage

```ts
import {
  amountToIndianWords,
  assertValidTemplate,
  formatDate,
  renderChequeHtml,
} from 'indianchequeprinter';
import { createBlankTemplate } from 'indianchequeprinter/templates';

const template = createBlankTemplate({
  id: 'my-bank-cheque',
  name: 'Measured cheque',
  widthMm: measuredWidthMm,
  heightMm: measuredHeightMm,
});
template.fields.push({
  id: 'payee',
  kind: 'text',
  dataKey: 'payee',
  xMm: measuredPayeeXmm,
  yMm: measuredPayeeYmm,
});
assertValidTemplate(template);

const html = renderChequeHtml(template, {
  date: '2026-11-30',
  payee: 'Example supplier',
  amount: 12850,
});
console.log(formatDate('2026-11-30')); // 30/11/2026
console.log(amountToIndianWords(12850)); // Twelve Thousand Eight Hundred Fifty Only
console.log(amountToIndianRupeesWords(12850)); // Rupees Twelve Thousand Eight Hundred Fifty Only
```

`widthMm`, `heightMm`, and the example field coordinates above are illustrative only; measure and calibrate them for the paper and printer you use. `renderChequeHtml` returns a self-contained HTML document with a physical `@page` size and no automatic fit-to-page scaling.

Fields support `text`, `date`, `amount`, and `amount-in-words` kinds; `dataKey` selects a value from the cheque data. Position and size use millimeters, font size uses points, and optional alignment, color, visibility, and font family settings can be configured per field. Templates also accept `offsetXmm` and `offsetYmm` for calibration.

| API | Purpose |
|---|---|
| `createBlankTemplate`, `createBankTemplate` | Create an empty, measured-mm layout |
| `validateTemplate`, `assertValidTemplate`, `updateTemplateField` | Validate and update template data |
| `layoutCheque`, `renderChequeHtml`, `printCheque` | Position fields, preview, and print |
| `formatIndianNumber`, `amountToIndianWords`, `amountToIndianRupeesWords` | Indian number and cheque-text formatting |
| `formatDate`, `formatChequeDateDigits` | Date formatting and eight date-box digits |
| `generateChequePdf`, `generateChequesPdf` | Single- or multi-cheque PDF export |
| `getBankLayout`, `listBankLayouts` | Get blank bank scaffolds |
| `renderCalibrationSheetHtml`, `printCalibrationSheet` | Create a physical-size offset calibration sheet |

`formatDate(value, format, { rejectStale, rejectPostDated, maxAgeMonths, referenceDate })` can enforce date policy; both checks are opt-in. `amountToIndianRupeesWords` is an additive API capped at ₹99,99,99,999.99; the existing `amountToIndianWords` API remains unchanged.

## Template utilities

```ts
import {
  createBankTemplate,
  exportTemplate,
  importTemplate,
  TemplateRegistry,
  updateTemplateField,
} from 'indianchequeprinter/templates';

const blankSbiTemplate = createBankTemplate('SBI', {
  widthMm: measuredWidthMm,
  heightMm: measuredHeightMm,
});
const templates = new TemplateRegistry();
templates.register(blankSbiTemplate);

const moved = updateTemplateField(blankSbiTemplate, 'payee', { xMm: 12, yMm: 24 });
const json = exportTemplate(moved);
const restored = importTemplate(json);
```

`createBankTemplate` is a blank, user-configured canvas—not a verified bank layout. Blank scaffolds are available for SBI, HDFC Bank, ICICI Bank, Axis Bank, Punjab National Bank, Kotak Mahindra Bank, Bank of Baroda, and Canara Bank. `validateTemplate` and `assertValidTemplate` report invalid dimensions, duplicate field IDs, unsupported field kinds, and fields outside the configured cheque bounds.

## Bank layout registry and calibration

Import `getBankLayout` from `indianchequeprinter/layouts` to obtain a bank scaffold. Every shipped bank entry is marked `verified: false`, has no field coordinates, and uses the conventional 203 × 92 mm CTS-2010 reference size as an unverified baseline. Confirm the paper dimensions on a physical leaf and position fields yourself:

```ts
import { getBankLayout } from 'indianchequeprinter/layouts';
import { renderCalibrationSheetHtml } from 'indianchequeprinter';

const { template, verified } = getBankLayout('SBI');
template.widthMm = measuredWidthMm;
template.heightMm = measuredHeightMm;
template.fields.push({
  id: 'payee', kind: 'text', dataKey: 'payee',
  xMm: measuredPayeeXmm, yMm: measuredPayeeYmm,
});
const calibration = renderCalibrationSheetHtml(template, { offsetXmm: 0.5, offsetYmm: -0.5 });
```

`verifyLayoutAgainstFixture(template, fixture)` returns a verified result only when the fixture identifies a measurement source/date and its physical dimensions and every field position match the template. The library ships no measured bank fixtures; never treat its baseline dimensions as bank-specific proof. `layoutCheque`, `printCheque`, PDF export, and calibration sheets accept additive X/Y offsets.

## Visual template editor

Run `npm run build` followed by `node scripts/serve-editor.mjs` from a source checkout, then open the local URL it prints. Measure your cheque, enter its dimensions, upload a scan/photo, then add and drag fields into place. The editor supports field type and visibility, data keys, X/Y/width/height in millimeters, font styling, alignment, date/amount formatting, live sample data, local save, JSON import/export, test printing with calibration offsets, and PDF download. Its screen preview can zoom to fit; printed and PDF pages use the configured physical dimensions.

The editor is a local example tool, not a hosted service. It stores one current template in browser local storage. Verify positioning against a real cheque and printer before production use.

## React

```tsx
'use client';

import { ChequePreview } from 'indianchequeprinter/react';

export function Preview({ template, cheque }) {
  return <ChequePreview template={template} data={cheque} />;
}
```

`ChequePreview` renders a semantic-free positioned preview and can be used in React or Next.js client components. The core entry point does not import React. Call `printCheque(template, data)` from a browser event handler to open a print preview; browsers may require pop-ups to be allowed.

## PDF

```ts
import { generateChequePdf } from 'indianchequeprinter/pdf';

const bytes = await generateChequePdf(template, cheque);
const pdf = new Blob([bytes], { type: 'application/pdf' });
```

The PDF page uses the template's exact millimeter dimensions. Text that exceeds a configured field width is rejected rather than shrunk. The default PDF font is Helvetica; pass `fontBytes` with `@pdf-lib/fontkit` installed to embed a Unicode-capable font. PNG and JPEG background images are supported in PDF; browser previews also support WebP.

Use `generateChequesPdf([{ template, data }, ...])` to create a multi-page PDF. Each cheque gets its own page at its template's physical dimensions.

## Public entry points

- `indianchequeprinter` — framework-independent types, formatters, validation, layout, browser preview, and printing.
- `indianchequeprinter/templates` — blank bank scaffolds, template validation/update, import/export, and registry.
- `indianchequeprinter/layouts` — unverified bank-layout registry and measured-fixture verification.
- `indianchequeprinter/react` — optional React preview component.
- `indianchequeprinter/pdf` — optional PDF generation adapter.

ES modules, CommonJS, and TypeScript declarations are built for each entry point. React, `pdf-lib`, and `@pdf-lib/fontkit` are optional peer dependencies; install only the integrations you use.

## Examples and current limitations

- [`examples/library-consumer`](examples/library-consumer) is a vanilla Node consumer that imports the packed package and uses caller-supplied cheque dimensions.
- [`examples/typescript-consumer`](examples/typescript-consumer) exercises the typed core, template, React, and PDF entry points.
- [`examples/node-cli`](examples/node-cli) demonstrates a Node.js import.
- [`examples/nextjs`](examples/nextjs) demonstrates an App Router server action generating a PDF.
- [`examples/vite-react`](examples/vite-react) demonstrates the optional React preview integration.
- [`examples/express`](examples/express) demonstrates a local JSON-to-preview route.
- [`examples/template-editor.html`](examples/template-editor.html) is the local visual template editor.
- [`examples/consumer.html`](examples/consumer.html) remains a small iframe consumer for the local OpenCheque web app served by the legacy CLI.

Framework examples and the local editor live in the source checkout and are excluded from the npm tarball. Install their dependencies with `npm ci --prefix examples`, then run `npm run --prefix examples build`; CI builds all four integrations. This release provides the typed core, importable blank templates, a local visual editor, browser printing, React preview, and single- or multi-page PDF export. No measured bank fixtures or actual bank coordinates are bundled; automatic printer-specific driver calibration is not provided.

## Develop

```bash
npm install
npm test
npm run build
npm pack --dry-run
```

The test command builds both module formats and declarations, runs unit and integration tests, and installs the generated tarball in a temporary consumer. The original local OpenCheque app remains available with `npm start` or `npx indianchequeprinter --open`.

## License

MIT — see [LICENSE](LICENSE).
