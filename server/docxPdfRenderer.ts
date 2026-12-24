import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { DOMParser } from '@xmldom/xmldom';
import fontkit from '@pdf-lib/fontkit';
import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFString,
  PageSizes,
  StandardFonts,
  clip,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type RGB,
} from 'pdf-lib';
import {
  convertImageViaHost,
  isMediaBinaryAvailable,
  runMediaCommand,
} from './nativeCommandRunner.ts';
import { withTempWorkspace } from './tempDirectoryManager.ts';

export interface DocxRenderOptions {
  title?: string;
  pageSize?: 'A4' | 'LETTER';
  orientation?: 'PORTRAIT' | 'LANDSCAPE';
  marginPt?: number;
}

export interface DocxRenderDiagnostics {
  fontMode: 'unicode-ttf' | 'standard-winansi';
  embeddedFonts: string[];
  sectionCount: number;
  tableCount: number;
  mergedCellCount: number;
  imageCount: number;
  floatingImageCount: number;
  croppedImageCount: number;
  mathCount: number;
  hyperlinkCount: number;
  textboxCount: number;
  footnoteCount: number;
  substitutedGlyphCount: number;
  unsupportedElements: string[];
}

export interface DocxRenderResult {
  pdfBuffer: Buffer;
  pageCount: number;
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  warnings: string[];
  diagnostics: DocxRenderDiagnostics;
}

type FontFamilyKind = 'sans' | 'serif' | 'mono';

interface FontBundle {
  mode: 'unicode-ttf' | 'standard-winansi';
  embeddedNames: string[];
  sans: {
    regular: PDFFont;
    bold: PDFFont;
    italic: PDFFont;
    boldItalic: PDFFont;
  };
  serif: {
    regular: PDFFont;
    bold: PDFFont;
    italic: PDFFont;
    boldItalic: PDFFont;
  };
  mono: {
    regular: PDFFont;
    bold: PDFFont;
  };
  symbolFallback: PDFFont;
}

interface BorderSideStyle {
  visible: boolean;
  color: RGB;
  widthPt: number;
  style: 'single' | 'double' | 'dashed' | 'dotted';
}

interface FourSideBorders {
  top: BorderSideStyle;
  bottom: BorderSideStyle;
  left: BorderSideStyle;
  right: BorderSideStyle;
}

interface TabStopDef {
  posPt: number;
  val: 'left' | 'center' | 'right' | 'decimal' | 'clear';
  leader: 'none' | 'dot' | 'hyphen' | 'underscore';
}

interface ResolvedRunStyle {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  underlineDouble: boolean;
  underlineColor: RGB | null;
  strike: boolean;
  doubleStrike: boolean;
  family: FontFamilyKind;
  fontSizePt: number;
  color: RGB;
  highlightColor: RGB | null;
  vertAlign: 'baseline' | 'superscript' | 'subscript';
  caps: boolean;
  smallCaps: boolean;
  linkUrl?: string;
}

interface ResolvedParagraphStyle {
  align: 'left' | 'center' | 'right' | 'justify';
  spaceBeforePt: number;
  spaceAfterPt: number;
  lineHeightMultiplier: number;
  exactLinePt: number | null;
  lineRule: 'auto' | 'exact' | 'atLeast';
  indentLeftPt: number;
  indentRightPt: number;
  firstLineIndentPt: number;
  pageBreakBefore: boolean;
  keepNext: boolean;
  keepLines: boolean;
  borders: {
    top: BorderSideStyle | null;
    bottom: BorderSideStyle | null;
    left: BorderSideStyle | null;
    right: BorderSideStyle | null;
  };
  shadingColor: RGB | null;
  tabs: TabStopDef[];
  numId: string | null;
  ilvl: number;
  defaultRun: ResolvedRunStyle;
}

interface ImageCropRect {
  left: number;   // 0..1 fraction
  top: number;    // 0..1 fraction
  right: number;  // 0..1 fraction
  bottom: number; // 0..1 fraction
}

interface FloatingAnchorDef {
  behindDoc: boolean;
  wrapMode: 'square' | 'tight' | 'topAndBottom' | 'none';
  wrapText: 'bothSides' | 'left' | 'right' | 'largest';
  hRelFrom: 'margin' | 'page' | 'column' | 'leftMargin' | 'rightMargin' | 'character';
  hAlign: 'left' | 'center' | 'right' | null;
  hOffsetPt: number;
  vRelFrom: 'margin' | 'page' | 'paragraph' | 'line' | 'topMargin';
  vAlign: 'top' | 'center' | 'bottom' | null;
  vOffsetPt: number;
  distL: number;
  distR: number;
  distT: number;
  distB: number;
}

type FieldKind = 'PAGE' | 'NUMPAGES' | 'DATE' | 'TITLE';

interface ImageInlineItem {
  kind: 'image';
  rId: string;
  relSource: string;
  widthPt: number;
  heightPt: number;
  hasExplicitSize: boolean;
  hasExplicitWidth?: boolean;
  hasExplicitHeight?: boolean;
  crop?: ImageCropRect;
  floating?: FloatingAnchorDef;
}

type InlineItem =
  | {
      kind: 'word' | 'space';
      text: string;
      style: ResolvedRunStyle;
      fieldType?: FieldKind;
      footnoteId?: string;
    }
  | {
      kind: 'tab';
      style: ResolvedRunStyle;
    }
  | {
      kind: 'lineBreak';
    }
  | {
      kind: 'pageBreak';
    }
  | {
      kind: 'columnBreak';
    }
  | ImageInlineItem;

interface DocParagraphBlock {
  kind: 'paragraph';
  style: ResolvedParagraphStyle;
  items: InlineItem[];
  listMarker?: string;
  listMarkerColor?: RGB;
  listHangingPt?: number;
  isMathDisplay?: boolean;
}

interface DocTextboxBlock {
  kind: 'textbox';
  widthPt: number | null;
  borderColor: RGB | null;
  borderWidthPt: number;
  fillColor: RGB | null;
  blocks: DocBlock[];
}

interface TableCellDef {
  gridSpan: number;
  vMerge: 'none' | 'restart' | 'continue';
  rowSpan: number; // Computed post-parse (>= 1 for visible cells, 0 for continued)
  explicitWidthPt: number | null;
  explicitWidthPct: number | null; // 0..1
  shadingColor: RGB | null;
  borders: FourSideBorders;
  padTopPt: number;
  padBottomPt: number;
  padLeftPt: number;
  padRightPt: number;
  vAlign: 'top' | 'center' | 'bottom';
  blocks: DocBlock[];
}

interface TableRowDef {
  isHeader: boolean;
  cantSplit: boolean;
  minHeightPt: number;
  exactHeightPt: number | null;
  cells: TableCellDef[];
}

interface DocTableBlock {
  kind: 'table';
  align: 'left' | 'center' | 'right';
  indentPt: number;
  colWidthsRatio: number[];
  explicitTotalWidthPt: number | null;
  explicitTotalWidthPct: number | null; // 0..1
  rows: TableRowDef[];
}

type DocBlock = DocParagraphBlock | DocTableBlock | DocTextboxBlock;

interface SectionConfig {
  pageWidth: number;
  pageHeight: number;
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  marginHeader: number;
  marginFooter: number;
  colsCount: number;
  colsSpacePt: number;
  colsSep: boolean;
  breakType: 'nextPage' | 'continuous' | 'evenPage' | 'oddPage';
  titlePg: boolean;
  headerDefaultRId: string | null;
  headerFirstRId: string | null;
  headerEvenRId: string | null;
  footerDefaultRId: string | null;
  footerFirstRId: string | null;
  footerEvenRId: string | null;
}

interface ParsedSection {
  config: SectionConfig;
  blocks: DocBlock[];
}

interface ThemeColors {
  colors: Map<string, RGB>;
  majorFont?: string;
  minorFont?: string;
}

interface TableStyleDef {
  borders?: Partial<FourSideBorders> & {
    insideH?: BorderSideStyle;
    insideV?: BorderSideStyle;
  };
  shadingColor?: RGB | null;
  cellMar?: { top: number; bottom: number; left: number; right: number };
}

interface StylesRegistry {
  defaultPara: Partial<ResolvedParagraphStyle>;
  defaultRun: Partial<ResolvedRunStyle>;
  stylesById: Map<
    string,
    {
      basedOn?: string;
      type: string;
      pStyle: Partial<ResolvedParagraphStyle>;
      rStyle: Partial<ResolvedRunStyle>;
      tblStyle?: TableStyleDef;
    }
  >;
}

interface NumberingLevelDef {
  numFmt: string;
  lvlText: string;
  start: number;
  indentLeftPt: number;
  hangingPt: number;
  fontHint?: string;
  color?: RGB;
}

interface PageMeta {
  page: PDFPage;
  sectionIndex: number;
  sectionPageIndex: number; // 0-based page index inside this section
  globalPageNumber: number; // 1-based global page number
  config: SectionConfig;
  footnoteIds: string[];
}

interface FloatExclusion {
  leftX: number;
  rightX: number;
  topY: number;
  bottomY: number;
  wrapText: 'bothSides' | 'left' | 'right' | 'largest';
}

interface ParseContext {
  styles: StylesRegistry;
  theme: ThemeColors;
  numbering: Map<string, Map<number, NumberingLevelDef>>;
  listCounters: Map<string, Map<number, number>>;
  relsBySource: Map<string, Map<string, string>>;
  footnotes: Map<string, DocBlock[]>;
  warnings: string[];
  warnedKeys: Set<string>;
  unsupportedSet: Set<string>;
  counters: {
    tableCount: number;
    mergedCellCount: number;
    imageCount: number;
    floatingImageCount: number;
    croppedImageCount: number;
    mathCount: number;
    hyperlinkCount: number;
    textboxCount: number;
    footnoteCount: number;
  };
}

const TWIPS_TO_PT = 0.05;
const EMU_TO_PT = 1 / 12700;
const MAX_RENDER_ZIP_ENTRIES = 1000;
const MAX_RENDER_ZIP_BYTES = 50 * 1024 * 1024;
const DEFAULT_COLOR = rgb(0.1, 0.1, 0.13);
const DEFAULT_BORDER_COLOR = rgb(0.72, 0.75, 0.8);
const NONE_BORDER: BorderSideStyle = {
  visible: false,
  color: DEFAULT_BORDER_COLOR,
  widthPt: 0,
  style: 'single',
};

const WINGDINGS_SYMBOL_MAP: Record<number, string> = {
  // Common Wingdings / Symbol / PUA codes (both 0x00xx and 0xF0xx)
  0x20: ' ',
  0x2a: '✉',
  0x2b: '✉',
  0x3c: '💾',
  0x46: '☞',
  0x4a: '☺',
  0x61: '♋',
  0x6c: '●',
  0x6d: '○',
  0x6e: '■',
  0x6f: '☐',
  0x70: '☐',
  0x71: '☐',
  0x72: '☐',
  0x73: '◆',
  0x74: '◆',
  0x75: '◆',
  0x76: '❖',
  0x77: '◆',
  0x9f: '•',
  0xa0: '☐',
  0xa1: '○',
  0xa7: '▪',
  0xa8: '☐',
  0xab: '★',
  0xb0: '°',
  0xb1: '±',
  0xb4: '×',
  0xb7: '•',
  0xb8: '÷',
  0xb9: '≠',
  0xd8: '➢',
  0xdc: '➤',
  0xdf: '←',
  0xe0: '→',
  0xe1: '↑',
  0xe2: '↓',
  0xe8: '→',
  0xef: '←',
  0xf0: '→',
  0xfb: '✗',
  0xfc: '✓',
  0xfd: '☒',
  0xfe: '☑',
};

const SYMBOL_FONT_MAP: Record<number, string> = {
  0x61: 'α',
  0x62: 'β',
  0x63: 'χ',
  0x64: 'δ',
  0x65: 'ε',
  0x66: 'φ',
  0x67: 'γ',
  0x68: 'η',
  0x69: 'ι',
  0x6b: 'κ',
  0x6c: 'λ',
  0x6d: 'μ',
  0x6e: 'ν',
  0x6f: 'ο',
  0x70: 'π',
  0x71: 'θ',
  0x72: 'ρ',
  0x73: 'σ',
  0x74: 'τ',
  0x75: 'υ',
  0x77: 'ω',
  0x78: 'ξ',
  0x79: 'ψ',
  0x7a: 'ζ',
  0x44: 'Δ',
  0x46: 'Φ',
  0x47: 'Γ',
  0x4c: 'Λ',
  0x50: 'Π',
  0x51: 'Θ',
  0x53: 'Σ',
  0x57: 'Ω',
  0x59: 'Ψ',
  0xa3: '≤',
  0xa5: '∞',
  0xab: '↔',
  0xac: '←',
  0xad: '↑',
  0xae: '→',
  0xaf: '↓',
  0xb0: '°',
  0xb1: '±',
  0xb3: '≥',
  0xb4: '×',
  0xb5: '∝',
  0xb6: '∂',
  0xb7: '•',
  0xb8: '÷',
  0xb9: '≠',
  0xba: '≡',
  0xbb: '≈',
  0xc7: '∩',
  0xc8: '∪',
  0xce: '∈',
  0xcf: '∉',
  0xd1: '∇',
  0xd5: '∏',
  0xd6: '√',
  0xe5: '∑',
  0xf2: '∫',
};

const CHAR_FALLBACK_MAP: Record<string, string> = {
  '\u00a0': ' ',
  '\u2002': ' ',
  '\u2003': ' ',
  '\u2009': ' ',
  '\u200a': ' ',
  '\u200b': '',
  '\u200c': '',
  '\u200d': '',
  '\u2060': '',
  '\ufeff': '',
  '\u2010': '-',
  '\u2011': '-',
  '\u2012': '-',
  '\u2013': '-',
  '\u2014': '-',
  '\u2212': '-',
  '\u2018': "'",
  '\u2019': "'",
  '\u201c': '"',
  '\u201d': '"',
  '\u2026': '...',
  '\u2022': '•',
  '\u25cf': '●',
  '\u25cb': '○',
  '\u25a0': '■',
  '\u25aa': '▪',
  '\u2713': '[v]',
  '\u2714': '[v]',
  '\u2717': '[x]',
  '\u2718': '[x]',
  '\u2610': '[ ]',
  '\u2611': '[v]',
  '\u2612': '[x]',
  '\u2192': '->',
  '\u2190': '<-',
  '\u2194': '<->',
  '\u21d2': '=>',
  '\u21d4': '<=>',
  '\u2264': '<=',
  '\u2265': '>=',
  '\u2260': '!=',
  '\u2248': '~=',
  '\u221e': 'inf',
  '\u2211': 'SUM',
  '\u222b': 'INT',
  '\u221a': 'sqrt',
  '\u00d7': 'x',
  '\u00f7': '/',
  '\u00b1': '+/-',
  '\u00b0': ' deg',
  '\u20ac': 'EUR',
  '\u00a3': 'GBP',
  '\u00a5': 'JPY',
  '\u20b9': 'INR',
};

const SUPERSCRIPT_CHAR_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
};

const SUBSCRIPT_CHAR_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
};

// Cached raw TrueType font bytes across renders to avoid repeated disk I/O
const fontFileBytesCache = new Map<string, Uint8Array | null>();

function readCachedFontBytes(candidatePaths: string[]): { name: string; bytes: Uint8Array } | null {
  for (const p of candidatePaths) {
    if (!p) continue;
    let cached = fontFileBytesCache.get(p);
    if (cached === undefined) {
      try {
        if (fs.existsSync(p) && fs.statSync(p).isFile()) {
          cached = new Uint8Array(fs.readFileSync(p));
        } else {
          cached = null;
        }
      } catch {
        cached = null;
      }
      fontFileBytesCache.set(p, cached);
    }
    if (cached && cached.byteLength > 1024) {
      return { name: path.basename(p), bytes: cached };
    }
  }
  return null;
}

function getFontSearchDirs(): string[] {
  const dirs = new Set<string>();
  const cwd = process.cwd();
  dirs.add(path.join(cwd, 'server', 'assets', 'fonts'));
  dirs.add(path.join(cwd, 'assets', 'fonts'));
  if (typeof __dirname === 'string' && __dirname) {
    dirs.add(path.join(__dirname, 'assets', 'fonts'));
    dirs.add(path.join(__dirname, 'server', 'assets', 'fonts'));
  }
  dirs.add('/usr/share/fonts/truetype/dejavu');
  dirs.add('/usr/share/fonts/truetype/liberation');
  dirs.add('/usr/share/fonts/truetype/noto');
  dirs.add('/usr/share/fonts/TTF');
  dirs.add('/system/fonts'); // Android ARM64 native system fonts
  return Array.from(dirs);
}

function candidatesFor(fileNames: string[]): string[] {
  const dirs = getFontSearchDirs();
  const out: string[] = [];
  for (const dir of dirs) {
    for (const file of fileNames) {
      out.push(path.join(dir, file));
    }
  }
  return out;
}

async function loadFontBundle(
  pdfDoc: PDFDocument,
  warnings: string[]
): Promise<FontBundle> {
  const embeddedNames: string[] = [];
  try {
    pdfDoc.registerFontkit(fontkit);

    const sansRegSrc = readCachedFontBytes(
      candidatesFor(['DejaVuSans.ttf', 'NotoSans-Regular.ttf', 'Roboto-Regular.ttf', 'LiberationSans-Regular.ttf', 'DroidSans.ttf'])
    );
    if (sansRegSrc) {
      const sansBoldSrc = readCachedFontBytes(
        candidatesFor(['DejaVuSans-Bold.ttf', 'NotoSans-Bold.ttf', 'Roboto-Bold.ttf', 'LiberationSans-Bold.ttf', 'DroidSans-Bold.ttf'])
      );
      const sansItalicSrc = readCachedFontBytes(
        candidatesFor(['DejaVuSans-Oblique.ttf', 'LiberationSans-Italic.ttf', 'NotoSans-Italic.ttf', 'Roboto-Italic.ttf'])
      );
      const sansBoldItalicSrc = readCachedFontBytes(
        candidatesFor(['DejaVuSans-BoldOblique.ttf', 'LiberationSans-BoldItalic.ttf', 'NotoSans-BoldItalic.ttf', 'Roboto-BoldItalic.ttf'])
      );
      const serifRegSrc = readCachedFontBytes(
        candidatesFor(['DejaVuSerif.ttf', 'LiberationSerif-Regular.ttf', 'NotoSerif-Regular.ttf', 'DroidSerif-Regular.ttf'])
      );
      const serifBoldSrc = readCachedFontBytes(
        candidatesFor(['DejaVuSerif-Bold.ttf', 'LiberationSerif-Bold.ttf', 'NotoSerif-Bold.ttf', 'DroidSerif-Bold.ttf'])
      );
      const serifItalicSrc = readCachedFontBytes(
        candidatesFor(['DejaVuSerif-Italic.ttf', 'LiberationSerif-Italic.ttf', 'NotoSerif-Italic.ttf', 'DroidSerif-Italic.ttf'])
      );
      const serifBoldItalicSrc = readCachedFontBytes(
        candidatesFor(['DejaVuSerif-BoldItalic.ttf', 'LiberationSerif-BoldItalic.ttf', 'NotoSerif-BoldItalic.ttf', 'DroidSerif-BoldItalic.ttf'])
      );
      const monoRegSrc = readCachedFontBytes(
        candidatesFor(['DejaVuSansMono.ttf', 'LiberationMono-Regular.ttf', 'DroidSansMono.ttf', 'CutiveMono.ttf'])
      );
      const monoBoldSrc = readCachedFontBytes(
        candidatesFor(['DejaVuSansMono-Bold.ttf', 'LiberationMono-Bold.ttf'])
      );

      const embeddedByName = new Map<string, PDFFont>();
      const embedOnce = async (src: { name: string; bytes: Uint8Array }): Promise<PDFFont> => {
        const hit = embeddedByName.get(src.name);
        if (hit) return hit;
        const font = await pdfDoc.embedFont(src.bytes, { subset: true });
        embeddedByName.set(src.name, font);
        embeddedNames.push(src.name);
        return font;
      };

      const sansRegular = await embedOnce(sansRegSrc);
      const sansBold = sansBoldSrc ? await embedOnce(sansBoldSrc) : sansRegular;
      const sansItalic = sansItalicSrc ? await embedOnce(sansItalicSrc) : sansRegular;
      const sansBoldItalic = sansBoldItalicSrc
        ? await embedOnce(sansBoldItalicSrc)
        : sansBold;

      const serifRegular = serifRegSrc ? await embedOnce(serifRegSrc) : sansRegular;
      const serifBold = serifBoldSrc ? await embedOnce(serifBoldSrc) : serifRegular;
      const serifItalic = serifItalicSrc ? await embedOnce(serifItalicSrc) : sansItalic;
      const serifBoldItalic = serifBoldItalicSrc
        ? await embedOnce(serifBoldItalicSrc)
        : serifBold;

      const monoRegular = monoRegSrc ? await embedOnce(monoRegSrc) : sansRegular;
      const monoBold = monoBoldSrc ? await embedOnce(monoBoldSrc) : monoRegular;

      return {
        mode: 'unicode-ttf',
        embeddedNames,
        sans: {
          regular: sansRegular,
          bold: sansBold,
          italic: sansItalic,
          boldItalic: sansBoldItalic,
        },
        serif: {
          regular: serifRegular,
          bold: serifBold,
          italic: serifItalic,
          boldItalic: serifBoldItalic,
        },
        mono: {
          regular: monoRegular,
          bold: monoBold,
        },
        symbolFallback: sansRegular,
      };
    }
  } catch (err) {
    warnings.push(
      `Font Unicode TTF gagal dimuat (${err instanceof Error ? err.message : 'error'}), menggunakan font standar WinAnsi.`
    );
  }

  warnings.push(
    'Font Unicode TTF tidak ditemukan; karakter simbol/matematika non-ASCII akan dikonversi ke fallback ASCII.'
  );
  const hReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const hBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const hItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
  const hBoldItalic = await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique);
  const tReg = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const tBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const tItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const tBoldItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic);
  const cReg = await pdfDoc.embedFont(StandardFonts.Courier);
  const cBold = await pdfDoc.embedFont(StandardFonts.CourierBold);

  return {
    mode: 'standard-winansi',
    embeddedNames: ['Helvetica', 'TimesRoman', 'Courier'],
    sans: { regular: hReg, bold: hBold, italic: hItalic, boldItalic: hBoldItalic },
    serif: { regular: tReg, bold: tBold, italic: tItalic, boldItalic: tBoldItalic },
    mono: { regular: cReg, bold: cBold },
    symbolFallback: hReg,
  };
}

const fontCanEncodeCache = new WeakMap<PDFFont, Map<string, boolean>>();
const fontCharSetCache = new WeakMap<PDFFont, Set<number> | null>();

function getFontCharSet(font: PDFFont): Set<number> | null {
  let cached = fontCharSetCache.get(font);
  if (cached !== undefined) return cached;
  try {
    const anyFont = font as unknown as {
      embedder?: { font?: { hasGlyphForCodePoint?: (cp: number) => boolean; characterSet?: number[] } };
    };
    const rawSet = anyFont.embedder?.font?.characterSet;
    if (Array.isArray(rawSet) && rawSet.length > 0) {
      cached = new Set<number>(rawSet);
      fontCharSetCache.set(font, cached);
      return cached;
    }
  } catch {
    // Ignore internal access error
  }
  fontCharSetCache.set(font, null);
  return null;
}

function canFontRenderChar(font: PDFFont, ch: string): boolean {
  let cache = fontCanEncodeCache.get(font);
  if (!cache) {
    cache = new Map<string, boolean>();
    fontCanEncodeCache.set(font, cache);
  }
  const hit = cache.get(ch);
  if (hit !== undefined) return hit;

  let ok = false;
  const cp = ch.codePointAt(0) ?? 0;
  if (cp === 0x200b || cp === 0x200c || cp === 0x200d || cp === 0xfeff || cp === 0x2060) {
    cache.set(ch, false);
    return false;
  }

  const charSet = getFontCharSet(font);
  if (charSet) {
    // TrueType font embedded via fontkit: verify real glyph exists (not .notdef!)
    ok = charSet.has(cp);
  } else {
    try {
      font.encodeText(ch);
      ok = true;
    } catch {
      ok = false;
    }
  }
  cache.set(ch, ok);
  return ok;
}

interface GlyphCounterRef {
  substituted: number;
}

function resolveGlyphRuns(
  raw: string,
  primaryFont: PDFFont,
  fallbackFont: PDFFont,
  glyphCounter: GlyphCounterRef
): Array<{ text: string; font: PDFFont }> {
  if (!raw) return [];
  const segments: Array<{ text: string; font: PDFFont }> = [];
  const push = (text: string, font: PDFFont) => {
    if (!text) return;
    const last = segments[segments.length - 1];
    if (last && last.font === font) {
      last.text += text;
    } else {
      segments.push({ text, font });
    }
  };

  for (const ch of raw) {
    if (ch === '\r') continue;
    if (ch === '\n') {
      push(' ', primaryFont);
      continue;
    }
    if (ch === '\u00a0' || ch === '\u2002' || ch === '\u2003' || ch === '\u2009' || ch === '\u200a') {
      push(' ', primaryFont);
      continue;
    }
    if (ch === '\u200b' || ch === '\u200c' || ch === '\u200d' || ch === '\u2060' || ch === '\ufeff') {
      continue;
    }
    // Map Private-Use Area Wingdings/Symbol characters embedded in text runs (0xF020..0xF0FF)
    const cp = ch.codePointAt(0) ?? 0;
    let effective = ch;
    if (cp >= 0xf020 && cp <= 0xf0ff) {
      const mappedPua = WINGDINGS_SYMBOL_MAP[cp & 0xff];
      if (mappedPua) effective = mappedPua;
    }

    if (canFontRenderChar(primaryFont, effective)) {
      push(effective, primaryFont);
      continue;
    }
    if (fallbackFont !== primaryFont && canFontRenderChar(fallbackFont, effective)) {
      push(effective, fallbackFont);
      continue;
    }

    // Fallback substitution (e.g. color emoji or rare script glyph)
    glyphCounter.substituted += 1;
    const mapped = CHAR_FALLBACK_MAP[effective];
    if (mapped !== undefined) {
      for (const mc of mapped) {
        if (canFontRenderChar(primaryFont, mc)) push(mc, primaryFont);
        else if (canFontRenderChar(fallbackFont, mc)) push(mc, fallbackFont);
      }
      continue;
    }
    const asciiNorm = effective.normalize('NFKD').replace(/[^\x20-\x7e]/g, '');
    if (asciiNorm) {
      push(asciiNorm, primaryFont);
    }
    // Ignore pure variation selectors / skin tone modifiers / unsupported color emoji cleanly without broken boxes
  }
  return segments;
}

