import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClassGradebook,
  calculateLevelFromXp,
  evaluateAttempt,
  generateGradebookCsv,
  getRemedialAnalysis,
  scoreSingleQuestion,
} from './scoring';
import { Question, StudentRecord } from '../types/mpi';

const samplePG: Question = {
  id: 'q1',
  subjectId: 'matematika',
  number: 1,
  type: 'PG',
  materi: 'Bilangan Cacah',
  tp: 'Membaca bilangan',
  levelKognitif: 'L1',
  indikator: 'Menentukan cara membaca bilangan',
  prompt: 'Lambang bilangan 42.500 dibaca...',
  options: ['Empat puluh dua ribu lima ratus', 'Empat ribu', 'Empat ratus', 'Dua puluh ribu'],
  correctIndex: 0,
  explanation: '42.500 dibaca empat puluh dua ribu lima ratus.',
};

const sampleMCMA: Question = {
  id: 'q2',
  subjectId: 'matematika',
  number: 21,
  type: 'PGK_MCMA',
  materi: 'Bilangan Prima',
  tp: 'Menentukan bilangan prima',
  levelKognitif: 'L1',
  indikator: 'Memilih dua bilangan prima',
  prompt: 'Pilihlah dua bilangan prima di bawah 20!',
  options: ['9', '11', '15', '17'],
  correctIndices: [1, 3],
  explanation: '11 dan 17 hanya memiliki dua faktor yaitu 1 dan dirinya sendiri.',
};

const sampleKategori: Question = {
  id: 'q3',
  subjectId: 'matematika',
  number: 36,
  type: 'PGK_KATEGORI',
  materi: 'KPK dan FPB',
  tp: 'Menentukan kelipatan',
  levelKognitif: 'L1',
  indikator: 'Menentukan kebenaran kelipatan',
  prompt: 'Tentukan Benar atau Salah untuk kelipatan 6:',
  categoryLabels: ['Benar', 'Salah'],
  categoryRows: [
    { statement: '12 adalah kelipatan 6', correctCategory: 'Benar' },
    { statement: '20 adalah kelipatan 6', correctCategory: 'Salah' },
  ],
  explanation: '12 = 6 x 2 (Benar), 20 tidak habis dibagi 6 (Salah).',
};

test('PG scoring awards 1 for correct, 0 for wrong or empty', () => {
  assert.equal(scoreSingleQuestion(samplePG, 0).earnedPoints, 1);
  assert.equal(scoreSingleQuestion(samplePG, 0).status, 'benar');
  assert.equal(scoreSingleQuestion(samplePG, 2).earnedPoints, 0);
  assert.equal(scoreSingleQuestion(samplePG, 2).status, 'salah');
  assert.equal(scoreSingleQuestion(samplePG, undefined).status, 'kosong');
});

test('PGK MCMA partial credit never awards full marks if any wrong option or incomplete', () => {
  const exact = scoreSingleQuestion(sampleMCMA, [1, 3]);
  assert.equal(exact.earnedPoints, 1);
  assert.equal(exact.status, 'benar');

  const oneCorrectOnly = scoreSingleQuestion(sampleMCMA, [1]);
  assert.equal(oneCorrectOnly.earnedPoints, 0.5);
  assert.equal(oneCorrectOnly.status, 'sebagian');

  const allSelected = scoreSingleQuestion(sampleMCMA, [0, 1, 2, 3]);
  assert.ok(allSelected.earnedPoints < 1, 'Selecting all options must not yield full credit');
  assert.equal(allSelected.earnedPoints, 0.5);
});

test('PGK Kategori awards proportional score', () => {
  const full = scoreSingleQuestion(sampleKategori, { 0: 'Benar', 1: 'Salah' });
  assert.equal(full.earnedPoints, 1);
  assert.equal(full.status, 'benar');

  const half = scoreSingleQuestion(sampleKategori, { 0: 'Benar', 1: 'Benar' });
  assert.equal(half.earnedPoints, 0.5);
  assert.equal(half.status, 'sebagian');
});

