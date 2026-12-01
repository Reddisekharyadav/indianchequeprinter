import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { layoutCheque } from '../core/layout.js';
import type { ChequeData, ChequeLayoutOptions, ChequeTemplate } from '../core/types.js';

const pointsPerMillimeter = 72 / 25.4;

export interface ChequePdfOptions extends ChequeLayoutOptions {
  title?: string;
  fontBytes?: Uint8Array;
}

export interface ChequePdfItem {
  template: ChequeTemplate;
  data: ChequeData;
}

export async function generateChequesPdf(
  cheques: readonly ChequePdfItem[],
  options: ChequePdfOptions = {},
): Promise<Uint8Array> {
  if (cheques.length === 0) throw new RangeError('At least one cheque is required');
  const layouts = cheques.map(({ template, data }) => layoutCheque(template, data, options));
  const document = await PDFDocument.create();
  document.setTitle(options.title ?? 'Cheques');

  if (options.fontBytes) {
    const fontkitModule = await import('@pdf-lib/fontkit');
    document.registerFontkit(fontkitModule.default);
  }
  const regularFont = options.fontBytes
    ? await document.embedFont(options.fontBytes, { subset: true })
    : await document.embedFont(StandardFonts.Helvetica);
  const boldFont = options.fontBytes
    ? regularFont
    : await document.embedFont(StandardFonts.HelveticaBold);

  for (const layout of layouts) {
    const width = layout.widthMm * pointsPerMillimeter;
    const height = layout.heightMm * pointsPerMillimeter;
    const page = document.addPage([width, height]);

    if (layout.backgroundImageDataUrl) {
      const [header, encoded] = layout.backgroundImageDataUrl.split(',', 2);
      if (header === 'data:image/webp;base64') {
        throw new TypeError('PDF backgrounds must be PNG or JPEG; WebP backgrounds are supported for browser previews only');
      }
      const imageBytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
      const image = header === 'data:image/png;base64'
        ? await document.embedPng(imageBytes)
        : await document.embedJpg(imageBytes);
      page.drawImage(image, { x: 0, y: 0, width, height });
    }

    for (const field of layout.fields) {
      if (field.text === '') continue;
      const size = field.fontSizePt;
      const font = field.fontWeight === 'bold' ? boldFont : regularFont;
      const textHeight = font.heightAtSize(size);
      const fieldHeight = field.heightMm === undefined
        ? (layout.heightMm - field.topMm) * pointsPerMillimeter
        : field.heightMm * pointsPerMillimeter;
      if (textHeight > fieldHeight) {
        const reason = field.heightMm === undefined
          ? 'exceeds the available cheque height'
          : 'is shorter than its configured font size';
        throw new RangeError(`Field "${field.id}" ${reason}`);
      }
      const textWidth = font.widthOfTextAtSize(field.text, size);
      const fieldWidth = (field.widthMm ?? (layout.widthMm - field.leftMm)) * pointsPerMillimeter;
      if (textWidth > fieldWidth) {
        throw new RangeError(`Text for field "${field.id}" exceeds its width; adjust the template rather than scaling it`);
      }

      let x = field.leftMm * pointsPerMillimeter;
      if (field.align === 'center') x += (fieldWidth - textWidth) / 2;
      if (field.align === 'right') x += fieldWidth - textWidth;
      const hex = field.color.slice(1);
      const normalized = hex.length === 3 ? [...hex].map((digit) => `${digit}${digit}`).join('') : hex;
      const red = Number.parseInt(normalized.slice(0, 2), 16) / 255;
      const green = Number.parseInt(normalized.slice(2, 4), 16) / 255;
      const blue = Number.parseInt(normalized.slice(4, 6), 16) / 255;

      page.drawText(field.text, {
        x,
        y: height - field.topMm * pointsPerMillimeter - font.heightAtSize(size),
        size,
        font,
        color: rgb(red, green, blue),
      });
    }
  }

  return document.save();
}

export function generateChequePdf(
  template: ChequeTemplate,
  data: ChequeData,
  options: ChequePdfOptions = {},
): Promise<Uint8Array> {
  return generateChequesPdf([{ template, data }], options);
}
