import React, { useEffect, useState } from 'react';
import { AuthSession, SubjectId } from '../../../types/mpi';
import { SUBJECTS, SUBJECT_MAP } from '../../../data/subjects';
import {
  downloadExportPackageV3Api,
  fetchExportCapabilitiesV3Api,
} from '../../../services/v3Api';
import { TeacherAuthGate } from '../TeacherAuthGate';
import {
  AlertCircle,
  Download,
  FileArchive,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';

interface ExportCenterViewProps {
  projectId: string;
  session: AuthSession | null;
  onAuthenticated: (s: AuthSession) => void;
}

export const ExportCenterView: React.FC<ExportCenterViewProps> = ({
  projectId,
  session,
  onAuthenticated,
}) => {
  const isTeacher = session?.role === 'teacher' || session?.role === 'admin';
  const [subjectId, setSubjectId] = useState<SubjectId>('bahasa-indonesia');
  const [h5pInfo, setH5pInfo] = useState<{
    supported: false;
    status: 'FEATURE_UNAVAILABLE';
    reason: string;
    availableAlternatives: string[];
  } | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchExportCapabilitiesV3Api().then((cap) => setH5pInfo(cap.h5p)).catch(() => {});
  }, []);

  if (!isTeacher) {
    return <TeacherAuthGate session={session} onAuthenticated={onAuthenticated} />;
  }

  const triggerDownload = async (
    format:
      | 'project_json'
      | 'question_bank_json'
      | 'indicator_csv'
      | 'html_package'
      | 'zip_package'
      | 'h5p'
  ) => {
    setBusy(true);
    setNotice('');
    setError('');
    const res = await downloadExportPackageV3Api(
      {
        project_id: projectId,
        subject_id: subjectId,
        format,
      },
      session?.token ?? null
    );
    setBusy(false);

    if (res.h5pNotice || res.error) {
      setError(res.h5pNotice || res.error || 'Ekspor gagal.');
      return;
    }

    if (res.blob && res.filename) {
      const url = URL.createObjectURL(res.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice(`Paket "${res.filename}" berhasil diunduh.`);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Export Engine · Standalone Offline & Arsip Proyek
            </div>
            <h1 className="mt-1 text-xl font-bold text-slate-900">
              Pusat Ekspor Paket MPI, Bank Soal, ZIP & Laporan Indikator
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Ekspor paket HTML5 mandiri yang dapat dijalankan luring di browser sekolah, arsip PKZip valid, JSON proyek, serta laporan CSV indikator.
            </p>
          </div>
          <label className="text-xs font-bold text-slate-700">
            Pilih Mata Pelajaran Paket
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value as SubjectId)}
              className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {(notice || error) && (
          <div
            className={`mt-4 rounded-xl border p-3 text-xs font-bold ${
              error
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {error || notice}
          </div>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <FileCode2 className="h-6 w-6 text-sky-600" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">
              Paket HTML5 Interaktif Mandiri
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Berkas `.html` tunggal berisi materi inti, indikator kisi-kisi, dan evaluasi mini mandiri untuk {SUBJECT_MAP[subjectId].shortName}.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => triggerDownload('html_package')}
            className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700"
          >
            <Download className="h-3.5 w-3.5" /> Unduh Paket HTML5
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <FileArchive className="h-6 w-6 text-emerald-600" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">
              Arsip Lengkap PKZip (.zip)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Berisi `index.html`, `project.json`, bank soal JSON, dan manifest media pembelajaran.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => triggerDownload('zip_package')}
            className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700"
          >
            <Download className="h-3.5 w-3.5" /> Unduh Arsip .ZIP
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <FileJson className="h-6 w-6 text-amber-600" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">
              Bank Soal & Proyek JSON
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Cadangan penuh konfigurasi proyek, indikator, aset media, dan 50+ soal per mapel.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => triggerDownload('project_json')}
              className="rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              Proyek JSON
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => triggerDownload('question_bank_json')}
              className="rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              Bank Soal JSON
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <FileSpreadsheet className="h-6 w-6 text-emerald-700" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">
              Laporan Penguasaan Indikator (CSV)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Tabel penguasaan per indikator (`Indikator, Mapel, Jumlah Soal, Benar, Salah, Mastery %`).
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => triggerDownload('indicator_csv')}
            className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100"
          >
            <Download className="h-3.5 w-3.5" /> Unduh CSV Indikator
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <Printer className="h-6 w-6 text-slate-700" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">
              Cetak Dokumen / Simpan PDF
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Buka dialog cetak browser untuk mencetak atau menyimpan dokumen sebagai berkas PDF resmi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" /> Cetak / PDF
          </button>
        </div>

        {/* Honest H5P Status */}
        <div className="flex flex-col justify-between rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
          <div>
            <AlertCircle className="h-6 w-6 text-amber-700" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">
              Paket H5P (.h5p) — Status Jujur
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-amber-950">
              {h5pInfo?.reason ||
                'Ekspor H5P (.h5p) belum tersedia karena memerlukan pustaka pengemas & runtime H5P resmi (FEATURE_UNAVAILABLE). Aplikasi tidak memalsukan .zip sebagai .h5p.'}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setNotice('');
              const cap = await fetchExportCapabilitiesV3Api().catch(() => null);
              setBusy(false);
              if (cap?.h5p) {
                setH5pInfo(cap.h5p);
                const alt = cap.h5p.availableAlternatives?.[0] || 'Paket HTML5 / ZIP';
                setError(`${cap.h5p.reason} (${cap.h5p.status}). Alternatif siap pakai: ${alt}.`);
              }
            }}
            className="mt-4 rounded-xl border border-amber-300 bg-white py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
          >
            Cek Status Kemampuan H5P
          </button>
        </div>
      </div>
    </div>
  );
};
