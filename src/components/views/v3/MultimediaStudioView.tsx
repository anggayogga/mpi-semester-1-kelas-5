import React, { useEffect, useState } from 'react';
import { AuthSession, SubjectId } from '../../../types/mpi';
import { MediaKind, V3MediaAsset } from '../../../types/v3';
import { SUBJECTS, SUBJECT_MAP } from '../../../data/subjects';
import {
  deleteMediaAssetV3Api,
  fetchMediaAssetsV3Api,
  generateStoryboardV3Api,
  upsertMediaAssetV3Api,
} from '../../../services/v3Api';
import { TeacherAuthGate } from '../TeacherAuthGate';
import { Film, Image, Play, Plus, Trash2, Upload, Volume2 } from 'lucide-react';

interface MultimediaStudioViewProps {
  projectId: string;
  session: AuthSession | null;
  onAuthenticated: (s: AuthSession) => void;
}

const MEDIA_TYPES: Array<{ value: MediaKind; label: string }> = [
  { value: 'image', label: 'Gambar Ilustrasi' },
  { value: 'infographic', label: 'Infografik' },
  { value: 'video', label: 'Video Pembelajaran (3–5 Menit)' },
  { value: 'audio', label: 'Audio Narasi' },
  { value: 'animation', label: 'Animasi Interaktif' },
  { value: 'simulation', label: 'Simulasi Interaktif' },
  { value: 'interactive_diagram', label: 'Diagram Interaktif' },
  { value: 'interactive_timeline', label: 'Timeline Interaktif' },
  { value: 'flashcard', label: 'Kartu Flashcard' },
  { value: 'hotspot', label: 'Gambar Hotspot' },
];

