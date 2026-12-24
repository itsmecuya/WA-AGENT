import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { renderDocxToPdfBuffer } from './docxPdfRenderer.ts';
import { StructuredBotLogger } from './logger.ts';
import { QrPdfPlugin } from './qrPdfPlugin.ts';

// Valid 1x1 crimson PNG image bytes
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC',
  'base64'
);

async function buildRichMultiPageDocx(): Promise<Buffer> {
  const zip = new JSZip();

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdImg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/img1.png"/>
  <Relationship Id="rIdHdr1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
  <Relationship Id="rIdFtr1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
</Relationships>`
  );

  zip.file('word/media/img1.png', TINY_PNG);

  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:pPr><w:spacing w:before="200" w:after="100"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="1E3A8A"/></w:rPr>
  </w:style>
</w:styles>`
  );

  zip.file(
    'word/numbering.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="1">
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="decimal"/>
      <w:lvlText w:val="%1."/>
    </w:lvl>
  </w:abstractNum>
  <w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num>
</w:numbering>`
  );

  zip.file(
    'word/header1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:rPr><w:sz w:val="18"/><w:color w:val="64748B"/></w:rPr><w:t>Dokumen Uji CUYARA Core</w:t></w:r></w:p>
</w:hdr>`
  );

  zip.file(
    'word/footer1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr><w:jc w:val="center"/></w:pPr>
    <w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">Halaman </w:t></w:r>
    <w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple>
    <w:r><w:t xml:space="preserve"> dari </w:t></w:r>
    <w:fldSimple w:instr="NUMPAGES"><w:r><w:t>2</w:t></w:r></w:fldSimple>
  </w:p>
</w:ftr>`
  );

  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
            xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <w:body>
    <w:p>
      <w:pPr><w:pStyle w:val="Heading1"/><w:jc w:val="center"/></w:pPr>
      <w:r><w:t>Laporan Operasional Bulanan</w:t></w:r>
    </w:p>
    <w:p>
      <w:r><w:t xml:space="preserve">Status fitur: </w:t></w:r>
      <w:r><w:rPr><w:b/><w:color w:val="15803D"/></w:rPr><w:t>Aktif</w:t></w:r>
      <w:r><w:t xml:space="preserve"> • </w:t></w:r>
      <w:r><w:rPr><w:i/></w:rPr><w:t>Italic</w:t></w:r>
      <w:r><w:t xml:space="preserve"> — </w:t></w:r>
      <w:r><w:rPr><w:u w:val="single"/></w:rPr><w:t>Garis Bawah</w:t></w:r>
      <w:r><w:t xml:space="preserve"> ✓ 🚀</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>
      <w:r><w:t>Item bernomor pertama dengan pembungkus kata otomatis.</w:t></w:r>
    </w:p>
    <w:tbl>
      <w:tblGrid><w:gridCol w:w="3000"/><w:gridCol w:w="6000"/></w:tblGrid>
      <w:tr>
        <w:trPr><w:tblHeader/></w:trPr>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Komponen</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Keterangan</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>OOXML Engine</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Mempertahankan tabel, margin, daftar, gambar, dan header/footer.</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        <w:drawing>
          <wp:inline>
            <wp:extent cx="1524000" cy="1016000"/>
            <a:graphic><a:graphicData><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:blipFill><a:blip r:embed="rIdImg1"/></pic:blipFill></pic:pic></a:graphicData></a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>
    <w:p><w:r><w:br w:type="page"/></w:r></w:p>
    <w:p><w:r><w:t>Konten Halaman Kedua Setelah Page Break Eksplisit</w:t></w:r></w:p>
    <w:sectPr>
      <w:headerReference w:type="default" r:id="rIdHdr1"/>
      <w:footerReference w:type="default" r:id="rIdFtr1"/>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720"/>
    </w:sectPr>
  </w:body>
</w:document>`
  );

  return zip.generateAsync({ type: 'nodebuffer' });
}

test('renderDocxToPdfBuffer renders OOXML styles, lists, tables, embedded PNG, headers/footers, and multi-page page breaks cleanly', async () => {
  const docxBuf = await buildRichMultiPageDocx();
  const res = await renderDocxToPdfBuffer(docxBuf, { title: 'Laporan Uji' });

  assert.equal(res.warnings.length, 0);
  assert.equal(res.orientation, 'PORTRAIT');
  assert.equal(res.pageCount >= 2, true);
  assert.equal(res.pdfBuffer.subarray(0, 5).toString('utf8'), '%PDF-');

  const loaded = await PDFDocument.load(res.pdfBuffer);
  assert.equal(loaded.getPageCount(), res.pageCount);
  // Check embedded image XObject exists inside PDF structure
  const rawPdfAscii = res.pdfBuffer.toString('latin1');
  assert.match(rawPdfAscii, /\/Subtype\s*\/Image/);
});

