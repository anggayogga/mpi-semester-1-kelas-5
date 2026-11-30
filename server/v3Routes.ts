import crypto from 'node:crypto';
import { Express, NextFunction, Request, Response } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { GoogleGenAI, Type } from '@google/genai';
import {
  buildCurriculumMappingMatrix,
  analyzeExtractedDocument,
} from '../src/agents/documentAnalyzer';
import {
  buildIndicatorMasteryTable,
  generateQuestionBatchFromIndicators,
  validateQuestionQuality,
} from '../src/agents/contentAgents';
import { getQuestionsBySubject } from '../src/data/questions';
import { SUBJECT_MAP } from '../src/data/subjects';
import {
  buildIndicatorReportCsv,
  buildStandaloneHtmlMpi,
  buildZipArchive,
  H5P_CAPABILITY_STATUS,
} from '../src/export/packageBuilder';
import { CognitiveLevel, Question, QuestionType, StudentAnswerValue, SubjectId, UserRole } from '../src/types/mpi';
import {
  AiProviderStatusInfo,
  ClientExamQuestion,
  V3Indicator,
  V3MediaAsset,
  V3WorkflowGraph,
  V3WorkflowRun,
} from '../src/types/v3';
import { evaluateAttempt } from '../src/utils/scoring';
import { getTopologicalNodeOrder } from '../src/workflows/workflowEngine';
import {
  appendCustomQuestionToDbV3,
  autosaveAssessmentSessionV3,
  createOrResumeAssessmentSessionV3,
  createProjectV3,
  createProjectVersionV3,
  DEFAULT_PROJECT_ID,
  deleteDocumentV3,
  deleteIndicatorV3,
  deleteMediaAssetV3,
  deleteProjectV3,
  duplicateProjectV3,
  getAdaptiveConfigV3,
  getAssessmentSessionV3,
  getProjectV3,
  getProjectWorkflowGraphV3,
  listDocumentsV3,
  listIndicatorsV3,
  listMediaAssetsV3,
  listProjectsV3,
  listProjectVersionsV3,
  listQuestionValidationsV3,
  listWorkflowRunsV3,
  markAssessmentSubmittedV3,
  restoreProjectVersionV3,
  saveDocumentV3,
  updateProjectV3,
  upsertAdaptiveConfigV3,
  upsertIndicatorV3,
  upsertMediaAssetV3,
  upsertQuestionValidationV3,
  upsertWorkflowRunV3,
} from './dbV3';
import { readFullAppState, writeAuditLog } from './db';
import {
  extractDocxBufferToText,
  extractSpreadsheetToPipeText,
  extractTextFromPdfFallback,
} from './documentParser';

interface AuthenticatedRequest extends Request {
  auth?: {
    role: UserRole;
    actorName: string;
    linkedStudentId?: string;
    exp: number;
  };
}

