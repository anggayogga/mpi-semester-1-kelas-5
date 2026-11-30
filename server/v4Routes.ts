import crypto from 'node:crypto';
import { Express, NextFunction, Request, Response } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { GoogleGenAI } from '@google/genai';
import { SUBJECT_MAP } from '../src/data/subjects';
import { getQuestionsBySubject } from '../src/data/questions';
import {
  buildClassAnalytics,
  buildClassGradebook,
  KKM_SCORE,
  SUBJECT_ORDER,
} from '../src/utils/scoring';
import { sanitizeStudentForAi } from '../src/utils/studentValidation';
import {
  buildSmartQuestionPool,
  evaluateSmartQuestionResponse,
  selectNextAdaptiveQuestion,
  SmartResponsePayload,
  stepCognitiveLevel,
} from '../src/engines/smartAssessmentEngine';
import { buildIndividualLearningPath } from '../src/engines/learningPathEngine';
import {
  buildClassLeaderboard,
  computeV4Level,
  evaluateDynamicV4Badges,
  updateStreakNonGuilt,
  V4_DEFAULT_BADGES,
  V4_REWARD_CATALOG,
} from '../src/engines/gamificationEngine';
import {
  buildDeterministicTutorReply,
  buildGroundedTeacherInsights,
  buildTeacherAssistantDraftV4,
  checkChildSafeTutorPrompt,
  findSourceGroundedContext,
} from '../src/engines/v4Agents';
import { AuthSession, SubjectId, UserRole } from '../src/types/mpi';
import {
  AccountStatus,
  AiTutorV4Mode,
  ClassroomPostType,
  SmartAssessmentKind,
  SmartQuestionItem,
  V4AnalyticsSummary,
  V4ChatMessage,
  V4Conversation,
  V4ExtendedRole,
  V4LearningEvent,
  V4MpiScene,
  V4StreakRecord,
  V4XpTransaction,
} from '../src/types/v4';
import {
  getStudentById,
  listAssignments,
  listStudents,
  listSubmissions,
  readFullAppState,
  updateStudentInDb,
  writeAuditLog,
} from './db';
import { listDocumentsV3, listIndicatorsV3, listProjectsV3 } from './dbV3';
import {
  awardXpTransactionV4,
  createV4Class,
  createV4User,
  getGamificationConfigV4,
  getLearningPathThresholdsV4,
  getV4School,
  getV4UserByEmailWithHash,
  listClassroomPostsV4,
  listMpiPresentationsV4,
  listPasswordResetsV4,
  listProjectTeamsV4,
  listSmartSessionsV4,
  listV4Classes,
  listV4Users,
  setV4UserPassword,
  updateGamificationConfigV4,
  updateV4School,
  updateV4UserStatusOrRole,
  verifyPasswordScrypt,
} from './dbV4';

export interface V4TokenPayload {
  role: UserRole;
  actorName: string;
  linkedStudentId?: string;
  userId?: string;
  exp: number;
}

export interface V4AuthenticatedRequest extends Request {
  auth?: V4TokenPayload;
}

export interface V4RouteDeps {
  signToken: (payload: Omit<V4TokenPayload, 'exp'>) => string;
  requireTeacherOrAdmin: (req: V4AuthenticatedRequest, res: Response, next: NextFunction) => void;
  getGeminiClient: () => GoogleGenAI | null;
}

// In-memory sliding-window rate limiter for auth & AI routes
const rateBuckets = new Map<string, number[]>();

function createRateLimiter(bucketKey: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'local';
    const key = `${bucketKey}:${ip}`;
    const now = Date.now();
    const history = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      res.status(429).json({
        error: 'Terlalu banyak permintaan dalam waktu singkat. Tunggu beberapa detik sebelum mencoba lagi.',
      });
      return;
    }
    history.push(now);
    rateBuckets.set(key, history);
    next();
  };
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs = 6000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('AI_TIMEOUT')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function sanitizeSmartQuestionForClient(q: SmartQuestionItem): Omit<
  SmartQuestionItem,
  | 'correctIndex'
  | 'correctIndices'
  | 'acceptedAnswers'
  | 'numericAnswer'
  | 'rubricKeywords'
  | 'explanation'
  | 'categoryRows'
> & {
  categoryRows?: { statement: string }[];
  matchingLefts?: string[];
  matchingRights?: string[];
  dragInitialItems?: string[];
} {
  const base = {
    id: q.id,
    subjectId: q.subjectId,
    number: q.number,
    type: q.type,
    materi: q.materi,
    tp: q.tp,
    levelKognitif: q.levelKognitif,
    indikator: q.indikator,
    prompt: q.prompt,
    hint: q.hint,
    options: q.options,
    categoryLabels: q.categoryLabels,
  };

  if (q.type === 'PGK_KATEGORI' && q.categoryRows) {
    return {
      ...base,
      categoryRows: q.categoryRows.map((r) => ({ statement: r.statement })),
    };
  }
  if (q.type === 'MATCHING' && q.matchingPairs) {
    return {
      ...base,
      matchingLefts: q.matchingPairs.map((p) => p.left),
      matchingRights: [...q.matchingPairs.map((p) => p.right)].sort(),
    };
  }
  if (q.type === 'DRAG_DROP' && q.dragOrderItems) {
    return {
      ...base,
      dragInitialItems: [...q.dragOrderItems].reverse(),
    };
  }
  return base;
}