test('QrPdfPlugin uses OOXML renderer for .docx and returns explicit honest error for binary .doc without soffice', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuyara-docx-pdf-'));
  try {
    const plugin = new QrPdfPlugin(dir, new StructuredBotLogger(50), {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
    });

    const docxBuf = await buildRichMultiPageDocx();
    const out = await plugin.generatePdfFromDocument({
      fileName: 'multi-halaman.docx',
      dataBase64: docxBuf.toString('base64'),
    });
    assert.equal(out.record.pageCount >= 2, true);
    assert.equal(out.record.sourceFormat, 'DOCX');

    await assert.rejects(
      () =>
        plugin.generatePdfFromDocument({
          fileName: 'legacy97.doc',
          dataBase64: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]).toString('base64'),
        }),
      /LibreOffice|soffice/i
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

export function createTestPng(
  width: number,
  height: number,
  pixelRgb: (x: number, y: number) => [number, number, number]
): Buffer {
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y += 1) {
    const rowOff = y * (1 + width * 3);
    raw[rowOff] = 0; // filter: None
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = pixelRgb(x, y);
      const off = rowOff + 1 + x * 3;
      raw[off] = r;
      raw[off + 1] = g;
      raw[off + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export async function buildComprehensiveFidelityDocx(): Promise<Buffer> {
  const zip = new JSZip();

  const logoPng = createTestPng(64, 64, (x, y) => {
    const dx = x - 32;
    const dy = y - 32;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 16) return [244, 63, 94]; // pink core
    if (d < 28) return [24, 24, 32]; // dark ring
    return [241, 245, 249];
  });

  // 4-quadrant color target to verify a:srcRect cropping visually:
  // top-left: red, top-right: green, bottom-left: blue, bottom-right: gold
  const quadPng = createTestPng(80, 80, (x, y) => {
    if (y < 40 && x < 40) return [220, 38, 38];
    if (y < 40 && x >= 40) return [22, 163, 74];
    if (y >= 40 && x < 40) return [37, 99, 235];
    return [234, 179, 8];
  });

  const bannerPng = createTestPng(180, 50, (x, y) => {
    const t = x / 180;
    const stripe = (Math.floor((x + y) / 10) % 2) === 0 ? 1 : 0.85;
    return [
      Math.round((30 + t * 180) * stripe),
      Math.round((58 + (1 - t) * 110) * stripe),
      Math.round((138 + t * 40) * stripe),
    ];
  });

  const badgePng = createTestPng(72, 72, (x, y) => {
    if (x < 4 || x >= 68 || y < 4 || y >= 68) return [15, 23, 42];
    if (y < 24) return [14, 165, 233];
    if (y < 48) return [248, 250, 252];
    return [16, 185, 129];
  });

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
  <Override PartName="/word/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/headerFirst.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdBanner" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/banner.png"/>
  <Relationship Id="rIdQuad" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/quad.png"/>
  <Relationship Id="rIdBadge" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/badge.png"/>
  <Relationship Id="rIdHdrFirst" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="headerFirst.xml"/>
  <Relationship Id="rIdHdrDef" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
  <Relationship Id="rIdFtrDef" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
  <Relationship Id="rIdLink1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://github.com/itsmecuya/SC-CUYARA-Core" TargetMode="External"/>
</Relationships>`
  );

  zip.file(
    'word/_rels/headerFirst.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/>
</Relationships>`
  );

  zip.file('word/media/logo.png', logoPng);
  zip.file('word/media/quad.png', quadPng);
  zip.file('word/media/banner.png', bannerPng);
  zip.file('word/media/badge.png', badgePng);

  zip.file(
    'word/theme/theme1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="CuyaraTheme">
  <a:themeElements>
    <a:clrScheme name="Cuyara">
      <a:dk1><a:srgbClr val="0F172A"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:accent1><a:srgbClr val="BE123C"/></a:accent1>
      <a:accent2><a:srgbClr val="0369A1"/></a:accent2>
      <a:hlink><a:srgbClr val="1D4ED8"/></a:hlink>
    </a:clrScheme>
    <a:fontScheme name="CuyaraFonts">
      <a:majorFont><a:latin typeface="Calibri"/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/></a:minorFont>
    </a:fontScheme>
  </a:themeElements>
</a:theme>`
  );

  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr><w:sz w:val="20"/><w:color w:val="1E293B"/></w:rPr></w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:pPr><w:keepNext/><w:spacing w:before="180" w:after="80"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="28"/><w:color w:themeColor="accent1"/></w:rPr>
  </w:style>
  <w:style w:type="table" w:styleId="TableGrid">
    <w:tblPr>
      <w:tblBorders>
        <w:top w:val="single" w:sz="6" w:color="334155"/>
        <w:left w:val="single" w:sz="6" w:color="334155"/>
        <w:bottom w:val="single" w:sz="6" w:color="334155"/>
        <w:right w:val="single" w:sz="6" w:color="334155"/>
        <w:insideH w:val="single" w:sz="4" w:color="94A3B8"/>
        <w:insideV w:val="single" w:sz="4" w:color="94A3B8"/>
      </w:tblBorders>
    </w:tblPr>
  </w:style>
</w:styles>`
  );

  zip.file(
    'word/numbering.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="10">
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="decimal"/>
      <w:lvlText w:val="%1."/>
      <w:pPr><w:ind w:left="360" w:hanging="240"/></w:pPr>
    </w:lvl>
    <w:lvl w:ilvl="1">
      <w:start w:val="1"/>
      <w:numFmt w:val="decimal"/>
      <w:lvlText w:val="%1.%2."/>
      <w:pPr><w:ind w:left="720" w:hanging="320"/></w:pPr>
    </w:lvl>
  </w:abstractNum>
  <w:abstractNum w:abstractNumId="20">
    <w:lvl w:ilvl="0">
      <w:numFmt w:val="bullet"/>
      <w:lvlText w:val="&#xF0B7;"/>
      <w:rPr><w:rFonts w:ascii="Symbol" w:hAnsi="Symbol"/></w:rPr>
      <w:pPr><w:ind w:left="360" w:hanging="220"/></w:pPr>
    </w:lvl>
  </w:abstractNum>
  <w:num w:numId="10"><w:abstractNumId w:val="10"/></w:num>
  <w:num w:numId="20"><w:abstractNumId w:val="20"/></w:num>
</w:numbering>`
  );

  zip.file(
    'word/footnotes.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:footnote w:id="1">
    <w:p><w:r><w:t>Catatan kaki uji: dirender menggunakan font TrueType Unicode (DejaVu / Liberation) secara native.</w:t></w:r></w:p>
  </w:footnote>
</w:footnotes>`
  );

  // First-page letterhead header with table + logo image
  zip.file(
    'word/headerFirst.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
       xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
       xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
       xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:tbl>
    <w:tblPr>
      <w:tblW w:w="9600" w:type="dxa"/>
      <w:tblBorders>
        <w:bottom w:val="double" w:sz="8" w:color="BE123C"/>
      </w:tblBorders>
    </w:tblPr>
    <w:tblGrid><w:gridCol w:w="1200"/><w:gridCol w:w="8400"/></w:tblGrid>
    <w:tr>
      <w:tc>
        <w:p>
          <w:r><w:drawing><wp:inline><wp:extent cx="342900" cy="342900"/><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdLogo"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>
        </w:p>
      </w:tc>
      <w:tc>
        <w:p><w:r><w:rPr><w:b/><w:sz w:val="22"/><w:color w:val="0F172A"/></w:rPr><w:t>CUYARA CORE — KOP SURAT HALAMAN PERTAMA</w:t></w:r></w:p>
        <w:p><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="475569"/></w:rPr><w:t>Audit Fidelitas Word to PDF · Native Android ARM64 OOXML Engine</w:t></w:r></w:p>
      </w:tc>
    </w:tr>
  </w:tbl>
</w:hdr>`
  );

  zip.file(
    'word/header1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:rPr><w:i/><w:sz w:val="16"/><w:color w:val="64748B"/></w:rPr><w:t>CUYARA Core · Laporan Uji Multi-Seksi</w:t></w:r></w:p>
</w:hdr>`
  );

  zip.file(
    'word/footer1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr><w:jc w:val="center"/></w:pPr>
    <w:r><w:rPr><w:sz w:val="16"/><w:color w:val="475569"/></w:rPr><w:t xml:space="preserve">Halaman </w:t></w:r>
    <w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple>
    <w:r><w:rPr><w:sz w:val="16"/><w:color w:val="475569"/></w:rPr><w:t xml:space="preserve"> dari </w:t></w:r>
    <w:fldSimple w:instr="NUMPAGES"><w:r><w:t>3</w:t></w:r></w:fldSimple>
  </w:p>
</w:ftr>`
  );

  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
            xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
            xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"
            xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"
            xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">
  <w:body>
    <!-- SECTION 1: PORTRAIT (with first-page letterhead) -->
    <w:p>
      <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
      <w:r><w:t>1. Simbol Unicode, Tipografi &amp; Persamaan OMML</w:t></w:r>
      <w:r><w:footnoteReference w:id="1"/></w:r>
    </w:p>
    <w:p>
      <w:r><w:t xml:space="preserve">Matematika: ∑ ∫ √ ≤ ≥ ≠ ± × ÷ ∞ π α β γ θ Δ → ↔ | Status: ☐ ☑ ✓ ✗ | Mata uang: € £ ¥ | Wingdings: </w:t></w:r>
      <w:r><w:sym w:font="Wingdings" w:char="F0FC"/></w:r>
    </w:p>
    <w:p>
      <m:oMathPara>
        <m:oMath>
          <m:r><m:t>x = </m:t></m:r>
          <m:f>
            <m:num>
              <m:r><m:t>-b ± </m:t></m:r>
              <m:rad><m:e><m:sSup><m:e><m:r><m:t>b</m:t></m:r></m:e><m:sup><m:r><m:t>2</m:t></m:r></m:sup></m:sSup><m:r><m:t> - 4ac</m:t></m:r></m:e></m:rad>
            </m:num>
            <m:den><m:r><m:t>2a</m:t></m:r></m:den>
          </m:f>
        </m:oMath>
      </m:oMathPara>
    </w:p>
    <w:p>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman"/><w:b/></w:rPr><w:t xml:space="preserve">Serif Bold </w:t></w:r>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman"/><w:i/></w:rPr><w:t xml:space="preserve">Serif Italic </w:t></w:r>
      <w:r><w:rPr><w:rFonts w:ascii="Consolas"/><w:highlight w:val="yellow"/></w:rPr><w:t xml:space="preserve">MonoHighlight</w:t></w:r>
      <w:r><w:t xml:space="preserve"> </w:t></w:r>
      <w:r><w:rPr><w:u w:val="double" w:color="BE123C"/></w:rPr><w:t>DoubleUnderline</w:t></w:r>
      <w:r><w:t xml:space="preserve"> </w:t></w:r>
      <w:r><w:rPr><w:strike/></w:rPr><w:t>Coret</w:t></w:r>
      <w:r><w:t xml:space="preserve"> H</w:t></w:r>
      <w:r><w:rPr><w:vertAlign w:val="subscript"/></w:rPr><w:t>2</w:t></w:r>
      <w:r><w:t>O · E=mc</w:t></w:r>
      <w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:t>2</w:t></w:r>
    </w:p>
    <w:p>
      <w:r><w:t xml:space="preserve">Track changes: </w:t></w:r>
      <w:ins w:id="1" w:author="Auditor"><w:r><w:rPr><w:color w:val="15803D"/></w:rPr><w:t>Teks Disisipkan Valid</w:t></w:r></w:ins>
      <w:del w:id="2" w:author="Auditor"><w:r><w:delText>HAPUS_INI_JANGAN_TAMPIL</w:delText></w:r></w:del>
      <w:r><w:t xml:space="preserve"> · Tautan: </w:t></w:r>
      <w:hyperlink r:id="rIdLink1"><w:r><w:t>Repo SC-CUYARA-Core</w:t></w:r></w:hyperlink>
    </w:p>

    <!-- Tab stop with dot leader + paragraph border/shading -->
    <w:p>
      <w:pPr>
        <w:pBdr>
          <w:top w:val="single" w:sz="4" w:color="CBD5E1"/>
          <w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/>
          <w:left w:val="single" w:sz="12" w:color="0369A1"/>
          <w:right w:val="single" w:sz="4" w:color="CBD5E1"/>
        </w:pBdr>
        <w:shd w:fill="F1F5F9"/>
        <w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9000"/></w:tabs>
      </w:pPr>
      <w:r><w:rPr><w:b/></w:rPr><w:t>Daftar Isi — Ringkasan Eksekutif</w:t><w:tab/><w:t>Rp 1.250.000</w:t></w:r>
    </w:p>

    <!-- Multi-level list & Symbol bullet -->
    <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="10"/></w:numPr></w:pPr><w:r><w:t>Bab Pertama (level 1)</w:t></w:r></w:p>
    <w:p><w:pPr><w:numPr><w:ilvl w:val="1"/><w:numId w:val="10"/></w:numPr></w:pPr><w:r><w:t>Sub-bab 1.1 otomatis</w:t></w:r></w:p>
    <w:p><w:pPr><w:numPr><w:ilvl w:val="1"/><w:numId w:val="10"/></w:numPr></w:pPr><w:r><w:t>Sub-bab 1.2 otomatis</w:t></w:r></w:p>
    <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="10"/></w:numPr></w:pPr><w:r><w:t>Bab Kedua (reset sub-level)</w:t></w:r></w:p>
    <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="20"/></w:numPr></w:pPr><w:r><w:t>Bullet dari font Symbol PUA 0xF0B7</w:t></w:r></w:p>

    <!-- Floating image with wrapSquare + wrapping text -->
    <w:p>
      <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
      <w:r><w:t>2. Gambar Inline, Crop (srcRect), dan Floating Wrap</w:t></w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:drawing>
          <wp:anchor behindDoc="0" distT="57150" distB="57150" distL="114300" distR="114300">
            <wp:positionH relativeFrom="column"><wp:align>right</wp:align></wp:positionH>
            <wp:positionV relativeFrom="paragraph"><wp:posOffset>0</wp:posOffset></wp:positionV>
            <wp:extent cx="914400" cy="914400"/>
            <wp:wrapSquare wrapText="bothSides"/>
            <a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdBadge"/></pic:blipFill></pic:pic></a:graphicData></a:graphic>
          </wp:anchor>
        </w:drawing>
      </w:r>
      <w:r><w:t>Paragraf ini membungkus (wrapSquare) di sebelah kiri gambar badge mengambang yang diletakkan rata kanan. Setiap baris teks secara otomatis mempersempit lebar baris agar tidak menabrak gambar mengambang, lalu kembali ke lebar penuh setelah melewati batas bawah gambar. Ini memastikan tata letak dokumen Word modern tetap rapi dan mudah dibaca pada perangkat Android.</w:t></w:r>
    </w:p>

    <!-- Inline banner + cropped top-left red quadrant (50% right & 50% bottom cropped) -->
    <w:p>
      <w:r><w:t xml:space="preserve">Banner inline &amp; hasil crop kuadran merah (kanan/bawah dipotong 50%): </w:t></w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:drawing>
          <wp:inline>
            <wp:extent cx="2057400" cy="571500"/>
            <a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdBanner"/></pic:blipFill></pic:pic></a:graphicData></a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
      <w:r><w:t xml:space="preserve">   </w:t></w:r>
      <w:r>
        <w:drawing>
          <wp:inline>
            <wp:extent cx="685800" cy="685800"/>
            <a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdQuad"/><a:srcRect l="0" t="0" r="50000" b="50000"/></pic:blipFill></pic:pic></a:graphicData></a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>

    <!-- Textbox -->
    <w:p>
      <w:r>
        <w:drawing>
          <wp:inline>
            <wp:extent cx="4572000" cy="685800"/>
            <a:graphic><a:graphicData>
              <wps:wsp>
                <wps:spPr>
                  <a:solidFill><a:srgbClr val="FFF1F2"/></a:solidFill>
                  <a:ln w="12700"><a:solidFill><a:srgbClr val="BE123C"/></a:solidFill></a:ln>
                </wps:spPr>
                <wps:txbx>
                  <w:txbxContent>
                    <w:p><w:r><w:rPr><w:b/><w:color w:val="9F1239"/></w:rPr><w:t>Kotak Teks (Textbox): Konten ini dirender utuh dengan border &amp; shading asli.</w:t></w:r></w:p>
                  </w:txbxContent>
                </wps:txbx>
              </wps:wsp>
            </a:graphicData></a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>

    <!-- Section break to Section 2: LANDSCAPE -->
    <w:p>
      <w:pPr>
        <w:sectPr>
          <w:titlePg/>
          <w:headerReference w:type="first" r:id="rIdHdrFirst"/>
          <w:headerReference w:type="default" r:id="rIdHdrDef"/>
          <w:footerReference w:type="default" r:id="rIdFtrDef"/>
          <w:pgSz w:w="11906" w:h="16838"/>
          <w:pgMar w:top="1300" w:right="1100" w:bottom="1200" w:left="1100" w:header="500" w:footer="500"/>
        </w:sectPr>
      </w:pPr>
    </w:p>

    <!-- SECTION 2: LANDSCAPE COMPLEX TABLE (gridSpan + vMerge + nested table) -->
    <w:p>
      <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
      <w:r><w:t>3. Seksi Landscape: Tabel Kompleks (gridSpan, vMerge, Nested Table)</w:t></w:r>
    </w:p>
    <w:tbl>
      <w:tblPr>
        <w:tblStyle w:val="TableGrid"/>
        <w:tblW w:w="5000" w:type="pct"/>
      </w:tblPr>
      <w:tblGrid>
        <w:gridCol w:w="2200"/>
        <w:gridCol w:w="3000"/>
        <w:gridCol w:w="4200"/>
        <w:gridCol w:w="2800"/>
      </w:tblGrid>
      <w:tr>
        <w:trPr><w:tblHeader/></w:trPr>
        <w:tc><w:tcPr><w:shd w:fill="0F172A"/></w:tcPr><w:p><w:r><w:rPr><w:b/><w:color w:val="FFFFFF"/></w:rPr><w:t>Divisi</w:t></w:r></w:p></w:tc>
        <w:tc><w:tcPr><w:gridSpan w:val="2"/><w:shd w:fill="1E3A8A"/></w:tcPr><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="FFFFFF"/></w:rPr><w:t>Detail Gabungan Horizontal (gridSpan=2)</w:t></w:r></w:p></w:tc>
        <w:tc><w:tcPr><w:shd w:fill="0F172A"/></w:tcPr><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="FFFFFF"/></w:rPr><w:t>Anggaran</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc>
          <w:tcPr><w:vMerge w:val="restart"/><w:shd w:fill="E0F2FE"/><w:vAlign w:val="center"/></w:tcPr>
          <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>Operasional (vMerge 2 baris)</w:t></w:r></w:p>
        </w:tc>
        <w:tc><w:p><w:r><w:t>Infrastruktur Bot</w:t></w:r></w:p></w:tc>
        <w:tc>
          <w:p><w:r><w:t>Sub-tabel bersarang:</w:t></w:r></w:p>
          <w:tbl>
            <w:tblPr>
              <w:tblBorders>
                <w:top w:val="single" w:sz="4" w:color="0369A1"/>
                <w:bottom w:val="single" w:sz="4" w:color="0369A1"/>
                <w:left w:val="single" w:sz="4" w:color="0369A1"/>
                <w:right w:val="single" w:sz="4" w:color="0369A1"/>
                <w:insideV w:val="single" w:sz="4" w:color="0369A1"/>
              </w:tblBorders>
            </w:tblPr>
            <w:tblGrid><w:gridCol w:w="1800"/><w:gridCol w:w="1800"/></w:tblGrid>
            <w:tr>
              <w:tc><w:tcPr><w:shd w:fill="F0F9FF"/></w:tcPr><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Node</w:t></w:r></w:p></w:tc>
              <w:tc><w:tcPr><w:shd w:fill="F0F9FF"/></w:tcPr><w:p><w:r><w:t>ARM64 ✓</w:t></w:r></w:p></w:tc>
            </w:tr>
          </w:tbl>
        </w:tc>
        <w:tc><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:t>€ 450,00</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:tcPr><w:vMerge/></w:tcPr><w:p/></w:tc>
        <w:tc><w:p><w:r><w:t>Validasi &amp; QA</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Pengujian regresi lintas platform ≥ 99% lulus.</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:t>£ 280,00</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>

    <!-- Section break to Section 3: PORTRAIT 2-COLUMN -->
    <w:p>
      <w:pPr>
        <w:sectPr>
          <w:type w:val="nextPage"/>
          <w:headerReference w:type="default" r:id="rIdHdrDef"/>
          <w:footerReference w:type="default" r:id="rIdFtrDef"/>
          <w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>
          <w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="450" w:footer="450"/>
        </w:sectPr>
      </w:pPr>
    </w:p>

    <!-- SECTION 3: 2-COLUMN WITH SEPARATOR -->
    <w:p>
      <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
      <w:r><w:t>4. Seksi Dua Kolom</w:t></w:r>
    </w:p>
    <w:p><w:r><w:t>Kolom pertama berisi uraian ringkas mengenai tata letak multi-kolom dengan garis pemisah vertikal otomatis di tengah halaman.</w:t></w:r></w:p>
    <w:p><w:r><w:br w:type="column"/></w:r></w:p>
    <w:p><w:r><w:rPr><w:b/><w:color w:themeColor="accent2"/></w:rPr><w:t>Kolom Kedua (Column Break)</w:t></w:r></w:p>
    <w:p><w:r><w:t>Konten ini melompat ke kolom kedua secara akurat setelah elemen w:br w:type="column", mempertahankan margin dan footer nomor halaman global.</w:t></w:r></w:p>

    <w:sectPr>
      <w:type w:val="nextPage"/>
      <w:headerReference w:type="default" r:id="rIdHdrDef"/>
      <w:footerReference w:type="default" r:id="rIdFtrDef"/>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1200" w:right="1100" w:bottom="1200" w:left="1100" w:header="500" w:footer="500"/>
      <w:cols w:num="2" w:space="540" w:sep="1"/>
    </w:sectPr>
  </w:body>
</w:document>`
  );

  return zip.generateAsync({ type: 'nodebuffer' });
}

test('renderDocxToPdfBuffer renders Unicode TTF fonts, OMML math, merged/nested tables, cropped & floating wrapped images, hyperlinks, footnotes, multi-section portrait/landscape/columns', async () => {
  const docxBuf = await buildComprehensiveFidelityDocx();
  const res = await renderDocxToPdfBuffer(docxBuf, { title: 'Audit Fidelitas FIX-004' });

  assert.equal(res.warnings.length, 0, `Unexpected warnings: ${res.warnings.join('; ')}`);
  assert.equal(res.diagnostics.fontMode, 'unicode-ttf');
  assert.equal(res.diagnostics.embeddedFonts.length >= 6, true);
  assert.equal(res.diagnostics.sectionCount, 3);
  assert.equal(res.diagnostics.mathCount >= 1, true);
  assert.equal(res.diagnostics.tableCount >= 2, true);
  assert.equal(res.diagnostics.imageCount >= 3, true);
  assert.equal(res.diagnostics.floatingImageCount >= 1, true);
  assert.equal(res.diagnostics.croppedImageCount >= 1, true);
  assert.equal(res.diagnostics.hyperlinkCount >= 1, true);
  assert.equal(res.diagnostics.footnoteCount >= 1, true);
  assert.equal(res.pageCount >= 3, true);

  const loaded = await PDFDocument.load(res.pdfBuffer);
  assert.equal(loaded.getPageCount(), res.pageCount);
  const p1 = loaded.getPage(0).getSize();
  const p2 = loaded.getPage(1).getSize();
  const pLast = loaded.getPage(res.pageCount - 1).getSize();
  assert.equal(p1.height > p1.width, true, 'Section 1 should be Portrait');
  assert.equal(p2.width > p2.height, true, 'Section 2 should be Landscape');
  assert.equal(pLast.height > pLast.width, true, 'Section 3 should be Portrait 2-column');

  const annotsArr = loaded.getPage(0).node.Annots();
  assert.ok(annotsArr && annotsArr.size() >= 1, 'Expected at least 1 decoded PDF Link annotation on page 1');
  let foundLinkUri = false;
  for (let i = 0; i < annotsArr.size(); i += 1) {
    const annotObj = loaded.context.lookup(annotsArr.get(i));
    const str = String(annotObj ?? '');
    if (str.includes('Link') && str.includes('SC-CUYARA-Core')) {
      foundLinkUri = true;
      break;
    }
  }
  assert.equal(foundLinkUri, true, 'Expected decoded /Link annotation pointing to SC-CUYARA-Core');
  const rawPdf = res.pdfBuffer.toString('latin1');
  assert.equal(rawPdf.includes('HAPUS_INI_JANGAN_TAMPIL'), false, 'w:del text must be excluded');
});

test('renderDocxToPdfBuffer emits explicit honest diagnostics warnings for unsupported Chart, SmartArt, OLE, and missing image relations', async () => {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdMissing" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/missing.png"/>
  <Relationship Id="rIdExt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="https://example.com/pic.png" TargetMode="External"/>
</Relationships>`
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
            xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
            xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"
            xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"
            xmlns:dgm="http://schemas.openxmlformats.org/drawingml/2006/diagram">
  <w:body>
    <w:p><w:r><w:t>Dokumen dengan elemen tidak didukung penuh:</w:t></w:r></w:p>
    <w:p><w:r><w:drawing><wp:inline><wp:extent cx="914400" cy="914400"/><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdMissing"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>
    <w:p><w:r><w:drawing><wp:inline><wp:extent cx="914400" cy="914400"/><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:link="rIdExt"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>
    <w:p><w:r><w:drawing><wp:inline><a:graphic><a:graphicData><c:chart r:id="rIdChart1"/></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>
    <w:p><w:r><w:drawing><wp:inline><a:graphic><a:graphicData><dgm:relIds r:dm="rIdDgm1"/></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>
    <w:p><w:r><w:object/></w:r></w:p>
  </w:body>
</w:document>`
  );
  const buf = await zip.generateAsync({ type: 'nodebuffer' });
  const res = await renderDocxToPdfBuffer(buf, { title: 'Warn Test' });
  assert.equal(res.pdfBuffer.subarray(0, 5).toString('utf8'), '%PDF-');
  assert.equal(res.warnings.length >= 3, true, `Expected >= 3 warnings, got: ${JSON.stringify(res.warnings)}`);
  const joined = res.warnings.join(' | ').toLowerCase();
  assert.match(joined, /chart|grafik/);
  assert.match(joined, /smartart|diagram/);
  assert.match(joined, /ole|objek/);
});

