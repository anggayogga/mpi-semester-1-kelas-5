import {
  GenderCode,
  ImportPreviewRow,
  StudentRecord,
  VerificationStatus,
} from '../types/mpi';

export function computeStudentVerification(input: {
  full_name?: string | null;
  nis?: string | null;
  nisn?: string | null;
  gender?: GenderCode | null;
  birth_place?: string | null;
  birth_date?: string | null;
  religion?: string | null;
  isDuplicate?: boolean;
}): {
  verification_status: VerificationStatus;
  missing_fields: string[];
} {
  const missing: string[] = [];
  if (!input.full_name || !input.full_name.trim()) missing.push('Nama Lengkap');
  if (!input.nis || !input.nis.trim()) missing.push('NIS');
  if (!input.nisn || !input.nisn.trim()) missing.push('NISN');
  if (!input.gender) missing.push('Jenis Kelamin');
  if (!input.birth_place || !input.birth_place.trim()) missing.push('Tempat Lahir');
  if (!input.birth_date || !input.birth_date.trim()) missing.push('Tanggal Lahir');
  if (!input.religion || !input.religion.trim()) missing.push('Agama');

  if (input.isDuplicate) {
    return { verification_status: 'DUPLICATE', missing_fields: missing };
  }
  if (!input.full_name || !input.full_name.trim()) {
    return { verification_status: 'MISSING_DATA', missing_fields: missing };
  }
  if (!input.nis || !input.nis.trim()) {
    return { verification_status: 'NEEDS_VERIFICATION', missing_fields: missing };
  }
  if (missing.length > 0) {
    return { verification_status: 'INCOMPLETE', missing_fields: missing };
  }
  return { verification_status: 'VERIFIED', missing_fields: [] };
}

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toUpperCase();
}

export function detectDuplicateStudent(
  candidate: { full_name: string; nis?: string | null; nisn?: string | null },
  existing: Pick<StudentRecord, 'student_id' | 'full_name' | 'nis' | 'nisn'>[],
  excludeStudentId?: string
): string | null {
  const normName = normalizeName(candidate.full_name);
  const candNis = candidate.nis?.trim() || null;
  const candNisn = candidate.nisn?.trim() || null;

  for (const row of existing) {
    if (excludeStudentId && row.student_id === excludeStudentId) continue;
    if (candNis && row.nis && row.nis.trim() === candNis) {
      return `Duplikat NIS (${candNis}) dengan ${row.full_name}`;
    }
    if (candNisn && row.nisn && row.nisn.trim() === candNisn) {
      return `Duplikat NISN (${candNisn}) dengan ${row.full_name}`;
    }
    if (normName && normalizeName(row.full_name) === normName) {
      return `Duplikat Nama dengan ${row.full_name}`;
    }
  }
  return null;
}

export function parseCsvMatrix(rawText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const text = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',' || ch === ';' || ch === '\t') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }
  return rows;
}

