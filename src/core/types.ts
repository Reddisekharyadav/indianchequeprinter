import type { DateFormat, IndianNumberFormatOptions } from './format.js';

export type ChequeFieldKind = 'text' | 'date' | 'amount' | 'amount-in-words';

export type SupportedBank =
  | 'SBI'
  | 'HDFC Bank'
  | 'ICICI Bank'
  | 'Axis Bank'
  | 'Punjab National Bank'
  | 'Kotak Mahindra Bank'
  | 'Bank of Baroda'
  | 'Canara Bank';

export interface ChequeField {
  id: string;
  kind: ChequeFieldKind;
  dataKey?: string;
  text?: string;
  dateFormat?: DateFormat;
  amountFormat?: IndianNumberFormatOptions;
  xMm: number;
  yMm: number;
  widthMm?: number;
  heightMm?: number;
  fontSizePt?: number;
  fontFamily?: string;
  fontWeight?: 'normal' | 'bold';
  color?: string;
  align?: 'left' | 'center' | 'right';
  visible?: boolean;
}

export interface ChequeTemplate {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  fields: ChequeField[];
  bank?: SupportedBank;
  offsetXmm?: number;
  offsetYmm?: number;
  backgroundImageDataUrl?: string;
}

export interface ChequeData {
  date?: string | Date;
  payee?: string;
  amount?: number;
  amountInWords?: string;
  accountHolder?: string;
  chequeNumber?: string;
  [key: string]: unknown;
}

export interface ChequeLayoutOptions {
  offsetXmm?: number;
  offsetYmm?: number;
}

export interface PositionedChequeField {
  id: string;
  kind: ChequeFieldKind;
  text: string;
  leftMm: number;
  topMm: number;
  widthMm?: number;
  heightMm?: number;
  fontSizePt: number;
  fontFamily?: string;
  fontWeight: 'normal' | 'bold';
  color: string;
  align: 'left' | 'center' | 'right';
}

export interface ChequeLayout {
  widthMm: number;
  heightMm: number;
  backgroundImageDataUrl?: string;
  fields: PositionedChequeField[];
}