function crc32Png(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32Png(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function createSolidPng(width: number, height: number, dpi?: number): Buffer {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const rowBytes = 1 + width * 3;
  const raw = Buffer.alloc(rowBytes * height);
  for (let y = 0; y < height; y += 1) {
    const off = y * rowBytes;
    raw[off] = 0;
    for (let x = 0; x < width; x += 1) {
      raw[off + 1 + x * 3] = 24;
      raw[off + 2 + x * 3] = 116;
      raw[off + 3 + x * 3] = 205;
    }
  }
  const chunks = [makePngChunk('IHDR', ihdr)];
  if (dpi && dpi > 0) {
    const pxPerMeter = Math.round(dpi / 0.0254);
    const phys = Buffer.alloc(9);
    phys.writeUInt32BE(pxPerMeter, 0);
    phys.writeUInt32BE(pxPerMeter, 4);
    phys[8] = 1; // meters
    chunks.push(makePngChunk('pHYs', phys));
  }
  chunks.push(makePngChunk('IDAT', zlib.deflateSync(raw)));
  chunks.push(makePngChunk('IEND', Buffer.alloc(0)));
  return Buffer.concat([sig, ...chunks]);
}

function decodePdfPageContentText(loaded: PDFDocument, pageIndex: number): string {
  const page = loaded.getPage(pageIndex);
  const contents = page.node.Contents();
  if (!contents) return '';
  const collectStream = (refOrObj: unknown): string => {
    const obj: any = loaded.context.lookup(refOrObj as any) ?? refOrObj;
    if (!obj) return '';
    if (Array.isArray(obj.array)) {
      return obj.array.map((el: unknown) => collectStream(el)).join('\n');
    }
    const raw: Uint8Array | undefined = obj.contents;
    if (!raw) return '';
    try {
      return zlib.inflateSync(Buffer.from(raw)).toString('latin1');
    } catch {
      return Buffer.from(raw).toString('latin1');
    }
  };
  return collectStream(contents);
}

test('renderDocxToPdfBuffer honors PNG pHYs physical DPI, preserves aspect ratio without blowing up icons, and prevents header/footer/footnote overlap', async () => {
  const zip = new JSZip();
  // 300x150 px PNG at 300 DPI => physical size = 1in x 0.5in = 72pt x 36pt
  const dpi300Png = createSolidPng(300, 150, 300);
  // 16x16 px small icon (no pHYs, default 96 DPI) => 12pt x 12pt (must NOT stretch to 48pt!)
  const smallIconPng = createSolidPng(16, 16);

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/header2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/header3.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
  <Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdImgDpi" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/dpi300.png"/>
  <Relationship Id="rIdImgIcon" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/icon16.png"/>
  <Relationship Id="rIdHdrFirst" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
  <Relationship Id="rIdHdrEven" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header2.xml"/>
  <Relationship Id="rIdHdrDef" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header3.xml"/>
  <Relationship Id="rIdFtrDef" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
  <Relationship Id="rIdFn" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/>
</Relationships>`
  );
  zip.file('word/media/dpi300.png', dpi300Png);
  zip.file('word/media/icon16.png', smallIconPng);

  // Tall 4-line header so it exceeds naive marginTop=36pt!
  const makeTallHeader = (label: string) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:r><w:t>${label} - Baris 1</w:t></w:r></w:p>
  <w:p><w:r><w:t>${label} - Baris 2</w:t></w:r></w:p>
  <w:p><w:r><w:t>${label} - Baris 3</w:t></w:r></w:p>
  <w:p><w:r><w:t>${label} - Baris 4</w:t></w:r></w:p>
</w:hdr>`;
  zip.file('word/header1.xml', makeTallHeader('HDR_FIRST_PAGE'));
  zip.file('word/header2.xml', makeTallHeader('HDR_EVEN_PAGE'));
  zip.file('word/header3.xml', makeTallHeader('HDR_ODD_DEFAULT'));

  // Tall 3-line footer exceeding naive marginBottom=36pt
  zip.file(
    'word/footer1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:r><w:t>FTR_LINE_1</w:t></w:r></w:p>
  <w:p><w:r><w:t>FTR_LINE_2</w:t></w:r></w:p>
  <w:p><w:r><w:t>FTR_LINE_3</w:t></w:r></w:p>
</w:ftr>`
  );

  zip.file(
    'word/footnotes.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:footnote w:id="1">
    <w:p><w:r><w:t>Catatan kaki panjang pertama yang harus berada di atas footer dan di bawah teks utama.</w:t></w:r></w:p>
  </w:footnote>
</w:footnotes>`
  );

  zip.file(
    'word/settings.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:evenAndOddHeaders/>
</w:settings>`
  );

  const fillerParas = Array.from({ length: 48 }, (_, i) =>
    `<w:p><w:r><w:t>Paragraf isi nomor ${i + 1} untuk menguji perpindahan tiga halaman penuh tanpa tumpang tindih header, footnote, maupun footer.</w:t></w:r></w:p>`
  ).join('\n');

  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
            xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
            xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:body>
    <w:p>
      <w:r><w:t>Uji Gambar DPI + Footnote</w:t></w:r>
      <w:r><w:footnoteReference w:id="1"/></w:r>
    </w:p>
    <!-- Image 1: no wp:extent, relies on pHYs 300 DPI => ~72pt x 36pt -->
    <w:p>
      <w:r>
        <w:drawing>
          <wp:inline>
            <a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdImgDpi"/></pic:blipFill></pic:pic></a:graphicData></a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>
    <!-- Image 2: small 16x16 icon without extent => ~12pt x 12pt -->
    <w:p>
      <w:r>
        <w:drawing>
          <wp:inline>
            <a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdImgIcon"/></pic:blipFill></pic:pic></a:graphicData></a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>
    <!-- Image 3: explicit width 144pt (1828800 EMU), cropped srcRect left/right 25%, missing cy -> aspect locked -->
    <w:p>
      <w:r>
        <w:drawing>
          <wp:inline>
            <wp:extent cx="1828800" cy="0"/>
            <a:graphic><a:graphicData><pic:pic>
              <pic:blipFill>
                <a:blip r:embed="rIdImgDpi"/>
                <a:srcRect l="25000" r="25000" t="0" b="0"/>
              </pic:blipFill>
            </pic:pic></a:graphicData></a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>
    ${fillerParas}
    <w:sectPr>
      <w:titlePg/>
      <w:headerReference w:type="first" r:id="rIdHdrFirst"/>
      <w:headerReference w:type="even" r:id="rIdHdrEven"/>
      <w:headerReference w:type="default" r:id="rIdHdrDef"/>
      <w:footerReference w:type="first" r:id="rIdFtrDef"/>
      <w:footerReference w:type="even" r:id="rIdFtrDef"/>
      <w:footerReference w:type="default" r:id="rIdFtrDef"/>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="720" w:right="1080" w:bottom="720" w:left="1080" w:header="360" w:footer="360"/>
    </w:sectPr>
  </w:body>
</w:document>`
  );

  const docxBuf = await zip.generateAsync({ type: 'nodebuffer' });
  const res = await renderDocxToPdfBuffer(docxBuf, { title: 'Fidelity Regression Task A' });
  assert.equal(res.pageCount >= 3, true, `Expected >= 3 pages, got ${res.pageCount}`);

  const loaded = await PDFDocument.load(res.pdfBuffer);
  const p0Stream = decodePdfPageContentText(loaded, 0);

  // Extract actual drawn image boxes by tracking PDF graphics state (q/Q, cm, re clip rect, /Image Do)
  const extractDrawnImageBoxes = (stream: string): Array<{ w: number; h: number; x: number; y: number }> => {
    const boxes: Array<{ w: number; h: number; x: number; y: number }> = [];
    type Mat = [number, number, number, number, number, number];
    type ClipBox = { x: number; y: number; w: number; h: number } | null;
    const stack: Array<{ ctm: Mat; clip: ClipBox }> = [{ ctm: [1, 0, 0, 1, 0, 0], clip: null }];
    let pendingRect: { x: number; y: number; w: number; h: number } | null = null;
    const mul = (a: Mat, b: Mat): Mat => [
      a[0] * b[0] + a[2] * b[1],
      a[1] * b[0] + a[3] * b[1],
      a[0] * b[2] + a[2] * b[3],
      a[1] * b[2] + a[3] * b[3],
      a[0] * b[4] + a[2] * b[5] + a[4],
      a[1] * b[4] + a[3] * b[5] + a[5],
    ];
    for (const rawLine of stream.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      const top = stack[stack.length - 1];
      if (line === 'q') {
        stack.push({ ctm: [...top.ctm] as Mat, clip: top.clip ? { ...top.clip } : null });
        pendingRect = null;
      } else if (line === 'Q') {
        if (stack.length > 1) stack.pop();
        pendingRect = null;
      } else if (/^[\d.\-]+\s+[\d.\-]+\s+[\d.\-]+\s+[\d.\-]+\s+[\d.\-]+\s+[\d.\-]+\s+cm$/.test(line)) {
        const parts = line.split(/\s+/).slice(0, 6).map(Number);
        top.ctm = mul(top.ctm, parts as Mat);
      } else if (/^[\d.\-]+\s+[\d.\-]+\s+[\d.\-]+\s+[\d.\-]+\s+re$/.test(line)) {
        const [rx, ry, rw, rh] = line.split(/\s+/).slice(0, 4).map(Number);
        pendingRect = { x: rx, y: ry, w: rw, h: rh };
      } else if ((line === 'W' || line === 'W*') && pendingRect) {
        top.clip = pendingRect;
      } else if (/^\/Image[^\s]*\s+Do$/.test(line)) {
        if (top.clip) {
          boxes.push({ w: top.clip.w, h: top.clip.h, x: top.clip.x, y: top.clip.y });
        } else {
          boxes.push({
            w: Math.abs(top.ctm[0]),
            h: Math.abs(top.ctm[3]),
            x: top.ctm[4],
            y: top.ctm[5],
          });
        }
      }
    }
    return boxes;
  };

  const drawnBoxes = extractDrawnImageBoxes(p0Stream);
  assert.equal(drawnBoxes.length, 3, `Expected 3 drawn images on page 1, got ${drawnBoxes.length}`);

  const img1W = drawnBoxes[0].w;
  const img1H = drawnBoxes[0].h;
  assert.ok(Math.abs(img1W - 72) < 1.5 && Math.abs(img1H - 36) < 1.5, `300 DPI 300x150 image should draw ~72x36pt, got ${img1W}x${img1H}`);

  const img2W = drawnBoxes[1].w;
  const img2H = drawnBoxes[1].h;
  assert.ok(img2W >= 10 && img2W <= 14 && img2H >= 10 && img2H <= 14, `16x16 icon must stay ~12x12pt (not 48pt), got ${img2W}x${img2H}`);

  const img3W = drawnBoxes[2].w;
  const img3H = drawnBoxes[2].h;
  // 300x150 cropped 50% width => effective pixel ratio = 150:150 = 1:1 => width 144pt gives height 144pt
  assert.ok(Math.abs(img3W - 144) < 1.5 && Math.abs(img3H - 144) < 2, `Cropped 1:1 single-axis width=144pt should give ~144x144pt, got ${img3W}x${img3H}`);

  // Check vertical non-overlap on page 1 between tall header, body, footnote, and tall footer
  // Find Y coordinates of text matrices "1 0 0 1 x y Tm"
  const tmYs = [...p0Stream.matchAll(/1\s+0\s+0\s+1\s+[\d.\-]+\s+([\d.\-]+)\s+Tm/g)].map((m) => Number(m[1]));
  const pageHeight = loaded.getPage(0).getSize().height;
  // Tall 4-line header starts at ~pageHeight - 18 and occupies ~56+pt down; body starts strictly below header
  const headerYs = tmYs.filter((y) => y > pageHeight - 90);
  const footerYs = tmYs.filter((y) => y < 70);
  const middleYs = tmYs.filter((y) => y <= pageHeight - 90 && y >= 70);
  assert.ok(headerYs.length >= 4, 'Expected multi-line header text lines near top');
  assert.ok(footerYs.length >= 3, 'Expected multi-line footer text lines near bottom');
  assert.ok(middleYs.length >= 2, 'Expected body + footnote lines cleanly separated between header and footer');
  const lowestHeaderY = Math.min(...headerYs);
  const highestBodyY = Math.max(...middleYs);
  const lowestBodyOrFootnoteY = Math.min(...middleYs);
  const highestFooterY = Math.max(...footerYs);
  assert.ok(lowestHeaderY - highestBodyY >= 8, `Header collided with body: hdr=${lowestHeaderY}, body=${highestBodyY}`);
  assert.ok(lowestBodyOrFootnoteY - highestFooterY >= 6, `Footnote/body collided with footer: body/fn=${lowestBodyOrFootnoteY}, ftr=${highestFooterY}`);
});

test('renderDocxToPdfBuffer prevents section header/footer leakage, honors xfrm ext fallback past extLst, and fits table images cleanly', async () => {
  const zip = new JSZip();
  const samplePng = createSolidPng(200, 100, 200); // 200 DPI => 72pt x 36pt

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/headerFirst1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/headerDef1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/headerDef2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/footerDef1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/sample.png"/>
  <Relationship Id="rIdHdrFirst1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="headerFirst1.xml"/>
  <Relationship Id="rIdHdrDef1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="headerDef1.xml"/>
  <Relationship Id="rIdHdrDef2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="headerDef2.xml"/>
  <Relationship Id="rIdFtrDef1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footerDef1.xml"/>
</Relationships>`
  );
  zip.file('word/media/sample.png', samplePng);
  zip.file('word/headerFirst1.xml', `<?xml version="1.0" encoding="UTF-8"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>SEC1_FIRST_HDR</w:t></w:r></w:p></w:hdr>`);
  zip.file('word/headerDef1.xml', `<?xml version="1.0" encoding="UTF-8"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>SEC1_DEF_HDR</w:t></w:r></w:p></w:hdr>`);
  zip.file('word/headerDef2.xml', `<?xml version="1.0" encoding="UTF-8"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>SEC2_DEF_HDR</w:t></w:r></w:p></w:hdr>`);
  zip.file('word/footerDef1.xml', `<?xml version="1.0" encoding="UTF-8"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>SHARED_FTR</w:t></w:r></w:p></w:ftr>`);

  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
            xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
            xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:body>
    <!-- Section 1: titlePg + first-page header + extLst before xfrm ext + table image -->
    <w:p>
      <w:r>
        <w:drawing>
          <wp:inline>
            <a:graphic>
              <a:graphicData>
                <a:extLst><a:ext uri="{test}"/></a:extLst>
                <pic:pic>
                  <pic:blipFill><a:blip r:embed="rIdImg"/></pic:blipFill>
                  <pic:spPr><a:xfrm><a:ext cx="1270000" cy="635000"/></a:xfrm></pic:spPr>
                </pic:pic>
              </a:graphicData>
            </a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>
    <w:tbl>
      <w:tblGrid><w:gridCol w:w="2400"/><w:gridCol w:w="6000"/></w:tblGrid>
      <w:tr>
        <w:tc>
          <w:p>
            <w:r><w:drawing><wp:inline><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rIdImg"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>
          </w:p>
        </w:tc>
        <w:tc><w:p><w:r><w:t>Sel kanan di sebelah gambar tabel.</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:p>
      <w:pPr>
        <w:sectPr>
          <w:titlePg/>
          <w:headerReference w:type="first" r:id="rIdHdrFirst1"/>
          <w:headerReference w:type="default" r:id="rIdHdrDef1"/>
          <w:footerReference w:type="default" r:id="rIdFtrDef1"/>
          <w:pgSz w:w="11906" w:h="16838"/>
        </w:sectPr>
      </w:pPr>
    </w:p>

    <!-- Section 2: titlePg + explicit default header ONLY (must NOT leak SEC1_FIRST_HDR!) -->
    <w:p><w:r><w:t>Halaman pertama seksi dua</w:t></w:r></w:p>
    <w:p>
      <w:pPr>
        <w:sectPr>
          <w:titlePg/>
          <w:headerReference w:type="default" r:id="rIdHdrDef2"/>
          <w:pgSz w:w="11906" w:h="16838"/>
        </w:sectPr>
      </w:pPr>
    </w:p>

    <!-- Section 3: NO headerReference / footerReference -> legitimately inherits Section 2 default header & footer -->
    <w:p><w:r><w:t>Halaman pertama seksi tiga</w:t></w:r></w:p>
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
    </w:sectPr>
  </w:body>
</w:document>`
  );

  const docxBuf = await zip.generateAsync({ type: 'nodebuffer' });
  const res = await renderDocxToPdfBuffer(docxBuf, { title: 'Section Inheritance & xfrm Test' });
  assert.equal(res.pageCount, 3);
  const loaded = await PDFDocument.load(res.pdfBuffer);

  // Page 1 should have 2 images: 100x50pt from xfrm <a:ext> (skipping extLst) and ~72x36pt in table cell
  const p0 = decodePdfPageContentText(loaded, 0);
  const p0Scales = [...p0.matchAll(/(100|72)\s+0\s+0\s+(50|36)\s+0\s+0\s+cm/g)];
  assert.equal(p0Scales.length >= 2, true, 'Expected xfrm ext image (100x50) and 200-DPI table cell image (72x36) on page 1');

  // Verify Section 2 page 1 does NOT contain SEC1_FIRST_HDR (which was drawn on page 1 via headerFirst1)
  // Note: Type0 embedded TTF text uses hex glyph IDs, so check footer/header presence via text stream length/markers
  const p1 = decodePdfPageContentText(loaded, 1);
  const p2 = decodePdfPageContentText(loaded, 2);
  // Page 2 has no header (titlePg=true without first ref) -> only body + inherited footer
  // Page 3 has titlePg=false and inherits SEC2_DEF_HDR + SHARED_FTR -> strictly more Tj operators than Page 2
  const countTj = (s: string) => (s.match(/\bTj\b/g) || []).length;
  assert.ok(countTj(p2) > countTj(p1), `Expected Page 3 (inherited default header) to draw more text runs than Page 2 (blank titlePg first header): p2=${countTj(p1)}, p3=${countTj(p2)}`);
});



