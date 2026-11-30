import React, { useEffect, useState } from 'react';
import {
  AuthSession,
  GroupingMode,
  GroupProject,
  StudentGroup,
  StudentRecord,
  SubjectId,
} from '../../types/mpi';
import { GeneratedGroupDraft } from '../../utils/grouping';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import {
  approveGroupsApi,
  deleteGroupApi,
  fetchGroupsApi,
  generateGroupDraftsApi,
  updateGroupApi,
  upsertGroupProjectApi,
} from '../../services/api';
import { TeacherAuthGate } from './TeacherAuthGate';
import {
  CheckCircle2,
  FolderKanban,
  Plus,
  Shuffle,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

interface GroupingEngineViewProps {
  students: StudentRecord[];
  session: AuthSession | null;
  onAuthenticated: (session: AuthSession) => void;
}

const MODE_OPTIONS: Array<{ value: GroupingMode; label: string; desc: string }> = [
  { value: 'heterogeneous', label: 'Heterogen (Campur Kemampuan)', desc: 'Menyeimbangkan nilai tinggi & perlu bimbingan di setiap kelompok' },
  { value: 'homogeneous', label: 'Homogen (Level Setara)', desc: 'Mengelompokkan siswa dengan capaian nilai yang berdekatan' },
  { value: 'remedial', label: 'Fokus Remedial (< KKM 75)', desc: 'Membentuk kelompok pendampingan intensif untuk siswa di bawah KKM' },
  { value: 'enrichment', label: 'Fokus Pengayaan (>= KKM 75)', desc: 'Kelompok tantangan HOTS dan proyek lanjutan' },
  { value: 'project', label: 'Proyek P5 / Kolaborasi', desc: 'Komposisi seimbang lengkap dengan peran Ketua, Penulis, Presenter' },
  { value: 'interest', label: 'Berdasarkan Minat Belajar', desc: 'Menyelaraskan gaya & minat belajar pada profil siswa' },
  { value: 'collaboration', label: 'Keseimbangan Gender & Kolaborasi', desc: 'Menyeimbangkan komposisi Laki-laki dan Perempuan' },
  { value: 'assessment', label: 'Berdasarkan Nilai Evaluasi Mapel', desc: 'Mengacu nilai ujian ASAS terbaru pada mata pelajaran terpilih' },
  { value: 'tp', label: 'Berdasarkan Penguasaan TP', desc: 'Mengacu jumlah sub-topik modul yang telah diselesaikan' },
  { value: 'equal_size', label: 'Jumlah Anggota Sama Rata', desc: 'Membagi 25 siswa dengan selisih anggota maksimal 1 orang' },
  { value: 'random', label: 'Acak Terstruktur', desc: 'Pengacakan adil dengan tetap menghormati aturan larangan pasangan' },
  { value: 'manual', label: 'Kelompok Manual Guru', desc: 'Disusun langsung sesuai keputusan wali kelas' },
];

export const GroupingEngineView: React.FC<GroupingEngineViewProps> = ({
  students,
  session,
  onAuthenticated,
}) => {
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [drafts, setDrafts] = useState<GeneratedGroupDraft[]>([]);
  const [mode, setMode] = useState<GroupingMode>('heterogeneous');
  const [subjectId, setSubjectId] = useState<SubjectId | ''>('ipas');
  const [groupCount, setGroupCount] = useState(5);
  const [cannotPairA, setCannotPairA] = useState('');
  const [cannotPairB, setCannotPairB] = useState('');
  const [cannotPairs, setCannotPairs] = useState<Array<[string, string]>>([]);
  const [notice, setNotice] = useState('');
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Group project form state
  const [projectGroupId, setProjectGroupId] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [projectDue, setProjectDue] = useState('2026-12-12');
  const [projectStatus, setProjectStatus] = useState<GroupProject['status']>('IN_PROGRESS');

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  const loadGroups = async () => {
    const list = await fetchGroupsApi();
    setGroups(list);
    if (!projectGroupId && list[0]) {
      setProjectGroupId(list[0].group_id);
    }
  };

  useEffect(() => {
    loadGroups();
  }, []);

  const studentName = (id: string) =>
    students.find((s) => s.student_id === id)?.full_name ?? id;

  const handleAddConstraint = () => {
    if (!cannotPairA || !cannotPairB || cannotPairA === cannotPairB) return;
    setCannotPairs((prev) => [...prev, [cannotPairA, cannotPairB]]);
    setCannotPairA('');
    setCannotPairB('');
  };

  const handleGenerateDrafts = async () => {
    if (!isTeacherOrAdmin || !session?.token) {
      setShowAuthModal(true);
      return;
    }
    const res = await generateGroupDraftsApi(
      {
        mode,
        subject_id: subjectId || null,
        groupCount,
        cannotPair: cannotPairs,
      },
      session.token
    );
    if (res.error) {
      setNotice(res.error);
      return;
    }
    setDrafts(res.drafts || []);
    setNotice(`Berhasil menyusun ${res.drafts?.length ?? 0} draf kelompok (${mode}). Periksa lalu klik Setujui.`);
  };

  const handleApproveDrafts = async () => {
    if (!session?.token || drafts.length === 0) return;
    const payload = drafts.map((d) => ({
      subject_id: subjectId || null,
      name: d.name,
      mode: d.mode,
      rationale: d.rationale,
      suggested_activity: d.suggested_activity,
      approved: true,
      members: d.members.map((m) => ({
        student_id: m.student_id,
        role_in_group: m.role_in_group,
      })),
    }));
    const res = await approveGroupsApi(payload, session.token);
    if (res.error) {
      setNotice(res.error);
      return;
    }
    setDrafts([]);
    await loadGroups();
    setNotice('Kelompok belajar resmi disetujui dan tersimpan di database kelas.');
  };

  const handleRenameGroup = async (group: StudentGroup, nextName: string) => {
    if (!session?.token || !nextName.trim()) return;
    const res = await updateGroupApi(
      group.group_id,
      { name: nextName.trim() },
      session.token
    );
    if (!res.error) await loadGroups();
  };

  const handleDeleteGroup = async (groupId: string) => {
    if (!session?.token) return;
    await deleteGroupApi(groupId, session.token);
    await loadGroups();
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTeacherOrAdmin || !session?.token) {
      setShowAuthModal(true);
      return;
    }
    if (!projectGroupId || !projectTitle.trim()) return;
    const res = await upsertGroupProjectApi(
      projectGroupId,
      {
        title: projectTitle.trim(),
        description: projectDesc.trim() || 'Proyek kolaboratif siswa Kelas V',
        status: projectStatus,
        progress_percent: projectStatus === 'COMPLETED' ? 100 : projectStatus === 'IN_PROGRESS' ? 45 : 0,
        due_date: projectDue,
      },
      session.token
    );
    if (res.error) setNotice(res.error);
    else {
      setProjectTitle('');
      setProjectDesc('');
      await loadGroups();
      setNotice('Proyek kelompok berhasil ditambahkan.');
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-sky-700">
              Smart Student Grouping Engine · 12 Strategi Pedagogis
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Pembentukan Kelompok Belajar & Proyek Kelas V
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Susun kelompok heterogen, homogen, remedial, pengayaan, atau proyek dengan batasan
              larangan pasangan, tinjau draf sebelum disetujui, dan pantau proyek kelompok.
            </p>
          </div>
          {!isTeacherOrAdmin && (
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="whitespace-nowrap shrink-0 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              Masuk Guru untuk Susun Kelompok
            </button>
          )}
        </div>

        {notice && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')}>
              Tutup
            </button>
          </div>
        )}

        {/* Generator Controls */}
        <div className="mt-5 grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:grid-cols-12">
          <label className="text-xs font-bold text-slate-700 lg:col-span-5">
            Strategi Pengelompokan
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as GroupingMode)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
            >
              {MODE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] font-normal text-slate-500">
              {MODE_OPTIONS.find((m) => m.value === mode)?.desc}
            </span>
          </label>

          <label className="text-xs font-bold text-slate-700 lg:col-span-3">
            Mata Pelajaran Acuan
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value as SubjectId | '')}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="">Lintas Mapel (Umum)</option>
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName} — {s.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-bold text-slate-700 lg:col-span-2">
            Jumlah Kelompok
            <input
              type="number"
              min={2}
              max={10}
              value={groupCount}
              onChange={(e) => setGroupCount(Number(e.target.value) || 5)}
              className="tabular-nums mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
            />
          </label>

          <div className="flex items-end lg:col-span-2">
            <button
              type="button"
              onClick={handleGenerateDrafts}
              className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-sky-700"
            >
              <Shuffle className="h-3.5 w-3.5" /> Buat Draf
            </button>
          </div>

          {/* Constraints Builder */}
          <div className="border-t border-slate-200 pt-3 lg:col-span-12">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-700">Batasan Jangan Satu Kelompok:</span>
              <select
                value={cannotPairA}
                onChange={(e) => setCannotPairA(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="">Siswa 1...</option>
                {students.map((s) => (
                  <option key={s.student_id} value={s.student_id}>
                    {s.full_name}
                  </option>
                ))}
              </select>
              <span className="text-slate-500">dengan</span>
              <select
                value={cannotPairB}
                onChange={(e) => setCannotPairB(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="">Siswa 2...</option>
                {students.map((s) => (
                  <option key={s.student_id} value={s.student_id}>
                    {s.full_name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddConstraint}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Tambah Aturan
              </button>
              {cannotPairs.map(([a, b], i) => (
                <span
                  key={`${a}-${b}-${i}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900"
                >
                  {studentName(a).split(' ')[0]} ≠ {studentName(b).split(' ')[0]}
                  <button
                    type="button"
                    onClick={() => setCannotPairs((prev) => prev.filter((_, idx) => idx !== i))}
                    aria-label="Hapus aturan"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Draft Preview Before Teacher Approval */}
      {drafts.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/50 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-amber-950">
                Pratinjau Draf Kelompok ({drafts.length} Kelompok — Menunggu Persetujuan Guru)
              </h2>
              <p className="text-xs text-amber-900">
                Periksa susunan anggota sebelum disimpan menjadi kelompok aktif Kelas V.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDrafts([])}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700"
              >
                Batalkan Draf
              </button>
              <button
                type="button"
                onClick={handleApproveDrafts}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" /> Setujui & Simpan Kelompok
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {drafts.map((d, idx) => (
              <div key={idx} className="rounded-xl border border-amber-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{d.name}</span>
                  <span className="tabular-nums text-xs text-slate-500">
                    {d.members.length} anggota
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">{d.rationale}</p>
                <ul className="mt-2.5 space-y-1 text-xs text-slate-700">
                  {d.members.map((m) => (
                    <li key={m.student_id} className="flex items-center justify-between">
                      <span>{m.student_name || studentName(m.student_id)}</span>
                      <span className="text-[11px] font-semibold text-sky-700">{m.role_in_group}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Approved Groups + Group Projects */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-sky-600" />
              <h2 className="text-base font-bold text-slate-900">
                Daftar Kelompok Aktif ({groups.length})
              </h2>
            </div>
          </div>

          {groups.length === 0 ? (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
              Belum ada kelompok aktif. Gunakan generator di atas untuk menyusun kelompok baru.
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {groups.map((grp) => (
                <div
                  key={grp.group_id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{grp.name}</span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <UserCheck className="h-3 w-3" /> {grp.approved ? 'Disetujui' : 'Draf'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Mode: {grp.mode}
                        {grp.subject_id ? ` · ${SUBJECT_MAP[grp.subject_id]?.shortName}` : ''}
                      </div>
                    </div>
                    {isTeacherOrAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const next = `${grp.name} (${grp.subject_id ? SUBJECT_MAP[grp.subject_id]?.shortName : 'V'})`;
                            handleRenameGroup(grp, next);
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          Label Mapel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGroup(grp.group_id)}
                          aria-label={`Hapus ${grp.name}`}
                          className="rounded-lg border border-slate-200 bg-white p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <ul className="mt-3 space-y-1.5 border-t border-slate-200 pt-2.5 text-xs">
                    {(grp.members ?? []).map((m) => (
                      <li key={m.student_id} className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-800">
                          {m.student_name ?? studentName(m.student_id)}
                        </span>
                        <span className="text-[11px] font-semibold text-sky-700">{m.role_in_group}</span>
                      </li>
                    ))}
                  </ul>

                  {(grp.projects ?? []).length > 0 && (
                    <div className="mt-3 border-t border-slate-200 pt-2.5 space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-500">Proyek Kelompok</div>
                      {grp.projects!.map((p) => (
                        <div
                          key={p.project_id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <span className="font-semibold text-slate-800">{p.title}</span>
                          <span className="tabular-nums text-[11px] text-slate-500">
                            {p.status} · {p.due_date || '-'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Add Group Project Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-4">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">Penugasan Proyek Kelompok</h2>
          </div>

          {!isTeacherOrAdmin ? (
            <div className="mt-4">
              <TeacherAuthGate
                title="Tambah Proyek Kelompok"
                subtitle="Masuk sebagai Guru Kelas untuk menugaskan proyek ke kelompok aktif"
                session={session}
                onAuthenticated={onAuthenticated}
              />
            </div>
          ) : (
            <form onSubmit={handleSaveProject} className="mt-4 space-y-3">
              <label className="block text-xs font-bold text-slate-700">
                Pilih Kelompok
                <select
                  value={projectGroupId}
                  onChange={(e) => setProjectGroupId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                >
                  {groups.map((g) => (
                    <option key={g.group_id} value={g.group_id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-bold text-slate-700">
                Judul Proyek Kelompok
                <input
                  type="text"
                  required
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  placeholder="Contoh: Poster Siklus Air Tirtoyudo"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>

              <label className="block text-xs font-bold text-slate-700">
                Deskripsi Singkat
                <input
                  type="text"
                  value={projectDesc}
                  onChange={(e) => setProjectDesc(e.target.value)}
                  placeholder="Langkah kolaborasi atau target hasil karya"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block text-xs font-bold text-slate-700">
                  Tenggat
                  <input
                    type="date"
                    value={projectDue}
                    onChange={(e) => setProjectDue(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Status
                  <select
                    value={projectStatus}
                    onChange={(e) => setProjectStatus(e.target.value as GroupProject['status'])}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="PLANNED">Direncanakan</option>
                    <option value="IN_PROGRESS">Berjalan</option>
                    <option value="COMPLETED">Selesai</option>
                  </select>
                </label>
              </div>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" /> Simpan Proyek Kelompok
              </button>
            </form>
          )}
        </section>
      </div>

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
              aria-label="Tutup modal guru"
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
