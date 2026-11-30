export type SubjectId =
  | 'bahasa-indonesia'
  | 'matematika'
  | 'ipas'
  | 'bahasa-inggris'
  | 'pendidikan-pancasila'
  | 'seni-budaya'
  | 'pjok'
  | 'pai'
  | 'pak'
  | 'bahasa-jawa'
  | 'kka';

export type QuestionType = 'PG' | 'PGK_MCMA' | 'PGK_KATEGORI';

export type CognitiveLevel = 'L1' | 'L2' | 'L3' | 'L4';

export type VisualDiagramType =
  | 'none'
  | 'indo-infografik-buku'
  | 'indo-grafik-hobi'
  | 'math-bilangan-tabel'
  | 'math-pecahan-bar'
  | 'math-segitiga'
  | 'math-persegi-panjang'
  | 'math-bangun-l'
  | 'math-jajargenjang'
  | 'math-trapesium'
  | 'math-gabungan-luas'
  | 'ipas-peta-indonesia'
  | 'ipas-petani-dataran-tinggi'
  | 'ipas-persawahan'
  | 'ipas-jalan-rusak'
  | 'ipas-tiga-daerah'
  | 'ipas-ekosistem-sawah'
  | 'ipas-rantai-makanan'
  | 'ipas-pencemaran-sungai'
  | 'ipas-siklus-air'
  | 'ipas-ikan-asin'
  | 'ipas-pesisir-gunung'
  | 'ipas-sampah-konsumsi'
  | 'ipas-nelayan-panen'
  | 'ipas-aspal-infiltrasi'
  | 'ipas-pohon-benalu'
  | 'ipas-petani-pestisida'
  | 'ipas-kemarau-desa'
  | 'eng-fruits'
  | 'eng-vegetables'
  | 'eng-kitchen'
  | 'eng-recipe-steps'
  | 'eng-denah-arah'
  | 'eng-neighborhood'
  | 'pjok-menendang'
  | 'pjok-aktivitas-air'
  | 'pjok-kesadaran-ruang'
  | 'pjok-kerja-sama'
  | 'pjok-strategi'
  | 'pjok-inklusif'
  | 'pjok-usaha'
  | 'kka-simbol-panah'
  | 'kka-grid-robot'
  | 'kka-hardware-diagram'
  | 'kka-konten-digital'
  | 'pancasila-garuda-kronologi'
  | 'pancasila-musyawarah'
  | 'pancasila-norma-tabel'
  | 'pai-hijaiyah-mim'
  | 'pai-surah-alasr'
  | 'pai-puasa-table'
  | 'pak-keluarga-naaman'
  | 'pak-paskah-saulus'
  | 'seni-ragam-hias'
  | 'seni-tangga-nada'
  | 'seni-pola-lantai';

export interface CategoryRow {
  statement: string;
  correctCategory: string;
}

export interface Question {
  id: string;
  subjectId: SubjectId;
  number: number;
  type: QuestionType;
  materi: string;
  tp: string;
  levelKognitif: CognitiveLevel;
  indikator: string;
  prompt: string;
  visualType?: VisualDiagramType;
  visualCaption?: string;
  options?: string[];
  correctIndex?: number;
  correctIndices?: number[];
  categoryLabels?: [string, string];
  categoryRows?: CategoryRow[];
  explanation: string;
  wrongExplanation?: string;
  isCustom?: boolean;
}

export interface LearningModuleSection {
  id: string;
  title: string;
  subtitle: string;
  learningObjectives: string[];
  apersepsi: string;
  pemantik: string[];
  coreConcepts: {
    heading: string;
    summary: string;
    keyPoints: string[];
    localContext: string;
  }[];
  audioScript: string;
  videoStoryboard: {
    scene: number;
    title: string;
    narration: string;
    visualCue: string;
  }[];
  interactiveActivityPrompt: string;
  reflectionPrompts: string[];
  summaryPoints: string[];
}

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  shortName: string;
  accentColor: 'sky' | 'emerald' | 'amber' | 'orange';
  badgeName: string;
  teacherNote: string;
  description: string;
  module: LearningModuleSection;
}

export type StudentAnswerValue =
  | number
  | number[]
  | Record<number, string>;

export interface QuestionScoreDetail {
  questionId: string;
  number: number;
  type: QuestionType;
  materi: string;
  indikator: string;
  earnedPoints: number;
  maxPoints: number;
  status: 'benar' | 'sebagian' | 'salah' | 'kosong';
}

export interface MateriBreakdown {
  materi: string;
  earned: number;
  max: number;
  percentage: number;
  questionCount: number;
}

export interface EvaluationAttempt {
  id: string;
  studentId: string;
  subjectId: SubjectId;
  submittedAt: string;
  durationSeconds: number;
  answers: Record<string, StudentAnswerValue>;
  score: number;
  correctCount: number;
  partialCount: number;
  wrongCount: number;
  unansweredCount: number;
  totalQuestions: number;
  details: QuestionScoreDetail[];
  materiBreakdown: MateriBreakdown[];
  isRemedial?: boolean;
}