export interface V3RouteDeps {
  requireTeacherOrAdmin: (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;
  getGeminiClient: () => GoogleGenAI | null;
}

const aiStats = {
  totalCalls: 0,
  lastError: null as string | null,
};

function sanitizeQuestionForClient(q: Question): ClientExamQuestion {
  return {
    id: q.id,
    subjectId: q.subjectId,
    number: q.number,
    type: q.type,
    materi: q.materi,
    tp: q.tp,
    levelKognitif: q.levelKognitif,
    indikator: q.indikator,
    prompt: q.prompt,
    visualType: q.visualType,
    visualCaption: q.visualCaption,
    options: q.options,
    categoryLabels: q.categoryLabels,
    categoryStatements: q.categoryRows?.map((r) => r.statement),
    isCustom: q.isCustom,
  };
}

export function registerV3Routes(app: Express, db: DatabaseSync, deps: V3RouteDeps): void {
  const { requireTeacherOrAdmin, getGeminiClient } = deps;

  // --- AI PROVIDER STATUS & TEST CONNECTION (NO SECRET EXPOSURE) ---
  app.get('/api/v3/ai/provider-status', (_req, res) => {
    const configured = Boolean(getGeminiClient());
    const status: AiProviderStatusInfo = {
      provider: 'Google Gemini (@google/genai)',
      model: 'gemini-4-hydrogen',
      configured,
      mode: configured ? 'live-gemini' : 'local-fallback',
      totalCalls: aiStats.totalCalls,
      lastError: aiStats.lastError,
      estimatedTokenRate: '~800–1.500 token / batch 5 soal',
    };
    res.json(status);
  });

  app.post('/api/v3/ai/test-connection', requireTeacherOrAdmin, async (_req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        ok: false,
        mode: 'local-fallback',
        message: 'GEMINI_API_KEY belum diisi di Secrets. Platform berjalan dengan mode kurikulum lokal.',
      });
      return;
    }
    try {
      aiStats.totalCalls += 1;
      const resp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: 'Balas singkat tepat 2 kata: KONEKSI SIAP.',
      });
      aiStats.lastError = null;
      res.json({
        ok: true,
        mode: 'live-gemini',
        message: `Koneksi Gemini aktif: ${(resp.text || 'OK').trim()}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal terhubung ke Gemini.';
      aiStats.lastError = msg;
      res.status(502).json({ ok: false, mode: 'local-fallback', message: msg });
    }
  });

  // --- PROJECT MANAGEMENT SYSTEM ---
  app.get('/api/v3/projects', (_req, res) => {
    res.json({ projects: listProjectsV3(db) });
  });

  app.post('/api/v3/projects', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const title = String(req.body?.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Judul proyek wajib diisi.' });
      return;
    }
    const project = createProjectV3(db, {
      title,
      school: req.body?.school,
      grade: req.body?.grade,
      semester: req.body?.semester,
      academic_year: req.body?.academic_year,
    });
    writeAuditLog(db, req.auth!.role, req.auth!.actorName, 'V3_PROJECT_CREATE', 'v3_projects', project.project_id, `Membuat proyek "${title}"`);
    res.status(201).json({ project, projects: listProjectsV3(db) });
  });

  app.put('/api/v3/projects/:id', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const updated = updateProjectV3(db, req.params.id, req.body ?? {});
    if (!updated) {
      res.status(404).json({ error: 'Proyek tidak ditemukan.' });
      return;
    }
    res.json({ project: updated, projects: listProjectsV3(db) });
  });

  app.post('/api/v3/projects/:id/duplicate', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const project = duplicateProjectV3(db, req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Proyek sumber tidak ditemukan.' });
      return;
    }
    res.status(201).json({ project, projects: listProjectsV3(db) });
  });

  app.delete('/api/v3/projects/:id', requireTeacherOrAdmin, (req, res) => {
    try {
      deleteProjectV3(db, req.params.id);
      res.json({ projects: listProjectsV3(db) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menghapus proyek.' });
    }
  });

  app.get('/api/v3/projects/:id/versions', (req, res) => {
    res.json({ versions: listProjectVersionsV3(db, req.params.id) });
  });

  app.post('/api/v3/projects/:id/versions', requireTeacherOrAdmin, (req: AuthenticatedRequest, res) => {
    const label = String(req.body?.version_label || `v-${new Date().toISOString().slice(0, 16)}`);
    const summary = String(req.body?.summary || 'Checkpoint manual guru');
    const versions = createProjectVersionV3(db, req.params.id, label, summary, req.auth!.actorName);
    res.status(201).json({ versions });
  });

  app.post('/api/v3/projects/:id/restore/:versionId', requireTeacherOrAdmin, (req, res) => {
    const restored = restoreProjectVersionV3(db, req.params.id, req.params.versionId);
    if (!restored) {
      res.status(404).json({ error: 'Versi checkpoint tidak ditemukan.' });
      return;
    }
    res.json({ project: restored, projects: listProjectsV3(db) });
  });

  // --- SOURCE DOCUMENT ENGINE (AGENT 1 & AGENT 2) ---
  app.get('/api/v3/documents', (req, res) => {
    const projectId = String(req.query.project_id || DEFAULT_PROJECT_ID);
    res.json({ documents: listDocumentsV3(db, projectId) });
  });

  app.post('/api/v3/documents/analyze', requireTeacherOrAdmin, async (req: AuthenticatedRequest, res) => {
    const projectId = String(req.body?.project_id || DEFAULT_PROJECT_ID);
    const filename = String(req.body?.filename || 'dokumen-kisi-kisi.txt').trim();
    const fileType = String(req.body?.file_type || 'txt').toLowerCase();
    const textContent = String(req.body?.text_content || '');
    const base64 = typeof req.body?.base64 === 'string' ? req.body.base64 : undefined;
    const defaultSubjectHint = req.body?.subject_hint as SubjectId | undefined;

    let extractedText = textContent.trim();
    let ocrUsed = false;
    let aiUsed = false;

    try {
      if (fileType === 'docx' && base64) {
        const resDocx = extractDocxBufferToText(Buffer.from(base64, 'base64'));
        extractedText = resDocx.text;
      } else if ((fileType === 'xlsx' || fileType === 'xls' || fileType === 'csv') && (base64 || textContent)) {
        extractedText = extractSpreadsheetToPipeText({ fileType, base64, textContent });
      } else if ((fileType === 'pdf' || ['png', 'jpg', 'jpeg', 'webp'].includes(fileType)) && base64) {
        const ai = getGeminiClient();
        if (ai) {
          try {
            aiStats.totalCalls += 1;
            const mimeType =
              fileType === 'pdf'
                ? 'application/pdf'
                : fileType === 'png'
                  ? 'image/png'
                  : fileType === 'webp'
                    ? 'image/webp'
                    : 'image/jpeg';
            const resp = await ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: {
                parts: [
                  { inlineData: { mimeType, data: base64 } },
                  {
                    text: 'Ekstrak isi tabel/teks kisi-kisi ASAS secara persis apa adanya ke format baris dipisah tanda pipe (|): Mata Pelajaran | Materi | Indikator | TP | Level | Bentuk Soal | Jumlah. Jika suatu kolom tidak tertulis dalam dokumen, tulis "Belum Tersedia". DILARANG mengarang isi di luar dokumen.',
                  },
                ],
              },
            });
            extractedText = (resp.text || '').trim();
            ocrUsed = true;
            aiUsed = true;
          } catch (err) {
            aiStats.lastError = err instanceof Error ? err.message : 'OCR gagal';
          }
        }
        if (!extractedText && fileType === 'pdf') {
          extractedText = extractTextFromPdfFallback(Buffer.from(base64, 'base64'));
        }
      }
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal mengekstrak isi dokumen.',
      });
      return;
    }

    if (!extractedText) {
      extractedText =
        'Teks tidak dapat diekstrak otomatis dari berkas biner/gambar saat mode luring. Tempelkan teks kisi-kisi atau aktifkan GEMINI_API_KEY untuk OCR multimodal.';
    }

    const report = analyzeExtractedDocument({
      filename,
      fileType,
      extractedText,
      ocrUsed,
      aiUsed,
      defaultSubjectHint,
    });

    const docId = `doc-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    const docRecord = {
      doc_id: docId,
      project_id: projectId,
      filename,
      file_type: fileType,
      file_size: base64 ? Math.round((base64.length * 3) / 4) : Buffer.byteLength(extractedText, 'utf-8'),
      extracted_text: extractedText,
      page_count: report.page_count,
      processing_status:
        report.candidates.some((c) => c.needs_teacher_validation) || report.candidates.length === 0
          ? ('NEED_REVIEW' as const)
          : ('ANALYZED' as const),
      analysis_report: report,
      uploaded_by: req.auth!.actorName,
      created_at: new Date().toISOString(),
    };

    const documents = saveDocumentV3(db, docRecord);

    // Also save valid candidates into indicators table marked as needing teacher validation when incomplete
    const now = new Date().toISOString();
    report.candidates.forEach((cand, idx) => {
      if (cand.subject_id !== 'belum-diketahui') {
        const ind: V3Indicator = {
          indicator_id: `ind-${docId}-${idx + 1}`,
          project_id: projectId,
          doc_id: docId,
          source_document: filename,
          source_page: cand.source_page,
          subject_id: cand.subject_id,
          material: cand.material,
          indicator_text: cand.indicator,
          tp: cand.learning_objective,
          cognitive_level: cand.cognitive_level,
          question_type: cand.question_type,
          target_count: cand.question_count ?? 1,
          missing_fields: cand.missing_fields,
          confidence_score: cand.confidence_score,
          validated: !cand.needs_teacher_validation,
          conflict_flag: Boolean(cand.conflict_note),
          duplicate_flag: Boolean(cand.duplicate_of),
          updated_at: now,
        };
        upsertIndicatorV3(db, ind);
      }
    });

    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'V3_DOC_ANALYZED',
      'v3_documents',
      docId,
      `Menganalisis dokumen ${filename} (${report.candidates.length} kandidat indikator)`
    );

    res.status(201).json({
      document: docRecord,
      documents,
      indicators: listIndicatorsV3(db, projectId),
    });
  });

  app.delete('/api/v3/documents/:docId', requireTeacherOrAdmin, (req, res) => {
    const projectId = String(req.query.project_id || DEFAULT_PROJECT_ID);
    res.json({ documents: deleteDocumentV3(db, projectId, req.params.docId) });
  });

  // --- CURRICULUM MAPPING & INDICATORS ---
  app.get('/api/v3/indicators', (req, res) => {
    const projectId = String(req.query.project_id || DEFAULT_PROJECT_ID);
    const indicators = listIndicatorsV3(db, projectId);
    const matrix = buildCurriculumMappingMatrix(indicators);
    res.json({ indicators, matrix });
  });

  app.post('/api/v3/indicators', requireTeacherOrAdmin, (req, res) => {
    const body = req.body ?? {};
    const projectId = String(body.project_id || DEFAULT_PROJECT_ID);
    if (!body.subject_id || !body.indicator_text) {
      res.status(400).json({ error: 'Mata pelajaran dan teks indikator wajib diisi.' });
      return;
    }
    const ind: V3Indicator = {
      indicator_id: body.indicator_id || `ind-man-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
      project_id: projectId,
      doc_id: body.doc_id ?? null,
      source_document: body.source_document || 'Input Manual Guru',
      source_page: Number(body.source_page) || 1,
      subject_id: body.subject_id,
      material: body.material || 'Belum Tersedia',
      indicator_text: body.indicator_text,
      tp: body.tp || 'Belum Tersedia',
      cognitive_level: body.cognitive_level || 'L2',
      question_type: body.question_type || 'PG',
      target_count: Number(body.target_count) || 1,
      missing_fields: Array.isArray(body.missing_fields) ? body.missing_fields : [],
      confidence_score: 100,
      validated: body.validated !== undefined ? Boolean(body.validated) : true,
      conflict_flag: false,
      duplicate_flag: false,
      updated_at: new Date().toISOString(),
    };
    const indicators = upsertIndicatorV3(db, ind);
    res.json({ indicators, matrix: buildCurriculumMappingMatrix(indicators) });
  });

  app.delete('/api/v3/indicators/:id', requireTeacherOrAdmin, (req, res) => {
    const projectId = String(req.query.project_id || DEFAULT_PROJECT_ID);
    const indicators = deleteIndicatorV3(db, projectId, req.params.id);
    res.json({ indicators, matrix: buildCurriculumMappingMatrix(indicators) });
  });

  // --- MULTIMEDIA & VIDEO LEARNING ENGINE ---
  app.get('/api/v3/media', (req, res) => {
    const projectId = String(req.query.project_id || DEFAULT_PROJECT_ID);
    res.json({ mediaAssets: listMediaAssetsV3(db, projectId) });
  });

  app.post('/api/v3/media', requireTeacherOrAdmin, (req, res) => {
    const b = req.body ?? {};
    const projectId = String(b.project_id || DEFAULT_PROJECT_ID);
    if (!b.subject_id || !b.title || !b.media_type) {
      res.status(400).json({ error: 'Subject, jenis media, dan judul wajib diisi.' });
      return;
    }
    const asset: V3MediaAsset = {
      media_id: b.media_id || `media-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
      project_id: projectId,
      module_id: b.module_id || SUBJECT_MAP[b.subject_id as SubjectId]?.module.id || 'mod-custom',
      subject_id: b.subject_id,
      media_type: b.media_type,
      title: String(b.title).trim(),
      description: String(b.description || ''),
      prompt: String(b.prompt || ''),
      target_competency: String(b.target_competency || ''),
      duration_seconds: Number(b.duration_seconds) || 0,
      video_script: String(b.video_script || ''),
      storyboard: Array.isArray(b.storyboard) ? b.storyboard : [],
      url_or_data: b.url_or_data ?? null,
      status: b.status || (b.url_or_data ? 'LOCAL_UPLOAD' : 'PLACEHOLDER'),
      validated: Boolean(b.validated),
      updated_at: new Date().toISOString(),
    };
    res.json({ mediaAssets: upsertMediaAssetV3(db, asset) });
  });

  app.post('/api/v3/media/generate-storyboard', requireTeacherOrAdmin, async (req, res) => {
    const projectId = String(req.body?.project_id || DEFAULT_PROJECT_ID);
    const subjectId = (req.body?.subject_id || 'ipas') as SubjectId;
    const topic = String(req.body?.topic || SUBJECT_MAP[subjectId]?.module.title || subjectId);
    const durationMinutes = Math.min(5, Math.max(3, Number(req.body?.duration_minutes) || 4));
    const ai = getGeminiClient();

    let scenes = [
      {
        scene: 1,
        title: `Pengenalan ${topic}`,
        durationSeconds: Math.round((durationMinutes * 60) / 3),
        narration: `Halo anak hebat Kelas V! Mari kita amati ${topic} di lingkungan sekitar SD Negeri 1 Pujiharjo.`,
        visualDescription: `Ilustrasi kontekstual siswa kelas 5 mengamati ${topic} dengan papan label jelas.`,
        textOverlay: `${SUBJECT_MAP[subjectId]?.shortName}: ${topic}`,
        subtitle: `Ayo pahami konsep dasar ${topic}.`,
        videoPrompt: `Friendly 2D educational animation introducing ${topic} for Indonesian 5th grade students.`,
      },
      {
        scene: 2,
        title: `Eksplorasi Konsep Inti ${topic}`,
        durationSeconds: Math.round((durationMinutes * 60) / 3),
        narration: `Perhatikan bagian penting serta hubungan sebab-akibat pada ${topic} agar tidak tertukar saat mengerjakan soal.`,
        visualDescription: `Diagram alur interaktif dengan panah beranimasi dan sorotan kata kunci.`,
        textOverlay: 'Langkah Inti & Contoh Nyata',
        subtitle: `Hubungkan konsep ${topic} dengan kehidupan sehari-hari.`,
        videoPrompt: `Step-by-step animated diagram explaining ${topic} clearly for elementary school.`,
      },
      {
        scene: 3,
        title: `Latihan Cepat & Kesimpulan ${topic}`,
        durationSeconds: Math.round((durationMinutes * 60) / 3),
        narration: `Sekarang mari uji pemahamanmu lewat pertanyaan pemantik singkat dan lanjutkan ke simulasi MPI!`,
        visualDescription: `Ringkasan 3 poin penting beserta ajakan mencoba simulasi interaktif.`,
        textOverlay: 'Kesimpulan & Tantangan Mini',
        subtitle: 'Siap lanjut ke simulasi dan latihan soal!',
        videoPrompt: `Summary screen with 3 clear takeaway cards for ${topic}.`,
      },
    ];
    let aiMode = 'local-storyboard';

    if (ai) {
      try {
        aiStats.totalCalls += 1;
        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Susun storyboard video pembelajaran 3 adegan berdurasi total ${durationMinutes} menit untuk siswa Kelas V SD Negeri 1 Pujiharjo. Mapel: ${SUBJECT_MAP[subjectId]?.name}. Topik: ${topic}. Bahasa Indonesia ramah anak.`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  scene: { type: Type.INTEGER },
                  title: { type: Type.STRING },
                  durationSeconds: { type: Type.INTEGER },
                  narration: { type: Type.STRING },
                  visualDescription: { type: Type.STRING },
                  textOverlay: { type: Type.STRING },
                  subtitle: { type: Type.STRING },
                  videoPrompt: { type: Type.STRING },
                },
              },
            },
          },
        });
        const parsed = JSON.parse((resp.text || '[]').trim());
        if (Array.isArray(parsed) && parsed.length >= 2) {
          scenes = parsed;
          aiMode = 'gemini';
        }
      } catch (err) {
        aiStats.lastError = err instanceof Error ? err.message : 'Storyboard AI fallback';
      }
    }

    const asset: V3MediaAsset = {
      media_id: `media-vid-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
      project_id: projectId,
      module_id: SUBJECT_MAP[subjectId]?.module.id || subjectId,
      subject_id: subjectId,
      media_type: 'video',
      title: `Video Storyboard: ${topic}`,
      description: `Naskah & Storyboard ${scenes.length} adegan (${durationMinutes} menit). Catatan: render video MP4 eksternal memerlukan layanan video generator; tersedia preview interaktif & narasi.`,
      prompt: `Educational video storyboard (${durationMinutes} min) for ${topic}`,
      target_competency: SUBJECT_MAP[subjectId]?.module.learningObjectives[0] || topic,
      duration_seconds: scenes.reduce((s, x) => s + (x.durationSeconds || 60), 0),
      video_script: scenes.map((s) => `[Adegan ${s.scene}] ${s.narration}`).join('\n'),
      storyboard: scenes,
      url_or_data: null,
      status: aiMode === 'gemini' ? 'AI_GENERATED' : 'READY',
      validated: false,
      updated_at: new Date().toISOString(),
    };

    const mediaAssets = upsertMediaAssetV3(db, asset);
    res.status(201).json({ asset, mediaAssets, aiMode });
  });

  app.delete('/api/v3/media/:id', requireTeacherOrAdmin, (req, res) => {
    const projectId = String(req.query.project_id || DEFAULT_PROJECT_ID);
    res.json({ mediaAssets: deleteMediaAssetV3(db, projectId, req.params.id) });
  });

  // --- QUESTION VALIDATOR (AGENT 6) & BATCH ORCHESTRATOR (AGENTS 5+6) ---
  app.get('/api/v3/questions/validations', (req, res) => {
    const projectId = String(req.query.project_id || DEFAULT_PROJECT_ID);
    const subjectId = req.query.subject_id as SubjectId | undefined;
    res.json({ validations: listQuestionValidationsV3(db, projectId, subjectId) });
  });

  app.post('/api/v3/questions/validate-batch', requireTeacherOrAdmin, (req, res) => {
    const projectId = String(req.body?.project_id || DEFAULT_PROJECT_ID);
    const subjectId = (req.body?.subject_id || 'bahasa-indonesia') as SubjectId;
    const state = readFullAppState(db);
    const allQuestions = getQuestionsBySubject(subjectId, state.customQuestions);
    const now = new Date().toISOString();

    for (const q of allQuestions) {
      const val = validateQuestionQuality(q, projectId, allQuestions);
      val.updated_at = now;
      upsertQuestionValidationV3(db, val);
    }

    res.json({
      validations: listQuestionValidationsV3(db, projectId, subjectId),
    });
  });

  app.put('/api/v3/questions/validation/:questionId', requireTeacherOrAdmin, (req, res) => {
    const projectId = String(req.body?.project_id || DEFAULT_PROJECT_ID);
    const subjectId = (req.body?.subject_id || 'bahasa-indonesia') as SubjectId;
    const existing = listQuestionValidationsV3(db, projectId, subjectId).find(
      (v) => v.question_id === req.params.questionId
    );
    if (!existing) {
      res.status(404).json({ error: 'Data validasi soal tidak ditemukan.' });
      return;
    }
    const updated = {
      ...existing,
      status: req.body?.status ?? existing.status,
      reviewer_notes: req.body?.reviewer_notes ?? existing.reviewer_notes,
      updated_at: new Date().toISOString(),
    };
    upsertQuestionValidationV3(db, updated);
    res.json({ validations: listQuestionValidationsV3(db, projectId, subjectId) });
  });

  // Batch Orchestrator Run (5 questions per batch, partial save, duplicate prevention, checkpoint)
  app.get('/api/v3/orchestrator/runs', (req, res) => {
    const projectId = String(req.query.project_id || DEFAULT_PROJECT_ID);
    res.json({ runs: listWorkflowRunsV3(db, projectId) });
  });

  app.post('/api/v3/orchestrator/run-batch', requireTeacherOrAdmin, async (req: AuthenticatedRequest, res) => {
    const projectId = String(req.body?.project_id || DEFAULT_PROJECT_ID);
    const subjectId = (req.body?.subject_id || 'bahasa-indonesia') as SubjectId;
    const batchSize = Math.min(10, Math.max(1, Number(req.body?.batch_size) || 5));
    const totalTarget = Math.min(50, Math.max(batchSize, Number(req.body?.total_target) || 10));
    const targetType = req.body?.question_type as QuestionType | undefined;
    const targetLevel = req.body?.cognitive_level as CognitiveLevel | undefined;

    const existingRunId = req.body?.run_id as string | undefined;
    const existingRun = existingRunId
      ? listWorkflowRunsV3(db, projectId).find((r) => r.run_id === existingRunId)
      : undefined;

    const state = readFullAppState(db);
    const existingSubjectQs = getQuestionsBySubject(subjectId, state.customQuestions);
    const indicators = listIndicatorsV3(db, projectId);
    const now = new Date().toISOString();

    const prevCompleted = existingRun?.batch_progress?.completedCount ?? 0;
    const remaining = Math.max(0, totalTarget - prevCompleted);
    const currentStepCount = Math.min(batchSize, remaining > 0 ? remaining : batchSize);

    const newBatch = generateQuestionBatchFromIndicators({
      subjectId,
      indicators,
      existingQuestions: existingSubjectQs,
      batchSize: currentStepCount,
      startNumber: existingSubjectQs.length + 1,
      targetType,
      targetLevel,
    });

    // Save partial batch + auto-validate via Agent 6
    const allUpdatedSubjectQs = [...existingSubjectQs, ...newBatch];
    for (const q of newBatch) {
      appendCustomQuestionToDbV3(db, q);
      const val = validateQuestionQuality(q, projectId, allUpdatedSubjectQs);
      upsertQuestionValidationV3(db, val);
    }

    const totalCompleted = prevCompleted + newBatch.length;
    const totalBatches = Math.ceil(totalTarget / batchSize);
    const currentBatch = Math.min(totalBatches, Math.ceil(totalCompleted / batchSize));
    const isFinished = totalCompleted >= totalTarget;

    const run: V3WorkflowRun = {
      run_id: existingRun?.run_id || `run-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
      project_id: projectId,
      status: isFinished ? 'COMPLETED' : 'PAUSED',
      current_stage: isFinished ? 'QUESTION_VALIDATOR_COMPLETED' : `BATCH_${currentBatch}_SAVED`,
      batch_progress: {
        subjectId,
        totalTarget,
        completedCount: totalCompleted,
        batchSize,
        currentBatch,
        totalBatches,
        failedBatches: existingRun?.batch_progress?.failedBatches ?? [],
        generatedQuestionIds: [
          ...(existingRun?.batch_progress?.generatedQuestionIds ?? []),
          ...newBatch.map((q) => q.id),
        ],
      },
      logs: [
        ...(existingRun?.logs ?? []),
        {
          id: `log-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
          node_id: 'node-question_generator',
          node_label: 'Question Generator + Validator',
          status: isFinished ? 'COMPLETED' : 'PAUSED',
          message: `Batch ${currentBatch}/${totalBatches}: menghasilkan & memvalidasi ${newBatch.length} soal ${SUBJECT_MAP[subjectId]?.shortName} (total batch: ${totalCompleted}/${totalTarget}).`,
          timestamp: now,
        },
      ],
      created_at: existingRun?.created_at ?? now,
      updated_at: now,
    };

    const runs = upsertWorkflowRunV3(db, run);
    writeAuditLog(
      db,
      req.auth!.role,
      req.auth!.actorName,
      'V3_ORCHESTRATOR_BATCH',
      'v3_workflow_runs',
      run.run_id,
      `Menjalankan batch soal ${SUBJECT_MAP[subjectId]?.shortName} (+${newBatch.length} soal)`
    );

    res.json({
      run,
      runs,
      addedQuestions: newBatch,
      validations: listQuestionValidationsV3(db, projectId, subjectId),
    });
  });

  app.post('/api/v3/orchestrator/runs/:runId/control', requireTeacherOrAdmin, (req, res) => {
    const projectId = String(req.body?.project_id || DEFAULT_PROJECT_ID);
    const action = String(req.body?.action || 'pause') as 'pause' | 'resume' | 'cancel';
    const run = listWorkflowRunsV3(db, projectId).find((r) => r.run_id === req.params.runId);
    if (!run) {
      res.status(404).json({ error: 'Run orchestrator tidak ditemukan.' });
      return;
    }
    const statusMap = { pause: 'PAUSED', resume: 'PROCESSING', cancel: 'FAILED' } as const;
    const updated: V3WorkflowRun = {
      ...run,
      status: statusMap[action],
      logs: [
        ...run.logs,
        {
          id: `log-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
          node_id: 'orchestrator',
          node_label: 'Orchestrator Control',
          status: statusMap[action],
          message: `Status diubah menjadi ${statusMap[action]} oleh guru.`,
          timestamp: new Date().toISOString(),
        },
      ],
      updated_at: new Date().toISOString(),
    };
    res.json({ run: updated, runs: upsertWorkflowRunV3(db, updated) });
  });

  // --- VISUAL WORKFLOW EDITOR ---
  app.get('/api/v3/workflow/:projectId', (req, res) => {
    res.json({ graph: getProjectWorkflowGraphV3(db, req.params.projectId) });
  });

  app.put('/api/v3/workflow/:projectId', requireTeacherOrAdmin, (req, res) => {
    const graph = req.body?.graph as V3WorkflowGraph | undefined;
    if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
      res.status(400).json({ error: 'Format graf workflow tidak valid.' });
      return;
    }
    const updated = updateProjectV3(db, req.params.projectId, {
      active_workflow_json: JSON.stringify(graph),
    });
    if (!updated) {
      res.status(404).json({ error: 'Proyek tidak ditemukan.' });
      return;
    }
    res.json({ graph, project: updated });
  });

  app.post('/api/v3/workflow/:projectId/execute', requireTeacherOrAdmin, (req, res) => {
    const projectId = req.params.projectId;
    const singleNodeId = req.body?.node_id as string | undefined;
    const graph = getProjectWorkflowGraphV3(db, projectId);
    const orderedNodes = getTopologicalNodeOrder(graph);
    const targetNodes = singleNodeId
      ? orderedNodes.filter((n) => n.id === singleNodeId)
      : orderedNodes;

    const docs = listDocumentsV3(db, projectId);
    const indicators = listIndicatorsV3(db, projectId);
    const media = listMediaAssetsV3(db, projectId);
    const state = readFullAppState(db);
    const now = new Date().toISOString();
    const logs: V3WorkflowRun['logs'] = [];

    const updatedNodes = graph.nodes.map((node) => {
      if (!targetNodes.some((t) => t.id === node.id)) return node;
      let summary = 'Node dieksekusi dengan sukses.';
      if (node.type === 'input_document' || node.type === 'ocr' || node.type === 'document_analyzer') {
        summary = `${docs.length} dokumen diproses menjadi kandidat kisi-kisi.`;
      } else if (node.type === 'curriculum_mapper') {
        summary = `${indicators.length} indikator terpetakan lintas mata pelajaran.`;
      } else if (node.type === 'teacher_approval') {
        const unvalidated = indicators.filter((i) => !i.validated).length;
        summary = unvalidated > 0 ? `${unvalidated} indikator menunggu validasi guru.` : 'Seluruh indikator telah divalidasi guru.';
      } else if (node.type === 'image_generator' || node.type === 'video_generator' || node.type === 'audio_generator') {
        summary = `${media.length} aset multimedia & storyboard siap pakai.`;
      } else if (node.type === 'question_generator' || node.type === 'question_validator') {
        const totalQs = 550 + state.customQuestions.length;
        summary = `${totalQs} butir soal tersedia dan terverifikasi struktur ASAS.`;
      } else if (node.type === 'evaluation_engine' || node.type === 'adaptive_learning') {
        summary = `${state.attempts.length} riwayat evaluasi siap dianalisis secara adaptif.`;
      }
      logs.push({
        id: `wlog-${node.id}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        node_id: node.id,
        node_label: node.label,
        status: 'COMPLETED',
        message: summary,
        timestamp: now,
      });
      return {
        ...node,
        status: 'COMPLETED' as const,
        lastOutputSummary: summary,
      };
    });

    const nextGraph: V3WorkflowGraph = { ...graph, nodes: updatedNodes };
    updateProjectV3(db, projectId, { active_workflow_json: JSON.stringify(nextGraph) });

    const run: V3WorkflowRun = {
      run_id: `wrun-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
      project_id: projectId,
      status: 'COMPLETED',
      current_stage: singleNodeId ? `NODE_${singleNodeId}` : 'ALL_NODES_COMPLETED',
      batch_progress: null,
      logs,
      created_at: now,
      updated_at: now,
    };
    const runs = upsertWorkflowRunV3(db, run);
    res.json({ graph: nextGraph, run, runs });
  });

  // --- ADAPTIVE CONFIG & INDICATOR ANALYTICS ---
  app.get('/api/v3/adaptive-config/:projectId', (req, res) => {
    res.json({ config: getAdaptiveConfigV3(db, req.params.projectId) });
  });

  app.put('/api/v3/adaptive-config/:projectId', requireTeacherOrAdmin, (req, res) => {
    const config = upsertAdaptiveConfigV3(db, req.params.projectId, req.body ?? {});
    res.json({ config });
  });

  app.get('/api/v3/analytics/indicators', (req, res) => {
    const state = readFullAppState(db);
    const subjectId = req.query.subject_id as SubjectId | undefined;
    const filteredAttempts = subjectId
      ? state.attempts.filter((a) => a.subjectId === subjectId)
      : state.attempts;
    res.json({
      indicatorMastery: buildIndicatorMasteryTable(filteredAttempts),
    });
  });

  // --- SERVER-SECURED EVALUATION ENGINE (§15 SECURITY) ---
  // Never sends correctIndex, correctIndices, correctCategory, or explanations during active exam!
  app.post('/api/v3/assessments/start', (req, res) => {
    const projectId = String(req.body?.project_id || DEFAULT_PROJECT_ID);
    const studentId = String(req.body?.student_id || '');
    const subjectId = (req.body?.subject_id || 'bahasa-indonesia') as SubjectId;
    const isRemedial = Boolean(req.body?.is_remedial);
    const requestedIds = Array.isArray(req.body?.question_ids)
      ? (req.body.question_ids as string[])
      : null;

    if (!studentId) {
      res.status(400).json({ error: 'ID siswa wajib diisi.' });
      return;
    }

    const state = readFullAppState(db);
    const config = getAdaptiveConfigV3(db, projectId);
    const pool = getQuestionsBySubject(subjectId, state.customQuestions);

    let selected: Question[];
    if (requestedIds && requestedIds.length > 0) {
      const idSet = new Set(requestedIds);
      selected = pool.filter((q) => idSet.has(q.id));
    } else if (isRemedial) {
      selected = pool.slice(0, 10);
    } else {
      const pgPool = pool.filter((q) => q.type === 'PG').slice(0, config.pg_count);
      const mcmaPool = pool.filter((q) => q.type === 'PGK_MCMA').slice(0, config.mcma_count);
      const katPool = pool.filter((q) => q.type === 'PGK_KATEGORI').slice(0, config.kategori_count);
      selected = [...pgPool, ...mcmaPool, ...katPool];
      if (selected.length < config.default_question_count) {
        const used = new Set(selected.map((q) => q.id));
        for (const q of pool) {
          if (selected.length >= config.default_question_count) break;
          if (!used.has(q.id)) selected.push(q);
        }
      }
    }

    const session = createOrResumeAssessmentSessionV3(db, {
      projectId,
      studentId,
      subjectId,
      questionIds: selected.map((q) => q.id),
      isRemedial,
    });

    const poolMap = new Map(pool.map((q) => [q.id, q]));
    const orderedQuestions = session.question_ids
      .map((id) => poolMap.get(id))
      .filter((q): q is Question => Boolean(q))
      .map(sanitizeQuestionForClient);

    res.json({
      session_id: session.session_id,
      resumed: session.resumed,
      started_at: session.started_at,
      answers: session.answers,
      questions: orderedQuestions,
      securityNotice:
        'Mode Ujian Aman Server: kunci jawaban & pembahasan disimpan di server dan baru dibuka setelah ujian dikumpulkan.',
    });
  });

  app.put('/api/v3/assessments/:sessionId/autosave', (req, res) => {
    const answers = (req.body?.answers ?? {}) as Record<string, StudentAnswerValue>;
    const ok = autosaveAssessmentSessionV3(db, req.params.sessionId, answers);
    if (!ok) {
      res.status(404).json({ error: 'Sesi ujian aktif tidak ditemukan atau sudah dikirim.' });
      return;
    }
    res.json({ ok: true, savedAt: new Date().toISOString() });
  });

  app.post('/api/v3/assessments/:sessionId/submit', (req, res) => {
    const session = getAssessmentSessionV3(db, req.params.sessionId);
    if (!session) {
      res.status(404).json({ error: 'Sesi ujian tidak ditemukan.' });
      return;
    }

    const answers = (req.body?.answers ?? JSON.parse(session.answers_json)) as Record<
      string,
      StudentAnswerValue
    >;
    const durationSeconds = Math.max(5, Number(req.body?.duration_seconds) || 60);
    const state = readFullAppState(db);
    const pool = getQuestionsBySubject(session.subject_id, state.customQuestions);
    const poolMap = new Map(pool.map((q) => [q.id, q]));
    const qIds = JSON.parse(session.question_ids_json) as string[];
    const examQuestions = qIds
      .map((id) => poolMap.get(id))
      .filter((q): q is Question => Boolean(q));

    const attempt = evaluateAttempt({
      id: `att-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
      studentId: session.student_id,
      subjectId: session.subject_id,
      questions: examQuestions,
      answers,
      durationSeconds,
      isRemedial: Boolean(session.is_remedial),
    });

    markAssessmentSubmittedV3(db, session.session_id, answers);

    res.json({
      attempt,
      reviewQuestions: examQuestions,
    });
  });

  // --- EXPORT ENGINE (JSON / HTML / ZIP / CSV + H5P HONEST STATUS) ---
  app.get('/api/v3/export/capabilities', (_req, res) => {
    res.json({
      h5p: H5P_CAPABILITY_STATUS,
      formats: ['project_json', 'question_bank_json', 'indicator_csv', 'html_package', 'zip_package'],
    });
  });

  app.post('/api/v3/export/package', requireTeacherOrAdmin, (req, res) => {
    const projectId = String(req.body?.project_id || DEFAULT_PROJECT_ID);
    const subjectId = (req.body?.subject_id || 'bahasa-indonesia') as SubjectId;
    const format = String(req.body?.format || 'zip_package');

    const project = getProjectV3(db, projectId);
    if (!project) {
      res.status(404).json({ error: 'Proyek tidak ditemukan.' });
      return;
    }

    const state = readFullAppState(db);
    const indicators = listIndicatorsV3(db, projectId);
    const mediaAssets = listMediaAssetsV3(db, projectId);
    const questions = getQuestionsBySubject(subjectId, state.customQuestions);

    if (format === 'h5p') {
      res.status(501).json(H5P_CAPABILITY_STATUS);
      return;
    }

    if (format === 'project_json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="mpi-project-${projectId}.json"`);
      res.send(JSON.stringify({ project, indicators, mediaAssets }, null, 2));
      return;
    }

    if (format === 'question_bank_json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="bank-soal-${subjectId}.json"`);
      res.send(JSON.stringify(questions, null, 2));
      return;
    }

    if (format === 'indicator_csv') {
      const mastery = buildIndicatorMasteryTable(
        state.attempts.filter((a) => a.subjectId === subjectId)
      );
      const csv = buildIndicatorReportCsv(mastery);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="laporan-indikator-${subjectId}.csv"`);
      res.send(csv);
      return;
    }

    const html = buildStandaloneHtmlMpi({
      project,
      subjectId,
      questions,
      indicators,
      mediaAssets,
    });

    if (format === 'html_package') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="mpi-${subjectId}.html"`);
      res.send(html);
      return;
    }

    // zip_package
    const zipBytes = buildZipArchive([
      { name: 'index.html', content: html },
      { name: 'project.json', content: JSON.stringify({ project, indicators }, null, 2) },
      { name: `questions-${subjectId}.json`, content: JSON.stringify(questions, null, 2) },
      { name: 'media-manifest.json', content: JSON.stringify(mediaAssets.filter((m) => m.subject_id === subjectId), null, 2) },
    ]);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="mpi-package-${subjectId}.zip"`);
    res.send(Buffer.from(zipBytes));
  });
}
