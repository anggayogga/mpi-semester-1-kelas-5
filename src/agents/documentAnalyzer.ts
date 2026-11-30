import { CognitiveLevel, QuestionType, SubjectId } from '../types/mpi';
import {
  CurriculumGapReport,
  ExtractedIndicatorCandidate,
  V3DocumentAnalysisReport,
  V3Indicator,
} from '../types/v3';
import { SUBJECTS, SUBJECT_MAP } from '../data/subjects';

const SUBJECT_ALIAS_MAP: Array<{ patterns: RegExp[]; subjectId: SubjectId }> = [
  { patterns: [/bahasa\s*indonesia/i, /b\.?\s*indonesia/i, /\bbindo\b/i], subjectId: 'bahasa-indonesia' },
  { patterns: [/matematika/i, /\bmtk\b/i, /\bmath\b/i], subjectId: 'matematika' },
  { patterns: [/\bipas\b/i, /ilmu pengetahuan alam/i, /ekosistem|siklus air/i], subjectId: 'ipas' },
  { patterns: [/bahasa\s*inggris/i, /b\.?\s*inggris/i, /\benglish\b/i], subjectId: 'bahasa-inggris' },
  { patterns: [/\bpjok\b/i, /penjas/i, /pendidikan jasmani/i, /olahraga/i], subjectId: 'pjok' },
  { patterns: [/bahasa\s*jawa/i, /b\.?\s*jawa/i, /\bjawa\b/i, /macapat/i], subjectId: 'bahasa-jawa' },
  { patterns: [/\bkka\b/i, /koding/i, /kecerdasan artifisial/i, /informatika/i], subjectId: 'kka' },
  { patterns: [/pancasila/i, /\bppkn\b/i], subjectId: 'pendidikan-pancasila' },
  { patterns: [/seni/i, /\bsbdp\b/i, /seni budaya/i], subjectId: 'seni-budaya' },
  { patterns: [/\bpai\b/i, /agama islam/i], subjectId: 'pai' },
  { patterns: [/\bpak\b/i, /agama kristen/i], subjectId: 'pak' },
];

export function detectSubjectFromText(text: string): {
  subjectId: SubjectId | 'belum-diketahui';
  subjectLabel: string;
} {
  for (const entry of SUBJECT_ALIAS_MAP) {
    if (entry.patterns.some((p) => p.test(text))) {
      return {
        subjectId: entry.subjectId,
        subjectLabel: SUBJECT_MAP[entry.subjectId].name,
      };
    }
  }
  return { subjectId: 'belum-diketahui', subjectLabel: 'Belum Tersedia' };
}

export function normalizeCognitiveLevel(raw: string): CognitiveLevel | 'Belum Tersedia' {
  const upper = raw.toUpperCase();
  if (/\bL4\b|C6|EVALUASI|MENCIPTA/.test(upper)) return 'L4';
  if (/\bL3\b|C4|C5|PENALARAN|HOTS|ANALISIS/.test(upper)) return 'L3';
  if (/\bL2\b|C3|APLIKASI|PENERAPAN/.test(upper)) return 'L2';
  if (/\bL1\b|C1|C2|PEMAHAMAN|PENGETAHUAN/.test(upper)) return 'L1';
  return 'Belum Tersedia';
}

export function normalizeQuestionType(raw: string): QuestionType | 'Belum Tersedia' {
  const upper = raw.toUpperCase();
  if (/KATEGORI|BENAR\s*\/?\s*SALAH|SESUAI|MENJODOHKAN/.test(upper)) return 'PGK_KATEGORI';
  if (/MCMA|KOMPLEKS|PGK|MULTI/.test(upper)) return 'PGK_MCMA';
  if (/\bPG\b|PILIHAN\s*GANDA/.test(upper)) return 'PG';
  return 'Belum Tersedia';
}

