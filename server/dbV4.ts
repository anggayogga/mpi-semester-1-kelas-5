import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { SUBJECT_ORDER } from '../src/utils/scoring';
import { SUBJECT_MAP } from '../src/data/subjects';
import { CLASS_V_SEED, SCHOOL_SEED } from '../src/data/officialStudents';
import {
  DEFAULT_GAMIFICATION_CONFIG,
  V4_DEFAULT_BADGES,
} from '../src/engines/gamificationEngine';
import { DEFAULT_LEARNING_PATH_THRESHOLDS } from '../src/engines/learningPathEngine';
import { SubjectId } from '../src/types/mpi';
import {
  AccountStatus,
  ClassroomPostType,
  V4BadgeDefinition,
  V4ChatMessage,
  V4ClassRecord,
  V4ClassroomPost,
  V4Conversation,
  V4ExtendedRole,
  V4GamificationConfig,
  V4LearningEvent,
  V4LearningPathThresholds,
  V4MpiPresentation,
  V4MpiScene,
  V4PasswordResetRequest,
  V4PostComment,
  V4ProjectMilestone,
  V4ProjectTeam,
  V4RewardItem,
  V4School,
  V4SmartAssessmentSession,
  V4SmartQuestionResponse,
  V4StreakRecord,
  V4UserAccount,
  V4XpTransaction,
} from '../src/types/v4';

export function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

export function verifyPasswordScrypt(password: string, saltHex: string, hashHex: string): boolean {
  const derived = crypto.scryptSync(password, saltHex, 64);
  const stored = Buffer.from(hashHex, 'hex');
  return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
}

