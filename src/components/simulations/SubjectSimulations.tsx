import React, { useState } from 'react';
import { SubjectId } from '../../types/mpi';
import { Play, RotateCcw, Volume2, CheckCircle2, AlertTriangle } from 'lucide-react';

interface SubjectSimulationProps {
  subjectId: SubjectId;
  onCompleteInteraction?: () => void;
}

export const SubjectSimulation: React.FC<SubjectSimulationProps> = ({
  subjectId,
  onCompleteInteraction,
}) => {
  switch (subjectId) {
    case 'bahasa-indonesia':
      return <IndoSimulation onInteract={onCompleteInteraction} />;
    case 'matematika':
      return <MathSimulation onInteract={onCompleteInteraction} />;
    case 'ipas':
      return <IpasSimulation onInteract={onCompleteInteraction} />;
    case 'bahasa-inggris':
      return <EnglishSimulation onInteract={onCompleteInteraction} />;
    case 'pjok':
      return <PjokSimulation onInteract={onCompleteInteraction} />;
    case 'bahasa-jawa':
      return <JawaSimulation onInteract={onCompleteInteraction} />;
    case 'kka':
      return <KkaSimulation onInteract={onCompleteInteraction} />;
    case 'pendidikan-pancasila':
      return <PancasilaSimulation onInteract={onCompleteInteraction} />;
    case 'seni-budaya':
      return <SeniBudayaSimulation onInteract={onCompleteInteraction} />;
    case 'pai':
      return <PaiSimulation onInteract={onCompleteInteraction} />;
    case 'pak':
      return <PakSimulation onInteract={onCompleteInteraction} />;
  }
};

