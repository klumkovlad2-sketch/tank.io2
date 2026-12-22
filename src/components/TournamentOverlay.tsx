import React from 'react';
import {
  Bot,
  FastForward,
  Home,
  LayoutGrid,
  Play,
  RotateCcw,
  SkipForward,
  Swords,
  Trophy,
  User,
} from 'lucide-react';
import { getTankClass, GraphicsMode } from '../game/tankClasses';
import { getActiveTournamentMatch, TournamentState } from '../game/tournament';
import { TankPreviewCard } from './TankPreviewCard';

interface TournamentOverlayProps {
  tournament: TournamentState;
  phase: 'bracket' | 'live' | 'champion';
  liveScore: { left: number; right: number };
  speed2x: boolean;
  graphicsMode: GraphicsMode;
  playerNickname?: string;
  onStartMatch: () => void;
  onSimulateMatch: () => void;
  onToggleSpeed: () => void;
  onOpenBracket: () => void;
  onRestartTournament: () => void;
  onExitMenu: () => void;
}

export const TournamentOverlay: React.FC<TournamentOverlayProps> = ({
  tournament,
  phase,
  liveScore,
  speed2x,
  graphicsMode,
  playerNickname = 'Ви',
  onStartMatch,
  onSimulateMatch,
  onToggleSpeed,
  onOpenBracket,
  onRestartTournament,
  onExitMenu,
}) => {
  const activeMatch = getActiveTournamentMatch(tournament);
  const currentStage = tournament.stages[tournament.currentStageIndex];

  // Compact live match top scoreboard strip during active fight
  if (phase === 'live' && activeMatch) {
    const leftSpec = getTankClass(activeMatch.leftClass);
    const rightSpec = getTankClass(activeMatch.rightClass);
    const isBotVsBot = !activeMatch.leftIsPlayer && !activeMatch.rightIsPlayer;

    return (
      <div className="pointer-events-none fixed inset-x-0 top-2 z-20 flex justify-center px-3">
        <div className="ink-card-sm pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 rounded-xl px-3.5 py-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--text-muted)]">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            <span>{currentStage?.name}</span>
            <span>·</span>
            <span>{activeMatch.arenaName}</span>
          </div>

          <div className="flex items-center gap-2 border-l border-[var(--border-subtle)] pl-2.5">
            <span className="inline-flex items-center gap-1.5 font-bold text-[var(--text-main)]">
              <span
                className="inline-block h-3 w-3 rounded-sm border border-[var(--border-btn)]"
                style={{ backgroundColor: leftSpec.accent }}
              />
              <span>{leftSpec.name}</span>
              {activeMatch.leftIsPlayer && (
                <span className="text-[10px] font-bold text-[#2563EB]">({playerNickname})</span>
              )}
            </span>

            <span className="rounded bg-[var(--bg-subpanel)] px-2 py-0.5 font-mono text-sm font-extrabold tabular-nums text-[var(--text-main)]">
              {liveScore.left} : {liveScore.right}
            </span>

            <span className="inline-flex items-center gap-1.5 font-bold text-[var(--text-main)]">
              <span>{rightSpec.name}</span>
              {activeMatch.rightIsPlayer && (
                <span className="text-[10px] font-bold text-[#DC2626]">({playerNickname})</span>
              )}
              <span
                className="inline-block h-3 w-3 rounded-sm border border-[var(--border-btn)]"
                style={{ backgroundColor: rightSpec.accent }}
              />
            </span>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              до {tournament.targetScore}
            </span>
          </div>

          <div className="flex items-center gap-1.5 border-l border-[var(--border-subtle)] pl-2.5">
            {isBotVsBot && (
              <>
                <button
                  type="button"
                  onClick={onToggleSpeed}
                  className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-bold whitespace-nowrap ${
                    speed2x ? 'ink-btn-flat bg-amber-600 text-white' : 'ui-btn'
                  }`}
                  title="Прискорити бій ботів"
                >
                  <FastForward className="h-3.5 w-3.5" /> 2×
                </button>
                <button
                  type="button"
                  onClick={onSimulateMatch}
                  className="ui-btn inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-bold whitespace-nowrap"
                  title="Миттєво завершити бій ботів"
                >
                  <SkipForward className="h-3.5 w-3.5" /> Симул.
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onOpenBracket}
              className="ui-btn inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-bold whitespace-nowrap"
              title="Показати турнірну сітку"
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Сітка
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Champion Victory Screen
  if (phase === 'champion' && tournament.champion) {
    const champSpec = getTankClass(tournament.champion);
    const playerWon = !tournament.allBots && tournament.champion === tournament.playerClass;

    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto p-4 backdrop-blur-[2px]"
        style={{ backgroundColor: 'var(--bg-backdrop)' }}
      >
        <div className="ink-card my-auto w-full max-w-lg rounded-xl p-6 text-center">
          <div className="mx-auto mb-2.5 flex h-14 w-14 items-center justify-center rounded-xl border-2 border-[var(--border-btn)] bg-amber-500/20">
            <Trophy className="h-7 w-7 text-amber-500" />
          </div>
          <div className="text-xs font-semibold text-[var(--text-muted)]">
            {playerWon ? `${playerNickname} — чемпіон!` : `Чемпіон турніру ${tournament.bracketSize} танків`}
          </div>
          <h2 className="mt-0.5 font-display text-2xl font-extrabold text-[var(--text-main)]">
            {champSpec.name}
          </h2>

          <div className="mt-4 text-left">
            <TankPreviewCard tankId={champSpec.id} graphicsMode={graphicsMode} />
          </div>

          <div className="ui-subpanel mt-4 max-h-44 overflow-y-auto rounded-lg p-3 text-left">
            <div className="mb-1.5 text-[11px] font-bold text-[var(--text-muted)]">
              Шлях до трофею
            </div>
            <div className="space-y-1.5">
              {tournament.stages.map((st) => (
                <div key={st.index} className="text-[11px]">
                  <div className="font-bold text-[var(--text-main)]">{st.name}</div>
                  <div className="mt-0.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {st.matches.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[10px]"
                      >
                        <span
                          className={
                            m.winnerClass === m.leftClass
                              ? 'font-bold text-[var(--text-main)]'
                              : 'text-[var(--text-muted)] line-through'
                          }
                        >
                          {getTankClass(m.leftClass).short}
                        </span>
                        <span className="tabular-nums text-[var(--text-muted)]">
                          {m.leftScore}:{m.rightScore}
                        </span>
                        <span
                          className={
                            m.winnerClass === m.rightClass
                              ? 'font-bold text-[var(--text-main)]'
                              : 'text-[var(--text-muted)] line-through'
                          }
                        >
                          {getTankClass(m.rightClass).short}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestartTournament}
              className="ink-btn flex h-11 items-center justify-center gap-2 rounded-lg bg-[#2563EB] text-sm font-bold text-white"
            >
              <RotateCcw className="h-4 w-4" /> Новий турнір
            </button>
            <button
              type="button"
              onClick={onExitMenu}
              className="ink-btn ui-btn flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold"
            >
              <Home className="h-4 w-4" /> В меню
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Bracket & Next Match Modal
  const leftSpec = activeMatch ? getTankClass(activeMatch.leftClass) : null;
  const rightSpec = activeMatch ? getTankClass(activeMatch.rightClass) : null;
  const nextIsBotOnly = activeMatch ? !activeMatch.leftIsPlayer && !activeMatch.rightIsPlayer : false;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto p-3 sm:p-5 backdrop-blur-[2px]"
      style={{ backgroundColor: 'var(--bg-backdrop)' }}
    >
      <div className="ink-card my-auto flex max-h-[92vh] w-full max-w-3xl flex-col rounded-xl p-4 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-500" />
            <div>
              <h2 className="font-display text-lg font-extrabold text-[var(--text-main)]">
                Турнірна сітка · {currentStage?.name}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                14 класів · до {tournament.targetScore} очок ·{' '}
                {tournament.allBots
                  ? 'Режим спостерігача (усі боти)'
                  : `Ваш танк: ${getTankClass(tournament.playerClass).name}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRestartTournament}
              className="ui-btn inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold whitespace-nowrap"
              title="Нове випадкове жеребкування"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Пережеребкувати
            </button>
            <button
              type="button"
              onClick={onExitMenu}
              className="ui-btn inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold whitespace-nowrap"
            >
              <Home className="h-3.5 w-3.5" /> В меню
            </button>
          </div>
        </div>

        {/* Next Match Spotlight */}
        {activeMatch && leftSpec && rightSpec && (
          <div className="ui-subpanel mb-4 rounded-xl p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-[var(--text-main)]">
                <Swords className="h-4 w-4 text-amber-500" />
                Наступний поєдинок (#{activeMatch.matchIndex + 1} з {currentStage?.matches.length})
              </span>
              <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
                Арена: {activeMatch.arenaName}
              </span>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="ui-card flex items-center gap-2.5 rounded-lg p-2.5">
                <span
                  className="h-8 w-8 shrink-0 rounded-md border border-[var(--border-btn)]"
                  style={{ backgroundColor: leftSpec.accent }}
                />
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-extrabold text-[var(--text-main)]">
                    {leftSpec.name}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                    {activeMatch.leftIsPlayer ? (
                      <>
                        <User className="h-3 w-3 text-[#2563EB]" /> Гравець
                      </>
                    ) : (
                      <>
                        <Bot className="h-3 w-3" /> Бот
                      </>
                    )}
                    <span>·</span>
                    <span className="font-mono">{leftSpec.classicHp} HP</span>
                  </div>
                </div>
              </div>

              <div className="font-display text-base font-extrabold text-[var(--text-muted)]">VS</div>

              <div className="ui-card flex items-center justify-end gap-2.5 rounded-lg p-2.5 text-right">
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-extrabold text-[var(--text-main)]">
                    {rightSpec.name}
                  </div>
                  <div className="flex items-center justify-end gap-1 text-[11px] text-[var(--text-muted)]">
                    <span className="font-mono">{rightSpec.classicHp} HP</span>
                    <span>·</span>
                    {activeMatch.rightIsPlayer ? (
                      <>
                        Гравець <User className="h-3 w-3 text-[#DC2626]" />
                      </>
                    ) : (
                      <>
                        Бот <Bot className="h-3 w-3" />
                      </>
                    )}
                  </div>
                </div>
                <span
                  className="h-8 w-8 shrink-0 rounded-md border border-[var(--border-btn)]"
                  style={{ backgroundColor: rightSpec.accent }}
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onStartMatch}
                className="ink-btn flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-bold text-white hover:bg-[#1D4ED8]"
              >
                <Play className="h-4 w-4 fill-current" />
                {nextIsBotOnly ? 'Дивитись бій наживо' : 'Вийти на арену!'}
              </button>
              {nextIsBotOnly && (
                <button
                  type="button"
                  onClick={onSimulateMatch}
                  className="ui-btn inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-bold whitespace-nowrap"
                >
                  <SkipForward className="h-4 w-4" /> Симулювати бій
                </button>
              )}
            </div>
          </div>
        )}

        {/* Multi-Stage Bracket Columns */}
        <div className="flex-1 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {tournament.stages.map((st) => (
              <div key={st.index} className="ui-subpanel rounded-lg p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-[var(--text-main)]">
                  <span>{st.name}</span>
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    {st.participants.length} танків
                  </span>
                </div>

                {st.byeClass && (
                  <div className="mb-2 flex items-center justify-between rounded border border-dashed border-[var(--border-btn)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-main)]">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: getTankClass(st.byeClass).accent }}
                      />
                      {getTankClass(st.byeClass).name}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-amber-500">
                      Автопрохід (жереб)
                    </span>
                  </div>
                )}

                <div className="space-y-1.5">
                  {st.matches.map((m) => {
                    const isCurrent =
                      st.index === tournament.currentStageIndex &&
                      m.matchIndex === tournament.currentMatchIndex &&
                      !tournament.champion;
                    const lSpec = getTankClass(m.leftClass);
                    const rSpec = getTankClass(m.rightClass);
                    return (
                      <div
                        key={m.id}
                        className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs ${
                          isCurrent
                            ? 'border-amber-500 bg-amber-500/10'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-card)]'
                        }`}
                      >
                        <span
                          className={`flex min-w-0 flex-1 items-center gap-1.5 truncate ${
                            m.winnerClass === m.leftClass
                              ? 'font-bold text-[var(--text-main)]'
                              : m.status === 'done'
                                ? 'text-[var(--text-muted)] line-through opacity-70'
                                : 'font-semibold text-[var(--text-main)]'
                          }`}
                        >
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                            style={{ backgroundColor: lSpec.accent }}
                          />
                          <span className="truncate">{lSpec.name}</span>
                        </span>

                        <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums text-[var(--text-muted)]">
                          {m.status === 'done' ? `${m.leftScore} : ${m.rightScore}` : 'vs'}
                        </span>

                        <span
                          className={`flex min-w-0 flex-1 items-center justify-end gap-1.5 truncate text-right ${
                            m.winnerClass === m.rightClass
                              ? 'font-bold text-[var(--text-main)]'
                              : m.status === 'done'
                                ? 'text-[var(--text-muted)] line-through opacity-70'
                                : 'font-semibold text-[var(--text-main)]'
                          }`}
                        >
                          <span className="truncate">{rSpec.name}</span>
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                            style={{ backgroundColor: rSpec.accent }}
                          />
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
