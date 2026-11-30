import 'dotenv/config';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import {
  createGroupsInDb,
  createReflection,
  createStudentInDb,
  deleteCalendarEvent,
  deleteEnrichmentPlan,
  deleteGroupInDb,
  deleteHomeroomNote,
  deleteOrArchiveStudentInDb,
  deleteReflection,
  deleteRemedialPlan,
  deleteScheduleSlot,
  getDb,
  getLearningProfile,
  getStudentById,
  getStudentSensitiveNik,
  getVerificationSummaryInDb,
  listAiRecommendations,
  listAssignments,
  listAttendance,
  listAuditLogs,
  listCalendarEvents,
  listClasses,
  listEnrichmentPlans,
  listGroups,
  listHomeroomNotes,
  listLearningProfiles,
  listParentLinks,
  listPortfolios,
  listReflections,
  listRemedialPlans,
  listSchedules,
  listStudents,
  listSubjectCurriculums,
  listSubjectEnrollments,
  listSubmissions,
  readFullAppState,
  resetOfficialSeedInDb,
  saveAiInteraction,
  saveAiRecommendation,
  syncAppStateToDb,
  updateGroupInDb,
  updateStudentEnrollment,
  updateStudentInDb,
  updateStudentPhotoInDb,
  upsertCalendarEvent,
  upsertEnrichmentPlan,
  upsertGroupProject,
  upsertHomeroomNote,
  upsertLearningProfile,
  upsertRemedialPlan,
  upsertScheduleSlot,
  upsertSubjectCurriculum,
  writeAuditLog,
} from './server/db';
import { parseAnySpreadsheetText, parseXlsxBufferToMatrix } from './server/importers';
import { registerV3Routes } from './server/v3Routes';
import { registerV4Routes } from './server/v4Routes';
import {
  AiArtifactType,
  AiTutorMode,
  AppStoreState,
  AuthSession,
  GroupingMode,
  ImportPreviewRow,
  Question,
  SubjectId,
  UserRole,
} from './src/types/mpi';
import { SUBJECT_MAP } from './src/data/subjects';
import {
  buildClassAnalytics,
  buildClassGradebook,
  KKM_SCORE,
  SUBJECT_ORDER,
} from './src/utils/scoring';
import { buildImportPreviewRows, sanitizeStudentForAi } from './src/utils/studentValidation';
import { generateSmartGroups } from './src/utils/grouping';
import { validatePhotoDataUrl } from './src/utils/photoMatcher';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface TokenPayload {
  role: UserRole;
  actorName: string;
  linkedStudentId?: string;
  userId?: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  auth?: TokenPayload;
}

function hashPasscodeWithSalt(passcode: string, saltHex: string): Buffer {
  return crypto.scryptSync(passcode, saltHex, 64);
}

