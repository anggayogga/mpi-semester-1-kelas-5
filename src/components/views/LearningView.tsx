import React, { useEffect, useState } from 'react';
import { LearningModuleSection, StudentRecord, SubjectId } from '../../types/mpi';
import { V3MediaAsset } from '../../types/v3';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import { getQuestionsBySubject } from '../../data/questions';
import { getDefaultSubjectEnrollment } from '../../utils/scoring';
import { fetchMediaAssetsV3Api } from '../../services/v3Api';
import { idbGet, idbSet } from '../../utils/indexedDbCache';
import { SubjectSimulation } from '../simulations/SubjectSimulations';
import { QuestionVisual } from '../visuals/QuestionVisual';
import {
  Bookmark,
  BookOpen,
  Captions,
  CheckCircle2,
  ClipboardList,
  Maximize2,
  Minimize2,
  Play,
  Sparkles,
  Square,
  StickyNote,
  Volume2,
} from 'lucide-react';

interface LearningViewProps {
  student: StudentRecord;
  selectedSubject: SubjectId;
  projectId?: string;
  customMaterials: Partial<Record<SubjectId, Partial<LearningModuleSection>>>;
  onSelectSubject: (subjectId: SubjectId) => void;
  onCompleteStep: (subjectId: SubjectId, stepId: string) => void;
  onSaveReflection: (subjectId: SubjectId, text: string) => void;
  onGoToPractice: (subjectId: SubjectId) => void;
  onGoToEvaluation: (subjectId: SubjectId) => void;
}

const MODULE_STEPS = [
  { id: 'cover', label: '1. Pre-Test & Apersepsi' },
  { id: 'materi', label: '2. Materi Inti & Media' },
  { id: 'audio-video', label: '3. Audio & Storyboard' },
  { id: 'simulasi', label: '4. Simulasi Interaktif' },
  { id: 'aktivitas', label: '5. Refleksi Siswa' },
  { id: 'rangkuman', label: '6. Rangkuman & Siap Uji' },
] as const;

