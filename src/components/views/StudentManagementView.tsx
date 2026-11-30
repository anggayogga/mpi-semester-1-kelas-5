import React, { useEffect, useMemo, useState } from 'react';
import {
  AuditLogEntry,
  AuthSession,
  GenderCode,
  ImportPreviewRow,
  StudentRecord,
} from '../../types/mpi';
import {
  batchUploadStudentPhotosApi,
  commitImportRowsApi,
  createStudentApi,
  deleteOrArchiveStudentApi,
  fetchAuditLogsApi,
  fetchVerificationSummary,
  parseImportFileApi,
  StudentMutationPayload,
  updateStudentApi,
  uploadStudentPhotoApi,
  verifyStudentApi,
} from '../../services/api';
import { generateStudentRosterCsv } from '../../utils/studentValidation';
import { matchFilenameToStudent, validatePhotoDataUrl } from '../../utils/photoMatcher';
import { StudentAvatar } from '../visuals/StudentAvatar';
import { StudentProfileModal } from './StudentProfileModal';
import { TeacherAuthGate } from './TeacherAuthGate';
import {
  AlertTriangle,
  Archive,
  Camera,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  History,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';

interface StudentManagementViewProps {
  students: StudentRecord[];
  activeStudentId: string;
  session: AuthSession | null;
  onAuthenticated: (session: AuthSession) => void;
  onRefreshState: () => Promise<void>;
  onSwitchActiveStudent: (studentId: string) => void;
}

type SubTab = 'roster' | 'verification' | 'import' | 'photos' | 'audit';

export const StudentManagementView: React.FC<StudentManagementViewProps> = ({
  students,
  activeStudentId,
  session,
  onAuthenticated,
  onRefreshState,
  onSwitchActiveStudent,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('roster');
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<string>('');
  const [verFilter, setVerFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<'number' | 'name' | 'nis' | 'xp'>('number');
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);

  const [profileModalId, setProfileModalId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [formVerifyMode, setFormVerifyMode] = useState(false);
  const [formState, setFormState] = useState<StudentMutationPayload>({
    full_name: '',
    nis: '',
    nisn: '',
    gender: 'L',
    birth_place: '',
    birth_date: '',
    religion: 'Islam',
    nik: '',
    address: '',
    academic_year: '2026/2027',
    avatarId: 'bima',
  });
  const [formError, setFormError] = useState('');
  const [formSaving, setFormSaving] = useState(false);
  const [needAuthModal, setNeedAuthModal] = useState(false);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<StudentRecord | null>(null);
  const [notice, setNotice] = useState('');

  // Verification Summary
  const [verSummary, setVerSummary] = useState<Awaited<
    ReturnType<typeof fetchVerificationSummary>
  > | null>(null);

  // Import state
  const [importCsvText, setImportCsvText] = useState('');
  const [importPreview, setImportPreview] = useState<ImportPreviewRow[]>([]);
  const [selectedImportRows, setSelectedImportRows] = useState<Set<number>>(new Set());
  const [importError, setImportError] = useState('');
  const [importLoading, setImportLoading] = useState(false);

  // Audit Logs
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Photo Management state
  const [batchPhotos, setBatchPhotos] = useState<
    {
      filename: string;
      dataUrl: string;
      student_id: string;
      matchBy: 'nis' | 'nisn' | 'name' | 'unmatched';
      error?: string;
    }[]
  >([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  useEffect(() => {
    fetchVerificationSummary().then(setVerSummary).catch(() => {});
  }, [students]);

  useEffect(() => {
    if (subTab === 'audit' && isTeacherOrAdmin && session?.token) {
      fetchAuditLogsApi(session.token).then((res) => {
        if (res.logs) setAuditLogs(res.logs);
      });
    }
  }, [subTab, isTeacherOrAdmin, session?.token]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = students.filter((s) => {
      if (q) {
        const match =
          s.full_name.toLowerCase().includes(q) ||
          (s.nis ?? '').toLowerCase().includes(q) ||
          (s.nisn ?? '').toLowerCase().includes(q);
        if (!match) return false;
      }
      if (genderFilter && s.gender !== genderFilter) return false;
      if (verFilter && s.verification_status !== verFilter) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'name') return a.full_name.localeCompare(b.full_name);
      if (sortBy === 'nis') return (a.nis ?? '999999').localeCompare(b.nis ?? '999999');
      if (sortBy === 'xp') return b.progress.xp - a.progress.xp;
      return (a.student_number ?? 9999) - (b.student_number ?? 9999);
    });

    return list;
  }, [students, search, genderFilter, verFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedStudents = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openCreateModal = () => {
    if (!isTeacherOrAdmin) {
      setNeedAuthModal(true);
      return;
    }
    setEditingStudent(null);
    setFormVerifyMode(false);
    setFormState({
      full_name: '',
      nis: '',
      nisn: '',
      gender: 'L',
      birth_place: '',
      birth_date: '',
      religion: 'Islam',
      nik: '',
      address: '',
      academic_year: '2026/2027',
      avatarId: 'bima',
    });
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (st: StudentRecord, verifyMode = false) => {
    if (!isTeacherOrAdmin) {
      setNeedAuthModal(true);
      return;
    }
    setEditingStudent(st);
    setFormVerifyMode(verifyMode);
    setFormState({
      full_name: st.full_name,
      nis: st.nis ?? '',
      nisn: st.nisn ?? '',
      gender: st.gender ?? 'L',
      birth_place: st.birth_place ?? '',
      birth_date: st.birth_date ?? '',
      religion: st.religion ?? 'Islam',
      nik: '',
      address: st.address ?? '',
      academic_year: st.academic_year,
      avatarId: st.avatarId,
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.token) return;
    if (!formState.full_name.trim()) {
      setFormError('Nama lengkap wajib diisi.');
      return;
    }
    setFormSaving(true);
    setFormError('');
    const payload: StudentMutationPayload = {
      ...formState,
      nis: formState.nis?.trim() || null,
      nisn: formState.nisn?.trim() || null,
      birth_place: formState.birth_place?.trim() || null,
      birth_date: formState.birth_date?.trim() || null,
      religion: formState.religion?.trim() || null,
      address: formState.address?.trim() || null,
      ...(formState.nik?.trim() ? { nik: formState.nik.trim() } : {}),
    };
    if (!formState.nik?.trim()) {
      delete payload.nik;
    }

    const res = editingStudent
      ? formVerifyMode
        ? await verifyStudentApi(editingStudent.student_id, payload, session.token)
        : await updateStudentApi(editingStudent.student_id, payload, session.token)
      : await createStudentApi(payload, session.token);

    setFormSaving(false);
    if (res.error) {
      setFormError(res.error);
      return;
    }
    setFormOpen(false);
    setNotice(
      editingStudent
        ? `Data ${res.student?.full_name} berhasil diperbarui (${res.student?.verification_status}).`
        : `Siswa ${res.student?.full_name} berhasil ditambahkan ke Master Database.`
    );
    await onRefreshState();
  };

  const handleConfirmArchiveOrDelete = async (mode: 'archive' | 'delete') => {
    if (!confirmDeleteTarget || !session?.token) return;
    const res = await deleteOrArchiveStudentApi(confirmDeleteTarget.student_id, mode, session.token);
    setConfirmDeleteTarget(null);
    if (res.error) {
      setNotice(res.error);
    } else {
      setNotice(
        mode === 'archive'
          ? `${confirmDeleteTarget.full_name} berhasil diarsipkan.`
          : `${confirmDeleteTarget.full_name} berhasil dihapus.`
      );
      await onRefreshState();
    }
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const csv = generateStudentRosterCsv(filtered);
    downloadFile('master-data-siswa-kelas5-sdn1-pujiharjo.csv', csv, 'text/csv;charset=utf-8;');
  };

  const handleExportExcel = () => {
    const rowsHtml = filtered
      .map(
        (s, idx) =>
          `<tr><td>${s.student_number ?? idx + 1}</td><td>${s.full_name}</td><td>${s.nis ?? '-'}</td><td>${s.nisn ?? '-'}</td><td>${s.gender ?? '-'}</td><td>${s.birth_place ?? '-'}</td><td>${s.birth_date ?? '-'}</td><td>${s.religion ?? '-'}</td><td>${s.verification_status}</td></tr>`
      )
      .join('');
    const html = `<table><thead><tr><th>No</th><th>Nama Lengkap</th><th>NIS</th><th>NISN</th><th>JK</th><th>Tempat Lahir</th><th>Tanggal Lahir</th><th>Agama</th><th>Status Verifikasi</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
    downloadFile(
      'master-data-siswa-kelas5-sdn1-pujiharjo.xls',
      html,
      'application/vnd.ms-excel'
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !session?.token) return;
    setImportError('');
    setImportLoading(true);
    const ext = file.name.split('.').pop()?.toLowerCase() || 'csv';

    try {
      if (ext === 'xlsx' || ext === 'pdf') {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64 = btoa(binary);
        const res = await parseImportFileApi({ fileType: ext, base64 }, session.token);
        if (res.error) setImportError(res.error);
        else if (res.rows) {
          setImportPreview(res.rows);
          setSelectedImportRows(
            new Set(res.rows.filter((r) => !r.duplicate_reason).map((r) => r.rowIndex))
          );
        }
      } else {
        const text = await file.text();
        setImportCsvText(text);
        const res = await parseImportFileApi(
          { fileType: ext === 'xls' ? 'xls' : 'csv', content: text },
          session.token
        );
        if (res.error) setImportError(res.error);
        else if (res.rows) {
          setImportPreview(res.rows);
          setSelectedImportRows(
            new Set(res.rows.filter((r) => !r.duplicate_reason).map((r) => r.rowIndex))
          );
        }
      }
    } finally {
      setImportLoading(false);
    }
  };

  const handleParseTextImport = async () => {
    if (!session?.token || !importCsvText.trim()) return;
    setImportLoading(true);
    setImportError('');
    const res = await parseImportFileApi(
      { fileType: 'csv', content: importCsvText },
      session.token
    );
    setImportLoading(false);
    if (res.error) setImportError(res.error);
    else if (res.rows) {
      setImportPreview(res.rows);
      setSelectedImportRows(
        new Set(res.rows.filter((r) => !r.duplicate_reason).map((r) => r.rowIndex))
      );
    }
  };

  const handleCommitImport = async () => {
    if (!session?.token) return;
    const rowsToSave = importPreview.filter((r) => selectedImportRows.has(r.rowIndex));
    if (rowsToSave.length === 0) return;
    setImportLoading(true);
    const res = await commitImportRowsApi(rowsToSave, 'kelas-5-2026', session.token);
    setImportLoading(false);
    if (res.error) {
      setImportError(res.error);
      return;
    }
    setNotice(`Berhasil mengimpor ${res.importedCount} siswa ke Master Database.`);
    setImportPreview([]);
    setImportCsvText('');
    setSubTab('roster');
    await onRefreshState();
  };

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      reader.readAsDataURL(file);
    });

  const handleSinglePhotoUpload = async (studentId: string, file: File) => {
    if (!session?.token) {
      setNeedAuthModal(true);
      return;
    }
    setPhotoError('');
    setPhotoBusy(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const check = validatePhotoDataUrl(dataUrl);
      if (!check.ok) {
        setPhotoError(check.error || 'Foto tidak valid.');
        return;
      }
      const res = await uploadStudentPhotoApi(studentId, dataUrl, session.token);
      if (res.error) {
        setPhotoError(res.error);
        return;
      }
      setNotice(`Foto profil ${res.student?.full_name ?? 'siswa'} berhasil diperbarui.`);
      await onRefreshState();
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemoveSinglePhoto = async (studentId: string, fullName: string) => {
    if (!session?.token) {
      setNeedAuthModal(true);
      return;
    }
    setPhotoBusy(true);
    setPhotoError('');
    const res = await uploadStudentPhotoApi(studentId, null, session.token);
    setPhotoBusy(false);
    if (res.error) {
      setPhotoError(res.error);
      return;
    }
    setNotice(`Foto profil ${fullName} dihapus dan kembali ke avatar ilustrasi.`);
    await onRefreshState();
  };

  const handleBatchPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setPhotoError('');
    const items: typeof batchPhotos = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const check = validatePhotoDataUrl(dataUrl);
        const matched = matchFilenameToStudent(file.name, students);
        items.push({
          filename: file.name,
          dataUrl,
          student_id: matched.matchedStudent?.student_id ?? '',
          matchBy: matched.matchBy,
          error: check.ok ? undefined : check.error,
        });
      } catch {
        items.push({
          filename: file.name,
          dataUrl: '',
          student_id: '',
          matchBy: 'unmatched',
          error: 'Gagal membaca file.',
        });
      }
    }
    setBatchPhotos(items);
  };

  const handleCommitBatchPhotos = async () => {
    if (!session?.token) {
      setNeedAuthModal(true);
      return;
    }
    const valid = batchPhotos
      .filter((item) => !item.error && item.student_id && item.dataUrl)
      .map((item) => ({ student_id: item.student_id, profile_photo: item.dataUrl }));
    if (valid.length === 0) {
      setPhotoError('Tidak ada foto valid yang siap disimpan.');
      return;
    }
    setPhotoBusy(true);
    setPhotoError('');
    const res = await batchUploadStudentPhotosApi(valid, session.token);
    setPhotoBusy(false);
    if (res.error) {
      setPhotoError(res.error);
      return;
    }
    setNotice(`Berhasil menyimpan ${res.updatedCount ?? valid.length} foto siswa secara massal.`);
    setBatchPhotos([]);
    await onRefreshState();
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Student Master Data System · SD Negeri 1 Pujiharjo
            </div>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
              Manajemen Data Resmi Siswa Kelas V ({students.length} Siswa)
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Sumber resmi: DAFTAR SISWA KELAS 5 OK.pdf · NIK dilindungi di database & tidak
              pernah diekspor atau dikirim ke AI.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100"
            >
              <Printer className="h-3.5 w-3.5" /> Cetak
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-sky-700"
            >
              <UserPlus className="h-3.5 w-3.5" /> Tambah Siswa
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {(
            [
              { id: 'roster', label: '1. Daftar Roster Siswa' },
              {
                id: 'verification',
                label: `2. Verifikasi Data (${verSummary?.needsVerificationCount ?? 0})`,
              },
              { id: 'import', label: '3. Impor CSV / Excel / PDF' },
              { id: 'photos', label: '4. Foto Siswa' },
              { id: 'audit', label: '5. Audit Log Privasi' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                subTab === tab.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-sky-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {notice && (
          <div className="mt-4 flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} className="text-emerald-700">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>

      {/* SUB-TAB 1: ROSTER */}
      {subTab === 'roster' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6">
          {/* Search & Filter Toolbar */}
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama siswa, NIS, atau NISN..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs font-semibold focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={genderFilter}
              onChange={(e) => {
                setGenderFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter jenis kelamin"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 md:col-span-2"
            >
              <option value="">Semua JK (L/P)</option>
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>

            <select
              value={verFilter}
              onChange={(e) => {
                setVerFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter status verifikasi"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 md:col-span-3"
            >
              <option value="">Semua Status Verifikasi</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="NEEDS_VERIFICATION">NEEDS VERIFICATION</option>
              <option value="INCOMPLETE">INCOMPLETE</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Urutkan siswa"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 md:col-span-2"
            >
              <option value="number">Urut: No Absen</option>
              <option value="name">Urut: Nama A-Z</option>
              <option value="nis">Urut: NIS</option>
              <option value="xp">Urut: XP Tertinggi</option>
            </select>
          </div>

          {/* Roster Table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
                <tr>
                  <th className="p-3">No</th>
                  <th className="p-3">Nama Lengkap</th>
                  <th className="p-3">NIS</th>
                  <th className="p-3">NISN</th>
                  <th className="p-3">JK</th>
                  <th className="p-3">TTL</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedStudents.map((st, idx) => {
                  const isActive = st.student_id === activeStudentId;
                  return (
                    <tr
                      key={st.student_id}
                      className={isActive ? 'bg-sky-50/50' : 'hover:bg-slate-50/70'}
                    >
                      <td className="tabular-nums p-3 font-bold text-slate-500">
                        {st.student_number ?? idx + 1}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2.5">
                          <StudentAvatar
                            avatarId={st.avatarId}
                            photoUrl={st.profile_photo}
                            name={st.full_name}
                            size={32}
                          />
                          <div>
                            <button
                              type="button"
                              onClick={() => setProfileModalId(st.student_id)}
                              className="text-left font-extrabold text-slate-900 hover:text-sky-700 hover:underline"
                            >
                              {st.full_name}
                            </button>
                            <div className="text-[11px] text-slate-500">
                              {st.religion ?? '-'} · {st.progress.xp} XP
                              {isActive && (
                                <span className="ml-1.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                                  Aktif Belajar
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="tabular-nums p-3 font-bold">
                        {st.nis ? (
                          <span className="text-slate-900">{st.nis}</span>
                        ) : (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                            Belum tersedia
                          </span>
                        )}
                      </td>
                      <td className="tabular-nums p-3 text-slate-700">{st.nisn ?? '-'}</td>
                      <td className="p-3 font-bold text-slate-700">{st.gender ?? '-'}</td>
                      <td className="p-3 text-slate-600">
                        {st.birth_place || '-'}, {st.birth_date || '-'}
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
                            st.verification_status === 'VERIFIED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {st.verification_status === 'VERIFIED' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <AlertTriangle className="h-3 w-3" />
                          )}
                          {st.verification_status === 'VERIFIED'
                            ? 'VERIFIED'
                            : 'NEEDS VERIFICATION'}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setProfileModalId(st.student_id)}
                            title="Lihat Profil 13 Tab"
                            className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-sky-100 hover:text-sky-900"
                          >
                            <Eye className="inline h-3.5 w-3.5 mr-1" />
                            Profil
                          </button>
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => onSwitchActiveStudent(st.student_id)}
                              title="Gunakan sebagai siswa aktif"
                              className="rounded-lg bg-sky-50 px-2.5 py-1.5 text-[11px] font-bold text-sky-800 hover:bg-sky-100"
                            >
                              <UserCheck className="inline h-3.5 w-3.5 mr-1" />
                              Pilih
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(st, st.verification_status !== 'VERIFIED')}
                            className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!isTeacherOrAdmin) setNeedAuthModal(true);
                              else setConfirmDeleteTarget(st);
                            }}
                            aria-label={`Arsipkan atau hapus ${st.full_name}`}
                            className="rounded-lg bg-white border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600">
            <div>
              Menampilkan <strong>{pagedStudents.length}</strong> dari{' '}
              <strong>{filtered.length}</strong> siswa
            </div>
            <div className="flex items-center gap-2">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                aria-label="Jumlah baris per halaman"
                className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold"
              >
                <option value={10}>10 / hal</option>
                <option value={25}>25 / hal</option>
                <option value={50}>50 / hal</option>
              </select>
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg bg-slate-100 px-3 py-1 font-bold disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span className="tabular-nums font-bold">
                Hal {safePage}/{totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg bg-slate-100 px-3 py-1 font-bold disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </section>
      )}

      {/* SUB-TAB 2: VERIFICATION */}
      {subTab === 'verification' && (
        <section className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold text-slate-500">Total Siswa Aktif</div>
              <div className="tabular-nums mt-1 text-3xl font-extrabold text-slate-900">
                {verSummary?.totalStudents ?? students.length}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold text-slate-500">Terverifikasi Lengkap</div>
              <div className="tabular-nums mt-1 text-3xl font-extrabold text-emerald-700">
                {verSummary?.verifiedCount ?? 0}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold text-slate-500">Perlu Verifikasi</div>
              <div className="tabular-nums mt-1 text-3xl font-extrabold text-amber-700">
                {verSummary?.needsVerificationCount ?? 0}
              </div>
              <div className="text-[11px] text-slate-500">
                NIS belum tersedia: {verSummary?.missingNisCount ?? 0}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold text-slate-500">Alamat Belum Tercatat</div>
              <div className="tabular-nums mt-1 text-3xl font-extrabold text-sky-700">
                {verSummary?.missingAddressCount ?? 0}
              </div>
              <div className="text-[11px] text-slate-500">Opsional (tidak tersedia di PDF)</div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              Daftar Siswa Membutuhkan Verifikasi Data
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Sistem menandai data kosong secara jujur tanpa mengisi NIS/NISN fiktif.
            </p>
            <div className="mt-4 space-y-3">
              {(verSummary?.flaggedStudents ?? []).length === 0 ? (
                <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 text-xs font-bold text-emerald-800">
                  <ShieldCheck className="h-4 w-4" /> Seluruh data wajib 25 siswa telah terverifikasi!
                </div>
              ) : (
                verSummary!.flaggedStudents.map((f) => {
                  const fullStu = students.find((s) => s.student_id === f.student_id);
                  return (
                    <div
                      key={f.student_id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4"
                    >
                      <div>
                        <div className="text-sm font-extrabold text-slate-900">
                          No. {f.student_number} · {f.full_name}
                        </div>
                        <div className="mt-0.5 text-xs text-amber-900">
                          Kolom belum lengkap: <strong>{f.missing_fields.join(', ')}</strong> ·
                          Status: {f.verification_status}
                        </div>
                      </div>
                      {fullStu && (
                        <button
                          type="button"
                          onClick={() => openEditModal(fullStu, true)}
                          className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-700"
                        >
                          Lengkapi & Verifikasi
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      )}

      {/* SUB-TAB 3: IMPORT */}
      {subTab === 'import' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6">
          {!isTeacherOrAdmin ? (
            <TeacherAuthGate
              title="Autentikasi Guru untuk Impor Data"
              subtitle="Impor siswa CSV/Excel/PDF dilindungi akses Guru/Admin"
              session={session}
              onAuthenticated={onAuthenticated}
            />
          ) : (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Impor Data Siswa (CSV / Excel .xlsx / .xls / PDF)
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Unggah file atau tempel CSV. Sistem menampilkan preview validasi, mendeteksi
                  duplikat & kolom kosong tanpa mengarang data, sebelum Anda menyetujui penyimpanan.
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center hover:border-sky-400 hover:bg-sky-50/40">
                  <Upload className="h-7 w-7 text-sky-600" />
                  <span className="mt-2 text-xs font-extrabold text-slate-800">
                    Pilih File CSV, XLSX, XLS, atau PDF
                  </span>
                  <span className="mt-1 text-[11px] text-slate-500">
                    Kolom: No, Nama Lengkap, NIS, NISN, JK, Tempat Lahir, Tanggal Lahir, Agama
                  </span>
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls,.pdf"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <div className="space-y-2">
                  <textarea
                    rows={4}
                    value={importCsvText}
                    onChange={(e) => setImportCsvText(e.target.value)}
                    placeholder={`No,Nama Lengkap,NIS,NISN,JK,Tempat Lahir,Tanggal Lahir,Agama\n26,BUDI SANTOSO,4431,0159988776,L,Malang,2015-03-10,Islam`}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs focus:border-sky-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={importLoading || !importCsvText.trim()}
                    onClick={handleParseTextImport}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {importLoading ? 'Memproses...' : 'Preview Parsing CSV'}
                  </button>
                </div>
              </div>

              {importError && (
                <div className="rounded-xl bg-orange-50 p-3 text-xs font-bold text-orange-800">
                  {importError}
                </div>
              )}

              {importPreview.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Preview Impor ({importPreview.length} Baris · {selectedImportRows.size}{' '}
                      Dipilih)
                    </h3>
                    <button
                      type="button"
                      onClick={handleCommitImport}
                      disabled={importLoading || selectedImportRows.size === 0}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Konfirmasi Simpan ({selectedImportRows.size} Siswa)
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 font-bold text-slate-700">
                        <tr>
                          <th className="p-2.5">Pilih</th>
                          <th className="p-2.5">Nama</th>
                          <th className="p-2.5">NIS</th>
                          <th className="p-2.5">NISN</th>
                          <th className="p-2.5">Status Validasi</th>
                          <th className="p-2.5">Catatan / Duplikat</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {importPreview.map((row) => {
                          const checked = selectedImportRows.has(row.rowIndex);
                          return (
                            <tr key={row.rowIndex}>
                              <td className="p-2.5">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    const next = new Set(selectedImportRows);
                                    if (e.target.checked) next.add(row.rowIndex);
                                    else next.delete(row.rowIndex);
                                    setSelectedImportRows(next);
                                  }}
                                />
                              </td>
                              <td className="p-2.5 font-bold">{row.full_name}</td>
                              <td className="p-2.5">{row.nis ?? 'Kosong'}</td>
                              <td className="p-2.5">{row.nisn ?? 'Kosong'}</td>
                              <td className="p-2.5">
                                <span
                                  className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                                    row.verification_status === 'VERIFIED'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-900'
                                  }`}
                                >
                                  {row.verification_status}
                                </span>
                              </td>
                              <td className="p-2.5 text-[11px] text-slate-600">
                                {row.duplicate_reason ||
                                  row.format_warnings.join(', ') ||
                                  (row.missing_fields.length > 0
                                    ? `Kurang: ${row.missing_fields.join(', ')}`
                                    : 'Siap disimpan')}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* SUB-TAB 4: FOTO SISWA */}
      {subTab === 'photos' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6">
          {!isTeacherOrAdmin ? (
            <TeacherAuthGate
              title="Autentikasi Guru untuk Kelola Foto Siswa"
              subtitle="Unggah foto individu maupun massal dilindungi akses Guru/Admin"
              session={session}
              onAuthenticated={onAuthenticated}
            />
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Manajemen Foto Profil Siswa (Individu &amp; Massal)
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Format JPG, PNG, atau WEBP (maks 1,2 MB/foto). Penamaan file berbasis NIS, NISN, atau
                    nama siswa akan dicocokkan otomatis saat unggah massal.
                  </p>
                </div>
                <div className="tabular-nums text-xs font-bold text-sky-800">
                  Foto Terpasang: {students.filter((s) => Boolean(s.profile_photo)).length} /{' '}
                  {students.length}
                </div>
              </div>

              {photoError && (
                <div className="rounded-xl bg-orange-50 px-4 py-2.5 text-xs font-bold text-orange-800">
                  {photoError}
                </div>
              )}

              {/* Batch Photo Upload */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">
                      Unggah Foto Massal (Auto-Match Nama / NIS / NISN)
                    </div>
                    <div className="text-xs text-slate-600">
                      Contoh nama file: <code>4401.jpg</code> atau <code>ABRAHAM_GALIARTA.png</code>
                    </div>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-sky-700">
                    <Camera className="h-4 w-4" /> Pilih Beberapa Foto
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleBatchPhotoSelect}
                      className="hidden"
                    />
                  </label>
                </div>

                {batchPhotos.length > 0 && (
                  <div className="mt-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700">
                        Preview Pencocokan ({batchPhotos.length} file)
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setBatchPhotos([])}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={photoBusy}
                          onClick={handleCommitBatchPhotos}
                          className="rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {photoBusy ? 'Menyimpan...' : 'Simpan Foto Terpilih'}
                        </button>
                      </div>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {batchPhotos.map((bp, idx) => (
                        <div
                          key={`${bp.filename}-${idx}`}
                          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 text-xs"
                        >
                          {bp.dataUrl && !bp.error ? (
                            <img
                              src={bp.dataUrl}
                              alt={bp.filename}
                              className="h-11 w-11 shrink-0 rounded-lg object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-700">
                              <AlertTriangle className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-bold text-slate-900">{bp.filename}</div>
                            {bp.error ? (
                              <div className="text-[11px] font-semibold text-orange-700">{bp.error}</div>
                            ) : (
                              <select
                                value={bp.student_id}
                                aria-label={`Pilih siswa untuk ${bp.filename}`}
                                onChange={(ev) => {
                                  const next = [...batchPhotos];
                                  next[idx] = { ...bp, student_id: ev.target.value };
                                  setBatchPhotos(next);
                                }}
                                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold"
                              >
                                <option value="">-- Belum cocok, pilih siswa --</option>
                                {students.map((st) => (
                                  <option key={st.student_id} value={st.student_id}>
                                    {st.student_number ? `${st.student_number}. ` : ''}
                                    {st.full_name} {st.nis ? `(${st.nis})` : ''}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 25-Student Photo Grid */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {students.map((st) => (
                  <div
                    key={st.student_id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <StudentAvatar
                        avatarId={st.avatarId}
                        photoUrl={st.profile_photo}
                        name={st.full_name}
                        size={48}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-slate-900">
                          {st.full_name}
                        </div>
                        <div className="tabular-nums text-[11px] text-slate-500">
                          No. {st.student_number ?? '-'} · NIS {st.nis ?? 'Belum tersedia'}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <label className="cursor-pointer rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-100">
                        {st.profile_photo ? 'Ganti' : 'Unggah'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={photoBusy}
                          onChange={(ev) => {
                            const f = ev.target.files?.[0];
                            if (f) handleSinglePhotoUpload(st.student_id, f);
                            ev.target.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                      {st.profile_photo && (
                        <button
                          type="button"
                          disabled={photoBusy}
                          onClick={() => handleRemoveSinglePhoto(st.student_id, st.full_name)}
                          className="rounded-lg border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-red-600 hover:bg-red-50"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* SUB-TAB 5: AUDIT LOG */}
      {subTab === 'audit' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6">
          {!isTeacherOrAdmin ? (
            <TeacherAuthGate
              title="Log Audit Keamanan & Privasi"
              subtitle="Hanya Guru dan Administrator yang dapat meninjau audit log"
              session={session}
              onAuthenticated={onAuthenticated}
            />
          ) : (
            <div>
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-sky-600" />
                <h2 className="text-lg font-extrabold text-slate-900">
                  Audit Log Aktivitas Data & Akses NIK
                </h2>
              </div>
              <div className="mt-4 space-y-2.5">
                {auditLogs.map((log) => (
                  <div
                    key={log.log_id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="rounded bg-sky-100 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-900">
                        {log.action}
                      </span>
                      <span className="ml-2 font-bold text-slate-900">{log.actor_name}</span>
                      <span className="ml-2 text-slate-600">{log.details}</span>
                    </div>
                    <span className="tabular-nums text-[11px] text-slate-500">
                      {new Date(log.created_at).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 13-TAB STUDENT PROFILE MODAL */}
      {profileModalId && (
        <StudentProfileModal
          studentId={profileModalId}
          session={session}
          onClose={() => setProfileModalId(null)}
          onEditStudent={(sid) => {
            setProfileModalId(null);
            const target = students.find((s) => s.student_id === sid);
            if (target) openEditModal(target, true);
          }}
          onPhotoUpdated={onRefreshState}
        />
      )}

      {/* AUTH MODAL IF UNAUTHENTICATED CLICKED MUTATION */}
      {needAuthModal && !isTeacherOrAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md">
            <button
              type="button"
              onClick={() => setNeedAuthModal(false)}
              aria-label="Tutup login"
              className="absolute right-4 top-4 z-10 rounded-lg bg-slate-100 p-1.5 text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
            <TeacherAuthGate
              session={session}
              onAuthenticated={(sess) => {
                onAuthenticated(sess);
                setNeedAuthModal(false);
              }}
            />
          </div>
        </div>
      )}

      {/* ADD / EDIT / VERIFY STUDENT MODAL */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveStudent}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                {editingStudent
                  ? formVerifyMode
                    ? `Verifikasi Data: ${editingStudent.full_name}`
                    : `Ubah Data: ${editingStudent.full_name}`
                  : 'Tambah Siswa Baru Kelas V'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg bg-slate-100 p-1.5 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold text-slate-700 sm:col-span-2">
                Nama Lengkap Siswa *
                <input
                  type="text"
                  required
                  value={formState.full_name}
                  onChange={(e) => setFormState({ ...formState, full_name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>

              <label className="block text-xs font-bold text-slate-700">
                NIS (kosongkan jika belum ada)
                <input
                  type="text"
                  value={formState.nis ?? ''}
                  onChange={(e) => setFormState({ ...formState, nis: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>

              <label className="block text-xs font-bold text-slate-700">
                NISN
                <input
                  type="text"
                  value={formState.nisn ?? ''}
                  onChange={(e) => setFormState({ ...formState, nisn: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>

              <label className="block text-xs font-bold text-slate-700">
                Jenis Kelamin
                <select
                  value={formState.gender ?? 'L'}
                  onChange={(e) =>
                    setFormState({ ...formState, gender: e.target.value as GenderCode })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
                </select>
              </label>

              <label className="block text-xs font-bold text-slate-700">
                Agama
                <input
                  type="text"
                  value={formState.religion ?? ''}
                  onChange={(e) => setFormState({ ...formState, religion: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>

              <label className="block text-xs font-bold text-slate-700">
                Tempat Lahir
                <input
                  type="text"
                  value={formState.birth_place ?? ''}
                  onChange={(e) => setFormState({ ...formState, birth_place: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>

              <label className="block text-xs font-bold text-slate-700">
                Tanggal Lahir (YYYY-MM-DD)
                <input
                  type="date"
                  value={formState.birth_date ?? ''}
                  onChange={(e) => setFormState({ ...formState, birth_date: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>

              <label className="block text-xs font-bold text-slate-700">
                NIK (opsional, disimpan terenkripsi/terlindung)
                <input
                  type="text"
                  value={formState.nik ?? ''}
                  onChange={(e) => setFormState({ ...formState, nik: e.target.value })}
                  placeholder={editingStudent?.has_nik ? 'Biarkan kosong untuk pertahankan' : '16 digit'}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>

              <label className="block text-xs font-bold text-slate-700">
                Avatar
                <select
                  value={formState.avatarId ?? 'bima'}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      avatarId: e.target.value as StudentRecord['avatarId'],
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="bima">Bima</option>
                  <option value="sari">Sari</option>
                  <option value="dimas">Dimas</option>
                  <option value="nadia">Nadia</option>
                </select>
              </label>

              <label className="block text-xs font-bold text-slate-700 sm:col-span-2">
                Alamat (opsional)
                <input
                  type="text"
                  value={formState.address ?? ''}
                  onChange={(e) => setFormState({ ...formState, address: e.target.value })}
                  placeholder="Alamat tempat tinggal siswa"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>
            </div>

            {formError && <p className="mt-3 text-xs font-bold text-orange-700">{formError}</p>}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={formSaving}
                className="rounded-xl bg-sky-600 px-5 py-2 text-xs font-extrabold text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {formSaving
                  ? 'Menyimpan...'
                  : formVerifyMode
                    ? 'Simpan & Verifikasi'
                    : 'Simpan Data'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ARCHIVE OR DELETE CONFIRMATION MODAL */}
      {confirmDeleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-extrabold text-slate-900">
              Konfirmasi Arsip / Hapus Siswa
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Pilih tindakan untuk <strong>{confirmDeleteTarget.full_name}</strong>. Arsip aman
              menjaga riwayat nilai ASAS dan portofolio tetap tersimpan.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteTarget(null)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleConfirmArchiveOrDelete('archive')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-700"
              >
                <Archive className="h-3.5 w-3.5" /> Arsipkan
              </button>
              <button
                type="button"
                onClick={() => handleConfirmArchiveOrDelete('delete')}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-red-700"
              >
                Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