export interface StudentProgress {
  completedModuleSteps: Record<SubjectId, string[]>;
  completedSubjects: SubjectId[];
  completedGames: string[];
  practiceCounts: Record<SubjectId, number>;
  reflections: Record<SubjectId, string>;
  xp: number;
  streakDays: number;
  lastActiveDate: string;
  unlockedBadges: string[];
}

export interface ActivityEntry {
  id: string;
  studentId: string;
  type: 'materi' | 'game' | 'latihan' | 'evaluasi' | 'remedial' | 'tugas' | 'portofolio';
  subjectId: SubjectId;
  title: string;
  detail: string;
  xpEarned: number;
  timestamp: string;
}

export type VerificationStatus =
  | 'VERIFIED'
  | 'INCOMPLETE'
  | 'NEEDS_VERIFICATION'
  | 'DUPLICATE'
  | 'MISSING_DATA';

export type EnrollmentStatus = 'ACTIVE' | 'ARCHIVED' | 'TRANSFERRED';

export type GenderCode = 'L' | 'P';

export type AvatarId = 'bima' | 'sari' | 'dimas' | 'nadia';

export interface StudentRecord {
  id: string; // maps to student_id
  student_id: string;
  school_id: string;
  class_id: string | null;
  student_number: number | null;
  nis: string | null;
  nisn: string | null;
  name: string; // alias for full_name
  full_name: string;
  kelas: string; // display class label e.g. 'Kelas V'
  gender: GenderCode | null;
  birth_place: string | null;
  birth_date: string | null;
  religion: string | null;
  has_nik?: boolean; // true if NIK exists in protected DB column
  address: string | null;
  parent_id: string | null;
  profile_photo: string | null;
  enrollment_status: EnrollmentStatus;
  academic_year: string;
  created_at: string;
  updated_at: string;
  verification_status: VerificationStatus;
  missing_fields: string[];
  data_source: string;
  data_version: number;
  avatarId: AvatarId;
  isDemo?: boolean;
  progress: StudentProgress;
}

export interface ClassRecord {
  class_id: string;
  school_id: string;
  school_name: string;
  grade: string;
  class_name: string;
  academic_year: string;
  homeroom_teacher: string;
  subjects: SubjectId[];
  created_at: string;
}

export type AssignmentTargetType = 'CLASS' | 'GROUP' | 'INDIVIDUAL';
export type AssignmentKind = 'LMS_TASK' | 'MPI_MODULE';

export interface AssignmentRecord {
  assignment_id: string;
  class_id: string;
  subject_id: SubjectId;
  title: string;
  description: string;
  target_type: AssignmentTargetType;
  target_student_ids: string[];
  due_date: string;
  assignment_type: AssignmentKind;
  created_by: string;
  created_at: string;
}

export interface AssignmentSubmission {
  submission_id: string;
  assignment_id: string;
  student_id: string;
  status: 'PENDING' | 'SUBMITTED' | 'GRADED';
  submission_text: string;
  score: number | null;
  feedback: string | null;
  submitted_at: string | null;
}

export type PortfolioCategory =
  | 'Karya'
  | 'Project'
  | 'Reflection'
  | 'Learning Evidence'
  | 'Achievement';

export interface PortfolioItem {
  portfolio_id: string;
  student_id: string;
  subject_id: SubjectId;
  title: string;
  category: PortfolioCategory;
  description: string;
  created_at: string;
}

export interface AttendanceRecord {
  attendance_id: string;
  student_id: string;
  class_id: string;
  date: string;
  status: 'Hadir' | 'Izin' | 'Sakit' | 'Alpa';
  note: string | null;
}

export interface ParentLinkRecord {
  parent_id: string;
  student_id: string;
  student_name: string;
  guardian_name: string;
  relationship: string;
  phone: string | null;
  verification_code: string;
  verified: boolean;
}

export interface AuditLogEntry {
  log_id: string;
  actor_role: string;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string;
  created_at: string;
}

export type UserRole = 'student' | 'teacher' | 'admin' | 'parent' | 'principal';

export interface AuthSession {
  role: UserRole;
  actorName: string;
  token: string | null; // Held strictly in memory for authenticated sessions
  linkedStudentId?: string;
  userId?: string;
}

export interface ImportPreviewRow {
  rowIndex: number;
  student_number: number | null;
  full_name: string;
  nis: string | null;
  nisn: string | null;
  gender: GenderCode | null;
  birth_place: string | null;
  birth_date: string | null;
  religion: string | null;
  nik: string | null;
  verification_status: VerificationStatus;
  missing_fields: string[];
  duplicate_reason: string | null;
  format_warnings: string[];
}

