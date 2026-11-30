import React, { useMemo, useState } from 'react';
import { Question, StudentAnswerValue, StudentRecord, SubjectId } from '../../types/mpi';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import { getQuestionsBySubject, getSubjectTopics } from '../../data/questions';
import { getDefaultSubjectEnrollment, scoreSingleQuestion } from '../../utils/scoring';
import { QuestionVisual } from '../visuals/QuestionVisual';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';

interface PracticeViewProps {
  student?: StudentRecord;
  selectedSubject: SubjectId;
  customQuestions: Question[];
  onSelectSubject: (subjectId: SubjectId) => void;
  onRecordPractice: (subjectId: SubjectId, correct: boolean) => void;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  student,
  selectedSubject,
  customQuestions,
  onSelectSubject,
  onRecordPractice,
}) => {
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState<StudentAnswerValue | undefined>(undefined);
  const [checked, setChecked] = useState(false);
  const [sessionStats, setSessionStats] = useState({ attempted: 0, correct: 0 });

  const visibleSubjects = useMemo(
    () =>
      student
        ? SUBJECTS.filter((s) => getDefaultSubjectEnrollment(student.religion, s.id))
        : SUBJECTS,
    [student]
  );

  const effectiveSubjectId = visibleSubjects.some((s) => s.id === selectedSubject)
    ? selectedSubject
    : visibleSubjects[0]?.id ?? selectedSubject;

  const topics = useMemo(
    () => getSubjectTopics(effectiveSubjectId, customQuestions),
    [effectiveSubjectId, customQuestions]
  );

  const filteredQuestions = useMemo(() => {
    const all = getQuestionsBySubject(effectiveSubjectId, customQuestions);
    if (topicFilter === 'ALL') return all;
    return all.filter((q) => q.materi === topicFilter);
  }, [effectiveSubjectId, customQuestions, topicFilter]);

  const currentQ = filteredQuestions[questionIndex] ?? filteredQuestions[0];

  const handleChangeSubject = (id: SubjectId) => {
    onSelectSubject(id);
    setTopicFilter('ALL');
    setQuestionIndex(0);
    setAnswer(undefined);
    setChecked(false);
  };

  const handleCheck = () => {
    if (!currentQ || answer === undefined) return;
    const res = scoreSingleQuestion(currentQ, answer);
    setChecked(true);
    setSessionStats((prev) => ({
      attempted: prev.attempted + 1,
      correct: prev.correct + (res.status === 'benar' ? 1 : 0),
    }));
    onRecordPractice(effectiveSubjectId, res.status === 'benar');
  };

  const handleNext = () => {
    setAnswer(undefined);
    setChecked(false);
    setQuestionIndex((idx) => (idx + 1 < filteredQuestions.length ? idx + 1 : 0));
  };

  const handleRetry = () => {
    setAnswer(undefined);
    setChecked(false);
  };

  const result = currentQ && checked ? scoreSingleQuestion(currentQ, answer) : null;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">Latihan Soal Terbimbing Per Topik</h2>
            <p className="text-xs text-slate-600">
              Pilih mata pelajaran dan materi untuk berlatih soal PG, PGK MCMA, dan PGK Kategori dengan pembahasan langsung.
            </p>
          </div>
          <div className="tabular-nums text-xs font-bold text-sky-700">
            Skor Sesi Ini: {sessionStats.correct} / {sessionStats.attempted} Benar
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {visibleSubjects.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => handleChangeSubject(s.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                effectiveSubjectId === s.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-sky-50'
              }`}
            >
              {s.shortName}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="text-xs font-bold text-slate-700">Filter Topik Materi:</label>
          <select
            value={topicFilter}
            onChange={(e) => {
              setTopicFilter(e.target.value);
              setQuestionIndex(0);
              setAnswer(undefined);
              setChecked(false);
            }}
            aria-label="Filter topik materi latihan"
            className="max-w-md rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-sky-500 focus:outline-none"
          >
            <option value="ALL">Semua Materi ({getQuestionsBySubject(effectiveSubjectId, customQuestions).length} soal)</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {currentQ && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-xs font-semibold text-slate-500">
            <span>
              {SUBJECT_MAP[effectiveSubjectId].name} · Soal {questionIndex + 1} dari {filteredQuestions.length} ·{' '}
              {currentQ.type === 'PG'
                ? 'Pilihan Ganda'
                : currentQ.type === 'PGK_MCMA'
                  ? 'Pilihan Ganda Kompleks (MCMA)'
                  : 'Kategori Benar/Salah'}
            </span>
            <span>
              {currentQ.materi} · Level {currentQ.levelKognitif}
            </span>
          </div>

          <p className="mt-4 whitespace-pre-line text-base font-semibold leading-relaxed text-slate-900">
            {currentQ.prompt}
          </p>

          <QuestionVisual visualType={currentQ.visualType} caption={currentQ.visualCaption} />

          {/* Answer Input Area */}
          <div className="mt-5 space-y-2.5">
            {currentQ.type === 'PG' &&
              currentQ.options?.map((opt, idx) => {
                const selected = answer === idx;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={checked}
                    onClick={() => setAnswer(idx)}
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

            {currentQ.type === 'PGK_MCMA' &&
              currentQ.options?.map((opt, idx) => {
                const selectedArr = Array.isArray(answer) ? answer : [];
                const selected = selectedArr.includes(idx);
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={checked}
                    onClick={() => {
                      const next = selected
                        ? selectedArr.filter((i) => i !== idx)
                        : [...selectedArr, idx];
                      setAnswer(next);
                    }}
                    className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left text-sm font-semibold transition ${
                      selected
                        ? 'border-sky-600 bg-sky-50 text-sky-950'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-sky-300'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border text-xs font-extrabold ${
                        selected ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-300 bg-white'
                      }`}
                    >
                      {selected ? '✓' : ''}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}

            {currentQ.type === 'PGK_KATEGORI' && currentQ.categoryRows && currentQ.categoryLabels && (
              <div className="overflow-hidden rounded-2xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-bold text-slate-700">
                    <tr>
                      <th className="p-3.5">Pernyataan</th>
                      {currentQ.categoryLabels.map((lbl) => (
                        <th key={lbl} className="w-28 p-3.5 text-center">
                          {lbl}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentQ.categoryRows.map((row, rIdx) => {
                      const mapVal =
                        answer && typeof answer === 'object' && !Array.isArray(answer) ? answer : {};
                      return (
                        <tr key={row.statement} className="bg-white">
                          <td className="p-3.5 text-slate-800">{row.statement}</td>
                          {currentQ.categoryLabels!.map((lbl) => {
                            const picked = mapVal[rIdx] === lbl;
                            return (
                              <td key={lbl} className="p-2 text-center">
                                <button
                                  type="button"
                                  disabled={checked}
                                  onClick={() => setAnswer({ ...mapVal, [rIdx]: lbl })}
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

          {/* Actions & Feedback */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {!checked ? (
              <button
                type="button"
                disabled={answer === undefined}
                onClick={handleCheck}
                className="rounded-2xl bg-sky-600 px-6 py-3 text-sm font-extrabold text-white hover:bg-sky-700 disabled:opacity-40"
              >
                Periksa Jawaban
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-100 px-4 py-3 text-xs font-bold text-slate-800 hover:bg-slate-200"
                >
                  <RotateCcw className="h-4 w-4" /> Ulangi Soal Ini
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-extrabold text-white hover:bg-emerald-700"
                >
                  Soal Berikutnya →
                </button>
              </>
            )}
          </div>

          {result && (
            <div
              className={`mt-5 rounded-2xl p-4 ${
                result.status === 'benar'
                  ? 'bg-emerald-50 text-emerald-950'
                  : result.status === 'sebagian'
                    ? 'bg-amber-50 text-amber-950'
                    : 'bg-orange-50 text-orange-950'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-extrabold">
                {result.status === 'benar' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <XCircle className="h-5 w-5 text-orange-600" />
                )}
                <span>
                  {result.status === 'benar'
                    ? 'Jawabanmu Benar! (+15 XP)'
                    : result.status === 'sebagian'
                      ? 'Sebagian Benar — Perhatikan semua pilihan dengan teliti!'
                      : 'Belum Tepat — Yuk simak pembahasannya!'}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed">
                <strong>Pembahasan:</strong> {currentQ.explanation}
              </p>
              <p className="mt-1 text-xs opacity-75">
                Indikator Kisi-Kisi: {currentQ.indikator}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
