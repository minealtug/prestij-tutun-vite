import type * as XLSX from 'xlsx-js-style'

/** bu.xlsx styles.xml: Tahoma 8.25, #201F35, fill #CACBD3 / #FFFFFF, border #808080 */
const FONT = { name: 'Tahoma', sz: 8.25, color: { rgb: '201F35' } }
const GRAY_FILL = { patternType: 'solid' as const, fgColor: { rgb: 'CACBD3' } }
const WHITE_FILL = { patternType: 'solid' as const, fgColor: { rgb: 'FFFFFF' } }
const BORDER_SIDE = { style: 'thin' as const, color: { rgb: '808080' } }
const BORDER = { top: BORDER_SIDE, bottom: BORDER_SIDE, left: BORDER_SIDE, right: BORDER_SIDE }

export const ANKET_CEVAPLARI_EXCEL_SHEET_NAME = 'Sheet'
export const ANKET_CEVAPLARI_EXCEL_DATE_NUMFMT = 'dd.mm.yyyy'
export const ANKET_CEVAPLARI_EXCEL_TEXT_NUMFMT = '@'
export const ANKET_CEVAPLARI_EXCEL_ROW_HEIGHT = 15
/** A–J: Anket Adı … Cinsiyet. Yaş aralığı, sözleşme kg ve dönüm bu gruptan sonra gelir. */
export const ANKET_CEVAPLARI_EXCEL_FIXED_TITLE_COUNT = 10

export function excelColumnLetter(index: number): string {
  let n = index + 1
  let s = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    s = String.fromCharCode(65 + rem) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

function style(fill: typeof GRAY_FILL, horizontal: 'left' | 'right') {
  return {
    font: FONT,
    fill,
    border: BORDER,
    alignment: { horizontal, vertical: 'center' as const, wrapText: false },
  }
}

export const EXCEL_STYLE_HEADER_INT = style(GRAY_FILL, 'left')
export const EXCEL_STYLE_HEADER_DECIMAL = style(GRAY_FILL, 'left')
export const EXCEL_STYLE_HEADER_TITLE_FIXED = style(GRAY_FILL, 'left')
export const EXCEL_STYLE_HEADER_TITLE_QUESTION = style(GRAY_FILL, 'left')
export const EXCEL_STYLE_DATA_GRAY = style(GRAY_FILL, 'left')
export const EXCEL_STYLE_DATA_WHITE = style(WHITE_FILL, 'right')

/** Karakter genişliği. D–H (alım noktası, köy, TC, ad, soyad) başlık ve içerik sığacak kadar geniş. */
export const ANKET_CEVAPLARI_EXCEL_COL_WIDTHS: number[] = [
  8.43, 6.86, 8.43, 18, 18, 14, 16, 16, 12.86, 5.71, 10.57, 12, 9, 29.29, 6.43, 9.86,
  19.29, 31.57, 13, 16, 13, 16, 13, 16, 13, 16, 13, 16, 13, 16, 13, 16, 13, 16, 12.14, 16, 31.29, 20,
  24.86, 19.29, 32.71, 25.14, 13.57, 30.86, 16.14, 50.14, 46, 28.14, 31.71, 14, 15.86, 15.57, 15.71,
  16.71, 49.86, 23.43, 32.43, 25.14, 37, 14.57, 27, 59.57, 27, 23.71, 23.71, 23.71, 21.43, 33.57,
  35.14, 27.43, 17.71, 35, 21.86, 28.71, 24.57, 25.14, 51.57, 32.71, 34.86, 53.29, 61.57, 23.43,
  27.43, 36.71, 14.29, 19.14, 16.86, 17.29, 17.57, 16.71, 27.57, 15.43, 67.29, 57.57, 27.14, 22.14,
  31.86, 36.43, 20.86, 36.14, 36.43,
]

/** bu.xlsx mergeCells — row 1 question-number groups */
export const ANKET_CEVAPLARI_EXCEL_MERGES: XLSX.Range[] = [
  { s: { r: 0, c: 12 }, e: { r: 0, c: 14 } },
  { s: { r: 0, c: 35 }, e: { r: 0, c: 41 } },
  { s: { r: 0, c: 42 }, e: { r: 0, c: 45 } },
  { s: { r: 0, c: 49 }, e: { r: 0, c: 51 } },
  { s: { r: 0, c: 53 }, e: { r: 0, c: 54 } },
  { s: { r: 0, c: 58 }, e: { r: 0, c: 59 } },
  { s: { r: 0, c: 60 }, e: { r: 0, c: 73 } },
  { s: { r: 0, c: 86 }, e: { r: 0, c: 87 } },
  { s: { r: 0, c: 97 }, e: { r: 0, c: 98 } },
]

export const LIVING_CONDITION_OPTION_ORDER = [
  'İçme Suyu',
  'Elektrik',
  'Tuvalet',
  'Temizlik (Hijyen) Suyu',
] as const
