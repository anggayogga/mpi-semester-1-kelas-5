import React, { useEffect, useMemo, useState } from 'react';
import {
  AuthSession,
  EnrichmentPlan,
  EvaluationAttempt,
  RemedialPlan,
  StudentRecord,
  SubjectId,
} from '../../types/mpi';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import { buildClassGradebook, getDefaultSubjectEnrollment, KKM_SCORE, SUBJECT_ORDER } from '../../utils/scoring';
import {
  deleteEnrichmentPlanApi,
  deleteRemedialPlanApi,
  fetchEnrichmentPlansApi,
  fetchRemedialPlansApi,
  upsertEnrichmentPlanApi,
  upsertRemedialPlanApi,
} from '../../services/api';
import { TeacherAuthGate } from './TeacherAuthGate';
import { Award, CheckCircle2, ClipboardList, Plus, Trash2, TrendingUp, X } from 'lucide-react';

interface RemedialEnrichmentViewProps {
  students: StudentRecord[];
  attempts: EvaluationAttempt[];
  session: AuthSession | null;
  onAuthenticated: (session: AuthSession) => void;
}

export const RemedialEnrichmentView: React.FC<RemedialEnrichmentViewProps> = ({
  students,
  attempts,
  session,
  onAuthenticated,
}) => {
  const [remedialPlans, setRemedialPlans] = useState<RemedialPlan[]>([]);
  const [enrichmentPlans, setEnrichmentPlans] = useState<EnrichmentPlan[]>([]);
  const [tab, setTab] = useState<'remedial' | 'enrichment'>('remedial');
  const [notice, setNotice] = useState('');
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Remedial form
  const [remStudentId, setRemStudentId] = useState(students[0]?.student_id ?? '');
  const [remSubject, setRemSubject] = useState<SubjectId>('matematika');
  const [remTopic, setRemTopic] = useState('Pecahan & Operasi Hitung');
  const [remScore, setRemScore] = useState('64');
  const [remAction, setRemAction] = useState('Pendampingan latihan bertahap dan diskusi contoh visual');
  const [remPostScore, setRemPostScore] = useState('');

  // Enrichment form
  const [enrStudentId, setEnrStudentId] = useState(students[0]?.student_id ?? '');
  const [enrSubject, setEnrSubject] = useState<SubjectId>('ipas');
  const [enrTopic, setEnrTopic] = useState('Proyek Investigasi Energi & Ekosistem');
  const [enrActivity, setEnrActivity] = useState('Menyusun laporan mini-riset & presentasi teman sebaya');

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  const loadPlans = async () => {
    const [rem, enr] = await Promise.all([fetchRemedialPlansApi(), fetchEnrichmentPlansApi()]);
    setRemedialPlans(rem);
    setEnrichmentPlans(enr);
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const gradebook = useMemo(() => buildClassGradebook(students, attempts), [students, attempts]);

  // Auto-detect remedial & enrichment candidates across all 11 subjects respecting religion
  const autoRemedialCandidates = useMemo(() => {
    const list: Array<{
      student: StudentRecord;
      subjectId: SubjectId;
      score: number;
    }> = [];
    for (const st of students) {
      const row = gradebook.find((g) => g.studentId === st.student_id);
      if (!row) continue;
      for (const sid of SUBJECT_ORDER) {
        if (!getDefaultSubjectEnrollment(st.religion, sid)) continue;
        const sc = row.scores[sid];
        if (sc !== undefined && sc < KKM_SCORE) {
          list.push({ student: st, subjectId: sid, score: sc });
        }
      }
    }
    return list;
  }, [students, gradebook]);

  const autoEnrichmentCandidates = useMemo(() => {
    const list: Array<{ student: StudentRecord; average: number }> = [];
    for (const st of students) {
      const row = gradebook.find((g) => g.studentId === st.student_id);
      if (row && row.average !== null && row.average >= KKM_SCORE && row.needsRemedialCount === 0) {
        list.push({ student: st, average: row.average });
      }
    }
    return list;
  }, [students, gradebook]);

  const studentName = (id: string) =>
    students.find((s) => s.student_id === id)?.full_name ?? id;

  const handleSaveRemedial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTeacherOrAdmin || !session?.token) {
      setShowAuthModal(true);
      return;
    }
    const postVal = remPostScore ? Number(remPostScore) : null;
    const res = await upsertRemedialPlanApi(
      {
        student_id: remStudentId,
        subject_id: remSubject,
        weak_materi: remTopic.trim(),
        current_score: Number(remScore) || 64,
        target_score: KKM_SCORE,
        strategy: remAction.trim(),
        follow_up_score: postVal,
        status: postVal !== null && postVal >= KKM_SCORE ? 'COMPLETED' : 'IN_PROGRESS',
      },
      session.token
    );
    if (res.error) setNotice(res.error);
    else {
      await loadPlans();
      setNotice('Rencana remedial berhasil disimpan.');
    }
  };

  const handleMarkRemedialPassed = async (plan: RemedialPlan) => {
    if (!session?.token) return;
    await upsertRemedialPlanApi(
      {
        plan_id: plan.plan_id,
        student_id: plan.student_id,
        subject_id: plan.subject_id,
        weak_materi: plan.weak_materi,
        current_score: plan.current_score,
        target_score: plan.target_score,
        strategy: plan.strategy,
        follow_up_score: Math.max(KKM_SCORE, plan.follow_up_score ?? 80),
        status: 'COMPLETED',
      },
      session.token
    );
    await loadPlans();
  };

  const handleSaveEnrichment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTeacherOrAdmin || !session?.token) {
      setShowAuthModal(true);
      return;
    }
    const stRow = gradebook.find((g) => g.studentId === enrStudentId);
    const currentScore = stRow?.scores[enrSubject] ?? stRow?.average ?? 85;
    const res = await upsertEnrichmentPlanApi(
      {
        student_id: enrStudentId,
        subject_id: enrSubject,
        challenge_topic: enrTopic.trim(),
        current_score: currentScore,
        activity_description: enrActivity.trim(),
        status: 'IN_PROGRESS',
      },
      session.token
    );
    if (res.error) setNotice(res.error);
    else {
      await loadPlans();
      setNotice('Program pengayaan berhasil disimpan.');
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-sky-700">
              Pusat Tindak Lanjut Evaluasi ASAS · KKM {KKM_SCORE}
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Program Remedial & Pengayaan Kelas V
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Deteksi otomatis siswa yang memerlukan pendampingan remedial (&lt; {KKM_SCORE}) atau
              tantangan pengayaan (&ge; {KKM_SCORE}) beserta pemantauan nilai tindak lanjut.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab('remedial')}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-bold transition ${
                tab === 'remedial' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Remedial ({remedialPlans.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('enrichment')}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-bold transition ${
                tab === 'enrichment' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Pengayaan ({enrichmentPlans.length})
            </button>
          </div>
        </div>

        {notice && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')}>
              Tutup
            </button>
          </div>
        )}
      </section>

      {tab === 'remedial' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-amber-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Kandidat Remedial Otomatis (&lt; {KKM_SCORE})
                </h2>
              </div>
              {autoRemedialCandidates.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  Belum ada nilai di bawah KKM {KKM_SCORE}. Siswa baru terdeteksi otomatis setelah
                  mengerjakan Evaluasi ASAS.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {autoRemedialCandidates.map((item) => (
                    <div
                      key={`${item.student.student_id}-${item.subjectId}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900">{item.student.full_name}</span>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span className="text-slate-700">
                          {SUBJECT_MAP[item.subjectId].shortName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-bold text-amber-800">
                          Nilai {item.score}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setRemStudentId(item.student.student_id);
                            setRemSubject(item.subjectId);
                            setRemScore(String(item.score));
                          }}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-sky-700 border border-slate-200 hover:bg-sky-50"
                        >
                          Buatkan Rencana
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold text-slate-900">
                Daftar Rencana Remedial Tersimpan ({remedialPlans.length})
              </h2>
              {remedialPlans.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">Belum ada rencana remedial tersimpan.</p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {remedialPlans.map((plan) => (
                    <div
                      key={plan.plan_id}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900">
                            {studentName(plan.student_id)} · {SUBJECT_MAP[plan.subject_id]?.shortName}
                          </div>
                          <div className="mt-0.5 font-semibold text-sky-700">{plan.weak_materi}</div>
                        </div>
                        <div className="flex items-center gap-2 tabular-nums">
                          <span
                            className={`font-bold ${
                              plan.status === 'COMPLETED' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {plan.status}
                          </span>
                          {isTeacherOrAdmin && plan.status !== 'COMPLETED' && (
                            <button
                              type="button"
                              onClick={() => handleMarkRemedialPassed(plan)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Tuntas
                            </button>
                          )}
                          {isTeacherOrAdmin && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!session?.token) return;
                                await deleteRemedialPlanApi(plan.plan_id, session.token);
                                await loadPlans();
                              }}
                              aria-label="Hapus rencana remedial"
                              className="rounded-lg border border-slate-200 bg-white p-1 text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="mt-1.5 text-slate-600">{plan.strategy}</p>
                      <div className="mt-2 flex gap-4 text-[11px] text-slate-500 tabular-nums">
                        <span>Nilai Awal: {plan.current_score}</span>
                        <span>Nilai Ulang: {plan.follow_up_score ?? '-'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
            {!isTeacherOrAdmin ? (
              <TeacherAuthGate
                title="Tambah Rencana Remedial"
                subtitle="Masuk sebagai Guru Kelas untuk mencatat rencana pendampingan remedial"
                session={session}
                onAuthenticated={onAuthenticated}
              />
            ) : (
              <form onSubmit={handleSaveRemedial} className="space-y-3">
                <h2 className="text-base font-bold text-slate-900">Catat Program Remedial</h2>
                <label className="block text-xs font-bold text-slate-700">
                  Siswa
                  <select
                    value={remStudentId}
                    onChange={(e) => setRemStudentId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    {students.map((s) => (
                      <option key={s.student_id} value={s.student_id}>
                        {s.full_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Mata Pelajaran
                  <select
                    value={remSubject}
                    onChange={(e) => setRemSubject(e.target.value as SubjectId)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Topik / Indikator Remedial
                  <input
                    type="text"
                    required
                    value={remTopic}
                    onChange={(e) => setRemTopic(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Nilai Awal
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={remScore}
                      onChange={(e) => setRemScore(e.target.value)}
                      className="tabular-nums mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-700">
                    Nilai Ulang (Opsional)
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={remPostScore}
                      onChange={(e) => setRemPostScore(e.target.value)}
                      placeholder="Kosong jika belum"
                      className="tabular-nums mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </label>
                </div>
                <label className="block text-xs font-bold text-slate-700">
                  Langkah Pendampingan Guru
                  <textarea
                    rows={3}
                    value={remAction}
                    onChange={(e) => setRemAction(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-xs"
                  />
                </label>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 py-2.5 text-xs font-bold text-white hover:bg-sky-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Simpan Rencana Remedial
                </button>
              </form>
            )}
          </section>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Siswa Siap Pengayaan (&ge; {KKM_SCORE})
                </h2>
              </div>
              {autoEnrichmentCandidates.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  Belum ada siswa yang menyelesaikan ujian dengan nilai di atas KKM.
                </p>
              ) : (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {autoEnrichmentCandidates.map((item) => (
                    <div
                      key={item.student.student_id}
                      className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs"
                    >
                      <span className="font-bold text-slate-900">{item.student.full_name}</span>
                      <span className="tabular-nums font-bold text-emerald-800">
                        Rata-rata {item.average}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-sky-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Rencana Pengayaan Aktif ({enrichmentPlans.length})
                </h2>
              </div>
              {enrichmentPlans.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">Belum ada rencana pengayaan.</p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {enrichmentPlans.map((plan) => (
                    <div
                      key={plan.plan_id}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900">
                            {studentName(plan.student_id)} · {SUBJECT_MAP[plan.subject_id]?.shortName}
                          </div>
                          <div className="mt-0.5 font-semibold text-emerald-700">
                            {plan.challenge_topic}
                          </div>
                        </div>
                        {isTeacherOrAdmin && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!session?.token) return;
                              await deleteEnrichmentPlanApi(plan.plan_id, session.token);
                              await loadPlans();
                            }}
                            aria-label="Hapus rencana pengayaan"
                            className="rounded-lg border border-slate-200 bg-white p-1 text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-slate-600">{plan.activity_description}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
            {!isTeacherOrAdmin ? (
              <TeacherAuthGate
                title="Tambah Program Pengayaan"
                subtitle="Masuk sebagai Guru Kelas untuk menyusun tantangan pengayaan siswa"
                session={session}
                onAuthenticated={onAuthenticated}
              />
            ) : (
              <form onSubmit={handleSaveEnrichment} className="space-y-3">
                <h2 className="text-base font-bold text-slate-900">Catat Program Pengayaan</h2>
                <label className="block text-xs font-bold text-slate-700">
                  Siswa
                  <select
                    value={enrStudentId}
                    onChange={(e) => setEnrStudentId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    {students.map((s) => (
                      <option key={s.student_id} value={s.student_id}>
                        {s.full_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Mata Pelajaran
                  <select
                    value={enrSubject}
                    onChange={(e) => setEnrSubject(e.target.value as SubjectId)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Topik Pengayaan
                  <input
                    type="text"
                    required
                    value={enrTopic}
                    onChange={(e) => setEnrTopic(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Aktivitas Tantangan / Proyek
                  <textarea
                    rows={3}
                    value={enrActivity}
                    onChange={(e) => setEnrActivity(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-xs"
                  />
                </label>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Simpan Program Pengayaan
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      {showAuthModal && !isTeacherOrAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md">
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              aria-label="Tutup login guru"
              className="absolute right-4 top-4 z-10 rounded-lg bg-slate-100 p-1.5 text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
            <TeacherAuthGate
              session={session}
              onAuthenticated={(sess) => {
                onAuthenticated(sess);
                setShowAuthModal(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
