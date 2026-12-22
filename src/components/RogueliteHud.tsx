import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bomb,
  BarChart3,
  Coins,
  Copy,
  Check,
  Heart,
  KeyRound,
  Maximize2,
  Minimize2,
  Music,
  Navigation,
  Pause,
  Settings,
  Shield,
  Terminal,
  Volume2,
  VolumeX,
  Zap,
  Sparkles,
} from 'lucide-react';
import { QUALITY_META, RARITY_META, RogueliteItem } from '../game/items';
import { getItemSpriteDataUrl } from '../game/itemSprites';
import { AppSettings, tr } from '../game/playerMeta';
import { RogueliteHudSnapshot } from '../game/rogueliteEngine';
import { CURSE_META } from '../game/rogueliteFloor';
import { GraphicsMode } from '../game/tankClasses';

interface RogueliteHudProps {
  hud: RogueliteHudSnapshot;
  settings: AppSettings;
  muted: boolean;
  musicMuted: boolean;
  isFullscreen: boolean;
  graphicsMode: GraphicsMode;
  autoHullTurn: boolean;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onToggleFullscreen: () => void;
  onToggleGraphics: () => void;
  onToggleAutoTurn: () => void;
  onPause: () => void;
  onOpenOptions: () => void;
  onOpenStats: () => void;
  onOpenCheats: () => void;
  onDropBomb: () => void;
  onUseActive: () => void;
  onUseConsumable: () => void;
}

function formatRunTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const d = Math.floor((sec * 10) % 10);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${d}`;
}

function pad2(n: number): string {
  return Math.max(0, Math.floor(n)).toString().padStart(2, '0');
}

type IsaacStatKey =
  | 'moveSpeed'
  | 'fireRate'
  | 'damage'
  | 'range'
  | 'bulletSpeed'
  | 'luck'
  | 'crit'
  | 'armor'
  | 'ricochet'
  | 'turretTraverse';

interface StatDeltaEntry {
  delta: number;
  expiresAt: number;
}

const StatGlyph: React.FC<{ kind: IsaacStatKey }> = ({ kind }) => {
  switch (kind) {
    case 'moveSpeed':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" fill="none">
          <path d="M3 12L8 4L13 12M5.5 12L8 8L10.5 12" stroke="#2DD4BF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'fireRate':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" fill="none">
          <path d="M2.5 5H10M2.5 8H13.5M2.5 11H11.5" stroke="#38BDF8" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'damage':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" fill="none">
          <path d="M8 1.5L10.2 5.2L14.5 6L11.3 8.9L12.1 13.5L8 11.3L3.9 13.5L4.7 8.9L1.5 6L5.8 5.2L8 1.5Z" fill="#EF4444" stroke="#090D16" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );
    case 'range':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" fill="none">
          <path d="M2.5 8H13.5M10.5 5L13.5 8L10.5 11M5.5 5L2.5 8L5.5 11" stroke="#A78BFA" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'bulletSpeed':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" fill="none">
          <path d="M3 8H12.5M9.5 4.5L13 8L9.5 11.5" stroke="#FBBF24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'luck':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" fill="none">
          <path d="M8 1.5L9.8 6.2L14.5 8L9.8 9.8L8 14.5L6.2 9.8L1.5 8L6.2 6.2L8 1.5Z" fill="#4ADE80" stroke="#090D16" strokeWidth="1" strokeLinejoin="round" />
        </svg>
      );
    case 'crit':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" fill="none">
          <circle cx="8" cy="8" r="4.5" stroke="#FB923C" strokeWidth="1.6" />
          <path d="M8 1.5V4M8 12V14.5M1.5 8H4M12 8H14.5" stroke="#FB923C" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8" cy="8" r="1.4" fill="#FEF08A" />
        </svg>
      );
    case 'armor':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" fill="none">
          <path d="M8 1.8L13 4V8.2C13 11.2 10.9 13.4 8 14.4C5.1 13.4 3 11.2 3 8.2V4L8 1.8Z" fill="#3B82F6" fillOpacity="0.45" stroke="#93C5FD" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'ricochet':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" fill="none">
          <path d="M2 12L7.5 4L13.5 9.5M10.5 9.5H13.5V6.5" stroke="#FACC15" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'turretTraverse':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" fill="none">
          <path d="M13 8A5 5 0 1 1 11.4 4.3" stroke="#06B6D4" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M11.6 1.8V4.6H8.8" stroke="#06B6D4" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="8" cy="8" r="1.6" fill="#67E8F9" />
        </svg>
      );
  }
};

export const RogueliteHud: React.FC<RogueliteHudProps> = ({
  hud,
  settings,
  muted,
  musicMuted,
  isFullscreen,
  autoHullTurn,
  onToggleMute,
  onToggleMusic,
  onToggleFullscreen,
  onToggleAutoTurn,
  onPause,
  onOpenOptions,
  onOpenStats,
  onOpenCheats,
  onDropBomb,
  onUseActive,
  onUseConsumable,
}) => {
  const lang = settings.language;
  const [copied, setCopied] = useState(false);
  const [hoveredItem, setHoveredItem] = useState<RogueliteItem | null>(null);
  const [deltas, setDeltas] = useState<Partial<Record<IsaacStatKey, StatDeltaEntry>>>({});

  // Normalize key stats cleanly to Isaac-like readable 2-decimal scales
  const currentStatValues = useMemo<Record<IsaacStatKey, number>>(
    () => ({
      moveSpeed: Number((hud.stats.moveSpeed / 145).toFixed(2)),
      fireRate: Number(hud.stats.fireRate.toFixed(2)),
      damage: Number(hud.stats.damage.toFixed(2)),
      range: Number((hud.stats.range / 100).toFixed(2)),
      bulletSpeed: Number((hud.stats.bulletSpeed / 340).toFixed(2)),
      luck: Number(hud.stats.luck.toFixed(2)),
      crit: Number((hud.stats.critChance * 100).toFixed(1)),
      armor: Number((hud.stats.armor * 100).toFixed(1)),
      ricochet: hud.stats.ricochet,
      turretTraverse: Number((hud.stats.turretTraverse ?? 1).toFixed(2)),
    }),
    [hud.stats]
  );

  const prevStatsRef = useRef<Record<IsaacStatKey, number> | null>(null);

  // Detect any stat change from pickups/items and display 1.5s green/red delta indicators!
  useEffect(() => {
    const prev = prevStatsRef.current;
    if (prev) {
      const now = Date.now();
      const updates: Partial<Record<IsaacStatKey, StatDeltaEntry>> = {};
      let changed = false;
      (Object.keys(currentStatValues) as IsaacStatKey[]).forEach((k) => {
        const diff = Number((currentStatValues[k] - prev[k]).toFixed(2));
        if (Math.abs(diff) >= 0.01) {
          updates[k] = { delta: diff, expiresAt: now + 1600 };
          changed = true;
        }
      });
      if (changed) {
        setDeltas((old) => ({ ...old, ...updates }));
      }
    }
    prevStatsRef.current = currentStatValues;
  }, [currentStatValues]);

  // Auto-prune expired stat delta indicators smoothly
  useEffect(() => {
    if (Object.keys(deltas).length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setDeltas((cur) => {
        const next: Partial<Record<IsaacStatKey, StatDeltaEntry>> = {};
        let kept = false;
        (Object.keys(cur) as IsaacStatKey[]).forEach((k) => {
          const entry = cur[k];
          if (entry && entry.expiresAt > now) {
            next[k] = entry;
            kept = true;
          }
        });
        return kept ? next : {};
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [deltas]);

  const handleCopySeed = () => {
    try {
      navigator.clipboard?.writeText(hud.seed);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      // ignore
    }
  };

  // Hearts + Soul shields
  const redHeartSlots = Math.ceil(hud.stats.maxHp / 2);
  const soulHeartSlots = Math.ceil(hud.stats.soulHp / 2);
  const activeMax = hud.activeItem?.maxCharges ?? 1;
  const activeReady = !!hud.activeItem && hud.activeCharges >= activeMax;

  // Scalable military minimap sizing (Small / Medium / Large from Options)
  const mapScale =
    settings.minimapSize === 'small' ? 0.8 : settings.minimapSize === 'large' ? 1.28 : 1.0;
  const cellW = Math.round(17 * mapScale);
  const cellH = Math.round(12 * mapScale);
  const visibleRooms = hud.minimap.filter((r) => r.revealed || r.visited);
  const minGx = visibleRooms.length ? Math.min(...visibleRooms.map((r) => r.gx)) : 0;
  const maxGx = visibleRooms.length ? Math.max(...visibleRooms.map((r) => r.gx)) : 0;
  const minGy = visibleRooms.length ? Math.min(...visibleRooms.map((r) => r.gy)) : 0;
  const maxGy = visibleRooms.length ? Math.max(...visibleRooms.map((r) => r.gy)) : 0;
  const mapW = Math.max(Math.round(86 * mapScale), (maxGx - minGx + 1) * cellW + 10);
  const mapH = Math.max(Math.round(56 * mapScale), (maxGy - minGy + 1) * cellH + 10);

  const leftStatRows: Array<{
    key: IsaacStatKey;
    label: string;
    display: string;
    isPercent?: boolean;
    isMult?: boolean;
  }> = [
    { key: 'moveSpeed', label: tr(lang, 'Швидкість', 'Speed'), display: currentStatValues.moveSpeed.toFixed(2) },
    { key: 'fireRate', label: tr(lang, 'Темп стрільби', 'Tears/Rate'), display: currentStatValues.fireRate.toFixed(2) },
    { key: 'damage', label: tr(lang, 'Урон', 'Damage'), display: currentStatValues.damage.toFixed(2) },
    { key: 'range', label: tr(lang, 'Дальність', 'Range'), display: currentStatValues.range.toFixed(2) },
    { key: 'bulletSpeed', label: tr(lang, 'Швидк. снаряду', 'Shot Speed'), display: currentStatValues.bulletSpeed.toFixed(2) },
    { key: 'turretTraverse', label: tr(lang, 'Поворот башти', 'Turret Traverse'), display: `${currentStatValues.turretTraverse.toFixed(2)}×`, isMult: true },
    { key: 'luck', label: tr(lang, 'Удача', 'Luck'), display: currentStatValues.luck.toFixed(2) },
    { key: 'crit', label: tr(lang, 'Крит', 'Crit'), display: `${currentStatValues.crit.toFixed(1)}%`, isPercent: true },
    { key: 'armor', label: tr(lang, 'Броня', 'Armor'), display: `${currentStatValues.armor.toFixed(0)}%`, isPercent: true },
    { key: 'ricochet', label: tr(lang, 'Рикошети', 'Ricochet'), display: `${currentStatValues.ricochet}` },
  ];

  // Unified transparent sprite list for collected artifacts on right side
  const artifactSprites = useMemo(
    () =>
      hud.collectedItems.map((item, idx) => ({
        item,
        key: `${item.id}_${idx}`,
        src: getItemSpriteDataUrl(item),
      })),
    [hud.collectedItems]
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-3">
      {/* TOP BAR: Left (Hearts + Vertical Resources) | Center (Zone/Timer/Seed) | Right (Controls + Military Minimap) */}
      <div className="flex items-start justify-between gap-2">
        {/* TOP-LEFT: Minimalist Transparent Hearts & Vertical Resource Stack (Isaac style) */}
        <div className="pointer-events-auto flex flex-col items-start gap-1.5">
          {/* Hearts + Shield Cells Row (NO heavy opaque box!) */}
          {hud.floorCurse === 'unknown_hp' ? (
            <div
              className="flex items-center gap-1.5 pl-0.5"
              title={
                hud.hullStatusBadge
                  ? tr(lang, 'Детектор Обшивки: приблизний стан броні', 'Hull Detector: approximate armor state')
                  : tr(lang, 'Прокляття Невідомого HP: дим (<2 ♥) та іскри (≤0.5 ♥) показують стан танка', 'Unknown HP Curse: watch smoke (<2 ♥) and sparks (≤0.5 ♥)')
              }
            >
              {hud.hullStatusBadge ? (
                <div
                  className={`flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-black shadow ${
                    hud.hullStatusBadge === 'green'
                      ? 'border-emerald-400/80 bg-emerald-950/80 text-emerald-300'
                      : hud.hullStatusBadge === 'yellow'
                        ? 'border-amber-400/80 bg-amber-950/80 text-amber-300'
                        : 'border-rose-500/90 bg-rose-950/85 text-rose-300 animate-pulse'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      hud.hullStatusBadge === 'green'
                        ? 'bg-emerald-400'
                        : hud.hullStatusBadge === 'yellow'
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                    }`}
                  />
                  <span>
                    {hud.hullStatusBadge === 'green'
                      ? tr(lang, 'Обшивка: СПРАВНА', 'Hull: INTACT')
                      : hud.hullStatusBadge === 'yellow'
                        ? tr(lang, 'Обшивка: ПОШКОДЖЕНА', 'Hull: DAMAGED')
                        : tr(lang, 'Обшивка: КРИТИЧНА', 'Hull: CRITICAL')}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1 rounded-md border border-fuchsia-400/75 bg-slate-950/75 px-2 py-0.5 font-mono text-xs font-black text-fuchsia-300 shadow">
                  <Heart className="h-4 w-4 fill-fuchsia-500/40 text-fuchsia-300" strokeWidth={2.2} />
                  <span className="animate-pulse">? HP</span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-0.5 pl-0.5">
              {Array.from({ length: redHeartSlots }).map((_, idx) => {
                const hpForSlot = hud.stats.hp - idx * 2;
                const full = hpForSlot >= 2;
                const half = hpForSlot === 1;
                return (
                  <div key={`rh_${idx}`} className="relative h-5 w-5 drop-shadow-[0_1.5px_1.5px_rgba(0,0,0,0.9)]">
                    <Heart
                      className={`h-5 w-5 ${full ? 'fill-red-500 text-slate-950' : 'fill-slate-900/75 text-slate-950'}`}
                      strokeWidth={2.2}
                    />
                    {half && (
                      <div className="absolute inset-0 w-1/2 overflow-hidden">
                        <Heart className="h-5 w-5 fill-red-500 text-slate-950" strokeWidth={2.2} />
                      </div>
                    )}
                  </div>
                );
              })}
              {Array.from({ length: soulHeartSlots }).map((_, idx) => {
                const sForSlot = hud.stats.soulHp - idx * 2;
                const full = sForSlot >= 2;
                return (
                  <Shield
                    key={`sh_${idx}`}
                    className={`h-5 w-5 drop-shadow-[0_1.5px_1.5px_rgba(0,0,0,0.9)] ${
                      full ? 'fill-sky-400 text-slate-950' : 'fill-sky-300/60 text-slate-950'
                    }`}
                    strokeWidth={2.2}
                  />
                );
              })}
            </div>
          )}

          {/* Vertical Resource Column (Coins / Bombs / Keys with bold 2-digit white counters) */}
          <div className="hud-text-shadow flex flex-col gap-0.5 pl-0.5 font-mono text-sm font-extrabold leading-tight tabular-nums text-white">
            <div className="flex items-center gap-1.5" title={tr(lang, 'Монети', 'Coins')}>
              <Coins className="h-4 w-4 text-amber-400 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" />
              <span>{pad2(hud.coins)}</span>
            </div>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDropBomb();
              }}
              className="flex items-center gap-1.5 text-left transition hover:scale-105"
              title={tr(lang, 'Міни / Бомби (E)', 'Bombs (E)')}
            >
              <Bomb className="h-4 w-4 text-slate-200 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" />
              <span>{pad2(hud.bombs)}</span>
            </button>
            <div className="flex items-center gap-1.5" title={tr(lang, 'Ключі', 'Keys')}>
              <KeyRound className="h-4 w-4 text-sky-300 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" />
              <span>{pad2(hud.keys)}</span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <span className="rounded bg-red-600/85 px-1.5 py-0.5 text-[10px] text-white shadow">
                З{hud.zoneNumber}·П{hud.floorNumber}
              </span>
              <span className="text-[11px] text-slate-200">{hud.heroName}</span>
            </div>
            {hud.floorCurse !== 'none' && hud.floorCurseLabel && (
              <div
                className="mt-0.5 inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-black shadow backdrop-blur-[2px]"
                style={{
                  borderColor: CURSE_META[hud.floorCurse].color,
                  backgroundColor: 'rgba(9, 13, 22, 0.78)',
                  color: CURSE_META[hud.floorCurse].color,
                }}
                title={hud.floorCurseDesc ?? CURSE_META[hud.floorCurse].desc}
              >
                <span>
                  {hud.floorCurse === 'blindness'
                    ? '☠'
                    : hud.floorCurse === 'confusion'
                      ? '🌀'
                      : hud.floorCurse === 'xl'
                        ? '★'
                        : hud.floorCurse === 'blackout'
                          ? '◐'
                          : '?'}
                </span>
                <span>{hud.floorCurseLabel}</span>
              </div>
            )}
          </div>

          {/* Active (Q), Consumable (F), Ghost Shift */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {hud.heroId === 'ghost' && (
              <span
                className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums shadow ${
                  hud.phaseShiftCooldown <= 0.05
                    ? 'border-violet-300 bg-violet-600/90 text-white'
                    : 'border-slate-700 bg-slate-900/75 text-slate-300'
                }`}
              >
                {hud.phaseShiftCooldown <= 0.05
                  ? 'SHIFT: OK'
                  : `SHIFT ${hud.phaseShiftCooldown.toFixed(1)}s`}
              </span>
            )}

            {hud.activeItem && (
              <button
                type="button"
                onClick={onUseActive}
                className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-left text-[11px] font-bold backdrop-blur-[2px] transition ${
                  activeReady
                    ? 'border-amber-400 bg-amber-500/25 text-white shadow-[0_0_10px_rgba(245,158,11,0.35)]'
                    : 'border-slate-600/80 bg-slate-900/65 text-slate-300'
                }`}
                title={hud.activeItem.description}
              >
                <Zap className="h-3.5 w-3.5 shrink-0" style={{ color: hud.activeItem.color }} />
                <span className="max-w-[92px] truncate">{hud.activeItem.name.split(':')[0]}</span>
                <span className="font-mono text-[10px] tabular-nums">
                  {hud.activeCharges}/{activeMax}
                </span>
                <span className="hidden rounded bg-slate-950/90 px-1 font-mono text-[9px] text-amber-300 sm:inline">
                  Q
                </span>
              </button>
            )}

            {hud.consumable && (
              <button
                type="button"
                onClick={onUseConsumable}
                className="flex items-center gap-1.5 rounded-lg border border-emerald-400/70 bg-slate-900/70 px-2 py-1 text-[11px] font-bold text-emerald-200 backdrop-blur-[2px]"
                title={hud.consumable.description}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="max-w-[85px] truncate">{hud.consumable.name}</span>
                <span className="hidden rounded bg-slate-950/90 px-1 font-mono text-[9px] text-emerald-300 sm:inline">
                  F
                </span>
              </button>
            )}
          </div>
        </div>

        {/* TOP-CENTER: Translucent Location / Timer / Seed */}
        <div
          className="hud-text-shadow pointer-events-auto hidden items-center gap-2 rounded-lg bg-slate-950/45 px-3 py-1 text-xs text-slate-100 backdrop-blur-[2px] md:flex"
          title={`Зона ${hud.zoneNumber}: ${hud.locationName} (${hud.subZoneName})`}
        >
          <span className="font-bold">{hud.locationName}</span>
          <span className="text-slate-400">·</span>
          <span className="font-mono font-bold tabular-nums text-sky-300">
            {formatRunTime(hud.runTime)}
          </span>
          <span className="text-slate-400">·</span>
          <button
            type="button"
            onClick={handleCopySeed}
            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-amber-300 hover:text-amber-200"
            title={tr(lang, 'Скопіювати сід', 'Copy Seed')}
          >
            <span>#{hud.seed}</span>
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          </button>
        </div>

        {/* TOP-RIGHT: Compact Action Buttons + Translucent Dark Military Minimap */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleAutoTurn}
              className={`flex h-7 items-center gap-1 rounded-md border px-2 text-[10px] font-bold backdrop-blur-[2px] ${
                autoHullTurn
                  ? 'border-sky-400 bg-sky-600/80 text-white'
                  : 'border-slate-600/80 bg-slate-900/75 text-slate-300'
              }`}
              title={tr(lang, 'Авто-поворот корпусу', 'Auto Hull Turn')}
            >
              <Navigation className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onOpenStats}
              className="flex h-7 items-center gap-1 rounded-md border border-slate-600/80 bg-slate-900/75 px-2 text-[10px] font-bold text-slate-200 backdrop-blur-[2px] hover:border-slate-400"
              title={tr(lang, 'Детальна статистика (Tab)', 'Detailed Stats (Tab)')}
            >
              <BarChart3 className="h-3.5 w-3.5 text-sky-400" />
              <span className="font-mono">{hud.collectedItems.length}</span>
            </button>
            <button
              type="button"
              onClick={onOpenCheats}
              className={`flex h-7 items-center gap-1 rounded-md border px-2 text-[10px] font-bold backdrop-blur-[2px] ${
                hud.godMode
                  ? 'border-amber-300 bg-amber-500 text-slate-950'
                  : 'border-slate-600/80 bg-slate-900/75 text-slate-200 hover:border-purple-400'
              }`}
              title={tr(lang, 'Чіти / Спавн (F2)', 'Cheats (F2)')}
            >
              <Terminal className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenOptions}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-600/80 bg-slate-900/75 text-sky-300 backdrop-blur-[2px] hover:border-sky-400"
              title={tr(lang, 'Налаштування', 'Options')}
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleMusic}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-600/80 bg-slate-900/75 text-slate-200 backdrop-blur-[2px]"
              title={tr(lang, 'Музика', 'Music')}
            >
              <Music className={`h-3.5 w-3.5 ${musicMuted ? 'text-slate-500' : 'text-sky-400'}`} />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-600/80 bg-slate-900/75 text-slate-200 backdrop-blur-[2px]"
              title={tr(lang, 'Звуки (M)', 'SFX (M)')}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-400" />}
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-600/80 bg-slate-900/75 text-slate-200 backdrop-blur-[2px]"
              title={tr(lang, 'Повний екран', 'Fullscreen')}
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-600/80 bg-slate-900/85 text-white backdrop-blur-[2px] hover:border-amber-400"
              title={tr(lang, 'Пауза (Esc)', 'Pause (Esc)')}
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Translucent Dark Military Minimap on Grid (Isaac-style gray current / darker unvisited) */}
          <div className="rounded-lg border border-slate-600/70 bg-slate-950/62 p-1.5 shadow-lg backdrop-blur-[2px]">
            <div
              className="relative overflow-hidden rounded border border-slate-700/60"
              style={{
                width: mapW,
                height: mapH,
                backgroundImage:
                  'linear-gradient(to right, rgba(148,163,184,0.1) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.1) 1px, transparent 1px)',
                backgroundSize: `${cellW}px ${cellH}px`,
              }}
            >
              {hud.minimap.map((r) => {
                if (!r.revealed && !r.visited) return null;
                const baseX = (r.gx - minGx) * cellW + 4;
                const baseY = (r.gy - minGy) * cellH + 4;
                let rw = Math.round(13 * mapScale);
                let rh = Math.round(9 * mapScale);
                let ox = 0;
                let oy = 0;
                if (r.shape === 'narrow') {
                  rh = Math.round(6 * mapScale);
                  oy = Math.round(1.5 * mapScale);
                } else if (r.shape === '1x2') {
                  rw = Math.round(10 * mapScale);
                  rh = Math.round(10 * mapScale);
                  ox = Math.round(1.5 * mapScale);
                }

                // Current room = crisp light gray, visited = medium slate, unvisited = dark muted slate
                let bg = r.current
                  ? 'rgba(226, 232, 240, 0.92)'
                  : r.visited
                    ? 'rgba(100, 116, 139, 0.72)'
                    : 'rgba(30, 41, 59, 0.72)';
                let borderCol = r.current
                  ? '#FFFFFF'
                  : r.visited
                    ? 'rgba(203, 213, 225, 0.7)'
                    : 'rgba(100, 116, 139, 0.45)';

                if (!r.current) {
                  if (r.type === 'boss') {
                    bg = 'rgba(185, 28, 28, 0.78)';
                    borderCol = '#FCA5A5';
                  } else if (r.type === 'mini_boss') {
                    bg = 'rgba(153, 27, 27, 0.72)';
                    borderCol = '#FDBA74';
                  } else if (r.type === 'treasure') {
                    bg = 'rgba(217, 119, 6, 0.78)';
                    borderCol = '#FDE047';
                  } else if (r.type === 'shop') {
                    bg = 'rgba(2, 132, 199, 0.72)';
                    borderCol = '#7DD3FC';
                  } else if (r.type === 'secret' || r.type === 'super_secret' || r.type === 'ultra_secret') {
                    bg = r.type === 'ultra_secret' ? 'rgba(190, 18, 60, 0.72)' : 'rgba(126, 34, 206, 0.68)';
                    borderCol = r.type === 'ultra_secret' ? '#FDA4AF' : '#D8B4FE';
                  } else if (r.type === 'orbital_beacon') {
                    bg = 'rgba(14, 165, 233, 0.72)';
                    borderCol = '#BAE6FD';
                  } else if (r.type === 'archive') {
                    bg = 'rgba(180, 83, 9, 0.72)';
                    borderCol = '#FDE68A';
                  } else if (r.type === 'minefield') {
                    bg = 'rgba(234, 88, 12, 0.72)';
                    borderCol = '#FED7AA';
                  } else if (r.type === 'angel') {
                    bg = 'rgba(6, 182, 212, 0.7)';
                    borderCol = '#A5F3FC';
                  } else if (r.type === 'devil') {
                    bg = 'rgba(159, 18, 57, 0.78)';
                    borderCol = '#FDA4AF';
                  }
                }

                return (
                  <div
                    key={r.id}
                    className="absolute flex items-center justify-center rounded-[2px] text-[8px] font-black leading-none"
                    style={{
                      left: baseX + ox,
                      top: baseY + oy,
                      width: rw,
                      height: rh,
                      backgroundColor: bg,
                      border: `1px solid ${borderCol}`,
                    }}
                  >
                    {r.type === 'boss' && <span className="text-[8px] text-red-100">☠</span>}
                    {r.type === 'mini_boss' && <span className="text-[8px] text-orange-100">⚔</span>}
                    {r.type === 'treasure' && <span className="text-[8px] text-amber-100">★</span>}
                    {r.type === 'shop' && <span className="text-[8px] text-sky-100">₴</span>}
                    {r.type === 'secret' && <span className="text-[8px] text-purple-100">?</span>}
                    {r.type === 'super_secret' && <span className="text-[8px] text-purple-100">✦</span>}
                    {r.type === 'ultra_secret' && <span className="text-[8px] text-rose-100">◈</span>}
                    {r.type === 'orbital_beacon' && <span className="text-[8px] text-sky-100">◉</span>}
                    {r.type === 'archive' && <span className="text-[8px] text-amber-100">▤</span>}
                    {r.type === 'minefield' && <span className="text-[8px] text-orange-100">✹</span>}
                    {r.type === 'angel' && <span className="text-[8px] text-cyan-100">✦</span>}
                    {r.type === 'devil' && <span className="text-[8px] text-rose-100">☠</span>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* LEFT SIDE: Fully Transparent Isaac-Style Vertical Live Stats with 1.5s Green/Red Delta Indicators */}
      {settings.showLeftStats && (
        <button
          type="button"
          onClick={onOpenStats}
          className="hud-text-shadow pointer-events-auto fixed left-2.5 top-[56%] hidden -translate-y-1/2 flex-col gap-1 bg-transparent p-0 text-left font-mono text-[12px] font-extrabold tabular-nums text-white sm:flex"
          title={tr(lang, 'Натисніть для повної статистики (Tab)', 'Click for detailed stats (Tab)')}
        >
          {leftStatRows.map((row) => {
            const dEntry = deltas[row.key];
            const dVal = dEntry ? dEntry.delta : 0;
            const hasDelta = Math.abs(dVal) >= 0.01;
            const suffix = row.isPercent ? '%' : row.isMult ? '×' : '';
            const deltaStr =
              dVal > 0
                ? `+${row.key === 'ricochet' ? dVal : dVal.toFixed(row.isPercent ? 1 : 2)}${suffix}`
                : `${row.key === 'ricochet' ? dVal : dVal.toFixed(row.isPercent ? 1 : 2)}${suffix}`;
            return (
              <div key={row.key} className="flex items-center gap-1.5 leading-none" title={row.label}>
                <StatGlyph kind={row.key} />
                <span className="min-w-[38px] text-white/95">{row.display}</span>
                {hasDelta && (
                  <span
                    className={`animate-pulse text-[11px] font-black ${
                      dVal > 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {deltaStr}
                  </span>
                )}
              </div>
            );
          })}

          {hud.activeSynergies && hud.activeSynergies.length > 0 && (
            <div className="mt-1 flex flex-col gap-0.5 text-[10px] font-extrabold text-amber-300">
              {hud.activeSynergies.slice(0, 3).map((syn) => (
                <span key={syn} className="max-w-[115px] truncate">
                  ⚡ {syn}
                </span>
              ))}
            </div>
          )}
        </button>
      )}

      {/* RIGHT SIDE (below minimap): Transparent Outlined Collected Artifact Sprites Grid with Hover Tooltip */}
      {settings.showRightArtifacts && artifactSprites.length > 0 && (
        <div className="pointer-events-auto fixed right-2.5 top-[150px] hidden max-h-[58vh] flex-col items-end gap-1 overflow-y-auto sm:flex">
          <div className="grid grid-cols-3 gap-0.5">
            {artifactSprites.slice(-24).map(({ item, key, src }) => (
              <div
                key={key}
                onMouseEnter={() => setHoveredItem(item)}
                onMouseLeave={() => setHoveredItem((cur) => (cur?.id === item.id ? null : cur))}
                className="flex h-7 w-7 cursor-help items-center justify-center transition hover:scale-125"
              >
                <img
                  src={src}
                  alt={item.name}
                  className="h-7 w-7 object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]"
                />
              </div>
            ))}
          </div>

          {hoveredItem && (
            <div className="mt-1 max-w-[200px] rounded-lg border border-slate-600/85 bg-slate-950/92 px-2.5 py-1.5 text-right text-[11px] text-slate-100 shadow-xl backdrop-blur-sm">
              <div className="font-display text-[11px] font-extrabold" style={{ color: hoveredItem.color }}>
                {hoveredItem.name}
              </div>
              <div className="mt-0.5 text-[10px] leading-snug text-slate-300">
                {hoveredItem.description}
              </div>
            </div>
          )}
        </div>
      )}

      {/* BOTTOM AREA: Pedestal Tooltip / Pickup Toast / Boss HP Bar */}
      <div className="flex flex-col items-center gap-2 pb-1">
        {hud.nearbyItem && (
          <div className="max-w-sm rounded-xl border border-slate-600/80 bg-slate-950/86 px-3.5 py-2 text-center text-slate-100 shadow-xl backdrop-blur-sm">
            <div className="flex items-center justify-center gap-2 text-xs font-bold">
              {hud.nearbyItem.blinded ? (
                <span className="rounded bg-purple-700 px-1.5 py-0.5 font-mono text-[9px] font-black text-white">
                  ?
                </span>
              ) : (
                <span
                  className="rounded px-1.5 py-0.5 font-mono text-[9px] font-black text-white"
                  style={{ backgroundColor: QUALITY_META[hud.nearbyItem.item.quality].border }}
                >
                  {QUALITY_META[hud.nearbyItem.item.quality].short}
                </span>
              )}
              <span>
                {hud.nearbyItem.blinded
                  ? hud.nearbyItem.hintLabel || tr(lang, 'Невідомий артефакт', 'Unknown Artifact')
                  : hud.nearbyItem.item.name}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-300">
              {hud.nearbyItem.blinded
                ? tr(lang, 'Прокляття Сліпоти приховує предмет до підбору.', 'Curse of Blindness conceals this item until picked up.')
                : hud.nearbyItem.item.description}
            </div>
            {hud.nearbyItem.heartCost > 0 ? (
              <div
                className={`mt-0.5 font-mono text-[11px] font-bold ${
                  hud.nearbyItem.canAfford ? 'text-rose-400' : 'text-slate-400'
                }`}
              >
                {hud.onlySoulHearts
                  ? `−${hud.nearbyItem.heartCost} ⛨`
                  : `−${hud.nearbyItem.heartCost} ♥`}
              </div>
            ) : hud.nearbyItem.cost > 0 ? (
              <div
                className={`mt-0.5 font-mono text-[11px] font-bold ${
                  hud.nearbyItem.cost < hud.nearbyItem.item.price
                    ? 'text-rose-400'
                    : hud.nearbyItem.canAfford
                      ? 'text-white'
                      : 'text-rose-400'
                }`}
              >
                {tr(lang, 'Ціна:', 'Price:')} {hud.nearbyItem.cost}₴
              </div>
            ) : null}
          </div>
        )}

        {hud.pickupBanner && (
          <div className="rounded-xl border border-amber-400/70 bg-slate-950/88 px-4 py-2 text-center shadow-2xl backdrop-blur-sm">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {hud.pickupBanner.category} · {RARITY_META[hud.pickupBanner.rarity].label}
            </div>
            <div className="font-display text-sm font-extrabold" style={{ color: hud.pickupBanner.color }}>
              {hud.pickupBanner.name}
            </div>
            <div className="text-xs text-slate-300">{hud.pickupBanner.desc}</div>
          </div>
        )}

        {hud.boss && (
          <div className="w-full max-w-md rounded-xl border border-rose-500/75 bg-slate-950/85 px-3 py-2 shadow-2xl backdrop-blur-sm">
            <div className="mb-1 flex items-center justify-between text-xs font-bold">
              <span className="font-display tracking-tight text-rose-400">{hud.boss.name}</span>
              <span className="font-mono tabular-nums text-slate-300">
                {Math.ceil(hud.boss.hp)} / {Math.ceil(hud.boss.maxHp)}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full border border-slate-700 bg-slate-900">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%`,
                  backgroundColor: hud.boss.color,
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