function verifyPasscodeTimingSafe(input: string, expectedPlain: string): boolean {
  const h1 = crypto.createHash('sha256').update(input).digest();
  const h2 = crypto.createHash('sha256').update(expectedPlain).digest();
  return crypto.timingSafeEqual(h1, h2);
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

function signToken(payload: Omit<TokenPayload, 'exp'>): string {
  const full: TokenPayload = {
    ...payload,
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerSession(req: Request): TokenPayload | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return verifyToken(authHeader.slice(7).trim());
}

function attachAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  req.auth = extractBearerSession(req) ?? undefined;
  next();
}

function requireTeacherOrAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const auth = req.auth;
  if (!auth || (auth.role !== 'teacher' && auth.role !== 'admin')) {
    res.status(401).json({
      error: 'Autentikasi Guru atau Administrator diperlukan untuk tindakan ini.',
    });
    return;
  }
  next();
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const db = getDb();
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(attachAuth);

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(getGeminiClient()), dbEngine: 'sqlite-v2' });
  });

  // --- AUTH ENDPOINTS ---
  app.get('/api/auth/status', (req: AuthenticatedRequest, res) => {
    const envPasscode = process.env.TEACHER_PASSCODE?.trim();
    const dbCred = db
      .prepare(`SELECT key FROM auth_credentials WHERE key = 'teacher_passcode'`)
      .get() as { key: string } | undefined;
    const configured = Boolean(envPasscode || dbCred);
    const session: AuthSession | null = req.auth
      ? {
          role: req.auth.role,
          actorName: req.auth.actorName,
          token: req.headers.authorization?.slice(7).trim() || null,
          linkedStudentId: req.auth.linkedStudentId,
          userId: req.auth.userId,
        }
      : null;
    res.json({
      configured,
      envConfigured: Boolean(envPasscode),
      session,
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    const envPasscode = process.env.TEACHER_PASSCODE?.trim();
    const existingCred = db
      .prepare(`SELECT key FROM auth_credentials WHERE key = 'teacher_passcode'`)
      .get();
    if (envPasscode || existingCred) {
      res.status(409).json({
        error: 'Passcode guru sudah dikonfigurasi. Silakan masuk dengan passcode yang ada.',
      });
      return;
    }

    const passcode = String(req.body?.passcode ?? '').trim();
    if (passcode.length < 4) {
      res.status(400).json({ error: 'Passcode minimal 4 karakter.' });
      return;
    }

    const saltHex = crypto.randomBytes(16).toString('hex');
    const hashHex = hashPasscodeWithSalt(passcode, saltHex).toString('hex');
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO auth_credentials (key, salt, hash, updated_at) VALUES ('teacher_passcode', ?, ?, ?)`
    ).run(saltHex, hashHex, now);

    const role: UserRole = req.body?.role === 'admin' ? 'admin' : 'teacher';
    const actorName = String(req.body?.actorName || (role === 'admin' ? 'Admin Sekolah' : 'Guru Kelas V'));
    const token = signToken({ role, actorName });
    writeAuditLog(db, role, actorName, 'SETUP_PASSCODE', 'auth', 'teacher_passcode', 'Mengatur passcode akses guru pertama kali');

    res.json({
      session: {
        role,
        actorName,
        token,
      } satisfies AuthSession,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const mode = String(req.body?.mode || 'teacher') as UserRole;
    if (mode === 'student') {
      const studentId = String(req.body?.studentId || '').trim();
      const student = getStudentById(db, studentId);
      if (!student) {
        res.status(404).json({ error: 'Siswa tidak ditemukan.' });
        return;
      }
      res.json({
        session: {
          role: 'student',
          actorName: student.full_name,
          token: null,
          linkedStudentId: student.student_id,
        } satisfies AuthSession,
      });
      return;
    }

    if (mode === 'parent') {
      const code = String(req.body?.verificationCode || '').trim();
      if (!code) {
        res.status(400).json({ error: 'Kode verifikasi orang tua wajib diisi.' });
        return;
      }
      const parentRow = db
        .prepare(
          `SELECT p.*, s.full_name as student_name
           FROM parents p
           JOIN students s ON p.student_id = s.student_id
           WHERE UPPER(p.verification_code) = UPPER(?)`
        )
        .get(code) as
        | {
            parent_id: string;
            student_id: string;
            student_name: string;
            guardian_name: string;
          }
        | undefined;
      if (!parentRow) {
        res.status(401).json({ error: 'Kode verifikasi orang tua tidak valid.' });
        return;
      }
      db.prepare(`UPDATE parents SET verified = 1 WHERE parent_id = ?`).run(parentRow.parent_id);
      const token = signToken({
        role: 'parent',
        actorName: parentRow.guardian_name,
        linkedStudentId: parentRow.student_id,
      });
      writeAuditLog(
        db,
        'parent',
        parentRow.guardian_name,
        'PARENT_LOGIN',
        'parents',
        parentRow.student_id,
        `Orang tua terhubung ke siswa ${parentRow.student_name}`
      );
      res.json({
        session: {
          role: 'parent',
          actorName: parentRow.guardian_name,
          token,
          linkedStudentId: parentRow.student_id,
        } satisfies AuthSession,
      });
      return;
    }

    // Teacher or Admin login
    const passcode = String(req.body?.passcode ?? '').trim();
    if (!passcode) {
      res.status(400).json({ error: 'Passcode wajib diisi.' });
      return;
    }

    const envPasscode = process.env.TEACHER_PASSCODE?.trim();
    let valid = false;
    if (envPasscode) {
      valid = verifyPasscodeTimingSafe(passcode, envPasscode);
    } else {
      const cred = db
        .prepare(`SELECT salt, hash FROM auth_credentials WHERE key = 'teacher_passcode'`)
        .get() as { salt: string; hash: string } | undefined;
      if (!cred) {
        res.status(412).json({
          code: 'PASSCODE_NOT_SETUP',
          error: 'Passcode guru belum diatur. Silakan buat passcode terlebih dahulu.',
        });
        return;
      }
      const derived = hashPasscodeWithSalt(passcode, cred.salt);
      const stored = Buffer.from(cred.hash, 'hex');
      valid = derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
    }

    if (!valid) {
      res.status(401).json({ error: 'Passcode salah.' });
      return;
    }

    const role: UserRole = mode === 'admin' ? 'admin' : 'teacher';
    const actorName = role === 'admin' ? 'Admin Sekolah' : 'Guru Kelas V';
    const token = signToken({ role, actorName });
    writeAuditLog(db, role, actorName, 'LOGIN', 'auth', role, `Berhasil masuk sebagai ${actorName}`);
    res.json({
      session: {
        role,
        actorName,
        token,
      } satisfies AuthSession,
    });
  });

  // --- V1 COMPATIBILITY STATE ---
  app.get('/api/state', (_req, res) => {
    res.json(readFullAppState(db));
  });

  app.put('/api/state', (req, res) => {
    const body = req.body as Partial<AppStoreState>;
    if (!body || !Array.isArray(body.students)) {
      res.status(400).json({ error: 'Format data state tidak valid.' });
      return;
    }
    const current = readFullAppState(db);
    const merged: AppStoreState = {
      students: body.students,
      activeStudentId: body.activeStudentId || current.activeStudentId,
      attempts: Array.isArray(body.attempts) ? body.attempts : current.attempts,
      activities: Array.isArray(body.activities) ? body.activities : current.activities,
      customQuestions: Array.isArray(body.customQuestions)
        ? body.customQuestions
        : current.customQuestions,
      customMaterials: body.customMaterials ?? current.customMaterials,
    };
    syncAppStateToDb(db, merged);
    res.json(readFullAppState(db));
  });

  app.post('/api/reset-demo', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    resetOfficialSeedInDb(db, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    res.json(readFullAppState(db));
  });

  // --- STUDENT MASTER DATA ENDPOINTS ---
  app.get('/api/students', (req, res) => {
    const includeArchived = req.query.include_archived === 'true';
    const search = String(req.query.search || '').trim().toLowerCase();
    const classId = String(req.query.class_id || '').trim();
    const gender = String(req.query.gender || '').trim();
    const verificationStatus = String(req.query.verification_status || '').trim();
    const academicYear = String(req.query.academic_year || '').trim();

    let students = listStudents(db, { includeArchived });
    if (search) {
      students = students.filter(
        (s) =>
          s.full_name.toLowerCase().includes(search) ||
          (s.nis ?? '').toLowerCase().includes(search) ||
          (s.nisn ?? '').toLowerCase().includes(search)
      );
    }
    if (classId) {
      students = students.filter((s) =>
        classId === 'UNASSIGNED' ? !s.class_id : s.class_id === classId
      );
    }
    if (gender === 'L' || gender === 'P') {
      students = students.filter((s) => s.gender === gender);
    }
    if (verificationStatus) {
      students = students.filter((s) => s.verification_status === verificationStatus);
    }
    if (academicYear) {
      students = students.filter((s) => s.academic_year === academicYear);
    }
    res.json({ students, total: students.length });
  });

  app.get('/api/verification/summary', (_req, res) => {
    res.json(getVerificationSummaryInDb(db));
  });

  app.get('/api/students/:id', (req: AuthenticatedRequest, res) => {
    const student = getStudentById(db, req.params.id);
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }

    const fullState = readFullAppState(db);
    const attempts = fullState.attempts.filter((a) => a.studentId === student.student_id);
    const activities = fullState.activities.filter((a) => a.studentId === student.student_id);
    const allAssignments = listAssignments(db);
    const relevantAssignments = allAssignments.filter(
      (a) =>
        a.target_type === 'CLASS' ||
        a.target_student_ids.includes(student.student_id)
    );
    const submissions = listSubmissions(db).filter((s) => s.student_id === student.student_id);
    const portfolios = listPortfolios(db, student.student_id);
    const attendance = listAttendance(db).filter((a) => a.student_id === student.student_id);

    const parentRow = db
      .prepare(
        `SELECT parent_id, student_id, guardian_name, relationship, phone, verification_code, verified
         FROM parents WHERE student_id = ?`
      )
      .get(student.student_id) as
      | {
          parent_id: string;
          student_id: string;
          guardian_name: string;
          relationship: string;
          phone: string | null;
          verification_code: string;
          verified: number;
        }
      | undefined;

    const viewerRole = req.auth?.role || 'student';
    const isTeacherOrAdmin = viewerRole === 'teacher' || viewerRole === 'admin';
    const history = db
      .prepare(
        `SELECT * FROM audit_logs
         WHERE entity_id = ? OR details LIKE ?
         ORDER BY created_at DESC LIMIT 30`
      )
      .all(student.student_id, `%${student.full_name}%`);

    const learningProfile = getLearningProfile(db, student.student_id);
    const enrollments = listSubjectEnrollments(db, { studentId: student.student_id });
    const groups = listGroups(db).filter((g) =>
      g.members?.some((m) => m.student_id === student.student_id)
    );
    const remedialPlans = listRemedialPlans(db, student.student_id);
    const enrichmentPlans = listEnrichmentPlans(db, student.student_id);
    const reflectionEntries = listReflections(db, { studentId: student.student_id });
    const homeroomNotes = listHomeroomNotes(db, {
      studentId: student.student_id,
      viewerRole,
    });

    res.json({
      student,
      attempts,
      activities,
      assignments: relevantAssignments,
      submissions,
      portfolios,
      attendance,
      learningProfile,
      enrollments,
      groups,
      remedialPlans,
      enrichmentPlans,
      reflectionEntries,
      homeroomNotes,
      parent: parentRow
        ? {
            parent_id: parentRow.parent_id,
            guardian_name: parentRow.guardian_name,
            relationship: parentRow.relationship,
            phone: parentRow.phone,
            verified: Boolean(parentRow.verified),
            verification_code: isTeacherOrAdmin ? parentRow.verification_code : null,
          }
        : null,
      history,
    });
  });

  app.get('/api/students/:id/sensitive', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const data = getStudentSensitiveNik(db, req.params.id, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    if (!data) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    res.json(data);
  });

  app.post('/api/students', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const fullName = String(req.body?.full_name || '').trim();
    if (!fullName) {
      res.status(400).json({ error: 'Nama lengkap siswa wajib diisi.' });
      return;
    }
    const created = createStudentInDb(db, req.body, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    res.status(201).json({ student: created });
  });

  app.put('/api/students/:id', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const updated = updateStudentInDb(db, req.params.id, req.body, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    if (!updated) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    res.json({ student: updated });
  });

  app.post('/api/students/:id/verify', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const updated = updateStudentInDb(
      db,
      req.params.id,
      { ...(req.body ?? {}), verifyNow: true },
      { role: req.auth!.role, name: req.auth!.actorName }
    );
    if (!updated) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    res.json({ student: updated });
  });

  app.delete('/api/students/:id', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    try {
      const mode = req.query.mode === 'delete' ? 'delete' : 'archive';
      const result = deleteOrArchiveStudentInDb(db, req.params.id, mode, {
        role: req.auth!.role,
        name: req.auth!.actorName,
      });
      if (!result.ok) {
        res.status(404).json({ error: 'Siswa tidak ditemukan.' });
        return;
      }
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menghapus siswa.' });
    }
  });

  // --- IMPORT PARSE & COMMIT ---
  app.post('/api/students/import/parse', requireTeacherOrAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const fileType = String(req.body?.fileType || 'csv').toLowerCase();
      const existing = listStudents(db, { includeArchived: true });
      let matrix: string[][] = [];

      if (fileType === 'xlsx') {
        const base64 = String(req.body?.base64 || '');
        if (!base64) {
          res.status(400).json({ error: 'Konten base64 file .xlsx tidak ditemukan.' });
          return;
        }
        const buf = Buffer.from(base64, 'base64');
        matrix = parseXlsxBufferToMatrix(buf);
      } else if (fileType === 'pdf') {
        const base64 = String(req.body?.base64 || '');
        const ai = getGeminiClient();
        if (!ai || !base64) {
          res.status(400).json({
            error:
              'Ekstraksi tabel PDF memerlukan GEMINI_API_KEY aktif. Alternatifnya, gunakan file CSV atau Excel (.xlsx / .xls).',
          });
          return;
        }
        const aiRes = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: base64,
              },
            },
            'Ekstrak seluruh baris tabel data siswa dari dokumen PDF ini secara persis tanpa mengarang data kosong (biarkan kosong "" jika tidak tercantum). Kembalikan JSON array of objects.',
          ],
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  no: { type: Type.STRING },
                  full_name: { type: Type.STRING },
                  nis: { type: Type.STRING },
                  nisn: { type: Type.STRING },
                  gender: { type: Type.STRING },
                  birth_place: { type: Type.STRING },
                  birth_date: { type: Type.STRING },
                  religion: { type: Type.STRING },
                  nik: { type: Type.STRING },
                },
              },
            },
          },
        });
        const rows = JSON.parse((aiRes.text ?? '[]').trim()) as Array<Record<string, string>>;
        matrix = [
          ['No', 'Nama Lengkap', 'NIS', 'NISN', 'JK', 'Tempat Lahir', 'Tanggal Lahir', 'Agama', 'NIK'],
          ...rows.map((r) => [
            r.no || '',
            r.full_name || '',
            r.nis || '',
            r.nisn || '',
            r.gender || '',
            r.birth_place || '',
            r.birth_date || '',
            r.religion || '',
            r.nik || '',
          ]),
        ];
      } else {
        const textContent = String(req.body?.content || '');
        matrix = parseAnySpreadsheetText(textContent);
      }

      const preview = buildImportPreviewRows(matrix, existing);
      res.json({ rows: preview, total: preview.length });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal memproses file impor.',
      });
    }
  });

  app.post('/api/students/import/commit', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const rows = Array.isArray(req.body?.rows) ? (req.body.rows as ImportPreviewRow[]) : [];
    const targetClassId = req.body?.class_id ? String(req.body.class_id) : 'kelas-5-2026';
    if (rows.length === 0) {
      res.status(400).json({ error: 'Tidak ada baris siswa yang dipilih untuk diimpor.' });
      return;
    }

    const createdIds: string[] = [];
    for (const r of rows) {
      if (!r.full_name?.trim()) continue;
      const created = createStudentInDb(
        db,
        {
          student_number: r.student_number,
          full_name: r.full_name,
          nis: r.nis,
          nisn: r.nisn,
          gender: r.gender,
          birth_place: r.birth_place,
          birth_date: r.birth_date,
          religion: r.religion,
          nik: r.nik,
          class_id: targetClassId,
          data_source: 'Impor Guru (CSV/Excel/PDF)',
        },
        { role: req.auth!.role, name: req.auth!.actorName }
      );
      createdIds.push(created.student_id);
    }

    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'IMPORT_STUDENTS_BATCH',
      'students',
      targetClassId,
      `Mengimpor ${createdIds.length} siswa baru melalui modul import`
    );

    res.json({ importedCount: createdIds.length, studentIds: createdIds });
  });

  // --- CLASS MANAGEMENT ---
  app.get('/api/classes', (_req, res) => {
    const classes = listClasses(db);
    const students = listStudents(db);
    const enriched = classes.map((c) => {
      const members = students.filter((s) => s.class_id === c.class_id);
      return {
        ...c,
        studentCount: members.length,
        maleCount: members.filter((s) => s.gender === 'L').length,
        femaleCount: members.filter((s) => s.gender === 'P').length,
        verifiedCount: members.filter((s) => s.verification_status === 'VERIFIED').length,
      };
    });
    res.json({ classes: enriched });
  });

  app.put('/api/classes/:id', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const { class_name, academic_year, homeroom_teacher, subjects } = req.body ?? {};
    const existing = db
      .prepare(`SELECT * FROM classes WHERE class_id = ?`)
      .get(req.params.id) as { class_id: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Kelas tidak ditemukan.' });
      return;
    }
    db.prepare(`
      UPDATE classes SET
        class_name = COALESCE(?, class_name),
        academic_year = COALESCE(?, academic_year),
        homeroom_teacher = COALESCE(?, homeroom_teacher),
        subjects_json = COALESCE(?, subjects_json)
      WHERE class_id = ?
    `).run(
      class_name ?? null,
      academic_year ?? null,
      homeroom_teacher ?? null,
      Array.isArray(subjects) ? JSON.stringify(subjects) : null,
      req.params.id
    );
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'UPDATE_CLASS',
      'classes',
      req.params.id,
      `Memperbarui informasi kelas ${class_name || req.params.id}`
    );
    res.json({ classes: listClasses(db) });
  });

  app.post('/api/classes/:id/students', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const studentId = String(req.body?.student_id || '');
    const updated = updateStudentInDb(
      db,
      studentId,
      { class_id: req.params.id },
      { role: req.auth!.role, name: req.auth!.actorName }
    );
    if (!updated) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    res.json({ student: updated });
  });

  app.delete('/api/classes/:id/students/:studentId', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const updated = updateStudentInDb(
      db,
      req.params.studentId,
      { class_id: null },
      { role: req.auth!.role, name: req.auth!.actorName }
    );
    if (!updated) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    res.json({ student: updated });
  });

  // --- LMS ASSIGNMENTS & SUBMISSIONS ---
  app.get('/api/assignments', (_req, res) => {
    res.json({
      assignments: listAssignments(db),
      submissions: listSubmissions(db),
    });
  });

  app.post('/api/assignments', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const {
      class_id,
      subject_id,
      title,
      description,
      target_type,
      target_student_ids,
      due_date,
      assignment_type,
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
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      class_id || 'kelas-5-2026',
      subject_id,
      String(title).trim(),
      String(description || '').trim(),
      target_type || 'CLASS',
      JSON.stringify(Array.isArray(target_student_ids) ? target_student_ids : []),
      due_date || now.slice(0, 10),
      assignment_type || 'LMS_TASK',
      req.auth!.actorName,
      now
    );
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'CREATE_ASSIGNMENT',
      'assignments',
      id,
      `Membuat tugas ${String(title).trim()}`
    );
    res.status(201).json({
      assignments: listAssignments(db),
      submissions: listSubmissions(db),
    });
  });

  app.post('/api/assignments/:id/submit', (req, res) => {
    const { student_id, submission_text } = req.body ?? {};
    if (!student_id || !String(submission_text || '').trim()) {
      res.status(400).json({ error: 'ID siswa dan jawaban tugas wajib diisi.' });
      return;
    }
    const assignment = listAssignments(db).find((a) => a.assignment_id === req.params.id);
    if (!assignment) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    const now = new Date().toISOString();
    const existing = db
      .prepare(`SELECT submission_id FROM assignment_submissions WHERE assignment_id = ? AND student_id = ?`)
      .get(req.params.id, student_id) as { submission_id: string } | undefined;

    if (existing) {
      db.prepare(
        `UPDATE assignment_submissions SET submission_text = ?, status = 'SUBMITTED', submitted_at = ? WHERE submission_id = ?`
      ).run(String(submission_text).trim(), now, existing.submission_id);
    } else {
      db.prepare(
        `INSERT INTO assignment_submissions (submission_id, assignment_id, student_id, status, submission_text, score, feedback, submitted_at)
         VALUES (?, ?, ?, 'SUBMITTED', ?, NULL, NULL, ?)`
      ).run(`sub-${Date.now()}`, req.params.id, student_id, String(submission_text).trim(), now);
    }

    db.prepare(`UPDATE student_progress SET xp = xp + 15 WHERE student_id = ?`).run(student_id);
    db.prepare(
      `INSERT INTO activities (id, student_id, type, subject_id, title, detail, xp_earned, timestamp)
       VALUES (?, ?, 'tugas', ?, ?, ?, 15, ?)`
    ).run(
      `act-${Date.now()}`,
      student_id,
      assignment.subject_id,
      `Mengumpulkan Tugas: ${assignment.title}`,
      String(submission_text).trim().slice(0, 80),
      now
    );

    res.json({ submissions: listSubmissions(db) });
  });

  app.put('/api/submissions/:id/grade', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const score = Number(req.body?.score);
    const feedback = String(req.body?.feedback || '').trim();
    if (Number.isNaN(score) || score < 0 || score > 100) {
      res.status(400).json({ error: 'Nilai harus antara 0 hingga 100.' });
      return;
    }
    db.prepare(
      `UPDATE assignment_submissions SET score = ?, feedback = ?, status = 'GRADED' WHERE submission_id = ?`
    ).run(score, feedback || 'Bagus, pertahankan semangat belajar!', req.params.id);
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'GRADE_SUBMISSION',
      'assignment_submissions',
      req.params.id,
      `Memberikan nilai ${score}`
    );
    res.json({ submissions: listSubmissions(db) });
  });

  // --- PORTFOLIOS ---
  app.get('/api/portfolios', (req, res) => {
    const studentId = req.query.student_id ? String(req.query.student_id) : undefined;
    res.json({ portfolios: listPortfolios(db, studentId) });
  });

  app.post('/api/portfolios', (req, res) => {
    const { student_id, subject_id, title, category, description } = req.body ?? {};
    if (!student_id || !subject_id || !String(title || '').trim()) {
      res.status(400).json({ error: 'Siswa, mata pelajaran, dan judul portofolio wajib diisi.' });
      return;
    }
    const now = new Date().toISOString();
    const id = `port-${Date.now()}`;
    db.prepare(
      `INSERT INTO portfolios (portfolio_id, student_id, subject_id, title, category, description, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      student_id,
      subject_id,
      String(title).trim(),
      category || 'Karya',
      String(description || '').trim(),
      now
    );
    db.prepare(`UPDATE student_progress SET xp = xp + 20 WHERE student_id = ?`).run(student_id);
    db.prepare(
      `INSERT INTO activities (id, student_id, type, subject_id, title, detail, xp_earned, timestamp)
       VALUES (?, ?, 'portofolio', ?, ?, ?, 20, ?)`
    ).run(
      `act-${Date.now()}`,
      student_id,
      subject_id,
      `Menambahkan Portofolio: ${String(title).trim()}`,
      category || 'Karya',
      now
    );
    res.status(201).json({ portfolios: listPortfolios(db) });
  });

  app.delete('/api/portfolios/:id', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    db.prepare(`DELETE FROM portfolios WHERE portfolio_id = ?`).run(req.params.id);
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'DELETE_PORTFOLIO',
      'portfolios',
      req.params.id,
      'Menghapus item portofolio siswa'
    );
    res.json({ portfolios: listPortfolios(db) });
  });

  // --- ATTENDANCE ---
  app.get('/api/attendance', (req, res) => {
    const date = req.query.date ? String(req.query.date) : undefined;
    res.json({ attendance: listAttendance(db, date) });
  });

  app.post('/api/attendance', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const records = Array.isArray(req.body?.records) ? req.body.records : [];
    const date = String(req.body?.date || new Date().toISOString().slice(0, 10));
    const classId = String(req.body?.class_id || 'kelas-5-2026');

    db.exec('BEGIN');
    try {
      const stmt = db.prepare(`
        INSERT INTO attendance (attendance_id, student_id, class_id, date, status, note)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(attendance_id) DO UPDATE SET status = excluded.status, note = excluded.note
      `);
      for (const r of records) {
        if (!r?.student_id || !r?.status) continue;
        stmt.run(
          `attd-${r.student_id}-${date}`,
          r.student_id,
          classId,
          date,
          r.status,
          r.note ?? null
        );
      }
      writeAuditLog(
        db,
        req.auth!.role,
        req.auth!.actorName,
        'SAVE_ATTENDANCE',
        'attendance',
        date,
        `Menyimpan presensi ${records.length} siswa untuk tanggal ${date}`
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.json({ attendance: listAttendance(db, date) });
  });

  // --- PARENT HUB ---
  app.get('/api/parents/links', requireTeacherOrAdmin, (_req, res) => {
    res.json({ links: listParentLinks(db) });
  });

  app.post('/api/parents/verify', (req, res) => {
    const code = String(req.body?.verificationCode || '').trim();
    const guardianName = String(req.body?.guardianName || '').trim();
    const phone = String(req.body?.phone || '').trim();
    if (!code) {
      res.status(400).json({ error: 'Kode verifikasi wajib diisi.' });
      return;
    }
    const row = db
      .prepare(`SELECT * FROM parents WHERE UPPER(verification_code) = UPPER(?)`)
      .get(code) as { parent_id: string; student_id: string; guardian_name: string } | undefined;
    if (!row) {
      res.status(404).json({ error: 'Kode verifikasi orang tua tidak ditemukan.' });
      return;
    }
    db.prepare(
      `UPDATE parents SET verified = 1, guardian_name = COALESCE(NULLIF(?, ''), guardian_name), phone = COALESCE(NULLIF(?, ''), phone) WHERE parent_id = ?`
    ).run(guardianName, phone, row.parent_id);

    const student = getStudentById(db, row.student_id);
    const actorName = guardianName || row.guardian_name;
    const token = signToken({ role: 'parent', actorName, linkedStudentId: row.student_id });
    writeAuditLog(
      db,
      'parent',
      actorName,
      'VERIFY_PARENT_HUB',
      'parents',
      row.student_id,
      `Verifikasi akun orang tua untuk ${student?.full_name}`
    );

    res.json({
      session: {
        role: 'parent',
        actorName,
        token,
        linkedStudentId: row.student_id,
      } satisfies AuthSession,
      student,
    });
  });

  app.post('/api/parents/code', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const studentId = String(req.body?.student_id || '');
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const newCode = `PJH-${suffix}`;
    db.prepare(`UPDATE parents SET verification_code = ? WHERE student_id = ?`).run(newCode, studentId);
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'REGENERATE_PARENT_CODE',
      'parents',
      studentId,
      'Memperbarui kode akses orang tua'
    );
    res.json({ links: listParentLinks(db) });
  });

  // --- AUDIT LOGS ---
  app.get('/api/audit-logs', requireTeacherOrAdmin, (_req, res) => {
    res.json({ logs: listAuditLogs(db, 120) });
  });

  // --- V2.1: SUBJECT CURRICULUM & RELIGION ENROLLMENTS ---
  app.get('/api/subjects/curriculum', (_req, res) => {
    res.json({ curriculums: listSubjectCurriculums(db) });
  });

  app.put('/api/subjects/curriculum/:subjectId', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const subjectId = req.params.subjectId as SubjectId;
    if (!SUBJECT_ORDER.includes(subjectId)) {
      res.status(404).json({ error: 'Mata pelajaran tidak valid.' });
      return;
    }
    const updated = upsertSubjectCurriculum(db, subjectId, req.body ?? {}, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    res.json({ curriculum: updated, curriculums: listSubjectCurriculums(db) });
  });

  app.get('/api/enrollments', (req, res) => {
    const studentId = req.query.student_id ? String(req.query.student_id) : undefined;
    const subjectId = req.query.subject_id ? (String(req.query.subject_id) as SubjectId) : undefined;
    res.json({ enrollments: listSubjectEnrollments(db, { studentId, subjectId }) });
  });

  app.put('/api/enrollments', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const { student_id, subject_id, enrolled } = req.body ?? {};
    if (!student_id || !subject_id || typeof enrolled !== 'boolean') {
      res.status(400).json({ error: 'student_id, subject_id, dan enrolled (boolean) wajib diisi.' });
      return;
    }
    const record = updateStudentEnrollment(db, student_id, subject_id, enrolled, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    res.json({ enrollment: record, enrollments: listSubjectEnrollments(db) });
  });

  // --- V2.1: STUDENT PHOTO UPLOAD & LEARNING PROFILES ---
  app.post('/api/students/:id/photo', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const dataUrl = req.body?.profile_photo as string | null;
    if (dataUrl !== null) {
      const check = validatePhotoDataUrl(dataUrl);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
    }
    const updated = updateStudentPhotoInDb(db, req.params.id, dataUrl, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    if (!updated) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    res.json({ student: updated });
  });

  app.post('/api/students/photos/batch', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const items = Array.isArray(req.body?.items)
      ? (req.body.items as { student_id: string; profile_photo: string }[])
      : [];
    if (items.length === 0) {
      res.status(400).json({ error: 'Daftar foto siswa kosong.' });
      return;
    }
    let updatedCount = 0;
    for (const item of items) {
      if (!item?.student_id || !item?.profile_photo) continue;
      const check = validatePhotoDataUrl(item.profile_photo);
      if (!check.ok) continue;
      const updated = updateStudentPhotoInDb(db, item.student_id, item.profile_photo, {
        role: req.auth!.role,
        name: req.auth!.actorName,
      });
      if (updated) updatedCount++;
    }
    res.json({ updatedCount, students: listStudents(db) });
  });

  app.get('/api/students/:id/learning-profile', (req, res) => {
    const profile = getLearningProfile(db, req.params.id);
    if (!profile) {
      res.status(404).json({ error: 'Profil belajar siswa tidak ditemukan.' });
      return;
    }
    res.json({ learningProfile: profile });
  });

  app.put('/api/students/:id/learning-profile', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const updated = upsertLearningProfile(db, req.params.id, req.body ?? {}, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    res.json({ learningProfile: updated });
  });

  // --- V2.1: SMART STUDENT GROUPING ENGINE & PROJECTS ---
  app.get('/api/groups', (_req, res) => {
    res.json({ groups: listGroups(db) });
  });

  app.post('/api/groups/generate', requireTeacherOrAdmin, (req, res) => {
    const mode = (req.body?.mode || 'heterogeneous') as GroupingMode;
    const subjectId = (req.body?.subject_id || null) as SubjectId | null;
    const groupSize = req.body?.groupSize ? Number(req.body.groupSize) : undefined;
    const groupCount = req.body?.groupCount ? Number(req.body.groupCount) : undefined;
    const cannotPair = Array.isArray(req.body?.cannotPair) ? req.body.cannotPair : [];
    const baseName = req.body?.baseName ? String(req.body.baseName) : undefined;
    const seed = req.body?.seed ? Number(req.body.seed) : undefined;

    const students = listStudents(db);
    const state = readFullAppState(db);
    const learningProfiles = listLearningProfiles(db);

    const drafts = generateSmartGroups({
      students,
      attempts: state.attempts,
      learningProfiles,
      mode,
      subjectId,
      groupSize,
      groupCount,
      cannotPair,
      baseName,
      seed,
    });
    res.json({ drafts });
  });

  app.post('/api/groups/approve', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const groups = Array.isArray(req.body?.groups) ? req.body.groups : [];
    if (groups.length === 0) {
      res.status(400).json({ error: 'Minimal satu kelompok diperlukan untuk disimpan.' });
      return;
    }
    const saved = createGroupsInDb(db, groups, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    res.status(201).json({ groups: saved });
  });

  app.put('/api/groups/:id', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const saved = updateGroupInDb(db, req.params.id, req.body ?? {}, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    res.json({ groups: saved });
  });

  app.delete('/api/groups/:id', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const saved = deleteGroupInDb(db, req.params.id, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    res.json({ groups: saved });
  });

  app.post('/api/groups/:id/projects', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const { project_id, title, description, status, progress_percent, due_date } = req.body ?? {};
    if (!title) {
      res.status(400).json({ error: 'Judul proyek kelompok wajib diisi.' });
      return;
    }
    const saved = upsertGroupProject(
      db,
      {
        project_id,
        group_id: req.params.id,
        title: String(title).trim(),
        description: String(description || '').trim(),
        status: status || 'PLANNED',
        progress_percent: Number(progress_percent ?? 0),
        due_date: due_date || '2026-12-12',
      },
      { role: req.auth!.role, name: req.auth!.actorName }
    );
    res.json({ groups: saved });
  });

  // --- V2.1: REMEDIAL & ENRICHMENT ---
  app.get('/api/remedial', (req, res) => {
    const studentId = req.query.student_id ? String(req.query.student_id) : undefined;
    res.json({ remedialPlans: listRemedialPlans(db, studentId) });
  });

  app.post('/api/remedial', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const { student_id, subject_id, weak_materi } = req.body ?? {};
    if (!student_id || !subject_id || !weak_materi) {
      res.status(400).json({ error: 'Siswa, mata pelajaran, dan materi remedial wajib diisi.' });
      return;
    }
    const plans = upsertRemedialPlan(db, req.body, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    res.json({ remedialPlans: plans });
  });

  app.delete('/api/remedial/:id', requireTeacherOrAdmin, (req, res) => {
    res.json({ remedialPlans: deleteRemedialPlan(db, req.params.id) });
  });

  app.get('/api/enrichment', (req, res) => {
    const studentId = req.query.student_id ? String(req.query.student_id) : undefined;
    res.json({ enrichmentPlans: listEnrichmentPlans(db, studentId) });
  });

  app.post('/api/enrichment', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const { student_id, subject_id, challenge_topic } = req.body ?? {};
    if (!student_id || !subject_id || !challenge_topic) {
      res.status(400).json({ error: 'Siswa, mata pelajaran, dan topik pengayaan wajib diisi.' });
      return;
    }
    const plans = upsertEnrichmentPlan(db, req.body, {
      role: req.auth!.role,
      name: req.auth!.actorName,
    });
    res.json({ enrichmentPlans: plans });
  });

  app.delete('/api/enrichment/:id', requireTeacherOrAdmin, (req, res) => {
    res.json({ enrichmentPlans: deleteEnrichmentPlan(db, req.params.id) });
  });

  // --- V2.1: REFLECTIONS & HOMEROOM NOTES ---
  app.get('/api/reflections', (req, res) => {
    const studentId = req.query.student_id ? String(req.query.student_id) : undefined;
    const subjectId = req.query.subject_id ? (String(req.query.subject_id) as SubjectId) : undefined;
    res.json({ reflections: listReflections(db, { studentId, subjectId }) });
  });

  app.post('/api/reflections', (req, res) => {
    const body = req.body ?? {};
    if (!body.q_learned && !body.teacher_note) {
      res.status(400).json({ error: 'Isi refleksi atau catatan tidak boleh kosong.' });
      return;
    }
    const reflections = createReflection(db, {
      author_role: body.author_role === 'teacher' ? 'teacher' : 'student',
      student_id: body.student_id ?? null,
      subject_id: body.subject_id ?? null,
      q_learned: String(body.q_learned || ''),
      q_understood: String(body.q_understood || ''),
      q_confused: String(body.q_confused || ''),
      q_feeling: String(body.q_feeling || ''),
      q_favorite: String(body.q_favorite || ''),
      q_next_goal: String(body.q_next_goal || ''),
      teacher_note: String(body.teacher_note || ''),
    });
    res.status(201).json({ reflections });
  });

  app.delete('/api/reflections/:id', requireTeacherOrAdmin, (req, res) => {
    res.json({ reflections: deleteReflection(db, req.params.id) });
  });

  app.get('/api/homeroom-notes', (req: AuthenticatedRequest, res) => {
    const studentId = req.query.student_id ? String(req.query.student_id) : undefined;
    const viewerRole = req.auth?.role || 'student';
    res.json({ homeroomNotes: listHomeroomNotes(db, { studentId, viewerRole }) });
  });

  app.post('/api/homeroom-notes', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const { student_id, category, visibility, content, follow_up, note_id } = req.body ?? {};
    if (!student_id || !String(content || '').trim()) {
      res.status(400).json({ error: 'Siswa dan isi catatan wali kelas wajib diisi.' });
      return;
    }
    const notes = upsertHomeroomNote(
      db,
      {
        note_id,
        student_id,
        category: category || 'Perkembangan',
        visibility: visibility || 'teacher_only',
        content: String(content).trim(),
        follow_up: String(follow_up || '').trim(),
      },
      { role: req.auth!.role, name: req.auth!.actorName }
    );
    res.json({ homeroomNotes: notes });
  });

  app.delete('/api/homeroom-notes/:id', requireTeacherOrAdmin, (req, res) => {
    res.json({ homeroomNotes: deleteHomeroomNote(db, req.params.id) });
  });

  // --- V2.1: SCHEDULES & ACADEMIC CALENDAR ---
  app.get('/api/schedules', (_req, res) => {
    res.json({ schedules: listSchedules(db) });
  });

  app.post('/api/schedules', requireTeacherOrAdmin, (req, res) => {
    const { slot_id, day_of_week, time_range, subject_id, title, teacher_name, room } = req.body ?? {};
    if (!day_of_week || !time_range || !title) {
      res.status(400).json({ error: 'Hari, jam, dan nama kegiatan wajib diisi.' });
      return;
    }
    const schedules = upsertScheduleSlot(db, {
      slot_id,
      day_of_week,
      time_range,
      subject_id: subject_id ?? null,
      title,
      teacher_name: teacher_name || 'Wali Kelas V',
      room: room || 'Ruang Kelas V',
    });
    res.json({ schedules });
  });

  app.delete('/api/schedules/:id', requireTeacherOrAdmin, (req, res) => {
    res.json({ schedules: deleteScheduleSlot(db, req.params.id) });
  });

  app.get('/api/calendars', (_req, res) => {
    res.json({ events: listCalendarEvents(db) });
  });

  app.post('/api/calendars', requireTeacherOrAdmin, (req, res) => {
    const { event_id, event_date, end_date, title, category, description } = req.body ?? {};
    if (!event_date || !title) {
      res.status(400).json({ error: 'Tanggal dan judul agenda kalender wajib diisi.' });
      return;
    }
    const events = upsertCalendarEvent(db, {
      event_id,
      event_date,
      end_date: end_date ?? null,
      title,
      category: category || 'Pembelajaran',
      description: description || '',
    });
    res.json({ events });
  });

  app.delete('/api/calendars/:id', requireTeacherOrAdmin, (req, res) => {
    res.json({ events: deleteCalendarEvent(db, req.params.id) });
  });

  // --- V2.1: AI RECOMMENDATIONS & ARTIFACT GENERATOR ---
  app.get('/api/ai/recommendations', requireTeacherOrAdmin, (_req, res) => {
    res.json({ recommendations: listAiRecommendations(db) });
  });

  app.post('/api/ai/recommendations', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const { scope, target_id, title, content } = req.body ?? {};
    if (!title || !content) {
      res.status(400).json({ error: 'Judul dan isi rekomendasi wajib diisi.' });
      return;
    }
    const recommendations = saveAiRecommendation(
      db,
      {
        scope: scope || 'class',
        target_id: target_id || 'cls-5-2026',
        title,
        content,
      },
      { role: req.auth!.role, name: req.auth!.actorName }
    );
    res.status(201).json({ recommendations });
  });

  app.post('/api/ai/generate-artifact', requireTeacherOrAdmin, async (req: AuthenticatedRequest, res) => {
    const artifactType = (req.body?.artifactType || 'modul_ajar') as AiArtifactType;
    const subjectId = (req.body?.subjectId || 'bahasa-indonesia') as SubjectId;
    const topic = String(req.body?.topic || '').trim();
    const additionalNotes = String(req.body?.notes || '').trim();

    const subj = SUBJECT_MAP[subjectId];
    const curr = listSubjectCurriculums(db).find((c) => c.subject_id === subjectId);
    const subjectName = subj?.name || subjectId;
    const activeTopic = topic || curr?.tp[0] || subj?.module.title || subjectName;

    const buildLocalArtifact = (note: string): string => {
      const tpLine = curr?.tp.join(' | ') || subj?.module.learningObjectives.join(' | ') || '';
      const header = `[Draf ${artifactType.toUpperCase()} — ${subjectName} Kelas V SD Negeri 1 Pujiharjo]`;
      const mapTemplates: Record<AiArtifactType, string> = {
        modul_ajar: `${header}\nTopik: ${activeTopic}\nCP: ${curr?.cp || '-'}\nTP: ${tpLine}\nLangkah Inti (70 menit):\n1. Apersepsi kontekstual Tirtoyudo & pertanyaan pemantik.\n2. Eksplorasi konsep melalui MPI interaktif + diskusi kelompok heterogen.\n3. Simulasi/permainan edukatif penguatan konsep.\n4. Asesmen formatif singkat & refleksi 6 poin siswa.\nKKTP: ${curr?.kktp || 'Skor >= 75'}`,
        materi: `${header}\nJudul Materi: ${activeTopic}\nRingkasan Ramah Anak:\n${subj?.module.coreConcepts.map((c, i) => `${i + 1}. ${c.heading}: ${c.summary}`).join('\n') || activeTopic}\nKonteks Lokal: Hubungkan dengan kehidupan sehari-hari siswa di Kecamatan Tirtoyudo.`,
        lkpd: `${header}\nLKPD Kelompok/Mandiri: ${activeTopic}\nTujuan: ${curr?.tp[0] || activeTopic}\nAktivitas 1: Amati gambar/diagram atau simulasi MPI pada layar.\nAktivitas 2: Diskusikan 3 pertanyaan panduan bersama pasangan atau kelompok.\nAktivitas 3: Tuliskan kesimpulan di kolom refleksi dan laporkan ke guru.`,
        soal: `${header}\nKisi-Kisi Paket Mini (PG, PGK MCMA, PGK Kategori) — Topik: ${activeTopic}\n- Nomor 1 (PG, L1): Identifikasi konsep utama ${activeTopic}.\n- Nomor 2 (PGK MCMA, L2): Pilih 2 penerapan nyata dari ${activeTopic}.\n- Nomor 3 (PGK Kategori Benar/Salah, L3): Evaluasi 3 pernyataan studi kasus.\nGunakan Bank Evaluasi ASAS untuk mengambil butir soal terverifikasi.`,
        rubrik: `${header}\nRubrik Penilaian KKTP: ${activeTopic}\n- Perlu Bimbingan (< 60): Masih memerlukan bantuan penuh menjelaskan konsep.\n- Cukup (60–74): Memahami sebagian konsep, perlu klinik remedial.\n- Tuntas Baik (75–89): Memenuhi KKTP secara mandiri dan tepat.\n- Mahir (90–100): Mampu menalar, memberi contoh kontekstual, dan menjadi tutor sebaya.`,
        proyek: `${header}\nProyek P5 / Kelompok: ${activeTopic}\nDurasi: 2 Pertemuan | Anggota: 4 siswa heterogen\nProduk: Poster/Bagan/Laporan Mini Kontekstual Desa Pujiharjo.\nPembagian Peran: Ketua Tim, Pencari Data, Desainer Karya, Penyaji.`,
        simulasi: `${header}\nSkenario Aktivitas Simulasi MPI: ${activeTopic}\n1. Siswa memilih variabel skenario pada laboratorium simulasi.\n2. Mencatat perubahan hasil pengamatan secara langsung.\n3. Menjawab pertanyaan refleksi sebab-akibat.`,
        asesmen: `${header}\nInstrumen Asesmen Formatif: ${activeTopic}\nKomposisi: 5 soal pemanasan + 1 studi kasus kontekstual + ceklis ketercapaian TP.\nTindak lanjut: Skor < 75 diarahkan ke Klinik Remedial; >= 75 ke Tantangan Pengayaan.`,
        analisis: `${header}\nKerangka Analisis Hasil Belajar:\n1. Kelompokkan capaian siswa terhadap KKM 75.\n2. Identifikasi indikator materi dengan persentase < 75%.\n3. Tetapkan intervensi remedial individu/kelompok dan tantangan pengayaan.`,
        refleksi: `${header}\nPanduan Refleksi Guru & Siswa:\n- Siswa menjawab 6 poin refleksi (dipelajari, dipahami, bingung, perasaan, favorit, target).\n- Guru mencatat efektivitas strategi, keterlibatan siswa, dan rencana perbaikan pertemuan berikut.`,
        rekomendasi: `${header}\nRekomendasi Tindak Lanjut Pembelajaran:\n1. Gunakan pembelajaran terdiferensiasi untuk kelompok belum tuntas dan kelompok mahir.\n2. Perkuat komunikasi capaian positif & pendampingan orang tua melalui Parent Hub.`,
      };
      return `${mapTemplates[artifactType]}\n${additionalNotes ? `\nCatatan Tambahan Guru: ${additionalNotes}` : ''}\n(${note})`;
    };

    const ai = getGeminiClient();
    let contentText = '';
    let aiMode = 'local-curriculum';

    if (ai) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Kamu adalah Asisten Perangkat Ajar Kurikulum Merdeka Kelas V SD Negeri 1 Pujiharjo (Kecamatan Tirtoyudo, Kabupaten Malang).
Buat artefak guru bertipe "${artifactType}" untuk Mata Pelajaran "${subjectName}".
Kurikulum resmi di DB:
- CP: ${curr?.cp || '-'}
- TP: ${(curr?.tp || []).join('; ')}
- KKTP: ${curr?.kktp || 'KKM 75'}
Topik spesifik: "${activeTopic}"
${additionalNotes ? `Instruksi tambahan guru: "${additionalNotes}"` : ''}
Tulis terstruktur, praktis siap dipakai guru SD, Bahasa Indonesia baku dan komunikatif.`,
          }),
          6000
        );
        contentText = (response.text || '').trim();
        aiMode = 'gemini';
      } catch {
        contentText = buildLocalArtifact('Dihasilkan dari template kurikulum SQLite lokal saat layanan AI sibuk');
        aiMode = 'local-curriculum-fallback';
      }
    } else {
      contentText = buildLocalArtifact('Dihasilkan dari template kurikulum SQLite lokal (GEMINI_API_KEY belum aktif)');
    }

    saveAiInteraction(db, {
      actor_role: req.auth!.role,
      subject_id: subjectId,
      mode: `artifact_${artifactType}`,
      prompt: `${artifactType}: ${activeTopic}`,
      response: contentText,
    });

    const recommendations = saveAiRecommendation(
      db,
      {
        scope: 'subject',
        target_id: subjectId,
        title: `${artifactType.toUpperCase()} — ${subj?.shortName || subjectId}: ${activeTopic.slice(0, 60)}`,
        content: contentText,
      },
      { role: req.auth!.role, name: req.auth!.actorName }
    );

    res.json({
      artifactType,
      subjectId,
      content: contentText,
      aiMode,
      recommendations,
    });
  });

  // --- AI ENDPOINTS (PRIVACY GUARDED) ---
  app.post('/api/ai/generate-question', requireTeacherOrAdmin, async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'GEMINI_API_KEY belum tersedia di Secrets. Anda tetap dapat menggunakan Generator Kurikulum Lokal.',
      });
      return;
    }

    const { subjectId, subjectName, materi, indikator, tp, levelKognitif, type } = req.body ?? {};
    if (!subjectId || !materi || !type) {
      res.status(400).json({ error: 'Parameter subjectId, materi, dan type wajib diisi.' });
      return;
    }

    try {
      const prompt = `Kamu adalah Agent Penyusun Soal ASAS Kurikulum Merdeka Kelas V SD Negeri 1 Pujiharjo, Kecamatan Tirtoyudo, Kabupaten Malang.
Susun 1 soal bermutu tinggi dalam Bahasa Indonesia (khusus Bahasa Inggris gunakan prompt Bahasa Inggris sederhana yang ramah anak SD; khusus Bahasa Jawa gunakan ragam ngoko/krama sesuai konteks).
Spesifikasi Kisi-Kisi:
- Mata Pelajaran: ${subjectName || subjectId}
- Materi: ${materi}
- Tujuan Pembelajaran (TP): ${tp || materi}
- Level Kognitif: ${levelKognitif || 'L2'}
- Indikator Soal: ${indikator || `Siswa mampu memahami materi ${materi}`}
- Bentuk Soal: ${type} (PG = pilihan ganda 4 opsi 1 benar; PGK_MCMA = 4 opsi dengan 2 atau 3 jawaban benar; PGK_KATEGORI = 3 pernyataan dengan kategori Benar/Salah atau Sesuai/Tidak Sesuai)

Pastikan pembahasan singkat, jelas, dan edukatif untuk siswa kelas 5 SD.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Selalu hasilkan JSON valid sesuai schema. Jangan sertakan teks di luar JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              prompt: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctIndex: { type: Type.INTEGER },
              correctIndices: { type: Type.ARRAY, items: { type: Type.INTEGER } },
              categoryLabels: { type: Type.ARRAY, items: { type: Type.STRING } },
              categoryRows: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    statement: { type: Type.STRING },
                    correctCategory: { type: Type.STRING },
                  },
                },
              },
              explanation: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const generatedQuestion: Question = {
        id: `ai-${subjectId}-${Date.now()}`,
        subjectId,
        number: 51,
        type,
        materi,
        tp: tp || `Memahami ${materi}`,
        levelKognitif: levelKognitif || 'L2',
        indikator: indikator || `Siswa mampu menyelesaikan soal ${materi}`,
        prompt: parsed.prompt || `Soal ${materi}`,
        explanation: parsed.explanation || 'Pelajari kembali konsep utama pada materi ini.',
        isCustom: true,
        ...(type === 'PG'
          ? {
              options:
                Array.isArray(parsed.options) && parsed.options.length >= 4
                  ? parsed.options.slice(0, 4)
                  : ['Pilihan A', 'Pilihan B', 'Pilihan C', 'Pilihan D'],
              correctIndex:
                typeof parsed.correctIndex === 'number'
                  ? Math.max(0, Math.min(3, parsed.correctIndex))
                  : 0,
            }
          : type === 'PGK_MCMA'
            ? {
                options:
                  Array.isArray(parsed.options) && parsed.options.length >= 4
                    ? parsed.options.slice(0, 4)
                    : ['Pilihan 1', 'Pilihan 2', 'Pilihan 3', 'Pilihan 4'],
                correctIndices:
                  Array.isArray(parsed.correctIndices) && parsed.correctIndices.length >= 2
                    ? parsed.correctIndices
                    : [0, 1],
              }
            : {
                categoryLabels:
                  Array.isArray(parsed.categoryLabels) && parsed.categoryLabels.length === 2
                    ? [parsed.categoryLabels[0], parsed.categoryLabels[1]]
                    : ['Benar', 'Salah'],
                categoryRows:
                  Array.isArray(parsed.categoryRows) && parsed.categoryRows.length >= 2
                    ? parsed.categoryRows
                    : [
                        { statement: `Pernyataan 1 tentang ${materi}`, correctCategory: 'Benar' },
                        { statement: `Pernyataan 2 tentang ${materi}`, correctCategory: 'Salah' },
                      ],
              }),
      };

      res.json({ question: generatedQuestion });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal menghubungi Gemini API.',
      });
    }
  });

  app.post('/api/ai/generate-material', requireTeacherOrAdmin, async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY belum tersedia di Secrets.',
      });
      return;
    }

    const { subjectName, topic, objective } = req.body ?? {};
    if (!subjectName || !topic) {
      res.status(400).json({ error: 'Mata pelajaran dan topik wajib diisi.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Susun pengayaan materi interaktif singkat untuk siswa Kelas V SD Negeri 1 Pujiharjo (Kecamatan Tirtoyudo, Kabupaten Malang).
Mata Pelajaran: ${subjectName}
Topik: ${topic}
Tujuan Pembelajaran: ${objective || topic}
Berikan ringkasan konsep ramah anak, 3 poin penting, dan 1 contoh kontekstual kehidupan desa/sekolah.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              heading: { type: Type.STRING },
              summary: { type: Type.STRING },
              keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
              localContext: { type: Type.STRING },
            },
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ concept: parsed });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal menghasilkan materi.',
      });
    }
  });

  app.post('/api/ai/analyze-learning', requireTeacherOrAdmin, async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY belum tersedia di Secrets.',
      });
      return;
    }

    const { classAverage, masteryRate, weakestTopics, remedialStudents } = req.body ?? {};
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Kamu adalah Agent Evaluasi Pembelajaran SD Negeri 1 Pujiharjo.
Analisis hasil belajar kelas V berikut dan berikan rekomendasi pedagogis konkret untuk guru dalam Bahasa Indonesia (maksimal 4 poin singkat):
- Rata-rata kelas: ${classAverage ?? 0}
- Tingkat ketuntasan (KKM 75): ${masteryRate ?? 0}%
- Kompetensi yang paling perlu diperkuat: ${(weakestTopics || []).join(', ') || 'Belum ada data lemah'}
- Siswa perlu pendampingan remedial: ${(remedialStudents || []).join(', ') || 'Tidak ada'}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              remedialSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              enrichmentSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ analysis: parsed });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal menganalisis hasil belajar.',
      });
    }
  });

  // Student AI Tutor — 8 scaffolding modes, ONLY non-sensitive data of active student_id
  app.post('/api/ai/tutor', async (req, res) => {
    const studentId = String(req.body?.studentId || '');
    const subjectId = String(req.body?.subjectId || 'bahasa-indonesia');
    const message = String(req.body?.message || '').trim();
    const mode = String(req.body?.mode || 'bertanya') as AiTutorMode;
    if (!studentId || !message) {
      res.status(400).json({ error: 'Siswa dan pertanyaan wajib diisi.' });
      return;
    }

    const student = getStudentById(db, studentId);
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }

    // Privacy guard: strip NIK, birth_date, address, parent_id, and other students
    const safeProfile = sanitizeStudentForAi(student);
    const fullState = readFullAppState(db);
    const studentAttempts = fullState.attempts.filter(
      (a) => a.studentId === student.student_id && a.subjectId === subjectId
    );
    const weakTopics = studentAttempts[0]?.materiBreakdown
      .filter((m) => m.percentage < KKM_SCORE)
      .map((m) => `${m.materi} (${m.percentage}%)`) ?? [];

    const subjectInfo = SUBJECT_MAP[subjectId as keyof typeof SUBJECT_MAP];
    const modeInstructions: Record<AiTutorMode, string> = {
      belajar: 'Jelaskan konsep langkah demi langkah secara sederhana dan ramah anak.',
      bertanya: 'Jawab pertanyaan siswa dengan analogi sehari-hari dan pertanyaan balik singkat agar siswa berpikir.',
      latihan: 'Berikan 1-2 soal latihan bertahap beserta petunjuk langkah mengerjakan (scaffolding), jangan langsung membocorkan semua jawaban.',
      kuis: 'Berikan 1 pertanyaan kuis mini cepat dengan 4 pilihan dan minta siswa memilih sebelum dibahas.',
      tantangan: 'Berikan tantangan berpikir kritis (HOTS) kontekstual lingkungan sekolah/Tirtoyudo.',
      refleksi: 'Ajak siswa merenungkan apa yang sudah dipahami dan target belajar berikutnya secara positif.',
      remedial: 'Bimbing dengan bahasa sangat pelan dan langkah kecil agar siswa tidak berkecil hati.',
      pengayaan: 'Dorong eksplorasi lebih dalam dan ide karya kreatif.',
    };

    const ai = getGeminiClient();
    const localTutorReply = (reasonNote: string) => {
      const baseTopic =
        weakTopics.length > 0
          ? weakTopics.join(', ')
          : subjectInfo?.module.learningObjectives[0] || 'konsep utama';
      const modeIntro: Record<AiTutorMode, string> = {
        belajar: `Yuk pelajari pelan-pelan ${subjectInfo?.name || subjectId}! Langkah 1: baca ringkasan konsep "${subjectInfo?.module.coreConcepts[0]?.heading || baseTopic}". Langkah 2: amati contoh nyata di sekitar sekolah kita.`,
        bertanya: `Pertanyaan yang bagus, ${safeProfile.first_name}! Sebelum ke jawaban akhir, coba ingat kata kunci pada topik ${baseTopic}. Apa hubungan antara pertanyaanmu dengan materi itu?`,
        latihan: `Ayo berlatih bertahap! Coba selesaikan dulu bagian pertama tentang ${baseTopic}, lalu tuliskan langkahmu di sini agar Kakak Tutor cek bersama.`,
        kuis: `Kuis Cepat ${subjectInfo?.shortName || subjectId}: Mengacu pada "${baseTopic}", manakah langkah paling tepat? Coba tulis pilihanmu (A/B/C/D) beserta alasannya!`,
        tantangan: `Tantangan Jagoan: Bayangkan kamu menerapkan ${baseTopic} untuk membantu kegiatan di Desa Pujiharjo. Rancangan apa yang paling bermanfaat?`,
        refleksi: `Bagus sekali sudah belajar hari ini! Dari materi ${baseTopic}, bagian mana yang sudah paling kamu kuasai dan bagian mana yang masih ingin ditanyakan?`,
        remedial: `Tenang ya ${safeProfile.first_name}, kita ulang dari dasar bersama-sama. Fokus dulu pada 1 ide pokok "${baseTopic}" lalu coba 1 contoh paling sederhana.`,
        pengayaan: `Hebat! Karena kamu sudah menguasai dasar ${subjectInfo?.shortName || subjectId}, coba kembangkan ide proyek mini tentang ${baseTopic}.`,
      };
      return `Halo ${safeProfile.first_name}! [Mode ${mode.toUpperCase()}]\n${modeIntro[mode] || modeIntro.bertanya}\n(${reasonNote})`;
    };

    let replyText = '';
    let aiMode = 'local-tutor';

    if (!ai) {
      replyText = localTutorReply(
        'Catatan: GEMINI_API_KEY belum aktif di Secrets, jawaban memakai panduan kurikulum lokal.'
      );
    } else {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Kamu adalah Kakak Tutor AI yang ramah, sabar, dan inspiratif untuk siswa Kelas V SD Negeri 1 Pujiharjo.
Mode bimbingan aktif: ${mode} (${modeInstructions[mode] || modeInstructions.bertanya})
Profil non-sensitif siswa aktif: ${JSON.stringify(safeProfile)}
Mata pelajaran: ${subjectInfo?.name || subjectId}
Topik perlu penguatan: ${weakTopics.join(', ') || 'Belum ada catatan nilai rendah'}
Pesan siswa: "${message}"

Aturan:
1. Gunakan Bahasa Indonesia ramah anak SD kelas 5 (tanpa istilah medis/diagnosis).
2. Jika siswa bertanya soal evaluasi, beri scaffolding bertahap agar siswa ikut berpikir aktif.
3. Maksimal 3 paragraf pendek yang jelas dan memberi semangat.`,
          }),
          6000
        );
        replyText = (response.text || '').trim();
        aiMode = 'gemini';
      } catch {
        replyText = localTutorReply(
          'Catatan: layanan AI sedang sibuk sementara, jawaban disusun dari profil belajar non-sensitif dan kisi-kisi lokal.'
        );
        aiMode = 'local-tutor-fallback';
      }
    }

    saveAiInteraction(db, {
      actor_role: 'student',
      student_id: student.student_id,
      subject_id: subjectId,
      mode: `tutor_${mode}`,
      prompt: message,
      response: replyText,
    });

    res.json({
      aiMode,
      mode,
      reply: replyText,
      privacyGuard: 'Hanya profil non-sensitif siswa aktif yang digunakan (tanpa NIK/alamat/siswa lain).',
    });
  });

  // Teacher AI Assistant — Teacher/Admin only, queries live 25-student SQLite DB, NEVER includes NIK
  app.post('/api/ai/teacher-assistant', requireTeacherOrAdmin, async (req: AuthenticatedRequest, res) => {
    const query = String(req.body?.query || '').trim();
    if (!query) {
      res.status(400).json({ error: 'Perintah atau pertanyaan untuk AI Teacher Assistant wajib diisi.' });
      return;
    }

    const students = listStudents(db);
    const safeStudents = students.map(sanitizeStudentForAi);
    const verificationSummary = getVerificationSummaryInDb(db);
    const state = readFullAppState(db);
    const gradebook = buildClassGradebook(students, state.attempts);
    const analytics = buildClassAnalytics(gradebook, state.attempts);
    const assignments = listAssignments(db);
    const submissions = listSubmissions(db);
    const attendance = listAttendance(db);

    const pendingAssignmentsSummary = assignments.map((asg) => {
      const targetIds =
        asg.target_type === 'CLASS'
          ? students.map((s) => s.student_id)
          : asg.target_student_ids;
      const doneIds = new Set(
        submissions
          .filter((sub) => sub.assignment_id === asg.assignment_id && sub.status !== 'PENDING')
          .map((sub) => sub.student_id)
      );
      const pendingNames = students
        .filter((s) => targetIds.includes(s.student_id) && !doneIds.has(s.student_id))
        .map((s) => s.full_name);
      return {
        title: asg.title,
        subject: SUBJECT_MAP[asg.subject_id]?.shortName || asg.subject_id,
        dueDate: asg.due_date,
        submittedCount: doneIds.size,
        pendingCount: pendingNames.length,
        pendingSample: pendingNames.slice(0, 8),
      };
    });

    const remedialStudents = gradebook
      .filter((r) => r.needsRemedialCount > 0 || (r.average !== null && r.average < KKM_SCORE))
      .map((r) => ({ name: r.name, average: r.average, needsRemedialCount: r.needsRemedialCount }));

    const enrichmentStudents = gradebook
      .filter((r) => r.average !== null && r.average >= KKM_SCORE && r.needsRemedialCount === 0)
      .map((r) => ({ name: r.name, average: r.average }));

    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'AI_TEACHER_QUERY',
      'ai_teacher_assistant',
      'kelas-5-2026',
      `Query AI Teacher Assistant: "${query.slice(0, 100)}"`
    );

    const enrollments = listSubjectEnrollments(db);
    const groups = listGroups(db);
    const remedialPlans = listRemedialPlans(db);
    const enrichmentPlans = listEnrichmentPlans(db);

    // Strictly omit NIK, birth_date, address, parent_id before building AI prompt context
    const dbContext = {
      totalActiveStudents: students.length,
      totalSubjects: SUBJECT_ORDER.length,
      paiStudentsCount: enrollments.filter((e) => e.subject_id === 'pai' && e.enrolled).length,
      pakStudentsCount: enrollments.filter((e) => e.subject_id === 'pak' && e.enrolled).length,
      groupsCount: groups.length,
      remedialPlansCount: remedialPlans.length,
      enrichmentPlansCount: enrichmentPlans.length,
      verificationSummary,
      classAverage: analytics.classAverage,
      masteryRate: analytics.masteryRate,
      weakestCompetencies: analytics.weakestCompetencies,
      remedialStudents,
      enrichmentStudents,
      pendingAssignmentsSummary,
      attendanceCountToday: attendance.length,
      roster: students.map((s) => ({
        no: s.student_number,
        name: s.full_name,
        nis: s.nis,
        nisn: s.nisn,
        gender: s.gender,
        religion: s.religion,
        verification_status: s.verification_status,
        missing_fields: s.missing_fields,
        xp: s.progress.xp,
      })),
    };

    const buildDbSummaryReply = (reasonNote: string) => {
      const lines: string[] = [
        `Ringkasan Database Resmi Kelas V (${safeStudents.length} siswa aktif, ${SUBJECT_ORDER.length} mata pelajaran, PAI: ${dbContext.paiStudentsCount} siswa Islam, PAK: ${dbContext.pakStudentsCount} siswa Kristen, rata-rata ASAS ${analytics.classAverage}, ketuntasan ${analytics.masteryRate}%):`,
      ];
      if (verificationSummary.flaggedStudents.length > 0) {
        lines.push(
          `• Data perlu verifikasi (${verificationSummary.flaggedStudents.length}): ${verificationSummary.flaggedStudents
            .map((f) => `${f.full_name} [Kurang: ${f.missing_fields.join(', ')}]`)
            .join('; ')}`
        );
      }
      if (remedialStudents.length > 0) {
        lines.push(
          `• Kelompok Remedial (< KKM 75): ${remedialStudents
            .map((r) => `${r.name} (rata-rata ${r.average})`)
            .join(', ')}`
        );
      }
      if (enrichmentStudents.length > 0) {
        lines.push(
          `• Kelompok Pengayaan (>= KKM 75): ${enrichmentStudents
            .map((r) => `${r.name} (rata-rata ${r.average})`)
            .join(', ')}`
        );
      }
      lines.push(
        `• Kelompok Belajar Aktif: ${groups.length} kelompok | Program Remedial: ${remedialPlans.length} | Program Pengayaan: ${enrichmentPlans.length}`
      );
      if (analytics.weakestCompetencies.length > 0) {
        lines.push(
          `• Kompetensi perlu penguatan: ${analytics.weakestCompetencies
            .slice(0, 3)
            .map((w) => `${w.materi} (${w.percentage}%)`)
            .join(', ')}`
        );
      }
      if (pendingAssignmentsSummary.length > 0) {
        const first = pendingAssignmentsSummary[0];
        lines.push(
          `• Tugas "${first.title}": ${first.submittedCount} sudah kumpul, ${first.pendingCount} belum mengumpulkan.`
        );
      }
      lines.push(`• Catatan: ${reasonNote}`);
      return lines.join('\n');
    };

    const ai = getGeminiClient();
    let replyText = '';
    let aiMode = 'database-summary';

    if (!ai) {
      replyText = buildDbSummaryReply(
        'GEMINI_API_KEY belum aktif di Secrets, jawaban disusun langsung dari kueri database SQLite tanpa menyertakan NIK.'
      );
    } else {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Kamu adalah AI Teacher Assistant resmi untuk Guru Kelas V SD Negeri 1 Pujiharjo.
Gunakan HANYA fakta dari JSON database resmi berikut (jangan pernah mengarang nama siswa atau nilai di luar data ini; data NIK sengaja tidak disertakan demi privasi):
${JSON.stringify(dbContext)}

Permintaan Guru: "${query}"

Berikan jawaban yang terstruktur, akurat, jelas, dalam Bahasa Indonesia profesional untuk guru SD (tanpa diagnosis psikologis/medis).`,
          }),
          6000
        );
        replyText = (response.text || '').trim();
        aiMode = 'gemini';
      } catch {
        replyText = buildDbSummaryReply(
          'Model Gemini AI sedang mengalami lonjakan permintaan sementara, sehingga jawaban disusun langsung dari database SQLite resmi tanpa menyertakan NIK.'
        );
        aiMode = 'database-summary-fallback';
      }
    }

    saveAiInteraction(db, {
      actor_role: req.auth!.role,
      mode: 'teacher_assistant',
      prompt: query,
      response: replyText,
    });

    res.json({
      aiMode,
      reply: replyText,
      privacyGuard: 'Data NIK tidak pernah dikirim ke prompt AI dan kueri ini tercatat di audit log.',
    });
  });

  // --- V3 AI LEARNING PLATFORM ROUTES ---
  registerV3Routes(app, db, { requireTeacherOrAdmin, getGeminiClient });

  // --- V4 SCHOOL LEARNING HUB ROUTES ---
  registerV4Routes(app, db, { signToken, requireTeacherOrAdmin, getGeminiClient });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MPI Server V2 running at http://localhost:${PORT}`);
  });
}

startServer();
