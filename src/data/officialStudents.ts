import { AvatarId, GenderCode, StudentProgress, SubjectId, VerificationStatus } from '../types/mpi';

export interface OfficialStudentSeed {
  student_id: string;
  school_id: string;
  class_id: string;
  student_number: number;
  nis: string | null;
  nisn: string | null;
  full_name: string;
  gender: GenderCode;
  birth_place: string | null;
  birth_date: string | null;
  religion: string | null;
  nik: string | null;
  address: string | null;
  parent_id: string | null;
  profile_photo: string | null;
  enrollment_status: 'ACTIVE';
  academic_year: string;
  verification_status: VerificationStatus;
  missing_fields: string[];
  data_source: string;
  data_version: number;
  avatar_id: AvatarId;
}

export const SCHOOL_SEED = {
  school_id: 'sch-sdn1-pujiharjo',
  name: 'SD Negeri 1 Pujiharjo',
  npsn: '20518456',
  district: 'Tirtoyudo',
  regency: 'Kabupaten Malang',
  province: 'Jawa Timur',
};

export const CLASS_V_SEED = {
  class_id: 'cls-5-2026',
  school_id: SCHOOL_SEED.school_id,
  school_name: SCHOOL_SEED.name,
  grade: 'V',
  class_name: 'Kelas V',
  academic_year: '2026/2027',
  homeroom_teacher: 'Angga Pratama, S.Pd.',
};

export function createEmptyStudentProgress(): StudentProgress {
  return {
    completedModuleSteps: {
      'pendidikan-pancasila': [],
      'bahasa-indonesia': [],
      matematika: [],
      ipas: [],
      'bahasa-inggris': [],
      'seni-budaya': [],
      pjok: [],
      pai: [],
      pak: [],
      'bahasa-jawa': [],
      kka: [],
    },
    completedSubjects: [],
    completedGames: [],
    practiceCounts: {
      'pendidikan-pancasila': 0,
      'bahasa-indonesia': 0,
      matematika: 0,
      ipas: 0,
      'bahasa-inggris': 0,
      'seni-budaya': 0,
      pjok: 0,
      pai: 0,
      pak: 0,
      'bahasa-jawa': 0,
      kka: 0,
    },
    reflections: {
      'pendidikan-pancasila': '',
      'bahasa-indonesia': '',
      matematika: '',
      ipas: '',
      'bahasa-inggris': '',
      'seni-budaya': '',
      pjok: '',
      pai: '',
      pak: '',
      'bahasa-jawa': '',
      kka: '',
    },
    xp: 0,
    streakDays: 1,
    lastActiveDate: '2026-11-29',
    unlockedBadges: [],
  };
}

export function getDefaultSubjectEnrollment(
  religion: string | null | undefined,
  subjectId: SubjectId
): boolean {
  const norm = (religion || '').trim().toLowerCase();
  if (subjectId === 'pai') return norm === 'islam';
  if (subjectId === 'pak') return norm === 'kristen' || norm === 'protestan';
  return true;
}

interface RawPdfStudentRow {
  no: number;
  full_name: string;
  nis: string | null;
  gender: GenderCode;
  nisn: string;
  birth_place: string;
  birth_date: string;
  nik: string;
  religion: string;
}

