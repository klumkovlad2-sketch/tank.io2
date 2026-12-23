import { useEffect, useRef, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';
import { CheatsModal } from './components/CheatsModal';
import { DraftArenaHud } from './components/DraftArenaHud';
import { DraftMatchModal } from './components/DraftMatchModal';
import { DraftPickOverlay } from './components/DraftPickOverlay';
import { GameHud } from './components/GameHud';
import { HangarModal } from './components/HangarModal';
import { MatchModal } from './components/MatchModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { MultiplayerOverlayBar } from './components/MultiplayerOverlayBar';
import { OnboardingModal } from './components/OnboardingModal';
import { OptionsModal } from './components/OptionsModal';
import { RogueliteHud } from './components/RogueliteHud';
import { RogueliteModal } from './components/RogueliteModal';
import { RunStatsModal } from './components/RunStatsModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { useMultiplayer } from './hooks/useMultiplayer';
import { soundEngine } from './game/audio';
import { setActiveCustomTankDesign } from './game/battlefieldArt';
import {
  DraftArenaEngine,
  DraftHudSnapshot,
  DraftMatchConfig,
} from './game/draftArenaEngine';
import {
  createDefaultDraftSlots,
  DraftMultiPickMode,
  DraftSlotConfig,
  DraftSubMode,
} from './game/draftArenas';
import { TankGameEngine } from './game/engine';
import {
  AppSettings,
  CustomTankDesign,
  loadCustomTankDesign,
  loadMobileLayout,
  loadPlayerProfile,
  loadSavedRunPreview,
  loadSettings,
  MobileLayoutConfig,
  PlayerProfile,
  SavedRunPreview,
  saveCustomTankDesign,
  saveMobileLayout,
  savePlayerProfile,
  saveRunPreview,
  saveSettings,
} from './game/playerMeta';
import { RogueliteEngine, RogueliteHudSnapshot } from './game/rogueliteEngine';
import { getRogueliteHero, ROGUELITE_HEROES, RogueliteHeroId } from './game/rogueliteHeroes';
import { generateRandomSeedCode } from './game/rng';
import { TANK_CLASS_MAP, TankClassId } from './game/tankClasses';
import {
  GameConfig,
  GameState,
  HudSnapshot,
  MapSize,
  RogueliteMapSize,
  TouchInputState,
} from './game/types';
import { isAppFullscreen, toggleAppFullscreen } from './utils/fullscreen';

const DEFAULT_CONFIG: GameConfig = {
  mode: 'draft_arena',
  rule: 'score',
  difficulty: 'medium',
  mapSize: 'medium',
  ffaBotCount: 3,
  teamCount: 2,
  botsPerTeam: 2,
  targetScore: 10,
  seed: generateRandomSeedCode(),
  graphicsMode: 'grim',
  autoHullTurn: false,
  tankClass: 'standard',
  rogueliteHero: 'vanguard',
  rogueliteMapSize: 'standard',
  experimentalTanks: true,
  draftSubMode: '1v1',
  draftFriendlyFire: true,
  draftTargetScore: 5,
  draftWinsPerPoint: 2,
  draftCardsPerDraft: 1,
  draftOfferCount: 5,
  draftMultiPickMode: 'new_hand',
};

function loadSavedConfig(): GameConfig {
  try {
    const raw = localStorage.getItem('tanchiki_config');
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw);
    const savedClass = parsed.tankClass as TankClassId;
    const validDraftSub: DraftSubMode[] = ['1v1', '2v2', '2v2v2', '3v3', '1v1v1', '1v1v1v1'];
    const dSub = validDraftSub.includes(parsed.draftSubMode)
      ? (parsed.draftSubMode as DraftSubMode)
      : '1v1';
    const dTarget = [3, 5, 7, 10].includes(Number(parsed.draftTargetScore))
      ? Number(parsed.draftTargetScore)
      : 5;
    const dWinsPerPoint = [1, 2, 3, 4, 5].includes(Number(parsed.draftWinsPerPoint))
      ? Number(parsed.draftWinsPerPoint)
      : 2;
    const dCardsPerDraft = [1, 2, 3].includes(Number(parsed.draftCardsPerDraft))
      ? Number(parsed.draftCardsPerDraft)
      : 1;
    const dOfferCount = [3, 4, 5, 6].includes(Number(parsed.draftOfferCount))
      ? Number(parsed.draftOfferCount)
      : 5;
    const dMultiPick: DraftMultiPickMode =
      parsed.draftMultiPickMode === 'same_hand' ? 'same_hand' : 'new_hand';
    return {
      mode:
        parsed.mode === 'teams'
          ? 'teams'
          : parsed.mode === 'ffa'
            ? 'ffa'
            : parsed.mode === 'roguelite'
              ? 'roguelite'
              : 'draft_arena',
      rule: parsed.rule === 'elimination' ? 'elimination' : 'score',
      difficulty:
        parsed.difficulty === 'easy' || parsed.difficulty === 'hard'
          ? parsed.difficulty
          : 'medium',
      mapSize: (['small', 'medium', 'large', 'huge'].includes(parsed.mapSize)
        ? parsed.mapSize
        : 'medium') as MapSize,
      ffaBotCount: Math.max(1, Math.min(7, Number(parsed.ffaBotCount) || 3)),
      teamCount: Math.max(2, Math.min(4, Number(parsed.teamCount) || 2)),
      botsPerTeam: Math.max(1, Math.min(3, Number(parsed.botsPerTeam) || 2)),
      targetScore: [3, 5, 7, 10, 15, 20].includes(Number(parsed.targetScore))
        ? Number(parsed.targetScore)
        : 10,
      seed: generateRandomSeedCode(),
      graphicsMode: parsed.graphicsMode === 'classic' ? 'classic' : 'grim',
      autoHullTurn: Boolean(parsed.autoHullTurn),
      tankClass: savedClass && savedClass in TANK_CLASS_MAP ? savedClass : 'standard',
      rogueliteHero: ROGUELITE_HEROES.some((h) => h.id === parsed.rogueliteHero)
        ? (parsed.rogueliteHero as RogueliteHeroId)
        : 'vanguard',
      rogueliteMapSize: (['compact', 'standard', 'operation'].includes(parsed.rogueliteMapSize)
        ? parsed.rogueliteMapSize
        : 'standard') as RogueliteMapSize,
      experimentalTanks: parsed.experimentalTanks !== false,
      draftSubMode: dSub,
      draftFriendlyFire: parsed.draftFriendlyFire !== false,
      draftTargetScore: dTarget,
      draftWinsPerPoint: dWinsPerPoint,
      draftCardsPerDraft: dCardsPerDraft,
      draftOfferCount: dOfferCount,
      draftMultiPickMode: dMultiPick,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth < 768
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const classicEngineRef = useRef<TankGameEngine | null>(null);
  const rogueEngineRef = useRef<RogueliteEngine | null>(null);
  const draftEngineRef = useRef<DraftArenaEngine | null>(null);
  const pendingDraftRef = useRef<DraftMatchConfig | null>(null);
  const lastDraftConfigRef = useRef<DraftMatchConfig | null>(null);

  const [activeEngineKind, setActiveEngineKind] = useState<'classic' | 'roguelite' | 'draft'>(
    'classic'
  );
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [config, setConfig] = useState<GameConfig>(loadSavedConfig);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [rgHud, setRgHud] = useState<RogueliteHudSnapshot | null>(null);
  const [draftHud, setDraftHud] = useState<DraftHudSnapshot | null>(null);

  // Player meta, Hangar customization, Options, Saved Run & Mobile Layout
  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [customTank, setCustomTank] = useState<CustomTankDesign>(() => {
    const loaded = loadCustomTankDesign();
    setActiveCustomTankDesign(loaded);
    return loaded;
  });
  const [mobileLayout, setMobileLayout] = useState<MobileLayoutConfig>(() => loadMobileLayout());
  const [savedRun, setSavedRun] = useState<SavedRunPreview | null>(() => loadSavedRunPreview());

  // Modals
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(() => !loadPlayerProfile().onboarded);
  const [hangarOpen, setHangarOpen] = useState<boolean>(false);
  const [optionsOpen, setOptionsOpen] = useState<boolean>(false);
  const [multiplayerOpen, setMultiplayerOpen] = useState<boolean>(false);
  const [mobileEditMode, setMobileEditMode] = useState<boolean>(false);
  const [cheatsOpen, setCheatsOpen] = useState<boolean>(false);
  const [runStatsOpen, setRunStatsOpen] = useState<boolean>(false);

  // Authoritative WebSocket Multiplayer client
  const mp = useMultiplayer();
  const pendingRogueliteRef = useRef<{
    seed: string;
    heroId: RogueliteHeroId;
    mapSize: RogueliteMapSize;
  } | null>(null);
  const lastMpFloorRef = useRef<number>(1);
  const lastMpSyncAtRef = useRef<number>(0);
  const mpFinishedSentRef = useRef<boolean>(false);

  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [musicMuted, setMusicMuted] = useState<boolean>(() => soundEngine.isMusicMuted());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isAppFullscreen());
  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(false);
  const [rotateDismissed, setRotateDismissed] = useState<boolean>(false);
  const [isTouchUI, setIsTouchUI] = useState<boolean>(detectTouchDevice);

  // Persist & apply audio/particle/AI debug/shield keybind settings
  useEffect(() => {
    soundEngine.setSfxVolume(settings.sfxVolume);
    soundEngine.setBgmVolume(settings.bgmVolume);
    classicEngineRef.current?.setParticleIntensity(settings.particleIntensity);
    classicEngineRef.current?.setShowAiRays(settings.showAiRays);
    rogueEngineRef.current?.setParticleIntensity(settings.particleIntensity);
    draftEngineRef.current?.setParticleIntensity(settings.particleIntensity);
    draftEngineRef.current?.setShowAiRays(settings.showAiRays);
    draftEngineRef.current?.setShieldKey(settings.shieldKey);
  }, [settings]);

  // Keep saved roguelite run preview updated when progressing floors
  useEffect(() => {
    if (activeEngineKind === 'roguelite' && rgHud && gameState === 'PLAYING') {
      const nextPreview: SavedRunPreview = {
        seed: rgHud.seed,
        heroId: rgHud.heroId,
        floorNumber: rgHud.floorNumber,
        kills: rgHud.kills,
        savedAt: Date.now(),
      };
      setSavedRun(nextPreview);
      saveRunPreview(nextPreview);
    }
  }, [activeEngineKind, rgHud?.seed, rgHud?.heroId, rgHud?.floorNumber, rgHud?.kills, gameState]);

  // Global hotkeys (Space/Enter start on Title Menu, M mute, Tab/I stats, F2 cheats, Esc close modals)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA';
      if (inInput) return;

      if (e.code === 'Escape') {
        if (mobileEditMode) {
          setMobileEditMode(false);
          return;
        }
        if (multiplayerOpen) {
          setMultiplayerOpen(false);
          return;
        }
        if (optionsOpen) {
          setOptionsOpen(false);
          return;
        }
        if (hangarOpen) {
          setHangarOpen(false);
          return;
        }
        if (profileModalOpen && profile.onboarded) {
          setProfileModalOpen(false);
          return;
        }
      }

      if (e.code === 'KeyM' && !profileModalOpen && !multiplayerOpen) {
        setMuted(soundEngine.toggleMute());
        return;
      }

      if (
        (e.code === 'Space' || e.code === 'Enter') &&
        gameState === 'TITLE_MENU' &&
        !profileModalOpen &&
        !hangarOpen &&
        !optionsOpen &&
        !multiplayerOpen &&
        !mobileEditMode
      ) {
        e.preventDefault();
        handleStart();
        return;
      }

      if (
        (e.code === 'Tab' || e.code === 'KeyI') &&
        activeEngineKind === 'roguelite' &&
        gameState !== 'TITLE_MENU'
      ) {
        e.preventDefault();
        setCheatsOpen(false);
        setRunStatsOpen((prev) => {
          const next = !prev;
          if (next) rogueEngineRef.current?.pause();
          else rogueEngineRef.current?.resume();
          return next;
        });
      } else if (
        e.code === 'F2' &&
        activeEngineKind === 'roguelite' &&
        gameState !== 'TITLE_MENU'
      ) {
        e.preventDefault();
        setRunStatsOpen(false);
        setCheatsOpen((prev) => {
          const next = !prev;
          if (next) rogueEngineRef.current?.pause();
          else rogueEngineRef.current?.resume();
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeEngineKind,
    gameState,
    profileModalOpen,
    profile.onboarded,
    hangarOpen,
    optionsOpen,
    multiplayerOpen,
    mobileEditMode,
    config,
  ]);

  useEffect(() => {
    const updateLayout = () => {
      setIsTouchUI(detectTouchDevice());
      setIsPortraitMobile(window.innerWidth < 700 && window.innerHeight > window.innerWidth * 1.05);
    };
    const updateFs = () => setIsFullscreen(isAppFullscreen());
    updateLayout();
    window.addEventListener('resize', updateLayout);
    document.addEventListener('fullscreenchange', updateFs);
    return () => {
      window.removeEventListener('resize', updateLayout);
      document.removeEventListener('fullscreenchange', updateFs);
    };
  }, []);

  // Lifecycle manager: mounts TankGameEngine, RogueliteEngine, or DraftArenaEngine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (activeEngineKind === 'classic') {
      rogueEngineRef.current?.destroy();
      rogueEngineRef.current = null;
      draftEngineRef.current?.destroy();
      draftEngineRef.current = null;

      const engine = new TankGameEngine(
        canvas,
        { ...config, playerName: profile.nickname },
        {
          onHudUpdate: (snapshot) => setHud(snapshot),
          onGameStateChange: (nextState) => {
            setGameState(nextState);
          },
        }
      );
      engine.setParticleIntensity(settings.particleIntensity);
      engine.setShowAiRays(settings.showAiRays);
      classicEngineRef.current = engine;
      soundEngine.setMusicMood('menu');
      return () => {
        engine.destroy();
        classicEngineRef.current = null;
      };
    } else if (activeEngineKind === 'roguelite') {
      classicEngineRef.current?.destroy();
      classicEngineRef.current = null;
      draftEngineRef.current?.destroy();
      draftEngineRef.current = null;

      const pending = pendingRogueliteRef.current;
      pendingRogueliteRef.current = null;
      const heroIdInit = pending?.heroId ?? config.rogueliteHero ?? 'vanguard';
      const heroSpecInit = getRogueliteHero(heroIdInit);
      const seedInit = pending?.seed ?? config.seed;
      const mapSizeInit = pending?.mapSize ?? config.rogueliteMapSize ?? 'standard';

      const rg = new RogueliteEngine(
        canvas,
        seedInit,
        {
          onHudUpdate: (snap) => setRgHud(snap),
          onStateChange: (nextState) => setGameState(nextState),
        },
        {
          graphicsMode: config.graphicsMode,
          autoHullTurn: config.autoHullTurn,
          tankClass: heroSpecInit.visualClass,
          rogueliteHero: heroIdInit,
          rogueliteMapSize: mapSizeInit,
        }
      );
      rg.setParticleIntensity(settings.particleIntensity);
      rogueEngineRef.current = rg;
      return () => {
        rg.destroy();
        rogueEngineRef.current = null;
      };
    } else {
      classicEngineRef.current?.destroy();
      classicEngineRef.current = null;
      rogueEngineRef.current?.destroy();
      rogueEngineRef.current = null;

      const subMode = config.draftSubMode ?? '1v1';
      const fallbackCfg: DraftMatchConfig = {
        subMode,
        friendlyFire: config.draftFriendlyFire !== false,
        targetScore: config.draftTargetScore ?? 5,
        winsPerPoint: config.draftWinsPerPoint ?? 2,
        cardsPerDraft: config.draftCardsPerDraft ?? 1,
        offerCount: config.draftOfferCount ?? 5,
        multiPickMode: config.draftMultiPickMode ?? 'new_hand',
        slots: createDefaultDraftSlots(subMode, profile.nickname, config.difficulty),
        seed: generateRandomSeedCode(),
        graphicsMode: config.graphicsMode,
        autoHullTurn: config.autoHullTurn,
        localPlayerSlotId: 'slot_0',
      };
      const matchCfg = pendingDraftRef.current ?? fallbackCfg;
      pendingDraftRef.current = null;
      lastDraftConfigRef.current = matchCfg;

      const de = new DraftArenaEngine(canvas, matchCfg, {
        onHudUpdate: (snap) => setDraftHud(snap),
        onStateChange: (nextState) => setGameState(nextState),
        onMultiplayerLocalSync: (pkt) => {
          if (matchCfg.isMultiplayer) mp.sendDraftTankSync(pkt);
        },
        onMultiplayerLocalFire: (tankId, angle, x, y) => {
          if (matchCfg.isMultiplayer) mp.sendDraftFire(tankId, angle, x, y);
        },
        onMultiplayerPickCard: (tankId, cardId) => {
          if (matchCfg.isMultiplayer) mp.sendDraftPickCard(tankId, cardId);
        },
      });
      de.setParticleIntensity(settings.particleIntensity);
      de.setShowAiRays(settings.showAiRays);
      de.setShieldKey(settings.shieldKey);
      draftEngineRef.current = de;
      soundEngine.setMusicMood('combat');
      return () => {
        de.destroy();
        draftEngineRef.current = null;
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEngineKind]);

  // Forward WebSocket Draft Arena events directly to active DraftArenaEngine
  useEffect(() => {
    if (activeEngineKind !== 'draft') {
      mp.setDraftEventHandler(null);
      return;
    }
    mp.setDraftEventHandler((ev) => {
      const eng = draftEngineRef.current;
      if (!eng) return;
      if (ev.type === 'draft:tank_sync') {
        eng.applyRemoteTankState({
          tankId: ev.tankId,
          x: ev.x,
          y: ev.y,
          angle: ev.angle,
          turretAngle: ev.turretAngle,
          hp: ev.hp,
          shieldHp: ev.shieldHp,
          ammo: ev.ammo,
          reloading: ev.reloading,
          alive: ev.alive,
        });
      } else if (ev.type === 'draft:fire') {
        eng.applyRemoteFire(ev.tankId, ev.angle, ev.x, ev.y);
      } else if (ev.type === 'draft:pick_card') {
        eng.pickDraftCard(ev.tankId, ev.cardId, true);
      }
    });
    return () => mp.setDraftEventHandler(null);
  }, [activeEngineKind, mp]);

  // Push live toggles (graphics mode, auto-turn, tank class) straight to active engines & root theme
  useEffect(() => {
    document.documentElement.classList.toggle('grim-mode', config.graphicsMode === 'grim');
    classicEngineRef.current?.setGraphicsMode(config.graphicsMode);
    classicEngineRef.current?.setAutoHullTurn(config.autoHullTurn);
    rogueEngineRef.current?.setGraphicsMode(config.graphicsMode);
    rogueEngineRef.current?.setAutoHullTurn(config.autoHullTurn);
    rogueEngineRef.current?.setTankClass(config.tankClass);
    rogueEngineRef.current?.setHero(config.rogueliteHero ?? 'vanguard');
    draftEngineRef.current?.setGraphicsMode(config.graphicsMode);
    draftEngineRef.current?.setAutoHullTurn(config.autoHullTurn);
  }, [config.graphicsMode, config.autoHullTurn, config.tankClass, config.rogueliteHero]);

  // React to authoritative multiplayer match:started event
  useEffect(() => {
    const started = mp.lastMatchStart;
    if (!started) return;
    setMultiplayerOpen(false);
    lastMpFloorRef.current = 1;
    mpFinishedSentRef.current = false;

    const srvCfg = started.config;
    if (srvCfg.mode === 'draft_arena') {
      const subMode = srvCfg.draftSubMode ?? '2v2';
      const baseSlots = createDefaultDraftSlots(subMode, profile.nickname, srvCfg.difficulty);
      const roomPlayers = mp.room?.players ?? [];
      let mySlotId: string | null = null;
      const slots: DraftSlotConfig[] = baseSlots.map((slot, idx) => {
        const rp = roomPlayers[idx];
        if (rp) {
          if (rp.playerId === mp.playerId) mySlotId = slot.slotId;
          return {
            ...slot,
            role: 'human',
            name: rp.nickname,
            remotePlayerId: rp.playerId === mp.playerId ? null : rp.playerId,
          };
        }
        return {
          ...slot,
          role: 'bot',
          remotePlayerId: null,
        };
      });
      const isHost = Boolean(mp.room && mp.room.hostId === mp.playerId);
      launchDraftArena({
        subMode,
        friendlyFire: srvCfg.draftFriendlyFire !== false,
        targetScore: Math.max(3, Math.min(10, srvCfg.scoreLimit || 5)),
        winsPerPoint: Math.max(1, Math.min(5, srvCfg.draftWinsPerPoint ?? 2)),
        cardsPerDraft: Math.max(1, Math.min(3, srvCfg.draftCardsPerDraft ?? 1)),
        offerCount: Math.max(3, Math.min(6, srvCfg.draftOfferCount ?? 5)),
        multiPickMode: srvCfg.draftMultiPickMode === 'same_hand' ? 'same_hand' : 'new_hand',
        slots,
        seed: started.seed,
        graphicsMode: config.graphicsMode,
        autoHullTurn: config.autoHullTurn,
        localPlayerSlotId: mySlotId,
        isMultiplayer: true,
        isMultiplayerHost: isHost,
      });
    } else if (srvCfg.mode === 'roguelite_coop' || srvCfg.mode === 'roguelite_race') {
      launchRogueliteRun(started.seed, config.rogueliteHero ?? 'vanguard', srvCfg.rogueliteMapSize);
    } else {
      const isTeams = srvCfg.mode === 'teams';
      const matchCfg: GameConfig = {
        ...config,
        mode: isTeams ? 'teams' : 'ffa',
        difficulty: srvCfg.difficulty,
        targetScore: srvCfg.scoreLimit,
        ffaBotCount: isTeams ? config.ffaBotCount : 1,
        teamCount: 2,
        playerName: profile.nickname,
      };
      setConfig(matchCfg);
      if (activeEngineKind !== 'classic') {
        setActiveEngineKind('classic');
        window.setTimeout(() => classicEngineRef.current?.startMatch(matchCfg), 40);
      } else {
        soundEngine.setMusicMood('combat');
        classicEngineRef.current?.startMatch(matchCfg);
      }
    }
    mp.clearMatchStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mp.lastMatchStart]);

  // Periodically sync live multiplayer progress during active matches
  useEffect(() => {
    if (!mp.room || mp.room.phase !== 'playing') return;
    const now = Date.now();
    if (activeEngineKind === 'roguelite' && rgHud) {
      if (rgHud.floorNumber > lastMpFloorRef.current) {
        lastMpFloorRef.current = rgHud.floorNumber;
        mp.sendCoopAction(
          'floor_descended',
          rgHud.floorNumber,
          rgHud.roomId ?? '6,6',
          `Спустився на Поверх ${rgHud.floorNumber}`
        );
      }
      if (now - lastMpSyncAtRef.current >= 950 || gameState === 'GAME_OVER') {
        lastMpSyncAtRef.current = now;
        mp.syncProgress({
          floor: rgHud.floorNumber,
          roomId: rgHud.roomId ?? '6,6',
          kills: rgHud.kills,
          hp: rgHud.stats.hp,
          maxHp: Math.max(2, rgHud.stats.maxHp),
          soulHp: rgHud.stats.soulHp,
          artifacts: rgHud.collectedItems.length,
          alive: !rgHud.isDead,
          finished: rgHud.victoryRun,
          score: rgHud.kills + rgHud.floorNumber * 10,
        });
      }
      if (gameState === 'GAME_OVER' && !mpFinishedSentRef.current) {
        mpFinishedSentRef.current = true;
        mp.submitScore(rgHud.kills + rgHud.floorNumber * 10, rgHud.kills, rgHud.isDead ? 1 : 0);
      }
    } else if (activeEngineKind === 'classic' && hud) {
      if (now - lastMpSyncAtRef.current >= 950 || gameState === 'GAME_OVER') {
        lastMpSyncAtRef.current = now;
        mp.syncProgress({
          kills: hud.playerKills,
          deaths: hud.playerDeaths,
          hp: Math.max(0, Math.round(hud.playerHp)),
          maxHp: Math.max(1, Math.round(hud.playerMaxHp)),
          alive: hud.playerAlive,
          score: hud.playerScore,
        });
      }
      if (gameState === 'GAME_OVER' && !mpFinishedSentRef.current) {
        mpFinishedSentRef.current = true;
        const isWin = hud.winnerIsPlayerTeam || hud.winnerName === profile.nickname;
        mp.submitScore(hud.playerScore, hud.playerKills, hud.playerDeaths);
        mp.finishPvp(hud.playerScore, hud.playerKills, hud.playerDeaths, isWin);
      }
    } else if (activeEngineKind === 'draft' && draftHud) {
      const localP = draftHud.participants.find((p) => p.isLocalHuman);
      if (localP && (now - lastMpSyncAtRef.current >= 950 || gameState === 'GAME_OVER')) {
        lastMpSyncAtRef.current = now;
        mp.syncProgress({
          kills: localP.kills,
          deaths: localP.deaths,
          hp: Math.max(0, Math.round(localP.hp)),
          maxHp: Math.max(1, Math.round(localP.maxHp)),
          alive: localP.alive,
          score: localP.score,
          artifacts: localP.cardIds.length,
        });
      }
      if (localP && gameState === 'GAME_OVER' && !mpFinishedSentRef.current) {
        mpFinishedSentRef.current = true;
        mp.submitScore(localP.score, localP.kills, localP.deaths);
      }
    }
  }, [activeEngineKind, rgHud, hud, draftHud, gameState, mp, profile.nickname]);

  // Keep canvas insets compact so the battlefield fills the screen
  useEffect(() => {
    const touchActive = isTouchUI || settings.forceTouchControls;
    const isLandPhone = touchActive && !isPortraitMobile;
    if (activeEngineKind === 'classic' && classicEngineRef.current) {
      if (gameState === 'PLAYING') {
        classicEngineRef.current.setHudInsets(isLandPhone ? 46 : 56, isPortraitMobile ? 116 : 6);
      } else {
        classicEngineRef.current.setHudInsets(0, 0);
      }
    }
    if (activeEngineKind === 'roguelite' && rogueEngineRef.current) {
      rogueEngineRef.current.setInsets(isLandPhone ? 36 : 44, isPortraitMobile ? 112 : 6);
    }
    if (activeEngineKind === 'draft' && draftEngineRef.current) {
      draftEngineRef.current.setInsets(isLandPhone ? 42 : 52, isPortraitMobile ? 114 : 6);
    }
  }, [gameState, isTouchUI, settings.forceTouchControls, isPortraitMobile, activeEngineKind]);

  const handlePatchConfig = (patch: Partial<GameConfig>) => {
    setConfig((prev) => {
      let adjusted: GameConfig = { ...prev, ...patch };
      if (patch.rule && patch.rule !== prev.rule) {
        adjusted = {
          ...adjusted,
          targetScore: patch.rule === 'elimination' ? 5 : 10,
        };
      }
      try {
        localStorage.setItem('tanchiki_config', JSON.stringify(adjusted));
      } catch {
        // ignore
      }
      return adjusted;
    });
  };

  const handlePatchSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  const handleSaveProfile = (next: PlayerProfile) => {
    setProfile(next);
    savePlayerProfile(next);
    setProfileModalOpen(false);
  };

  const handleChangeCustomTank = (next: CustomTankDesign) => {
    setCustomTank(next);
    setActiveCustomTankDesign(next);
    saveCustomTankDesign(next);
  };

  const handleChangeMobileLayout = (next: MobileLayoutConfig) => {
    setMobileLayout(next);
    saveMobileLayout(next);
  };

  const launchRogueliteRun = (
    seedToUse: string,
    heroIdToUse: RogueliteHeroId,
    mapSizeOverride?: RogueliteMapSize
  ) => {
    soundEngine.unlock();
    setCheatsOpen(false);
    setRunStatsOpen(false);

    const heroSpec = getRogueliteHero(heroIdToUse);
    const mapSizeToUse = mapSizeOverride ?? config.rogueliteMapSize ?? 'standard';
    const nextCfg: GameConfig = {
      ...config,
      mode: 'roguelite',
      seed: seedToUse,
      rogueliteHero: heroIdToUse,
      tankClass: heroSpec.visualClass,
      rogueliteMapSize: mapSizeToUse,
    };
    setConfig(nextCfg);

    if (activeEngineKind === 'roguelite' && rogueEngineRef.current) {
      rogueEngineRef.current.initRun(
        seedToUse,
        heroSpec.visualClass,
        heroIdToUse,
        mapSizeToUse
      );
    } else {
      pendingRogueliteRef.current = {
        seed: seedToUse,
        heroId: heroIdToUse,
        mapSize: mapSizeToUse,
      };
      setActiveEngineKind('roguelite');
    }
  };

  const launchDraftArena = (matchCfg: DraftMatchConfig) => {
    soundEngine.unlock();
    setCheatsOpen(false);
    setRunStatsOpen(false);
    lastDraftConfigRef.current = matchCfg;

    if (activeEngineKind === 'draft' && draftEngineRef.current) {
      draftEngineRef.current.initMatch(matchCfg);
      soundEngine.setMusicMood('combat');
    } else {
      pendingDraftRef.current = matchCfg;
      setActiveEngineKind('draft');
    }
  };

  const handleStartDraft = (slots: DraftSlotConfig[]) => {
    const subMode = config.draftSubMode ?? '1v1';
    const firstHuman = slots.find((s) => s.role === 'human');
    const normalizedSlots = slots.map((s) =>
      s.role === 'human' && (!s.name || s.name === 'Гравець')
        ? { ...s, name: profile.nickname || 'Командир' }
        : s
    );
    launchDraftArena({
      subMode,
      friendlyFire: config.draftFriendlyFire !== false,
      targetScore: config.draftTargetScore ?? 5,
      winsPerPoint: config.draftWinsPerPoint ?? 2,
      cardsPerDraft: config.draftCardsPerDraft ?? 1,
      offerCount: config.draftOfferCount ?? 5,
      multiPickMode: config.draftMultiPickMode ?? 'new_hand',
      slots: normalizedSlots,
      seed: generateRandomSeedCode(),
      graphicsMode: config.graphicsMode,
      autoHullTurn: config.autoHullTurn,
      localPlayerSlotId: firstHuman ? firstHuman.slotId : null,
    });
  };

  const handleStart = () => {
    soundEngine.unlock();
    setCheatsOpen(false);
    setRunStatsOpen(false);
    if (config.mode === 'draft_arena') {
      const subMode = config.draftSubMode ?? '1v1';
      handleStartDraft(createDefaultDraftSlots(subMode, profile.nickname, config.difficulty));
    } else if (config.mode === 'roguelite') {
      launchRogueliteRun(config.seed, config.rogueliteHero ?? 'vanguard');
    } else {
      const matchCfg: GameConfig = { ...config, playerName: profile.nickname };
      if (activeEngineKind !== 'classic') {
        setActiveEngineKind('classic');
        window.setTimeout(() => classicEngineRef.current?.startMatch(matchCfg), 30);
      } else {
        soundEngine.setMusicMood('combat');
        classicEngineRef.current?.startMatch(matchCfg);
      }
    }
  };

  const handleStartNewRun = () => {
    const freshSeed = generateRandomSeedCode();
    launchRogueliteRun(freshSeed, config.rogueliteHero ?? 'vanguard');
  };

  const handleContinueRun = () => {
    if (!savedRun) return;
    const heroValid = ROGUELITE_HEROES.some((h) => h.id === savedRun.heroId)
      ? (savedRun.heroId as RogueliteHeroId)
      : 'vanguard';
    launchRogueliteRun(savedRun.seed, heroValid);
  };

  const handleStartWithCheats = () => {
    soundEngine.unlock();
    const nextCfg: GameConfig = { ...config, mode: 'roguelite' };
    setConfig(nextCfg);
    if (activeEngineKind === 'roguelite' && rogueEngineRef.current) {
      rogueEngineRef.current.initRun(
        nextCfg.seed,
        nextCfg.tankClass,
        nextCfg.rogueliteHero ?? 'vanguard',
        nextCfg.rogueliteMapSize ?? 'standard'
      );
      window.setTimeout(() => {
        rogueEngineRef.current?.pause();
        setCheatsOpen(true);
      }, 60);
    } else {
      setActiveEngineKind('roguelite');
      window.setTimeout(() => {
        rogueEngineRef.current?.pause();
        setCheatsOpen(true);
      }, 120);
    }
  };

  const rollFreshSeed = (): string => {
    const fresh = generateRandomSeedCode();
    setConfig((prev) => ({ ...prev, seed: fresh }));
    return fresh;
  };

  const handleReturnToMenu = () => {
    const wasRoguelite = activeEngineKind === 'roguelite';
    setCheatsOpen(false);
    setRunStatsOpen(false);
    setOptionsOpen(false);
    setGameState('TITLE_MENU');
    soundEngine.setMusicMood('menu');
    if (wasRoguelite) {
      rollFreshSeed();
    }
    if (activeEngineKind !== 'classic') {
      setActiveEngineKind('classic');
    } else {
      classicEngineRef.current?.returnToMenu();
    }
  };

  const handleToggleMute = () => setMuted(soundEngine.toggleMute());
  const handleToggleMusic = () => setMusicMuted(soundEngine.toggleMusic());
  const handleToggleFullscreen = async () => {
    const next = await toggleAppFullscreen();
    setIsFullscreen(next);
  };

  const handleTouchInput = (next: TouchInputState) => {
    if (activeEngineKind === 'roguelite') {
      rogueEngineRef.current?.setTouchInput(next);
    } else if (activeEngineKind === 'draft') {
      draftEngineRef.current?.setTouchInput(next);
    } else {
      classicEngineRef.current?.setTouchInput(next);
    }
  };

  const handleToggleGraphics = () => {
    handlePatchConfig({
      graphicsMode: config.graphicsMode === 'classic' ? 'grim' : 'classic',
    });
  };
  const handleToggleAutoTurn = () => {
    handlePatchConfig({ autoHullTurn: !config.autoHullTurn });
  };

  const showTouchControls =
    (isTouchUI || settings.forceTouchControls) &&
    gameState === 'PLAYING' &&
    !(activeEngineKind === 'draft' && (draftHud?.isSpectator || draftHud?.phase === 'DRAFT'));

  return (
    <main
      className={`relative h-dvh w-screen overflow-hidden select-none ${
        config.graphicsMode === 'grim' ? 'grim-bg grim-mode' : 'graph-paper-bg'
      }`}
    >
      {/* Optional CRT retro scanlines overlay (OFF by default!) */}
      {settings.crtMode && <div className="crt-overlay" />}

      {/* Main Full-Viewport Arena Canvas (runs live 6-tank showcase battle behind Main Menu!) */}
      <canvas
        ref={canvasRef}
        onClick={() => {
          if (activeEngineKind === 'roguelite') rogueEngineRef.current?.handleCanvasClick();
          else if (activeEngineKind === 'draft') draftEngineRef.current?.handleCanvasClick();
          else classicEngineRef.current?.handleCanvasClick();
        }}
        className="block h-full w-full touch-none"
      />

      {/* New Main Menu over Live Battle Backdrop */}
      {gameState === 'TITLE_MENU' && (
        <TitleScreen
          config={config}
          profile={profile}
          lang={settings.language}
          customTank={customTank}
          savedRun={savedRun}
          muted={muted}
          musicMuted={musicMuted}
          isFullscreen={isFullscreen}
          onChangeConfig={handlePatchConfig}
          onStart={handleStart}
          onStartDraft={handleStartDraft}
          onStartNewRun={handleStartNewRun}
          onContinueRun={handleContinueRun}
          onOpenHangar={() => setHangarOpen(true)}
          onOpenOptions={() => setOptionsOpen(true)}
          onOpenProfile={() => setProfileModalOpen(true)}
          onOpenCheats={handleStartWithCheats}
          onOpenMultiplayer={() => setMultiplayerOpen(true)}
          mpRoomCode={mp.room?.roomCode ?? null}
          mpConnected={mp.connected}
          onToggleLanguage={() =>
            handlePatchSettings({ language: settings.language === 'ua' ? 'en' : 'ua' })
          }
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onToggleFullscreen={handleToggleFullscreen}
        />
      )}

      {/* Live Online Multiplayer Progress Bar & PvP Round Summary */}
      {mp.room && gameState !== 'TITLE_MENU' && (
        <MultiplayerOverlayBar
          room={mp.room}
          myPlayerId={mp.playerId}
          lastCoopEvent={mp.lastCoopEvent}
          pvpResult={mp.lastPvpResult}
          onDismissPvpResult={mp.clearPvpResult}
          onOpenLobby={() => setMultiplayerOpen(true)}
        />
      )}

      {/* Classic Arena HUD */}
      {activeEngineKind === 'classic' && gameState === 'PLAYING' && hud && (
        <GameHud
          hud={hud}
          muted={muted}
          isFullscreen={isFullscreen}
          graphicsMode={config.graphicsMode}
          autoHullTurn={config.autoHullTurn}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleGraphics={handleToggleGraphics}
          onToggleAutoTurn={handleToggleAutoTurn}
          onPause={() => classicEngineRef.current?.pauseGame()}
          onNewMap={() => classicEngineRef.current?.regenerateMapKeepingScores()}
        />
      )}

      {/* Minimalist Isaac-Style Roguelite HUD */}
      {activeEngineKind === 'roguelite' && gameState === 'PLAYING' && rgHud && (
        <RogueliteHud
          hud={rgHud}
          settings={settings}
          muted={muted}
          musicMuted={musicMuted}
          isFullscreen={isFullscreen}
          graphicsMode={config.graphicsMode}
          autoHullTurn={config.autoHullTurn}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleGraphics={handleToggleGraphics}
          onToggleAutoTurn={handleToggleAutoTurn}
          onPause={() => rogueEngineRef.current?.pause()}
          onOpenOptions={() => {
            rogueEngineRef.current?.pause();
            setOptionsOpen(true);
          }}
          onOpenStats={() => {
            rogueEngineRef.current?.pause();
            setRunStatsOpen(true);
          }}
          onOpenCheats={() => {
            rogueEngineRef.current?.pause();
            setCheatsOpen(true);
          }}
          onDropBomb={() => rogueEngineRef.current?.dropBomb()}
          onUseActive={() => rogueEngineRef.current?.useActiveItem()}
          onUseConsumable={() => rogueEngineRef.current?.useConsumable()}
        />
      )}

      {/* Draft Arena HUD & Post-Round Card Draft Overlay */}
      {activeEngineKind === 'draft' && gameState === 'PLAYING' && draftHud && (
        <DraftArenaHud
          hud={draftHud}
          lang={settings.language}
          muted={muted}
          isFullscreen={isFullscreen}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleSpeed={() => draftEngineRef.current?.toggleTimeScale()}
          onPause={() => draftEngineRef.current?.pause()}
        />
      )}
      {activeEngineKind === 'draft' &&
        gameState === 'PLAYING' &&
        draftHud &&
        draftHud.phase === 'DRAFT' && (
          <DraftPickOverlay
            hud={draftHud}
            lang={settings.language}
            showExactStats={settings.showExactCardStats}
            onToggleExactStats={() =>
              handlePatchSettings({ showExactCardStats: !settings.showExactCardStats })
            }
            onPickCard={(tankId, cardId) => draftEngineRef.current?.pickDraftCard(tankId, cardId)}
          />
        )}

      {/* Horizontal Suggestion Overlay on Portrait Phones */}
      {gameState === 'PLAYING' && isPortraitMobile && !rotateDismissed && !mobileEditMode && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-6 backdrop-blur-[2px]">
          <div className="ink-card w-full max-w-xs rounded-xl p-6 text-center">
            <Smartphone className="mx-auto mb-3 h-10 w-10 rotate-90 text-[#2563EB]" />
            <h2 className="font-display text-base font-extrabold text-[var(--text-main)]">
              Поверніть телефон горизонтально
            </h2>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              Гра створена під широкий екран, щоб нічого не перекривало карту
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="ink-btn flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] text-xs font-bold text-white"
              >
                <Maximize2 className="h-4 w-4" /> Повний екран + горизонт
              </button>
              <button
                type="button"
                onClick={() => setRotateDismissed(true)}
                className="ui-btn h-9 w-full rounded-lg text-xs font-semibold"
              >
                Продовжити так
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customizable Touch Controls + Interactive Layout Editor */}
      <TouchControls
        visible={showTouchControls}
        layout={mobileLayout}
        lang={settings.language}
        editMode={mobileEditMode}
        onChangeLayout={handleChangeMobileLayout}
        onExitEdit={() => setMobileEditMode(false)}
        onUpdate={handleTouchInput}
        // Draft Arena Shield
        showShieldButton={activeEngineKind === 'draft' && Boolean(draftHud?.localTank?.alive)}
        shieldActive={Boolean(draftHud?.localTank?.blockActive)}
        shieldReady={(draftHud?.localTank?.blockCharges ?? 0) > 0}
        shieldCooldown={draftHud?.localTank?.blockCooldown ?? 0}
        shieldCharges={draftHud?.localTank?.blockCharges ?? 0}
        shieldMaxCharges={draftHud?.localTank?.blockMaxCharges ?? 1}
        onTriggerShield={() => draftEngineRef.current?.triggerLocalShield()}
        // Draft Arena Reload
        showReloadButton={activeEngineKind === 'draft' && Boolean(draftHud?.localTank?.alive)}
        ammo={draftHud?.localTank?.ammo ?? 0}
        maxAmmo={draftHud?.localTank?.maxAmmo ?? 3}
        reloading={Boolean(draftHud?.localTank?.reloading)}
        reloadProgress={draftHud?.localTank?.reloadProgress ?? 1}
        onTriggerReload={() => draftEngineRef.current?.triggerLocalReload()}
        // Dash / Phase Shift / Blink across all 3 engines
        showDashButton={
          (activeEngineKind === 'draft' &&
            Boolean(draftHud?.localTank?.alive) &&
            Boolean(draftHud?.localTank?.hasDash)) ||
          (activeEngineKind === 'roguelite' && Boolean(rgHud?.hasPhaseShift)) ||
          (activeEngineKind === 'classic' && Boolean(hud?.playerAlive) && Boolean(hud?.playerHasDash))
        }
        dashReady={
          activeEngineKind === 'draft'
            ? (draftHud?.localTank?.abilityCooldown ?? 0) <= 0
            : activeEngineKind === 'roguelite'
            ? (rgHud?.phaseShiftCooldown ?? 0) <= 0
            : (hud?.playerDashCooldown ?? 0) <= 0
        }
        dashCooldown={
          activeEngineKind === 'draft'
            ? draftHud?.localTank?.abilityCooldown ?? 0
            : activeEngineKind === 'roguelite'
            ? rgHud?.phaseShiftCooldown ?? 0
            : hud?.playerDashCooldown ?? 0
        }
        onTriggerDash={() => {
          if (activeEngineKind === 'draft') draftEngineRef.current?.triggerLocalAbility();
          else if (activeEngineKind === 'roguelite') rogueEngineRef.current?.triggerPhaseShift();
          else classicEngineRef.current?.triggerPlayerAbility();
        }}
        // Roguelite Bomb, Active, Consumable
        showBombButton={activeEngineKind === 'roguelite'}
        bombCount={rgHud?.bombs ?? 0}
        onDropBomb={() => rogueEngineRef.current?.dropBomb()}
        showActiveButton={activeEngineKind === 'roguelite' && Boolean(rgHud?.activeItem)}
        activeReady={
          Boolean(rgHud?.activeItem) &&
          (rgHud?.activeCharges ?? 0) >= (rgHud?.activeItem?.maxCharges ?? 1)
        }
        activeCharges={rgHud?.activeCharges ?? 0}
        activeMaxCharges={rgHud?.activeItem?.maxCharges ?? 1}
        onUseActive={() => rogueEngineRef.current?.useActiveItem()}
        showConsumableButton={activeEngineKind === 'roguelite' && Boolean(rgHud?.consumable)}
        consumableName={rgHud?.consumable?.name ?? null}
        onUseConsumable={() => rogueEngineRef.current?.useConsumable()}
      />

      {/* Classic Pause / Game Over */}
      {activeEngineKind === 'classic' &&
        !optionsOpen &&
        (gameState === 'PAUSED' || gameState === 'GAME_OVER') &&
        hud && (
          <MatchModal
            state={gameState}
            hud={hud}
            onResume={() => classicEngineRef.current?.resumeGame()}
            onRestart={handleStart}
            onNewMap={() => classicEngineRef.current?.regenerateMapKeepingScores()}
            onOpenOptions={() => setOptionsOpen(true)}
            onMenu={handleReturnToMenu}
          />
        )}

      {/* Roguelite Pause / Game Over */}
      {activeEngineKind === 'roguelite' &&
        !cheatsOpen &&
        !runStatsOpen &&
        !optionsOpen &&
        (gameState === 'PAUSED' || gameState === 'GAME_OVER') &&
        rgHud && (
          <RogueliteModal
            state={gameState}
            hud={rgHud}
            onResume={() => rogueEngineRef.current?.resume()}
            onRestart={() => {
              const fresh = rollFreshSeed();
              rogueEngineRef.current?.initRun(
                fresh,
                config.tankClass,
                config.rogueliteHero ?? 'vanguard',
                config.rogueliteMapSize ?? 'standard'
              );
            }}
            onOpenOptions={() => setOptionsOpen(true)}
            onOpenCheats={() => setCheatsOpen(true)}
            onMenu={handleReturnToMenu}
          />
        )}

      {/* Draft Arena Pause / Victory Modal */}
      {activeEngineKind === 'draft' &&
        !optionsOpen &&
        (gameState === 'PAUSED' || gameState === 'GAME_OVER') &&
        draftHud && (
          <DraftMatchModal
            state={gameState}
            hud={draftHud}
            lang={settings.language}
            onResume={() => draftEngineRef.current?.resume()}
            onRestart={() => {
              const prev = lastDraftConfigRef.current;
              if (prev) {
                launchDraftArena({
                  ...prev,
                  seed: generateRandomSeedCode(),
                });
              } else {
                const subMode = config.draftSubMode ?? '2v2';
                handleStartDraft(
                  createDefaultDraftSlots(subMode, profile.nickname, config.difficulty)
                );
              }
            }}
            onOpenOptions={() => setOptionsOpen(true)}
            onMenu={handleReturnToMenu}
          />
        )}

      {/* First-Entry Onboarding & Profile Editor Modal */}
      {profileModalOpen && (
        <OnboardingModal
          profile={profile}
          lang={settings.language}
          canClose={profile.onboarded}
          onSave={handleSaveProfile}
          onClose={() => setProfileModalOpen(false)}
        />
      )}

      {/* Hangar Tank Customizer Modal */}
      {hangarOpen && (
        <HangarModal
          design={customTank}
          lang={settings.language}
          onChange={handleChangeCustomTank}
          onClose={() => setHangarOpen(false)}
        />
      )}

      {/* Dedicated Options Modal (accessible from Menu AND Pause!) */}
      {optionsOpen && (
        <OptionsModal
          settings={settings}
          graphicsMode={config.graphicsMode}
          onChangeSettings={handlePatchSettings}
          onChangeGraphicsMode={(mode) => handlePatchConfig({ graphicsMode: mode })}
          onOpenMobileLayoutEditor={() => {
            setOptionsOpen(false);
            handlePatchSettings({ forceTouchControls: true });
            setMobileEditMode(true);
          }}
          onClose={() => setOptionsOpen(false)}
        />
      )}

      {/* Cheats / Debug Spawn Modal */}
      {cheatsOpen && activeEngineKind === 'roguelite' && rgHud && (
        <CheatsModal
          currentFloor={rgHud.floorNumber}
          godMode={rgHud.godMode}
          onClose={() => {
            setCheatsOpen(false);
            rogueEngineRef.current?.resume();
          }}
          onSpawnItem={(id) => rogueEngineRef.current?.cheatSpawnItemPedestal(id)}
          onGiveItem={(id) => rogueEngineRef.current?.cheatGiveItem(id)}
          onSpawnEnemy={(kind) => rogueEngineRef.current?.cheatSpawnEnemy(kind)}
          onSpawnBoss={(key) => rogueEngineRef.current?.cheatSpawnBoss(key)}
          onSpawnPickup={(kind) => rogueEngineRef.current?.cheatSpawnPickup(kind)}
          onFullHeal={() => rogueEngineRef.current?.cheatFullHeal()}
          onClearRoom={() => rogueEngineRef.current?.cheatClearRoom()}
          onGiveResources={() => rogueEngineRef.current?.cheatGiveResources()}
          onToggleGodMode={() => rogueEngineRef.current?.cheatToggleGodMode()}
          onJumpFloor={(floorNum) => rogueEngineRef.current?.cheatJumpFloor(floorNum)}
        />
      )}

      {/* Live Stats & Collected Artifacts Modal */}
      {runStatsOpen && rgHud && (
        <RunStatsModal
          hud={rgHud}
          onClose={() => {
            setRunStatsOpen(false);
            rogueEngineRef.current?.resume();
          }}
        />
      )}

      {/* Online Multiplayer Lobby Modal */}
      <MultiplayerModal
        open={multiplayerOpen}
        lang={settings.language}
        profile={profile}
        tankClass={config.tankClass}
        heroId={config.rogueliteHero ?? 'vanguard'}
        customTank={customTank}
        mp={mp}
        onClose={() => setMultiplayerOpen(false)}
      />
    </main>
  );
}