export function registerV4Routes(app: Express, db: DatabaseSync, deps: V4RouteDeps) {
  const authLimiter = createRateLimiter('v4-auth', 60, 60_000);
  const aiLimiter = createRateLimiter('v4-ai', 40, 60_000);

  const ensureActiveAccount = (req: V4AuthenticatedRequest, res: Response): boolean => {
    if (!req.auth) {
      res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
      return false;
    }
    if (req.auth.userId) {
      const row = db
        .prepare(`SELECT status FROM v4_users WHERE user_id = ?`)
        .get(req.auth.userId) as { status: string } | undefined;
      if (!row || row.status !== 'ACTIVE') {
        res.status(403).json({ error: 'Akun dinonaktifkan atau tidak ditemukan.' });
        return false;
      }
    }
    return true;
  };

  const requireAuthenticatedV4 = (req: V4AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!ensureActiveAccount(req, res)) return;
    next();
  };

  const requireAdminV4 = (req: V4AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!ensureActiveAccount(req, res)) return;
    if (req.auth!.role !== 'admin') {
      res.status(403).json({ error: 'Akses khusus Administrator Sekolah diperlukan.' });
      return;
    }
    next();
  };

  const requireStaffV4 = (req: V4AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!ensureActiveAccount(req, res)) return;
    const role = req.auth!.role;
    if (role !== 'admin' && role !== 'teacher' && role !== 'principal') {
      res.status(403).json({ error: 'Akses khusus Guru, Kepala Sekolah, atau Administrator.' });
      return;
    }
    next();
  };

  const requireTeacherOrAdminActive = (
    req: V4AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) => {
    if (!ensureActiveAccount(req, res)) return;
    if (req.auth!.role !== 'teacher' && req.auth!.role !== 'admin') {
      res.status(403).json({ error: 'Akses Guru atau Administrator diperlukan.' });
      return;
    }
    next();
  };

  const logEventV4 = (
    studentId: string,
    activity: string,
    subjectId: SubjectId,
    moduleId: string,
    durationSeconds = 90
  ) => {
    db.prepare(`
      INSERT INTO v4_learning_events (event_id, student_id, activity, subject_id, module_id, duration_seconds, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      `ev-${Date.now()}-${crypto.randomUUID().slice(0, 5)}`,
      studentId,
      activity,
      subjectId,
      moduleId,
      Math.max(10, Math.round(durationSeconds)),
      new Date().toISOString()
    );
  };

  // --- 1. AUTHENTICATION & USER MANAGEMENT ---
  app.get('/api/v4/auth/directory', (_req, res) => {
    const users = listV4Users(db);
    res.json({
      directory: users.map((u) => ({
        user_id: u.user_id,
        name: u.name,
        role: u.role,
        status: u.status,
        linked_student_id: u.linked_student_id,
        has_password: u.has_password,
        avatar_color: u.avatar_color,
      })),
    });
  });

  app.post('/api/v4/auth/claim-password', authLimiter, (req: V4AuthenticatedRequest, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const userId = String(req.body?.userId || '').trim();
    const newPassword = String(req.body?.newPassword || '').trim();
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }
    const userRow = (
      email
        ? getV4UserByEmailWithHash(db, email)
        : listV4Users(db).find((u) => u.user_id === userId)
          ? getV4UserByEmailWithHash(
              db,
              listV4Users(db).find((u) => u.user_id === userId)!.email
            )
          : null
    );
    if (!userRow) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    if (userRow.status !== 'ACTIVE') {
      res.status(403).json({ error: 'Akun berstatus nonaktif.' });
      return;
    }
    if (userRow.password_hash) {
      res.status(409).json({
        error: 'Akun ini sudah memiliki kata sandi. Gunakan menu Masuk atau Lupa Kata Sandi.',
      });
      return;
    }
    setV4UserPassword(db, userRow.user_id, newPassword);
    const token = deps.signToken({
      role: userRow.role as UserRole,
      actorName: userRow.name,
      linkedStudentId: userRow.linked_student_id ?? undefined,
      userId: userRow.user_id,
    });
    writeAuditLog(
      db,
      userRow.role,
      userRow.name,
      'CLAIM_INITIAL_PASSWORD',
      'v4_users',
      userRow.user_id,
      `Aktivasi kata sandi awal untuk ${userRow.email}`
    );
    res.json({
      session: {
        role: userRow.role as UserRole,
        actorName: userRow.name,
        token,
        linkedStudentId: userRow.linked_student_id ?? undefined,
        userId: userRow.user_id,
      } satisfies AuthSession,
    });
  });

  app.post('/api/v4/auth/login', authLimiter, (req, res) => {
    const mode = String(req.body?.mode || 'credentials');

    if (mode === 'student_quick') {
      const studentId = String(req.body?.studentId || '').trim();
      const user = listV4Users(db).find(
        (u) => u.role === 'student' && u.linked_student_id === studentId
      );
      if (!user) {
        res.status(404).json({ error: 'Akun siswa tidak ditemukan.' });
        return;
      }
      if (user.status !== 'ACTIVE') {
        res.status(403).json({ error: 'Akun siswa dinonaktifkan oleh sekolah.' });
        return;
      }
      if (user.has_password) {
        res.status(401).json({
          code: 'PASSWORD_REQUIRED',
          error: 'Akun siswa ini menggunakan kata sandi. Silakan masukkan kata sandi.',
        });
        return;
      }
      const token = deps.signToken({
        role: 'student',
        actorName: user.name,
        linkedStudentId: user.linked_student_id ?? undefined,
        userId: user.user_id,
      });
      res.json({
        session: {
          role: 'student',
          actorName: user.name,
          token,
          linkedStudentId: user.linked_student_id ?? undefined,
          userId: user.user_id,
        } satisfies AuthSession,
      });
      return;
    }

    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '').trim();
    if (!email || !password) {
      res.status(400).json({ error: 'Email akun dan kata sandi wajib diisi.' });
      return;
    }

    const userRow = getV4UserByEmailWithHash(db, email);
    if (!userRow) {
      res.status(401).json({ error: 'Email atau kata sandi tidak cocok.' });
      return;
    }
    if (userRow.status !== 'ACTIVE') {
      res.status(403).json({ error: 'Akun ini berstatus nonaktif. Hubungi Administrator Sekolah.' });
      return;
    }
    if (!userRow.password_hash || !userRow.password_salt) {
      res.status(412).json({
        code: 'PASSWORD_NOT_CLAIMED',
        userId: userRow.user_id,
        email: userRow.email,
        error: 'Akun belum memiliki kata sandi awal. Gunakan tombol Aktivasi Kata Sandi Pertama.',
      });
      return;
    }

    if (!verifyPasswordScrypt(password, userRow.password_salt, userRow.password_hash)) {
      res.status(401).json({ error: 'Email atau kata sandi tidak cocok.' });
      return;
    }

    const token = deps.signToken({
      role: userRow.role as UserRole,
      actorName: userRow.name,
      linkedStudentId: userRow.linked_student_id ?? undefined,
      userId: userRow.user_id,
    });
    writeAuditLog(
      db,
      userRow.role,
      userRow.name,
      'V4_LOGIN',
      'v4_users',
      userRow.user_id,
      `Login ke School Hub sebagai ${userRow.role}`
    );
    res.json({
      session: {
        role: userRow.role as UserRole,
        actorName: userRow.name,
        token,
        linkedStudentId: userRow.linked_student_id ?? undefined,
        userId: userRow.user_id,
      } satisfies AuthSession,
    });
  });

  app.post('/api/v4/auth/change-password', authLimiter, requireAuthenticatedV4, (req: V4AuthenticatedRequest, res) => {
    const userId = req.auth!.userId;
    if (!userId) {
      res.status(400).json({ error: 'Sesi pengguna V4 diperlukan untuk mengubah kata sandi.' });
      return;
    }
    const currentPassword = String(req.body?.currentPassword || '').trim();
    const newPassword = String(req.body?.newPassword || '').trim();
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }
    const targetUser = listV4Users(db).find((u) => u.user_id === userId);
    if (!targetUser) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }
    const withHash = getV4UserByEmailWithHash(db, targetUser.email);
    if (withHash?.password_hash && withHash.password_salt) {
      if (!verifyPasswordScrypt(currentPassword, withHash.password_salt, withHash.password_hash)) {
        res.status(401).json({ error: 'Kata sandi saat ini tidak sesuai.' });
        return;
      }
    }
    setV4UserPassword(db, userId, newPassword);
    writeAuditLog(db, req.auth!.role, req.auth!.actorName, 'CHANGE_PASSWORD', 'v4_users', userId, 'Mengubah kata sandi akun');
    res.json({ ok: true, message: 'Kata sandi berhasil diperbarui.' });
  });

  app.post('/api/v4/auth/forgot-password', authLimiter, (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Masukkan email akun yang terdaftar.' });
      return;
    }
    const user = listV4Users(db).find((u) => u.email.toLowerCase() === email);
    if (user) {
      db.prepare(`
        INSERT INTO v4_password_resets (request_id, email, user_name, status, requested_at, resolved_by)
        VALUES (?, ?, ?, 'PENDING', ?, NULL)
      `).run(
        `rst-${Date.now()}-${crypto.randomUUID().slice(0, 5)}`,
        user.email,
        user.name,
        new Date().toISOString()
      );
    }
    res.json({
      ok: true,
      message:
        'Jika email terdaftar, permintaan reset kata sandi telah dikirim ke Administrator Sekolah.',
    });
  });

  app.get('/api/v4/users', requireStaffV4, (_req, res) => {
    res.json({
      users: listV4Users(db),
      passwordResets: listPasswordResetsV4(db),
    });
  });

  app.post('/api/v4/users', requireAdminV4, (req: V4AuthenticatedRequest, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const role = String(req.body?.role || 'teacher') as V4ExtendedRole;
    const password = String(req.body?.password || '').trim();
    const linkedStudentId = req.body?.linked_student_id ? String(req.body.linked_student_id) : null;
    if (!name || !email) {
      res.status(400).json({ error: 'Nama dan email wajib diisi.' });
      return;
    }
    if (password && password.length < 6) {
      res.status(400).json({ error: 'Jika diisi, kata sandi minimal 6 karakter.' });
      return;
    }
    if (getV4UserByEmailWithHash(db, email)) {
      res.status(409).json({ error: 'Email sudah digunakan oleh akun lain.' });
      return;
    }
    const created = createV4User(db, {
      name,
      email,
      role,
      password: password || undefined,
      linked_student_id: linkedStudentId,
      assigned_class_ids: Array.isArray(req.body?.assigned_class_ids)
        ? req.body.assigned_class_ids
        : undefined,
    });
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'CREATE_V4_USER',
      'v4_users',
      created.user_id,
      `Membuat akun ${created.role}: ${created.email}`
    );
    res.status(201).json({ user: created, users: listV4Users(db) });
  });

  app.put('/api/v4/users/:id', requireAdminV4, (req: V4AuthenticatedRequest, res) => {
    const updated = updateV4UserStatusOrRole(db, req.params.id, {
      status: req.body?.status as AccountStatus | undefined,
      role: req.body?.role as V4ExtendedRole | undefined,
      name: req.body?.name ? String(req.body.name) : undefined,
      assigned_class_ids: Array.isArray(req.body?.assigned_class_ids)
        ? req.body.assigned_class_ids
        : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'UPDATE_V4_USER',
      'v4_users',
      updated.user_id,
      `Memperbarui akun ${updated.email} (status: ${updated.status}, role: ${updated.role})`
    );
    res.json({ user: updated, users: listV4Users(db) });
  });

  app.post('/api/v4/users/:id/reset-password', requireAdminV4, (req: V4AuthenticatedRequest, res) => {
    const newPassword = String(req.body?.newPassword || '').trim();
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }
    const target = listV4Users(db).find((u) => u.user_id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    setV4UserPassword(db, target.user_id, newPassword);
    db.prepare(`UPDATE v4_password_resets SET status = 'RESOLVED', resolved_by = ? WHERE LOWER(email) = LOWER(?)`).run(
      req.auth!.actorName,
      target.email
    );
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'ADMIN_RESET_PASSWORD',
      'v4_users',
      target.user_id,
      `Mereset kata sandi ${target.email}`
    );
    res.json({
      ok: true,
      users: listV4Users(db),
      passwordResets: listPasswordResetsV4(db),
    });
  });

  // --- 2. SCHOOL LEARNING HUB ---
  app.get('/api/v4/school', (_req, res) => {
    const school = getV4School(db);
    const classes = listV4Classes(db);
    const students = listStudents(db);
    const users = listV4Users(db);
    const projects = listProjectsV3(db);
    const presentations = listMpiPresentationsV4(db);
    const posts = listClassroomPostsV4(db);
    const smartSessions = listSmartSessionsV4(db);
    const eventsCount = Number(
      (db.prepare(`SELECT COUNT(*) as c FROM v4_learning_events`).get() as { c: number }).c
    );

    res.json({
      school,
      classes,
      hierarchy: {
        schoolName: school.name,
        academicYear: school.active_academic_year,
        semester: school.active_semester,
        gradesCount: new Set(classes.map((c) => c.grade)).size,
        classesCount: classes.length,
        subjectsCount: SUBJECT_ORDER.length,
        projectsCount: projects.length,
        mpiModulesCount: presentations.length,
        activitiesCount: posts.length + eventsCount,
        assessmentsCount: smartSessions.length + readFullAppState(db).attempts.length,
        studentsCount: students.length,
        teachersCount: users.filter((u) => u.role === 'teacher' || u.role === 'principal').length,
      },
    });
  });

  app.put('/api/v4/school', requireTeacherOrAdminActive, (req: V4AuthenticatedRequest, res) => {
    const updated = updateV4School(db, req.body ?? {});
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'UPDATE_V4_SCHOOL',
      'v4_schools',
      updated.school_id,
      `Memperbarui pengaturan School Hub (${updated.active_academic_year} ${updated.active_semester})`
    );
    res.json({ school: updated });
  });

  // --- 3. DIGITAL CLASSROOM & FEED ---
  app.get('/api/v4/classes', (req, res) => {
    const classId = req.query.class_id ? String(req.query.class_id) : undefined;
    res.json({
      classes: listV4Classes(db),
      posts: listClassroomPostsV4(db, classId),
    });
  });

  app.post('/api/v4/classes', requireTeacherOrAdminActive, (req: V4AuthenticatedRequest, res) => {
    const className = String(req.body?.class_name || '').trim();
    if (!className) {
      res.status(400).json({ error: 'Nama kelas wajib diisi.' });
      return;
    }
    const created = createV4Class(db, {
      class_name: className,
      grade: String(req.body?.grade || 'V'),
      academic_year: String(req.body?.academic_year || '2026/2027'),
      homeroom_teacher: String(req.body?.homeroom_teacher || req.auth!.actorName),
      subjects: Array.isArray(req.body?.subjects) ? req.body.subjects : undefined,
    });
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'CREATE_V4_CLASS',
      'classes',
      created.class_id,
      `Menambahkan kelas ${created.name}`
    );
    res.status(201).json({ classRecord: created, classes: listV4Classes(db) });
  });

  app.put('/api/v4/classes/:id', requireTeacherOrAdminActive, (req: V4AuthenticatedRequest, res) => {
    const existing = db
      .prepare(`SELECT class_id FROM classes WHERE class_id = ?`)
      .get(req.params.id) as { class_id: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Kelas tidak ditemukan.' });
      return;
    }
    const { class_name, grade, academic_year, homeroom_teacher, subjects } = req.body ?? {};
    db.prepare(`
      UPDATE classes SET
        class_name = COALESCE(?, class_name),
        grade = COALESCE(?, grade),
        academic_year = COALESCE(?, academic_year),
        homeroom_teacher = COALESCE(?, homeroom_teacher),
        subjects_json = COALESCE(?, subjects_json)
      WHERE class_id = ?
    `).run(
      class_name ?? null,
      grade ?? null,
      academic_year ?? null,
      homeroom_teacher ?? null,
      Array.isArray(subjects) ? JSON.stringify(subjects) : null,
      req.params.id
    );
    res.json({ classes: listV4Classes(db) });
  });

  app.delete('/api/v4/classes/:id', requireTeacherOrAdminActive, (req, res) => {
    if (req.params.id === 'cls-5-2026') {
      res.status(400).json({ error: 'Kelas V resmi utama tidak boleh dihapus.' });
      return;
    }
    db.prepare(`UPDATE students SET class_id = 'cls-5-2026' WHERE class_id = ?`).run(req.params.id);
    db.prepare(`DELETE FROM classes WHERE class_id = ?`).run(req.params.id);
    res.json({ classes: listV4Classes(db) });
  });

  app.post('/api/v4/classes/:id/members', requireTeacherOrAdminActive, (req: V4AuthenticatedRequest, res) => {
    const studentId = String(req.body?.student_id || '').trim();
    const action = req.body?.action === 'remove' ? 'remove' : 'assign';
    const updated = updateStudentInDb(
      db,
      studentId,
      { class_id: action === 'remove' ? null : req.params.id },
      { role: req.auth!.role, name: req.auth!.actorName }
    );
    if (!updated) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    res.json({ student: updated, classes: listV4Classes(db) });
  });

  app.post('/api/v4/classes/:id/posts', requireTeacherOrAdminActive, (req: V4AuthenticatedRequest, res) => {
    const { subject_id, post_type, title, content, attachment_url, allow_comments } = req.body ?? {};
    if (!String(title || '').trim() || !String(content || '').trim()) {
      res.status(400).json({ error: 'Judul dan isi postingan kelas wajib diisi.' });
      return;
    }
    const postId = `post-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    db.prepare(`
      INSERT INTO v4_classroom_posts (
        post_id, class_id, subject_id, post_type, title, content,
        attachment_url, allow_comments, created_by, author_role, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      postId,
      req.params.id,
      (subject_id || 'bahasa-indonesia') as SubjectId,
      (post_type || 'PENGUMUMAN') as ClassroomPostType,
      String(title).trim(),
      String(content).trim(),
      attachment_url ? String(attachment_url).trim() : null,
      allow_comments === false ? 0 : 1,
      req.auth!.actorName,
      req.auth!.role,
      new Date().toISOString()
    );
    res.status(201).json({ posts: listClassroomPostsV4(db, req.params.id) });
  });

  app.delete('/api/v4/classes/:classId/posts/:postId', requireTeacherOrAdminActive, (req, res) => {
    db.prepare(`DELETE FROM v4_classroom_posts WHERE post_id = ?`).run(req.params.postId);
    res.json({ posts: listClassroomPostsV4(db, req.params.classId) });
  });

  app.post('/api/v4/posts/:postId/comments', (req: V4AuthenticatedRequest, res) => {
    const post = listClassroomPostsV4(db).find((p) => p.post_id === req.params.postId);
    if (!post) {
      res.status(404).json({ error: 'Postingan kelas tidak ditemukan.' });
      return;
    }
    const school = getV4School(db);
    const isStaff = req.auth?.role === 'teacher' || req.auth?.role === 'admin' || req.auth?.role === 'principal';
    if (!isStaff && (!post.allow_comments || !school.settings.allow_student_comments)) {
      res.status(403).json({ error: 'Komentar siswa pada postingan ini sedang dinonaktifkan oleh guru.' });
      return;
    }
    const content = String(req.body?.content || '').trim();
    if (!content) {
      res.status(400).json({ error: 'Isi komentar wajib diisi.' });
      return;
    }
    const authorId = String(req.body?.author_id || req.auth?.userId || req.auth?.linkedStudentId || 'stu-guest');
    const authorName = String(req.body?.author_name || req.auth?.actorName || 'Siswa Kelas V');
    const authorRole = (req.auth?.role || 'student') as V4ExtendedRole;

    db.prepare(`
      INSERT INTO v4_post_comments (comment_id, post_id, author_id, author_name, author_role, content, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      `cmt-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
      post.post_id,
      authorId,
      authorName,
      authorRole,
      content,
      new Date().toISOString()
    );
    res.status(201).json({ posts: listClassroomPostsV4(db, post.class_id) });
  });

  app.post('/api/v4/posts/:postId/complete', (req, res) => {
    const studentId = String(req.body?.student_id || '').trim();
    if (!studentId) {
      res.status(400).json({ error: 'ID siswa wajib diisi.' });
      return;
    }
    const post = listClassroomPostsV4(db).find((p) => p.post_id === req.params.postId);
    if (!post) {
      res.status(404).json({ error: 'Postingan tidak ditemukan.' });
      return;
    }
    const existing = db
      .prepare(`SELECT 1 FROM v4_post_completions WHERE post_id = ? AND student_id = ?`)
      .get(post.post_id, studentId);
    if (!existing) {
      db.prepare(`INSERT INTO v4_post_completions (post_id, student_id, completed_at) VALUES (?, ?, ?)`).run(
        post.post_id,
        studentId,
        new Date().toISOString()
      );
      const cfg = getGamificationConfigV4(db);
      awardXpTransactionV4(db, studentId, `Menyelesaikan materi kelas: ${post.title}`, cfg.xp_per_material);
      logEventV4(studentId, 'CLASSROOM_POST_COMPLETE', post.subject_id, post.post_id, 120);
    }
    res.json({ posts: listClassroomPostsV4(db, post.class_id) });
  });

  // --- 4. SAHABAT BELAJAR AI (STUDENT TUTOR V4) ---
  app.get('/api/v4/tutor/conversations', (req, res) => {
    const studentId = String(req.query.student_id || '').trim();
    const convRows = (
      studentId
        ? db.prepare(`SELECT * FROM v4_conversations WHERE student_id = ? ORDER BY updated_at DESC`).all(studentId)
        : db.prepare(`SELECT * FROM v4_conversations ORDER BY updated_at DESC LIMIT 30`).all()
    ) as Array<Record<string, unknown>>;

    const conversations: V4Conversation[] = convRows.map((c) => ({
      conversation_id: String(c.conversation_id),
      student_id: String(c.student_id),
      subject_id: String(c.subject_id) as SubjectId,
      module_id: String(c.module_id),
      learning_objective: String(c.learning_objective),
      mode: String(c.mode) as AiTutorV4Mode,
      title: String(c.title),
      created_at: String(c.created_at),
      updated_at: String(c.updated_at),
    }));

    const activeConvId = req.query.conversation_id
      ? String(req.query.conversation_id)
      : conversations[0]?.conversation_id;

    const messages: V4ChatMessage[] = activeConvId
      ? (
          db
            .prepare(`SELECT * FROM v4_messages WHERE conversation_id = ? ORDER BY created_at ASC`)
            .all(activeConvId) as Array<Record<string, unknown>>
        ).map((m) => ({
          message_id: String(m.message_id),
          conversation_id: String(m.conversation_id),
          role: String(m.role) as 'user' | 'assistant',
          content: String(m.content),
          hint_level: m.hint_level ? (Number(m.hint_level) as 1 | 2 | 3) : undefined,
          source_grounded: Boolean(m.source_grounded),
          source_label: m.source_label ? String(m.source_label) : undefined,
          image_caption: m.image_caption ? String(m.image_caption) : null,
          created_at: String(m.created_at),
        }))
      : [];

    res.json({ conversations, messages });
  });

  app.post('/api/v4/tutor/conversations', (req, res) => {
    const { student_id, subject_id, module_id, learning_objective, mode, title } = req.body ?? {};
    if (!student_id || !subject_id) {
      res.status(400).json({ error: 'student_id dan subject_id wajib diisi.' });
      return;
    }
    const now = new Date().toISOString();
    const convId = `conv-${Date.now()}-${crypto.randomUUID().slice(0, 5)}`;
    const subj = SUBJECT_MAP[subject_id as SubjectId];
    db.prepare(`
      INSERT INTO v4_conversations (conversation_id, student_id, subject_id, module_id, learning_objective, mode, title, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      convId,
      String(student_id),
      String(subject_id),
      String(module_id || `mod-${subject_id}`),
      String(learning_objective || subj?.module.learningObjectives[0] || ''),
      String(mode || 'EXPLAIN'),
      String(title || `Belajar ${subj?.shortName || subject_id}`),
      now,
      now
    );

    const welcomeId = `msg-${Date.now()}-w`;
    db.prepare(`
      INSERT INTO v4_messages (message_id, conversation_id, role, content, hint_level, source_grounded, source_label, image_caption, created_at)
      VALUES (?, ?, 'assistant', ?, NULL, 1, ?, NULL, ?)
    `).run(
      welcomeId,
      convId,
      `Halo! Aku Sahabat Belajar AI untuk ${subj?.name || subject_id}. Pilih mode Explain, Hint Bertahap, Latihan, Quiz Me, atau tanya isi materi agar kita belajar bersama langkah demi langkah!`,
      `Modul Resmi ${subj?.shortName || subject_id}`,
      now
    );

    res.status(201).json({ conversation_id: convId });
  });

  app.post('/api/v4/tutor/messages', aiLimiter, async (req, res) => {
    const {
      conversationId,
      studentId,
      subjectId,
      mode,
      message,
      hintLevel,
      imageCaption,
      practiceCount,
    } = req.body ?? {};

    const cleanMessage = String(message || '').trim();
    const cleanStudentId = String(studentId || '').trim();
    const cleanSubjectId = String(subjectId || 'bahasa-indonesia') as SubjectId;
    const activeMode = String(mode || 'EXPLAIN') as AiTutorV4Mode;

    if (!cleanStudentId || !cleanMessage) {
      res.status(400).json({ error: 'Siswa dan pesan wajib diisi.' });
      return;
    }
    const student = getStudentById(db, cleanStudentId);
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }

    const now = new Date().toISOString();
    let targetConvId = conversationId ? String(conversationId) : '';
    if (!targetConvId) {
      targetConvId = `conv-${Date.now()}-${crypto.randomUUID().slice(0, 5)}`;
      db.prepare(`
        INSERT INTO v4_conversations (conversation_id, student_id, subject_id, module_id, learning_objective, mode, title, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        targetConvId,
        cleanStudentId,
        cleanSubjectId,
        `mod-${cleanSubjectId}`,
        SUBJECT_MAP[cleanSubjectId]?.module.learningObjectives[0] || '',
        activeMode,
        cleanMessage.slice(0, 48),
        now,
        now
      );
    }

    const userMsgId = `msg-${Date.now()}-u`;
    db.prepare(`
      INSERT INTO v4_messages (message_id, conversation_id, role, content, hint_level, source_grounded, source_label, image_caption, created_at)
      VALUES (?, ?, 'user', ?, NULL, 1, NULL, ?, ?)
    `).run(userMsgId, targetConvId, cleanMessage, imageCaption ? String(imageCaption) : null, now);

    // Child safety filter
    const safety = checkChildSafeTutorPrompt(cleanMessage);
    const school = getV4School(db);
    let replyText = '';
    let nextHint: 1 | 2 | 3 | undefined = undefined;
    let sourceGrounded = true;
    let sourceLabel = `Materi ${SUBJECT_MAP[cleanSubjectId]?.shortName || cleanSubjectId}`;
    let aiEngine = 'local-grounded';

    if (!safety.safe) {
      replyText = safety.reason!;
      sourceGrounded = true;
      sourceLabel = 'Pelindung Keamanan Anak SD';
    } else {
      const state = readFullAppState(db);
      const customMat = state.customMaterials?.[cleanSubjectId];
      const customConcept = customMat?.coreConcepts?.[0];
      const customSummary = customConcept
        ? `${customConcept.heading}: ${customConcept.summary}`
        : customMat?.apersepsi;
      const sourceContext = findSourceGroundedContext({
        subjectId: cleanSubjectId,
        query: `${cleanMessage} ${imageCaption || ''}`,
        indicators: listIndicatorsV3(db, 'proj-asas-2026'),
        documents: listDocumentsV3(db, 'proj-asas-2026'),
        customMaterialSummary: customSummary,
      });

      sourceLabel = sourceContext.sourceLabel;
      const safeProfile = sanitizeStudentForAi(student);
      const ai = deps.getGeminiClient();

      const det = buildDeterministicTutorReply({
        studentFirstName: safeProfile.first_name,
        subjectId: cleanSubjectId,
        mode: activeMode,
        message: cleanMessage,
        hintLevel: hintLevel ? (Number(hintLevel) as 1 | 2 | 3) : undefined,
        sourceContext,
        allowGeneralKnowledge: school.settings.ai_tutor_allow_general_knowledge,
      });

      replyText = det.reply;
      nextHint = det.nextHintLevel;
      sourceGrounded = det.sourceGrounded;

      // Grounded Gemini enhancement when key is configured and safety/source rules permit
      if (ai && (sourceContext.matched || activeMode !== 'ASK_MATERIAL' || school.settings.ai_tutor_allow_general_knowledge)) {
        try {
          const hintDirective =
            activeMode === 'HINT'
              ? `Mode HINT level ${hintLevel || 1}: JANGAN langsung memberi jawaban akhir. Beri petunjuk bertahap saja.`
              : '';
          const practiceDirective =
            activeMode === 'PRACTICE'
              ? `Buatkan ${Number(practiceCount) || 5} soal latihan singkat atau langkah latihan terstruktur.`
              : '';
          const response = await withTimeout(
            ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: `Kamu adalah Sahabat Belajar AI yang ramah untuk siswa SD Negeri 1 Pujiharjo kelas 5.
Siswa (non-sensitif): ${safeProfile.first_name}
Mata pelajaran: ${SUBJECT_MAP[cleanSubjectId]?.name || cleanSubjectId}
Mode: ${activeMode}. ${hintDirective} ${practiceDirective}
Sumber Materi Resmi Kelas (WAJIB dipatuhi, jangan mengarang isi buku jika tidak ada):
${sourceContext.snippets.join('\n') || 'Tidak ditemukan potongan khusus di dokumen kelas.'}
${imageCaption ? `Konteks lampiran foto catatan siswa: ${imageCaption}` : ''}
Pertanyaan/Pesan siswa: "${cleanMessage}"

Aturan ketat:
- Bahasa Indonesia ramah anak SD kelas V, sederhana, suportif, maksimal 3 paragraf singkat.
- Jika pertanyaan meminta fakta buku yang tidak ada pada sumber di atas, nyatakan dengan jujur bahwa informasi tersebut belum ada di materi kelas.`,
            }),
            6000
          );
          if (response.text?.trim()) {
            replyText = response.text.trim();
            aiEngine = 'gemini-4-hydrogen';
          }
        } catch {
          aiEngine = 'local-grounded-fallback';
        }
      }
    }

    const botTime = new Date(Date.now() + 5).toISOString();
    const botMsgId = `msg-${Date.now()}-a`;
    db.prepare(`
      INSERT INTO v4_messages (message_id, conversation_id, role, content, hint_level, source_grounded, source_label, image_caption, created_at)
      VALUES (?, ?, 'assistant', ?, ?, ?, ?, NULL, ?)
    `).run(
      botMsgId,
      targetConvId,
      replyText,
      nextHint ?? null,
      sourceGrounded ? 1 : 0,
      sourceLabel,
      botTime
    );
    db.prepare(`UPDATE v4_conversations SET mode = ?, updated_at = ? WHERE conversation_id = ?`).run(
      activeMode,
      botTime,
      targetConvId
    );
    logEventV4(cleanStudentId, `AI_TUTOR_${activeMode}`, cleanSubjectId, targetConvId, 90);

    const messages = db
      .prepare(`SELECT * FROM v4_messages WHERE conversation_id = ? ORDER BY created_at ASC`)
      .all(targetConvId) as Array<Record<string, unknown>>;

    res.json({
      conversation_id: targetConvId,
      aiEngine,
      nextHintLevel: nextHint,
      messages: messages.map((m) => ({
        message_id: String(m.message_id),
        conversation_id: String(m.conversation_id),
        role: String(m.role),
        content: String(m.content),
        hint_level: m.hint_level ? Number(m.hint_level) : undefined,
        source_grounded: Boolean(m.source_grounded),
        source_label: m.source_label ? String(m.source_label) : undefined,
        image_caption: m.image_caption ? String(m.image_caption) : null,
        created_at: String(m.created_at),
      })),
    });
  });

  // --- 5. GURU AI ASSISTANT ---
  app.get('/api/v4/teacher-ai/drafts', requireTeacherOrAdminActive, (_req, res) => {
    const rows = db
      .prepare(`SELECT * FROM v4_teacher_drafts ORDER BY updated_at DESC`)
      .all() as Array<Record<string, unknown>>;
    res.json({ drafts: rows });
  });

  app.post('/api/v4/teacher-ai/generate', aiLimiter, requireTeacherOrAdminActive, async (req: V4AuthenticatedRequest, res) => {
    const subjectId = String(req.body?.subjectId || 'bahasa-indonesia') as SubjectId;
    const classId = String(req.body?.classId || 'cls-5-2026');
    const material = String(req.body?.material || '').trim();
    const objective = String(req.body?.objective || '').trim();
    const indicator = String(req.body?.indicator || '').trim();
    const durationMinutes = Math.max(10, Number(req.body?.durationMinutes || 35));
    const activityType = String(req.body?.activityType || 'RPP & Aktivitas Interaktif');
    const difficulty = String(req.body?.difficulty || 'Sedang (L2)');

    if (!material) {
      res.status(400).json({ error: 'Topik materi wajib diisi.' });
      return;
    }

    const cls = listV4Classes(db).find((c) => c.class_id === classId);
    const className = cls?.name || 'Kelas V';

    let content = buildTeacherAssistantDraftV4({
      subjectId,
      className,
      material,
      objective: objective || `Memahami ${material}`,
      indicator: indicator || `Indikator kisi-kisi ${material}`,
      durationMinutes,
      activityType,
      difficulty,
    });
    let aiEngine = 'local-pedagogy';

    const ai = deps.getGeminiClient();
    if (ai) {
      try {
        const resp = await withTimeout(
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Kamu adalah Guru AI Assistant profesional untuk SD Negeri 1 Pujiharjo (Kec. Tirtoyudo, Kab. Malang).
Susun draf siap edit untuk guru dengan detail:
- Mata Pelajaran: ${SUBJECT_MAP[subjectId]?.name || subjectId}
- Kelas: ${className}
- Materi: ${material}
- Tujuan Pembelajaran: ${objective || material}
- Indikator: ${indicator || material}
- Durasi: ${durationMinutes} menit
- Jenis Keluaran: ${activityType}
- Tingkat Kesulitan: ${difficulty}

Format rapi berbahasa Indonesia meliputi: Ringkasan Tujuan, Langkah Kegiatan (Pendahuluan, Inti, Penutup), Diferensiasi/Remedial-Pengayaan, dan Rubrik Penilaian.`,
          }),
          6000
        );
        if (resp.text?.trim()) {
          content = resp.text.trim();
          aiEngine = 'gemini-4-hydrogen';
        }
      } catch {
        aiEngine = 'local-pedagogy-fallback';
      }
    }

    const now = new Date().toISOString();
    const draftId = `drf-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    const title = `${activityType}: ${material}`;
    db.prepare(`
      INSERT INTO v4_teacher_drafts (draft_id, subject_id, title, activity_type, content, created_by, assigned_post_id, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, NULL, ?)
    `).run(draftId, subjectId, title, activityType, content, req.auth!.actorName, now);

    const drafts = db.prepare(`SELECT * FROM v4_teacher_drafts ORDER BY updated_at DESC`).all();
    res.status(201).json({
      aiEngine,
      draft: drafts.find((d: Record<string, unknown>) => d.draft_id === draftId),
      drafts,
    });
  });

  app.put('/api/v4/teacher-ai/drafts/:id', requireTeacherOrAdminActive, (req, res) => {
    const title = req.body?.title ? String(req.body.title).trim() : null;
    const content = req.body?.content ? String(req.body.content) : null;
    db.prepare(`
      UPDATE v4_teacher_drafts SET
        title = COALESCE(?, title),
        content = COALESCE(?, content),
        updated_at = ?
      WHERE draft_id = ?
    `).run(title, content, new Date().toISOString(), req.params.id);
    const drafts = db.prepare(`SELECT * FROM v4_teacher_drafts ORDER BY updated_at DESC`).all();
    res.json({ drafts });
  });

  app.post('/api/v4/teacher-ai/drafts/:id/assign', requireTeacherOrAdminActive, (req: V4AuthenticatedRequest, res) => {
    const draft = db
      .prepare(`SELECT * FROM v4_teacher_drafts WHERE draft_id = ?`)
      .get(req.params.id) as Record<string, unknown> | undefined;
    if (!draft) {
      res.status(404).json({ error: 'Draf tidak ditemukan.' });
      return;
    }
    const classId = String(req.body?.classId || 'cls-5-2026');
    const postType = (req.body?.postType || 'MATERI') as ClassroomPostType;
    const postId = `post-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO v4_classroom_posts (
        post_id, class_id, subject_id, post_type, title, content,
        attachment_url, allow_comments, created_by, author_role, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, 1, ?, ?, ?)
    `).run(
      postId,
      classId,
      String(draft.subject_id),
      postType,
      String(draft.title),
      String(draft.content),
      req.auth!.actorName,
      req.auth!.role,
      now
    );

    db.prepare(`UPDATE v4_teacher_drafts SET assigned_post_id = ?, updated_at = ? WHERE draft_id = ?`).run(
      postId,
      now,
      req.params.id
    );

    res.json({
      postId,
      drafts: db.prepare(`SELECT * FROM v4_teacher_drafts ORDER BY updated_at DESC`).all(),
      posts: listClassroomPostsV4(db, classId),
    });
  });

  // --- 6. ENHANCED ASSIGNMENTS & DIGITAL PjBL ---
  app.get('/api/v4/assignments-v4', (_req, res) => {
    const assignments = listAssignments(db);
    const submissions = listSubmissions(db);
    const extrasA = db.prepare(`SELECT * FROM v4_assignment_extras`).all() as Array<Record<string, unknown>>;
    const extrasS = db.prepare(`SELECT * FROM v4_submission_extras`).all() as Array<Record<string, unknown>>;

    res.json({
      assignments: assignments.map((a) => {
        const ex = extrasA.find((e) => e.assignment_id === a.assignment_id);
        return {
          ...a,
          rubric: ex ? String(ex.rubric) : '',
          submission_type: ex ? String(ex.submission_type) : 'TEXT_OR_LINK',
          attachment_label: ex?.attachment_label ? String(ex.attachment_label) : null,
        };
      }),
      submissions: submissions.map((s) => {
        const ex = extrasS.find((e) => e.submission_id === s.submission_id);
        return {
          ...s,
          v4_status: ex ? String(ex.v4_status) : s.status,
          attachment_name: ex?.attachment_name ? String(ex.attachment_name) : null,
          attachment_link: ex?.attachment_link ? String(ex.attachment_link) : null,
        };
      }),
    });
  });

  app.post('/api/v4/assignments-v4', requireTeacherOrAdminActive, (req: V4AuthenticatedRequest, res) => {
    const {
      class_id,
      subject_id,
      title,
      description,
      due_date,
      assignment_type,
      rubric,
      submission_type,
      attachment_label,
    } = req.body ?? {};
    if (!title || !subject_id) {
      res.status(400).json({ error: 'Judul tugas dan mata pelajaran wajib diisi.' });
      return;
    }
    const id = `asg-${Date.now()}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO assignments (
        assignment_id, class_id, subject_id, title, description,
        target_type, target_student_ids_json, due_date, assignment_type, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, 'CLASS', '[]', ?, ?, ?, ?)
    `).run(
      id,
      class_id || 'cls-5-2026',
      subject_id,
      String(title).trim(),
      String(description || '').trim(),
      due_date || now.slice(0, 10),
      assignment_type || 'LMS_TASK',
      req.auth!.actorName,
      now
    );
    db.prepare(`
      INSERT OR REPLACE INTO v4_assignment_extras (assignment_id, rubric, submission_type, attachment_label)
      VALUES (?, ?, ?, ?)
    `).run(id, String(rubric || ''), String(submission_type || 'TEXT_OR_LINK'), attachment_label || null);

    res.status(201).json({ assignment_id: id });
  });

  app.post('/api/v4/assignments-v4/:id/submit', (req, res) => {
    const { student_id, submission_text, attachment_name, attachment_link } = req.body ?? {};
    if (!student_id || !String(submission_text || '').trim()) {
      res.status(400).json({ error: 'ID siswa dan isi jawaban wajib diisi.' });
      return;
    }
    const asg = listAssignments(db).find((a) => a.assignment_id === req.params.id);
    if (!asg) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    const now = new Date().toISOString();
    const isLate = now.slice(0, 10) > asg.due_date;
    const v4Status = isLate ? 'LATE' : 'SUBMITTED';

    const existing = db
      .prepare(`SELECT submission_id FROM assignment_submissions WHERE assignment_id = ? AND student_id = ?`)
      .get(req.params.id, student_id) as { submission_id: string } | undefined;

    const subId = existing?.submission_id || `sub-${Date.now()}`;
    if (existing) {
      db.prepare(
        `UPDATE assignment_submissions SET submission_text = ?, status = 'SUBMITTED', submitted_at = ? WHERE submission_id = ?`
      ).run(String(submission_text).trim(), now, subId);
    } else {
      db.prepare(
        `INSERT INTO assignment_submissions (submission_id, assignment_id, student_id, status, submission_text, score, feedback, submitted_at)
         VALUES (?, ?, ?, 'SUBMITTED', ?, NULL, NULL, ?)`
      ).run(subId, req.params.id, student_id, String(submission_text).trim(), now);
      const cfg = getGamificationConfigV4(db);
      awardXpTransactionV4(db, student_id, `Mengumpulkan Tugas: ${asg.title}`, cfg.xp_per_assignment);
    }

    db.prepare(`
      INSERT OR REPLACE INTO v4_submission_extras (submission_id, v4_status, attachment_name, attachment_link)
      VALUES (?, ?, ?, ?)
    `).run(subId, v4Status, attachment_name || null, attachment_link || null);

    logEventV4(student_id, 'ASSIGNMENT_SUBMIT', asg.subject_id, asg.assignment_id, 180);
    res.json({ submission_id: subId, v4_status: v4Status });
  });

  app.put('/api/v4/assignments-v4/submissions/:id/review', requireTeacherOrAdminActive, (req: V4AuthenticatedRequest, res) => {
    const score = req.body?.score !== undefined ? Number(req.body.score) : null;
    const feedback = String(req.body?.feedback || '').trim();
    const v4Status = String(req.body?.v4_status || 'REVIEWED');
    if (score !== null && (Number.isNaN(score) || score < 0 || score > 100)) {
      res.status(400).json({ error: 'Nilai harus 0–100.' });
      return;
    }
    db.prepare(`UPDATE assignment_submissions SET score = COALESCE(?, score), feedback = ?, status = 'GRADED' WHERE submission_id = ?`).run(
      score,
      feedback || 'Sudah diperiksa oleh guru.',
      req.params.id
    );
    db.prepare(`
      INSERT INTO v4_submission_extras (submission_id, v4_status, attachment_name, attachment_link)
      VALUES (?, ?, NULL, NULL)
      ON CONFLICT(submission_id) DO UPDATE SET v4_status = excluded.v4_status
    `).run(req.params.id, v4Status);
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'REVIEW_ASSIGNMENT_V4',
      'assignment_submissions',
      req.params.id,
      `Status ${v4Status}, nilai ${score ?? '-'}`
    );
    res.json({ ok: true });
  });

  app.post('/api/v4/assignments-v4/submissions/:id/ai-feedback', aiLimiter, requireTeacherOrAdminActive, async (req, res) => {
    const sub = listSubmissions(db).find((s) => s.submission_id === req.params.id);
    if (!sub) {
      res.status(404).json({ error: 'Pengumpulan tidak ditemukan.' });
      return;
    }
    const asg = listAssignments(db).find((a) => a.assignment_id === sub.assignment_id);
    const rubric = String(req.body?.rubric || '');
    let draftFeedback = `Terima kasih sudah mengumpulkan "${asg?.title || 'tugas'}". Jawabanmu sudah mengarah ke konsep utama. Tambahkan 1 contoh konkret dari sekitar lingkunganmu agar makin lengkap!`;

    const ai = deps.getGeminiClient();
    if (ai) {
      try {
        const resp = await withTimeout(
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Buat draf umpan balik guru yang membangun (2-3 kalimat, ramah anak kelas 5 SD) untuk tugas "${asg?.title || ''}".
Rubrik: ${rubric || 'Ketepatan isi & kejelasan'}
Jawaban siswa: "${sub.submission_text}"`,
          }),
          5000
        );
        if (resp.text?.trim()) draftFeedback = resp.text.trim();
      } catch {
        // deterministic fallback
      }
    }
    res.json({ draftFeedback });
  });

  // PjBL Teams & Milestones
  app.get('/api/v4/pjbl/teams', (_req, res) => {
    res.json({ teams: listProjectTeamsV4(db) });
  });

  app.post('/api/v4/pjbl/teams', requireTeacherOrAdminActive, (req: V4AuthenticatedRequest, res) => {
    const { class_id, subject_id, title, description, learning_objectives, mode, member_ids, deliverable, rubric, due_date } =
      req.body ?? {};
    if (!title || !subject_id) {
      res.status(400).json({ error: 'Judul proyek dan mata pelajaran wajib diisi.' });
      return;
    }
    const teamId = `team-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO v4_project_teams (
        team_id, project_id, class_id, subject_id, title, description,
        learning_objectives, mode, member_ids_json, deliverable, rubric, due_date, created_by, created_at
      ) VALUES (?, 'proj-asas-2026', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      teamId,
      class_id || 'cls-5-2026',
      subject_id,
      String(title).trim(),
      String(description || '').trim(),
      String(learning_objectives || '').trim(),
      mode || 'GROUP',
      JSON.stringify(Array.isArray(member_ids) ? member_ids : []),
      String(deliverable || 'Laporan & Produk Karya').trim(),
      String(rubric || 'Kerjasama, Ketepatan Konsep, Presentasi').trim(),
      due_date || now.slice(0, 10),
      req.auth!.actorName,
      now
    );

    // Seed 2 starter milestones
    const insM = db.prepare(`
      INSERT INTO v4_project_milestones (milestone_id, project_id, team_id, title, status, progress_note, reflection_note, attachment_label, due_date, updated_at)
      VALUES (?, 'proj-asas-2026', ?, ?, 'PLANNED', '', '', NULL, ?, ?)
    `);
    insM.run(`ms-${Date.now()}-1`, teamId, 'Tahap 1: Perencanaan & Pengumpulan Data', due_date || now.slice(0, 10), now);
    insM.run(`ms-${Date.now()}-2`, teamId, 'Tahap 2: Pembuatan Karya & Refleksi', due_date || now.slice(0, 10), now);

    res.status(201).json({ teams: listProjectTeamsV4(db) });
  });

  app.put('/api/v4/pjbl/milestones/:id', (req: V4AuthenticatedRequest, res) => {
    const { status, progress_note, reflection_note, attachment_label, student_id } = req.body ?? {};
    const isStaff = req.auth?.role === 'teacher' || req.auth?.role === 'admin';
    const nextStatus = status === 'APPROVED' && !isStaff ? 'SUBMITTED' : status;

    db.prepare(`
      UPDATE v4_project_milestones SET
        status = COALESCE(?, status),
        progress_note = COALESCE(?, progress_note),
        reflection_note = COALESCE(?, reflection_note),
        attachment_label = COALESCE(?, attachment_label),
        updated_at = ?
      WHERE milestone_id = ?
    `).run(
      nextStatus ?? null,
      progress_note ?? null,
      reflection_note ?? null,
      attachment_label ?? null,
      new Date().toISOString(),
      req.params.id
    );

    if (student_id && (nextStatus === 'SUBMITTED' || nextStatus === 'APPROVED')) {
      const cfg = getGamificationConfigV4(db);
      awardXpTransactionV4(db, String(student_id), 'Progres Milestone Proyek PjBL', Math.round(cfg.xp_per_project / 2));
    }
    res.json({ teams: listProjectTeamsV4(db) });
  });

  // --- 7. SMART ASSESSMENT ENGINE ---
  app.get('/api/v4/smart-assessments', (req, res) => {
    const studentId = req.query.student_id ? String(req.query.student_id) : undefined;
    res.json({ sessions: listSmartSessionsV4(db, studentId) });
  });

  app.post('/api/v4/smart-assessments/start', (req, res) => {
    const studentId = String(req.body?.student_id || '').trim();
    const subjectId = String(req.body?.subject_id || 'ipas') as SubjectId;
    const kind = String(req.body?.kind || 'FORMATIVE') as SmartAssessmentKind;
    const adaptiveMode = req.body?.adaptive_mode !== false;
    const targetCount = Math.max(3, Math.min(20, Number(req.body?.question_count || 6)));
    const initialLevel = (req.body?.initial_level || 'L2') as 'L1' | 'L2' | 'L3';
    const indicatorFilter = req.body?.indicator_filter ? String(req.body.indicator_filter) : undefined;

    if (!studentId || !SUBJECT_MAP[subjectId]) {
      res.status(400).json({ error: 'student_id dan subject_id valid wajib diisi.' });
      return;
    }

    const bank = getQuestionsBySubject(subjectId);
    const pool = buildSmartQuestionPool(subjectId, bank, { indicator_filter: indicatorFilter });
    const firstQuestion = selectNextAdaptiveQuestion({
      pool,
      answeredIds: new Set(),
      targetLevel: initialLevel,
      preferredType: 'MATCHING',
    });
    if (!firstQuestion) {
      res.status(404).json({ error: 'Bank soal untuk filter ini tidak tersedia.' });
      return;
    }

    const sessionId = `sa-${Date.now()}-${crypto.randomUUID().slice(0, 5)}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO v4_smart_assessments (
        session_id, student_id, subject_id, kind, adaptive_mode, status,
        score, current_level, target_count, config_json, started_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, 'ACTIVE', 0, ?, ?, ?, ?, NULL)
    `).run(
      sessionId,
      studentId,
      subjectId,
      kind,
      adaptiveMode ? 1 : 0,
      initialLevel,
      targetCount,
      JSON.stringify({ indicator_filter: indicatorFilter ?? '' }),
      now
    );

    const session = listSmartSessionsV4(db, studentId).find((s) => s.session_id === sessionId)!;
    res.status(201).json({
      session,
      currentQuestion: sanitizeSmartQuestionForClient(firstQuestion),
    });
  });

  app.post('/api/v4/smart-assessments/:sessionId/answer', (req, res) => {
    const row = db
      .prepare(`SELECT * FROM v4_smart_assessments WHERE session_id = ?`)
      .get(req.params.sessionId) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Sesi Smart Assessment tidak ditemukan.' });
      return;
    }
    if (row.status === 'COMPLETED') {
      res.status(400).json({ error: 'Sesi penilaian ini sudah selesai.' });
      return;
    }

    const subjectId = String(row.subject_id) as SubjectId;
    const configJson = JSON.parse(String(row.config_json || '{}')) as { indicator_filter?: string };
    const bank = getQuestionsBySubject(subjectId);
    const pool = buildSmartQuestionPool(subjectId, bank, {
      indicator_filter: configJson.indicator_filter,
    });

    const questionId = String(req.body?.question_id || '');
    const question = pool.find((q) => q.id === questionId);
    if (!question) {
      res.status(404).json({ error: 'Soal tidak ditemukan dalam sesi ini.' });
      return;
    }

    const responsePayload = req.body?.response as SmartResponsePayload | undefined;
    const evalResult = evaluateSmartQuestionResponse(question, responsePayload);
    const currentLevel = String(row.current_level) as 'L1' | 'L2' | 'L3' | 'L4';
    const adaptiveMode = Boolean(row.adaptive_mode);
    const step = adaptiveMode
      ? stepCognitiveLevel(currentLevel, evalResult.isCorrect)
      : {
          nextLevel: currentLevel,
          ruleTrace: `Mode Tetap (${currentLevel}): tingkat kesulitan dipertahankan sesuai konfigurasi guru.`,
        };

    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO v4_question_responses (
        response_id, session_id, question_id, question_type, difficulty,
        response_json, score, max_score, is_correct, rule_trace, answered_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `qr-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
      req.params.sessionId,
      question.id,
      question.type,
      question.levelKognitif,
      JSON.stringify(responsePayload ?? null),
      evalResult.score,
      evalResult.maxScore,
      evalResult.isCorrect ? 1 : 0,
      step.ruleTrace,
      now
    );

    const allResponses = db
      .prepare(`SELECT question_id, score, max_score FROM v4_question_responses WHERE session_id = ?`)
      .all(req.params.sessionId) as Array<{ question_id: string; score: number; max_score: number }>;

    const answeredIds = new Set(allResponses.map((r) => r.question_id));
    const targetCount = Number(row.target_count);
    const totalEarned = allResponses.reduce((s, r) => s + r.score, 0);
    const totalMax = Math.max(1, allResponses.reduce((s, r) => s + r.max_score, 0));
    const percentageScore = Math.round((totalEarned / totalMax) * 100);

    let nextQuestion: ReturnType<typeof sanitizeSmartQuestionForClient> | null = null;
    if (allResponses.length >= targetCount) {
      db.prepare(`
        UPDATE v4_smart_assessments SET status = 'COMPLETED', score = ?, current_level = ?, completed_at = ?
        WHERE session_id = ?
      `).run(percentageScore, step.nextLevel, now, req.params.sessionId);

      const cfg = getGamificationConfigV4(db);
      awardXpTransactionV4(
        db,
        String(row.student_id),
        `Smart Assessment ${String(row.kind)} (${SUBJECT_MAP[subjectId]?.shortName})`,
        cfg.xp_per_quiz
      );
      logEventV4(String(row.student_id), `SMART_ASSESSMENT_${String(row.kind)}`, subjectId, req.params.sessionId, 240);
    } else {
      const nextPreferred =
        allResponses.length === 1
          ? 'DRAG_DROP'
          : allResponses.length === 2
            ? 'NUMERIC'
            : allResponses.length === 3
              ? 'SHORT_ANSWER'
              : allResponses.length === 4
                ? 'ESSAY'
                : undefined;
      const picked = selectNextAdaptiveQuestion({
        pool,
        answeredIds,
        targetLevel: step.nextLevel,
        preferredType: nextPreferred,
      });
      if (picked) {
        nextQuestion = sanitizeSmartQuestionForClient(picked);
        db.prepare(`UPDATE v4_smart_assessments SET score = ?, current_level = ? WHERE session_id = ?`).run(
          percentageScore,
          step.nextLevel,
          req.params.sessionId
        );
      } else {
        db.prepare(`
          UPDATE v4_smart_assessments SET status = 'COMPLETED', score = ?, current_level = ?, completed_at = ?
          WHERE session_id = ?
        `).run(percentageScore, step.nextLevel, now, req.params.sessionId);
      }
    }

    const updatedSession = listSmartSessionsV4(db, String(row.student_id)).find(
      (s) => s.session_id === req.params.sessionId
    )!;

    res.json({
      evaluation: {
        ...evalResult,
        ruleTrace: step.ruleTrace,
        nextLevel: step.nextLevel,
      },
      nextQuestion,
      session: updatedSession,
    });
  });

  // --- 8. INDIVIDUAL LEARNING PATH ---
  app.get('/api/v4/learning-path', (req, res) => {
    const studentId = String(req.query.student_id || 'stu-k5-01');
    const subjectId = String(req.query.subject_id || 'ipas') as SubjectId;
    const student = getStudentById(db, studentId);
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    const state = readFullAppState(db);
    const thresholds = getLearningPathThresholdsV4(db);
    const smartPreTests = listSmartSessionsV4(db, studentId).filter(
      (s) => s.subject_id === subjectId && s.status === 'COMPLETED'
    );
    const pathData = buildIndividualLearningPath({
      student,
      subjectId,
      projectId: 'proj-asas-2026',
      attempts: state.attempts,
      thresholds,
      diagnosticScore: smartPreTests[0]?.score ?? null,
    });

    res.json({ learningPath: pathData, thresholds });
  });

  app.put('/api/v4/learning-path/thresholds', requireTeacherOrAdminActive, (req: V4AuthenticatedRequest, res) => {
    const masteredMin = Number(req.body?.mastered_min ?? 90);
    const strongMin = Number(req.body?.strong_min ?? 80);
    const developingMin = Number(req.body?.developing_min ?? 70);
    if (
      masteredMin <= strongMin ||
      strongMin <= developingMin ||
      developingMin < 30 ||
      masteredMin > 100
    ) {
      res.status(400).json({
        error: 'Ambang tidak valid. Pastikan Mastered > Strong > Developing (contoh: 90 > 80 > 70).',
      });
      return;
    }
    db.prepare(`
      UPDATE v4_learning_path_thresholds SET
        mastered_min = ?, strong_min = ?, developing_min = ?, updated_at = ?
      WHERE config_id = 'default'
    `).run(masteredMin, strongMin, developingMin, new Date().toISOString());

    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'UPDATE_LP_THRESHOLDS',
      'v4_learning_path_thresholds',
      'default',
      `Ambang Learning Path: ${masteredMin}/${strongMin}/${developingMin}`
    );
    res.json({ thresholds: getLearningPathThresholdsV4(db) });
  });

  // --- 9. GAMIFICATION ENGINE ---
  app.get('/api/v4/gamification', (req, res) => {
    const studentId = String(req.query.student_id || 'stu-k5-01');
    const students = listStudents(db);
    const student = students.find((s) => s.student_id === studentId) ?? students[0];
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }

    const cfg = getGamificationConfigV4(db);
    const state = readFullAppState(db);
    const txs = (
      db
        .prepare(`SELECT * FROM v4_xp_transactions WHERE student_id = ? ORDER BY timestamp DESC LIMIT 25`)
        .all(student.student_id) as Array<Record<string, unknown>>
    ).map(
      (r): V4XpTransaction => ({
        tx_id: String(r.tx_id),
        student_id: String(r.student_id),
        activity: String(r.activity),
        xp: Number(r.xp),
        timestamp: String(r.timestamp),
      })
    );

    const streakRow = db
      .prepare(`SELECT * FROM v4_streaks WHERE student_id = ?`)
      .get(student.student_id) as Record<string, unknown> | undefined;
    const streak: V4StreakRecord = streakRow
      ? {
          student_id: student.student_id,
          streak_count: Number(streakRow.streak_count),
          last_activity: String(streakRow.last_activity),
          supportive_message: String(streakRow.supportive_message),
        }
      : {
          student_id: student.student_id,
          streak_count: Math.max(1, student.progress.streakDays),
          last_activity: new Date().toISOString(),
          supportive_message: 'Selamat belajar! Setiap aktivitas hari ini membantumu makin paham.',
        };

    const earnedBadgeIds = evaluateDynamicV4Badges(student, state.attempts, streak.streak_count);
    const unlockedRewards = (
      db
        .prepare(`SELECT reward_id, unlocked_at FROM v4_student_rewards WHERE student_id = ?`)
        .all(student.student_id) as Array<{ reward_id: string; unlocked_at: string }>
    ).map((r) => r);

    const unlockedMap = new Map(unlockedRewards.map((r) => [r.reward_id, r.unlocked_at]));
    const badgeMap: Record<string, string[]> = {};
    for (const st of students) {
      badgeMap[st.student_id] = evaluateDynamicV4Badges(st, state.attempts, st.progress.streakDays);
    }
    const allTxs = db
      .prepare(`SELECT * FROM v4_xp_transactions ORDER BY timestamp DESC LIMIT 200`)
      .all() as Array<Record<string, unknown>>;

    res.json({
      config: cfg,
      student_id: student.student_id,
      student_name: student.full_name,
      xp: student.progress.xp,
      level: computeV4Level(student.progress.xp),
      transactions: txs,
      streak,
      badges: V4_DEFAULT_BADGES.map((b) => ({
        ...b,
        earned: earnedBadgeIds.includes(b.badge_id) || student.progress.unlockedBadges.includes(b.badge_id),
      })),
      rewards: V4_REWARD_CATALOG.map((r) => ({
        ...r,
        unlocked: unlockedMap.has(r.reward_id),
        unlocked_at: unlockedMap.get(r.reward_id) ?? null,
      })),
      leaderboard: cfg.leaderboard_enabled
        ? buildClassLeaderboard(
            students,
            badgeMap,
            allTxs.map((r) => ({
              tx_id: String(r.tx_id),
              student_id: String(r.student_id),
              activity: String(r.activity),
              xp: Number(r.xp),
              timestamp: String(r.timestamp),
            }))
          )
        : [],
    });
  });

  app.put('/api/v4/gamification/config', requireTeacherOrAdminActive, (req: V4AuthenticatedRequest, res) => {
    const updated = updateGamificationConfigV4(db, req.body ?? {});
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'UPDATE_GAMIFICATION_CONFIG',
      'v4_gamification_config',
      'default',
      `Leaderboard: ${updated.leaderboard_enabled ? 'aktif' : 'nonaktif'}`
    );
    res.json({ config: updated });
  });

  app.post('/api/v4/gamification/checkin', (req, res) => {
    const studentId = String(req.body?.student_id || '').trim();
    const student = getStudentById(db, studentId);
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    const now = new Date().toISOString();
    const row = db.prepare(`SELECT * FROM v4_streaks WHERE student_id = ?`).get(studentId) as
      | Record<string, unknown>
      | undefined;

    const current: V4StreakRecord = row
      ? {
          student_id: studentId,
          streak_count: Number(row.streak_count),
          last_activity: String(row.last_activity),
          supportive_message: String(row.supportive_message),
        }
      : {
          student_id: studentId,
          streak_count: 0,
          last_activity: '',
          supportive_message: '',
        };

    const alreadyToday = (current.last_activity || '').slice(0, 10) === now.slice(0, 10);
    const next = updateStreakNonGuilt(current, now);
    db.prepare(`
      INSERT INTO v4_streaks (student_id, streak_count, last_activity, supportive_message)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(student_id) DO UPDATE SET
        streak_count = excluded.streak_count,
        last_activity = excluded.last_activity,
        supportive_message = excluded.supportive_message
    `).run(studentId, next.streak_count, next.last_activity, next.supportive_message);

    if (!alreadyToday) {
      const cfg = getGamificationConfigV4(db);
      awardXpTransactionV4(db, studentId, 'Check-in Konsistensi Belajar Harian', cfg.xp_daily_streak_bonus);
    }

    res.json({ streak: next, awardedBonus: !alreadyToday });
  });

  app.post('/api/v4/gamification/rewards/:rewardId/unlock', (req, res) => {
    const studentId = String(req.body?.student_id || '').trim();
    const student = getStudentById(db, studentId);
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    const reward = V4_REWARD_CATALOG.find((r) => r.reward_id === req.params.rewardId);
    if (!reward) {
      res.status(404).json({ error: 'Hadiah koleksi tidak ditemukan.' });
      return;
    }
    const already = db
      .prepare(`SELECT 1 FROM v4_student_rewards WHERE student_id = ? AND reward_id = ?`)
      .get(studentId, reward.reward_id);
    if (already) {
      res.status(409).json({ error: 'Hadiah ini sudah kamu buka sebelumnya.' });
      return;
    }
    if (student.progress.xp < reward.xp_cost) {
      res.status(400).json({
        error: `XP belum mencukupi. Dibutuhkan ${reward.xp_cost} XP, XP kamu saat ini ${student.progress.xp}.`,
      });
      return;
    }
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO v4_student_rewards (student_id, reward_id, unlocked_at) VALUES (?, ?, ?)`).run(
      studentId,
      reward.reward_id,
      now
    );
    db.prepare(`UPDATE student_progress SET xp = MAX(0, xp - ?) WHERE student_id = ?`).run(
      reward.xp_cost,
      studentId
    );
    db.prepare(`INSERT INTO v4_xp_transactions (tx_id, student_id, activity, xp, timestamp) VALUES (?, ?, ?, ?, ?)`).run(
      `xp-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
      studentId,
      `Tukar Hadiah Koleksi: ${reward.title} (-${reward.xp_cost} XP)`,
      0,
      now
    );

    res.json({ ok: true, reward, remainingXp: student.progress.xp - reward.xp_cost });
  });

  // --- 10. MPI STUDIO V4 (SCENE EDITOR & STUDENT PLAYER) ---
  app.get('/api/v4/mpi-studio', (req, res) => {
    const studentId = req.query.student_id ? String(req.query.student_id) : undefined;
    const presentations = listMpiPresentationsV4(db);
    const progressRows = studentId
      ? (db.prepare(`SELECT * FROM v4_mpi_progress WHERE student_id = ?`).all(studentId) as Array<Record<string, unknown>>)
      : [];
    res.json({
      presentations,
      progress: progressRows.map((p) => ({
        mpi_id: String(p.mpi_id),
        student_id: String(p.student_id),
        current_scene_index: Number(p.current_scene_index),
        completed_scene_ids: JSON.parse(String(p.completed_scene_ids_json || '[]')) as string[],
        completed: Boolean(p.completed),
        updated_at: String(p.updated_at),
      })),
    });
  });

  app.post('/api/v4/mpi-studio', requireTeacherOrAdminActive, (req: V4AuthenticatedRequest, res) => {
    const { title, description, subject_id, scenes } = req.body ?? {};
    if (!String(title || '').trim()) {
      res.status(400).json({ error: 'Judul sajian MPI wajib diisi.' });
      return;
    }
    const mpiId = `mpi-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    const defaultScenes: V4MpiScene[] = Array.isArray(scenes) && scenes.length > 0
      ? scenes
      : [
          {
            scene_id: `sc-${Date.now()}-1`,
            order_index: 1,
            scene_type: 'OPENING',
            title: 'Scene Pembukaan',
            subtitle: 'Pengenalan materi interaktif',
            duration_minutes: 2,
            components: [
              {
                component_id: `cmp-${Date.now()}-1`,
                type: 'TEXT',
                title: 'Pengantar',
                body: 'Selamat datang di pembelajaran interaktif SD Negeri 1 Pujiharjo.',
              },
            ],
          },
        ];

    db.prepare(`
      INSERT INTO v4_mpi_presentations (mpi_id, project_id, subject_id, title, description, scenes_json, created_by, updated_at)
      VALUES (?, 'proj-asas-2026', ?, ?, ?, ?, ?, ?)
    `).run(
      mpiId,
      (subject_id || 'ipas') as SubjectId,
      String(title).trim(),
      String(description || '').trim(),
      JSON.stringify(defaultScenes),
      req.auth!.actorName,
      new Date().toISOString()
    );
    res.status(201).json({ presentations: listMpiPresentationsV4(db) });
  });

  app.put('/api/v4/mpi-studio/:mpiId', requireTeacherOrAdminActive, (req, res) => {
    const existing = listMpiPresentationsV4(db).find((m) => m.mpi_id === req.params.mpiId);
    if (!existing) {
      res.status(404).json({ error: 'Sajian MPI tidak ditemukan.' });
      return;
    }
    const { title, description, subject_id, scenes } = req.body ?? {};
    db.prepare(`
      UPDATE v4_mpi_presentations SET
        title = ?, description = ?, subject_id = ?, scenes_json = ?, updated_at = ?
      WHERE mpi_id = ?
    `).run(
      String(title || existing.title).trim(),
      description !== undefined ? String(description) : existing.description,
      (subject_id || existing.subject_id) as SubjectId,
      JSON.stringify(Array.isArray(scenes) ? scenes : existing.scenes),
      new Date().toISOString(),
      req.params.mpiId
    );
    res.json({ presentations: listMpiPresentationsV4(db) });
  });

  app.delete('/api/v4/mpi-studio/:mpiId', requireTeacherOrAdminActive, (req, res) => {
    db.prepare(`DELETE FROM v4_mpi_presentations WHERE mpi_id = ?`).run(req.params.mpiId);
    res.json({ presentations: listMpiPresentationsV4(db) });
  });

  app.post('/api/v4/mpi-studio/:mpiId/progress', (req, res) => {
    const studentId = String(req.body?.student_id || '').trim();
    if (!studentId) {
      res.status(400).json({ error: 'ID siswa wajib diisi.' });
      return;
    }
    const mpi = listMpiPresentationsV4(db).find((m) => m.mpi_id === req.params.mpiId);
    if (!mpi) {
      res.status(404).json({ error: 'Sajian MPI tidak ditemukan.' });
      return;
    }
    const prev = db
      .prepare(`SELECT completed FROM v4_mpi_progress WHERE mpi_id = ? AND student_id = ?`)
      .get(mpi.mpi_id, studentId) as { completed: number } | undefined;

    const currentSceneIndex = Math.max(0, Number(req.body?.current_scene_index ?? 0));
    const completedSceneIds = Array.isArray(req.body?.completed_scene_ids)
      ? req.body.completed_scene_ids
      : [];
    const completed = Boolean(req.body?.completed);
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO v4_mpi_progress (mpi_id, student_id, current_scene_index, completed_scene_ids_json, completed, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(mpi_id, student_id) DO UPDATE SET
        current_scene_index = excluded.current_scene_index,
        completed_scene_ids_json = excluded.completed_scene_ids_json,
        completed = excluded.completed,
        updated_at = excluded.updated_at
    `).run(mpi.mpi_id, studentId, currentSceneIndex, JSON.stringify(completedSceneIds), completed ? 1 : 0, now);

    if (completed && !prev?.completed) {
      const cfg = getGamificationConfigV4(db);
      awardXpTransactionV4(db, studentId, `Menuntaskan MPI Studio: ${mpi.title}`, cfg.xp_per_material);
      logEventV4(studentId, 'MPI_STUDIO_COMPLETE', mpi.subject_id, mpi.mpi_id, 180);
    }

    res.json({ ok: true, completed });
  });

  // --- 11. LEARNING ANALYTICS V4 ---
  app.post('/api/v4/learning-events', (req, res) => {
    const { student_id, activity, subject_id, module_id, duration_seconds } = req.body ?? {};
    if (!student_id || !activity) {
      res.status(400).json({ error: 'student_id dan activity wajib diisi.' });
      return;
    }
    logEventV4(
      String(student_id),
      String(activity),
      (subject_id || 'bahasa-indonesia') as SubjectId,
      String(module_id || 'general'),
      Number(duration_seconds || 60)
    );
    res.status(201).json({ ok: true });
  });

  app.get('/api/v4/analytics', (_req, res) => {
    const students = listStudents(db);
    const classes = listV4Classes(db);
    const users = listV4Users(db);
    const projects = listProjectsV3(db);
    const presentations = listMpiPresentationsV4(db);
    const state = readFullAppState(db);
    const assignments = listAssignments(db);
    const submissions = listSubmissions(db);
    const eventsRows = db
      .prepare(`SELECT * FROM v4_learning_events ORDER BY timestamp DESC LIMIT 200`)
      .all() as Array<Record<string, unknown>>;

    const gradebook = buildClassGradebook(students, state.attempts);
    const classAgg = buildClassAnalytics(gradebook, state.attempts);
    const thresholds = getLearningPathThresholdsV4(db);

    const classAnalytics = classes.map((c) => {
      const classStudentIds = new Set(c.student_ids);
      const classRows = gradebook.filter((r) => classStudentIds.has(r.studentId) && r.average !== null);
      const avgScore = classRows.length
        ? Math.round(classRows.reduce((s, r) => s + (r.average ?? 0), 0) / classRows.length)
        : 0;
      const passedCount = classRows.filter((r) => (r.average ?? 0) >= thresholds.developing_min).length;
      const masteryRate = classRows.length ? Math.round((passedCount / classRows.length) * 100) : 0;
      const expectedSubs = Math.max(1, assignments.length * Math.max(1, c.student_ids.length));
      const actualSubs = submissions.filter(
        (sub) => classStudentIds.has(sub.student_id) && sub.status !== 'PENDING'
      ).length;
      return {
        class_id: c.class_id,
        class_name: c.name,
        student_count: c.student_ids.length,
        average_score: avgScore,
        assignment_completion_rate: Math.min(100, Math.round((actualSubs / expectedSubs) * 100)),
        mastery_rate: masteryRate,
      };
    });

    const weakIndicators = classAgg.weakestCompetencies.map((w) => ({
      subject_id: w.subjectId,
      materi: w.materi,
      average_percent: w.percentage,
      student_affected_count: gradebook.filter((r) => r.needsRemedialCount > 0).length,
    }));

    const studentsNeedingSupport = gradebook
      .filter((r) => (r.average !== null && r.average < thresholds.developing_min) || r.needsRemedialCount > 0)
      .map((r) => {
        const st = students.find((s) => s.student_id === r.studentId);
        return {
          student_id: r.studentId,
          full_name: r.name,
          average_score: r.average ?? 0,
          xp: st?.progress.xp ?? 0,
          recommended_action: 'Ulangi materi inti & latihan Hint dengan Sahabat Belajar AI',
        };
      });

    const baseSummary: Omit<V4AnalyticsSummary, 'teacherInsights'> = {
      schoolOverview: {
        totalTeachers: users.filter((u) => u.role === 'teacher' || u.role === 'principal').length,
        totalStudents: students.length,
        totalClasses: classes.length,
        totalProjects: projects.length,
        totalMpiPresentations: presentations.length,
        totalLearningEvents: eventsRows.length,
        overallMasteryRate: classAgg.masteryRate,
        classAverageScore: classAgg.classAverage,
      },
      classAnalytics,
      weakIndicators,
      studentsNeedingSupport,
    };

    const summary: V4AnalyticsSummary = {
      ...baseSummary,
      teacherInsights: buildGroundedTeacherInsights(baseSummary),
    };

    const events: V4LearningEvent[] = eventsRows.map((e) => ({
      event_id: String(e.event_id),
      student_id: String(e.student_id),
      activity: String(e.activity),
      subject_id: String(e.subject_id) as SubjectId,
      module_id: String(e.module_id),
      duration_seconds: Number(e.duration_seconds),
      timestamp: String(e.timestamp),
    }));

    res.json({ summary, events });
  });
}
