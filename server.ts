import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  ClientMessage,
  CoopActionEvent,
  CoopActionKind,
  MultiplayerMode,
  MultiplayerPlayer,
  MultiplayerRoomConfig,
  PlayerJoinIdentity,
  PlayerProgressSnapshot,
  PvpRoundSummary,
  RoomPhase,
  RoomSnapshot,
  ServerMessage,
} from './src/game/multiplayerTypes.ts';
import type { PresetAvatarId } from './src/game/playerMeta.ts';
import type { RogueliteHeroId } from './src/game/rogueliteHeroes.ts';
import type { TankClassId } from './src/game/tankClasses.ts';
import type { Difficulty, MapSize, RogueliteMapSize } from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_MODES = new Set<MultiplayerMode>([
  'roguelite_coop',
  'roguelite_race',
  'pvp_duel',
  'teams',
  'draft_arena',
]);
const VALID_DRAFT_SUBMODES = new Set(['1v1', '2v2', '2v2v2', '3v3', '1v1v1', '1v1v1v1']);
const VALID_DRAFT_MULTI_MODES = new Set(['same_hand', 'new_hand']);
const VALID_MAP_SIZES = new Set<MapSize>(['small', 'medium', 'large']);
const VALID_RG_SIZES = new Set<RogueliteMapSize>(['compact', 'standard', 'operation']);
const VALID_DIFFICULTIES = new Set<Difficulty>(['easy', 'medium', 'hard']);
const VALID_AVATARS = new Set<PresetAvatarId>([
  'tank',
  'shield',
  'skull',
  'star',
  'flame',
  'bolt',
  'crosshair',
  'crown',
]);
const VALID_COOP_KINDS = new Set<CoopActionKind>([
  'room_cleared',
  'item_picked',
  'door_opened',
  'floor_descended',
  'boss_defeated',
]);

interface ServerRoom {
  roomCode: string;
  phase: RoomPhase;
  hostId: string;
  seed: string;
  config: MultiplayerRoomConfig;
  players: Map<string, MultiplayerPlayer>;
  sockets: Map<string, WebSocket>;
  pvpRound: number;
  pvpFinishedIds: Set<string>;
  coopEvents: CoopActionEvent[];
  seenCoopEventIds: Set<string>;
  winnerId: string | null;
  createdAt: number;
  lastActivityAt: number;
}

interface ClientSession {
  playerId: string;
  roomCode: string | null;
}

const rooms = new Map<string, ServerRoom>();
const sessions = new Map<WebSocket, ClientSession>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 30; attempt++) {
    const bytes = crypto.randomBytes(6);
    let raw = '';
    for (let i = 0; i < 6; i++) {
      raw += chars[bytes[i] % chars.length];
    }
    const formatted = `${raw.slice(0, 3)}-${raw.slice(3, 6)}`;
    if (!rooms.has(formatted)) return formatted;
  }
  return `TNK-${crypto.randomInt(100, 999)}`;
}

function normalizeRoomCode(input: unknown): string {
  if (typeof input !== 'string') return '';
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (clean.length !== 6) return '';
  return `${clean.slice(0, 3)}-${clean.slice(3, 6)}`;
}

function generateDeterministicSeed(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let out = 'MP-';
  for (let i = 0; i < 6; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return 'Командир';
  const trimmed = raw.replace(/[\r\n\t<>]/g, '').trim().slice(0, 18);
  return trimmed || 'Командир';
}

function sanitizeAvatarDataUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw.length > 24000) return null;
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw)) return null;
  return raw;
}