function safeMeasureText(font: PDFFont, text: string, sizePt: number): number {
  if (!text) return 0;
  try {
    return font.widthOfTextAtSize(text, sizePt);
  } catch {
    return text.length * sizePt * 0.5;
  }
}

function localNameOf(node: Node | null | undefined): string {
  if (!node) return '';
  const el = node as Element;
  if (typeof el.localName === 'string' && el.localName) return el.localName;
  const raw = node.nodeName || '';
  const idx = raw.indexOf(':');
  return idx >= 0 ? raw.slice(idx + 1) : raw;
}

function getAttr(el: Element | null | undefined, localAttr: string): string | null {
  if (!el || !el.attributes) return null;
  for (let i = 0; i < el.attributes.length; i += 1) {
    const attr = el.attributes[i];
    const name = attr.localName || attr.name.split(':').pop() || attr.name;
    if (name === localAttr) {
      return attr.value;
    }
  }
  return null;
}

function childElements(parent: Node | null | undefined, targetLocalName?: string): Element[] {
  if (!parent || !parent.childNodes) return [];
  const res: Element[] = [];
  for (let i = 0; i < parent.childNodes.length; i += 1) {
    const child = parent.childNodes[i];
    if (child.nodeType !== 1) continue;
    if (!targetLocalName || localNameOf(child) === targetLocalName) {
      res.push(child as Element);
    }
  }
  return res;
}

function firstChildElement(parent: Node | null | undefined, targetLocalName: string): Element | null {
  if (!parent || !parent.childNodes) return null;
  for (let i = 0; i < parent.childNodes.length; i += 1) {
    const child = parent.childNodes[i];
    if (child.nodeType === 1 && localNameOf(child) === targetLocalName) {
      return child as Element;
    }
  }
  return null;
}

function findDescendants(root: Node | null | undefined, targetLocalName: string): Element[] {
  if (!root) return [];
  const out: Element[] = [];
  const stack: Node[] = [root];
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.nodeType === 1 && node !== root && localNameOf(node) === targetLocalName) {
      out.push(node as Element);
    }
    if (node.childNodes) {
      for (let i = node.childNodes.length - 1; i >= 0; i -= 1) {
        stack.push(node.childNodes[i]);
      }
    }
  }
  return out;
}

function parseHexRgb(raw: string | null | undefined): RGB | null {
  if (!raw) return null;
  const clean = raw.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

function applyThemeTintShade(
  base: RGB,
  tintHex: string | null | undefined,
  shadeHex: string | null | undefined
): RGB {
  let { red: r, green: g, blue: b } = base;
  if (tintHex && /^[0-9a-fA-F]{2}$/.test(tintHex.trim())) {
    const t = parseInt(tintHex.trim(), 16) / 255;
    r = r * t + (1 - t);
    g = g * t + (1 - t);
    b = b * t + (1 - t);
  }
  if (shadeHex && /^[0-9a-fA-F]{2}$/.test(shadeHex.trim())) {
    const s = parseInt(shadeHex.trim(), 16) / 255;
    r = r * s;
    g = g * s;
    b = b * s;
  }
  return rgb(
    Math.max(0, Math.min(1, r)),
    Math.max(0, Math.min(1, g)),
    Math.max(0, Math.min(1, b))
  );
}

const THEME_COLOR_ALIASES: Record<string, string> = {
  dark1: 'dk1',
  light1: 'lt1',
  dark2: 'dk2',
  light2: 'lt2',
  text1: 'dk1',
  background1: 'lt1',
  text2: 'dk2',
  background2: 'lt2',
  hyperlink: 'hlink',
  followedhyperlink: 'folHlink',
};

function resolveElementColor(
  el: Element | null | undefined,
  theme: ThemeColors,
  valAttr = 'val',
  themeAttr = 'themeColor',
  tintAttr = 'themeTint',
  shadeAttr = 'themeShade'
): RGB | null {
  if (!el) return null;
  const rawVal = getAttr(el, valAttr);
  if (rawVal && rawVal.toLowerCase() !== 'auto' && rawVal.toLowerCase() !== 'none') {
    const direct = parseHexRgb(rawVal);
    if (direct) return direct;
  }
  const tcRaw = getAttr(el, themeAttr);
  if (tcRaw) {
    const norm = THEME_COLOR_ALIASES[tcRaw.toLowerCase()] ?? tcRaw.toLowerCase();
    const base = theme.colors.get(norm);
    if (base) {
      return applyThemeTintShade(base, getAttr(el, tintAttr), getAttr(el, shadeAttr));
    }
  }
  return null;
}

function parseThemeXml(xmlText: string | null): ThemeColors {
  const colors = new Map<string, RGB>([
    ['dk1', rgb(0, 0, 0)],
    ['lt1', rgb(1, 1, 1)],
    ['dk2', rgb(0.27, 0.33, 0.42)],
    ['lt2', rgb(0.91, 0.91, 0.91)],
    ['accent1', rgb(0.27, 0.45, 0.77)],
    ['accent2', rgb(0.93, 0.49, 0.19)],
    ['accent3', rgb(0.65, 0.65, 0.65)],
    ['accent4', rgb(1, 0.75, 0)],
    ['accent5', rgb(0.36, 0.61, 0.84)],
    ['accent6', rgb(0.44, 0.68, 0.28)],
    ['hlink', rgb(0.02, 0.39, 0.76)],
    ['folhlink', rgb(0.58, 0.31, 0.45)],
  ]);
  const res: ThemeColors = { colors };
  if (!xmlText) return res;
  try {
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    const clrScheme = findDescendants(doc.documentElement, 'clrScheme')[0];
    if (clrScheme) {
      for (const child of childElements(clrScheme)) {
        const key = localNameOf(child).toLowerCase();
        const srgb = firstChildElement(child, 'srgbClr');
        const sys = firstChildElement(child, 'sysClr');
        const hex = getAttr(srgb, 'val') || getAttr(sys, 'lastClr');
        const parsed = parseHexRgb(hex);
        if (parsed) colors.set(key, parsed);
      }
    }
    const fontScheme = findDescendants(doc.documentElement, 'fontScheme')[0];
    if (fontScheme) {
      const majorLatin = firstChildElement(firstChildElement(fontScheme, 'majorFont'), 'latin');
      const minorLatin = firstChildElement(firstChildElement(fontScheme, 'minorFont'), 'latin');
      res.majorFont = getAttr(majorLatin, 'typeface') ?? undefined;
      res.minorFont = getAttr(minorLatin, 'typeface') ?? undefined;
    }
  } catch {
    // Keep clean Office theme defaults
  }
  return res;
}

function classifyFontFamily(fontNameRaw: string | null | undefined): FontFamilyKind | undefined {
  if (!fontNameRaw) return undefined;
  const f = fontNameRaw.trim().toLowerCase();
  if (!f) return undefined;
  if (
    f.includes('courier') ||
    f.includes('consolas') ||
    f.includes('mono') ||
    f.includes('menlo') ||
    f.includes('monaco') ||
    f.includes('lucida console') ||
    f.includes('fira code') ||
    f.includes('source code') ||
    f.includes('jetbrains')
  ) {
    return 'mono';
  }
  if (
    f.includes('times') ||
    f.includes('serif') ||
    f.includes('georgia') ||
    f.includes('cambria') ||
    f.includes('garamond') ||
    f.includes('palatino') ||
    f.includes('book antiqua') ||
    f.includes('century') ||
    f.includes('constantia') ||
    f.includes('baskerville') ||
    f.includes('calisto') ||
    f.includes('charter') ||
    f.includes('rockwell')
  ) {
    if (!f.includes('sans')) return 'serif';
  }
  if (
    f.includes('calibri') ||
    f.includes('arial') ||
    f.includes('helvetica') ||
    f.includes('segoe') ||
    f.includes('roboto') ||
    f.includes('aptos') ||
    f.includes('verdana') ||
    f.includes('tahoma') ||
    f.includes('trebuchet') ||
    f.includes('sans') ||
    f.includes('inter') ||
    f.includes('lato') ||
    f.includes('montserrat') ||
    f.includes('poppins')
  ) {
    return 'sans';
  }
  return undefined;
}

function parseHighlightRgb(val: string | null | undefined): RGB | null {
  if (!val) return null;
  switch (val.trim().toLowerCase()) {
    case 'yellow':
      return rgb(1, 0.96, 0.45);
    case 'green':
      return rgb(0.55, 0.97, 0.6);
    case 'cyan':
      return rgb(0.55, 0.96, 1);
    case 'magenta':
      return rgb(0.98, 0.62, 0.95);
    case 'blue':
      return rgb(0.62, 0.81, 1);
    case 'red':
      return rgb(1, 0.62, 0.62);
    case 'darkblue':
      return rgb(0.12, 0.25, 0.56);
    case 'darkcyan':
      return rgb(0.12, 0.5, 0.56);
    case 'darkgreen':
      return rgb(0.12, 0.48, 0.2);
    case 'darkmagenta':
      return rgb(0.5, 0.12, 0.5);
    case 'darkred':
      return rgb(0.56, 0.12, 0.12);
    case 'darkyellow':
      return rgb(0.56, 0.5, 0.08);
    case 'darkgray':
      return rgb(0.55, 0.55, 0.58);
    case 'lightgray':
      return rgb(0.86, 0.86, 0.88);
    case 'black':
      return rgb(0.08, 0.08, 0.1);
    case 'white':
      return rgb(1, 1, 1);
    default:
      return null;
  }
}

function parseBoolWordVal(el: Element | null): boolean | undefined {
  if (!el) return undefined;
  const val = getAttr(el, 'val');
  if (val === null || val === '') return true;
  const lower = val.toLowerCase();
  if (lower === '0' || lower === 'false' || lower === 'off' || lower === 'none') return false;
  return true;
}

function parseSingleBorder(
  el: Element | null | undefined,
  theme: ThemeColors
): BorderSideStyle | null {
  if (!el) return null;
  const val = (getAttr(el, 'val') || '').toLowerCase();
  if (!val) return null;
  if (val === 'none' || val === 'nil') {
    return { ...NONE_BORDER };
  }
  const color =
    resolveElementColor(el, theme, 'color', 'themeColor', 'themeTint', 'themeShade') ??
    rgb(0.35, 0.37, 0.42);
  const szEighths = Number(getAttr(el, 'sz'));
  const widthPt =
    Number.isFinite(szEighths) && szEighths > 0
      ? Math.max(0.35, Math.min(4.0, szEighths / 8))
      : 0.6;
  let style: BorderSideStyle['style'] = 'single';
  if (val === 'double' || val === 'triple') style = 'double';
  else if (val.includes('dot')) style = 'dotted';
  else if (val.includes('dash')) style = 'dashed';
  return { visible: true, color, widthPt, style };
}

function parseRPr(rPrEl: Element | null, theme: ThemeColors): Partial<ResolvedRunStyle> {
  if (!rPrEl) return {};
  const out: Partial<ResolvedRunStyle> = {};

  const bEl = firstChildElement(rPrEl, 'b');
  if (bEl) out.bold = parseBoolWordVal(bEl);

  const iEl = firstChildElement(rPrEl, 'i');
  if (iEl) out.italic = parseBoolWordVal(iEl);

  const uEl = firstChildElement(rPrEl, 'u');
  if (uEl) {
    const val = (getAttr(uEl, 'val') || 'single').toLowerCase();
    out.underline = val !== 'none' && val !== 'false' && val !== '0';
    out.underlineDouble = val === 'double';
    const uc = resolveElementColor(uEl, theme, 'color', 'themeColor', 'themeTint', 'themeShade');
    if (uc) out.underlineColor = uc;
  }

  const strikeEl = firstChildElement(rPrEl, 'strike');
  if (strikeEl) out.strike = parseBoolWordVal(strikeEl);

  const dstrikeEl = firstChildElement(rPrEl, 'dstrike');
  if (dstrikeEl) {
    const ds = parseBoolWordVal(dstrikeEl);
    out.doubleStrike = ds;
    if (ds) out.strike = true;
  }

  const capsEl = firstChildElement(rPrEl, 'caps');
  if (capsEl) out.caps = parseBoolWordVal(capsEl);

  const smallCapsEl = firstChildElement(rPrEl, 'smallCaps');
  if (smallCapsEl) out.smallCaps = parseBoolWordVal(smallCapsEl);

  const vertAlignEl = firstChildElement(rPrEl, 'vertAlign');
  if (vertAlignEl) {
    const va = (getAttr(vertAlignEl, 'val') || '').toLowerCase();
    if (va === 'superscript') out.vertAlign = 'superscript';
    else if (va === 'subscript') out.vertAlign = 'subscript';
    else out.vertAlign = 'baseline';
  }

  const rFontsEl = firstChildElement(rPrEl, 'rFonts');
  if (rFontsEl) {
    const directName =
      getAttr(rFontsEl, 'ascii') ||
      getAttr(rFontsEl, 'hAnsi') ||
      getAttr(rFontsEl, 'cs') ||
      '';
    const asciiTheme = (getAttr(rFontsEl, 'asciiTheme') || '').toLowerCase();
    const resolvedName =
      directName ||
      (asciiTheme.startsWith('major') ? theme.majorFont : asciiTheme.startsWith('minor') ? theme.minorFont : '');
    const fam = classifyFontFamily(resolvedName);
    if (fam) out.family = fam;
  }

  const szEl = firstChildElement(rPrEl, 'sz');
  if (szEl) {
    const halfPts = Number(getAttr(szEl, 'val'));
    if (Number.isFinite(halfPts) && halfPts >= 4 && halfPts <= 400) {
      out.fontSizePt = halfPts / 2;
    }
  }

  const colorEl = firstChildElement(rPrEl, 'color');
  if (colorEl) {
    const c = resolveElementColor(colorEl, theme);
    if (c) out.color = c;
  }

  const highlightEl = firstChildElement(rPrEl, 'highlight');
  if (highlightEl) {
    const h = parseHighlightRgb(getAttr(highlightEl, 'val'));
    if (h) out.highlightColor = h;
  }

  const shdEl = firstChildElement(rPrEl, 'shd');
  if (shdEl && !out.highlightColor) {
    const shdVal = (getAttr(shdEl, 'val') || '').toLowerCase();
    if (shdVal !== 'nil') {
      const fill = resolveElementColor(
        shdEl,
        theme,
        'fill',
        'themeFill',
        'themeFillTint',
        'themeFillShade'
      );
      if (fill) out.highlightColor = fill;
    }
  }

  return out;
}

function parsePPr(
  pPrEl: Element | null,
  theme: ThemeColors
): Partial<ResolvedParagraphStyle> & {
  pStyleId?: string;
  rPrPatch?: Partial<ResolvedRunStyle>;
  sectPrEl?: Element | null;
} {
  if (!pPrEl) return {};
  const out: Partial<ResolvedParagraphStyle> & {
    pStyleId?: string;
    rPrPatch?: Partial<ResolvedRunStyle>;
    sectPrEl?: Element | null;
  } = {};

  const pStyleEl = firstChildElement(pPrEl, 'pStyle');
  if (pStyleEl) {
    const val = getAttr(pStyleEl, 'val');
    if (val) out.pStyleId = val;
  }

  const jcEl = firstChildElement(pPrEl, 'jc');
  if (jcEl) {
    const val = (getAttr(jcEl, 'val') || '').toLowerCase();
    if (val === 'center') out.align = 'center';
    else if (val === 'right' || val === 'end') out.align = 'right';
    else if (val === 'both' || val === 'distribute') out.align = 'justify';
    else if (val === 'left' || val === 'start') out.align = 'left';
  }

  const spacingEl = firstChildElement(pPrEl, 'spacing');
  if (spacingEl) {
    const before = Number(getAttr(spacingEl, 'before'));
    if (Number.isFinite(before) && before >= 0) out.spaceBeforePt = before * TWIPS_TO_PT;
    const after = Number(getAttr(spacingEl, 'after'));
    if (Number.isFinite(after) && after >= 0) out.spaceAfterPt = after * TWIPS_TO_PT;
    const line = Number(getAttr(spacingEl, 'line'));
    const lineRule = (getAttr(spacingEl, 'lineRule') || 'auto').toLowerCase();
    if (Number.isFinite(line) && line > 0) {
      if (lineRule === 'exact') {
        out.lineRule = 'exact';
        out.exactLinePt = Math.max(7, line * TWIPS_TO_PT);
      } else if (lineRule === 'atleast') {
        out.lineRule = 'atLeast';
        out.exactLinePt = Math.max(7, line * TWIPS_TO_PT);
      } else {
        out.lineRule = 'auto';
        out.exactLinePt = null;
        out.lineHeightMultiplier = Math.max(0.95, Math.min(3.0, (line / 240) * 1.15));
      }
    }
  }

  const indEl = firstChildElement(pPrEl, 'ind');
  if (indEl) {
    const leftRaw = getAttr(indEl, 'left') ?? getAttr(indEl, 'start');
    if (leftRaw !== null) {
      const left = Number(leftRaw);
      if (Number.isFinite(left) && left >= 0) out.indentLeftPt = left * TWIPS_TO_PT;
    }
    const rightRaw = getAttr(indEl, 'right') ?? getAttr(indEl, 'end');
    if (rightRaw !== null) {
      const right = Number(rightRaw);
      if (Number.isFinite(right) && right >= 0) out.indentRightPt = right * TWIPS_TO_PT;
    }
    const firstLine = Number(getAttr(indEl, 'firstLine'));
    const hanging = Number(getAttr(indEl, 'hanging'));
    if (Number.isFinite(firstLine) && firstLine > 0) {
      out.firstLineIndentPt = firstLine * TWIPS_TO_PT;
    } else if (Number.isFinite(hanging) && hanging > 0) {
      out.firstLineIndentPt = -(hanging * TWIPS_TO_PT);
    }
  }

  const pageBreakBeforeEl = firstChildElement(pPrEl, 'pageBreakBefore');
  if (pageBreakBeforeEl) out.pageBreakBefore = parseBoolWordVal(pageBreakBeforeEl) !== false;

  const keepNextEl = firstChildElement(pPrEl, 'keepNext');
  if (keepNextEl) out.keepNext = parseBoolWordVal(keepNextEl) !== false;

  const keepLinesEl = firstChildElement(pPrEl, 'keepLines');
  if (keepLinesEl) out.keepLines = parseBoolWordVal(keepLinesEl) !== false;

  const pBdrEl = firstChildElement(pPrEl, 'pBdr');
  if (pBdrEl) {
    const top = parseSingleBorder(firstChildElement(pBdrEl, 'top'), theme);
    const bottom = parseSingleBorder(firstChildElement(pBdrEl, 'bottom'), theme);
    const left = parseSingleBorder(firstChildElement(pBdrEl, 'left'), theme);
    const right = parseSingleBorder(firstChildElement(pBdrEl, 'right'), theme);
    out.borders = {
      top: top?.visible ? top : null,
      bottom: bottom?.visible ? bottom : null,
      left: left?.visible ? left : null,
      right: right?.visible ? right : null,
    };
  }

  const shdEl = firstChildElement(pPrEl, 'shd');
  if (shdEl) {
    const shdVal = (getAttr(shdEl, 'val') || '').toLowerCase();
    if (shdVal !== 'nil') {
      const fill = resolveElementColor(
        shdEl,
        theme,
        'fill',
        'themeFill',
        'themeFillTint',
        'themeFillShade'
      );
      if (fill) out.shadingColor = fill;
    }
  }

  const tabsEl = firstChildElement(pPrEl, 'tabs');
  if (tabsEl) {
    const tabs: TabStopDef[] = [];
    for (const tabEl of childElements(tabsEl, 'tab')) {
      const posTw = Number(getAttr(tabEl, 'pos'));
      if (!Number.isFinite(posTw) || posTw < 0) continue;
      const valRaw = (getAttr(tabEl, 'val') || 'left').toLowerCase();
      const val: TabStopDef['val'] =
        valRaw === 'center'
          ? 'center'
          : valRaw === 'right' || valRaw === 'end'
            ? 'right'
            : valRaw === 'decimal'
              ? 'decimal'
              : valRaw === 'clear'
                ? 'clear'
                : 'left';
      const leaderRaw = (getAttr(tabEl, 'leader') || 'none').toLowerCase();
      const leader: TabStopDef['leader'] =
        leaderRaw === 'dot'
          ? 'dot'
          : leaderRaw === 'hyphen'
            ? 'hyphen'
            : leaderRaw === 'underscore' || leaderRaw === 'heavy'
              ? 'underscore'
              : 'none';
      tabs.push({ posPt: posTw * TWIPS_TO_PT, val, leader });
    }
    if (tabs.length > 0) {
      tabs.sort((a, b) => a.posPt - b.posPt);
      out.tabs = tabs;
    }
  }

  const numPrEl = firstChildElement(pPrEl, 'numPr');
  if (numPrEl) {
    const numIdEl = firstChildElement(numPrEl, 'numId');
    const ilvlEl = firstChildElement(numPrEl, 'ilvl');
    const numId = getAttr(numIdEl, 'val');
    if (numId && numId !== '0') {
      out.numId = numId;
      const lvl = Number(getAttr(ilvlEl, 'val'));
      out.ilvl = Number.isFinite(lvl) && lvl >= 0 ? lvl : 0;
    }
  }

  const rPrEl = firstChildElement(pPrEl, 'rPr');
  if (rPrEl) {
    out.rPrPatch = parseRPr(rPrEl, theme);
  }

  const sectPrEl = firstChildElement(pPrEl, 'sectPr');
  if (sectPrEl) {
    out.sectPrEl = sectPrEl;
  }

  return out;
}

function parseCellMargins(
  marEl: Element | null | undefined,
  fallback = { top: 4, bottom: 4, left: 5.4, right: 5.4 }
): { top: number; bottom: number; left: number; right: number } {
  if (!marEl) return { ...fallback };
  const read = (names: string[], def: number) => {
    for (const n of names) {
      const el = firstChildElement(marEl, n);
      if (el) {
        const val = Number(getAttr(el, 'w'));
        if (Number.isFinite(val) && val >= 0) return Math.min(24, val * TWIPS_TO_PT);
      }
    }
    return def;
  };
  return {
    top: read(['top'], fallback.top),
    bottom: read(['bottom'], fallback.bottom),
    left: read(['left', 'start'], fallback.left),
    right: read(['right', 'end'], fallback.right),
  };
}

function parseTableBordersSet(
  bordersEl: Element | null | undefined,
  theme: ThemeColors
): Partial<FourSideBorders> & { insideH?: BorderSideStyle; insideV?: BorderSideStyle } {
  if (!bordersEl) return {};
  const out: Partial<FourSideBorders> & { insideH?: BorderSideStyle; insideV?: BorderSideStyle } = {};
  const t = parseSingleBorder(firstChildElement(bordersEl, 'top'), theme);
  const b = parseSingleBorder(firstChildElement(bordersEl, 'bottom'), theme);
  const l = parseSingleBorder(
    firstChildElement(bordersEl, 'left') || firstChildElement(bordersEl, 'start'),
    theme
  );
  const r = parseSingleBorder(
    firstChildElement(bordersEl, 'right') || firstChildElement(bordersEl, 'end'),
    theme
  );
  const ih = parseSingleBorder(firstChildElement(bordersEl, 'insideH'), theme);
  const iv = parseSingleBorder(firstChildElement(bordersEl, 'insideV'), theme);
  if (t) out.top = t;
  if (b) out.bottom = b;
  if (l) out.left = l;
  if (r) out.right = r;
  if (ih) out.insideH = ih;
  if (iv) out.insideV = iv;
  return out;
}

function parseStylesXml(xmlText: string | null, theme: ThemeColors): StylesRegistry {
  const defaultFamily = classifyFontFamily(theme.minorFont) ?? 'sans';
  const registry: StylesRegistry = {
    defaultPara: {
      align: 'left',
      spaceBeforePt: 0,
      spaceAfterPt: 6,
      lineHeightMultiplier: 1.24,
      exactLinePt: null,
      lineRule: 'auto',
      indentLeftPt: 0,
      indentRightPt: 0,
      firstLineIndentPt: 0,
      pageBreakBefore: false,
      keepNext: false,
      keepLines: false,
      borders: { top: null, bottom: null, left: null, right: null },
      shadingColor: null,
      tabs: [],
      numId: null,
      ilvl: 0,
    },
    defaultRun: {
      bold: false,
      italic: false,
      underline: false,
      underlineDouble: false,
      underlineColor: null,
      strike: false,
      doubleStrike: false,
      family: defaultFamily,
      fontSizePt: 11,
      color: DEFAULT_COLOR,
      highlightColor: null,
      vertAlign: 'baseline',
      caps: false,
      smallCaps: false,
    },
    stylesById: new Map(),
  };

  if (!xmlText) return registry;
  try {
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    const docDefaults = firstChildElement(doc.documentElement, 'docDefaults');
    if (docDefaults) {
      const rPrDefault = firstChildElement(firstChildElement(docDefaults, 'rPrDefault'), 'rPr');
      if (rPrDefault) Object.assign(registry.defaultRun, parseRPr(rPrDefault, theme));
      const pPrDefault = firstChildElement(firstChildElement(docDefaults, 'pPrDefault'), 'pPr');
      if (pPrDefault) {
        const parsed = parsePPr(pPrDefault, theme);
        delete parsed.pStyleId;
        delete parsed.rPrPatch;
        delete parsed.sectPrEl;
        Object.assign(registry.defaultPara, parsed);
      }
    }

    for (const styleEl of childElements(doc.documentElement, 'style')) {
      const styleId = getAttr(styleEl, 'styleId');
      if (!styleId) continue;
      const type = getAttr(styleEl, 'type') || 'paragraph';
      const basedOn = getAttr(firstChildElement(styleEl, 'basedOn'), 'val') ?? undefined;
      const pPr = parsePPr(firstChildElement(styleEl, 'pPr'), theme);
      const rPr = {
        ...(pPr.rPrPatch ?? {}),
        ...parseRPr(firstChildElement(styleEl, 'rPr'), theme),
      };
      delete pPr.pStyleId;
      delete pPr.rPrPatch;
      delete pPr.sectPrEl;

      let tblStyle: TableStyleDef | undefined;
      if (type === 'table') {
        const tblPr = firstChildElement(styleEl, 'tblPr');
        if (tblPr) {
          const bordersEl = firstChildElement(tblPr, 'tblBorders');
          const shdEl = firstChildElement(tblPr, 'shd');
          const marEl = firstChildElement(tblPr, 'tblCellMar');
          tblStyle = {
            borders: bordersEl ? parseTableBordersSet(bordersEl, theme) : undefined,
            shadingColor: shdEl
              ? resolveElementColor(shdEl, theme, 'fill', 'themeFill', 'themeFillTint', 'themeFillShade')
              : undefined,
            cellMar: marEl ? parseCellMargins(marEl) : undefined,
          };
        }
      }

      registry.stylesById.set(styleId, { basedOn, type, pStyle: pPr, rStyle: rPr, tblStyle });
    }
  } catch {
    // Fallback to clean defaults on malformed styles.xml
  }
  return registry;
}

function buildBuiltinStyleFallback(styleId: string | undefined): {
  p: Partial<ResolvedParagraphStyle>;
  r: Partial<ResolvedRunStyle>;
} {
  if (!styleId) return { p: {}, r: {} };
  const lower = styleId.toLowerCase();
  if (lower === 'title') {
    return {
      p: { spaceBeforePt: 4, spaceAfterPt: 10 },
      r: { bold: true, fontSizePt: 22, color: rgb(0.08, 0.1, 0.16) },
    };
  }
  if (lower === 'subtitle') {
    return {
      p: { spaceAfterPt: 8 },
      r: { italic: true, fontSizePt: 13, color: rgb(0.32, 0.35, 0.42) },
    };
  }
  if (lower === 'heading1' || lower === 'h1') {
    return {
      p: { spaceBeforePt: 14, spaceAfterPt: 6, keepNext: true },
      r: { bold: true, fontSizePt: 16, color: rgb(0.09, 0.18, 0.36) },
    };
  }
  if (lower === 'heading2' || lower === 'h2') {
    return {
      p: { spaceBeforePt: 11, spaceAfterPt: 4, keepNext: true },
      r: { bold: true, fontSizePt: 13.5, color: rgb(0.12, 0.22, 0.4) },
    };
  }
  if (lower === 'heading3' || lower === 'h3') {
    return {
      p: { spaceBeforePt: 8, spaceAfterPt: 3, keepNext: true },
      r: { bold: true, fontSizePt: 12, color: rgb(0.16, 0.26, 0.42) },
    };
  }
  if (lower.startsWith('heading') || /^h[4-6]$/.test(lower)) {
    return {
      p: { spaceBeforePt: 6, spaceAfterPt: 3, keepNext: true },
      r: { bold: true, fontSizePt: 11.2 },
    };
  }
  if (lower === 'quote' || lower === 'intensequote') {
    return {
      p: {
        indentLeftPt: 18,
        indentRightPt: 18,
        spaceBeforePt: 6,
        spaceAfterPt: 6,
        borders: {
          top: null,
          bottom: null,
          left: { visible: true, color: rgb(0.3, 0.45, 0.72), widthPt: 2, style: 'single' },
          right: null,
        },
      },
      r: { italic: true, color: rgb(0.28, 0.32, 0.38) },
    };
  }
  if (lower === 'caption') {
    return {
      p: { spaceBeforePt: 2, spaceAfterPt: 6 },
      r: { italic: true, fontSizePt: 9.5, color: rgb(0.35, 0.38, 0.44) },
    };
  }
  return { p: {}, r: {} };
}

function mergeTabStops(base: TabStopDef[], patch: TabStopDef[] | undefined): TabStopDef[] {
  if (!patch || patch.length === 0) return base;
  const map = new Map<number, TabStopDef>();
  for (const t of base) map.set(Math.round(t.posPt * 10), t);
  for (const t of patch) {
    const k = Math.round(t.posPt * 10);
    if (t.val === 'clear') map.delete(k);
    else map.set(k, t);
  }
  return Array.from(map.values()).sort((a, b) => a.posPt - b.posPt);
}

function resolveParagraphStyle(
  registry: StylesRegistry,
  pPrRaw: ReturnType<typeof parsePPr>
): ResolvedParagraphStyle {
  const chain: Array<{
    pStyle: Partial<ResolvedParagraphStyle>;
    rStyle: Partial<ResolvedRunStyle>;
  }> = [];
  let cursor = pPrRaw.pStyleId;
  const visited = new Set<string>();
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const found = registry.stylesById.get(cursor);
    if (!found) {
      const builtin = buildBuiltinStyleFallback(cursor);
      chain.unshift({ pStyle: builtin.p, rStyle: builtin.r });
      break;
    }
    chain.unshift({ pStyle: found.pStyle, rStyle: found.rStyle });
    cursor = found.basedOn;
  }

  const runStyle: ResolvedRunStyle = {
    bold: false,
    italic: false,
    underline: false,
    underlineDouble: false,
    underlineColor: null,
    strike: false,
    doubleStrike: false,
    family: 'sans',
    fontSizePt: 11,
    color: DEFAULT_COLOR,
    highlightColor: null,
    vertAlign: 'baseline',
    caps: false,
    smallCaps: false,
    ...registry.defaultRun,
  };
  const paraStyle: ResolvedParagraphStyle = {
    align: 'left',
    spaceBeforePt: 0,
    spaceAfterPt: 6,
    lineHeightMultiplier: 1.24,
    exactLinePt: null,
    lineRule: 'auto',
    indentLeftPt: 0,
    indentRightPt: 0,
    firstLineIndentPt: 0,
    pageBreakBefore: false,
    keepNext: false,
    keepLines: false,
    borders: { top: null, bottom: null, left: null, right: null },
    shadingColor: null,
    tabs: [],
    numId: null,
    ilvl: 0,
    ...registry.defaultPara,
    defaultRun: runStyle,
  };
  paraStyle.borders = { ...(registry.defaultPara.borders ?? paraStyle.borders) };
  paraStyle.tabs = [...(registry.defaultPara.tabs ?? [])];

  const applyParaPatch = (patch: Partial<ResolvedParagraphStyle>) => {
    const { borders, tabs, ...rest } = patch;
    Object.assign(paraStyle, rest);
    if (borders) {
      paraStyle.borders = {
        top: borders.top !== undefined ? borders.top : paraStyle.borders.top,
        bottom: borders.bottom !== undefined ? borders.bottom : paraStyle.borders.bottom,
        left: borders.left !== undefined ? borders.left : paraStyle.borders.left,
        right: borders.right !== undefined ? borders.right : paraStyle.borders.right,
      };
    }
    if (tabs) {
      paraStyle.tabs = mergeTabStops(paraStyle.tabs, tabs);
    }
  };

  for (const link of chain) {
    applyParaPatch(link.pStyle);
    Object.assign(runStyle, link.rStyle);
  }

  const directPara = { ...pPrRaw };
  delete directPara.pStyleId;
  delete directPara.rPrPatch;
  delete directPara.sectPrEl;
  applyParaPatch(directPara);
  if (pPrRaw.rPrPatch) Object.assign(runStyle, pPrRaw.rPrPatch);
  paraStyle.defaultRun = runStyle;
  return paraStyle;
}