const IndoSimulation: React.FC<{ onInteract?: () => void }> = ({ onInteract }) => {
  const [acrosticWord, setAcrosticWord] = useState('PUJI');
  const [selectedBase, setSelectedBase] = useState('tulis');

  const meRules: Record<string, { result: string; luluh: boolean; note: string }> = {
    tulis: { result: 'menulis', luluh: true, note: 'Huruf "t" luluh karena bertemu vokal "u".' },
    sapu: { result: 'menyapu', luluh: true, note: 'Huruf "s" luluh menjadi "meny-" + apu.' },
    potong: { result: 'memotong', luluh: true, note: 'Huruf "p" luluh menjadi "mem-" + otong.' },
    karang: { result: 'mengarang', luluh: true, note: 'Huruf "k" luluh menjadi "meng-" + arang.' },
    baca: { result: 'membaca', luluh: false, note: 'Huruf "b" tidak luluh karena bukan K-T-S-P.' },
    ambil: { result: 'mengambil', luluh: false, note: 'Kata berawalan vokal "a" memakai "meng-".' },
  };

  const wordIdeas: Record<string, string> = {
    A: 'Aktif bertanya di kelas setiap hari',
    B: 'Berani mencoba hal baru yang baik',
    I: 'Ingin selalu membantu teman dan guru',
    J: 'Jujur dalam berbicara dan bertindak',
    M: 'Membaca buku menambah ilmu pengetahuan',
    P: 'Pantang menyerah meraih cita-cita tinggi',
    S: 'Semangat menjaga kebersihan sekolah',
    U: 'Ulet berlatih soal bersama teman',
  };

  const letters = acrosticWord.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6).split('');
  const rule = meRules[selectedBase];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl bg-sky-50/70 p-5">
          <h4 className="text-sm font-bold text-slate-900">1. Generator Puisi Akrostik</h4>
          <p className="mt-1 text-xs text-slate-600">
            Ketik kata (maksimal 6 huruf) untuk melihat susunan huruf awal puisi akrostik:
          </p>
          <input
            type="text"
            value={acrosticWord}
            maxLength={6}
            onChange={(e) => {
              setAcrosticWord(e.target.value);
              onInteract?.();
            }}
            aria-label="Kata dasar puisi akrostik"
            className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-bold uppercase tracking-widest text-slate-900 focus:border-sky-500 focus:outline-none"
          />
          <div className="mt-4 space-y-2">
            {letters.length === 0 ? (
              <p className="text-xs text-slate-500">Masukkan huruf A–Z untuk membuat puisi.</p>
            ) : (
              letters.map((ch, idx) => (
                <div key={`${ch}-${idx}`} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 text-sm">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-600 font-bold text-white">
                    {ch}
                  </span>
                  <span className="text-slate-700">
                    {wordIdeas[ch] || `${ch}ahaya semangat belajar di SD Negeri 1 Pujiharjo`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-amber-50/70 p-5">
          <h4 className="text-sm font-bold text-slate-900">2. Uji Peluluhan Imbuhan me- (K-T-S-P)</h4>
          <p className="mt-1 text-xs text-slate-600">
            Pilih kata dasar di bawah ini untuk melihat perubahan bentuk saat diberi imbuhan <strong>me-</strong>:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.keys(meRules).map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => {
                  setSelectedBase(word);
                  onInteract?.();
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  selectedBase === word
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'bg-white text-slate-700 hover:bg-amber-100'
                }`}
              >
                me- + {word}
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-xl bg-white p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hasil Pembentukan Kata</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              me- + {selectedBase} = <span className="text-sky-700">{rule.result}</span>
            </div>
            <p className="mt-2 text-sm text-slate-700">
              Status: <strong>{rule.luluh ? 'Huruf Awal Luluh' : 'Tidak Luluh'}</strong> — {rule.note}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const MathSimulation: React.FC<{ onInteract?: () => void }> = ({ onInteract }) => {
  const [panjang, setPanjang] = useState(14);
  const [lebar, setLebar] = useState(9);
  const [numberVal, setNumberVal] = useState(64825);

  const keliling = 2 * (panjang + lebar);
  const luas = panjang * lebar;
  const digits = String(numberVal).padStart(5, '0').slice(-5).split('');
  const labels = ['Puluh Ribuan', 'Ribuan', 'Ratusan', 'Puluhan', 'Satuan'];
  const multipliers = [10000, 1000, 100, 10, 1];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl bg-amber-50/70 p-5">
          <h4 className="text-sm font-bold text-slate-900">1. Eksperimen Keliling & Luas Persegi Panjang</h4>
          <div className="mt-3 space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Panjang (p): <span className="tabular-nums font-bold text-sky-700">{panjang} cm</span>
              <input
                type="range"
                min={4}
                max={20}
                value={panjang}
                onChange={(e) => {
                  setPanjang(Number(e.target.value));
                  onInteract?.();
                }}
                className="mt-1 w-full accent-sky-600"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Lebar (l): <span className="tabular-nums font-bold text-emerald-700">{lebar} cm</span>
              <input
                type="range"
                min={3}
                max={14}
                value={lebar}
                onChange={(e) => {
                  setLebar(Number(e.target.value));
                  onInteract?.();
                }}
                className="mt-1 w-full accent-emerald-600"
              />
            </label>
          </div>
          <div className="mt-4 flex justify-center rounded-xl bg-white p-4">
            <svg viewBox="0 0 260 150" className="h-36 w-full max-w-xs" aria-label="Bangun persegi panjang interaktif">
              <rect
                x="30"
                y="20"
                width={panjang * 9}
                height={lebar * 7}
                rx="4"
                fill="#E0F2FE"
                stroke="#0284C7"
                strokeWidth="2.5"
              />
              <text x={30 + (panjang * 9) / 2} y={34 + lebar * 7} textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">
                p = {panjang} cm, l = {lebar} cm
              </text>
            </svg>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl bg-white p-3">
              <div className="text-xs text-slate-500">Keliling = 2 × (p + l)</div>
              <div className="tabular-nums text-xl font-extrabold text-sky-700">{keliling} cm</div>
            </div>
            <div className="rounded-xl bg-white p-3">
              <div className="text-xs text-slate-500">Luas = p × l</div>
              <div className="tabular-nums text-xl font-extrabold text-emerald-700">{luas} cm²</div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-sky-50/70 p-5">
          <h4 className="text-sm font-bold text-slate-900">2. Dekomposisi Nilai Tempat s.d. 100.000</h4>
          <p className="mt-1 text-xs text-slate-600">Pilih bilangan untuk melihat uraian tiap nilai tempatnya:</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[64825, 47392, 85429, 90315].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => {
                  setNumberVal(num);
                  onInteract?.();
                }}
                className={`tabular-nums rounded-xl px-3 py-1.5 text-xs font-bold ${
                  numberVal === num ? 'bg-sky-600 text-white' : 'bg-white text-slate-700 hover:bg-sky-100'
                }`}
              >
                {num.toLocaleString('id-ID')}
              </button>
            ))}
          </div>
          <div className="mt-4 space-y-2">
            {digits.map((d, idx) => (
              <div key={labels[idx]} className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2 text-sm">
                <span className="font-semibold text-slate-700">{labels[idx]}</span>
                <span className="tabular-nums font-bold text-slate-900">
                  {d} × {multipliers[idx].toLocaleString('id-ID')} ={' '}
                  <span className="text-sky-700">{(Number(d) * multipliers[idx]).toLocaleString('id-ID')}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const IpasSimulation: React.FC<{ onInteract?: () => void }> = ({ onInteract }) => {
  const [soilType, setSoilType] = useState<'tanah' | 'beton'>('tanah');
  const [snakeCount, setSnakeCount] = useState<'banyak' | 'sedikit'>('banyak');

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="rounded-2xl bg-emerald-50/70 p-5">
        <h4 className="text-sm font-bold text-slate-900">1. Simulasi Infiltrasi Siklus Air Desa</h4>
        <p className="mt-1 text-xs text-slate-600">
          Ubah permukaan tanah desa untuk melihat dampaknya pada penyerapan air hujan (infiltrasi):
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setSoilType('tanah');
              onInteract?.();
            }}
            className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold ${
              soilType === 'tanah' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-700'
            }`}
          >
            Tanah Berpori & Pohon
          </button>
          <button
            type="button"
            onClick={() => {
              setSoilType('beton');
              onInteract?.();
            }}
            className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold ${
              soilType === 'beton' ? 'bg-slate-700 text-white' : 'bg-white text-slate-700'
            }`}
          >
            Full Beton & Aspal
          </button>
        </div>
        <div className="mt-4 rounded-xl bg-white p-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700">
            <span>Tingkat Penyerapan Air (Infiltrasi)</span>
            <span className="tabular-nums text-base text-sky-700">{soilType === 'tanah' ? '82%' : '15%'}</span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full transition-all ${soilType === 'tanah' ? 'w-4/5 bg-emerald-500' : 'w-1/6 bg-orange-500'}`}
            />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-700">
            {soilType === 'tanah'
              ? 'Air hujan meresap baik ke dalam pori-pori tanah melalui akar tanaman sehingga cadangan air sumur terjaga dan bebas banjir.'
              : 'Permukaan tertutup beton menghalangi infiltrasi. Air mengalir deras di permukaan (berisiko banjir) dan cadangan air tanah menipis saat kemarau.'}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-sky-50/70 p-5">
        <h4 className="text-sm font-bold text-slate-900">2. Keseimbangan Rantai Makanan Sawah</h4>
        <p className="mt-1 text-xs text-slate-600">
          Simulasikan kondisi populasi ular di sawah:
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setSnakeCount('banyak');
              onInteract?.();
            }}
            className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold ${
              snakeCount === 'banyak' ? 'bg-sky-600 text-white' : 'bg-white text-slate-700'
            }`}
          >
            Populasi Ular Seimbang
          </button>
          <button
            type="button"
            onClick={() => {
              setSnakeCount('sedikit');
              onInteract?.();
            }}
            className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold ${
              snakeCount === 'sedikit' ? 'bg-orange-600 text-white' : 'bg-white text-slate-700'
            }`}
          >
            Ular Diburu Habis
          </button>
        </div>
        <div className="mt-4 space-y-2 rounded-xl bg-white p-4 text-xs">
          <div className="flex justify-between">
            <span className="font-semibold text-slate-700">Populasi Tikus Sawah</span>
            <span className={`font-bold ${snakeCount === 'banyak' ? 'text-emerald-700' : 'text-red-600'}`}>
              {snakeCount === 'banyak' ? 'Terkendali' : 'Meledak (Hama!)'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-semibold text-slate-700">Hasil Panen Padi</span>
            <span className={`font-bold ${snakeCount === 'banyak' ? 'text-emerald-700' : 'text-red-600'}`}>
              {snakeCount === 'banyak' ? 'Subur & Optimal' : 'Menurun Drastis'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-semibold text-slate-700">Makanan Elang (Konsumen III)</span>
            <span className={`font-bold ${snakeCount === 'banyak' ? 'text-emerald-700' : 'text-amber-700'}`}>
              {snakeCount === 'banyak' ? 'Tercukupi' : 'Berkurang'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

const EnglishSimulation: React.FC<{ onInteract?: () => void }> = ({ onInteract }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const pathSteps = [
    { label: 'Start at SDN 1 Pujiharjo', instruction: 'Ready to walk on Jalan Melati!' },
    { label: 'Go straight along Jalan Melati', instruction: 'Walk straight until the T-junction.' },
    { label: 'Turn right at the T-junction', instruction: 'Look at the left side next to the Park.' },
    { label: 'Arrived at the Library!', instruction: 'The Library is next to the Park.' },
  ];

  const speakEnglish = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      window.speechSynthesis.speak(utter);
    }
  };

  const current = pathSteps[stepIndex];

  return (
    <div className="rounded-2xl bg-orange-50/70 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Direction & Vocabulary Explorer</h4>
          <p className="text-xs text-slate-600">Klik tombol arah untuk menelusuri rute dari Sekolah ke Perpustakaan:</p>
        </div>
        <button
          type="button"
          onClick={() => speakEnglish(current.label)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3 py-2 text-xs font-bold text-white hover:bg-orange-700"
        >
          <Volume2 className="h-4 w-4" /> Dengarkan Pelafalan
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setStepIndex(1);
            onInteract?.();
          }}
          className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-sm hover:bg-sky-50"
        >
          1. Go Straight
        </button>
        <button
          type="button"
          onClick={() => {
            setStepIndex(2);
            onInteract?.();
          }}
          className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-sm hover:bg-sky-50"
        >
          2. Turn Right
        </button>
        <button
          type="button"
          onClick={() => {
            setStepIndex(3);
            onInteract?.();
          }}
          className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-sm hover:bg-emerald-50"
        >
          3. Stop Next to Park
        </button>
        <button
          type="button"
          onClick={() => setStepIndex(0)}
          className="rounded-xl bg-slate-200 px-3 py-2 text-xs font-bold text-slate-700"
        >
          Reset
        </button>
      </div>

      <div className="mt-4 rounded-xl bg-white p-4">
        <div className="text-sm font-extrabold text-orange-700">{current.label}</div>
        <div className="mt-1 text-xs text-slate-600">{current.instruction}</div>
      </div>
    </div>
  );
};

