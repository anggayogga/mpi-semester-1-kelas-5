import { Question, QuestionType, SubjectId, UserRole } from './mpi';

export type V4ExtendedRole = UserRole | 'principal';

export type AccountStatus = 'ACTIVE' | 'INACTIVE';

export interface V4UserAccount {
  user_id: string;
  name: string;
  email: string;
  role: V4ExtendedRole;
  status: AccountStatus;
  linked_student_id: string | null;
  assigned_class_ids: string[];
  avatar_color: string;
  has_password: boolean;
  created_at: string;
  updated_at: string;
}

export interface V4PasswordResetRequest {
  request_id: string;
  email: string;
  user_name: string;
  status: 'PENDING' | 'RESOLVED';
  requested_at: string;
  resolved_by?: string | null;
}

export interface V4School {
  school_id: string;
  name: string;
  npsn: string;
  district: string;
  regency: string;
  province: string;
  active_academic_year: string;
  active_semester: 'Ganjil' | 'Genap';
  settings: {
    allow_student_comments: boolean;
    leaderboard_enabled: boolean;
    ai_tutor_allow_general_knowledge: boolean;
    kkm: number;
  };
  updated_at: string;
}

export interface V4ClassRecord {
  class_id: string;
  school_id: string;
  grade: string;
  name: string;
  academic_year: string;
  semester: 'Ganjil' | 'Genap';
  teacher_id: string;
  teacher_name: string;
  subjects: SubjectId[];
  status: 'ACTIVE' | 'ARCHIVED';
  student_ids: string[];
  created_at: string;
}

export type ClassroomPostType =
  | 'PENGUMUMAN'
  | 'MATERI'
  | 'TUGAS'
  | 'VIDEO'
  | 'MPI'
  | 'KUIS'
  | 'PROYEK'
  | 'JADWAL'
  | 'REFLEKSI';

export interface V4PostComment {
  comment_id: string;
  post_id: string;
  author_id: string;
  author_name: string;
  author_role: V4ExtendedRole;
  content: string;
  created_at: string;
}

export interface V4ClassroomPost {
  post_id: string;
  class_id: string;
  subject_id: SubjectId;
  post_type: ClassroomPostType;
  title: string;
  content: string;
  attachment_url?: string | null;
  allow_comments: boolean;
  created_by: string;
  author_role: V4ExtendedRole;
  created_at: string;
  comments: V4PostComment[];
  completed_by_student_ids: string[];
}

export type AiTutorV4Mode =
  | 'EXPLAIN'
  | 'HINT'
  | 'PRACTICE'
  | 'QUIZ_ME'
  | 'REVIEW'
  | 'ASK_MATERIAL';

