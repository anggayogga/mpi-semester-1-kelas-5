import { SubjectCurriculum, SubjectId, SubjectMeta } from '../types/mpi';

export const SUBJECTS: SubjectMeta[] = [
  {
    id: 'bahasa-indonesia',
    name: 'Bahasa Indonesia',
    shortName: 'B. Indonesia',
    accentColor: 'sky',
    badgeName: 'Pembaca Hebat',
    teacherNote: 'Fokus pada teks deskripsi, puisi akrostik, majas metafora, imbuhan me-, dan infografik.',
    description: 'Mengenali keunikan diri, hobi inspiratif, puisi akrostik, majas, imbuhan me-, dan literasi teks.',
    module: {
      id: 'mod-indo',
      title: 'Aku yang Unik dan Gemar Berkarya',
      subtitle: 'Teks Deskripsi, Puisi Akrostik, Hobi, Majas Metafora & Infografik',
      learningObjectives: [
        'Mengidentifikasi ciri fisik, sifat tokoh, dan keunikan diri dari teks deskripsi maupun naratif.',
        'Memahami struktur dan pesan puisi akrostik serta menentukan sinonim dan antonim kata.',
        'Menafsirkan makna denotatif, konotatif, kiasan, dan majas metafora dalam bacaan.',
        'Menerapkan kaidah kata berimbuhan me- dan menganalisis informasi pada grafik/infografik.',
      ],
      apersepsi:
        'Setiap siswa kelas 5 di SD Negeri 1 Pujiharjo memiliki ciri fisik, sifat baik, dan hobi yang berbeda—ada yang gemar menggambar pemandangan pantai selatan Malang, ada yang suka membaca buku di pojok baca, atau merawat tanaman kopi dan salak bersama orang tua.',
      pemantik: [
        'Apa keunikan sifat atau hobi yang membuatmu bangga menjadi dirimu sendiri?',
        'Bagaimana cara penulis menggambarkan tokoh agar pembaca seolah-olah bisa melihatnya langsung?',
        'Mengapa ungkapan seperti "kutubuku" atau "bintang kelas" terdengar lebih indah dari kata biasa?',
      ],
      coreConcepts: [
        {
          heading: '1. Mengenali Diri, Teks Deskripsi & Puisi Akrostik',
          summary:
            'Teks deskripsi melukiskan objek atau seseorang secara rinci sehingga pembaca ikut merasakan atau membayangkannya. Puisi akrostik menyusun huruf awal tiap baris menjadi kata bermakna (seperti namamu atau hobimu).',
          keyPoints: [
            'Ciri fisik mencakup tinggi badan, warna kulit, bentuk rambut; karakter mencakup sifat ramah, rajin, kreatif.',
            'Sinonim adalah persamaan makna kata (misal: rajin = tekun), sedangkan antonim adalah lawan kata (misal: pemalu >< percaya diri).',
            'Dalam puisi akrostik "PUJI", huruf awal baris berurutan P - U - J - I.',
          ],
          localContext:
            'Siswa kelas V SDN 1 Pujiharjo sering menulis puisi akrostik bertema alam Tirtoyudo seperti "SUNGAI", "KOPISARI", atau nama teman sebangkunya.',
        },
        {
          heading: '2. Majas Metafora, Makna Kiasan & Kartini',
          summary:
            'Membaca buku membuka jendela dunia seperti pesan R.A. Kartini. Dalam bacaan, kita sering menemukan makna denotatif (makna sebenarnya), konotatif (makna tambahan/rasa), dan majas metafora.',
          keyPoints: [
            'Majas metafora membandingkan dua hal secara langsung tanpa kata "seperti/bagaikan" (contoh: buku adalah jendela dunia, anak itu bintang kelas).',
            'Makna denotatif bersifat lugas sesuai kamus, sedangkan makna kiasan/konotatif bersifat kias atau perasaan.',
          ],
          localContext:
            'Di perpustakaan desa Tirtoyudo, anak-anak yang gemar membaca dijuluki "kutubuku" yang bermakna orang yang sangat suka membaca.',
        },
        {
          heading: '3. Hobi, Imbuhan me-, dan Infografik',
          summary:
            'Kata kerja aktif banyak menggunakan awalan me- yang dapat berubah bunyi (me-, mem-, men-, meny-, meng-) tergantung huruf awal kata dasarnya. Infografik menyajikan data secara ringkas dengan gambar dan urutan proses.',
          keyPoints: [
            'Huruf K, T, S, P luluh jika mendapat imbuhan me- + vokal (contoh: me + tulis = menulis, me + sapu = menyapu, me + potong = memotong).',
            'Membaca infografik dimulai dari judul, memperhatikan angka/diagram, dan menyimpulkan urutan proses (misalnya cara buku dibuat).',
          ],
          localContext:
            'Contoh kalimat: "Bima melukis pantai Sipelot" (kata dasar: lukis) dan "Sari menyiram bibit cabai" (kata dasar: siram).',
        },
      ],
      audioScript:
        'Halo anak hebat kelas 5 SD Negeri 1 Pujiharjo! Pada modul Bahasa Indonesia kali ini, kita belajar mengenali keunikan diri sendiri lewat teks deskripsi dan puisi akrostik. Ingat ya, puisi akrostik memakai huruf awal tiap baris untuk membentuk satu kata utama. Kita juga belajar membedakan sinonim dan antonim, memahami majas metafora seperti kutubuku atau bintang kelas, serta aturan peluluhan huruf K, T, S, P pada kata berimbuhan me- seperti menyapu dari kata dasar sapu. Terakhir, perhatikan cara membaca grafik dan infografik agar kita bisa menemukan informasi tersurat maupun tersirat dengan tepat!',
      videoStoryboard: [
        {
          scene: 1,
          title: 'Mengenal Teks Deskripsi & Akrostik',
          narration: 'Perhatikan bagaimana huruf awal B-I-M-A disusun menjadi puisi tentang semangat belajar.',
          visualCue: 'Sorotan huruf awal vertikal membentuk kata BIMA disertai ilustrasi anak membaca.',
        },
        {
          scene: 2,
          title: 'Rahasia Peluluhan Imbuhan me-',
          narration: 'Kata dasar berawalan K, T, S, P berubah saat bertemu me-: tulis menjadi menulis, sapu menjadi menyapu!',
          visualCue: 'Animasi penggabungan kartu imbuhan me- + kata dasar dengan indikator huruf luluh.',
        },
        {
          scene: 3,
          title: 'Membaca Infografik & Majas Metafora',
          narration: 'Infografik merangkum proses pembuatan buku secara visual dari naskah hingga siap dibaca.',
          visualCue: 'Diagram alur 4 langkah pembuatan buku dengan angka grafik hobi siswa.',
        },
      ],
      interactiveActivityPrompt:
        'Gunakan Laboratorium Akrostik & Imbuhan me- di bawah untuk menyusun puisi akrostik namamu dan menguji perubahan kata dasar K-T-S-P!',
      reflectionPrompts: [
        'Bagian mana dari materi teks deskripsi, akrostik, majas, atau imbuhan me- yang paling mudah kamu pahami?',
        'Tuliskan 1 contoh kalimat menggunakan kata berimbuhan me- tentang hobimu!',
      ],
      summaryPoints: [
        'Puisi akrostik: huruf awal setiap baris membentuk kata/pesan tertentu.',
        'Majas metafora: kiasan langsung, contoh "raja siang" (matahari), "buah hati" (anak).',
        'Imbuhan me-: konsonan awal K, T, S, P luluh (mengarang, menulis, menyapu, memukul).',
        'Infografik membantu memahami data angka dan urutan proses secara cepat.',
      ],
    },
  },
  {
    id: 'matematika',
    name: 'Matematika',
    shortName: 'Matematika',
    accentColor: 'amber',
    badgeName: 'Matematikawan Cilik',
    teacherNote: 'Mencakup bilangan cacah 100.000, KPK/FPB, bilangan prima, pecahan, keliling & luas bangun datar.',
    description: 'Bilangan cacah s.d. 100.000, operasi hitung, KPK & FPB, pecahan, serta keliling dan luas bangun datar.',
    module: {
      id: 'mod-math',
      title: 'Bilangan 100.000, KPK-FPB, Pecahan & Bangun Datar',
      subtitle: 'Nilai Tempat, Faktor Prima, Operasi Pecahan & Geometri Datar',
      learningObjectives: [
        'Membaca, menulis, membandingkan, mengurutkan, menyusun, dan menguraikan bilangan cacah sampai 100.000.',
        'Menghitung operasi penjumlahan, pengurangan, perkalian, dan pembagian sampai 100.000.',
        'Menentukan kelipatan, faktor, bilangan prima, KPK, dan FPB untuk memecahkan masalah sehari-hari.',
        'Membandingkan, mengurutkan, menjumlahkan, dan mengurangkan pecahan berpenyebut sama maupun berbeda.',
        'Menghitung keliling dan luas segitiga, segiempat (persegi panjang, jajargenjang, trapesium), dan bangun gabungan.',
      ],
      apersepsi:
        'Saat panen kopi atau pisang di Kecamatan Tirtoyudo, hasil penjualan koperasi bisa mencapai Rp78.500 atau 24.350 kg hasil bumi. Untuk membagi hasil panen sama rata atau menghitung luas kebun, kita membutuhkan konsep nilai tempat, KPK-FPB, pecahan, dan luas bangun datar!',
      pemantik: [
        'Apa perbedaan nilai angka 5 pada bilangan 54.200 dan 45.200?',
        'Jika jadwal ronda dua kelompok berulang setiap 4 hari dan 6 hari, kapan mereka bertugas bersama lagi?',
        'Bagaimana cara menghitung keliling dan luas kebun yang berbentuk huruf L?',
      ],
      coreConcepts: [
        {
          heading: '1. Bilangan Cacah s.d. 100.000 & Nilai Tempat',
          summary:
            'Bilangan 5 angka tersusun atas puluh ribuan, ribuan, ratusan, puluhan, dan satuan. Komposisi menggabungkan nilai tempat menjadi bilangan, sedangkan dekomposisi menguraikannya.',
          keyPoints: [
            'Pada 64.825: angka 6 bernilai 60.000 (puluh ribuan), 4 bernilai 4.000 (ribuan), 8 bernilai 800, 2 bernilai 20, 5 bernilai 5.',
            'Membandingkan bilangan dimulai dari nilai tempat paling kiri (puluh ribuan).',
          ],
          localContext:
            'Jumlah koleksi buku di Perpustakaan Tirtoyudo 34.650 eksemplar, lebih banyak dari 34.560 eksemplar (>).',
        },
        {
          heading: '2. KPK, FPB, dan Bilangan Prima',
          summary:
            'Bilangan prima hanya memiliki 2 faktor: 1 dan bilangan itu sendiri (contoh: 2, 3, 5, 7, 11, 13, 17, 19). KPK dipakai untuk jadwal bersamaan; FPB dipakai untuk membagi barang ke kelompok sama banyak.',
          keyPoints: [
            'KPK (Kelipatan Persekutuan Terkecil): ambil semua faktor prima dengan pangkat terbesar.',
            'FPB (Faktor Persekutuan Terbesar): ambil faktor prima yang sama saja dengan pangkat terkecil.',
          ],
          localContext:
            'Ibu membagi 24 kue cucur dan 36 pisang goreng ke dalam kotak sama banyak — kita menggunakan FPB(24, 36) = 12 kotak!',
        },
        {
          heading: '3. Pecahan, Keliling & Luas Bangun Datar',
          summary:
            'Menjumlahkan atau mengurangkan pecahan berpenyebut berbeda harus menyamakan penyebutnya menggunakan KPK. Keliling adalah jumlah semua sisi terluar; luas adalah besar daerah di dalam bangun.',
          keyPoints: [
            'Luas Persegi Panjang = p × l; Keliling = 2 × (p + l).',
            'Luas Jajargenjang = alas × tinggi; Luas Trapesium = ½ × (a + b) × tinggi.',
            'Bangun gabungan (seperti bentuk L) dihitung luasnya dengan membagi menjadi dua persegi panjang sederhana.',
          ],
          localContext:
            'Mengukur keliling pagar kebun sekolah SD Negeri 1 Pujiharjo menggunakan jumlah seluruh panjang sisi luarnya.',
        },
      ],
      audioScript:
        'Selamat datang di Modul Matematika Kelas 5! Ingat empat kunci utama ujian ASAS nanti: Pertama, perhatikan nilai tempat puluh ribuan hingga satuan sampai 100.000. Kedua, bedakan soal KPK untuk kejadian berulang bersamaan dan soal FPB untuk pembagian sama rata, serta kenali bilangan prima seperti 2, 3, 5, 7, 11, 13. Ketiga, samakan penyebut saat menjumlahkan atau mengurangkan pecahan. Keempat, keliling adalah jumlah sisi terluar, sedangkan luas adalah isi bidang seperti alas kali tinggi pada jajargenjang!',
      videoStoryboard: [
        {
          scene: 1,
          title: 'Dekonstruksi Nilai Tempat 100.000',
          narration: 'Memecah bilangan 47.392 menjadi 40.000 + 7.000 + 300 + 90 + 2 secara visual.',
          visualCue: 'Blok nilai tempat warna-warni dari puluh ribuan hingga satuan.',
        },
        {
          scene: 2,
          title: 'Jembatan KPK & FPB dengan Pohon Faktor',
          narration: 'Memilih faktor prima yang sama untuk FPB dan seluruh faktor pangkat tertinggi untuk KPK.',
          visualCue: 'Diagram pohon faktor interaktif untuk bilangan 12 dan 18.',
        },
        {
          scene: 3,
          title: 'Membelah Bangun Gabungan Bentuk L',
          narration: 'Bangun L dibagi menjadi dua persegi panjang untuk menemukan luas total dan menghitung keliling sisi luarnya.',
          visualCue: 'Garis putus-putus membagi bentuk L menjadi Bangun A dan Bangun B.',
        },
      ],
      interactiveActivityPrompt:
        'Coba Laboratorium Nilai Tempat & Geometri Bangun Datar untuk menggeser panjang-lebar serta melihat keliling dan luas secara langsung!',
      reflectionPrompts: [
        'Bagaimana cara paling cepat membedakan soal cerita KPK dan soal cerita FPB?',
        'Mengapa pada bangun gabungan bentuk L, garis potong di bagian dalam tidak ikut dihitung sebagai keliling?',
      ],
      summaryPoints: [
        'Bilangan 100.000: bandingkan dari angka paling kiri (puluh ribuan).',
        'Bilangan prima terkecil adalah 2 (satu-satunya prima genap).',
        'Operasi pecahan beda penyebut wajib disamakan penyebutnya dengan KPK.',
        'Luas trapesium = ½ × (jumlah sisi sejajar) × tinggi.',
      ],
    },
  },
  {
    id: 'ipas',
    name: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
    shortName: 'IPAS',
    accentColor: 'emerald',
    badgeName: 'Penjelajah IPAS',
    teacherNote: 'Geografis Indonesia (Maritim & Agraris), Kegiatan Ekonomi Daerah, Ekosistem & Rantai Makanan, serta Siklus Air.',
    description: 'Letak geografis Indonesia, ekonomi daerah Tirtoyudo, komponen ekosistem, rantai makanan, dan siklus air.',
    module: {
      id: 'mod-ipas',
      title: 'Nusantara Maritim-Agraris, Ekosistem & Siklus Air',
      subtitle: 'Geografi Indonesia, Ekonomi Daerah, Interaksi Ekosistem & Air Bersih',
      learningObjectives: [
        'Mengidentifikasi letak geografis Indonesia di antara 2 benua dan 2 samudra serta dampaknya sebagai negara maritim dan agraris.',
        'Menganalisis kegiatan ekonomi (produksi, distribusi, konsumsi) dan solusi masalah ekonomi di daerah sekitar.',
        'Menjelaskan hubungan komponen biotik-abiotik, rantai makanan, simbiosis, dan peran manusia menjaga ekosistem.',
        'Menjelaskan tahapan siklus air serta mengusulkan cara menjaga ketersediaan air bersih.',
      ],
      apersepsi:
        'Kabupaten Malang selatan termasuk Kecamatan Tirtoyudo memiliki bentang alam lengkap: perbukitan kopi dan persawahan subur (agraris) hingga pesisir Pantai Sipelot dan Sendangbiru (maritim). Mari pahami bagaimana geografi, ekonomi, ekosistem, dan siklus air saling terhubung!',
      pemantik: [
        'Mengapa posisi Indonesia di antara Benua Asia dan Australia menguntungkan perdagangan dunia?',
        'Apa yang terjadi pada populasi tikus dan elang jika populasi ular di sawah berkurang drastis?',
        'Mengapa jalan desa yang seluruhnya tertutup aspal dan beton bisa menyebabkan banjir saat hujan deras?',
      ],
      coreConcepts: [
        {
          heading: '1. Letak Geografis Indonesia: Negara Maritim & Agraris',
          summary:
            'Secara geografis, Indonesia diapit oleh Benua Asia dan Benua Australia, serta Samudra Hindia dan Samudra Pasifik. Wilayah laut luas menjadikan Indonesia negara maritim; tanah vulkanik subur menjadikannya negara agraris.',
          keyPoints: [
            'Keuntungan strategis: jalur perdagangan internasional ramai dan kaya keanekaragaman budaya serta hasil laut.',
            'Masyarakat pesisir banyak menjadi nelayan, pembuat ikan asin, dan pembudi daya rumput laut; dataran tinggi menjadi petani sayur, teh, dan kopi.',
          ],
          localContext:
            'Di Desa Pujiharjo & Tirtoyudo, warga memanfaatkan lereng subur untuk perkebunan dan bermitra dengan wilayah pesisir selatan Malang.',
        },
        {
          heading: '2. Kegiatan Ekonomi Daerah & Solusinya',
          summary:
            'Kegiatan ekonomi meliputi Produksi (menghasilkan barang), Distribusi (menyalurkan barang), dan Konsumsi (memakai barang). Kerja sama antardaerah dan pengolahan produk meningkatkan nilai ekonomi.',
          keyPoints: [
            'Jalan rusak menghambat distribusi hasil panen; solusinya perbaikan infrastruktur dan pengawetan/pengolahan hasil alam.',
            'Contoh pengolahan hasil: ikan melimpah diolah menjadi ikan asin/abon; bambu Desa Wonoagung dijadikan kerajinan bernilai tinggi sambil tetap menanam kembali bambu.',
          ],
          localContext:
            'Desa Wonoagung di Kecamatan Tirtoyudo terkenal dengan pemanfaatan bambu secara lestari untuk kerajinan.',
        },
        {
          heading: '3. Ekosistem & Siklus Air Bersih',
          summary:
            'Ekosistem terdiri dari komponen biotik (makhluk hidup) dan abiotik (air, tanah, cahaya). Siklus air berjalan melalui evaporasi (penguapan), kondensasi (pengembunan), presipitasi (hujan), dan infiltrasi (penyerapan ke tanah).',
          keyPoints: [
            'Simbiosis mutualisme (lebah & bunga saling untung), parasitisme (benalu merugikan pohon mangga), kompetisi (berebut sumber daya sama).',
            'Beton/aspal menghambat infiltrasi air sehingga cadangan air tanah menipis. Hemat air dan reboisasi menjaga sumber air desa.',
          ],
          localContext:
            'Menjaga kebersihan sungai dan mata air di sekitar Desa Bumi Ayu & Pujiharjo mencegah pencemaran ekosistem air tawar.',
        },
      ],
      audioScript:
        'Halo penjelajah IPAS SD Negeri 1 Pujiharjo! Ingat tiga topik utama kita: Pertama, Indonesia diapit Benua Asia dan Australia serta Samudra Hindia dan Pasifik—kita adalah negara maritim sekaligus agraris. Kedua, dalam ekonomi ada produksi, distribusi, dan konsumsi; jika hasil panen atau tangkapan melimpah, mengolah produk menjadi olahan tahan lama dapat menambah nilai jual. Ketiga, ekosistem butuh keseimbangan rantai makanan, dan siklus air butuh resapan tanah agar air bersih tetap tersedia saat kemarau!',
      videoStoryboard: [
        {
          scene: 1,
          title: 'Posisi Silang Nusantara',
          narration: 'Indonesia berada di persimpangan dua benua dan dua samudra sehingga strategis bagi pelayaran dunia.',
          visualCue: 'Peta interaktif Indonesia dengan panah jalur perdagangan Asia–Australia.',
        },
        {
          scene: 2,
          title: 'Dinamika Rantai Makanan Sawah',
          narration: 'Padi dimakan tikus, tikus dimakan ular, ular dimakan elang—setiap gangguan memengaruhi populasi lain.',
          visualCue: 'Diagram rantai makanan sawah dengan simulasi naik-turun populasi.',
        },
        {
          scene: 3,
          title: 'Perjalanan Siklus Air & Resapan Tanah',
          narration: 'Dari penguapan laut, awan, hujan, hingga penyerapan infiltrasi ke tanah yang berpori.',
          visualCue: 'Animasi evaporasi, kondensasi, presipitasi, dan perbandingan tanah hijau vs beton.',
        },
      ],
      interactiveActivityPrompt:
        'Jalankan Simulator Siklus Air & Rantai Makanan di bawah untuk melihat dampak betonisasi terhadap infiltrasi serta dampak perubahan populasi pada ekosistem sawah!',
      reflectionPrompts: [
        'Apa perbedaan utama simbiosis mutualisme dengan parasitisme yang pernah kamu lihat di sekitar rumah?',
        'Tuliskan 2 tindakan nyata untuk menghemat air bersih di sekolah dan rumah saat musim kemarau!',
      ],
      summaryPoints: [
        'Indonesia diapit Benua Asia–Australia dan Samudra Hindia–Pasifik.',
        'Maritim = wilayah laut luas; Agraris = bertumpu pada sektor pertanian.',
        'Urutan siklus air: Evaporasi → Kondensasi → Presipitasi → Infiltrasi.',
        'Penggunaan pestisida berlebihan mencemari tanah dan mematikan organisme bermanfaat.',
      ],
    },
  },
  {
    id: 'bahasa-inggris',
    name: 'Bahasa Inggris',
    shortName: 'B. Inggris',
    accentColor: 'orange',
    badgeName: 'English Explorer',
    teacherNote: 'Mengacu English for Nusantara Kids Kelas V: Fruits/Vegetables Shopping, Helping in the Kitchen, Recipes, & Directions.',
    description: 'Two Kilos of Mangoes, Bunch of Spinach, Helping in the Kitchen, A Special Recipe, Turn Right! & My Neighborhood.',
    module: {
      id: 'mod-eng',
      title: 'Market, Kitchen Recipes & My Neighborhood',
      subtitle: 'Shopping Dialogues, Cooking Sequences & Giving Directions',
      learningObjectives: [
        'Menggunakan kosakata buah, sayur, takaran (two kilos, a bunch of) dan ungkapan jual beli sederhana.',
        'Memahami kalimat permintaan bantuan di dapur (Helping in the Kitchen) dan menanggapi dengan sopan.',
        'Mengidentifikasi bahan dan mengurutkan langkah teks prosedur/resep (First, Next, Then, Finally).',
        'Membaca denah sederhana, kosakata arah (Turn right, Turn left, Go straight), dan mendeskripsikan lingkungan rumah.',
      ],
      apersepsi:
        'Bayangkan kamu menemani ibu berbelanja mangga dan bayam di pasar Tirtoyudo, membantu memasak nasi goreng di dapur, lalu menunjukkan arah jalan menuju SD Negeri 1 Pujiharjo kepada tamu dalam Bahasa Inggris!',
      pemantik: [
        'Bagaimana cara menanyakan harga dua kilogram mangga kepada penjual dalam Bahasa Inggris?',
        'Kata penghubung apa yang dipakai untuk mengurutkan langkah memasak dalam sebuah resep?',
        'Apa perbedaan "Turn left" dan "Go straight ahead" saat membaca peta lingkungan?',
      ],
      coreConcepts: [
        {
          heading: '1. Two Kilos of Mangoes & Bunch of Spinach',
          summary:
            'Saat berbelanja buah dan sayur, kita menggunakan kata takaran (quantifiers) dan kalimat tanya sopan antara pembeli (buyer) dan penjual (seller).',
          keyPoints: [
            'Takaran: "two kilos of mangoes", "a bunch of spinach", "a bottle of oil", "a loaf of bread".',
            'Buyer: "How much is a kilo of apples?" / "Can I have two kilos of mangoes, please?"',
            'Seller: "Here you are." / "That is twenty thousand rupiahs."',
          ],
          localContext:
            'Mangga, pisang, bayam, dan wortel segar dari petani Pujiharjo mudah ditemukan di pasar pagi desa.',
        },
        {
          heading: '2. Helping in the Kitchen & A Special Recipe',
          summary:
            'Teks resep/prosedur terdiri atas Ingredients (bahan) dan Steps (langkah). Kita memakai kata kerja tindakan dan kata urutan (sequence words).',
          keyPoints: [
            'Permintaan bantuan: "Could you wash the vegetables, please?" → Respon: "Sure, Mom!" / "Of course."',
            'Urutan memasak: First (pertama), Next (selanjutnya), Then (kemudian), Finally (akhirnya).',
            'Kegiatan dapur: wash, peel, chop/cut, fry, boil, stir, pour.',
          ],
          localContext:
            'Membantu ibu memotong bayam (chop the spinach) dan mengaduk sup (stir the soup) di dapur rumah.',
        },
        {
          heading: '3. Turn Right! & My Neighborhood',
          summary:
            'Untuk menjelaskan letak tempat di sekitar rumah atau sekolah, gunakan kosakata arah dan kata depan tempat (prepositions of place).',
          keyPoints: [
            'Arah: Turn right (belok kanan), Turn left (belok kiri), Go straight (jalan lurus), Cross the street (seberangi jalan).',
            'Posisi: Next to (di sebelah), In front of (di depan), Behind (di belakang), Between (di antara).',
          ],
          localContext:
            'Contoh: "The school is next to the mosque. Go straight and turn right!"',
        },
      ],
      audioScript:
        'Hello Grade 5 students of SD Negeri 1 Pujiharjo! Let us practice English together. When buying fruit or vegetables, say: I want two kilos of mangoes, or a bunch of spinach, please! In the kitchen, we help our parents by washing, cutting, and stirring, using sequence words: First, Next, Then, and Finally. And when reading a neighborhood map, remember: Turn right, Turn left, Go straight, and Next to!',
      videoStoryboard: [
        {
          scene: 1,
          title: 'At the Fruit & Vegetable Stall',
          narration: 'Dialog singkat pembeli menanyakan "How much is a bunch of spinach?" dan penjual menjawab ramah.',
          visualCue: 'Ilustrasi keranjang mangga dan ikat bayam beserta label harga.',
        },
        {
          scene: 2,
          title: 'Cooking Step by Step',
          narration: 'Menyusun resep acak menjadi urutan First, Next, Then, Finally.',
          visualCue: 'Kartu langkah memasak yang berurutan secara visual.',
        },
        {
          scene: 3,
          title: 'Reading a Neighborhood Map',
          narration: 'Mengikuti petunjuk jalan dari School menuju Library: Go straight, then turn right!',
          visualCue: 'Denah jalan dengan penanda arah bergerak.',
        },
      ],
      interactiveActivityPrompt:
        'Coba Simulator Denah & Dialog Bahasa Inggris di bawah: klik tombol arah untuk menuntun karakter sampai ke tujuan dan dengarkan pelafalannya!',
      reflectionPrompts: [
        'Tuliskan 3 nama buah dan 3 nama sayuran dalam Bahasa Inggris beserta takarannya!',
        'Bagaimana kalimat yang tepat untuk meminta bantuan teman di dapur dalam Bahasa Inggris?',
      ],
      summaryPoints: [
        'Two kilos of mangoes, a bunch of spinach, a glass of water.',
        'Buyer asks "How much...", Seller answers "It is ... rupiahs" / "Here you are".',
        'Recipe structure: Title, Ingredients, Steps (First, Next, Then, Finally).',
        'Directions: Turn right, Turn left, Go straight, Across from, Next to.',
      ],
    },
  },
  {
    id: 'pjok',
    name: 'PJOK',
    shortName: 'PJOK',
    accentColor: 'emerald',
    badgeName: 'Atlet Cilik',
    teacherNote: 'Meliputi gerak dasar berlari, melempar, menendang, menghentikan bola, aktivitas air, kesadaran ruang/usaha/hubungan, dan permainan inklusif.',
    description: 'Variasi gerak dasar olahraga, keselamatan aktivitas air, kesadaran ruang-usaha-hubungan, dan permainan inklusif.',
    module: {
      id: 'mod-pjok',
      title: 'Terampil Bergerak, Strategi Permainan & Fair Play',
      subtitle: 'Gerak Dasar, Kesadaran Ruang-Usaha-Hubungan & Permainan Inklusif',
      learningObjectives: [
        'Mengadaptasi keterampilan gerak berlari, melompat, melempar, menangkap, menendang, dan menghentikan bola.',
        'Menjaga keselamatan diri dan mempraktikkan gerak dasar saat aktivitas di air (kolam renang).',
        'Menerapkan konsep kesadaran ruang, kesadaran usaha (tenaga), kesadaran hubungan, dan strategi gerak.',
        'Memodifikasi dan menguji aturan permainan agar tetap adil (fair play) dan inklusif bagi semua teman.',
      ],
      apersepsi:
        'Di halaman hijau SD Negeri 1 Pujiharjo, kalian sering bermain sepak bola mini, kasti, dan permainan tradisional bersama. Supaya tim kompak, aman dari cedera, dan semua teman bisa ikut bermain tanpa terkecuali, kita belajar konsep gerak dan fair play!',
      pemantik: [
        'Mengapa saat mengoper bola kepada teman yang dekat kita memakai tenaga ringan, bukan tendangan sekuat tenaga?',
        'Bagaimana cara memastikan teman yang berbeda kemampuan tetap senang dan adil saat ikut bermain?',
        'Aturan keselamatan apa yang wajib dilakukan sebelum masuk ke kolam renang?',
      ],
      coreConcepts: [
        {
          heading: '1. Keterampilan Gerak Dasar & Aktivitas Air',
          summary:
            'Keterampilan gerak lokomotor (berlari, meloncat), manipulatif (melempar, menangkap, menendang, menghentikan bola), dan aktivitas air membutuhkan teknik yang aman.',
          keyPoints: [
            'Menendang dengan kaki bagian dalam menghasilkan operan akurat; punggung kaki untuk tendangan keras ke gawang.',
            'Menghentikan bola datar paling stabil menggunakan telapak kaki atau kaki bagian dalam.',
            'Keselamatan air: pemanasan dahulu, tidak berlari di tepi kolam yang licin, dan mematuhi kedalaman kolam.',
          ],
          localContext:
            'Latihan operan kaki bagian dalam dan lari zig-zag di lapangan SD Negeri 1 Pujiharjo melatih kelincahan siswa.',
        },
        {
          heading: '2. Kesadaran Ruang, Usaha, Hubungan & Strategi',
          summary:
            'Pemain cerdas selalu memperhatikan di mana ruang kosong berada (Ruang), seberapa besar tenaga yang diperlukan (Usaha), koordinasi dengan teman (Hubungan), serta taktik mencetak poin (Strategi).',
          keyPoints: [
            'Kesadaran Ruang: bergerak mencari ruang kosong agar mudah menerima operan dari teman.',
            'Kesadaran Usaha: mengatur besar-kecil tenaga dan cepat-lambat gerakan sesuai jarak target.',
            'Kesadaran Hubungan: berkomunikasi dan mengoper bola ke teman yang posisinya bebas.',
          ],
          localContext:
            'Dalam permainan beregu kelas 5, tidak ada pemain yang bermain sendiri; semua saling memberi ruang dan dukungan.',
        },
        {
          heading: '3. Permainan Adil (Fair Play) & Inklusif',
          summary:
            'Modifikasi aturan permainan dilakukan jika aturan lama dirasa terlalu sulit atau membuat sebagian teman tidak kebagian peran. Setelah dimodifikasi, permainan diuji coba untuk perbaikan.',
          keyPoints: [
            'Inklusif artinya semua siswa dengan kemampuan berbeda tetap bisa berpartisipasi aktif dan gembira.',
            'Contoh modifikasi inklusif: memperbesar ukuran gawang, mengganti bola keras dengan bola busa, atau mewajibkan setiap pemain menyentuh bola.',
          ],
          localContext:
            'Siswa kelas V merancang aturan permainan kasti modifikasi sehingga anak laki-laki dan perempuan bermain setara dan sportif.',
        },
      ],
      audioScript:
        'Salam olahraga anak hebat SD Negeri 1 Pujiharjo! Dalam PJOK kelas 5, kita tidak hanya berlatih berlari, melempar, menendang, dan berenang dengan aman, tetapi juga melatih kesadaran ruang untuk mencari posisi kosong, kesadaran usaha untuk mengatur besar kecil tenaga, serta kerja sama tim. Ingat juga, permainan yang hebat adalah permainan yang adil atau fair play dan inklusif untuk semua teman!',
      videoStoryboard: [
        {
          scene: 1,
          title: 'Teknik Menendang & Menghentikan Bola',
          narration: 'Kaki bagian dalam digunakan untuk mengumpan akurat; telapak kaki menahan bola datar dengan lembut.',
          visualCue: 'Ilustrasi sudut kaki dan arah bola menuju rekan setim.',
        },
        {
          scene: 2,
          title: 'Peta Kesadaran Ruang di Lapangan',
          narration: 'Pemain berpindah dari area padat lawan menuju ruang kosong untuk menerima umpan.',
          visualCue: 'Diagram taktik lapangan dengan panah perpindahan pemain.',
        },
        {
          scene: 3,
          title: 'Modifikasi Aturan Inklusif',
          narration: 'Menguji aturan baru agar seluruh anggota tim terlibat aktif dan menjunjung sportivitas.',
          visualCue: 'Daftar cek perbaikan aturan setelah uji coba permainan.',
        },
      ],
      interactiveActivityPrompt:
        'Buka Papan Taktik PJOK Interaktif di bawah untuk mengatur posisi pemain ke ruang kosong dan memilih kekuatan tenaga yang tepat!',
      reflectionPrompts: [
        'Mengapa pemanasan wajib dilakukan sebelum berlari cepat atau masuk ke kolam renang?',
        'Perubahan aturan apa yang kamu usulkan agar permainan kelompokmu menjadi lebih adil dan inklusif?',
      ],
      summaryPoints: [
        'Pemanasan mencegah cedera otot; tidak berlari di pinggir kolam menjaga keselamatan air.',
        'Kesadaran Ruang = memilih area kosong; Kesadaran Usaha = mengatur tenaga & kecepatan.',
        'Kesadaran Hubungan = koordinasi & komunikasi antarpemain dalam tim.',
        'Modifikasi inklusif memastikan semua teman dapat berpartisipasi dengan adil.',
      ],
    },
  },
  {
    id: 'bahasa-jawa',
    name: 'Bahasa Jawa',
    shortName: 'B. Jawa',
    accentColor: 'amber',
    badgeName: 'Budaya Jawa',
    teacherNote: 'Mencakup Crita Rakyat, Tembang Macapat (Pucung, Gambuh, Kinanthi), Basa Rinengga (Paribasan, Bebasan, Saloka), dan Teks Eksposisi.',
    description: 'Unsur intrinsik crita rakyat, struktur & amanat tembang macapat, basa rinengga, serta teks eksposisi Jawa.',
    module: {
      id: 'mod-jawa',
      title: 'Nguri-uri Basa lan Sastra Jawa Kabupaten Malang',
      subtitle: 'Crita Rakyat, Tembang Macapat, Basa Rinengga & Teks Eksposisi',
      learningObjectives: [
        'Mengidentifikasi unsur intrinsik (tokoh, latar, alur, tema, konflik, amanat) dalam teks crita rakyat Jawa.',
        'Menganalisis struktur tembang macapat (Pucung, Gambuh, Kinanthi) berdasarkan guru gatra, guru wilangan, lan guru lagu sarta pesen morale.',
        'Membedakan lan nggunakake basa rinengga (paribasan, bebasan, saloka) miturut konteks ukara.',
        'Mengidentifikasi struktur (tesis, argumentasi, penegasan ulang) lan ide pokok teks eksposisi berbahasa Jawa.',
      ],
      apersepsi:
        'Ing Jawa Timur, khususipun Kabupaten Malang lan Kecamatan Tirtoyudo, kathah crita rakyat, tembang macapat sing ngemot pitutur luhur, lan ungkapan basa rinengga. Ayo sinau bebarengan kanthi rasa seneng lan bangga marang budaya Jawa!',
      pemantik: [
        'Apa bedane guru gatra, guru wilangan, lan guru lagu ing tembang macapat?',
        'Kepriye carane mbedakake paribasan, bebasan, lan saloka ing ukara basa Jawa?',
        'Apa bageyan pambuka kang ngandhut panemu penulis ing teks eksposisi?',
      ],
      coreConcepts: [
        {
          heading: '1. Unsur Intrinsik Crita Rakyat Jawa',
          summary:
            'Crita rakyat yaiku crita turun-temurun ing masyarakat (kayata Rawa Pening, Timun Mas, Andhe-Andhe Lumut, utawa Legenda Gunung Kawi/Malang). Unsur intrinsike ngliputi paraga, latar, alur, tema, konflik, lan amanat.',
          keyPoints: [
            'Paraga (tokoh): paraga utama lan paraga panyengkuyung; watake bisa becik utawa ala.',
            'Latar: panggonan, wektu, lan kahanan nalika kedadeyan.',
            'Amanat: piwulang utawa pesen moral kang bisa dituladha saka crita.',
          ],
          localContext:
            'Crita rakyat Jawa mulangake budi pekerti: jujur, gotong royong, andhap asor, lan ora oleh serakah.',
        },
        {
          heading: '2. Tembang Macapat (Pucung, Gambuh, Kinanthi)',
          summary:
            'Tembang macapat kaiket dening telung paugeran: guru gatra (cacahing larik saben sapada), guru wilangan (cacahing wanda/suku kata saben gatra), lan guru lagu (dhong-dhinging swara vokal pungkasan gatra).',
          keyPoints: [
            'Pucung (4 gatra): 12u, 6a, 8i, 12a — watake santai, lucu, utawa isi cangkriman/pitutur.',
            'Gambuh (5 gatra): 7u, 10u, 12i, 8u, 8o — watake kulina/akrab, pitutur becik.',
            'Kinanthi (6 gatra): 8u, 8i, 8a, 8i, 8a, 8i — watake seneng, asih, lan pituduh.',
          ],
          localContext:
            'Tembang Pucung "Ngelmu iku kalakone kanthi laku" mulangake yen golek ngelmu kudu ditindakake kanthi temen.',
        },
        {
          heading: '3. Basa Rinengga & Teks Eksposisi',
          summary:
            'Basa rinengga iku basa kang dipaesi supaya endah. Teks eksposisi nduweni telung struktur: Tesis (pernyataan pendapat), Argumentasi (alasan lan bukti), lan Penegasan Ulang (dudutan).',
          keyPoints: [
            'Paribasan: ungkapan ajeg, teges lugu, tanpa pepindhan (contone: Becik ketitik ala ketara, Jer basuki mawa bea).',
            'Bebasan: ngemu pepindhan kahanan/tumindak (contone: Nabok nyilih tangan).',
            'Saloka: ngemu pepindhan sing digambarake nganggo kewan/barang minangka jejere (contone: Kebo nusu gudel, Kuthuk marani sunduk).',
          ],
          localContext:
            'Ing teks eksposisi babagan njaga karesikan lingkungan sekolah Pujiharjo, ide pokok saben paragraf nerangake alesan pentinge resik-resik.',
        },
      ],
      audioScript:
        'Sugeng sinau putra-putri kelas 5 SD Negeri 1 Pujiharjo! Ing piwulangan Basa Jawa iki, gatekna telung perkara penting: Sepisan, ing crita rakyat kita kudu bisa nemokake paraga, latar, masalah sing diadhepi paraga, lan pesen morale. Kapindho, tembang macapat Pucung ana 4 gatra, Gambuh 5 gatra, lan Kinanthi 6 gatra—aja lali ngitung guru wilangan lan guru lagune. Katelu, bedakna paribasan sing tegese wantah, bebasan sing ngemu pepindhan tumindak, lan saloka sing nganggo pepindhan kewan utawa barang!',
      videoStoryboard: [
        {
          scene: 1,
          title: 'Bedah Paugeran Pucung, Gambuh & Kinanthi',
          narration: 'Ngitung cacahing wanda (guru wilangan) lan swara pungkasan (guru lagu) kanthi cetha.',
          visualCue: 'Pemecahan suku kata "Ngel-mu i-ku ka-la-ko-ne kan-thi la-ku (12u)".',
        },
        {
          scene: 2,
          title: 'Bedane Paribasan, Bebasan lan Saloka',
          narration: 'Conto langsung ungkapan Jawa supaya gampang mbedakake katelune.',
          visualCue: 'Telung kertu perbandingan kanthi ilustrasi saben ungkapan.',
        },
        {
          scene: 3,
          title: 'Struktur Teks Eksposisi',
          narration: 'Tesis ing wiwitan, Argumentasi ing tengah, lan Penegasan Ulang ing pungkasan.',
          visualCue: 'Diagram blok 3 bageyan teks eksposisi.',
        },
      ],
      interactiveActivityPrompt:
        'Gunakake Alat Analisis Tembang Macapat ing ngisor kanggo mriksa guru gatra, guru wilangan, lan guru lagu saben bait tembang!',
      reflectionPrompts: [
        'Tulisen siji tuladha paribasan utawa saloka Jawa sing kokngerteni lan tegese!',
        'Apa pesen moral paling apik saka tembang Pucung "Ngelmu iku kalakone kanthi laku"?',
      ],
      summaryPoints: [
        'Pucung: 12u, 6a, 8i, 12a | Gambuh: 7u, 10u, 12i, 8u, 8o | Kinanthi: 8u, 8i, 8a, 8i, 8a, 8i.',
        'Paribasan = tanpa pepindhan; Bebasan = pepindhan kahanan; Saloka = pepindhan wong/kewan minangka jejer.',
        'Struktur Eksposisi: Tesis (Pranyatan Panemu) → Argumentasi → Penegasan Ulang.',
      ],
    },
  },
  {
    id: 'kka',
    name: 'Koding dan Kecerdasan Artifisial (KKA)',
    shortName: 'KKA',
    accentColor: 'sky',
    badgeName: 'Coding Explorer',
    teacherNote: 'Berpikir komputasional, algoritma & simbol instruksi, perangkat keras/lunak, keamanan data pribadi, konten digital, dan etika AI.',
    description: 'Berpikir komputasional, algoritma, simbol instruksi, sistem komputer, keamanan digital, dan etika AI.',
    module: {
      id: 'mod-kka',
      title: 'Berpikir Komputasional, Komputer & AI Bijak',
      subtitle: 'Algoritma Logis, Perangkat Digital, Keamanan Data & Kecerdasan Artifisial',
      learningObjectives: [
        'Menerapkan pemecahan masalah sehari-hari menggunakan 4 konsep berpikir komputasional.',
        'Menyusun urutan instruksi logis, algoritma sederhana, dan membaca representasi simbol arah.',
        'Membedakan perangkat keras (input, proses, output) dan perangkat lunak serta menerapkan keamanan informasi pribadi.',
        'Memanfaatkan internet secara aman/produktif, memproduksi konten digital, dan memahami penggunaan AI secara etis dan bijak.',
      ],
      apersepsi:
        'Setiap hari kita sebenarnya melakukan "koding" tanpa sadar—misalnya mengurutkan langkah menyiapkan tas sekolah agar tidak ada buku tertinggal, atau mengikuti peta jalan di ponsel. Mari pelajari cara berpikir seperti ilmuwan komputer dan menggunakan teknologi serta AI dengan aman!',
      pemantik: [
        'Mengapa langkah membuat teh atau menyiapkan jadwal pelajaran harus ditulis secara berurutan?',
        'Informasi apa saja yang TIDAK BOLEH kamu bagikan sembarangan di internet?',
        'Bagaimana cara menggunakan Kecerdasan Artifisial (AI) untuk membantu belajar tanpa berbuat curang?',
      ],
      coreConcepts: [
        {
          heading: '1. Berpikir Komputasional & Algoritma Logis',
          summary:
            'Berpikir komputasional adalah cara memecah masalah kompleks menjadi langkah-langkah logis yang mudah diselesaikan komputer maupun manusia.',
          keyPoints: [
            '4 Pilar: Dekomposisi (memecah masalah besar), Pengenalan Pola (mencari kesamaan), Abstraksi (fokus hal penting), Algoritma (urutan langkah sistematis).',
            'Simbol instruksi seperti panah (↑ maju, ↓ mundur, → belok kanan, ← belok kiri) membantu robot/karakter bergerak tepat tujuan.',
          ],
          localContext:
            'Contoh: Mengatur urutan langkah piket kelas V SDN 1 Pujiharjo secara logis dan efisien.',
        },
        {
          heading: '2. Perangkat Keras, Perangkat Lunak & Keamanan Pribadi',
          summary:
            'Komputer bekerja melalui tiga tahap perangkat keras: Masukan (Input), Proses, dan Keluaran (Output), yang dijalankan oleh perangkat lunak (aplikasi/sistem operasi).',
          keyPoints: [
            'Input: keyboard, mouse, mikrofon, scanner. Proses: CPU/prosesor. Output: monitor, printer, speaker.',
            'Perangkat Lunak (Software): aplikasi pengolah kata, browser, aplikasi belajar MPI.',
            'Data pribadi rahasia: kata sandi (password), alamat rumah lengkap, nomor HP orang tua, NIK/NISN tidak boleh dibagikan ke orang asing di internet.',
          ],
          localContext:
            'Menggunakan komputer laboratorium sekolah dengan menjaga kata sandi dan tidak mengklik tautan mencurigakan.',
        },
        {
          heading: '3. Konten Digital & Pemanfaatan AI Secara Bijak',
          summary:
            'Kita bisa membuat poster atau teks digital yang bermanfaat dan menyebarkannya dengan etika (menghargai privasi dan hak cipta). Kecerdasan Artifisial (AI) adalah teknologi yang meniru kemampuan belajar manusia untuk membantu pekerjaan.',
          keyPoints: [
            'Gunakan AI sebagai teman diskusi belajar dan memeriksa pemahaman, bukan untuk menyalin tugas mentah-mentah.',
            'Selalu periksa kebenaran jawaban AI dan jangan pernah memasukkan data pribadi sensitif ke aplikasi AI.',
          ],
          localContext:
            'Membuat infografik digital ajakan menjaga kebersihan Pantai Sipelot Tirtoyudo dan membagikannya dengan sopan.',
        },
      ],
      audioScript:
        'Halo calon programmer muda SD Negeri 1 Pujiharjo! Dalam Koding dan Kecerdasan Artifisial, kita belajar empat pilar berpikir komputasional: dekomposisi, pola, abstraksi, dan algoritma. Kita juga belajar membedakan perangkat keras masukan, proses, keluaran dengan perangkat lunak. Ingat selalu menjaga informasi pribadi seperti password dan alamat rumah agar tidak bocor di internet, serta gunakan Kecerdasan Artifisial secara jujur, kritis, dan etis!',
      videoStoryboard: [
        {
          scene: 1,
          title: 'Navigasi Robot dengan Simbol Panah',
          narration: 'Menyusun urutan instruksi Maju, Belok Kanan, Maju untuk mencapai bendera tanpa menabrak rintangan.',
          visualCue: 'Grid 5x5 dengan robot bergerak mengikuti blok instruksi.',
        },
        {
          scene: 2,
          title: 'Alur Input → Proses → Output Komputer',
          narration: 'Bagaimana tombol keyboard diproses oleh CPU lalu tampil di layar monitor.',
          visualCue: 'Diagram komponen komputer dengan aliran data bercahaya.',
        },
        {
          scene: 3,
          title: 'Perisai Keamanan Data & Etika AI',
          narration: 'Memilah mana data yang boleh dibagikan (hobi, nama panggilan) dan yang wajib dirahasiakan (password, alamat).',
          visualCue: 'Kotak sortir hijau (Aman) dan merah (Rahasia).',
        },
      ],
      interactiveActivityPrompt:
        'Coba Simulator Blok Koding Grid Robot di bawah! Susun instruksi langkah untuk mengarahkan robot menuju bintang tanpa menabrak rintangan.',
      reflectionPrompts: [
        'Apa perbedaan utama perangkat keras (hardware) dan perangkat lunak (software)?',
        'Bagaimana sikapmu jika temanmu meminta kata sandi akun belajarmu?',
      ],
      summaryPoints: [
        'Berpikir komputasional: Dekomposisi, Pengenalan Pola, Abstraksi, Algoritma.',
        'Input (keyboard/mouse) → Proses (CPU) → Output (monitor/printer/speaker).',
        'Jangan pernah membagikan password, alamat rumah, atau nomor telepon di ruang publik daring.',
        'AI adalah alat bantu belajar; tetap verifikasi fakta dan junjung kejujuran akademik.',
      ],
    },
  },
  {
    id: 'pendidikan-pancasila',
    name: 'Pendidikan Pancasila',
    shortName: 'Pancasila',
    accentColor: 'amber',
    badgeName: 'Pelajar Pancasila',
    teacherNote: 'Kronologi lahirnya Pancasila (BPUPKI, Panitia Sembilan, 18 Agt 1945), keterkaitan sila, norma, hak, kewajiban & musyawarah.',
    description: 'Sejarah lahirnya Pancasila, teladan perumus bangsa, keterkaitan antarsila, norma, hak, kewajiban, dan musyawarah.',
    module: {
      id: 'mod-pp',
      title: 'Pancasila Dasar Negaraku & Musyawarah dalam Kehidupan',
      subtitle: 'Kronologi Kelahiran Pancasila, Norma, Hak-Kewajiban & Mufakat',
      learningObjectives: [
        'Memahami kronologi sejarah kelahiran Pancasila dari sidang BPUPKI hingga penetapan 18 Agustus 1945.',
        'Menghubungkan nilai-nilai antarsila Pancasila sebagai satu kesatuan utuh dan meneladani sikap perumus bangsa.',
        'Membedakan dan menerapkan norma agama, kesusilaan, kesopanan, dan hukum serta keseimbangan hak dan kewajiban.',
        'Mempraktikkan musyawarah mufakat dengan lapang dada di rumah, sekolah, dan masyarakat.',
      ],
      apersepsi:
        'Setiap pagi di SD Negeri 1 Pujiharjo kita mengucapkan Pancasila saat upacara dan bermusyawarah saat memilih jadwal piket kelas. Tahukah kalian bagaimana para pendiri bangsa merumuskan Pancasila di tengah perbedaan?',
      pemantik: [
        'Siapakah tokoh yang pertama kali memperkenalkan istilah Pancasila pada 1 Juni 1945?',
        'Bagaimana hubungan Sila Pertama dan Sila Keempat saat kita bermusyawarah di kelas?',
        'Mengapa hak dan kewajiban di rumah serta sekolah harus dilaksanakan secara seimbang?',
      ],
      coreConcepts: [
        {
          heading: '1. Kronologi Sejarah Kelahiran Pancasila',
          summary:
            'Dasar negara dirumuskan dalam sidang pertama BPUPKI (29 Mei–1 Juni 1945) dengan tokoh pengusul Moh. Yamin, Soepomo, dan Soekarno (1 Juni 1945). Panitia Sembilan menyusun Piagam Jakarta (22 Juni 1945), lalu PPKI mengesahkan Pancasila dalam UUD 1945 pada 18 Agustus 1945.',
          keyPoints: [
            '29 Mei–1 Juni 1945: Sidang I BPUPKI membahas dasar negara.',
            '1 Juni 1945: Ir. Soekarno memperkenalkan istilah Pancasila.',
            '22 Juni 1945: Panitia Sembilan merumuskan Piagam Jakarta; 18 Agustus 1945: PPKI mengesahkan UUD 1945.',
          ],
          localContext:
            'Teladan para perumus bangsa adalah jiwa besar, toleransi, dan mengutamakan persatuan Indonesia di atas kepentingan golongan.',
        },
        {
          heading: '2. Norma, Hak, dan Kewajiban Seimbang',
          summary:
            'Norma adalah aturan pedoman hidup bermasyarakat (agama, kesusilaan, kesopanan, hukum). Hak diperoleh setelah kewajiban dijalankan dengan tanggung jawab.',
          keyPoints: [
            'Kewajiban siswa: menjaga kebersihan kelas, mematuhi tata tertib, menghormati guru.',
            'Hak siswa: mendapat bimbingan belajar, menggunakan perpustakaan, menyampaikan pendapat secara santun.',
          ],
          localContext:
            'Di Desa Pujiharjo, warga menerapkan norma kesopanan dan aturan lingkungan dengan tidak memarkir kendaraan mengganggu jalan umum.',
        },
        {
          heading: '3. Musyawarah Mufakat di Rumah, Sekolah & Masyarakat',
          summary:
            'Musyawarah (Sila ke-4) memberi kesempatan setara bagi setiap peserta untuk menyampaikan pendapat secara santun dan menerima keputusan bersama dengan lapang dada.',
          keyPoints: [
            'Mengacungkan tangan sebelum berbicara dan mendengarkan pendapat teman.',
            'Melaksanakan hasil keputusan bersama dengan ikhlas meskipun usul pribadi belum terpilih.',
          ],
          localContext:
            'Pemilihan jadwal piket kelas V atau jadwal kerja bakti RT dilakukan melalui musyawarah mufakat.',
        },
      ],
      audioScript:
        'Halo Pelajar Pancasila kelas 5 SD Negeri 1 Pujiharjo! Ingat tiga tonggak penting lahirnya Pancasila: sidang pertama BPUPKI tanggal 29 Mei sampai 1 Juni 1945 tempat Soekarno memperkenalkan nama Pancasila, Piagam Jakarta oleh Panitia Sembilan tanggal 22 Juni, dan pengesahan oleh PPKI pada 18 Agustus 1945. Ingat juga bahwa semua sila Pancasila saling terhubung, hak dan kewajiban harus seimbang, dan setiap musyawarah dijalankan dengan santun serta lapang dada!',
      videoStoryboard: [
        {
          scene: 1,
          title: 'Linimasa Sejarah Pancasila 1945',
          narration: 'Dari sidang BPUPKI, Piagam Jakarta, hingga pengesahan resmi 18 Agustus 1945.',
          visualCue: 'Garis waktu peristiwa Mei–Agustus 1945.',
        },
        {
          scene: 2,
          title: 'Keseimbangan Norma, Hak, dan Kewajiban',
          narration: 'Menjalankan piket kelas sebagai kewajiban agar hak belajar nyaman terpenuhi.',
          visualCue: 'Timbangan seimbang antara kewajiban dan hak siswa.',
        },
        {
          scene: 3,
          title: 'Simulasi Musyawarah Kelas V',
          narration: 'Mengacungkan tangan, menghargai perbedaan, dan menerima mufakat dengan ikhlas.',
          visualCue: 'Lingkaran diskusi kelas yang tertib.',
        },
      ],
      interactiveActivityPrompt:
        'Coba Lab Pendidikan Pancasila untuk mengurutkan linimasa 1945 dan memilah hak, kewajiban, serta 4 jenis norma!',
      reflectionPrompts: [
        'Bagaimana sikapmu jika usulanmu dalam musyawarah kelas tidak terpilih sebagai keputusan akhir?',
        'Sebutkan 1 kewajiban dan 1 hakmu sebagai siswa kelas V SDN 1 Pujiharjo!',
      ],
      summaryPoints: [
        'BPUPKI merumuskan dasar negara; Soekarno menyampaikan istilah Pancasila 1 Juni 1945.',
        'PPKI mengesahkan Pancasila dalam Pembukaan UUD 1945 pada 18 Agustus 1945.',
        'Empat norma: Agama, Kesusilaan, Kesopanan, Hukum.',
        'Musyawarah menjunjung kesetaraan pendapat dan penerimaan mufakat.',
      ],
    },
  },
  {
    id: 'seni-budaya',
    name: 'Seni Budaya',
    shortName: 'Seni Budaya',
    accentColor: 'orange',
    badgeName: 'Kreator Seni',
    teacherNote: 'Meliputi unsur & prinsip seni rupa, ragam hias Nusantara, tangga nada mayor/minor, alat musik, pola lantai tari, dan pantomim.',
    description: 'Unsur seni rupa, ragam hias Nusantara, tangga nada diatonis, alat musik, pola lantai tari, dan pantomim.',
    module: {
      id: 'mod-sb',
      title: 'Berkarya Kreatif dengan Ragam Hias, Musik, Tari & Teater',
      subtitle: 'Seni Rupa Nusantara, Tangga Nada Diatonis, Pola Lantai & Pantomim',
      learningObjectives: [
        'Mengidentifikasi unsur seni rupa (garis, warna primer/sekunder, tekstur) dan prinsip ritme-proporsi.',
        'Mengenal motif ragam hias flora, fauna, geometris Nusantara serta membuat karya bahan alam/daur ulang.',
        'Membedakan tangga nada diatonis mayor dan minor serta alat musik melodis dan ritmis.',
        'Mengidentifikasi pola lantai tari (vertikal, horizontal, diagonal, melingkar), unsur tari, dan seni pantomim.',
      ],
      apersepsi:
        'Di Jawa Timur dan sekitar Tirtoyudo, kita mengenal anyaman bambu, motif batik indah, Tari Remo dengan kibasan sampur, serta lagu daerah seperti Rek Ayo Rek. Mari pelajari unsur-unsur seni agar karya kalian makin memukau!',
      pemantik: [
        'Warna apa saja yang termasuk warna primer dan apa hasil campurannya?',
        'Apa perbedaan lagu bertangga nada diatonis mayor dan minor?',
        'Mengapa penari kelompok perlu berpindah membentuk variasi pola lantai?',
      ],
      coreConcepts: [
        {
          heading: '1. Unsur Seni Rupa, Warna & Ragam Hias Nusantara',
          summary:
            'Seni rupa tersusun dari titik, garis, bidang, bentuk, warna (primer: merah, kuning, biru; sekunder: hijau, jingga, ungu), dan tekstur (nyata vs semu). Ragam hias terbagi menjadi flora, fauna, geometris, dan figuratif.',
          keyPoints: [
            'Kolase memadukan beragam bahan (biji-bijian, daun kering); anyaman menyilangkan bambu/pandan.',
            'Prinsip ritme lahir dari pengulangan pola teratur; proporsi menjaga perbandingan ukuran wajar.',
          ],
          localContext:
            'Siswa SDN 1 Pujiharjo mengolah bahan alam sekitar (jagung, daun kering, bambu) menjadi karya 2D dan 3D ramah lingkungan.',
        },
        {
          heading: '2. Tangga Nada Mayor-Minor & Alat Musik',
          summary:
            'Tangga nada diatonis mayor berkarakter riang/semangat dengan interval 1-1-½-1-1-1-½, sedangkan minor berkarakter khidmat/syahdu. Alat musik terbagi menjadi melodis (pianika, angklung, rekorder) dan ritmis (kendang, tamborin, marakas).',
          keyPoints: [
            'Artikulasi adalah kejelasan pengucapan kata lagu saat bernyanyi.',
            'Lagu daerah Jawa Timur antara lain Rek Ayo Rek dan Tanduk Majeng.',
          ],
          localContext:
            'Memainkan ansambel sederhana paduan suara kelas dengan iringan tamborin dan pianika.',
        },
        {
          heading: '3. Pola Lantai Tari & Seni Pantomim',
          summary:
            'Pola lantai (garis lurus vertikal/horizontal/diagonal dan garis lengkung lingkaran) membuat tarian harmonis dan teratur. Seni tari memadukan wiraga (gerak), wirama (irama), dan wirasa (penghayatan). Pantomim adalah teater tanpa kata yang mengandalkan mimik wajah dan gerak tubuh.',
          keyPoints: [
            'Level tari: rendah (duduk/jongkok), sedang (berdiri), tinggi (melompat).',
            'Tari Remo khas Jawa Timur memakai sampur dan gongseng kaki.',
          ],
          localContext:
            'Latihan pementasan tari kreasi dan pantomim bertema kehidupan anak desa di aula sekolah.',
        },
      ],
      audioScript:
        'Halo Kreator Seni kelas 5 SD Negeri 1 Pujiharjo! Dalam Seni Budaya, ingat empat bidang serunya: Di Seni Rupa ada warna primer merah-kuning-biru serta motif ragam hias flora, fauna, dan geometris. Di Seni Musik ada tangga nada mayor yang riang dan minor yang syahdu, plus alat musik melodis vs ritmis. Di Seni Tari ada pola lantai lurus dan lengkung dengan unsur wiraga, wirama, wirasa. Dan di Teater ada pantomim yang bercerita lewat ekspresi dan gerak tanpa kata!',
      videoStoryboard: [
        {
          scene: 1,
          title: 'Ragam Hias & Pencampuran Warna',
          narration: 'Memadukan warna primer menjadi sekunder pada motif flora dan geometris.',
          visualCue: 'Palet warna merah+kuning=jingga dan motif batik daun.',
        },
        {
          scene: 2,
          title: 'Interval Mayor & Alat Musik Ansambel',
          narration: 'Perbedaan suara bernada pada pianika dengan ketukan ritmis pada tamborin.',
          visualCue: 'Papan notasi 1-1-1/2-1-1-1-1/2.',
        },
        {
          scene: 3,
          title: 'Formasi Pola Lantai & Ekspresi Pantomim',
          narration: 'Perpindahan garis diagonal ke lingkaran dan olah mimik wajah pantomim.',
          visualCue: 'Diagram titik penari di atas panggung.',
        },
      ],
      interactiveActivityPrompt:
        'Coba Laboratorium Pencampur Warna & Pola Lantai Tari untuk bereksperimen warna sekunder serta formasi panggung!',
      reflectionPrompts: [
        'Jenis seni mana yang paling kamu sukai: menggambar ragam hias, bermusik, menari, atau pantomim? Jelaskan alasannya!',
        'Sebutkan 2 contoh alat musik melodis dan 2 alat musik ritmis yang ada di sekolah atau rumah!',
      ],
      summaryPoints: [
        'Warna primer: merah, kuning, biru; warna sekunder: jingga, hijau, ungu.',
        'Ragam hias: Flora (tumbuhan), Fauna (hewan), Geometris (bangun pola), Figuratif (manusia).',
        'Tangga nada mayor (interval 1-1-½-1-1-1-½, ceria) vs minor (khidmat).',
        'Pola lantai garis lurus (vertikal, horizontal, diagonal) & lengkung (lingkaran).',
      ],
    },
  },
  {
    id: 'pai',
    name: 'Pendidikan Agama Islam dan Budi Pekerti',
    shortName: 'PAI',
    accentColor: 'emerald',
    badgeName: 'Teladan Mulia',
    teacherNote: 'Khusus siswa beragama Islam: Huruf Hijaiyah, Hukum Mim Sukun, Surah Al-Asr, Asmaulhusna, Doa & Tawakal, Puasa Wajib/Sunah, & Periode Madinah.',
    description: 'Huruf hijaiyah bersambung, Mim sukun, Surah Al-Asr, Asmaulhusna, doa & tawakal, puasa wajib/sunah, serta dakwah Madinah.',
    module: {
      id: 'mod-pai',
      title: 'Cinta Al-Qur’an, Akhlak Mulia & Keteladanan Nabi di Madinah',
      subtitle: 'Hukum Mim Sukun, Surah Al-‘Asr, Asmaulhusna, Puasa & Piagam Madinah',
      learningObjectives: [
        'Membaca dan menulis huruf hijaiyah bersambung serta membedakan 3 hukum bacaan Mim Sukun dan isi Surah Al-‘Asr.',
        'Memahami dan meneladani Asmaulhusna Al-Halim, Asy-Syakur, Al-Hakim, dan Al-Wadud.',
        'Mempraktikkan adab berdoa, perbedaan tawakal dan pasrah tanpa usaha, serta ketentuan puasa wajib dan sunah.',
        'Meneladani persaudaraan Muhajirin-Anshar, Piagam Madinah, dan sifat Siddiq, Amanah, Tabligh, Fatanah Nabi Muhammad saw.',
      ],
      apersepsi:
        'Sebagai pelajar muslim kelas V di SD Negeri 1 Pujiharjo, membaca Al-Qur’an dengan tartil, menghargai waktu seperti pesan Surah Al-‘Asr, rajin berdoa disertai usaha sungguh-sungguh, serta menjaga kejujuran dan persaudaraan menjadikan hidup penuh berkah.',
      pemantik: [
        'Apa perbedaan bacaan Ikhfa Syafawi, Idgham Mimi, dan Izhar Syafawi pada hukum Mim Sukun?',
        'Mengapa berdoa dan bertawakal kepada Allah harus selalu didahului ikhtiar maksimal?',
        'Bagaimana cara Rasulullah saw. membangun persaudaraan kaum Muhajirin dan Anshar di Madinah?',
      ],
      coreConcepts: [
        {
          heading: '1. Tajwid Mim Sukun & Surah Al-‘Asr',
          summary:
            'Mim sukun (مْ) memiliki 3 hukum bacaan: Ikhfa Syafawi (bertemu ب dibaca samar berdengung), Idgham Mimi/Mutamatsilain (bertemu م dibaca melebur berdengung), dan Izhar Syafawi (bertemu selain م dan ب dibaca jelas). Surah Al-‘Asr mengingatkan pentingnya waktu, iman, amal saleh, dan saling menasihati.',
          keyPoints: [
            'Al-‘Asr berarti masa/waktu; manusia merugi kecuali yang beriman, beramal saleh, dan saling menasihati dalam kebenaran dan kesabaran.',
            'Hijaiyah bersambung: huruf ا د ذ ر ز و tidak dapat disambung dengan huruf sesudahnya.',
          ],
          localContext:
            'Membaca tadarus Al-Qur’an dengan memperhatikan tajwid Mim Sukun bersama guru PAI.',
        },
        {
          heading: '2. Asmaulhusna, Adab Berdoa & Tawakal',
          summary:
            'Al-Halim (Maha Penyantun/Sabar menahan emosi), Asy-Syakur (Maha Mensyukuri), Al-Hakim (Maha Bijaksana), Al-Wadud (Maha Mengasihi). Tawakal artinya berserah diri kepada Allah setelah berikhtiar maksimal dan berdoa.',
          keyPoints: [
            'Bersyukur dilakukan dengan hati (qanaah/rida), lisan (Alhamdulillah), dan perbuatan (berbuat baik).',
            'Adab berdoa: menghadap kiblat, mengangkat tangan, merendahkan suara penuh harap.',
          ],
          localContext:
            'Menghadapi ulangan ASAS dengan belajar giat (ikhtiar), berdoa khusyuk, lalu bertawakal.',
        },
        {
          heading: '3. Puasa Wajib-Sunah & Masyarakat Madinah',
          summary:
            'Puasa secara bahasa berarti menahan diri. Syarat wajib puasa Ramadan: Islam, balig, berakal, mampu. Perkara yang membatalkan puasa antara lain makan/minum sengaja dan muntah disengaja. Di Madinah, Nabi saw. mempersaudarakan Muhajirin-Anshar, membangun Masjid Nabawi, dan menyusun Piagam Madinah.',
          keyPoints: [
            'Puasa sunah: Senin-Kamis, Arafah, Asyura, Syawal.',
            'Empat sifat wajib Nabi: Siddiq (jujur), Amanah (terpercaya), Tabligh (menyampaikan), Fatanah (cerdas).',
          ],
          localContext:
            'Menerapkan kejujuran saat ujian dan gotong royong bersih desa sebagai teladan masyarakat Madinah.',
        },
      ],
      audioScript:
        'Assalamu’alaikum siswa muslim kelas 5 SD Negeri 1 Pujiharjo! Mari ingat inti materi PAI ASAS kita: Pertama, 3 hukum Mim Sukun—Ikhfa Syafawi bertemu Ba, Idgham Mimi bertemu Mim, dan Izhar Syafawi bertemu huruf lainnya—serta kandungan Surah Al-‘Asr tentang menghargai waktu. Kedua, teladani Al-Halim yang sabar, Asy-Syakur yang bersyukur, Al-Hakim yang bijaksana, dan Al-Wadud yang penuh kasih. Ketiga, ikhtiar dulu baru berdoa dan tawakal, pahami syarat sah/batal puasa, serta teladani persaudaraan Madinah dan sifat Siddiq Amanah Tabligh Fatanah!',
      videoStoryboard: [
        {
          scene: 1,
          title: 'Peta Hukum Mim Sukun & Surah Al-‘Asr',
          narration: 'Membedakan huruf pertemuan Mim sukun dan pesan menjaga waktu dalam Surah Al-‘Asr.',
          visualCue: 'Tiga kotak hukum Mim Sukun beserta contoh ayat pendek.',
        },
        {
          scene: 2,
          title: 'Tangga Ikhtiar, Doa & Tawakal',
          narration: 'Usaha belajar maksimal yang dilengkapi doa dan berserah diri kepada Allah.',
          visualCue: 'Tangga bertahap Ikhtiar → Doa → Tawakal.',
        },
        {
          scene: 3,
          title: 'Piagam Madinah & Keteladanan Nabi',
          narration: 'Persaudaraan Muhajirin-Anshar dan kerukunan warga majemuk Madinah.',
          visualCue: 'Pilar persaudaraan, masjid, dan kesepakatan damai.',
        },
      ],
      interactiveActivityPrompt:
        'Gunakan Lab Tajwid Mim Sukun & Simulasi Ikhtiar-Tawakal di bawah untuk menguji pemahaman hukum bacaan!',
      reflectionPrompts: [
        'Bagaimana caramu meneladani sifat Al-Halim (penyabar) saat terjadi selisih paham dengan teman?',
        'Tuliskan contoh ikhtiar dan tawakal yang kamu praktikkan menjelang ASAS!',
      ],
      summaryPoints: [
        'Mim sukun + ب = Ikhfa Syafawi; + م = Idgham Mimi; + huruf lain = Izhar Syafawi.',
        'Al-Halim = Maha Penyantun, Asy-Syakur = Maha Mensyukuri, Al-Hakim = Maha Bijaksana, Al-Wadud = Maha Mengasihi.',
        'Tawakal wajib didahului usaha (ikhtiar) sungguh-sungguh, bukan pasrah tanpa usaha.',
        'Nabi mempersaudarakan Muhajirin-Anshar dan menyusun Piagam Madinah demi kerukunan.',
      ],
    },
  },
  {
    id: 'pak',
    name: 'Pendidikan Agama Kristen dan Budi Pekerti',
    shortName: 'PAK',
    accentColor: 'sky',
    badgeName: 'Terang Kasih',
    teacherNote: 'Khusus siswa beragama Kristen: Keluarga & Sekolah Tempat Belajar, Kisah Naaman, Kelahiran Yesus, Salib & Kebangkitan, dan Manusia Baru (Saulus).',
    description: 'Keluarga dan sekolah sebagai tempat belajar, pemeliharaan Allah pada Naaman, Natal, Paskah, dan hidup sebagai manusia baru.',
    module: {
      id: 'mod-pak',
      title: 'Pemeliharaan Allah, Karya Keselamatan & Hidup Baru',
      subtitle: 'Keluarga-Sekolah Beriman, Kisah Naaman, Natal-Paskah & Saulus',
      learningObjectives: [
        'Menjelaskan peran keluarga (Amsal 1:8, Ulangan 6:4-9) dan sekolah (Amsal 1:1-7) sebagai tempat belajar iman dan hikmat.',
        'Menceritakan kembali pemeliharaan Allah melalui kisah kesembuhan Naaman di Sungai Yordan.',
        'Memahami makna kelahiran Yesus sebagai Juruselamat (Lukas 2:1-20, Matius 1:18-25) serta kematian dan kebangkitan-Nya (Markus 14:43–16:8).',
        'Menunjukkan ciri kehidupan manusia baru berdasarkan kisah pertobatan Saulus dan pelayanan Ananias.',
      ],
      apersepsi:
        'Siswa Kristen kelas V belajar mengenal kasih Tuhan pertama kali dari doa dan teladan orang tua di rumah, bertumbuh dalam hikmat bersama guru di sekolah, serta merespons kasih Yesus dengan hidup jujur, ramah, dan mengampuni sebagai manusia baru.',
      pemantik: [
        'Mengapa Amsal 1:7 menyebut "Takut akan Tuhan adalah permulaan pengetahuan"?',
        'Siapa saja tokoh di sekitar Naaman yang dipakai Allah menjadi saluran kesembuhannya?',
        'Perubahan apa yang terjadi pada Saulus setelah berjumpa dengan Yesus di jalan ke Damsyik?',
      ],
      coreConcepts: [
        {
          heading: '1. Keluarga & Sekolah: Sekolah Iman dan Hikmat',
          summary:
            'Keluarga adalah tempat pertama dan utama anak belajar berdoa dan mengenal firman Tuhan (Ulangan 6:4-9; Amsal 1:8). Sekolah melengkapi siswa bertumbuh dalam pengetahuan, hikmat, dan karakter takut akan Tuhan (Amsal 1:1-7).',
          keyPoints: [
            'Menghormati orang tua, menaati nasihat baik, serta menghargai guru dan merawat fasilitas sekolah adalah wujud syukur.',
            'Takut akan Tuhan mendorong kita belajar jujur dan rendah hati menerima didikan.',
          ],
          localContext:
            'Siswa Kristen SDN 1 Pujiharjo memulai belajar dengan doa dan saling membantu dengan teman di sekolah.',
        },
        {
          heading: '2. Pemeliharaan Allah (Naaman) & Natal–Paskah',
          summary:
            'Allah memelihara Naaman dari penyakit kusta melalui pelayan kecil Israel, hamba-hambanya, Nabi Elisa, dan ketaatan membasuh diri 7 kali di Sungai Yordan. Puncak kasih Allah dinyatakan saat Yesus lahir menjadi Juruselamat (Imanuel), wafat di kayu salib, dan bangkit mengalahkan maut (kubur kosong).',
          keyPoints: [
            'Para gembala dan orang Majus merespons kelahiran Yesus dengan sukacita, ketaatan, dan penyembahan.',
            'Kebangkitan Yesus (Markus 16:1-8) memberi pengharapan dan sukacita untuk hidup mengasihi.',
          ],
          localContext:
            'Mensyukuri pemeliharaan Tuhan dengan peduli dan berbagi kasih bersama teman saat suka maupun sulit.',
        },
        {
          heading: '3. Menjadi Manusia Baru (Kisah Saulus & Ananias)',
          summary:
            'Manusia baru berarti bertobat dan berubah oleh kuasa kasih Allah, seperti Saulus yang dulu menganiaya jemaat lalu berubah di jalan Damsyik dan dibimbing Ananias menjadi rasul pemberita kasih Kristus.',
          keyPoints: [
            'Ciri manusia baru: meninggalkan kebencian, mengampuni, berkata jujur, sopan, dan ramah di rumah maupun sekolah.',
          ],
          localContext:
            'Berani meminta maaf, berkata jujur saat berbuat salah, dan rukun bersama semua teman di kelas V.',
        },
      ],
      audioScript:
        'Shalom anak hebat kelas 5 SD Negeri 1 Pujiharjo! Dalam Pendidikan Agama Kristen, ingatlah bahwa keluarga adalah tempat pertama kita mengenal firman Tuhan dan sekolah tempat kita menimba pengetahuan serta hikmat. Tuhan memelihara hidup kita seperti Ia menyembuhkan Naaman di Sungai Yordan melalui orang-orang sederhana di sekitarnya. Melalui kelahiran, salib, dan kebangkitan Yesus, kita diselamatkan dan dipanggil hidup sebagai manusia baru seperti pertobatan Saulus!',
      videoStoryboard: [
        {
          scene: 1,
          title: 'Keluarga & Sekolah sebagai Tempat Belajar',
          narration: 'Amsal 1:7-8 dan Ulangan 6 tentang doa keluarga serta semangat belajar di sekolah.',
          visualCue: 'Keluarga berdoa bersama dan siswa belajar tertib di kelas.',
        },
        {
          scene: 2,
          title: 'Ketaatan Naaman & Kasih Natal–Paskah',
          narration: 'Naaman membasuh diri tujuh kali dan kabar sukacita Juruselamat yang bangkit.',
          visualCue: 'Sungai Yordan dan kubur kosong pagi Paskah.',
        },
        {
          scene: 3,
          title: 'Pertobatan Saulus Menuju Damsyik',
          narration: 'Dari penganiaya menjadi pemberita kasih dengan pertolongan Ananias.',
          visualCue: 'Perbandingan sikap manusia lama dan manusia baru.',
        },
      ],
      interactiveActivityPrompt:
        'Gunakan Lab Refleksi Iman PAK untuk menyusun linimasa kisah Naaman, Paskah, serta memilah ciri Manusia Baru!',
      reflectionPrompts: [
        'Bagaimana cara kamu menunjukkan rasa syukur atas keluarga dan kesempatan bersekolah di SDN 1 Pujiharjo?',
        'Sikap manusia baru apa yang ingin kamu tingkatkan minggu ini di kelas?',
      ],
      summaryPoints: [
        'Amsal 1:8 & Ulangan 6:4-9: keluarga tempat pertama belajar firman; Amsal 1:1-7: takut akan Tuhan permulaan pengetahuan.',
        'Naaman sembuh setelah taat membasuh diri 7x di Sungai Yordan sesuai pesan Nabi Elisa.',
        'Yesus lahir (Juruselamat/Imanuel), wafat di salib, dan bangkit mengalahkan maut (kubur kosong).',
        'Saulus bertobat menuju Damsyik, didoakan Ananias, dan hidup menjadi manusia baru penuh kasih.',
      ],
    },
  },
];

