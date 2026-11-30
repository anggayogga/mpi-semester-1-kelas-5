import React from 'react';
import { VisualDiagramType } from '../../types/mpi';

interface QuestionVisualProps {
  visualType?: VisualDiagramType;
  caption?: string;
}

export const QuestionVisual: React.FC<QuestionVisualProps> = ({ visualType, caption }) => {
  if (!visualType || visualType === 'none') {
    return null;
  }

  return (
    <figure className="my-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex justify-center overflow-x-auto">{renderVisual(visualType)}</div>
      {caption && (
        <figcaption className="mt-2.5 text-center text-xs font-medium text-slate-600">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

function renderVisual(type: VisualDiagramType): React.ReactNode {
  switch (type) {
    case 'indo-infografik-buku':
      return (
        <svg viewBox="0 0 560 170" className="w-full max-w-xl" role="img" aria-label="Infografik Pembuatan Buku">
          <rect width="560" height="170" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <text x="280" y="26" textAnchor="middle" fill="#0F172A" fontSize="14" fontWeight="700">
            Alur Pembuatan Buku Bacaan Anak
          </text>
          {[
            { x: 20, step: '1. Menulis Naskah', desc: 'Penulis merangkai ide', fill: '#E0F2FE', stroke: '#0284C7' },
            { x: 155, step: '2. Penyuntingan', desc: 'Editor memeriksa ejaan', fill: '#ECFDF5', stroke: '#059669' },
            { x: 290, step: '3. Ilustrasi & Tata Letak', desc: 'Ilustrator menggambar', fill: '#FEF3C7', stroke: '#D97706' },
            { x: 425, step: '4. Cetak & Edar', desc: 'Siap dibaca di sekolah', fill: '#FFEDD5', stroke: '#EA580C' },
          ].map((item, i) => (
            <g key={item.step}>
              <rect x={item.x} y="48" width="115" height="94" rx="10" fill={item.fill} stroke={item.stroke} strokeWidth="1.5" />
              <text x={item.x + 57} y="76" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">
                {item.step}
              </text>
              <text x={item.x + 57} y="102" textAnchor="middle" fill="#334155" fontSize="10">
                {item.desc}
              </text>
              {i < 3 && (
                <path d={`M${item.x + 118} 95 H${item.x + 132}`} stroke="#64748B" strokeWidth="2.5" markerEnd="url(#arrowHead)" />
              )}
            </g>
          ))}
          <defs>
            <marker id="arrowHead" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 Z" fill="#64748B" />
            </marker>
          </defs>
        </svg>
      );

    case 'indo-grafik-hobi':
      return (
        <svg viewBox="0 0 480 200" className="w-full max-w-lg" role="img" aria-label="Grafik Batang Hobi 30 Siswa Kelas V">
          <rect width="480" height="200" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <text x="240" y="24" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="700">
            Data Hobi 30 Siswa Kelas V SDN 1 Pujiharjo
          </text>
          <line x1="60" y1="160" x2="440" y2="160" stroke="#94A3B8" strokeWidth="1.5" />
          <line x1="60" y1="45" x2="60" y2="160" stroke="#94A3B8" strokeWidth="1.5" />
          {[
            { label: 'Membaca', val: 10, x: 85, color: '#0284C7' },
            { label: 'Bermain Bola', val: 8, x: 180, color: '#059669' },
            { label: 'Berkebun', val: 7, x: 275, color: '#D97706' },
            { label: 'Melukis', val: 5, x: 370, color: '#EA580C' },
          ].map((b) => {
            const h = b.val * 10;
            return (
              <g key={b.label}>
                <rect x={b.x} y={160 - h} width="54" height={h} rx="6" fill={b.color} />
                <text x={b.x + 27} y={154 - h} textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">
                  {b.val}
                </text>
                <text x={b.x + 27} y="178" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="600">
                  {b.label}
                </text>
              </g>
            );
          })}
        </svg>
      );

    case 'math-bilangan-tabel':
      return (
        <svg viewBox="0 0 500 130" className="w-full max-w-lg" role="img" aria-label="Tabel Nilai Tempat Bilangan">
          <rect width="500" height="130" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          {[
            { label: 'Puluh Ribuan', digit: '8', val: '80.000', bg: '#E0F2FE' },
            { label: 'Ribuan', digit: '5', val: '5.000', bg: '#ECFDF5' },
            { label: 'Ratusan', digit: '4', val: '400', bg: '#FEF3C7' },
            { label: 'Puluhan', digit: '2', val: '20', bg: '#FFEDD5' },
            { label: 'Satuan', digit: '9', val: '9', bg: '#F1F5F9' },
          ].map((col, i) => (
            <g key={col.label} transform={`translate(${12 + i * 96}, 14)`}>
              <rect width="90" height="102" rx="10" fill={col.bg} stroke="#CBD5E1" />
              <text x="45" y="24" textAnchor="middle" fill="#334155" fontSize="10" fontWeight="700">
                {col.label}
              </text>
              <text x="45" y="64" textAnchor="middle" fill="#0F172A" fontSize="26" fontWeight="800">
                {col.digit}
              </text>
              <text x="45" y="88" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="600">
                {col.val}
              </text>
            </g>
          ))}
        </svg>
      );

    case 'math-pecahan-bar':
      return (
        <svg viewBox="0 0 460 140" className="w-full max-w-md" role="img" aria-label="Ilustrasi Pecahan 1/2 ditambah 1/3">
          <rect width="460" height="140" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <text x="24" y="34" fill="#0F172A" fontSize="12" fontWeight="700">1/2 = 3/6</text>
          <rect x="110" y="16" width="160" height="28" rx="6" fill="#0284C7" stroke="#0369A1" />
          <rect x="270" y="16" width="160" height="28" rx="6" fill="#E2E8F0" stroke="#94A3B8" />
          <text x="24" y="76" fill="#0F172A" fontSize="12" fontWeight="700">1/3 = 2/6</text>
          <rect x="110" y="58" width="107" height="28" rx="6" fill="#059669" stroke="#047857" />
          <rect x="217" y="58" width="213" height="28" rx="6" fill="#E2E8F0" stroke="#94A3B8" />
          <text x="24" y="118" fill="#0F172A" fontSize="12" fontWeight="700">Total (6 bagian)</text>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect
              key={i}
              x={140 + i * 48}
              y="100"
              width="46"
              height="26"
              rx="4"
              fill={i < 5 ? '#F59E0B' : '#E2E8F0'}
              stroke="#B45309"
              strokeOpacity="0.4"
            />
          ))}
        </svg>
      );

    case 'math-segitiga':
      return (
        <svg viewBox="0 0 360 175" className="w-full max-w-sm" role="img" aria-label="Segitiga Sisi 6 cm, 8 cm, 10 cm">
          <rect width="360" height="175" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <polygon points="85,140 275,140 85,35" fill="#E0F2FE" stroke="#0284C7" strokeWidth="3" />
          <rect x="85" y="126" width="14" height="14" fill="none" stroke="#0284C7" strokeWidth="1.5" />
          <text x="64" y="92" fill="#0F172A" fontSize="13" fontWeight="700">6 cm</text>
          <text x="180" y="160" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="700">8 cm</text>
          <text x="195" y="78" fill="#0F172A" fontSize="13" fontWeight="700">10 cm</text>
        </svg>
      );

    case 'math-persegi-panjang':
      return (
        <svg viewBox="0 0 380 170" className="w-full max-w-sm" role="img" aria-label="Persegi Panjang 14 x 9">
          <rect width="380" height="170" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <rect x="75" y="30" width="220" height="105" rx="4" fill="#ECFDF5" stroke="#059669" strokeWidth="3" />
          <text x="185" y="155" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="700">
            p = 14 satuan
          </text>
          <text x="308" y="88" fill="#0F172A" fontSize="13" fontWeight="700">
            l = 9
          </text>
        </svg>
      );

    case 'math-bangun-l':
      return (
        <svg viewBox="0 0 380 200" className="w-full max-w-sm" role="img" aria-label="Bangun Gabungan Bentuk L">
          <rect width="380" height="200" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <polygon points="85,30 165,30 165,100 285,100 285,168 85,168" fill="#FEF3C7" stroke="#D97706" strokeWidth="3" />
          <line x1="165" y1="100" x2="165" y2="168" stroke="#D97706" strokeDasharray="5 4" strokeWidth="2" />
          <text x="125" y="23" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">4 cm</text>
          <text x="64" y="102" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">8 cm</text>
          <text x="185" y="186" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">10 cm</text>
          <text x="183" y="68" fill="#0F172A" fontSize="11" fontWeight="700">4 cm</text>
          <text x="225" y="92" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">6 cm</text>
          <text x="304" y="138" fill="#0F172A" fontSize="11" fontWeight="700">4 cm</text>
        </svg>
      );

    case 'math-jajargenjang':
      return (
        <svg viewBox="0 0 380 170" className="w-full max-w-sm" role="img" aria-label="Jajargenjang alas 12 cm tinggi 7 cm">
          <rect width="380" height="170" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <polygon points="105,34 305,34 255,134 55,134" fill="#E0F2FE" stroke="#0284C7" strokeWidth="3" />
          <line x1="105" y1="34" x2="105" y2="134" stroke="#EA580C" strokeWidth="2" strokeDasharray="5 4" />
          <text x="115" y="88" fill="#EA580C" fontSize="12" fontWeight="700">t = 7 cm</text>
          <text x="165" y="154" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="700">alas = 12 cm</text>
        </svg>
      );

    case 'math-trapesium':
      return (
        <svg viewBox="0 0 380 175" className="w-full max-w-sm" role="img" aria-label="Trapesium sisi sejajar 10 dan 14 tinggi 6">
          <rect width="380" height="175" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <polygon points="115,38 265,38 305,134 75,134" fill="#FFEDD5" stroke="#EA580C" strokeWidth="3" />
          <line x1="115" y1="38" x2="115" y2="134" stroke="#0284C7" strokeWidth="2" strokeDasharray="5 4" />
          <text x="190" y="28" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">a = 10</text>
          <text x="190" y="155" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">b = 14</text>
          <text x="125" y="92" fill="#0284C7" fontSize="12" fontWeight="700">t = 6</text>
        </svg>
      );

    case 'math-gabungan-luas':
      return (
        <svg viewBox="0 0 380 190" className="w-full max-w-sm" role="img" aria-label="Bangun Gabungan Luas Bagian I 4x4 dan Bagian II 10x4">
          <rect width="380" height="190" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <rect x="85" y="26" width="80" height="72" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.5" />
          <rect x="85" y="98" width="210" height="62" fill="#ECFDF5" stroke="#059669" strokeWidth="2.5" />
          <text x="125" y="64" textAnchor="middle" fill="#0369A1" fontSize="12" fontWeight="700">Bagian I</text>
          <text x="125" y="80" textAnchor="middle" fill="#334155" fontSize="10">4 cm × 4 cm</text>
          <text x="190" y="132" textAnchor="middle" fill="#047857" fontSize="12" fontWeight="700">Bagian II</text>
          <text x="190" y="148" textAnchor="middle" fill="#334155" fontSize="10">10 cm × 4 cm</text>
        </svg>
      );

    case 'ipas-peta-indonesia':
      return (
        <svg viewBox="0 0 520 190" className="w-full max-w-xl" role="img" aria-label="Posisi Silang Indonesia di Antara 2 Benua dan 2 Samudra">
          <rect width="520" height="190" rx="14" fill="#E0F2FE" stroke="#BAE6FD" />
          <rect x="18" y="14" width="130" height="36" rx="8" fill="#FEF3C7" stroke="#D97706" />
          <text x="83" y="36" textAnchor="middle" fill="#92400E" fontSize="11" fontWeight="700">Benua Asia (Utara)</text>
          <rect x="355" y="140" width="145" height="36" rx="8" fill="#FFEDD5" stroke="#EA580C" />
          <text x="427" y="162" textAnchor="middle" fill="#9A3412" fontSize="11" fontWeight="700">Benua Australia (Selatan)</text>
          <text x="85" y="160" textAnchor="middle" fill="#0369A1" fontSize="11" fontWeight="700">Samudra Hindia</text>
          <text x="425" y="34" textAnchor="middle" fill="#0369A1" fontSize="11" fontWeight="700">Samudra Pasifik</text>
          {/* Stylized Archipelago */}
          <path d="M125 75 L175 110 L165 122 L115 86 Z" fill="#059669" />
          <path d="M180 124 L255 130 L255 138 L180 132 Z" fill="#059669" />
          <path d="M210 76 L265 72 L272 104 L216 106 Z" fill="#059669" />
          <path d="M292 78 L326 76 L320 112 L292 106 Z" fill="#059669" />
          <path d="M368 82 L440 94 L434 118 L368 104 Z" fill="#059669" />
          <text x="260" y="60" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="800">INDONESIA (Maritim & Agraris)</text>
        </svg>
      );

    case 'ipas-rantai-makanan':
    case 'ipas-ekosistem-sawah':
      return (
        <svg viewBox="0 0 540 155" className="w-full max-w-xl" role="img" aria-label="Rantai Makanan Ekosistem Sawah">
          <rect width="540" height="155" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <text x="270" y="24" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">
            Rantai Makanan Ekosistem Sawah
          </text>
          {[
            { x: 18, title: 'Padi', role: 'Produsen', bg: '#ECFDF5', border: '#059669' },
            { x: 122, title: 'Tikus', role: 'Konsumen I', bg: '#FEF3C7', border: '#D97706' },
            { x: 226, title: 'Ular', role: 'Konsumen II', bg: '#FFEDD5', border: '#EA580C' },
            { x: 330, title: 'Elang', role: 'Konsumen III', bg: '#E0F2FE', border: '#0284C7' },
            { x: 434, title: 'Jamur/Bakteri', role: 'Pengurai', bg: '#F1F5F9', border: '#64748B' },
          ].map((node, i) => (
            <g key={node.title}>
              <rect x={node.x} y="46" width="88" height="82" rx="10" fill={node.bg} stroke={node.border} strokeWidth="1.5" />
              <text x={node.x + 44} y="82" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">
                {node.title}
              </text>
              <text x={node.x + 44} y="104" textAnchor="middle" fill="#475569" fontSize="10">
                {node.role}
              </text>
              {i < 4 && (
                <text x={node.x + 96} y="92" textAnchor="middle" fill="#334155" fontSize="15" fontWeight="700">→</text>
              )}
            </g>
          ))}
        </svg>
      );

    case 'ipas-siklus-air':
    case 'ipas-aspal-infiltrasi':
    case 'ipas-kemarau-desa':
      return (
        <svg viewBox="0 0 520 180" className="w-full max-w-xl" role="img" aria-label="Diagram Siklus Air">
          <rect width="520" height="180" rx="14" fill="#F0F9FF" stroke="#BAE6FD" />
          <circle cx="70" cy="40" r="22" fill="#FBBF24" />
          <ellipse cx="260" cy="45" rx="72" ry="22" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
          <text x="260" y="49" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">2. Kondensasi (Awan)</text>
          <rect x="20" y="128" width="210" height="36" rx="6" fill="#0284C7" />
          <text x="125" y="150" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">1. Evaporasi (Laut)</text>
          <path d="M135 124 V70" stroke="#0284C7" strokeWidth="2.5" strokeDasharray="4 3" />
          <rect x="255" y="128" width="245" height="36" rx="6" fill={type === 'ipas-aspal-infiltrasi' ? '#64748B' : '#059669'} />
          <text x="378" y="150" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">
            {type === 'ipas-aspal-infiltrasi' ? 'Aspal/Beton (Resapan Terhambat)' : '4. Infiltrasi (Resapan Tanah)'}
          </text>
          <path d="M350 68 L335 112 M375 68 L360 112 M400 68 L385 112" stroke="#0369A1" strokeWidth="2.5" strokeLinecap="round" />
          <text x="412" y="96" fill="#0F172A" fontSize="11" fontWeight="700">3. Presipitasi</text>
        </svg>
      );

    case 'ipas-petani-dataran-tinggi':
    case 'ipas-persawahan':
    case 'ipas-jalan-rusak':
    case 'ipas-tiga-daerah':
    case 'ipas-pencemaran-sungai':
    case 'ipas-ikan-asin':
    case 'ipas-pesisir-gunung':
    case 'ipas-sampah-konsumsi':
    case 'ipas-nelayan-panen':
    case 'ipas-pohon-benalu':
    case 'ipas-petani-pestisida':
      return renderIpasScenarioSvg(type);

    case 'eng-fruits':
      return (
        <svg viewBox="0 0 460 130" className="w-full max-w-md" role="img" aria-label="Fresh Fruits Stall">
          <rect width="460" height="130" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          {[
            { x: 25, name: '2 kg Mangoes', color: '#F59E0B', sub: 'Rp30.000' },
            { x: 170, name: '1 kg Apples', color: '#EF4444', sub: 'Rp25.000' },
            { x: 315, name: 'Bananas', color: '#EAB308', sub: 'Rp15.000' },
          ].map((f) => (
            <g key={f.name}>
              <rect x={f.x} y="20" width="120" height="90" rx="12" fill="#FFFBEB" stroke="#FDE68A" />
              <circle cx={f.x + 60} cy="52" r="18" fill={f.color} />
              <text x={f.x + 60} y="86" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">{f.name}</text>
              <text x={f.x + 60} y="102" textAnchor="middle" fill="#64748B" fontSize="10">{f.sub}</text>
            </g>
          ))}
        </svg>
      );

    case 'eng-vegetables':
      return (
        <svg viewBox="0 0 460 130" className="w-full max-w-md" role="img" aria-label="Vegetables Basket">
          <rect width="460" height="130" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          {[
            { x: 25, name: 'A bunch of Spinach', color: '#16A34A' },
            { x: 170, name: 'Carrots', color: '#EA580C' },
            { x: 315, name: 'Tomatoes', color: '#DC2626' },
          ].map((v) => (
            <g key={v.name}>
              <rect x={v.x} y="20" width="120" height="90" rx="12" fill="#ECFDF5" stroke="#A7F3D0" />
              <rect x={v.x + 42} y="34" width="36" height="32" rx="10" fill={v.color} />
              <text x={v.x + 60} y="88" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">{v.name}</text>
            </g>
          ))}
        </svg>
      );

    case 'eng-kitchen':
    case 'eng-recipe-steps':
      return (
        <svg viewBox="0 0 520 140" className="w-full max-w-xl" role="img" aria-label="Cooking Sequence Steps">
          <rect width="520" height="140" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          {[
            { x: 18, step: '1. First', act: 'Wash & Peel', bg: '#E0F2FE' },
            { x: 142, step: '2. Next', act: 'Chop & Boil', bg: '#ECFDF5' },
            { x: 266, step: '3. Then', act: 'Fry & Stir', bg: '#FEF3C7' },
            { x: 390, step: '4. Finally', act: 'Serve Warm', bg: '#FFEDD5' },
          ].map((s) => (
            <g key={s.step}>
              <rect x={s.x} y="24" width="112" height="92" rx="10" fill={s.bg} stroke="#CBD5E1" />
              <text x={s.x + 56} y="58" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="800">{s.step}</text>
              <text x={s.x + 56} y="82" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="600">{s.act}</text>
            </g>
          ))}
        </svg>
      );

    case 'eng-denah-arah':
      return (
        <svg viewBox="0 0 480 200" className="w-full max-w-lg" role="img" aria-label="Neighborhood Direction Map">
          <rect width="480" height="200" rx="14" fill="#F8FAFC" stroke="#CBD5E1" />
          {/* Roads */}
          <rect x="40" y="68" width="400" height="32" fill="#475569" />
          <rect x="200" y="68" width="36" height="122" fill="#475569" />
          <text x="120" y="88" fill="#FFFFFF" fontSize="10" fontWeight="700">Jalan Melati</text>
          {/* Buildings */}
          <rect x="40" y="122" width="120" height="54" rx="8" fill="#0284C7" />
          <text x="100" y="153" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">SDN 1 Pujiharjo</text>
          <rect x="275" y="16" width="84" height="42" rx="8" fill="#F59E0B" />
          <text x="317" y="41" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">Library</text>
          <rect x="372" y="16" width="76" height="42" rx="8" fill="#059669" />
          <text x="410" y="41" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">Park</text>
          {/* Turn Right Arrow */}
          <path d="M218 168 V84 H316" fill="none" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" />
          <polygon points="316,76 330,84 316,92" fill="#FDE047" />
        </svg>
      );

    case 'eng-neighborhood':
      return (
        <svg viewBox="0 0 480 185" className="w-full max-w-lg" role="img" aria-label="Neighborhood Places Map">
          <rect width="480" height="185" rx="14" fill="#F8FAFC" stroke="#CBD5E1" />
          <rect x="36" y="16" width="115" height="54" rx="10" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2" />
          <text x="93" y="47" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">School</text>
          <rect x="182" y="16" width="115" height="54" rx="10" fill="#ECFDF5" stroke="#059669" strokeWidth="2" />
          <text x="239" y="47" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">Mosque</text>
          <rect x="328" y="16" width="115" height="54" rx="10" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
          <text x="385" y="47" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">Bank</text>
          <rect x="20" y="84" width="440" height="24" fill="#64748B" />
          <text x="240" y="100" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">Main Street</text>
          <rect x="75" y="122" width="135" height="46" rx="10" fill="#FFEDD5" stroke="#EA580C" strokeWidth="2" />
          <text x="142" y="149" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">Market</text>
          <rect x="270" y="122" width="135" height="46" rx="10" fill="#DCFCE7" stroke="#16A34A" strokeWidth="2" />
          <text x="337" y="149" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">Park</text>
        </svg>
      );

    case 'pjok-menendang':
    case 'pjok-aktivitas-air':
    case 'pjok-kesadaran-ruang':
    case 'pjok-kerja-sama':
    case 'pjok-strategi':
    case 'pjok-inklusif':
    case 'pjok-usaha':
      return renderPjokSvg(type);

    case 'kka-simbol-panah':
      return (
        <svg viewBox="0 0 420 115" className="w-full max-w-md" role="img" aria-label="Simbol Instruksi Panah">
          <rect width="420" height="115" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          {[
            { x: 25, sym: '↑', label: 'Maju 1 langkah' },
            { x: 155, sym: '→', label: 'Ke Kanan 1 petak' },
            { x: 285, sym: '↑ ↑ →', label: 'Urutan Instruksi' },
          ].map((box) => (
            <g key={box.label}>
              <rect x={box.x} y="16" width="110" height="82" rx="10" fill="#F0F9FF" stroke="#0284C7" />
              <text x={box.x + 55} y="54" textAnchor="middle" fill="#0284C7" fontSize="22" fontWeight="800">{box.sym}</text>
              <text x={box.x + 55} y="82" textAnchor="middle" fill="#334155" fontSize="10" fontWeight="600">{box.label}</text>
            </g>
          ))}
        </svg>
      );

    case 'kka-grid-robot':
      return (
        <svg viewBox="0 0 320 260" className="w-full max-w-xs" role="img" aria-label="Grid Robot 4x4">
          <rect width="320" height="260" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          {[4, 3, 2, 1].map((row, rIdx) => (
            <g key={row}>
              <text x="26" y={42 + rIdx * 48} textAnchor="middle" fill="#475569" fontSize="12" fontWeight="700">{row}</text>
              {['A', 'B', 'C', 'D'].map((col, cIdx) => {
                const cell = `${col}${row}`;
                const x = 44 + cIdx * 56;
                const y = 14 + rIdx * 48;
                const isRobot = cell === 'A1';
                const isFlag = cell === 'C3';
                return (
                  <g key={cell}>
                    <rect
                      x={x}
                      y={y}
                      width="52"
                      height="44"
                      rx="6"
                      fill={isRobot ? '#E0F2FE' : isFlag ? '#FEF3C7' : '#F8FAFC'}
                      stroke={isRobot ? '#0284C7' : isFlag ? '#D97706' : '#CBD5E1'}
                      strokeWidth="1.5"
                    />
                    <text x={x + 26} y={y + 27} textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">
                      {isRobot ? 'ROBOT' : isFlag ? 'TARGET' : cell}
                    </text>
                  </g>
                );
              })}
            </g>
          ))}
          {['A', 'B', 'C', 'D'].map((col, i) => (
            <text key={col} x={70 + i * 56} y="236" textAnchor="middle" fill="#475569" fontSize="12" fontWeight="700">
              {col}
            </text>
          ))}
        </svg>
      );

    case 'kka-hardware-diagram':
      return (
        <svg viewBox="0 0 520 140" className="w-full max-w-xl" role="img" aria-label="Diagram Input Proses Output Komputer">
          <rect width="520" height="140" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          {[
            { x: 20, title: 'INPUT (Masukan)', sub: 'Keyboard, Mouse, Mic', bg: '#E0F2FE', border: '#0284C7' },
            { x: 190, title: 'PROSES', sub: 'CPU / Prosesor', bg: '#FEF3C7', border: '#D97706' },
            { x: 360, title: 'OUTPUT (Keluaran)', sub: 'Monitor, Printer, Speaker', bg: '#ECFDF5', border: '#059669' },
          ].map((b, i) => (
            <g key={b.title}>
              <rect x={b.x} y="26" width="140" height="88" rx="12" fill={b.bg} stroke={b.border} strokeWidth="2" />
              <text x={b.x + 70} y="60" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="800">{b.title}</text>
              <text x={b.x + 70} y="84" textAnchor="middle" fill="#334155" fontSize="10" fontWeight="600">{b.sub}</text>
              {i < 2 && <text x={b.x + 155} y="74" textAnchor="middle" fill="#475569" fontSize="18" fontWeight="700">→</text>}
            </g>
          ))}
        </svg>
      );

    case 'kka-konten-digital':
      return (
        <svg viewBox="0 0 480 140" className="w-full max-w-lg" role="img" aria-label="Siklus Produksi Konten Digital Aman">
          <rect width="480" height="140" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          {[
            { x: 18, t: '1. Ide & Materi', c: '#E0F2FE' },
            { x: 134, t: '2. Desain Positif', c: '#ECFDF5' },
            { x: 250, t: '3. Cek Privasi', c: '#FEF3C7' },
            { x: 366, t: '4. Bagikan Bijak', c: '#FFEDD5' },
          ].map((s) => (
            <g key={s.t}>
              <rect x={s.x} y="30" width="98" height="78" rx="10" fill={s.c} stroke="#CBD5E1" />
              <text x={s.x + 49} y="73" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">{s.t}</text>
            </g>
          ))}
        </svg>
      );

    case 'pancasila-garuda-kronologi':
      return (
        <svg viewBox="0 0 540 150" className="w-full max-w-xl" role="img" aria-label="Linimasa Kelahiran Pancasila 1945">
          <rect width="540" height="150" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <text x="270" y="24" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="800">
            Kronologi Sejarah Lahirnya Pancasila (1945)
          </text>
          {[
            { x: 18, date: '29 Mei–1 Juni', title: 'Sidang BPUPKI I', sub: 'Soekarno: Pancasila', bg: '#FEF3C7', stroke: '#D97706' },
            { x: 192, date: '22 Juni 1945', title: 'Panitia Sembilan', sub: 'Piagam Jakarta', bg: '#E0F2FE', stroke: '#0284C7' },
            { x: 366, date: '18 Agt 1945', title: 'Sidang PPKI', sub: 'Sah di UUD 1945', bg: '#ECFDF5', stroke: '#059669' },
          ].map((b, i) => (
            <g key={b.title}>
              <rect x={b.x} y="42" width="154" height="88" rx="10" fill={b.bg} stroke={b.stroke} strokeWidth="1.5" />
              <text x={b.x + 77} y="64" textAnchor="middle" fill="#475569" fontSize="10" fontWeight="700">{b.date}</text>
              <text x={b.x + 77} y="86" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="800">{b.title}</text>
              <text x={b.x + 77} y="108" textAnchor="middle" fill="#334155" fontSize="10">{b.sub}</text>
              {i < 2 && <text x={b.x + 164} y="90" textAnchor="middle" fill="#475569" fontSize="16" fontWeight="700">→</text>}
            </g>
          ))}
        </svg>
      );

    case 'pancasila-musyawarah':
      return (
        <svg viewBox="0 0 500 140" className="w-full max-w-lg" role="img" aria-label="Prinsip Musyawarah Mufakat Sila ke-4">
          <rect width="500" height="140" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <text x="250" y="24" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="800">Etika & Prinsip Musyawarah Mufakat</text>
          {[
            { x: 18, t: '1. Angkat Tangan', d: 'Berbicara bergantian & santun', bg: '#E0F2FE' },
            { x: 180, t: '2. Hargai Pendapat', d: 'Setara tanpa memaksakan', bg: '#FEF3C7' },
            { x: 342, t: '3. Terima Mufakat', d: 'Lapang dada & tanggung jawab', bg: '#ECFDF5' },
          ].map((c) => (
            <g key={c.t}>
              <rect x={c.x} y="42" width="140" height="78" rx="10" fill={c.bg} stroke="#CBD5E1" />
              <text x={c.x + 70} y="74" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="800">{c.t}</text>
              <text x={c.x + 70} y="96" textAnchor="middle" fill="#334155" fontSize="9.5">{c.d}</text>
            </g>
          ))}
        </svg>
      );

    case 'pancasila-norma-tabel':
      return (
        <svg viewBox="0 0 520 140" className="w-full max-w-xl" role="img" aria-label="Empat Norma dalam Kehidupan Bermasyarakat">
          <rect width="520" height="140" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          {[
            { x: 14, t: 'Agama', s: 'Kitab Suci', bg: '#ECFDF5' },
            { x: 140, t: 'Kesusilaan', s: 'Hati Nurani', bg: '#E0F2FE' },
            { x: 266, t: 'Kesopanan', s: 'Tata Krama', bg: '#FEF3C7' },
            { x: 392, t: 'Hukum', s: 'UU & Sanksi Tegas', bg: '#FFEDD5' },
          ].map((n) => (
            <g key={n.t}>
              <rect x={n.x} y="24" width="114" height="92" rx="10" fill={n.bg} stroke="#CBD5E1" />
              <text x={n.x + 57} y="62" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="800">{n.t}</text>
              <text x={n.x + 57} y="86" textAnchor="middle" fill="#475569" fontSize="10">{n.s}</text>
            </g>
          ))}
        </svg>
      );

    case 'pai-hijaiyah-mim':
      return (
        <svg viewBox="0 0 520 145" className="w-full max-w-xl" role="img" aria-label="Hukum Bacaan Mim Sukun">
          <rect width="520" height="145" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <text x="260" y="24" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="800">Tiga Hukum Bacaan Mim Sukun (مْ)</text>
          {[
            { x: 18, t: 'Ikhfa Syafawi', h: 'مْ + ب', d: 'Samar & berdengung', bg: '#ECFDF5', stroke: '#059669' },
            { x: 186, t: 'Idgham Mimi', h: 'مْ + م', d: 'Melebur & berdengung', bg: '#E0F2FE', stroke: '#0284C7' },
            { x: 354, t: 'Izhar Syafawi', h: 'مْ + selain ب/م', d: 'Dibaca jelas tanpa dengung', bg: '#FEF3C7', stroke: '#D97706' },
          ].map((m) => (
            <g key={m.t}>
              <rect x={m.x} y="38" width="148" height="90" rx="10" fill={m.bg} stroke={m.stroke} strokeWidth="1.5" />
              <text x={m.x + 74} y="62" textAnchor="middle" fill="#0F172A" fontSize="11.5" fontWeight="800">{m.t}</text>
              <text x={m.x + 74} y="84" textAnchor="middle" fill="#047857" fontSize="12" fontWeight="800">{m.h}</text>
              <text x={m.x + 74} y="108" textAnchor="middle" fill="#334155" fontSize="9.5">{m.d}</text>
            </g>
          ))}
        </svg>
      );

    case 'pai-surah-alasr':
      return (
        <svg viewBox="0 0 500 135" className="w-full max-w-lg" role="img" aria-label="Kandungan Pokok Surah Al-Asr">
          <rect width="500" height="135" rx="14" fill="#F0FDF4" stroke="#BBF7D0" />
          <text x="250" y="26" textAnchor="middle" fill="#065F46" fontSize="12.5" fontWeight="800">Surah Al-‘Asr (Demi Masa)</text>
          {[
            { x: 18, t: 'Beriman', s: 'Yakin kepada Allah' },
            { x: 138, t: 'Beramal Saleh', s: 'Berbuat kebaikan' },
            { x: 258, t: 'Nasihat Kebenaran', s: 'Tawashau bil haq' },
            { x: 378, t: 'Nasihat Kesabaran', s: 'Tawashau bis shabr' },
          ].map((k) => (
            <g key={k.t}>
              <rect x={k.x} y="42" width="106" height="74" rx="10" fill="#FFFFFF" stroke="#059669" />
              <text x={k.x + 53} y="72" textAnchor="middle" fill="#0F172A" fontSize="10.5" fontWeight="800">{k.t}</text>
              <text x={k.x + 53} y="92" textAnchor="middle" fill="#475569" fontSize="9">{k.s}</text>
            </g>
          ))}
        </svg>
      );

    case 'pai-puasa-table':
      return (
        <svg viewBox="0 0 500 135" className="w-full max-w-lg" role="img" aria-label="Ketentuan Puasa dan Tangga Ikhtiar Tawakal">
          <rect width="500" height="135" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <rect x="18" y="18" width="224" height="98" rx="10" fill="#ECFDF5" stroke="#059669" />
          <text x="130" y="44" textAnchor="middle" fill="#065F46" fontSize="11.5" fontWeight="800">Ketentuan Puasa</text>
          <text x="130" y="68" textAnchor="middle" fill="#334155" fontSize="10">Syarat Wajib: Islam, Balig, Berakal</text>
          <text x="130" y="88" textAnchor="middle" fill="#334155" fontSize="10">Rukun: Niat & Menahan Diri</text>
          <rect x="258" y="18" width="224" height="98" rx="10" fill="#E0F2FE" stroke="#0284C7" />
          <text x="370" y="44" textAnchor="middle" fill="#0369A1" fontSize="11.5" fontWeight="800">Rumus Tawakal Sejati</text>
          <text x="370" y="68" textAnchor="middle" fill="#0F172A" fontSize="10.5" fontWeight="700">Ikhtiar Maksimal + Doa</text>
          <text x="370" y="88" textAnchor="middle" fill="#334155" fontSize="10">→ Berserah Diri kepada Allah</text>
        </svg>
      );

    case 'pak-keluarga-naaman':
      return (
        <svg viewBox="0 0 500 140" className="w-full max-w-lg" role="img" aria-label="Keluarga Beriman dan Pemeliharaan Allah atas Naaman">
          <rect width="500" height="140" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <rect x="18" y="18" width="222" height="104" rx="10" fill="#E0F2FE" stroke="#0284C7" />
          <text x="129" y="44" textAnchor="middle" fill="#0369A1" fontSize="11.5" fontWeight="800">Keluarga Tempat Pertama</text>
          <text x="129" y="68" textAnchor="middle" fill="#334155" fontSize="10">Doa Bersama & Baca Alkitab</text>
          <text x="129" y="88" textAnchor="middle" fill="#334155" fontSize="10">Amsal 1:8 & Ulangan 6:4–9</text>
          <rect x="258" y="18" width="224" height="104" rx="10" fill="#ECFDF5" stroke="#059669" />
          <text x="370" y="44" textAnchor="middle" fill="#047857" fontSize="11.5" fontWeight="800">Kesembuhan Naaman</text>
          <text x="370" y="68" textAnchor="middle" fill="#334155" fontSize="10">Pelayan Israel → Nabi Elisa</text>
          <text x="370" y="88" textAnchor="middle" fill="#334155" fontSize="10">Taat mandi 7× di Sungai Yordan</text>
        </svg>
      );

    case 'pak-paskah-saulus':
      return (
        <svg viewBox="0 0 500 140" className="w-full max-w-lg" role="img" aria-label="Kubur Kosong Kebangkitan dan Pertobatan Saulus">
          <rect width="500" height="140" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <rect x="18" y="18" width="222" height="104" rx="10" fill="#FEF3C7" stroke="#D97706" />
          <text x="129" y="44" textAnchor="middle" fill="#92400E" fontSize="11.5" fontWeight="800">Paskah: Kubur Kosong</text>
          <text x="129" y="68" textAnchor="middle" fill="#334155" fontSize="10">Markus 14:43–16:8</text>
          <text x="129" y="88" textAnchor="middle" fill="#334155" fontSize="10">Yesus Bangkit Mengalahkan Maut</text>
          <rect x="258" y="18" width="224" height="104" rx="10" fill="#E0F2FE" stroke="#0284C7" />
          <text x="370" y="44" textAnchor="middle" fill="#0369A1" fontSize="11.5" fontWeight="800">Manusia Baru: Saulus</text>
          <text x="370" y="68" textAnchor="middle" fill="#334155" fontSize="10">Dulu Penganiaya → Jalan Damsyik</text>
          <text x="370" y="88" textAnchor="middle" fill="#334155" fontSize="10">Didoakan Ananias → Pemberita Kasih</text>
        </svg>
      );

    case 'seni-ragam-hias':
      return (
        <svg viewBox="0 0 500 140" className="w-full max-w-lg" role="img" aria-label="Motif Ragam Hias Flora Fauna dan Geometris">
          <rect width="500" height="140" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          {[
            { x: 18, t: 'Motif Flora', s: 'Daun, Bunga & Sulur', bg: '#ECFDF5', stroke: '#059669' },
            { x: 180, t: 'Motif Fauna', s: 'Kupu-Kupu, Burung, Ikan', bg: '#FFEDD5', stroke: '#EA580C' },
            { x: 342, t: 'Motif Geometris', s: 'Tumpal, Kawung, Meander', bg: '#E0F2FE', stroke: '#0284C7' },
          ].map((r) => (
            <g key={r.t}>
              <rect x={r.x} y="24" width="140" height="92" rx="10" fill={r.bg} stroke={r.stroke} strokeWidth="1.5" />
              <circle cx={r.x + 70} cy="56" r="14" fill="#FFFFFF" stroke={r.stroke} strokeWidth="2" />
              <text x={r.x + 70} y="88" textAnchor="middle" fill="#0F172A" fontSize="11.5" fontWeight="800">{r.t}</text>
              <text x={r.x + 70} y="104" textAnchor="middle" fill="#334155" fontSize="9.5">{r.s}</text>
            </g>
          ))}
        </svg>
      );

    case 'seni-tangga-nada':
      return (
        <svg viewBox="0 0 500 135" className="w-full max-w-lg" role="img" aria-label="Tangga Nada Diatonis Mayor dan Interval">
          <rect width="500" height="135" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <text x="250" y="24" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="800">
            Tangga Nada Diatonis Mayor (C = do): 1 – 1 – ½ – 1 – 1 – 1 – ½
          </text>
          {['C (do)', 'D (re)', 'E (mi)', 'F (fa)', 'G (sol)', 'A (la)', 'B (si)', "C'"].map((n, i) => (
            <g key={n}>
              <rect x={16 + i * 59} y={82 - i * 5} width="50" height={34 + i * 5} rx="6" fill={i === 2 || i === 6 ? '#FEF3C7' : '#E0F2FE'} stroke="#0284C7" />
              <text x={41 + i * 59} y="106" textAnchor="middle" fill="#0F172A" fontSize="10" fontWeight="700">{n}</text>
            </g>
          ))}
        </svg>
      );

    case 'seni-pola-lantai':
      return (
        <svg viewBox="0 0 500 135" className="w-full max-w-lg" role="img" aria-label="Variasi Pola Lantai Tari Kelompok">
          <rect width="500" height="135" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
          <text x="250" y="22" textAnchor="middle" fill="#0F172A" fontSize="11.5" fontWeight="800">Variasi Pola Lantai Pementasan Tari</text>
          {/* Horizontal */}
          <rect x="20" y="34" width="100" height="82" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
          {[36, 56, 76, 96].map((cx) => <circle key={cx} cx={cx} cy="72" r="5" fill="#0284C7" />)}
          <text x="70" y="105" textAnchor="middle" fill="#334155" fontSize="10" fontWeight="700">Horizontal</text>
          {/* Vertikal */}
          <rect x="140" y="34" width="100" height="82" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
          {[46, 62, 78].map((cy) => <circle key={cy} cx="190" cy={cy} r="5" fill="#059669" />)}
          <text x="190" y="105" textAnchor="middle" fill="#334155" fontSize="10" fontWeight="700">Vertikal</text>
          {/* Diagonal */}
          <rect x="260" y="34" width="100" height="82" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
          {[0, 1, 2, 3].map((k) => <circle key={k} cx={280 + k * 18} cy={88 - k * 14} r="5" fill="#D97706" />)}
          <text x="310" y="105" textAnchor="middle" fill="#334155" fontSize="10" fontWeight="700">Diagonal</text>
          {/* Lingkaran */}
          <rect x="380" y="34" width="100" height="82" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
          <circle cx="430" cy="68" r="20" fill="none" stroke="#EA580C" strokeWidth="2" strokeDasharray="4 4" />
          <circle cx="430" cy="48" r="4" fill="#EA580C" />
          <circle cx="450" cy="68" r="4" fill="#EA580C" />
          <circle cx="430" cy="88" r="4" fill="#EA580C" />
          <circle cx="410" cy="68" r="4" fill="#EA580C" />
          <text x="430" y="105" textAnchor="middle" fill="#334155" fontSize="10" fontWeight="700">Melingkar</text>
        </svg>
      );

    default:
      return null;
  }
}

function renderIpasScenarioSvg(type: VisualDiagramType): React.ReactNode {
  const labels: Record<string, { title: string; left: string; mid: string; right: string; accent: string }> = {
    'ipas-petani-dataran-tinggi': { title: 'Aktivitas Ekonomi Dataran Tinggi', left: 'Kebun Teh & Sayur', mid: 'Produksi', right: 'Suhu Sejuk', accent: '#059669' },
    'ipas-persawahan': { title: 'Budidaya Padi Daerah Agraris', left: 'Tanah Subur', mid: 'Irigasi Desa', right: 'Panen Padi', accent: '#16A34A' },
    'ipas-jalan-rusak': { title: 'Hambatan Distribusi Hasil Panen', left: 'Kebun Desa', mid: 'Jalan Rusak', right: 'Solusi Perbaikan', accent: '#EA580C' },
    'ipas-tiga-daerah': { title: 'Kerja Sama Ekonomi Antardaerah', left: 'Pantai (Ikan)', mid: 'Tukar/Distribusi', right: 'Gunung (Sayur)', accent: '#0284C7' },
    'ipas-pencemaran-sungai': { title: 'Dampak Limbah ke Sungai', left: 'Sampah/Limbah', mid: 'Air Tercemar', right: 'Ikan Mati', accent: '#DC2626' },
    'ipas-ikan-asin': { title: 'Pengolahan Hasil Laut Pesisir', left: 'Ikan Melimpah', mid: 'Pengeringan', right: 'Ikan Asin Awet', accent: '#0284C7' },
    'ipas-pesisir-gunung': { title: 'Perbedaan Sumber Daya Pesisir & Gunung', left: 'Pesisir: Ikan/Garam', mid: 'Wilayah Berbeda', right: 'Gunung: Kopi/Sayur', accent: '#059669' },
    'ipas-sampah-konsumsi': { title: 'Pengelolaan Sampah Konsumsi', left: 'Sisa Kemasan', mid: 'Pilah 3R', right: 'Lingkungan Bersih', accent: '#059669' },
    'ipas-nelayan-panen': { title: 'Nelayan Menjaga Kelestarian Laut', left: 'Tangkapan Ikan', mid: 'Alat Ramah Laut', right: 'Ekosistem Terjaga', accent: '#0284C7' },
    'ipas-pohon-benalu': { title: 'Simbiosis Parasitisme', left: 'Pohon Mangga', mid: 'Dihisap Sari', right: 'Benalu Untung', accent: '#D97706' },
    'ipas-petani-pestisida': { title: 'Dampak Pestisida Berlebihan', left: 'Semprot Kimia', mid: 'Tanah Tercemar', right: 'Pakai Alami', accent: '#EA580C' },
  };
  const info = labels[type] ?? { title: 'Ilustrasi IPAS', left: 'Amati', mid: 'Proses', right: 'Dampak', accent: '#059669' };
  return (
    <svg viewBox="0 0 500 130" className="w-full max-w-lg" role="img" aria-label={info.title}>
      <rect width="500" height="130" rx="14" fill="#FFFFFF" stroke="#E2E8F0" />
      <text x="250" y="24" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">{info.title}</text>
      <rect x="20" y="42" width="135" height="66" rx="10" fill="#F8FAFC" stroke={info.accent} strokeWidth="1.5" />
      <text x="87" y="79" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">{info.left}</text>
      <text x="172" y="79" textAnchor="middle" fill={info.accent} fontSize="16" fontWeight="700">→</text>
      <rect x="190" y="42" width="120" height="66" rx="10" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
      <text x="250" y="79" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">{info.mid}</text>
      <text x="328" y="79" textAnchor="middle" fill={info.accent} fontSize="16" fontWeight="700">→</text>
      <rect x="345" y="42" width="135" height="66" rx="10" fill="#ECFDF5" stroke={info.accent} strokeWidth="1.5" />
      <text x="412" y="79" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">{info.right}</text>
    </svg>
  );
}

function renderPjokSvg(type: VisualDiagramType): React.ReactNode {
  const map: Record<string, { title: string; badge: string; desc: string }> = {
    'pjok-menendang': { title: 'Teknik Menendang & Menahan Bola', badge: 'Kaki Bagian Dalam', desc: 'Pandangan ke bola, kaki tumpu di samping bola, ayunkan kaki akurat' },
    'pjok-aktivitas-air': { title: 'Keselamatan Aktivitas di Air', badge: 'Kolam Renang Aman', desc: 'Pemanasan sebelum berenang, berjalan hati-hati, patuhi kedalaman' },
    'pjok-kesadaran-ruang': { title: 'Kesadaran Ruang di Lapangan', badge: 'Cari Ruang Kosong', desc: 'Pemain bergerak menjauh dari penjagaan menuju ruang terbuka' },
    'pjok-kerja-sama': { title: 'Kesadaran Hubungan & Kerja Sama', badge: 'Operan Tim', desc: 'Mengoper bola kepada teman satu tim yang posisinya paling bebas' },
    'pjok-strategi': { title: 'Strategi Menyerang & Bertahan', badge: 'Taktik Cerdas', desc: 'Atur formasi seimbang saat menyerang maupun menjaga area sendiri' },
    'pjok-inklusif': { title: 'Permainan Adil & Inklusif', badge: 'Fair Play', desc: 'Modifikasi ukuran bola/aturan agar semua teman dapat berpartisipasi' },
    'pjok-usaha': { title: 'Kesadaran Usaha (Pengaturan Tenaga)', badge: 'Kontrol Tenaga', desc: 'Operan dekat memakai tenaga ringan; tembakan jauh tenaga lebih kuat' },
  };
  const d = map[type] ?? { title: 'Ilustrasi PJOK', badge: 'Gerak Dasar', desc: 'Praktik gerak sehat dan sportif' };
  return (
    <svg viewBox="0 0 480 130" className="w-full max-w-lg" role="img" aria-label={d.title}>
      <rect width="480" height="130" rx="14" fill="#ECFDF5" stroke="#A7F3D0" />
      <rect x="20" y="20" width="440" height="90" rx="12" fill="#FFFFFF" stroke="#059669" strokeWidth="1.5" />
      <text x="240" y="48" textAnchor="middle" fill="#047857" fontSize="13" fontWeight="800">{d.title}</text>
      <text x="240" y="72" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">{d.badge}</text>
      <text x="240" y="94" textAnchor="middle" fill="#475569" fontSize="10">{d.desc}</text>
    </svg>
  );
}