function sanitizeConfig(
  base: MultiplayerRoomConfig,
  patch?: Partial<MultiplayerRoomConfig>
): MultiplayerRoomConfig {
  if (!patch || typeof patch !== 'object') return base;
  const next: MultiplayerRoomConfig = { ...base };
  if (patch.mode && VALID_MODES.has(patch.mode)) next.mode = patch.mode;
  if (patch.mapSize && VALID_MAP_SIZES.has(patch.mapSize)) next.mapSize = patch.mapSize;
  if (patch.rogueliteMapSize && VALID_RG_SIZES.has(patch.rogueliteMapSize)) {
    next.rogueliteMapSize = patch.rogueliteMapSize;
  }
  if (patch.difficulty && VALID_DIFFICULTIES.has(patch.difficulty)) {
    next.difficulty = patch.difficulty;
  }
  if (typeof patch.scoreLimit === 'number' && Number.isFinite(patch.scoreLimit)) {
    next.scoreLimit = Math.max(1, Math.min(30, Math.round(patch.scoreLimit)));
  }
  if (typeof patch.timeLimit === 'number' && Number.isFinite(patch.timeLimit)) {
    next.timeLimit = Math.max(60, Math.min(900, Math.round(patch.timeLimit)));
  }
  if (typeof patch.maxPlayers === 'number' && Number.isFinite(patch.maxPlayers)) {
    next.maxPlayers = Math.max(2, Math.min(16, Math.round(patch.maxPlayers)));
  }
  if (patch.draftSubMode && VALID_DRAFT_SUBMODES.has(patch.draftSubMode)) {
    next.draftSubMode = patch.draftSubMode;
  }
  if (typeof patch.draftFriendlyFire === 'boolean') {
    next.draftFriendlyFire = patch.draftFriendlyFire;
  }
  if (typeof patch.draftWinsPerPoint === 'number' && Number.isFinite(patch.draftWinsPerPoint)) {
    next.draftWinsPerPoint = Math.max(1, Math.min(5, Math.round(patch.draftWinsPerPoint)));
  }
  if (typeof patch.draftCardsPerDraft === 'number' && Number.isFinite(patch.draftCardsPerDraft)) {
    next.draftCardsPerDraft = Math.max(1, Math.min(4, Math.round(patch.draftCardsPerDraft)));
  }
  if (typeof patch.draftOfferCount === 'number' && Number.isFinite(patch.draftOfferCount)) {
    next.draftOfferCount = Math.max(2, Math.min(8, Math.round(patch.draftOfferCount)));
  }
  if (patch.draftMultiPickMode && VALID_DRAFT_MULTI_MODES.has(patch.draftMultiPickMode)) {
    next.draftMultiPickMode = patch.draftMultiPickMode;
  }
  return next;
}

function defaultProgress(): PlayerProgressSnapshot {
  return {
    floor: 1,
    roomId: '6,6',
    hp: 6,
    maxHp: 6,
    soulHp: 0,
    kills: 0,
    artifacts: 0,
    score: 0,
    deaths: 0,
    alive: true,
    finished: false,
  };
}

function createPlayerRecord(
  playerId: string,
  identity: PlayerJoinIdentity,
  isHost: boolean,
  team: 'blue' | 'red' | null
): MultiplayerPlayer {
  const avatarId: PresetAvatarId = VALID_AVATARS.has(identity.avatarId)
    ? identity.avatarId
    : 'tank';
  const tankClass =
    typeof identity.tankClass === 'string' && identity.tankClass.length <= 28
      ? (identity.tankClass as TankClassId)
      : 'standard';
  const heroId =
    typeof identity.heroId === 'string' && identity.heroId.length <= 24
      ? (identity.heroId as RogueliteHeroId)
      : 'vanguard';

  return {
    playerId,
    nickname: sanitizeNickname(identity.nickname),
    avatarId,
    customAvatarDataUrl: sanitizeAvatarDataUrl(identity.customAvatarDataUrl),
    tankClass,
    heroId,
    customTank: identity.customTank ?? null,
    team,
    ready: isHost,
    isHost,
    connected: true,
    lives: 3,
    progress: defaultProgress(),
  };
}

function buildRoomSnapshot(room: ServerRoom): RoomSnapshot {
  return {
    roomCode: room.roomCode,
    phase: room.phase,
    hostId: room.hostId,
    seed: room.seed,
    config: { ...room.config },
    players: Array.from(room.players.values()).map((p) => ({
      ...p,
      progress: { ...p.progress },
    })),
    pvpRound: room.pvpRound,
    coopEvents: room.coopEvents.slice(-25),
    winnerId: room.winnerId,
    createdAt: room.createdAt,
  };
}

function sendJson(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(room: ServerRoom, msg: ServerMessage): void {
  const raw = JSON.stringify(msg);
  for (const sock of room.sockets.values()) {
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(raw);
    }
  }
}

function broadcastRoomState(room: ServerRoom): void {
  room.lastActivityAt = Date.now();
  broadcastRoom(room, { type: 'room:state', room: buildRoomSnapshot(room) });
}

