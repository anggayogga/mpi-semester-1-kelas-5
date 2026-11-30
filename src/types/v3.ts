import { CognitiveLevel, Question, QuestionType, SubjectId } from './mpi';

export type ProjectStatus = 'ACTIVE' | 'ARCHIVED';

export interface V3Project {
  project_id: string;
  title: string;
  school: string;
  grade: string;
  semester: string;
  academic_year: string;
  status: ProjectStatus;
  active_workflow_json: string;
  config_json: string;
  created_at: string;
  updated_at: string;
}

export interface V3ProjectVersion {
  version_id: string;
  project_id: string;
  version_label: string;
  summary: string;
  snapshot_json: string;
  created_by: string;
  created_at: string;
}

export interface ExtractedIndicatorCandidate {
  id: string;
  source_document: string;
  source_page: number;
  subject_id: SubjectId | 'belum-diketahui';
  subject_label: string;
  material: string;
  indicator: string;
  learning_objective: string;
  cognitive_level: CognitiveLevel | 'Belum Tersedia';
  question_type: QuestionType | 'Belum Tersedia';
  question_count: number | null;
  missing_fields: string[];
  duplicate_of: string | null;
  conflict_note: string | null;
  confidence_score: number;
  needs_teacher_validation: boolean;
}

export interface V3DocumentAnalysisReport {
  filename: string;
  file_type: string;
  page_count: number;
  ocr_used: boolean;
  ai_used: boolean;
  detected_subjects: string[];
  extracted_tables_count: number;
  candidates: ExtractedIndicatorCandidate[];
  missing_info_warnings: string[];
  duplicate_warnings: string[];
  conflict_warnings: string[];
  average_confidence: number;
  analyzed_at: string;
}

export interface V3Document {
  doc_id: string;
  project_id: string;
  filename: string;
  file_type: string;
  file_size: number;
  extracted_text: string;
  page_count: number;
  processing_status: 'PENDING' | 'ANALYZED' | 'NEED_REVIEW' | 'VALIDATED' | 'FAILED';
  analysis_report: V3DocumentAnalysisReport | null;
  uploaded_by: string;
  created_at: string;
}

export interface V3Indicator {
  indicator_id: string;
  project_id: string;
  doc_id: string | null;
  source_document: string;
  source_page: number;
  subject_id: SubjectId;
  material: string;
  indicator_text: string;
  tp: string;
  cognitive_level: CognitiveLevel | 'Belum Tersedia';
  question_type: QuestionType | 'Belum Tersedia';
  target_count: number;
  missing_fields: string[];
  confidence_score: number;
  validated: boolean;
  conflict_flag: boolean;
  duplicate_flag: boolean;
  updated_at: string;
}

export type MediaKind =
  | 'image'
  | 'infographic'
  | 'video'
  | 'audio'
  | 'animation'
  | 'simulation'
  | 'interactive_diagram'
  | 'interactive_timeline'
  | 'flashcard'
  | 'hotspot';

export interface VideoSceneItem {
  scene: number;
  title: string;
  durationSeconds: number;
  narration: string;
  visualDescription: string;
  textOverlay: string;
  subtitle: string;
  videoPrompt: string;
}

export interface V3MediaAsset {
  media_id: string;
  project_id: string;
  module_id: string;
  subject_id: SubjectId;
  media_type: MediaKind;
  title: string;
  description: string;
  prompt: string;
  target_competency: string;
  duration_seconds: number;
  video_script: string;
  storyboard: VideoSceneItem[];
  url_or_data: string | null;
  status: 'PLACEHOLDER' | 'LOCAL_UPLOAD' | 'AI_GENERATED' | 'READY';
  validated: boolean;
  updated_at: string;
}

export type ValidationStatus = 'VALID' | 'NEED_REVIEW' | 'REJECTED';

