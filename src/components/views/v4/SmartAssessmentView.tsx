import React, { useCallback, useEffect, useState } from 'react';
import { StudentAnswerValue, StudentRecord, SubjectId } from '../../../types/mpi';
import { SmartAssessmentKind, V4SmartAssessmentSession } from '../../../types/v4';
import { SUBJECTS, SUBJECT_MAP } from '../../../data/subjects';
import {
  ClientSmartQuestion,
  fetchSmartSessionsV4Api,
  startSmartAssessmentV4Api,
  submitSmartAnswerV4Api,
} from '../../../services/v4Api';
import { SmartResponsePayload } from '../../../engines/smartAssessmentEngine';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardCheck,
  Play,
  Sparkles,
} from 'lucide-react';

interface SmartAssessmentViewProps {
  student: StudentRecord;
  selectedSubject: SubjectId;
  onSelectSubject: (subjectId: SubjectId) => void;
}

const KINDS: Array<{ id: SmartAssessmentKind; label: string }> = [
  { id: 'PRE_TEST', label: 'Pre-Test Diagnostik' },
  { id: 'FORMATIVE', label: 'Formatif' },
  { id: 'PRACTICE', label: 'Latihan Terbimbing' },
  { id: 'QUIZ', label: 'Kuis Interaktif' },
  { id: 'MID', label: 'Asesmen Tengah Semester' },
  { id: 'FINAL', label: 'Asesmen Akhir (ASAS)' },
  { id: 'REMEDIAL', label: 'Remedial Terarah' },
  { id: 'ENRICHMENT', label: 'Pengayaan HOTS' },
];