function removePlayerFromCurrentRoom(ws: WebSocket, session: ClientSession): void {
  if (!session.roomCode) return;
  const room = rooms.get(session.roomCode);
  session.roomCode = null;
  if (!room) return;

  room.sockets.delete(session.playerId);
  room.players.delete(session.playerId);
  room.pvpFinishedIds.delete(session.playerId);

  if (room.players.size === 0) {
    rooms.delete(room.roomCode);
    return;
  }

  // Migrate host if host left
  if (room.hostId === session.playerId) {
    const nextHost = room.players.values().next().value;
    if (nextHost) {
      room.hostId = nextHost.playerId;
      nextHost.isHost = true;
      nextHost.ready = true;
    }
  }

  broadcastRoomState(room);
}

function resolvePvpRound(room: ServerRoom): void {
  const list = Array.from(room.players.values());
  list.sort((a, b) => b.progress.score - a.progress.score || b.progress.kills - a.progress.kills);
  const top = list[0] ?? null;

  for (const p of list) {
    if (top && p.playerId !== top.playerId && room.config.mode === 'pvp_duel') {
      p.lives = Math.max(0, p.lives - 1);
    }
  }

  const aliveCount = list.filter((p) => p.lives > 0).length;
  const scoreGoalReached = Boolean(top && top.progress.score >= room.config.scoreLimit);
  const matchFinished =
    room.config.mode === 'pvp_duel'
      ? aliveCount <= 1 || scoreGoalReached
      : true;

  if (matchFinished) {
    room.phase = 'finished';
    room.winnerId = top?.playerId ?? null;
  } else {
    room.pvpRound += 1;
    room.pvpFinishedIds.clear();
  }

  const summary: PvpRoundSummary = {
    round: room.pvpRound,
    winnerId: top?.playerId ?? null,
    winnerName: top?.nickname ?? null,
    scores: list.map((p) => ({
      playerId: p.playerId,
      nickname: p.nickname,
      score: p.progress.score,
      kills: p.progress.kills,
      deaths: p.progress.deaths,
      lives: p.lives,
    })),
    matchFinished,
  };

  broadcastRoom(room, { type: 'pvp:resolved', roomCode: room.roomCode, summary });
  broadcastRoomState(room);
}

