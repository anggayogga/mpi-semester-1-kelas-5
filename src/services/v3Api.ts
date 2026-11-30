import {
  CognitiveLevel,
  EvaluationAttempt,
  Question,
  QuestionType,
  StudentAnswerValue,
  SubjectId,
} from '../types/mpi';
import {
  AiProviderStatusInfo,
  ClientExamQuestion,
  CurriculumGapReport,
  IndicatorMasteryRow,
  MediaKind,
  V3AdaptiveConfig,
  V3Document,
  V3Indicator,
  V3MediaAsset,
  V3Project,
  V3ProjectVersion,
  V3QuestionValidation,
  V3WorkflowGraph,
  V3WorkflowRun,
  ValidationStatus,
} from '../types/v3';
import { idbGet, idbSet } from '../utils/indexedDbCache';

function authHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

// --- AI PROVIDER STATUS & TEST ---
export async function fetchAiProviderStatusApi(): Promise<AiProviderStatusInfo> {
  try {
    const res = await fetch('/api/v3/ai/provider-status');
    if (res.ok) {
      const data = (await res.json()) as AiProviderStatusInfo;
      await idbSet('v3_ai_status', data);
      return data;
    }
  } catch {
    // offline fallback
  }
  const cached = await idbGet<AiProviderStatusInfo>('v3_ai_status');
  return (
    cached ?? {
      provider: 'Google Gemini (@google/genai)',
      model: 'gemini-4-hydrogen',
      configured: false,
      mode: 'local-fallback',
      totalCalls: 0,
      lastError: null,
      estimatedTokenRate: '~800–1.500 token / batch 5 soal',
    }
  );
}

export async function testAiProviderApi(
  token: string | null
): Promise<{ ok: boolean; mode: string; message: string }> {
  const res = await fetch('/api/v3/ai/test-connection', {
    method: 'POST',
    headers: authHeaders(token),
  });
  return res.json();
}

// --- PROJECTS & VERSIONS ---
export async function fetchProjectsV3Api(): Promise<V3Project[]> {
  try {
    const res = await fetch('/api/v3/projects');
    if (res.ok) {
      const data = await res.json();
      const projects = (data.projects || []) as V3Project[];
      await idbSet('v3_projects', projects);
      return projects;
    }
  } catch {
    // offline fallback
  }
  return (await idbGet<V3Project[]>('v3_projects')) ?? [];
}

