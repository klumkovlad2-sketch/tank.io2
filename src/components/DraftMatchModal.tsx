import React from 'react';
import { Home, Play, RotateCcw, Settings, Trophy } from 'lucide-react';
import { DRAFT_CARD_MAP } from '../game/draftCards';
import { DraftHudSnapshot } from '../game/draftArenaEngine';
import { AppLanguage, tr } from '../game/playerMeta';
import { GameState } from '../game/types';

interface DraftMatchModalProps {
  state: GameState;
  hud: DraftHudSnapshot;
  lang: AppLanguage;
  onResume: () => void;
  onRestart: () => void;
  onOpenOptions: () => void;
  onMenu: () => void;
}

export const DraftMatchModal: React.FC<DraftMatchModalProps> = ({
  state,
  hud,
  lang,
  onResume,
  onRestart,
  onOpenOptions,
  onMenu,
}) => {
  const isOver = state === 'GAME_OVER' || hud.phase === 'MATCH_OVER';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/78 p-4 backdrop-blur-sm">
      <div className="ink-card flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-4 text-center">
          {isOver && (
            <Trophy
              className="mx-auto mb-2 h-10 w-10"
              style={{ color: hud.matchWinnerColor ?? '#F59E0B' }}
            />
          )}
          <h2 className="font-display text-xl font-black text-[var(--text-main)]">
            {isOver
              ? hud.matchWinnerLabel ?? tr(lang, 'Матч завершено!', 'Match Complete!')
              : tr(lang, 'Пауза · Драфт-Арена', 'Paused · Draft Arena')}
          </h2>
          <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
            {hud.subMode.toUpperCase()} · {tr(lang, 'Раунд', 'Round')} {hud.roundNumber} · {hud.arenaName}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <div className="flex flex-col gap-2">
            {hud.participants
              .slice()
              .sort((a, b) => b.score - a.score || b.kills - a.kills)
              .map((p) => (
                <div
                  key={p.id}
                  className="ui-subpanel rounded-xl px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="font-display text-sm font-extrabold text-[var(--text-main)]">
                        {p.name}
                      </span>
                      <span className="rounded bg-slate-700/40 px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                        {p.role === 'bot' ? 'BOT' : 'PLAYER'}
                      </span>
                    </div>
                    <div className="font-mono text-xs font-bold text-[var(--text-main)]">
                      <span className="text-amber-500">{p.score} pts</span> · {p.kills}K / {p.deaths}D
                    </div>
                  </div>
                  {p.cardIds.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {p.cardIds.map((cid, idx) => (
                        <span
                          key={`${cid}_${idx}`}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]"
                        >
                          {DRAFT_CARD_MAP.get(cid)?.name ?? `#${cid}`}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:grid-cols-3">
          {!isOver && (
            <button
              type="button"
              onClick={onResume}
              className="ink-btn flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 font-display text-xs font-extrabold text-white"
            >
              <Play className="h-4 w-4 fill-current" />
              {tr(lang, 'Продовжити', 'Resume')}
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="ink-btn flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 font-display text-xs font-extrabold text-slate-950"
          >
            <RotateCcw className="h-4 w-4" />
            {tr(lang, 'Реванш', 'Rematch')}
          </button>
          <button
            type="button"
            onClick={onOpenOptions}
            className="ui-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-display text-xs font-bold"
          >
            <Settings className="h-4 w-4" />
            {tr(lang, 'Налаштування', 'Options')}
          </button>
          <button
            type="button"
            onClick={onMenu}
            className={`ui-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-display text-xs font-bold ${
              isOver ? '' : 'col-span-2 sm:col-span-3'
            }`}
          >
            <Home className="h-4 w-4" />
            {tr(lang, 'Головне меню', 'Main Menu')}
          </button>
        </div>
      </div>
    </div>
  );
};