function handleClientMessage(ws: WebSocket, session: ClientSession, msg: ClientMessage): void {
  if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
    sendJson(ws, { type: 'error', code: 'BAD_MESSAGE', message: 'Невірний формат повідомлення.' });
    return;
  }

  switch (msg.type) {
    case 'ping': {
      sendJson(ws, { type: 'pong', serverTime: Date.now() });
      return;
    }

    case 'room:create': {
      removePlayerFromCurrentRoom(ws, session);
      const roomCode = generateRoomCode();
      const defaultCfg: MultiplayerRoomConfig = {
        mode: 'draft_arena',
        mapSize: 'medium',
        rogueliteMapSize: 'standard',
        difficulty: 'medium',
        scoreLimit: 5,
        timeLimit: 180,
        maxPlayers: 8,
        draftSubMode: '1v1',
        draftWinsPerPoint: 2,
        draftCardsPerDraft: 1,
        draftOfferCount: 5,
        draftMultiPickMode: 'new_hand',
        draftFriendlyFire: true,
      };
      const config = sanitizeConfig(defaultCfg, msg.config);
      const hostPlayer = createPlayerRecord(
        session.playerId,
        msg.player,
        true,
        config.mode === 'teams' ? 'blue' : null
      );
      const room: ServerRoom = {
        roomCode,
        phase: 'lobby',
        hostId: session.playerId,
        seed: generateDeterministicSeed(),
        config,
        players: new Map([[session.playerId, hostPlayer]]),
        sockets: new Map([[session.playerId, ws]]),
        pvpRound: 1,
        pvpFinishedIds: new Set(),
        coopEvents: [],
        seenCoopEventIds: new Set(),
        winnerId: null,
        createdAt: Date.now(),
        lastActivityAt: Date.now(),
      };
      rooms.set(roomCode, room);
      session.roomCode = roomCode;
      broadcastRoomState(room);
      return;
    }

    case 'room:join': {
      const code = normalizeRoomCode(msg.roomCode);
      if (!code) {
        sendJson(ws, {
          type: 'error',
          code: 'INVALID_CODE',
          message: 'Введіть 6-символьний код кімнати (напр. K7B-42X).',
        });
        return;
      }
      const room = rooms.get(code);
      if (!room) {
        sendJson(ws, {
          type: 'error',
          code: 'ROOM_NOT_FOUND',
          message: `Кімнату ${code} не знайдено.`,
        });
        return;
      }
      if (room.phase !== 'lobby' && !room.players.has(session.playerId)) {
        sendJson(ws, {
          type: 'error',
          code: 'ALREADY_STARTED',
          message: `Матч у кімнаті ${code} вже розпочався.`,
        });
        return;
      }
      if (room.players.size >= room.config.maxPlayers && !room.players.has(session.playerId)) {
        sendJson(ws, {
          type: 'error',
          code: 'ROOM_FULL',
          message: `У кімнаті ${code} немає вільних місць.`,
        });
        return;
      }

      if (session.roomCode && session.roomCode !== code) {
        removePlayerFromCurrentRoom(ws, session);
      }

      const blueCount = Array.from(room.players.values()).filter((p) => p.team === 'blue').length;
      const redCount = Array.from(room.players.values()).filter((p) => p.team === 'red').length;
      const autoTeam: 'blue' | 'red' | null =
        room.config.mode === 'teams' ? (blueCount <= redCount ? 'blue' : 'red') : null;

      const existing = room.players.get(session.playerId);
      if (existing) {
        existing.connected = true;
      } else {
        room.players.set(
          session.playerId,
          createPlayerRecord(session.playerId, msg.player, false, autoTeam)
        );
      }
      room.sockets.set(session.playerId, ws);
      session.roomCode = code;
      broadcastRoomState(room);
      return;
    }

    case 'room:leave': {
      removePlayerFromCurrentRoom(ws, session);
      return;
    }

    case 'room:update_config': {
      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room) return;
      if (room.hostId !== session.playerId) {
        sendJson(ws, {
          type: 'error',
          code: 'NOT_HOST',
          message: 'Тільки хост кімнати може змінювати налаштування.',
        });
        return;
      }
      if (room.phase !== 'lobby') {
        sendJson(ws, {
          type: 'error',
          code: 'LOCKED',
          message: 'Налаштування недоступні під час активного матчу.',
        });
        return;
      }
      room.config = sanitizeConfig(room.config, msg.config);
      // Auto-assign teams when switching to/from team mode
      let idx = 0;
      for (const p of room.players.values()) {
        p.team = room.config.mode === 'teams' ? (idx % 2 === 0 ? 'blue' : 'red') : null;
        idx++;
      }
      broadcastRoomState(room);
      return;
    }

    case 'room:update_player': {
      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room) return;
      const player = room.players.get(session.playerId);
      if (!player || !msg.patch || typeof msg.patch !== 'object') return;

      if (msg.patch.nickname !== undefined) player.nickname = sanitizeNickname(msg.patch.nickname);
      if (msg.patch.avatarId && VALID_AVATARS.has(msg.patch.avatarId)) {
        player.avatarId = msg.patch.avatarId;
      }
      if (msg.patch.customAvatarDataUrl !== undefined) {
        player.customAvatarDataUrl = sanitizeAvatarDataUrl(msg.patch.customAvatarDataUrl);
      }
      if (typeof msg.patch.tankClass === 'string' && msg.patch.tankClass.length <= 28) {
        player.tankClass = msg.patch.tankClass as TankClassId;
      }
      if (typeof msg.patch.heroId === 'string' && msg.patch.heroId.length <= 24) {
        player.heroId = msg.patch.heroId as RogueliteHeroId;
      }
      if (msg.patch.customTank !== undefined) {
        player.customTank = msg.patch.customTank ?? null;
      }
      if (typeof msg.patch.ready === 'boolean') {
        player.ready = msg.patch.ready;
      }
      if (msg.patch.team === 'blue' || msg.patch.team === 'red' || msg.patch.team === null) {
        player.team = room.config.mode === 'teams' ? (msg.patch.team ?? 'blue') : null;
      }
      broadcastRoomState(room);
      return;
    }

    case 'room:start': {
      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room) return;
      if (room.hostId !== session.playerId) {
        sendJson(ws, {
          type: 'error',
          code: 'NOT_HOST',
          message: 'Тільки хост може запустити матч.',
        });
        return;
      }

      room.phase = 'playing';
      room.seed = generateDeterministicSeed();
      room.pvpRound = 1;
      room.pvpFinishedIds.clear();
      room.coopEvents = [];
      room.seenCoopEventIds.clear();
      room.winnerId = null;

      for (const p of room.players.values()) {
        p.lives = 3;
        p.progress = defaultProgress();
      }

      const startedAt = Date.now();
      broadcastRoom(room, {
        type: 'match:started',
        roomCode: room.roomCode,
        seed: room.seed,
        config: { ...room.config },
        startedAt,
      });
      broadcastRoomState(room);
      return;
    }

    case 'player:progress': {
      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room || room.phase !== 'playing') return;
      const player = room.players.get(session.playerId);
      if (!player || !msg.progress || typeof msg.progress !== 'object') return;

      const pr = msg.progress;
      if (typeof pr.floor === 'number' && Number.isFinite(pr.floor)) {
        player.progress.floor = Math.max(1, Math.min(20, Math.round(pr.floor)));
      }
      if (typeof pr.roomId === 'string') {
        player.progress.roomId = pr.roomId.slice(0, 12);
      }
      if (typeof pr.hp === 'number' && Number.isFinite(pr.hp)) {
        player.progress.hp = Math.max(0, Math.min(40, Math.round(pr.hp)));
      }
      if (typeof pr.maxHp === 'number' && Number.isFinite(pr.maxHp)) {
        player.progress.maxHp = Math.max(0, Math.min(40, Math.round(pr.maxHp)));
      }
      if (typeof pr.soulHp === 'number' && Number.isFinite(pr.soulHp)) {
        player.progress.soulHp = Math.max(0, Math.min(40, Math.round(pr.soulHp)));
      }
      if (typeof pr.kills === 'number' && Number.isFinite(pr.kills)) {
        player.progress.kills = Math.max(0, Math.min(99999, Math.round(pr.kills)));
      }
      if (typeof pr.artifacts === 'number' && Number.isFinite(pr.artifacts)) {
        player.progress.artifacts = Math.max(0, Math.min(999, Math.round(pr.artifacts)));
      }
      if (typeof pr.score === 'number' && Number.isFinite(pr.score)) {
        player.progress.score = Math.max(0, Math.min(99999, Math.round(pr.score)));
      }
      if (typeof pr.deaths === 'number' && Number.isFinite(pr.deaths)) {
        player.progress.deaths = Math.max(0, Math.min(9999, Math.round(pr.deaths)));
      }
      if (typeof pr.alive === 'boolean') player.progress.alive = pr.alive;
      if (typeof pr.finished === 'boolean') {
        player.progress.finished = pr.finished;
        if (pr.finished && room.config.mode === 'roguelite_race' && !room.winnerId) {
          room.winnerId = player.playerId;
          room.phase = 'finished';
        }
      }
      broadcastRoomState(room);
      return;
    }

    case 'pvp:enter': {
      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room) return;
      room.pvpFinishedIds.delete(session.playerId);
      broadcastRoomState(room);
      return;
    }

    case 'pvp:score': {
      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room || room.phase !== 'playing') return;
      const player = room.players.get(session.playerId);
      if (!player) return;

      player.progress.score = Math.max(0, Math.min(9999, Math.round(Number(msg.score) || 0)));
      player.progress.kills = Math.max(0, Math.min(9999, Math.round(Number(msg.kills) || 0)));
      player.progress.deaths = Math.max(0, Math.min(9999, Math.round(Number(msg.deaths) || 0)));
      broadcastRoomState(room);
      return;
    }

    case 'pvp:finish': {
      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room || room.phase !== 'playing') return;
      const player = room.players.get(session.playerId);
      if (!player) return;

      player.progress.score = Math.max(0, Math.min(9999, Math.round(Number(msg.score) || 0)));
      player.progress.kills = Math.max(0, Math.min(9999, Math.round(Number(msg.kills) || 0)));
      player.progress.deaths = Math.max(0, Math.min(9999, Math.round(Number(msg.deaths) || 0)));
      player.progress.finished = true;
      room.pvpFinishedIds.add(session.playerId);

      if (room.pvpFinishedIds.size >= room.players.size || msg.won) {
        resolvePvpRound(room);
      } else {
        broadcastRoomState(room);
      }
      return;
    }

    case 'coop:action': {
      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room || room.phase !== 'playing') return;
      const player = room.players.get(session.playerId);
      if (!player) return;

      const eventId =
        typeof msg.eventId === 'string' && msg.eventId.trim()
          ? msg.eventId.trim().slice(0, 48)
          : `${session.playerId}_${Date.now()}`;
      // Idempotency guard against reconnect/retry duplicates
      if (room.seenCoopEventIds.has(eventId)) return;
      room.seenCoopEventIds.add(eventId);

      const kind: CoopActionKind = VALID_COOP_KINDS.has(msg.kind) ? msg.kind : 'room_cleared';
      const event: CoopActionEvent = {
        eventId,
        playerId: session.playerId,
        nickname: player.nickname,
        kind,
        floor: Math.max(1, Math.min(20, Math.round(Number(msg.floor) || 1))),
        roomId: typeof msg.roomId === 'string' ? msg.roomId.slice(0, 12) : '6,6',
        detail: typeof msg.detail === 'string' ? msg.detail.replace(/[<>]/g, '').slice(0, 80) : '',
        timestamp: Date.now(),
      };

      room.coopEvents.push(event);
      if (room.coopEvents.length > 40) {
        room.coopEvents.splice(0, room.coopEvents.length - 40);
      }

      broadcastRoom(room, { type: 'coop:event', roomCode: room.roomCode, event });
      broadcastRoomState(room);
      return;
    }

    case 'draft:tank_sync': {
      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room || room.phase !== 'playing') return;
      const out: ServerMessage = {
        type: 'draft:tank_sync',
        senderId: session.playerId,
        tankId: String(msg.tankId || '').slice(0, 32),
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 0,
        angle: Number(msg.angle) || 0,
        turretAngle: Number(msg.turretAngle) || 0,
        hp: Number(msg.hp) || 0,
        shieldHp: Number(msg.shieldHp) || 0,
        ammo: Math.max(0, Math.min(30, Math.round(Number(msg.ammo) || 0))),
        reloading: Boolean(msg.reloading),
        alive: Boolean(msg.alive),
      };
      const raw = JSON.stringify(out);
      for (const [pid, sock] of room.sockets.entries()) {
        if (pid !== session.playerId && sock.readyState === WebSocket.OPEN) {
          sock.send(raw);
        }
      }
      return;
    }

    case 'draft:fire': {
      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room || room.phase !== 'playing') return;
      const out: ServerMessage = {
        type: 'draft:fire',
        senderId: session.playerId,
        tankId: String(msg.tankId || '').slice(0, 32),
        angle: Number(msg.angle) || 0,
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 0,
      };
      const raw = JSON.stringify(out);
      for (const [pid, sock] of room.sockets.entries()) {
        if (pid !== session.playerId && sock.readyState === WebSocket.OPEN) {
          sock.send(raw);
        }
      }
      return;
    }

    case 'draft:pick_card': {
      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room || room.phase !== 'playing') return;
      const cardId = Math.round(Number(msg.cardId) || 0);
      if (cardId < 1 || cardId > 300) return;
      const out: ServerMessage = {
        type: 'draft:pick_card',
        senderId: session.playerId,
        tankId: String(msg.tankId || '').slice(0, 32),
        cardId,
      };
      const raw = JSON.stringify(out);
      for (const [pid, sock] of room.sockets.entries()) {
        if (pid !== session.playerId && sock.readyState === WebSocket.OPEN) {
          sock.send(raw);
        }
      }
      return;
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: rooms.size,
      players: sessions.size,
      uptimeSec: Math.round(process.uptime()),
    });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: 32 * 1024,
  });

  wss.on('connection', (ws) => {
    const playerId = `P_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const session: ClientSession = { playerId, roomCode: null };
    sessions.set(ws, session);

    sendJson(ws, { type: 'welcome', playerId, serverTime: Date.now() });

    ws.on('message', (data) => {
      try {
        const text = typeof data === 'string' ? data : data.toString('utf8');
        const parsed = JSON.parse(text) as ClientMessage;
        handleClientMessage(ws, session, parsed);
      } catch {
        sendJson(ws, {
          type: 'error',
          code: 'INVALID_JSON',
          message: 'Некоректний JSON-пакет.',
        });
      }
    });

    ws.on('close', () => {
      removePlayerFromCurrentRoom(ws, session);
      sessions.delete(ws);
    });

    ws.on('error', () => {
      removePlayerFromCurrentRoom(ws, session);
      sessions.delete(ws);
    });
  });

  // Periodic cleanup of stale rooms idle for > 2 hours
  setInterval(() => {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const [code, room] of rooms.entries()) {
      if (room.players.size === 0 || room.lastActivityAt < cutoff) {
        rooms.delete(code);
      }
    }
  }, 60_000).unref();

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[Танчики.ІО Server] Listening on http://0.0.0.0:${PORT} (WebSocket /ws, mode=${IS_PROD ? 'prod' : 'dev'})`
    );
  });
}

startServer().catch((err) => {
  console.error('[Танчики.ІО Server] Fatal startup error:', err);
  process.exit(1);
});
