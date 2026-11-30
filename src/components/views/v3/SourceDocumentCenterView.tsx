import React, { useEffect, useState } from 'react';
import { AuthSession, SubjectId } from '../../../types/mpi';
import { V3Document, V3Indicator } from '../../../types/v3';
import { SUBJECTS, SUBJECT_MAP } from '../../../data/subjects';
import {
  analyzeDocumentV3Api,
  deleteDocumentV3Api,
  fetchDocumentsV3Api,
  upsertIndicatorV3Api,
} from '../../../services/v3Api';
import { TeacherAuthGate } from '../TeacherAuthGate';
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  FileText,
  Trash2,
  UploadCloud,
} from 'lucide-react';

interface SourceDocumentCenterViewProps {
  projectId: string;
  session: AuthSession | null;
  onAuthenticated: (s: AuthSession) => void;
  onIndicatorsChanged?: () => void;
}

const SAMPLE_KISI_PASTE = `Bahasa Indonesia | Teks Narasi & Ide Pokok | Disajikan paragraf bacaan tentang pantai Tirtoyudo, siswa dapat menentukan ide pokok paragraf. | Menentukan ide pokok paragraf | L1 | PG | 5
Matematika | Operasi Pecahan & Desimal | Disajikan soal cerita pembagian hasil panen desa Pujiharjo, siswa dapat menghitung operasi pecahan campuran. | Menyelesaikan operasi hitung pecahan | L2 | PGK_MCMA | 3
IPAS | Siklus Air | Belum Tersedia | Memahami tahapan penguapan dan kondensasi | L1 | PG | 2`;

