import { StudentRecord } from '../types/mpi';

export const ALLOWED_PHOTO_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_PHOTO_DATA_URL_BYTES = 1_600_000; // ~1.2MB image encoded

export function normalizeNameToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export interface BatchPhotoMatchResult {
  filename: string;
  matchedStudent: StudentRecord | null;
  matchBy: 'nis' | 'nisn' | 'name' | 'unmatched';
}

export function matchFilenameToStudent(
  filename: string,
  students: StudentRecord[]
): BatchPhotoMatchResult {
  const base = filename.replace(/\.[a-z0-9]+$/i, '').trim();
  const digitsOnly = base.replace(/\D+/g, '');

  if (digitsOnly.length >= 4) {
    const byNis = students.find((s) => s.nis && digitsOnly.includes(s.nis));
    if (byNis) {
      return { filename, matchedStudent: byNis, matchBy: 'nis' };
    }
    const byNisn = students.find((s) => s.nisn && digitsOnly.includes(s.nisn));
    if (byNisn) {
      return { filename, matchedStudent: byNisn, matchBy: 'nisn' };
    }
  }

  const normalizedBase = normalizeNameToken(base);
  if (normalizedBase.length >= 3) {
    // Exact normalized match first
    const exact = students.find(
      (s) => normalizeNameToken(s.full_name) === normalizedBase
    );
    if (exact) {
      return { filename, matchedStudent: exact, matchBy: 'name' };
    }
    // Partial match where all tokens in filename match student name
    const tokens = normalizedBase.split(/\s+/).filter((t) => t.length >= 3);
    if (tokens.length > 0) {
      const partial = students.find((s) => {
        const sTokens = normalizeNameToken(s.full_name);
        return tokens.every((tok) => sTokens.includes(tok));
      });
      if (partial) {
        return { filename, matchedStudent: partial, matchBy: 'name' };
      }
    }
  }

  return { filename, matchedStudent: null, matchBy: 'unmatched' };
}

export function validatePhotoDataUrl(dataUrl: string): { ok: boolean; error?: string } {
  if (!dataUrl || typeof dataUrl !== 'string') {
    return { ok: false, error: 'Foto tidak valid.' };
  }
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,/i);
  if (!match) {
    return { ok: false, error: 'Format foto harus JPG, PNG, atau WEBP.' };
  }
  if (dataUrl.length > MAX_PHOTO_DATA_URL_BYTES) {
    return { ok: false, error: 'Ukuran foto maksimal 1,2 MB per siswa.' };
  }
  return { ok: true };
}
