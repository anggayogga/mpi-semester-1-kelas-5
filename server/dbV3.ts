import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_ADAPTIVE_CONFIG,
  buildDefaultMediaSpecsForSubject,
  validateQuestionQuality,
} from '../src/agents/contentAgents';
import { getKisiKisiSummary, getQuestionsBySubject } from '../src/data/questions';
import { SUBJECTS, SUBJECT_MAP } from '../src/data/subjects';
import { Question, StudentAnswerValue, SubjectId } from '../src/types/mpi';
import {
  V3AdaptiveConfig,
  V3Document,
  V3DocumentAnalysisReport,
  V3Indicator,
  V3MediaAsset,
  V3Project,
  V3ProjectVersion,
  V3QuestionValidation,
  V3WorkflowGraph,
  V3WorkflowRun,
} from '../src/types/v3';
import { SUBJECT_ORDER } from '../src/utils/scoring';
import { createDefaultWorkflowGraph } from '../src/workflows/workflowEngine';

export const DEFAULT_PROJECT_ID = 'proj-asas-2026';

export function runV3Migration(db: DatabaseSync, now: string): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS v3_projects (
      project_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      school TEXT NOT NULL,
      grade TEXT NOT NULL,
      semester TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      active_workflow_json TEXT NOT NULL,
      config_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v3_project_versions (
      version_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES v3_projects(project_id) ON DELETE CASCADE,
      version_label TEXT NOT NULL,
      summary TEXT NOT NULL,
      snapshot_json TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_v3_versions_project ON v3_project_versions(project_id);

    CREATE TABLE IF NOT EXISTS v3_documents (
      doc_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES v3_projects(project_id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      file_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      extracted_text TEXT NOT NULL DEFAULT '',
      page_count INTEGER NOT NULL DEFAULT 1,
      processing_status TEXT NOT NULL DEFAULT 'ANALYZED',
      analysis_report_json TEXT,
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_v3_docs_project ON v3_documents(project_id);

    CREATE TABLE IF NOT EXISTS v3_indicators (
      indicator_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES v3_projects(project_id) ON DELETE CASCADE,
      doc_id TEXT REFERENCES v3_documents(doc_id) ON DELETE SET NULL,
      source_document TEXT NOT NULL,
      source_page INTEGER NOT NULL DEFAULT 1,
      subject_id TEXT NOT NULL,
      material TEXT NOT NULL,
      indicator_text TEXT NOT NULL,
      tp TEXT NOT NULL,
      cognitive_level TEXT NOT NULL,
      question_type TEXT NOT NULL,
      target_count INTEGER NOT NULL DEFAULT 1,
      missing_fields_json TEXT NOT NULL DEFAULT '[]',
      confidence_score INTEGER NOT NULL DEFAULT 100,
      validated INTEGER NOT NULL DEFAULT 1,
      conflict_flag INTEGER NOT NULL DEFAULT 0,
      duplicate_flag INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_v3_ind_project ON v3_indicators(project_id);
    CREATE INDEX IF NOT EXISTS idx_v3_ind_subject ON v3_indicators(subject_id);

    CREATE TABLE IF NOT EXISTS v3_media_assets (
      media_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES v3_projects(project_id) ON DELETE CASCADE,
      module_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      media_type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      prompt TEXT NOT NULL,
      target_competency TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      video_script TEXT NOT NULL DEFAULT '',
      storyboard_json TEXT NOT NULL DEFAULT '[]',
      url_or_data TEXT,
      status TEXT NOT NULL DEFAULT 'READY',
      validated INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_v3_media_project ON v3_media_assets(project_id);

    CREATE TABLE IF NOT EXISTS v3_question_validations (
      question_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES v3_projects(project_id) ON DELETE CASCADE,
      subject_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'VALID',
      score_percent INTEGER NOT NULL DEFAULT 100,
      checks_json TEXT NOT NULL,
      issues_json TEXT NOT NULL DEFAULT '[]',
      reviewer_notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_v3_qval_subject ON v3_question_validations(subject_id);

    CREATE TABLE IF NOT EXISTS v3_workflow_runs (
      run_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES v3_projects(project_id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      current_stage TEXT NOT NULL,
      batch_progress_json TEXT,
      logs_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v3_adaptive_configs (
      project_id TEXT PRIMARY KEY REFERENCES v3_projects(project_id) ON DELETE CASCADE,
      enrichment_min INTEGER NOT NULL DEFAULT 85,
      penguatan_min INTEGER NOT NULL DEFAULT 70,
      remedial_max INTEGER NOT NULL DEFAULT 69,
      default_question_count INTEGER NOT NULL DEFAULT 50,
      pg_count INTEGER NOT NULL DEFAULT 20,
      mcma_count INTEGER NOT NULL DEFAULT 15,
      kategori_count INTEGER NOT NULL DEFAULT 15,
      partial_scoring_mcma INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS v3_assessment_sessions (
      session_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      question_ids_json TEXT NOT NULL,
      answers_json TEXT NOT NULL DEFAULT '{}',
      is_remedial INTEGER NOT NULL DEFAULT 0,
      started_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      submitted_at TEXT
    );
  `);

  seedV3InitialData(db, now);
}

function seedV3InitialData(db: DatabaseSync, now: string): void {
  const defaultGraph = createDefaultWorkflowGraph();

  db.prepare(`
    INSERT OR IGNORE INTO v3_projects (
      project_id, title, school, grade, semester, academic_year, status,
      active_workflow_json, config_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    DEFAULT_PROJECT_ID,
    'ASAS Ganjil Kelas V — SD Negeri 1 Pujiharjo',
    'SD NEGERI 1 PUJIHARJO',
    'V',
    'Ganjil',
    '2026/2027',
    'ACTIVE',
    JSON.stringify(defaultGraph),
    JSON.stringify({ kkm: 75, coreSubjectsCount: 7, totalSubjectsCount: 11 }),
    now,
    now
  );

  db.prepare(`
    INSERT OR IGNORE INTO v3_adaptive_configs (
      project_id, enrichment_min, penguatan_min, remedial_max,
      default_question_count, pg_count, mcma_count, kategori_count, partial_scoring_mcma, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    DEFAULT_PROJECT_ID,
    DEFAULT_ADAPTIVE_CONFIG.enrichment_min,
    DEFAULT_ADAPTIVE_CONFIG.penguatan_min,
    DEFAULT_ADAPTIVE_CONFIG.remedial_max,
    DEFAULT_ADAPTIVE_CONFIG.default_question_count,
    DEFAULT_ADAPTIVE_CONFIG.pg_count,
    DEFAULT_ADAPTIVE_CONFIG.mcma_count,
    DEFAULT_ADAPTIVE_CONFIG.kategori_count,
    DEFAULT_ADAPTIVE_CONFIG.partial_scoring_mcma ? 1 : 0,
    now
  );

  // Seed source document record referencing KISI-KISI ASAS 2026/2027 KELAS V.pdf
  db.prepare(`
    INSERT OR IGNORE INTO v3_documents (
      doc_id, project_id, filename, file_type, file_size, extracted_text,
      page_count, processing_status, analysis_report_json, uploaded_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'doc-kisi-asas-2026',
    DEFAULT_PROJECT_ID,
    'KISI-KISI ASAS 2026/2027 KELAS V.pdf',
    'pdf',
    482400,
    'Kisi-Kisi Resmi Asesmen Sumatif Akhir Semester (ASAS) Ganjil Kelas V Tahun Pelajaran 2026/2027 — SDN 1 Pujiharjo, Kec. Tirtoyudo, Kab. Malang.',
    18,
    'VALIDATED',
    null,
    'Guru Kelas V',
    now
  );

  // Seed representative V3 indicators extracted from the 11 subjects & 550 questions
  const insInd = db.prepare(`
    INSERT OR IGNORE INTO v3_indicators (
      indicator_id, project_id, doc_id, source_document, source_page, subject_id,
      material, indicator_text, tp, cognitive_level, question_type, target_count,
      missing_fields_json, confidence_score, validated, conflict_flag, duplicate_flag, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (let sIdx = 0; sIdx < SUBJECT_ORDER.length; sIdx++) {
    const sid = SUBJECT_ORDER[sIdx];
    const summary = getKisiKisiSummary(sid);
    const subjectQuestions = getQuestionsBySubject(sid);
    const seenMateri = new Set<string>();
    let idx = 0;

    for (const q of subjectQuestions) {
      const materiKey = `${q.materi}::${q.type}`;
      if (seenMateri.has(materiKey)) continue;
      seenMateri.add(materiKey);
      idx++;
      const sameGroupCount = subjectQuestions.filter(
        (x) => x.materi === q.materi && x.type === q.type
      ).length;
      insInd.run(
        `ind-${sid}-${idx}`,
        DEFAULT_PROJECT_ID,
        'doc-kisi-asas-2026',
        'KISI-KISI ASAS 2026/2027 KELAS V.pdf',
        sIdx + 1,
        sid,
        q.materi,
        q.indikator,
        q.tp,
        q.levelKognitif,
        q.type,
        sameGroupCount,
        '[]',
        100,
        1,
        0,
        0,
        now
      );
    }

    // Seed multimedia specs for each subject
    const mediaList = buildDefaultMediaSpecsForSubject(DEFAULT_PROJECT_ID, sid);
    const insMedia = db.prepare(`
      INSERT OR IGNORE INTO v3_media_assets (
        media_id, project_id, module_id, subject_id, media_type, title, description,
        prompt, target_competency, duration_seconds, video_script, storyboard_json,
        url_or_data, status, validated, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const m of mediaList) {
      insMedia.run(
        m.media_id,
        m.project_id,
        m.module_id,
        m.subject_id,
        m.media_type,
        m.title,
        m.description,
        m.prompt,
        m.target_competency,
        m.duration_seconds,
        m.video_script,
        JSON.stringify(m.storyboard),
        m.url_or_data,
        m.status,
        m.validated ? 1 : 0,
        now
      );
    }

    // Seed validation rows for existing questions
    const insVal = db.prepare(`
      INSERT OR IGNORE INTO v3_question_validations (
        question_id, project_id, subject_id, status, score_percent,
        checks_json, issues_json, reviewer_notes, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const q of subjectQuestions) {
      const val = validateQuestionQuality(q, DEFAULT_PROJECT_ID, subjectQuestions);
      insVal.run(
        val.question_id,
        val.project_id,
        val.subject_id,
        val.status,
        val.score_percent,
        JSON.stringify(val.checks),
        JSON.stringify(val.issues),
        val.reviewer_notes,
        now
      );
    }
    void summary;
  }

  // Seed initial version checkpoint
  db.prepare(`
    INSERT OR IGNORE INTO v3_project_versions (
      version_id, project_id, version_label, summary, snapshot_json, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    'ver-init-v3',
    DEFAULT_PROJECT_ID,
    'v3.0-initial',
    'Snapshot awal 11 mata pelajaran, 550 soal tervalidasi, dan 25 siswa resmi Kelas V',
    JSON.stringify({ subjects: SUBJECTS.length, questions: 550 }),
    'Sistem V3',
    now
  );
}

// --- CRUD HELPERS ---
export function listProjectsV3(db: DatabaseSync): V3Project[] {
  return db.prepare(`SELECT * FROM v3_projects ORDER BY updated_at DESC`).all() as unknown as V3Project[];
}

export function getProjectV3(db: DatabaseSync, projectId: string): V3Project | null {
  const row = db.prepare(`SELECT * FROM v3_projects WHERE project_id = ?`).get(projectId) as
    | V3Project
    | undefined;
  return row ?? null;
}

export function createProjectV3(
  db: DatabaseSync,
  payload: {
    title: string;
    school?: string;
    grade?: string;
    semester?: string;
    academic_year?: string;
  }
): V3Project {
  const now = new Date().toISOString();
  const projectId = `proj-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const graph = createDefaultWorkflowGraph();

  db.prepare(`
    INSERT INTO v3_projects (
      project_id, title, school, grade, semester, academic_year, status,
      active_workflow_json, config_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?)
  `).run(
    projectId,
    payload.title.trim(),
    payload.school || 'SD NEGERI 1 PUJIHARJO',
    payload.grade || 'V',
    payload.semester || 'Ganjil',
    payload.academic_year || '2026/2027',
    JSON.stringify(graph),
    JSON.stringify({ kkm: 75 }),
    now,
    now
  );

  db.prepare(`
    INSERT OR IGNORE INTO v3_adaptive_configs (
      project_id, enrichment_min, penguatan_min, remedial_max,
      default_question_count, pg_count, mcma_count, kategori_count, partial_scoring_mcma, updated_at
    ) VALUES (?, 85, 70, 69, 50, 20, 15, 15, 1, ?)
  `).run(projectId, now);

  return getProjectV3(db, projectId)!;
}

export function updateProjectV3(
  db: DatabaseSync,
  projectId: string,
  patch: Partial<Pick<V3Project, 'title' | 'status' | 'semester' | 'academic_year' | 'active_workflow_json' | 'config_json'>>
): V3Project | null {
  const existing = getProjectV3(db, projectId);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE v3_projects
    SET title = ?, status = ?, semester = ?, academic_year = ?,
        active_workflow_json = ?, config_json = ?, updated_at = ?
    WHERE project_id = ?
  `).run(
    patch.title ?? existing.title,
    patch.status ?? existing.status,
    patch.semester ?? existing.semester,
    patch.academic_year ?? existing.academic_year,
    patch.active_workflow_json ?? existing.active_workflow_json,
    patch.config_json ?? existing.config_json,
    now,
    projectId
  );
  return getProjectV3(db, projectId);
}

export function duplicateProjectV3(db: DatabaseSync, sourceProjectId: string): V3Project | null {
  const src = getProjectV3(db, sourceProjectId);
  if (!src) return null;
  const now = new Date().toISOString();
  const newId = `proj-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO v3_projects (
      project_id, title, school, grade, semester, academic_year, status,
      active_workflow_json, config_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?)
  `).run(
    newId,
    `${src.title} (Salinan)`,
    src.school,
    src.grade,
    src.semester,
    src.academic_year,
    src.active_workflow_json,
    src.config_json,
    now,
    now
  );

  // Copy indicators & adaptive config
  const inds = listIndicatorsV3(db, sourceProjectId);
  const insInd = db.prepare(`
    INSERT INTO v3_indicators (
      indicator_id, project_id, doc_id, source_document, source_page, subject_id,
      material, indicator_text, tp, cognitive_level, question_type, target_count,
      missing_fields_json, confidence_score, validated, conflict_flag, duplicate_flag, updated_at
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  inds.forEach((ind, i) => {
    insInd.run(
      `ind-${newId}-${i + 1}`,
      newId,
      ind.source_document,
      ind.source_page,
      ind.subject_id,
      ind.material,
      ind.indicator_text,
      ind.tp,
      ind.cognitive_level,
      ind.question_type,
      ind.target_count,
      JSON.stringify(ind.missing_fields),
      ind.confidence_score,
      ind.validated ? 1 : 0,
      ind.conflict_flag ? 1 : 0,
      ind.duplicate_flag ? 1 : 0,
      now
    );
  });

  const cfg = getAdaptiveConfigV3(db, sourceProjectId);
  upsertAdaptiveConfigV3(db, newId, cfg);
  return getProjectV3(db, newId);
}

export function deleteProjectV3(db: DatabaseSync, projectId: string): void {
  if (projectId === DEFAULT_PROJECT_ID) {
    throw new Error('Proyek utama default tidak boleh dihapus.');
  }
  db.prepare(`DELETE FROM v3_projects WHERE project_id = ?`).run(projectId);
}

export function listProjectVersionsV3(db: DatabaseSync, projectId: string): V3ProjectVersion[] {
  return db
    .prepare(`SELECT * FROM v3_project_versions WHERE project_id = ? ORDER BY created_at DESC`)
    .all(projectId) as unknown as V3ProjectVersion[];
}

export function createProjectVersionV3(
  db: DatabaseSync,
  projectId: string,
  label: string,
  summary: string,
  actorName: string
): V3ProjectVersion[] {
  const proj = getProjectV3(db, projectId);
  if (!proj) return [];
  const indicators = listIndicatorsV3(db, projectId);
  const media = listMediaAssetsV3(db, projectId);
  const cfg = getAdaptiveConfigV3(db, projectId);
  const snapshot = {
    project: { title: proj.title, active_workflow_json: proj.active_workflow_json, config_json: proj.config_json },
    indicatorsCount: indicators.length,
    mediaCount: media.length,
    adaptiveConfig: cfg,
  };
  db.prepare(`
    INSERT INTO v3_project_versions (
      version_id, project_id, version_label, summary, snapshot_json, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    `ver-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
    projectId,
    label,
    summary,
    JSON.stringify(snapshot),
    actorName,
    new Date().toISOString()
  );
  return listProjectVersionsV3(db, projectId);
}

export function restoreProjectVersionV3(
  db: DatabaseSync,
  projectId: string,
  versionId: string
): V3Project | null {
  const ver = db
    .prepare(`SELECT * FROM v3_project_versions WHERE version_id = ? AND project_id = ?`)
    .get(versionId, projectId) as V3ProjectVersion | undefined;
  if (!ver) return null;
  try {
    const snap = JSON.parse(ver.snapshot_json) as {
      project?: { title?: string; active_workflow_json?: string; config_json?: string };
      adaptiveConfig?: Partial<V3AdaptiveConfig>;
    };
    if (snap.project) {
      updateProjectV3(db, projectId, snap.project);
    }
    if (snap.adaptiveConfig) {
      upsertAdaptiveConfigV3(db, projectId, snap.adaptiveConfig);
    }
  } catch {
    // fallback ignore invalid legacy snapshot
  }
  return getProjectV3(db, projectId);
}

// --- DOCUMENTS & INDICATORS ---
export function listDocumentsV3(db: DatabaseSync, projectId: string): V3Document[] {
  const rows = db
    .prepare(`SELECT * FROM v3_documents WHERE project_id = ? ORDER BY created_at DESC`)
    .all(projectId) as Array<{
    doc_id: string;
    project_id: string;
    filename: string;
    file_type: string;
    file_size: number;
    extracted_text: string;
    page_count: number;
    processing_status: V3Document['processing_status'];
    analysis_report_json: string | null;
    uploaded_by: string;
    created_at: string;
  }>;
  return rows.map((r) => ({
    doc_id: r.doc_id,
    project_id: r.project_id,
    filename: r.filename,
    file_type: r.file_type,
    file_size: r.file_size,
    extracted_text: r.extracted_text,
    page_count: r.page_count,
    processing_status: r.processing_status,
    analysis_report: r.analysis_report_json
      ? (JSON.parse(r.analysis_report_json) as V3DocumentAnalysisReport)
      : null,
    uploaded_by: r.uploaded_by,
    created_at: r.created_at,
  }));
}

export function saveDocumentV3(db: DatabaseSync, doc: V3Document): V3Document[] {
  db.prepare(`
    INSERT OR REPLACE INTO v3_documents (
      doc_id, project_id, filename, file_type, file_size, extracted_text,
      page_count, processing_status, analysis_report_json, uploaded_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    doc.doc_id,
    doc.project_id,
    doc.filename,
    doc.file_type,
    doc.file_size,
    doc.extracted_text,
    doc.page_count,
    doc.processing_status,
    doc.analysis_report ? JSON.stringify(doc.analysis_report) : null,
    doc.uploaded_by,
    doc.created_at
  );
  return listDocumentsV3(db, doc.project_id);
}

export function deleteDocumentV3(db: DatabaseSync, projectId: string, docId: string): V3Document[] {
  db.prepare(`DELETE FROM v3_documents WHERE doc_id = ? AND project_id = ?`).run(docId, projectId);
  return listDocumentsV3(db, projectId);
}

export function listIndicatorsV3(db: DatabaseSync, projectId: string): V3Indicator[] {
  const rows = db
    .prepare(`SELECT * FROM v3_indicators WHERE project_id = ? ORDER BY subject_id, source_page, indicator_id`)
    .all(projectId) as Array<{
    indicator_id: string;
    project_id: string;
    doc_id: string | null;
    source_document: string;
    source_page: number;
    subject_id: SubjectId;
    material: string;
    indicator_text: string;
    tp: string;
    cognitive_level: V3Indicator['cognitive_level'];
    question_type: V3Indicator['question_type'];
    target_count: number;
    missing_fields_json: string;
    confidence_score: number;
    validated: number;
    conflict_flag: number;
    duplicate_flag: number;
    updated_at: string;
  }>;
  return rows.map((r) => ({
    indicator_id: r.indicator_id,
    project_id: r.project_id,
    doc_id: r.doc_id,
    source_document: r.source_document,
    source_page: r.source_page,
    subject_id: r.subject_id,
    material: r.material,
    indicator_text: r.indicator_text,
    tp: r.tp,
    cognitive_level: r.cognitive_level,
    question_type: r.question_type,
    target_count: r.target_count,
    missing_fields: JSON.parse(r.missing_fields_json || '[]') as string[],
    confidence_score: r.confidence_score,
    validated: Boolean(r.validated),
    conflict_flag: Boolean(r.conflict_flag),
    duplicate_flag: Boolean(r.duplicate_flag),
    updated_at: r.updated_at,
  }));
}

export function upsertIndicatorV3(db: DatabaseSync, ind: V3Indicator): V3Indicator[] {
  db.prepare(`
    INSERT OR REPLACE INTO v3_indicators (
      indicator_id, project_id, doc_id, source_document, source_page, subject_id,
      material, indicator_text, tp, cognitive_level, question_type, target_count,
      missing_fields_json, confidence_score, validated, conflict_flag, duplicate_flag, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    ind.indicator_id,
    ind.project_id,
    ind.doc_id,
    ind.source_document,
    ind.source_page,
    ind.subject_id,
    ind.material,
    ind.indicator_text,
    ind.tp,
    ind.cognitive_level,
    ind.question_type,
    ind.target_count,
    JSON.stringify(ind.missing_fields),
    ind.confidence_score,
    ind.validated ? 1 : 0,
    ind.conflict_flag ? 1 : 0,
    ind.duplicate_flag ? 1 : 0,
    ind.updated_at
  );
  return listIndicatorsV3(db, ind.project_id);
}

export function deleteIndicatorV3(db: DatabaseSync, projectId: string, indicatorId: string): V3Indicator[] {
  db.prepare(`DELETE FROM v3_indicators WHERE indicator_id = ? AND project_id = ?`).run(
    indicatorId,
    projectId
  );
  return listIndicatorsV3(db, projectId);
}

// --- MEDIA ASSETS ---
export function listMediaAssetsV3(db: DatabaseSync, projectId: string): V3MediaAsset[] {
  const rows = db
    .prepare(`SELECT * FROM v3_media_assets WHERE project_id = ? ORDER BY subject_id, updated_at DESC`)
    .all(projectId) as Array<{
    media_id: string;
    project_id: string;
    module_id: string;
    subject_id: SubjectId;
    media_type: V3MediaAsset['media_type'];
    title: string;
    description: string;
    prompt: string;
    target_competency: string;
    duration_seconds: number;
    video_script: string;
    storyboard_json: string;
    url_or_data: string | null;
    status: V3MediaAsset['status'];
    validated: number;
    updated_at: string;
  }>;
  return rows.map((r) => ({
    media_id: r.media_id,
    project_id: r.project_id,
    module_id: r.module_id,
    subject_id: r.subject_id,
    media_type: r.media_type,
    title: r.title,
    description: r.description,
    prompt: r.prompt,
    target_competency: r.target_competency,
    duration_seconds: r.duration_seconds,
    video_script: r.video_script,
    storyboard: JSON.parse(r.storyboard_json || '[]'),
    url_or_data: r.url_or_data,
    status: r.status,
    validated: Boolean(r.validated),
    updated_at: r.updated_at,
  }));
}

export function upsertMediaAssetV3(db: DatabaseSync, asset: V3MediaAsset): V3MediaAsset[] {
  db.prepare(`
    INSERT OR REPLACE INTO v3_media_assets (
      media_id, project_id, module_id, subject_id, media_type, title, description,
      prompt, target_competency, duration_seconds, video_script, storyboard_json,
      url_or_data, status, validated, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    asset.media_id,
    asset.project_id,
    asset.module_id,
    asset.subject_id,
    asset.media_type,
    asset.title,
    asset.description,
    asset.prompt,
    asset.target_competency,
    asset.duration_seconds,
    asset.video_script,
    JSON.stringify(asset.storyboard),
    asset.url_or_data,
    asset.status,
    asset.validated ? 1 : 0,
    asset.updated_at
  );
  return listMediaAssetsV3(db, asset.project_id);
}

export function deleteMediaAssetV3(db: DatabaseSync, projectId: string, mediaId: string): V3MediaAsset[] {
  db.prepare(`DELETE FROM v3_media_assets WHERE media_id = ? AND project_id = ?`).run(mediaId, projectId);
  return listMediaAssetsV3(db, projectId);
}

// --- QUESTION VALIDATIONS ---
export function listQuestionValidationsV3(
  db: DatabaseSync,
  projectId: string,
  subjectId?: SubjectId
): V3QuestionValidation[] {
  const rows = (subjectId
    ? db
        .prepare(`SELECT * FROM v3_question_validations WHERE project_id = ? AND subject_id = ?`)
        .all(projectId, subjectId)
    : db.prepare(`SELECT * FROM v3_question_validations WHERE project_id = ?`).all(projectId)) as Array<{
    question_id: string;
    project_id: string;
    subject_id: SubjectId;
    status: V3QuestionValidation['status'];
    score_percent: number;
    checks_json: string;
    issues_json: string;
    reviewer_notes: string;
    updated_at: string;
  }>;

  return rows.map((r) => ({
    question_id: r.question_id,
    project_id: r.project_id,
    subject_id: r.subject_id,
    status: r.status,
    score_percent: r.score_percent,
    checks: JSON.parse(r.checks_json),
    issues: JSON.parse(r.issues_json || '[]'),
    reviewer_notes: r.reviewer_notes,
    updated_at: r.updated_at,
  }));
}

export function upsertQuestionValidationV3(db: DatabaseSync, val: V3QuestionValidation): void {
  db.prepare(`
    INSERT OR REPLACE INTO v3_question_validations (
      question_id, project_id, subject_id, status, score_percent,
      checks_json, issues_json, reviewer_notes, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    val.question_id,
    val.project_id,
    val.subject_id,
    val.status,
    val.score_percent,
    JSON.stringify(val.checks),
    JSON.stringify(val.issues),
    val.reviewer_notes,
    val.updated_at
  );
}

// --- WORKFLOW & ORCHESTRATOR RUNS ---
export function listWorkflowRunsV3(db: DatabaseSync, projectId: string): V3WorkflowRun[] {
  const rows = db
    .prepare(`SELECT * FROM v3_workflow_runs WHERE project_id = ? ORDER BY updated_at DESC LIMIT 20`)
    .all(projectId) as Array<{
    run_id: string;
    project_id: string;
    status: V3WorkflowRun['status'];
    current_stage: string;
    batch_progress_json: string | null;
    logs_json: string;
    created_at: string;
    updated_at: string;
  }>;
  return rows.map((r) => ({
    run_id: r.run_id,
    project_id: r.project_id,
    status: r.status,
    current_stage: r.current_stage,
    batch_progress: r.batch_progress_json ? JSON.parse(r.batch_progress_json) : null,
    logs: JSON.parse(r.logs_json || '[]'),
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));
}

export function upsertWorkflowRunV3(db: DatabaseSync, run: V3WorkflowRun): V3WorkflowRun[] {
  db.prepare(`
    INSERT OR REPLACE INTO v3_workflow_runs (
      run_id, project_id, status, current_stage, batch_progress_json, logs_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    run.run_id,
    run.project_id,
    run.status,
    run.current_stage,
    run.batch_progress ? JSON.stringify(run.batch_progress) : null,
    JSON.stringify(run.logs),
    run.created_at,
    run.updated_at
  );
  return listWorkflowRunsV3(db, run.project_id);
}

// --- ADAPTIVE CONFIG ---
export function getAdaptiveConfigV3(db: DatabaseSync, projectId: string): V3AdaptiveConfig {
  const row = db
    .prepare(`SELECT * FROM v3_adaptive_configs WHERE project_id = ?`)
    .get(projectId) as
    | (Omit<V3AdaptiveConfig, 'partial_scoring_mcma'> & { partial_scoring_mcma: number })
    | undefined;
  if (!row) {
    return {
      project_id: projectId,
      ...DEFAULT_ADAPTIVE_CONFIG,
      updated_at: new Date().toISOString(),
    };
  }
  return {
    ...row,
    partial_scoring_mcma: Boolean(row.partial_scoring_mcma),
  };
}

export function upsertAdaptiveConfigV3(
  db: DatabaseSync,
  projectId: string,
  patch: Partial<V3AdaptiveConfig>
): V3AdaptiveConfig {
  const cur = getAdaptiveConfigV3(db, projectId);
  const next: V3AdaptiveConfig = {
    ...cur,
    ...patch,
    project_id: projectId,
    updated_at: new Date().toISOString(),
  };
  db.prepare(`
    INSERT OR REPLACE INTO v3_adaptive_configs (
      project_id, enrichment_min, penguatan_min, remedial_max,
      default_question_count, pg_count, mcma_count, kategori_count, partial_scoring_mcma, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    next.project_id,
    next.enrichment_min,
    next.penguatan_min,
    next.remedial_max,
    next.default_question_count,
    next.pg_count,
    next.mcma_count,
    next.kategori_count,
    next.partial_scoring_mcma ? 1 : 0,
    next.updated_at
  );
  return next;
}

// --- SERVER-SECURED ASSESSMENT SESSIONS ---
export function createOrResumeAssessmentSessionV3(
  db: DatabaseSync,
  params: {
    projectId: string;
    studentId: string;
    subjectId: SubjectId;
    questionIds: string[];
    isRemedial: boolean;
  }
) {
  const existing = db
    .prepare(
      `SELECT * FROM v3_assessment_sessions
       WHERE student_id = ? AND subject_id = ? AND is_remedial = ? AND submitted_at IS NULL
       ORDER BY started_at DESC LIMIT 1`
    )
    .get(params.studentId, params.subjectId, params.isRemedial ? 1 : 0) as
    | {
        session_id: string;
        question_ids_json: string;
        answers_json: string;
        started_at: string;
      }
    | undefined;

  if (existing) {
    return {
      session_id: existing.session_id,
      question_ids: JSON.parse(existing.question_ids_json) as string[],
      answers: JSON.parse(existing.answers_json) as Record<string, StudentAnswerValue>,
      started_at: existing.started_at,
      resumed: true,
    };
  }

  const now = new Date().toISOString();
  const sessionId = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  db.prepare(`
    INSERT INTO v3_assessment_sessions (
      session_id, project_id, student_id, subject_id, question_ids_json,
      answers_json, is_remedial, started_at, updated_at, submitted_at
    ) VALUES (?, ?, ?, ?, ?, '{}', ?, ?, ?, NULL)
  `).run(
    sessionId,
    params.projectId,
    params.studentId,
    params.subjectId,
    JSON.stringify(params.questionIds),
    params.isRemedial ? 1 : 0,
    now,
    now
  );

  return {
    session_id: sessionId,
    question_ids: params.questionIds,
    answers: {} as Record<string, StudentAnswerValue>,
    started_at: now,
    resumed: false,
  };
}

export function autosaveAssessmentSessionV3(
  db: DatabaseSync,
  sessionId: string,
  answers: Record<string, StudentAnswerValue>
): boolean {
  const res = db
    .prepare(
      `UPDATE v3_assessment_sessions SET answers_json = ?, updated_at = ? WHERE session_id = ? AND submitted_at IS NULL`
    )
    .run(JSON.stringify(answers), new Date().toISOString(), sessionId);
  return res.changes > 0;
}

export function getAssessmentSessionV3(db: DatabaseSync, sessionId: string) {
  return db
    .prepare(`SELECT * FROM v3_assessment_sessions WHERE session_id = ?`)
    .get(sessionId) as
    | {
        session_id: string;
        project_id: string;
        student_id: string;
        subject_id: SubjectId;
        question_ids_json: string;
        answers_json: string;
        is_remedial: number;
        started_at: string;
        updated_at: string;
        submitted_at: string | null;
      }
    | undefined;
}

export function markAssessmentSubmittedV3(
  db: DatabaseSync,
  sessionId: string,
  answers: Record<string, StudentAnswerValue>
): void {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE v3_assessment_sessions SET answers_json = ?, updated_at = ?, submitted_at = ? WHERE session_id = ?`
  ).run(JSON.stringify(answers), now, now, sessionId);
}

export function getProjectWorkflowGraphV3(db: DatabaseSync, projectId: string): V3WorkflowGraph {
  const proj = getProjectV3(db, projectId);
  if (!proj) return createDefaultWorkflowGraph();
  try {
    return JSON.parse(proj.active_workflow_json) as V3WorkflowGraph;
  } catch {
    return createDefaultWorkflowGraph();
  }
}

export function appendCustomQuestionToDbV3(db: DatabaseSync, q: Question): void {
  db.prepare(`INSERT OR REPLACE INTO custom_questions (id, subject_id, data_json) VALUES (?, ?, ?)`).run(
    q.id,
    q.subjectId,
    JSON.stringify(q)
  );
}

void SUBJECT_MAP;
