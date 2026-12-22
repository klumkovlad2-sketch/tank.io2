import type { CustomTankDesign, PresetAvatarId } from './playerMeta';
import type { RogueliteHeroId } from './rogueliteHeroes';
import type { TankClassId } from './tankClasses';
import type { TournamentBracketSize } from './tournament';
import type { Difficulty, MapSize, RogueliteMapSize } from './types';

export type MultiplayerMode =
  | 'roguelite_coop'
  | 'roguelite_race'
  | 'pvp_duel'
  | 'teams'
  | 'tournament';

export type RoomPhase = 'lobby' | 'playing' | 'finished';

export interface PlayerProgressSnapshot {
  floor: number;
  roomId: string;
  hp: number;
  maxHp: number;
  soulHp: number;
  kills: number;
  artifacts: number;
  score: number;
  deaths: number;
  alive: boolean;
  finished: boolean;
}

export interface MultiplayerPlayer {
  playerId: string;
  nickname: string;
  avatarId: PresetAvatarId;
  customAvatarDataUrl: string | null;
  tankClass: TankClassId;
  heroId: RogueliteHeroId;
  customTank?: CustomTankDesign | null;
  team: 'blue' | 'red' | null;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  lives: number;
  progress: PlayerProgressSnapshot;
}

export interface MultiplayerRoomConfig {
  mode: MultiplayerMode;
  mapSize: MapSize;
  rogueliteMapSize: RogueliteMapSize;
  difficulty: Difficulty;
  scoreLimit: number;
  timeLimit: number;
  maxPlayers: number;
  bracketSize: TournamentBracketSize;
}

export type CoopActionKind =
  | 'room_cleared'
  | 'item_picked'
  | 'door_opened'
  | 'floor_descended'
  | 'boss_defeated';

export interface CoopActionEvent {
  eventId: string;
  playerId: string;
  nickname: string;
  kind: CoopActionKind;
  floor: number;
  roomId: string;
  detail: string;
  timestamp: number;
}

export interface PvpRoundSummary {
  round: number;
  winnerId: string | null;
  winnerName: string | null;
  scores: Array<{
    playerId: string;
    nickname: string;
    score: number;
    kills: number;
    deaths: number;
    lives: number;
  }>;
  matchFinished: boolean;
}

export interface RoomSnapshot {
  roomCode: string;
  phase: RoomPhase;
  hostId: string;
  seed: string;
  config: MultiplayerRoomConfig;
  players: MultiplayerPlayer[];
  pvpRound: number;
  coopEvents: CoopActionEvent[];
  winnerId: string | null;
  createdAt: number;
}

export interface PlayerJoinIdentity {
  nickname: string;
  avatarId: PresetAvatarId;
  customAvatarDataUrl?: string | null;
  tankClass: TankClassId;
  heroId: RogueliteHeroId;
  customTank?: CustomTankDesign | null;
}

// ==========================================
// CLIENT -> SERVER MESSAGES
// ==========================================
export type ClientMessage =
  | {
      type: 'room:create';
      player: PlayerJoinIdentity;
      config?: Partial<MultiplayerRoomConfig>;
    }
  | {
      type: 'room:join';
      roomCode: string;
      player: PlayerJoinIdentity;
    }
  | {
      type: 'room:update_config';
      config: Partial<MultiplayerRoomConfig>;
    }
  | {
      type: 'room:update_player';
      patch: Partial<PlayerJoinIdentity> & { ready?: boolean; team?: 'blue' | 'red' | null };
    }
  | {
      type: 'room:start';
    }
  | {
      type: 'player:progress';
      progress: Partial<PlayerProgressSnapshot>;
    }
  | {
      type: 'pvp:enter';
      round?: number;
    }
  | {
      type: 'pvp:score';
      score: number;
      kills: number;
      deaths: number;
    }
  | {
      type: 'pvp:finish';
      score: number;
      kills: number;
      deaths: number;
      won: boolean;
    }
  | {
      type: 'coop:action';
      eventId: string;
      kind: CoopActionKind;
      floor: number;
      roomId: string;
      detail: string;
    }
  | {
      type: 'room:leave';
    }
  | {
      type: 'ping';
    };

// ==========================================
// SERVER -> CLIENT MESSAGES
// ==========================================
export type ServerMessage =
  | {
      type: 'welcome';
      playerId: string;
      serverTime: number;
    }
  | {
      type: 'room:state';
      room: RoomSnapshot;
    }
  | {
      type: 'match:started';
      roomCode: string;
      seed: string;
      config: MultiplayerRoomConfig;
      startedAt: number;
    }
  | {
      type: 'pvp:resolved';
      roomCode: string;
      summary: PvpRoundSummary;
    }
  | {
      type: 'coop:event';
      roomCode: string;
      event: CoopActionEvent;
    }
  | {
      type: 'error';
      code: string;
      message: string;
    }
  | {
      type: 'pong';
      serverTime: number;
    };

export const DEFAULT_MULTIPLAYER_CONFIG: MultiplayerRoomConfig = {
  mode: 'roguelite_coop',
  mapSize: 'medium',
  rogueliteMapSize: 'standard',
  difficulty: 'medium',
  scoreLimit: 5,
  timeLimit: 180,
  maxPlayers: 8,
  bracketSize: 8,
};
