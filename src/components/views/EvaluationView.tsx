import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  EvaluationAttempt,
  Question,
  StudentAnswerValue,
  StudentRecord,
  SubjectId,
} from '../../types/mpi';
import { ClientExamQuestion, V3AdaptiveConfig } from '../../types/v3';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import { getKisiKisiSummary, getQuestionsBySubject } from '../../data/questions';
import {
  evaluateAttempt,
  getDefaultSubjectEnrollment,
  getRemedialAnalysis,
  KKM_SCORE,
} from '../../utils/scoring';
import {
  autosaveSecuredAssessmentV3Api,
  startSecuredAssessmentV3Api,
  submitSecuredAssessmentV3Api,
} from '../../services/v3Api';
import { QuestionVisual } from '../visuals/QuestionVisual';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Lock,
  RefreshCw,
  Save,
  Send,
  Sparkles,
} from 'lucide-react';

interface EvaluationViewProps {
  student: StudentRecord;
  selectedSubject: SubjectId;
  customQuestions: Question[];
  projectId?: string;
  adaptiveConfig?: V3AdaptiveConfig | null;
  onSelectSubject: (subjectId: SubjectId) => void;
  onSubmitAttempt: (attempt: EvaluationAttempt) => void;
  onGoToLearning: (subjectId: SubjectId) => void;
}

type ExamMode = 'lobby' | 'running' | 'result';

