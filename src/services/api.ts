import { SEED_ACTIVITIES, SEED_ATTEMPTS, SEED_STUDENTS } from '../data/seedStudents';
import {
  ActivityEntry,
  AiArtifactType,
  AiRecommendationRecord,
  AiTutorMode,
  AppStoreState,
  AssignmentKind,
  AssignmentRecord,
  AssignmentSubmission,
  AssignmentTargetType,
  AttendanceRecord,
  AuditLogEntry,
  AuthSession,
  CalendarEvent,
  ClassRecord,
  CognitiveLevel,
  EnrichmentPlan,
  EvaluationAttempt,
  GenderCode,
  GroupingMode,
  GroupProject,
  HomeroomNote,
  HomeroomVisibility,
  ImportPreviewRow,
  LearningModuleSection,
  ParentLinkRecord,
  PortfolioCategory,
  PortfolioItem,
  Question,
  QuestionType,
  ReflectionRecord,
  RemedialPlan,
  ScheduleSlot,
  StudentGroup,
  StudentLearningProfile,
  StudentRecord,
  StudentSubjectEnrollment,
  SubjectCurriculum,
  SubjectId,
} from '../types/mpi';

const LOCAL_STORAGE_KEY = 'mpi_pujiharjo_kelas5_v2';

function authHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export function createInitialStoreState(): AppStoreState {
  return {
    students: SEED_STUDENTS,
    activeStudentId: SEED_STUDENTS[0].id,
    attempts: SEED_ATTEMPTS,
    activities: SEED_ACTIVITIES,
    customQuestions: [],
    customMaterials: {},
  };
}

export async function loadAppState(): Promise<AppStoreState> {
  try {
    const res = await fetch('/api/state');
    if (res.ok) {
      const data = (await res.json()) as AppStoreState;
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
      } catch {
        // Ignore storage quota warnings
      }
      return data;
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (cached) {
      return JSON.parse(cached) as AppStoreState;
    }
  } catch {
    // Ignore parse error
  }

  return createInitialStoreState();
}

export async function saveAppState(state: AppStoreState): Promise<void> {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore localStorage quota error
  }

  try {
    await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
  } catch {
    // Offline fallback preserved in localStorage
  }
}

export async function resetDemoState(token: string | null): Promise<{
  state?: AppStoreState;
  error?: string;
}> {
  const res = await fetch('/api/reset-demo', {
    method: 'POST',
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) {
    return { error: data.error || 'Gagal mereset data resmi.' };
  }
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore
  }
  return { state: data as AppStoreState };
}

// --- AUTH API ---
export async function fetchAuthStatus(token: string | null): Promise<{
  configured: boolean;
  envConfigured: boolean;
  session: AuthSession | null;
}> {
  const res = await fetch('/api/auth/status', {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  return res.json();
}

export async function setupTeacherPasscode(payload: {
  passcode: string;
  role?: 'teacher' | 'admin';
  actorName?: string;
}): Promise<{ session?: AuthSession; error?: string }> {
  const res = await fetch('/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal mengatur passcode.' };
  return { session: data.session };
}

export async function loginAuth(payload: {
  mode: 'teacher' | 'admin' | 'parent' | 'student';
  passcode?: string;
  verificationCode?: string;
  studentId?: string;
}): Promise<{ session?: AuthSession; error?: string; code?: string }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal masuk.', code: data.code };
  return { session: data.session };
}

// --- STUDENT MASTER DATA API ---
export async function fetchStudents(params?: {
  search?: string;
  class_id?: string;
  gender?: string;
  verification_status?: string;
  academic_year?: string;
  include_archived?: boolean;
}): Promise<{ students: StudentRecord[]; total: number }> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.class_id) qs.set('class_id', params.class_id);
  if (params?.gender) qs.set('gender', params.gender);
  if (params?.verification_status) qs.set('verification_status', params.verification_status);
  if (params?.academic_year) qs.set('academic_year', params.academic_year);
  if (params?.include_archived) qs.set('include_archived', 'true');
  const res = await fetch(`/api/students?${qs.toString()}`);
  return res.json();
}