export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  subjectId?: SubjectId;
  category: 'mapel' | 'prestasi';
}

export interface AppStoreState {
  students: StudentRecord[];
  activeStudentId: string;
  attempts: EvaluationAttempt[];
  activities: ActivityEntry[];
  customQuestions: Question[];
  customMaterials: Partial<Record<SubjectId, Partial<LearningModuleSection>>>;
}

export type AiTutorMode =
  | 'belajar'
  | 'bertanya'
  | 'latihan'
  | 'kuis'
  | 'tantangan'
  | 'refleksi'
  | 'remedial'
  | 'pengayaan';

export type AiArtifactType =
  | 'modul_ajar'
  | 'materi'
  | 'lkpd'
  | 'soal'
  | 'rubrik'
  | 'proyek'
  | 'simulasi'
  | 'asesmen'
  | 'analisis'
  | 'refleksi'
  | 'rekomendasi';

export interface SubjectCurriculum {
  subject_id: SubjectId;
  cp: string;
  tp: string[];
  atp: string[];
  modul_ajar: string;
  buku_siswa: string;
  buku_guru: string;
  kktp: string;
  teacher_name: string;
  is_religion_specific: boolean;
  religion_target: string | null;
  schedule_summary: string;
  updated_at: string;
}

export interface StudentSubjectEnrollment {
  enrollment_id: string;
  student_id: string;
  subject_id: SubjectId;
  enrolled: boolean;
  source: 'official_religion' | 'curriculum_default' | 'teacher_override';
  updated_at: string;
}

export interface StudentLearningProfile {
  student_id: string;
  interests: string[];
  learning_preferences: string[];
  diagnostic_notes: string;
  competency_progress: string;
  support_needs: string;
  learning_target: string;
  updated_at: string;
}

export type GroupingMode =
  | 'random'
  | 'equal_size'
  | 'heterogeneous'
  | 'homogeneous'
  | 'remedial'
  | 'enrichment'
  | 'project'
  | 'interest'
  | 'collaboration'
  | 'assessment'
  | 'tp'
  | 'manual';

export interface StudentGroup {
  group_id: string;
  class_id: string;
  subject_id: SubjectId | null;
  name: string;
  mode: GroupingMode;
  rationale: string;
  suggested_activity: string;
  approved: boolean;
  created_by: string;
  created_at: string;
  members?: StudentGroupMember[];
  projects?: GroupProject[];
}

export interface StudentGroupMember {
  member_id: string;
  group_id: string;
  student_id: string;
  student_name?: string;
  role_in_group: string;
  joined_at: string;
}

export interface GroupProject {
  project_id: string;
  group_id: string;
  title: string;
  description: string;
  status: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED';
  progress_percent: number;
  due_date: string;
  updated_at: string;
}

export interface RemedialPlan {
  plan_id: string;
  student_id: string;
  subject_id: SubjectId;
  weak_materi: string;
  current_score: number;
  target_score: number;
  strategy: string;
  status: 'NEEDED' | 'IN_PROGRESS' | 'COMPLETED';
  follow_up_score: number | null;
  created_by: string;
  updated_at: string;
}

export interface EnrichmentPlan {
  plan_id: string;
  student_id: string;
  subject_id: SubjectId;
  challenge_topic: string;
  current_score: number;
  activity_description: string;
  status: 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED';
  created_by: string;
  updated_at: string;
}

export interface ReflectionRecord {
  reflection_id: string;
  author_role: 'student' | 'teacher';
  student_id: string | null;
  subject_id: SubjectId | null;
  q_learned: string;
  q_understood: string;
  q_confused: string;
  q_feeling: string;
  q_favorite: string;
  q_next_goal: string;
  teacher_note: string;
  created_at: string;
}

export type HomeroomVisibility = 'teacher_only' | 'parent_visible' | 'student_visible';

export interface HomeroomNote {
  note_id: string;
  student_id: string;
  author_name: string;
  category: 'Perkembangan' | 'Karakter' | 'Sosial' | 'Akademik' | 'Pendampingan';
  visibility: HomeroomVisibility;
  content: string;
  follow_up: string;
  created_at: string;
  updated_at: string;
}

export interface ScheduleSlot {
  slot_id: string;
  day_of_week: 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';
  time_range: string;
  subject_id: SubjectId | null;
  title: string;
  teacher_name: string;
  room: string;
}

export interface CalendarEvent {
  event_id: string;
  event_date: string;
  end_date: string | null;
  title: string;
  category: 'Pembelajaran' | 'ASAS' | 'Projek P5' | 'Libur' | 'Rapat Wali Murid';
  description: string;
}

export interface AiRecommendationRecord {
  rec_id: string;
  scope: 'student' | 'class' | 'subject' | 'group' | 'remedial';
  target_id: string;
  title: string;
  content: string;
  created_by: string;
  created_at: string;
}
