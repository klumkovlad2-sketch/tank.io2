import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientMessage,
  CoopActionEvent,
  CoopActionKind,
  MultiplayerRoomConfig,
  PlayerJoinIdentity,
  PlayerProgressSnapshot,
  PvpRoundSummary,
  RoomSnapshot,
  ServerMessage,
} from '../game/multiplayerTypes';

export interface MatchStartPayload {
  roomCode: string;
  seed: string;
  config: MultiplayerRoomConfig;
  startedAt: number;
}

export type DraftServerEvent =
  | Extract<ServerMessage, { type: 'draft:tank_sync' }>
  | Extract<ServerMessage, { type: 'draft:fire' }>
  | Extract<ServerMessage, { type: 'draft:pick_card' }>;

export interface UseMultiplayerResult {
  connected: boolean;
  connecting: boolean;
  playerId: string | null;
  room: RoomSnapshot | null;
  lastMatchStart: MatchStartPayload | null;
  lastPvpResult: PvpRoundSummary | null;
  lastCoopEvent: CoopActionEvent | null;
  error: string | null;
  clearError: () => void;
  clearPvpResult: () => void;
  clearMatchStart: () => void;
  connect: () => void;
  createRoom: (player: PlayerJoinIdentity, config?: Partial<MultiplayerRoomConfig>) => void;
  joinRoom: (roomCode: string, player: PlayerJoinIdentity) => void;
  updateConfig: (config: Partial<MultiplayerRoomConfig>) => void;
  updatePlayer: (
    patch: Partial<PlayerJoinIdentity> & { ready?: boolean; team?: 'blue' | 'red' | null }
  ) => void;
  setReady: (ready: boolean) => void;
  startMatch: () => void;
  syncProgress: (progress: Partial<PlayerProgressSnapshot>) => void;
  enterPvp: (round?: number) => void;
  submitScore: (score: number, kills: number, deaths: number) => void;
  finishPvp: (score: number, kills: number, deaths: number, won: boolean) => void;
  sendCoopAction: (
    kind: CoopActionKind,
    floor: number,
    roomId: string,
    detail: string,
    eventId?: string
  ) => void;
  sendDraftTankSync: (pkt: {
    tankId: string;
    x: number;
    y: number;
    angle: number;
    turretAngle: number;
    hp: number;
    shieldHp: number;
    ammo: number;
    reloading: boolean;
    alive: boolean;
  }) => void;
  sendDraftFire: (tankId: string, angle: number, x: number, y: number) => void;
  sendDraftPickCard: (tankId: string, cardId: number) => void;
  setDraftEventHandler: (fn: ((ev: DraftServerEvent) => void) | null) => void;
  leaveRoom: () => void;
}