export function runV4Migration(db: DatabaseSync, now: string): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS v4_schools (
      school_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      npsn TEXT NOT NULL,
      district TEXT NOT NULL,
      regency TEXT NOT NULL,
      province TEXT NOT NULL,
      active_academic_year TEXT NOT NULL,
      active_semester TEXT NOT NULL DEFAULT 'Ganjil',
      settings_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v4_users (
      user_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      role TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      password_salt TEXT,
      password_hash TEXT,
      linked_student_id TEXT,
      assigned_class_ids_json TEXT NOT NULL DEFAULT '[]',
      avatar_color TEXT NOT NULL DEFAULT '#0284C7',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_v4_users_role ON v4_users(role);

    CREATE TABLE IF NOT EXISTS v4_password_resets (
      request_id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      user_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      requested_at TEXT NOT NULL,
      resolved_by TEXT
    );

    CREATE TABLE IF NOT EXISTS v4_classroom_posts (
      post_id TEXT PRIMARY KEY,
      class_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      post_type TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      attachment_url TEXT,
      allow_comments INTEGER NOT NULL DEFAULT 1,
      created_by TEXT NOT NULL,
      author_role TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_v4_posts_class ON v4_classroom_posts(class_id);

    CREATE TABLE IF NOT EXISTS v4_post_comments (
      comment_id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES v4_classroom_posts(post_id) ON DELETE CASCADE,
      author_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v4_post_completions (
      post_id TEXT NOT NULL REFERENCES v4_classroom_posts(post_id) ON DELETE CASCADE,
      student_id TEXT NOT NULL,
      completed_at TEXT NOT NULL,
      PRIMARY KEY (post_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS v4_conversations (
      conversation_id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      module_id TEXT NOT NULL,
      learning_objective TEXT NOT NULL DEFAULT '',
      mode TEXT NOT NULL,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_v4_conv_student ON v4_conversations(student_id);

    CREATE TABLE IF NOT EXISTS v4_messages (
      message_id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES v4_conversations(conversation_id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      hint_level INTEGER,
      source_grounded INTEGER NOT NULL DEFAULT 1,
      source_label TEXT,
      image_caption TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v4_learning_path_thresholds (
      config_id TEXT PRIMARY KEY,
      mastered_min INTEGER NOT NULL DEFAULT 90,
      strong_min INTEGER NOT NULL DEFAULT 80,
      developing_min INTEGER NOT NULL DEFAULT 70,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v4_learning_paths (
      learning_path_id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      status TEXT NOT NULL,
      average_score INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v4_learning_path_nodes (
      node_id TEXT PRIMARY KEY,
      learning_path_id TEXT NOT NULL REFERENCES v4_learning_paths(learning_path_id) ON DELETE CASCADE,
      module_id TEXT NOT NULL,
      status TEXT NOT NULL,
      mastery INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v4_gamification_config (
      config_id TEXT PRIMARY KEY,
      xp_per_material INTEGER NOT NULL DEFAULT 20,
      xp_per_quiz INTEGER NOT NULL DEFAULT 35,
      xp_per_assignment INTEGER NOT NULL DEFAULT 40,
      xp_per_game INTEGER NOT NULL DEFAULT 50,
      xp_per_project INTEGER NOT NULL DEFAULT 75,
      xp_daily_streak_bonus INTEGER NOT NULL DEFAULT 15,
      leaderboard_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v4_xp_transactions (
      tx_id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      activity TEXT NOT NULL,
      xp INTEGER NOT NULL,
      timestamp TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_v4_xp_student ON v4_xp_transactions(student_id);

    CREATE TABLE IF NOT EXISTS v4_badges (
      badge_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      rule_key TEXT NOT NULL,
      threshold INTEGER NOT NULL DEFAULT 1,
      icon_name TEXT NOT NULL DEFAULT 'Award'
    );

    CREATE TABLE IF NOT EXISTS v4_student_badges (
      student_id TEXT NOT NULL,
      badge_id TEXT NOT NULL REFERENCES v4_badges(badge_id) ON DELETE CASCADE,
      awarded_at TEXT NOT NULL,
      PRIMARY KEY (student_id, badge_id)
    );

    CREATE TABLE IF NOT EXISTS v4_streaks (
      student_id TEXT PRIMARY KEY,
      streak_count INTEGER NOT NULL DEFAULT 1,
      last_activity TEXT NOT NULL,
      supportive_message TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS v4_student_rewards (
      student_id TEXT NOT NULL,
      reward_id TEXT NOT NULL,
      unlocked_at TEXT NOT NULL,
      PRIMARY KEY (student_id, reward_id)
    );

    CREATE TABLE IF NOT EXISTS v4_project_teams (
      team_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      class_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      learning_objectives TEXT NOT NULL,
      mode TEXT NOT NULL,
      member_ids_json TEXT NOT NULL,
      deliverable TEXT NOT NULL,
      rubric TEXT NOT NULL,
      due_date TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v4_project_milestones (
      milestone_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      team_id TEXT NOT NULL REFERENCES v4_project_teams(team_id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PLANNED',
      progress_note TEXT NOT NULL DEFAULT '',
      reflection_note TEXT NOT NULL DEFAULT '',
      attachment_label TEXT,
      due_date TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v4_smart_assessments (
      session_id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      adaptive_mode INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      score INTEGER NOT NULL DEFAULT 0,
      current_level TEXT NOT NULL DEFAULT 'L2',
      target_count INTEGER NOT NULL DEFAULT 8,
      config_json TEXT NOT NULL DEFAULT '{}',
      started_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS v4_question_responses (
      response_id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES v4_smart_assessments(session_id) ON DELETE CASCADE,
      question_id TEXT NOT NULL,
      question_type TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      response_json TEXT NOT NULL,
      score REAL NOT NULL DEFAULT 0,
      max_score REAL NOT NULL DEFAULT 1,
      is_correct INTEGER NOT NULL DEFAULT 0,
      rule_trace TEXT NOT NULL DEFAULT '',
      answered_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v4_learning_events (
      event_id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      activity TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      module_id TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL DEFAULT 60,
      timestamp TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_v4_events_student ON v4_learning_events(student_id);

    CREATE TABLE IF NOT EXISTS v4_mpi_presentations (
      mpi_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      scenes_json TEXT NOT NULL,
      created_by TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v4_mpi_progress (
      mpi_id TEXT NOT NULL REFERENCES v4_mpi_presentations(mpi_id) ON DELETE CASCADE,
      student_id TEXT NOT NULL,
      current_scene_index INTEGER NOT NULL DEFAULT 0,
      completed_scene_ids_json TEXT NOT NULL DEFAULT '[]',
      completed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (mpi_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS v4_assignment_extras (
      assignment_id TEXT PRIMARY KEY,
      rubric TEXT NOT NULL DEFAULT '',
      submission_type TEXT NOT NULL DEFAULT 'TEXT_OR_LINK',
      attachment_label TEXT
    );

    CREATE TABLE IF NOT EXISTS v4_submission_extras (
      submission_id TEXT PRIMARY KEY,
      v4_status TEXT NOT NULL DEFAULT 'SUBMITTED',
      attachment_name TEXT,
      attachment_link TEXT
    );

    CREATE TABLE IF NOT EXISTS v4_teacher_drafts (
      draft_id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL,
      title TEXT NOT NULL,
      activity_type TEXT NOT NULL,
      content TEXT NOT NULL,
      created_by TEXT NOT NULL,
      assigned_post_id TEXT,
      updated_at TEXT NOT NULL
    );
  `);

  seedV4InitialData(db, now);
}

function seedV4InitialData(db: DatabaseSync, now: string): void {
  // 1. Seed School Hub profile
  db.prepare(`
    INSERT OR IGNORE INTO v4_schools (
      school_id, name, npsn, district, regency, province,
      active_academic_year, active_semester, settings_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    SCHOOL_SEED.school_id,
    SCHOOL_SEED.name,
    SCHOOL_SEED.npsn,
    `Kecamatan ${SCHOOL_SEED.district}`,
    SCHOOL_SEED.regency,
    SCHOOL_SEED.province,
    '2026/2027',
    'Ganjil',
    JSON.stringify({
      allow_student_comments: true,
      leaderboard_enabled: true,
      ai_tutor_allow_general_knowledge: true,
      kkm: 75,
    }),
    now
  );

  // 2. Seed staff & principal & student user accounts (no hardcoded backdoor passwords)
  const insUser = db.prepare(`
    INSERT OR IGNORE INTO v4_users (
      user_id, name, email, role, status, password_salt, password_hash,
      linked_student_id, assigned_class_ids_json, avatar_color, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?)
  `);

  insUser.run(
    'usr-admin-1',
    'Administrator Sekolah',
    'admin@sdn1pujiharjo.sch.id',
    'admin',
    'ACTIVE',
    null,
    JSON.stringify([CLASS_V_SEED.class_id]),
    '#0F172A',
    now,
    now
  );
  insUser.run(
    'usr-teacher-1',
    'Wali Kelas V SD Negeri 1 Pujiharjo',
    'guru.kelas5@sdn1pujiharjo.sch.id',
    'teacher',
    'ACTIVE',
    null,
    JSON.stringify([CLASS_V_SEED.class_id]),
    '#0284C7',
    now,
    now
  );
  insUser.run(
    'usr-principal-1',
    'Kepala Sekolah SDN 1 Pujiharjo',
    'kepsek@sdn1pujiharjo.sch.id',
    'principal',
    'ACTIVE',
    null,
    JSON.stringify([CLASS_V_SEED.class_id]),
    '#059669',
    now,
    now
  );

  const studentRows = db
    .prepare(`SELECT student_id, full_name, student_number, class_id FROM students ORDER BY student_number ASC`)
    .all() as Array<{ student_id: string; full_name: string; student_number: number | null; class_id: string }>;

  for (const st of studentRows) {
    const slug = (st.student_number ?? 99).toString().padStart(2, '0');
    insUser.run(
      `usr-${st.student_id}`,
      st.full_name,
      `siswa${slug}@sdn1pujiharjo.sch.id`,
      'student',
      'ACTIVE',
      st.student_id,
      JSON.stringify([st.class_id || CLASS_V_SEED.class_id]),
      '#0284C7',
      now,
      now
    );
  }

  // 3. Seed Gamification Config, Thresholds, Badges, Streaks
  db.prepare(`
    INSERT OR IGNORE INTO v4_learning_path_thresholds (config_id, mastered_min, strong_min, developing_min, updated_at)
    VALUES ('default', ?, ?, ?, ?)
  `).run(
    DEFAULT_LEARNING_PATH_THRESHOLDS.mastered_min,
    DEFAULT_LEARNING_PATH_THRESHOLDS.strong_min,
    DEFAULT_LEARNING_PATH_THRESHOLDS.developing_min,
    now
  );

  db.prepare(`
    INSERT OR IGNORE INTO v4_gamification_config (
      config_id, xp_per_material, xp_per_quiz, xp_per_assignment,
      xp_per_game, xp_per_project, xp_daily_streak_bonus, leaderboard_enabled, updated_at
    ) VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    DEFAULT_GAMIFICATION_CONFIG.xp_per_material,
    DEFAULT_GAMIFICATION_CONFIG.xp_per_quiz,
    DEFAULT_GAMIFICATION_CONFIG.xp_per_assignment,
    DEFAULT_GAMIFICATION_CONFIG.xp_per_game,
    DEFAULT_GAMIFICATION_CONFIG.xp_per_project,
    DEFAULT_GAMIFICATION_CONFIG.xp_daily_streak_bonus,
    DEFAULT_GAMIFICATION_CONFIG.leaderboard_enabled ? 1 : 0,
    now
  );

  const insBadge = db.prepare(`
    INSERT OR IGNORE INTO v4_badges (badge_id, name, description, rule_key, threshold, icon_name)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const b of V4_DEFAULT_BADGES) {
    insBadge.run(b.badge_id, b.name, b.description, b.rule_key, b.threshold, b.icon_name);
  }

  const insStreak = db.prepare(`
    INSERT OR IGNORE INTO v4_streaks (student_id, streak_count, last_activity, supportive_message)
    VALUES (?, ?, ?, ?)
  `);
  for (const st of studentRows) {
    insStreak.run(
      st.student_id,
      st.student_id === 'stu-k5-03' ? 4 : 2,
      now,
      'Selamat datang di Sahabat Belajar AI Kelas V SDN 1 Pujiharjo!'
    );
  }

  // 4. Seed Classroom Feed Posts
  const insPost = db.prepare(`
    INSERT OR IGNORE INTO v4_classroom_posts (
      post_id, class_id, subject_id, post_type, title, content,
      attachment_url, allow_comments, created_by, author_role, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insPost.run(
    'post-welcome-v4',
    CLASS_V_SEED.class_id,
    'bahasa-indonesia',
    'PENGUMUMAN',
    'Selamat Datang di Kelas Digital V4 SD Negeri 1 Pujiharjo',
    'Anak-anak Kelas V, gunakan Jalur Belajar Adaptif dan Sahabat Belajar AI untuk mempelajari materi, latihan bertahap, serta menyelesaikan tugas sebelum ASAS Ganjil 2026/2027.',
    null,
    1,
    'Wali Kelas V SD Negeri 1 Pujiharjo',
    'teacher',
    now
  );
  insPost.run(
    'post-ipas-siklus',
    CLASS_V_SEED.class_id,
    'ipas',
    'MATERI',
    'Pengamatan Siklus Air & Ekosistem Pesisir–Pegunungan Tirtoyudo',
    'Pelajari tahapan evaporasi, kondensasi, presipitasi, dan infiltrasi tanah pada modul IPAS serta coba simulasi penyerapan air sebelum berdiskusi di kolom komentar.',
    'Modul Interaktif IPAS · Tahap 1–6',
    1,
    'Wali Kelas V SD Negeri 1 Pujiharjo',
    'teacher',
    now
  );
  insPost.run(
    'post-proyek-pjbl',
    CLASS_V_SEED.class_id,
    'ipas',
    'PROYEK',
    'Proyek Kelompok: Peta Jaring Makanan & Konservasi Air Desa Pujiharjo',
    'Setiap kelompok menyusun poster atau catatan observasi rantai makanan di sekitar kebun kopi/salak dan pesisir selatan Tirtoyudo, lalu mengunggah progres milestone.',
    null,
    1,
    'Wali Kelas V SD Negeri 1 Pujiharjo',
    'teacher',
    now
  );

  // 5. Seed Digital PjBL Team & Milestones
  db.prepare(`
    INSERT OR IGNORE INTO v4_project_teams (
      team_id, project_id, class_id, subject_id, title, description,
      learning_objectives, mode, member_ids_json, deliverable, rubric, due_date, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'team-pjbl-tirtoyudo-1',
    'proj-asas-2026',
    CLASS_V_SEED.class_id,
    'ipas',
    'Proyek Ekosistem & Siklus Air Desa Pujiharjo',
    'Mengamati hubungan makhluk hidup di kebun kopi, sawah, dan daerah resapan air Tirtoyudo serta menyajikan solusi menjaga kelestarian air.',
    'Menganalisis komponen ekosistem, rantai makanan, dan faktor infiltrasi air.',
    'GROUP',
    JSON.stringify(['stu-k5-01', 'stu-k5-03', 'stu-k5-06', 'stu-k5-10']),
    'Laporan Observasi + Poster Rantai Makanan',
    'Ketepatan komponen (40%), Kerjasama tim (30%), Solusi kontekstual Tirtoyudo (30%)',
    '2026-12-12',
    'Wali Kelas V SD Negeri 1 Pujiharjo',
    now
  );

  const insMile = db.prepare(`
    INSERT OR IGNORE INTO v4_project_milestones (
      milestone_id, project_id, team_id, title, status, progress_note, reflection_note, attachment_label, due_date, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insMile.run(
    'ms-1',
    'proj-asas-2026',
    'team-pjbl-tirtoyudo-1',
    'Tahap 1: Observasi Produsen & Konsumen di Sekitar Sekolah',
    'APPROVED',
    'Tim sudah mencatat 6 jenis tumbuhan dan serangga di kebun sekolah.',
    'Kami belajar bahwa semua makhluk hidup saling bergantung.',
    'catatan-observasi-kebun.pdf',
    '2026-12-03',
    now
  );
  insMile.run(
    'ms-2',
    'proj-asas-2026',
    'team-pjbl-tirtoyudo-1',
    'Tahap 2: Penyusunan Bagan Siklus Air & Presentasi',
    'IN_PROGRESS',
    'Sedang melengkapi diagram infiltrasi tanah berumput vs aspal.',
    '',
    null,
    '2026-12-10',
    now
  );

  // 6. Seed Scene-Based Visual MPI Presentation (MPI Studio V4)
  const initialScenes: V4MpiScene[] = [
    {
      scene_id: 'sc-open',
      order_index: 1,
      scene_type: 'OPENING',
      title: 'Pembukaan: Jelajah Nusantara & Ekosistem Tirtoyudo',
      subtitle: 'Pengenalan topik IPAS Kelas V SD Negeri 1 Pujiharjo',
      duration_minutes: 2,
      components: [
        {
          component_id: 'cmp-1',
          type: 'TEXT',
          title: 'Sapaan Pembuka',
          body: 'Selamat datang di sajian MPI interaktif! Hari ini kita akan mengenal komponen biotik, abiotik, dan menjaga kesegaran sumber air desa kita.',
        },
        {
          component_id: 'cmp-2',
          type: 'TIMELINE',
          title: 'Alur Kegiatan Hari Ini',
          body: '1. Mengamati Lingkungan -> 2. Memahami Rantai Makanan -> 3. Kuis Interaktif -> 4. Refleksi Siswa',
        },
      ],
    },
    {
      scene_id: 'sc-obj',
      order_index: 2,
      scene_type: 'LEARNING_OBJECTIVES',
      title: 'Tujuan Pembelajaran',
      subtitle: 'Target kompetensi sesuai Kisi-Kisi ASAS 2026/2027',
      duration_minutes: 2,
      components: [
        {
          component_id: 'cmp-3',
          type: 'CARD',
          title: 'Target Utama',
          body: 'Siswa mampu membedakan komponen biotik dan abiotik serta menjelaskan peran produsen, konsumen, dan dekomposer.',
        },
      ],
    },
    {
      scene_id: 'sc-mat',
      order_index: 3,
      scene_type: 'MATERIAL',
      title: 'Materi Inti: Rantai Makanan',
      subtitle: 'Aliran energi dari matahari ke makhluk hidup',
      duration_minutes: 4,
      components: [
        {
          component_id: 'cmp-4',
          type: 'FLASHCARD',
          title: 'Kartu Konsep: Produsen vs Konsumen',
          body: 'Tumbuhan hijau menghasilkan makanan melalui fotosintesis (Produsen). Hewan pemakan tumbuhan disebut Konsumen Tingkat I.',
        },
        {
          component_id: 'cmp-5',
          type: 'HOTSPOT',
          title: 'Titik Amati Sawah Pujiharjo',
          body: 'Padi (Produsen) -> Belalang (Konsumen I) -> Katak (Konsumen II) -> Ular (Konsumen III) -> Pengurai.',
        },
      ],
    },
    {
      scene_id: 'sc-quiz',
      order_index: 4,
      scene_type: 'QUIZ',
      title: 'Kuis Cepat Scene',
      subtitle: 'Cek pemahaman sebelum menutup sesi',
      duration_minutes: 3,
      components: [
        {
          component_id: 'cmp-6',
          type: 'QUIZ',
          title: 'Apa peran jamur dan bakteri tanah dalam ekosistem?',
          body: 'Dekomposer (pengurai sisa makhluk hidup menjadi unsur hara tanah)',
          meta: {
            optionA: 'Dekomposer (Pengurai)',
            optionB: 'Konsumen Puncak',
            correct: 'A',
          },
        },
      ],
    },
    {
      scene_id: 'sc-ref',
      order_index: 5,
      scene_type: 'REFLECTION',
      title: 'Refleksi & Penutup',
      subtitle: 'Catat satu tindakan nyata menjaga lingkungan rumah',
      duration_minutes: 2,
      components: [
        {
          component_id: 'cmp-7',
          type: 'REFLECTION',
          title: 'Refleksi Singkat',
          body: 'Tuliskan satu hal baru yang paling kamu pahami hari ini.',
        },
      ],
    },
  ];

  db.prepare(`
    INSERT OR IGNORE INTO v4_mpi_presentations (
      mpi_id, project_id, subject_id, title, description, scenes_json, created_by, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'mpi-ipas-ekosistem-v4',
    'proj-asas-2026',
    'ipas',
    'MPI Interaktif: Ekosistem & Siklus Air Tirtoyudo',
    'Sajian multimedia berbasis scene untuk siswa Kelas V SDN 1 Pujiharjo.',
    JSON.stringify(initialScenes),
    'Wali Kelas V SD Negeri 1 Pujiharjo',
    now
  );
}

// --- QUERY HELPERS ---

export function listV4Users(db: DatabaseSync): V4UserAccount[] {
  const rows = db
    .prepare(
      `SELECT user_id, name, email, role, status, password_hash, linked_student_id,
              assigned_class_ids_json, avatar_color, created_at, updated_at
       FROM v4_users ORDER BY
         CASE role
           WHEN 'admin' THEN 1
           WHEN 'principal' THEN 2
           WHEN 'teacher' THEN 3
           WHEN 'parent' THEN 4
           ELSE 5
         END, name ASC`
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    user_id: String(r.user_id),
    name: String(r.name),
    email: String(r.email),
    role: String(r.role) as V4ExtendedRole,
    status: String(r.status) as AccountStatus,
    linked_student_id: r.linked_student_id ? String(r.linked_student_id) : null,
    assigned_class_ids: JSON.parse(String(r.assigned_class_ids_json || '[]')) as string[],
    avatar_color: String(r.avatar_color || '#0284C7'),
    has_password: Boolean(r.password_hash),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  }));
}

export function getV4UserByEmailWithHash(
  db: DatabaseSync,
  email: string
): (V4UserAccount & { password_salt: string | null; password_hash: string | null }) | null {
  const r = db
    .prepare(`SELECT * FROM v4_users WHERE LOWER(email) = LOWER(?)`)
    .get(email.trim()) as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    user_id: String(r.user_id),
    name: String(r.name),
    email: String(r.email),
    role: String(r.role) as V4ExtendedRole,
    status: String(r.status) as AccountStatus,
    linked_student_id: r.linked_student_id ? String(r.linked_student_id) : null,
    assigned_class_ids: JSON.parse(String(r.assigned_class_ids_json || '[]')) as string[],
    avatar_color: String(r.avatar_color || '#0284C7'),
    has_password: Boolean(r.password_hash),
    password_salt: r.password_salt ? String(r.password_salt) : null,
    password_hash: r.password_hash ? String(r.password_hash) : null,
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

export function createV4User(
  db: DatabaseSync,
  input: {
    name: string;
    email: string;
    role: V4ExtendedRole;
    password?: string;
    linked_student_id?: string | null;
    assigned_class_ids?: string[];
  }
): V4UserAccount {
  const now = new Date().toISOString();
  const userId = `usr-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
  let salt: string | null = null;
  let hash: string | null = null;
  if (input.password && input.password.trim().length >= 4) {
    salt = crypto.randomBytes(16).toString('hex');
    hash = hashPasswordScrypt(input.password.trim(), salt);
  }
  db.prepare(`
    INSERT INTO v4_users (
      user_id, name, email, role, status, password_salt, password_hash,
      linked_student_id, assigned_class_ids_json, avatar_color, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, '#0284C7', ?, ?)
  `).run(
    userId,
    input.name.trim(),
    input.email.trim().toLowerCase(),
    input.role,
    salt,
    hash,
    input.linked_student_id ?? null,
    JSON.stringify(input.assigned_class_ids ?? [CLASS_V_SEED.class_id]),
    now,
    now
  );
  return listV4Users(db).find((u) => u.user_id === userId)!;
}

export function setV4UserPassword(
  db: DatabaseSync,
  userId: string,
  newPassword: string
): boolean {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPasswordScrypt(newPassword.trim(), salt);
  const res = db
    .prepare(`UPDATE v4_users SET password_salt = ?, password_hash = ?, updated_at = ? WHERE user_id = ?`)
    .run(salt, hash, new Date().toISOString(), userId);
  return Number(res.changes) > 0;
}

export function updateV4UserStatusOrRole(
  db: DatabaseSync,
  userId: string,
  patch: { status?: AccountStatus; role?: V4ExtendedRole; name?: string; assigned_class_ids?: string[] }
): V4UserAccount | null {
  const existing = listV4Users(db).find((u) => u.user_id === userId);
  if (!existing) return null;
  db.prepare(`
    UPDATE v4_users SET
      name = ?, role = ?, status = ?, assigned_class_ids_json = ?, updated_at = ?
    WHERE user_id = ?
  `).run(
    patch.name?.trim() || existing.name,
    patch.role || existing.role,
    patch.status || existing.status,
    JSON.stringify(patch.assigned_class_ids ?? existing.assigned_class_ids),
    new Date().toISOString(),
    userId
  );
  return listV4Users(db).find((u) => u.user_id === userId) ?? null;
}

export function listPasswordResetsV4(db: DatabaseSync): V4PasswordResetRequest[] {
  const rows = db
    .prepare(`SELECT * FROM v4_password_resets ORDER BY requested_at DESC`)
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    request_id: String(r.request_id),
    email: String(r.email),
    user_name: String(r.user_name),
    status: String(r.status) as 'PENDING' | 'RESOLVED',
    requested_at: String(r.requested_at),
    resolved_by: r.resolved_by ? String(r.resolved_by) : null,
  }));
}

export function getV4School(db: DatabaseSync): V4School {
  const r = db.prepare(`SELECT * FROM v4_schools LIMIT 1`).get() as Record<string, unknown>;
  return {
    school_id: String(r.school_id),
    name: String(r.name),
    npsn: String(r.npsn),
    district: String(r.district),
    regency: String(r.regency),
    province: String(r.province),
    active_academic_year: String(r.active_academic_year),
    active_semester: String(r.active_semester) as 'Ganjil' | 'Genap',
    settings: JSON.parse(String(r.settings_json)),
    updated_at: String(r.updated_at),
  };
}

export function updateV4School(
  db: DatabaseSync,
  patch: Partial<Pick<V4School, 'name' | 'active_academic_year' | 'active_semester' | 'settings'>>
): V4School {
  const current = getV4School(db);
  const nextSettings = { ...current.settings, ...(patch.settings ?? {}) };
  db.prepare(`
    UPDATE v4_schools SET
      name = ?, active_academic_year = ?, active_semester = ?, settings_json = ?, updated_at = ?
    WHERE school_id = ?
  `).run(
    patch.name?.trim() || current.name,
    patch.active_academic_year?.trim() || current.active_academic_year,
    patch.active_semester || current.active_semester,
    JSON.stringify(nextSettings),
    new Date().toISOString(),
    current.school_id
  );
  return getV4School(db);
}

export function listV4Classes(db: DatabaseSync): V4ClassRecord[] {
  const rows = db.prepare(`SELECT * FROM classes ORDER BY created_at ASC`).all() as Array<Record<string, unknown>>;
  const students = db
    .prepare(`SELECT student_id, class_id FROM students`)
    .all() as Array<{ student_id: string; class_id: string }>;

  return rows.map((r) => {
    const cid = String(r.class_id);
    return {
      class_id: cid,
      school_id: String(r.school_id),
      grade: String(r.grade),
      name: String(r.class_name),
      academic_year: String(r.academic_year),
      semester: 'Ganjil',
      teacher_id: 'usr-teacher-1',
      teacher_name: String(r.homeroom_teacher),
      subjects: JSON.parse(String(r.subjects_json || '[]')) as SubjectId[],
      status: 'ACTIVE',
      student_ids: students.filter((s) => s.class_id === cid).map((s) => s.student_id),
      created_at: String(r.created_at),
    };
  });
}

export function createV4Class(
  db: DatabaseSync,
  input: {
    class_name: string;
    grade: string;
    academic_year: string;
    homeroom_teacher: string;
    subjects?: SubjectId[];
  }
): V4ClassRecord {
  const now = new Date().toISOString();
  const classId = `kelas-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 4)}`;
  db.prepare(`
    INSERT INTO classes (
      class_id, school_id, grade, class_name, academic_year,
      homeroom_teacher, subjects_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    classId,
    SCHOOL_SEED.school_id,
    input.grade.trim() || 'V',
    input.class_name.trim(),
    input.academic_year.trim() || '2026/2027',
    input.homeroom_teacher.trim() || 'Guru Kelas V',
    JSON.stringify(input.subjects?.length ? input.subjects : SUBJECT_ORDER),
    now
  );
  return listV4Classes(db).find((c) => c.class_id === classId)!;
}

export function listClassroomPostsV4(db: DatabaseSync, classId?: string): V4ClassroomPost[] {
  const rows = (
    classId
      ? db.prepare(`SELECT * FROM v4_classroom_posts WHERE class_id = ? ORDER BY created_at DESC`).all(classId)
      : db.prepare(`SELECT * FROM v4_classroom_posts ORDER BY created_at DESC`).all()
  ) as Array<Record<string, unknown>>;

  const comments = db
    .prepare(`SELECT * FROM v4_post_comments ORDER BY created_at ASC`)
    .all() as Array<Record<string, unknown>>;
  const completions = db
    .prepare(`SELECT * FROM v4_post_completions`)
    .all() as Array<{ post_id: string; student_id: string }>;

  return rows.map((r) => {
    const pid = String(r.post_id);
    return {
      post_id: pid,
      class_id: String(r.class_id),
      subject_id: String(r.subject_id) as SubjectId,
      post_type: String(r.post_type) as ClassroomPostType,
      title: String(r.title),
      content: String(r.content),
      attachment_url: r.attachment_url ? String(r.attachment_url) : null,
      allow_comments: Boolean(r.allow_comments),
      created_by: String(r.created_by),
      author_role: String(r.author_role) as V4ExtendedRole,
      created_at: String(r.created_at),
      comments: comments
        .filter((c) => String(c.post_id) === pid)
        .map(
          (c): V4PostComment => ({
            comment_id: String(c.comment_id),
            post_id: pid,
            author_id: String(c.author_id),
            author_name: String(c.author_name),
            author_role: String(c.author_role) as V4ExtendedRole,
            content: String(c.content),
            created_at: String(c.created_at),
          })
        ),
      completed_by_student_ids: completions
        .filter((cm) => cm.post_id === pid)
        .map((cm) => cm.student_id),
    };
  });
}

export function getGamificationConfigV4(db: DatabaseSync): V4GamificationConfig {
  const r = db
    .prepare(`SELECT * FROM v4_gamification_config WHERE config_id = 'default'`)
    .get() as Record<string, unknown> | undefined;
  if (!r) return DEFAULT_GAMIFICATION_CONFIG;
  return {
    xp_per_material: Number(r.xp_per_material),
    xp_per_quiz: Number(r.xp_per_quiz),
    xp_per_assignment: Number(r.xp_per_assignment),
    xp_per_game: Number(r.xp_per_game),
    xp_per_project: Number(r.xp_per_project),
    xp_daily_streak_bonus: Number(r.xp_daily_streak_bonus),
    leaderboard_enabled: Boolean(r.leaderboard_enabled),
    updated_at: String(r.updated_at),
  };
}

export function updateGamificationConfigV4(
  db: DatabaseSync,
  patch: Partial<V4GamificationConfig>
): V4GamificationConfig {
  const cur = getGamificationConfigV4(db);
  const next: V4GamificationConfig = {
    xp_per_material: Number(patch.xp_per_material ?? cur.xp_per_material),
    xp_per_quiz: Number(patch.xp_per_quiz ?? cur.xp_per_quiz),
    xp_per_assignment: Number(patch.xp_per_assignment ?? cur.xp_per_assignment),
    xp_per_game: Number(patch.xp_per_game ?? cur.xp_per_game),
    xp_per_project: Number(patch.xp_per_project ?? cur.xp_per_project),
    xp_daily_streak_bonus: Number(patch.xp_daily_streak_bonus ?? cur.xp_daily_streak_bonus),
    leaderboard_enabled:
      patch.leaderboard_enabled !== undefined ? Boolean(patch.leaderboard_enabled) : cur.leaderboard_enabled,
    updated_at: new Date().toISOString(),
  };
  db.prepare(`
    UPDATE v4_gamification_config SET
      xp_per_material = ?, xp_per_quiz = ?, xp_per_assignment = ?,
      xp_per_game = ?, xp_per_project = ?, xp_daily_streak_bonus = ?,
      leaderboard_enabled = ?, updated_at = ?
    WHERE config_id = 'default'
  `).run(
    next.xp_per_material,
    next.xp_per_quiz,
    next.xp_per_assignment,
    next.xp_per_game,
    next.xp_per_project,
    next.xp_daily_streak_bonus,
    next.leaderboard_enabled ? 1 : 0,
    next.updated_at
  );
  return next;
}

export function awardXpTransactionV4(
  db: DatabaseSync,
  studentId: string,
  activity: string,
  xp: number
): V4XpTransaction {
  const tx: V4XpTransaction = {
    tx_id: `xp-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
    student_id: studentId,
    activity,
    xp: Math.max(0, Math.round(xp)),
    timestamp: new Date().toISOString(),
  };
  db.prepare(`INSERT INTO v4_xp_transactions (tx_id, student_id, activity, xp, timestamp) VALUES (?, ?, ?, ?, ?)`).run(
    tx.tx_id,
    tx.student_id,
    tx.activity,
    tx.xp,
    tx.timestamp
  );
  db.prepare(`UPDATE student_progress SET xp = xp + ? WHERE student_id = ?`).run(tx.xp, studentId);
  return tx;
}

export function getLearningPathThresholdsV4(db: DatabaseSync): V4LearningPathThresholds {
  const r = db
    .prepare(`SELECT * FROM v4_learning_path_thresholds WHERE config_id = 'default'`)
    .get() as Record<string, unknown> | undefined;
  if (!r) return DEFAULT_LEARNING_PATH_THRESHOLDS;
  return {
    mastered_min: Number(r.mastered_min),
    strong_min: Number(r.strong_min),
    developing_min: Number(r.developing_min),
  };
}

export function listMpiPresentationsV4(db: DatabaseSync): V4MpiPresentation[] {
  const rows = db
    .prepare(`SELECT * FROM v4_mpi_presentations ORDER BY updated_at DESC`)
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    mpi_id: String(r.mpi_id),
    project_id: String(r.project_id),
    subject_id: String(r.subject_id) as SubjectId,
    title: String(r.title),
    description: String(r.description),
    scenes: JSON.parse(String(r.scenes_json || '[]')) as V4MpiScene[],
    created_by: String(r.created_by),
    updated_at: String(r.updated_at),
  }));
}

export function listProjectTeamsV4(db: DatabaseSync): Array<V4ProjectTeam & { milestones: V4ProjectMilestone[] }> {
  const teams = db
    .prepare(`SELECT * FROM v4_project_teams ORDER BY created_at DESC`)
    .all() as Array<Record<string, unknown>>;
  const milestones = db
    .prepare(`SELECT * FROM v4_project_milestones ORDER BY due_date ASC`)
    .all() as Array<Record<string, unknown>>;

  return teams.map((t) => {
    const tid = String(t.team_id);
    return {
      team_id: tid,
      project_id: String(t.project_id),
      class_id: String(t.class_id),
      subject_id: String(t.subject_id) as SubjectId,
      title: String(t.title),
      description: String(t.description),
      learning_objectives: String(t.learning_objectives),
      mode: String(t.mode) as 'INDIVIDUAL' | 'GROUP' | 'COLLABORATIVE',
      member_ids: JSON.parse(String(t.member_ids_json || '[]')) as string[],
      deliverable: String(t.deliverable),
      rubric: String(t.rubric),
      due_date: String(t.due_date),
      created_by: String(t.created_by),
      created_at: String(t.created_at),
      milestones: milestones
        .filter((m) => String(m.team_id) === tid)
        .map((m) => ({
          milestone_id: String(m.milestone_id),
          project_id: String(m.project_id),
          team_id: tid,
          title: String(m.title),
          status: String(m.status) as V4ProjectMilestone['status'],
          progress_note: String(m.progress_note),
          reflection_note: String(m.reflection_note),
          attachment_label: m.attachment_label ? String(m.attachment_label) : null,
          due_date: String(m.due_date),
          updated_at: String(m.updated_at),
        })),
    };
  });
}

export function listSmartSessionsV4(db: DatabaseSync, studentId?: string): V4SmartAssessmentSession[] {
  const rows = (
    studentId
      ? db.prepare(`SELECT * FROM v4_smart_assessments WHERE student_id = ? ORDER BY started_at DESC`).all(studentId)
      : db.prepare(`SELECT * FROM v4_smart_assessments ORDER BY started_at DESC`).all()
  ) as Array<Record<string, unknown>>;
  const responses = db
    .prepare(`SELECT * FROM v4_question_responses ORDER BY answered_at ASC`)
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => {
    const sid = String(r.session_id);
    const resps: V4SmartQuestionResponse[] = responses
      .filter((q) => String(q.session_id) === sid)
      .map((q) => ({
        response_id: String(q.response_id),
        session_id: sid,
        question_id: String(q.question_id),
        question_type: String(q.question_type) as V4SmartQuestionResponse['question_type'],
        difficulty: String(q.difficulty) as V4SmartQuestionResponse['difficulty'],
        response_json: String(q.response_json),
        score: Number(q.score),
        max_score: Number(q.max_score),
        is_correct: Boolean(q.is_correct),
        rule_trace: String(q.rule_trace),
        answered_at: String(q.answered_at),
      }));
    return {
      session_id: sid,
      student_id: String(r.student_id),
      subject_id: String(r.subject_id) as SubjectId,
      kind: String(r.kind) as V4SmartAssessmentSession['kind'],
      adaptive_mode: Boolean(r.adaptive_mode),
      status: String(r.status) as 'ACTIVE' | 'COMPLETED',
      score: Number(r.score),
      current_level: String(r.current_level) as V4SmartAssessmentSession['current_level'],
      target_count: Number(r.target_count),
      answered_count: resps.length,
      started_at: String(r.started_at),
      completed_at: r.completed_at ? String(r.completed_at) : null,
      responses: resps,
    };
  });
}