export const SUBJECT_MAP = Object.fromEntries(
  SUBJECTS.map((s) => [s.id, s])
) as Record<SubjectMeta['id'], SubjectMeta>;

export const SUBJECT_CURRICULUM_DEFAULTS: Record<SubjectId, SubjectCurriculum> = {
  'bahasa-indonesia': {
    subject_id: 'bahasa-indonesia',
    cp: 'Peserta didik mampu membaca, memahami teks deskripsi/narasi/infografik, serta menulis gagasan menggunakan kaidah ejaan, majas, dan kata berimbuhan me- dengan tepat.',
    tp: [
      'Mengidentifikasi ciri fisik, sifat tokoh, sinonim, dan antonim dalam teks deskripsi.',
      'Menyusun puisi akrostik dan menafsirkan makna majas metafora.',
      'Menerapkan kaidah peluluhan imbuhan me- (K-T-S-P) dan menganalisis infografik.',
    ],
    atp: [
      'Minggu 1–3: Aku yang Unik (Teks Deskripsi, Sinonim, Antonim, Puisi Akrostik)',
      'Minggu 4–6: Buku Jendela Dunia (Majas Metafora, Denotatif-Konotatif, Kalimat Langsung)',
      'Minggu 7–10: Ekspresi Diri Melalui Hobi (Imbuhan me-, Teks Prosedur, Infografik)',
    ],
    modul_ajar: 'Modul Ajar Fase C Bab 1–3 Bahasa Indonesia Kelas V SDN 1 Pujiharjo (Integrasi Literasi Baca-Tulis & Infografik Lokal Tirtoyudo).',
    buku_siswa: 'Bahasa Indonesia: Bergerak Bersama untuk SD Kelas V (Kemendikdasmen)',
    buku_guru: 'Buku Panduan Guru Bahasa Indonesia Kelas V (Kemendikdasmen)',
    kktp: 'Tuntas apabila peserta didik mencapai skor minimal 75 dan mampu menulis 1 puisi akrostik serta 5 kalimat berimbuhan me- yang tepat.',
    teacher_name: 'Wali Kelas V SDN 1 Pujiharjo',
    is_religion_specific: false,
    religion_target: null,
    schedule_summary: 'Senin & Rabu (07.30–09.15 WIB)',
    updated_at: '2026-11-29T08:00:00.000Z',
  },
  matematika: {
    subject_id: 'matematika',
    cp: 'Peserta didik memahami bilangan cacah sampai 100.000, kelipatan dan faktor (KPK/FPB), operasi pecahan, serta keliling dan luas bangun datar.',
    tp: [
      'Membaca, menguraikan, membandingkan, dan mengurutkan bilangan cacah s.d. 100.000.',
      'Menentukan bilangan prima, KPK, dan FPB untuk soal kontekstual.',
      'Menyelesaikan penjumlahan/pengurangan pecahan serta menghitung keliling & luas bangun datar gabungan.',
    ],
    atp: [
      'Unit 1: Bilangan Cacah s.d. 100.000 & Nilai Tempat',
      'Unit 2: Faktor Prima, KPK & FPB dalam Kehidupan Sehari-hari',
      'Unit 3: Perbandingan & Operasi Pecahan',
      'Unit 4: Keliling & Luas Segitiga, Segiempat, Jajargenjang, Trapesium & Bangun Gabungan',
    ],
    modul_ajar: 'Modul Ajar Matematika Fase C Kelas V Berbasis Eksplorasi Kontekstual Pertanian & Koperasi Sekolah.',
    buku_siswa: 'Matematika untuk SD/MI Kelas V (Kemendikdasmen)',
    buku_guru: 'Buku Panduan Guru Matematika Kelas V (Kemendikdasmen)',
    kktp: 'Tuntas apabila siswa meraih skor >= 75 dan mampu menyelesaikan minimal 4 dari 5 soal pemecahan masalah KPK/FPB dan luas bangun datar.',
    teacher_name: 'Wali Kelas V SDN 1 Pujiharjo',
    is_religion_specific: false,
    religion_target: null,
    schedule_summary: 'Selasa & Kamis (07.30–09.15 WIB)',
    updated_at: '2026-11-29T08:00:00.000Z',
  },
  ipas: {
    subject_id: 'ipas',
    cp: 'Peserta didik memahami letak geografis Indonesia sebagai negara maritim dan agraris, kegiatan ekonomi daerah, interaksi ekosistem, serta siklus air.',
    tp: [
      'Menjelaskan posisi strategis Indonesia di antara 2 benua dan 2 samudra.',
      'Menganalisis produksi, distribusi, konsumsi dan solusi masalah ekonomi daerah.',
      'Menjelaskan rantai makanan, simbiosis, dan tahapan siklus air beserta pelestarian air bersih.',
    ],
    atp: [
      'Bab 1: Indonesiaku Kaya Raya (Posisi Geografis Maritim & Agraris)',
      'Bab 2: Harmoni dalam Ekosistem (Biotik, Abiotik, Rantai Makanan, Simbiosis)',
      'Bab 3: Ekonomi Daerahku & Bumi Berubah (Kegiatan Ekonomi & Siklus Air)',
    ],
    modul_ajar: 'Modul Ajar IPAS Kelas V Kontekstual Pesisir Selatan Malang & Perkebunan Tirtoyudo.',
    buku_siswa: 'Ilmu Pengetahuan Alam dan Sosial untuk SD Kelas V (Kemendikdasmen)',
    buku_guru: 'Buku Panduan Guru IPAS Kelas V (Kemendikdasmen)',
    kktp: 'Tuntas dengan skor evaluasi >= 75 serta mampu menyusun bagan rantai makanan dan 4 tahapan siklus air secara berurutan.',
    teacher_name: 'Wali Kelas V SDN 1 Pujiharjo',
    is_religion_specific: false,
    religion_target: null,
    schedule_summary: 'Senin & Jumat (09.30–11.00 WIB)',
    updated_at: '2026-11-29T08:00:00.000Z',
  },
  'bahasa-inggris': {
    subject_id: 'bahasa-inggris',
    cp: 'Peserta didik memahami kosakata dan ungkapan sederhana Bahasa Inggris terkait berbelanja buah/sayur, membantu di dapur, resep, dan arah jalan.',
    tp: [
      'Menggunakan quantifiers (two kilos of mangoes, a bunch of spinach) dalam dialog belanja.',
      'Memahami langkah resep (First, Next, Then, Finally) dan aktivitas dapur.',
      'Memberikan dan mengikuti petunjuk arah sederhana (turn right, turn left, go straight).',
    ],
    atp: [
      'Unit 1: Two Kilos of Mangoes & A Bunch of Spinach',
      'Unit 2: Helping in the Kitchen & A Special Recipe',
      'Unit 3: Turn Right! & My Neighborhood',
    ],
    modul_ajar: 'Modul Ajar Bahasa Inggris Kelas V Berbasis Roleplay Pasar Desa & Denah Lingkungan.',
    buku_siswa: 'English for Nusantara Kids / My Next Words Grade 5 (Kemendikdasmen)',
    buku_guru: 'Teacher Guide Book Grade 5 English (Kemendikdasmen)',
    kktp: 'Tuntas apabila siswa meraih skor >= 75 dan mampu mempraktikkan minimal 3 ungkapan arah dan takaran makanan.',
    teacher_name: 'Guru Bahasa Inggris Kelas V',
    is_religion_specific: false,
    religion_target: null,
    schedule_summary: 'Rabu (09.30–11.00 WIB)',
    updated_at: '2026-11-29T08:00:00.000Z',
  },
  'pendidikan-pancasila': {
    subject_id: 'pendidikan-pancasila',
    cp: 'Peserta didik memahami kronologi kelahiran Pancasila, meneladani sikap perumus bangsa, menghubungkan antarsila, serta mempraktikkan norma, hak-kewajiban, dan musyawarah.',
    tp: [
      'Menguraikan kronologi sidang BPUPKI, Panitia Sembilan, hingga pengesahan 18 Agustus 1945.',
      'Menganalisis keterkaitan nilai antarsila Pancasila dan penerapannya sebagai dasar negara & pandangan hidup.',
      'Mempraktikkan norma, keseimbangan hak-kewajiban, dan musyawarah mufakat.',
    ],
    atp: [
      'Bab 1: Pancasila dalam Kehidupanku (Kronologi 1945, Teladan Pendiri Bangsa, Keterkaitan Sila)',
      'Bab 2: Norma dalam Kehidupanku (4 Jenis Norma, Hak & Kewajiban, Praktik Musyawarah)',
    ],
    modul_ajar: 'Modul Ajar Pendidikan Pancasila Kelas V Berbasis Simulasi Musyawarah & Studi Kasus Warga Tirtoyudo.',
    buku_siswa: 'Pendidikan Pancasila untuk SD/MI Kelas V (Kemendikdasmen)',
    buku_guru: 'Buku Panduan Guru Pendidikan Pancasila SD/MI Kelas V (Kemendikdasmen)',
    kktp: 'Tuntas apabila siswa mencapai skor >= 75 dan menunjukkan partisipasi santun dalam praktik musyawarah kelas.',
    teacher_name: 'Wali Kelas V SDN 1 Pujiharjo',
    is_religion_specific: false,
    religion_target: null,
    schedule_summary: 'Selasa (09.30–11.00 WIB)',
    updated_at: '2026-11-29T08:00:00.000Z',
  },
  'seni-budaya': {
    subject_id: 'seni-budaya',
    cp: 'Peserta didik mengenal unsur dan prinsip seni rupa serta ragam hias Nusantara, tangga nada musik dan alat musik, pola lantai tari daerah, dan seni pantomim.',
    tp: [
      'Mengklasifikasikan unsur seni rupa, warna primer/sekunder, dan motif ragam hias Nusantara.',
      'Membedakan tangga nada diatonis mayor-minor serta alat musik melodis dan ritmis.',
      'Mempraktikkan variasi pola lantai tari dan ekspresi dasar pantomim.',
    ],
    atp: [
      'Unit 1: Seni Rupa — Unsur, Warna, Ragam Hias & Kerajinan 3R/Bahan Alam',
      'Unit 2: Seni Musik — Tangga Nada Mayor/Minor, Tempo & Alat Musik Ansambel',
      'Unit 3: Seni Tari & Teater — Pola Lantai, Wiraga-Wirama-Wirasa & Pantomim',
    ],
    modul_ajar: 'Modul Ajar Seni Budaya Kelas V Integrasi Anyaman Bambu Tirtoyudo, Tari Remo & Lagu Daerah Jawa Timur.',
    buku_siswa: 'Seni Rupa, Seni Musik, Seni Tari & Teater SD Kelas V (Kemendikdasmen)',
    buku_guru: 'Buku Panduan Guru Seni Budaya SD Kelas V (Kemendikdasmen)',
    kktp: 'Tuntas dengan skor >= 75 serta menghasilkan 1 karya ragam hias/kolase atau penampilan gerak tari & musik kelompok.',
    teacher_name: 'Wali Kelas V SDN 1 Pujiharjo',
    is_religion_specific: false,
    religion_target: null,
    schedule_summary: 'Jumat (07.30–09.00 WIB)',
    updated_at: '2026-11-29T08:00:00.000Z',
  },
  pjok: {
    subject_id: 'pjok',
    cp: 'Peserta didik mempraktikkan variasi gerak dasar lokomotor-manipulatif, keselamatan aktivitas air, kesadaran ruang-usaha-hubungan, dan permainan adil inklusif.',
    tp: [
      'Melakukan teknik dasar menendang, menghentikan bola, melempar, dan keselamatan kolam renang.',
      'Menerapkan kesadaran ruang, pengaturan tenaga (usaha), dan kerja sama tim.',
      'Memodifikasi aturan permainan agar adil (fair play) dan inklusif bagi seluruh siswa.',
    ],
    atp: [
      'Bab 1: Variasi Gerak Dasar Bola & Aktivitas Atletik',
      'Bab 2: Keselamatan Aktivitas di Air',
      'Bab 3: Strategi Ruang-Usaha-Hubungan & Permainan Inklusif',
    ],
    modul_ajar: 'Modul Ajar PJOK Kelas V Lapangan Sekolah SDN 1 Pujiharjo.',
    buku_siswa: 'Pendidikan Jasmani, Olahraga, dan Kesehatan SD Kelas V (Kemendikdasmen)',
    buku_guru: 'Buku Panduan Guru PJOK Kelas V (Kemendikdasmen)',
    kktp: 'Tuntas dengan skor teori >= 75 serta praktik gerak sportif dan aman bersama kelompok.',
    teacher_name: 'Guru PJOK SDN 1 Pujiharjo',
    is_religion_specific: false,
    religion_target: null,
    schedule_summary: 'Sabtu (07.30–09.00 WIB)',
    updated_at: '2026-11-29T08:00:00.000Z',
  },
  pai: {
    subject_id: 'pai',
    cp: 'Peserta didik membaca/menulis hijaiyah bersambung, memahami Mim Sukun dan Surah Al-Asr, meneladani Asmaulhusna, berdoa-tawakal, memahami puasa wajib/sunah, dan kisah Nabi di Madinah.',
    tp: [
      'Mengidentifikasi huruf hijaiyah bersambung, hukum Mim Sukun, dan kandungan Surah Al-‘Asr.',
      'Meneladani Asmaulhusna Al-Halim, Asy-Syakur, Al-Hakim, Al-Wadud serta adab doa & tawakal.',
      'Menjelaskan syarat sah-wajib-batal puasa dan strategi Nabi membangun masyarakat Madinah.',
    ],
    atp: [
      'Bab 1: Menyayangi Anak Yatim & Cinta Al-Qur’an (Hijaiyah, Mim Sukun, Al-‘Asr)',
      'Bab 2: Lebih Dekat dengan Asmaulhusna, Doa & Tawakal',
      'Bab 3–5: Puasa Wajib-Sunah & Persaudaraan Madinah + Piagam Madinah',
    ],
    modul_ajar: 'Modul Ajar PAI & Budi Pekerti Kelas V (Khusus Peserta Didik Beragama Islam — 12 Siswa Resmi Kelas V).',
    buku_siswa: 'Pendidikan Agama Islam dan Budi Pekerti untuk SD Kelas V (Kemendikdasmen)',
    buku_guru: 'Buku Panduan Guru PAI dan Budi Pekerti SD Kelas V (Kemendikdasmen)',
    kktp: 'Tuntas apabila siswa mencapai skor >= 75 dan mempraktikkan tajwid Mim Sukun serta perilaku jujur-sabar sehari-hari.',
    teacher_name: 'Guru PAI SDN 1 Pujiharjo',
    is_religion_specific: true,
    religion_target: 'Islam',
    schedule_summary: 'Kamis (09.30–11.15 WIB — Kelas Islam)',
    updated_at: '2026-11-29T08:00:00.000Z',
  },
  pak: {
    subject_id: 'pak',
    cp: 'Peserta didik memahami pemeliharaan Allah melalui keluarga dan sekolah, kisah Naaman, makna kelahiran-kematian-kebangkitan Yesus, dan hidup sebagai manusia baru.',
    tp: [
      'Menjelaskan peran keluarga (Amsal 1:8, Ul 6:4-9) dan sekolah (Amsal 1:1-7) dalam pertumbuhan iman.',
      'Menceritakan pemeliharaan Allah atas Naaman serta karya keselamatan Natal dan Paskah.',
      'Menunjukkan perilaku manusia baru berdasarkan pertobatan Saulus dan pelayanan Ananias.',
    ],
    atp: [
      'Pelajaran 1–2: Keluarga & Sekolah sebagai Tempat Pertama Belajar Firman dan Hikmat',
      'Pelajaran 3: Allah Memelihara Hidupku (Kisah Naaman di Sungai Yordan)',
      'Pelajaran 4–6: Yesus Lahir Bagiku, Salib-Kebangkitan (Mrk 14–16), & Manusia Baru (Saulus)',
    ],
    modul_ajar: 'Modul Ajar PAK & Budi Pekerti Kelas V (Khusus Peserta Didik Beragama Kristen — 13 Siswa Resmi Kelas V).',
    buku_siswa: 'Pendidikan Agama Kristen dan Budi Pekerti untuk SD Kelas V (Kemendikdasmen)',
    buku_guru: 'Buku Panduan Guru PAK dan Budi Pekerti SD Kelas V (Kemendikdasmen)',
    kktp: 'Tuntas apabila siswa mencapai skor >= 75 dan menunjukkan sikap ramah, jujur, serta mengampuni di sekolah dan rumah.',
    teacher_name: 'Guru PAK SDN 1 Pujiharjo',
    is_religion_specific: true,
    religion_target: 'Kristen',
    schedule_summary: 'Kamis (09.30–11.15 WIB — Kelas Kristen)',
    updated_at: '2026-11-29T08:00:00.000Z',
  },
  'bahasa-jawa': {
    subject_id: 'bahasa-jawa',
    cp: 'Peserta didik memahami unsur intrinsik crita rakyat Jawa, paugeran tembang macapat (Pucung, Gambuh, Kinanthi), basa rinengga, lan teks eksposisi Jawa.',
    tp: [
      'Mengidentifikasi paraga, latar, alur, lan amanat crita rakyat Jawa.',
      'Menghitung guru gatra, guru wilangan, lan guru lagu tembang Pucung, Gambuh, Kinanthi.',
      'Membedakan paribasan, bebasan, saloka, sarta struktur teks eksposisi.',
    ],
    atp: [
      'Wulangan 1: Crita Rakyat & Budi Pekerti Luhur',
      'Wulangan 2: Tembang Macapat (Pucung, Gambuh, Kinanthi)',
      'Wulangan 3–4: Basa Rinengga & Teks Eksposisi Jawa',
    ],
    modul_ajar: 'Modul Ajar Mulok Bahasa Jawa Kelas V Jawa Timur / Kabupaten Malang.',
    buku_siswa: 'Tantri Basa Kelas V SD/MI Provinsi Jawa Timur',
    buku_guru: 'Buku Panduan Guru Muatan Lokal Bahasa Jawa Kelas V',
    kktp: 'Tuntas apabila siswa meraih skor >= 75 lan bisa nganalisis paugeran sapada tembang Pucung.',
    teacher_name: 'Wali Kelas V SDN 1 Pujiharjo',
    is_religion_specific: false,
    religion_target: null,
    schedule_summary: 'Rabu (11.00–12.15 WIB)',
    updated_at: '2026-11-29T08:00:00.000Z',
  },
  kka: {
    subject_id: 'kka',
    cp: 'Peserta didik menerapkan berpikir komputasional, menyusun algoritma sederhana, memahami perangkat keras/lunak, keamanan data pribadi, dan etika AI.',
    tp: [
      'Menerapkan dekomposisi, pola, abstraksi, dan algoritma pada masalah sehari-hari.',
      'Membedakan perangkat keras input-proses-output dan perangkat lunak.',
      'Menjaga keamanan data pribadi daring dan memanfaatkan AI secara jujur serta etis.',
    ],
    atp: [
      'Modul 1: Berpikir Komputasional & Algoritma Panah/Grid',
      'Modul 2: Sistem Komputer (Input, Proses, Output) & Software',
      'Modul 3: Keamanan Informasi Pribadi & Etika Kecerdasan Artifisial',
    ],
    modul_ajar: 'Modul Ajar Koding & Kecerdasan Artifisial (KKA) Fase C Kelas V.',
    buku_siswa: 'Panduan Koding dan Kecerdasan Artifisial SD Fase C',
    buku_guru: 'Panduan Guru KKA Fase C SD',
    kktp: 'Tuntas apabila siswa meraih skor >= 75 dan mampu menyelesaikan simulasi algoritma grid tanpa menabrak rintangan.',
    teacher_name: 'Wali Kelas V SDN 1 Pujiharjo',
    is_religion_specific: false,
    religion_target: null,
    schedule_summary: 'Sabtu (09.30–10.45 WIB)',
    updated_at: '2026-11-29T08:00:00.000Z',
  },
};

export const SUBJECT_ORDER_LIST: SubjectId[] = SUBJECTS.map((s) => s.id);