export const LearningView: React.FC<LearningViewProps> = ({
  student,
  selectedSubject,
  projectId = 'proj-asas-2026',
  customMaterials,
  onSelectSubject,
  onCompleteStep,
  onSaveReflection,
  onGoToPractice,
  onGoToEvaluation,
}) => {
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [activeScene, setActiveScene] = useState(0);
  const [reflectionInput, setReflectionInput] = useState(
    student.progress.reflections[selectedSubject] ?? ''
  );
  const [reflectionSaved, setReflectionSaved] = useState(false);

  // V3 Student Player enhancements: Pre-test, Bookmarks, Personal Notes (IndexedDB), Media assets
  const [pretestAnswer, setPretestAnswer] = useState<number | null>(null);
  const [bookmarked, setBookmarked] = useState(false);
  const [studentNote, setStudentNote] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);
  const [showNotesDrawer, setShowNotesDrawer] = useState(false);
  const [mediaAssets, setMediaAssets] = useState<V3MediaAsset[]>([]);

  const visibleSubjects = SUBJECTS.filter((s) =>
    getDefaultSubjectEnrollment(student.religion, s.id)
  );
  const effectiveSubjectId = visibleSubjects.some((s) => s.id === selectedSubject)
    ? selectedSubject
    : visibleSubjects[0]?.id ?? selectedSubject;

  useEffect(() => {
    fetchMediaAssetsV3Api(projectId).then((all) => {
      setMediaAssets(all.filter((m) => m.subject_id === effectiveSubjectId));
    });
    idbGet<boolean>(`bm_${student.id}_${effectiveSubjectId}`).then((v) => setBookmarked(Boolean(v)));
    idbGet<string>(`note_${student.id}_${effectiveSubjectId}`).then((v) => setStudentNote(v ?? ''));
    setPretestAnswer(null);
    setNoteSaved(false);
  }, [projectId, student.id, effectiveSubjectId]);

  const subject = SUBJECT_MAP[effectiveSubjectId];
  const override = customMaterials[effectiveSubjectId];
  const mod: LearningModuleSection = {
    ...subject.module,
    ...override,
    coreConcepts: override?.coreConcepts ?? subject.module.coreConcepts,
    learningObjectives: override?.learningObjectives ?? subject.module.learningObjectives,
  };

  const pretestQuestion = getQuestionsBySubject(effectiveSubjectId).find((q) => q.type === 'PG');
  const completedSteps = student.progress.completedModuleSteps[effectiveSubjectId] ?? [];
  const currentStep = MODULE_STEPS[activeStepIdx];

  const handleSubjectChange = (id: SubjectId) => {
    onSelectSubject(id);
    setActiveStepIdx(0);
    setActiveScene(0);
    setReflectionInput(student.progress.reflections[id] ?? '');
    setReflectionSaved(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  const toggleBookmark = async () => {
    const next = !bookmarked;
    setBookmarked(next);
    await idbSet(`bm_${student.id}_${effectiveSubjectId}`, next);
  };

  const handleSaveNote = async () => {
    await idbSet(`note_${student.id}_${effectiveSubjectId}`, studentNote);
    setNoteSaved(true);
  };

  const toggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(mod.audioScript);
    utter.lang = effectiveSubjectId === 'bahasa-inggris' ? 'en-US' : 'id-ID';
    utter.rate = 0.95;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
    onCompleteStep(effectiveSubjectId, 'audio-video');
  };

  const goStep = (nextIdx: number) => {
    onCompleteStep(effectiveSubjectId, currentStep.id);
    setActiveStepIdx(nextIdx);
    onCompleteStep(effectiveSubjectId, MODULE_STEPS[nextIdx].id);
  };

  const visualSampleForSubject: Record<SubjectId, Parameters<typeof QuestionVisual>[0]['visualType']> = {
    'pendidikan-pancasila': 'pancasila-garuda-kronologi',
    'bahasa-indonesia': 'indo-infografik-buku',
    matematika: 'math-bilangan-tabel',
    ipas: 'ipas-siklus-air',
    'bahasa-inggris': 'eng-denah-arah',
    'seni-budaya': 'seni-ragam-hias',
    pjok: 'pjok-kesadaran-ruang',
    pai: 'pai-hijaiyah-mim',
    pak: 'pak-keluarga-naaman',
    'bahasa-jawa': 'none',
    kka: 'kka-hardware-diagram',
  };

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 overflow-y-auto bg-slate-50 p-4 md:p-8'
          : 'space-y-6'
      }
    >
      {/* Subject Selector Strip & Player Tools */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {visibleSubjects.map((s) => {
              const isSelected = s.id === effectiveSubjectId;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSubjectChange(s.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    isSelected
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-sky-50'
                  }`}
                >
                  {s.shortName}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleBookmark}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ${
                bookmarked
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-amber-50'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" /> {bookmarked ? 'Ditandai' : 'Bookmark'}
            </button>
            <button
              type="button"
              onClick={() => setShowNotesDrawer((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ${
                showNotesDrawer
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-sky-50'
              }`}
            >
              <StickyNote className="h-3.5 w-3.5" /> Catatan Belajar
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen((f) => !f)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              {isFullscreen ? 'Keluar Fullscreen' : 'Mode Fullscreen'}
            </button>
          </div>
        </div>

        {showNotesDrawer && (
          <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50/50 p-4">
            <div className="flex items-center justify-between text-xs font-bold text-slate-900">
              <span>Catatan Pribadi {student.name} — {subject.shortName} (Tersimpan Luring)</span>
              {noteSaved && <span className="text-emerald-700">Tersimpan di perangkat!</span>}
            </div>
            <textarea
              rows={2}
              value={studentNote}
              onChange={(e) => {
                setStudentNote(e.target.value);
                setNoteSaved(false);
              }}
              placeholder="Catat rumus, kata kunci, atau hal yang ingin ditanyakan kepada guru..."
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs"
            />
            <button
              type="button"
              onClick={handleSaveNote}
              className="mt-2 rounded-xl bg-sky-600 px-4 py-1.5 text-xs font-bold text-white"
            >
              Simpan Catatan
            </button>
          </div>
        )}
      </div>

      {/* Interactive MPI Stepper */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Modul Pembelajaran Interaktif · {subject.name}
            </div>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900">{mod.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{mod.subtitle}</p>
          </div>
          <div className="tabular-nums text-xs font-bold text-emerald-700">
            Tahap Selesai: {completedSteps.length} / {MODULE_STEPS.length}
          </div>
        </div>

        {/* Step Navigation */}
        <div className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {MODULE_STEPS.map((st, idx) => {
            const active = idx === activeStepIdx;
            const done = completedSteps.includes(st.id);
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => goStep(idx)}
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-bold transition ${
                  active
                    ? 'bg-sky-600 text-white'
                    : done
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span className="truncate">{st.label}</span>
                {done && !active && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
              </button>
            );
          })}
        </div>

        {/* Step Content */}
        <div className="mt-6">
          {currentStep.id === 'cover' && (
            <div className="space-y-6">
              <div className="rounded-2xl bg-sky-50/70 p-5">
                <h3 className="text-base font-extrabold text-slate-900">Tujuan Pembelajaran (TP)</h3>
                <ul className="mt-3 space-y-2 text-sm text-slate-700">
                  {mod.learningObjectives.map((obj) => (
                    <li key={obj} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Pre-Test Mini Diagnostik */}
              {pretestQuestion && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
                    Pemanasan Pre-Test (1 Soal Cepat)
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-slate-900">{pretestQuestion.prompt}</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {pretestQuestion.options?.map((opt, idx) => {
                      const picked = pretestAnswer === idx;
                      const isRight = idx === pretestQuestion.correctIndex;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setPretestAnswer(idx)}
                          className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                            picked
                              ? isRight
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                                : 'border-amber-500 bg-amber-50 text-amber-900'
                              : 'border-slate-200 bg-slate-50 hover:border-sky-300'
                          }`}
                        >
                          {String.fromCharCode(65 + idx)}. {opt}
                        </button>
                      );
                    })}
                  </div>
                  {pretestAnswer !== null && (
                    <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                      <strong>
                        {pretestAnswer === pretestQuestion.correctIndex
                          ? 'Hebat, jawaban awalmu tepat!'
                          : 'Bagus sudah mencoba! Mari pelajari penjelasannya:'}
                      </strong>{' '}
                      {pretestQuestion.explanation}
                    </div>
                  )}
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl bg-amber-50/70 p-5">
                  <h3 className="text-base font-extrabold text-slate-900">
                    Apersepsi Kontekstual Tirtoyudo
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">{mod.apersepsi}</p>
                </div>
                <div className="rounded-2xl bg-emerald-50/70 p-5">
                  <h3 className="text-base font-extrabold text-slate-900">Pertanyaan Pemantik</h3>
                  <ul className="mt-2 space-y-2 text-sm text-slate-700">
                    {mod.pemantik.map((q) => (
                      <li key={q} className="flex items-start gap-2">
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{q}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {currentStep.id === 'materi' && (
            <div className="space-y-5">
              {mod.coreConcepts.map((concept) => (
                <article key={concept.heading} className="rounded-2xl bg-slate-50 p-5">
                  <h3 className="text-lg font-extrabold text-slate-900">{concept.heading}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">{concept.summary}</p>
                  <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
                    {concept.keyPoints.map((kp) => (
                      <li key={kp} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-600" />
                        <span>{kp}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 rounded-xl bg-white p-3 text-xs font-semibold text-sky-900">
                    Contoh Kontekstual: {concept.localContext}
                  </div>
                </article>
              ))}

              {visualSampleForSubject[effectiveSubjectId] !== 'none' && (
                <QuestionVisual
                  visualType={visualSampleForSubject[effectiveSubjectId]}
                  caption={`Visualisasi Diagram Inti — ${subject.name}`}
                />
              )}

              {mediaAssets.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-bold text-slate-900">
                    Pustaka Media Tambahan Guru ({mediaAssets.length})
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {mediaAssets.map((m) => (
                      <div key={m.media_id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                        <div className="font-bold text-slate-900">{m.title}</div>
                        <div className="text-[11px] text-slate-500">{m.media_type}</div>
                        <p className="mt-1 text-slate-600">{m.description}</p>
                        {m.url_or_data && m.url_or_data.startsWith('data:image') && (
                          <img
                            src={m.url_or_data}
                            alt={m.title}
                            className="mt-2 max-h-40 w-full rounded-lg object-contain"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {currentStep.id === 'audio-video' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowSubtitles((s) => !s)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                    showSubtitles
                      ? 'bg-sky-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <Captions className="h-4 w-4" /> Subtitle / Teks Narasi: {showSubtitles ? 'Aktif' : 'Tersembunyi'}
                </button>
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl bg-sky-50/70 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">
                      Audio Narasi Pembelajaran
                    </h3>
                    <button
                      type="button"
                      onClick={toggleSpeech}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white ${
                        isSpeaking
                          ? 'bg-orange-600 hover:bg-orange-700'
                          : 'bg-sky-600 hover:bg-sky-700'
                      }`}
                    >
                      {isSpeaking ? (
                        <Square className="h-3.5 w-3.5" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                      {isSpeaking ? 'Hentikan Suara' : 'Putar Audio Narasi'}
                    </button>
                  </div>
                  {showSubtitles && (
                    <p className="mt-3 rounded-xl bg-white p-4 text-sm leading-relaxed text-slate-700">
                      {mod.audioScript}
                    </p>
                  )}
                </div>

                <div className="rounded-2xl bg-amber-50/70 p-5">
                  <h3 className="text-base font-extrabold text-slate-900">
                    Video Storyboard Interaktif
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {mod.videoStoryboard.map((sc, idx) => (
                      <button
                        key={sc.scene}
                        type="button"
                        onClick={() => {
                          setActiveScene(idx);
                          onCompleteStep(effectiveSubjectId, 'audio-video');
                        }}
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                          activeScene === idx
                            ? 'bg-amber-600 text-white'
                            : 'bg-white text-slate-700'
                        }`}
                      >
                        <Play className="h-3 w-3" /> Adegan {sc.scene}
                      </button>
                    ))}
                  </div>
                  {mod.videoStoryboard[activeScene] && (
                    <div className="mt-4 rounded-xl bg-white p-4">
                      <div className="text-sm font-extrabold text-slate-900">
                        {mod.videoStoryboard[activeScene].title}
                      </div>
                      {showSubtitles && (
                        <p className="mt-2 text-sm text-slate-700">
                          {mod.videoStoryboard[activeScene].narration}
                        </p>
                      )}
                      <div className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs font-semibold text-slate-600">
                        Petunjuk Visual: {mod.videoStoryboard[activeScene].visualCue}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {currentStep.id === 'simulasi' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-50 p-4 text-sm font-semibold text-slate-700">
                {mod.interactiveActivityPrompt}
              </div>
              <SubjectSimulation
                subjectId={effectiveSubjectId}
                onCompleteInteraction={() => onCompleteStep(effectiveSubjectId, 'simulasi')}
              />
            </div>
          )}

          {currentStep.id === 'aktivitas' && (
            <div className="space-y-4 rounded-2xl bg-slate-50 p-5">
              <h3 className="text-base font-extrabold text-slate-900">Refleksi Pemahaman Siswa</h3>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {mod.reflectionPrompts.map((p) => (
                  <li key={p} className="font-semibold">
                    • {p}
                  </li>
                ))}
              </ul>
              <textarea
                rows={4}
                value={reflectionInput}
                onChange={(e) => {
                  setReflectionInput(e.target.value);
                  setReflectionSaved(false);
                }}
                placeholder="Tuliskan hal baru yang kamu pelajari hari ini..."
                className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onSaveReflection(effectiveSubjectId, reflectionInput);
                    onCompleteStep(effectiveSubjectId, 'aktivitas');
                    setReflectionSaved(true);
                  }}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Simpan Refleksi (+25 XP)
                </button>
                {reflectionSaved && (
                  <span className="text-xs font-bold text-emerald-700">
                    Refleksi tersimpan! Terima kasih sudah berefleksi.
                  </span>
                )}
              </div>
            </div>
          )}

          {currentStep.id === 'rangkuman' && (
            <div className="space-y-6">
              <div className="rounded-2xl bg-emerald-50/80 p-5">
                <h3 className="text-base font-extrabold text-slate-900">
                  Rangkuman Inti {subject.name}
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-slate-800">
                  {mod.summaryPoints.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onCompleteStep(effectiveSubjectId, 'rangkuman');
                    onGoToPractice(effectiveSubjectId);
                  }}
                  className="inline-flex items-center gap-2 rounded-2xl bg-sky-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-sky-700"
                >
                  <BookOpen className="h-4 w-4" /> Lanjut ke Latihan Topik
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCompleteStep(effectiveSubjectId, 'rangkuman');
                    onGoToEvaluation(effectiveSubjectId);
                  }}
                  className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 text-sm font-extrabold text-white hover:bg-amber-600"
                >
                  <ClipboardList className="h-4 w-4" /> Uji Kemampuan di Evaluasi ASAS (50 Soal)
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Prev/Next Navigation */}
        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={activeStepIdx === 0}
            onClick={() => goStep(Math.max(0, activeStepIdx - 1))}
            className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
          >
            ← Tahap Sebelumnya
          </button>
          <span className="tabular-nums text-xs font-semibold text-slate-500">
            Tahap {activeStepIdx + 1} dari {MODULE_STEPS.length}
          </span>
          <button
            type="button"
            disabled={activeStepIdx === MODULE_STEPS.length - 1}
            onClick={() => goStep(Math.min(MODULE_STEPS.length - 1, activeStepIdx + 1))}
            className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-40"
          >
            Tahap Berikutnya →
          </button>
        </div>
      </div>
    </div>
  );
};
