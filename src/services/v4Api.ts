import { AuthSession, AssignmentRecord, AssignmentSubmission, SubjectId } from '../types/mpi';
import {
  AccountStatus,
  AiTutorV4Mode,
  ClassroomPostType,
  SmartAssessmentKind,
  SmartQuestionItem,
  V4AnalyticsSummary,
  V4BadgeDefinition,
  V4ChatMessage,
  V4ClassRecord,
  V4ClassroomPost,
  V4Conversation,
  V4ExtendedRole,
  V4GamificationConfig,
  V4LearningEvent,
  V4LearningPath,
  V4LearningPathThresholds,
  V4MpiPresentation,
  V4MpiScene,
  V4PasswordResetRequest,
  V4ProjectMilestone,
  V4ProjectTeam,
  V4RewardItem,
  V4School,
  V4SmartAssessmentSession,
  V4StreakRecord,
  V4UserAccount,
  V4XpTransaction,
} from '../types/v4';
import { SmartResponsePayload } from '../engines/smartAssessmentEngine';

function headers(token?: string | null): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      (data as { error?: string }).error || `Permintaan gagal (${res.status}).`
    ) as Error & { code?: string; userId?: string; email?: string };
    err.code = (data as { code?: string }).code;
    err.userId = (data as { userId?: string }).userId;
    err.email = (data as { email?: string }).email;
    throw err;
  }
  return data as T;
}

// --- 1. AUTH & USERS ---
export interface V4DirectoryUser {
  user_id: string;
  name: string;
  role: V4ExtendedRole;
  status: AccountStatus;
  linked_student_id: string | null;
  has_password: boolean;
  avatar_color: string;
}

export async function fetchAuthDirectoryV4Api() {
  const res = await fetch('/api/v4/auth/directory');
  return parseJson<{ directory: V4DirectoryUser[] }>(res);
}

export async function loginV4Api(payload: {
  mode?: 'credentials' | 'student_quick';
  email?: string;
  password?: string;
  studentId?: string;
}) {
  const res = await fetch('/api/v4/auth/login', {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(payload),
  });
  return parseJson<{ session: AuthSession }>(res);
}

export async function claimInitialPasswordV4Api(payload: {
  email?: string;
  userId?: string;
  newPassword: string;
}) {
  const res = await fetch('/api/v4/auth/claim-password', {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(payload),
  });
  return parseJson<{ session: AuthSession }>(res);
}

export async function changePasswordV4Api(
  token: string | null | undefined,
  currentPassword: string,
  newPassword: string
) {
  const res = await fetch('/api/v4/auth/change-password', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return parseJson<{ ok: boolean; message: string }>(res);
}

export async function requestForgotPasswordV4Api(email: string) {
  const res = await fetch('/api/v4/auth/forgot-password', {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ email }),
  });
  return parseJson<{ ok: boolean; message: string }>(res);
}

export async function fetchUsersV4Api(token: string | null | undefined) {
  const res = await fetch('/api/v4/users', { headers: headers(token) });
  return parseJson<{ users: V4UserAccount[]; passwordResets: V4PasswordResetRequest[] }>(res);
}

export async function createUserV4Api(
  token: string | null | undefined,
  payload: {
    name: string;
    email: string;
    role: V4ExtendedRole;
    password?: string;
    linked_student_id?: string | null;
  }
) {
  const res = await fetch('/api/v4/users', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
  return parseJson<{ user: V4UserAccount; users: V4UserAccount[] }>(res);
}

export async function updateUserV4Api(
  token: string | null | undefined,
  userId: string,
  patch: { status?: AccountStatus; role?: V4ExtendedRole; name?: string }
) {
  const res = await fetch(`/api/v4/users/${userId}`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(patch),
  });
  return parseJson<{ user: V4UserAccount; users: V4UserAccount[] }>(res);
}

export async function resetUserPasswordV4Api(
  token: string | null | undefined,
  userId: string,
  newPassword: string
) {
  const res = await fetch(`/api/v4/users/${userId}/reset-password`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ newPassword }),
  });
  return parseJson<{ ok: boolean; users: V4UserAccount[]; passwordResets: V4PasswordResetRequest[] }>(res);
}

