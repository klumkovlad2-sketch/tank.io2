import React from 'react';
import { Home, Play, RefreshCw, RotateCcw, Settings, Trophy } from 'lucide-react';
import { GameState, HudSnapshot } from '../game/types';

interface MatchModalProps {
  state: GameState;
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onNewMap: () => void;
  onOpenOptions: () => void;
  onMenu: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const MatchModal: React.FC<MatchModalProps> = ({
  state,
  hud,
  onResume,
  onRestart,
  onNewMap,
  onOpenOptions,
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
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Час: <span className="font-mono font-semibold tabular-nums">{formatTime(hud.matchTime)}</span> · Раунд {hud.roundNumber}
          </p>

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
              onClick={onNewMap}
              className="ink-btn ui-btn flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold"
            >
              <RefreshCw className="h-4 w-4" /> Нова карта
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="ink-btn ui-btn flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold"
            >
              <RotateCcw className="h-4 w-4" /> Спочатку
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
    const rows = hud.mode === 'teams' ? hud.scoreboard : hud.standings;

    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center p-4 backdrop-blur-[2px]"
        style={{ backgroundColor: 'var(--bg-backdrop)' }}
      >
        <div className="ink-card w-full max-w-md rounded-xl p-6">
          <div className="text-center">
            <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[var(--border-btn)] bg-amber-500/20">
              <Trophy
                className="h-6 w-6"
                style={{ color: hud.winnerColor || '#D97706' }}
              />
            </div>
            <h2 className="font-display text-xl font-extrabold text-[var(--text-main)] sm:text-2xl">
              {hud.winnerIsPlayerTeam ? 'ПЕРЕМОГА!' : 'МАТЧ ЗАВЕРШЕНО'}
            </h2>
            <p className="mt-1 text-sm font-medium" style={{ color: hud.winnerColor || 'var(--text-main)' }}>
              Переможець: {hud.winnerName}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Тривалість: <span className="font-mono tabular-nums">{formatTime(hud.matchTime)}</span>
            </p>
          </div>

          <div className="mt-4 overflow-hidden rounded-lg border border-[var(--border-subtle)]">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subpanel)] text-[11px] text-[var(--text-muted)]">
                <tr>
                  <th className="px-3 py-2 font-semibold">#</th>
                  <th className="px-3 py-2 font-semibold">
                    {hud.mode === 'teams' ? 'Команда' : 'Гравець'}
                  </th>
                  <th className="px-3 py-2 text-right font-semibold">Бали</th>
                  <th className="px-3 py-2 text-right font-semibold">Вбив.</th>
                  {hud.mode === 'teams' && (
                    <th className="px-3 py-2 text-right font-semibold">Свої</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-main)]">
                {rows.map((entry, idx) => (
                  <tr
                    key={entry.id}
                    className={entry.isPlayer ? 'bg-blue-500/15 font-semibold' : ''}
                  >
                    <td className="px-3 py-2 font-mono text-[var(--text-muted)] tabular-nums">{idx + 1}</td>
                    <td className="px-3 py-2">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-[3px] border border-[var(--border-btn)]"
                          style={{ backgroundColor: entry.color }}
                        />
                        <span className="truncate">{entry.name}</span>
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">
                      {entry.score}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-[var(--text-muted)] tabular-nums">
                      {entry.kills}
                    </td>
                    {hud.mode === 'teams' && (
                      <td className="px-3 py-2 text-right font-mono text-red-500 tabular-nums">
                        {entry.friendlyHits > 0 ? `-${entry.friendlyHits}` : '0'}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="ink-btn flex h-11 items-center justify-center gap-2 rounded-lg bg-[#2563EB] text-sm font-bold text-white"
            >
              <RotateCcw className="h-4 w-4" /> Грати ще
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