export const MultimediaStudioView: React.FC<MultimediaStudioViewProps> = ({
  projectId,
  session,
  onAuthenticated,
}) => {
  const isTeacher = session?.role === 'teacher' || session?.role === 'admin';
  const [assets, setAssets] = useState<V3MediaAsset[]>([]);
  const [filterSubject, setFilterSubject] = useState<SubjectId | 'ALL'>('ALL');
  const [selectedAsset, setSelectedAsset] = useState<V3MediaAsset | null>(null);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);

  // Storyboard generator
  const [sbSubject, setSbSubject] = useState<SubjectId>('ipas');
  const [sbTopic, setSbTopic] = useState('Siklus Air & Pelestarian Alam');
  const [sbMinutes, setSbMinutes] = useState(4);
  const [loading, setLoading] = useState(false);

  // Add manual asset / local upload
  const [newSubject, setNewSubject] = useState<SubjectId>('bahasa-indonesia');
  const [newKind, setNewKind] = useState<MediaKind>('infographic');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDataUrl, setNewDataUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    fetchMediaAssetsV3Api(projectId).then((list) => {
      setAssets(list);
      if (list[0]) setSelectedAsset(list[0]);
    });
  }, [projectId]);

  if (!isTeacher) {
    return <TeacherAuthGate session={session} onAuthenticated={onAuthenticated} />;
  }

  const handleGenerateStoryboard = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setNotice('');
    const res = await generateStoryboardV3Api(
      {
        project_id: projectId,
        subject_id: sbSubject,
        topic: sbTopic.trim() || SUBJECT_MAP[sbSubject].module.title,
        duration_minutes: sbMinutes,
      },
      session?.token ?? null
    );
    setLoading(false);
    if (res.mediaAssets) setAssets(res.mediaAssets);
    if (res.asset) {
      setSelectedAsset(res.asset);
      setActiveSceneIdx(0);
    }
    setNotice(
      res.aiMode === 'gemini'
        ? 'Storyboard video 3–5 menit berhasil dibuat via Gemini AI!'
        : 'Storyboard video berhasil dibuat dengan mesin narasi kurikulum lokal (render video MP4 eksternal memerlukan layanan video generator).'
    );
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const res = await upsertMediaAssetV3Api(
      {
        project_id: projectId,
        subject_id: newSubject,
        media_type: newKind,
        title: newTitle.trim(),
        description: newDesc.trim() || 'Media pembelajaran kontekstual Kelas V SDN 1 Pujiharjo',
        url_or_data: newDataUrl,
        validated: true,
        status: newDataUrl ? 'LOCAL_UPLOAD' : 'READY',
      },
      session?.token ?? null
    );
    if (res.mediaAssets) {
      setAssets(res.mediaAssets);
      setNewTitle('');
      setNewDesc('');
      setNewDataUrl(null);
      setNotice('Aset multimedia berhasil disimpan & dipasangkan ke modul.');
    }
  };

  const handleDelete = async (mediaId: string) => {
    const res = await deleteMediaAssetV3Api(projectId, mediaId, session?.token ?? null);
    if (res.mediaAssets) {
      setAssets(res.mediaAssets);
      if (selectedAsset?.media_id === mediaId) {
        setSelectedAsset(res.mediaAssets[0] ?? null);
      }
    }
  };

  const speakNarration = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = selectedAsset?.subject_id === 'bahasa-inggris' ? 'en-US' : 'id-ID';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  };

  const visibleAssets =
    filterSubject === 'ALL' ? assets : assets.filter((a) => a.subject_id === filterSubject);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
          Agent 3 & Agent 4 · Instructional Design & Multimedia Video Engine
        </div>
        <h1 className="mt-1 text-xl font-bold text-slate-900">
          Studio Multimedia, Video Storyboard (3–5 Menit) & Pustaka Aset
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Kelola aset gambar, infografik, audio narasi, simulasi, dan storyboard video beserta subtitle & prompt produksi.
        </p>
        {notice && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
            {notice}
          </div>
        )}
      </section>

      {/* Video Storyboard Generator + Local Media Upload */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleGenerateStoryboard}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Film className="h-4 w-4 text-sky-600" /> Generator Naskah & Storyboard Video (3–5 Menit)
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-bold text-slate-700">
              Mata Pelajaran
              <select
                value={sbSubject}
                onChange={(e) => setSbSubject(e.target.value as SubjectId)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortName}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-slate-700">
              Durasi (Menit)
              <select
                value={sbMinutes}
                onChange={(e) => setSbMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value={3}>3 Menit</option>
                <option value={4}>4 Menit</option>
                <option value={5}>5 Menit</option>
              </select>
            </label>
          </div>
          <input
            type="text"
            value={sbTopic}
            onChange={(e) => setSbTopic(e.target.value)}
            placeholder="Topik pembelajaran..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-sky-600 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            {loading ? 'Menyusun Storyboard...' : 'Buat Storyboard Video + Narasi + Subtitle'}
          </button>
        </form>

        <form
          onSubmit={handleCreateAsset}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-emerald-600" /> Unggah Media Lokal / Tambah Aset Baru
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value as SubjectId)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName}
                </option>
              ))}
            </select>
            <select
              value={newKind}
              onChange={(e) => setNewKind(e.target.value as MediaKind)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
            >
              {MEDIA_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Judul media (mis. Peta Tirtoyudo & Siklus Air)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" /> Pilih Gambar / Audio / Video Lokal
              <input
                type="file"
                accept="image/*,audio/*,video/*"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
                className="sr-only"
              />
            </label>
            {newDataUrl && <span className="text-xs font-bold text-emerald-700">Berkas siap!</span>}
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700"
          >
            Simpan ke Pustaka Media
          </button>
        </form>
      </div>

      {/* Media Library + Inspector */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">Pustaka Media ({visibleAssets.length})</h2>
            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value as SubjectId | 'ALL')}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold"
            >
              <option value="ALL">Semua Mapel</option>
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {visibleAssets.map((a) => (
              <div
                key={a.media_id}
                className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
                  selectedAsset?.media_id === a.media_id
                    ? 'border-sky-400 bg-sky-50'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAsset(a);
                    setActiveSceneIdx(0);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  {a.media_type === 'video' ? (
                    <Film className="h-4 w-4 shrink-0 text-amber-600" />
                  ) : (
                    <Image className="h-4 w-4 shrink-0 text-sky-600" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-900">{a.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {SUBJECT_MAP[a.subject_id]?.shortName} · {a.media_type} · {a.status}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(a.media_id)}
                  aria-label={`Hapus ${a.title}`}
                  className="rounded-lg p-1 text-red-600 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          {!selectedAsset ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Pilih aset media untuk melihat pratinjau, storyboard, dan naskah.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-bold uppercase text-sky-700">
                    {SUBJECT_MAP[selectedAsset.subject_id]?.name} · {selectedAsset.media_type}
                  </div>
                  <h2 className="text-base font-bold text-slate-900">{selectedAsset.title}</h2>
                </div>
                {selectedAsset.video_script && (
                  <button
                    type="button"
                    onClick={() => speakNarration(selectedAsset.video_script)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> Putar Narasi
                  </button>
                )}
              </div>

              <p className="text-xs leading-relaxed text-slate-600">{selectedAsset.description}</p>

              {selectedAsset.url_or_data && selectedAsset.url_or_data.startsWith('data:image') && (
                <img
                  src={selectedAsset.url_or_data}
                  alt={selectedAsset.title}
                  className="max-h-64 w-full rounded-xl border border-slate-200 object-contain"
                />
              )}

              {selectedAsset.storyboard.length > 0 && (
                <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                  <div className="flex flex-wrap gap-2">
                    {selectedAsset.storyboard.map((sc, idx) => (
                      <button
                        key={sc.scene}
                        type="button"
                        onClick={() => setActiveSceneIdx(idx)}
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                          activeSceneIdx === idx
                            ? 'bg-amber-600 text-white'
                            : 'border border-amber-200 bg-white text-slate-700'
                        }`}
                      >
                        <Play className="h-3 w-3" /> Adegan {sc.scene} ({sc.durationSeconds}d)
                      </button>
                    ))}
                  </div>
                  {selectedAsset.storyboard[activeSceneIdx] && (
                    <div className="space-y-2 rounded-xl bg-white p-4 text-xs">
                      <div className="font-bold text-slate-900">
                        {selectedAsset.storyboard[activeSceneIdx].title}
                      </div>
                      <div className="text-slate-700">
                        <strong>Narasi:</strong> {selectedAsset.storyboard[activeSceneIdx].narration}
                      </div>
                      <div className="text-slate-600">
                        <strong>Visual:</strong>{' '}
                        {selectedAsset.storyboard[activeSceneIdx].visualDescription}
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2 text-slate-600">
                        <strong>Subtitle:</strong> {selectedAsset.storyboard[activeSceneIdx].subtitle}
                      </div>
                      <div className="text-[11px] font-mono text-sky-800">
                        Video Prompt: {selectedAsset.storyboard[activeSceneIdx].videoPrompt}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {selectedAsset.prompt && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="font-bold text-slate-700">Prompt Produksi Media:</div>
                  <div className="mt-1 font-mono text-slate-600">{selectedAsset.prompt}</div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