function splitDelimitedRow(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

/**
 * Agent 1 — Document Analyzer (Deterministic Text/Table Parser)
 * Strictly preserves only facts present in extracted text/tables.
 * Marks missing information honestly as "Belum Tersedia" and flags duplicates/conflicts.
 */
export function analyzeExtractedDocument(params: {
  filename: string;
  fileType: string;
  extractedText: string;
  pageCount?: number;
  ocrUsed?: boolean;
  aiUsed?: boolean;
  defaultSubjectHint?: SubjectId;
}): V3DocumentAnalysisReport {
  const raw = params.extractedText.trim();
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const candidates: ExtractedIndicatorCandidate[] = [];
  const missingWarnings: string[] = [];
  const duplicateWarnings: string[] = [];
  const conflictWarnings: string[] = [];

  let currentPage = 1;
  let runningSubject = params.defaultSubjectHint
    ? { subjectId: params.defaultSubjectHint as SubjectId | 'belum-diketahui', subjectLabel: SUBJECT_MAP[params.defaultSubjectHint].name }
    : detectSubjectFromText(params.filename + ' ' + raw.slice(0, 400));

  let extractedTablesCount = 0;

  // Detect tabular lines (pipe |, tab \t, semicolon ;, or CSV comma with >= 3 columns)
  const tabularLines = lines.filter(
    (l) => l.includes('|') || l.includes('\t') || l.split(';').length >= 4 || l.split(',').length >= 4
  );

  if (tabularLines.length > 0) {
    extractedTablesCount = 1;
    let headerMap: Record<string, number> | null = null;

    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx];
      const pageMarker = line.match(/^---\s*(?:PAGE|HALAMAN)\s*(\d+)\s*---$/i);
      if (pageMarker) {
        currentPage = Number(pageMarker[1]) || currentPage;
        continue;
      }

      const detectedHeading = detectSubjectFromText(line);
      if (detectedHeading.subjectId !== 'belum-diketahui' && line.length < 90 && !line.includes('|') && !line.includes('\t')) {
        runningSubject = detectedHeading;
      }

      const delimiter = line.includes('|')
        ? '|'
        : line.includes('\t')
          ? '\t'
          : line.split(';').length >= 4
            ? ';'
            : line.split(',').length >= 4
              ? ','
              : null;

      if (!delimiter) continue;
      let cols = splitDelimitedRow(line, delimiter);
      if (delimiter === '|' && cols[0] === '' && cols[cols.length - 1] === '') {
        cols = cols.slice(1, -1);
      }
      if (cols.every((c) => /^-+$/.test(c))) continue; // markdown separator row

      const joinedLower = cols.join(' ').toLowerCase();
      if (
        !headerMap &&
        (/indikator|materi/.test(joinedLower) || /mapel|mata pelajaran|tp|tujuan|level|bentuk/.test(joinedLower))
      ) {
        headerMap = {};
        cols.forEach((c, cIdx) => {
          const cl = c.toLowerCase();
          if (/mapel|mata pelajaran/.test(cl)) headerMap!.subject = cIdx;
          else if (/materi/.test(cl)) headerMap!.material = cIdx;
          else if (/indikator/.test(cl)) headerMap!.indicator = cIdx;
          else if (/\btp\b|tujuan/.test(cl)) headerMap!.tp = cIdx;
          else if (/level|kognitif/.test(cl)) headerMap!.level = cIdx;
          else if (/bentuk|tipe|jenis/.test(cl)) headerMap!.type = cIdx;
          else if (/jumlah|soal|nomor/.test(cl)) headerMap!.count = cIdx;
        });
        continue;
      }

      if (cols.length < 2) continue;

      const subjectRaw = headerMap?.subject !== undefined ? cols[headerMap.subject] || '' : '';
      const rowSubject =
        subjectRaw.trim().length > 0 ? detectSubjectFromText(subjectRaw) : runningSubject;

      const material =
        (headerMap?.material !== undefined ? cols[headerMap.material] : cols[1] || cols[0])?.trim() ||
        'Belum Tersedia';
      const indicator =
        (headerMap?.indicator !== undefined ? cols[headerMap.indicator] : cols[2] || cols[1])?.trim() ||
        'Belum Tersedia';
      const tp =
        (headerMap?.tp !== undefined ? cols[headerMap.tp] : cols[3] || '')?.trim() ||
        'Belum Tersedia';
      const levelRaw =
        headerMap?.level !== undefined ? cols[headerMap.level] || '' : cols.find((c) => /\b(L[1-4]|C[1-6])\b/i.test(c)) || '';
      const typeRaw =
        headerMap?.type !== undefined
          ? cols[headerMap.type] || ''
          : cols.find((c) => /\bPG\b|MCMA|KATEGORI|KOMPLEKS|BENAR\/SALAH/i.test(c)) || '';
      const countRaw =
        headerMap?.count !== undefined
          ? cols[headerMap.count] || ''
          : cols.find((c) => /^\d{1,2}$/.test(c.trim())) || '';

      const cognitiveLevel = normalizeCognitiveLevel(levelRaw);
      const questionType = normalizeQuestionType(typeRaw);
      const parsedCount = countRaw && /^\d+$/.test(countRaw.trim()) ? Number(countRaw.trim()) : null;

      if (material === 'Belum Tersedia' && indicator === 'Belum Tersedia') continue;

      const missing: string[] = [];
      if (rowSubject.subjectId === 'belum-diketahui') missing.push('Mata Pelajaran');
      if (material === 'Belum Tersedia') missing.push('Materi');
      if (indicator === 'Belum Tersedia') missing.push('Indikator');
      if (tp === 'Belum Tersedia') missing.push('Tujuan Pembelajaran (TP)');
      if (cognitiveLevel === 'Belum Tersedia') missing.push('Level Kognitif');
      if (questionType === 'Belum Tersedia') missing.push('Bentuk Soal');
      if (parsedCount === null) missing.push('Jumlah Soal');

      const confidence = Math.max(25, Math.round(((7 - missing.length) / 7) * 100));

      candidates.push({
        id: `cand-${Date.now()}-${candidates.length + 1}`,
        source_document: params.filename,
        source_page: currentPage,
        subject_id: rowSubject.subjectId,
        subject_label:
          rowSubject.subjectId === 'belum-diketahui'
            ? subjectRaw || 'Belum Tersedia'
            : rowSubject.subjectLabel,
        material,
        indicator,
        learning_objective: tp,
        cognitive_level: cognitiveLevel,
        question_type: questionType,
        question_count: parsedCount,
        missing_fields: missing,
        duplicate_of: null,
        conflict_note: null,
        confidence_score: confidence,
        needs_teacher_validation: missing.length > 0,
      });
    }
  }

  // Fallback sentence/bullet indicator parser if no structured table rows extracted
  if (candidates.length === 0) {
    for (const line of lines) {
      const pageMarker = line.match(/^---\s*(?:PAGE|HALAMAN)\s*(\d+)\s*---$/i);
      if (pageMarker) {
        currentPage = Number(pageMarker[1]) || currentPage;
        continue;
      }
      const lineSubj = detectSubjectFromText(line);
      if (lineSubj.subjectId !== 'belum-diketahui') {
        runningSubject = lineSubj;
      }
      if (/^(?:[-*\d.)]+\s*|indikator\s*:|materi\s*:|tp\s*:)/i.test(line) && line.length >= 16) {
        const cleaned = line.replace(/^(?:[-*\d.)]+|indikator\s*:|materi\s*:)\s*/i, '').trim();
        const cog = normalizeCognitiveLevel(line);
        const qType = normalizeQuestionType(line);
        const numMatch = line.match(/\b(\d{1,2})\s*soal\b/i);
        const count = numMatch ? Number(numMatch[1]) : null;
        const missing: string[] = [];
        if (runningSubject.subjectId === 'belum-diketahui') missing.push('Mata Pelajaran');
        missing.push('Tujuan Pembelajaran (TP)');
        if (cog === 'Belum Tersedia') missing.push('Level Kognitif');
        if (qType === 'Belum Tersedia') missing.push('Bentuk Soal');
        if (count === null) missing.push('Jumlah Soal');

        candidates.push({
          id: `cand-${Date.now()}-${candidates.length + 1}`,
          source_document: params.filename,
          source_page: currentPage,
          subject_id: runningSubject.subjectId,
          subject_label: runningSubject.subjectLabel,
          material: cleaned.split(/[:–-]/)[0]?.trim() || 'Belum Tersedia',
          indicator: cleaned,
          learning_objective: 'Belum Tersedia',
          cognitive_level: cog,
          question_type: qType,
          question_count: count,
          missing_fields: missing,
          duplicate_of: null,
          conflict_note: null,
          confidence_score: Math.max(30, Math.round(((7 - missing.length) / 7) * 100)),
          needs_teacher_validation: true,
        });
      }
    }
  }

  // Detect duplicates and conflicts among candidates
  const seenIndicators = new Map<string, number>();
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const key = `${c.subject_id}::${c.indicator.toLowerCase().replace(/\s+/g, ' ').trim()}`;
    if (c.indicator !== 'Belum Tersedia') {
      if (seenIndicators.has(key)) {
        const firstIdx = seenIndicators.get(key)!;
        c.duplicate_of = candidates[firstIdx].id;
        c.needs_teacher_validation = true;
        duplicateWarnings.push(
          `Indikator duplikat pada baris #${i + 1} sama dengan baris #${firstIdx + 1}: "${c.indicator.slice(0, 70)}"`
        );
        if (c.question_type !== candidates[firstIdx].question_type || c.cognitive_level !== candidates[firstIdx].cognitive_level) {
          c.conflict_note = `Konflik level/bentuk soal dengan baris #${firstIdx + 1}`;
          conflictWarnings.push(`Konflik spesifikasi pada indikator "${c.indicator.slice(0, 60)}"`);
        }
      } else {
        seenIndicators.set(key, i);
      }
    }
    if (c.missing_fields.length > 0) {
      missingWarnings.push(
        `Baris #${i + 1} (${c.subject_label}): belum tersedia [${c.missing_fields.join(', ')}]`
      );
    }
  }

  if (candidates.length === 0) {
    missingWarnings.push(
      'Tidak ditemukan baris indikator terstruktur dalam dokumen. Silakan lengkapi secara manual atau gunakan file kisi-kisi berbentuk tabel/teks.'
    );
  }

  const detectedSubjects = Array.from(
    new Set(candidates.map((c) => c.subject_label).filter((s) => s !== 'Belum Tersedia'))
  );
  const avgConfidence =
    candidates.length > 0
      ? Math.round(candidates.reduce((sum, c) => sum + c.confidence_score, 0) / candidates.length)
      : 0;

  return {
    filename: params.filename,
    file_type: params.fileType,
    page_count: params.pageCount ?? currentPage,
    ocr_used: Boolean(params.ocrUsed),
    ai_used: Boolean(params.aiUsed),
    detected_subjects: detectedSubjects,
    extracted_tables_count: extractedTablesCount,
    candidates,
    missing_info_warnings: missingWarnings.slice(0, 20),
    duplicate_warnings: duplicateWarnings,
    conflict_warnings: conflictWarnings,
    average_confidence: avgConfidence,
    analyzed_at: new Date().toISOString(),
  };
}

