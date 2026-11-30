import { ActivityEntry, BadgeDefinition, EvaluationAttempt, StudentRecord } from '../types/mpi';
import {
  CLASS_V_SEED,
  createEmptyStudentProgress,
  OFFICIAL_CLASS_5_STUDENTS,
} from './officialStudents';

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'pembaca-hebat',
    name: 'Pembaca Hebat',
    description: 'Menyelesaikan modul interaktif atau meraih nilai tuntas Bahasa Indonesia',
    subjectId: 'bahasa-indonesia',
    category: 'mapel',
  },
  {
    id: 'matematikawan-cilik',
    name: 'Matematikawan Cilik',
    description: 'Menyelesaikan simulasi & evaluasi Matematika dengan skor minimal 75',
    subjectId: 'matematika',
    category: 'mapel',
  },
  {
    id: 'penjelajah-ipas',
    name: 'Penjelajah IPAS',
    description: 'Menuntaskan eksplorasi ekosistem, geografi, dan siklus air Tirtoyudo',
    subjectId: 'ipas',
    category: 'mapel',
  },
  {
    id: 'english-explorer',
    name: 'English Explorer',
    description: 'Menguasai kosakata pasar, resep, dan penunjuk arah dalam Bahasa Inggris',
    subjectId: 'bahasa-inggris',
    category: 'mapel',
  },
  {
    id: 'atlet-cilik',
    name: 'Atlet Cilik',
    description: 'Memahami gerak dasar, kesadaran ruang, dan permainan inklusif PJOK',
    subjectId: 'pjok',
    category: 'mapel',
  },
  {
    id: 'budaya-jawa',
    name: 'Budaya Jawa',
    description: 'Melestarikan crita rakyat, tembang macapat, dan basa rinengga',
    subjectId: 'bahasa-jawa',
    category: 'mapel',
  },
  {
    id: 'coding-explorer',
    name: 'Coding Explorer',
    description: 'Menyelesaikan algoritma, instruksi logis, dan etika Kecerdasan Artifisial',
    subjectId: 'kka',
    category: 'mapel',
  },
  {
    id: 'pelajar-pancasila',
    name: 'Pelajar Pancasila',
    description: 'Memahami sejarah Pancasila, norma, keseimbangan hak-kewajiban, dan musyawarah',
    subjectId: 'pendidikan-pancasila',
    category: 'mapel',
  },
  {
    id: 'kreator-seni',
    name: 'Kreator Seni',
    description: 'Menguasai ragam hias Nusantara, tangga nada musik, pola lantai tari, dan pantomim',
    subjectId: 'seni-budaya',
    category: 'mapel',
  },
  {
    id: 'teladan-mulia',
    name: 'Teladan Mulia',
    description: 'Menuntaskan tajwid Mim Sukun, Surah Al-Asr, Asmaulhusna, puasa, dan sirah Madinah',
    subjectId: 'pai',
    category: 'mapel',
  },
  {
    id: 'terang-kasih',
    name: 'Terang Kasih',
    description: 'Memahami keluarga beriman, kisah Naaman, makna Natal-Paskah, dan manusia baru',
    subjectId: 'pak',
    category: 'mapel',
  },
  {
    id: 'bintang-belajar',
    name: 'Bintang Belajar',
    description: 'Mengumpulkan minimal 500 XP dari aktivitas belajar nyata dan permainan',
    category: 'prestasi',
  },
  {
    id: 'master-evaluasi',
    name: 'Master Evaluasi',
    description: 'Menyelesaikan minimal 3 ujian Evaluasi ASAS dengan nilai tuntas (>= 75)',
    category: 'prestasi',
  },
];

export const SEED_STUDENTS: StudentRecord[] = OFFICIAL_CLASS_5_STUDENTS.map((s) => {
  const progress = createEmptyStudentProgress();
  if (s.student_id === 'stu-k5-01') {
    progress.completedModuleSteps['bahasa-indonesia'] = ['cover', 'tujuan', 'materi', 'simulasi'];
    progress.completedSubjects = ['bahasa-indonesia'];
    progress.completedGames = ['game-indo-sinonim'];
    progress.practiceCounts['bahasa-indonesia'] = 10;
    progress.xp = 280;
    progress.streakDays = 3;
    progress.unlockedBadges = ['pembaca-hebat'];
  } else if (s.student_id === 'stu-k5-03') {
    progress.completedModuleSteps.matematika = ['cover', 'tujuan', 'materi', 'simulasi', 'rangkuman'];
    progress.completedSubjects = ['matematika'];
    progress.completedGames = ['game-math-nilai-tempat', 'game-ipas-siklus-air'];
    progress.practiceCounts.matematika = 12;
    progress.xp = 360;
    progress.streakDays = 4;
    progress.unlockedBadges = ['matematikawan-cilik'];
  }

  return {
    id: s.student_id,
    student_id: s.student_id,
    school_id: s.school_id,
    class_id: s.class_id,
    student_number: s.student_number,
    nis: s.nis,
    nisn: s.nisn,
    name: s.full_name,
    full_name: s.full_name,
    kelas: CLASS_V_SEED.class_name,
    gender: s.gender,
    birth_place: s.birth_place,
    birth_date: s.birth_date,
    religion: s.religion,
    has_nik: Boolean(s.nik),
    address: s.address,
    parent_id: s.parent_id,
    profile_photo: s.profile_photo,
    enrollment_status: s.enrollment_status,
    academic_year: s.academic_year,
    created_at: '2026-11-29T08:00:00.000Z',
    updated_at: '2026-11-29T08:00:00.000Z',
    verification_status: s.verification_status,
    missing_fields: s.missing_fields,
    data_source: s.data_source,
    data_version: s.data_version,
    avatarId: s.avatar_id,
    isDemo: false,
    progress,
  };
});

