import { getTankClass, TANK_CLASSES, TankClassId } from './tankClasses';
import { TOURNAMENT_ARENAS } from './tournamentArenas';
import { BotDifficulty } from './types';

export type TournamentBracketSize = 2 | 4 | 8 | 16 | 32;

export interface TournamentMatch {
  id: string;
  stageIndex: number;
  matchIndex: number;
  leftClass: TankClassId;
  rightClass: TankClassId;
  leftIsPlayer: boolean;
  rightIsPlayer: boolean;
  arenaIndex: number;
  arenaName: string;
  leftScore: number;
  rightScore: number;
  winnerClass: TankClassId | null;
  status: 'pending' | 'live' | 'done';
}

export interface TournamentStage {
  index: number;
  name: string;
  participants: TankClassId[];
  byeClass: TankClassId | null;
  matches: TournamentMatch[];
}

export interface TournamentState {
  bracketSize: TournamentBracketSize;
  targetScore: number;
  allBots: boolean;
  playerClass: TankClassId;
  difficulty: BotDifficulty;
  stages: TournamentStage[];
  currentStageIndex: number;
  currentMatchIndex: number;
  champion: TankClassId | null;
  byeHistory: TankClassId[];
  arenaDeck: number[];
  arenaCursor: number;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getStageTitle(participantCount: number): string {
  if (participantCount <= 2) return 'ФІНАЛ';
  if (participantCount <= 4) return 'Півфінал (1/2)';
  if (participantCount <= 8) return 'Чвертьфінал (1/4)';
  if (participantCount <= 16) return '1/8 фіналу';
  return '1/16 фіналу (32 танки)';
}

function buildStageFromParticipants(
  stageIndex: number,
  participants: TankClassId[],
  allBots: boolean,
  playerClass: TankClassId,
  byeHistory: TankClassId[],
  arenaDeck: number[],
  arenaCursorStart: number
): { stage: TournamentStage; nextCursor: number; nextByeHistory: TankClassId[] } {
  // Fresh random draw (жеребкування) before every stage — power-of-2 means ZERO byes!
  const shuffled = shuffle(participants);
  let byeClass: TankClassId | null = null;
  const pool = [...shuffled];
  const nextByeHistory = [...byeHistory];

  if (pool.length % 2 === 1) {
    const eligibleIdx = pool.findIndex((id) => !nextByeHistory.includes(id));
    const pickIdx = eligibleIdx >= 0 ? eligibleIdx : 0;
    byeClass = pool.splice(pickIdx, 1)[0];
    nextByeHistory.push(byeClass);
  }

  const matches: TournamentMatch[] = [];
  let cursor = arenaCursorStart;

  for (let m = 0; m < pool.length; m += 2) {
    const leftClass = pool[m];
    const rightClass = pool[m + 1];
    const arenaIndex = arenaDeck[cursor % arenaDeck.length];
    cursor += 1;
    const arena = TOURNAMENT_ARENAS[arenaIndex];
    matches.push({
      id: `s${stageIndex}_m${matches.length}`,
      stageIndex,
      matchIndex: matches.length,
      leftClass,
      rightClass,
      leftIsPlayer: !allBots && leftClass === playerClass,
      rightIsPlayer: !allBots && rightClass === playerClass,
      arenaIndex,
      arenaName: arena.name,
      leftScore: 0,
      rightScore: 0,
      winnerClass: null,
      status: 'pending',
    });
  }

  return {
    stage: {
      index: stageIndex,
      name: getStageTitle(participants.length),
      participants: shuffled,
      byeClass,
      matches,
    },
    nextCursor: cursor,
    nextByeHistory,
  };
}

export function createTournament(opts: {
  targetScore: number;
  allBots: boolean;
  playerClass: TankClassId;
  difficulty: BotDifficulty;
  bracketSize?: TournamentBracketSize;
}): TournamentState {
  const size: TournamentBracketSize = opts.bracketSize ?? 16;
  const all32 = TANK_CLASSES.map((c) => c.id);
  let selected: TankClassId[];

  if (size >= all32.length) {
    selected = shuffle(all32);
  } else {
    const others = shuffle(all32.filter((id) => id !== opts.playerClass));
    selected = opts.allBots
      ? shuffle(all32).slice(0, size)
      : shuffle([opts.playerClass, ...others.slice(0, size - 1)]);
  }

  const arenaDeck = shuffle(TOURNAMENT_ARENAS.map((_, i) => i));
  const { stage, nextCursor, nextByeHistory } = buildStageFromParticipants(
    0,
    selected,
    opts.allBots,
    opts.playerClass,
    [],
    arenaDeck,
    0
  );

  return {
    bracketSize: size,
    targetScore: Math.max(1, opts.targetScore),
    allBots: opts.allBots,
    playerClass: opts.playerClass,
    difficulty: opts.difficulty,
    stages: [stage],
    currentStageIndex: 0,
    currentMatchIndex: 0,
    champion: null,
    byeHistory: nextByeHistory,
    arenaDeck,
    arenaCursor: nextCursor,
  };
}

export function getActiveTournamentMatch(state: TournamentState): TournamentMatch | null {
  if (state.champion) return null;
  const stage = state.stages[state.currentStageIndex];
  if (!stage) return null;
  return stage.matches[state.currentMatchIndex] ?? null;
}

export function recordTournamentMatchResult(
  state: TournamentState,
  winnerSide: 'left' | 'right',
  leftScore: number,
  rightScore: number
): TournamentState {
  const stages = state.stages.map((st, sIdx) => {
    if (sIdx !== state.currentStageIndex) return st;
    return {
      ...st,
      matches: st.matches.map((m, mIdx) => {
        if (mIdx !== state.currentMatchIndex) return m;
        const winnerClass = winnerSide === 'left' ? m.leftClass : m.rightClass;
        return {
          ...m,
          leftScore,
          rightScore,
          winnerClass,
          status: 'done' as const,
        };
      }),
    };
  });

  const curStage = stages[state.currentStageIndex];
  const nextMatchIdx = state.currentMatchIndex + 1;

  if (nextMatchIdx < curStage.matches.length) {
    return {
      ...state,
      stages,
      currentMatchIndex: nextMatchIdx,
    };
  }

  const survivors: TankClassId[] = [];
  for (const m of curStage.matches) {
    if (m.winnerClass) survivors.push(m.winnerClass);
  }
  if (curStage.byeClass) {
    survivors.push(curStage.byeClass);
  }

  if (survivors.length <= 1) {
    return {
      ...state,
      stages,
      champion: survivors[0] ?? null,
    };
  }

  const { stage: nextStage, nextCursor, nextByeHistory } = buildStageFromParticipants(
    state.currentStageIndex + 1,
    survivors,
    state.allBots,
    state.playerClass,
    state.byeHistory,
    state.arenaDeck,
    state.arenaCursor
  );

  return {
    ...state,
    stages: [...stages, nextStage],
    currentStageIndex: state.currentStageIndex + 1,
    currentMatchIndex: 0,
    byeHistory: nextByeHistory,
    arenaCursor: nextCursor,
  };
}

/** Fast weighted simulation for skipping AI-vs-AI bracket matches */
export function simulateTournamentMatch(
  match: TournamentMatch,
  targetScore: number
): { winnerSide: 'left' | 'right'; leftScore: number; rightScore: number } {
  const leftSpec = getTankClass(match.leftClass);
  const rightSpec = getTankClass(match.rightClass);
  const power = (s: typeof leftSpec) =>
    s.classicHp * 0.45 + s.damageMult * s.fireRateMult * 18 + s.classicSpeedMult * 8;
  const pL = power(leftSpec);
  const pR = power(rightSpec);
  const leftWinProb = Math.max(0.28, Math.min(0.72, pL / (pL + pR)));

  let ls = 0;
  let rs = 0;
  while (ls < targetScore && rs < targetScore) {
    if (Math.random() < leftWinProb) ls += 1;
    else rs += 1;
  }
  return {
    winnerSide: ls >= targetScore ? 'left' : 'right',
    leftScore: ls,
    rightScore: rs,
  };
}
