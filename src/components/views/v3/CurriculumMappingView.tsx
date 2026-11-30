import React, { useEffect, useMemo, useState } from 'react';
import { AuthSession, CognitiveLevel, QuestionType, SubjectId } from '../../../types/mpi';
import { CurriculumGapReport, V3Indicator } from '../../../types/v3';
import { SUBJECTS, SUBJECT_MAP } from '../../../data/subjects';
import {
  deleteIndicatorV3Api,
  fetchIndicatorsV3Api,
  upsertIndicatorV3Api,
} from '../../../services/v3Api';
import { TeacherAuthGate } from '../TeacherAuthGate';
import { AlertTriangle, CheckCircle2, Layers, Plus, Trash2 } from 'lucide-react';

interface CurriculumMappingViewProps {
  projectId: string;
  session: AuthSession | null;
  onAuthenticated: (s: AuthSession) => void;
}

export const CurriculumMappingView: React.FC<CurriculumMappingViewProps> = ({
  projectId,
  session,
  onAuthenticated,
}) => {
  const isTeacher = session?.role === 'teacher' || session?.role === 'admin';
  const [indicators, setIndicators] = useState<V3Indicator[]>([]);
  const [matrix, setMatrix] = useState<CurriculumGapReport[]>([]);
  const [filterSubject, setFilterSubject] = useState<SubjectId | 'ALL'>('ALL');
  const [onlyUnvalidated, setOnlyUnvalidated] = useState(false);

  // Manual form state
  const [subjectId, setSubjectId] = useState<SubjectId>('bahasa-indonesia');
  const [material, setMaterial] = useState('');
  const [tp, setTp] = useState('');
  const [indicatorText, setIndicatorText] = useState('');
  const [cogLevel, setCogLevel] = useState<CognitiveLevel>('L2');
  const [qType, setQType] = useState<QuestionType>('PG');
  const [targetCount, setTargetCount] = useState(5);
  const [notice, setNotice] = useState('');

  const reload = async () => {
    const res = await fetchIndicatorsV3Api(projectId);
    setIndicators(res.indicators);
    setMatrix(res.matrix);
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const filtered = useMemo(
    () =>
      indicators.filter((ind) => {
        if (filterSubject !== 'ALL' && ind.subject_id !== filterSubject) return false;
        if (onlyUnvalidated && ind.validated) return false;
        return true;
      }),
    [indicators, filterSubject, onlyUnvalidated]
  );

  if (!isTeacher) {
    return <TeacherAuthGate session={session} onAuthenticated={onAuthenticated} />;
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!indicatorText.trim()) return;
    const res = await upsertIndicatorV3Api(
      {
        project_id: projectId,
        subject_id: subjectId,
        material: material.trim() || 'Belum Tersedia',
        tp: tp.trim() || 'Belum Tersedia',
        indicator_text: indicatorText.trim(),
        cognitive_level: cogLevel,
        question_type: qType,
        target_count: targetCount,
        validated: true,
      },
      session?.token ?? null
    );
    if (res.indicators) setIndicators(res.indicators);
    if (res.matrix) setMatrix(res.matrix);
    setMaterial('');
    setTp('');
    setIndicatorText('');
    setNotice('Indikator baru ditambahkan dan tervalidasi dalam matriks kurikulum.');
  };

  const handleToggleValidate = async (ind: V3Indicator) => {
    const res = await upsertIndicatorV3Api(
      {
        ...ind,
        validated: !ind.validated,
      },
      session?.token ?? null
    );
    if (res.indicators) setIndicators(res.indicators);
    if (res.matrix) setMatrix(res.matrix);
  };

  const handleDelete = async (id: string) => {
    const res = await deleteIndicatorV3Api(projectId, id, session?.token ?? null);
    if (res.indicators) setIndicators(res.indicators);
    if (res.matrix) setMatrix(res.matrix);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
          Agent 2 · Curriculum Mapping & Gap Detector
        </div>
        <h1 className="mt-1 text-xl font-bold text-slate-900">
          Matriks Pemetaan Indikator, TP & Cakupan Soal ASAS
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Memastikan seluruh 11 mata pelajaran memiliki sebaran indikator, level kognitif (L1–L4), serta mendeteksi kekosongan TP sebelum soal diproduksi.
        </p>
        {notice && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
            {notice}
          </div>
        )}
      </section>

      {/* Coverage Matrix Grid */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Layers className="h-4 w-4 text-sky-600" /> Matriks Cakupan 11 Mata Pelajaran
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
              <tr>
                <th className="p-3">Mata Pelajaran</th>
                <th className="p-3 text-center">Indikator</th>
                <th className="p-3 text-center">Target Soal</th>
                <th className="p-3 text-center">L1 / L2 / L3 / L4</th>
                <th className="p-3 text-center">PG / MCMA / Kat</th>
                <th className="p-3">Deteksi Gap / Peringatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {matrix.map((row) => (
                <tr key={row.subjectId} className="hover:bg-slate-50/70">
                  <td className="p-3 font-bold text-slate-900">{row.subjectName}</td>
                  <td className="tabular-nums p-3 text-center font-bold">{row.totalIndicators}</td>
                  <td className="tabular-nums p-3 text-center font-bold text-sky-700">
                    {row.totalTargetQuestions}
                  </td>
                  <td className="tabular-nums p-3 text-center text-slate-600">
                    {row.cognitiveCounts.L1} / {row.cognitiveCounts.L2} / {row.cognitiveCounts.L3} /{' '}
                    {row.cognitiveCounts.L4}
                  </td>
                  <td className="tabular-nums p-3 text-center text-slate-600">
                    {row.formatCounts.PG} / {row.formatCounts.PGK_MCMA} /{' '}
                    {row.formatCounts.PGK_KATEGORI}
                  </td>
                  <td className="p-3">
                    {row.unrepresentedObjectives.length === 0 && row.missingInfoCount === 0 ? (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Lengkap
                      </span>
                    ) : (
                      <div className="space-y-0.5 text-[11px] font-semibold text-amber-800">
                        {row.missingInfoCount > 0 && (
                          <div>{row.missingInfoCount} indikator info belum lengkap</div>
                        )}
                        {row.unrepresentedObjectives.map((u) => (
                          <div key={u} className="flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" /> {u}
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Tambah Indikator */}
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-4"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-sky-600" /> Tambah Indikator Kisi-Kisi
          </div>
          <label className="block text-xs font-bold text-slate-700">
            Mata Pelajaran
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value as SubjectId)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <input
            type="text"
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
            placeholder="Materi Pokok (mis. Gaya & Gerak)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={tp}
            onChange={(e) => setTp(e.target.value)}
            placeholder="Tujuan Pembelajaran (TP)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <textarea
            rows={3}
            required
            value={indicatorText}
            onChange={(e) => setIndicatorText(e.target.value)}
            placeholder="Rumusan indikator soal..."
            className="w-full rounded-xl border border-slate-200 p-3 text-xs"
          />
          <div className="grid grid-cols-3 gap-2">
            <select
              value={cogLevel}
              onChange={(e) => setCogLevel(e.target.value as CognitiveLevel)}
              className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-bold"
            >
              <option value="L1">L1</option>
              <option value="L2">L2</option>
              <option value="L3">L3</option>
              <option value="L4">L4</option>
            </select>
            <select
              value={qType}
              onChange={(e) => setQType(e.target.value as QuestionType)}
              className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-bold"
            >
              <option value="PG">PG</option>
              <option value="PGK_MCMA">MCMA</option>
              <option value="PGK_KATEGORI">Kategori</option>
            </select>
            <input
              type="number"
              min={1}
              max={25}
              value={targetCount}
              onChange={(e) => setTargetCount(Number(e.target.value))}
              className="rounded-xl border border-slate-200 px-2 py-2 text-xs font-bold"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-sky-600 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700"
          >
            Simpan Indikator
          </button>
        </form>

        {/* Daftar Indikator */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-900">
              Daftar Indikator Kisi-Kisi ({filtered.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value as SubjectId | 'ALL')}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold"
              >
                <option value="ALL">Semua Mapel</option>
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortName}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={onlyUnvalidated}
                  onChange={(e) => setOnlyUnvalidated(e.target.checked)}
                />
                Belum Divalidasi
              </label>
            </div>
          </div>

          <div className="mt-4 max-h-[460px] space-y-2.5 overflow-y-auto pr-1">
            {filtered.map((ind) => (
              <div
                key={ind.indicator_id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 font-bold text-sky-800">
                    <span>{SUBJECT_MAP[ind.subject_id]?.shortName}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-700">{ind.material}</span>
                    <span className="text-slate-400">·</span>
                    <span>
                      {ind.cognitive_level} · {ind.question_type} ({ind.target_count} soal)
                    </span>
                  </div>
                  <p className="mt-1 font-semibold text-slate-900">{ind.indicator_text}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    TP: {ind.tp} · Sumber: {ind.source_document} (hal. {ind.source_page})
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleValidate(ind)}
                    className={`rounded-lg px-2.5 py-1.5 font-bold ${
                      ind.validated
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {ind.validated ? 'Tervalidasi' : 'Validasi'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(ind.indicator_id)}
                    aria-label="Hapus indikator"
                    className="rounded-lg bg-white p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
