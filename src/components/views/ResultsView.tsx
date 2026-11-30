import React, { useMemo } from 'react';
import { EvaluationAttempt, StudentRecord, SubjectId } from '../../types/mpi';
import { V3AdaptiveConfig } from '../../types/v3';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import { getDefaultSubjectEnrollment, KKM_SCORE, SUBJECT_ORDER } from '../../utils/scoring';
import {
  buildIndicatorMasteryTable,
  classifyAdaptiveTier,
  DEFAULT_ADAPTIVE_CONFIG,
} from '../../agents/contentAgents';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Compass,
  Layers,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

interface ResultsViewProps {
  student: StudentRecord;
  attempts: EvaluationAttempt[];
  adaptiveConfig?: V3AdaptiveConfig | null;
  onGoToLearning: (subjectId: SubjectId) => void;
  onGoToEvaluation: (subjectId: SubjectId) => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  student,
  attempts,
  adaptiveConfig,
  onGoToLearning,
  onGoToEvaluation,
}) => {
  const enrolledSubjectOrder = SUBJECT_ORDER.filter((sid) =>
    getDefaultSubjectEnrollment(student.religion, sid)
  );
  const enrolledSubjects = SUBJECTS.filter((s) =>
    getDefaultSubjectEnrollment(student.religion, s.id)
  );

  const myAttempts = attempts
    .filter((a) => a.studentId === student.id)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

  const latestBySubject: Partial<Record<SubjectId, EvaluationAttempt>> = {};
  for (const att of myAttempts) {
    if (!latestBySubject[att.subjectId]) {
      latestBySubject[att.subjectId] = att;
    }
  }

  const scoredValues = Object.values(latestBySubject).map((a) => a.score);
  const averageScore =
    scoredValues.length > 0
      ? Math.round(scoredValues.reduce((sum, s) => sum + s, 0) / scoredValues.length)
      : 0;

  const adaptivePlan = useMemo(
    () =>
      scoredValues.length > 0
        ? classifyAdaptiveTier(averageScore, adaptiveConfig ?? DEFAULT_ADAPTIVE_CONFIG)
        : null,
    [averageScore, scoredValues.length, adaptiveConfig]
  );

  const indicatorMastery = useMemo(() => buildIndicatorMasteryTable(myAttempts), [myAttempts]);

  const allTopicStats = myAttempts.flatMap((a) =>
    a.materiBreakdown.map((m) => ({ ...m, subjectId: a.subjectId }))
  );
  const mastered = allTopicStats.filter((t) => t.percentage >= KKM_SCORE).slice(0, 6);
  const needWork = allTopicStats.filter((t) => t.percentage < KKM_SCORE).slice(0, 6);

  const chartWidth = Math.max(760, 80 + enrolledSubjectOrder.length * 86);

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Laporan Hasil Belajar — {student.full_name}
            </h2>
            <p className="text-xs text-slate-600">
              Rekap nilai evaluasi ASAS ({enrolledSubjectOrder.length} mata pelajaran aktif),
              penguasaan per indikator, dan jalur belajar adaptif (Agent 8 & 9).
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="rounded-xl border border-slate-200 bg-sky-50/70 px-5 py-3 text-center">
              <div className="text-[11px] font-bold text-sky-800">Rata-rata Nilai</div>
              <div className="tabular-nums text-2xl font-bold text-sky-900">
                {scoredValues.length > 0 ? averageScore : '-'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-emerald-50/70 px-5 py-3 text-center">
              <div className="text-[11px] font-bold text-emerald-800">Mapel Diuji</div>
              <div className="tabular-nums text-2xl font-bold text-emerald-900">
                {scoredValues.length} / {enrolledSubjectOrder.length}
              </div>
            </div>
          </div>
        </div>

        {/* Adaptive Learning Path Banner */}
        {adaptivePlan && (
          <div className="mt-5 rounded-2xl border border-sky-200 bg-sky-50/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Sparkles className="h-4 w-4 text-sky-600" />
                <span>
                  Jalur Belajar Adaptif: {adaptivePlan.label}
                </span>
              </div>
              <span className="tabular-nums text-xs font-bold text-slate-600">
                Ambang: Pengayaan ≥ {adaptiveConfig?.enrichment_min ?? 85} · Penguatan ≥{' '}
                {adaptiveConfig?.penguatan_min ?? 70} · Remedial &lt;{' '}
                {adaptiveConfig?.penguatan_min ?? 70}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-700">{adaptivePlan.recommendation}</p>
          </div>
        )}
      </div>

      {/* SVG Bar Chart Per Mata Pelajaran */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-sky-600" />
            <h3 className="text-base font-bold text-slate-900">
              Grafik Capaian {enrolledSubjectOrder.length} Mata Pelajaran
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            {student.religion === 'Kristen' ? 'Agama: PAK (Kristen)' : 'Agama: PAI (Islam)'}
          </span>
        </div>
        <div className="mt-4 overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartWidth} 220`}
            className="w-full min-w-[680px]"
            role="img"
            aria-label="Grafik nilai mata pelajaran"
          >
            <line x1="40" y1="168" x2={chartWidth - 20} y2="168" stroke="#CBD5E1" strokeWidth="1.5" />
            <line
              x1="40"
              y1={168 - KKM_SCORE * 1.3}
              x2={chartWidth - 20}
              y2={168 - KKM_SCORE * 1.3}
              stroke="#D97706"
              strokeDasharray="5 4"
              strokeWidth="1.5"
            />
            <text
              x={chartWidth - 24}
              y={162 - KKM_SCORE * 1.3}
              textAnchor="end"
              fill="#B45309"
              fontSize="10"
              fontWeight="700"
            >
              KKM 75
            </text>

            {enrolledSubjectOrder.map((sid, idx) => {
              const att = latestBySubject[sid];
              const score = att?.score ?? 0;
              const h = score * 1.3;
              const x = 52 + idx * 86;
              const fill = !att ? '#E2E8F0' : score >= KKM_SCORE ? '#059669' : '#EA580C';
              return (
                <g key={sid}>
                  <rect x={x} y={168 - h} width="46" height={Math.max(4, h)} rx="6" fill={fill} />
                  <text
                    x={x + 23}
                    y={160 - h}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {att ? score : '-'}
                  </text>
                  <text
                    x={x + 23}
                    y="190"
                    textAnchor="middle"
                    fill="#334155"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {SUBJECT_MAP[sid].shortName}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Indicator Mastery Table (Agent 9) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-sky-600" />
          <h3 className="text-base font-bold text-slate-900">
            Tabel Penguasaan Per Indikator Kisi-Kisi
          </h3>
        </div>
        <div className="mt-4 overflow-x-auto">
          {indicatorMastery.length === 0 ? (
            <p className="text-xs text-slate-500">
              Kerjakan evaluasi ASAS untuk melihat analisis penguasaan tiap indikator kisi-kisi.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
                <tr>
                  <th className="p-3">Indikator / Materi</th>
                  <th className="p-3">Mapel</th>
                  <th className="p-3 text-center">Jumlah Soal</th>
                  <th className="p-3 text-center">Benar</th>
                  <th className="p-3 text-center">Salah</th>
                  <th className="p-3 text-center">Mastery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {indicatorMastery.map((row) => (
                  <tr key={`${row.subjectId}-${row.indikator}`}>
                    <td className="p-3 font-bold text-slate-900">{row.indikator}</td>
                    <td className="p-3 text-slate-600">{SUBJECT_MAP[row.subjectId]?.shortName}</td>
                    <td className="tabular-nums p-3 text-center">{row.totalQuestions}</td>
                    <td className="tabular-nums p-3 text-center font-bold text-emerald-700">
                      {row.correctCount}
                    </td>
                    <td className="tabular-nums p-3 text-center font-bold text-orange-700">
                      {row.wrongCount}
                    </td>
                    <td
                      className={`tabular-nums p-3 text-center font-extrabold ${
                        row.masteryPercent >= (adaptiveConfig?.enrichment_min ?? 85)
                          ? 'text-emerald-700'
                          : row.masteryPercent >= (adaptiveConfig?.penguatan_min ?? 70)
                            ? 'text-sky-700'
                            : 'text-orange-700'
                      }`}
                    >
                      {row.masteryPercent}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Kompetensi Dikuasai vs Belum Dikuasai */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
            <h3 className="text-base font-bold text-slate-900">Kompetensi yang Sudah Dikuasai</h3>
          </div>
          <div className="mt-4 space-y-2.5">
            {mastered.length === 0 ? (
              <p className="text-xs text-slate-500">
                Kerjakan Evaluasi ASAS untuk melihat daftar kompetensi yang sudah tuntas.
              </p>
            ) : (
              mastered.map((item) => (
                <div
                  key={`${item.subjectId}-${item.materi}`}
                  className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{item.materi}</div>
                    <div className="text-slate-600">{SUBJECT_MAP[item.subjectId].shortName}</div>
                  </div>
                  <span className="tabular-nums font-bold text-emerald-700">{item.percentage}%</span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
            <h3 className="text-base font-bold text-slate-900">Kompetensi yang Perlu Dikuatkan</h3>
          </div>
          <div className="mt-4 space-y-2.5">
            {needWork.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
                Tidak ada kompetensi di bawah KKM dari riwayat ujian terakhir. Pertahankan prestasimu!
              </div>
            ) : (
              needWork.map((item) => (
                <div
                  key={`${item.subjectId}-${item.materi}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{item.materi}</div>
                    <div className="text-slate-600">{SUBJECT_MAP[item.subjectId].shortName}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums font-bold text-amber-800">{item.percentage}%</span>
                    <button
                      type="button"
                      onClick={() => onGoToLearning(item.subjectId)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-sky-700 hover:bg-sky-50"
                    >
                      Pelajari
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Rekomendasi Belajar & Riwayat Evaluasi */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-sky-600" />
          <h3 className="text-base font-bold text-slate-900">Riwayat Evaluasi & Rekomendasi</h3>
        </div>

        <div className="mt-4 overflow-x-auto">
          {myAttempts.length === 0 ? (
            <div className="rounded-xl bg-slate-50 p-5 text-sm text-slate-600">
              Belum ada riwayat evaluasi. Yuk coba evaluasi pada salah satu mata pelajaran!
              <div className="mt-3 flex flex-wrap gap-2">
                {enrolledSubjects.slice(0, 4).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onGoToEvaluation(s.id)}
                    className="rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white"
                  >
                    Ujian {s.shortName}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-bold text-slate-600">
                <tr>
                  <th className="py-3 pr-4">Mata Pelajaran</th>
                  <th className="py-3 pr-4">Tanggal</th>
                  <th className="py-3 pr-4">Benar / Total</th>
                  <th className="py-3 pr-4">Nilai</th>
                  <th className="py-3">Jalur Adaptif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myAttempts.map((att) => {
                  const tierInfo = classifyAdaptiveTier(
                    att.score,
                    adaptiveConfig ?? DEFAULT_ADAPTIVE_CONFIG
                  );
                  const isPass = att.score >= KKM_SCORE;
                  return (
                    <tr key={att.id}>
                      <td className="py-3 pr-4 font-bold text-slate-900">
                        {SUBJECT_MAP[att.subjectId].name}
                        {att.isRemedial ? ' (Remedial)' : ''}
                      </td>
                      <td className="tabular-nums py-3 pr-4 text-xs text-slate-600">
                        {new Date(att.submittedAt).toLocaleDateString('id-ID')}
                      </td>
                      <td className="tabular-nums py-3 pr-4 text-xs font-semibold text-slate-700">
                        {att.correctCount} benar · {att.partialCount} sebagian · {att.wrongCount} salah
                      </td>
                      <td
                        className={`tabular-nums py-3 pr-4 font-bold ${
                          isPass ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {att.score}
                      </td>
                      <td className="py-3 text-xs">
                        {isPass ? (
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                            <TrendingUp className="h-3.5 w-3.5" /> {tierInfo.tier}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onGoToLearning(att.subjectId)}
                            className="font-bold text-amber-800 underline"
                          >
                            {tierInfo.tier} — Pelajari kembali materi
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
