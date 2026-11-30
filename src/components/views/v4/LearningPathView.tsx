import React, { useCallback, useEffect, useState } from 'react';
import { AuthSession, StudentRecord, SubjectId } from '../../../types/mpi';
import { V4LearningPath, V4LearningPathThresholds } from '../../../types/v4';
import { SUBJECTS, SUBJECT_MAP } from '../../../data/subjects';
import {
  fetchLearningPathV4Api,
  updateLearningPathThresholdsV4Api,
} from '../../../services/v4Api';
import { classifyMasteryTierV4 } from '../../../engines/learningPathEngine';
import { CheckCircle2, Compass, Lock, PlayCircle, Sparkles } from 'lucide-react';

interface LearningPathViewProps {
  session: AuthSession | null;
  student: StudentRecord;
  selectedSubject: SubjectId;
  onSelectSubject: (subjectId: SubjectId) => void;
}

export const LearningPathView: React.FC<LearningPathViewProps> = ({
  session,
  student,
  selectedSubject,
  onSelectSubject,
}) => {
  const [pathData, setPathData] = useState<V4LearningPath | null>(null);
  const [thresholds, setThresholds] = useState<V4LearningPathThresholds>({
    mastered_min: 90,
    strong_min: 80,
    developing_min: 70,
  });
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  const loadPath = useCallback(async () => {
    try {
      const res = await fetchLearningPathV4Api(student.student_id, selectedSubject);
      setPathData(res.learningPath);
      setThresholds(res.thresholds);
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat Learning Path.' });
    }
  }, [student.student_id, selectedSubject]);

  useEffect(() => {
    void loadPath();
  }, [loadPath]);

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const res = await updateLearningPathThresholdsV4Api(session?.token, thresholds);
      setThresholds(res.thresholds);
      await loadPath();
      setNotice({ type: 'ok', text: 'Ambang batas ketuntasan Jalur Belajar berhasil diperbarui.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan ambang batas.' });
    }
  };

  const tierInfo = pathData ? classifyMasteryTierV4(pathData.average_score, thresholds) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Jalur Belajar Individu (Individual Learning Path)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Peta perjalanan belajar personal untuk <strong>{student.full_name}</strong> dengan rekomendasi adaptif berbasis capaian nyata.
          </p>
        </div>

        <select
          value={selectedSubject}
          onChange={(e) => onSelectSubject(e.target.value as SubjectId)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
        >
          {SUBJECTS.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {pathData && tierInfo && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Mata Pelajaran</p>
            <p className="mt-1 text-base font-bold text-slate-900">
              {SUBJECT_MAP[pathData.subject_id]?.name}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Status Penguasaan</p>
            <p className="mt-1 text-base font-bold text-sky-700">{tierInfo.label}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Skor Capaian Terakhir</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
              {pathData.average_score}
            </p>
          </div>
        </div>
      )}

      {/* Visual 7-Node Journey Map */}
      {pathData && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-sky-600" />
            <h3 className="text-base font-bold text-slate-900">
              Peta Perjalanan Belajar 7 Tahap
            </h3>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {pathData.nodes.map((node) => {
              const isDone = node.status === 'COMPLETED' || node.status === 'MASTERED';
              const isLocked = node.status === 'LOCKED';
              return (
                <div
                  key={node.node_id}
                  className={`rounded-2xl border p-4 space-y-2 ${
                    node.status === 'MASTERED'
                      ? 'border-emerald-300 bg-emerald-50/50'
                      : isDone
                        ? 'border-sky-200 bg-sky-50/40'
                        : isLocked
                          ? 'border-slate-200 bg-slate-50 opacity-75'
                          : 'border-amber-200 bg-amber-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                      {node.status}
                    </span>
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : isLocked ? (
                      <Lock className="h-4 w-4 text-slate-400" />
                    ) : (
                      <PlayCircle className="h-4 w-4 text-amber-600" />
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{node.title}</h4>
                  <p className="text-xs text-slate-600">{node.description}</p>
                  <div className="pt-1">
                    <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                      <span>Progres</span>
                      <span className="tabular-nums">{node.mastery_score}%</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-sky-600"
                        style={{ width: `${Math.min(100, node.mastery_score)}%` }}
                      />
                    </div>
                  </div>
                  <p className="rounded-lg bg-white/90 px-2.5 py-2 text-[11px] font-medium text-slate-700 border border-slate-200/70">
                    Saran Aksi: {node.recommended_action}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Teacher Configurable Thresholds */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-emerald-600" />
          <h3 className="text-base font-bold text-slate-900">
            Konfigurasi Ambang Ketuntasan Jalur Belajar
          </h3>
        </div>
        <form onSubmit={handleSaveThresholds} className="grid gap-3 sm:grid-cols-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Mastered Minimal</label>
            <input
              type="number"
              disabled={!isTeacherOrAdmin}
              value={thresholds.mastered_min}
              onChange={(e) => setThresholds({ ...thresholds, mastered_min: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Strong Minimal</label>
            <input
              type="number"
              disabled={!isTeacherOrAdmin}
              value={thresholds.strong_min}
              onChange={(e) => setThresholds({ ...thresholds, strong_min: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Developing Minimal</label>
            <input
              type="number"
              disabled={!isTeacherOrAdmin}
              value={thresholds.developing_min}
              onChange={(e) => setThresholds({ ...thresholds, developing_min: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          {isTeacherOrAdmin && (
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Simpan Ambang
            </button>
          )}
        </form>
      </section>
    </div>
  );
};
