import test from 'node:test';
import assert from 'node:assert/strict';
import { OFFICIAL_CLASS_5_STUDENTS } from '../data/officialStudents';
import {
  buildImportPreviewRows,
  computeStudentVerification,
  detectDuplicateStudent,
  generateStudentRosterCsv,
  parseCsvMatrix,
  sanitizeStudentForAi,
} from './studentValidation';
import { createEmptyStudentProgress } from '../data/officialStudents';
import { StudentRecord } from '../types/mpi';

test('Official Class 5 dataset contains exactly 25 authentic students with ALDO missing NIS', () => {
  assert.equal(OFFICIAL_CLASS_5_STUDENTS.length, 25);

  const aldo = OFFICIAL_CLASS_5_STUDENTS.find((s) => s.full_name === 'ALDO BHARITO PUTRA');
  assert.ok(aldo, 'ALDO BHARITO PUTRA must exist');
  assert.equal(aldo.nis, null, 'ALDO NIS must remain null, not fabricated');
  assert.equal(aldo.verification_status, 'NEEDS_VERIFICATION');
  assert.ok(aldo.missing_fields.includes('NIS'));

  const giska = OFFICIAL_CLASS_5_STUDENTS.find((s) => s.full_name === 'GISKA ANINDITA KHAIRINNISWA');
  assert.equal(giska?.nis, '4429');

  const maleCount = OFFICIAL_CLASS_5_STUDENTS.filter((s) => s.gender === 'L').length;
  const femaleCount = OFFICIAL_CLASS_5_STUDENTS.filter((s) => s.gender === 'P').length;
  assert.equal(maleCount, 11);
  assert.equal(femaleCount, 14);

  const uniqueIds = new Set(OFFICIAL_CLASS_5_STUDENTS.map((s) => s.student_id));
  assert.equal(uniqueIds.size, 25);
});

test('computeStudentVerification and duplicate detection work without auto-mutating data', () => {
  const missingNis = computeStudentVerification({
    full_name: 'ALDO BHARITO PUTRA',
    nis: null,
    nisn: '3153098241',
    gender: 'L',
    birth_place: 'MALANG',
    birth_date: '2015-04-05',
    religion: 'Islam',
  });
  assert.equal(missingNis.verification_status, 'NEEDS_VERIFICATION');
  assert.deepEqual(missingNis.missing_fields, ['NIS']);

  const dup = detectDuplicateStudent(
    { full_name: 'ABRAHAM GALIARTA GEOFANI', nis: '4401', nisn: '3158184723' },
    OFFICIAL_CLASS_5_STUDENTS.map((s) => ({
      student_id: s.student_id,
      full_name: s.full_name,
      nis: s.nis,
      nisn: s.nisn,
    }))
  );
  assert.ok(dup && dup.includes('Duplikat'));
});

test('CSV import parser preserves empty NIS as null and flags duplicates', () => {
  const csv = `No,Nama,NIS,JK,NISN,Tempat Lahir,Tanggal Lahir,NIK,Agama
1,ABRAHAM GALIARTA GEOFANI,4401,L,3158184723,MALANG,2015-02-14,3507301402150001,Kristen
2,SISWA BARU CONTOH,,P,3159999999,MALANG,2015-08-01,,Islam`;

  const matrix = parseCsvMatrix(csv);
  const preview = buildImportPreviewRows(
    matrix,
    OFFICIAL_CLASS_5_STUDENTS.map((s) => ({
      student_id: s.student_id,
      full_name: s.full_name,
      nis: s.nis,
      nisn: s.nisn,
    }))
  );

  assert.equal(preview.length, 2);
  assert.equal(preview[0].verification_status, 'DUPLICATE');
  assert.equal(preview[1].nis, null);
  assert.equal(preview[1].verification_status, 'NEEDS_VERIFICATION');
});

test('Roster CSV export and AI sanitizer never leak NIK', () => {
  const seed = OFFICIAL_CLASS_5_STUDENTS[0];
  const rec: StudentRecord = {
    id: seed.student_id,
    student_id: seed.student_id,
    school_id: seed.school_id,
    class_id: seed.class_id,
    student_number: seed.student_number,
    nis: seed.nis,
    nisn: seed.nisn,
    name: seed.full_name,
    full_name: seed.full_name,
    kelas: 'Kelas V',
    gender: seed.gender,
    birth_place: seed.birth_place,
    birth_date: seed.birth_date,
    religion: seed.religion,
    has_nik: true,
    address: null,
    parent_id: null,
    profile_photo: null,
    enrollment_status: 'ACTIVE',
    academic_year: seed.academic_year,
    created_at: '2026-11-29T00:00:00Z',
    updated_at: '2026-11-29T00:00:00Z',
    verification_status: seed.verification_status,
    missing_fields: seed.missing_fields,
    data_source: seed.data_source,
    data_version: 1,
    avatarId: seed.avatar_id,
    progress: createEmptyStudentProgress(),
  };

  const csv = generateStudentRosterCsv([rec]);
  assert.ok(!csv.includes('3507301402150001'), 'NIK must NEVER appear in roster CSV');
  assert.ok(csv.includes('ABRAHAM GALIARTA GEOFANI'));

  const aiSafe = sanitizeStudentForAi(rec);
  assert.equal((aiSafe as Record<string, unknown>).nik, undefined);
  assert.equal((aiSafe as Record<string, unknown>).birth_date, undefined);
  assert.equal(aiSafe.student_id, 'stu-k5-01');
});
