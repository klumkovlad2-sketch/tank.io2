import React from 'react';
import { PlayerProfile, PresetAvatarId } from '../game/playerMeta';

interface PlayerAvatarProps {
  profile: Pick<PlayerProfile, 'avatarId' | 'customAvatarDataUrl' | 'nickname'>;
  size?: number;
  className?: string;
}

export const PRESET_AVATAR_META: Record<
  PresetAvatarId,
  { labelUa: string; labelEn: string; bg: string; accent: string; fg: string }
> = {
  tank: { labelUa: 'Командир', labelEn: 'Commander', bg: '#1E3A8A', accent: '#3B82F6', fg: '#EFF6FF' },
  shield: { labelUa: 'Титан', labelEn: 'Titan', bg: '#334155', accent: '#94A3B8', fg: '#F8FAFC' },
  skull: { labelUa: 'Жнець', labelEn: 'Reaper', bg: '#450A0A', accent: '#EF4444', fg: '#FEF2F2' },
  star: { labelUa: 'Ас', labelEn: 'Ace', bg: '#713F12', accent: '#FACC15', fg: '#FEFCE8' },
  flame: { labelUa: 'Піроман', labelEn: 'Pyro', bg: '#7C2D12', accent: '#F97316', fg: '#FFF7ED' },
  bolt: { labelUa: 'Шторм', labelEn: 'Storm', bg: '#134E4A', accent: '#14B8A6', fg: '#F0FDFA' },
  crosshair: { labelUa: 'Снайпер', labelEn: 'Sniper', bg: '#4C1D95', accent: '#A855F7', fg: '#F5F3FF' },
  crown: { labelUa: 'Чемпіон', labelEn: 'Champion', bg: '#312E81', accent: '#F59E0B', fg: '#FFFBEB' },
};

export const PRESET_AVATAR_IDS: PresetAvatarId[] = [
  'tank',
  'shield',
  'skull',
  'star',
  'flame',
  'bolt',
  'crosshair',
  'crown',
];

export const PresetAvatarSvg: React.FC<{ preset: PresetAvatarId; size: number }> = ({
  preset,
  size,
}) => {
  const m = PRESET_AVATAR_META[preset] ?? PRESET_AVATAR_META.tank;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className="block">
      <rect width="40" height="40" rx="8" fill={m.bg} />
      <rect x="2" y="2" width="36" height="36" rx="6" fill="none" stroke={m.accent} strokeWidth="2" />
      {preset === 'tank' && (
        <g>
          <rect x="9" y="16" width="20" height="12" rx="3" fill={m.accent} />
          <circle cx="19" cy="22" r="4.5" fill={m.fg} />
          <rect x="20" y="20.4" width="12" height="3.2" rx="1" fill={m.fg} />
          <polygon points="20,6 22,10.5 26.5,10.5 23,13.3 24.3,17.5 20,14.8 15.7,17.5 17,13.3 13.5,10.5 18,10.5" fill="#FACC15" />
        </g>
      )}
      {preset === 'shield' && (
        <g>
          <polygon points="20,7 31,13 29,26 20,33 11,26 9,13" fill={m.accent} stroke={m.fg} strokeWidth="2" />
          <rect x="14" y="17" width="12" height="5" rx="1.5" fill={m.bg} />
        </g>
      )}
      {preset === 'skull' && (
        <g>
          <path d="M12 19 C12 11 28 11 28 19 C28 23 25 25 24 27 L24 31 L16 31 L16 27 C15 25 12 23 12 19 Z" fill={m.fg} stroke={m.accent} strokeWidth="1.6" />
          <circle cx="16.5" cy="19.5" r="2.4" fill={m.bg} />
          <circle cx="23.5" cy="19.5" r="2.4" fill={m.bg} />
          <rect x="18.6" y="24" width="2.8" height="2.4" fill={m.bg} />
        </g>
      )}
      {preset === 'star' && (
        <polygon
          points="20,7 23.6,15.2 32.5,16 25.8,21.8 27.8,30.6 20,26 12.2,30.6 14.2,21.8 7.5,16 16.4,15.2"
          fill={m.accent}
          stroke={m.fg}
          strokeWidth="1.6"
        />
      )}
      {preset === 'flame' && (
        <g>
          <path d="M20 7 C26 14 29 20 26 28 C23 33 17 33 14 28 C11 20 14 14 20 7 Z" fill={m.accent} />
          <path d="M20 15 C23 19 24 23 22 27 C20 29 18 29 17 27 C16 23 17 19 20 15 Z" fill="#FEF08A" />
        </g>
      )}
      {preset === 'bolt' && (
        <polygon
          points="22,6 11,22 19,22 17,34 29,18 21,18"
          fill={m.accent}
          stroke={m.fg}
          strokeWidth="1.5"
        />
      )}
      {preset === 'crosshair' && (
        <g stroke={m.fg} strokeWidth="2" fill="none">
          <circle cx="20" cy="20" r="10" stroke={m.accent} />
          <circle cx="20" cy="20" r="4" />
          <line x1="20" y1="6" x2="20" y2="34" />
          <line x1="6" y1="20" x2="34" y2="20" />
          <circle cx="20" cy="20" r="1.9" fill="#EF4444" stroke="none" />
        </g>
      )}
      {preset === 'crown' && (
        <g>
          <polygon
            points="9,29 8,15 15,21 20,10 25,21 32,15 31,29"
            fill={m.accent}
            stroke={m.fg}
            strokeWidth="1.6"
          />
          <circle cx="20" cy="24" r="2.2" fill="#EF4444" />
        </g>
      )}
    </svg>
  );
};

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  profile,
  size = 36,
  className = '',
}) => {
  if (profile.customAvatarDataUrl) {
    return (
      <img
        src={profile.customAvatarDataUrl}
        alt={profile.nickname}
        width={size}
        height={size}
        className={`block shrink-0 rounded-lg border-2 border-amber-400/80 object-cover ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      className={`shrink-0 overflow-hidden rounded-lg ${className}`}
      style={{ width: size, height: size }}
    >
      <PresetAvatarSvg preset={profile.avatarId} size={size} />
    </div>
  );
};
