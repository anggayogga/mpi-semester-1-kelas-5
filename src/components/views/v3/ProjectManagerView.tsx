import React, { useEffect, useState } from 'react';
import { AuthSession } from '../../../types/mpi';
import { V3Project, V3ProjectVersion } from '../../../types/v3';
import {
  createProjectV3Api,
  createProjectVersionV3Api,
  deleteProjectV3Api,
  duplicateProjectV3Api,
  fetchProjectVersionsV3Api,
  restoreProjectVersionV3Api,
  updateProjectV3Api,
} from '../../../services/v3Api';
import { TeacherAuthGate } from '../TeacherAuthGate';
import {
  Archive,
  CheckCircle2,
  Copy,
  FolderGit2,
  History,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';

interface ProjectManagerViewProps {
  projects: V3Project[];
  activeProjectId: string;
  session: AuthSession | null;
  onAuthenticated: (s: AuthSession) => void;
  onSelectProject: (projectId: string) => void;
  onProjectsUpdated: (projects: V3Project[]) => void;
}

export const ProjectManagerView: React.FC<ProjectManagerViewProps> = ({
  projects,
  activeProjectId,
  session,
  onAuthenticated,
  onSelectProject,
  onProjectsUpdated,
}) => {
  const isTeacher = session?.role === 'teacher' || session?.role === 'admin';
  const [versions, setVersions] = useState<V3ProjectVersion[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [newSemester, setNewSemester] = useState('Ganjil');
  const [newYear, setNewYear] = useState('2026/2027');
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [versionLabel, setVersionLabel] = useState('');
  const [versionSummary, setVersionSummary] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    fetchProjectVersionsV3Api(activeProjectId).then(setVersions);
  }, [activeProjectId]);

  if (!isTeacher) {
    return <TeacherAuthGate session={session} onAuthenticated={onAuthenticated} />;
  }

  const activeProject = projects.find((p) => p.project_id === activeProjectId) ?? projects[0];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setError('');
    const res = await createProjectV3Api(
      {
        title: newTitle.trim(),
        semester: newSemester,
        academic_year: newYear,
      },
      session?.token ?? null
    );
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.projects) onProjectsUpdated(res.projects);
    if (res.project) onSelectProject(res.project.project_id);
    setNewTitle('');
    setNotice('Proyek baru berhasil dibuat dan diaktifkan.');
  };

  const handleDuplicate = async (projectId: string) => {
    const res = await duplicateProjectV3Api(projectId, session?.token ?? null);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.projects) onProjectsUpdated(res.projects);
    if (res.project) onSelectProject(res.project.project_id);
    setNotice('Salinan proyek lengkap beserta indikator berhasil dibuat.');
  };

  const handleRenameSubmit = async (projectId: string) => {
    if (!renameValue.trim()) return;
    const res = await updateProjectV3Api(projectId, { title: renameValue.trim() }, session?.token ?? null);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.projects) onProjectsUpdated(res.projects);
    setRenameId(null);
    setNotice('Nama proyek berhasil diperbarui.');
  };

  const handleToggleArchive = async (proj: V3Project) => {
    const nextStatus = proj.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE';
    const res = await updateProjectV3Api(proj.project_id, { status: nextStatus }, session?.token ?? null);
    if (res.projects) onProjectsUpdated(res.projects);
    setNotice(`Status proyek diubah menjadi ${nextStatus}.`);
  };

  const handleDelete = async (projectId: string) => {
    setError('');
    const res = await deleteProjectV3Api(projectId, session?.token ?? null);
    if (res.error) {
      setError(res.error);
      setConfirmDeleteId(null);
      return;
    }
    if (res.projects) {
      onProjectsUpdated(res.projects);
      if (activeProjectId === projectId && res.projects[0]) {
        onSelectProject(res.projects[0].project_id);
      }
    }
    setConfirmDeleteId(null);
    setNotice('Proyek dihapus permanen.');
  };

  const handleCreateCheckpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createProjectVersionV3Api(
      activeProjectId,
      {
        version_label: versionLabel.trim() || `v-${new Date().toISOString().slice(11, 16)}`,
        summary: versionSummary.trim() || 'Checkpoint manual guru',
      },
      session?.token ?? null
    );
    if (res.versions) {
      setVersions(res.versions);
      setVersionLabel('');
      setVersionSummary('');
      setNotice('Checkpoint versi proyek tersimpan.');
    }
  };

  const handleRestore = async (versionId: string) => {
    const res = await restoreProjectVersionV3Api(activeProjectId, versionId, session?.token ?? null);
    if (res.projects) onProjectsUpdated(res.projects);
    setNotice('Versi proyek berhasil dipulihkan dari snapshot.');
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              V3 Multi-Project Studio · SD Negeri 1 Pujiharjo
            </div>
            <h1 className="mt-1 text-xl font-bold text-slate-900">Manajemen Proyek & Versi MPI</h1>
            <p className="mt-1 text-xs text-slate-600">
              Kelola proyek ASAS, PTS, atau remedial terpisah beserta snapshot versi dan pemulihan checkpoint.
            </p>
          </div>
          {activeProject && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs">
              <div className="font-semibold text-sky-800">Proyek Aktif Saat Ini</div>
              <div className="font-bold text-slate-900">{activeProject.title}</div>
            </div>
          )}
        </div>

        {(notice || error) && (
          <div
            className={`mt-4 rounded-xl border p-3 text-xs font-bold ${
              error
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {error || notice}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Buat Proyek Baru */}
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-4"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-sky-600" /> Buat Proyek Baru
          </div>
          <div className="mt-4 space-y-3">
            <label className="block text-xs font-bold text-slate-700">
              Judul Proyek
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Mis. ASAS Genap / Uji Coba Semester 2"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-bold text-slate-700">
                Semester
                <select
                  value={newSemester}
                  onChange={(e) => setNewSemester(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Tahun Pelajaran
                <input
                  type="text"
                  value={newYear}
                  onChange={(e) => setNewYear(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </label>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-sky-600 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700"
            >
              Buat & Aktifkan Proyek
            </button>
          </div>
        </form>

        {/* Daftar Proyek */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FolderGit2 className="h-4 w-4 text-sky-600" /> Daftar Proyek ({projects.length})
            </h2>
          </div>

          <div className="mt-4 space-y-3">
            {projects.map((p) => {
              const isSelected = p.project_id === activeProjectId;
              return (
                <div
                  key={p.project_id}
                  className={`rounded-xl border p-4 transition ${
                    isSelected
                      ? 'border-sky-400 bg-sky-50/60'
                      : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {renameId === p.project_id ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameSubmit(p.project_id)}
                            className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenameId(null)}
                            className="rounded-lg bg-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="text-sm font-bold text-slate-900">{p.title}</div>
                      )}
                      <div className="mt-1 text-xs text-slate-600">
                        {p.school} · Kelas {p.grade} · {p.semester} {p.academic_year} · Status:{' '}
                        <strong className={p.status === 'ACTIVE' ? 'text-emerald-700' : 'text-amber-700'}>
                          {p.status}
                        </strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectProject(p.project_id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                          isSelected
                            ? 'bg-sky-600 text-white'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-sky-50'
                        }`}
                      >
                        {isSelected ? 'Aktif' : 'Pilih'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenameId(p.project_id);
                          setRenameValue(p.title);
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        Ubah Nama
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(p.project_id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        <Copy className="h-3.5 w-3.5" /> Duplikat
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleArchive(p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-50"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        {p.status === 'ACTIVE' ? 'Arsipkan' : 'Aktifkan'}
                      </button>
                      {p.project_id !== 'proj-asas-2026' &&
                        (confirmDeleteId === p.project_id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(p.project_id)}
                            className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white"
                          >
                            Konfirmasi Hapus
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.project_id)}
                            aria-label={`Hapus ${p.title}`}
                            className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Checkpoint & Riwayat Versi */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <History className="h-4 w-4 text-sky-600" /> Checkpoint & Riwayat Versi Proyek
            </h2>
            <p className="text-xs text-slate-600">
              Simpan titik pemulihan sebelum mengubah konfigurasi workflow atau ambang batas adaptif.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateCheckpoint} className="mt-4 grid gap-3 sm:grid-cols-12">
          <input
            type="text"
            value={versionLabel}
            onChange={(e) => setVersionLabel(e.target.value)}
            placeholder="Label versi (mis. v3.1-revisi-ipa)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-3"
          />
          <input
            type="text"
            value={versionSummary}
            onChange={(e) => setVersionSummary(e.target.value)}
            placeholder="Ringkasan perubahan checkpoint..."
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-6"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 sm:col-span-3"
          >
            Simpan Checkpoint Versi
          </button>
        </form>

        <div className="mt-4 space-y-2">
          {versions.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada checkpoint versi untuk proyek ini.</p>
          ) : (
            versions.map((v) => (
              <div
                key={v.version_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{v.version_label}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-normal text-slate-500">
                      {new Date(v.created_at).toLocaleString('id-ID')} ({v.created_by})
                    </span>
                  </div>
                  <div className="mt-0.5 text-slate-600">{v.summary}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRestore(v.version_id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-bold text-sky-700 hover:bg-sky-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Pulihkan Versi
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