// Exact data extracted verbatim from DAFTAR_SISWA_KELAS_5_OK_ac0f5deb.pdf (Pages 1 & 2)
const RAW_PDF_STUDENTS: RawPdfStudentRow[] = [
  { no: 1, full_name: 'ABRAHAM GALIARTA GEOFANI', nis: '4401', gender: 'L', nisn: '3158184723', birth_place: 'MALANG', birth_date: '2015-02-14', nik: '3507301402150001', religion: 'Kristen' },
  { no: 2, full_name: 'ACHMAD ADZAM RAZENDRA', nis: '4402', gender: 'L', nisn: '3169315026', birth_place: 'MALANG', birth_date: '2016-03-22', nik: '3507302203160005', religion: 'Kristen' },
  { no: 3, full_name: 'AFIKA RIZKY AULIA', nis: '4403', gender: 'P', nisn: '3157384196', birth_place: 'malang', birth_date: '2015-01-20', nik: '3507306001150002', religion: 'Islam' },
  { no: 4, full_name: 'AHMAD MAULANA ARIF', nis: '4404', gender: 'L', nisn: '3167948241', birth_place: 'MALANG', birth_date: '2016-02-24', nik: '3507302402160001', religion: 'Islam' },
  { no: 5, full_name: 'AIRINDY HABILDA BELINA', nis: '4405', gender: 'P', nisn: '0153796758', birth_place: 'malang', birth_date: '2015-06-04', nik: '3507304406150001', religion: 'Kristen' },
  { no: 6, full_name: 'ALCIKO GIBRAN FERNANDES', nis: '4406', gender: 'L', nisn: '0154627555', birth_place: 'MALANG', birth_date: '2015-07-24', nik: '3507302407150002', religion: 'Kristen' },
  { no: 7, full_name: 'ALDO BHARITO PUTRA', nis: null, gender: 'L', nisn: '3153098241', birth_place: 'MALANG', birth_date: '2015-04-05', nik: '3507050504150001', religion: 'Islam' },
  { no: 8, full_name: 'ANGGIN JOVINA', nis: '4407', gender: 'P', nisn: '0157097488', birth_place: 'MALANG', birth_date: '2015-11-27', nik: '3507306711150001', religion: 'Kristen' },
  { no: 9, full_name: 'ARYA ARDI PRIMADANI', nis: '4408', gender: 'L', nisn: '0158484390', birth_place: 'malang', birth_date: '2015-04-20', nik: '3507302004150001', religion: 'Kristen' },
  { no: 10, full_name: 'ASILLA DEWI SAPUTRI', nis: '4409', gender: 'P', nisn: '0155913059', birth_place: 'MALANG', birth_date: '2015-09-22', nik: '3507306209150001', religion: 'Islam' },
  { no: 11, full_name: 'AURIN DEBILIA PUTRI', nis: '4410', gender: 'P', nisn: '3155913892', birth_place: 'malang', birth_date: '2015-12-03', nik: '3507304312150001', religion: 'Kristen' },
  { no: 12, full_name: 'CICCIO KINOS SETIAWAN', nis: '4411', gender: 'L', nisn: '3158917867', birth_place: 'malang', birth_date: '2015-11-01', nik: '3507300111150001', religion: 'Islam' },
  { no: 13, full_name: 'CITRA AULIA ZAHRA', nis: '4412', gender: 'P', nisn: '3150441739', birth_place: 'PROBOLINGGO', birth_date: '2016-03-17', nik: '3513115703160001', religion: 'Kristen' },
  { no: 14, full_name: 'DERA AYU AZHARA', nis: '4413', gender: 'P', nisn: '3154275172', birth_place: 'MALANG', birth_date: '2015-06-02', nik: '3507304206150001', religion: 'Islam' },
  { no: 15, full_name: 'ELKI YOANDA SAPUTRA', nis: '4414', gender: 'L', nisn: '3155957280', birth_place: 'MALANG', birth_date: '2015-10-12', nik: '3507301210150001', religion: 'Kristen' },
  { no: 16, full_name: 'ENJU TIARA ANGELINA', nis: '4415', gender: 'P', nisn: '0167701548', birth_place: 'MALANG', birth_date: '2016-02-18', nik: '3507305802160001', religion: 'Kristen' },
  { no: 17, full_name: 'FITRIA NUR JANAH', nis: '4417', gender: 'P', nisn: '3151457862', birth_place: 'MALANG', birth_date: '2015-07-17', nik: '3507305707150001', religion: 'Islam' },
  { no: 18, full_name: 'GISKA ANINDITA KHAIRINNISWA', nis: '4429', gender: 'P', nisn: '0157800048', birth_place: 'MALANG', birth_date: '2015-08-25', nik: '3507056508150003', religion: 'Islam' },
  { no: 19, full_name: 'IMAM GHOZALI TIMUR', nis: '4418', gender: 'L', nisn: '3163695829', birth_place: 'MALANG', birth_date: '2016-02-08', nik: '3507060802160001', religion: 'Islam' },
  { no: 20, full_name: 'IQNI CELCIA FITRI', nis: '4419', gender: 'P', nisn: '3166232210', birth_place: 'malang', birth_date: '2016-07-05', nik: '3507304507160002', religion: 'Islam' },
  { no: 21, full_name: 'JEO RENDI IRWANSYAH', nis: '4428', gender: 'L', nisn: '3154984785', birth_place: 'MALANG', birth_date: '2015-03-21', nik: '3507302103150002', religion: 'Islam' },
  { no: 22, full_name: 'JEREMY VALEN CHRISTIAN', nis: '4421', gender: 'L', nisn: '0158889826', birth_place: 'MALANG', birth_date: '2015-03-03', nik: '3507300303150002', religion: 'Kristen' },
  { no: 23, full_name: 'JESILLA AYU DIYA', nis: '4422', gender: 'P', nisn: '3156292884', birth_place: 'MALANG', birth_date: '2015-05-24', nik: '3507306405150002', religion: 'Kristen' },
  { no: 24, full_name: 'LAUNA RAISYA WILDA', nis: '4423', gender: 'P', nisn: '3155926981', birth_place: 'MALANG', birth_date: '2015-06-23', nik: '3507306306150001', religion: 'Islam' },
  { no: 25, full_name: 'ZIEL CATALA DESCAREGA', nis: '4425', gender: 'P', nisn: '3157480851', birth_place: 'MALANG', birth_date: '2015-05-24', nik: '3507306405150001', religion: 'Kristen' },
];

export const OFFICIAL_CLASS_5_STUDENTS: OfficialStudentSeed[] = RAW_PDF_STUDENTS.map((row) => {
  const missing: string[] = [];
  if (!row.nis) missing.push('NIS');
  if (!row.nisn) missing.push('NISN');
  if (!row.birth_place) missing.push('Tempat Lahir');
  if (!row.birth_date) missing.push('Tanggal Lahir');
  if (!row.religion) missing.push('Agama');

  const avatar: AvatarId =
    row.gender === 'L'
      ? row.no % 2 === 1
        ? 'bima'
        : 'dimas'
      : row.religion === 'Islam'
        ? 'nadia'
        : 'sari';

  return {
    student_id: `stu-k5-${String(row.no).padStart(2, '0')}`,
    school_id: SCHOOL_SEED.school_id,
    class_id: CLASS_V_SEED.class_id,
    student_number: row.no,
    nis: row.nis,
    nisn: row.nisn,
    full_name: row.full_name,
    gender: row.gender,
    birth_place: row.birth_place,
    birth_date: row.birth_date,
    religion: row.religion,
    nik: row.nik,
    address: null, // Not in PDF -> strictly NULL
    parent_id: null, // Linked via Parent Hub verification
    profile_photo: null, // Not in PDF -> strictly NULL
    enrollment_status: 'ACTIVE',
    academic_year: CLASS_V_SEED.academic_year,
    verification_status: missing.length > 0 ? 'NEEDS_VERIFICATION' : 'VERIFIED',
    missing_fields: missing,
    data_source: 'DAFTAR_SISWA_KELAS_5_OK.pdf',
    data_version: 1,
    avatar_id: avatar,
  };
});
