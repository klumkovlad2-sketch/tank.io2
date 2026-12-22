import React from 'react';
import { Home, Play, RotateCcw, Settings, Skull, Terminal, Timer, Trophy } from 'lucide-react';
import { RogueliteHudSnapshot } from '../game/rogueliteEngine';
import { GameState } from '../game/types';

interface RogueliteModalProps {
  state: GameState;
  hud: RogueliteHudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onOpenOptions: () => void;
  onOpenCheats: () => void;
  onMenu: () => void;
}

function formatRunTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const d = Math.floor((sec * 10) % 10);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${d}`;
}

export const RogueliteModal: React.FC<RogueliteModalProps> = ({
  state,
  hud,
  onResume,
  onRestart,
  onOpenOptions,
  onOpenCheats,
  onMenu,
}) => {
  if (state === 'PAUSED') {
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center p-4 backdrop-blur-[2px]"
        style={{ backgroundColor: 'var(--bg-backdrop)' }}
      >
        <div className="ink-card w-full max-w-xs rounded-xl p-6 text-center">
          <h2 className="font-display text-xl font-extrabold text-[var(--text-main)]">ПАУЗА</h2>
          <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
            {hud.heroName} · {hud.locationName} ({hud.floorNumber}/{hud.floorTotal}) · #{hud.seed}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{hud.subZoneName}</p>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="ink-btn flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] text-sm font-bold text-white"
            >
              <Play className="h-4 w-4 fill-current" /> Продовжити
            </button>
            <button
              type="button"
              onClick={onOpenOptions}
              className="ink-btn ui-btn flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold"
            >
              <Settings className="h-4 w-4 text-sky-400" /> Налаштування
            </button>
            <button
              type="button"
              onClick={onOpenCheats}
              className="ink-btn ui-btn flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold"
            >
              <Terminal className="h-4 w-4 text-amber-500" /> Чіти / Спавн (F2)
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="ink-btn ui-btn flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold"
            >
              <RotateCcw className="h-4 w-4" /> Новий забіг (новий сід)
            </button>
            <button
              type="button"
              onClick={onMenu}
              className="ui-btn-muted flex h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium hover:opacity-90"
            >
              <Home className="h-4 w-4" /> В меню
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state === 'GAME_OVER') {
    let unlockedCount = 0;
    try {
      const raw = localStorage.getItem('tanchiki_endings');
      unlockedCount = raw ? JSON.parse(raw).length : 0;
    } catch {
      unlockedCount = 0;
    }

    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center p-4 backdrop-blur-[2px]"
        style={{ backgroundColor: 'var(--bg-backdrop)' }}
      >
        <div className="ink-card w-full max-w-sm rounded-xl p-6 text-center">
          <div
            className={`mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[var(--border-btn)] ${
              hud.victoryRun ? 'bg-amber-500/20' : 'bg-red-500/20'
            }`}
          >
            {hud.victoryRun ? (
              <Trophy className="h-6 w-6 text-amber-500" />
            ) : (
              <Skull className="h-6 w-6 text-red-500" />
            )}
          </div>
          <h2 className="font-display text-xl font-extrabold text-[var(--text-main)]">
            {hud.victoryRun ? hud.endingTitle || 'ПЕРЕМОГА!' : 'ЗАБІГ ЗАВЕРШЕНО'}
          </h2>
          {hud.victoryRun && hud.endingDesc && (
            <p className="mt-1 text-xs leading-snug text-[var(--text-muted)]">{hud.endingDesc}</p>
          )}
          <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
            {hud.heroName} · Сід #{hud.seed} · {hud.locationName} ({hud.floorNumber}/{hud.floorTotal})
            {unlockedCount > 0 ? ` · Кінцівки: ${unlockedCount}/6` : ''}
          </p>

          <div className="ui-subpanel mt-4 grid grid-cols-3 gap-2 rounded-lg p-3 text-center">
            <div>
              <div className="text-[10px] font-semibold text-[var(--text-muted)]">Час</div>
              <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-[#3B82F6]">
                <Timer className="h-3 w-3" /> {formatRunTime(hud.runTime)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-[var(--text-muted)]">Вороги</div>
              <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text-main)]">
                {hud.kills}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-[var(--text-muted)]">Предмети</div>
              <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text-main)]">
                {hud.collectedItems.length}
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="ink-btn flex h-11 items-center justify-center gap-2 rounded-lg bg-[#2563EB] text-sm font-bold text-white"
            >
              <RotateCcw className="h-4 w-4" /> Ще раз
            </button>
            <button
              type="button"
              onClick={onMenu}
              className="ink-btn ui-btn flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold"
            >
              <Home className="h-4 w-4" /> В меню
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
