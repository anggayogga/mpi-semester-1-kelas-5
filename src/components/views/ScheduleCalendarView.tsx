import React, { useEffect, useMemo, useState } from 'react';
import {
  AuthSession,
  CalendarEvent,
  EvaluationAttempt,
  ScheduleSlot,
  StudentRecord,
  SubjectId,
} from '../../types/mpi';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import { buildClassGradebook, generateGradebookCsv } from '../../utils/scoring';
import {
  deleteCalendarEventApi,
  deleteScheduleSlotApi,
  fetchCalendarEventsApi,
  fetchSchedulesApi,
  upsertCalendarEventApi,
  upsertScheduleSlotApi,
} from '../../services/api';
import { TeacherAuthGate } from './TeacherAuthGate';
import { Calendar, Clock, Download, FileSpreadsheet, Plus, Printer, Trash2, X } from 'lucide-react';

interface ScheduleCalendarViewProps {
  students: StudentRecord[];
  attempts: EvaluationAttempt[];
  session: AuthSession | null;
  onAuthenticated: (session: AuthSession) => void;
}

const DAYS: ScheduleSlot['day_of_week'][] = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export const ScheduleCalendarView: React.FC<ScheduleCalendarViewProps> = ({
  students,
  attempts,
  session,
  onAuthenticated,
}) => {
  const [schedules, setSchedules] = useState<ScheduleSlot[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [notice, setNotice] = useState('');

  // Add Schedule Slot
  const [slotDay, setSlotDay] = useState<ScheduleSlot['day_of_week']>('Senin');
  const [slotStart, setSlotStart] = useState('07:30');
  const [slotEnd, setSlotEnd] = useState('08:40');
  const [slotSubject, setSlotSubject] = useState<SubjectId | ''>('matematika');
  const [slotActivity, setSlotActivity] = useState('Pembelajaran Inti Kelas V');

  // Add Calendar Event
  const [evDate, setEvDate] = useState('2026-12-14');
  const [evTitle, setEvTitle] = useState('');
  const [evType, setEvType] = useState<CalendarEvent['category']>('ASAS');
  const [evDesc, setEvDesc] = useState('');

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  const loadAll = async () => {
    const [sch, cal] = await Promise.all([fetchSchedulesApi(), fetchCalendarEventsApi()]);
    setSchedules(sch);
    setEvents(cal);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const gradebook = useMemo(() => buildClassGradebook(students, attempts), [students, attempts]);

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const csv = generateGradebookCsv(gradebook);
    downloadFile('laporan-kelas5-sdn1-pujiharjo.csv', csv, 'text/csv;charset=utf-8;');
  };

  const handleExportExcel = () => {
    const rows = gradebook
      .map(
        (r, i) =>
          `<tr><td>${i + 1}</td><td>${r.nis ?? '-'}</td><td>${r.nisn ?? '-'}</td><td>${r.name}</td><td>${r.average ?? '-'}</td></tr>`
      )
      .join('');
    const html = `<table><thead><tr><th>No</th><th>NIS</th><th>NISN</th><th>Nama Siswa</th><th>Rata-rata</th></tr></thead><tbody>${rows}</tbody></table>`;
    downloadFile('laporan-kelas5-sdn1-pujiharjo.xls', html, 'application/vnd.ms-excel');
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTeacherOrAdmin || !session?.token) {
      setShowAuthModal(true);
      return;
    }
    const res = await upsertScheduleSlotApi(
      {
        day_of_week: slotDay,
        time_range: `${slotStart} - ${slotEnd}`,
        subject_id: slotSubject || null,
        title: slotSubject ? SUBJECT_MAP[slotSubject]?.name || slotActivity.trim() : slotActivity.trim(),
        teacher_name: session.actorName || 'Wali Kelas V',
        room: 'Ruang Kelas V',
      },
      session.token
    );
    if (res.error) setNotice(res.error);
    else {
      await loadAll();
      setNotice('Slot jadwal pelajaran ditambahkan.');
    }
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTeacherOrAdmin || !session?.token) {
      setShowAuthModal(true);
      return;
    }
    if (!evTitle.trim()) return;
    const res = await upsertCalendarEventApi(
      {
        event_date: evDate,
        end_date: null,
        title: evTitle.trim(),
        category: evType,
        description: evDesc.trim(),
      },
      session.token
    );
    if (res.error) setNotice(res.error);
    else {
      setEvTitle('');
      setEvDesc('');
      await loadAll();
      setNotice('Agenda kalender pendidikan ditambahkan.');
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-sky-700">
              Jadwal Pelajaran, Kalender Pendidikan & Laporan Kelas V
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Jadwal Senin–Sabtu & Agenda 2026/2027
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Pengaturan jadwal 11 mata pelajaran SD Negeri 1 Pujiharjo, agenda evaluasi ASAS, serta
              pusat ekspor laporan kelas CSV, Excel, dan Cetak PDF.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Ekspor CSV
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel (.xls)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              <Printer className="h-3.5 w-3.5" /> Cetak Laporan
            </button>
          </div>
        </div>

        {notice && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')}>
              Tutup
            </button>
          </div>
        )}
      </section>

      {/* Weekly Timetable Grid */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-sky-600" />
          <h2 className="text-base font-bold text-slate-900">Jadwal Pelajaran Kelas V</h2>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DAYS.map((day) => {
            const daySlots = schedules.filter((s) => s.day_of_week === day);
            return (
              <div key={day} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="border-b border-slate-200 pb-2 text-sm font-bold text-slate-900">
                  {day}
                </div>
                <div className="mt-3 space-y-2">
                  {daySlots.length === 0 ? (
                    <div className="text-xs text-slate-400">Belum ada jadwal pada hari {day}.</div>
                  ) : (
                    daySlots.map((slot) => (
                      <div
                        key={slot.slot_id}
                        className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
                      >
                        <div>
                          <div className="tabular-nums font-mono text-[11px] font-semibold text-sky-700">
                            {slot.time_range}
                          </div>
                          <div className="mt-0.5 font-bold text-slate-900">
                            {slot.subject_id ? SUBJECT_MAP[slot.subject_id]?.name : slot.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {slot.teacher_name} · {slot.room}
                          </div>
                        </div>
                        {isTeacherOrAdmin && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!session?.token) return;
                              await deleteScheduleSlotApi(slot.slot_id, session.token);
                              await loadAll();
                            }}
                            aria-label="Hapus slot jadwal"
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {isTeacherOrAdmin && (
          <form onSubmit={handleAddSlot} className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-5">
            <select
              value={slotDay}
              onChange={(e) => setSlotDay(e.target.value as ScheduleSlot['day_of_week'])}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={slotStart}
              onChange={(e) => setSlotStart(e.target.value)}
              placeholder="Mulai (07:30)"
              className="tabular-nums rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={slotEnd}
              onChange={(e) => setSlotEnd(e.target.value)}
              placeholder="Selesai (08:40)"
              className="tabular-nums rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <select
              value={slotSubject}
              onChange={(e) => setSlotSubject(e.target.value as SubjectId | '')}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            >
              <option value="">Kegiatan Kelas</option>
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah Slot
            </button>
          </form>
        )}
      </section>

      {/* Academic Calendar */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">
              Kalender Pendidikan Semester Ganjil 2026/2027
            </h2>
          </div>
          <div className="mt-4 space-y-2.5">
            {events.map((ev) => (
              <div
                key={ev.event_id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums font-mono font-bold text-sky-700">
                      {ev.event_date}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-semibold text-slate-600">{ev.category}</span>
                  </div>
                  <div className="mt-1 font-bold text-slate-900">{ev.title}</div>
                  {ev.description && <p className="mt-0.5 text-slate-600">{ev.description}</p>}
                </div>
                {isTeacherOrAdmin && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!session?.token) return;
                      await deleteCalendarEventApi(ev.event_id, session.token);
                      await loadAll();
                    }}
                    aria-label="Hapus agenda"
                    className="rounded-lg border border-slate-200 bg-white p-1 text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
          {!isTeacherOrAdmin ? (
            <TeacherAuthGate
              title="Tambah Agenda Kalender"
              subtitle="Masuk sebagai Guru Kelas untuk menambahkan agenda sekolah atau jadwal ASAS"
              session={session}
              onAuthenticated={onAuthenticated}
            />
          ) : (
            <form onSubmit={handleAddEvent} className="space-y-3">
              <h2 className="text-base font-bold text-slate-900">Tambah Agenda Sekolah</h2>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-bold text-slate-700">
                  Tanggal
                  <input
                    type="date"
                    value={evDate}
                    onChange={(e) => setEvDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </label>
                <label className="text-xs font-bold text-slate-700">
                  Jenis Agenda
                  <select
                    value={evType}
                    onChange={(e) => setEvType(e.target.value as CalendarEvent['category'])}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="Pembelajaran">Pembelajaran</option>
                    <option value="ASAS">ASAS</option>
                    <option value="Projek P5">Projek P5</option>
                    <option value="Libur">Libur</option>
                    <option value="Rapat Wali Murid">Rapat Wali Murid</option>
                  </select>
                </label>
              </div>
              <label className="block text-xs font-bold text-slate-700">
                Nama Kegiatan *
                <input
                  type="text"
                  required
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Contoh: Pekan Evaluasi ASAS Ganjil"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Keterangan
                <textarea
                  rows={2}
                  value={evDesc}
                  onChange={(e) => setEvDesc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs"
                />
              </label>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" /> Simpan Agenda
              </button>
            </form>
          )}
        </section>
      </div>

      {showAuthModal && !isTeacherOrAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md">
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              aria-label="Tutup modal"
              className="absolute right-4 top-4 z-10 rounded-lg bg-slate-100 p-1.5 text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
            <TeacherAuthGate
              session={session}
              onAuthenticated={(sess) => {
                onAuthenticated(sess);
                setShowAuthModal(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
