import React, { useEffect, useState } from 'react';
import { AuthSession } from '../../types/mpi';
import { fetchAuthStatus, loginAuth, setupTeacherPasscode } from '../../services/api';
import { KeyRound, Lock, ShieldCheck } from 'lucide-react';

interface TeacherAuthGateProps {
  title?: string;
  subtitle?: string;
  session: AuthSession | null;
  onAuthenticated: (session: AuthSession) => void;
}

export const TeacherAuthGate: React.FC<TeacherAuthGateProps> = ({
  title = 'Portal Guru & Administrator',
  subtitle = 'SD Negeri 1 Pujiharjo · Kelas V',
  session,
  onAuthenticated,
}) => {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [role, setRole] = useState<'teacher' | 'admin'>('teacher');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAuthStatus(session?.token ?? null)
      .then((res) => {
        if (!active) return;
        setConfigured(res.configured);
        setEnvConfigured(res.envConfigured);
      })
      .catch(() => {
        if (active) setConfigured(true);
      });
    return () => {
      active = false;
    };
  }, [session?.token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!passcode.trim()) {
      setError('Passcode wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      if (configured === false) {
        if (passcode.trim().length < 4) {
          setError('Passcode baru minimal 4 karakter.');
          setLoading(false);
          return;
        }
        if (passcode.trim() !== confirmPasscode.trim()) {
          setError('Konfirmasi passcode tidak sama.');
          setLoading(false);
          return;
        }
        const setupRes = await setupTeacherPasscode({
          passcode: passcode.trim(),
          role,
          actorName: role === 'admin' ? 'Admin Sekolah' : 'Guru Kelas V',
        });
        if (setupRes.error || !setupRes.session) {
          setError(setupRes.error || 'Gagal mengatur passcode.');
        } else {
          onAuthenticated(setupRes.session);
        }
      } else {
        const loginRes = await loginAuth({ mode: role, passcode: passcode.trim() });
        if (loginRes.code === 'PASSCODE_NOT_SETUP') {
          setConfigured(false);
          setError('Passcode belum dibuat. Silakan buat passcode baru di bawah ini.');
        } else if (loginRes.error || !loginRes.session) {
          setError(loginRes.error || 'Passcode tidak valid.');
        } else {
          onAuthenticated(loginRes.session);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-7">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
          {configured === false ? <KeyRound className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-600">{subtitle}</p>
        </div>
      </div>

      {configured === false ? (
        <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
          <strong>Pengaturan Awal Keamanan:</strong> Belum ada passcode guru yang tersimpan di
          server. Buat passcode guru/admin untuk mengaktifkan akses manajemen data, verifikasi, dan
          akses NIK teraudit.
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            {envConfigured
              ? 'Autentikasi server aktif menggunakan TEACHER_PASSCODE.'
              : 'Autentikasi server terenkripsi aktif. Token sesi hanya disimpan di memori.'}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div>
          <span className="block text-xs font-bold text-slate-700">Peran Akses</span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRole('teacher')}
              className={`rounded-xl px-3 py-2 text-xs font-bold ${
                role === 'teacher'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Guru Kelas V
            </button>
            <button
              type="button"
              onClick={() => setRole('admin')}
              className={`rounded-xl px-3 py-2 text-xs font-bold ${
                role === 'admin'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Admin Sekolah
            </button>
          </div>
        </div>

        <label className="block text-xs font-bold text-slate-700">
          {configured === false ? 'Buat Passcode Baru (minimal 4 karakter)' : 'Masukkan Passcode'}
          <input
            type="password"
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="••••••"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold tracking-widest focus:border-sky-500 focus:outline-none"
          />
        </label>

        {configured === false && (
          <label className="block text-xs font-bold text-slate-700">
            Ulangi Passcode Baru
            <input
              type="password"
              required
              value={confirmPasscode}
              onChange={(e) => setConfirmPasscode(e.target.value)}
              placeholder="••••••"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold tracking-widest focus:border-sky-500 focus:outline-none"
            />
          </label>
        )}

        {error && <p className="text-xs font-bold text-orange-700">{error}</p>}

        <button
          type="submit"
          disabled={loading || configured === null}
          className="w-full rounded-xl bg-sky-600 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700 disabled:opacity-60"
        >
          {loading
            ? 'Memverifikasi...'
            : configured === false
              ? 'Simpan Passcode & Masuk'
              : 'Masuk dengan Aman'}
        </button>
      </form>
    </div>
  );
};
