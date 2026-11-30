import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import {
  CLASS_V_SEED,
  createEmptyStudentProgress,
  getDefaultSubjectEnrollment,
  OFFICIAL_CLASS_5_STUDENTS,
  SCHOOL_SEED,
} from '../src/data/officialStudents';
import { SEED_ACTIVITIES, SEED_ATTEMPTS, SEED_STUDENTS } from '../src/data/seedStudents';
import { SUBJECT_CURRICULUM_DEFAULTS, SUBJECT_MAP } from '../src/data/subjects';
import {
  ActivityEntry,
  AiRecommendationRecord,
  AppStoreState,
  AssignmentRecord,
  AssignmentSubmission,
  AttendanceRecord,
  AuditLogEntry,
  CalendarEvent,
  ClassRecord,
  EnrichmentPlan,
  EvaluationAttempt,
  GenderCode,
  GroupingMode,
  GroupProject,
  HomeroomNote,
  HomeroomVisibility,
  LearningModuleSection,
  ParentLinkRecord,
  PortfolioItem,
  Question,
  ReflectionRecord,
  RemedialPlan,
  ScheduleSlot,
  StudentGroup,
  StudentGroupMember,
  StudentLearningProfile,
  StudentProgress,
  StudentRecord,
  StudentSubjectEnrollment,
  SubjectCurriculum,
  SubjectId,
} from '../src/types/mpi';
import { computeStudentVerification } from '../src/utils/studentValidation';
import { SUBJECT_ORDER } from '../src/utils/scoring';
import { runV3Migration } from './dbV3';
import { runV4Migration } from './dbV4';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'mpi_v2.sqlite');
const LEGACY_V1_FILE = path.join(DATA_DIR, 'store.json');

let dbInstance: DatabaseSync | null = null;

export function createDbAtPath(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  runMigrations(db);
  return db;
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  dbInstance = createDbAtPath(DB_FILE);
  return dbInstance;
}