// --- 2. SCHOOL LEARNING HUB ---
export interface V4SchoolHierarchy {
  schoolName: string;
  academicYear: string;
  semester: string;
  gradesCount: number;
  classesCount: number;
  subjectsCount: number;
  projectsCount: number;
  mpiModulesCount: number;
  activitiesCount: number;
  assessmentsCount: number;
  studentsCount: number;
  teachersCount: number;
}

export async function fetchSchoolHubV4Api() {
  const res = await fetch('/api/v4/school');
  return parseJson<{ school: V4School; classes: V4ClassRecord[]; hierarchy: V4SchoolHierarchy }>(res);
}

export async function updateSchoolHubV4Api(
  token: string | null | undefined,
  patch: Partial<Pick<V4School, 'name' | 'active_academic_year' | 'active_semester' | 'settings'>>
) {
  const res = await fetch('/api/v4/school', {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(patch),
  });
  return parseJson<{ school: V4School }>(res);
}

// --- 3. DIGITAL CLASSROOM & FEED ---
export async function fetchClassesAndFeedV4Api(classId?: string) {
  const qs = classId ? `?class_id=${encodeURIComponent(classId)}` : '';
  const res = await fetch(`/api/v4/classes${qs}`);
  return parseJson<{ classes: V4ClassRecord[]; posts: V4ClassroomPost[] }>(res);
}

export async function createClassV4Api(
  token: string | null | undefined,
  payload: { class_name: string; grade: string; academic_year: string; homeroom_teacher: string }
) {
  const res = await fetch('/api/v4/classes', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
  return parseJson<{ classRecord: V4ClassRecord; classes: V4ClassRecord[] }>(res);
}

export async function updateClassMemberV4Api(
  token: string | null | undefined,
  classId: string,
  studentId: string,
  action: 'assign' | 'remove'
) {
  const res = await fetch(`/api/v4/classes/${classId}/members`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ student_id: studentId, action }),
  });
  return parseJson<{ classes: V4ClassRecord[] }>(res);
}

export async function createClassroomPostV4Api(
  token: string | null | undefined,
  classId: string,
  payload: {
    subject_id: SubjectId;
    post_type: ClassroomPostType;
    title: string;
    content: string;
    attachment_url?: string;
    allow_comments?: boolean;
  }
) {
  const res = await fetch(`/api/v4/classes/${classId}/posts`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
  return parseJson<{ posts: V4ClassroomPost[] }>(res);
}

export async function deleteClassroomPostV4Api(
  token: string | null | undefined,
  classId: string,
  postId: string
) {
  const res = await fetch(`/api/v4/classes/${classId}/posts/${postId}`, {
    method: 'DELETE',
    headers: headers(token),
  });
  return parseJson<{ posts: V4ClassroomPost[] }>(res);
}

export async function addPostCommentV4Api(
  token: string | null | undefined,
  postId: string,
  payload: { author_id: string; author_name: string; content: string }
) {
  const res = await fetch(`/api/v4/posts/${postId}/comments`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
  return parseJson<{ posts: V4ClassroomPost[] }>(res);
}

export async function completeClassroomPostV4Api(postId: string, studentId: string) {
  const res = await fetch(`/api/v4/posts/${postId}/complete`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ student_id: studentId }),
  });
  return parseJson<{ posts: V4ClassroomPost[] }>(res);
}

// --- 4. SAHABAT BELAJAR AI ---
export async function fetchTutorConversationsV4Api(studentId: string, conversationId?: string) {
  const qs = new URLSearchParams({ student_id: studentId });
  if (conversationId) qs.set('conversation_id', conversationId);
  const res = await fetch(`/api/v4/tutor/conversations?${qs.toString()}`);
  return parseJson<{ conversations: V4Conversation[]; messages: V4ChatMessage[] }>(res);
}

export async function createTutorConversationV4Api(payload: {
  student_id: string;
  subject_id: SubjectId;
  mode: AiTutorV4Mode;
  title?: string;
}) {
  const res = await fetch('/api/v4/tutor/conversations', {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(payload),
  });
  return parseJson<{ conversation_id: string }>(res);
}