export const SourceDocumentCenterView: React.FC<SourceDocumentCenterViewProps> = ({
  projectId,
  session,
  onAuthenticated,
  onIndicatorsChanged,
}) => {
  const isTeacher = session?.role === 'teacher' || session?.role === 'admin';
  const [documents, setDocuments] = useState<V3Document[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [pasteTitle, setPasteTitle] = useState('kisi-kisi-tambahan.txt');
  const [pasteText, setPasteText] = useState('');
  const [subjectHint, setSubjectHint] = useState<SubjectId | ''>('');
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchDocumentsV3Api(projectId).then((docs) => {
      setDocuments(docs);
      if (docs[0]) setSelectedDocId(docs[0].doc_id);
    });
  }, [projectId]);

  if (!isTeacher) {
    return <TeacherAuthGate session={session} onAuthenticated={onAuthenticated} />;
  }

  const processFiles = async (files: FileList | File[]) => {
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const list = Array.from(files);
      for (const file of list) {
        const ext = file.name.split('.').pop()?.toLowerCase() || 'txt';
        const isBinary = ['pdf', 'docx', 'xlsx', 'xls', 'png', 'jpg', 'jpeg', 'webp'].includes(ext);

        let textContent = '';
        let base64: string | undefined;

        if (isBinary) {
          const buf = await file.arrayBuffer();
          const bytes = new Uint8Array(buf);
          let binary = '';
          const chunk = 0x8000;
          for (let i = 0; i < bytes.length; i += chunk) {
            binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
          }
          base64 = btoa(binary);
        } else {
          textContent = await file.text();
        }

        const res = await analyzeDocumentV3Api(
          {
            project_id: projectId,
            filename: file.name,
            file_type: ext,
            text_content: textContent,
            base64,
            subject_hint: subjectHint || undefined,
          },
          session?.token ?? null
        );
        if (res.error) {
          setError(res.error);
        } else if (res.documents) {
          setDocuments(res.documents);
          if (res.document) setSelectedDocId(res.document.doc_id);
          setNotice(`Dokumen "${file.name}" berhasil diekstrak dan dianalisis Agent 1.`);
          onIndicatorsChanged?.();
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzePaste = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteText.trim()) return;
    setLoading(true);
    setError('');
    setNotice('');
    const res = await analyzeDocumentV3Api(
      {
        project_id: projectId,
        filename: pasteTitle.trim() || 'kisi-kisi-tempelan.txt',
        file_type: 'txt',
        text_content: pasteText,
        subject_hint: subjectHint || undefined,
      },
      session?.token ?? null
    );
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.documents) setDocuments(res.documents);
    if (res.document) setSelectedDocId(res.document.doc_id);
    setNotice('Teks kisi-kisi berhasil dianalisis dengan aturan anti-halusinasi.');
    onIndicatorsChanged?.();
  };

  const handleDeleteDoc = async (docId: string) => {
    const res = await deleteDocumentV3Api(projectId, docId, session?.token ?? null);
    if (res.documents) {
      setDocuments(res.documents);
      if (selectedDocId === docId) {
        setSelectedDocId(res.documents[0]?.doc_id ?? null);
      }
    }
  };

  const handleApproveCandidate = async (candId: string, doc: V3Document) => {
    const cand = doc.analysis_report?.candidates.find((c) => c.id === candId);
    if (!cand || cand.subject_id === 'belum-diketahui') return;
    const indPayload: Partial<V3Indicator> & {
      project_id: string;
      subject_id: SubjectId;
      indicator_text: string;
    } = {
      project_id: projectId,
      doc_id: doc.doc_id,
      source_document: doc.filename,
      source_page: cand.source_page,
      subject_id: cand.subject_id,
      material: cand.material,
      indicator_text: cand.indicator,
      tp: cand.learning_objective,
      cognitive_level: cand.cognitive_level,
      question_type: cand.question_type,
      target_count: cand.question_count ?? 1,
      missing_fields: cand.missing_fields,
      validated: true,
    };
    const res = await upsertIndicatorV3Api(indPayload, session?.token ?? null);
    if (!res.error) {
      setNotice(`Indikator "${cand.indicator.slice(0, 48)}..." disetujui & masuk Curriculum Mapping.`);
      onIndicatorsChanged?.();
    }
  };

  const activeDoc = documents.find((d) => d.doc_id === selectedDocId) ?? documents[0] ?? null;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Agent 1 · Document Analyzer & OCR Extractor
            </div>
            <h1 className="mt-1 text-xl font-bold text-slate-900">
              Pusat Dokumen Sumber Kisi-Kisi & Validasi Fakta
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Unggah PDF, DOCX, XLSX/CSV, TXT, atau PNG/JPG. Data yang tidak tercantum di dokumen ditandai{' '}
              <strong>Belum Tersedia</strong> dan tidak pernah dikarang otomatis.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setPasteTitle('contoh-kisi-tirtoyudo.txt');
              setPasteText(SAMPLE_KISI_PASTE);
            }}
            className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100"
          >
            Muat Contoh Teks Kisi-Kisi
          </button>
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
        {/* Upload & Paste Column */}
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.length) processFiles(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${
              dragActive ? 'border-sky-500 bg-sky-50' : 'border-slate-300 bg-slate-50/70'
            }`}
          >
            <UploadCloud className="mx-auto h-8 w-8 text-sky-600" />
            <div className="mt-2 text-sm font-bold text-slate-900">
              Tarik & Lepas Berkas Kisi-Kisi (Multi-file)
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Mendukung PDF, DOCX, XLSX, CSV, TXT, PNG, JPG
            </p>
            <label className="mt-3 inline-block cursor-pointer rounded-xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-sky-700">
              Pilih Berkas dari Perangkat
              <input
                type="file"
                multiple
                accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.png,.jpg,.jpeg,.webp"
                onChange={(e) => {
                  if (e.target.files?.length) processFiles(e.target.files);
                }}
                className="sr-only"
              />
            </label>
          </div>

          <form onSubmit={handleAnalyzePaste} className="space-y-3 border-t border-slate-100 pt-4">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Atau Tempel Teks / Tabel Kisi-Kisi
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-xs font-bold text-slate-700">
                Nama Dokumen
                <input
                  type="text"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Petunjuk Mapel (Opsional)
                <select
                  value={subjectHint}
                  onChange={(e) => setSubjectHint(e.target.value as SubjectId | '')}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="">Deteksi Otomatis</option>
                  {SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shortName}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Format baris dipisah pipe (|) atau titik koma (;): Mapel | Materi | Indikator | TP | Level | Bentuk Soal | Jumlah"
              className="w-full rounded-xl border border-slate-200 p-3 text-xs font-mono focus:border-sky-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !pasteText.trim()}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {loading ? 'Menganalisis Dokumen...' : 'Analisis Dokumen via Agent 1'}
            </button>
          </form>

          {/* Uploaded Documents List */}
          <div className="border-t border-slate-100 pt-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Dokumen Tersimpan ({documents.length})
            </h2>
            <div className="mt-2.5 max-h-64 space-y-2 overflow-y-auto">
              {documents.map((doc) => (
                <div
                  key={doc.doc_id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
                    activeDoc?.doc_id === doc.doc_id
                      ? 'border-sky-400 bg-sky-50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedDocId(doc.doc_id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <FileText className="h-4 w-4 shrink-0 text-sky-600" />
                    <div className="min-w-0">
                      <div className="truncate font-bold text-slate-900">{doc.filename}</div>
                      <div className="text-[11px] text-slate-500">
                        {doc.file_type.toUpperCase()} · {doc.page_count} hal · {doc.processing_status}
                      </div>
                    </div>
                  </button>
                  {doc.doc_id !== 'doc-kisi-asas-2026' && (
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(doc.doc_id)}
                      aria-label={`Hapus ${doc.filename}`}
                      className="rounded-lg p-1 text-red-600 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Inspection & Mapping Preview Column */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          {!activeDoc ? (
            <div className="py-16 text-center text-xs text-slate-500">
              Pilih atau unggah dokumen kisi-kisi untuk melihat hasil ekstraksi Agent 1.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <FileSearch className="h-4 w-4 text-sky-600" /> {activeDoc.filename}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Diunggah oleh {activeDoc.uploaded_by} · Status:{' '}
                    <strong>{activeDoc.processing_status}</strong>
                  </div>
                </div>
                {activeDoc.analysis_report && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-right text-xs">
                    <div className="font-semibold text-slate-500">Skor Keyakinan</div>
                    <div className="tabular-nums text-lg font-extrabold text-sky-700">
                      {activeDoc.analysis_report.average_confidence}%
                    </div>
                  </div>
                )}
              </div>

              {/* Warnings */}
              {activeDoc.analysis_report &&
                (activeDoc.analysis_report.missing_info_warnings.length > 0 ||
                  activeDoc.analysis_report.duplicate_warnings.length > 0 ||
                  activeDoc.analysis_report.conflict_warnings.length > 0) && (
                  <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                    <div className="flex items-center gap-1.5 font-bold">
                      <AlertTriangle className="h-4 w-4 text-amber-600" /> Temuan Validasi Sumber
                    </div>
                    {activeDoc.analysis_report.missing_info_warnings.map((w, i) => (
                      <div key={`m-${i}`}>• Info Kurang: {w}</div>
                    ))}
                    {activeDoc.analysis_report.duplicate_warnings.map((w, i) => (
                      <div key={`d-${i}`}>• Indikasi Duplikasi: {w}</div>
                    ))}
                    {activeDoc.analysis_report.conflict_warnings.map((w, i) => (
                      <div key={`c-${i}`}>• Konflik Antar Baris: {w}</div>
                    ))}
                  </div>
                )}

              {/* Preview Teks Terekstrak */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Pratinjau Teks Hasil Ekstraksi
                </h3>
                <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-mono text-slate-700">
                  {activeDoc.extracted_text}
                </pre>
              </div>

              {/* Extracted Candidates Table */}
              {activeDoc.analysis_report && activeDoc.analysis_report.candidates.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Hasil Pemetaan Baris ({activeDoc.analysis_report.candidates.length} Kandidat)
                  </h3>
                  <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 font-bold text-slate-700">
                        <tr>
                          <th className="p-2.5">Mapel</th>
                          <th className="p-2.5">Materi & TP</th>
                          <th className="p-2.5">Indikator</th>
                          <th className="p-2.5">Level / Bentuk</th>
                          <th className="p-2.5">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeDoc.analysis_report.candidates.map((cand) => (
                          <tr key={cand.id} className="bg-white">
                            <td className="p-2.5 font-bold text-slate-900">
                              {cand.subject_id === 'belum-diketahui'
                                ? cand.subject_label
                                : SUBJECT_MAP[cand.subject_id]?.shortName}
                              <div className="tabular-nums text-[10px] text-slate-500">
                                Conf: {cand.confidence_score}%
                              </div>
                            </td>
                            <td className="p-2.5">
                              <div className="font-semibold text-slate-800">{cand.material}</div>
                              <div className="text-[11px] text-slate-500">{cand.learning_objective}</div>
                            </td>
                            <td className="p-2.5 text-slate-700">
                              {cand.indicator}
                              {cand.missing_fields.length > 0 && (
                                <div className="mt-1 font-bold text-amber-700">
                                  Kosong: {cand.missing_fields.join(', ')}
                                </div>
                              )}
                            </td>
                            <td className="p-2.5 text-slate-700">
                              {cand.cognitive_level} / {cand.question_type}
                            </td>
                            <td className="p-2.5">
                              {cand.subject_id !== 'belum-diketahui' ? (
                                <button
                                  type="button"
                                  onClick={() => handleApproveCandidate(cand.id, activeDoc)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                                >
                                  <CheckCircle2 className="h-3 w-3" /> Setujui
                                </button>
                              ) : (
                                <span className="text-[11px] font-bold text-amber-700">Perlu Mapel</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
