import React, { useCallback, useEffect, useState } from 'react';
import { StudentRecord, SubjectId } from '../../../types/mpi';
import { AiTutorV4Mode, V4ChatMessage, V4Conversation } from '../../../types/v4';
import { SUBJECTS, SUBJECT_MAP } from '../../../data/subjects';
import {
  createTutorConversationV4Api,
  fetchTutorConversationsV4Api,
  sendTutorMessageV4Api,
} from '../../../services/v4Api';
import {
  Bot,
  Camera,
  HelpCircle,
  MessageSquarePlus,
  Mic,
  Send,
  ShieldCheck,
  Volume2,
} from 'lucide-react';

interface SahabatTutorViewProps {
  student: StudentRecord;
  selectedSubject: SubjectId;
  onSelectSubject: (subjectId: SubjectId) => void;
}

const TUTOR_MODES: Array<{ id: AiTutorV4Mode; label: string; desc: string }> = [
  { id: 'EXPLAIN', label: 'Jelaskan', desc: 'Konsep sederhana + contoh Tirtoyudo' },
  { id: 'HINT', label: 'Hint Bertahap', desc: 'Petunjuk 1 -> 2 -> 3 tanpa membocorkan' },
  { id: 'PRACTICE', label: 'Latihan', desc: '5 / 10 soal atau tantangan' },
  { id: 'QUIZ_ME', label: 'Quiz Me', desc: 'Uji pemahaman 1 per 1' },
  { id: 'REVIEW', label: 'Review', desc: 'Ulangi ringkasan materi kelas' },
  { id: 'ASK_MATERIAL', label: 'Tanya Materi', desc: 'Tanya berdasar dokumen guru' },
];

