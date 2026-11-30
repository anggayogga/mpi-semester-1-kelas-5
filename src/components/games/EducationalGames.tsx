import React, { useMemo, useState } from 'react';
import { SubjectId } from '../../types/mpi';
import { getDefaultSubjectEnrollment } from '../../utils/scoring';
import { CheckCircle2, Gamepad2, RotateCcw, Sparkles, Trophy, ArrowRight } from 'lucide-react';

interface EducationalGamesProps {
  completedGames: string[];
  studentReligion?: string | null;
  onCompleteGame: (gameId: string, subjectId: SubjectId, title: string, xpEarned: number) => void;
}

type GameKey =
  | 'game-indo-sinonim'
  | 'game-math-nilai-tempat'
  | 'game-ipas-siklus-air'
  | 'game-eng-market'
  | 'game-pancasila-norma'
  | 'game-seni-nada'
  | 'game-pjok-strategi'
  | 'game-pai-tajwid'
  | 'game-pak-teladan'
  | 'game-jawa-rinengga'
  | 'game-kka-maze';

const GAME_CATALOG: {
  id: GameKey;
  subjectId: SubjectId;
  title: string;
  genre: string;
  description: string;
  xp: number;
}[] = [
  {
    id: 'game-indo-sinonim',
    subjectId: 'bahasa-indonesia',
    title: 'Pasangan Kata & Majas',
    genre: 'Matching Game',
    description: 'Pasangkan sinonim, antonim, dan arti majas metafora dengan tepat.',
    xp: 60,
  },
  {
    id: 'game-math-nilai-tempat',
    subjectId: 'matematika',
    title: 'Rakit Bilangan & Pecahan',
    genre: 'Puzzle Angka',
    description: 'Susun kartu nilai tempat hingga 100.000 dan cocokkan nilai pecahan.',
    xp: 65,
  },
  {
    id: 'game-ipas-siklus-air',
    subjectId: 'ipas',
    title: 'Timeline Siklus Air & Ekosistem',
    genre: 'Sorting & Timeline',
    description: 'Urutkan 4 tahap siklus air dan pilah komponen biotik vs abiotik.',
    xp: 60,
  },
  {
    id: 'game-eng-market',
    subjectId: 'bahasa-inggris',
    title: 'Special Recipe Sequence',
    genre: 'Ordering Game',
    description: 'Susun langkah memasak First, Next, Then, Finally dan takaran pasar.',
    xp: 60,
  },
  {
    id: 'game-pjok-strategi',
    subjectId: 'pjok',
    title: 'Tantangan Fair Play & Gerak Aman',
    genre: 'Quiz Strategi',
    description: 'Pilih keputusan tepat terkait kesadaran ruang, air aman, dan inklusif.',
    xp: 55,
  },
  {
    id: 'game-jawa-rinengga',
    subjectId: 'bahasa-jawa',
    title: 'Cocokkan Basa Rinengga',
    genre: 'Memory & Matching',
    description: 'Kenali paribasan, bebasan, dan saloka Jawa beserta maknanya.',
    xp: 60,
  },
  {
    id: 'game-kka-maze',
    subjectId: 'kka',
    title: 'Labirin Robot KKA Level 1–2',
    genre: 'Game Petualangan',
    description: 'Program langkah robot menghindari rintangan untuk mengambil bintang.',
    xp: 75,
  },
  {
    id: 'game-pancasila-norma',
    subjectId: 'pendidikan-pancasila',
    title: 'Pilah Norma & Linimasa 1945',
    genre: 'Sorting Pancasila',
    description: 'Kelompokkan hak-kewajiban seimbang serta tonggak sejarah Pancasila.',
    xp: 60,
  },
  {
    id: 'game-seni-nada',
    subjectId: 'seni-budaya',
    title: 'Pasangkan Ragam Hias & Musik',
    genre: 'Matching Seni',
    description: 'Cocokkan warna sekunder, alat musik melodis/ritmis, dan pola lantai tari.',
    xp: 60,
  },
  {
    id: 'game-pai-tajwid',
    subjectId: 'pai',
    title: 'Cocokkan Tajwid Mim Sukun & Akhlak',
    genre: 'Matching PAI',
    description: 'Pasangkan hukum Mim Sukun, Asmaulhusna, dan makna Surah Al-Asr.',
    xp: 60,
  },
  {
    id: 'game-pak-teladan',
    subjectId: 'pak',
    title: 'Pilah Sikap Manusia Baru & Naaman',
    genre: 'Sorting PAK',
    description: 'Pilah sikap manusia baru Kristiani sesuai kisah Naaman, Paskah, dan Saulus.',
    xp: 60,
  },
];