export const SEED_ATTEMPTS: EvaluationAttempt[] = [
  {
    id: 'att-k5-01',
    studentId: 'stu-k5-01',
    subjectId: 'bahasa-indonesia',
    submittedAt: '2026-11-28T09:30:00.000Z',
    durationSeconds: 1840,
    answers: {},
    score: 84,
    correctCount: 40,
    partialCount: 4,
    wrongCount: 6,
    unansweredCount: 0,
    totalQuestions: 50,
    details: [],
    materiBreakdown: [
      { materi: 'Mengenali dan menghargai diri sendiri', earned: 4.5, max: 5, percentage: 90, questionCount: 5 },
      { materi: 'Puisi Akrostik', earned: 3, max: 3, percentage: 100, questionCount: 3 },
      { materi: 'Kata berimbuhan me-', earned: 2.5, max: 4, percentage: 63, questionCount: 4 },
    ],
  },
  {
    id: 'att-k5-02',
    studentId: 'stu-k5-03',
    subjectId: 'matematika',
    submittedAt: '2026-11-28T10:15:00.000Z',
    durationSeconds: 2150,
    answers: {},
    score: 88,
    correctCount: 42,
    partialCount: 4,
    wrongCount: 4,
    unansweredCount: 0,
    totalQuestions: 50,
    details: [],
    materiBreakdown: [
      { materi: 'Bilangan cacah 100.000 dan nilai tempatnya', earned: 4, max: 4, percentage: 100, questionCount: 4 },
      { materi: 'Kelipatan persekutuan dan KPK', earned: 4, max: 5, percentage: 80, questionCount: 5 },
    ],
  },
  {
    id: 'att-k5-03',
    studentId: 'stu-k5-04',
    subjectId: 'matematika',
    submittedAt: '2026-11-28T11:20:00.000Z',
    durationSeconds: 2640,
    answers: {},
    score: 66,
    correctCount: 30,
    partialCount: 6,
    wrongCount: 14,
    unansweredCount: 0,
    totalQuestions: 50,
    details: [],
    materiBreakdown: [
      { materi: 'Bilangan cacah 100.000 dan nilai tempatnya', earned: 3, max: 4, percentage: 75, questionCount: 4 },
      { materi: 'Penjumlahan pecahan', earned: 1.5, max: 4, percentage: 38, questionCount: 4 },
    ],
  },
  {
    id: 'att-k5-04',
    studentId: 'stu-k5-05',
    subjectId: 'ipas',
    submittedAt: '2026-11-29T08:10:00.000Z',
    durationSeconds: 1920,
    answers: {},
    score: 82,
    correctCount: 39,
    partialCount: 4,
    wrongCount: 7,
    unansweredCount: 0,
    totalQuestions: 50,
    details: [],
    materiBreakdown: [
      { materi: 'Letak geografis Indonesia', earned: 4, max: 4, percentage: 100, questionCount: 4 },
      { materi: 'Siklus air', earned: 3, max: 4, percentage: 75, questionCount: 4 },
    ],
  },
];

export const SEED_ACTIVITIES: ActivityEntry[] = [
  {
    id: 'act-k5-1',
    studentId: 'stu-k5-01',
    type: 'evaluasi',
    subjectId: 'bahasa-indonesia',
    title: 'Menyelesaikan Evaluasi ASAS Bahasa Indonesia',
    detail: 'Memperoleh nilai 84 (40 benar, 4 sebagian)',
    xpEarned: 120,
    timestamp: '2026-11-28T09:30:00.000Z',
  },
  {
    id: 'act-k5-2',
    studentId: 'stu-k5-03',
    type: 'evaluasi',
    subjectId: 'matematika',
    title: 'Menyelesaikan Evaluasi ASAS Matematika',
    detail: 'Memperoleh nilai 88 (42 benar, 4 sebagian)',
    xpEarned: 120,
    timestamp: '2026-11-28T10:15:00.000Z',
  },
];