/**
 * Agent 2 — Curriculum Mapping Agent
 * Maps validated/extracted indicators by subject, identifies cognitive distribution gaps
 * and unrepresented module learning objectives.
 */
export function buildCurriculumMappingMatrix(
  indicators: V3Indicator[],
  subjectIds?: SubjectId[]
): CurriculumGapReport[] {
  const targetSubjects =
    subjectIds && subjectIds.length > 0
      ? SUBJECTS.filter((s) => subjectIds.includes(s.id))
      : SUBJECTS;

  return targetSubjects.map((subj) => {
    const rows = indicators.filter((ind) => ind.subject_id === subj.id);
    const cognitiveCounts: Record<CognitiveLevel, number> = { L1: 0, L2: 0, L3: 0, L4: 0 };
    const formatCounts: Record<QuestionType, number> = { PG: 0, PGK_MCMA: 0, PGK_KATEGORI: 0 };

    let totalTargetQuestions = 0;
    let missingInfoCount = 0;
    let duplicateCount = 0;

    for (const r of rows) {
      totalTargetQuestions += r.target_count || 0;
      if (r.cognitive_level !== 'Belum Tersedia') {
        cognitiveCounts[r.cognitive_level] = (cognitiveCounts[r.cognitive_level] || 0) + 1;
      }
      if (r.question_type !== 'Belum Tersedia') {
        formatCounts[r.question_type] = (formatCounts[r.question_type] || 0) + 1;
      }
      if (r.missing_fields.length > 0 || !r.validated) missingInfoCount += 1;
      if (r.duplicate_flag) duplicateCount += 1;
    }

    const combinedText = rows.map((r) => `${r.material} ${r.tp} ${r.indicator_text}`.toLowerCase()).join(' ');
    const unrepresentedObjectives = subj.module.learningObjectives.filter((obj) => {
      const words = obj
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 5);
      if (words.length === 0) return false;
      const matches = words.filter((w) => combinedText.includes(w));
      return matches.length < 1;
    });

    return {
      subjectId: subj.id,
      subjectName: subj.name,
      totalIndicators: rows.length,
      totalTargetQuestions,
      cognitiveCounts,
      formatCounts,
      missingInfoCount,
      duplicateCount,
      unrepresentedObjectives,
    };
  });
}