export interface V4Conversation {
  conversation_id: string;
  student_id: string;
  subject_id: SubjectId;
  module_id: string;
  learning_objective: string;
  mode: AiTutorV4Mode;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface V4ChatMessage {
  message_id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  hint_level?: 1 | 2 | 3;
  source_grounded?: boolean;
  source_label?: string;
  image_caption?: string | null;
  created_at: string;
}

export type LearningPathNodeStatus =
  | 'LOCKED'
  | 'AVAILABLE'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'MASTERED';

export type LearningPathNodeKind =
  | 'START'
  | 'DIAGNOSTIC'
  | 'LEARNING'
  | 'PRACTICE'
  | 'QUIZ'
  | 'MASTERY'
  | 'CHALLENGE';

export type MasteryTierV4 = 'MASTERED' | 'STRONG' | 'DEVELOPING' | 'NEEDS_SUPPORT';

export interface V4LearningPathThresholds {
  mastered_min: number; // default 90
  strong_min: number; // default 80
  developing_min: number; // default 70
}

export interface V4LearningPathNode {
  node_id: string;
  learning_path_id: string;
  order_index: number;
  kind: LearningPathNodeKind;
  module_id: string;
  subject_id: SubjectId;
  title: string;
  description: string;
  status: LearningPathNodeStatus;
  mastery_score: number;
  recommended_action: string;
}

export interface V4LearningPath {
  learning_path_id: string;
  student_id: string;
  project_id: string;
  subject_id: SubjectId;
  status: MasteryTierV4;
  average_score: number;
  thresholds: V4LearningPathThresholds;
  nodes: V4LearningPathNode[];
  updated_at: string;
}

export interface V4GamificationConfig {
  xp_per_material: number;
  xp_per_quiz: number;
  xp_per_assignment: number;
  xp_per_game: number;
  xp_per_project: number;
  xp_daily_streak_bonus: number;
  leaderboard_enabled: boolean;
  updated_at: string;
}

export interface V4XpTransaction {
  tx_id: string;
  student_id: string;
  activity: string;
  xp: number;
  timestamp: string;
}

export interface V4BadgeDefinition {
  badge_id: string;
  name: string;
  description: string;
  rule_key: string;
  threshold: number;
  icon_name: string;
}

export interface V4StudentBadge {
  student_id: string;
  badge_id: string;
  awarded_at: string;
}

export interface V4StreakRecord {
  student_id: string;
  streak_count: number;
  last_activity: string;
  supportive_message: string;
}

export interface V4RewardItem {
  reward_id: string;
  title: string;
  category: 'AVATAR' | 'THEME' | 'STICKER' | 'COLLECTIBLE' | 'ACTIVITY_UNLOCK';
  xp_cost: number;
  description: string;
  preview_code: string;
}

export interface V4ProjectTeam {
  team_id: string;
  project_id: string;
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
  created_by: string;
  created_at: string;
}

export interface V4ProjectMilestone {
  milestone_id: string;
  project_id: string;
  team_id: string;
  title: string;
  status: 'PLANNED' | 'IN_PROGRESS' | 'SUBMITTED' | 'APPROVED';
  progress_note: string;
  reflection_note: string;
  attachment_label?: string | null;
  due_date: string;
  updated_at: string;
}

export type SmartAssessmentKind =
  | 'PRE_TEST'
  | 'FORMATIVE'
  | 'PRACTICE'
  | 'QUIZ'
  | 'MID'
  | 'FINAL'
  | 'REMEDIAL'
  | 'ENRICHMENT';

export type SmartQuestionType =
  | QuestionType
  | 'MATCHING'
  | 'DRAG_DROP'
  | 'SHORT_ANSWER'
  | 'ESSAY'
  | 'NUMERIC';

export interface SmartQuestionItem {
  id: string;
  subjectId: SubjectId;
  number: number;
  type: SmartQuestionType;
  materi: string;
  tp: string;
  levelKognitif: 'L1' | 'L2' | 'L3' | 'L4';
  indikator: string;
  prompt: string;
  hint?: string;
  explanation: string;
  options?: string[];
  correctIndex?: number;
  correctIndices?: number[];
  categoryLabels?: [string, string];
  categoryRows?: { statement: string; correctCategory: string }[];
  matchingPairs?: { left: string; right: string }[];
  dragOrderItems?: string[]; // correct order
  acceptedAnswers?: string[];
  numericAnswer?: number;
  numericTolerance?: number;
  rubricKeywords?: string[];
}

export interface V4SmartAssessmentConfig {
  subject_id: SubjectId;
  kind: SmartAssessmentKind;
  question_count: number;
  initial_level: 'L1' | 'L2' | 'L3';
  adaptive_mode: boolean;
  show_immediate_feedback: boolean;
  allow_retry: boolean;
  duration_minutes: number;
  indicator_filter?: string;
}

export interface V4SmartQuestionResponse {
  response_id: string;
  session_id: string;
  question_id: string;
  question_type: SmartQuestionType;
  difficulty: 'L1' | 'L2' | 'L3' | 'L4';
  response_json: string;
  score: number;
  max_score: number;
  is_correct: boolean;
  rule_trace: string;
  answered_at: string;
}

export interface V4SmartAssessmentSession {
  session_id: string;
  student_id: string;
  subject_id: SubjectId;
  kind: SmartAssessmentKind;
  adaptive_mode: boolean;
  status: 'ACTIVE' | 'COMPLETED';
  score: number;
  current_level: 'L1' | 'L2' | 'L3' | 'L4';
  target_count: number;
  answered_count: number;
  started_at: string;
  completed_at: string | null;
  responses: V4SmartQuestionResponse[];
}

export type MpiSceneType =
  | 'OPENING'
  | 'INTRODUCTION'
  | 'LEARNING_OBJECTIVES'
  | 'MATERIAL'
  | 'VIDEO'
  | 'INTERACTIVE_ACTIVITY'
  | 'GAME'
  | 'QUIZ'
  | 'ASSESSMENT'
  | 'REFLECTION'
  | 'CLOSING';

export type MpiComponentType =
  | 'TEXT'
  | 'IMAGE'
  | 'VIDEO'
  | 'AUDIO'
  | 'BUTTON'
  | 'CARD'
  | 'QUIZ'
  | 'DRAG_DROP'
  | 'MATCHING'
  | 'HOTSPOT'
  | 'TIMELINE'
  | 'FLASHCARD'
  | 'GAME'
  | 'REFLECTION';

export interface V4MpiComponent {
  component_id: string;
  type: MpiComponentType;
  title: string;
  body: string;
  meta?: Record<string, string>;
}

export interface V4MpiScene {
  scene_id: string;
  order_index: number;
  scene_type: MpiSceneType;
  title: string;
  subtitle: string;
  duration_minutes: number;
  components: V4MpiComponent[];
}

export interface V4MpiPresentation {
  mpi_id: string;
  project_id: string;
  subject_id: SubjectId;
  title: string;
  description: string;
  scenes: V4MpiScene[];
  created_by: string;
  updated_at: string;
}

export interface V4LearningEvent {
  event_id: string;
  student_id: string;
  activity: string;
  subject_id: SubjectId;
  module_id: string;
  duration_seconds: number;
  timestamp: string;
}

export interface V4AnalyticsSummary {
  schoolOverview: {
    totalTeachers: number;
    totalStudents: number;
    totalClasses: number;
    totalProjects: number;
    totalMpiPresentations: number;
    totalLearningEvents: number;
    overallMasteryRate: number;
    classAverageScore: number;
  };
  classAnalytics: Array<{
    class_id: string;
    class_name: string;
    student_count: number;
    average_score: number;
    assignment_completion_rate: number;
    mastery_rate: number;
  }>;
  weakIndicators: Array<{
    subject_id: SubjectId;
    materi: string;
    average_percent: number;
    student_affected_count: number;
  }>;
  studentsNeedingSupport: Array<{
    student_id: string;
    full_name: string;
    average_score: number;
    xp: number;
    recommended_action: string;
  }>;
  teacherInsights: string[];
}

export type BaseBankQuestion = Question;