export async function sendTutorMessageV4Api(payload: {
  conversationId?: string;
  studentId: string;
  subjectId: SubjectId;
  mode: AiTutorV4Mode;
  message: string;
  hintLevel?: 1 | 2 | 3;
  imageCaption?: string;
  practiceCount?: number;
}) {
  const res = await fetch('/api/v4/tutor/messages', {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(payload),
  });
  return parseJson<{
    conversation_id: string;
    aiEngine: string;
    nextHintLevel?: 1 | 2 | 3;
    messages: V4ChatMessage[];
  }>(res);
}

// --- 5. GURU AI ASSISTANT ---
export interface V4TeacherDraft {
  draft_id: string;
  subject_id: SubjectId;
  title: string;
  activity_type: string;
  content: string;
  created_by: string;
  assigned_post_id: string | null;
  updated_at: string;
}

export async function fetchTeacherDraftsV4Api(token: string | null | undefined) {
  const res = await fetch('/api/v4/teacher-ai/drafts', { headers: headers(token) });
  return parseJson<{ drafts: V4TeacherDraft[] }>(res);
}

export async function generateTeacherDraftV4Api(
  token: string | null | undefined,
  payload: {
    subjectId: SubjectId;
    classId: string;
    material: string;
    objective: string;
    indicator: string;
    durationMinutes: number;
    activityType: string;
    difficulty: string;
  }
) {
  const res = await fetch('/api/v4/teacher-ai/generate', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
  return parseJson<{ aiEngine: string; draft: V4TeacherDraft; drafts: V4TeacherDraft[] }>(res);
}

export async function updateTeacherDraftV4Api(
  token: string | null | undefined,
  draftId: string,
  patch: { title?: string; content?: string }
) {
  const res = await fetch(`/api/v4/teacher-ai/drafts/${draftId}`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(patch),
  });
  return parseJson<{ drafts: V4TeacherDraft[] }>(res);
}

export async function assignTeacherDraftV4Api(
  token: string | null | undefined,
  draftId: string,
  classId: string,
  postType: ClassroomPostType
) {
  const res = await fetch(`/api/v4/teacher-ai/drafts/${draftId}/assign`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ classId, postType }),
  });
  return parseJson<{ postId: string; drafts: V4TeacherDraft[]; posts: V4ClassroomPost[] }>(res);
}

// --- 6. ASSIGNMENTS V4 & PJBL ---
export type V4AssignmentRow = AssignmentRecord & {
  rubric: string;
  submission_type: string;
  attachment_label: string | null;
};

export type V4SubmissionRow = AssignmentSubmission & {
  v4_status: string;
  attachment_name: string | null;
  attachment_link: string | null;
};

export async function fetchAssignmentsV4Api() {
  const res = await fetch('/api/v4/assignments-v4');
  return parseJson<{ assignments: V4AssignmentRow[]; submissions: V4SubmissionRow[] }>(res);
}

export async function createAssignmentV4Api(
  token: string | null | undefined,
  payload: {
    class_id: string;
    subject_id: SubjectId;
    title: string;
    description: string;
    due_date: string;
    rubric: string;
    submission_type: string;
  }
) {
  const res = await fetch('/api/v4/assignments-v4', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
  return parseJson<{ assignment_id: string }>(res);
}

export async function submitAssignmentV4Api(
  assignmentId: string,
  payload: {
    student_id: string;
    submission_text: string;
    attachment_name?: string;
    attachment_link?: string;
  }
) {
  const res = await fetch(`/api/v4/assignments-v4/${assignmentId}/submit`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(payload),
  });
  return parseJson<{ submission_id: string; v4_status: string }>(res);
}

export async function reviewSubmissionV4Api(
  token: string | null | undefined,
  submissionId: string,
  payload: { score?: number; feedback: string; v4_status: 'REVIEWED' | 'RETURNED' | 'GRADED' }
) {
  const res = await fetch(`/api/v4/assignments-v4/submissions/${submissionId}/review`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
  return parseJson<{ ok: boolean }>(res);
}

export async function generateAiSubmissionFeedbackV4Api(
  token: string | null | undefined,
  submissionId: string,
  rubric: string
) {
  const res = await fetch(`/api/v4/assignments-v4/submissions/${submissionId}/ai-feedback`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ rubric }),
  });
  return parseJson<{ draftFeedback: string }>(res);
}