function runMigrations(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const applied = new Set<number>();
  const rows = db.prepare('SELECT version FROM migrations').all() as { version: number }[];
  for (const r of rows) applied.add(r.version);

  const now = new Date().toISOString();

  if (!applied.has(1)) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS auth_credentials (
        key TEXT PRIMARY KEY,
        salt TEXT NOT NULL,
        hash TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS schools (
        school_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        npsn TEXT,
        district TEXT,
        regency TEXT,
        province TEXT
      );

      CREATE TABLE IF NOT EXISTS classes (
        class_id TEXT PRIMARY KEY,
        school_id TEXT NOT NULL REFERENCES schools(school_id),
        grade TEXT NOT NULL,
        class_name TEXT NOT NULL,
        academic_year TEXT NOT NULL,
        homeroom_teacher TEXT NOT NULL,
        subjects_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS students (
        student_id TEXT PRIMARY KEY,
        school_id TEXT NOT NULL REFERENCES schools(school_id),
        class_id TEXT REFERENCES classes(class_id) ON DELETE SET NULL,
        student_number INTEGER,
        nis TEXT,
        nisn TEXT,
        full_name TEXT NOT NULL,
        gender TEXT CHECK (gender IN ('L', 'P') OR gender IS NULL),
        birth_place TEXT,
        birth_date TEXT,
        religion TEXT,
        nik TEXT,
        address TEXT,
        parent_id TEXT,
        profile_photo TEXT,
        enrollment_status TEXT NOT NULL DEFAULT 'ACTIVE',
        academic_year TEXT NOT NULL DEFAULT '2026/2027',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        verification_status TEXT NOT NULL DEFAULT 'NEEDS_VERIFICATION',
        data_source TEXT NOT NULL,
        data_version INTEGER NOT NULL DEFAULT 1,
        avatar_id TEXT NOT NULL DEFAULT 'bima'
      );

      CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id);
      CREATE INDEX IF NOT EXISTS idx_students_nis ON students(nis);
      CREATE INDEX IF NOT EXISTS idx_students_nisn ON students(nisn);
      CREATE INDEX IF NOT EXISTS idx_students_name ON students(full_name);
      CREATE INDEX IF NOT EXISTS idx_students_verification ON students(verification_status);
      CREATE INDEX IF NOT EXISTS idx_students_year ON students(academic_year);

      CREATE TABLE IF NOT EXISTS student_progress (
        student_id TEXT PRIMARY KEY REFERENCES students(student_id) ON DELETE CASCADE,
        xp INTEGER NOT NULL DEFAULT 0,
        streak_days INTEGER NOT NULL DEFAULT 1,
        last_active_date TEXT NOT NULL,
        completed_steps_json TEXT NOT NULL,
        completed_subjects_json TEXT NOT NULL,
        completed_games_json TEXT NOT NULL,
        practice_counts_json TEXT NOT NULL,
        reflections_json TEXT NOT NULL,
        unlocked_badges_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS parents (
        parent_id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
        guardian_name TEXT NOT NULL,
        relationship TEXT NOT NULL,
        phone TEXT,
        verification_code TEXT UNIQUE NOT NULL,
        verified INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS assignments (
        assignment_id TEXT PRIMARY KEY,
        class_id TEXT NOT NULL REFERENCES classes(class_id) ON DELETE CASCADE,
        subject_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        target_type TEXT NOT NULL,
        target_student_ids_json TEXT NOT NULL,
        due_date TEXT NOT NULL,
        assignment_type TEXT NOT NULL DEFAULT 'LMS_TASK',
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS assignment_submissions (
        submission_id TEXT PRIMARY KEY,
        assignment_id TEXT NOT NULL REFERENCES assignments(assignment_id) ON DELETE CASCADE,
        student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'PENDING',
        submission_text TEXT NOT NULL DEFAULT '',
        score INTEGER,
        feedback TEXT,
        submitted_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_submissions_student ON assignment_submissions(student_id);

      CREATE TABLE IF NOT EXISTS portfolios (
        portfolio_id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
        subject_id TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_portfolios_student ON portfolios(student_id);

      CREATE TABLE IF NOT EXISTS attendance (
        attendance_id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
        class_id TEXT NOT NULL REFERENCES classes(class_id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        status TEXT NOT NULL,
        note TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id);

      CREATE TABLE IF NOT EXISTS evaluation_attempts (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
        subject_id TEXT NOT NULL,
        submitted_at TEXT NOT NULL,
        duration_seconds INTEGER NOT NULL,
        answers_json TEXT NOT NULL,
        score INTEGER NOT NULL,
        correct_count INTEGER NOT NULL,
        partial_count INTEGER NOT NULL,
        wrong_count INTEGER NOT NULL,
        unanswered_count INTEGER NOT NULL,
        total_questions INTEGER NOT NULL,
        details_json TEXT NOT NULL,
        materi_breakdown_json TEXT NOT NULL,
        is_remedial INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_attempts_student ON evaluation_attempts(student_id);

      CREATE TABLE IF NOT EXISTS activities (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        subject_id TEXT NOT NULL,
        title TEXT NOT NULL,
        detail TEXT NOT NULL,
        xp_earned INTEGER NOT NULL,
        timestamp TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_activities_student ON activities(student_id);

      CREATE TABLE IF NOT EXISTS custom_questions (
        id TEXT PRIMARY KEY,
        subject_id TEXT NOT NULL,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS custom_materials (
        subject_id TEXT PRIMARY KEY,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        log_id TEXT PRIMARY KEY,
        actor_role TEXT NOT NULL,
        actor_name TEXT NOT NULL,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        details TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
    `);

    db.prepare('INSERT INTO migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
      1,
      '001_v2_master_schema',
      now
    );
  }

  if (!applied.has(2)) {
    seedOfficialData(db, now);
    db.prepare('INSERT INTO migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
      2,
      '002_official_25_students_seed',
      now
    );
  }

  if (!applied.has(3)) {
    migrateLegacyV1Content(db, now);
    db.prepare('INSERT INTO migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
      3,
      '003_migrate_v1_custom_content',
      now
    );
  }

  if (!applied.has(4)) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS subject_curriculum (
        subject_id TEXT PRIMARY KEY,
        cp TEXT NOT NULL,
        tp_json TEXT NOT NULL,
        atp_json TEXT NOT NULL,
        modul_ajar TEXT NOT NULL,
        buku_siswa TEXT NOT NULL,
        buku_guru TEXT NOT NULL,
        kktp TEXT NOT NULL,
        teacher_name TEXT NOT NULL,
        is_religion_specific INTEGER NOT NULL DEFAULT 0,
        religion_target TEXT,
        schedule_summary TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS student_subject_enrollments (
        enrollment_id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
        subject_id TEXT NOT NULL,
        enrolled INTEGER NOT NULL DEFAULT 1,
        source TEXT NOT NULL DEFAULT 'curriculum_default',
        updated_at TEXT NOT NULL,
        UNIQUE(student_id, subject_id)
      );
      CREATE INDEX IF NOT EXISTS idx_enrollments_student ON student_subject_enrollments(student_id);
      CREATE INDEX IF NOT EXISTS idx_enrollments_subject ON student_subject_enrollments(subject_id);

      CREATE TABLE IF NOT EXISTS student_learning_profiles (
        student_id TEXT PRIMARY KEY REFERENCES students(student_id) ON DELETE CASCADE,
        interests_json TEXT NOT NULL,
        learning_preferences_json TEXT NOT NULL,
        diagnostic_notes TEXT NOT NULL DEFAULT '',
        competency_progress TEXT NOT NULL DEFAULT '',
        support_needs TEXT NOT NULL DEFAULT '',
        learning_target TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS student_groups (
        group_id TEXT PRIMARY KEY,
        class_id TEXT NOT NULL REFERENCES classes(class_id) ON DELETE CASCADE,
        subject_id TEXT,
        name TEXT NOT NULL,
        mode TEXT NOT NULL,
        rationale TEXT NOT NULL,
        suggested_activity TEXT NOT NULL,
        approved INTEGER NOT NULL DEFAULT 0,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS student_group_members (
        member_id TEXT PRIMARY KEY,
        group_id TEXT NOT NULL REFERENCES student_groups(group_id) ON DELETE CASCADE,
        student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
        role_in_group TEXT NOT NULL,
        joined_at TEXT NOT NULL,
        UNIQUE(group_id, student_id)
      );

      CREATE TABLE IF NOT EXISTS group_projects (
        project_id TEXT PRIMARY KEY,
        group_id TEXT NOT NULL REFERENCES student_groups(group_id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'PLANNED',
        progress_percent INTEGER NOT NULL DEFAULT 0,
        due_date TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS remedial_plans (
        plan_id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
        subject_id TEXT NOT NULL,
        weak_materi TEXT NOT NULL,
        current_score INTEGER NOT NULL,
        target_score INTEGER NOT NULL DEFAULT 75,
        strategy TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'NEEDED',
        follow_up_score INTEGER,
        created_by TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS enrichment_plans (
        plan_id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
        subject_id TEXT NOT NULL,
        challenge_topic TEXT NOT NULL,
        current_score INTEGER NOT NULL,
        activity_description TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'ASSIGNED',
        created_by TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS reflections (
        reflection_id TEXT PRIMARY KEY,
        author_role TEXT NOT NULL,
        student_id TEXT REFERENCES students(student_id) ON DELETE CASCADE,
        subject_id TEXT,
        q_learned TEXT NOT NULL DEFAULT '',
        q_understood TEXT NOT NULL DEFAULT '',
        q_confused TEXT NOT NULL DEFAULT '',
        q_feeling TEXT NOT NULL DEFAULT '',
        q_favorite TEXT NOT NULL DEFAULT '',
        q_next_goal TEXT NOT NULL DEFAULT '',
        teacher_note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS homeroom_notes (
        note_id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
        author_name TEXT NOT NULL,
        category TEXT NOT NULL,
        visibility TEXT NOT NULL DEFAULT 'teacher_only',
        content TEXT NOT NULL,
        follow_up TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS schedules (
        slot_id TEXT PRIMARY KEY,
        day_of_week TEXT NOT NULL,
        time_range TEXT NOT NULL,
        subject_id TEXT,
        title TEXT NOT NULL,
        teacher_name TEXT NOT NULL,
        room TEXT NOT NULL DEFAULT 'Ruang Kelas V'
      );

      CREATE TABLE IF NOT EXISTS calendars (
        event_id TEXT PRIMARY KEY,
        event_date TEXT NOT NULL,
        end_date TEXT,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS ai_interactions (
        interaction_id TEXT PRIMARY KEY,
        actor_role TEXT NOT NULL,
        student_id TEXT,
        subject_id TEXT,
        mode TEXT NOT NULL,
        prompt TEXT NOT NULL,
        response TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS ai_recommendations (
        rec_id TEXT PRIMARY KEY,
        scope TEXT NOT NULL,
        target_id TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    db.prepare(`UPDATE classes SET subjects_json = ? WHERE class_id = ?`).run(
      JSON.stringify(SUBJECT_ORDER),
      CLASS_V_SEED.class_id
    );
    seedV21Data(db, now);
    db.prepare('INSERT INTO migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
      4,
      '004_v2_1_school_hub',
      now
    );
  }

  if (!applied.has(5)) {
    runV3Migration(db, now);
    db.prepare('INSERT INTO migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
      5,
      '005_v3_ai_learning_platform',
      now
    );
  }

  if (!applied.has(6)) {
    runV4Migration(db, now);
    db.prepare('INSERT INTO migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
      6,
      '006_v4_school_learning_hub',
      now
    );
  }
}

function seedV21Data(db: DatabaseSync, now: string) {
  ensureOfficialSeedInDb(db);

  // 1. Seed 11 Subject Curriculums
  const insCurr = db.prepare(`
    INSERT OR IGNORE INTO subject_curriculum (
      subject_id, cp, tp_json, atp_json, modul_ajar, buku_siswa, buku_guru,
      kktp, teacher_name, is_religion_specific, religion_target, schedule_summary, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const sid of SUBJECT_ORDER) {
    const c = SUBJECT_CURRICULUM_DEFAULTS[sid];
    if (!c) continue;
    insCurr.run(
      c.subject_id,
      c.cp,
      JSON.stringify(c.tp),
      JSON.stringify(c.atp),
      c.modul_ajar,
      c.buku_siswa,
      c.buku_guru,
      c.kktp,
      c.teacher_name,
      c.is_religion_specific ? 1 : 0,
      c.religion_target,
      c.schedule_summary,
      now
    );
  }

  // 2. Seed Religion-Separated Subject Enrollments + Default Learning Profiles
  const allStudents = db
    .prepare(`SELECT student_id, student_number, full_name, religion FROM students`)
    .all() as { student_id: string; student_number: number | null; full_name: string; religion: string | null }[];

  const insEnroll = db.prepare(`
    INSERT OR IGNORE INTO student_subject_enrollments (
      enrollment_id, student_id, subject_id, enrolled, source, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insProfile = db.prepare(`
    INSERT OR IGNORE INTO student_learning_profiles (
      student_id, interests_json, learning_preferences_json, diagnostic_notes,
      competency_progress, support_needs, learning_target, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const interestSets = [
    ['Membaca Cerita', 'Eksperimen Alam'],
    ['Matematika Logis', 'Permainan Strategi'],
    ['Seni Menggambar', 'Musik Daerah'],
    ['Olahraga Lapangan', 'Proyek Kelompok'],
  ];
  const prefSets = [
    ['Visual & Diagram', 'Simulasi Interaktif'],
    ['Diskusi Kelompok', 'Latihan Bertahap'],
    ['Audio Cerita', 'Praktik Langsung'],
  ];

  for (const st of allStudents) {
    for (const sid of SUBJECT_ORDER) {
      const enrolled = getDefaultSubjectEnrollment(st.religion, sid);
      const source =
        sid === 'pai' || sid === 'pak' ? 'official_religion' : 'curriculum_default';
      insEnroll.run(
        `enr-${st.student_id}-${sid}`,
        st.student_id,
        sid,
        enrolled ? 1 : 0,
        source,
        now
      );
    }

    const idx = Math.max(0, (st.student_number ?? 1) - 1);
    insProfile.run(
      st.student_id,
      JSON.stringify(interestSets[idx % interestSets.length]),
      JSON.stringify(prefSets[idx % prefSets.length]),
      'Mengikuti pembelajaran Kurikulum Merdeka Fase C secara aktif.',
      'Aktif menyelesaikan modul MPI dan asesmen formatif.',
      st.student_id === 'stu-k5-04'
        ? 'Pendampingan bertahap operasi pecahan beda penyebut dan KPK.'
        : 'Penguatan literasi soal cerita dan penalaran konsep.',
      'Mencapai ketuntasan minimal KKM 75 pada seluruh mata pelajaran Semester Ganjil 2026/2027.',
      now
    );
  }

  // 3. Seed 2 Initial Learning Groups & Projects
  const insGroup = db.prepare(`
    INSERT OR IGNORE INTO student_groups (
      group_id, class_id, subject_id, name, mode, rationale, suggested_activity, approved, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insGroup.run(
    'grp-ipas-tirtoyudo',
    CLASS_V_SEED.class_id,
    'ipas',
    'Tim Jelajah Ekosistem Tirtoyudo',
    'heterogeneous',
    'Komposisi campuran untuk tutor sebaya dan proyek ekosistem pesisir-pegunungan.',
    'Menyusun poster rantai makanan sawah dan siklus air desa Pujiharjo.',
    1,
    CLASS_V_SEED.homeroom_teacher,
    now
  );
  insGroup.run(
    'grp-mtk-klinik',
    CLASS_V_SEED.class_id,
    'matematika',
    'Klinik Pecahan & Bangun Datar',
    'remedial',
    'Pendampingan terarah konsep KPK penyebut dan luas bangun datar.',
    'Latihan visual batang pecahan dan pengukuran luas halaman kelas.',
    1,
    CLASS_V_SEED.homeroom_teacher,
    now
  );

  const insMember = db.prepare(`
    INSERT OR IGNORE INTO student_group_members (member_id, group_id, student_id, role_in_group, joined_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  const grp1Ids = ['stu-k5-01', 'stu-k5-03', 'stu-k5-06', 'stu-k5-10'];
  const grp1Roles = ['Ketua Tim', 'Desainer Karya', 'Pencari Informasi', 'Penyaji'];
  grp1Ids.forEach((sid, i) => {
    if (allStudents.some((s) => s.student_id === sid)) {
      insMember.run(`gm-1-${sid}`, 'grp-ipas-tirtoyudo', sid, grp1Roles[i], now);
    }
  });
  const grp2Ids = ['stu-k5-04', 'stu-k5-07', 'stu-k5-12', 'stu-k5-19'];
  const grp2Roles = ['Peserta Utama', 'Pembaca Soal', 'Pencatat Langkah', 'Pendamping Sebaya'];
  grp2Ids.forEach((sid, i) => {
    if (allStudents.some((s) => s.student_id === sid)) {
      insMember.run(`gm-2-${sid}`, 'grp-mtk-klinik', sid, grp2Roles[i], now);
    }
  });

  const insProj = db.prepare(`
    INSERT OR IGNORE INTO group_projects (project_id, group_id, title, description, status, progress_percent, due_date, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insProj.run(
    'proj-ekosistem-1',
    'grp-ipas-tirtoyudo',
    'Bagan Rantai Makanan & Infiltrasi Desa Pujiharjo',
    'Memetakan produsen, konsumen, dekomposer, serta dampak permukaan tanah terhadap resapan air hujan.',
    'IN_PROGRESS',
    65,
    '2026-12-10',
    now
  );
  insProj.run(
    'proj-pecahan-2',
    'grp-mtk-klinik',
    'Tantangan 5 Soal Luas Kebun & Pecahan',
    'Menyelesaikan 5 soal bertahap dengan bimbingan batang pecahan visual.',
    'PLANNED',
    25,
    '2026-12-08',
    now
  );

  // 4. Seed Remedial & Enrichment Plans
  if (allStudents.some((s) => s.student_id === 'stu-k5-04')) {
    db.prepare(`
      INSERT OR IGNORE INTO remedial_plans (
        plan_id, student_id, subject_id, weak_materi, current_score, target_score,
        strategy, status, follow_up_score, created_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'rem-k5-04-mtk',
      'stu-k5-04',
      'matematika',
      'Operasi Pecahan & Luas Bangun Gabungan',
      66,
      75,
      'Pendampingan visual batang pecahan, latihan KPK 2 bilangan, dan 10 soal latihan bertahap.',
      'IN_PROGRESS',
      null,
      CLASS_V_SEED.homeroom_teacher,
      now
    );
  }
  if (allStudents.some((s) => s.student_id === 'stu-k5-01')) {
    db.prepare(`
      INSERT OR IGNORE INTO enrichment_plans (
        plan_id, student_id, subject_id, challenge_topic, current_score, activity_description, status, created_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'enr-k5-01-ipas',
      'stu-k5-01',
      'ipas',
      'Proyek Mini Ekonomi Sirkular Pesisir Tirtoyudo',
      92,
      'Merancang solusi pengolahan hasil tangkapan nelayan dan limbah plastik ramah lingkungan.',
      'IN_PROGRESS',
      CLASS_V_SEED.homeroom_teacher,
      now
    );
  }
  if (allStudents.some((s) => s.student_id === 'stu-k5-03')) {
    db.prepare(`
      INSERT OR IGNORE INTO enrichment_plans (
        plan_id, student_id, subject_id, challenge_topic, current_score, activity_description, status, created_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'enr-k5-03-indo',
      'stu-k5-03',
      'bahasa-indonesia',
      'Antologi Puisi Akrostik & Infografik Kelas V',
      88,
      'Menjadi editor mini karya puisi akrostik teman sekelas dan membuat poster ajakan membaca.',
      'ASSIGNED',
      CLASS_V_SEED.homeroom_teacher,
      now
    );
  }

  // 5. Seed Initial Reflections & Factual Homeroom Notes
  if (allStudents.some((s) => s.student_id === 'stu-k5-01')) {
    db.prepare(`
      INSERT OR IGNORE INTO reflections (
        reflection_id, author_role, student_id, subject_id, q_learned, q_understood,
        q_confused, q_feeling, q_favorite, q_next_goal, teacher_note, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'ref-k5-01-ipas',
      'student',
      'stu-k5-01',
      'ipas',
      'Hari ini saya belajar tahapan siklus air dan peran hutan dalam infiltrasi air tanah.',
      'Saya sudah paham urutan evaporasi, kondensasi, presipitasi, dan infiltrasi.',
      'Masih ingin mendalami contoh interaksi simbiosis parasitisme di kebun kopi.',
      'Senang dan tertantang saat mencoba simulator infiltrasi!',
      'Simulasi permukaan tanah aspal vs pepohonan.',
      'Mendapat nilai di atas 90 pada Evaluasi ASAS IPAS.',
      'Antusiasme tinggi; dorong menjadi tutor sebaya di kelompok.',
      now
    );
    db.prepare(`
      INSERT OR IGNORE INTO homeroom_notes (
        note_id, student_id, author_name, category, visibility, content, follow_up, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'note-k5-01-1',
      'stu-k5-01',
      CLASS_V_SEED.homeroom_teacher,
      'Akademik',
      'parent_visible',
      'Menunjukkan kemandirian belajar dan partisipasi aktif dalam diskusi kelompok IPAS serta Matematika.',
      'Pertahankan kebiasaan membaca 15 menit setiap pagi.',
      now,
      now
    );
  }
  if (allStudents.some((s) => s.student_id === 'stu-k5-04')) {
    db.prepare(`
      INSERT OR IGNORE INTO homeroom_notes (
        note_id, student_id, author_name, category, visibility, content, follow_up, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'note-k5-04-1',
      'stu-k5-04',
      CLASS_V_SEED.homeroom_teacher,
      'Pendampingan',
      'parent_visible',
      'Semangat mengikuti kelas sangat baik; perlu penguatan bertahap pada konsep penyamaan penyebut pecahan.',
      'Gunakan batang pecahan visual selama klinik belajar Matematika hari Kamis.',
      now,
      now
    );
  }

  // 6. Seed Weekly Class Schedule (Senin - Sabtu)
  const scheduleSeeds: ScheduleSlot[] = [
    { slot_id: 'sch-sen-1', day_of_week: 'Senin', time_range: '07.00 - 07.30', subject_id: null, title: 'Upacara Bendera & Pembiasaan Literasi', teacher_name: CLASS_V_SEED.homeroom_teacher, room: 'Halaman Sekolah' },
    { slot_id: 'sch-sen-2', day_of_week: 'Senin', time_range: '07.30 - 09.15', subject_id: 'bahasa-indonesia', title: 'Bahasa Indonesia', teacher_name: CLASS_V_SEED.homeroom_teacher, room: 'Ruang Kelas V' },
    { slot_id: 'sch-sen-3', day_of_week: 'Senin', time_range: '09.30 - 11.00', subject_id: 'ipas', title: 'IPAS (Ilmu Pengetahuan Alam & Sosial)', teacher_name: CLASS_V_SEED.homeroom_teacher, room: 'Ruang Kelas V' },
    { slot_id: 'sch-sel-1', day_of_week: 'Selasa', time_range: '07.30 - 09.15', subject_id: 'matematika', title: 'Matematika', teacher_name: CLASS_V_SEED.homeroom_teacher, room: 'Ruang Kelas V' },
    { slot_id: 'sch-sel-2', day_of_week: 'Selasa', time_range: '09.30 - 11.00', subject_id: 'pendidikan-pancasila', title: 'Pendidikan Pancasila', teacher_name: CLASS_V_SEED.homeroom_teacher, room: 'Ruang Kelas V' },
    { slot_id: 'sch-rab-1', day_of_week: 'Rabu', time_range: '07.30 - 09.15', subject_id: 'bahasa-indonesia', title: 'Bahasa Indonesia (Literasi & Puisi)', teacher_name: CLASS_V_SEED.homeroom_teacher, room: 'Ruang Kelas V' },
    { slot_id: 'sch-rab-2', day_of_week: 'Rabu', time_range: '09.30 - 11.00', subject_id: 'bahasa-inggris', title: 'Bahasa Inggris', teacher_name: 'Guru Bahasa Inggris', room: 'Ruang Kelas V' },
    { slot_id: 'sch-rab-3', day_of_week: 'Rabu', time_range: '11.00 - 12.15', subject_id: 'bahasa-jawa', title: 'Bahasa Jawa', teacher_name: CLASS_V_SEED.homeroom_teacher, room: 'Ruang Kelas V' },
    { slot_id: 'sch-kam-1', day_of_week: 'Kamis', time_range: '07.30 - 09.15', subject_id: 'matematika', title: 'Matematika (Klinik & Geometri)', teacher_name: CLASS_V_SEED.homeroom_teacher, room: 'Ruang Kelas V' },
    { slot_id: 'sch-kam-2', day_of_week: 'Kamis', time_range: '09.30 - 11.15', subject_id: 'pai', title: 'PAI (Siswa Islam) / PAK (Siswa Kristen)', teacher_name: 'Guru PAI & Guru PAK', room: 'Kelas Agama Terpisah' },
    { slot_id: 'sch-jum-1', day_of_week: 'Jumat', time_range: '07.30 - 09.00', subject_id: 'seni-budaya', title: 'Seni Budaya (Rupa, Musik, Tari)', teacher_name: CLASS_V_SEED.homeroom_teacher, room: 'Ruang Kelas V' },
    { slot_id: 'sch-jum-2', day_of_week: 'Jumat', time_range: '09.15 - 10.45', subject_id: 'ipas', title: 'IPAS & Projek Lingkungan', teacher_name: CLASS_V_SEED.homeroom_teacher, room: 'Ruang Kelas V' },
    { slot_id: 'sch-sab-1', day_of_week: 'Sabtu', time_range: '07.30 - 09.00', subject_id: 'pjok', title: 'PJOK', teacher_name: 'Guru PJOK', room: 'Lapangan Sekolah' },
    { slot_id: 'sch-sab-2', day_of_week: 'Sabtu', time_range: '09.30 - 10.45', subject_id: 'kka', title: 'Koding & Kecerdasan Artifisial (KKA)', teacher_name: CLASS_V_SEED.homeroom_teacher, room: 'Pojok Digital Kelas V' },
  ];
  const insSched = db.prepare(`
    INSERT OR IGNORE INTO schedules (slot_id, day_of_week, time_range, subject_id, title, teacher_name, room)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of scheduleSeeds) {
    insSched.run(s.slot_id, s.day_of_week, s.time_range, s.subject_id, s.title, s.teacher_name, s.room);
  }

  // 7. Seed 2026/2027 Academic Calendar Events
  const calSeeds: CalendarEvent[] = [
    { event_id: 'cal-2026-11-30', event_date: '2026-11-30', end_date: '2026-12-03', title: 'Minggu Klinik Pemantapan Kisi-Kisi ASAS', category: 'Pembelajaran', description: 'Pendampingan materi esensial 10 mata pelajaran + KKA sebelum ASAS Ganjil.' },
    { event_id: 'cal-2026-12-07', event_date: '2026-12-07', end_date: '2026-12-12', title: 'Pelaksanaan ASAS Semester Ganjil 2026/2027', category: 'ASAS', description: 'Asesmen Sumatif Akhir Semester Kelas V SD Negeri 1 Pujiharjo (11 Mapel, 50 soal/mapel).' },
    { event_id: 'cal-2026-12-14', event_date: '2026-12-14', end_date: '2026-12-16', title: 'Pekan Remedial, Pengayaan & Gelar Karya P5', category: 'Projek P5', description: 'Klinik tuntas bagi siswa < KKM 75 dan pameran portofolio kelompok.' },
    { event_id: 'cal-2026-12-19', event_date: '2026-12-19', end_date: null, title: 'Pembagian Rapor & Pertemuan Wali Murid', category: 'Rapat Wali Murid', description: 'Laporan capaian ASAS, portofolio siswa, dan sinkronisasi Parent Hub.' },
    { event_id: 'cal-2026-12-21', event_date: '2026-12-21', end_date: '2027-01-02', title: 'Libur Semester Ganjil 2026/2027', category: 'Libur', description: 'Libur akhir semester ganjil; siswa dapat tetap berlatih mandiri melalui MPI.' },
  ];
  const insCal = db.prepare(`
    INSERT OR IGNORE INTO calendars (event_id, event_date, end_date, title, category, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const ev of calSeeds) {
    insCal.run(ev.event_id, ev.event_date, ev.end_date, ev.title, ev.category, ev.description);
  }
}

function seedOfficialData(db: DatabaseSync, now: string) {
  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT OR IGNORE INTO schools (school_id, name, npsn, district, regency, province)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      SCHOOL_SEED.school_id,
      SCHOOL_SEED.name,
      SCHOOL_SEED.npsn,
      SCHOOL_SEED.district,
      SCHOOL_SEED.regency,
      SCHOOL_SEED.province
    );

    db.prepare(
      `INSERT OR IGNORE INTO classes (class_id, school_id, grade, class_name, academic_year, homeroom_teacher, subjects_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      CLASS_V_SEED.class_id,
      CLASS_V_SEED.school_id,
      CLASS_V_SEED.grade,
      CLASS_V_SEED.class_name,
      CLASS_V_SEED.academic_year,
      CLASS_V_SEED.homeroom_teacher,
      JSON.stringify(SUBJECT_ORDER),
      now
    );

    insertOfficial25Students(db, now);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function insertOfficial25Students(db: DatabaseSync, now: string) {
  const insertStudent = db.prepare(`
    INSERT OR IGNORE INTO students (
      student_id, school_id, class_id, student_number, nis, nisn, full_name,
      gender, birth_place, birth_date, religion, nik, address, parent_id,
      profile_photo, enrollment_status, academic_year, created_at, updated_at,
      verification_status, data_source, data_version, avatar_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertProgress = db.prepare(`
    INSERT OR IGNORE INTO student_progress (
      student_id, xp, streak_days, last_active_date,
      completed_steps_json, completed_subjects_json, completed_games_json,
      practice_counts_json, reflections_json, unlocked_badges_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertParent = db.prepare(`
    INSERT OR IGNORE INTO parents (
      parent_id, student_id, guardian_name, relationship, phone, verification_code, verified, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (let i = 0; i < OFFICIAL_CLASS_5_STUDENTS.length; i++) {
    const raw = OFFICIAL_CLASS_5_STUDENTS[i];
    const seedStudent = SEED_STUDENTS.find((s) => s.student_id === raw.student_id);
    const prog = seedStudent?.progress ?? createEmptyStudentProgress();

    insertStudent.run(
      raw.student_id,
      raw.school_id,
      raw.class_id,
      raw.student_number,
      raw.nis,
      raw.nisn,
      raw.full_name,
      raw.gender,
      raw.birth_place,
      raw.birth_date,
      raw.religion,
      raw.nik,
      raw.address,
      raw.parent_id,
      raw.profile_photo,
      raw.enrollment_status,
      raw.academic_year,
      now,
      now,
      raw.verification_status,
      raw.data_source,
      raw.data_version,
      raw.avatar_id
    );

    insertProgress.run(
      raw.student_id,
      prog.xp,
      prog.streakDays,
      prog.lastActiveDate,
      JSON.stringify(prog.completedModuleSteps),
      JSON.stringify(prog.completedSubjects),
      JSON.stringify(prog.completedGames),
      JSON.stringify(prog.practiceCounts),
      JSON.stringify(prog.reflections),
      JSON.stringify(prog.unlockedBadges)
    );

    insertParent.run(
      `par-k5-${String(raw.student_number).padStart(2, '0')}`,
      raw.student_id,
      `Wali Murid ${raw.full_name.split(' ')[0]}`,
      'Orang Tua/Wali',
      null,
      `PJH-K5-${String(raw.student_number).padStart(2, '0')}`,
      0,
      now
    );
  }

  // Seed LMS Assignments & MPI Assignments linked to Class V & student_ids
  const insertAssign = db.prepare(`
    INSERT OR IGNORE INTO assignments (
      assignment_id, class_id, subject_id, title, description, target_type,
      target_student_ids_json, due_date, assignment_type, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertAssign.run(
    'asg-indo-akrostik',
    CLASS_V_SEED.class_id,
    'bahasa-indonesia',
    'Menulis Puisi Akrostik Nama Sendiri',
    'Buatlah puisi akrostik 4-6 baris berdasarkan huruf awal namamu dan jelaskan maknanya.',
    'CLASS',
    '[]',
    '2026-12-05',
    'LMS_TASK',
    CLASS_V_SEED.homeroom_teacher,
    now
  );
  insertAssign.run(
    'asg-mtk-luas',
    CLASS_V_SEED.class_id,
    'matematika',
    'Proyek Mengukur Keliling & Luas Kebun Sekolah',
    'Hitunglah keliling dan luas persegi panjang serta bangun L pada lembar kerja interaktif.',
    'CLASS',
    '[]',
    '2026-12-07',
    'LMS_TASK',
    CLASS_V_SEED.homeroom_teacher,
    now
  );
  insertAssign.run(
    'asg-mpi-ipas',
    CLASS_V_SEED.class_id,
    'ipas',
    'Modul MPI: Siklus Air & Ekonomi Tirtoyudo',
    'Selesaikan seluruh tahap modul MPI IPAS termasuk Simulator Infiltrasi dan Refleksi.',
    'CLASS',
    '[]',
    '2026-12-09',
    'MPI_MODULE',
    CLASS_V_SEED.homeroom_teacher,
    now
  );
  insertAssign.run(
    'asg-remedial-pecahan',
    CLASS_V_SEED.class_id,
    'matematika',
    'Penguatan Individu: Penjumlahan Pecahan Beda Penyebut',
    'Penugasan khusus penguatan KPK penyebut dan penjumlahan pecahan.',
    'INDIVIDUAL',
    JSON.stringify(['stu-k5-04']),
    '2026-12-06',
    'LMS_TASK',
    CLASS_V_SEED.homeroom_teacher,
    now
  );

  // Seed initial submissions for first 5 students on asg-indo-akrostik so teacher sees real pending/submitted status
  const insertSub = db.prepare(`
    INSERT OR IGNORE INTO assignment_submissions (
      submission_id, assignment_id, student_id, status, submission_text, score, feedback, submitted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertSub.run(
    'sub-k5-01-indo',
    'asg-indo-akrostik',
    'stu-k5-01',
    'GRADED',
    'A: Aktif belajar setiap pagi, B: Berani mencoba hal baru, R: Rajin membaca buku di kelas.',
    92,
    'Karya akrostik sangat kreatif dan sesuai kaidah!',
    now
  );
  insertSub.run(
    'sub-k5-03-indo',
    'asg-indo-akrostik',
    'stu-k5-03',
    'SUBMITTED',
    'A: Antusias menuntut ilmu, F: Fokus menyimak penjelasan guru, I: Ingin membanggakan orang tua.',
    null,
    null,
    now
  );

  // Seed initial portfolios linked to real student_ids
  const insertPort = db.prepare(`
    INSERT OR IGNORE INTO portfolios (portfolio_id, student_id, subject_id, title, category, description, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertPort.run(
    'port-k5-01',
    'stu-k5-01',
    'bahasa-indonesia',
    'Puisi Akrostik Nusantara',
    'Karya',
    'Puisi akrostik bertema cinta tanah air dan semangat belajar di Tirtoyudo.',
    now
  );
  insertPort.run(
    'port-k5-03',
    'stu-k5-03',
    'matematika',
    'Miniatur Denah Kebun Bangun Gabungan',
    'Project',
    'Perhitungan luas dan keliling taman kelas berbentuk huruf L.',
    now
  );

  // Seed initial attendance for today's date (2026-11-29) for all 25 students
  const insertAtt = db.prepare(`
    INSERT OR IGNORE INTO attendance (attendance_id, student_id, class_id, date, status, note)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const stu of OFFICIAL_CLASS_5_STUDENTS) {
    insertAtt.run(
      `attd-${stu.student_id}-2026-11-29`,
      stu.student_id,
      CLASS_V_SEED.class_id,
      '2026-11-29',
      'Hadir',
      null
    );
  }

  // Seed evaluation attempts
  const insertAttempt = db.prepare(`
    INSERT OR IGNORE INTO evaluation_attempts (
      id, student_id, subject_id, submitted_at, duration_seconds, answers_json,
      score, correct_count, partial_count, wrong_count, unanswered_count,
      total_questions, details_json, materi_breakdown_json, is_remedial
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const att of SEED_ATTEMPTS) {
    insertAttempt.run(
      att.id,
      att.studentId,
      att.subjectId,
      att.submittedAt,
      att.durationSeconds,
      JSON.stringify(att.answers),
      att.score,
      att.correctCount,
      att.partialCount,
      att.wrongCount,
      att.unansweredCount,
      att.totalQuestions,
      JSON.stringify(att.details),
      JSON.stringify(att.materiBreakdown),
      att.isRemedial ? 1 : 0
    );
  }

  const insertAct = db.prepare(`
    INSERT OR IGNORE INTO activities (id, student_id, type, subject_id, title, detail, xp_earned, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const act of SEED_ACTIVITIES) {
    insertAct.run(
      act.id,
      act.studentId,
      act.type,
      act.subjectId,
      act.title,
      act.detail,
      act.xpEarned,
      act.timestamp
    );
  }

  db.prepare(`INSERT OR IGNORE INTO app_meta (key, value) VALUES ('activeStudentId', ?)`).run(
    'stu-k5-01'
  );

  writeAuditLog(
    db,
    'system',
    'Migration V2',
    'IMPORT_OFFICIAL_25_STUDENTS',
    'students',
    CLASS_V_SEED.class_id,
    'Mengimpor 25 siswa resmi Kelas V SD Negeri 1 Pujiharjo dari DAFTAR_SISWA_KELAS_5_OK.pdf'
  );
}

// Re-wire seedOfficialData cleanly so migration 2 inserts all 25 students immediately
function ensureOfficialSeedInDb(db: DatabaseSync) {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM students').get() as { cnt: number };
  if (countRow.cnt === 0) {
    insertOfficial25Students(db, new Date().toISOString());
  }
}

function migrateLegacyV1Content(db: DatabaseSync, now: string) {
  ensureOfficialSeedInDb(db);
  if (!fs.existsSync(LEGACY_V1_FILE)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(LEGACY_V1_FILE, 'utf-8')) as Partial<AppStoreState>;
    if (Array.isArray(raw.customQuestions)) {
      const insQ = db.prepare(
        `INSERT OR IGNORE INTO custom_questions (id, subject_id, data_json) VALUES (?, ?, ?)`
      );
      for (const q of raw.customQuestions) {
        if (q?.id && q?.subjectId) {
          insQ.run(q.id, q.subjectId, JSON.stringify(q));
        }
      }
    }
    if (raw.customMaterials && typeof raw.customMaterials === 'object') {
      const insM = db.prepare(
        `INSERT OR IGNORE INTO custom_materials (subject_id, data_json) VALUES (?, ?)`
      );
      for (const [sid, val] of Object.entries(raw.customMaterials)) {
        if (val) insM.run(sid, JSON.stringify(val));
      }
    }
    writeAuditLog(
      db,
      'system',
      'Migration V2',
      'MIGRATE_V1_CONTENT',
      'custom_content',
      'v1-store',
      `Migrasi konten kustom V1 selesai pada ${now}`
    );
  } catch {
    // Ignore invalid legacy JSON
  }
}

export function writeAuditLog(
  db: DatabaseSync,
  actorRole: string,
  actorName: string,
  action: string,
  entityType: string,
  entityId: string,
  details: string
) {
  const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  db.prepare(
    `INSERT INTO audit_logs (log_id, actor_role, actor_name, action, entity_type, entity_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(logId, actorRole, actorName, action, entityType, entityId, details, new Date().toISOString());
}

interface DbStudentRow {
  student_id: string;
  school_id: string;
  class_id: string | null;
  student_number: number | null;
  nis: string | null;
  nisn: string | null;
  full_name: string;
  gender: GenderCode | null;
  birth_place: string | null;
  birth_date: string | null;
  religion: string | null;
  nik: string | null;
  address: string | null;
  parent_id: string | null;
  profile_photo: string | null;
  enrollment_status: 'ACTIVE' | 'ARCHIVED' | 'TRANSFERRED';
  academic_year: string;
  created_at: string;
  updated_at: string;
  verification_status: StudentRecord['verification_status'];
  data_source: string;
  data_version: number;
  avatar_id: StudentRecord['avatarId'];
  class_name?: string | null;
  xp?: number;
  streak_days?: number;
  last_active_date?: string;
  completed_steps_json?: string;
  completed_subjects_json?: string;
  completed_games_json?: string;
  practice_counts_json?: string;
  reflections_json?: string;
  unlocked_badges_json?: string;
}

function mapDbRowToStudentRecord(row: DbStudentRow): StudentRecord {
  const emptyProg = createEmptyStudentProgress();
  const parsedSteps = row.completed_steps_json ? JSON.parse(row.completed_steps_json) : {};
  const parsedPractice = row.practice_counts_json ? JSON.parse(row.practice_counts_json) : {};
  const parsedReflections = row.reflections_json ? JSON.parse(row.reflections_json) : {};

  const progress: StudentProgress = {
    xp: row.xp ?? 0,
    streakDays: row.streak_days ?? 1,
    lastActiveDate: row.last_active_date ?? '2026-11-29',
    completedModuleSteps: { ...emptyProg.completedModuleSteps, ...parsedSteps },
    completedSubjects: row.completed_subjects_json
      ? JSON.parse(row.completed_subjects_json)
      : [],
    completedGames: row.completed_games_json ? JSON.parse(row.completed_games_json) : [],
    practiceCounts: { ...emptyProg.practiceCounts, ...parsedPractice },
    reflections: { ...emptyProg.reflections, ...parsedReflections },
    unlockedBadges: row.unlocked_badges_json ? JSON.parse(row.unlocked_badges_json) : [],
  };

  const verification = computeStudentVerification({
    full_name: row.full_name,
    nis: row.nis,
    nisn: row.nisn,
    gender: row.gender,
    birth_place: row.birth_place,
    birth_date: row.birth_date,
    religion: row.religion,
    isDuplicate: row.verification_status === 'DUPLICATE',
  });

  // IMPORTANT: NIK is NEVER returned in StudentRecord!
  return {
    id: row.student_id,
    student_id: row.student_id,
    school_id: row.school_id,
    class_id: row.class_id,
    student_number: row.student_number,
    nis: row.nis,
    nisn: row.nisn,
    name: row.full_name,
    full_name: row.full_name,
    kelas: row.class_name || 'Kelas V',
    gender: row.gender,
    birth_place: row.birth_place,
    birth_date: row.birth_date,
    religion: row.religion,
    has_nik: Boolean(row.nik),
    address: row.address,
    parent_id: row.parent_id,
    profile_photo: row.profile_photo,
    enrollment_status: row.enrollment_status,
    academic_year: row.academic_year,
    created_at: row.created_at,
    updated_at: row.updated_at,
    verification_status:
      row.verification_status === 'VERIFIED' && verification.missing_fields.length === 0
        ? 'VERIFIED'
        : verification.verification_status,
    missing_fields: verification.missing_fields,
    data_source: row.data_source,
    data_version: row.data_version,
    avatarId: row.avatar_id || 'bima',
    isDemo: false,
    progress,
  };
}

export function listStudents(
  db: DatabaseSync,
  options?: { includeArchived?: boolean }
): StudentRecord[] {
  ensureOfficialSeedInDb(db);
  const whereClause = options?.includeArchived ? '' : `WHERE s.enrollment_status = 'ACTIVE'`;
  const rows = db
    .prepare(
      `SELECT s.*, c.class_name,
              p.xp, p.streak_days, p.last_active_date,
              p.completed_steps_json, p.completed_subjects_json,
              p.completed_games_json, p.practice_counts_json,
              p.reflections_json, p.unlocked_badges_json
       FROM students s
       LEFT JOIN classes c ON s.class_id = c.class_id
       LEFT JOIN student_progress p ON s.student_id = p.student_id
       ${whereClause}
       ORDER BY COALESCE(s.student_number, 9999) ASC, s.full_name ASC`
    )
    .all() as unknown as DbStudentRow[];
  return rows.map(mapDbRowToStudentRecord);
}

export function getStudentById(db: DatabaseSync, studentId: string): StudentRecord | null {
  ensureOfficialSeedInDb(db);
  const row = db
    .prepare(
      `SELECT s.*, c.class_name,
              p.xp, p.streak_days, p.last_active_date,
              p.completed_steps_json, p.completed_subjects_json,
              p.completed_games_json, p.practice_counts_json,
              p.reflections_json, p.unlocked_badges_json
       FROM students s
       LEFT JOIN classes c ON s.class_id = c.class_id
       LEFT JOIN student_progress p ON s.student_id = p.student_id
       WHERE s.student_id = ?`
    )
    .get(studentId) as unknown as DbStudentRow | undefined;
  return row ? mapDbRowToStudentRecord(row) : null;
}

export function readFullAppState(db: DatabaseSync): AppStoreState {
  ensureOfficialSeedInDb(db);
  const students = listStudents(db);
  const metaRow = db
    .prepare(`SELECT value FROM app_meta WHERE key = 'activeStudentId'`)
    .get() as { value: string } | undefined;
  const activeStudentId =
    metaRow?.value && students.some((s) => s.student_id === metaRow.value)
      ? metaRow.value
      : students[0]?.student_id ?? 'stu-k5-01';

  const attemptRows = db
    .prepare(`SELECT * FROM evaluation_attempts ORDER BY submitted_at DESC`)
    .all() as unknown as {
    id: string;
    student_id: string;
    subject_id: SubjectId;
    submitted_at: string;
    duration_seconds: number;
    answers_json: string;
    score: number;
    correct_count: number;
    partial_count: number;
    wrong_count: number;
    unanswered_count: number;
    total_questions: number;
    details_json: string;
    materi_breakdown_json: string;
    is_remedial: number;
  }[];

  const attempts: EvaluationAttempt[] = attemptRows.map((a) => ({
    id: a.id,
    studentId: a.student_id,
    subjectId: a.subject_id,
    submittedAt: a.submitted_at,
    durationSeconds: a.duration_seconds,
    answers: JSON.parse(a.answers_json),
    score: a.score,
    correctCount: a.correct_count,
    partialCount: a.partial_count,
    wrongCount: a.wrong_count,
    unansweredCount: a.unanswered_count,
    totalQuestions: a.total_questions,
    details: JSON.parse(a.details_json),
    materiBreakdown: JSON.parse(a.materi_breakdown_json),
    isRemedial: Boolean(a.is_remedial),
  }));

  const actRows = db
    .prepare(`SELECT * FROM activities ORDER BY timestamp DESC LIMIT 120`)
    .all() as unknown as {
    id: string;
    student_id: string;
    type: ActivityEntry['type'];
    subject_id: SubjectId;
    title: string;
    detail: string;
    xp_earned: number;
    timestamp: string;
  }[];

  const activities: ActivityEntry[] = actRows.map((a) => ({
    id: a.id,
    studentId: a.student_id,
    type: a.type,
    subjectId: a.subject_id,
    title: a.title,
    detail: a.detail,
    xpEarned: a.xp_earned,
    timestamp: a.timestamp,
  }));

  const qRows = db.prepare(`SELECT data_json FROM custom_questions`).all() as { data_json: string }[];
  const customQuestions: Question[] = qRows.map((r) => JSON.parse(r.data_json));

  const mRows = db
    .prepare(`SELECT subject_id, data_json FROM custom_materials`)
    .all() as { subject_id: SubjectId; data_json: string }[];
  const customMaterials: Partial<Record<SubjectId, Partial<LearningModuleSection>>> = {};
  for (const r of mRows) {
    customMaterials[r.subject_id] = JSON.parse(r.data_json);
  }

  return {
    students,
    activeStudentId,
    attempts,
    activities,
    customQuestions,
    customMaterials,
  };
}

export function syncAppStateToDb(db: DatabaseSync, next: AppStoreState) {
  ensureOfficialSeedInDb(db);
  db.exec('BEGIN');
  try {
    if (next.activeStudentId) {
      db.prepare(
        `INSERT INTO app_meta (key, value) VALUES ('activeStudentId', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`
      ).run(next.activeStudentId);
    }

    const upsertProg = db.prepare(`
      INSERT INTO student_progress (
        student_id, xp, streak_days, last_active_date,
        completed_steps_json, completed_subjects_json, completed_games_json,
        practice_counts_json, reflections_json, unlocked_badges_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(student_id) DO UPDATE SET
        xp = excluded.xp,
        streak_days = excluded.streak_days,
        last_active_date = excluded.last_active_date,
        completed_steps_json = excluded.completed_steps_json,
        completed_subjects_json = excluded.completed_subjects_json,
        completed_games_json = excluded.completed_games_json,
        practice_counts_json = excluded.practice_counts_json,
        reflections_json = excluded.reflections_json,
        unlocked_badges_json = excluded.unlocked_badges_json
    `);

    for (const st of next.students) {
      const exists = db
        .prepare(`SELECT 1 FROM students WHERE student_id = ?`)
        .get(st.student_id || st.id);
      if (exists && st.progress) {
        upsertProg.run(
          st.student_id || st.id,
          st.progress.xp,
          st.progress.streakDays,
          st.progress.lastActiveDate,
          JSON.stringify(st.progress.completedModuleSteps),
          JSON.stringify(st.progress.completedSubjects),
          JSON.stringify(st.progress.completedGames),
          JSON.stringify(st.progress.practiceCounts),
          JSON.stringify(st.progress.reflections),
          JSON.stringify(st.progress.unlockedBadges)
        );
      }
    }

    const upsertAttempt = db.prepare(`
      INSERT OR IGNORE INTO evaluation_attempts (
        id, student_id, subject_id, submitted_at, duration_seconds, answers_json,
        score, correct_count, partial_count, wrong_count, unanswered_count,
        total_questions, details_json, materi_breakdown_json, is_remedial
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const att of next.attempts) {
      const stuOk = db.prepare(`SELECT 1 FROM students WHERE student_id = ?`).get(att.studentId);
      if (stuOk) {
        upsertAttempt.run(
          att.id,
          att.studentId,
          att.subjectId,
          att.submittedAt,
          att.durationSeconds,
          JSON.stringify(att.answers),
          att.score,
          att.correctCount,
          att.partialCount,
          att.wrongCount,
          att.unansweredCount,
          att.totalQuestions,
          JSON.stringify(att.details),
          JSON.stringify(att.materiBreakdown),
          att.isRemedial ? 1 : 0
        );
      }
    }

    const upsertAct = db.prepare(`
      INSERT OR IGNORE INTO activities (id, student_id, type, subject_id, title, detail, xp_earned, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const act of next.activities) {
      const stuOk = db.prepare(`SELECT 1 FROM students WHERE student_id = ?`).get(act.studentId);
      if (stuOk) {
        upsertAct.run(
          act.id,
          act.studentId,
          act.type,
          act.subjectId,
          act.title,
          act.detail,
          act.xpEarned,
          act.timestamp
        );
      }
    }

    db.prepare(`DELETE FROM custom_questions`).run();
    const insQ = db.prepare(
      `INSERT INTO custom_questions (id, subject_id, data_json) VALUES (?, ?, ?)`
    );
    for (const q of next.customQuestions) {
      insQ.run(q.id, q.subjectId, JSON.stringify(q));
    }

    db.prepare(`DELETE FROM custom_materials`).run();
    const insM = db.prepare(
      `INSERT INTO custom_materials (subject_id, data_json) VALUES (?, ?)`
    );
    for (const [sid, val] of Object.entries(next.customMaterials || {})) {
      if (val) insM.run(sid, JSON.stringify(val));
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function listClasses(db: DatabaseSync): ClassRecord[] {
  ensureOfficialSeedInDb(db);
  const rows = db
    .prepare(
      `SELECT c.*, s.name as school_name
       FROM classes c
       JOIN schools s ON c.school_id = s.school_id`
    )
    .all() as unknown as {
    class_id: string;
    school_id: string;
    school_name: string;
    grade: string;
    class_name: string;
    academic_year: string;
    homeroom_teacher: string;
    subjects_json: string;
    created_at: string;
  }[];
  return rows.map((r) => ({
    class_id: r.class_id,
    school_id: r.school_id,
    school_name: r.school_name,
    grade: r.grade,
    class_name: r.class_name,
    academic_year: r.academic_year,
    homeroom_teacher: r.homeroom_teacher,
    subjects: JSON.parse(r.subjects_json),
    created_at: r.created_at,
  }));
}

export function listAssignments(db: DatabaseSync): AssignmentRecord[] {
  ensureOfficialSeedInDb(db);
  const rows = db
    .prepare(`SELECT * FROM assignments ORDER BY created_at DESC`)
    .all() as unknown as {
    assignment_id: string;
    class_id: string;
    subject_id: SubjectId;
    title: string;
    description: string;
    target_type: AssignmentRecord['target_type'];
    target_student_ids_json: string;
    due_date: string;
    assignment_type: AssignmentRecord['assignment_type'];
    created_by: string;
    created_at: string;
  }[];
  return rows.map((r) => ({
    assignment_id: r.assignment_id,
    class_id: r.class_id,
    subject_id: r.subject_id,
    title: r.title,
    description: r.description,
    target_type: r.target_type,
    target_student_ids: JSON.parse(r.target_student_ids_json),
    due_date: r.due_date,
    assignment_type: r.assignment_type,
    created_by: r.created_by,
    created_at: r.created_at,
  }));
}

export function listSubmissions(db: DatabaseSync): AssignmentSubmission[] {
  ensureOfficialSeedInDb(db);
  return db
    .prepare(`SELECT * FROM assignment_submissions ORDER BY submitted_at DESC`)
    .all() as unknown as AssignmentSubmission[];
}

export function listPortfolios(db: DatabaseSync, studentId?: string): PortfolioItem[] {
  ensureOfficialSeedInDb(db);
  if (studentId) {
    return db
      .prepare(`SELECT * FROM portfolios WHERE student_id = ? ORDER BY created_at DESC`)
      .all(studentId) as unknown as PortfolioItem[];
  }
  return db
    .prepare(`SELECT * FROM portfolios ORDER BY created_at DESC`)
    .all() as unknown as PortfolioItem[];
}

export function listAttendance(db: DatabaseSync, date?: string): AttendanceRecord[] {
  ensureOfficialSeedInDb(db);
  if (date) {
    return db
      .prepare(`SELECT * FROM attendance WHERE date = ?`)
      .all(date) as unknown as AttendanceRecord[];
  }
  return db
    .prepare(`SELECT * FROM attendance ORDER BY date DESC`)
    .all() as unknown as AttendanceRecord[];
}

export function listParentLinks(db: DatabaseSync): ParentLinkRecord[] {
  ensureOfficialSeedInDb(db);
  const rows = db
    .prepare(
      `SELECT p.*, s.full_name as student_name
       FROM parents p
       JOIN students s ON p.student_id = s.student_id
       ORDER BY s.student_number ASC`
    )
    .all() as unknown as {
    parent_id: string;
    student_id: string;
    student_name: string;
    guardian_name: string;
    relationship: string;
    phone: string | null;
    verification_code: string;
    verified: number;
  }[];
  return rows.map((r) => ({
    ...r,
    verified: Boolean(r.verified),
  }));
}

export function listAuditLogs(db: DatabaseSync, limit = 100): AuditLogEntry[] {
  ensureOfficialSeedInDb(db);
  return db
    .prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?`)
    .all(limit) as unknown as AuditLogEntry[];
}

export interface StudentUpsertInput {
  full_name: string;
  nis?: string | null;
  nisn?: string | null;
  student_number?: number | null;
  class_id?: string | null;
  gender?: GenderCode | null;
  birth_place?: string | null;
  birth_date?: string | null;
  religion?: string | null;
  nik?: string | null;
  address?: string | null;
  profile_photo?: string | null;
  enrollment_status?: 'ACTIVE' | 'ARCHIVED' | 'TRANSFERRED';
  academic_year?: string;
  avatarId?: StudentRecord['avatarId'];
  data_source?: string;
}

export function createStudentInDb(
  db: DatabaseSync,
  input: StudentUpsertInput,
  actor: { role: string; name: string }
): StudentRecord {
  ensureOfficialSeedInDb(db);
  const now = new Date().toISOString();
  const studentId = `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const maxNumRow = db
    .prepare(`SELECT COALESCE(MAX(student_number), 0) as max_num FROM students`)
    .get() as { max_num: number };
  const nextNumber = input.student_number ?? maxNumRow.max_num + 1;

  const existing = listStudents(db, { includeArchived: true });
  const isDup = existing.some(
    (s) =>
      (input.nis && s.nis && s.nis === input.nis.trim()) ||
      (input.nisn && s.nisn && s.nisn === input.nisn.trim())
  );
  const ver = computeStudentVerification({
    full_name: input.full_name,
    nis: input.nis ?? null,
    nisn: input.nisn ?? null,
    gender: input.gender ?? null,
    birth_place: input.birth_place ?? null,
    birth_date: input.birth_date ?? null,
    religion: input.religion ?? null,
    isDuplicate: isDup,
  });

  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO students (
        student_id, school_id, class_id, student_number, nis, nisn, full_name,
        gender, birth_place, birth_date, religion, nik, address, parent_id,
        profile_photo, enrollment_status, academic_year, created_at, updated_at,
        verification_status, data_source, data_version, avatar_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      studentId,
      SCHOOL_SEED.school_id,
      input.class_id === undefined ? CLASS_V_SEED.class_id : input.class_id,
      nextNumber,
      input.nis?.trim() || null,
      input.nisn?.trim() || null,
      input.full_name.trim(),
      input.gender ?? null,
      input.birth_place?.trim() || null,
      input.birth_date?.trim() || null,
      input.religion?.trim() || null,
      input.nik?.trim() || null,
      input.address?.trim() || null,
      null,
      input.profile_photo ?? null,
      input.enrollment_status ?? 'ACTIVE',
      input.academic_year?.trim() || '2026/2027',
      now,
      now,
      ver.verification_status,
      input.data_source || 'Input Manual Guru',
      1,
      input.avatarId || (input.gender === 'P' ? 'sari' : 'bima')
    );

    const prog = createEmptyStudentProgress();
    db.prepare(`
      INSERT INTO student_progress (
        student_id, xp, streak_days, last_active_date,
        completed_steps_json, completed_subjects_json, completed_games_json,
        practice_counts_json, reflections_json, unlocked_badges_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      studentId,
      prog.xp,
      prog.streakDays,
      prog.lastActiveDate,
      JSON.stringify(prog.completedModuleSteps),
      JSON.stringify(prog.completedSubjects),
      JSON.stringify(prog.completedGames),
      JSON.stringify(prog.practiceCounts),
      JSON.stringify(prog.reflections),
      JSON.stringify(prog.unlockedBadges)
    );

    const codeSuffix = String(nextNumber).padStart(2, '0');
    const code = `PJH-K5-${codeSuffix}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
    db.prepare(`
      INSERT INTO parents (parent_id, student_id, guardian_name, relationship, phone, verification_code, verified, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    `).run(
      `par-${studentId}`,
      studentId,
      `Wali Murid ${input.full_name.trim().split(' ')[0]}`,
      'Orang Tua/Wali',
      null,
      code,
      now
    );

    // Seed default V2.1 enrollments & learning profile for newly created student
    const insEnroll = db.prepare(`
      INSERT OR IGNORE INTO student_subject_enrollments (
        enrollment_id, student_id, subject_id, enrolled, source, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const sid of SUBJECT_ORDER) {
      const enrolled = getDefaultSubjectEnrollment(input.religion ?? null, sid);
      insEnroll.run(
        `enr-${studentId}-${sid}`,
        studentId,
        sid,
        enrolled ? 1 : 0,
        sid === 'pai' || sid === 'pak' ? 'official_religion' : 'curriculum_default',
        now
      );
    }

    db.prepare(`
      INSERT OR IGNORE INTO student_learning_profiles (
        student_id, interests_json, learning_preferences_json, diagnostic_notes,
        competency_progress, support_needs, learning_target, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      studentId,
      JSON.stringify(['Eksplorasi Materi', 'Permainan Edukatif']),
      JSON.stringify(['Visual & Simulasi Interaktif']),
      '',
      'Baru bergabung di Kelas V.',
      'Pemetaan awal capaian ASAS.',
      'Mencapai ketuntasan KKM 75 pada seluruh mata pelajaran.',
      now
    );

    writeAuditLog(
      db,
      actor.role,
      actor.name,
      'CREATE_STUDENT',
      'students',
      studentId,
      `Menambahkan siswa ${input.full_name.trim()}`
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getStudentById(db, studentId)!;
}

export function updateStudentInDb(
  db: DatabaseSync,
  studentId: string,
  patch: Partial<StudentUpsertInput> & { verifyNow?: boolean },
  actor: { role: string; name: string }
): StudentRecord | null {
  ensureOfficialSeedInDb(db);
  const currentRow = db
    .prepare(`SELECT * FROM students WHERE student_id = ?`)
    .get(studentId) as unknown as DbStudentRow | undefined;
  if (!currentRow) return null;

  const nextFullName = patch.full_name !== undefined ? patch.full_name.trim() : currentRow.full_name;
  const nextNis = patch.nis !== undefined ? patch.nis?.trim() || null : currentRow.nis;
  const nextNisn = patch.nisn !== undefined ? patch.nisn?.trim() || null : currentRow.nisn;
  const nextGender = patch.gender !== undefined ? patch.gender : currentRow.gender;
  const nextBirthPlace =
    patch.birth_place !== undefined ? patch.birth_place?.trim() || null : currentRow.birth_place;
  const nextBirthDate =
    patch.birth_date !== undefined ? patch.birth_date?.trim() || null : currentRow.birth_date;
  const nextReligion =
    patch.religion !== undefined ? patch.religion?.trim() || null : currentRow.religion;
  const nextNik = patch.nik !== undefined ? patch.nik?.trim() || null : currentRow.nik;
  const nextAddress =
    patch.address !== undefined ? patch.address?.trim() || null : currentRow.address;
  const nextClassId = patch.class_id !== undefined ? patch.class_id : currentRow.class_id;
  const nextStatus =
    patch.enrollment_status !== undefined
      ? patch.enrollment_status
      : currentRow.enrollment_status;
  const nextYear =
    patch.academic_year !== undefined ? patch.academic_year.trim() : currentRow.academic_year;
  const nextAvatar = patch.avatarId !== undefined ? patch.avatarId : currentRow.avatar_id;
  const nextNumber =
    patch.student_number !== undefined ? patch.student_number : currentRow.student_number;
  const nextPhoto =
    patch.profile_photo !== undefined ? patch.profile_photo : currentRow.profile_photo;

  const ver = computeStudentVerification({
    full_name: nextFullName,
    nis: nextNis,
    nisn: nextNisn,
    gender: nextGender,
    birth_place: nextBirthPlace,
    birth_date: nextBirthDate,
    religion: nextReligion,
  });

  const nextVerificationStatus =
    patch.verifyNow && ver.missing_fields.length === 0 ? 'VERIFIED' : ver.verification_status;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE students SET
      class_id = ?,
      student_number = ?,
      nis = ?,
      nisn = ?,
      full_name = ?,
      gender = ?,
      birth_place = ?,
      birth_date = ?,
      religion = ?,
      nik = ?,
      address = ?,
      profile_photo = ?,
      enrollment_status = ?,
      academic_year = ?,
      avatar_id = ?,
      verification_status = ?,
      updated_at = ?,
      data_version = data_version + 1
    WHERE student_id = ?
  `).run(
    nextClassId,
    nextNumber,
    nextNis,
    nextNisn,
    nextFullName,
    nextGender,
    nextBirthPlace,
    nextBirthDate,
    nextReligion,
    nextNik,
    nextAddress,
    nextPhoto,
    nextStatus,
    nextYear,
    nextAvatar,
    nextVerificationStatus,
    now,
    studentId
  );

  // If religion changed, resync PAI/PAK enrollment unless manually overridden by teacher
  if (patch.religion !== undefined) {
    for (const relSid of ['pai', 'pak'] as SubjectId[]) {
      const existingEnr = db
        .prepare(
          `SELECT enrollment_id, source FROM student_subject_enrollments WHERE student_id = ? AND subject_id = ?`
        )
        .get(studentId, relSid) as { enrollment_id: string; source: string } | undefined;
      const shouldEnroll = getDefaultSubjectEnrollment(nextReligion, relSid) ? 1 : 0;
      if (!existingEnr) {
        db.prepare(`
          INSERT INTO student_subject_enrollments (enrollment_id, student_id, subject_id, enrolled, source, updated_at)
          VALUES (?, ?, ?, ?, 'official_religion', ?)
        `).run(`enr-${studentId}-${relSid}`, studentId, relSid, shouldEnroll, now);
      } else if (existingEnr.source !== 'teacher_override') {
        db.prepare(
          `UPDATE student_subject_enrollments SET enrolled = ?, updated_at = ? WHERE enrollment_id = ?`
        ).run(shouldEnroll, now, existingEnr.enrollment_id);
      }
    }
  }

  writeAuditLog(
    db,
    actor.role,
    actor.name,
    patch.verifyNow ? 'VERIFY_STUDENT' : 'UPDATE_STUDENT',
    'students',
    studentId,
    `Memperbarui data ${nextFullName} (status: ${nextVerificationStatus})`
  );

  return getStudentById(db, studentId);
}

export function deleteOrArchiveStudentInDb(
  db: DatabaseSync,
  studentId: string,
  mode: 'archive' | 'delete',
  actor: { role: string; name: string }
): { ok: boolean; mode: 'archive' | 'delete' } {
  ensureOfficialSeedInDb(db);
  const existing = getStudentById(db, studentId);
  if (!existing) return { ok: false, mode };

  const activeCount = (
    db
      .prepare(`SELECT COUNT(*) as cnt FROM students WHERE enrollment_status = 'ACTIVE'`)
      .get() as { cnt: number }
  ).cnt;
  if (activeCount <= 1 && existing.enrollment_status === 'ACTIVE') {
    throw new Error('Minimal harus ada 1 siswa aktif di kelas.');
  }

  if (mode === 'archive') {
    db.prepare(`UPDATE students SET enrollment_status = 'ARCHIVED', updated_at = ? WHERE student_id = ?`).run(
      new Date().toISOString(),
      studentId
    );
    writeAuditLog(
      db,
      actor.role,
      actor.name,
      'ARCHIVE_STUDENT',
      'students',
      studentId,
      `Mengarsipkan siswa ${existing.full_name}`
    );
    return { ok: true, mode: 'archive' };
  }

  db.prepare(`DELETE FROM students WHERE student_id = ?`).run(studentId);
  writeAuditLog(
    db,
    actor.role,
    actor.name,
    'DELETE_STUDENT',
    'students',
    studentId,
    `Menghapus permanen siswa ${existing.full_name}`
  );
  return { ok: true, mode: 'delete' };
}

export function getStudentSensitiveNik(
  db: DatabaseSync,
  studentId: string,
  actor: { role: string; name: string }
): { student_id: string; full_name: string; nik: string | null } | null {
  ensureOfficialSeedInDb(db);
  const row = db
    .prepare(`SELECT student_id, full_name, nik FROM students WHERE student_id = ?`)
    .get(studentId) as { student_id: string; full_name: string; nik: string | null } | undefined;
  if (!row) return null;

  writeAuditLog(
    db,
    actor.role,
    actor.name,
    'VIEW_SENSITIVE_NIK',
    'students',
    studentId,
    `Akses diaudit ke NIK siswa ${row.full_name}`
  );
  return row;
}

export function getVerificationSummaryInDb(db: DatabaseSync) {
  const all = listStudents(db, { includeArchived: true });
  const active = all.filter((s) => s.enrollment_status === 'ACTIVE');
  const verified = active.filter((s) => s.verification_status === 'VERIFIED');
  const needsVerification = active.filter(
    (s) => s.verification_status !== 'VERIFIED'
  );
  const missingNis = active.filter((s) => !s.nis);
  const missingNisn = active.filter((s) => !s.nisn);
  const missingBirth = active.filter((s) => !s.birth_place || !s.birth_date);
  const missingAddress = active.filter((s) => !s.address);

  return {
    totalStudents: active.length,
    archivedCount: all.length - active.length,
    verifiedCount: verified.length,
    needsVerificationCount: needsVerification.length,
    missingNisCount: missingNis.length,
    missingNisnCount: missingNisn.length,
    missingBirthCount: missingBirth.length,
    missingAddressCount: missingAddress.length,
    flaggedStudents: needsVerification.map((s) => ({
      student_id: s.student_id,
      student_number: s.student_number,
      full_name: s.full_name,
      nis: s.nis,
      nisn: s.nisn,
      verification_status: s.verification_status,
      missing_fields: s.missing_fields,
    })),
  };
}

export function resetOfficialSeedInDb(
  db: DatabaseSync,
  actor: { role: string; name: string }
) {
  const now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    db.exec(`
      DELETE FROM ai_recommendations;
      DELETE FROM ai_interactions;
      DELETE FROM calendars;
      DELETE FROM schedules;
      DELETE FROM homeroom_notes;
      DELETE FROM reflections;
      DELETE FROM enrichment_plans;
      DELETE FROM remedial_plans;
      DELETE FROM group_projects;
      DELETE FROM student_group_members;
      DELETE FROM student_groups;
      DELETE FROM student_learning_profiles;
      DELETE FROM student_subject_enrollments;
      DELETE FROM subject_curriculum;
      DELETE FROM assignment_submissions;
      DELETE FROM assignments;
      DELETE FROM portfolios;
      DELETE FROM attendance;
      DELETE FROM evaluation_attempts;
      DELETE FROM activities;
      DELETE FROM parents;
      DELETE FROM student_progress;
      DELETE FROM students;
      DELETE FROM classes;
      DELETE FROM schools;
    `);
    db.prepare(
      `INSERT INTO schools (school_id, name, npsn, district, regency, province)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      SCHOOL_SEED.school_id,
      SCHOOL_SEED.name,
      SCHOOL_SEED.npsn,
      SCHOOL_SEED.district,
      SCHOOL_SEED.regency,
      SCHOOL_SEED.province
    );
    db.prepare(
      `INSERT INTO classes (class_id, school_id, grade, class_name, academic_year, homeroom_teacher, subjects_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      CLASS_V_SEED.class_id,
      CLASS_V_SEED.school_id,
      CLASS_V_SEED.grade,
      CLASS_V_SEED.class_name,
      CLASS_V_SEED.academic_year,
      CLASS_V_SEED.homeroom_teacher,
      JSON.stringify(SUBJECT_ORDER),
      now
    );
    insertOfficial25Students(db, now);
    seedV21Data(db, now);
    writeAuditLog(
      db,
      actor.role,
      actor.name,
      'RESET_OFFICIAL_SEED',
      'students',
      CLASS_V_SEED.class_id,
      'Mengembalikan data resmi 25 siswa Kelas V SD Negeri 1 Pujiharjo'
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// --- V2.1 CRUD HELPERS ---

export function listSubjectCurriculums(db: DatabaseSync): SubjectCurriculum[] {
  ensureOfficialSeedInDb(db);
  const rows = db.prepare(`SELECT * FROM subject_curriculum`).all() as unknown as {
    subject_id: SubjectId;
    cp: string;
    tp_json: string;
    atp_json: string;
    modul_ajar: string;
    buku_siswa: string;
    buku_guru: string;
    kktp: string;
    teacher_name: string;
    is_religion_specific: number;
    religion_target: string | null;
    schedule_summary: string;
    updated_at: string;
  }[];
  const byId = new Map(
    rows.map((r) => [
      r.subject_id,
      {
        subject_id: r.subject_id,
        cp: r.cp,
        tp: JSON.parse(r.tp_json),
        atp: JSON.parse(r.atp_json),
        modul_ajar: r.modul_ajar,
        buku_siswa: r.buku_siswa,
        buku_guru: r.buku_guru,
        kktp: r.kktp,
        teacher_name: r.teacher_name,
        is_religion_specific: Boolean(r.is_religion_specific),
        religion_target: r.religion_target,
        schedule_summary: r.schedule_summary,
        updated_at: r.updated_at,
      } satisfies SubjectCurriculum,
    ])
  );
  return SUBJECT_ORDER.map((sid) => byId.get(sid) || SUBJECT_CURRICULUM_DEFAULTS[sid]);
}

export function upsertSubjectCurriculum(
  db: DatabaseSync,
  subjectId: SubjectId,
  patch: Partial<SubjectCurriculum>,
  actor: { role: string; name: string }
): SubjectCurriculum {
  ensureOfficialSeedInDb(db);
  const current =
    listSubjectCurriculums(db).find((c) => c.subject_id === subjectId) ||
    SUBJECT_CURRICULUM_DEFAULTS[subjectId];
  const now = new Date().toISOString();
  const next: SubjectCurriculum = {
    ...current,
    ...patch,
    subject_id: subjectId,
    updated_at: now,
  };
  db.prepare(`
    INSERT INTO subject_curriculum (
      subject_id, cp, tp_json, atp_json, modul_ajar, buku_siswa, buku_guru,
      kktp, teacher_name, is_religion_specific, religion_target, schedule_summary, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(subject_id) DO UPDATE SET
      cp = excluded.cp,
      tp_json = excluded.tp_json,
      atp_json = excluded.atp_json,
      modul_ajar = excluded.modul_ajar,
      buku_siswa = excluded.buku_siswa,
      buku_guru = excluded.buku_guru,
      kktp = excluded.kktp,
      teacher_name = excluded.teacher_name,
      is_religion_specific = excluded.is_religion_specific,
      religion_target = excluded.religion_target,
      schedule_summary = excluded.schedule_summary,
      updated_at = excluded.updated_at
  `).run(
    next.subject_id,
    next.cp,
    JSON.stringify(next.tp),
    JSON.stringify(next.atp),
    next.modul_ajar,
    next.buku_siswa,
    next.buku_guru,
    next.kktp,
    next.teacher_name,
    next.is_religion_specific ? 1 : 0,
    next.religion_target,
    next.schedule_summary,
    next.updated_at
  );
  writeAuditLog(
    db,
    actor.role,
    actor.name,
    'UPDATE_SUBJECT_CURRICULUM',
    'subject_curriculum',
    subjectId,
    `Memperbarui kurikulum ${SUBJECT_MAP[subjectId]?.name || subjectId}`
  );
  return next;
}

export function listSubjectEnrollments(
  db: DatabaseSync,
  filters?: { studentId?: string; subjectId?: SubjectId }
): StudentSubjectEnrollment[] {
  ensureOfficialSeedInDb(db);
  let sql = `SELECT * FROM student_subject_enrollments`;
  const conds: string[] = [];
  const params: string[] = [];
  if (filters?.studentId) {
    conds.push(`student_id = ?`);
    params.push(filters.studentId);
  }
  if (filters?.subjectId) {
    conds.push(`subject_id = ?`);
    params.push(filters.subjectId);
  }
  if (conds.length > 0) sql += ` WHERE ${conds.join(' AND ')}`;
  const rows = db.prepare(sql).all(...params) as unknown as {
    enrollment_id: string;
    student_id: string;
    subject_id: SubjectId;
    enrolled: number;
    source: StudentSubjectEnrollment['source'];
    updated_at: string;
  }[];
  return rows.map((r) => ({ ...r, enrolled: Boolean(r.enrolled) }));
}

export function updateStudentEnrollment(
  db: DatabaseSync,
  studentId: string,
  subjectId: SubjectId,
  enrolled: boolean,
  actor: { role: string; name: string }
): StudentSubjectEnrollment {
  ensureOfficialSeedInDb(db);
  const now = new Date().toISOString();
  const id = `enr-${studentId}-${subjectId}`;
  db.prepare(`
    INSERT INTO student_subject_enrollments (enrollment_id, student_id, subject_id, enrolled, source, updated_at)
    VALUES (?, ?, ?, ?, 'teacher_override', ?)
    ON CONFLICT(student_id, subject_id) DO UPDATE SET
      enrolled = excluded.enrolled,
      source = 'teacher_override',
      updated_at = excluded.updated_at
  `).run(id, studentId, subjectId, enrolled ? 1 : 0, now);
  writeAuditLog(
    db,
    actor.role,
    actor.name,
    'UPDATE_ENROLLMENT',
    'student_subject_enrollments',
    id,
    `Mengubah keikutsertaan ${subjectId} untuk ${studentId}: ${enrolled ? 'Terdaftar' : 'Dikecualikan'}`
  );
  return {
    enrollment_id: id,
    student_id: studentId,
    subject_id: subjectId,
    enrolled,
    source: 'teacher_override',
    updated_at: now,
  };
}

export function getLearningProfile(
  db: DatabaseSync,
  studentId: string
): StudentLearningProfile | null {
  ensureOfficialSeedInDb(db);
  const row = db
    .prepare(`SELECT * FROM student_learning_profiles WHERE student_id = ?`)
    .get(studentId) as
    | {
        student_id: string;
        interests_json: string;
        learning_preferences_json: string;
        diagnostic_notes: string;
        competency_progress: string;
        support_needs: string;
        learning_target: string;
        updated_at: string;
      }
    | undefined;
  if (!row) return null;
  return {
    student_id: row.student_id,
    interests: JSON.parse(row.interests_json),
    learning_preferences: JSON.parse(row.learning_preferences_json),
    diagnostic_notes: row.diagnostic_notes,
    competency_progress: row.competency_progress,
    support_needs: row.support_needs,
    learning_target: row.learning_target,
    updated_at: row.updated_at,
  };
}

export function listLearningProfiles(db: DatabaseSync): StudentLearningProfile[] {
  ensureOfficialSeedInDb(db);
  const rows = db
    .prepare(`SELECT * FROM student_learning_profiles`)
    .all() as unknown as {
    student_id: string;
    interests_json: string;
    learning_preferences_json: string;
    diagnostic_notes: string;
    competency_progress: string;
    support_needs: string;
    learning_target: string;
    updated_at: string;
  }[];
  return rows.map((row) => ({
    student_id: row.student_id,
    interests: JSON.parse(row.interests_json),
    learning_preferences: JSON.parse(row.learning_preferences_json),
    diagnostic_notes: row.diagnostic_notes,
    competency_progress: row.competency_progress,
    support_needs: row.support_needs,
    learning_target: row.learning_target,
    updated_at: row.updated_at,
  }));
}

export function upsertLearningProfile(
  db: DatabaseSync,
  studentId: string,
  patch: Partial<StudentLearningProfile>,
  actor: { role: string; name: string }
): StudentLearningProfile {
  ensureOfficialSeedInDb(db);
  const current = getLearningProfile(db, studentId);
  const now = new Date().toISOString();
  const next: StudentLearningProfile = {
    student_id: studentId,
    interests: patch.interests ?? current?.interests ?? [],
    learning_preferences: patch.learning_preferences ?? current?.learning_preferences ?? [],
    diagnostic_notes: patch.diagnostic_notes ?? current?.diagnostic_notes ?? '',
    competency_progress: patch.competency_progress ?? current?.competency_progress ?? '',
    support_needs: patch.support_needs ?? current?.support_needs ?? '',
    learning_target: patch.learning_target ?? current?.learning_target ?? '',
    updated_at: now,
  };
  db.prepare(`
    INSERT INTO student_learning_profiles (
      student_id, interests_json, learning_preferences_json, diagnostic_notes,
      competency_progress, support_needs, learning_target, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(student_id) DO UPDATE SET
      interests_json = excluded.interests_json,
      learning_preferences_json = excluded.learning_preferences_json,
      diagnostic_notes = excluded.diagnostic_notes,
      competency_progress = excluded.competency_progress,
      support_needs = excluded.support_needs,
      learning_target = excluded.learning_target,
      updated_at = excluded.updated_at
  `).run(
    next.student_id,
    JSON.stringify(next.interests),
    JSON.stringify(next.learning_preferences),
    next.diagnostic_notes,
    next.competency_progress,
    next.support_needs,
    next.learning_target,
    next.updated_at
  );
  writeAuditLog(
    db,
    actor.role,
    actor.name,
    'UPDATE_LEARNING_PROFILE',
    'student_learning_profiles',
    studentId,
    `Memperbarui profil belajar non-diagnostik siswa ${studentId}`
  );
  return next;
}

export function updateStudentPhotoInDb(
  db: DatabaseSync,
  studentId: string,
  photoDataUrl: string | null,
  actor: { role: string; name: string }
): StudentRecord | null {
  return updateStudentInDb(
    db,
    studentId,
    { profile_photo: photoDataUrl },
    actor
  );
}

export function listGroups(db: DatabaseSync): StudentGroup[] {
  ensureOfficialSeedInDb(db);
  const groupRows = db
    .prepare(`SELECT * FROM student_groups ORDER BY created_at DESC`)
    .all() as unknown as {
    group_id: string;
    class_id: string;
    subject_id: SubjectId | null;
    name: string;
    mode: GroupingMode;
    rationale: string;
    suggested_activity: string;
    approved: number;
    created_by: string;
    created_at: string;
  }[];

  const memberRows = db
    .prepare(
      `SELECT m.*, s.full_name as student_name
       FROM student_group_members m
       JOIN students s ON m.student_id = s.student_id
       ORDER BY s.student_number ASC`
    )
    .all() as unknown as StudentGroupMember[];

  const projectRows = db
    .prepare(`SELECT * FROM group_projects ORDER BY updated_at DESC`)
    .all() as unknown as GroupProject[];

  return groupRows.map((g) => ({
    ...g,
    approved: Boolean(g.approved),
    members: memberRows.filter((m) => m.group_id === g.group_id),
    projects: projectRows.filter((p) => p.group_id === g.group_id),
  }));
}

export function createGroupsInDb(
  db: DatabaseSync,
  groups: {
    subject_id: SubjectId | null;
    name: string;
    mode: GroupingMode;
    rationale: string;
    suggested_activity: string;
    approved?: boolean;
    members: { student_id: string; role_in_group: string }[];
  }[],
  actor: { role: string; name: string }
): StudentGroup[] {
  ensureOfficialSeedInDb(db);
  const now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    const insG = db.prepare(`
      INSERT INTO student_groups (
        group_id, class_id, subject_id, name, mode, rationale, suggested_activity, approved, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insM = db.prepare(`
      INSERT OR IGNORE INTO student_group_members (member_id, group_id, student_id, role_in_group, joined_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    groups.forEach((g, idx) => {
      const groupId = `grp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
      insG.run(
        groupId,
        CLASS_V_SEED.class_id,
        g.subject_id ?? null,
        g.name,
        g.mode,
        g.rationale,
        g.suggested_activity,
        g.approved ? 1 : 0,
        actor.name,
        now
      );
      g.members.forEach((m) => {
        insM.run(`gm-${groupId}-${m.student_id}`, groupId, m.student_id, m.role_in_group, now);
      });
    });
    writeAuditLog(
      db,
      actor.role,
      actor.name,
      'CREATE_GROUPS',
      'student_groups',
      CLASS_V_SEED.class_id,
      `Menyimpan ${groups.length} kelompok belajar`
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return listGroups(db);
}

export function updateGroupInDb(
  db: DatabaseSync,
  groupId: string,
  patch: {
    name?: string;
    rationale?: string;
    suggested_activity?: string;
    approved?: boolean;
    members?: { student_id: string; role_in_group: string }[];
  },
  actor: { role: string; name: string }
): StudentGroup[] {
  ensureOfficialSeedInDb(db);
  const now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    if (
      patch.name !== undefined ||
      patch.rationale !== undefined ||
      patch.suggested_activity !== undefined ||
      patch.approved !== undefined
    ) {
      db.prepare(`
        UPDATE student_groups SET
          name = COALESCE(?, name),
          rationale = COALESCE(?, rationale),
          suggested_activity = COALESCE(?, suggested_activity),
          approved = COALESCE(?, approved)
        WHERE group_id = ?
      `).run(
        patch.name ?? null,
        patch.rationale ?? null,
        patch.suggested_activity ?? null,
        patch.approved === undefined ? null : patch.approved ? 1 : 0,
        groupId
      );
    }
    if (Array.isArray(patch.members)) {
      db.prepare(`DELETE FROM student_group_members WHERE group_id = ?`).run(groupId);
      const insM = db.prepare(`
        INSERT OR IGNORE INTO student_group_members (member_id, group_id, student_id, role_in_group, joined_at)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const m of patch.members) {
        insM.run(`gm-${groupId}-${m.student_id}`, groupId, m.student_id, m.role_in_group, now);
      }
    }
    writeAuditLog(
      db,
      actor.role,
      actor.name,
      'UPDATE_GROUP',
      'student_groups',
      groupId,
      `Memperbarui kelompok ${groupId}`
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return listGroups(db);
}

export function deleteGroupInDb(
  db: DatabaseSync,
  groupId: string,
  actor: { role: string; name: string }
): StudentGroup[] {
  db.prepare(`DELETE FROM student_groups WHERE group_id = ?`).run(groupId);
  writeAuditLog(
    db,
    actor.role,
    actor.name,
    'DELETE_GROUP',
    'student_groups',
    groupId,
    `Menghapus kelompok ${groupId}`
  );
  return listGroups(db);
}

export function upsertGroupProject(
  db: DatabaseSync,
  project: Omit<GroupProject, 'project_id' | 'updated_at'> & { project_id?: string },
  actor: { role: string; name: string }
): StudentGroup[] {
  const now = new Date().toISOString();
  const id = project.project_id || `proj-${Date.now()}`;
  db.prepare(`
    INSERT INTO group_projects (project_id, group_id, title, description, status, progress_percent, due_date, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(project_id) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      status = excluded.status,
      progress_percent = excluded.progress_percent,
      due_date = excluded.due_date,
      updated_at = excluded.updated_at
  `).run(
    id,
    project.group_id,
    project.title,
    project.description,
    project.status,
    project.progress_percent,
    project.due_date,
    now
  );
  writeAuditLog(
    db,
    actor.role,
    actor.name,
    'UPSERT_GROUP_PROJECT',
    'group_projects',
    id,
    `Memperbarui proyek kelompok ${project.title}`
  );
  return listGroups(db);
}

export function listRemedialPlans(db: DatabaseSync, studentId?: string): RemedialPlan[] {
  ensureOfficialSeedInDb(db);
  if (studentId) {
    return db
      .prepare(`SELECT * FROM remedial_plans WHERE student_id = ? ORDER BY updated_at DESC`)
      .all(studentId) as unknown as RemedialPlan[];
  }
  return db
    .prepare(`SELECT * FROM remedial_plans ORDER BY updated_at DESC`)
    .all() as unknown as RemedialPlan[];
}

export function upsertRemedialPlan(
  db: DatabaseSync,
  plan: Omit<RemedialPlan, 'plan_id' | 'updated_at' | 'created_by'> & { plan_id?: string },
  actor: { role: string; name: string }
): RemedialPlan[] {
  const now = new Date().toISOString();
  const id = plan.plan_id || `rem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  db.prepare(`
    INSERT INTO remedial_plans (
      plan_id, student_id, subject_id, weak_materi, current_score, target_score,
      strategy, status, follow_up_score, created_by, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(plan_id) DO UPDATE SET
      weak_materi = excluded.weak_materi,
      current_score = excluded.current_score,
      target_score = excluded.target_score,
      strategy = excluded.strategy,
      status = excluded.status,
      follow_up_score = excluded.follow_up_score,
      updated_at = excluded.updated_at
  `).run(
    id,
    plan.student_id,
    plan.subject_id,
    plan.weak_materi,
    plan.current_score,
    plan.target_score ?? 75,
    plan.strategy,
    plan.status,
    plan.follow_up_score ?? null,
    actor.name,
    now
  );
  writeAuditLog(
    db,
    actor.role,
    actor.name,
    'UPSERT_REMEDIAL_PLAN',
    'remedial_plans',
    id,
    `Memperbarui program remedial ${plan.subject_id} untuk ${plan.student_id}`
  );
  return listRemedialPlans(db);
}

export function deleteRemedialPlan(db: DatabaseSync, planId: string): RemedialPlan[] {
  db.prepare(`DELETE FROM remedial_plans WHERE plan_id = ?`).run(planId);
  return listRemedialPlans(db);
}

export function listEnrichmentPlans(db: DatabaseSync, studentId?: string): EnrichmentPlan[] {
  ensureOfficialSeedInDb(db);
  if (studentId) {
    return db
      .prepare(`SELECT * FROM enrichment_plans WHERE student_id = ? ORDER BY updated_at DESC`)
      .all(studentId) as unknown as EnrichmentPlan[];
  }
  return db
    .prepare(`SELECT * FROM enrichment_plans ORDER BY updated_at DESC`)
    .all() as unknown as EnrichmentPlan[];
}

export function upsertEnrichmentPlan(
  db: DatabaseSync,
  plan: Omit<EnrichmentPlan, 'plan_id' | 'updated_at' | 'created_by'> & { plan_id?: string },
  actor: { role: string; name: string }
): EnrichmentPlan[] {
  const now = new Date().toISOString();
  const id = plan.plan_id || `enr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  db.prepare(`
    INSERT INTO enrichment_plans (
      plan_id, student_id, subject_id, challenge_topic, current_score,
      activity_description, status, created_by, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(plan_id) DO UPDATE SET
      challenge_topic = excluded.challenge_topic,
      current_score = excluded.current_score,
      activity_description = excluded.activity_description,
      status = excluded.status,
      updated_at = excluded.updated_at
  `).run(
    id,
    plan.student_id,
    plan.subject_id,
    plan.challenge_topic,
    plan.current_score,
    plan.activity_description,
    plan.status,
    actor.name,
    now
  );
  writeAuditLog(
    db,
    actor.role,
    actor.name,
    'UPSERT_ENRICHMENT_PLAN',
    'enrichment_plans',
    id,
    `Memperbarui program pengayaan ${plan.subject_id} untuk ${plan.student_id}`
  );
  return listEnrichmentPlans(db);
}

export function deleteEnrichmentPlan(db: DatabaseSync, planId: string): EnrichmentPlan[] {
  db.prepare(`DELETE FROM enrichment_plans WHERE plan_id = ?`).run(planId);
  return listEnrichmentPlans(db);
}

export function listReflections(
  db: DatabaseSync,
  filters?: { studentId?: string; subjectId?: SubjectId }
): ReflectionRecord[] {
  ensureOfficialSeedInDb(db);
  let sql = `SELECT * FROM reflections`;
  const conds: string[] = [];
  const params: string[] = [];
  if (filters?.studentId) {
    conds.push(`student_id = ?`);
    params.push(filters.studentId);
  }
  if (filters?.subjectId) {
    conds.push(`subject_id = ?`);
    params.push(filters.subjectId);
  }
  if (conds.length > 0) sql += ` WHERE ${conds.join(' AND ')}`;
  sql += ` ORDER BY created_at DESC`;
  return db.prepare(sql).all(...params) as unknown as ReflectionRecord[];
}

export function createReflection(
  db: DatabaseSync,
  entry: Omit<ReflectionRecord, 'reflection_id' | 'created_at'>
): ReflectionRecord[] {
  const now = new Date().toISOString();
  const id = `ref-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  db.prepare(`
    INSERT INTO reflections (
      reflection_id, author_role, student_id, subject_id, q_learned, q_understood,
      q_confused, q_feeling, q_favorite, q_next_goal, teacher_note, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    entry.author_role,
    entry.student_id ?? null,
    entry.subject_id ?? null,
    entry.q_learned || '',
    entry.q_understood || '',
    entry.q_confused || '',
    entry.q_feeling || '',
    entry.q_favorite || '',
    entry.q_next_goal || '',
    entry.teacher_note || '',
    now
  );
  return listReflections(db);
}

export function deleteReflection(db: DatabaseSync, reflectionId: string): ReflectionRecord[] {
  db.prepare(`DELETE FROM reflections WHERE reflection_id = ?`).run(reflectionId);
  return listReflections(db);
}

export function listHomeroomNotes(
  db: DatabaseSync,
  options?: { studentId?: string; viewerRole?: string }
): HomeroomNote[] {
  ensureOfficialSeedInDb(db);
  const role = options?.viewerRole || 'student';
  const conds: string[] = [];
  const params: string[] = [];
  if (options?.studentId) {
    conds.push(`student_id = ?`);
    params.push(options.studentId);
  }
  if (role === 'student') {
    conds.push(`visibility = 'student_visible'`);
  } else if (role === 'parent') {
    conds.push(`visibility IN ('parent_visible', 'student_visible')`);
  }
  const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
  return db
    .prepare(`SELECT * FROM homeroom_notes ${where} ORDER BY updated_at DESC`)
    .all(...params) as unknown as HomeroomNote[];
}

export function upsertHomeroomNote(
  db: DatabaseSync,
  note: {
    note_id?: string;
    student_id: string;
    category: HomeroomNote['category'];
    visibility: HomeroomVisibility;
    content: string;
    follow_up: string;
  },
  actor: { role: string; name: string }
): HomeroomNote[] {
  const now = new Date().toISOString();
  const id = note.note_id || `note-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  db.prepare(`
    INSERT INTO homeroom_notes (
      note_id, student_id, author_name, category, visibility, content, follow_up, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(note_id) DO UPDATE SET
      category = excluded.category,
      visibility = excluded.visibility,
      content = excluded.content,
      follow_up = excluded.follow_up,
      updated_at = excluded.updated_at
  `).run(
    id,
    note.student_id,
    actor.name,
    note.category,
    note.visibility,
    note.content,
    note.follow_up || '',
    now,
    now
  );
  writeAuditLog(
    db,
    actor.role,
    actor.name,
    'UPSERT_HOMEROOM_NOTE',
    'homeroom_notes',
    id,
    `Menyimpan catatan wali kelas (${note.visibility}) untuk ${note.student_id}`
  );
  return listHomeroomNotes(db, { viewerRole: actor.role });
}

export function deleteHomeroomNote(db: DatabaseSync, noteId: string): HomeroomNote[] {
  db.prepare(`DELETE FROM homeroom_notes WHERE note_id = ?`).run(noteId);
  return listHomeroomNotes(db, { viewerRole: 'teacher' });
}

export function listSchedules(db: DatabaseSync): ScheduleSlot[] {
  ensureOfficialSeedInDb(db);
  return db.prepare(`SELECT * FROM schedules`).all() as unknown as ScheduleSlot[];
}

export function upsertScheduleSlot(
  db: DatabaseSync,
  slot: Omit<ScheduleSlot, 'slot_id'> & { slot_id?: string }
): ScheduleSlot[] {
  const id = slot.slot_id || `sch-${Date.now()}`;
  db.prepare(`
    INSERT INTO schedules (slot_id, day_of_week, time_range, subject_id, title, teacher_name, room)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slot_id) DO UPDATE SET
      day_of_week = excluded.day_of_week,
      time_range = excluded.time_range,
      subject_id = excluded.subject_id,
      title = excluded.title,
      teacher_name = excluded.teacher_name,
      room = excluded.room
  `).run(
    id,
    slot.day_of_week,
    slot.time_range,
    slot.subject_id ?? null,
    slot.title,
    slot.teacher_name,
    slot.room || 'Ruang Kelas V'
  );
  return listSchedules(db);
}

export function deleteScheduleSlot(db: DatabaseSync, slotId: string): ScheduleSlot[] {
  db.prepare(`DELETE FROM schedules WHERE slot_id = ?`).run(slotId);
  return listSchedules(db);
}

export function listCalendarEvents(db: DatabaseSync): CalendarEvent[] {
  ensureOfficialSeedInDb(db);
  return db
    .prepare(`SELECT * FROM calendars ORDER BY event_date ASC`)
    .all() as unknown as CalendarEvent[];
}

export function upsertCalendarEvent(
  db: DatabaseSync,
  ev: Omit<CalendarEvent, 'event_id'> & { event_id?: string }
): CalendarEvent[] {
  const id = ev.event_id || `cal-${Date.now()}`;
  db.prepare(`
    INSERT INTO calendars (event_id, event_date, end_date, title, category, description)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(event_id) DO UPDATE SET
      event_date = excluded.event_date,
      end_date = excluded.end_date,
      title = excluded.title,
      category = excluded.category,
      description = excluded.description
  `).run(id, ev.event_date, ev.end_date ?? null, ev.title, ev.category, ev.description || '');
  return listCalendarEvents(db);
}

export function deleteCalendarEvent(db: DatabaseSync, eventId: string): CalendarEvent[] {
  db.prepare(`DELETE FROM calendars WHERE event_id = ?`).run(eventId);
  return listCalendarEvents(db);
}

export function saveAiInteraction(
  db: DatabaseSync,
  entry: {
    actor_role: string;
    student_id?: string | null;
    subject_id?: string | null;
    mode: string;
    prompt: string;
    response: string;
  }
) {
  const id = `aiint-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  db.prepare(`
    INSERT INTO ai_interactions (interaction_id, actor_role, student_id, subject_id, mode, prompt, response, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    entry.actor_role,
    entry.student_id ?? null,
    entry.subject_id ?? null,
    entry.mode,
    entry.prompt,
    entry.response,
    new Date().toISOString()
  );
}

export function listAiRecommendations(db: DatabaseSync): AiRecommendationRecord[] {
  ensureOfficialSeedInDb(db);
  return db
    .prepare(`SELECT * FROM ai_recommendations ORDER BY created_at DESC LIMIT 80`)
    .all() as unknown as AiRecommendationRecord[];
}

export function saveAiRecommendation(
  db: DatabaseSync,
  rec: Omit<AiRecommendationRecord, 'rec_id' | 'created_at' | 'created_by'>,
  actor: { role: string; name: string }
): AiRecommendationRecord[] {
  const id = `airec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  db.prepare(`
    INSERT INTO ai_recommendations (rec_id, scope, target_id, title, content, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, rec.scope, rec.target_id, rec.title, rec.content, actor.name, new Date().toISOString());
  return listAiRecommendations(db);
}


