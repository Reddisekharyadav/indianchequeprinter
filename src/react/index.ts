import { createElement, type CSSProperties, type ReactElement } from 'react';
import { layoutCheque } from '../core/layout.js';
import type { ChequeData, ChequeLayoutOptions, ChequeTemplate } from '../core/types.js';

export interface ChequePreviewProps {
  template: ChequeTemplate;
  data: ChequeData;
  className?: string;
  style?: CSSProperties;
  offsets?: ChequeLayoutOptions;
}

export function ChequePreview({
  template,
  data,
  className,
  style,
  offsets,
}: ChequePreviewProps): ReactElement {
  const layout = layoutCheque(template, data, offsets);
  const backgroundImage = layout.backgroundImageDataUrl
    ? `url("${layout.backgroundImageDataUrl}")`
    : undefined;
  const fields = layout.fields.map((field) => createElement('span', {
    key: field.id,
    'data-field': field.id,
    style: {
      position: 'absolute',
      left: `${field.leftMm}mm`,
      top: `${field.topMm}mm`,
      width: field.widthMm === undefined ? undefined : `${field.widthMm}mm`,
      height: field.heightMm === undefined ? undefined : `${field.heightMm}mm`,
      fontSize: `${field.fontSizePt}pt`,
      fontFamily: field.fontFamily,
      fontWeight: field.fontWeight,
      color: field.color,
      textAlign: field.align,
      whiteSpace: 'pre',
    },
  }, field.text));

  return createElement('div', {
    className,
    style: {
      ...style,
      boxSizing: 'border-box',
      position: 'relative',
      overflow: 'hidden',
      width: `${layout.widthMm}mm`,
      height: `${layout.heightMm}mm`,
      backgroundColor: '#fff',
      backgroundImage,
      backgroundSize: backgroundImage ? '100% 100%' : undefined,
    },
  }, fields);
}