export type V4ProjectTeamWithMilestones = V4ProjectTeam & { milestones: V4ProjectMilestone[] };

export async function fetchPjblTeamsV4Api() {
  const res = await fetch('/api/v4/pjbl/teams');
  return parseJson<{ teams: V4ProjectTeamWithMilestones[] }>(res);
}

export async function createPjblTeamV4Api(
  token: string | null | undefined,
  payload: {
    class_id: string;
    subject_id: SubjectId;
    title: string;
    description: string;
    learning_objectives: string;
    mode: 'INDIVIDUAL' | 'GROUP' | 'COLLABORATIVE';
    member_ids: string[];
    deliverable: string;
    rubric: string;
    due_date: string;
  }
) {
  const res = await fetch('/api/v4/pjbl/teams', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
  return parseJson<{ teams: V4ProjectTeamWithMilestones[] }>(res);
}

export async function updatePjblMilestoneV4Api(
  token: string | null | undefined,
  milestoneId: string,
  patch: {
    status?: V4ProjectMilestone['status'];
    progress_note?: string;
    reflection_note?: string;
    attachment_label?: string;
    student_id?: string;
  }
) {
  const res = await fetch(`/api/v4/pjbl/milestones/${milestoneId}`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(patch),
  });
  return parseJson<{ teams: V4ProjectTeamWithMilestones[] }>(res);
}

// --- 7. SMART ASSESSMENT ---
export type ClientSmartQuestion = Omit<
  SmartQuestionItem,
  'correctIndex' | 'correctIndices' | 'acceptedAnswers' | 'numericAnswer' | 'rubricKeywords' | 'explanation'
> & {
  categoryRows?: { statement: string }[];
  matchingLefts?: string[];
  matchingRights?: string[];
  dragInitialItems?: string[];
};

export async function fetchSmartSessionsV4Api(studentId?: string) {
  const qs = studentId ? `?student_id=${encodeURIComponent(studentId)}` : '';
  const res = await fetch(`/api/v4/smart-assessments${qs}`);
  return parseJson<{ sessions: V4SmartAssessmentSession[] }>(res);
}

export async function startSmartAssessmentV4Api(payload: {
  student_id: string;
  subject_id: SubjectId;
  kind: SmartAssessmentKind;
  adaptive_mode: boolean;
  question_count: number;
  initial_level: 'L1' | 'L2' | 'L3';
  indicator_filter?: string;
}) {
  const res = await fetch('/api/v4/smart-assessments/start', {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(payload),
  });
  return parseJson<{
    session: V4SmartAssessmentSession;
    currentQuestion: ClientSmartQuestion;
  }>(res);
}

export async function submitSmartAnswerV4Api(
  sessionId: string,
  questionId: string,
  response: SmartResponsePayload
) {
  const res = await fetch(`/api/v4/smart-assessments/${sessionId}/answer`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ question_id: questionId, response }),
  });
  return parseJson<{
    evaluation: {
      score: number;
      maxScore: number;
      isCorrect: boolean;
      feedback: string;
      ruleTrace: string;
      nextLevel: 'L1' | 'L2' | 'L3' | 'L4';
    };
    nextQuestion: ClientSmartQuestion | null;
    session: V4SmartAssessmentSession;
  }>(res);
}

// --- 8. INDIVIDUAL LEARNING PATH ---
export async function fetchLearningPathV4Api(studentId: string, subjectId: SubjectId) {
  const res = await fetch(
    `/api/v4/learning-path?student_id=${encodeURIComponent(studentId)}&subject_id=${encodeURIComponent(subjectId)}`
  );
  return parseJson<{ learningPath: V4LearningPath; thresholds: V4LearningPathThresholds }>(res);
}

export async function updateLearningPathThresholdsV4Api(
  token: string | null | undefined,
  thresholds: V4LearningPathThresholds
) {
  const res = await fetch('/api/v4/learning-path/thresholds', {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(thresholds),
  });
  return parseJson<{ thresholds: V4LearningPathThresholds }>(res);
}