export interface QuestionValidationChecks {
  indicator_match: boolean;
  material_match: boolean;
  tp_match: boolean;
  cognitive_level_match: boolean;
  language_clarity: boolean;
  age_appropriate: boolean;
  answer_key_valid: boolean;
  distractor_quality: boolean;
  no_duplicate: boolean;
  no_ambiguity: boolean;
  format_valid: boolean;
  explanation_complete: boolean;
}

export interface V3QuestionValidation {
  question_id: string;
  project_id: string;
  subject_id: SubjectId;
  status: ValidationStatus;
  score_percent: number;
  checks: QuestionValidationChecks;
  issues: string[];
  reviewer_notes: string;
  updated_at: string;
}

export type AgentStatus =
  | 'WAITING'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED'
  | 'NEED_REVIEW'
  | 'PAUSED';

export interface V3WorkflowNode {
  id: string;
  type:
    | 'input_document'
    | 'ocr'
    | 'document_analyzer'
    | 'curriculum_mapper'
    | 'teacher_approval'
    | 'instructional_designer'
    | 'material_generator'
    | 'image_generator'
    | 'video_generator'
    | 'audio_generator'
    | 'question_generator'
    | 'question_validator'
    | 'game_generator'
    | 'mpi_builder'
    | 'evaluation_engine'
    | 'adaptive_learning'
    | 'report_generator'
    | 'export';
  label: string;
  x: number;
  y: number;
  status: AgentStatus;
  config: Record<string, string | number | boolean>;
  lastOutputSummary?: string;
}

export interface V3WorkflowEdge {
  id: string;
  source: string;
  target: string;
}

export interface V3WorkflowGraph {
  nodes: V3WorkflowNode[];
  edges: V3WorkflowEdge[];
}

export interface V3WorkflowLog {
  id: string;
  node_id: string;
  node_label: string;
  status: AgentStatus;
  message: string;
  timestamp: string;
}

export interface V3BatchProgress {
  subjectId: SubjectId;
  totalTarget: number;
  completedCount: number;
  batchSize: number;
  currentBatch: number;
  totalBatches: number;
  failedBatches: number[];
  generatedQuestionIds: string[];
}

export interface V3WorkflowRun {
  run_id: string;
  project_id: string;
  status: AgentStatus;
  current_stage: string;
  batch_progress: V3BatchProgress | null;
  logs: V3WorkflowLog[];
  created_at: string;
  updated_at: string;
}

export interface V3AdaptiveConfig {
  project_id: string;
  enrichment_min: number; // default 85
  penguatan_min: number; // default 70
  remedial_max: number; // default 69
  default_question_count: number; // default 50
  pg_count: number; // default 20
  mcma_count: number; // default 15
  kategori_count: number; // default 15
  partial_scoring_mcma: boolean;
  updated_at: string;
}

export interface ClientExamQuestion {
  id: string;
  subjectId: SubjectId;
  number: number;
  type: QuestionType;
  materi: string;
  tp: string;
  levelKognitif: CognitiveLevel;
  indikator: string;
  prompt: string;
  visualType?: Question['visualType'];
  visualCaption?: string;
  options?: string[];
  categoryLabels?: [string, string];
  categoryStatements?: string[];
  isCustom?: boolean;
}

export interface IndicatorMasteryRow {
  indikator: string;
  subjectId: SubjectId;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  masteryPercent: number;
}

export interface CurriculumGapReport {
  subjectId: SubjectId;
  subjectName: string;
  totalIndicators: number;
  totalTargetQuestions: number;
  cognitiveCounts: Record<CognitiveLevel, number>;
  formatCounts: Record<QuestionType, number>;
  missingInfoCount: number;
  duplicateCount: number;
  unrepresentedObjectives: string[];
}

export interface AiProviderStatusInfo {
  provider: string;
  model: string;
  configured: boolean;
  mode: 'live-gemini' | 'local-fallback';
  totalCalls: number;
  lastError: string | null;
  estimatedTokenRate: string;
}