export interface StudentFullProfileResponse {
  student: StudentRecord;
  attempts: EvaluationAttempt[];
  activities: ActivityEntry[];
  assignments: AssignmentRecord[];
  submissions: AssignmentSubmission[];
  portfolios: PortfolioItem[];
  attendance: AttendanceRecord[];
  learningProfile?: StudentLearningProfile | null;
  enrollments?: StudentSubjectEnrollment[];
  groups?: StudentGroup[];
  remedialPlans?: RemedialPlan[];
  enrichmentPlans?: EnrichmentPlan[];
  reflectionEntries?: ReflectionRecord[];
  homeroomNotes?: HomeroomNote[];
  parent: {
    parent_id: string;
    guardian_name: string;
    relationship: string;
    phone: string | null;
    verified: boolean;
    verification_code: string | null;
  } | null;
  history: AuditLogEntry[];
}

export async function fetchStudentProfile(
  studentId: string,
  token: string | null
): Promise<StudentFullProfileResponse> {
  const res = await fetch(`/api/students/${encodeURIComponent(studentId)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) throw new Error('Gagal memuat profil lengkap siswa.');
  return res.json();
}

export async function fetchStudentSensitiveNik(
  studentId: string,
  token: string | null
): Promise<{ student_id: string; full_name: string; nik: string | null; error?: string }> {
  const res = await fetch(`/api/students/${encodeURIComponent(studentId)}/sensitive`, {
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) return { student_id: studentId, full_name: '', nik: null, error: data.error };
  return data;
}

export interface StudentMutationPayload {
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
  enrollment_status?: 'ACTIVE' | 'ARCHIVED' | 'TRANSFERRED';
  academic_year?: string;
  avatarId?: StudentRecord['avatarId'];
}

export async function createStudentApi(
  payload: StudentMutationPayload,
  token: string | null
): Promise<{ student?: StudentRecord; error?: string }> {
  const res = await fetch('/api/students', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menambah siswa.' };
  return { student: data.student };
}

export async function updateStudentApi(
  studentId: string,
  payload: Partial<StudentMutationPayload> & { verifyNow?: boolean },
  token: string | null
): Promise<{ student?: StudentRecord; error?: string }> {
  const res = await fetch(`/api/students/${encodeURIComponent(studentId)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal memperbarui siswa.' };
  return { student: data.student };
}

export async function verifyStudentApi(
  studentId: string,
  payload: Partial<StudentMutationPayload>,
  token: string | null
): Promise<{ student?: StudentRecord; error?: string }> {
  const res = await fetch(`/api/students/${encodeURIComponent(studentId)}/verify`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal memverifikasi siswa.' };
  return { student: data.student };
}

export async function deleteOrArchiveStudentApi(
  studentId: string,
  mode: 'archive' | 'delete',
  token: string | null
): Promise<{ ok?: boolean; error?: string }> {
  const res = await fetch(`/api/students/${encodeURIComponent(studentId)}?mode=${mode}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus siswa.' };
  return { ok: true };
}

export async function fetchVerificationSummary(): Promise<{
  totalStudents: number;
  archivedCount: number;
  verifiedCount: number;
  needsVerificationCount: number;
  missingNisCount: number;
  missingNisnCount: number;
  missingBirthCount: number;
  missingAddressCount: number;
  flaggedStudents: {
    student_id: string;
    student_number: number | null;
    full_name: string;
    nis: string | null;
    nisn: string | null;
    verification_status: StudentRecord['verification_status'];
    missing_fields: string[];
  }[];
}> {
  const res = await fetch('/api/verification/summary');
  return res.json();
}

export async function parseImportFileApi(
  payload: { fileType: 'csv' | 'xls' | 'xlsx' | 'pdf'; content?: string; base64?: string },
  token: string | null
): Promise<{ rows?: ImportPreviewRow[]; error?: string }> {
  const res = await fetch('/api/students/import/parse', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal membaca file impor.' };
  return { rows: data.rows };
}

export async function commitImportRowsApi(
  rows: ImportPreviewRow[],
  classId: string,
  token: string | null
): Promise<{ importedCount?: number; error?: string }> {
  const res = await fetch('/api/students/import/commit', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ rows, class_id: classId }),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan data impor.' };
  return { importedCount: data.importedCount };
}

// --- CLASSES API ---
export interface EnrichedClassRecord extends ClassRecord {
  studentCount: number;
  maleCount: number;
  femaleCount: number;
  verifiedCount: number;
}

export async function fetchClassesApi(): Promise<EnrichedClassRecord[]> {
  const res = await fetch('/api/classes');
  const data = await res.json();
  return data.classes || [];
}

export async function updateClassApi(
  classId: string,
  payload: Partial<Pick<ClassRecord, 'class_name' | 'academic_year' | 'homeroom_teacher' | 'subjects'>>,
  token: string | null
): Promise<{ classes?: ClassRecord[]; error?: string }> {
  const res = await fetch(`/api/classes/${encodeURIComponent(classId)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal memperbarui kelas.' };
  return { classes: data.classes };
}

export async function assignStudentToClassApi(
  classId: string,
  studentId: string,
  token: string | null
): Promise<{ error?: string }> {
  const res = await fetch(`/api/classes/${encodeURIComponent(classId)}/students`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ student_id: studentId }),
  });
  const data = await res.json();
  return res.ok ? {} : { error: data.error || 'Gagal menugaskan siswa.' };
}

export async function removeStudentFromClassApi(
  classId: string,
  studentId: string,
  token: string | null
): Promise<{ error?: string }> {
  const res = await fetch(
    `/api/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(studentId)}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    }
  );
  const data = await res.json();
  return res.ok ? {} : { error: data.error || 'Gagal melepas siswa dari kelas.' };
}

// --- LMS ASSIGNMENTS, PORTFOLIOS, ATTENDANCE, PARENTS, AUDIT ---
export async function fetchAssignmentsApi(): Promise<{
  assignments: AssignmentRecord[];
  submissions: AssignmentSubmission[];
}> {
  const res = await fetch('/api/assignments');
  return res.json();
}

export async function createAssignmentApi(
  payload: {
    class_id: string;
    subject_id: SubjectId;
    title: string;
    description: string;
    target_type: AssignmentTargetType;
    target_student_ids: string[];
    due_date: string;
    assignment_type: AssignmentKind;
  },
  token: string | null
): Promise<{ assignments?: AssignmentRecord[]; submissions?: AssignmentSubmission[]; error?: string }> {
  const res = await fetch('/api/assignments', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal membuat tugas.' };
  return { assignments: data.assignments, submissions: data.submissions };
}

export async function submitAssignmentApi(
  assignmentId: string,
  payload: { student_id: string; submission_text: string }
): Promise<{ submissions?: AssignmentSubmission[]; error?: string }> {
  const res = await fetch(`/api/assignments/${encodeURIComponent(assignmentId)}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal mengumpulkan tugas.' };
  return { submissions: data.submissions };
}

export async function gradeSubmissionApi(
  submissionId: string,
  payload: { score: number; feedback: string },
  token: string | null
): Promise<{ submissions?: AssignmentSubmission[]; error?: string }> {
  const res = await fetch(`/api/submissions/${encodeURIComponent(submissionId)}/grade`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan nilai.' };
  return { submissions: data.submissions };
}

export async function fetchPortfoliosApi(studentId?: string): Promise<PortfolioItem[]> {
  const qs = studentId ? `?student_id=${encodeURIComponent(studentId)}` : '';
  const res = await fetch(`/api/portfolios${qs}`);
  const data = await res.json();
  return data.portfolios || [];
}

export async function createPortfolioApi(payload: {
  student_id: string;
  subject_id: SubjectId;
  title: string;
  category: PortfolioCategory;
  description: string;
}): Promise<{ portfolios?: PortfolioItem[]; error?: string }> {
  const res = await fetch('/api/portfolios', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan portofolio.' };
  return { portfolios: data.portfolios };
}

export async function deletePortfolioApi(
  portfolioId: string,
  token: string | null
): Promise<{ portfolios?: PortfolioItem[]; error?: string }> {
  const res = await fetch(`/api/portfolios/${encodeURIComponent(portfolioId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus portofolio.' };
  return { portfolios: data.portfolios };
}

export async function fetchAttendanceApi(date?: string): Promise<AttendanceRecord[]> {
  const qs = date ? `?date=${encodeURIComponent(date)}` : '';
  const res = await fetch(`/api/attendance${qs}`);
  const data = await res.json();
  return data.attendance || [];
}

export async function saveAttendanceApi(
  payload: {
    date: string;
    class_id: string;
    records: { student_id: string; status: AttendanceRecord['status']; note?: string | null }[];
  },
  token: string | null
): Promise<{ attendance?: AttendanceRecord[]; error?: string }> {
  const res = await fetch('/api/attendance', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan presensi.' };
  return { attendance: data.attendance };
}

export async function fetchParentLinksApi(token: string | null): Promise<{
  links?: ParentLinkRecord[];
  error?: string;
}> {
  const res = await fetch('/api/parents/links', { headers: authHeaders(token) });
  const data = await res.json();
  if (!res.ok) return { error: data.error };
  return { links: data.links };
}

export async function verifyParentCodeApi(payload: {
  verificationCode: string;
  guardianName?: string;
  phone?: string;
}): Promise<{ session?: AuthSession; student?: StudentRecord; error?: string }> {
  const res = await fetch('/api/parents/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Kode verifikasi tidak valid.' };
  return { session: data.session, student: data.student };
}

export async function fetchAuditLogsApi(token: string | null): Promise<{
  logs?: AuditLogEntry[];
  error?: string;
}> {
  const res = await fetch('/api/audit-logs', { headers: authHeaders(token) });
  const data = await res.json();
  if (!res.ok) return { error: data.error };
  return { logs: data.logs };
}

// --- AI API ---
export interface GenerateQuestionPayload {
  subjectId: SubjectId;
  subjectName: string;
  materi: string;
  tp: string;
  levelKognitif: CognitiveLevel;
  indikator: string;
  type: QuestionType;
}

export async function requestAiQuestion(
  payload: GenerateQuestionPayload,
  token: string | null
): Promise<{
  question?: Question;
  error?: string;
  code?: string;
}> {
  const res = await fetch('/api/ai/generate-question', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    return { error: data.error || 'Gagal membuat soal AI.', code: data.code };
  }
  return { question: data.question as Question };
}

export async function requestAiMaterial(
  payload: {
    subjectName: string;
    topic: string;
    objective: string;
  },
  token: string | null
): Promise<{
  concept?: LearningModuleSection['coreConcepts'][number];
  error?: string;
  code?: string;
}> {
  const res = await fetch('/api/ai/generate-material', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    return { error: data.error || 'Gagal membuat materi AI.', code: data.code };
  }
  return { concept: data.concept };
}

export async function requestAiLearningAnalysis(
  payload: {
    classAverage: number;
    masteryRate: number;
    weakestTopics: string[];
    remedialStudents: string[];
  },
  token: string | null
): Promise<{
  analysis?: {
    summary: string;
    remedialSteps: string[];
    enrichmentSteps: string[];
  };
  error?: string;
  code?: string;
}> {
  const res = await fetch('/api/ai/analyze-learning', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    return { error: data.error || 'Gagal menganalisis hasil belajar.', code: data.code };
  }
  return { analysis: data.analysis };
}

export async function requestAiTutorApi(payload: {
  studentId: string;
  subjectId: SubjectId;
  message: string;
  mode?: AiTutorMode;
}): Promise<{ reply?: string; aiMode?: string; mode?: AiTutorMode; privacyGuard?: string; error?: string }> {
  const res = await fetch('/api/ai/tutor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghubungi AI Tutor.' };
  return data;
}

export async function requestAiTeacherAssistantApi(
  query: string,
  token: string | null
): Promise<{ reply?: string; aiMode?: string; privacyGuard?: string; error?: string }> {
  const res = await fetch('/api/ai/teacher-assistant', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ query }),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghubungi AI Teacher Assistant.' };
  return data;
}

// --- V2.1 CURRICULUM, ENROLLMENTS, PHOTOS & LEARNING PROFILES ---
export async function fetchSubjectCurriculumsApi(): Promise<SubjectCurriculum[]> {
  const res = await fetch('/api/subjects/curriculum');
  const data = await res.json();
  return data.curriculums || [];
}

export async function updateSubjectCurriculumApi(
  subjectId: SubjectId,
  payload: Partial<SubjectCurriculum>,
  token: string | null
): Promise<{ curriculums?: SubjectCurriculum[]; error?: string }> {
  const res = await fetch(`/api/subjects/curriculum/${encodeURIComponent(subjectId)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal memperbarui kurikulum.' };
  return { curriculums: data.curriculums };
}

export async function fetchEnrollmentsApi(params?: {
  student_id?: string;
  subject_id?: SubjectId;
}): Promise<StudentSubjectEnrollment[]> {
  const qs = new URLSearchParams();
  if (params?.student_id) qs.set('student_id', params.student_id);
  if (params?.subject_id) qs.set('subject_id', params.subject_id);
  const res = await fetch(`/api/enrollments?${qs.toString()}`);
  const data = await res.json();
  return data.enrollments || [];
}

export async function updateEnrollmentApi(
  payload: { student_id: string; subject_id: SubjectId; enrolled: boolean },
  token: string | null
): Promise<{ enrollments?: StudentSubjectEnrollment[]; error?: string }> {
  const res = await fetch('/api/enrollments', {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal memperbarui keikutsertaan.' };
  return { enrollments: data.enrollments };
}

export async function uploadStudentPhotoApi(
  studentId: string,
  profile_photo: string | null,
  token: string | null
): Promise<{ student?: StudentRecord; error?: string }> {
  const res = await fetch(`/api/students/${encodeURIComponent(studentId)}/photo`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ profile_photo }),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal mengunggah foto siswa.' };
  return { student: data.student };
}

export async function batchUploadStudentPhotosApi(
  items: { student_id: string; profile_photo: string }[],
  token: string | null
): Promise<{ updatedCount?: number; students?: StudentRecord[]; error?: string }> {
  const res = await fetch('/api/students/photos/batch', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ items }),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal mengunggah foto massal.' };
  return { updatedCount: data.updatedCount, students: data.students };
}

export async function updateLearningProfileApi(
  studentId: string,
  payload: Partial<StudentLearningProfile>,
  token: string | null
): Promise<{ learningProfile?: StudentLearningProfile; error?: string }> {
  const res = await fetch(`/api/students/${encodeURIComponent(studentId)}/learning-profile`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal memperbarui profil belajar.' };
  return { learningProfile: data.learningProfile };
}

// --- V2.1 SMART GROUPING ENGINE & PROJECTS ---
export async function fetchGroupsApi(): Promise<StudentGroup[]> {
  const res = await fetch('/api/groups');
  const data = await res.json();
  return data.groups || [];
}

export async function generateGroupDraftsApi(
  payload: {
    mode: GroupingMode;
    subject_id?: SubjectId | null;
    groupSize?: number;
    groupCount?: number;
    cannotPair?: [string, string][];
    baseName?: string;
    seed?: number;
  },
  token: string | null
): Promise<{
  drafts?: {
    name: string;
    mode: GroupingMode;
    rationale: string;
    suggested_activity: string;
    members: { student_id: string; student_name: string; role_in_group: string; score: number | null }[];
  }[];
  error?: string;
}> {
  const res = await fetch('/api/groups/generate', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyusun draf kelompok.' };
  return { drafts: data.drafts };
}

export async function approveGroupsApi(
  groups: {
    subject_id: SubjectId | null;
    name: string;
    mode: GroupingMode;
    rationale: string;
    suggested_activity: string;
    approved?: boolean;
    members: { student_id: string; role_in_group: string }[];
  }[],
  token: string | null
): Promise<{ groups?: StudentGroup[]; error?: string }> {
  const res = await fetch('/api/groups/approve', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ groups }),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyetujui kelompok.' };
  return { groups: data.groups };
}

export async function updateGroupApi(
  groupId: string,
  payload: {
    name?: string;
    rationale?: string;
    suggested_activity?: string;
    approved?: boolean;
    members?: { student_id: string; role_in_group: string }[];
  },
  token: string | null
): Promise<{ groups?: StudentGroup[]; error?: string }> {
  const res = await fetch(`/api/groups/${encodeURIComponent(groupId)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal memperbarui kelompok.' };
  return { groups: data.groups };
}

export async function deleteGroupApi(
  groupId: string,
  token: string | null
): Promise<{ groups?: StudentGroup[]; error?: string }> {
  const res = await fetch(`/api/groups/${encodeURIComponent(groupId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus kelompok.' };
  return { groups: data.groups };
}

export async function upsertGroupProjectApi(
  groupId: string,
  payload: Omit<GroupProject, 'project_id' | 'group_id' | 'updated_at'> & { project_id?: string },
  token: string | null
): Promise<{ groups?: StudentGroup[]; error?: string }> {
  const res = await fetch(`/api/groups/${encodeURIComponent(groupId)}/projects`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan proyek kelompok.' };
  return { groups: data.groups };
}

// --- V2.1 REMEDIAL, ENRICHMENT, REFLECTIONS, HOMEROOM NOTES ---
export async function fetchRemedialPlansApi(studentId?: string): Promise<RemedialPlan[]> {
  const qs = studentId ? `?student_id=${encodeURIComponent(studentId)}` : '';
  const res = await fetch(`/api/remedial${qs}`);
  const data = await res.json();
  return data.remedialPlans || [];
}

export async function upsertRemedialPlanApi(
  payload: Omit<RemedialPlan, 'plan_id' | 'updated_at' | 'created_by'> & { plan_id?: string },
  token: string | null
): Promise<{ remedialPlans?: RemedialPlan[]; error?: string }> {
  const res = await fetch('/api/remedial', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan program remedial.' };
  return { remedialPlans: data.remedialPlans };
}

export async function deleteRemedialPlanApi(
  planId: string,
  token: string | null
): Promise<{ remedialPlans?: RemedialPlan[]; error?: string }> {
  const res = await fetch(`/api/remedial/${encodeURIComponent(planId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus program remedial.' };
  return { remedialPlans: data.remedialPlans };
}

export async function fetchEnrichmentPlansApi(studentId?: string): Promise<EnrichmentPlan[]> {
  const qs = studentId ? `?student_id=${encodeURIComponent(studentId)}` : '';
  const res = await fetch(`/api/enrichment${qs}`);
  const data = await res.json();
  return data.enrichmentPlans || [];
}

export async function upsertEnrichmentPlanApi(
  payload: Omit<EnrichmentPlan, 'plan_id' | 'updated_at' | 'created_by'> & { plan_id?: string },
  token: string | null
): Promise<{ enrichmentPlans?: EnrichmentPlan[]; error?: string }> {
  const res = await fetch('/api/enrichment', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan program pengayaan.' };
  return { enrichmentPlans: data.enrichmentPlans };
}

export async function deleteEnrichmentPlanApi(
  planId: string,
  token: string | null
): Promise<{ enrichmentPlans?: EnrichmentPlan[]; error?: string }> {
  const res = await fetch(`/api/enrichment/${encodeURIComponent(planId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus program pengayaan.' };
  return { enrichmentPlans: data.enrichmentPlans };
}

export async function fetchReflectionsApi(params?: {
  student_id?: string;
  subject_id?: SubjectId;
}): Promise<ReflectionRecord[]> {
  const qs = new URLSearchParams();
  if (params?.student_id) qs.set('student_id', params.student_id);
  if (params?.subject_id) qs.set('subject_id', params.subject_id);
  const res = await fetch(`/api/reflections?${qs.toString()}`);
  const data = await res.json();
  return data.reflections || [];
}

export async function createReflectionApi(
  payload: Omit<ReflectionRecord, 'reflection_id' | 'created_at'>
): Promise<{ reflections?: ReflectionRecord[]; error?: string }> {
  const res = await fetch('/api/reflections', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan refleksi.' };
  return { reflections: data.reflections };
}

export async function deleteReflectionApi(
  reflectionId: string,
  token: string | null
): Promise<{ reflections?: ReflectionRecord[]; error?: string }> {
  const res = await fetch(`/api/reflections/${encodeURIComponent(reflectionId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus refleksi.' };
  return { reflections: data.reflections };
}

export async function fetchHomeroomNotesApi(
  studentId: string | undefined,
  token: string | null
): Promise<HomeroomNote[]> {
  const qs = studentId ? `?student_id=${encodeURIComponent(studentId)}` : '';
  const res = await fetch(`/api/homeroom-notes${qs}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  const data = await res.json();
  return data.homeroomNotes || [];
}

export async function upsertHomeroomNoteApi(
  payload: {
    note_id?: string;
    student_id: string;
    category: HomeroomNote['category'];
    visibility: HomeroomVisibility;
    content: string;
    follow_up: string;
  },
  token: string | null
): Promise<{ homeroomNotes?: HomeroomNote[]; error?: string }> {
  const res = await fetch('/api/homeroom-notes', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan catatan wali kelas.' };
  return { homeroomNotes: data.homeroomNotes };
}

export async function deleteHomeroomNoteApi(
  noteId: string,
  token: string | null
): Promise<{ homeroomNotes?: HomeroomNote[]; error?: string }> {
  const res = await fetch(`/api/homeroom-notes/${encodeURIComponent(noteId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus catatan.' };
  return { homeroomNotes: data.homeroomNotes };
}

// --- V2.1 SCHEDULES, CALENDARS, AI ARTIFACTS ---
export async function fetchSchedulesApi(): Promise<ScheduleSlot[]> {
  const res = await fetch('/api/schedules');
  const data = await res.json();
  return data.schedules || [];
}

export async function upsertScheduleSlotApi(
  payload: Omit<ScheduleSlot, 'slot_id'> & { slot_id?: string },
  token: string | null
): Promise<{ schedules?: ScheduleSlot[]; error?: string }> {
  const res = await fetch('/api/schedules', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan jadwal.' };
  return { schedules: data.schedules };
}

export async function deleteScheduleSlotApi(
  slotId: string,
  token: string | null
): Promise<{ schedules?: ScheduleSlot[]; error?: string }> {
  const res = await fetch(`/api/schedules/${encodeURIComponent(slotId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus jadwal.' };
  return { schedules: data.schedules };
}

export async function fetchCalendarEventsApi(): Promise<CalendarEvent[]> {
  const res = await fetch('/api/calendars');
  const data = await res.json();
  return data.events || [];
}

export async function upsertCalendarEventApi(
  payload: Omit<CalendarEvent, 'event_id'> & { event_id?: string },
  token: string | null
): Promise<{ events?: CalendarEvent[]; error?: string }> {
  const res = await fetch('/api/calendars', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan agenda kalender.' };
  return { events: data.events };
}

export async function deleteCalendarEventApi(
  eventId: string,
  token: string | null
): Promise<{ events?: CalendarEvent[]; error?: string }> {
  const res = await fetch(`/api/calendars/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus agenda kalender.' };
  return { events: data.events };
}

export async function fetchAiRecommendationsApi(
  token: string | null
): Promise<AiRecommendationRecord[]> {
  const res = await fetch('/api/ai/recommendations', {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) return [];
  const data = await res.json();
  return data.recommendations || [];
}

export async function generateAiArtifactApi(
  payload: {
    artifactType: AiArtifactType;
    subjectId: SubjectId;
    topic?: string;
    notes?: string;
  },
  token: string | null
): Promise<{
  content?: string;
  aiMode?: string;
  recommendations?: AiRecommendationRecord[];
  error?: string;
}> {
  const res = await fetch('/api/ai/generate-artifact', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghasilkan perangkat ajar AI.' };
  return data;
}
