import React, { useRef, useState } from 'react';
import { Upload, X, Check, Trash2 } from 'lucide-react';
import { AppLanguage, PlayerProfile, PresetAvatarId, tr } from '../game/playerMeta';
import { PlayerAvatar, PRESET_AVATAR_IDS, PRESET_AVATAR_META, PresetAvatarSvg } from './PlayerAvatar';

interface OnboardingModalProps {
  profile: PlayerProfile;
  lang: AppLanguage;
  canClose: boolean;
  onSave: (next: PlayerProfile) => void;
  onClose?: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  profile,
  lang,
  canClose,
  onSave,
  onClose,
}) => {
  const [nickname, setNickname] = useState(profile.nickname || 'Командир');
  const [avatarId, setAvatarId] = useState<PresetAvatarId>(profile.avatarId || 'tank');
  const [customUrl, setCustomUrl] = useState<string | null>(profile.customAvatarDataUrl ?? null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        setCustomUrl(canvas.toDataURL('image/png', 0.9));
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nickname.trim().slice(0, 16) || (lang === 'en' ? 'Commander' : 'Командир');
    onSave({
      nickname: cleaned,
      avatarId,
      customAvatarDataUrl: customUrl,
      onboarded: true,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border-2 border-amber-500/70 bg-slate-900/95 p-5 text-slate-100 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-700/80 pb-3">
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-tight text-white">
              {canClose
                ? tr(lang, 'Профіль командира', 'Commander Profile')
                : tr(lang, 'Вітаємо в Танчики.ІО!', 'Welcome to Tanki.IO!')}
            </h2>
            <p className="text-xs text-slate-400">
              {tr(
                lang,
                'Оберіть позивний та емблему для арени й турнірної таблиці',
                'Pick your callsign and emblem for battles and tournament brackets'
              )}
            </p>
          </div>
          {canClose && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Live preview + Nickname input */}
        <div className="mb-4 flex items-center gap-3.5 rounded-xl border border-slate-700/80 bg-slate-950/70 p-3">
          <PlayerAvatar
            profile={{ nickname, avatarId, customAvatarDataUrl: customUrl }}
            size={56}
          />
          <div className="min-w-0 flex-1">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {tr(lang, 'Ваш нікнейм', 'Your Nickname')}
            </label>
            <input
              type="text"
              maxLength={16}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder={tr(lang, 'Командир', 'Commander')}
              className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 font-mono text-sm font-bold text-white outline-none focus:border-amber-400"
              autoFocus
            />
          </div>
        </div>

        {/* Preset Avatars Grid */}
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {tr(lang, 'Тактичні емблеми', 'Tactical Emblems')}
            </span>
            <div className="flex items-center gap-1.5">
              {customUrl && (
                <button
                  type="button"
                  onClick={() => setCustomUrl(null)}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-950/60 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-900/60"
                >
                  <Trash2 className="h-3 w-3" />
                  {tr(lang, 'Скинути фото', 'Clear Photo')}
                </button>
              )}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-md border border-sky-500/50 bg-sky-950/60 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-900/70"
              >
                <Upload className="h-3.5 w-3.5" />
                {tr(lang, 'Завантажити фото', 'Upload Image')}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {PRESET_AVATAR_IDS.map((id) => {
              const active = !customUrl && avatarId === id;
              const meta = PRESET_AVATAR_META[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setCustomUrl(null);
                    setAvatarId(id);
                  }}
                  className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition ${
                    active
                      ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/50'
                      : 'border-slate-700/80 bg-slate-800/60 hover:border-slate-500'
                  }`}
                >
                  <PresetAvatarSvg preset={id} size={40} />
                  <span className="text-[10px] font-bold text-slate-200">
                    {lang === 'en' ? meta.labelEn : meta.labelUa}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-amber-400 bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 font-display text-sm font-extrabold text-slate-950 shadow-lg hover:brightness-110 active:scale-[0.99]"
        >
          <Check className="h-4 w-4 stroke-[3]" />
          {tr(lang, 'Зберегти та в бій', 'Save & Ready')}
        </button>
      </form>
    </div>
  );
};