export const SmartAssessmentView: React.FC<SmartAssessmentViewProps> = ({
  student,
  selectedSubject,
  onSelectSubject,
}) => {
  const [kind, setKind] = useState<SmartAssessmentKind>('FORMATIVE');
  const [adaptiveMode, setAdaptiveMode] = useState(true);
  const [questionCount, setQuestionCount] = useState(5);
  const [initialLevel, setInitialLevel] = useState<'L1' | 'L2' | 'L3'>('L2');

  const [sessions, setSessions] = useState<V4SmartAssessmentSession[]>([]);
  const [activeSession, setActiveSession] = useState<V4SmartAssessmentSession | null>(null);
  const [currentQ, setCurrentQ] = useState<ClientSmartQuestion | null>(null);
  const [lastFeedback, setLastFeedback] = useState<{
    isCorrect: boolean;
    feedback: string;
    ruleTrace: string;
  } | null>(null);

  // Question answer state across 8 types
  const [pgIndex, setPgIndex] = useState<number>(0);
  const [mcmaIndices, setMcmaIndices] = useState<number[]>([]);
  const [kategoriMap, setKategoriMap] = useState<Record<number, string>>({});
  const [matchingMap, setMatchingMap] = useState<Record<string, string>>({});
  const [dragItems, setDragItems] = useState<string[]>([]);
  const [textAnswer, setTextAnswer] = useState('');
  const [numericAnswer, setNumericAnswer] = useState('');

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetchSmartSessionsV4Api(student.student_id);
      setSessions(res.sessions);
    } catch {
      // handled silently
    }
  }, [student.student_id]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const primeQuestionInputs = (q: ClientSmartQuestion | null) => {
    if (!q) return;
    setPgIndex(0);
    setMcmaIndices([]);
    setKategoriMap({});
    if (q.type === 'MATCHING' && q.matchingLefts && q.matchingRights) {
      const init: Record<string, string> = {};
      q.matchingLefts.forEach((l, idx) => {
        init[l] = q.matchingRights![idx % q.matchingRights!.length];
      });
      setMatchingMap(init);
    } else {
      setMatchingMap({});
    }
    setDragItems(q.dragInitialItems ? [...q.dragInitialItems] : []);
    setTextAnswer('');
    setNumericAnswer('');
  };

  const handleStart = async () => {
    setBusy(true);
    setNotice(null);
    setLastFeedback(null);
    try {
      const res = await startSmartAssessmentV4Api({
        student_id: student.student_id,
        subject_id: selectedSubject,
        kind,
        adaptive_mode: adaptiveMode,
        question_count: questionCount,
        initial_level: initialLevel,
      });
      setActiveSession(res.session);
      setCurrentQ(res.currentQuestion);
      primeQuestionInputs(res.currentQuestion);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal memulai Smart Assessment.');
    } finally {
      setBusy(false);
    }
  };

  const buildPayload = (q: ClientSmartQuestion): SmartResponsePayload => {
    if (q.type === 'PG') return pgIndex satisfies StudentAnswerValue;
    if (q.type === 'PGK_MCMA') return mcmaIndices satisfies StudentAnswerValue;
    if (q.type === 'PGK_KATEGORI') return kategoriMap satisfies StudentAnswerValue;
    if (q.type === 'MATCHING') return { pairs: matchingMap };
    if (q.type === 'DRAG_DROP') return { order: dragItems };
    if (q.type === 'NUMERIC') return { numeric: numericAnswer };
    return { text: textAnswer };
  };

  const handleSubmitAnswer = async () => {
    if (!activeSession || !currentQ || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await submitSmartAnswerV4Api(
        activeSession.session_id,
        currentQ.id,
        buildPayload(currentQ)
      );
      setActiveSession(res.session);
      setLastFeedback({
        isCorrect: res.evaluation.isCorrect,
        feedback: res.evaluation.feedback,
        ruleTrace: res.evaluation.ruleTrace,
      });
      setCurrentQ(res.nextQuestion);
      primeQuestionInputs(res.nextQuestion);
      if (!res.nextQuestion) {
        await loadHistory();
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal mengirim jawaban.');
    } finally {
      setBusy(false);
    }
  };

  const moveDragItem = (index: number, delta: -1 | 1) => {
    const next = [...dragItems];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setDragItems(next);
  };

  const completedSession =
    activeSession?.status === 'COMPLETED' ? activeSession : sessions.find((s) => s.status === 'COMPLETED');

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h2 className="text-xl font-bold text-slate-900">
          Smart Assessment V4 — Evaluasi Interaktif & Aturan Adaptif Transparan
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Mendukung 8 jenis asesmen dan 8 tipe soal interaktif (PG, PGK MCMA, Kategori, Menjodohkan, Urutkan/Drag-Drop, Isian Singkat, Numerik, dan Esai). Kesulitan soal disesuaikan berdasarkan aturan transparan L1–L4.
        </p>
      </div>

      {notice && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {notice}
        </div>
      )}

      {/* Setup Panel */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Mata Pelajaran</label>
            <select
              value={selectedSubject}
              onChange={(e) => onSelectSubject(e.target.value as SubjectId)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Jenis Asesmen</label>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as SmartAssessmentKind)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
            >
              {KINDS.map((k) => (
                <option key={k.id} value={k.id}>{k.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Jumlah Soal & Level Awal</label>
            <div className="mt-1 flex gap-2">
              <input
                type="number"
                min={3}
                max={15}
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-20 rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <select
                value={initialLevel}
                onChange={(e) => setInitialLevel(e.target.value as 'L1' | 'L2' | 'L3')}
                className="flex-1 rounded-xl border border-slate-300 px-2 py-2 text-xs font-semibold"
              >
                <option value="L1">L1 Dasar</option>
                <option value="L2">L2 Penerapan</option>
                <option value="L3">L3 Penalaran</option>
              </select>
            </div>
          </div>
          <div className="flex flex-col justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={adaptiveMode}
                onChange={(e) => setAdaptiveMode(e.target.checked)}
              />
              Mode Adaptif (Naik/Turun L1–L4)
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleStart()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Play className="h-4 w-4" />
              Mulai Asesmen ({student.full_name})
            </button>
          </div>
        </div>
      </section>

      {/* Feedback Banner */}
      {lastFeedback && (
        <div
          className={`rounded-2xl border p-4 text-sm ${
            lastFeedback.isCorrect
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <p className="font-bold">
            {lastFeedback.isCorrect ? 'Jawaban Tepat!' : 'Perlu Penguatan:'} {lastFeedback.feedback}
          </p>
          <p className="mt-1 text-xs opacity-90">{lastFeedback.ruleTrace}</p>
        </div>
      )}

      {/* Active Question Player */}
      {activeSession && currentQ && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="text-xs font-semibold text-sky-700">
              Soal {activeSession.answered_count + 1} dari {activeSession.target_count} · Tipe: {currentQ.type} · Level: {currentQ.levelKognitif}
            </div>
            <div className="text-xs font-bold tabular-nums text-slate-700">
              Skor Sementara: {activeSession.score}
            </div>
          </div>

          <div>
            <p className="text-xs text-slate-500">Materi: {currentQ.materi}</p>
            <h3 className="mt-1 text-base font-bold text-slate-900">{currentQ.prompt}</h3>
            {currentQ.hint && (
              <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                Petunjuk: {currentQ.hint}
              </p>
            )}
          </div>

          {/* 8 Type Renderers */}
          {currentQ.type === 'PG' && currentQ.options && (
            <div className="space-y-2">
              {currentQ.options.map((opt, idx) => (
                <label
                  key={idx}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${
                    pgIndex === idx ? 'border-sky-500 bg-sky-50 font-semibold' : 'border-slate-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="pg-opt"
                    checked={pgIndex === idx}
                    onChange={() => setPgIndex(idx)}
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          )}

          {currentQ.type === 'PGK_MCMA' && currentQ.options && (
            <div className="space-y-2">
              {currentQ.options.map((opt, idx) => {
                const checked = mcmaIndices.includes(idx);
                return (
                  <label
                    key={idx}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${
                      checked ? 'border-sky-500 bg-sky-50 font-semibold' : 'border-slate-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setMcmaIndices(
                          checked ? mcmaIndices.filter((i) => i !== idx) : [...mcmaIndices, idx]
                        )
                      }
                    />
                    <span>{opt}</span>
                  </label>
                );
              })}
            </div>
          )}

          {currentQ.type === 'PGK_KATEGORI' && currentQ.categoryRows && currentQ.categoryLabels && (
            <div className="space-y-2">
              {currentQ.categoryRows.map((row, idx) => (
                <div key={idx} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm">
                  <span>{row.statement}</span>
                  <div className="flex gap-2">
                    {currentQ.categoryLabels!.map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setKategoriMap({ ...kategoriMap, [idx]: lbl })}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                          kategoriMap[idx] === lbl
                            ? 'bg-sky-600 text-white'
                            : 'border border-slate-300 bg-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {currentQ.type === 'MATCHING' && currentQ.matchingLefts && currentQ.matchingRights && (
            <div className="space-y-2">
              {currentQ.matchingLefts.map((left) => (
                <div key={left} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2 sm:items-center">
                  <span className="text-sm font-semibold text-slate-900">{left}</span>
                  <select
                    value={matchingMap[left] || ''}
                    onChange={(e) => setMatchingMap({ ...matchingMap, [left]: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {currentQ.matchingRights!.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {currentQ.type === 'DRAG_DROP' && (
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Susun urutan yang benar menggunakan tombol Naik/Turun:</p>
              {dragItems.map((item, idx) => (
                <div key={item} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                  <span>{idx + 1}. {item}</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveDragItem(idx, -1)}
                      className="rounded border border-slate-300 bg-white p-1.5 disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === dragItems.length - 1}
                      onClick={() => moveDragItem(idx, 1)}
                      className="rounded border border-slate-300 bg-white p-1.5 disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {currentQ.type === 'NUMERIC' && (
            <input
              type="number"
              value={numericAnswer}
              onChange={(e) => setNumericAnswer(e.target.value)}
              placeholder="Masukkan jawaban angka..."
              className="w-full max-w-xs rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          )}

          {currentQ.type === 'SHORT_ANSWER' && (
            <input
              type="text"
              value={textAnswer}
              onChange={(e) => setTextAnswer(e.target.value)}
              placeholder="Ketik jawaban singkatmu..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          )}

          {currentQ.type === 'ESSAY' && (
            <textarea
              rows={4}
              value={textAnswer}
              onChange={(e) => setTextAnswer(e.target.value)}
              placeholder="Jelaskan jawabanmu secara lengkap dengan contoh..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSubmitAnswer()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <CheckCircle2 className="h-4 w-4" />
            Kirim Jawaban & Lanjut
          </button>
        </section>
      )}

      {/* Post-Assessment Analysis */}
      {completedSession && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-sky-600" />
              <h3 className="text-base font-bold text-slate-900">
                Analisis Hasil Belajar & Rekomendasi ({SUBJECT_MAP[completedSession.subject_id]?.shortName})
              </h3>
            </div>
            <span className="text-lg font-bold tabular-nums text-sky-700">
              Skor Akhir: {completedSession.score}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-500">Jenis & Level Akhir</p>
              <p className="mt-1 font-bold text-slate-900">
                {completedSession.kind} · Level {completedSession.current_level}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-500">Ketepatan Jawaban</p>
              <p className="mt-1 font-bold tabular-nums text-slate-900">
                {completedSession.responses.filter((r) => r.is_correct).length} / {completedSession.responses.length} tepat
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-500">Langkah Berikutnya</p>
              <p className="mt-1 font-bold text-slate-900">
                {completedSession.score >= 80
                  ? 'Lanjut ke Tantangan HOTS & PjBL'
                  : 'Ulangi konsep bersama Sahabat Belajar AI (Hint)'}
              </p>
            </div>
          </div>

          {sessions.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-bold text-slate-700">Riwayat Sesi Smart Assessment:</p>
              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                {sessions.slice(0, 5).map((s) => (
                  <li key={s.session_id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5">
                    <span>{SUBJECT_MAP[s.subject_id]?.shortName} · {s.kind} ({s.status})</span>
                    <span className="font-bold tabular-nums">Skor {s.score} · {s.current_level}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
