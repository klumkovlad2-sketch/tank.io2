import React from 'react';
import {
  Eye,
  FastForward,
  Flame,
  Heart,
  Maximize2,
  Minimize2,
  Pause,
  RotateCw,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { DRAFT_CARD_MAP } from '../game/draftCards';
import { DraftHudSnapshot } from '../game/draftArenaEngine';
import { AppLanguage, tr } from '../game/playerMeta';

interface DraftArenaHudProps {
  hud: DraftHudSnapshot;
  lang: AppLanguage;
  muted: boolean;
  isFullscreen: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleSpeed: () => void;
  onPause: () => void;
}

export const DraftArenaHud: React.FC<DraftArenaHudProps> = ({
  hud,
  lang,
  muted,
  isFullscreen,
  onToggleMute,
  onToggleFullscreen,
  onToggleSpeed,
  onPause,
}) => {
  const local = hud.localTank;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-3">
      {/* TOP BAR: Mode/Round | Scoreboard | Utility Controls */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Round, Arena, Friendly Fire & Spectator Badge */}
        <div className="pointer-events-auto flex flex-col items-start gap-1">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-600/80 bg-slate-950/78 px-2.5 py-1.5 text-xs font-bold text-white shadow-lg backdrop-blur-sm">
            <span className="rounded bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] font-black text-slate-950">
              {hud.subMode.toUpperCase()}
            </span>
            <span className="font-mono text-amber-300">
              {tr(lang, 'РАУНД', 'ROUND')} {hud.roundNumber}
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-[11px] text-slate-200">{hud.arenaName}</span>
            <span className="text-slate-500">·</span>
            <span className="font-mono text-[10px] text-sky-300">
              {hud.winsPerPoint} {tr(lang, 'пер.=1 очко', 'W=1pt')} · {tr(lang, 'До', 'To')} {hud.targetScore}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {hud.isTeamMode && (
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-extrabold shadow ${
                  hud.friendlyFire
                    ? 'border-rose-500/70 bg-rose-950/80 text-rose-300'
                    : 'border-emerald-500/70 bg-emerald-950/80 text-emerald-300'
                }`}
              >
                <Flame className="h-3 w-3" />
                {hud.friendlyFire
                  ? tr(lang, 'Friendly Fire: УВІМК.', 'Friendly Fire: ON')
                  : tr(lang, 'Friendly Fire: ВИМК.', 'Friendly Fire: OFF')}
              </span>
            )}
            {hud.isSpectator && (
              <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/70 bg-sky-950/80 px-2 py-0.5 font-mono text-[10px] font-extrabold text-sky-200 shadow">
                <Eye className="h-3 w-3" />
                {tr(lang, 'Спостерігач', 'Spectator')}
              </span>
            )}
          </div>
        </div>

        {/* Top-Center: Live Team / FFA Scoreboard with Set Round-Win Pips */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-slate-600/80 bg-slate-950/82 px-2.5 py-1.5 shadow-xl backdrop-blur-sm">
          {hud.teamScores.map((ts) => (
            <div
              key={ts.teamId}
              className="flex items-center gap-2 rounded-lg border px-2.5 py-1"
              style={{
                borderColor: `${ts.color}99`,
                backgroundColor: `${ts.color}22`,
              }}
            >
              <span
                className="h-2.5 w-2.5 rounded-full shadow"
                style={{ backgroundColor: ts.color }}
              />
              <span className="max-w-[82px] truncate text-xs font-extrabold text-white">
                {ts.name}
              </span>
              <span className="font-mono text-sm font-black tabular-nums text-amber-300">
                {ts.score}
              </span>
              {/* Current Set Round-Win Pips (reset when any side closes 1 point) */}
              {hud.winsPerPoint > 1 && (
                <div
                  className="flex items-center gap-0.5 border-l border-slate-600/70 pl-1.5"
                  title={tr(lang, `Перемоги у поточному сеті (${ts.roundWins}/${hud.winsPerPoint})`, `Current set wins (${ts.roundWins}/${hud.winsPerPoint})`)}
                >
                  {Array.from({ length: hud.winsPerPoint }).map((_, wi) => (
                    <span
                      key={wi}
                      className={`h-2 w-2 rounded-sm border ${
                        wi < ts.roundWins
                          ? 'border-amber-200 bg-amber-400 shadow-[0_0_5px_rgba(251,191,36,0.8)]'
                          : 'border-slate-500 bg-slate-800/90'
                      }`}
                    />
                  ))}
                </div>
              )}
              {hud.isTeamMode && (
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: ts.totalCount }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-1.5 w-1.5 rounded-full ${
                        idx < ts.aliveCount ? 'bg-emerald-400' : 'bg-slate-600/70'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Top-Right: Controls */}
        <div className="pointer-events-auto flex items-center gap-1">
          {hud.isSpectator && (
            <button
              type="button"
              onClick={onToggleSpeed}
              className={`flex h-8 items-center gap-1 rounded-lg border px-2 font-mono text-xs font-extrabold shadow backdrop-blur-sm ${
                hud.timeScale > 1
                  ? 'border-amber-400 bg-amber-500 text-slate-950'
                  : 'border-slate-600 bg-slate-900/85 text-slate-200 hover:border-amber-400'
              }`}
              title={tr(lang, 'Швидкість 2×', 'Toggle 2× Speed')}
            >
              <FastForward className="h-3.5 w-3.5" />
              {hud.timeScale}×
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-600/80 bg-slate-900/85 text-slate-200 shadow hover:border-slate-400"
            title={tr(lang, 'Звук (M)', 'Sound (M)')}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-400" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-600/80 bg-slate-900/85 text-slate-200 shadow hover:border-slate-400"
            title={tr(lang, 'Повний екран', 'Fullscreen')}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-600/80 bg-slate-900/90 text-white shadow hover:border-amber-400"
            title={tr(lang, 'Пауза (Esc)', 'Pause (Esc)')}
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* CENTER BANNER (Round Start / Round Winner) */}
      {hud.roundBanner && hud.phase !== 'DRAFT' && (
        <div className="flex flex-col items-center justify-center">
          <div
            className="rounded-2xl border-2 bg-slate-950/88 px-6 py-3 text-center shadow-2xl backdrop-blur-md"
            style={{ borderColor: hud.roundWinnerColor ?? '#F59E0B' }}
          >
            <div
              className="font-display text-xl font-black tracking-wide sm:text-2xl"
              style={{ color: hud.roundWinnerColor ?? '#FBBF24' }}
            >
              {hud.roundBanner}
            </div>
            {hud.phase === 'ROUND_END' && (
              <div className="mt-1 font-mono text-xs font-bold text-slate-300">
                {hud.pointScorerLabel
                  ? tr(
                      lang,
                      'Очко закрито! Підготовка вибору карт для суперників...',
                      'Point scored! Preparing card draft for opponents...'
                    )
                  : tr(lang, 'Підготовка наступного раунду...', 'Preparing next round...')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* BOTTOM BAR: Local Player Magazine, HP, PC Shield & Drafted Cards */}
      {local && hud.phase !== 'DRAFT' && (
        <div className="flex flex-wrap items-end justify-between gap-2">
          {/* Bottom-Left: HP + Shield + Universal PC Shield Block + Full-Magazine Ammo */}
          <div className="pointer-events-auto flex flex-col gap-1.5 rounded-xl border border-slate-600/80 bg-slate-950/82 px-3 py-2 text-white shadow-xl backdrop-blur-sm">
            {/* HP, Passive Shield & PC Active Shield Block */}
            <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs font-extrabold">
              <div className="flex items-center gap-1.5 text-rose-400">
                <Heart className="h-4 w-4 fill-rose-500" />
                <span className="tabular-nums">
                  {local.hp}/{local.maxHp}
                </span>
              </div>
              {local.shieldMax > 0 && (
                <div className="flex items-center gap-1 text-sky-400">
                  <Shield className="h-4 w-4 fill-sky-500/40" />
                  <span className="tabular-nums">
                    {local.shieldHp}/{local.shieldMax}
                  </span>
                </div>
              )}
              <div
                className={`flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[10px] ${
                  local.blockActive
                    ? 'border-cyan-300 bg-cyan-400/30 text-white shadow-[0_0_10px_rgba(56,189,248,0.6)]'
                    : local.blockCharges > 0
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                <Shield className="h-3 w-3" />
                <span>
                  {local.shieldKey === 'rmb'
                    ? tr(lang, 'ПКМ', 'RMB')
                    : local.shieldKey === 'e'
                      ? 'E'
                      : 'SHIFT'}
                  {local.blockMaxCharges > 1 ? ` [${local.blockCharges}/${local.blockMaxCharges}]` : ''}{' '}
                  {local.blockActive
                    ? tr(lang, 'АКТИВНИЙ', 'ACTIVE')
                    : local.blockCharges > 0
                      ? 'OK'
                      : `${local.blockCooldown.toFixed(1)}s`}
                </span>
              </div>
              {local.hasDash && (
                <div className="flex items-center gap-1 rounded border border-amber-400/60 bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-200">
                  <Zap className="h-3 w-3" />
                  <span>SPACE</span>
                </div>
              )}
            </div>

            {/* Full-Magazine Shell Bar + Reload Progress */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(12, local.maxAmmo) }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-4 w-2.5 rounded-sm border transition ${
                      i < local.ammo
                        ? 'border-amber-300 bg-gradient-to-b from-amber-300 to-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.5)]'
                        : 'border-slate-700 bg-slate-800/80'
                    }`}
                  />
                ))}
                {local.maxAmmo > 12 && (
                  <span className="font-mono text-[11px] font-bold text-amber-300">
                    {local.ammo}/{local.maxAmmo}
                  </span>
                )}
              </div>

              {local.reloading ? (
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-extrabold text-amber-300">
                  <RotateCw className="h-3.5 w-3.5 animate-spin" />
                  <div className="h-2 w-16 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.round(local.reloadProgress * 100)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  R {tr(lang, 'Перезарядка', 'Reload')}
                </span>
              )}
            </div>

            {/* Compact Live Stats */}
            <div className="flex items-center gap-2.5 font-mono text-[10px] font-bold text-slate-300">
              <span>DMG {local.damage}</span>
              <span>SPD {local.moveSpeed}</span>
              <span className="text-cyan-300">БАШТА {local.turretTraverse.toFixed(2)}×</span>
              <span className="text-amber-300">РИК {local.ricochet}</span>
            </div>
          </div>

          {/* Bottom-Right: Collected Cards Strip */}
          {local.cardIds.length > 0 && (
            <div className="pointer-events-auto flex max-w-md flex-wrap justify-end gap-1 rounded-xl border border-slate-700/80 bg-slate-950/75 p-1.5 backdrop-blur-sm">
              {local.cardIds.map((cid, idx) => {
                const card = DRAFT_CARD_MAP.get(cid);
                if (!card) return null;
                return (
                  <div
                    key={`${cid}_${idx}`}
                    title={`${card.name}: ${card.description}`}
                    className="cursor-help rounded border px-1.5 py-0.5 text-[10px] font-extrabold text-white shadow"
                    style={{
                      borderColor: `${card.color}aa`,
                      backgroundColor: `${card.color}28`,
                    }}
                  >
                    {card.name}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
