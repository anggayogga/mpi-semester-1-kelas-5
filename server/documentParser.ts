import zlib from 'zlib';
import { parseAnySpreadsheetText, parseXlsxBufferToMatrix } from './importers';

function readZipEntriesForDocx(buf: Buffer): Map<string, Buffer> {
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
    let actualCompSize = compressedSize;
    if (actualCompSize === 0 && buf.readUInt16LE(offset + 6) & 0x08) {
      const nextSig = buf.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), dataStart);
      const centralSig = buf.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), dataStart);
      const bound = nextSig >= 0 ? nextSig : centralSig >= 0 ? centralSig : buf.length;
      actualCompSize = Math.max(0, bound - dataStart);
    }
    const compressedData = buf.subarray(dataStart, dataStart + actualCompSize);
    try {
      if (compression === 0) files.set(fileName, compressedData);
      else if (compression === 8) files.set(fileName, zlib.inflateRawSync(compressedData));
    } catch {
      // ignore corrupted zip segment
    }
    offset = dataStart + actualCompSize;
  }
  return files;
}

function decodeXml(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

export function extractDocxBufferToText(buffer: Buffer): { text: string; tableCount: number } {
  const entries = readZipEntriesForDocx(buffer);
  const docXml = entries.get('word/document.xml')?.toString('utf-8') ?? '';
  if (!docXml) {
    throw new Error('Berkas DOCX tidak memiliki word/document.xml yang valid.');
  }

  const lines: string[] = [];
  const tblMatches = docXml.match(/<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>/g) ?? [];
  for (const tbl of tblMatches) {
    const rowMatches = tbl.match(/<w:tr\b[^>]*>[\s\S]*?<\/w:tr>/g) ?? [];
    for (const row of rowMatches) {
      const cellMatches = row.match(/<w:tc\b[^>]*>[\s\S]*?<\/w:tc>/g) ?? [];
      const cells = cellMatches.map((cell) => {
        const textTokens = cell.match(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g) ?? [];
        return decodeXml(textTokens.map((t) => t.replace(/<[^>]+>/g, '')).join('')).trim();
      });
      if (cells.some((c) => c.length > 0)) {
        lines.push(cells.join(' | '));
      }
    }
  }

  // Also grab non-table paragraphs
  const xmlWithoutTables = docXml.replace(/<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>/g, '');
  const pMatches = xmlWithoutTables.match(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g) ?? [];
  for (const p of pMatches) {
    const tMatches = p.match(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g) ?? [];
    const txt = decodeXml(tMatches.map((t) => t.replace(/<[^>]+>/g, '')).join('')).trim();
    if (txt.length > 0) lines.push(txt);
  }

  return { text: lines.join('\n'), tableCount: tblMatches.length };
}

/**
 * Extracts readable literal strings from uncompressed/text PDF streams as fallback
 * when Gemini multimodal OCR is not active.
 */
export function extractTextFromPdfFallback(buffer: Buffer): string {
  const latin = buffer.toString('latin1');
  const chunks: string[] = [];

  // Extract parenthesized PDF literal text strings: (text) Tj / TJ
  const matches = latin.match(/\(([^()\\]{3,160})\)/g) ?? [];
  for (const m of matches) {
    const inner = m.slice(1, -1).replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ').trim();
    if (inner.length >= 4 && /[a-zA-Z]{2,}/.test(inner)) {
      chunks.push(inner);
    }
  }
  return chunks.join('\n');
}

export function extractSpreadsheetToPipeText(params: {
  fileType: string;
  base64?: string;
  textContent?: string;
}): string {
  if (params.fileType === 'xlsx' && params.base64) {
    const matrix = parseXlsxBufferToMatrix(Buffer.from(params.base64, 'base64'));
    return matrix.map((r) => r.join(' | ')).join('\n');
  }
  const text = params.textContent ?? (params.base64 ? Buffer.from(params.base64, 'base64').toString('utf-8') : '');
  const matrix = parseAnySpreadsheetText(text);
  return matrix.map((r) => r.join(' | ')).join('\n');
}
