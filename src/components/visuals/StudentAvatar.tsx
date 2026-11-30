import React from 'react';
import { StudentRecord } from '../../types/mpi';

interface StudentAvatarProps {
  avatarId: StudentRecord['avatarId'];
  photoUrl?: string | null;
  alt?: string;
  name?: string;
  size?: number;
  className?: string;
}

export const StudentAvatar: React.FC<StudentAvatarProps> = ({
  avatarId,
  photoUrl,
  alt,
  name,
  size = 48,
  className = '',
}) => {
  const resolvedAlt = alt ?? name ?? 'Foto profil siswa';
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={resolvedAlt}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`rounded-2xl object-cover border border-slate-200 shrink-0 bg-slate-100 ${className}`}
      />
    );
  }

  const palette = {
    bima: { bg: '#E0F2FE', collar: '#0284C7', hair: '#1E293B', skin: '#F2C197', accent: '#F59E0B' },
    sari: { bg: '#ECFDF5', collar: '#059669', hair: '#292524', skin: '#F5CBA7', accent: '#EC4899' },
    dimas: { bg: '#FEF3C7', collar: '#D97706', hair: '#334155', skin: '#E5AE80', accent: '#0284C7' },
    nadia: { bg: '#FFEDD5', collar: '#EA580C', hair: '#3F271E', skin: '#F7D2B1', accent: '#059669' },
  }[avatarId];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`rounded-2xl shrink-0 ${className}`}
    >
      <rect width="64" height="64" rx="16" fill={palette.bg} />
      {/* Uniform body (Merah Putih / Pramuka vibe clean) */}
      <path d="M14 64C14 50 21 44 32 44C43 44 50 50 50 64H14Z" fill={palette.collar} />
      <path d="M26 44L32 52L38 44H26Z" fill="#FFFFFF" />
      {/* Neck & Head */}
      <rect x="28" y="38" width="8" height="8" rx="4" fill={palette.skin} />
      <circle cx="32" cy="28" r="13" fill={palette.skin} />
      {/* Hair styles */}
      {avatarId === 'bima' && (
        <path
          d="M19 26C19 17 25 13 32 13C39 13 45 17 45 26C42 22 37 20 32 20C27 20 22 22 19 26Z"
          fill={palette.hair}
        />
      )}
      {avatarId === 'sari' && (
        <>
          <path
            d="M18 28C18 17 24 12 32 12C40 12 46 17 46 28V36C44 30 41 22 32 22C23 22 20 30 18 36V28Z"
            fill={palette.hair}
          />
          <circle cx="44" cy="20" r="3.5" fill={palette.accent} />
        </>
      )}
      {avatarId === 'dimas' && (
        <>
          <path d="M19 24C20 16 25 13 32 13C39 13 44 16 45 24H19Z" fill={palette.hair} />
          <path d="M18 23H46L42 18H22L18 23Z" fill={palette.accent} />
        </>
      )}
      {avatarId === 'nadia' && (
        <>
          <path
            d="M17 31C17 16 23 11 32 11C41 11 47 16 47 31V44C43 42 41 37 41 30C41 24 38 20 32 20C26 20 23 24 23 30C23 37 21 42 17 44V31Z"
            fill="#FFFFFF"
          />
          <path d="M21 23C24 19 28 18 32 18C36 18 40 19 43 23" stroke={palette.collar} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
      {/* Eyes & Smile */}
      <circle cx="27" cy="28" r="1.8" fill="#0F172A" />
      <circle cx="37" cy="28" r="1.8" fill="#0F172A" />
      <path d="M27.5 33.5C29 35.5 35 35.5 36.5 33.5" stroke="#9A3412" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
};

export const SchoolEmblem: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect width="48" height="48" rx="12" fill="#0284C7" />
    <path
      d="M24 8L38 14V25C38 33 32 38.5 24 41C16 38.5 10 33 10 25V14L24 8Z"
      fill="#FFFFFF"
      fillOpacity="0.16"
      stroke="#FFFFFF"
      strokeWidth="2"
    />
    <path d="M16 26C16 21.5 19.5 18 24 18C28.5 18 32 21.5 32 26" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M18 30H30M21 34H27" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="24" cy="14" r="2.2" fill="#FDE047" />
  </svg>
);