export function buildImportPreviewRows(
  matrix: string[][],
  existingStudents: Pick<StudentRecord, 'student_id' | 'full_name' | 'nis' | 'nisn'>[]
): ImportPreviewRow[] {
  if (matrix.length === 0) return [];

  const firstRowLower = matrix[0].map((c) => c.toLowerCase());
  const hasHeader = firstRowLower.some(
    (h) => h.includes('nama') || h.includes('name') || h.includes('nis')
  );
  const headers = hasHeader
    ? firstRowLower
    : ['no', 'nama', 'nis', 'jenis kelamin', 'nisn', 'tempat lahir', 'tanggal lahir', 'nik', 'agama'];
  const dataRows = hasHeader ? matrix.slice(1) : matrix;

  const findCol = (keywords: string[], fallbackIdx: number): number => {
    const idx = headers.findIndex((h) => keywords.some((k) => h === k || h.includes(k)));
    return idx >= 0 ? idx : fallbackIdx;
  };

  const colNo = findCol(['no', 'nomor'], 0);
  const colName = findCol(['nama', 'name'], 1);
  const colNis = headers.findIndex((h) => h === 'nis' || (h.includes('nis') && !h.includes('nisn')));
  const colGender = findCol(['jenis kelamin', 'jk', 'gender', 'kelamin'], 3);
  const colNisn = findCol(['nisn'], 4);
  const colBirthPlace = findCol(['tempat lahir', 'birth_place'], 5);
  const colBirthDate = findCol(['tanggal lahir', 'tgl lahir', 'birth_date'], 6);
  const colNik = findCol(['nik'], 7);
  const colReligion = findCol(['agama', 'religion'], 8);

  const seenInBatch: Pick<StudentRecord, 'student_id' | 'full_name' | 'nis' | 'nisn'>[] = [];

  return dataRows.map((cells, idx) => {
    const getCell = (cIdx: number): string | null => {
      if (cIdx < 0 || cIdx >= cells.length) return null;
      const val = cells[cIdx]?.trim();
      if (!val || val === '-' || val.toLowerCase() === 'null') return null;
      return val;
    };

    const rawNo = getCell(colNo);
    const parsedNo = rawNo && /^\d+$/.test(rawNo) ? Number(rawNo) : null;
    const fullName = getCell(colName) ?? '';
    const nis = getCell(colNis >= 0 ? colNis : 2);
    const rawGender = getCell(colGender)?.toUpperCase();
    const gender: GenderCode | null =
      rawGender === 'L' || rawGender === 'LAKI-LAKI'
        ? 'L'
        : rawGender === 'P' || rawGender === 'PEREMPUAN'
          ? 'P'
          : null;
    const nisn = getCell(colNisn);
    const birthPlace = getCell(colBirthPlace);
    const birthDate = getCell(colBirthDate);
    const nik = getCell(colNik);
    const religion = getCell(colReligion);

    const formatWarnings: string[] = [];
    if (nisn && !/^\d{10}$/.test(nisn)) {
      formatWarnings.push('NISN harus 10 digit angka');
    }
    if (nis && !/^\d{3,10}$/.test(nis)) {
      formatWarnings.push('Format NIS perlu dicek');
    }
    if (birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      formatWarnings.push('Tanggal lahir tidak berformat YYYY-MM-DD');
    }
    if (rawGender && !gender) {
      formatWarnings.push('Jenis kelamin tidak dikenali (gunakan L/P)');
    }

    const dupExisting = detectDuplicateStudent(
      { full_name: fullName, nis, nisn },
      existingStudents
    );
    const dupBatch = detectDuplicateStudent(
      { full_name: fullName, nis, nisn },
      seenInBatch
    );
    const duplicateReason = dupExisting || dupBatch;

    if (fullName) {
      seenInBatch.push({
        student_id: `batch-${idx}`,
        full_name: fullName,
        nis,
        nisn,
      });
    }

    const { verification_status, missing_fields } = computeStudentVerification({
      full_name: fullName,
      nis,
      nisn,
      gender,
      birth_place: birthPlace,
      birth_date: birthDate,
      religion,
      isDuplicate: Boolean(duplicateReason),
    });

    const finalStatus: VerificationStatus =
      formatWarnings.length > 0 && verification_status === 'VERIFIED'
        ? 'NEEDS_VERIFICATION'
        : verification_status;

    return {
      rowIndex: idx + 1,
      student_number: parsedNo,
      full_name: fullName,
      nis,
      nisn,
      gender,
      birth_place: birthPlace,
      birth_date: birthDate,
      religion,
      nik,
      verification_status: finalStatus,
      missing_fields,
      duplicate_reason: duplicateReason,
      format_warnings: formatWarnings,
    };
  });
}

// Privacy boundary: NEVER include NIK in roster CSV export
export function generateStudentRosterCsv(students: StudentRecord[]): string {
  const headers = [
    'No',
    'Student ID',
    'Nama Siswa',
    'NIS',
    'NISN',
    'Jenis Kelamin',
    'Tempat Lahir',
    'Tanggal Lahir',
    'Agama',
    'Kelas',
    'Tahun Ajaran',
    'Status Data',
  ];
  const rows = students.map((s, idx) => [
    String(s.student_number ?? idx + 1),
    s.student_id,
    `"${s.full_name.replace(/"/g, '""')}"`,
    s.nis ?? 'BELUM TERSEDIA',
    s.nisn ?? '-',
    s.gender ?? '-',
    s.birth_place ?? '-',
    s.birth_date ?? '-',
    s.religion ?? '-',
    s.kelas,
    s.academic_year,
    s.verification_status,
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

// Privacy filter for AI prompts: strips sensitive PII (NIK, address, birth_date, parent_id)
export function sanitizeStudentForAi(student: StudentRecord) {
  return {
    student_id: student.student_id,
    first_name: student.full_name.split(' ')[0],
    kelas: student.kelas,
    xp: student.progress.xp,
    completed_subjects: student.progress.completedSubjects,
    verification_status: student.verification_status,
  };
}