function mapBulletGlyph(lvlText: string, ilvl: number, fontHint?: string): string {
  const trimmed = (lvlText || '').trim();
  const fh = (fontHint || '').toLowerCase();
  if (trimmed.length === 1) {
    const cp = trimmed.codePointAt(0) ?? 0;
    if (cp >= 0xf020 && cp <= 0xf0ff) {
      const m = WINGDINGS_SYMBOL_MAP[cp & 0xff];
      if (m) return m;
    }
    if (fh.includes('wingdings') || fh.includes('webdings')) {
      const m = WINGDINGS_SYMBOL_MAP[cp & 0xff];
      if (m) return m;
    }
    if (fh.includes('symbol')) {
      if (cp === 0xb7 || cp === 0xf0b7) return '•';
      const m = SYMBOL_FONT_MAP[cp & 0xff];
      if (m) return m;
    }
    if (trimmed === 'o' && fh.includes('courier')) return '◦';
    if (trimmed === '·' || trimmed === '•' || trimmed === '◦' || trimmed === '▪' || trimmed === '▸' || trimmed === '–' || trimmed === '-' || trimmed === '■' || trimmed === '○' || trimmed === '◆' || trimmed === '✓' || trimmed === '➢' || trimmed === '➤') {
      return trimmed;
    }
  }
  if (ilvl % 3 === 1) return '◦';
  if (ilvl % 3 === 2) return '▪';
  return '•';
}

function parseNumberingXml(
  xmlText: string | null,
  theme: ThemeColors
): Map<string, Map<number, NumberingLevelDef>> {
  const byNumId = new Map<string, Map<number, NumberingLevelDef>>();
  if (!xmlText) return byNumId;
  try {
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    const abstractMap = new Map<string, Map<number, NumberingLevelDef>>();

    const parseLvl = (lvlEl: Element): NumberingLevelDef => {
      const ilvl = Number(getAttr(lvlEl, 'ilvl') ?? 0);
      const numFmt = getAttr(firstChildElement(lvlEl, 'numFmt'), 'val') || 'bullet';
      const lvlText = getAttr(firstChildElement(lvlEl, 'lvlText'), 'val') || '•';
      const start = Number(getAttr(firstChildElement(lvlEl, 'start'), 'val') ?? 1) || 1;
      const indEl = firstChildElement(firstChildElement(lvlEl, 'pPr'), 'ind');
      const leftTw = Number(getAttr(indEl, 'left') ?? getAttr(indEl, 'start'));
      const hangingTw = Number(getAttr(indEl, 'hanging'));
      const rPrEl = firstChildElement(lvlEl, 'rPr');
      const rFontsEl = rPrEl ? firstChildElement(rPrEl, 'rFonts') : null;
      const fontHint = getAttr(rFontsEl, 'ascii') || getAttr(rFontsEl, 'hAnsi') || undefined;
      const color = rPrEl ? resolveElementColor(firstChildElement(rPrEl, 'color'), theme) ?? undefined : undefined;
      return {
        numFmt,
        lvlText,
        start,
        indentLeftPt: Number.isFinite(leftTw) ? leftTw * TWIPS_TO_PT : (ilvl + 1) * 20,
        hangingPt: Number.isFinite(hangingTw) ? hangingTw * TWIPS_TO_PT : 14,
        fontHint,
        color,
      };
    };

    for (const absEl of childElements(doc.documentElement, 'abstractNum')) {
      const absId = getAttr(absEl, 'abstractNumId');
      if (!absId) continue;
      const lvlMap = new Map<number, NumberingLevelDef>();
      for (const lvlEl of childElements(absEl, 'lvl')) {
        const ilvl = Number(getAttr(lvlEl, 'ilvl') ?? 0);
        lvlMap.set(ilvl, parseLvl(lvlEl));
      }
      abstractMap.set(absId, lvlMap);
    }

    for (const numEl of childElements(doc.documentElement, 'num')) {
      const numId = getAttr(numEl, 'numId');
      const absId = getAttr(firstChildElement(numEl, 'abstractNumId'), 'val');
      if (!numId || !absId) continue;
      const base = abstractMap.get(absId);
      if (base) {
        const cloned = new Map<number, NumberingLevelDef>();
        for (const [k, v] of base.entries()) cloned.set(k, { ...v });
        for (const ov of childElements(numEl, 'lvlOverride')) {
          const ovIlvl = Number(getAttr(ov, 'ilvl') ?? 0);
          const customLvl = firstChildElement(ov, 'lvl');
          if (customLvl) {
            cloned.set(ovIlvl, parseLvl(customLvl));
          } else {
            const startOv = Number(getAttr(firstChildElement(ov, 'startOverride'), 'val'));
            const cur = cloned.get(ovIlvl);
            if (cur && Number.isFinite(startOv)) {
              cur.start = startOv;
            }
          }
        }
        byNumId.set(numId, cloned);
      }
    }
  } catch {
    // Ignore malformed numbering.xml
  }
  return byNumId;
}

function parseRelationshipsXml(xmlText: string | null, baseFolder = 'word'): Map<string, string> {
  const map = new Map<string, string>();
  if (!xmlText) return map;
  try {
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    for (const relEl of childElements(doc.documentElement, 'Relationship')) {
      const id = getAttr(relEl, 'Id');
      const target = getAttr(relEl, 'Target');
      const targetMode = (getAttr(relEl, 'TargetMode') || '').toLowerCase();
      if (!id || !target) continue;
      if (targetMode === 'external' || /^https?:\/\/|^mailto:/i.test(target)) {
        map.set(id, target);
      } else {
        const cleanTarget = target.replace(/^\/+/, '');
        const joined = cleanTarget.startsWith('word/')
          ? cleanTarget
          : path.posix.normalize(path.posix.join(baseFolder, cleanTarget));
        map.set(id, joined);
      }
    }
  } catch {
    // Ignore malformed rels
  }
  return map;
}

function formatNumberingCounter(numFmt: string, count: number): string {
  const lower = numFmt.toLowerCase();
  if (lower === 'bullet') return '•';
  if (lower === 'none') return '';
  if (lower === 'decimalzero') return count < 10 ? `0${count}` : String(count);
  if (lower === 'lowerletter') {
    const code = ((Math.max(1, count) - 1) % 26) + 97;
    return String.fromCharCode(code);
  }
  if (lower === 'upperletter') {
    const code = ((Math.max(1, count) - 1) % 26) + 65;
    return String.fromCharCode(code);
  }
  if (lower === 'lowerroman' || lower === 'upperroman') {
    const numerals: Array<[number, string]> = [
      [1000, 'M'],
      [900, 'CM'],
      [500, 'D'],
      [400, 'CD'],
      [100, 'C'],
      [90, 'XC'],
      [50, 'L'],
      [40, 'XL'],
      [10, 'X'],
      [9, 'IX'],
      [5, 'V'],
      [4, 'IV'],
      [1, 'I'],
    ];
    let n = Math.max(1, count);
    let out = '';
    for (const [val, sym] of numerals) {
      while (n >= val) {
        out += sym;
        n -= val;
      }
    }
    return lower === 'lowerroman' ? out.toLowerCase() : out;
  }
  return String(count);
}

function toUnicodeScript(raw: string, map: Record<string, string>, prefix: string): string {
  const clean = raw.trim();
  if (!clean) return '';
  let converted = '';
  for (const ch of clean) {
    const m = map[ch];
    if (!m) {
      return clean.length > 1 ? `${prefix}(${clean})` : `${prefix}${clean}`;
    }
    converted += m;
  }
  return converted;
}

function ommlNodeToUnicode(node: Node | null | undefined): string {
  if (!node) return '';
  if (node.nodeType === 3) return node.nodeValue || '';
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  const ln = localNameOf(el);

  if (ln === 'rPr' || ln === 'ctrlPr' || ln === 'fPr' || ln === 'radPr' || ln === 'naryPr' || ln === 'dPr' || ln === 'mPr' || ln === 'sSupPr' || ln === 'sSubPr' || ln === 'oMathParaPr' || ln === 'accPr' || ln === 'barPr') {
    return '';
  }
  if (ln === 't') return el.textContent || '';

  const concatChildren = (parent: Element | null | undefined): string => {
    if (!parent || !parent.childNodes) return '';
    let out = '';
    for (let i = 0; i < parent.childNodes.length; i += 1) {
      out += ommlNodeToUnicode(parent.childNodes[i]);
    }
    return out;
  };

  if (ln === 'f') {
    const num = concatChildren(firstChildElement(el, 'num')).trim();
    const den = concatChildren(firstChildElement(el, 'den')).trim();
    const numWrap = num.includes(' ') || num.includes('+') || num.includes('-') ? `(${num})` : num;
    const denWrap = den.includes(' ') || den.includes('+') || den.includes('-') ? `(${den})` : den;
    return `${numWrap}/${denWrap}`;
  }
  if (ln === 'sSup') {
    const base = concatChildren(firstChildElement(el, 'e'));
    const sup = concatChildren(firstChildElement(el, 'sup'));
    return `${base}${toUnicodeScript(sup, SUPERSCRIPT_CHAR_MAP, '^')}`;
  }
  if (ln === 'sSub') {
    const base = concatChildren(firstChildElement(el, 'e'));
    const sub = concatChildren(firstChildElement(el, 'sub'));
    return `${base}${toUnicodeScript(sub, SUBSCRIPT_CHAR_MAP, '_')}`;
  }
  if (ln === 'sSubSup') {
    const base = concatChildren(firstChildElement(el, 'e'));
    const sub = concatChildren(firstChildElement(el, 'sub'));
    const sup = concatChildren(firstChildElement(el, 'sup'));
    return `${base}${toUnicodeScript(sub, SUBSCRIPT_CHAR_MAP, '_')}${toUnicodeScript(sup, SUPERSCRIPT_CHAR_MAP, '^')}`;
  }
  if (ln === 'rad') {
    const deg = concatChildren(firstChildElement(el, 'deg')).trim();
    const body = concatChildren(firstChildElement(el, 'e')).trim();
    const degPrefix = deg ? toUnicodeScript(deg, SUPERSCRIPT_CHAR_MAP, '^') : '';
    return `${degPrefix}√(${body})`;
  }
  if (ln === 'nary') {
    const naryPr = firstChildElement(el, 'naryPr');
    const chr = getAttr(naryPr ? firstChildElement(naryPr, 'chr') : null, 'val') || '∫';
    const sub = concatChildren(firstChildElement(el, 'sub')).trim();
    const sup = concatChildren(firstChildElement(el, 'sup')).trim();
    const body = concatChildren(firstChildElement(el, 'e')).trim();
    const subStr = sub ? toUnicodeScript(sub, SUBSCRIPT_CHAR_MAP, '_') : '';
    const supStr = sup ? toUnicodeScript(sup, SUPERSCRIPT_CHAR_MAP, '^') : '';
    return `${chr}${subStr}${supStr} ${body}`.trim();
  }
  if (ln === 'd') {
    const dPr = firstChildElement(el, 'dPr');
    const beg = getAttr(dPr ? firstChildElement(dPr, 'begChr') : null, 'val') ?? '(';
    const end = getAttr(dPr ? firstChildElement(dPr, 'endChr') : null, 'val') ?? ')';
    const sep = getAttr(dPr ? firstChildElement(dPr, 'sepChr') : null, 'val') ?? ', ';
    const inner = childElements(el, 'e').map((c) => concatChildren(c).trim()).join(sep);
    return `${beg}${inner}${end}`;
  }
  if (ln === 'm') {
    const rows = childElements(el, 'mr').map((mr) =>
      childElements(mr, 'e').map((e) => concatChildren(e).trim()).join('  ')
    );
    return `[ ${rows.join(' ; ')} ]`;
  }
  if (ln === 'func') {
    const fname = concatChildren(firstChildElement(el, 'fName')).trim();
    const body = concatChildren(firstChildElement(el, 'e')).trim();
    return `${fname}(${body})`;
  }
  if (ln === 'limLow') {
    const base = concatChildren(firstChildElement(el, 'e')).trim();
    const lim = concatChildren(firstChildElement(el, 'lim')).trim();
    return `${base}_${lim ? `(${lim})` : ''}`;
  }
  if (ln === 'limUpp') {
    const base = concatChildren(firstChildElement(el, 'e')).trim();
    const lim = concatChildren(firstChildElement(el, 'lim')).trim();
    return `${base}^${lim ? `(${lim})` : ''}`;
  }
  if (ln === 'acc') {
    const accPr = firstChildElement(el, 'accPr');
    const chr = getAttr(accPr ? firstChildElement(accPr, 'chr') : null, 'val') || '\u0302';
    const body = concatChildren(firstChildElement(el, 'e'));
    return `${body}${chr}`;
  }
  if (ln === 'bar') {
    const body = concatChildren(firstChildElement(el, 'e'));
    return `${body}\u0304`;
  }
  return concatChildren(el);
}

function recordWarningOnce(ctx: ParseContext, key: string, msg: string): void {
  if (ctx.warnedKeys.has(key)) return;
  ctx.warnedKeys.add(key);
  ctx.warnings.push(msg);
}

function recordUnsupported(ctx: ParseContext, label: string, msg: string): void {
  ctx.unsupportedSet.add(label);
  recordWarningOnce(ctx, `unsupported:${label}`, msg);
}

function pushTextRunTokens(
  items: InlineItem[],
  text: string,
  style: ResolvedRunStyle,
  fieldType?: FieldKind,
  footnoteId?: string
): void {
  if (!text) return;
  const transformed = style.caps || style.smallCaps ? text.toUpperCase() : text;
  if (fieldType || footnoteId) {
    items.push({ kind: 'word', text: transformed, style, fieldType, footnoteId });
    return;
  }
  const parts = transformed.split(/( +)/);
  for (const part of parts) {
    if (!part) continue;
    if (/^ +$/.test(part)) {
      items.push({ kind: 'space', text: part, style });
    } else {
      items.push({ kind: 'word', text: part, style });
    }
  }
}