export async function createProjectV3Api(
  payload: {
    title: string;
    school?: string;
    grade?: string;
    semester?: string;
    academic_year?: string;
  },
  token: string | null
): Promise<{ project?: V3Project; projects?: V3Project[]; error?: string }> {
  const res = await fetch('/api/v3/projects', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal membuat proyek.' };
  return data;
}

export async function updateProjectV3Api(
  projectId: string,
  patch: Partial<Pick<V3Project, 'title' | 'status' | 'semester' | 'academic_year'>>,
  token: string | null
): Promise<{ project?: V3Project; projects?: V3Project[]; error?: string }> {
  const res = await fetch(`/api/v3/projects/${encodeURIComponent(projectId)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(patch),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal memperbarui proyek.' };
  return data;
}

export async function duplicateProjectV3Api(
  projectId: string,
  token: string | null
): Promise<{ project?: V3Project; projects?: V3Project[]; error?: string }> {
  const res = await fetch(`/api/v3/projects/${encodeURIComponent(projectId)}/duplicate`, {
    method: 'POST',
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menduplikasi proyek.' };
  return data;
}

export async function deleteProjectV3Api(
  projectId: string,
  token: string | null
): Promise<{ projects?: V3Project[]; error?: string }> {
  const res = await fetch(`/api/v3/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus proyek.' };
  return data;
}

export async function fetchProjectVersionsV3Api(projectId: string): Promise<V3ProjectVersion[]> {
  const res = await fetch(`/api/v3/projects/${encodeURIComponent(projectId)}/versions`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.versions || [];
}

export async function createProjectVersionV3Api(
  projectId: string,
  payload: { version_label: string; summary: string },
  token: string | null
): Promise<{ versions?: V3ProjectVersion[]; error?: string }> {
  const res = await fetch(`/api/v3/projects/${encodeURIComponent(projectId)}/versions`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal membuat checkpoint versi.' };
  return data;
}

export async function restoreProjectVersionV3Api(
  projectId: string,
  versionId: string,
  token: string | null
): Promise<{ project?: V3Project; projects?: V3Project[]; error?: string }> {
  const res = await fetch(
    `/api/v3/projects/${encodeURIComponent(projectId)}/restore/${encodeURIComponent(versionId)}`,
    {
      method: 'POST',
      headers: authHeaders(token),
    }
  );
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal memulihkan versi proyek.' };
  return data;
}

// --- DOCUMENTS & INDICATORS ---
export async function fetchDocumentsV3Api(projectId: string): Promise<V3Document[]> {
  try {
    const res = await fetch(`/api/v3/documents?project_id=${encodeURIComponent(projectId)}`);
    if (res.ok) {
      const data = await res.json();
      const docs = (data.documents || []) as V3Document[];
      await idbSet(`v3_docs_${projectId}`, docs);
      return docs;
    }
  } catch {
    // offline
  }
  return (await idbGet<V3Document[]>(`v3_docs_${projectId}`)) ?? [];
}

export async function analyzeDocumentV3Api(
  payload: {
    project_id: string;
    filename: string;
    file_type: string;
    text_content?: string;
    base64?: string;
    subject_hint?: SubjectId;
  },
  token: string | null
): Promise<{
  document?: V3Document;
  documents?: V3Document[];
  indicators?: V3Indicator[];
  error?: string;
}> {
  const res = await fetch('/api/v3/documents/analyze', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menganalisis dokumen.' };
  return data;
}

export async function deleteDocumentV3Api(
  projectId: string,
  docId: string,
  token: string | null
): Promise<{ documents?: V3Document[]; error?: string }> {
  const res = await fetch(
    `/api/v3/documents/${encodeURIComponent(docId)}?project_id=${encodeURIComponent(projectId)}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    }
  );
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus dokumen.' };
  return data;
}

export async function fetchIndicatorsV3Api(projectId: string): Promise<{
  indicators: V3Indicator[];
  matrix: CurriculumGapReport[];
}> {
  try {
    const res = await fetch(`/api/v3/indicators?project_id=${encodeURIComponent(projectId)}`);
    if (res.ok) {
      const data = await res.json();
      await idbSet(`v3_ind_${projectId}`, data);
      return data;
    }
  } catch {
    // offline
  }
  return (
    (await idbGet<{ indicators: V3Indicator[]; matrix: CurriculumGapReport[] }>(
      `v3_ind_${projectId}`
    )) ?? { indicators: [], matrix: [] }
  );
}

export async function upsertIndicatorV3Api(
  payload: Partial<V3Indicator> & {
    project_id: string;
    subject_id: SubjectId;
    indicator_text: string;
  },
  token: string | null
): Promise<{ indicators?: V3Indicator[]; matrix?: CurriculumGapReport[]; error?: string }> {
  const res = await fetch('/api/v3/indicators', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan indikator.' };
  return data;
}

export async function deleteIndicatorV3Api(
  projectId: string,
  indicatorId: string,
  token: string | null
): Promise<{ indicators?: V3Indicator[]; matrix?: CurriculumGapReport[]; error?: string }> {
  const res = await fetch(
    `/api/v3/indicators/${encodeURIComponent(indicatorId)}?project_id=${encodeURIComponent(projectId)}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    }
  );
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus indikator.' };
  return data;
}

// --- MULTIMEDIA & VIDEO STORYBOARD ---
export async function fetchMediaAssetsV3Api(projectId: string): Promise<V3MediaAsset[]> {
  try {
    const res = await fetch(`/api/v3/media?project_id=${encodeURIComponent(projectId)}`);
    if (res.ok) {
      const data = await res.json();
      const assets = (data.mediaAssets || []) as V3MediaAsset[];
      await idbSet(`v3_media_${projectId}`, assets);
      return assets;
    }
  } catch {
    // offline
  }
  return (await idbGet<V3MediaAsset[]>(`v3_media_${projectId}`)) ?? [];
}

export async function upsertMediaAssetV3Api(
  payload: Partial<V3MediaAsset> & {
    project_id: string;
    subject_id: SubjectId;
    media_type: MediaKind;
    title: string;
  },
  token: string | null
): Promise<{ mediaAssets?: V3MediaAsset[]; error?: string }> {
  const res = await fetch('/api/v3/media', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan aset multimedia.' };
  return data;
}

export async function generateStoryboardV3Api(
  payload: {
    project_id: string;
    subject_id: SubjectId;
    topic: string;
    duration_minutes: number;
  },
  token: string | null
): Promise<{ asset?: V3MediaAsset; mediaAssets?: V3MediaAsset[]; aiMode?: string; error?: string }> {
  const res = await fetch('/api/v3/media/generate-storyboard', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal membuat storyboard video.' };
  return data;
}

export async function deleteMediaAssetV3Api(
  projectId: string,
  mediaId: string,
  token: string | null
): Promise<{ mediaAssets?: V3MediaAsset[]; error?: string }> {
  const res = await fetch(
    `/api/v3/media/${encodeURIComponent(mediaId)}?project_id=${encodeURIComponent(projectId)}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    }
  );
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menghapus aset media.' };
  return data;
}

// --- QUESTION VALIDATOR & ORCHESTRATOR ---
export async function fetchQuestionValidationsV3Api(
  projectId: string,
  subjectId?: SubjectId
): Promise<V3QuestionValidation[]> {
  const qs = new URLSearchParams({ project_id: projectId });
  if (subjectId) qs.set('subject_id', subjectId);
  const res = await fetch(`/api/v3/questions/validations?${qs.toString()}`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.validations || [];
}

export async function validateSubjectBatchV3Api(
  projectId: string,
  subjectId: SubjectId,
  token: string | null
): Promise<{ validations?: V3QuestionValidation[]; error?: string }> {
  const res = await fetch('/api/v3/questions/validate-batch', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ project_id: projectId, subject_id: subjectId }),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal memvalidasi batch soal.' };
  return data;
}

export async function updateQuestionValidationV3Api(
  questionId: string,
  payload: {
    project_id: string;
    subject_id: SubjectId;
    status: ValidationStatus;
    reviewer_notes: string;
  },
  token: string | null
): Promise<{ validations?: V3QuestionValidation[]; error?: string }> {
  const res = await fetch(`/api/v3/questions/validation/${encodeURIComponent(questionId)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal memperbarui status validasi soal.' };
  return data;
}

export async function fetchOrchestratorRunsV3Api(projectId: string): Promise<V3WorkflowRun[]> {
  const res = await fetch(`/api/v3/orchestrator/runs?project_id=${encodeURIComponent(projectId)}`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.runs || [];
}

export async function runOrchestratorBatchV3Api(
  payload: {
    project_id: string;
    subject_id: SubjectId;
    batch_size: number;
    total_target: number;
    question_type?: QuestionType;
    cognitive_level?: CognitiveLevel;
    run_id?: string;
  },
  token: string | null
): Promise<{
  run?: V3WorkflowRun;
  runs?: V3WorkflowRun[];
  addedQuestions?: Question[];
  validations?: V3QuestionValidation[];
  error?: string;
}> {
  const res = await fetch('/api/v3/orchestrator/run-batch', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menjalankan batch orchestrator.' };
  return data;
}

export async function controlOrchestratorRunV3Api(
  runId: string,
  payload: { project_id: string; action: 'pause' | 'resume' | 'cancel' },
  token: string | null
): Promise<{ run?: V3WorkflowRun; runs?: V3WorkflowRun[]; error?: string }> {
  const res = await fetch(`/api/v3/orchestrator/runs/${encodeURIComponent(runId)}/control`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal mengontrol run orchestrator.' };
  return data;
}

// --- VISUAL WORKFLOW EDITOR ---
export async function fetchWorkflowGraphV3Api(projectId: string): Promise<V3WorkflowGraph | null> {
  const res = await fetch(`/api/v3/workflow/${encodeURIComponent(projectId)}`);
  if (!res.ok) return null;
  const data = await res.json();
  return data.graph || null;
}

export async function saveWorkflowGraphV3Api(
  projectId: string,
  graph: V3WorkflowGraph,
  token: string | null
): Promise<{ graph?: V3WorkflowGraph; error?: string }> {
  const res = await fetch(`/api/v3/workflow/${encodeURIComponent(projectId)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify({ graph }),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan workflow.' };
  return data;
}

export async function executeWorkflowV3Api(
  projectId: string,
  nodeId: string | undefined,
  token: string | null
): Promise<{ graph?: V3WorkflowGraph; run?: V3WorkflowRun; runs?: V3WorkflowRun[]; error?: string }> {
  const res = await fetch(`/api/v3/workflow/${encodeURIComponent(projectId)}/execute`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ node_id: nodeId }),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal mengeksekusi workflow.' };
  return data;
}

// --- ADAPTIVE CONFIG & INDICATOR ANALYTICS ---
export async function fetchAdaptiveConfigV3Api(projectId: string): Promise<V3AdaptiveConfig> {
  try {
    const res = await fetch(`/api/v3/adaptive-config/${encodeURIComponent(projectId)}`);
    if (res.ok) {
      const data = await res.json();
      await idbSet(`v3_adaptive_${projectId}`, data.config);
      return data.config;
    }
  } catch {
    // offline
  }
  return (
    (await idbGet<V3AdaptiveConfig>(`v3_adaptive_${projectId}`)) ?? {
      project_id: projectId,
      enrichment_min: 85,
      penguatan_min: 70,
      remedial_max: 69,
      default_question_count: 50,
      pg_count: 20,
      mcma_count: 15,
      kategori_count: 15,
      partial_scoring_mcma: true,
      updated_at: new Date().toISOString(),
    }
  );
}

export async function updateAdaptiveConfigV3Api(
  projectId: string,
  patch: Partial<V3AdaptiveConfig>,
  token: string | null
): Promise<{ config?: V3AdaptiveConfig; error?: string }> {
  const res = await fetch(`/api/v3/adaptive-config/${encodeURIComponent(projectId)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(patch),
  });
  const data = await res.json();
  if (!res.ok) return { error: data.error || 'Gagal menyimpan konfigurasi adaptif.' };
  return data;
}

export async function fetchIndicatorAnalyticsV3Api(
  subjectId?: SubjectId
): Promise<IndicatorMasteryRow[]> {
  const qs = subjectId ? `?subject_id=${encodeURIComponent(subjectId)}` : '';
  try {
    const res = await fetch(`/api/v3/analytics/indicators${qs}`);
    if (res.ok) {
      const data = await res.json();
      return data.indicatorMastery || [];
    }
  } catch {
    // offline
  }
  return [];
}

// --- SERVER-SECURED ASSESSMENT ENGINE ---
export async function startSecuredAssessmentV3Api(payload: {
  project_id: string;
  student_id: string;
  subject_id: SubjectId;
  is_remedial: boolean;
  question_ids?: string[];
}): Promise<{
  session_id: string;
  resumed: boolean;
  started_at: string;
  answers: Record<string, StudentAnswerValue>;
  questions: ClientExamQuestion[];
  securityNotice: string;
}> {
  const res = await fetch('/api/v3/assessments/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Gagal memulai sesi evaluasi.');
  return data;
}

export async function autosaveSecuredAssessmentV3Api(
  sessionId: string,
  answers: Record<string, StudentAnswerValue>
): Promise<void> {
  await fetch(`/api/v3/assessments/${encodeURIComponent(sessionId)}/autosave`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ answers }),
  });
}

export async function submitSecuredAssessmentV3Api(
  sessionId: string,
  payload: { answers: Record<string, StudentAnswerValue>; duration_seconds: number }
): Promise<{ attempt: EvaluationAttempt; reviewQuestions: Question[] }> {
  const res = await fetch(`/api/v3/assessments/${encodeURIComponent(sessionId)}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Gagal mengumpulkan ujian.');
  return data;
}

// --- EXPORT ENGINE ---
export async function fetchExportCapabilitiesV3Api(): Promise<{
  h5p: {
    supported: false;
    status: 'FEATURE_UNAVAILABLE';
    reason: string;
    availableAlternatives: string[];
  };
  formats: string[];
}> {
  const res = await fetch('/api/v3/export/capabilities');
  return res.json();
}

export async function downloadExportPackageV3Api(
  payload: {
    project_id: string;
    subject_id: SubjectId;
    format:
      | 'project_json'
      | 'question_bank_json'
      | 'indicator_csv'
      | 'html_package'
      | 'zip_package'
      | 'h5p';
  },
  token: string | null
): Promise<{ blob?: Blob; filename?: string; error?: string; h5pNotice?: string }> {
  const res = await fetch('/api/v3/export/package', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 501 && data.code === 'FEATURE_UNAVAILABLE') {
      return { h5pNotice: data.reason, error: data.reason };
    }
    return { error: data.error || 'Gagal mengekspor paket.' };
  }
  const disp = res.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="([^"]+)"/);
  const filename = match?.[1] || `mpi-export-${payload.format}`;
  const blob = await res.blob();
  return { blob, filename };
}
