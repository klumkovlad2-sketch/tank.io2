import React from 'react';
import {
  Crosshair,
  Heart,
  Maximize2,
  Minimize2,
  Moon,
  Navigation,
  Pause,
  RefreshCw,
  Shield,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { GraphicsMode, getTankClass } from '../game/tankClasses';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  isFullscreen: boolean;
  graphicsMode: GraphicsMode;
  autoHullTurn: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleGraphics: () => void;
  onToggleAutoTurn: () => void;
  onPause: () => void;
  onNewMap: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  isFullscreen,
  graphicsMode,
  autoHullTurn,
  onToggleMute,
  onToggleFullscreen,
  onToggleGraphics,
  onToggleAutoTurn,
  onPause,
  onNewMap,
}) => {
  const topEntries = hud.scoreboard.slice(0, hud.mode === 'teams' ? 4 : 5);
  const fx = hud.playerEffects;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-1.5 px-2.5 pt-2 sm:px-4 sm:pt-3"
      style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}
    >
      <div className="flex items-start justify-between gap-2">
        {/* Left: Scoreboard Strip */}
        <div className="ink-card-sm pointer-events-auto flex max-w-[calc(100%-132px)] flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2.5 py-1.5 sm:px-3.5 sm:py-2">
          {topEntries.map((entry) => (
            <div
              key={entry.id}
              className={`flex items-center gap-1.5 whitespace-nowrap ${
                !entry.alive ? 'opacity-50' : ''
              }`}
            >
              <span
                className="inline-block h-3 w-3 shrink-0 rounded-[3px] border border-[var(--border-btn)]"
                style={{ backgroundColor: entry.color }}
              />
              <span
                className={`text-xs sm:text-sm ${
                  entry.isPlayer ? 'font-bold text-[var(--text-main)]' : 'font-medium text-[var(--text-muted)]'
                }`}
              >
                {entry.name}
              </span>
              <span className="font-mono text-xs font-bold tabular-nums text-[var(--text-main)] sm:text-sm">
                {entry.score}
              </span>
            </div>
          ))}
          <span className="hidden text-xs text-[var(--text-muted)] sm:inline">/ {hud.targetScore}</span>
        </div>

        {/* Right: Actions */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onToggleGraphics}
            className="ui-btn flex h-8 w-8 items-center justify-center rounded-lg shadow-[2px_2px_0px_var(--shadow-color)]"
            title={graphicsMode === 'grim' ? 'Світла графіка' : 'Графіка: Поле бою'}
            aria-label="Змінити графіку"
          >
            {graphicsMode === 'grim' ? (
              <Moon className="h-4 w-4 text-amber-400" />
            ) : (
              <Sun className="h-4 w-4 text-amber-500" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleAutoTurn}
            className={`flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-bold shadow-[2px_2px_0px_var(--shadow-color)] ${
              autoHullTurn ? 'ink-btn-flat bg-[#2563EB] text-white' : 'ui-btn'
            }`}
            title={`Авто-поворот корпусу: ${autoHullTurn ? 'ВКЛ' : 'ВИКЛ'}`}
            aria-label="Авто-поворот корпусу"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span className="hidden whitespace-nowrap sm:inline">Авто-поворот</span>
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="ui-btn flex h-8 w-8 items-center justify-center rounded-lg shadow-[2px_2px_0px_var(--shadow-color)]"
            title={isFullscreen ? 'Вийти з повного екрану' : 'Повний екран'}
            aria-label={isFullscreen ? 'Вийти з повного екрану' : 'Повний екран'}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onNewMap}
            className="ui-btn flex h-9 w-9 items-center justify-center rounded-lg shadow-[2px_2px_0px_var(--shadow-color)]"
            title="Нова карта"
            aria-label="Нова карта"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className={`flex h-9 w-9 items-center justify-center rounded-lg shadow-[2px_2px_0px_var(--shadow-color)] ${
              muted ? 'ui-btn-muted' : 'ui-btn'
            }`}
            title={muted ? 'Увімкнути звук' : 'Вимкнути звук'}
            aria-label={muted ? 'Увімкнути звук' : 'Вимкнути звук'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            className="ui-btn flex h-9 w-9 items-center justify-center rounded-lg shadow-[2px_2px_0px_var(--shadow-color)]"
            title="Пауза"
            aria-label="Пауза"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Sub-row: Compact Player Ammo + Active Bonuses */}
      <div className="flex flex-wrap items-center gap-2 px-0.5 text-xs">
        <div className="flex items-center gap-1 rounded-md border border-[var(--border-btn)] bg-[var(--bg-panel)] px-2 py-0.5">
          {Array.from({ length: hud.playerMaxAmmo }).map((_, i) => (
            <span
              key={i}
              className={`h-2.5 w-2.5 rounded-full border border-[var(--border-btn)] transition-colors ${
                i < hud.playerAmmo ? 'bg-[var(--text-main)]' : 'bg-[var(--bg-badge)]'
              }`}
            />
          ))}
        </div>

        <div
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-btn)] bg-[var(--bg-panel)] px-2 py-0.5"
          title={`HP: ${hud.playerHp}/${hud.playerMaxHp}`}
        >
          <Heart className="h-3.5 w-3.5 shrink-0 fill-[#DC2626] text-[var(--border-btn)]" strokeWidth={2} />
          <div className="h-2 w-16 overflow-hidden rounded-full border border-[var(--border-btn)] bg-[var(--bg-badge)]">
            <div
              className="h-full bg-[#DC2626] transition-all duration-150"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100))}%`,
              }}
            />
          </div>
          <span className="font-mono text-[10px] font-extrabold tabular-nums text-[var(--text-main)]">
            {hud.playerHp}/{hud.playerMaxHp}
          </span>
        </div>

        {hud.playerTankClass !== 'standard' && (
          <span
            className="rounded-md border border-[var(--border-btn)] px-2 py-0.5 text-[10px] font-bold text-white"
            style={{ backgroundColor: getTankClass(hud.playerTankClass).accent }}
          >
            {getTankClass(hud.playerTankClass).short}
          </span>
        )}

        {fx.shield && (
          <span className="inline-flex items-center gap-1 rounded-md border border-[#2563EB] bg-[var(--bg-panel)] px-2 py-0.5 font-semibold text-blue-500">
            <Shield className="h-3 w-3" /> Щит
          </span>
        )}
        {fx.speedTimer > 0 && (
          <span className="inline-flex items-center gap-1 rounded-md border border-[#D97706] bg-[var(--bg-panel)] px-2 py-0.5 font-mono font-semibold tabular-nums text-amber-500">
            <Zap className="h-3 w-3" /> {fx.speedTimer.toFixed(1)}с
          </span>
        )}
        {fx.laserTimer > 0 && (
          <span className="inline-flex items-center gap-1 rounded-md border border-[#059669] bg-[var(--bg-panel)] px-2 py-0.5 font-mono font-semibold tabular-nums text-emerald-500">
            <Crosshair className="h-3 w-3" /> {fx.laserTimer.toFixed(1)}с
          </span>
        )}
        {fx.rapidTimer > 0 && (
          <span className="rounded-md border border-[#7C3AED] bg-[var(--bg-panel)] px-2 py-0.5 font-mono font-semibold tabular-nums text-violet-500">
            Темп {fx.rapidTimer.toFixed(1)}с
          </span>
        )}
        {fx.tripleCharges > 0 && (
          <span className="rounded-md border border-[#DC2626] bg-[var(--bg-panel)] px-2 py-0.5 font-mono font-semibold tabular-nums text-red-500">
            ×3 ({fx.tripleCharges})
          </span>
        )}
        {fx.megaCharges > 0 && (
          <span className="rounded-md border border-[var(--border-btn)] bg-[var(--bg-panel)] px-2 py-0.5 font-mono font-semibold tabular-nums text-[var(--text-main)]">
            Мега ({fx.megaCharges})
          </span>
        )}

        {!hud.playerAlive && hud.rule === 'score' && (
          <span className="rounded-md border border-[var(--border-btn)] bg-[var(--bg-panel)] px-2 py-0.5 font-mono font-semibold tabular-nums text-red-500">
            Відновлення: {hud.playerRespawn.toFixed(1)}с
          </span>
        )}
      </div>

      {/* Round Transition Banner (elimination rule) */}
      {hud.roundBanner && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <div className="ink-card rounded-xl px-6 py-4 text-center">
            <div className="font-display text-xl font-extrabold text-[var(--text-main)] sm:text-2xl">
              {hud.roundBanner}
            </div>
            <div className="mt-1 text-xs text-[var(--text-muted)]">Генеруємо нову карту...</div>
          </div>
        </div>
      )}
    </div>
  );
};
