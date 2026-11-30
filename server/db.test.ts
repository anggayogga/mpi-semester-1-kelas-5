import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import {
  createDbAtPath,
  createStudentInDb,
  deleteOrArchiveStudentInDb,
  getStudentById,
  getStudentSensitiveNik,
  getVerificationSummaryInDb,
  listAuditLogs,
  listStudents,
  updateStudentInDb,
} from './db';
import { parseAnySpreadsheetText, parseXlsxBufferToMatrix } from './importers';

function buildMinimalXlsx(rows: string[][]): Buffer {
  const sheetRows = rows
    .map((cells, rIdx) => {
      const cellsXml = cells
        .map((val, cIdx) => {
          const colLetter = String.fromCharCode(65 + cIdx);
          return `<c r="${colLetter}${rIdx + 1}" t="inlineStr"><is><t>${val}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cellsXml}</row>`;
    })
    .join('');
  const sheetXml = `<?xml version="1.0" encoding="UTF-8"?><worksheet><sheetData>${sheetRows}</sheetData></worksheet>`;
  const content = Buffer.from(sheetXml, 'utf-8');
  const compressed = zlib.deflateRawSync(content);
  const fileName = Buffer.from('xl/worksheets/sheet1.xml', 'utf-8');

  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0, 6);
  header.writeUInt16LE(8, 8);
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(content.length, 22);
  header.writeUInt16LE(fileName.length, 26);
  header.writeUInt16LE(0, 28);

  return Buffer.concat([header, fileName, compressed]);
}

test('SQLite migration seeds exact 25 official students with Aldo missing NIS and never leaks NIK', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mpi-v2-db-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');

  try {
    const db = createDbAtPath(dbPath);
    const students = listStudents(db);
    assert.equal(students.length, 25);

    const aldo = students.find((s) => s.full_name === 'ALDO BHARITO PUTRA');
    assert.ok(aldo, 'ALDO BHARITO PUTRA must exist');
    assert.equal(aldo.nis, null);
    assert.equal(aldo.verification_status, 'NEEDS_VERIFICATION');
    assert.ok(aldo.missing_fields.includes('NIS'));

    for (const st of students) {
      assert.equal('nik' in st, false, `StudentRecord must NEVER carry nik property (${st.full_name})`);
      assert.equal(st.address, null);
      assert.equal(st.parent_id, null);
      assert.equal(st.profile_photo, null);
    }

    const summary = getVerificationSummaryInDb(db);
    assert.equal(summary.totalStudents, 25);
    assert.equal(summary.missingNisCount, 1);
    assert.equal(summary.needsVerificationCount, 1);

    const nikInfo = getStudentSensitiveNik(db, 'stu-k5-01', {
      role: 'teacher',
      name: 'Guru Kelas V',
    });
    assert.ok(nikInfo?.nik && nikInfo.nik.length === 16);

    const logs = listAuditLogs(db, 20);
    assert.ok(logs.some((l) => l.action === 'VIEW_SENSITIVE_NIK' && l.entity_id === 'stu-k5-01'));

    const created = createStudentInDb(
      db,
      {
        full_name: 'SINTA WULANDARI',
        nis: '4499',
        nisn: '0159999999',
        gender: 'P',
        birth_place: 'Malang',
        birth_date: '2015-05-05',
        religion: 'Islam',
      },
      { role: 'teacher', name: 'Guru Kelas V' }
    );
    assert.equal(created.verification_status, 'VERIFIED');

    const updated = updateStudentInDb(
      db,
      'stu-k5-07',
      { nis: '4430', verifyNow: true },
      { role: 'teacher', name: 'Guru Kelas V' }
    );
    assert.equal(updated?.nis, '4430');
    assert.equal(updated?.verification_status, 'VERIFIED');

    deleteOrArchiveStudentInDb(db, created.student_id, 'archive', {
      role: 'teacher',
      name: 'Guru Kelas V',
    });
    db.close();

    // Reopen to verify persistence
    const dbReopened = createDbAtPath(dbPath);
    const activeAfter = listStudents(dbReopened);
    assert.equal(activeAfter.length, 25);
    const aldoAfter = getStudentById(dbReopened, 'stu-k5-07');
    assert.equal(aldoAfter?.nis, '4430');
    dbReopened.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Spreadsheet importers parse XLSX and HTML XLS cleanly', () => {
  const xlsxBuf = buildMinimalXlsx([
    ['No', 'Nama Lengkap', 'NIS', 'NISN', 'JK'],
    ['1', 'ABRAHAM GALIARTA GEOFANI', '4401', '3158007668', 'L'],
  ]);
  const matrix = parseXlsxBufferToMatrix(xlsxBuf);
  assert.equal(matrix.length, 2);
  assert.equal(matrix[1][1], 'ABRAHAM GALIARTA GEOFANI');
  assert.equal(matrix[1][2], '4401');

  const htmlMatrix = parseAnySpreadsheetText(
    '<table><tr><th>Nama</th><th>NIS</th></tr><tr><td>ALDO BHARITO PUTRA</td><td></td></tr></table>'
  );
  assert.equal(htmlMatrix.length, 2);
  assert.equal(htmlMatrix[1][0], 'ALDO BHARITO PUTRA');
});

test('Migration 4 seeds 11 subjects, strict 12 PAI / 13 PAK separation, and V2.1 modules without NIK leak', async () => {
  const {
    listSubjectCurriculums,
    listSubjectEnrollments,
    updateStudentPhotoInDb,
    upsertLearningProfile,
    getLearningProfile,
    listGroups,
    createGroupsInDb,
    upsertGroupProject,
    listRemedialPlans,
    upsertRemedialPlan,
    listEnrichmentPlans,
    listHomeroomNotes,
    upsertHomeroomNote,
    listSchedules,
    listCalendarEvents,
  } = await import('./db');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mpi-v21-db-'));
  const dbPath = path.join(tmpDir, 'test-v21.sqlite');

  try {
    const db = createDbAtPath(dbPath);
    const students = listStudents(db);
    assert.equal(students.length, 25);

    // Every student progress object has all 11 subjects
    for (const s of students) {
      assert.equal(Object.keys(s.progress.completedModuleSteps).length, 11);
      assert.equal(Object.keys(s.progress.practiceCounts).length, 11);
      assert.equal(Object.keys(s.progress.reflections).length, 11);
    }

    // 11 Subject curriculums
    const curriculums = listSubjectCurriculums(db);
    assert.equal(curriculums.length, 11);

    // Strict religion enrollment separation: 12 Islam -> PAI, 13 Kristen -> PAK
    const enrollments = listSubjectEnrollments(db);
    const paiEnrolled = enrollments.filter((e) => e.subject_id === 'pai' && e.enrolled);
    const pakEnrolled = enrollments.filter((e) => e.subject_id === 'pak' && e.enrolled);
    assert.equal(paiEnrolled.length, 12);
    assert.equal(pakEnrolled.length, 13);

    const studentMap = new Map(students.map((s) => [s.student_id, s]));
    for (const e of paiEnrolled) {
      assert.equal(studentMap.get(e.student_id)?.religion, 'Islam');
    }
    for (const e of pakEnrolled) {
      assert.equal(studentMap.get(e.student_id)?.religion, 'Kristen');
    }

    // Photo update persists
    const fakePhoto = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const updatedPhoto = updateStudentPhotoInDb(db, 'stu-k5-01', fakePhoto, {
      role: 'teacher',
      name: 'Guru Kelas V',
    });
    assert.equal(updatedPhoto?.profile_photo, fakePhoto);

    // Learning profile update
    upsertLearningProfile(
      db,
      'stu-k5-01',
      { interests: ['Robotika', 'Membaca'], learning_target: 'Skor ASAS > 90' },
      { role: 'teacher', name: 'Guru Kelas V' }
    );
    const lp = getLearningProfile(db, 'stu-k5-01');
    assert.deepEqual(lp?.interests, ['Robotika', 'Membaca']);

    // Groups & Projects
    assert.ok(listGroups(db).length >= 2);
    const groupsAfter = createGroupsInDb(
      db,
      [
        {
          subject_id: 'pendidikan-pancasila',
          name: 'Kelompok Musyawarah A',
          mode: 'heterogeneous',
          rationale: 'Tutor sebaya',
          suggested_activity: 'Simulasi musyawarah desa',
          approved: true,
          members: [{ student_id: 'stu-k5-01', role_in_group: 'Ketua' }],
        },
      ],
      { role: 'teacher', name: 'Guru Kelas V' }
    );
    const newGroup = groupsAfter.find((g) => g.name === 'Kelompok Musyawarah A');
    assert.ok(newGroup);
    upsertGroupProject(
      db,
      {
        group_id: newGroup.group_id,
        title: 'Poster Norma Sekolah',
        description: 'Membuat poster norma kelas V',
        status: 'IN_PROGRESS',
        progress_percent: 50,
        due_date: '2026-12-10',
      },
      { role: 'teacher', name: 'Guru Kelas V' }
    );
    assert.equal(
      listGroups(db).find((g) => g.group_id === newGroup.group_id)?.projects?.length,
      1
    );

    // Remedial & Enrichment
    assert.ok(listRemedialPlans(db).length >= 1);
    assert.ok(listEnrichmentPlans(db).length >= 2);
    upsertRemedialPlan(
      db,
      {
        student_id: 'stu-k5-07',
        subject_id: 'matematika',
        weak_materi: 'Keliling Segitiga',
        current_score: 68,
        target_score: 75,
        strategy: 'Latihan 5 soal bertahap',
        status: 'IN_PROGRESS',
        follow_up_score: null,
      },
      { role: 'teacher', name: 'Guru Kelas V' }
    );
    assert.ok(listRemedialPlans(db, 'stu-k5-07').length >= 1);

    // Homeroom Notes RBAC visibility filtering
    upsertHomeroomNote(
      db,
      {
        student_id: 'stu-k5-02',
        category: 'Akademik',
        visibility: 'teacher_only',
        content: 'Catatan internal guru tentang pendampingan tugas.',
        follow_up: 'Diskusi pekan depan.',
      },
      { role: 'teacher', name: 'Guru Kelas V' }
    );
    upsertHomeroomNote(
      db,
      {
        student_id: 'stu-k5-02',
        category: 'Karakter',
        visibility: 'student_visible',
        content: 'Aktif membantu teman merapikan pojok baca.',
        follow_up: 'Pertahankan sikap baik.',
      },
      { role: 'teacher', name: 'Guru Kelas V' }
    );
    assert.equal(listHomeroomNotes(db, { studentId: 'stu-k5-02', viewerRole: 'teacher' }).length, 2);
    assert.equal(listHomeroomNotes(db, { studentId: 'stu-k5-02', viewerRole: 'student' }).length, 1);

    // Schedules & Calendar
    assert.ok(listSchedules(db).length >= 12);
    assert.ok(listCalendarEvents(db).length >= 5);

    db.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
