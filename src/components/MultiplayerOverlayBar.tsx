import React from 'react';
import { Crown, Radio, Trophy, X } from 'lucide-react';
import type {
  CoopActionEvent,
  PvpRoundSummary,
  RoomSnapshot,
} from '../game/multiplayerTypes';

interface MultiplayerOverlayBarProps {
  room: RoomSnapshot | null;
  myPlayerId: string | null;
  lastCoopEvent: CoopActionEvent | null;
  pvpResult: PvpRoundSummary | null;
  onDismissPvpResult: () => void;
  onOpenLobby: () => void;
}

export const MultiplayerOverlayBar: React.FC<MultiplayerOverlayBarProps> = ({
  room,
  myPlayerId,
  lastCoopEvent,
  pvpResult,
  onDismissPvpResult,
  onOpenLobby,
}) => {
  if (!room) return null;

  const isRoguelite =
    room.config.mode === 'roguelite_coop' || room.config.mode === 'roguelite_race';

  return (
    <>
      {/* Compact Live Sync Strip at Top-Center */}
      <div className="pointer-events-none fixed left-1/2 top-2 z-30 flex -translate-x-1/2 flex-col items-center gap-1">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-emerald-500/50 bg-slate-950/88 px-2.5 py-1 text-[10px] font-bold text-slate-100 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={onOpenLobby}
            className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-emerald-300 hover:bg-emerald-500/30"
            title="Відкрити лобі кімнати"
          >
            <Radio className="h-3 w-3" />
            {room.roomCode}
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            {room.players.map((p) => {
              const isMe = p.playerId === myPlayerId;
              return (
                <div
                  key={p.playerId}
                  className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono ${
                    isMe
                      ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                      : 'border-slate-700 bg-slate-900/90 text-slate-300'
                  }`}
                >
                  {p.isHost && <Crown className="h-2.5 w-2.5 text-amber-400" />}
                  <span className="max-w-[72px] truncate">{p.nickname}</span>
                  {isRoguelite ? (
                    <span className="text-sky-300">
                      F{p.progress.floor} · {p.progress.kills}⚔
                    </span>
                  ) : (
                    <span className="text-emerald-300">
                      {p.progress.score} очк.
                    </span>
                  )}
                  {!p.progress.alive && <span className="text-rose-400">☠</span>}
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Coop Event Toast */}
        {lastCoopEvent && (
          <div className="rounded-lg border border-sky-500/40 bg-slate-950/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-sky-200 shadow">
            [{lastCoopEvent.nickname}] {lastCoopEvent.detail || lastCoopEvent.kind} (F
            {lastCoopEvent.floor})
          </div>
        )}
      </div>

      {/* PvP Round Summary Modal */}
      {pvpResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/60 bg-slate-900 p-4 text-slate-100 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-400" />
                <h3 className="font-display text-base font-black text-white">
                  {pvpResult.matchFinished
                    ? 'МАТЧ ЗАВЕРШЕНО'
                    : `РАУНД ${pvpResult.round} ЗАВЕРШЕНО`}
                </h3>
              </div>
              <button
                type="button"
                onClick={onDismissPvpResult}
                className="rounded-lg border border-slate-700 bg-slate-800 p-1 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {pvpResult.winnerName && (
              <div className="mb-3 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-center text-xs font-extrabold text-amber-200">
                Переможець: <span className="text-white">{pvpResult.winnerName}</span>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              {pvpResult.scores.map((row, idx) => (
                <div
                  key={row.playerId}
                  className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-black text-amber-400">#{idx + 1}</span>
                    <span className="font-bold text-white">{row.nickname}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="text-emerald-300">{row.score} очк.</span>
                    <span className="text-sky-300">{row.kills}⚔</span>
                    <span className="text-rose-300">{row.lives}♥</span>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onDismissPvpResult}
              className="mt-4 w-full rounded-xl bg-amber-500 py-2 font-display text-xs font-black text-slate-950 hover:bg-amber-400"
            >
              ПРОДОВЖИТИ
            </button>
          </div>
        </div>
      )}
    </>
  );
};