test('evaluateAttempt and getRemedialAnalysis compute 0-100 score and remedial trigger', () => {
  const attempt = evaluateAttempt({
    id: 'att-1',
    studentId: 's1',
    subjectId: 'matematika',
    questions: [samplePG, sampleMCMA, sampleKategori],
    answers: {
      q1: 0, // 1
      q2: [0], // 0
      q3: { 0: 'Salah', 1: 'Benar' }, // 0
    },
    durationSeconds: 120,
  });

  assert.equal(attempt.score, 33);
  assert.equal(attempt.correctCount, 1);
  assert.equal(attempt.wrongCount, 2);

  const remedial = getRemedialAnalysis(attempt);
  assert.equal(remedial.needsRemedial, true);
  assert.equal(remedial.headline, 'Kamu perlu belajar kembali materi ini.');
  assert.ok(remedial.weakTopics.some((t) => t.materi === 'Bilangan Prima'));
});

test('XP level calculation and CSV export formatting', () => {
  const lvl = calculateLevelFromXp(520);
  assert.equal(lvl.level, 3);
  assert.equal(lvl.currentLevelXp, 20);

  const student: StudentRecord = {
    id: 'stu-k5-01',
    student_id: 'stu-k5-01',
    school_id: 'sch-sdn1-pujiharjo',
    class_id: 'cls-5-2026',
    student_number: 1,
    nis: '4401',
    nisn: '3158184723',
    name: 'ABRAHAM GALIARTA GEOFANI',
    full_name: 'ABRAHAM GALIARTA GEOFANI',
    kelas: 'Kelas V',
    gender: 'L',
    birth_place: 'MALANG',
    birth_date: '2015-02-14',
    religion: 'Kristen',
    has_nik: true,
    address: null,
    parent_id: null,
    profile_photo: null,
    enrollment_status: 'ACTIVE',
    academic_year: '2026/2027',
    created_at: '2026-11-29T00:00:00.000Z',
    updated_at: '2026-11-29T00:00:00.000Z',
    verification_status: 'VERIFIED',
    missing_fields: [],
    data_source: 'DAFTAR_SISWA_KELAS_5_OK.pdf',
    data_version: 1,
    avatarId: 'bima',
    progress: {
      completedModuleSteps: {
        'pendidikan-pancasila': [],
        'bahasa-indonesia': [],
        matematika: [],
        ipas: [],
        'bahasa-inggris': [],
        'seni-budaya': [],
        pjok: [],
        pai: [],
        pak: [],
        'bahasa-jawa': [],
        kka: [],
      },
      completedSubjects: [],
      completedGames: [],
      practiceCounts: {
        'pendidikan-pancasila': 0,
        'bahasa-indonesia': 0,
        matematika: 0,
        ipas: 0,
        'bahasa-inggris': 0,
        'seni-budaya': 0,
        pjok: 0,
        pai: 0,
        pak: 0,
        'bahasa-jawa': 0,
        kka: 0,
      },
      reflections: {
        'pendidikan-pancasila': '',
        'bahasa-indonesia': '',
        matematika: '',
        ipas: '',
        'bahasa-inggris': '',
        'seni-budaya': '',
        pjok: '',
        pai: '',
        pak: '',
        'bahasa-jawa': '',
        kka: '',
      },
      xp: 0,
      streakDays: 1,
      lastActiveDate: '2026-11-29',
      unlockedBadges: [],
    },
  };

  const att = evaluateAttempt({
    id: 'a1',
    studentId: 'stu-k5-01',
    subjectId: 'matematika',
    questions: [samplePG],
    answers: { q1: 0 },
    durationSeconds: 30,
  });

  const gb = buildClassGradebook([student], [att]);
  assert.equal(gb[0].scores.matematika, 100);
  const csv = generateGradebookCsv(gb);
  assert.ok(csv.includes('ABRAHAM GALIARTA GEOFANI'));
  assert.ok(csv.includes(',100,'));
});