function parseCssLengthToPt(raw: string): number | null {
  const m = raw.trim().match(/^(-?\d+(?:\.\d+)?)\s*(pt|in|cm|mm|px|em)?$/i);
  if (!m) return null;
  const val = Number(m[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  const unit = (m[2] || 'pt').toLowerCase();
  switch (unit) {
    case 'pt':
      return val;
    case 'in':
      return val * 72;
    case 'cm':
      return (val / 2.54) * 72;
    case 'mm':
      return (val / 25.4) * 72;
    case 'px':
      return val * 0.75;
    case 'em':
      return val * 11;
    default:
      return val;
  }
}

function parseVmlStyleDims(styleAttr: string | null): { widthPt: number | null; heightPt: number | null } {
  if (!styleAttr) return { widthPt: null, heightPt: null };
  let widthPt: number | null = null;
  let heightPt: number | null = null;
  for (const part of styleAttr.split(';')) {
    const [kRaw, vRaw] = part.split(':');
    if (!kRaw || !vRaw) continue;
    const k = kRaw.trim().toLowerCase();
    if (k === 'width') widthPt = parseCssLengthToPt(vRaw);
    else if (k === 'height') heightPt = parseCssLengthToPt(vRaw);
  }
  return { widthPt, heightPt };
}

function parseDrawingCrop(drawingEl: Element): ImageCropRect | undefined {
  const srcRect = findDescendants(drawingEl, 'srcRect')[0];
  if (!srcRect) return undefined;
  const parseFrac = (attr: string) => {
    const v = Number(getAttr(srcRect, attr));
    if (!Number.isFinite(v) || v <= 0) return 0;
    return Math.min(0.49, Math.max(0, v / 100000));
  };
  const left = parseFrac('l');
  const top = parseFrac('t');
  const right = parseFrac('r');
  const bottom = parseFrac('b');
  if (left === 0 && top === 0 && right === 0 && bottom === 0) return undefined;
  if (left + right >= 0.96 || top + bottom >= 0.96) return undefined;
  return { left, top, right, bottom };
}

function parseFloatingAnchor(anchorEl: Element): FloatingAnchorDef {
  const behindDoc = (getAttr(anchorEl, 'behindDoc') || '0') === '1';
  const readDist = (attr: string, def: number) => {
    const v = Number(getAttr(anchorEl, attr));
    return Number.isFinite(v) && v >= 0 ? Math.min(48, v * EMU_TO_PT) : def;
  };
  const distL = readDist('distL', 9);
  const distR = readDist('distR', 9);
  const distT = readDist('distT', 4);
  const distB = readDist('distB', 4);

  const posH = firstChildElement(anchorEl, 'positionH');
  const hRelRaw = (getAttr(posH, 'relativeFrom') || 'column').toLowerCase();
  const hRelFrom: FloatingAnchorDef['hRelFrom'] =
    hRelRaw === 'page'
      ? 'page'
      : hRelRaw === 'margin'
        ? 'margin'
        : hRelRaw === 'leftmargin'
          ? 'leftMargin'
          : hRelRaw === 'rightmargin'
            ? 'rightMargin'
            : hRelRaw === 'character'
              ? 'character'
              : 'column';
  const hAlignRaw = (firstChildElement(posH, 'align')?.textContent || '').trim().toLowerCase();
  const hAlign: FloatingAnchorDef['hAlign'] =
    hAlignRaw === 'left'
      ? 'left'
      : hAlignRaw === 'center'
        ? 'center'
        : hAlignRaw === 'right'
          ? 'right'
          : null;
  const hOffsetEmu = Number(firstChildElement(posH, 'posOffset')?.textContent || 0);
  const hOffsetPt = Number.isFinite(hOffsetEmu) ? hOffsetEmu * EMU_TO_PT : 0;

  const posV = firstChildElement(anchorEl, 'positionV');
  const vRelRaw = (getAttr(posV, 'relativeFrom') || 'paragraph').toLowerCase();
  const vRelFrom: FloatingAnchorDef['vRelFrom'] =
    vRelRaw === 'page'
      ? 'page'
      : vRelRaw === 'margin'
        ? 'margin'
        : vRelRaw === 'topmargin'
          ? 'topMargin'
          : vRelRaw === 'line'
            ? 'line'
            : 'paragraph';
  const vAlignRaw = (firstChildElement(posV, 'align')?.textContent || '').trim().toLowerCase();
  const vAlign: FloatingAnchorDef['vAlign'] =
    vAlignRaw === 'top'
      ? 'top'
      : vAlignRaw === 'center'
        ? 'center'
        : vAlignRaw === 'bottom'
          ? 'bottom'
          : null;
  const vOffsetEmu = Number(firstChildElement(posV, 'posOffset')?.textContent || 0);
  const vOffsetPt = Number.isFinite(vOffsetEmu) ? vOffsetEmu * EMU_TO_PT : 0;

  let wrapMode: FloatingAnchorDef['wrapMode'] = 'square';
  let wrapText: FloatingAnchorDef['wrapText'] = 'bothSides';
  const wrapSquare = firstChildElement(anchorEl, 'wrapSquare');
  const wrapTight = firstChildElement(anchorEl, 'wrapTight') || firstChildElement(anchorEl, 'wrapThrough');
  const wrapTB = firstChildElement(anchorEl, 'wrapTopAndBottom');
  const wrapNone = firstChildElement(anchorEl, 'wrapNone');

  const parseWrapText = (el: Element | null): FloatingAnchorDef['wrapText'] => {
    const wt = (getAttr(el, 'wrapText') || 'bothSides').toLowerCase();
    if (wt === 'left') return 'left';
    if (wt === 'right') return 'right';
    if (wt === 'largest') return 'largest';
    return 'bothSides';
  };

  if (wrapNone) {
    wrapMode = 'none';
  } else if (wrapTB) {
    wrapMode = 'topAndBottom';
  } else if (wrapTight) {
    wrapMode = 'tight';
    wrapText = parseWrapText(wrapTight);
  } else if (wrapSquare) {
    wrapMode = 'square';
    wrapText = parseWrapText(wrapSquare);
  }

  return {
    behindDoc,
    wrapMode,
    wrapText,
    hRelFrom,
    hAlign,
    hOffsetPt,
    vRelFrom,
    vAlign,
    vOffsetPt,
    distL,
    distR,
    distT,
    distB,
  };
}

function extractDrawingImageItem(
  drawingEl: Element,
  relSource: string,
  ctx: ParseContext
): ImageInlineItem | null {
  // Detect SmartArt / Charts inside drawing before blip check
  if (findDescendants(drawingEl, 'chart').length > 0) {
    recordUnsupported(
      ctx,
      'chart',
      'Dokumen berisi grafik tersemat (Chart OOXML) yang belum dapat dirender penuh ke PDF.'
    );
    return null;
  }
  const graphicData = findDescendants(drawingEl, 'graphicData')[0];
  const gUri = (getAttr(graphicData, 'uri') || '').toLowerCase();
  if (gUri.includes('diagram') || findDescendants(drawingEl, 'relIds').length > 0) {
    recordUnsupported(
      ctx,
      'smartart',
      'Dokumen berisi diagram SmartArt yang belum dapat dirender penuh ke PDF.'
    );
    return null;
  }

  const blip = findDescendants(drawingEl, 'blip')[0];
  if (!blip) return null;
  const rId = getAttr(blip, 'embed') || getAttr(blip, 'link');
  if (!rId) return null;

  const anchorEl = firstChildElement(drawingEl, 'anchor');
  const inlineEl = firstChildElement(drawingEl, 'inline');
  const containerEl = anchorEl || inlineEl || drawingEl;
  const extentEl = firstChildElement(containerEl, 'extent') || findDescendants(drawingEl, 'extent')[0];
  const xfrmEl = findDescendants(drawingEl, 'xfrm')[0];
  const xfrmExtEl =
    (xfrmEl ? firstChildElement(xfrmEl, 'ext') : null) ||
    findDescendants(drawingEl, 'ext').find(
      (el) => getAttr(el, 'cx') !== null || getAttr(el, 'cy') !== null
    ) ||
    null;
  const rawCx = Number(getAttr(extentEl, 'cx'));
  const rawCy = Number(getAttr(extentEl, 'cy'));
  const xfrmCx = Number(getAttr(xfrmExtEl, 'cx'));
  const xfrmCy = Number(getAttr(xfrmExtEl, 'cy'));
  const cx = Number.isFinite(rawCx) && rawCx > 0 ? rawCx : xfrmCx;
  const cy = Number.isFinite(rawCy) && rawCy > 0 ? rawCy : xfrmCy;
  const hasExplicitWidth = Number.isFinite(cx) && cx > 0;
  const hasExplicitHeight = Number.isFinite(cy) && cy > 0;
  const hasExplicitSize = hasExplicitWidth && hasExplicitHeight;
  const widthPt = hasExplicitWidth ? cx * EMU_TO_PT : 240;
  const heightPt = hasExplicitHeight ? cy * EMU_TO_PT : 160;
  const crop = parseDrawingCrop(drawingEl);
  const floating = anchorEl ? parseFloatingAnchor(anchorEl) : undefined;

  ctx.counters.imageCount += 1;
  if (floating) ctx.counters.floatingImageCount += 1;
  if (crop) ctx.counters.croppedImageCount += 1;

  return {
    kind: 'image',
    rId,
    relSource,
    widthPt,
    heightPt,
    hasExplicitSize,
    hasExplicitWidth,
    hasExplicitHeight,
    crop,
    floating,
  };
}

function extractTextboxBlocksFromDrawing(
  drawingEl: Element,
  relSource: string,
  ctx: ParseContext
): DocTextboxBlock[] {
  const boxes: DocTextboxBlock[] = [];
  const txbxContents = findDescendants(drawingEl, 'txbxContent');
  if (txbxContents.length === 0) return boxes;

  const extentEl = findDescendants(drawingEl, 'extent')[0];
  const cx = Number(getAttr(extentEl, 'cx'));
  const widthPt = Number.isFinite(cx) && cx > 0 ? cx * EMU_TO_PT : null;

  let fillColor: RGB | null = null;
  let borderColor: RGB | null = rgb(0.55, 0.6, 0.7);
  let borderWidthPt = 0.75;

  const spPr = findDescendants(drawingEl, 'spPr')[0];
  if (spPr) {
    const solidFill = firstChildElement(spPr, 'solidFill');
    if (solidFill) {
      const srgb = firstChildElement(solidFill, 'srgbClr');
      const scheme = firstChildElement(solidFill, 'schemeClr');
      fillColor =
        parseHexRgb(getAttr(srgb, 'val')) ??
        (scheme ? ctx.theme.colors.get((getAttr(scheme, 'val') || '').toLowerCase()) ?? null : null);
    }
    const ln = firstChildElement(spPr, 'ln');
    if (ln) {
      if (firstChildElement(ln, 'noFill')) {
        borderColor = null;
      } else {
        const lnFill = firstChildElement(ln, 'solidFill');
        const lnSrgb = lnFill ? firstChildElement(lnFill, 'srgbClr') : null;
        const c = parseHexRgb(getAttr(lnSrgb, 'val'));
        if (c) borderColor = c;
        const wEmu = Number(getAttr(ln, 'w'));
        if (Number.isFinite(wEmu) && wEmu > 0) {
          borderWidthPt = Math.max(0.4, Math.min(3, wEmu * EMU_TO_PT));
        }
      }
    }
  }

  for (const contentEl of txbxContents) {
    const innerBlocks = parseXmlBlocksContainer(contentEl, relSource, ctx);
    if (innerBlocks.length > 0) {
      ctx.counters.textboxCount += 1;
      boxes.push({
        kind: 'textbox',
        widthPt,
        borderColor,
        borderWidthPt,
        fillColor,
        blocks: innerBlocks,
      });
    }
  }
  return boxes;
}

function computeRunStyle(
  rEl: Element,
  paraDefaultRun: ResolvedRunStyle,
  ctx: ParseContext,
  linkUrl?: string
): ResolvedRunStyle {
  const rPrEl = firstChildElement(rEl, 'rPr');
  const base: ResolvedRunStyle = { ...paraDefaultRun };
  if (linkUrl !== undefined) {
    base.underline = true;
    base.color = ctx.theme.colors.get('hlink') ?? rgb(0.05, 0.35, 0.74);
    if (linkUrl) base.linkUrl = linkUrl;
  }
  if (!rPrEl) return base;

  const rStyleId = getAttr(firstChildElement(rPrEl, 'rStyle'), 'val');
  if (rStyleId) {
    const charStyle = ctx.styles.stylesById.get(rStyleId);
    if (charStyle) {
      Object.assign(base, charStyle.rStyle);
    }
    if (rStyleId.toLowerCase().includes('hyperlink')) {
      base.underline = true;
      base.color = ctx.theme.colors.get('hlink') ?? rgb(0.05, 0.35, 0.74);
    }
  }
  Object.assign(base, parseRPr(rPrEl, ctx.theme));
  if (linkUrl) base.linkUrl = linkUrl;
  return base;
}

function collectRunText(rEl: Element): string {
  let out = '';
  for (const tEl of childElements(rEl, 't')) {
    out += tEl.textContent || '';
  }
  return out;
}

function detectFieldKind(instrRaw: string): FieldKind | undefined {
  const instr = instrRaw.trim().toUpperCase();
  if (/\bNUMPAGES\b/.test(instr) || /\bSECTIONPAGES\b/.test(instr)) return 'NUMPAGES';
  if (/\bPAGE\b/.test(instr)) return 'PAGE';
  if (/\bDATE\b|\bSAVEDATE\b|\bCREATEDATE\b/.test(instr)) return 'DATE';
  if (/\bTITLE\b/.test(instr)) return 'TITLE';
  return undefined;
}

function parseParagraphElementWithExtras(
  pEl: Element,
  relSource: string,
  ctx: ParseContext
): { blocks: DocBlock[]; sectPrEl: Element | null } {
  const pPrEl = firstChildElement(pEl, 'pPr');
  const pPrParsed = parsePPr(pPrEl, ctx.theme);
  const sectPrEl = pPrParsed.sectPrEl ?? null;
  const style = resolveParagraphStyle(ctx.styles, pPrParsed);

  let listMarker: string | undefined;
  let listMarkerColor: RGB | undefined;
  let listHangingPt: number | undefined;
  if (style.numId) {
    const lvlMap = ctx.numbering.get(style.numId);
    const lvlDef = lvlMap?.get(style.ilvl);

    let perNum = ctx.listCounters.get(style.numId);
    if (!perNum) {
      perNum = new Map<number, number>();
      ctx.listCounters.set(style.numId, perNum);
    }
    const nextCount = (perNum.get(style.ilvl) ?? (lvlDef ? lvlDef.start - 1 : 0)) + 1;
    perNum.set(style.ilvl, nextCount);
    // Reset deeper list level counters when a parent level increments
    for (const keyLvl of Array.from(perNum.keys())) {
      if (keyLvl > style.ilvl) {
        perNum.delete(keyLvl);
      }
    }

    if (lvlDef) {
      if (pPrParsed.indentLeftPt === undefined && style.indentLeftPt === 0) {
        style.indentLeftPt = lvlDef.indentLeftPt;
      }
      listHangingPt = lvlDef.hangingPt;
      listMarkerColor = lvlDef.color;
      if (lvlDef.numFmt.toLowerCase() === 'bullet') {
        listMarker = mapBulletGlyph(lvlDef.lvlText, style.ilvl, lvlDef.fontHint);
      } else if (lvlDef.numFmt.toLowerCase() === 'none') {
        listMarker = undefined;
      } else {
        const template = lvlDef.lvlText || `%${style.ilvl + 1}.`;
        listMarker = template.replace(/%(\d+)/g, (_m, g1) => {
          const refLvl = Math.max(0, Number(g1) - 1);
          const refDef = lvlMap?.get(refLvl) ?? lvlDef;
          const refCount = perNum!.get(refLvl) ?? refDef.start;
          return formatNumberingCounter(refDef.numFmt, refCount);
        });
      }
    } else {
      if (style.indentLeftPt === 0) style.indentLeftPt = (style.ilvl + 1) * 20;
      listMarker = style.ilvl % 3 === 1 ? '◦' : style.ilvl % 3 === 2 ? '▪' : '•';
    }
  }

  const items: InlineItem[] = [];
  const extractedTextboxes: DocTextboxBlock[] = [];
  let isMathDisplay = false;
  let activeFieldInstr: FieldKind | null = null;
  let fieldEmittedResult = false;
  let insideFieldInstr = false;
  let fieldInstrBuffer = '';

  const rels = ctx.relsBySource.get(relSource);

  const walkInlineContainer = (container: Element, linkUrl?: string) => {
    for (let i = 0; i < container.childNodes.length; i += 1) {
      const node = container.childNodes[i];
      if (node.nodeType !== 1) continue;
      const el = node as Element;
      const ln = localNameOf(el);

      if (ln === 'del' || ln === 'moveFrom' || ln === 'pPr' || ln === 'bookmarkStart' || ln === 'bookmarkEnd' || ln === 'proofErr' || ln === 'commentRangeStart' || ln === 'commentRangeEnd') {
        continue;
      }

      if (ln === 'ins' || ln === 'smartTag' || ln === 'sdt' || ln === 'sdtContent' || ln === 'customXml' || ln === 'moveTo') {
        const inner = ln === 'sdt' ? firstChildElement(el, 'sdtContent') : el;
        if (inner) walkInlineContainer(inner, linkUrl);
        continue;
      }

      if (ln === 'hyperlink') {
        const rId = getAttr(el, 'id');
        const target = rId ? rels?.get(rId) : undefined;
        const resolvedUrl = target && /^https?:\/\/|^mailto:/i.test(target) ? target : '';
        if (resolvedUrl) ctx.counters.hyperlinkCount += 1;
        walkInlineContainer(el, resolvedUrl);
        continue;
      }

      if (ln === 'fldSimple') {
        const instr = getAttr(el, 'instr') || '';
        const fieldType = detectFieldKind(instr);
        const subRuns = childElements(el, 'r');
        if (subRuns.length === 0 && fieldType) {
          pushTextRunTokens(items, fieldType === 'DATE' ? new Date().toISOString().slice(0, 10) : '1', style.defaultRun, fieldType);
        } else {
          for (const subRun of subRuns) {
            const rStyle = computeRunStyle(subRun, style.defaultRun, ctx, linkUrl);
            const text = collectRunText(subRun);
            pushTextRunTokens(items, text || (fieldType ? '1' : ''), rStyle, fieldType);
          }
        }
        continue;
      }

      if (ln === 'AlternateContent') {
        const choice = firstChildElement(el, 'Choice');
        const fallback = firstChildElement(el, 'Fallback');
        const picked =
          choice &&
          (findDescendants(choice, 'blip').length > 0 ||
            findDescendants(choice, 'txbxContent').length > 0 ||
            findDescendants(choice, 't').length > 0)
            ? choice
            : fallback || choice;
        if (picked) walkInlineContainer(picked, linkUrl);
        continue;
      }

      if (ln === 'oMathPara') {
        const eqText = ommlNodeToUnicode(el).replace(/\s+/g, ' ').trim();
        if (eqText) {
          ctx.counters.mathCount += 1;
          isMathDisplay = true;
          const mathStyle: ResolvedRunStyle = {
            ...style.defaultRun,
            family: 'serif',
            italic: false,
          };
          pushTextRunTokens(items, eqText, mathStyle);
        }
        continue;
      }

      if (ln === 'oMath') {
        const eqText = ommlNodeToUnicode(el).replace(/\s+/g, ' ').trim();
        if (eqText) {
          ctx.counters.mathCount += 1;
          const mathStyle: ResolvedRunStyle = {
            ...style.defaultRun,
            family: 'serif',
            italic: false,
          };
          pushTextRunTokens(items, eqText, mathStyle);
        }
        continue;
      }

      if (ln === 'object') {
        recordUnsupported(
          ctx,
          'ole-object',
          'Dokumen berisi objek OLE tersemat yang tidak dapat dieksekusi/dirender penuh di PDF.'
        );
        continue;
      }

      if (ln !== 'r') continue;

      const rStyle = computeRunStyle(el, style.defaultRun, ctx, linkUrl);
      for (let j = 0; j < el.childNodes.length; j += 1) {
        const child = el.childNodes[j];
        if (child.nodeType !== 1) continue;
        const cEl = child as Element;
        const cln = localNameOf(cEl);

        if (cln === 'fldChar') {
          const fldType = (getAttr(cEl, 'fldCharType') || '').toLowerCase();
          if (fldType === 'begin') {
            activeFieldInstr = null;
            fieldInstrBuffer = '';
            fieldEmittedResult = false;
            insideFieldInstr = true;
          } else if (fldType === 'separate') {
            activeFieldInstr = detectFieldKind(fieldInstrBuffer) ?? null;
            insideFieldInstr = false;
          } else if (fldType === 'end') {
            const pendingKind = activeFieldInstr ?? detectFieldKind(fieldInstrBuffer) ?? null;
            if (pendingKind && !fieldEmittedResult) {
              pushTextRunTokens(items, '1', rStyle, pendingKind);
            }
            activeFieldInstr = null;
            fieldInstrBuffer = '';
            fieldEmittedResult = false;
            insideFieldInstr = false;
          }
        } else if (cln === 'instrText') {
          insideFieldInstr = true;
          fieldInstrBuffer += ` ${cEl.textContent || ''}`;
          const detected = detectFieldKind(fieldInstrBuffer);
          if (detected) activeFieldInstr = detected;
        } else if (cln === 't') {
          if (insideFieldInstr) continue;
          const txt = cEl.textContent || '';
          if (activeFieldInstr) {
            if (!fieldEmittedResult) {
              pushTextRunTokens(items, txt || '1', rStyle, activeFieldInstr);
              fieldEmittedResult = true;
            }
          } else {
            pushTextRunTokens(items, txt, rStyle);
          }
        } else if (cln === 'sym') {
          const symFont = (getAttr(cEl, 'font') || '').toLowerCase();
          const symCharHex = (getAttr(cEl, 'char') || '').trim();
          const code = parseInt(symCharHex, 16);
          if (Number.isFinite(code)) {
            const mapped = symFont.includes('symbol')
              ? SYMBOL_FONT_MAP[code & 0xff]
              : WINGDINGS_SYMBOL_MAP[code & 0xff] ?? String.fromCodePoint(code);
            if (mapped) pushTextRunTokens(items, mapped, rStyle);
          }
        } else if (cln === 'noBreakHyphen') {
          pushTextRunTokens(items, '-', rStyle);
        } else if (cln === 'tab' || cln === 'ptab') {
          items.push({ kind: 'tab', style: rStyle });
        } else if (cln === 'br' || cln === 'cr') {
          const brType = (getAttr(cEl, 'type') || '').toLowerCase();
          if (brType === 'page') {
            items.push({ kind: 'pageBreak' });
          } else if (brType === 'column') {
            items.push({ kind: 'columnBreak' });
          } else {
            items.push({ kind: 'lineBreak' });
          }
        } else if (cln === 'footnoteReference') {
          const fnId = getAttr(cEl, 'id');
          if (fnId && ctx.footnotes.has(fnId)) {
            ctx.counters.footnoteCount += 1;
            const supStyle: ResolvedRunStyle = {
              ...rStyle,
              vertAlign: 'superscript',
              color: ctx.theme.colors.get('accent1') ?? rStyle.color,
            };
            pushTextRunTokens(items, fnId, supStyle, undefined, fnId);
          }
        } else if (cln === 'AlternateContent') {
          const choice = firstChildElement(cEl, 'Choice');
          const fallback = firstChildElement(cEl, 'Fallback');
          const picked =
            choice &&
            (findDescendants(choice, 'blip').length > 0 ||
              findDescendants(choice, 'txbxContent').length > 0)
              ? choice
              : fallback || choice;
          if (picked) {
            const subDrawings = findDescendants(picked, 'drawing');
            for (const d of subDrawings) {
              const imgItem = extractDrawingImageItem(d, relSource, ctx);
              if (imgItem) items.push(imgItem);
              else extractedTextboxes.push(...extractTextboxBlocksFromDrawing(d, relSource, ctx));
            }
          }
        } else if (cln === 'drawing') {
          const imgItem = extractDrawingImageItem(cEl, relSource, ctx);
          if (imgItem) {
            items.push(imgItem);
          }
          const txbxs = extractTextboxBlocksFromDrawing(cEl, relSource, ctx);
          if (txbxs.length > 0) {
            extractedTextboxes.push(...txbxs);
          }
        } else if (cln === 'pict') {
          const imgData = findDescendants(cEl, 'imagedata')[0];
          const rId = imgData ? getAttr(imgData, 'id') : null;
          if (rId) {
            const shapeEl = findDescendants(cEl, 'shape')[0];
            const dims = parseVmlStyleDims(getAttr(shapeEl, 'style'));
            ctx.counters.imageCount += 1;
            items.push({
              kind: 'image',
              rId,
              relSource,
              widthPt: dims.widthPt ?? 220,
              heightPt: dims.heightPt ?? 150,
              hasExplicitSize: Boolean(dims.widthPt && dims.heightPt),
            });
          } else {
            const vmlTxbx = findDescendants(cEl, 'txbxContent');
            for (const tb of vmlTxbx) {
              const innerBlocks = parseXmlBlocksContainer(tb, relSource, ctx);
              if (innerBlocks.length > 0) {
                ctx.counters.textboxCount += 1;
                extractedTextboxes.push({
                  kind: 'textbox',
                  widthPt: null,
                  borderColor: rgb(0.55, 0.6, 0.7),
                  borderWidthPt: 0.75,
                  fillColor: rgb(0.97, 0.98, 1),
                  blocks: innerBlocks,
                });
              }
            }
          }
        } else if (cln === 'object') {
          recordUnsupported(
            ctx,
            'ole-object',
            'Dokumen berisi objek OLE tersemat yang tidak dapat dieksekusi/dirender penuh di PDF.'
          );
        }
      }
    }
  };

  walkInlineContainer(pEl);
  if (isMathDisplay && pPrParsed.align === undefined) {
    style.align = 'center';
  }

  const outBlocks: DocBlock[] = [];
  if (items.length > 0 || extractedTextboxes.length === 0 || listMarker) {
    outBlocks.push({
      kind: 'paragraph',
      style,
      items,
      listMarker,
      listMarkerColor,
      listHangingPt,
      isMathDisplay,
    });
  }
  outBlocks.push(...extractedTextboxes);
  return { blocks: outBlocks, sectPrEl };
}

function resolveTableStyleChain(
  registry: StylesRegistry,
  tblStyleId: string | null
): TableStyleDef {
  if (!tblStyleId) return {};
  const chain: TableStyleDef[] = [];
  let cursor: string | undefined = tblStyleId;
  const visited = new Set<string>();
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const found = registry.stylesById.get(cursor);
    if (!found) break;
    if (found.tblStyle) chain.unshift(found.tblStyle);
    cursor = found.basedOn;
  }
  const merged: TableStyleDef = {};
  for (const item of chain) {
    if (item.borders) merged.borders = { ...(merged.borders ?? {}), ...item.borders };
    if (item.shadingColor !== undefined) merged.shadingColor = item.shadingColor;
    if (item.cellMar) merged.cellMar = item.cellMar;
  }
  return merged;
}

function parseTableElement(
  tblEl: Element,
  relSource: string,
  ctx: ParseContext
): DocTableBlock {
  ctx.counters.tableCount += 1;
  const tblPr = firstChildElement(tblEl, 'tblPr');
  const tblStyleId = getAttr(tblPr ? firstChildElement(tblPr, 'tblStyle') : null, 'val');
  const inheritedTblStyle = resolveTableStyleChain(ctx.styles, tblStyleId);

  const tblJcRaw = (getAttr(tblPr ? firstChildElement(tblPr, 'jc') : null, 'val') || 'left').toLowerCase();
  const align: 'left' | 'center' | 'right' =
    tblJcRaw === 'center' ? 'center' : tblJcRaw === 'right' || tblJcRaw === 'end' ? 'right' : 'left';

  const tblIndEl = tblPr ? firstChildElement(tblPr, 'tblInd') : null;
  const tblIndW = Number(getAttr(tblIndEl, 'w'));
  const indentPt = Number.isFinite(tblIndW) && tblIndW > 0 ? tblIndW * TWIPS_TO_PT : 0;

  const directBordersEl = tblPr ? firstChildElement(tblPr, 'tblBorders') : null;
  const directBorders = parseTableBordersSet(directBordersEl, ctx.theme);
  const hasAnyTblBorderSpec = Boolean(directBordersEl || inheritedTblStyle.borders);
  const defaultVisibleBorder: BorderSideStyle = {
    visible: true,
    color: DEFAULT_BORDER_COLOR,
    widthPt: 0.55,
    style: 'single',
  };
  const fallbackSide = hasAnyTblBorderSpec ? NONE_BORDER : defaultVisibleBorder;
  const tblBorders = {
    top: directBorders.top ?? inheritedTblStyle.borders?.top ?? fallbackSide,
    bottom: directBorders.bottom ?? inheritedTblStyle.borders?.bottom ?? fallbackSide,
    left: directBorders.left ?? inheritedTblStyle.borders?.left ?? fallbackSide,
    right: directBorders.right ?? inheritedTblStyle.borders?.right ?? fallbackSide,
    insideH: directBorders.insideH ?? inheritedTblStyle.borders?.insideH ?? fallbackSide,
    insideV: directBorders.insideV ?? inheritedTblStyle.borders?.insideV ?? fallbackSide,
  };

  const defaultCellMar = parseCellMargins(
    tblPr ? firstChildElement(tblPr, 'tblCellMar') : null,
    inheritedTblStyle.cellMar ?? { top: 4, bottom: 4, left: 5.4, right: 5.4 }
  );
  const tableShading =
    (tblPr
      ? resolveElementColor(
          firstChildElement(tblPr, 'shd'),
          ctx.theme,
          'fill',
          'themeFill',
          'themeFillTint',
          'themeFillShade'
        )
      : null) ??
    inheritedTblStyle.shadingColor ??
    null;

  let explicitTotalWidthPt: number | null = null;
  let explicitTotalWidthPct: number | null = null;
  const tblWEl = tblPr ? firstChildElement(tblPr, 'tblW') : null;
  if (tblWEl) {
    const wType = (getAttr(tblWEl, 'type') || 'dxa').toLowerCase();
    const wVal = Number(getAttr(tblWEl, 'w'));
    if (wType === 'dxa' && Number.isFinite(wVal) && wVal > 0) {
      explicitTotalWidthPt = wVal * TWIPS_TO_PT;
    } else if (wType === 'pct' && Number.isFinite(wVal) && wVal > 0) {
      explicitTotalWidthPct = Math.max(0.1, Math.min(1.0, wVal / 5000));
    }
  }

  const gridEl = firstChildElement(tblEl, 'tblGrid');
  const rawGridCols = gridEl
    ? childElements(gridEl, 'gridCol').map((c) => {
        const w = Number(getAttr(c, 'w'));
        return Number.isFinite(w) && w > 0 ? w * TWIPS_TO_PT : 0;
      })
    : [];

  const trElements = childElements(tblEl, 'tr');
  const rows: TableRowDef[] = [];
  let maxColsFromRows = rawGridCols.length;
  const inferredColWidths: number[] = [];

  for (let rIdx = 0; rIdx < trElements.length; rIdx += 1) {
    const trEl = trElements[rIdx];
    const trPr = firstChildElement(trEl, 'trPr');
    const isHeader = Boolean(trPr && firstChildElement(trPr, 'tblHeader'));
    const cantSplit = Boolean(trPr && firstChildElement(trPr, 'cantSplit'));
    const trHeightEl = trPr ? firstChildElement(trPr, 'trHeight') : null;
    const trHeightVal = Number(getAttr(trHeightEl, 'val'));
    const hRule = (getAttr(trHeightEl, 'hRule') || 'atLeast').toLowerCase();
    const minHeightPt = Number.isFinite(trHeightVal) && trHeightVal > 0 ? trHeightVal * TWIPS_TO_PT : 0;
    const exactHeightPt = hRule === 'exact' && minHeightPt > 0 ? minHeightPt : null;

    const tcElements = childElements(trEl, 'tc');
    const cells: TableCellDef[] = [];
    let colCursor = 0;

    for (let cIdx = 0; cIdx < tcElements.length; cIdx += 1) {
      const tcEl = tcElements[cIdx];
      const tcPr = firstChildElement(tcEl, 'tcPr');
      const gridSpanVal = Number(getAttr(tcPr ? firstChildElement(tcPr, 'gridSpan') : null, 'val'));
      const gridSpan = Number.isFinite(gridSpanVal) && gridSpanVal > 1 ? Math.floor(gridSpanVal) : 1;
      if (gridSpan > 1) ctx.counters.mergedCellCount += 1;

      const vMergeEl = tcPr ? firstChildElement(tcPr, 'vMerge') : null;
      let vMerge: TableCellDef['vMerge'] = 'none';
      if (vMergeEl) {
        const vmVal = (getAttr(vMergeEl, 'val') || '').toLowerCase();
        vMerge = vmVal === 'restart' ? 'restart' : 'continue';
        if (vMerge === 'continue') ctx.counters.mergedCellCount += 1;
      }

      let explicitWidthPt: number | null = null;
      let explicitWidthPct: number | null = null;
      const tcWEl = tcPr ? firstChildElement(tcPr, 'tcW') : null;
      if (tcWEl) {
        const tType = (getAttr(tcWEl, 'type') || 'dxa').toLowerCase();
        const tVal = Number(getAttr(tcWEl, 'w'));
        if (tType === 'dxa' && Number.isFinite(tVal) && tVal > 0) {
          explicitWidthPt = tVal * TWIPS_TO_PT;
          if (gridSpan === 1 && !inferredColWidths[colCursor]) {
            inferredColWidths[colCursor] = explicitWidthPt;
          }
        } else if (tType === 'pct' && Number.isFinite(tVal) && tVal > 0) {
          explicitWidthPct = Math.max(0.02, Math.min(1.0, tVal / 5000));
          if (gridSpan === 1 && !inferredColWidths[colCursor]) {
            inferredColWidths[colCursor] = explicitWidthPct * 480;
          }
        }
      }

      const shdEl = tcPr ? firstChildElement(tcPr, 'shd') : null;
      const shdVal = (getAttr(shdEl, 'val') || '').toLowerCase();
      const cellShading =
        shdEl && shdVal !== 'nil'
          ? resolveElementColor(shdEl, ctx.theme, 'fill', 'themeFill', 'themeFillTint', 'themeFillShade')
          : null;

      const isFirstRow = rIdx === 0;
      const isLastRow = rIdx === trElements.length - 1;
      const isFirstCol = cIdx === 0;
      const isLastCol = cIdx === tcElements.length - 1;

      const tcBordersRaw = parseTableBordersSet(
        tcPr ? firstChildElement(tcPr, 'tcBorders') : null,
        ctx.theme
      );
      const borders: FourSideBorders = {
        top: tcBordersRaw.top ?? (isFirstRow ? tblBorders.top : tblBorders.insideH),
        bottom: tcBordersRaw.bottom ?? (isLastRow ? tblBorders.bottom : tblBorders.insideH),
        left: tcBordersRaw.left ?? (isFirstCol ? tblBorders.left : tblBorders.insideV),
        right: tcBordersRaw.right ?? (isLastCol ? tblBorders.right : tblBorders.insideV),
      };

      const pad = parseCellMargins(tcPr ? firstChildElement(tcPr, 'tcMar') : null, defaultCellMar);
      const vAlignRaw = (
        getAttr(tcPr ? firstChildElement(tcPr, 'vAlign') : null, 'val') || 'top'
      ).toLowerCase();
      const vAlign: 'top' | 'center' | 'bottom' =
        vAlignRaw === 'center' ? 'center' : vAlignRaw === 'bottom' ? 'bottom' : 'top';

      const cellBlocks = parseXmlBlocksContainer(tcEl, relSource, ctx);
      if (cellBlocks.length === 0) {
        cellBlocks.push({
          kind: 'paragraph',
          style: resolveParagraphStyle(ctx.styles, {}),
          items: [],
        });
      }

      cells.push({
        gridSpan,
        vMerge,
        rowSpan: vMerge === 'continue' ? 0 : 1,
        explicitWidthPt,
        explicitWidthPct,
        shadingColor: cellShading ?? tableShading,
        borders,
        padTopPt: pad.top,
        padBottomPt: pad.bottom,
        padLeftPt: pad.left,
        padRightPt: pad.right,
        vAlign,
        blocks: cellBlocks,
      });

      colCursor += gridSpan;
    }

    maxColsFromRows = Math.max(maxColsFromRows, colCursor);
    rows.push({ isHeader, cantSplit, minHeightPt, exactHeightPt, cells });
  }

  // Compute accurate vertical cell merge rowSpans & adopt bottom border of final merged segment
  const activeVMergeByCol = new Map<number, { rowIdx: number; cell: TableCellDef }>();
  for (let rIdx = 0; rIdx < rows.length; rIdx += 1) {
    const row = rows[rIdx];
    let col = 0;
    for (const cell of row.cells) {
      if (cell.vMerge === 'restart') {
        cell.rowSpan = 1;
        for (let s = 0; s < cell.gridSpan; s += 1) {
          activeVMergeByCol.set(col + s, { rowIdx: rIdx, cell });
        }
      } else if (cell.vMerge === 'continue') {
        const origin = activeVMergeByCol.get(col);
        if (origin) {
          origin.cell.rowSpan = rIdx - origin.rowIdx + 1;
          origin.cell.borders.bottom = cell.borders.bottom;
          cell.rowSpan = 0;
        } else {
          // Orphan continue cell: render normally as single row
          cell.vMerge = 'none';
          cell.rowSpan = 1;
        }
      } else {
        for (let s = 0; s < cell.gridSpan; s += 1) {
          activeVMergeByCol.delete(col + s);
        }
        cell.rowSpan = 1;
      }
      col += cell.gridSpan;
    }
  }

  const colCount = Math.max(1, maxColsFromRows);
  const colWidthsRaw = Array.from({ length: colCount }, (_, idx) => {
    const g = rawGridCols[idx];
    if (g && g > 0) return g;
    const inf = inferredColWidths[idx];
    if (inf && inf > 0) return inf;
    return 100;
  });
  const totalW = colWidthsRaw.reduce((a, b) => a + b, 0) || colCount;
  const colWidthsRatio = colWidthsRaw.map((w) => w / totalW);

  return {
    kind: 'table',
    align,
    indentPt,
    colWidthsRatio,
    explicitTotalWidthPt,
    explicitTotalWidthPct,
    rows,
  };
}

function parseXmlBlocksContainer(
  container: Element,
  relSource: string,
  ctx: ParseContext
): DocBlock[] {
  const blocks: DocBlock[] = [];
  for (let i = 0; i < container.childNodes.length; i += 1) {
    const child = container.childNodes[i];
    if (child.nodeType !== 1) continue;
    const ln = localNameOf(child);
    if (ln === 'p') {
      const parsed = parseParagraphElementWithExtras(child as Element, relSource, ctx);
      blocks.push(...parsed.blocks);
    } else if (ln === 'tbl') {
      blocks.push(parseTableElement(child as Element, relSource, ctx));
    } else if (ln === 'sdt') {
      const sdtContent = firstChildElement(child, 'sdtContent');
      if (sdtContent) {
        blocks.push(...parseXmlBlocksContainer(sdtContent, relSource, ctx));
      }
    }
  }
  return blocks;
}

function parseSectPrConfig(
  sectPrEl: Element | null,
  prev: SectionConfig | null,
  options: DocxRenderOptions
): SectionConfig {
  const fallbackDims = options.pageSize === 'LETTER' ? PageSizes.Letter : PageSizes.A4;
  let pageWidth = prev
    ? prev.pageWidth
    : options.orientation === 'LANDSCAPE'
      ? fallbackDims[1]
      : fallbackDims[0];
  let pageHeight = prev
    ? prev.pageHeight
    : options.orientation === 'LANDSCAPE'
      ? fallbackDims[0]
      : fallbackDims[1];
  let orientation: 'PORTRAIT' | 'LANDSCAPE' = prev
    ? prev.orientation
    : options.orientation === 'LANDSCAPE'
      ? 'LANDSCAPE'
      : 'PORTRAIT';

  if (sectPrEl) {
    const pgSzEl = firstChildElement(sectPrEl, 'pgSz');
    if (pgSzEl) {
      const wTw = Number(getAttr(pgSzEl, 'w'));
      const hTw = Number(getAttr(pgSzEl, 'h'));
      const orientAttr = (getAttr(pgSzEl, 'orient') || '').toLowerCase();
      if (Number.isFinite(wTw) && wTw > 1000 && Number.isFinite(hTw) && hTw > 1000) {
        pageWidth = wTw * TWIPS_TO_PT;
        pageHeight = hTw * TWIPS_TO_PT;
        if (orientAttr === 'landscape' && pageWidth < pageHeight) {
          [pageWidth, pageHeight] = [pageHeight, pageWidth];
        } else if (orientAttr === 'portrait' && pageWidth > pageHeight) {
          [pageWidth, pageHeight] = [pageHeight, pageWidth];
        }
        orientation = pageWidth > pageHeight ? 'LANDSCAPE' : 'PORTRAIT';
      }
    }
  }

  if (options.orientation === 'LANDSCAPE' && pageWidth < pageHeight) {
    [pageWidth, pageHeight] = [pageHeight, pageWidth];
    orientation = 'LANDSCAPE';
  } else if (options.orientation === 'PORTRAIT' && pageWidth > pageHeight) {
    [pageWidth, pageHeight] = [pageHeight, pageWidth];
    orientation = 'PORTRAIT';
  }

  const defaultM =
    typeof options.marginPt === 'number' && Number.isFinite(options.marginPt)
      ? Math.max(18, Math.min(96, options.marginPt))
      : 56;
  let marginTop = prev?.marginTop ?? defaultM;
  let marginBottom = prev?.marginBottom ?? defaultM;
  let marginLeft = prev?.marginLeft ?? defaultM;
  let marginRight = prev?.marginRight ?? defaultM;
  let marginHeader = prev?.marginHeader ?? 28;
  let marginFooter = prev?.marginFooter ?? 28;

  if (sectPrEl) {
    const pgMarEl = firstChildElement(sectPrEl, 'pgMar');
    if (pgMarEl) {
      const readMar = (attr: string, def: number) => {
        const val = Number(getAttr(pgMarEl, attr));
        return Number.isFinite(val) && val >= 0
          ? Math.max(12, Math.min(180, val * TWIPS_TO_PT))
          : def;
      };
      marginTop = readMar('top', marginTop);
      marginBottom = readMar('bottom', marginBottom);
      marginLeft = readMar('left', marginLeft);
      marginRight = readMar('right', marginRight);
      marginHeader = readMar('header', marginHeader);
      marginFooter = readMar('footer', marginFooter);
    }
  }

  let colsCount = 1;
  let colsSpacePt = 24;
  let colsSep = false;
  if (sectPrEl) {
    const colsEl = firstChildElement(sectPrEl, 'cols');
    if (colsEl) {
      const n = Number(getAttr(colsEl, 'num'));
      if (Number.isFinite(n) && n >= 1 && n <= 4) colsCount = Math.floor(n);
      const sp = Number(getAttr(colsEl, 'space'));
      if (Number.isFinite(sp) && sp >= 0) colsSpacePt = Math.min(72, sp * TWIPS_TO_PT);
      colsSep = parseBoolWordVal(colsEl) === true || (getAttr(colsEl, 'sep') || '') === '1';
    }
  }

  const typeRaw = (getAttr(sectPrEl ? firstChildElement(sectPrEl, 'type') : null, 'val') || 'nextPage').toLowerCase();
  const breakType: SectionConfig['breakType'] =
    typeRaw === 'continuous'
      ? 'continuous'
      : typeRaw === 'evenpage'
        ? 'evenPage'
        : typeRaw === 'oddpage'
          ? 'oddPage'
          : 'nextPage';

  const titlePg = Boolean(sectPrEl && parseBoolWordVal(firstChildElement(sectPrEl, 'titlePg')));

  const findRef = (tag: 'headerReference' | 'footerReference', type: string): string | null => {
    if (!sectPrEl) return null;
    for (const el of childElements(sectPrEl, tag)) {
      const t = (getAttr(el, 'type') || 'default').toLowerCase();
      if (t === type) return getAttr(el, 'id');
    }
    return null;
  };

  const hasHeaderRefs = Boolean(sectPrEl && childElements(sectPrEl, 'headerReference').length > 0);
  const hasFooterRefs = Boolean(sectPrEl && childElements(sectPrEl, 'footerReference').length > 0);
  const titlePgChanged = prev ? titlePg !== prev.titlePg : false;

  const hdrDefault = findRef('headerReference', 'default');
  const hdrFirst = findRef('headerReference', 'first');
  const hdrEven = findRef('headerReference', 'even');
  const ftrDefault = findRef('footerReference', 'default');
  const ftrFirst = findRef('footerReference', 'first');
  const ftrEven = findRef('footerReference', 'even');

  return {
    pageWidth,
    pageHeight,
    orientation,
    marginTop,
    marginBottom,
    marginLeft,
    marginRight,
    marginHeader,
    marginFooter,
    colsCount,
    colsSpacePt,
    colsSep,
    breakType,
    titlePg,
    headerDefaultRId: hdrDefault ?? (hasHeaderRefs ? null : prev?.headerDefaultRId ?? null),
    headerFirstRId: hdrFirst ?? (hasHeaderRefs || titlePgChanged ? null : prev?.headerFirstRId ?? null),
    headerEvenRId: hdrEven ?? (hasHeaderRefs ? null : prev?.headerEvenRId ?? null),
    footerDefaultRId: ftrDefault ?? (hasFooterRefs ? null : prev?.footerDefaultRId ?? null),
    footerFirstRId: ftrFirst ?? (hasFooterRefs || titlePgChanged ? null : prev?.footerFirstRId ?? null),
    footerEvenRId: ftrEven ?? (hasFooterRefs ? null : prev?.footerEvenRId ?? null),
  };
}

function parseBodySections(
  bodyEl: Element,
  ctx: ParseContext,
  options: DocxRenderOptions
): ParsedSection[] {
  const sections: ParsedSection[] = [];
  let currentBlocks: DocBlock[] = [];
  let prevCfg: SectionConfig | null = null;

  const pushBlocksFromNode = (node: Node) => {
    if (node.nodeType !== 1) return;
    const ln = localNameOf(node);
    if (ln === 'p') {
      const parsed = parseParagraphElementWithExtras(node as Element, 'word/document.xml', ctx);
      currentBlocks.push(...parsed.blocks);
      if (parsed.sectPrEl) {
        const cfg = parseSectPrConfig(parsed.sectPrEl, prevCfg, options);
        sections.push({ config: cfg, blocks: currentBlocks });
        prevCfg = cfg;
        currentBlocks = [];
      }
    } else if (ln === 'tbl') {
      currentBlocks.push(parseTableElement(node as Element, 'word/document.xml', ctx));
    } else if (ln === 'sdt') {
      const sdtContent = firstChildElement(node, 'sdtContent');
      if (sdtContent) {
        for (let k = 0; k < sdtContent.childNodes.length; k += 1) {
          pushBlocksFromNode(sdtContent.childNodes[k]);
        }
      }
    }
  };

  for (let i = 0; i < bodyEl.childNodes.length; i += 1) {
    pushBlocksFromNode(bodyEl.childNodes[i]);
  }

  const finalSectPr = firstChildElement(bodyEl, 'sectPr');
  if (currentBlocks.length > 0 || sections.length === 0) {
    const cfg = parseSectPrConfig(finalSectPr, prevCfg, options);
    sections.push({ config: cfg, blocks: currentBlocks });
  } else if (finalSectPr && sections.length > 0) {
    // Empty trailing section ignored unless it carries distinct blocks
  }

  return sections;
}

function selectPdfFont(style: ResolvedRunStyle, fonts: FontBundle): PDFFont {
  if (style.family === 'mono') {
    return style.bold ? fonts.mono.bold : fonts.mono.regular;
  }
  const fam = style.family === 'serif' ? fonts.serif : fonts.sans;
  if (style.bold && style.italic) return fam.boldItalic;
  if (style.bold) return fam.bold;
  if (style.italic) return fam.italic;
  return fam.regular;
}

function effectiveFontSize(style: ResolvedRunStyle): number {
  let sz = style.fontSizePt;
  if (style.vertAlign === 'superscript' || style.vertAlign === 'subscript') {
    sz = Math.max(5.5, sz * 0.66);
  } else if (style.smallCaps) {
    sz = Math.max(6, sz * 0.84);
  }
  return sz;
}

interface LaidOutChunk {
  kind: 'text' | 'space' | 'tab';
  text: string;
  font: PDFFont;
  widthPt: number;
  drawSizePt: number;
  style: ResolvedRunStyle;
  leader?: TabStopDef['leader'];
  targetAlign?: TabStopDef['val'];
  footnoteId?: string;
}

interface LaidOutLine {
  chunks: LaidOutChunk[];
  widthPt: number;
  maxFontSizePt: number;
  lineHeightPt: number;
  hardEnded: boolean;
  footnoteIds: string[];
  hasExplicitTab: boolean;
}

type ParagraphFlowSegment =
  | { kind: 'lines'; lines: LaidOutLine[]; isFirstSegment: boolean }
  | { kind: 'image'; item: ImageInlineItem }
  | { kind: 'pageBreak' }
  | { kind: 'columnBreak' };

function breakLongWord(
  word: string,
  font: PDFFont,
  sizePt: number,
  maxWidth: number
): string[] {
  const parts: string[] = [];
  let current = '';
  for (const ch of word) {
    const candidate = current + ch;
    if (safeMeasureText(font, candidate, sizePt) <= maxWidth || current.length === 0) {
      current = candidate;
    } else {
      parts.push(current);
      current = ch;
    }
  }
  if (current) parts.push(current);
  return parts;
}

function layoutParagraphFlow(
  block: DocParagraphBlock,
  fonts: FontBundle,
  availWidthPt: number,
  glyphCounter: GlyphCounterRef,
  fieldValues?: { pageNumber?: number; totalPages?: number; dateText?: string; titleText?: string },
  lineWidthResolver?: (lineIndex: number) => number
): {
  segments: ParagraphFlowSegment[];
  floatingImages: ImageInlineItem[];
  totalLines: number;
} {
  const effectiveMaxWidth = Math.max(
    36,
    availWidthPt - block.style.indentLeftPt - block.style.indentRightPt
  );
  const firstLineWidth = Math.max(36, effectiveMaxWidth - block.style.firstLineIndentPt);

  const calcLineHeight = (fontPt: number) => {
    if (block.style.exactLinePt) {
      return block.style.lineRule === 'exact'
        ? Math.max(fontPt * 0.95, block.style.exactLinePt)
        : Math.max(fontPt + 2.5, block.style.exactLinePt);
    }
    return Math.max(fontPt * block.style.lineHeightMultiplier, fontPt + 2.5);
  };

  const segments: ParagraphFlowSegment[] = [];
  const floatingImages: ImageInlineItem[] = [];
  let pendingLines: LaidOutLine[] = [];
  let totalLines = 0;
  let firstLineEmitted = false;

  let currentChunks: LaidOutChunk[] = [];
  let currentWidth = 0;
  let currentFootnotes: string[] = [];
  let currentHasTab = false;

  const currentLineLimit = () => {
    const resolved = lineWidthResolver ? lineWidthResolver(totalLines) : undefined;
    if (resolved !== undefined) {
      const base = Math.max(36, resolved - block.style.indentLeftPt - block.style.indentRightPt);
      return totalLines === 0 ? Math.max(36, base - block.style.firstLineIndentPt) : base;
    }
    return totalLines === 0 ? firstLineWidth : effectiveMaxWidth;
  };

  const flushLine = (hardEnded: boolean) => {
    while (
      currentChunks.length > 0 &&
      currentChunks[currentChunks.length - 1].kind === 'space'
    ) {
      const removed = currentChunks.pop()!;
      currentWidth -= removed.widthPt;
    }
    const maxFs = currentChunks.reduce(
      (mx, ch) => Math.max(mx, ch.style.fontSizePt),
      block.style.defaultRun.fontSizePt
    );
    pendingLines.push({
      chunks: currentChunks,
      widthPt: Math.max(0, currentWidth),
      maxFontSizePt: maxFs,
      lineHeightPt: calcLineHeight(maxFs),
      hardEnded,
      footnoteIds: currentFootnotes,
      hasExplicitTab: currentHasTab,
    });
    totalLines += 1;
    currentChunks = [];
    currentWidth = 0;
    currentFootnotes = [];
    currentHasTab = false;
  };

  const flushLinesSegment = () => {
    if (pendingLines.length > 0) {
      segments.push({
        kind: 'lines',
        lines: pendingLines,
        isFirstSegment: !firstLineEmitted,
      });
      firstLineEmitted = true;
      pendingLines = [];
    }
  };

  const findNextTabStop = (cursorFromMarginPt: number): { stopPt: number; val: TabStopDef['val']; leader: TabStopDef['leader'] } => {
    for (const t of block.style.tabs) {
      if (t.val !== 'clear' && t.posPt > cursorFromMarginPt + 1) {
        return { stopPt: t.posPt, val: t.val, leader: t.leader };
      }
    }
    // Default Word 0.5 inch (36 pt) tab grid
    const nextGrid = (Math.floor(cursorFromMarginPt / 36) + 1) * 36;
    return { stopPt: nextGrid, val: 'left', leader: 'none' };
  };

  for (let idx = 0; idx < block.items.length; idx += 1) {
    const item = block.items[idx];
    if (item.kind === 'pageBreak') {
      if (currentChunks.length > 0) flushLine(true);
      flushLinesSegment();
      segments.push({ kind: 'pageBreak' });
      continue;
    }
    if (item.kind === 'columnBreak') {
      if (currentChunks.length > 0) flushLine(true);
      flushLinesSegment();
      segments.push({ kind: 'columnBreak' });
      continue;
    }
    if (item.kind === 'lineBreak') {
      flushLine(true);
      continue;
    }
    if (item.kind === 'image') {
      if (item.floating) {
        floatingImages.push(item);
      } else {
        if (currentChunks.length > 0) flushLine(true);
        flushLinesSegment();
        segments.push({ kind: 'image', item });
      }
      continue;
    }
    if (item.kind === 'tab') {
      const font = selectPdfFont(item.style, fonts);
      const drawSize = effectiveFontSize(item.style);
      const lineStartOffset =
        block.style.indentLeftPt + (totalLines === 0 ? block.style.firstLineIndentPt : 0);
      const cursorFromMargin = lineStartOffset + currentWidth;
      const nextTab = findNextTabStop(cursorFromMargin);
      const limit = currentLineLimit();

      // For right/center aligned tab stops, measure upcoming text until next tab/break
      let tabAdvance = Math.max(8, nextTab.stopPt - cursorFromMargin);
      if (nextTab.val === 'right' || nextTab.val === 'center' || nextTab.val === 'decimal') {
        let aheadW = 0;
        for (let k = idx + 1; k < block.items.length; k += 1) {
          const nxt = block.items[k];
          if (nxt.kind === 'tab' || nxt.kind === 'lineBreak' || nxt.kind === 'pageBreak' || nxt.kind === 'columnBreak' || nxt.kind === 'image') {
            break;
          }
          const nf = selectPdfFont(nxt.style, fonts);
          const ns = effectiveFontSize(nxt.style);
          let tStr = nxt.text;
          if (nxt.fieldType === 'PAGE' && fieldValues?.pageNumber !== undefined) tStr = String(fieldValues.pageNumber);
          else if (nxt.fieldType === 'NUMPAGES' && fieldValues?.totalPages !== undefined) tStr = String(fieldValues.totalPages);
          if (nextTab.val === 'decimal') {
            const dotPos = tStr.search(/[.,]/);
            if (dotPos >= 0) {
              const segs = resolveGlyphRuns(tStr.slice(0, dotPos), nf, fonts.symbolFallback, { substituted: 0 });
              for (const sg of segs) aheadW += safeMeasureText(sg.font, sg.text, ns);
              break;
            }
          }
          const segs = resolveGlyphRuns(tStr, nf, fonts.symbolFallback, { substituted: 0 });
          for (const sg of segs) aheadW += safeMeasureText(sg.font, sg.text, ns);
        }
        const rawTarget = Math.min(lineStartOffset + limit, nextTab.stopPt);
        if (nextTab.val === 'right' || nextTab.val === 'decimal') {
          tabAdvance = Math.max(6, rawTarget - cursorFromMargin - aheadW);
        } else if (nextTab.val === 'center') {
          tabAdvance = Math.max(6, rawTarget - cursorFromMargin - aheadW / 2);
        }
      }

      if (currentWidth + tabAdvance > limit && currentChunks.length > 0 && nextTab.val === 'left') {
        tabAdvance = Math.max(8, limit - currentWidth);
      }
      currentChunks.push({
        kind: 'tab',
        text: ' ',
        font,
        widthPt: tabAdvance,
        drawSizePt: drawSize,
        style: item.style,
        leader: nextTab.leader,
        targetAlign: nextTab.val,
      });
      currentWidth += tabAdvance;
      currentHasTab = true;
      continue;
    }

    const primaryFont = selectPdfFont(item.style, fonts);
    const drawSize = effectiveFontSize(item.style);
    let rawText = item.text;
    if (item.fieldType === 'PAGE' && fieldValues?.pageNumber !== undefined) {
      rawText = String(fieldValues.pageNumber);
    } else if (item.fieldType === 'NUMPAGES' && fieldValues?.totalPages !== undefined) {
      rawText = String(fieldValues.totalPages);
    } else if (item.fieldType === 'DATE' && fieldValues?.dateText) {
      rawText = fieldValues.dateText;
    } else if (item.fieldType === 'TITLE' && fieldValues?.titleText) {
      rawText = fieldValues.titleText;
    }

    const glyphRuns = resolveGlyphRuns(rawText, primaryFont, fonts.symbolFallback, glyphCounter);
    if (glyphRuns.length === 0) continue;

    if (item.kind === 'space') {
      if (currentChunks.length === 0) continue;
      const spFont = glyphRuns[0].font;
      const spText = glyphRuns.map((g) => g.text).join('');
      const w = safeMeasureText(spFont, spText, drawSize);
      if (currentWidth + w <= currentLineLimit()) {
        currentChunks.push({
          kind: 'space',
          text: spText,
          font: spFont,
          widthPt: w,
          drawSizePt: drawSize,
          style: item.style,
        });
        currentWidth += w;
      } else {
        flushLine(false);
      }
      continue;
    }

    // Measure complete word across fallback font runs so we don't split a word mid-symbol
    let totalWordW = 0;
    const measuredRuns = glyphRuns.map((g) => {
      const w = safeMeasureText(g.font, g.text, drawSize);
      totalWordW += w;
      return { ...g, widthPt: w };
    });

    const limit = currentLineLimit();
    if (currentWidth + totalWordW <= limit) {
      for (const mr of measuredRuns) {
        currentChunks.push({
          kind: 'text',
          text: mr.text,
          font: mr.font,
          widthPt: mr.widthPt,
          drawSizePt: drawSize,
          style: item.style,
          footnoteId: item.footnoteId,
        });
      }
      if (item.footnoteId) currentFootnotes.push(item.footnoteId);
      currentWidth += totalWordW;
    } else if (totalWordW > limit) {
      if (currentChunks.length > 0) flushLine(false);
      for (const mr of measuredRuns) {
        const pieces = breakLongWord(mr.text, mr.font, drawSize, currentLineLimit());
        for (let pi = 0; pi < pieces.length; pi += 1) {
          const piece = pieces[pi];
          const pw = safeMeasureText(mr.font, piece, drawSize);
          if (currentWidth + pw > currentLineLimit() && currentChunks.length > 0) {
            flushLine(false);
          }
          currentChunks.push({
            kind: 'text',
            text: piece,
            font: mr.font,
            widthPt: pw,
            drawSizePt: drawSize,
            style: item.style,
            footnoteId: item.footnoteId,
          });
          currentWidth += pw;
          if (pi < pieces.length - 1) flushLine(false);
        }
      }
      if (item.footnoteId) currentFootnotes.push(item.footnoteId);
    } else {
      flushLine(false);
      for (const mr of measuredRuns) {
        currentChunks.push({
          kind: 'text',
          text: mr.text,
          font: mr.font,
          widthPt: mr.widthPt,
          drawSizePt: drawSize,
          style: item.style,
          footnoteId: item.footnoteId,
        });
      }
      if (item.footnoteId) currentFootnotes.push(item.footnoteId);
      currentWidth += totalWordW;
    }
  }

  if (currentChunks.length > 0 || (pendingLines.length === 0 && segments.length === 0)) {
    flushLine(true);
  }
  flushLinesSegment();

  return { segments, floatingImages, totalLines };
}

function addPdfLinkAnnotation(
  pdfDoc: PDFDocument,
  page: PDFPage,
  rect: [number, number, number, number],
  url: string
): void {
  try {
    const context = pdfDoc.context;
    const linkDict = context.obj({
      Type: PDFName.of('Annot'),
      Subtype: PDFName.of('Link'),
      Rect: rect,
      Border: [0, 0, 0],
      A: {
        Type: PDFName.of('Action'),
        S: PDFName.of('URI'),
        URI: PDFString.of(url),
      },
    });
    const linkRef = context.register(linkDict);
    const existingAnnots = page.node.lookup(PDFName.of('Annots'));
    if (existingAnnots instanceof PDFArray) {
      existingAnnots.push(linkRef);
    } else {
      page.node.set(PDFName.of('Annots'), context.obj([linkRef]));
    }
  } catch {
    // Non-fatal annotation fallback
  }
}

function drawStyledLineSegment(
  page: PDFPage,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  border: BorderSideStyle
): void {
  if (!border.visible || border.widthPt <= 0) return;
  const dashArray =
    border.style === 'dotted'
      ? [border.widthPt, border.widthPt * 2]
      : border.style === 'dashed'
        ? [border.widthPt * 4, border.widthPt * 2.5]
        : undefined;

  if (border.style === 'double') {
    const isHoriz = Math.abs(y1 - y2) < 0.01;
    const gap = Math.max(1.2, border.widthPt * 1.1);
    const half = Math.max(0.35, border.widthPt * 0.55);
    if (isHoriz) {
      page.drawLine({ start: { x: x1, y: y1 + gap * 0.5 }, end: { x: x2, y: y2 + gap * 0.5 }, thickness: half, color: border.color });
      page.drawLine({ start: { x: x1, y: y1 - gap * 0.5 }, end: { x: x2, y: y2 - gap * 0.5 }, thickness: half, color: border.color });
    } else {
      page.drawLine({ start: { x: x1 - gap * 0.5, y: y1 }, end: { x: x2 - gap * 0.5, y: y2 }, thickness: half, color: border.color });
      page.drawLine({ start: { x: x1 + gap * 0.5, y: y1 }, end: { x: x2 + gap * 0.5, y: y2 }, thickness: half, color: border.color });
    }
    return;
  }

  page.drawLine({
    start: { x: x1, y: y1 },
    end: { x: x2, y: y2 },
    thickness: border.widthPt,
    color: border.color,
    dashArray,
  });
}

function drawImageWithOptionalCrop(
  page: PDFPage,
  img: PDFImage,
  x: number,
  y: number,
  drawW: number,
  drawH: number,
  crop?: ImageCropRect
): void {
  if (!crop) {
    page.drawImage(img, { x, y, width: drawW, height: drawH });
    return;
  }
  const visFracW = Math.max(0.04, 1 - crop.left - crop.right);
  const visFracH = Math.max(0.04, 1 - crop.top - crop.bottom);
  const fullW = drawW / visFracW;
  const fullH = drawH / visFracH;
  const imgX = x - crop.left * fullW;
  const imgY = y - crop.bottom * fullH;

  page.pushOperators(pushGraphicsState(), rectangle(x, y, drawW, drawH), clip(), endPath());
  page.drawImage(img, { x: imgX, y: imgY, width: fullW, height: fullH });
  page.pushOperators(popGraphicsState());
}

function drawLaidOutLine(
  pdfDoc: PDFDocument,
  page: PDFPage,
  line: LaidOutLine,
  baseX: number,
  availWidthPt: number,
  baselineY: number,
  paraStyle: ResolvedParagraphStyle,
  isFirstLine: boolean,
  isLastLine: boolean,
  fonts: FontBundle,
  glyphCounter: GlyphCounterRef,
  listMarker?: string,
  listMarkerColor?: RGB,
  listHangingPt?: number
): void {
  const indentOffset =
    paraStyle.indentLeftPt + (isFirstLine ? paraStyle.firstLineIndentPt : 0);
  const lineBoxLeft = baseX + indentOffset;
  const lineBoxWidth = Math.max(20, availWidthPt - indentOffset - paraStyle.indentRightPt);

  if (isFirstLine && listMarker) {
    const markerPrimary = selectPdfFont({ ...paraStyle.defaultRun, bold: false, italic: false }, fonts);
    const markerRuns = resolveGlyphRuns(listMarker, markerPrimary, fonts.symbolFallback, glyphCounter);
    const markerSize = paraStyle.defaultRun.fontSizePt;
    const markerW = markerRuns.reduce((s, r) => s + safeMeasureText(r.font, r.text, markerSize), 0);
    const gap = Math.max(listHangingPt ?? 14, markerW + 4);
    let markerX = Math.max(baseX, lineBoxLeft - gap);
    for (const mr of markerRuns) {
      page.drawText(mr.text, {
        x: markerX,
        y: baselineY,
        size: markerSize,
        font: mr.font,
        color: listMarkerColor ?? paraStyle.defaultRun.color,
      });
      markerX += safeMeasureText(mr.font, mr.text, markerSize);
    }
  }

  let drawX = lineBoxLeft;
  let extraSpacePerGap = 0;

  if (paraStyle.align === 'center' && !line.hasExplicitTab) {
    drawX = lineBoxLeft + Math.max(0, (lineBoxWidth - line.widthPt) / 2);
  } else if (paraStyle.align === 'right' && !line.hasExplicitTab) {
    drawX = lineBoxLeft + Math.max(0, lineBoxWidth - line.widthPt);
  } else if (
    paraStyle.align === 'justify' &&
    !isLastLine &&
    !line.hardEnded &&
    !line.hasExplicitTab &&
    line.chunks.length > 1
  ) {
    const spaceCount = line.chunks.filter((c) => c.kind === 'space').length;
    if (spaceCount > 0 && line.widthPt < lineBoxWidth) {
      extraSpacePerGap = Math.min(18, (lineBoxWidth - line.widthPt) / spaceCount);
    }
  }

  let cursorX = drawX;
  for (const ch of line.chunks) {
    const advance = ch.widthPt + (ch.kind === 'space' ? extraSpacePerGap : 0);

    if (ch.kind === 'tab' && ch.leader && ch.leader !== 'none' && advance > 6) {
      const leaderChar = ch.leader === 'dot' ? '.' : ch.leader === 'hyphen' ? '-' : '_';
      const lw = safeMeasureText(ch.font, leaderChar, ch.drawSizePt);
      if (lw > 0.5) {
        const count = Math.max(1, Math.floor((advance - 4) / (lw * (ch.leader === 'dot' ? 1.5 : 1.0))));
        const step = (advance - 4) / count;
        for (let k = 0; k < count; k += 1) {
          page.drawText(leaderChar, {
            x: cursorX + 2 + k * step,
            y: baselineY,
            size: ch.drawSizePt,
            font: ch.font,
            color: ch.style.color,
          });
        }
      }
      cursorX += advance;
      continue;
    }

    const yShift =
      ch.style.vertAlign === 'superscript'
        ? ch.style.fontSizePt * 0.36
        : ch.style.vertAlign === 'subscript'
          ? -ch.style.fontSizePt * 0.18
          : 0;
    const textY = baselineY + yShift;

    if (ch.style.highlightColor && (ch.kind === 'text' || ch.text.trim())) {
      page.drawRectangle({
        x: cursorX,
        y: textY - ch.drawSizePt * 0.22,
        width: advance,
        height: ch.drawSizePt * 1.18,
        color: ch.style.highlightColor,
      });
    }

    if (ch.kind === 'text' && ch.text) {
      page.drawText(ch.text, {
        x: cursorX,
        y: textY,
        size: ch.drawSizePt,
        font: ch.font,
        color: ch.style.color,
      });

      if (ch.style.underline) {
        const uColor = ch.style.underlineColor ?? ch.style.color;
        const thick = Math.max(0.45, ch.drawSizePt * 0.055);
        page.drawLine({
          start: { x: cursorX, y: textY - 1.5 },
          end: { x: cursorX + ch.widthPt, y: textY - 1.5 },
          thickness: thick,
          color: uColor,
        });
        if (ch.style.underlineDouble) {
          page.drawLine({
            start: { x: cursorX, y: textY - 3.0 },
            end: { x: cursorX + ch.widthPt, y: textY - 3.0 },
            thickness: thick,
            color: uColor,
          });
        }
      }

      if (ch.style.strike) {
        const thick = Math.max(0.45, ch.drawSizePt * 0.055);
        const strikeY = textY + ch.drawSizePt * 0.3;
        if (ch.style.doubleStrike) {
          page.drawLine({ start: { x: cursorX, y: strikeY + 0.9 }, end: { x: cursorX + ch.widthPt, y: strikeY + 0.9 }, thickness: thick, color: ch.style.color });
          page.drawLine({ start: { x: cursorX, y: strikeY - 0.9 }, end: { x: cursorX + ch.widthPt, y: strikeY - 0.9 }, thickness: thick, color: ch.style.color });
        } else {
          page.drawLine({ start: { x: cursorX, y: strikeY }, end: { x: cursorX + ch.widthPt, y: strikeY }, thickness: thick, color: ch.style.color });
        }
      }

      if (ch.style.linkUrl) {
        addPdfLinkAnnotation(
          pdfDoc,
          page,
          [cursorX, textY - 2, cursorX + ch.widthPt, textY + ch.drawSizePt],
          ch.style.linkUrl
        );
      }
    }

    cursorX += advance;
  }
}

function computeLineBandForFloats(
  baseX: number,
  baseWidth: number,
  lineTopY: number,
  lineBottomY: number,
  exclusions: FloatExclusion[]
): { x: number; width: number } {
  let left = baseX;
  let right = baseX + baseWidth;
  for (const ex of exclusions) {
    if (lineBottomY >= ex.topY || lineTopY <= ex.bottomY) continue;
    const overlapLeft = ex.leftX - left;
    const overlapRight = right - ex.rightX;
    if (ex.leftX <= left + 4 && ex.rightX < right - 36) {
      left = Math.max(left, ex.rightX);
    } else if (ex.rightX >= right - 4 && ex.leftX > left + 36) {
      right = Math.min(right, ex.leftX);
    } else if (overlapRight >= overlapLeft && right - ex.rightX >= 44) {
      left = Math.max(left, ex.rightX);
    } else if (ex.leftX - left >= 44) {
      right = Math.min(right, ex.leftX);
    }
  }
  return { x: left, width: Math.max(36, right - left) };
}

export async function renderDocxToPdfBuffer(
  docxBuffer: Buffer,
  options: DocxRenderOptions = {}
): Promise<DocxRenderResult> {
  const warnings: string[] = [];
  const zip = await JSZip.loadAsync(docxBuffer);

  const entryNames = Object.keys(zip.files);
  if (entryNames.length > MAX_RENDER_ZIP_ENTRIES) {
    throw new Error(`Dokumen .docx ditolak: jumlah entry (${entryNames.length}) melebihi batas aman.`);
  }
  let uncompressedAccumulator = 0;
  for (const name of entryNames) {
    if (name.includes('..') || name.startsWith('/')) {
      throw new Error(`Dokumen .docx ditolak: path entry tidak aman (${name}).`);
    }
    const f = zip.files[name];
    if (!f.dir) {
      const approxLen = (await f.async('nodebuffer')).length;
      uncompressedAccumulator += approxLen;
      if (uncompressedAccumulator > MAX_RENDER_ZIP_BYTES) {
        throw new Error('Dokumen .docx ditolak: ukuran ekstrak melebihi batas aman 50 MB.');
      }
    }
  }

  const readZipText = async (entryPath: string): Promise<string | null> => {
    const file = zip.file(entryPath);
    if (!file) return null;
    return file.async('text');
  };

  const documentXml = await readZipText('word/document.xml');
  if (!documentXml) {
    throw new Error('Struktur .docx tidak valid: word/document.xml tidak ditemukan.');
  }

  const theme = parseThemeXml(await readZipText('word/theme/theme1.xml'));
  const styles = parseStylesXml(await readZipText('word/styles.xml'), theme);
  const numbering = parseNumberingXml(await readZipText('word/numbering.xml'), theme);
  const settingsXml = await readZipText('word/settings.xml');
  const evenAndOddHeaders = Boolean(
    settingsXml && /<\s*(?:\w+:)?evenAndOddHeaders(?:\s|\/|>)/i.test(settingsXml)
  );

  // Extract optional document title from core.xml
  let docTitle = options.title || '';
  const coreXml = await readZipText('docProps/core.xml');
  if (!docTitle && coreXml) {
    try {
      const coreDom = new DOMParser().parseFromString(coreXml, 'text/xml');
      const titleEl = findDescendants(coreDom.documentElement, 'title')[0];
      if (titleEl?.textContent?.trim()) docTitle = titleEl.textContent.trim();
    } catch {
      // Ignore malformed core.xml
    }
  }

  const relsBySource = new Map<string, Map<string, string>>();
  relsBySource.set(
    'word/document.xml',
    parseRelationshipsXml(await readZipText('word/_rels/document.xml.rels'), 'word')
  );

  const footnotes = new Map<string, DocBlock[]>();
  const parseCtx: ParseContext = {
    styles,
    theme,
    numbering,
    listCounters: new Map(),
    relsBySource,
    footnotes,
    warnings,
    warnedKeys: new Set(),
    unsupportedSet: new Set(),
    counters: {
      tableCount: 0,
      mergedCellCount: 0,
      imageCount: 0,
      floatingImageCount: 0,
      croppedImageCount: 0,
      mathCount: 0,
      hyperlinkCount: 0,
      textboxCount: 0,
      footnoteCount: 0,
    },
  };

  // Parse footnotes if present
  const footnotesXml = await readZipText('word/footnotes.xml');
  if (footnotesXml) {
    try {
      const fnRels = parseRelationshipsXml(
        await readZipText('word/_rels/footnotes.xml.rels'),
        'word'
      );
      relsBySource.set('word/footnotes.xml', fnRels);
      const fnDom = new DOMParser().parseFromString(footnotesXml, 'text/xml');
      for (const fnEl of childElements(fnDom.documentElement, 'footnote')) {
        const fnType = (getAttr(fnEl, 'type') || '').toLowerCase();
        if (fnType === 'separator' || fnType === 'continuationseparator' || fnType === 'continuationnotice') {
          continue;
        }
        const fnId = getAttr(fnEl, 'id');
        if (!fnId) continue;
        const blocks = parseXmlBlocksContainer(fnEl, 'word/footnotes.xml', parseCtx);
        if (blocks.length > 0) footnotes.set(fnId, blocks);
      }
    } catch {
      // Ignore malformed footnotes.xml
    }
  }

  const docDom = new DOMParser().parseFromString(documentXml, 'text/xml');
  const bodyEl = firstChildElement(docDom.documentElement, 'body');
  if (!bodyEl) {
    throw new Error('Struktur .docx tidak valid: elemen <w:body> tidak ditemukan.');
  }

  const sections = parseBodySections(bodyEl, parseCtx, options);
  const docRels = relsBySource.get('word/document.xml')!;

  // Load all distinct header & footer parts referenced across sections
  const headerFooterBlocksByRId = new Map<string, DocBlock[]>();
  const loadHeaderFooterPart = async (rId: string | null) => {
    if (!rId || headerFooterBlocksByRId.has(rId)) return;
    const targetPath = docRels.get(rId);
    if (!targetPath) return;
    const relFilePath = path.posix.join(
      path.posix.dirname(targetPath),
      '_rels',
      `${path.posix.basename(targetPath)}.rels`
    );
    relsBySource.set(
      targetPath,
      parseRelationshipsXml(await readZipText(relFilePath), path.posix.dirname(targetPath))
    );
    const xml = await readZipText(targetPath);
    if (!xml) return;
    try {
      const parsed = new DOMParser().parseFromString(xml, 'text/xml');
      if (parsed.documentElement) {
        const savedCounters = parseCtx.listCounters;
        parseCtx.listCounters = new Map();
        const blocks = parseXmlBlocksContainer(parsed.documentElement, targetPath, parseCtx);
        parseCtx.listCounters = savedCounters;
        headerFooterBlocksByRId.set(rId, blocks);
      }
    } catch {
      // Ignore malformed header/footer xml
    }
  };

  for (const sec of sections) {
    await loadHeaderFooterPart(sec.config.headerDefaultRId);
    await loadHeaderFooterPart(sec.config.headerFirstRId);
    await loadHeaderFooterPart(sec.config.headerEvenRId);
    await loadHeaderFooterPart(sec.config.footerDefaultRId);
    await loadHeaderFooterPart(sec.config.footerFirstRId);
    await loadHeaderFooterPart(sec.config.footerEvenRId);
  }

  // Create PDF document & embed Unicode TTF fonts (fallback WinAnsi only if none available)
  const pdfDoc = await PDFDocument.create();
  if (docTitle) pdfDoc.setTitle(docTitle);
  pdfDoc.setProducer('WA AGENT High-Fidelity OOXML PDF Renderer');
  pdfDoc.setCreator('WA AGENT');

  const fonts = await loadFontBundle(pdfDoc, warnings);
  const glyphCounter: GlyphCounterRef = { substituted: 0 };

  // Pre-embed all images across sections, headers, footers, textboxes, nested tables & footnotes
  const embeddedImages = new Map<string, PDFImage>();
  const imageDpiByPath = new Map<string, { dpiX: number; dpiY: number }>();
  const pendingImagePromises: Array<Promise<void>> = [];
  const queuedMediaPaths = new Set<string>();

  const extractImageDpi = (buf: Buffer, isPng: boolean, isJpg: boolean): { dpiX: number; dpiY: number } => {
    const clampDpi = (val: number): number | null =>
      Number.isFinite(val) && val >= 24 && val <= 1200 ? val : null;

    if (isPng && buf.length > 33) {
      let off = 8;
      while (off + 12 <= buf.length) {
        const len = buf.readUInt32BE(off);
        const type = buf.subarray(off + 4, off + 8).toString('ascii');
        const dataOff = off + 8;
        if (type === 'pHYs' && len === 9 && dataOff + 9 <= buf.length) {
          const ppuX = buf.readUInt32BE(dataOff);
          const ppuY = buf.readUInt32BE(dataOff + 4);
          const unit = buf[dataOff + 8];
          if (unit === 1) {
            const dx = clampDpi(Math.round(ppuX * 0.0254));
            const dy = clampDpi(Math.round(ppuY * 0.0254));
            if (dx && dy) return { dpiX: dx, dpiY: dy };
          }
          break;
        }
        if (type === 'IDAT' || type === 'IEND') break;
        off += 12 + len;
      }
    }

    if (isJpg && buf.length > 20) {
      let off = 2;
      while (off + 4 <= buf.length) {
        if (buf[off] !== 0xff) break;
        const marker = buf[off + 1];
        if (marker === 0xda || marker === 0xd9) break;
        if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
          off += 2;
          continue;
        }
        const segLen = buf.readUInt16BE(off + 2);
        if (segLen < 2 || off + 2 + segLen > buf.length) break;
        if (marker === 0xe0 && segLen >= 14 && buf.subarray(off + 4, off + 9).toString('ascii') === 'JFIF\0') {
          const units = buf[off + 11];
          const xd = buf.readUInt16BE(off + 12);
          const yd = buf.readUInt16BE(off + 14);
          const mult = units === 1 ? 1 : units === 2 ? 2.54 : 0;
          if (mult > 0) {
            const dx = clampDpi(Math.round(xd * mult));
            const dy = clampDpi(Math.round(yd * mult));
            if (dx && dy) return { dpiX: dx, dpiY: dy };
          }
        }
        off += 2 + segLen;
      }
    }

    return { dpiX: 96, dpiY: 96 };
  };

  const loadAndEmbedImage = (mediaPath: string): void => {
    if (queuedMediaPaths.has(mediaPath)) return;
    queuedMediaPaths.add(mediaPath);
    pendingImagePromises.push(
      (async () => {
        const file = zip.file(mediaPath);
        if (!file) {
          recordWarningOnce(
            parseCtx,
            `missing-img:${mediaPath}`,
            `File media gambar tidak ditemukan di arsip .docx: ${path.basename(mediaPath)}`
          );
          return;
        }
        const buf = await file.async('nodebuffer');
        if (buf.length < 8) return;
        const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
        const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
        imageDpiByPath.set(mediaPath, extractImageDpi(buf, isPng, isJpg));
        try {
          if (isPng) {
            embeddedImages.set(mediaPath, await pdfDoc.embedPng(buf));
          } else if (isJpg) {
            embeddedImages.set(mediaPath, await pdfDoc.embedJpg(buf));
          } else {
            await withTempWorkspace(
              { feature: 'docx-image-convert', prefix: 'cuyara-docx-img-' },
              async ({ path: tmpDir }) => {
                const ext = path.extname(mediaPath) || '.img';
                const inPath = path.join(tmpDir, `in${ext}`);
                const outPath = path.join(tmpDir, 'out.png');
                fs.writeFileSync(inPath, buf);
                let ok = await convertImageViaHost({
                  inputPath: inPath,
                  outputPath: outPath,
                  format: 'png',
                });
                if (!ok && isMediaBinaryAvailable('ffmpeg')) {
                  await runMediaCommand('ffmpeg', ['-y', '-i', inPath, '-frames:v', '1', outPath], {
                    timeoutMs: 10_000,
                  });
                  ok = fs.existsSync(outPath);
                }
                if (ok && fs.existsSync(outPath)) {
                  const converted = fs.readFileSync(outPath);
                  if (converted.length > 8) {
                    embeddedImages.set(mediaPath, await pdfDoc.embedPng(converted));
                  } else {
                    recordUnsupported(
                      parseCtx,
                      `image-format:${ext.toLowerCase()}`,
                      `Format gambar tersemat tidak didukung di PDF: ${path.basename(mediaPath)}`
                    );
                  }
                } else {
                  recordUnsupported(
                    parseCtx,
                    `image-format:${ext.toLowerCase()}`,
                    `Format gambar tersemat tidak didukung di PDF: ${path.basename(mediaPath)}`
                  );
                }
              }
            );
          }
        } catch (err) {
          recordWarningOnce(
            parseCtx,
            `embed-err:${mediaPath}`,
            `Gagal menyematkan gambar ${path.basename(mediaPath)}: ${
              err instanceof Error ? err.message : 'error'
            }`
          );
        }
      })()
    );
  };

  const collectImageRefs = (blocks: DocBlock[]) => {
    for (const blk of blocks) {
      if (blk.kind === 'paragraph') {
        for (const it of blk.items) {
          if (it.kind === 'image') {
            const rels = relsBySource.get(it.relSource);
            const mediaPath = rels?.get(it.rId);
            if (!mediaPath) {
              recordWarningOnce(
                parseCtx,
                `missing-rel:${it.relSource}:${it.rId}`,
                `Relasi gambar (${it.rId}) tidak ditemukan pada ${path.basename(it.relSource)}.`
              );
            } else if (/^https?:\/\//i.test(mediaPath)) {
              recordUnsupported(
                parseCtx,
                'external-image',
                `Gambar tautan eksternal tidak diunduh secara otomatis demi keamanan: ${mediaPath.slice(0, 64)}`
              );
            } else {
              loadAndEmbedImage(mediaPath);
            }
          }
        }
      } else if (blk.kind === 'textbox') {
        collectImageRefs(blk.blocks);
      } else {
        for (const r of blk.rows) {
          for (const c of r.cells) collectImageRefs(c.blocks);
        }
      }
    }
  };

  for (const sec of sections) collectImageRefs(sec.blocks);
  for (const blocks of headerFooterBlocksByRId.values()) collectImageRefs(blocks);
  for (const blocks of footnotes.values()) collectImageRefs(blocks);
  await Promise.all(pendingImagePromises);

  const resolveEmbeddedImage = (item: ImageInlineItem): PDFImage | null => {
    const mediaPath = relsBySource.get(item.relSource)?.get(item.rId);
    if (!mediaPath) return null;
    return embeddedImages.get(mediaPath) ?? null;
  };

  const resolveImageDrawDims = (
    item: ImageInlineItem,
    img: PDFImage,
    maxW: number,
    maxH: number
  ): { drawW: number; drawH: number } => {
    const mediaPath = relsBySource.get(item.relSource)?.get(item.rId);
    const dpi = mediaPath ? imageDpiByPath.get(mediaPath) : undefined;
    const dpiX = dpi?.dpiX ?? 96;
    const dpiY = dpi?.dpiY ?? 96;
    const visFracW = item.crop ? Math.max(0.04, 1 - item.crop.left - item.crop.right) : 1;
    const visFracH = item.crop ? Math.max(0.04, 1 - item.crop.top - item.crop.bottom) : 1;
    const natW = img.width > 0 ? img.width * (72 / dpiX) * visFracW : 160;
    const natH = img.height > 0 ? img.height * (72 / dpiY) * visFracH : 120;
    const natRatio = Math.max(0.05, natW / Math.max(1, natH));

    const hasW = item.hasExplicitWidth ?? item.hasExplicitSize;
    const hasH = item.hasExplicitHeight ?? item.hasExplicitSize;

    let baseW = item.widthPt;
    let baseH = item.heightPt;
    if (hasW && !hasH) {
      baseW = item.widthPt;
      baseH = baseW / natRatio;
    } else if (!hasW && hasH) {
      baseH = item.heightPt;
      baseW = baseH * natRatio;
    } else if (!hasW && !hasH) {
      baseW = natW;
      baseH = natH;
    }

    const scale = Math.min(1, maxW / Math.max(1, baseW), maxH / Math.max(1, baseH));
    return { drawW: baseW * scale, drawH: baseH * scale };
  };

  const todayDateText = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // Render state across sections & columns
  const pageMetas: PageMeta[] = [];
  const floatExclusionsByPage = new Map<PDFPage, FloatExclusion[]>();
  const deferredForegroundFloats = new Map<
    PDFPage,
    Array<{ img: PDFImage; x: number; y: number; w: number; h: number; crop?: ImageCropRect }>
  >();

  let activeSectionIdx = 0;
  let activeCfg = sections[0].config;
  let activeSectionPageIdx = 0;
  let currentPage!: PDFPage;
  let currentPageMeta!: PageMeta;
  let currentColIdx = 0;
  let colTopY = 0;
  let cursorY = 0;
  let pageHasContent = false;

  const getHeaderRIdForPage = (cfg: SectionConfig, sectionPageIdx: number, globalPageNum: number): string | null => {
    const isFirst = cfg.titlePg && sectionPageIdx === 0;
    const isEven = evenAndOddHeaders && globalPageNum % 2 === 0;
    return isFirst
      ? cfg.headerFirstRId
      : isEven
        ? cfg.headerEvenRId ?? cfg.headerDefaultRId
        : cfg.headerDefaultRId;
  };

  const getFooterRIdForPage = (cfg: SectionConfig, sectionPageIdx: number, globalPageNum: number): string | null => {
    const isFirst = cfg.titlePg && sectionPageIdx === 0;
    const isEven = evenAndOddHeaders && globalPageNum % 2 === 0;
    return isFirst
      ? cfg.footerFirstRId
      : isEven
        ? cfg.footerEvenRId ?? cfg.footerDefaultRId
        : cfg.footerDefaultRId;
  };

  const getAvailPageWidth = (cfg: SectionConfig): number =>
    Math.max(120, cfg.pageWidth - cfg.marginLeft - cfg.marginRight);

  const hfHeightCache = new Map<string, number>();
  const fnHeightCache = new Map<string, number>();

  const measureHeaderOrFooterHeight = (rId: string | null, availW: number): number => {
    if (!rId) return 0;
    const key = `${rId}:${Math.round(availW)}`;
    const cached = hfHeightCache.get(key);
    if (cached !== undefined) return cached;
    const blocks = headerFooterBlocksByRId.get(rId);
    if (!blocks || blocks.length === 0) {
      hfHeightCache.set(key, 0);
      return 0;
    }
    let total = 0;
    for (let i = 0; i < blocks.length; i += 1) {
      const blk = blocks[i];
      total += measureBlockHeight(blk, availW);
      if (i < blocks.length - 1 && blk.kind === 'paragraph') {
        total += Math.min(6, blk.style.spaceAfterPt);
      }
    }
    hfHeightCache.set(key, total);
    return total;
  };

  const buildStyledFootnoteBlocks = (id: string): DocBlock[] => {
    const blocks = footnotes.get(id);
    if (!blocks || blocks.length === 0) return [];
    return blocks.map((b, bi) => {
      if (b.kind !== 'paragraph') return b;
      const smallStyle: ResolvedParagraphStyle = {
        ...b.style,
        spaceBeforePt: 0,
        spaceAfterPt: 2,
        defaultRun: { ...b.style.defaultRun, fontSizePt: Math.min(9, b.style.defaultRun.fontSizePt) },
      };
      const prefixItem: InlineItem[] =
        bi === 0
          ? [{ kind: 'word', text: `${id} `, style: { ...smallStyle.defaultRun, bold: true, vertAlign: 'superscript' } }]
          : [];
      return {
        ...b,
        style: smallStyle,
        items: [
          ...prefixItem,
          ...b.items.map((it) =>
            it.kind === 'word' || it.kind === 'space'
              ? { ...it, style: { ...it.style, fontSizePt: Math.min(9, it.style.fontSizePt) } }
              : it
          ),
        ],
      };
    });
  };

  const measureFootnoteHeight = (id: string, availW: number): number => {
    const key = `${id}:${Math.round(availW)}`;
    const cached = fnHeightCache.get(key);
    if (cached !== undefined) return cached;
    const styled = buildStyledFootnoteBlocks(id);
    const h = styled.length > 0 ? styled.reduce((s, b) => s + measureBlockHeight(b, availW), 0) + 2 : 0;
    fnHeightCache.set(key, h);
    return h;
  };

  const getEffectiveTopMargin = (cfg: SectionConfig, sectionPageIdx: number, globalPageNum: number): number => {
    const hRId = getHeaderRIdForPage(cfg, sectionPageIdx, globalPageNum);
    const hHeight = measureHeaderOrFooterHeight(hRId, getAvailPageWidth(cfg));
    if (hHeight <= 0) return cfg.marginTop;
    const requiredTop = Math.max(8, cfg.marginHeader) + hHeight + 8;
    return Math.min(Math.max(cfg.marginTop, requiredTop), Math.max(cfg.marginTop, cfg.pageHeight * 0.42));
  };

  const getContentTopY = (cfg: SectionConfig, sectionPageIdx: number, globalPageNum: number): number =>
    cfg.pageHeight - getEffectiveTopMargin(cfg, sectionPageIdx, globalPageNum);

  const getEffectiveBottomMargin = (cfg: SectionConfig, sectionPageIdx: number, globalPageNum: number): number => {
    const fRId = getFooterRIdForPage(cfg, sectionPageIdx, globalPageNum);
    const fHeight = measureHeaderOrFooterHeight(fRId, getAvailPageWidth(cfg));
    if (fHeight <= 0) return cfg.marginBottom;
    const requiredBottom = Math.max(8, cfg.marginFooter) + fHeight + 8;
    return Math.min(Math.max(cfg.marginBottom, requiredBottom), Math.max(cfg.marginBottom, cfg.pageHeight * 0.42));
  };

  const getContentBottomY = (cfg: SectionConfig, pageMeta?: PageMeta): number => {
    const baseBottom = pageMeta
      ? getEffectiveBottomMargin(cfg, pageMeta.sectionPageIndex, pageMeta.globalPageNumber)
      : cfg.marginBottom;
    const fnIds = pageMeta?.footnoteIds ?? [];
    if (fnIds.length === 0) return baseBottom;
    const availW = getAvailPageWidth(cfg);
    let fnReserve = 10;
    for (const id of fnIds) {
      fnReserve += measureFootnoteHeight(id, availW);
    }
    return baseBottom + fnReserve;
  };

  const getColGeometry = (cfg: SectionConfig, colIdx: number): { x: number; width: number } => {
    const totalW = getAvailPageWidth(cfg);
    if (cfg.colsCount <= 1) return { x: cfg.marginLeft, width: totalW };
    const colW = Math.max(
      70,
      (totalW - cfg.colsSpacePt * (cfg.colsCount - 1)) / cfg.colsCount
    );
    return {
      x: cfg.marginLeft + colIdx * (colW + cfg.colsSpacePt),
      width: colW,
    };
  };

  const addNewPageForSection = (cfg: SectionConfig, sectionIndex: number, isFirstOfSection: boolean) => {
    currentPage = pdfDoc.addPage([cfg.pageWidth, cfg.pageHeight]);
    activeSectionPageIdx = isFirstOfSection ? 0 : activeSectionPageIdx + 1;
    const globalPageNumber = pageMetas.length + 1;
    currentPageMeta = {
      page: currentPage,
      sectionIndex,
      sectionPageIndex: activeSectionPageIdx,
      globalPageNumber,
      config: cfg,
      footnoteIds: [],
    };
    pageMetas.push(currentPageMeta);
    floatExclusionsByPage.set(currentPage, []);
    currentColIdx = 0;
    colTopY = getContentTopY(cfg, activeSectionPageIdx, globalPageNumber);
    cursorY = colTopY;
    pageHasContent = false;
  };

  const drawColumnSeparatorIfNeeded = (cfg: SectionConfig, nextColIdx: number) => {
    if (!cfg.colsSep || cfg.colsCount <= 1 || nextColIdx <= 0) return;
    const prevCol = getColGeometry(cfg, nextColIdx - 1);
    const sepX = prevCol.x + prevCol.width + cfg.colsSpacePt / 2;
    currentPage.drawLine({
      start: { x: sepX, y: colTopY },
      end: { x: sepX, y: getContentBottomY(cfg, currentPageMeta) },
      thickness: 0.5,
      color: rgb(0.76, 0.78, 0.82),
    });
  };

  const advanceColumnOrPage = () => {
    if (activeCfg.colsCount > 1 && currentColIdx < activeCfg.colsCount - 1) {
      currentColIdx += 1;
      drawColumnSeparatorIfNeeded(activeCfg, currentColIdx);
      cursorY = colTopY;
    } else {
      addNewPageForSection(activeCfg, activeSectionIdx, false);
    }
  };

  const ensureNewPage = () => {
    addNewPageForSection(activeCfg, activeSectionIdx, false);
  };

  const placeFloatingImage = (
    item: ImageInlineItem,
    colX: number,
    colW: number,
    anchorY: number
  ): void => {
    const img = resolveEmbeddedImage(item);
    const fl = item.floating;
    if (!img || !fl) return;

    const maxW =
      fl.hRelFrom === 'page'
        ? activeCfg.pageWidth
        : fl.hRelFrom === 'margin'
          ? getAvailPageWidth(activeCfg)
          : colW;
    const maxH =
      fl.vRelFrom === 'page'
        ? activeCfg.pageHeight
        : Math.max(60, colTopY - getContentBottomY(activeCfg, currentPageMeta));
    const { drawW, drawH } = resolveImageDrawDims(item, img, maxW, maxH);

    // Resolve horizontal X
    const hRefLeft =
      fl.hRelFrom === 'page'
        ? 0
        : fl.hRelFrom === 'leftMargin'
          ? 0
          : fl.hRelFrom === 'rightMargin'
            ? activeCfg.pageWidth - activeCfg.marginRight
            : fl.hRelFrom === 'margin'
              ? activeCfg.marginLeft
              : colX;
    const hRefW =
      fl.hRelFrom === 'page'
        ? activeCfg.pageWidth
        : fl.hRelFrom === 'margin'
          ? getAvailPageWidth(activeCfg)
          : colW;

    let imgX = hRefLeft + fl.hOffsetPt;
    if (fl.hAlign === 'left') imgX = hRefLeft;
    else if (fl.hAlign === 'center') imgX = hRefLeft + Math.max(0, (hRefW - drawW) / 2);
    else if (fl.hAlign === 'right') imgX = hRefLeft + Math.max(0, hRefW - drawW);
    imgX = Math.max(4, Math.min(activeCfg.pageWidth - drawW - 4, imgX));

    // Resolve vertical top Y (PDF y increases upward)
    let imgTopY = anchorY - fl.vOffsetPt;
    if (fl.vRelFrom === 'page') {
      if (fl.vAlign === 'top') imgTopY = activeCfg.pageHeight;
      else if (fl.vAlign === 'center') imgTopY = (activeCfg.pageHeight + drawH) / 2;
      else if (fl.vAlign === 'bottom') imgTopY = drawH;
      else imgTopY = activeCfg.pageHeight - fl.vOffsetPt;
    } else if (fl.vRelFrom === 'margin') {
      const mTop = colTopY;
      const mBot = getEffectiveBottomMargin(activeCfg, currentPageMeta.sectionPageIndex, currentPageMeta.globalPageNumber);
      if (fl.vAlign === 'top') imgTopY = mTop;
      else if (fl.vAlign === 'center') imgTopY = (mTop + mBot + drawH) / 2;
      else if (fl.vAlign === 'bottom') imgTopY = mBot + drawH;
      else imgTopY = mTop - fl.vOffsetPt;
    } else if (fl.vRelFrom === 'topMargin') {
      imgTopY = activeCfg.pageHeight - fl.vOffsetPt;
    }

    const bottomLimit = fl.vRelFrom === 'page' ? 4 : getContentBottomY(activeCfg, currentPageMeta);
    if (imgTopY - drawH < bottomLimit && fl.vRelFrom === 'paragraph' && pageHasContent) {
      advanceColumnOrPage();
      imgTopY = cursorY;
    }
    const imgY = Math.max(4, Math.min(activeCfg.pageHeight - drawH - 4, imgTopY - drawH));
    const finalTopY = imgY + drawH;

    if (fl.behindDoc) {
      drawImageWithOptionalCrop(currentPage, img, imgX, imgY, drawW, drawH, item.crop);
    } else {
      const list = deferredForegroundFloats.get(currentPage) ?? [];
      list.push({ img, x: imgX, y: imgY, w: drawW, h: drawH, crop: item.crop });
      deferredForegroundFloats.set(currentPage, list);
    }
    pageHasContent = true;

    if (fl.wrapMode === 'square' || fl.wrapMode === 'tight') {
      const exList = floatExclusionsByPage.get(currentPage) ?? [];
      exList.push({
        leftX: imgX - fl.distL,
        rightX: imgX + drawW + fl.distR,
        topY: finalTopY + fl.distT,
        bottomY: imgY - fl.distB,
        wrapText: fl.wrapText,
      });
      floatExclusionsByPage.set(currentPage, exList);
    } else if (fl.wrapMode === 'topAndBottom') {
      if (cursorY > imgY - fl.distB) {
        cursorY = imgY - fl.distB - 4;
      }
    }
  };

  // Recursive height measurement for table cells, textboxes, and keepNext/keepLines lookahead
  const measureBlockHeight = (blk: DocBlock, widthPt: number): number => {
    if (blk.kind === 'paragraph') {
      const laid = layoutParagraphFlow(blk, fonts, widthPt, { substituted: 0 });
      let h = 0;
      for (const seg of laid.segments) {
        if (seg.kind === 'lines') {
          for (const ln of seg.lines) h += ln.lineHeightPt;
        } else if (seg.kind === 'image') {
          const img = resolveEmbeddedImage(seg.item);
          if (img) {
            const dims = resolveImageDrawDims(
              seg.item,
              img,
              Math.max(24, widthPt - blk.style.indentLeftPt - blk.style.indentRightPt),
              220
            );
            h += dims.drawH + 4;
          }
        }
      }
      return h;
    }
    if (blk.kind === 'textbox') {
      const boxW = blk.widthPt ? Math.min(widthPt, blk.widthPt) : widthPt;
      const innerW = Math.max(24, boxW - 14);
      let h = 12;
      for (let i = 0; i < blk.blocks.length; i += 1) {
        h += measureBlockHeight(blk.blocks[i], innerW);
        if (i < blk.blocks.length - 1) h += 3;
      }
      return h;
    }
    // Nested / top-level table measurement
    const tblW = blk.explicitTotalWidthPt
      ? Math.min(widthPt, Math.max(48, blk.explicitTotalWidthPt))
      : blk.explicitTotalWidthPct
        ? Math.max(48, widthPt * blk.explicitTotalWidthPct)
        : widthPt;
    const colWidths = blk.colWidthsRatio.map((r) => r * tblW);
    const rowHeights = computeTableRowHeights(blk, colWidths);
    return rowHeights.reduce((a, b) => a + b, 0);
  };

  const measureCellInnerHeight = (cell: TableCellDef, cellW: number): number => {
    const innerW = Math.max(16, cellW - cell.padLeftPt - cell.padRightPt);
    let totalH = 0;
    for (let bi = 0; bi < cell.blocks.length; bi += 1) {
      const blk = cell.blocks[bi];
      totalH += measureBlockHeight(blk, innerW);
      if (bi < cell.blocks.length - 1 && blk.kind === 'paragraph') {
        totalH += Math.min(6, blk.style.spaceAfterPt);
      }
    }
    return totalH;
  };

  const computeTableRowHeights = (table: DocTableBlock, colWidths: number[]): number[] => {
    const heights = table.rows.map((row) => Math.max(15, row.exactHeightPt ?? row.minHeightPt));
    // Pass 1: single-row cells
    for (let rIdx = 0; rIdx < table.rows.length; rIdx += 1) {
      const row = table.rows[rIdx];
      if (row.exactHeightPt) continue;
      let colIdx = 0;
      for (const cell of row.cells) {
        const span = Math.max(1, Math.min(cell.gridSpan, colWidths.length - colIdx));
        let cellW = 0;
        for (let s = 0; s < span; s += 1) cellW += colWidths[colIdx + s] ?? 0;
        if (cell.rowSpan === 1) {
          const needed = measureCellInnerHeight(cell, Math.max(20, cellW)) + cell.padTopPt + cell.padBottomPt;
          if (needed > heights[rIdx]) heights[rIdx] = needed;
        }
        colIdx += span;
      }
    }
    // Pass 2: vertically merged cells (expand bottom row of span if needed)
    for (let rIdx = 0; rIdx < table.rows.length; rIdx += 1) {
      const row = table.rows[rIdx];
      let colIdx = 0;
      for (const cell of row.cells) {
        const span = Math.max(1, Math.min(cell.gridSpan, colWidths.length - colIdx));
        let cellW = 0;
        for (let s = 0; s < span; s += 1) cellW += colWidths[colIdx + s] ?? 0;
        if (cell.rowSpan > 1) {
          const endRow = Math.min(table.rows.length - 1, rIdx + cell.rowSpan - 1);
          const needed = measureCellInnerHeight(cell, Math.max(20, cellW)) + cell.padTopPt + cell.padBottomPt;
          let sumH = 0;
          for (let k = rIdx; k <= endRow; k += 1) sumH += heights[k];
          if (needed > sumH) {
            heights[endRow] += needed - sumH;
          }
        }
        colIdx += span;
      }
    }
    return heights;
  };

  // Static container renderer (used for table cells, nested tables, textboxes, headers, footers, footnotes)
  const renderBlocksStatic = (
    page: PDFPage,
    blocks: DocBlock[],
    startX: number,
    widthPt: number,
    startTopY: number,
    minBottomY: number,
    fieldValues?: { pageNumber?: number; totalPages?: number; dateText?: string; titleText?: string }
  ): number => {
    let y = startTopY;
    for (let bi = 0; bi < blocks.length; bi += 1) {
      const blk = blocks[bi];
      if (blk.kind === 'paragraph') {
        const laid = layoutParagraphFlow(blk, fonts, widthPt, glyphCounter, fieldValues);
        for (const fl of laid.floatingImages) {
          const img = resolveEmbeddedImage(fl);
          if (!img) continue;
          const availFloatH = y - minBottomY;
          if (availFloatH <= 2) continue;
          const dims = resolveImageDrawDims(fl, img, widthPt, Math.min(220, availFloatH));
          let fx = startX;
          if (fl.floating?.hAlign === 'center') fx = startX + (widthPt - dims.drawW) / 2;
          else if (fl.floating?.hAlign === 'right') fx = startX + widthPt - dims.drawW;
          else if (fl.floating) fx = startX + Math.max(0, Math.min(widthPt - dims.drawW, fl.floating.hOffsetPt));
          drawImageWithOptionalCrop(page, img, fx, y - dims.drawH, dims.drawW, dims.drawH, fl.crop);
        }
        if (blk.style.shadingColor) {
          const shH = laid.segments.reduce(
            (sum, s) => sum + (s.kind === 'lines' ? s.lines.reduce((ls, l) => ls + l.lineHeightPt, 0) : 0),
            0
          );
          if (shH > 0) {
            page.drawRectangle({
              x: startX + blk.style.indentLeftPt,
              y: y - shH,
              width: Math.max(12, widthPt - blk.style.indentLeftPt - blk.style.indentRightPt),
              height: shH,
              color: blk.style.shadingColor,
            });
          }
        }
        for (const seg of laid.segments) {
          if (seg.kind === 'lines') {
            for (let li = 0; li < seg.lines.length; li += 1) {
              const ln = seg.lines[li];
              const baseLineY = y - ln.maxFontSizePt;
              if (baseLineY >= minBottomY - 2 && (ln.chunks.length > 0 || (seg.isFirstSegment && li === 0 && blk.listMarker))) {
                drawLaidOutLine(
                  pdfDoc,
                  page,
                  ln,
                  startX,
                  widthPt,
                  baseLineY,
                  blk.style,
                  seg.isFirstSegment && li === 0,
                  li === seg.lines.length - 1,
                  fonts,
                  glyphCounter,
                  seg.isFirstSegment && li === 0 ? blk.listMarker : undefined,
                  blk.listMarkerColor,
                  blk.listHangingPt
                );
              }
              y -= ln.lineHeightPt;
            }
          } else if (seg.kind === 'image') {
            const img = resolveEmbeddedImage(seg.item);
            if (!img) continue;
            const availH = y - minBottomY;
            if (availH <= 2) continue;
            const maxImgW = Math.max(16, widthPt - blk.style.indentLeftPt - blk.style.indentRightPt);
            const maxImgH = Math.min(220, availH);
            const { drawW, drawH } = resolveImageDrawDims(seg.item, img, maxImgW, maxImgH);
            let imgX = startX + blk.style.indentLeftPt;
            if (blk.style.align === 'center') imgX += Math.max(0, (maxImgW - drawW) / 2);
            else if (blk.style.align === 'right') imgX += Math.max(0, maxImgW - drawW);
            drawImageWithOptionalCrop(page, img, imgX, y - drawH, drawW, drawH, seg.item.crop);
            y -= drawH + 3;
          }
        }
        if (blk.style.borders.bottom?.visible) {
          drawStyledLineSegment(
            page,
            startX + blk.style.indentLeftPt,
            y + 1,
            startX + widthPt - blk.style.indentRightPt,
            y + 1,
            blk.style.borders.bottom
          );
          y -= 3;
        }
        if (bi < blocks.length - 1) {
          y -= Math.min(6, blk.style.spaceAfterPt);
        }
      } else if (blk.kind === 'textbox') {
        const boxW = blk.widthPt ? Math.min(widthPt, blk.widthPt) : widthPt;
        const boxH = measureBlockHeight(blk, boxW);
        if (blk.fillColor) {
          page.drawRectangle({ x: startX, y: y - boxH, width: boxW, height: boxH, color: blk.fillColor });
        }
        if (blk.borderColor) {
          page.drawRectangle({
            x: startX,
            y: y - boxH,
            width: boxW,
            height: boxH,
            borderColor: blk.borderColor,
            borderWidth: blk.borderWidthPt,
          });
        }
        renderBlocksStatic(page, blk.blocks, startX + 7, Math.max(16, boxW - 14), y - 6, y - boxH + 4, fieldValues);
        y -= boxH + 4;
      } else if (blk.kind === 'table') {
        const tblW = blk.explicitTotalWidthPt
          ? Math.min(widthPt, Math.max(48, blk.explicitTotalWidthPt))
          : blk.explicitTotalWidthPct
            ? Math.max(48, widthPt * blk.explicitTotalWidthPct)
            : widthPt;
        let tblX = startX + blk.indentPt;
        if (blk.align === 'center') tblX = startX + Math.max(0, (widthPt - tblW) / 2);
        else if (blk.align === 'right') tblX = startX + Math.max(0, widthPt - tblW);
        const colWidths = blk.colWidthsRatio.map((r) => r * tblW);
        const rowHeights = computeTableRowHeights(blk, colWidths);
        const rowTopYs: number[] = [];
        let ry = y;
        for (const rh of rowHeights) {
          rowTopYs.push(ry);
          ry -= rh;
        }
        for (let rIdx = 0; rIdx < blk.rows.length; rIdx += 1) {
          const row = blk.rows[rIdx];
          const rTop = rowTopYs[rIdx];
          let colIdx = 0;
          let cx = tblX;
          for (const cell of row.cells) {
            const span = Math.max(1, Math.min(cell.gridSpan, colWidths.length - colIdx));
            let cellW = 0;
            for (let s = 0; s < span; s += 1) cellW += colWidths[colIdx + s] ?? 0;
            if (cell.rowSpan > 0) {
              const endRow = Math.min(blk.rows.length - 1, rIdx + cell.rowSpan - 1);
              let spanH = 0;
              for (let k = rIdx; k <= endRow; k += 1) spanH += rowHeights[k];
              const cBot = rTop - spanH;
              if (cell.shadingColor) {
                page.drawRectangle({ x: cx, y: cBot, width: cellW, height: spanH, color: cell.shadingColor });
              }
              drawStyledLineSegment(page, cx, rTop, cx + cellW, rTop, cell.borders.top);
              drawStyledLineSegment(page, cx, cBot, cx + cellW, cBot, cell.borders.bottom);
              drawStyledLineSegment(page, cx, rTop, cx, cBot, cell.borders.left);
              drawStyledLineSegment(page, cx + cellW, rTop, cx + cellW, cBot, cell.borders.right);

              const innerH = measureCellInnerHeight(cell, cellW);
              const availInnerH = Math.max(0, spanH - cell.padTopPt - cell.padBottomPt);
              let cy = rTop - cell.padTopPt;
              if (cell.vAlign === 'center' && availInnerH > innerH) cy -= (availInnerH - innerH) / 2;
              else if (cell.vAlign === 'bottom' && availInnerH > innerH) cy -= availInnerH - innerH;
              renderBlocksStatic(
                page,
                cell.blocks,
                cx + cell.padLeftPt,
                Math.max(12, cellW - cell.padLeftPt - cell.padRightPt),
                cy,
                cBot + cell.padBottomPt,
                fieldValues
              );
            }
            cx += cellW;
            colIdx += span;
          }
        }
        y = ry - 4;
      }
    }
    return y;
  };

  const renderParagraphFlowBlock = (
    block: DocParagraphBlock,
    nextBlock: DocBlock | null
  ) => {
    if (block.style.pageBreakBefore && pageHasContent) {
      ensureNewPage();
    }

    const col = getColGeometry(activeCfg, currentColIdx);
    const activeExclusions = floatExclusionsByPage.get(currentPage) ?? [];

    if (pageHasContent && block.style.spaceBeforePt > 0) {
      cursorY -= block.style.spaceBeforePt;
    }

    // Place floating images anchored to this paragraph before wrapping lines around them
    const preProbe = layoutParagraphFlow(block, fonts, col.width, { substituted: 0 });
    for (const fl of preProbe.floatingImages) {
      placeFloatingImage(fl, col.x, col.width, cursorY);
    }

    // Re-query exclusions after placing paragraph's own floating images
    const currentExclusions = floatExclusionsByPage.get(currentPage) ?? activeExclusions;
    const hasFloatsOnPage = currentExclusions.length > 0;
    const estLineH = block.style.defaultRun.fontSizePt * block.style.lineHeightMultiplier;

    const laid = layoutParagraphFlow(
      block,
      fonts,
      col.width,
      glyphCounter,
      { dateText: todayDateText, titleText: docTitle },
      hasFloatsOnPage
        ? (li) => {
            const top = cursorY - li * estLineH;
            return computeLineBandForFloats(col.x, col.width, top, top - estLineH, currentExclusions).width;
          }
        : undefined
    );

    const hasInlineImages = laid.segments.some((s) => s.kind === 'image');
    const hasBreaks = laid.segments.some((s) => s.kind === 'pageBreak' || s.kind === 'columnBreak');
    const isEmptyBlankPara =
      !hasInlineImages &&
      !hasBreaks &&
      preProbe.floatingImages.length === 0 &&
      laid.totalLines === 1 &&
      laid.segments[0]?.kind === 'lines' &&
      laid.segments[0].lines[0].chunks.length === 0 &&
      !block.listMarker;

    if (isEmptyBlankPara) {
      const blankH = block.style.defaultRun.fontSizePt * 0.8 + block.style.spaceAfterPt;
      if (cursorY - blankH >= getContentBottomY(activeCfg, currentPageMeta)) {
        cursorY -= blankH;
      }
      return;
    }

    const totalTextHeight = laid.segments.reduce(
      (sum, seg) =>
        sum + (seg.kind === 'lines' ? seg.lines.reduce((ls, l) => ls + l.lineHeightPt, 0) : 0),
      0
    );

    // Honor keepLines and keepNext (keep headings attached to next block!)
    const colAvailH = colTopY - getContentBottomY(activeCfg, currentPageMeta);
    if (pageHasContent) {
      if (block.style.keepLines && totalTextHeight < colAvailH * 0.8) {
        if (cursorY - totalTextHeight < getContentBottomY(activeCfg, currentPageMeta)) {
          advanceColumnOrPage();
        }
      }
      if (block.style.keepNext && nextBlock && totalTextHeight < colAvailH * 0.6) {
        const nextPeekH = Math.min(48, measureBlockHeight(nextBlock, col.width));
        if (
          cursorY - totalTextHeight - block.style.spaceAfterPt - nextPeekH <
          getContentBottomY(activeCfg, currentPageMeta)
        ) {
          advanceColumnOrPage();
        }
      }
    }

    const hasBoxDecoration = Boolean(
      block.style.shadingColor ||
        block.style.borders.top?.visible ||
        block.style.borders.left?.visible ||
        block.style.borders.right?.visible
    );
    const padBoxX = block.style.shadingColor || block.style.borders.left?.visible ? 4 : 0;
    const padBoxY = block.style.shadingColor || block.style.borders.top?.visible ? 3 : 0;

    if (hasBoxDecoration && totalTextHeight > 0 && totalTextHeight < colAvailH) {
      if (cursorY - totalTextHeight - padBoxY * 2 < getContentBottomY(activeCfg, currentPageMeta) && pageHasContent) {
        advanceColumnOrPage();
      }
      const boxCol = getColGeometry(activeCfg, currentColIdx);
      const bx = boxCol.x + block.style.indentLeftPt;
      const bw = Math.max(20, boxCol.width - block.style.indentLeftPt - block.style.indentRightPt);
      const bh = totalTextHeight + padBoxY * 2;
      const by = cursorY - bh;
      if (block.style.shadingColor) {
        currentPage.drawRectangle({ x: bx, y: by, width: bw, height: bh, color: block.style.shadingColor });
      }
      if (block.style.borders.top?.visible) {
        drawStyledLineSegment(currentPage, bx, cursorY, bx + bw, cursorY, block.style.borders.top);
      }
      if (block.style.borders.left?.visible) {
        drawStyledLineSegment(currentPage, bx, cursorY, bx, by, block.style.borders.left);
      }
      if (block.style.borders.right?.visible) {
        drawStyledLineSegment(currentPage, bx + bw, cursorY, bx + bw, by, block.style.borders.right);
      }
      if (block.style.borders.bottom?.visible) {
        drawStyledLineSegment(currentPage, bx, by, bx + bw, by, block.style.borders.bottom);
      }
      cursorY -= padBoxY;
    }

    for (const seg of laid.segments) {
      if (seg.kind === 'pageBreak') {
        ensureNewPage();
        continue;
      }
      if (seg.kind === 'columnBreak') {
        advanceColumnOrPage();
        continue;
      }
      if (seg.kind === 'image') {
        const img = resolveEmbeddedImage(seg.item);
        if (!img) continue;
        let curCol = getColGeometry(activeCfg, currentColIdx);
        let maxImgW = Math.max(
          36,
          curCol.width - block.style.indentLeftPt - block.style.indentRightPt
        );
        let maxImgH = Math.max(
          48,
          colTopY - getContentBottomY(activeCfg, currentPageMeta) - 8
        );
        let dims = resolveImageDrawDims(seg.item, img, maxImgW, maxImgH);

        if (cursorY - dims.drawH < getContentBottomY(activeCfg, currentPageMeta) && pageHasContent) {
          advanceColumnOrPage();
          curCol = getColGeometry(activeCfg, currentColIdx);
          maxImgW = Math.max(
            36,
            curCol.width - block.style.indentLeftPt - block.style.indentRightPt
          );
          maxImgH = Math.max(
            48,
            colTopY - getContentBottomY(activeCfg, currentPageMeta) - 8
          );
          dims = resolveImageDrawDims(seg.item, img, maxImgW, maxImgH);
        }
        const { drawW, drawH } = dims;
        let imgX = curCol.x + block.style.indentLeftPt;
        if (block.style.align === 'center') {
          imgX += Math.max(0, (maxImgW - drawW) / 2);
        } else if (block.style.align === 'right') {
          imgX += Math.max(0, maxImgW - drawW);
        }
        drawImageWithOptionalCrop(
          currentPage,
          img,
          imgX,
          cursorY - drawH,
          drawW,
          drawH,
          seg.item.crop
        );
        cursorY -= drawH + 4;
        pageHasContent = true;
        continue;
      }

      for (let li = 0; li < seg.lines.length; li += 1) {
        const line = seg.lines[li];
        if (cursorY - line.lineHeightPt < getContentBottomY(activeCfg, currentPageMeta)) {
          advanceColumnOrPage();
        }
        const curCol = getColGeometry(activeCfg, currentColIdx);
        const pageEx = floatExclusionsByPage.get(currentPage) ?? [];
        const band =
          pageEx.length > 0
            ? computeLineBandForFloats(curCol.x, curCol.width, cursorY, cursorY - line.lineHeightPt, pageEx)
            : curCol;
        const baselineY = cursorY - line.maxFontSizePt;
        const isFirst = seg.isFirstSegment && li === 0;
        const isLast = li === seg.lines.length - 1;

        if (line.chunks.length > 0 || (isFirst && block.listMarker)) {
          drawLaidOutLine(
            pdfDoc,
            currentPage,
            line,
            band.x + padBoxX,
            Math.max(20, band.width - padBoxX * 2),
            baselineY,
            block.style,
            isFirst,
            isLast,
            fonts,
            glyphCounter,
            isFirst ? block.listMarker : undefined,
            block.listMarkerColor,
            block.listHangingPt
          );
          pageHasContent = true;
        }
        for (const fnId of line.footnoteIds) {
          if (!currentPageMeta.footnoteIds.includes(fnId)) {
            currentPageMeta.footnoteIds.push(fnId);
          }
        }
        cursorY -= line.lineHeightPt;
      }
    }

    if (hasBoxDecoration && totalTextHeight > 0 && totalTextHeight < colAvailH) {
      cursorY -= padBoxY;
    } else if (block.style.borders.bottom?.visible) {
      const curCol = getColGeometry(activeCfg, currentColIdx);
      drawStyledLineSegment(
        currentPage,
        curCol.x + block.style.indentLeftPt,
        cursorY + 2,
        curCol.x + curCol.width - block.style.indentRightPt,
        cursorY + 2,
        block.style.borders.bottom
      );
      cursorY -= 4;
    }

    cursorY -= block.style.spaceAfterPt;
  };

  const renderTextboxFlowBlock = (box: DocTextboxBlock) => {
    const col = getColGeometry(activeCfg, currentColIdx);
    const boxW = box.widthPt ? Math.min(col.width, Math.max(80, box.widthPt)) : col.width;
    const boxH = measureBlockHeight(box, boxW);
    if (cursorY - boxH < getContentBottomY(activeCfg, currentPageMeta) && pageHasContent) {
      advanceColumnOrPage();
    }
    const drawCol = getColGeometry(activeCfg, currentColIdx);
    const bx = drawCol.x;
    const by = cursorY - boxH;
    if (box.fillColor) {
      currentPage.drawRectangle({ x: bx, y: by, width: boxW, height: boxH, color: box.fillColor });
    }
    if (box.borderColor) {
      currentPage.drawRectangle({
        x: bx,
        y: by,
        width: boxW,
        height: boxH,
        borderColor: box.borderColor,
        borderWidth: box.borderWidthPt,
      });
    }
    renderBlocksStatic(
      currentPage,
      box.blocks,
      bx + 7,
      Math.max(16, boxW - 14),
      cursorY - 6,
      by + 4,
      { dateText: todayDateText, titleText: docTitle }
    );
    cursorY = by - 6;
    pageHasContent = true;
  };

  const renderTableFlowBlock = (table: DocTableBlock) => {
    if (table.rows.length === 0) return;
    const col = getColGeometry(activeCfg, currentColIdx);
    const effectiveTableW = table.explicitTotalWidthPt
      ? Math.min(col.width, Math.max(60, table.explicitTotalWidthPt))
      : table.explicitTotalWidthPct
        ? Math.max(60, col.width * table.explicitTotalWidthPct)
        : col.width;

    const getTableX = (c: { x: number; width: number }) => {
      if (table.align === 'center') return c.x + Math.max(0, (c.width - effectiveTableW) / 2);
      if (table.align === 'right') return c.x + Math.max(0, c.width - effectiveTableW);
      return c.x + Math.min(table.indentPt, Math.max(0, c.width - effectiveTableW));
    };

    const colWidths = table.colWidthsRatio.map((r) => r * effectiveTableW);
    const rowHeights = computeTableRowHeights(table, colWidths);
    const headerRowIndices = table.rows
      .map((r, idx) => (r.isHeader ? idx : -1))
      .filter((idx) => idx >= 0);

    // Group row ranges that are tied together by vMerge so vertically merged groups render seamlessly
    const drawRowSlice = (startRow: number, endRow: number) => {
      const drawCol = getColGeometry(activeCfg, currentColIdx);
      const tblX = getTableX(drawCol);
      const sliceTopY = cursorY;
      const rowTops = new Map<number, number>();
      let ry = sliceTopY;
      for (let r = startRow; r <= endRow; r += 1) {
        rowTops.set(r, ry);
        ry -= rowHeights[r];
      }

      // Draw shading + content first, then crisp borders on top so merges have zero stray seams
      const pendingBorders: Array<{ x1: number; y1: number; x2: number; y2: number; b: BorderSideStyle }> = [];

      for (let r = startRow; r <= endRow; r += 1) {
        const row = table.rows[r];
        const rTop = rowTops.get(r)!;
        let colIdx = 0;
        let cellX = tblX;
        for (const cell of row.cells) {
          const span = Math.max(1, Math.min(cell.gridSpan, colWidths.length - colIdx));
          let cellW = 0;
          for (let s = 0; s < span; s += 1) cellW += colWidths[colIdx + s] ?? 0;
          if (cellW <= 0) cellW = effectiveTableW / Math.max(1, row.cells.length);

          if (cell.rowSpan > 0) {
            const spanEnd = Math.min(endRow, r + cell.rowSpan - 1);
            let spanH = 0;
            for (let k = r; k <= spanEnd; k += 1) spanH += rowHeights[k];
            const cellBottomY = rTop - spanH;

            if (cell.shadingColor) {
              currentPage.drawRectangle({
                x: cellX,
                y: cellBottomY,
                width: cellW,
                height: spanH,
                color: cell.shadingColor,
              });
            }

            if (cell.borders.top.visible) {
              pendingBorders.push({ x1: cellX, y1: rTop, x2: cellX + cellW, y2: rTop, b: cell.borders.top });
            }
            if (cell.borders.bottom.visible) {
              pendingBorders.push({ x1: cellX, y1: cellBottomY, x2: cellX + cellW, y2: cellBottomY, b: cell.borders.bottom });
            }
            if (cell.borders.left.visible) {
              pendingBorders.push({ x1: cellX, y1: rTop, x2: cellX, y2: cellBottomY, b: cell.borders.left });
            }
            if (cell.borders.right.visible) {
              pendingBorders.push({ x1: cellX + cellW, y1: rTop, x2: cellX + cellW, y2: cellBottomY, b: cell.borders.right });
            }

            const innerX = cellX + cell.padLeftPt;
            const innerW = Math.max(14, cellW - cell.padLeftPt - cell.padRightPt);
            const innerH = measureCellInnerHeight(cell, cellW);
            const availInnerH = Math.max(0, spanH - cell.padTopPt - cell.padBottomPt);
            let cellCursorY = rTop - cell.padTopPt;
            if (cell.vAlign === 'center' && availInnerH > innerH) {
              cellCursorY -= (availInnerH - innerH) / 2;
            } else if (cell.vAlign === 'bottom' && availInnerH > innerH) {
              cellCursorY -= availInnerH - innerH;
            }

            renderBlocksStatic(
              currentPage,
              cell.blocks,
              innerX,
              innerW,
              cellCursorY,
              cellBottomY + cell.padBottomPt,
              { dateText: todayDateText, titleText: docTitle }
            );
          }

          cellX += cellW;
          colIdx += span;
        }
      }

      for (const pb of pendingBorders) {
        drawStyledLineSegment(currentPage, pb.x1, pb.y1, pb.x2, pb.y2, pb.b);
      }

      cursorY = ry;
      pageHasContent = true;
    };

    let rIdx = 0;
    while (rIdx < table.rows.length) {
      // Expand group end to cover any active vMerge starting in [rIdx..groupEnd]
      let groupEnd = rIdx;
      for (let probe = rIdx; probe <= groupEnd; probe += 1) {
        for (const c of table.rows[probe].cells) {
          if (c.rowSpan > 1) {
            groupEnd = Math.min(table.rows.length - 1, Math.max(groupEnd, probe + c.rowSpan - 1));
          }
        }
      }

      let groupH = 0;
      for (let k = rIdx; k <= groupEnd; k += 1) groupH += rowHeights[k];
      const maxColH = colTopY - getContentBottomY(activeCfg, currentPageMeta);

      if (cursorY - groupH < getContentBottomY(activeCfg, currentPageMeta) && pageHasContent && groupH <= maxColH) {
        advanceColumnOrPage();
        if (!table.rows[rIdx].isHeader && headerRowIndices.length > 0) {
          for (const hIdx of headerRowIndices) {
            if (cursorY - rowHeights[hIdx] >= getContentBottomY(activeCfg, currentPageMeta)) {
              drawRowSlice(hIdx, hIdx);
            }
          }
        }
      }

      // If single merged group is taller than an entire page, draw row-by-row cleanly
      if (groupH > maxColH && groupEnd > rIdx) {
        for (let k = rIdx; k <= groupEnd; k += 1) {
          if (cursorY - rowHeights[k] < getContentBottomY(activeCfg, currentPageMeta) && pageHasContent) {
            advanceColumnOrPage();
          }
          drawRowSlice(k, k);
        }
      } else {
        drawRowSlice(rIdx, groupEnd);
      }

      rIdx = groupEnd + 1;
    }

    cursorY -= 8;
  };

  // Render all document sections
  for (let sIdx = 0; sIdx < sections.length; sIdx += 1) {
    const sec = sections[sIdx];
    const prevSameSize =
      sIdx > 0 &&
      Math.abs(sections[sIdx - 1].config.pageWidth - sec.config.pageWidth) < 1 &&
      Math.abs(sections[sIdx - 1].config.pageHeight - sec.config.pageHeight) < 1;

    activeSectionIdx = sIdx;
    activeCfg = sec.config;

    if (sIdx === 0) {
      addNewPageForSection(sec.config, sIdx, true);
    } else if (sec.config.breakType === 'continuous' && prevSameSize) {
      // Continuous section break on same page: update column layout from current cursorY
      currentColIdx = 0;
      const secTopY = getContentTopY(sec.config, currentPageMeta.sectionPageIndex, currentPageMeta.globalPageNumber);
      colTopY = Math.min(cursorY, secTopY);
      cursorY = colTopY;
      currentPageMeta.config = sec.config;
    } else {
      addNewPageForSection(sec.config, sIdx, true);
    }

    for (let bIdx = 0; bIdx < sec.blocks.length; bIdx += 1) {
      const blk = sec.blocks[bIdx];
      const nextBlk = bIdx + 1 < sec.blocks.length ? sec.blocks[bIdx + 1] : null;
      if (blk.kind === 'paragraph') {
        renderParagraphFlowBlock(blk, nextBlk);
      } else if (blk.kind === 'textbox') {
        renderTextboxFlowBlock(blk);
      } else {
        renderTableFlowBlock(blk);
      }
    }
  }

  // Draw deferred foreground floating images on top of body text
  for (const [page, floats] of deferredForegroundFloats.entries()) {
    for (const fl of floats) {
      drawImageWithOptionalCrop(page, fl.img, fl.x, fl.y, fl.w, fl.h, fl.crop);
    }
  }

  // Render per-page footnotes
  for (const meta of pageMetas) {
    if (meta.footnoteIds.length === 0) continue;
    const cfg = meta.config;
    const availW = getAvailPageWidth(cfg);
    const fnBottom = getEffectiveBottomMargin(cfg, meta.sectionPageIndex, meta.globalPageNumber);
    let totalFnH = 8;
    const fnEntries: Array<{ id: string; blocks: DocBlock[]; h: number }> = [];
    for (const id of meta.footnoteIds) {
      const styledBlocks = buildStyledFootnoteBlocks(id);
      if (styledBlocks.length === 0) continue;
      const h = measureFootnoteHeight(id, availW);
      fnEntries.push({ id, blocks: styledBlocks, h });
      totalFnH += h;
    }
    if (fnEntries.length > 0) {
      const ruleY = fnBottom + totalFnH - 2;
      meta.page.drawLine({
        start: { x: cfg.marginLeft, y: ruleY },
        end: { x: cfg.marginLeft + Math.min(180, availW * 0.35), y: ruleY },
        thickness: 0.5,
        color: rgb(0.45, 0.48, 0.54),
      });
      let fy = ruleY - 4;
      for (const entry of fnEntries) {
        fy = renderBlocksStatic(meta.page, entry.blocks, cfg.marginLeft, availW, fy, fnBottom);
      }
    }
  }

  // Second pass: render Word headers & footers (default / first / even) with images, tables & PAGE/NUMPAGES
  const totalPages = pageMetas.length;
  for (let pIdx = 0; pIdx < totalPages; pIdx += 1) {
    const meta = pageMetas[pIdx];
    const cfg = meta.config;
    const pageNum = meta.globalPageNumber;
    const headerRId = getHeaderRIdForPage(cfg, meta.sectionPageIndex, pageNum);
    const footerRId = getFooterRIdForPage(cfg, meta.sectionPageIndex, pageNum);

    const hBlocks = headerRId ? headerFooterBlocksByRId.get(headerRId) : undefined;
    const fBlocks = footerRId ? headerFooterBlocksByRId.get(footerRId) : undefined;
    const availW = getAvailPageWidth(cfg);
    const fieldValues = {
      pageNumber: pageNum,
      totalPages,
      dateText: todayDateText,
      titleText: docTitle,
    };

    if (hBlocks && hBlocks.length > 0) {
      const hTopY = cfg.pageHeight - Math.max(8, cfg.marginHeader);
      const hMinY = getContentTopY(cfg, meta.sectionPageIndex, pageNum) + 4;
      renderBlocksStatic(meta.page, hBlocks, cfg.marginLeft, availW, hTopY, hMinY, fieldValues);
    }

    if (fBlocks && fBlocks.length > 0) {
      const fHeight = measureHeaderOrFooterHeight(footerRId, availW);
      const fBottomY = Math.max(8, cfg.marginFooter);
      const fTopY = fBottomY + Math.max(12, fHeight);
      renderBlocksStatic(meta.page, fBlocks, cfg.marginLeft, availW, fTopY, Math.max(4, fBottomY - 2), fieldValues);
    }
  }

  const pdfBytes = await pdfDoc.save();
  const primaryOrientation = sections[0]?.config.orientation ?? 'PORTRAIT';

  return {
    pdfBuffer: Buffer.from(pdfBytes),
    pageCount: totalPages,
    orientation: primaryOrientation,
    warnings,
    diagnostics: {
      fontMode: fonts.mode,
      embeddedFonts: fonts.embeddedNames,
      sectionCount: sections.length,
      tableCount: parseCtx.counters.tableCount,
      mergedCellCount: parseCtx.counters.mergedCellCount,
      imageCount: parseCtx.counters.imageCount,
      floatingImageCount: parseCtx.counters.floatingImageCount,
      croppedImageCount: parseCtx.counters.croppedImageCount,
      mathCount: parseCtx.counters.mathCount,
      hyperlinkCount: parseCtx.counters.hyperlinkCount,
      textboxCount: parseCtx.counters.textboxCount,
      footnoteCount: parseCtx.counters.footnoteCount,
      substitutedGlyphCount: glyphCounter.substituted,
      unsupportedElements: Array.from(parseCtx.unsupportedSet),
    },
  };
}