export const EducationalGames: React.FC<EducationalGamesProps> = ({
  completedGames,
  studentReligion,
  onCompleteGame,
}) => {
  const [activeGame, setActiveGame] = useState<GameKey>('game-indo-sinonim');

  const visibleGames = useMemo(
    () =>
      studentReligion
        ? GAME_CATALOG.filter((g) => getDefaultSubjectEnrollment(studentReligion, g.subjectId))
        : GAME_CATALOG,
    [studentReligion]
  );

  const effectiveActiveGame = visibleGames.some((g) => g.id === activeGame)
    ? activeGame
    : visibleGames[0]?.id ?? 'game-indo-sinonim';

  const meta = visibleGames.find((g) => g.id === effectiveActiveGame) ?? GAME_CATALOG[0];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">Arena Permainan Edukatif Kelas 5</h2>
            <p className="mt-1 text-sm text-slate-600">
              Selesaikan misi permainan di bawah ini untuk mendapatkan XP tambahan dan membuka lencana prestasi!
            </p>
          </div>
          <div className="tabular-nums text-sm font-bold text-emerald-700">
            Selesai: {completedGames.filter((id) => visibleGames.some((vg) => vg.id === id)).length} / {visibleGames.length} Permainan
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {visibleGames.map((g) => {
            const isDone = completedGames.includes(g.id);
            const isActive = effectiveActiveGame === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGame(g.id)}
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                  isActive
                    ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-200'
                    : 'border-slate-200 bg-white hover:border-sky-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-sky-700">{g.genre}</span>
                    {isDone && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                  </div>
                  <div className="mt-1.5 text-sm font-extrabold text-slate-900">{g.title}</div>
                  <p className="mt-1 text-xs text-slate-600">{g.description}</p>
                </div>
                <div className="mt-3 text-xs font-bold text-amber-700">+{g.xp} XP</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="h-5 w-5 text-sky-600" />
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">{meta.title}</h3>
              <p className="text-xs text-slate-500">
                {meta.genre} · Hadiah +{meta.xp} XP
              </p>
            </div>
          </div>
          {completedGames.includes(meta.id) && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
              <Trophy className="h-4 w-4" /> Sudah Dituntaskan
            </span>
          )}
        </div>

        {activeGame === 'game-indo-sinonim' && (
          <MatchingGame
            pairs={[
              { left: 'Rajin (Sinonim)', right: 'Tekun' },
              { left: 'Pemalu (Antonim)', right: 'Percaya diri' },
              { left: 'Kutubuku (Metafora)', right: 'Gemar membaca' },
              { left: 'me- + sapu', right: 'Menyapu' },
            ]}
            onWin={() => onCompleteGame(meta.id, meta.subjectId, meta.title, meta.xp)}
          />
        )}

        {activeGame === 'game-math-nilai-tempat' && (
          <MatchingGame
            pairs={[
              { left: '60.000 + 4.000 + 800 + 20 + 5', right: '64.825' },
              { left: 'Bilangan Prima Terkecil', right: '2' },
              { left: 'KPK dari 4 dan 6', right: '12' },
              { left: '1/2 + 1/3', right: '5/6' },
            ]}
            onWin={() => onCompleteGame(meta.id, meta.subjectId, meta.title, meta.xp)}
          />
        )}

        {activeGame === 'game-ipas-siklus-air' && (
          <OrderTimelineGame
            title="Urutkan 4 Tahap Siklus Air dari Awal hingga Meresap ke Tanah!"
            correctOrder={[
              '1. Evaporasi (Air laut menguap terkena panas matahari)',
              '2. Kondensasi (Uap air mendingin membentuk awan)',
              '3. Presipitasi (Butiran air jatuh menjadi hujan)',
              '4. Infiltrasi (Air hujan meresap ke dalam pori tanah)',
            ]}
            onWin={() => onCompleteGame(meta.id, meta.subjectId, meta.title, meta.xp)}
          />
        )}

        {activeGame === 'game-eng-market' && (
          <OrderTimelineGame
            title="Susun Langkah Resep Membuat Teh Manis (First → Finally)!"
            correctOrder={[
              'First, boil some fresh water in a kettle.',
              'Next, put a tea bag and sugar into a cup.',
              'Then, pour the hot water carefully into the cup.',
              'Finally, stir well and serve the warm tea.',
            ]}
            onWin={() => onCompleteGame(meta.id, meta.subjectId, meta.title, meta.xp)}
          />
        )}

        {activeGame === 'game-pjok-strategi' && (
          <SortingGame
            leftLabel="Sesuai Prinsip Sportif & Aman"
            rightLabel="Melanggar / Berbahaya"
            items={[
              { text: 'Pemanasan sebelum masuk kolam renang', target: 'left' },
              { text: 'Berlari kencang di tepi kolam yang licin', target: 'right' },
              { text: 'Mengoper bola kepada teman di ruang kosong', target: 'left' },
              { text: 'Memodifikasi aturan agar semua teman ikut bermain', target: 'left' },
            ]}
            onWin={() => onCompleteGame(meta.id, meta.subjectId, meta.title, meta.xp)}
          />
        )}

        {activeGame === 'game-jawa-rinengga' && (
          <MatchingGame
            pairs={[
              { left: 'Becik ketitik ala ketara', right: 'Paribasan (Tumindak becik/ala bakal katon)' },
              { left: 'Kebo nusu gudel', right: 'Saloka (Wong tuwa njaluk wuruk wong enom)' },
              { left: 'Nabok nyilih tangan', right: 'Bebasan (Nglakoni ala nganggo tangan wong liya)' },
              { left: 'Guru gatra tembang Pucung', right: '4 gatra (12u, 6a, 8i, 12a)' },
            ]}
            onWin={() => onCompleteGame(meta.id, meta.subjectId, meta.title, meta.xp)}
          />
        )}

        {activeGame === 'game-kka-maze' && (
          <RobotMazeGame onWin={() => onCompleteGame(meta.id, meta.subjectId, meta.title, meta.xp)} />
        )}

        {activeGame === 'game-pancasila-norma' && (
          <SortingGame
            leftLabel="Kewajiban & Sikap Musyawarah"
            rightLabel="Melanggar Norma / Egois"
            items={[
              { text: 'Mengacungkan tangan dan menunggu izin sebelum bicara di musyawarah', target: 'left' },
              { text: 'Menuntut hak memakai perpustakaan sambil merusak buku', target: 'right' },
              { text: 'Menjalankan piket kelas secara adil sesuai kesepakatan bersama', target: 'left' },
              { text: 'Menolak hasil mufakat kelas karena usul pribadi tidak dipilih', target: 'right' },
            ]}
            onWin={() => onCompleteGame(meta.id, meta.subjectId, meta.title, meta.xp)}
          />
        )}

        {activeGame === 'game-seni-nada' && (
          <MatchingGame
            pairs={[
              { left: 'Merah + Kuning', right: 'Warna Sekunder Jingga' },
              { left: 'Pianika & Angklung', right: 'Alat Musik Melodis' },
              { left: 'Kendang & Tamborin', right: 'Alat Musik Ritmis' },
              { left: 'Pantomim', right: 'Teater gerak & mimik tanpa kata' },
            ]}
            onWin={() => onCompleteGame(meta.id, meta.subjectId, meta.title, meta.xp)}
          />
        )}

        {activeGame === 'game-pai-tajwid' && (
          <MatchingGame
            pairs={[
              { left: 'Mim Sukun + Ba (ب)', right: 'Ikhfa Syafawi' },
              { left: 'Mim Sukun + Mim (م)', right: 'Idgham Mimi' },
              { left: 'Al-Halim', right: 'Maha Penyantun & Penyabar' },
              { left: 'Tawakal Sejati', right: 'Ikhtiar maksimal + Doa + Berserah diri' },
            ]}
            onWin={() => onCompleteGame(meta.id, meta.subjectId, meta.title, meta.xp)}
          />
        )}

        {activeGame === 'game-pak-teladan' && (
          <SortingGame
            leftLabel="Ciri Manusia Baru & Taat Iman"
            rightLabel="Manusia Lama / Tidak Sesuai"
            items={[
              { text: 'Berkata jujur dan memaafkan teman seperti pesan kasih Kristus', target: 'left' },
              { text: 'Menghormati nasihat orang tua sesuai ajaran Amsal 1:8', target: 'left' },
              { text: 'Menyimpan dendam dan mengejek teman yang melakukan kesalahan', target: 'right' },
              { text: 'Mengabaikan panggilan doa pagi dan tugas piket sekolah', target: 'right' },
            ]}
            onWin={() => onCompleteGame(meta.id, meta.subjectId, meta.title, meta.xp)}
          />
        )}
      </div>
    </div>
  );
};

const MatchingGame: React.FC<{
  pairs: { left: string; right: string }[];
  onWin: () => void;
}> = ({ pairs, onWin }) => {
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [matchedIndices, setMatchedIndices] = useState<number[]>([]);
  const [wrongNotice, setWrongNotice] = useState<string>('');
  const [awarded, setAwarded] = useState(false);

  // Deterministic shuffled order of right column so it isn't trivially 1-to-1 top-to-bottom
  const rightDisplayOrder = [2, 0, 3, 1].filter((i) => i < pairs.length);

  const handleRightClick = (rightRealIdx: number) => {
    if (selectedLeft === null) return;
    if (selectedLeft === rightRealIdx) {
      const next = [...matchedIndices, selectedLeft];
      setMatchedIndices(next);
      setSelectedLeft(null);
      setWrongNotice('');
      if (next.length === pairs.length && !awarded) {
        setAwarded(true);
        onWin();
      }
    } else {
      setWrongNotice('Belum cocok, coba perhatikan makna atau pasangannya lagi!');
      setSelectedLeft(null);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Klik satu kartu di kolom kiri, lalu klik pasangannya yang tepat di kolom kanan.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2.5">
          {pairs.map((p, idx) => {
            const isMatched = matchedIndices.includes(idx);
            const isSelected = selectedLeft === idx;
            return (
              <button
                key={p.left}
                type="button"
                disabled={isMatched}
                onClick={() => setSelectedLeft(idx)}
                className={`w-full rounded-xl border px-4 py-3 text-left text-sm font-bold transition ${
                  isMatched
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : isSelected
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-sky-400'
                }`}
              >
                {p.left}
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5">
          {rightDisplayOrder.map((realIdx) => {
            const p = pairs[realIdx];
            const isMatched = matchedIndices.includes(realIdx);
            return (
              <button
                key={p.right}
                type="button"
                disabled={isMatched}
                onClick={() => handleRightClick(realIdx)}
                className={`w-full rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${
                  isMatched
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-amber-400'
                }`}
              >
                {p.right}
              </button>
            );
          })}
        </div>
      </div>

      {wrongNotice && <p className="text-xs font-bold text-orange-700">{wrongNotice}</p>}
      {matchedIndices.length === pairs.length && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 p-4 text-sm font-bold text-emerald-800">
          <span className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" /> Hebat! Semua pasangan berhasil dicocokkan!
          </span>
          <button
            type="button"
            onClick={() => {
              setMatchedIndices([]);
              setSelectedLeft(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-emerald-700"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Main Lagi
          </button>
        </div>
      )}
    </div>
  );
};

const OrderTimelineGame: React.FC<{
  title: string;
  correctOrder: string[];
  onWin: () => void;
}> = ({ title, correctOrder, onWin }) => {
  const scrambled = [correctOrder[2], correctOrder[0], correctOrder[3], correctOrder[1]];
  const [picked, setPicked] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [won, setWon] = useState(false);

  const handlePick = (item: string) => {
    const expected = correctOrder[picked.length];
    if (item === expected) {
      const next = [...picked, item];
      setPicked(next);
      setErrorMsg('');
      if (next.length === correctOrder.length && !won) {
        setWon(true);
        onWin();
      }
    } else {
      setErrorMsg(`Urutan ke-${picked.length + 1} belum tepat. Coba ingat lagi langkah berikutnya!`);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Pilih Langkah Berikutnya:</div>
          {scrambled.map((item) => {
            const used = picked.includes(item);
            return (
              <button
                key={item}
                type="button"
                disabled={used}
                onClick={() => handlePick(item)}
                className={`w-full rounded-xl border p-3 text-left text-sm font-semibold transition ${
                  used
                    ? 'border-slate-100 bg-slate-100 text-slate-400'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-sky-500'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        <div className="space-y-2 rounded-xl bg-slate-50 p-4">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Urutan Terpilih:</div>
          {picked.length === 0 ? (
            <p className="text-xs text-slate-400">Klik kartu langkah pertama di sebelah kiri.</p>
          ) : (
            picked.map((step, i) => (
              <div key={step} className="flex items-start gap-2 rounded-lg bg-emerald-50 p-2.5 text-xs font-bold text-emerald-900">
                <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>
                  Tahap {i + 1}: {step}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
      {errorMsg && <p className="text-xs font-bold text-orange-700">{errorMsg}</p>}
      {picked.length === correctOrder.length && (
        <div className="flex items-center justify-between rounded-xl bg-emerald-50 p-4 text-sm font-bold text-emerald-800">
          <span>Urutan 100% Benar!</span>
          <button
            type="button"
            onClick={() => setPicked([])}
            className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-emerald-700"
          >
            Ulangi
          </button>
        </div>
      )}
    </div>
  );
};

const SortingGame: React.FC<{
  leftLabel: string;
  rightLabel: string;
  items: { text: string; target: 'left' | 'right' }[];
  onWin: () => void;
}> = ({ leftLabel, rightLabel, items, onWin }) => {
  const [answers, setAnswers] = useState<Record<number, 'left' | 'right'>>({});
  const [checked, setChecked] = useState(false);

  const allAnswered = Object.keys(answers).length === items.length;
  const correctTotal = items.filter((item, idx) => answers[idx] === item.target).length;

  const handleCheck = () => {
    setChecked(true);
    if (correctTotal === items.length) {
      onWin();
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Kelompokkan setiap tindakan berikut ke kategori yang benar:</p>
      <div className="space-y-2.5">
        {items.map((item, idx) => (
          <div
            key={item.text}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
          >
            <span className="text-sm font-semibold text-slate-800">{item.text}</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setAnswers((prev) => ({ ...prev, [idx]: 'left' }));
                  setChecked(false);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                  answers[idx] === 'left' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-700'
                }`}
              >
                {leftLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAnswers((prev) => ({ ...prev, [idx]: 'right' }));
                  setChecked(false);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                  answers[idx] === 'right' ? 'bg-orange-600 text-white' : 'bg-white text-slate-700'
                }`}
              >
                {rightLabel}
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={!allAnswered}
          onClick={handleCheck}
          className="rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50"
        >
          Periksa Jawaban
        </button>
        {checked && (
          <span className="text-sm font-bold text-slate-800">
            Benar {correctTotal} dari {items.length}{' '}
            {correctTotal === items.length ? '— Hebat!' : '— Coba perbaiki yang keliru!'}
          </span>
        )}
      </div>
    </div>
  );
};

const RobotMazeGame: React.FC<{ onWin: () => void }> = ({ onWin }) => {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [steps, setSteps] = useState(0);
  const [won, setWon] = useState(false);

  // 4x4 maze: start (0,0), obstacles (1,0), (1,1), (2,2), target (3,3)
  const obstacles = new Set(['1,0', '1,1', '2,2']);

  const move = (dx: number, dy: number) => {
    const nx = Math.max(0, Math.min(3, pos.x + dx));
    const ny = Math.max(0, Math.min(3, pos.y + dy));
    if (obstacles.has(`${nx},${ny}`)) return;
    setPos({ x: nx, y: ny });
    setSteps((s) => s + 1);
    if (nx === 3 && ny === 3 && !won) {
      setWon(true);
      onWin();
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="flex flex-col items-center justify-center rounded-xl bg-slate-50 p-4">
        <div className="grid grid-cols-4 gap-2">
          {[3, 2, 1, 0].map((y) =>
            [0, 1, 2, 3].map((x) => {
              const isBot = pos.x === x && pos.y === y;
              const isGoal = x === 3 && y === 3;
              const isWall = obstacles.has(`${x},${y}`);
              return (
                <div
                  key={`${x},${y}`}
                  className={`flex h-14 w-14 items-center justify-center rounded-xl border text-xs font-extrabold ${
                    isBot
                      ? 'border-sky-700 bg-sky-600 text-white'
                      : isGoal
                        ? 'border-amber-400 bg-amber-100 text-amber-900'
                        : isWall
                          ? 'border-slate-700 bg-slate-700 text-white'
                          : 'border-slate-200 bg-white text-slate-400'
                  }`}
                >
                  {isBot ? 'BOT' : isGoal ? 'BINTANG' : isWall ? 'TEMBOK' : ''}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="flex flex-col justify-center space-y-4">
        <p className="text-sm text-slate-700">
          Gerakkan <strong>BOT</strong> dari pojok kiri bawah menuju <strong>BINTANG</strong> di pojok kanan atas tanpa menabrak tembok!
        </p>
        <div className="grid max-w-[200px] grid-cols-3 gap-2">
          <div />
          <button
            type="button"
            onClick={() => move(0, 1)}
            className="rounded-xl bg-sky-600 py-3 text-sm font-bold text-white hover:bg-sky-700"
          >
            ↑
          </button>
          <div />
          <button
            type="button"
            onClick={() => move(-1, 0)}
            className="rounded-xl bg-sky-600 py-3 text-sm font-bold text-white hover:bg-sky-700"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => move(0, -1)}
            className="rounded-xl bg-sky-600 py-3 text-sm font-bold text-white hover:bg-sky-700"
          >
            ↓
          </button>
          <button
            type="button"
            onClick={() => move(1, 0)}
            className="rounded-xl bg-sky-600 py-3 text-sm font-bold text-white hover:bg-sky-700"
          >
            →
          </button>
        </div>
        <div className="tabular-nums text-xs font-bold text-slate-600">Jumlah langkah: {steps}</div>
        {pos.x === 3 && pos.y === 3 && (
          <div className="flex items-center justify-between rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
            <span>Misi Selesai dalam {steps} langkah!</span>
            <button
              type="button"
              onClick={() => {
                setPos({ x: 0, y: 0 });
                setSteps(0);
              }}
              className="rounded-lg bg-white px-2.5 py-1 text-emerald-700"
            >
              Reset
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
