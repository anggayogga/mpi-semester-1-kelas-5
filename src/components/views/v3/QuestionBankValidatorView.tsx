import React, { useEffect, useMemo, useState } from 'react';
import { AuthSession, CognitiveLevel, Question, QuestionType, SubjectId } from '../../../types/mpi';
import { V3QuestionValidation, ValidationStatus } from '../../../types/v3';
import { SUBJECTS, SUBJECT_MAP } from '../../../data/subjects';
import { getQuestionsBySubject } from '../../../data/questions';
import {
  fetchQuestionValidationsV3Api,
  runOrchestratorBatchV3Api,
  updateQuestionValidationV3Api,
  validateSubjectBatchV3Api,
} from '../../../services/v3Api';
import { TeacherAuthGate } from '../TeacherAuthGate';
import { CheckCircle2, Play, RefreshCw, ShieldAlert } from 'lucide-react';

interface QuestionBankValidatorViewProps {
  projectId: string;
  customQuestions: Question[];
  session: AuthSession | null;
  onAuthenticated: (s: AuthSession) => void;
  onQuestionsAdded?: () => Promise<void>;
}

export const QuestionBankValidatorView: React.FC<QuestionBankValidatorViewProps> = ({
  projectId,
  customQuestions,
  session,
  onAuthenticated,
  onQuestionsAdded,
}) => {
  const isTeacher = session?.role === 'teacher' || session?.role === 'admin';
  const [subjectId, setSubjectId] = useState<SubjectId>('bahasa-indonesia');
  const [validations, setValidations] = useState<V3QuestionValidation[]>([]);
  const [statusFilter, setStatusFilter] = useState<ValidationStatus | 'ALL'>('ALL');
  const [batchSize, setBatchSize] = useState(5);
  const [batchType, setBatchType] = useState<QuestionType | 'ALL'>('ALL');
  const [batchLevel, setBatchLevel] = useState<CognitiveLevel | 'ALL'>('ALL');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');

  const reloadValidations = async () => {
    const list = await fetchQuestionValidationsV3Api(projectId, subjectId);
    setValidations(list);
  };

  useEffect(() => {
    reloadValidations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, subjectId]);

  const subjectQuestions = useMemo(
    () => getQuestionsBySubject(subjectId, customQuestions),
    [subjectId, customQuestions]
  );

  const valMap = useMemo(
    () => new Map(validations.map((v) => [v.question_id, v])),
    [validations]
  );

  const stats = useMemo(() => {
    let valid = 0;
    let needReview = 0;
    let rejected = 0;
    for (const v of validations) {
      if (v.status === 'VALID') valid++;
      else if (v.status === 'NEED_REVIEW') needReview++;
      else rejected++;
    }
    return { valid, needReview, rejected };
  }, [validations]);

  if (!isTeacher) {
    return <TeacherAuthGate session={session} onAuthenticated={onAuthenticated} />;
  }

  const handleValidateAll = async () => {
    setLoading(true);
    setNotice('');
    const res = await validateSubjectBatchV3Api(projectId, subjectId, session?.token ?? null);
    setLoading(false);
    if (res.validations) {
      setValidations(res.validations);
      setNotice(`Seluruh ${res.validations.length} soal ${SUBJECT_MAP[subjectId].shortName} diaudit Agent 6 (12 kriteria kualitas).`);
    }
  };

  const handleGenerateBatch = async () => {
    setLoading(true);
    setNotice('');
    const res = await runOrchestratorBatchV3Api(
      {
        project_id: projectId,
        subject_id: subjectId,
        batch_size: batchSize,
        total_target: batchSize,
        question_type: batchType === 'ALL' ? undefined : batchType,
        cognitive_level: batchLevel === 'ALL' ? undefined : batchLevel,
      },
      session?.token ?? null
    );
    setLoading(false);
    if (res.validations) setValidations(res.validations);
    if (onQuestionsAdded) await onQuestionsAdded();
    setNotice(`Batch +${res.addedQuestions?.length ?? batchSize} soal ditambahkan & langsung divalidasi Agent 6.`);
  };

  const handleOverrideStatus = async (questionId: string, status: ValidationStatus) => {
    const res = await updateQuestionValidationV3Api(
      questionId,
      {
        project_id: projectId,
        subject_id: subjectId,
        status,
        reviewer_notes: `Ditinjau guru (${status})`,
      },
      session?.token ?? null
    );
    if (res.validations) setValidations(res.validations);
  };

  const filteredQuestions = subjectQuestions.filter((q) => {
    if (statusFilter === 'ALL') return true;
    return valMap.get(q.id)?.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Agent 5 & Agent 6 · Batch Question Generator & 12-Point Validator
            </div>
            <h1 className="mt-1 text-xl font-bold text-slate-900">
              Validator Bank Soal & Generator Batch Bertahap
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Memeriksa kecocokan indikator, materi, TP, level kognitif, kejelasan bahasa, kunci jawaban, pengecoh, anti-duplikasi, dan pembahasan.
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={handleValidateAll}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Audit 12 Kriteria Mapel Ini
          </button>
        </div>

        {notice && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
            {notice}
          </div>
        )}

        {/* Controls */}
        <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-xs font-bold text-slate-700">
            Mata Pelajaran
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value as SubjectId)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-bold text-slate-700">
            Ukuran Batch Baru
            <select
              value={batchSize}
              onChange={(e) => setBatchSize(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
            >
              <option value={3}>3 Soal / Batch</option>
              <option value={5}>5 Soal / Batch (Standar)</option>
              <option value={10}>10 Soal / Batch</option>
            </select>
          </label>
          <label className="text-xs font-bold text-slate-700">
            Bentuk Soal Batch
            <select
              value={batchType}
              onChange={(e) => setBatchType(e.target.value as QuestionType | 'ALL')}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
            >
              <option value="ALL">Campuran Indikator</option>
              <option value="PG">PG</option>
              <option value="PGK_MCMA">PGK MCMA</option>
              <option value="PGK_KATEGORI">PGK Kategori</option>
            </select>
          </label>
          <label className="text-xs font-bold text-slate-700">
            Level Kognitif Batch
            <select
              value={batchLevel}
              onChange={(e) => setBatchLevel(e.target.value as CognitiveLevel | 'ALL')}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
            >
              <option value="ALL">L1–L3 Proporsional</option>
              <option value="L1">L1</option>
              <option value="L2">L2</option>
              <option value="L3">L3</option>
            </select>
          </label>
          <div className="flex items-end">
            <button
              type="button"
              disabled={loading}
              onClick={handleGenerateBatch}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" /> Tambah 1 Batch Soal
            </button>
          </div>
        </div>
      </section>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`rounded-2xl border p-4 text-left ${
            statusFilter === 'ALL' ? 'border-sky-500 bg-sky-50/70' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500">Total Soal Mapel</div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
            {subjectQuestions.length}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('VALID')}
          className={`rounded-2xl border p-4 text-left ${
            statusFilter === 'VALID' ? 'border-emerald-500 bg-emerald-50/70' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="text-xs font-semibold text-emerald-700">Status VALID</div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-emerald-900">{stats.valid}</div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('NEED_REVIEW')}
          className={`rounded-2xl border p-4 text-left ${
            statusFilter === 'NEED_REVIEW' ? 'border-amber-500 bg-amber-50/70' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="text-xs font-semibold text-amber-700">NEED REVIEW</div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-amber-900">{stats.needReview}</div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('REJECTED')}
          className={`rounded-2xl border p-4 text-left ${
            statusFilter === 'REJECTED' ? 'border-red-500 bg-red-50/70' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="text-xs font-semibold text-red-700">REJECTED</div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-red-900">{stats.rejected}</div>
        </button>
      </div>

      {/* Question Validation Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-bold text-slate-900">
          Daftar Butir Soal ({filteredQuestions.length})
        </h2>
        <div className="mt-4 max-h-[540px] space-y-3 overflow-y-auto pr-1">
          {filteredQuestions.map((q) => {
            const val = valMap.get(q.id);
            const status = val?.status ?? 'VALID';
            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-slate-900">
                    No. {q.number} · {q.type} · {q.levelKognitif} · {q.materi}
                    {q.isCustom && (
                      <span className="ml-2 font-bold text-sky-700">(Batch / Tambahan)</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`tabular-nums font-bold ${
                        status === 'VALID'
                          ? 'text-emerald-700'
                          : status === 'NEED_REVIEW'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {status.replace('_', ' ')} ({val?.score_percent ?? 100}%)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOverrideStatus(q.id, 'VALID')}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white"
                    >
                      <CheckCircle2 className="inline h-3 w-3" /> VALID
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOverrideStatus(q.id, 'NEED_REVIEW')}
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-bold text-amber-800"
                    >
                      Review
                    </button>
                  </div>
                </div>
                <p className="mt-2 font-semibold text-slate-800">{q.prompt}</p>
                {val && val.issues.length > 0 && (
                  <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 p-2 font-semibold text-amber-900">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>{val.issues.join(' · ')}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