const PjokSimulation: React.FC<{ onInteract?: () => void }> = ({ onInteract }) => {
  const [distance, setDistance] = useState<'dekat' | 'jauh'>('dekat');
  const [spaceTarget, setSpaceTarget] = useState<'kosong' | 'penuh'>('kosong');

  return (
    <div className="rounded-2xl bg-emerald-50/70 p-5">
      <h4 className="text-sm font-bold text-slate-900">Papan Taktik Kesadaran Ruang & Tenaga</h4>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl bg-white p-4">
          <div className="text-xs font-bold text-slate-700">Pilih Jarak Teman Penerima Bola:</div>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setDistance('dekat');
                onInteract?.();
              }}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold ${
                distance === 'dekat' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Teman Dekat (3 m)
            </button>
            <button
              type="button"
              onClick={() => {
                setDistance('jauh');
                onInteract?.();
              }}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold ${
                distance === 'jauh' ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Teman Jauh (15 m)
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-700">
            <strong>Kesadaran Usaha:</strong>{' '}
            {distance === 'dekat'
              ? 'Gunakan tenaga ringan/pelan dengan kaki bagian dalam agar mudah dikontrol teman.'
              : 'Gunakan ayunan kaki lebih kuat dengan punggung/kaki bagian dalam agar bola sampai.'}
          </p>
        </div>

        <div className="rounded-xl bg-white p-4">
          <div className="text-xs font-bold text-slate-700">Pilih Arah Lari Tanpa Bola:</div>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setSpaceTarget('kosong');
                onInteract?.();
              }}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold ${
                spaceTarget === 'kosong' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Ke Ruang Kosong
            </button>
            <button
              type="button"
              onClick={() => {
                setSpaceTarget('penuh');
                onInteract?.();
              }}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold ${
                spaceTarget === 'penuh' ? 'bg-orange-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Kerumunan Lawan
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-700">
            <strong>Kesadaran Ruang:</strong>{' '}
            {spaceTarget === 'kosong'
              ? 'Tepat! Bergerak ke ruang kosong membuka peluang menerima operan dengan aman.'
              : 'Kurang efektif, karena bola mudah direbut oleh pemain lawan yang berkerumun.'}
          </p>
        </div>
      </div>
    </div>
  );
};