// --- 9. GAMIFICATION ---
export interface V4GamificationOverview {
  config: V4GamificationConfig;
  student_id: string;
  student_name: string;
  xp: number;
  level: {
    level: number;
    title: string;
    currentMinXp: number;
    nextMinXp: number;
    progressPercent: number;
  };
  transactions: V4XpTransaction[];
  streak: V4StreakRecord;
  badges: Array<V4BadgeDefinition & { earned: boolean }>;
  rewards: Array<V4RewardItem & { unlocked: boolean; unlocked_at: string | null }>;
  leaderboard: Array<{
    student_id: string;
    full_name: string;
    xp: number;
    recent_xp: number;
    badge_count: number;
    completed_subjects_count: number;
    level: number;
    level_title: string;
  }>;
}

export async function fetchGamificationV4Api(studentId: string) {
  const res = await fetch(`/api/v4/gamification?student_id=${encodeURIComponent(studentId)}`);
  return parseJson<V4GamificationOverview>(res);
}

export async function updateGamificationConfigV4Api(
  token: string | null | undefined,
  patch: Partial<V4GamificationConfig>
) {
  const res = await fetch('/api/v4/gamification/config', {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(patch),
  });
  return parseJson<{ config: V4GamificationConfig }>(res);
}

export async function checkinStreakV4Api(studentId: string) {
  const res = await fetch('/api/v4/gamification/checkin', {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ student_id: studentId }),
  });
  return parseJson<{ streak: V4StreakRecord; awardedBonus: boolean }>(res);
}

export async function unlockRewardV4Api(rewardId: string, studentId: string) {
  const res = await fetch(`/api/v4/gamification/rewards/${rewardId}/unlock`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ student_id: studentId }),
  });
  return parseJson<{ ok: boolean; remainingXp: number }>(res);
}

// --- 10. MPI STUDIO V4 ---
export interface V4MpiProgressRecord {
  mpi_id: string;
  student_id: string;
  current_scene_index: number;
  completed_scene_ids: string[];
  completed: boolean;
  updated_at: string;
}

export async function fetchMpiStudioV4Api(studentId?: string) {
  const qs = studentId ? `?student_id=${encodeURIComponent(studentId)}` : '';
  const res = await fetch(`/api/v4/mpi-studio${qs}`);
  return parseJson<{ presentations: V4MpiPresentation[]; progress: V4MpiProgressRecord[] }>(res);
}

export async function createMpiPresentationV4Api(
  token: string | null | undefined,
  payload: { title: string; description: string; subject_id: SubjectId; scenes?: V4MpiScene[] }
) {
  const res = await fetch('/api/v4/mpi-studio', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
  return parseJson<{ presentations: V4MpiPresentation[] }>(res);
}

export async function updateMpiPresentationV4Api(
  token: string | null | undefined,
  mpiId: string,
  patch: { title?: string; description?: string; subject_id?: SubjectId; scenes?: V4MpiScene[] }
) {
  const res = await fetch(`/api/v4/mpi-studio/${mpiId}`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(patch),
  });
  return parseJson<{ presentations: V4MpiPresentation[] }>(res);
}

export async function deleteMpiPresentationV4Api(
  token: string | null | undefined,
  mpiId: string
) {
  const res = await fetch(`/api/v4/mpi-studio/${mpiId}`, {
    method: 'DELETE',
    headers: headers(token),
  });
  return parseJson<{ presentations: V4MpiPresentation[] }>(res);
}

export async function saveMpiProgressV4Api(
  mpiId: string,
  payload: {
    student_id: string;
    current_scene_index: number;
    completed_scene_ids: string[];
    completed: boolean;
  }
) {
  const res = await fetch(`/api/v4/mpi-studio/${mpiId}/progress`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(payload),
  });
  return parseJson<{ ok: boolean; completed: boolean }>(res);
}

// --- 11. ANALYTICS V4 ---
export async function fetchAnalyticsV4Api() {
  const res = await fetch('/api/v4/analytics');
  return parseJson<{ summary: V4AnalyticsSummary; events: V4LearningEvent[] }>(res);
}
