import zlib from 'zlib';
import { parseCsvMatrix } from '../src/utils/studentValidation';

/**
 * Pure TypeScript ZIP + XML reader for .xlsx files using Node's built-in zlib.
 * Avoids third-party xlsx parser vulnerabilities while accurately reading worksheet cells.
 */
export function parseXlsxBufferToMatrix(buffer: Buffer): string[][] {
  const entries = readZipEntries(buffer);
  const sharedStringsXml = entries.get('xl/sharedStrings.xml')?.toString('utf-8') ?? '';
  const sharedStrings = extractSharedStrings(sharedStringsXml);

  // Pick first worksheet
  const sheetKey =
    Array.from(entries.keys())
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
      .sort()[0] ?? '';

  if (!sheetKey) {
    throw new Error('File Excel (.xlsx) tidak memiliki lembar kerja yang valid.');
  }

  const sheetXml = entries.get(sheetKey)!.toString('utf-8');
  return extractSheetMatrix(sheetXml, sharedStrings);
}

function readZipEntries(buf: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  let offset = 0;
  while (offset + 30 <= buf.length) {
    const sig = buf.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;

    const compression = buf.readUInt16LE(offset + 8);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const fileNameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + fileNameLen + extraLen;
    const fileName = buf.subarray(nameStart, nameStart + fileNameLen).toString('utf-8');

    // Note: if bit 3 (data descriptor) is set and compressedSize === 0, scan for next header
    let actualCompSize = compressedSize;
    if (actualCompSize === 0 && buf.readUInt16LE(offset + 6) & 0x08) {
      const nextSig = buf.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), dataStart);
      const centralSig = buf.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), dataStart);
      const bound = nextSig >= 0 ? nextSig : centralSig >= 0 ? centralSig : buf.length;
      actualCompSize = Math.max(0, bound - dataStart);
    }

    const compressedData = buf.subarray(dataStart, dataStart + actualCompSize);
    try {
      if (compression === 0) {
        files.set(fileName, compressedData);
      } else if (compression === 8) {
        files.set(fileName, zlib.inflateRawSync(compressedData));
      }
    } catch {
      // Ignore unreadable non-sheet entries
    }
    offset = dataStart + actualCompSize;
  }
  return files;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractSharedStrings(xml: string): string[] {
  if (!xml) return [];
  const results: string[] = [];
  const siMatches = xml.match(/<si\b[^>]*>[\s\S]*?<\/si>/g) ?? [];
  for (const si of siMatches) {
    const tMatches = si.match(/<t\b[^>]*>([\s\S]*?)<\/t>/g) ?? [];
    const text = tMatches
      .map((t) => decodeXmlEntities(t.replace(/<[^>]+>/g, '')))
      .join('');
    results.push(text.trim());
  }
  return results;
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/\d+/g, '').toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

function extractSheetMatrix(sheetXml: string, sharedStrings: string[]): string[][] {
  const matrix: string[][] = [];
  const rowMatches = sheetXml.match(/<row\b[^>]*>[\s\S]*?<\/row>/g) ?? [];

  for (const rowXml of rowMatches) {
    const rowCells: string[] = [];
    const cellMatches = rowXml.match(/<c\b[^>]*>[\s\S]*?<\/c>/g) ?? [];
    for (const cellXml of cellMatches) {
      const refMatch = cellXml.match(/\br="([A-Z]+\d+)"/i);
      const typeMatch = cellXml.match(/\bt="([^"]+)"/i);
      const colIdx = refMatch ? colRefToIndex(refMatch[1]) : rowCells.length;
      const cellType = typeMatch?.[1] ?? '';

      let value = '';
      if (cellType === 'inlineStr') {
        const tMatch = cellXml.match(/<t\b[^>]*>([\s\S]*?)<\/t>/i);
        value = tMatch ? decodeXmlEntities(tMatch[1]) : '';
      } else {
        const vMatch = cellXml.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i);
        const rawV = vMatch ? decodeXmlEntities(vMatch[1]) : '';
        if (cellType === 's') {
          const idx = Number(rawV);
          value = Number.isInteger(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : '';
        } else {
          value = rawV;
        }
      }

      while (rowCells.length <= colIdx) rowCells.push('');
      rowCells[colIdx] = value.trim();
    }
    if (rowCells.some((c) => c.length > 0)) {
      matrix.push(rowCells);
    }
  }
  return matrix;
}

export function parseHtmlTableToMatrix(htmlText: string): string[][] {
  const matrix: string[][] = [];
  const rowMatches = htmlText.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? [];
  for (const tr of rowMatches) {
    const cellMatches = tr.match(/<t[dh]\b[^>]*>[\s\S]*?<\/t[dh]>/gi) ?? [];
    const cells = cellMatches.map((c) =>
      decodeXmlEntities(c.replace(/<[^>]+>/g, '').trim())
    );
    if (cells.some((c) => c.length > 0)) {
      matrix.push(cells);
    }
  }
  return matrix;
}

export function parseAnySpreadsheetText(text: string): string[][] {
  const trimmed = text.trim();
  if (/<table\b/i.test(trimmed) || /<tr\b/i.test(trimmed)) {
    const htmlRows = parseHtmlTableToMatrix(trimmed);
    if (htmlRows.length > 0) return htmlRows;
  }
  return parseCsvMatrix(trimmed);
}
