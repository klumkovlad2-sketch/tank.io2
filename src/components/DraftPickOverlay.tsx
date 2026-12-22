import React, { useState } from 'react';
import { Bot, Check, Clock, Hash, Sparkles, User } from 'lucide-react';
import {
  DRAFT_RARITY_META,
  DRAFT_SERIES_META,
  DraftCard,
  getCardStatLines,
} from '../game/draftCards';
import { DraftHudSnapshot } from '../game/draftArenaEngine';
import { AppLanguage, tr } from '../game/playerMeta';

interface DraftPickOverlayProps {
  hud: DraftHudSnapshot;
  lang: AppLanguage;
  showExactStats: boolean;
  onToggleExactStats: () => void;
  onPickCard: (tankId: string, cardId: number) => void;
}

/** Custom ROUNDS-style bold mechanic illustration SVG for the upper card plate */
function renderCardArtwork(card: DraftCard): React.ReactNode {
  const icon = card.icon ?? '';
  const series = card.series;

  if (icon === 'frost' || icon === 'cryo_armor') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <g stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round">
          <line x1="40" y1="12" x2="40" y2="68" />
          <line x1="16" y1="26" x2="64" y2="54" />
          <line x1="64" y1="26" x2="16" y2="54" />
          <path d="M33 19 L40 26 L47 19 M33 61 L40 54 L47 61" fill="none" strokeWidth="3.2" />
        </g>
        <circle cx="40" cy="40" r="8" fill="#E0F2FE" stroke="#0284C7" strokeWidth="3" />
      </svg>
    );
  }
  if (icon === 'bombs' || icon === 'mine' || icon === 'kinetic' || icon === 'pyro_nova') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <path
          d="M40 10 L47 26 L65 20 L55 36 L70 48 L51 51 L54 68 L39 56 L24 68 L28 50 L10 47 L25 36 L16 20 L33 26 Z"
          fill="#FEF08A"
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
        <circle cx="40" cy="42" r="11" fill="#1E293B" stroke="#F97316" strokeWidth="3" />
      </svg>
    );
  }
  if (icon === 'heal' || icon === 'vamp' || icon === 'ally_aegis') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <circle cx="40" cy="40" r="27" fill="rgba(255,255,255,0.18)" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="6 4" />
        <rect x="33" y="20" width="14" height="40" rx="3" fill="#FFFFFF" />
        <rect x="20" y="33" width="40" height="14" rx="3" fill="#FFFFFF" />
      </svg>
    );
  }
  if (icon === 'saw' || icon === 'thorns') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <polygon
          points="40,8 48,22 64,16 58,32 72,40 58,48 64,64 48,58 40,72 32,58 16,64 22,48 8,40 22,32 16,16 32,22"
          fill="#F8FAFC"
          stroke="#0F172A"
          strokeWidth="2.5"
        />
        <circle cx="40" cy="40" r="10" fill="#EF4444" stroke="#FFFFFF" strokeWidth="2.5" />
      </svg>
    );
  }
  if (icon === 'emp' || icon === 'static' || icon === 'chain_zap' || icon === 'empower' || icon === 'overclock') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <polygon
          points="46,10 20,44 37,44 31,70 60,35 42,35"
          fill="#FEF08A"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (icon === 'supernova' || icon === 'implode' || icon === 'abyssal' || icon === 'magnet') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <circle cx="40" cy="40" r="26" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeDasharray="10 6" />
        <circle cx="40" cy="40" r="16" fill="none" stroke="#E879F9" strokeWidth="3.5" />
        <circle cx="40" cy="40" r="8" fill="#0F172A" stroke="#FFFFFF" strokeWidth="3" />
      </svg>
    );
  }
  if (icon === 'teleport' || icon === 'phase' || icon === 'mirror' || icon === 'echo') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <circle cx="28" cy="40" r="16" fill="rgba(255,255,255,0.22)" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="5 4" />
        <circle cx="52" cy="40" r="16" fill="rgba(255,255,255,0.55)" stroke="#FFFFFF" strokeWidth="3.5" />
        <path d="M28 40 L48 40 M43 34 L50 40 L43 46" fill="none" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (series === 'S' || icon === 'shield' || icon === 'reflector' || icon === 'dual' || icon === 'emergency') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <path
          d="M40 11 L65 22 V41 C65 56 54 66 40 71 C26 66 15 56 15 41 V22 Z"
          fill="rgba(255,255,255,0.24)"
          stroke="#FFFFFF"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path d="M40 21 L54 27 V40 C54 49 48 56 40 60 C32 56 26 49 26 40 V27 Z" fill="#FFFFFF" opacity="0.88" />
      </svg>
    );
  }
  if (series === 'A') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <circle cx="40" cy="40" r="24" fill="none" stroke="#FFFFFF" strokeWidth="4" />
        <line x1="40" y1="10" x2="40" y2="26" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        <line x1="40" y1="54" x2="40" y2="70" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        <line x1="10" y1="40" x2="26" y2="40" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        <line x1="54" y1="40" x2="70" y2="40" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        <circle cx="40" cy="40" r="6" fill="#FEF08A" />
      </svg>
    );
  }
  if (series === 'B') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <polyline
          points="14,58 38,22 52,52 68,24"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="68" cy="24" r="7" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="2.5" />
      </svg>
    );
  }
  if (series === 'C') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <path
          d="M42 12 C56 26 60 38 56 52 C52 63 40 68 30 64 C20 60 18 46 26 36 C28 42 32 42 34 38 C30 28 35 19 42 12 Z"
          fill="#FEF08A"
          stroke="#FFFFFF"
          strokeWidth="3"
        />
      </svg>
    );
  }
  if (series === 'D') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <polygon points="40,12 64,26 64,54 40,68 16,54 16,26" fill="rgba(255,255,255,0.25)" stroke="#FFFFFF" strokeWidth="4" />
        <polygon points="40,24 53,32 53,48 40,56 27,48 27,32" fill="#FFFFFF" opacity="0.88" />
      </svg>
    );
  }
  if (series === 'E') {
    return (
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <path d="M16 46 L46 46 L36 34 M16 46 L46 46 L36 58" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M36 28 L64 28 L55 19 M36 28 L64 28 L55 37" fill="none" stroke="#FEF08A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  // Series F (Team)
  return (
    <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
      <circle cx="28" cy="36" r="12" fill="#FFFFFF" opacity="0.9" />
      <circle cx="52" cy="36" r="12" fill="#FEF08A" opacity="0.9" />
      <path d="M16 62 C18 50 38 50 40 62" fill="#FFFFFF" opacity="0.9" />
      <path d="M40 62 C42 50 62 50 64 62" fill="#FEF08A" opacity="0.9" />
    </svg>
  );
}

/** Expressive ROUNDS-inspired Tank Commander Avatar reacting to hovered card */
const ExpressiveTankAvatar: React.FC<{
  color: string;
  hoveredIdx: number | null;
  totalOffers: number;
  hoveredCard: DraftCard | null;
  mood: 'picking' | 'waiting' | 'scored';
}> = ({ color, hoveredIdx, totalOffers, hoveredCard, mood }) => {
  const lookX =
    hoveredIdx !== null && totalOffers > 1
      ? ((hoveredIdx - (totalOffers - 1) / 2) / Math.max(1, (totalOffers - 1) / 2)) * 10
      : 0;
  const lookY = hoveredIdx !== null ? -5 : 0;
  const accent = hoveredCard ? DRAFT_RARITY_META[hoveredCard.rarity].border : color;
  const isHyped = hoveredCard && (hoveredCard.rarity === 'epic' || hoveredCard.rarity === 'rare');

  return (
    <div className="relative flex flex-col items-center">
      {/* Glow aura matching hovered card */}
      <div
        className="pointer-events-none absolute -inset-4 rounded-full blur-2xl transition-all duration-300"
        style={{
          backgroundColor: accent,
          opacity: hoveredCard ? 0.35 : 0.16,
        }}
      />
      <svg
        viewBox="0 0 160 124"
        className="relative h-24 w-32 drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)] transition-transform duration-300 sm:h-28 sm:w-36"
        style={{
          transform: hoveredIdx !== null ? `translateY(-4px) rotate(${lookX * 0.45}deg)` : 'none',
        }}
      >
        {/* Tank Treads */}
        <rect x="20" y="88" width="120" height="24" rx="12" fill="#1E293B" stroke="#475569" strokeWidth="3" />
        {[34, 54, 74, 94, 114, 128].map((wx) => (
          <circle key={wx} cx={wx} cy="100" r="6" fill="#0F172A" stroke="#64748B" strokeWidth="2" />
        ))}
        {/* Tank Cannon leaning subtly toward hovered card */}
        <g
          style={{
            transformOrigin: '80px 46px',
            transform: `rotate(${lookX * 2.2}deg)`,
            transition: 'transform 180ms ease-out',
          }}
        >
          <rect x="74" y="6" width="12" height="36" rx="4" fill="#334155" stroke="#CBD5E1" strokeWidth="2" />
          <rect x="71" y="4" width="18" height="8" rx="3" fill={accent} />
        </g>
        {/* Expressive Rounded Turret Head (ROUNDS blob-character spirit!) */}
        <rect
          x="32"
          y="34"
          width="96"
          height="62"
          rx="26"
          fill={color}
          stroke="#FFFFFF"
          strokeWidth="3.5"
        />
        {/* Specular highlight */}
        <path d="M48 44 Q80 38 112 44" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="4" strokeLinecap="round" />

        {/* Expressive Eyes following hovered card */}
        <g style={{ transform: `translate(${lookX}px, ${lookY}px)`, transition: 'transform 160ms ease-out' }}>
          {/* Left Eye */}
          <ellipse cx="62" cy="64" rx="11" ry={isHyped ? 13 : 11} fill="#FFFFFF" />
          <circle cx={62 + lookX * 0.35} cy={64 + lookY * 0.4} r={isHyped ? 6 : 5} fill="#0F172A" />
          <circle cx={64 + lookX * 0.35} cy={61 + lookY * 0.4} r="2" fill="#FFFFFF" />

          {/* Right Eye */}
          <ellipse cx="98" cy="64" rx="11" ry={isHyped ? 13 : 11} fill="#FFFFFF" />
          <circle cx={98 + lookX * 0.35} cy={64 + lookY * 0.4} r={isHyped ? 6 : 5} fill="#0F172A" />
          <circle cx={100 + lookX * 0.35} cy={61 + lookY * 0.4} r="2" fill="#FFFFFF" />
        </g>

        {/* Mouth expression */}
        {mood === 'scored' ? (
          <path d="M68 80 Q80 91 92 80" fill="none" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
        ) : isHyped ? (
          <ellipse cx="80" cy="83" rx="8" ry="6" fill="#0F172A" />
        ) : (
          <path d="M70 82 Q80 87 90 82" fill="none" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
};

export const DraftPickOverlay: React.FC<DraftPickOverlayProps> = ({
  hud,
  lang,
  showExactStats,
  onToggleExactStats,
  onPickCard,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const ds = hud.draftState;
  if (!ds || !ds.active) return null;

  const myTurnSlot = ds.queue.find((q) => !q.done && q.isLocalHuman) ?? null;
  const currentSpotlitSlot = ds.queue.find((q) => !q.done) ?? null;

  const localAlreadyDone =
    !hud.isSpectator && !myTurnSlot && ds.queue.some((q) => q.isLocalHuman && q.done);
  const localScoredPoint =
    !hud.isSpectator && !ds.queue.some((q) => q.isLocalHuman);

  const localParticipant = hud.participants.find((p) => p.isLocalHuman) ?? hud.participants[0];
  const avatarColor = myTurnSlot?.color ?? localParticipant?.color ?? '#38BDF8';
  const hoveredCard =
    myTurnSlot && hoveredIdx !== null ? myTurnSlot.offers[hoveredIdx] ?? null : null;

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-slate-950/82 px-3 py-3 text-slate-100 backdrop-blur-md sm:px-6 sm:py-4">
      {/* TOP BAR: Point Scoreboard + Exact Stats Toggle */}
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-amber-400/50 bg-slate-900/90 px-3 py-1.5 shadow-lg">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <span className="font-display text-xs font-black uppercase tracking-wider text-white sm:text-sm">
              {tr(lang, 'ВИБІР КАРТ ПІДСИЛЕННЯ', 'PICK AN UPGRADE CARD')}
            </span>
            {ds.pointScorerLabel && (
              <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                +1 {tr(lang, 'ОЧКО', 'PT')}: {ds.pointScorerLabel}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-bold">
            {hud.teamScores.map((ts) => (
              <span
                key={ts.teamId}
                className="rounded-lg border px-2 py-1"
                style={{
                  borderColor: `${ts.color}99`,
                  backgroundColor: `${ts.color}22`,
                }}
              >
                {ts.name}: <span className="text-amber-300">{ts.score}</span>/{hud.targetScore}
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleExactStats}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-extrabold transition ${
            showExactStats
              ? 'border-sky-400 bg-sky-500/20 text-sky-200'
              : 'border-slate-700 bg-slate-900/85 text-slate-300 hover:border-slate-500'
          }`}
          title={tr(lang, 'Перемкнути точні відсотки на картах', 'Toggle exact stat numbers on cards')}
        >
          <Hash className="h-3.5 w-3.5" />
          {showExactStats
            ? tr(lang, 'Точні цифри: УВІМК.', 'Exact Numbers: ON')
            : tr(lang, 'Точні цифри: ВИМК.', 'Exact Numbers: OFF')}
        </button>
      </div>

      {/* CENTER STAGE: ROUNDS-STYLE CARD FAN + EXPRESSIVE AVATAR */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center py-2">
        {myTurnSlot ? (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2 text-center">
              <span className="font-display text-sm font-black tracking-wide text-amber-300 sm:text-base">
                {tr(
                  lang,
                  `Оберіть карту (клавіші 1–${myTurnSlot.offers.length} або клік)`,
                  `Choose a card (keys 1–${myTurnSlot.offers.length} or click)`
                )}
              </span>
              {myTurnSlot.totalPicks > 1 && (
                <span className="rounded-md bg-purple-600/90 px-2 py-0.5 font-mono text-xs font-black text-white shadow">
                  {tr(lang, 'ВИБІР', 'PICK')} {myTurnSlot.totalPicks - myTurnSlot.picksRemaining + 1}/
                  {myTurnSlot.totalPicks} ·{' '}
                  {ds.multiPickMode === 'same_hand'
                    ? tr(lang, 'З 1 колоди', 'Same deck')
                    : tr(lang, 'Нова колода', 'Fresh deck')}
                </span>
              )}
            </div>

            {/* SEMICIRCLE FAN OF CARDS */}
            <div className="flex w-full flex-wrap items-end justify-center gap-2.5 px-1 pt-6 pb-3 sm:flex-nowrap sm:gap-3">
              {myTurnSlot.offers.map((card, idx) => {
                const count = myTurnSlot.offers.length;
                const center = (count - 1) / 2;
                const offset = idx - center;
                const isHovered = hoveredIdx === idx;
                const anyHovered = hoveredIdx !== null;
                const rarMeta = DRAFT_RARITY_META[card.rarity];
                const seriesMeta = DRAFT_SERIES_META[card.series];
                const statLines = getCardStatLines(card);
                const topTitle = (card.enName ?? card.name).toUpperCase();

                const restRotate = offset * (count >= 6 ? 4.2 : 5.6);
                const restArcY = offset * offset * (count >= 6 ? 4.5 : 6.5);

                return (
                  <div
                    key={card.id}
                    className="relative flex w-[166px] flex-col items-center transition-all duration-200 sm:w-[190px] lg:w-[205px]"
                    style={{
                      transform: isHovered
                        ? 'translateY(-24px) scale(1.1) rotate(0deg)'
                        : `translateY(${restArcY}px) rotate(${restRotate}deg)`,
                      zIndex: isHovered ? 30 : 10 + (5 - Math.round(Math.abs(offset))),
                      opacity: isHovered ? 1 : anyHovered ? 0.62 : 0.84,
                      filter: isHovered ? 'brightness(1.06) saturate(1.15)' : 'brightness(0.84) saturate(0.82)',
                    }}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    {/* UPPERCASE TITLE ABOVE CARD FRAME (ROUNDS signature!) */}
                    <div
                      className="mb-1.5 max-w-full truncate px-1 text-center font-display text-xs font-black uppercase tracking-widest transition-colors sm:text-[13px]"
                      style={{
                        color: isHovered ? '#FFFFFF' : '#CBD5E1',
                        textShadow: isHovered ? `0 0 14px ${rarMeta.border}` : '0 2px 6px rgba(0,0,0,0.8)',
                      }}
                    >
                      {topTitle}
                    </div>

                    {/* CARD FRAME */}
                    <button
                      type="button"
                      onClick={() => {
                        setHoveredIdx(null);
                        onPickCard(myTurnSlot.tankId, card.id);
                      }}
                      className="group relative flex w-full flex-col overflow-hidden rounded-xl border-2 bg-slate-950 text-left transition-shadow duration-200 focus:outline-none"
                      style={{
                        borderColor: isHovered ? rarMeta.border : `${rarMeta.border}88`,
                        boxShadow: isHovered
                          ? `0 20px 40px -10px rgba(0,0,0,0.85), 0 0 26px ${rarMeta.border}88`
                          : '0 10px 24px -8px rgba(0,0,0,0.75)',
                      }}
                    >
                      {/* Colored Corner Triangle Markers */}
                      <span
                        className="pointer-events-none absolute top-0 left-0 z-10 h-0 w-0 border-t-[14px] border-r-[14px] border-r-transparent"
                        style={{ borderTopColor: rarMeta.border }}
                      />
                      <span
                        className="pointer-events-none absolute top-0 right-0 z-10 h-0 w-0 border-t-[14px] border-l-[14px] border-l-transparent"
                        style={{ borderTopColor: rarMeta.border }}
                      />
                      <span
                        className="pointer-events-none absolute bottom-0 left-0 z-10 h-0 w-0 border-b-[14px] border-r-[14px] border-r-transparent"
                        style={{ borderBottomColor: seriesMeta.color }}
                      />
                      <span
                        className="pointer-events-none absolute right-0 bottom-0 z-10 h-0 w-0 border-b-[14px] border-l-[14px] border-l-transparent"
                        style={{ borderBottomColor: seriesMeta.color }}
                      />

                      {/* UPPER ILLUSTRATED PANEL */}
                      <div
                        className="relative flex h-28 w-full items-center justify-center overflow-hidden sm:h-32"
                        style={{
                          background: `radial-gradient(circle at 50% 35%, ${card.color}EE 0%, ${seriesMeta.color}CC 65%, #0F172A 100%)`,
                        }}
                      >
                        {/* Subtle radial stripes */}
                        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.22)_0%,transparent_70%)]" />
                        {renderCardArtwork(card)}

                        {/* Hotkey number badge */}
                        <span className="absolute top-2 right-2 rounded bg-slate-950/75 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-300">
                          {idx + 1}
                        </span>
                        {/* Series badge */}
                        <span
                          className="absolute bottom-1.5 left-2 rounded px-1.5 py-0.5 font-mono text-[9px] font-black uppercase text-white shadow"
                          style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)' }}
                        >
                          {seriesMeta.short}
                        </span>
                      </div>

                      {/* LOWER DARK STAT PLATE */}
                      <div className="flex min-h-[126px] flex-1 flex-col justify-between bg-slate-950/96 px-3 py-2.5">
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-display text-xs font-extrabold text-white">
                              {card.name}
                            </span>
                            <span
                              className="shrink-0 font-mono text-[9px] font-black uppercase"
                              style={{ color: rarMeta.border }}
                            >
                              {rarMeta.label}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-300">
                            {card.description}
                          </p>
                        </div>

                        {/* Green Positive / Red Negative Stat Lines */}
                        {statLines.length > 0 && (
                          <div className="mt-2 flex flex-col gap-0.5 border-t border-slate-800 pt-1.5 font-mono text-[10px] font-extrabold">
                            {statLines.slice(0, 3).map((sl, si) => (
                              <div
                                key={si}
                                className={`flex items-center gap-1 ${
                                  sl.positive ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                <span>{sl.positive ? '▲' : '▼'}</span>
                                <span className="truncate">
                                  {showExactStats ? sl.exact : sl.qualitative}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          /* Waiting / Scored Point / Spectator View */
          <div className="mb-4 flex max-w-2xl flex-col items-center rounded-2xl border border-slate-700/80 bg-slate-900/90 px-6 py-5 text-center shadow-2xl">
            <div className="font-display text-base font-black text-white sm:text-lg">
              {localScoredPoint
                ? tr(
                    lang,
                    'Ви закрили 1 очко! Суперники обирають карти підсилення...',
                    'You scored 1 point! Opponents are drafting upgrade cards...'
                  )
                : localAlreadyDone
                  ? tr(
                      lang,
                      'Карти обрано! Очікуємо інших учасників...',
                      'Cards locked in! Waiting for other players...'
                    )
                  : currentSpotlitSlot
                    ? `${currentSpotlitSlot.name} ${tr(lang, 'обирає карту...', 'is picking a card...')}`
                    : tr(lang, 'Запуск наступного раунду...', 'Starting next round...')}
            </div>
            {currentSpotlitSlot && currentSpotlitSlot.role === 'bot' && !currentSpotlitSlot.done && (
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {currentSpotlitSlot.offers.map((card) => (
                  <span
                    key={card.id}
                    className="rounded-md border px-2 py-1 text-[11px] font-bold text-slate-200"
                    style={{
                      borderColor: `${DRAFT_RARITY_META[card.rarity].border}99`,
                      backgroundColor: 'rgba(15,23,42,0.85)',
                    }}
                  >
                    {card.enName ?? card.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* EXPRESSIVE TANK AVATAR UNDER THE FAN */}
        <div className="mt-1 flex flex-col items-center">
          <ExpressiveTankAvatar
            color={avatarColor}
            hoveredIdx={hoveredIdx}
            totalOffers={myTurnSlot?.offers.length ?? 5}
            hoveredCard={hoveredCard}
            mood={localScoredPoint ? 'scored' : myTurnSlot ? 'picking' : 'waiting'}
          />
          {hoveredCard && (
            <div className="mt-1 rounded-md border border-slate-700 bg-slate-900/90 px-3 py-1 font-mono text-[11px] font-bold text-amber-200">
              {hoveredCard.name} — {hoveredCard.description}
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM STRIP: Drafters Status + Recent Picks */}
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-slate-800/90 pt-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {ds.queue.map((slot) => (
            <div
              key={slot.tankId}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                slot.done
                  ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200'
                  : 'border-amber-400/70 bg-amber-500/15 text-white'
              }`}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: slot.color }} />
              {slot.role === 'bot' ? <Bot className="h-3 w-3" /> : <User className="h-3 w-3" />}
              <span>{slot.name}</span>
              {slot.done ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Clock className="h-3 w-3 animate-pulse text-amber-300" />
              )}
            </div>
          ))}
        </div>

        {ds.recentPickLog.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {ds.recentPickLog.slice(0, 3).map((entry, idx) => (
              <span
                key={idx}
                className="rounded-md border border-slate-700 bg-slate-900/90 px-2 py-0.5 font-semibold"
              >
                <span style={{ color: entry.color }}>{entry.tankName}:</span>{' '}
                <span className="text-amber-200">{entry.card.name}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