function getWsUrl(): string {
  if (typeof window === 'undefined') return 'ws://localhost:3000/ws';
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function useMultiplayer(): UseMultiplayerResult {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const retryCountRef = useRef<number>(0);
  const pendingQueueRef = useRef<ClientMessage[]>([]);
  const activeIdentityRef = useRef<PlayerJoinIdentity | null>(null);
  const activeRoomCodeRef = useRef<string | null>(null);
  const shouldAutoReconnectRef = useRef<boolean>(false);
  const draftEventHandlerRef = useRef<((ev: DraftServerEvent) => void) | null>(null);

  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [lastMatchStart, setLastMatchStart] = useState<MatchStartPayload | null>(null);
  const [lastPvpResult, setLastPvpResult] = useState<PvpRoundSummary | null>(null);
  const [lastCoopEvent, setLastCoopEvent] = useState<CoopActionEvent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clearTimers = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (pingTimerRef.current !== null) {
      window.clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
  }, []);

  const flushQueue = useCallback((ws: WebSocket) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    while (pendingQueueRef.current.length > 0) {
      const next = pendingQueueRef.current.shift();
      if (next) {
        ws.send(JSON.stringify(next));
      }
    }
  }, []);

  const openSocket = useCallback(() => {
    if (typeof window === 'undefined') return;
    const existing = wsRef.current;
    if (
      existing &&
      (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    shouldAutoReconnectRef.current = true;
    setConnecting(true);

    try {
      const ws = new WebSocket(getWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        retryCountRef.current = 0;
        setConnected(true);
        setConnecting(false);
        setError(null);

        // If we had an active room before disconnect, rejoin automatically
        if (activeRoomCodeRef.current && activeIdentityRef.current) {
          ws.send(
            JSON.stringify({
              type: 'room:join',
              roomCode: activeRoomCodeRef.current,
              player: activeIdentityRef.current,
            } satisfies ClientMessage)
          );
        }

        flushQueue(ws);

        if (pingTimerRef.current !== null) {
          window.clearInterval(pingTimerRef.current);
        }
        pingTimerRef.current = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' } satisfies ClientMessage));
          }
        }, 25000);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as ServerMessage;
          switch (msg.type) {
            case 'welcome':
              setPlayerId(msg.playerId);
              break;
            case 'room:state':
              setRoom(msg.room);
              activeRoomCodeRef.current = msg.room.roomCode;
              break;
            case 'match:started':
              setLastMatchStart({
                roomCode: msg.roomCode,
                seed: msg.seed,
                config: msg.config,
                startedAt: msg.startedAt,
              });
              break;
            case 'pvp:resolved':
              setLastPvpResult(msg.summary);
              break;
            case 'coop:event':
              setLastCoopEvent(msg.event);
              break;
            case 'draft:tank_sync':
            case 'draft:fire':
            case 'draft:pick_card':
              draftEventHandlerRef.current?.(msg);
              break;
            case 'error':
              setError(msg.message);
              if (msg.code === 'ROOM_NOT_FOUND') {
                activeRoomCodeRef.current = null;
              }
              break;
            case 'pong':
              break;
          }
        } catch {
          // ignore malformed server messages
        }
      };

      ws.onclose = () => {
        setConnected(false);
        setConnecting(false);
        if (pingTimerRef.current !== null) {
          window.clearInterval(pingTimerRef.current);
          pingTimerRef.current = null;
        }
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (shouldAutoReconnectRef.current && retryCountRef.current < 8) {
          const delay = Math.min(12000, 900 * Math.pow(1.6, retryCountRef.current));
          retryCountRef.current += 1;
          reconnectTimerRef.current = window.setTimeout(() => {
            openSocket();
          }, delay);
        }
      };

      ws.onerror = () => {
        setError('Не вдалося підключитися до сервера мультиплеєра (/ws).');
      };
    } catch {
      setConnecting(false);
      setError('Помилка ініціалізації WebSocket.');
    }
  }, [flushQueue]);

  const sendMessage = useCallback(
    (msg: ClientMessage) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
      } else {
        pendingQueueRef.current.push(msg);
        if (pendingQueueRef.current.length > 20) {
          pendingQueueRef.current.shift();
        }
        openSocket();
      }
    },
    [openSocket]
  );

  useEffect(() => {
    return () => {
      shouldAutoReconnectRef.current = false;
      clearTimers();
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
  }, [clearTimers]);

  const createRoom = useCallback(
    (player: PlayerJoinIdentity, config?: Partial<MultiplayerRoomConfig>) => {
      setError(null);
      activeIdentityRef.current = player;
      sendMessage({ type: 'room:create', player, config });
    },
    [sendMessage]
  );

  const joinRoom = useCallback(
    (roomCode: string, player: PlayerJoinIdentity) => {
      setError(null);
      activeIdentityRef.current = player;
      sendMessage({ type: 'room:join', roomCode, player });
    },
    [sendMessage]
  );

  const updateConfig = useCallback(
    (config: Partial<MultiplayerRoomConfig>) => {
      sendMessage({ type: 'room:update_config', config });
    },
    [sendMessage]
  );

  const updatePlayer = useCallback(
    (patch: Partial<PlayerJoinIdentity> & { ready?: boolean; team?: 'blue' | 'red' | null }) => {
      if (activeIdentityRef.current) {
        activeIdentityRef.current = {
          ...activeIdentityRef.current,
          ...(patch.nickname !== undefined ? { nickname: patch.nickname } : {}),
          ...(patch.avatarId !== undefined ? { avatarId: patch.avatarId } : {}),
          ...(patch.tankClass !== undefined ? { tankClass: patch.tankClass } : {}),
          ...(patch.heroId !== undefined ? { heroId: patch.heroId } : {}),
        };
      }
      sendMessage({ type: 'room:update_player', patch });
    },
    [sendMessage]
  );

  const setReady = useCallback(
    (ready: boolean) => {
      sendMessage({ type: 'room:update_player', patch: { ready } });
    },
    [sendMessage]
  );

  const startMatch = useCallback(() => {
    setError(null);
    sendMessage({ type: 'room:start' });
  }, [sendMessage]);

  const syncProgress = useCallback(
    (progress: Partial<PlayerProgressSnapshot>) => {
      if (!activeRoomCodeRef.current) return;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'player:progress', progress } satisfies ClientMessage));
      }
    },
    []
  );

  const enterPvp = useCallback(
    (round?: number) => {
      if (!activeRoomCodeRef.current) return;
      sendMessage({ type: 'pvp:enter', round });
    },
    [sendMessage]
  );

  const submitScore = useCallback(
    (score: number, kills: number, deaths: number) => {
      if (!activeRoomCodeRef.current) return;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'pvp:score', score, kills, deaths } satisfies ClientMessage));
      }
    },
    []
  );

  const finishPvp = useCallback(
    (score: number, kills: number, deaths: number, won: boolean) => {
      if (!activeRoomCodeRef.current) return;
      sendMessage({ type: 'pvp:finish', score, kills, deaths, won });
    },
    [sendMessage]
  );

  const sendCoopAction = useCallback(
    (kind: CoopActionKind, floor: number, roomId: string, detail: string, eventId?: string) => {
      if (!activeRoomCodeRef.current) return;
      const id =
        eventId ||
        `${kind}_${floor}_${roomId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      sendMessage({
        type: 'coop:action',
        eventId: id,
        kind,
        floor,
        roomId,
        detail,
      });
    },
    [sendMessage]
  );

  const sendDraftTankSync = useCallback(
    (pkt: {
      tankId: string;
      x: number;
      y: number;
      angle: number;
      turretAngle: number;
      hp: number;
      shieldHp: number;
      ammo: number;
      reloading: boolean;
      alive: boolean;
    }) => {
      if (!activeRoomCodeRef.current) return;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'draft:tank_sync', ...pkt } satisfies ClientMessage));
      }
    },
    []
  );

  const sendDraftFire = useCallback((tankId: string, angle: number, x: number, y: number) => {
    if (!activeRoomCodeRef.current) return;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'draft:fire', tankId, angle, x, y } satisfies ClientMessage));
    }
  }, []);

  const sendDraftPickCard = useCallback(
    (tankId: string, cardId: number) => {
      if (!activeRoomCodeRef.current) return;
      sendMessage({ type: 'draft:pick_card', tankId, cardId });
    },
    [sendMessage]
  );

  const setDraftEventHandler = useCallback((fn: ((ev: DraftServerEvent) => void) | null) => {
    draftEventHandlerRef.current = fn;
  }, []);

  const leaveRoom = useCallback(() => {
    activeRoomCodeRef.current = null;
    setRoom(null);
    setLastPvpResult(null);
    setLastMatchStart(null);
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'room:leave' } satisfies ClientMessage));
    }
  }, []);

  return {
    connected,
    connecting,
    playerId,
    room,
    lastMatchStart,
    lastPvpResult,
    lastCoopEvent,
    error,
    clearError: () => setError(null),
    clearPvpResult: () => setLastPvpResult(null),
    clearMatchStart: () => setLastMatchStart(null),
    connect: openSocket,
    createRoom,
    joinRoom,
    updateConfig,
    updatePlayer,
    setReady,
    startMatch,
    syncProgress,
    enterPvp,
    submitScore,
    finishPvp,
    sendCoopAction,
    sendDraftTankSync,
    sendDraftFire,
    sendDraftPickCard,
    setDraftEventHandler,
    leaveRoom,
  };
}