export const SahabatTutorView: React.FC<SahabatTutorViewProps> = ({
  student,
  selectedSubject,
  onSelectSubject,
}) => {
  const [conversations, setConversations] = useState<V4Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<V4ChatMessage[]>([]);
  const [mode, setMode] = useState<AiTutorV4Mode>('EXPLAIN');
  const [hintLevel, setHintLevel] = useState<1 | 2 | 3>(1);
  const [practiceCount, setPracticeCount] = useState<number>(5);
  const [imageCaption, setImageCaption] = useState('');
  const [showPhotoInput, setShowPhotoInput] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadConversations = useCallback(
    async (convId?: string) => {
      try {
        const res = await fetchTutorConversationsV4Api(student.student_id, convId);
        setConversations(res.conversations);
        setMessages(res.messages);
        if (!convId && res.conversations[0]) {
          setActiveConvId(res.conversations[0].conversation_id);
        }
      } catch {
        // handled silently
      }
    },
    [student.student_id]
  );

  useEffect(() => {
    setActiveConvId(undefined);
    void loadConversations();
  }, [loadConversations]);

  const handleNewChat = async () => {
    const res = await createTutorConversationV4Api({
      student_id: student.student_id,
      subject_id: selectedSubject,
      mode,
      title: `Sesi ${SUBJECT_MAP[selectedSubject].shortName}`,
    });
    setActiveConvId(res.conversation_id);
    setHintLevel(1);
    await loadConversations(res.conversation_id);
  };

  const handleSend = async (textOverride?: string, explicitHint?: 1 | 2 | 3) => {
    const msg = (textOverride ?? input).trim();
    if (!msg || sending) return;
    setSending(true);
    setNotice(null);
    try {
      const res = await sendTutorMessageV4Api({
        conversationId: activeConvId,
        studentId: student.student_id,
        subjectId: selectedSubject,
        mode,
        message: msg,
        hintLevel: mode === 'HINT' ? (explicitHint ?? hintLevel) : undefined,
        imageCaption: imageCaption.trim() || undefined,
        practiceCount: mode === 'PRACTICE' ? practiceCount : undefined,
      });
      setActiveConvId(res.conversation_id);
      setMessages(res.messages);
      if (res.nextHintLevel) setHintLevel(res.nextHintLevel);
      if (!textOverride) setInput('');
      setImageCaption('');
      setShowPhotoInput(false);
      await loadConversations(res.conversation_id);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal mengirim pesan ke Sahabat Belajar AI.');
    } finally {
      setSending(false);
    }
  };

  const handleVoiceReadAloud = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setNotice('Fitur baca suara tidak didukung pada peramban ini.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'id-ID';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  };

  const handleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setNotice('Input suara mikrofon belum didukung di peramban ini. Silakan ketik pertanyaanmu.');
      return;
    }
    const rec = new (SpeechRec as new () => {
      lang: string;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      start: () => void;
    })();
    rec.lang = 'id-ID';
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript || '';
      if (text) setInput((prev) => `${prev} ${text}`.trim());
    };
    rec.start();
  };

  const subjectObj = SUBJECT_MAP[selectedSubject];
  const suggestedPrompts = [
    `Jelaskan materi "${subjectObj.module.coreConcepts[0]?.heading || subjectObj.shortName}" dengan contoh nyata.`,
    `Berikan petunjuk langkah pertama untuk memahami ${subjectObj.module.learningObjectives[0] || subjectObj.shortName}.`,
    `Uji pemahamanku 1 soal tentang ${subjectObj.shortName}!`,
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Sahabat Belajar AI — Tutor Pribadi Siswa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Belajar langkah demi langkah bersama tutor ramah anak yang berlandaskan materi & kisi-kisi resmi kelas.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
          <ShieldCheck className="h-4 w-4" />
          Child-Safe & Source-Grounded ({student.full_name})
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          {notice}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-4">
        {/* Sidebar Conversations */}
        <aside className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Riwayat Percakapan
            </h3>
            <button
              type="button"
              onClick={() => void handleNewChat()}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Baru
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600">Mata Pelajaran</label>
            <select
              value={selectedSubject}
              onChange={(e) => onSelectSubject(e.target.value as SubjectId)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 max-h-80 overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada sesi tersimpan. Mulai chat di kanan.</p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.conversation_id}
                  type="button"
                  onClick={() => {
                    setActiveConvId(c.conversation_id);
                    void loadConversations(c.conversation_id);
                  }}
                  className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition ${
                    activeConvId === c.conversation_id
                      ? 'border-sky-300 bg-sky-50 font-semibold text-sky-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <p className="truncate">{c.title}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    {SUBJECT_MAP[c.subject_id]?.shortName} · {c.mode}
                  </p>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Main Chat Area */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white lg:col-span-3">
          {/* Modes */}
          <div className="border-b border-slate-200 p-4">
            <div className="flex flex-wrap gap-2">
              {TUTOR_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  title={m.desc}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    mode === m.id
                      ? 'bg-sky-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {mode === 'HINT' && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                <span>
                  Mode Hint Bertahap aktif: <strong>Hint Level {hintLevel} / 3</strong> (tidak langsung membocorkan jawaban).
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void handleSend(`Berikan petunjuk lanjutan level ${hintLevel}`, hintLevel)
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Minta Hint {hintLevel}
                </button>
              </div>
            )}

            {mode === 'PRACTICE' && (
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-700">
                <span>Jumlah Latihan:</span>
                {[5, 10, 15].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setPracticeCount(cnt)}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${
                      practiceCount === cnt ? 'bg-slate-900 text-white' : 'border border-slate-200'
                    }`}
                  >
                    {cnt === 15 ? 'Tantangan' : `${cnt} Soal`}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto p-4 min-h-[320px] max-h-[460px]">
            {messages.length === 0 ? (
              <div className="space-y-3 py-6 text-center">
                <Bot className="mx-auto h-9 w-9 text-sky-600" />
                <p className="text-sm font-semibold text-slate-800">
                  Halo {student.full_name}! Pilih saran pertanyaan atau ketik pertanyaan belajarmu.
                </p>
                <div className="mx-auto flex max-w-xl flex-col gap-2">
                  {suggestedPrompts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => void handleSend(p)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-left text-xs text-slate-700 hover:border-sky-300 hover:bg-sky-50"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.message_id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                      m.role === 'user'
                        ? 'bg-sky-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    {m.image_caption && (
                      <p className="mb-1 text-[11px] opacity-85">Catatan Foto: {m.image_caption}</p>
                    )}
                    <p className="whitespace-pre-line">{m.content}</p>
                    {m.role === 'assistant' && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-1.5 text-[11px] text-slate-500">
                        <span>{m.source_label || 'Materi Kelas V'}</span>
                        <button
                          type="button"
                          onClick={() => handleVoiceReadAloud(m.content)}
                          className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          Bacakan
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Input Bar */}
          <div className="border-t border-slate-200 p-4 space-y-2">
            {showPhotoInput && (
              <input
                type="text"
                placeholder="Ketik teks/keterangan dari foto catatan atau soal bukumu..."
                value={imageCaption}
                onChange={(e) => setImageCaption(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                title="Tambah konteks catatan/foto"
                onClick={() => setShowPhotoInput(!showPhotoInput)}
                className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50"
              >
                <Camera className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Bicara pakai mikrofon"
                onClick={handleVoiceInput}
                className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50"
              >
                <Mic className="h-4 w-4" />
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={`Tulis pertanyaan ${SUBJECT_MAP[selectedSubject].shortName} kamu di sini...`}
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <button
                type="button"
                disabled={sending || !input.trim()}
                onClick={() => void handleSend()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {sending ? 'Mengirim...' : 'Kirim'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