function toClientQuestion(q: Question): ClientExamQuestion {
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

export const EvaluationView: React.FC<EvaluationViewProps> = ({
  student,
  selectedSubject,
  customQuestions,
  projectId = 'proj-asas-2026',
  adaptiveConfig,
  onSelectSubject,
  onSubmitAttempt,
  onGoToLearning,
}) => {
  const [mode, setMode] = useState<ExamMode>('lobby');
  const [isRemedialRun, setIsRemedialRun] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [securityNotice, setSecurityNotice] = useState<string>('');
  const [examQuestions, setExamQuestions] = useState<ClientExamQuestion[]>([]);
  const [offlineSourceQuestions, setOfflineSourceQuestions] = useState<Question[] | null>(null);
  const [reviewQuestions, setReviewQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, StudentAnswerValue>>({});
  const [doubtfulIds, setDoubtfulIds] = useState<Set<string>>(new Set());
  const [secondsLeft, setSecondsLeft] = useState(90 * 60);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastAttempt, setLastAttempt] = useState<EvaluationAttempt | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong'>('all');

  const autosaveTimerRef = useRef<number | null>(null);

  const visibleSubjects = useMemo(
    () => SUBJECTS.filter((s) => getDefaultSubjectEnrollment(student.religion, s.id)),
    [student.religion]
  );

  const effectiveSubjectId = visibleSubjects.some((s) => s.id === selectedSubject)
    ? selectedSubject
    : visibleSubjects[0]?.id ?? selectedSubject;

  const allSubjectQuestions = useMemo(
    () => getQuestionsBySubject(effectiveSubjectId, customQuestions),
    [effectiveSubjectId, customQuestions]
  );

  useEffect(() => {
    if (mode !== 'running') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode]);

  useEffect(() => {
    if (mode === 'running' && secondsLeft === 0 && examQuestions.length > 0) {
      finalizeExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, mode]);

  // Debounced server autosave during active CBT
  useEffect(() => {
    if (mode !== 'running' || !sessionId) return;
    if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      autosaveSecuredAssessmentV3Api(sessionId, answers).catch(() => {});
    }, 800);
    return () => {
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    };
  }, [answers, mode, sessionId]);

  const startStandardExam = async (subjectId: SubjectId) => {
    onSelectSubject(subjectId);
    setIsRemedialRun(false);
    setCurrentIdx(0);
    setDoubtfulIds(new Set());
    setSecondsLeft(90 * 60);
    setShowSubmitModal(false);
    setSavedNotice(false);

    try {
      const res = await startSecuredAssessmentV3Api({
        project_id: projectId,
        student_id: student.id,
        subject_id: subjectId,
        is_remedial: false,
      });
      setSessionId(res.session_id);
      setExamQuestions(res.questions);
      setAnswers(res.answers || {});
      setOfflineSourceQuestions(null);
      setSecurityNotice(
        res.resumed
          ? `${res.securityNotice} (Melanjutkan sesi ujian yang sempat tersimpan.)`
          : res.securityNotice
      );
      setMode('running');
    } catch {
      const targetCount = adaptiveConfig?.default_question_count ?? 50;
      const qList = getQuestionsBySubject(subjectId, customQuestions).slice(0, targetCount);
      setSessionId(null);
      setOfflineSourceQuestions(qList);
      setExamQuestions(qList.map(toClientQuestion));
      setAnswers({});
      setSecurityNotice(
        'Mode Offline: server evaluasi tidak terjangkau, ujian berjalan menggunakan paket lokal.'
      );
      setMode('running');
    }
  };

  const startRemedialExam = async (attempt: EvaluationAttempt) => {
    const analysis = getRemedialAnalysis(attempt);
    const idSet = new Set(analysis.recommendedQuestionIds);
    const pool = getQuestionsBySubject(attempt.subjectId, customQuestions);
    const selected = pool.filter((q) => idSet.has(q.id));
    const remedialQuestions = selected.length >= 5 ? selected.slice(0, 10) : pool.slice(0, 10);

    setIsRemedialRun(true);
    setCurrentIdx(0);
    setDoubtfulIds(new Set());
    setSecondsLeft(20 * 60);
    setShowSubmitModal(false);

    try {
      const res = await startSecuredAssessmentV3Api({
        project_id: projectId,
        student_id: student.id,
        subject_id: attempt.subjectId,
        is_remedial: true,
        question_ids: remedialQuestions.map((q) => q.id),
      });
      setSessionId(res.session_id);
      setExamQuestions(res.questions);
      setAnswers(res.answers || {});
      setOfflineSourceQuestions(null);
      setSecurityNotice(res.securityNotice);
      setMode('running');
    } catch {
      setSessionId(null);
      setOfflineSourceQuestions(remedialQuestions);
      setExamQuestions(remedialQuestions.map(toClientQuestion));
      setAnswers({});
      setSecurityNotice('Mode Offline: remedial dijalankan secara lokal.');
      setMode('running');
    }
  };

  const finalizeExam = async () => {
    if (submitting) return;
    setSubmitting(true);
    const totalBudget = isRemedialRun ? 20 * 60 : 90 * 60;
    const durationSeconds = Math.max(10, totalBudget - secondsLeft);

    try {
      if (sessionId) {
        const res = await submitSecuredAssessmentV3Api(sessionId, {
          answers,
          duration_seconds: durationSeconds,
        });
        setReviewQuestions(res.reviewQuestions);
        setLastAttempt(res.attempt);
        setShowSubmitModal(false);
        setMode('result');
        onSubmitAttempt(res.attempt);
        return;
      }
    } catch {
      // fallback to local scoring below if server unreachable during submit
    } finally {
      setSubmitting(false);
    }

    const fallbackPool =
      offlineSourceQuestions ??
      getQuestionsBySubject(effectiveSubjectId, customQuestions).filter((item) =>
        examQuestions.some((eq) => eq.id === item.id)
      );
    const attempt = evaluateAttempt({
      id: `att-${Date.now()}`,
      studentId: student.id,
      subjectId: effectiveSubjectId,
      questions: fallbackPool,
      answers,
      durationSeconds,
      isRemedial: isRemedialRun,
    });
    setReviewQuestions(fallbackPool);
    setLastAttempt(attempt);
    setShowSubmitModal(false);
    setMode('result');
    onSubmitAttempt(attempt);
  };

  const handleManualSave = async () => {
    if (sessionId) {
      await autosaveSecuredAssessmentV3Api(sessionId, answers).catch(() => {});
    }
    setSavedNotice(true);
  };

  const isAnswered = (q: ClientExamQuestion): boolean => {
    const val = answers[q.id];
    if (val === undefined || val === null) return false;
    if (typeof val === 'number') return true;
    if (Array.isArray(val)) return val.length > 0;
    return Object.keys(val).length > 0;
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (mode === 'lobby') {
    const summary = getKisiKisiSummary(effectiveSubjectId);
    const configuredTotal = adaptiveConfig?.default_question_count ?? 50;
    const pgCfg = adaptiveConfig?.pg_count ?? summary.byType.PG;
    const mcmaCfg = adaptiveConfig?.mcma_count ?? summary.byType.PGK_MCMA;
    const katCfg = adaptiveConfig?.kategori_count ?? summary.byType.PGK_KATEGORI;

    return (
      <div className="space-y-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Evaluasi ASAS 2026/2027 (CBT Terproteksi Server)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Pilih mata pelajaran aktif ({visibleSubjects.length} mapel sesuai agama terdaftar:{' '}
                {student.religion ?? '-'}) untuk memulai ujian.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
              <Lock className="h-3.5 w-3.5" /> Kunci & Pembahasan Aman di Server
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visibleSubjects.map((s) => {
              const active = s.id === effectiveSubjectId;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectSubject(s.id)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-200'
                      : 'border-slate-200 bg-white hover:border-sky-300'
                  }`}
                >
                  <div className="text-xs font-bold text-sky-700">{s.shortName}</div>
                  <div className="mt-1 text-sm font-extrabold text-slate-900">{s.name}</div>
                  <div className="mt-2 text-xs text-slate-500">
                    {configuredTotal} Soal · 90 Menit
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
                Kisi-Kisi Siap Uji · {SUBJECT_MAP[effectiveSubjectId].name}
              </div>
              <h3 className="mt-1 text-2xl font-extrabold text-slate-900">
                Paket Evaluasi {Math.min(configuredTotal, allSubjectQuestions.length)} Soal ASAS
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Komposisi soal terkonfigurasi: <strong>{pgCfg} Pilihan Ganda</strong>,{' '}
                <strong>{mcmaCfg} PGK MCMA (Multi Jawaban)</strong>, dan{' '}
                <strong>{katCfg} PGK Kategori (Benar/Salah)</strong>.
              </p>
              <div className="mt-3 text-xs font-semibold text-slate-500">
                KKM Ketuntasan: <strong className="text-slate-800">{KKM_SCORE}</strong> · Waktu
                Pengerjaan: <strong className="text-slate-800">90 Menit</strong>
              </div>
            </div>

            <button
              type="button"
              onClick={() => startStandardExam(effectiveSubjectId)}
              className="shrink-0 rounded-2xl bg-sky-600 px-7 py-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-sky-700"
            >
              Mulai Ujian Sekarang →
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'result' && lastAttempt) {
    const analysis = getRemedialAnalysis(lastAttempt);
    const passed = lastAttempt.score >= KKM_SCORE;
    const filteredDetails =
      reviewFilter === 'wrong'
        ? lastAttempt.details.filter((d) => d.status !== 'benar')
        : lastAttempt.details;

    return (
      <div className="space-y-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 md:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
                Hasil {lastAttempt.isRemedial ? 'Remedial Terarah' : 'Evaluasi ASAS'} ·{' '}
                {SUBJECT_MAP[lastAttempt.subjectId].name}
              </div>
              <h2 className="mt-1 text-2xl font-extrabold text-slate-900">{analysis.headline}</h2>
              <p className="mt-1 text-sm text-slate-600">
                {passed
                  ? 'Selamat! Nilai kamu sudah memenuhi batas ketuntasan (KKM 75).'
                  : 'Jangan menyerah! Pelajari kembali topik yang masih lemah dan ikuti remedial terarah.'}
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div
                className={`rounded-2xl px-6 py-4 text-center ${
                  passed ? 'bg-emerald-50 text-emerald-800' : 'bg-orange-50 text-orange-800'
                }`}
              >
                <div className="text-xs font-bold uppercase">Skor Akhir</div>
                <div className="tabular-nums text-4xl font-extrabold">{lastAttempt.score}</div>
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-emerald-50 p-4">
              <div className="text-xs font-semibold text-emerald-700">Benar Penuh</div>
              <div className="tabular-nums mt-1 text-2xl font-extrabold text-emerald-900">
                {lastAttempt.correctCount}
              </div>
            </div>
            <div className="rounded-2xl bg-amber-50 p-4">
              <div className="text-xs font-semibold text-amber-700">Benar Sebagian</div>
              <div className="tabular-nums mt-1 text-2xl font-extrabold text-amber-900">
                {lastAttempt.partialCount}
              </div>
            </div>
            <div className="rounded-2xl bg-orange-50 p-4">
              <div className="text-xs font-semibold text-orange-700">Salah</div>
              <div className="tabular-nums mt-1 text-2xl font-extrabold text-orange-900">
                {lastAttempt.wrongCount}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-100 p-4">
              <div className="text-xs font-semibold text-slate-600">Belum Dijawab</div>
              <div className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900">
                {lastAttempt.unansweredCount}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
            {analysis.needsRemedial ? (
              <>
                <button
                  type="button"
                  onClick={() => startRemedialExam(lastAttempt)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-orange-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-orange-700"
                >
                  <RefreshCw className="h-4 w-4" /> Kerjakan Remedial Terarah (Maks 10 Soal)
                </button>
                <button
                  type="button"
                  onClick={() => onGoToLearning(lastAttempt.subjectId)}
                  className="rounded-2xl bg-sky-50 px-5 py-3 text-sm font-bold text-sky-800 hover:bg-sky-100"
                >
                  Pelajari Ulang Materi
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => startStandardExam(lastAttempt.subjectId)}
                className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-emerald-700"
              >
                <Sparkles className="h-4 w-4" /> Tantangan Pengayaan / Ulangi Evaluasi
              </button>
            )}
            <button
              type="button"
              onClick={() => setMode('lobby')}
              className="rounded-2xl bg-slate-100 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-200"
            >
              Pilih Mata Pelajaran Lain
            </button>
          </div>
        </div>

        {/* Pembahasan Lengkap (dibuka oleh server setelah ujian dikumpulkan) */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-extrabold text-slate-900">Pembahasan Soal</h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                  reviewFilter === 'all' ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Semua ({lastAttempt.details.length})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('wrong')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                  reviewFilter === 'wrong'
                    ? 'bg-orange-600 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                Perlu Diperbaiki ({lastAttempt.details.filter((d) => d.status !== 'benar').length})
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {filteredDetails.map((d) => {
              const q = reviewQuestions.find((item) => item.id === d.questionId);
              if (!q) return null;
              return (
                <div key={d.questionId} className="rounded-2xl bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                    <span className="text-slate-700">
                      Nomor {q.number} · {q.materi} ({q.type})
                    </span>
                    <span
                      className={
                        d.status === 'benar'
                          ? 'text-emerald-700'
                          : d.status === 'sebagian'
                            ? 'text-amber-700'
                            : 'text-orange-700'
                      }
                    >
                      {d.status === 'benar'
                        ? 'Benar (1.0)'
                        : d.status === 'sebagian'
                          ? `Sebagian (${d.earnedPoints})`
                          : d.status === 'salah'
                            ? 'Salah (0)'
                            : 'Kosong (0)'}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{q.prompt}</p>
                  <p className="mt-2 rounded-xl bg-white p-3 text-xs leading-relaxed text-slate-700">
                    <strong>Pembahasan:</strong> {q.explanation}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // RUNNING EXAM CBT VIEW
  const q = examQuestions[currentIdx];
  const answeredCount = examQuestions.filter(isAnswered).length;
  const isDoubtful = q ? doubtfulIds.has(q.id) : false;

  return (
    <div className="space-y-4">
      {securityNotice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>{securityNotice}</span>
        </div>
      )}

      {/* Exam Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5">
        <div>
          <div className="text-xs font-bold text-sky-700">
            {isRemedialRun ? 'MODE REMEDIAL TERARAH' : 'EVALUASI ASAS'} ·{' '}
            {SUBJECT_MAP[effectiveSubjectId].name}
          </div>
          <div className="tabular-nums text-sm font-extrabold text-slate-900">
            Soal {currentIdx + 1} dari {examQuestions.length} · Terjawab {answeredCount}/
            {examQuestions.length}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="tabular-nums inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3.5 py-2 text-sm font-extrabold text-amber-900">
            <Clock className="h-4 w-4 text-amber-600" />
            {formatTimer(secondsLeft)}
          </div>
          <button
            type="button"
            onClick={() => setShowSubmitModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
          >
            <Send className="h-3.5 w-3.5" /> Selesai & Kirim
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {q && (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-xs font-semibold text-slate-500">
              <span>
                No. {q.number} ·{' '}
                {q.type === 'PG'
                  ? 'Pilihan Ganda (Pilih 1)'
                  : q.type === 'PGK_MCMA'
                    ? 'Pilihan Ganda Kompleks (Pilih lebih dari 1)'
                    : 'PGK Kategori (Pilih per baris)'}
              </span>
              <span>{q.materi}</span>
            </div>

            <p className="mt-4 whitespace-pre-line text-base font-semibold leading-relaxed text-slate-900">
              {q.prompt}
            </p>

            <QuestionVisual visualType={q.visualType} caption={q.visualCaption} />

            {/* Input options */}
            <div className="mt-5 space-y-2.5">
              {q.type === 'PG' &&
                q.options?.map((opt, idx) => {
                  const selected = answers[q.id] === idx;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setAnswers((prev) => ({ ...prev, [q.id]: idx }));
                        setSavedNotice(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left text-sm font-semibold transition ${
                        selected
                          ? 'border-sky-600 bg-sky-50 text-sky-950'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-sky-300'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                          selected ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}

              {q.type === 'PGK_MCMA' &&
                q.options?.map((opt, idx) => {
                  const currentVal = answers[q.id];
                  const selectedArr = Array.isArray(currentVal) ? currentVal : [];
                  const selected = selectedArr.includes(idx);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        const next = selected
                          ? selectedArr.filter((i) => i !== idx)
                          : [...selectedArr, idx];
                        setAnswers((prev) => ({ ...prev, [q.id]: next }));
                        setSavedNotice(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left text-sm font-semibold transition ${
                        selected
                          ? 'border-sky-600 bg-sky-50 text-sky-950'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-sky-300'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border text-xs font-extrabold ${
                          selected
                            ? 'border-sky-600 bg-sky-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {selected ? '✓' : ''}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}

              {q.type === 'PGK_KATEGORI' && q.categoryStatements && q.categoryLabels && (
                <div className="overflow-hidden rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-bold text-slate-700">
                      <tr>
                        <th className="p-3.5">Pernyataan</th>
                        {q.categoryLabels.map((lbl) => (
                          <th key={lbl} className="w-28 p-3.5 text-center">
                            {lbl}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {q.categoryStatements.map((stmt, rIdx) => {
                        const rawVal = answers[q.id];
                        const mapVal =
                          rawVal && typeof rawVal === 'object' && !Array.isArray(rawVal)
                            ? rawVal
                            : {};
                        return (
                          <tr key={stmt} className="bg-white">
                            <td className="p-3.5 text-slate-800">{stmt}</td>
                            {q.categoryLabels!.map((lbl) => {
                              const picked = mapVal[rIdx] === lbl;
                              return (
                                <td key={lbl} className="p-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAnswers((prev) => ({
                                        ...prev,
                                        [q.id]: { ...mapVal, [rIdx]: lbl },
                                      }));
                                      setSavedNotice(false);
                                    }}
                                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                                      picked
                                        ? 'bg-sky-600 text-white'
                                        : 'bg-slate-100 text-slate-700 hover:bg-sky-50'
                                    }`}
                                  >
                                    {lbl}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-700 disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDoubtfulIds((prev) => {
                      const next = new Set(prev);
                      if (next.has(q.id)) next.delete(q.id);
                      else next.add(q.id);
                      return next;
                    });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold ${
                    isDoubtful
                      ? 'bg-amber-500 text-white'
                      : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  {isDoubtful ? 'Hapus Ragu-Ragu' : 'Tandai Ragu-Ragu'}
                </button>
                <button
                  type="button"
                  onClick={handleManualSave}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3.5 py-2.5 text-xs font-bold text-sky-800 hover:bg-sky-100"
                >
                  <Save className="h-3.5 w-3.5" /> Simpan Jawaban
                </button>
              </div>

              <button
                type="button"
                disabled={currentIdx === examQuestions.length - 1}
                onClick={() => {
                  setSavedNotice(false);
                  setCurrentIdx((i) => Math.min(examQuestions.length - 1, i + 1));
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-40"
              >
                Berikutnya <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            {savedNotice && (
              <p className="mt-2 text-xs font-bold text-emerald-700">
                Jawaban soal nomor {currentIdx + 1} tersimpan ke sesi server!
              </p>
            )}
          </div>
        )}

        <aside className="rounded-3xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <h3 className="text-sm font-extrabold text-slate-900">Navigasi Nomor Soal</h3>
          <div className="mt-2 flex flex-wrap gap-3 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded bg-emerald-500" /> Dijawab
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded bg-amber-400" /> Ragu-ragu
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded border border-slate-300 bg-white" /> Belum
            </span>
          </div>

          <div className="mt-4 grid grid-cols-5 gap-2">
            {examQuestions.map((item, idx) => {
              const answered = isAnswered(item);
              const doubt = doubtfulIds.has(item.id);
              const active = idx === currentIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setCurrentIdx(idx);
                    setSavedNotice(false);
                  }}
                  className={`tabular-nums rounded-xl py-2 text-xs font-extrabold transition ${
                    doubt
                      ? 'bg-amber-400 text-slate-900'
                      : answered
                        ? 'bg-emerald-500 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400'
                  } ${active ? 'ring-2 ring-sky-600 ring-offset-1' : ''}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {showSubmitModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2.5 text-lg font-extrabold text-slate-900">
              {answeredCount < examQuestions.length ? (
                <AlertCircle className="h-6 w-6 text-amber-500" />
              ) : (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              )}
              <span>Konfirmasi Pengumpulan Ujian</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Kamu telah menjawab <strong>{answeredCount}</strong> dari{' '}
              <strong>{examQuestions.length}</strong> soal
              {doubtfulIds.size > 0 ? ` (${doubtfulIds.size} masih ditandai ragu-ragu)` : ''}. Yakin
              ingin mengumpulkan dan melihat nilai sekarang?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-700"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={finalizeExam}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting ? 'Menilai...' : 'Ya, Kumpulkan Ujian'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