const JawaSimulation: React.FC<{ onInteract?: () => void }> = ({ onInteract }) => {
  const [tembang, setTembang] = useState<'pucung' | 'gambuh' | 'kinanthi'>('pucung');

  const data = {
    pucung: {
      name: 'Pucung (4 Gatra)',
      lines: [
        { text: 'Ngelmu iku kalakone kanthi laku', patokan: '12u' },
        { text: 'Lekase lawan kas', patokan: '6a' },
        { text: 'Tegese kas nyantosani', patokan: '8i' },
        { text: 'Setya budya pangekese dur angkara', patokan: '12a' },
      ],
      pesan: 'Golek ngelmu kudu ditindakake kanthi laku temen lan ati ikhlas.',
    },
    gambuh: {
      name: 'Gambuh (5 Gatra)',
      lines: [
        { text: 'Sekar gambuh ping catur', patokan: '7u' },
        { text: 'Kang cinatur polah kang kalantur', patokan: '10u' },
        { text: 'Tanpa tutur katula-tula katali', patokan: '12i' },
        { text: 'Kadaluwarsa kapatuh', patokan: '8u' },
        { text: 'Kapatuh pan dadi awon', patokan: '8o' },
      ],
      pesan: 'Tumindak kang ora becik yen dibiasakake bakal dadi pakulinan ala.',
    },
    kinanthi: {
      name: 'Kinanthi (6 Gatra)',
      lines: [
        { text: 'Padha gulangen ing kalbu', patokan: '8u' },
        { text: 'Ing sasmita amrih lantip', patokan: '8i' },
        { text: 'Aja pijer mangan nendra', patokan: '8a' },
        { text: 'Kaprawiran den kaesthi', patokan: '8i' },
        { text: 'Pesunen sariranira', patokan: '8a' },
        { text: 'Sudanen dhahar lan guling', patokan: '8i' },
      ],
      pesan: 'Aja mung seneng mangan lan turu, nanging gladhenen pikiran lan budi pekerti.',
    },
  }[tembang];

  return (
    <div className="rounded-2xl bg-amber-50/70 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-slate-900">Analisis Paugeran Tembang Macapat</h4>
        <div className="flex gap-2">
          {(['pucung', 'gambuh', 'kinanthi'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTembang(key);
                onInteract?.();
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize ${
                tembang === key ? 'bg-amber-600 text-white' : 'bg-white text-slate-700'
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 rounded-xl bg-white p-4">
        <div className="text-xs font-bold uppercase tracking-wide text-amber-700">{data.name}</div>
        <div className="mt-2 space-y-1.5">
          {data.lines.map((l, idx) => (
            <div key={l.text} className="flex items-center justify-between border-b border-slate-100 pb-1.5 text-sm">
              <span className="text-slate-800">
                <strong className="mr-2 text-slate-400">{idx + 1}.</strong>
                {l.text}
              </span>
              <span className="tabular-nums font-mono text-xs font-bold text-sky-700">{l.patokan}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-600">
          <strong>Amanat:</strong> {data.pesan}
        </p>
      </div>
    </div>
  );
};

type Direction = 'UP' | 'RIGHT' | 'DOWN' | 'LEFT';

const KkaSimulation: React.FC<{ onInteract?: () => void }> = ({ onInteract }) => {
  const [commands, setCommands] = useState<Direction[]>(['RIGHT', 'RIGHT', 'UP', 'UP']);
  const [robotPos, setRobotPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 }); // A1 => (0,0)
  const [status, setStatus] = useState<string>('Susun instruksi untuk menuju TARGET di C3!');

  // 4x4 grid: x in 0..3 (A..D), y in 0..3 (1..4 bottom-to-top)
  const obstacle = { x: 1, y: 1 }; // B2
  const target = { x: 2, y: 2 }; // C3

  const runProgram = () => {
    onInteract?.();
    let x = 0;
    let y = 0;
    for (const cmd of commands) {
      if (cmd === 'UP') y = Math.min(3, y + 1);
      if (cmd === 'DOWN') y = Math.max(0, y - 1);
      if (cmd === 'RIGHT') x = Math.min(3, x + 1);
      if (cmd === 'LEFT') x = Math.max(0, x - 1);
      if (x === obstacle.x && y === obstacle.y) {
        setRobotPos({ x, y });
        setStatus('Ups! Robot menabrak rintangan di B2. Coba ubah urutan langkah!');
        return;
      }
    }
    setRobotPos({ x, y });
    if (x === target.x && y === target.y) {
      setStatus('Berhasil! Algoritma tepat mengantar robot ke TARGET (C3).');
    } else {
      const col = ['A', 'B', 'C', 'D'][x];
      setStatus(`Robot berhenti di ${col}${y + 1}. Target ada di C3.`);
    }
  };

  const labels: Record<Direction, string> = { UP: '↑ Atas', RIGHT: '→ Kanan', DOWN: '↓ Bawah', LEFT: '← Kiri' };

  return (
    <div className="rounded-2xl bg-sky-50/70 p-5">
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Blok Instruksi Algoritma</h4>
          <p className="mt-1 text-xs text-slate-600">Tambahkan maksimal 6 langkah dari A1 ke C3 (hindari rintangan B2):</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(['UP', 'RIGHT', 'DOWN', 'LEFT'] as Direction[]).map((dir) => (
              <button
                key={dir}
                type="button"
                disabled={commands.length >= 6}
                onClick={() => setCommands((prev) => [...prev, dir])}
                className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-sm hover:bg-sky-100 disabled:opacity-50"
              >
                + {labels[dir]}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5 rounded-xl bg-white p-3 min-h-[48px]">
            {commands.length === 0 ? (
              <span className="text-xs text-slate-400">Belum ada perintah</span>
            ) : (
              commands.map((cmd, idx) => (
                <button
                  key={`${cmd}-${idx}`}
                  type="button"
                  onClick={() => setCommands((prev) => prev.filter((_, i) => i !== idx))}
                  title="Klik untuk hapus langkah"
                  className="rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-600"
                >
                  {idx + 1}. {labels[cmd]}
                </button>
              ))
            )}
          </div>

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={runProgram}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Play className="h-3.5 w-3.5" /> Jalankan Robot
            </button>
            <button
              type="button"
              onClick={() => {
                setCommands([]);
                setRobotPos({ x: 0, y: 0 });
                setStatus('Robot kembali ke A1.');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-800">
            {robotPos.x === target.x && robotPos.y === target.y ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            )}
            <span>{status}</span>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl bg-white p-4">
          <div className="grid grid-cols-4 gap-1.5">
            {[3, 2, 1, 0].map((y) =>
              [0, 1, 2, 3].map((x) => {
                const isRobot = robotPos.x === x && robotPos.y === y;
                const isTarget = target.x === x && target.y === y;
                const isObs = obstacle.x === x && obstacle.y === y;
                const cellName = `${['A', 'B', 'C', 'D'][x]}${y + 1}`;
                return (
                  <div
                    key={cellName}
                    className={`flex h-12 w-12 items-center justify-center rounded-lg border text-xs font-bold ${
                      isRobot
                        ? 'border-sky-600 bg-sky-600 text-white'
                        : isTarget
                          ? 'border-amber-400 bg-amber-100 text-amber-900'
                          : isObs
                            ? 'border-red-300 bg-red-100 text-red-700'
                            : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    {isRobot ? 'BOT' : isTarget ? 'STAR' : isObs ? 'BATU' : cellName}
                  </div>
                );
              })
            )}
          </div>
          <span className="mt-2 text-[11px] font-medium text-slate-500">Mulai A1 → Target C3 (Hindari B2)</span>
        </div>
      </div>
    </div>
  );
};

const PancasilaSimulation: React.FC<{ onInteract?: () => void }> = ({ onInteract }) => {
  const [selectedStage, setSelectedStage] = useState<'bpupki' | 'piagam' | 'ppki'>('bpupki');
  const [norma, setNorma] = useState<'agama' | 'kesusilaan' | 'kesopanan' | 'hukum'>('agama');

  const stages = {
    bpupki: {
      date: '29 Mei – 1 Juni 1945',
      title: 'Sidang Pertama BPUPKI',
      detail: 'Moh. Yamin, Soepomo, dan Ir. Soekarno mengusulkan rumusan dasar negara. Pada 1 Juni 1945 Soekarno memperkenalkan istilah "Pancasila".',
    },
    piagam: {
      date: '22 Juni 1945',
      title: 'Panitia Sembilan (Piagam Jakarta)',
      detail: 'Sembilan tokoh bangsa bermusyawarah merumuskan rancangan dasar negara dalam Piagam Jakarta.',
    },
    ppki: {
      date: '18 Agustus 1945',
      title: 'Pengesahan oleh PPKI',
      detail: 'Dengan semangat persatuan dan jiwa besar, PPKI mengesahkan UUD 1945 beserta Pancasila yang berlaku bagi seluruh bangsa Indonesia.',
    },
  }[selectedStage];

  const normaMap = {
    agama: 'Bersumber dari wahyu Tuhan/kitab suci, contoh: berdoa sebelum belajar dan jujur.',
    kesusilaan: 'Bersumber dari hati nurani manusia, contoh: menolong teman jatuh dan menyesal jika berbuat salah.',
    kesopanan: 'Bersumber dari tata krama pergaulan, contoh: mengacungkan tangan sebelum bicara di musyawarah.',
    hukum: 'Bersumber dari peraturan negara/daerah yang mengikat dengan sanksi tegas, contoh: mematuhi lalu lintas.',
  }[norma];

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="rounded-2xl bg-amber-50/70 p-5">
        <h4 className="text-sm font-bold text-slate-900">1. Eksplorasi Linimasa Lahirnya Pancasila</h4>
        <div className="mt-3 flex flex-wrap gap-2">
          {([
            ['bpupki', 'BPUPKI (1 Juni)'],
            ['piagam', 'Panitia 9 (22 Juni)'],
            ['ppki', 'PPKI (18 Agt)'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSelectedStage(key);
                onInteract?.();
              }}
              className={`rounded-xl px-3 py-2 text-xs font-bold ${
                selectedStage === key ? 'bg-amber-600 text-white' : 'bg-white text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-4 rounded-xl bg-white p-4">
          <div className="text-xs font-bold text-amber-700">{stages.date}</div>
          <div className="mt-1 text-sm font-extrabold text-slate-900">{stages.title}</div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{stages.detail}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-sky-50/70 p-5">
        <h4 className="text-sm font-bold text-slate-900">2. Uji Pembeda Empat Norma Kehidupan</h4>
        <div className="mt-3 flex flex-wrap gap-2">
          {(['agama', 'kesusilaan', 'kesopanan', 'hukum'] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                setNorma(n);
                onInteract?.();
              }}
              className={`rounded-xl px-3 py-2 text-xs font-bold capitalize ${
                norma === n ? 'bg-sky-600 text-white' : 'bg-white text-slate-700'
              }`}
            >
              Norma {n}
            </button>
          ))}
        </div>
        <div className="mt-4 rounded-xl bg-white p-4 text-xs leading-relaxed text-slate-700">
          <strong className="text-slate-900 capitalize">Norma {norma}:</strong> {normaMap}
        </div>
      </div>
    </div>
  );
};

const SeniBudayaSimulation: React.FC<{ onInteract?: () => void }> = ({ onInteract }) => {
  const [colorA, setColorA] = useState<'merah' | 'kuning' | 'biru'>('merah');
  const [colorB, setColorB] = useState<'merah' | 'kuning' | 'biru'>('kuning');
  const [floorPattern, setFloorPattern] = useState<'horizontal' | 'diagonal' | 'melingkar'>('diagonal');

  const mixResult = (() => {
    const pair = [colorA, colorB].sort().join('+');
    if (pair === 'kuning+merah') return { name: 'Jingga (Oranye)', hex: '#F97316' };
    if (pair === 'biru+kuning') return { name: 'Hijau', hex: '#16A34A' };
    if (pair === 'biru+merah') return { name: 'Ungu', hex: '#7C3AED' };
    const single = { merah: '#EF4444', kuning: '#FACC15', biru: '#2563EB' }[colorA];
    return { name: `Tetap ${colorA.toUpperCase()}`, hex: single };
  })();

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="rounded-2xl bg-orange-50/70 p-5">
        <h4 className="text-sm font-bold text-slate-900">1. Laboratorium Campur Warna Primer</h4>
        <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
          <div>
            <div className="font-bold text-slate-700 mb-1.5">Warna Pertama</div>
            <div className="flex gap-1.5">
              {(['merah', 'kuning', 'biru'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setColorA(c);
                    onInteract?.();
                  }}
                  className={`rounded-lg px-2.5 py-1.5 font-bold capitalize ${
                    colorA === c ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="font-bold text-slate-700 mb-1.5">Warna Kedua</div>
            <div className="flex gap-1.5">
              {(['merah', 'kuning', 'biru'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setColorB(c);
                    onInteract?.();
                  }}
                  className={`rounded-lg px-2.5 py-1.5 font-bold capitalize ${
                    colorB === c ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-white p-4">
          <div className="h-10 w-10 rounded-xl border border-slate-200" style={{ backgroundColor: mixResult.hex }} />
          <div>
            <div className="text-[11px] font-semibold text-slate-500">Hasil Pencampuran</div>
            <div className="text-sm font-extrabold text-slate-900">{mixResult.name}</div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-sky-50/70 p-5">
        <h4 className="text-sm font-bold text-slate-900">2. Simulator Pola Lantai Panggung Tari</h4>
        <div className="mt-3 flex gap-2">
          {(['horizontal', 'diagonal', 'melingkar'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setFloorPattern(p);
                onInteract?.();
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize ${
                floorPattern === p ? 'bg-sky-600 text-white' : 'bg-white text-slate-700'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="mt-4 flex justify-center rounded-xl bg-white p-4">
          <svg viewBox="0 0 220 90" className="h-24 w-56" aria-label={`Formasi penari ${floorPattern}`}>
            <rect width="220" height="90" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
            {floorPattern === 'horizontal' &&
              [40, 85, 130, 175].map((cx) => <circle key={cx} cx={cx} cy="45" r="7" fill="#0284C7" />)}
            {floorPattern === 'diagonal' &&
              [0, 1, 2, 3].map((i) => <circle key={i} cx={45 + i * 42} cy={70 - i * 16} r="7" fill="#D97706" />)}
            {floorPattern === 'melingkar' &&
              [
                [110, 18],
                [145, 45],
                [110, 72],
                [75, 45],
              ].map(([cx, cy], idx) => <circle key={idx} cx={cx} cy={cy} r="7" fill="#059669" />)}
          </svg>
        </div>
      </div>
    </div>
  );
};

const PaiSimulation: React.FC<{ onInteract?: () => void }> = ({ onInteract }) => {
  const [mimRule, setMimRule] = useState<'ikhfa' | 'idgham' | 'izhar'>('ikhfa');
  const [asma, setAsma] = useState<'halim' | 'syakur' | 'hakim' | 'wadud'>('halim');

  const ruleDetail = {
    ikhfa: { name: 'Ikhfa Syafawi', cond: 'مْ bertemu huruf ب (Ba)', how: 'Dibaca samar di bibir disertai dengung (ghunnah) ±2 harakat.' },
    idgham: { name: 'Idgham Mimi', cond: 'مْ bertemu huruf م (Mim)', how: 'Huruf mim pertama melebur ke mim kedua disertai dengung.' },
    izhar: { name: 'Izhar Syafawi', cond: 'مْ bertemu selain ب dan م', how: 'Dibaca jelas dan terang di bibir tanpa dengungan panjang.' },
  }[mimRule];

  const asmaDetail = {
    halim: 'Al-Halim (Maha Penyantun): Diteladani dengan menahan marah, bersikap santun, dan pemaaf.',
    syakur: 'Asy-Syakur (Maha Mensyukuri): Diteladani dengan rida dalam hati, mengucap Alhamdulillah, dan rajin berbagi.',
    hakim: 'Al-Hakim (Maha Bijaksana): Diteladani dengan mendengarkan pendapat orang lain sebelum memutuskan.',
    wadud: 'Al-Wadud (Maha Mengasihi): Diteladani dengan menyayangi keluarga, teman, dan makhluk ciptaan Allah.',
  }[asma];

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="rounded-2xl bg-emerald-50/70 p-5">
        <h4 className="text-sm font-bold text-slate-900">1. Klinik Tajwid Hukum Mim Sukun (مْ)</h4>
        <div className="mt-3 flex flex-wrap gap-2">
          {([
            ['ikhfa', 'Ikhfa Syafawi'],
            ['idgham', 'Idgham Mimi'],
            ['izhar', 'Izhar Syafawi'],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setMimRule(k);
                onInteract?.();
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                mimRule === k ? 'bg-emerald-600 text-white' : 'bg-white text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-4 rounded-xl bg-white p-4">
          <div className="text-sm font-extrabold text-emerald-700">{ruleDetail.name}</div>
          <div className="mt-1 text-xs font-bold text-slate-800">Syarat: {ruleDetail.cond}</div>
          <p className="mt-1 text-xs text-slate-600">{ruleDetail.how}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-sky-50/70 p-5">
        <h4 className="text-sm font-bold text-slate-900">2. Teladan 4 Asmaulhusna Kelas V</h4>
        <div className="mt-3 flex flex-wrap gap-2">
          {([
            ['halim', 'Al-Halim'],
            ['syakur', 'Asy-Syakur'],
            ['hakim', 'Al-Hakim'],
            ['wadud', 'Al-Wadud'],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setAsma(k);
                onInteract?.();
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                asma === k ? 'bg-sky-600 text-white' : 'bg-white text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-4 rounded-xl bg-white p-4 text-xs leading-relaxed text-slate-700">{asmaDetail}</div>
      </div>
    </div>
  );
};

const PakSimulation: React.FC<{ onInteract?: () => void }> = ({ onInteract }) => {
  const [naamanDip, setNaamanDip] = useState(1);
  const [saulusPhase, setSaulusPhase] = useState<'lama' | 'baru'>('baru');

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="rounded-2xl bg-sky-50/70 p-5">
        <h4 className="text-sm font-bold text-slate-900">1. Simulasi Ketaatan Naaman di Sungai Yordan</h4>
        <p className="mt-1 text-xs text-slate-600">
          Geser jumlah basuhan Naaman (1 hingga 7 kali) sesuai pesan Nabi Elisa (2 Raja-raja 5):
        </p>
        <input
          type="range"
          min={1}
          max={7}
          value={naamanDip}
          onChange={(e) => {
            setNaamanDip(Number(e.target.value));
            onInteract?.();
          }}
          aria-label="Jumlah basuhan Naaman di Sungai Yordan"
          className="mt-3 w-full accent-sky-600"
        />
        <div className="mt-3 rounded-xl bg-white p-4">
          <div className="tabular-nums text-sm font-extrabold text-sky-700">Basuhan ke-{naamanDip} dari 7</div>
          <p className="mt-1 text-xs text-slate-700">
            {naamanDip < 7
              ? 'Naaman masih belajar taat sepenuhnya pada firman Allah melalui Nabi Elisa.'
              : 'Pada basuhan ke-7, kuasa pemeliharaan Allah menyembuhkan Naaman sehingga kulitnya pulih!'}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-emerald-50/70 p-5">
        <h4 className="text-sm font-bold text-slate-900">2. Refleksi Manusia Baru (Kisah Saulus)</h4>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setSaulusPhase('lama');
              onInteract?.();
            }}
            className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold ${
              saulusPhase === 'lama' ? 'bg-orange-600 text-white' : 'bg-white text-slate-700'
            }`}
          >
            Sebelum Bertobat
          </button>
          <button
            type="button"
            onClick={() => {
              setSaulusPhase('baru');
              onInteract?.();
            }}
            className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold ${
              saulusPhase === 'baru' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-700'
            }`}
          >
            Manusia Baru
          </button>
        </div>
        <div className="mt-4 rounded-xl bg-white p-4 text-xs leading-relaxed text-slate-700">
          {saulusPhase === 'lama'
            ? 'Saulus memusuhi dan mengejar pengikut Yesus dengan amarah sebelum perjumpaannya di jalan menuju Damsyik.'
            : 'Sesudah berjumpa Yesus dan didoakan Ananias, Saulus berubah menjadi manusia baru: rendah hati, jujur, mengampuni, dan memberitakan kasih Kristus.'}
        </div>
      </div>
    </div>
  );
};
