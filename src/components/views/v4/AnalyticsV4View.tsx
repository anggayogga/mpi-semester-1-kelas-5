import React, { useCallback, useEffect, useState } from 'react';
import { V4AnalyticsSummary, V4LearningEvent } from '../../../types/v4';
import { SUBJECT_MAP } from '../../../data/subjects';
import { fetchAnalyticsV4Api } from '../../../services/v4Api';
import { BarChart3, RefreshCw, Sparkles, TrendingUp, Users } from 'lucide-react';

export const AnalyticsV4View: React.FC = () => {
  const [summary, setSummary] = useState<V4AnalyticsSummary | null>(null);
  const [events, setEvents] = useState<V4LearningEvent[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setError(null);
    try {
      const res = await fetchAnalyticsV4Api();
      setSummary(res.summary);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat analitik V4.');
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Learning Analytics V4 & Wawasan Guru Berbasis Data
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Statistik nyata aktivitas belajar siswa, performa kelas, indikator lemah, dan rekomendasi pedagogis langsung dari database sekolah.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAnalytics()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Segarkan Data
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {summary && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Total Siswa Aktif', value: summary.schoolOverview.totalStudents },
              { label: 'Rata-Rata Nilai Kelas', value: summary.schoolOverview.classAverageScore },
              { label: 'Tingkat Ketuntasan', value: `${summary.schoolOverview.overallMasteryRate}%` },
              { label: 'Event Belajar Tercatat', value: summary.schoolOverview.totalLearningEvents },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">{card.label}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{card.value}</p>
              </div>
            ))}
          </div>

          {/* Grounded AI Teacher Insights */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-sky-600" />
              <h3 className="text-base font-bold text-slate-900">
                Rekomendasi Pedagogis Guru (Berbasis Data Nyata SQLite)
              </h3>
            </div>
            <ul className="space-y-2 text-sm text-slate-700">
              {summary.teacherInsights.map((ins, i) => (
                <li key={i} className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5">
                  {ins}
                </li>
              ))}
            </ul>
          </section>

          {/* Class Analytics & Weak Indicators */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">Performa per Kelas</h3>
              </div>
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-2">Kelas</th>
                    <th className="py-2 pr-2">Siswa</th>
                    <th className="py-2 pr-2">Rata-rata</th>
                    <th className="py-2">Ketuntasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.classAnalytics.map((c) => (
                    <tr key={c.class_id}>
                      <td className="py-2 pr-2 font-bold text-slate-900">{c.class_name}</td>
                      <td className="py-2 pr-2 tabular-nums">{c.student_count}</td>
                      <td className="py-2 pr-2 tabular-nums font-semibold">{c.average_score}</td>
                      <td className="py-2 tabular-nums font-semibold text-emerald-700">{c.mastery_rate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-amber-600" />
                <h3 className="text-base font-bold text-slate-900">Indikator Perlu Penguatan</h3>
              </div>
              {summary.weakIndicators.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada indikator dengan capaian di bawah batas ketuntasan.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {summary.weakIndicators.map((w, i) => (
                    <li key={i} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                      <div>
                        <p className="font-bold text-slate-900">{w.materi}</p>
                        <p className="text-slate-500">{SUBJECT_MAP[w.subject_id]?.name}</p>
                      </div>
                      <span className="font-bold tabular-nums text-amber-700">{w.average_percent}%</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Students Needing Support & Events */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-sky-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Siswa Perlu Pendampingan ({summary.studentsNeedingSupport.length})
                </h3>
              </div>
              {summary.studentsNeedingSupport.length === 0 ? (
                <p className="text-xs text-slate-500">Semua siswa yang sudah diuji tuntas di atas ambang minimal.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {summary.studentsNeedingSupport.map((s) => (
                    <li key={s.student_id} className="rounded-xl border border-slate-200 p-3">
                      <div className="flex justify-between font-bold text-slate-900">
                        <span>{s.full_name}</span>
                        <span className="tabular-nums text-red-700">Rata-rata {s.average_score}</span>
                      </div>
                      <p className="mt-1 text-slate-600">{s.recommended_action}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-900">Log Aktivitas Belajar Terbaru</h3>
              {events.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Aktivitas belajar siswa (Tutor AI, Smart Assessment, MPI Studio, Tugas) akan tercatat otomatis di sini.
                </p>
              ) : (
                <ul className="space-y-1.5 max-h-64 overflow-y-auto text-xs">
                  {events.slice(0, 15).map((ev) => (
                    <li key={ev.event_id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5">
                      <span className="font-semibold text-slate-800">
                        {ev.activity} ({SUBJECT_MAP[ev.subject_id]?.shortName || ev.subject_id})
                      </span>
                      <span className="tabular-nums text-slate-500">
                        {Math.round(ev.duration_seconds / 60)} mnt
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
