import { useEffect, useRef, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';
import { CheatsModal } from './components/CheatsModal';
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
import { TournamentOverlay } from './components/TournamentOverlay';
import { useMultiplayer } from './hooks/useMultiplayer';
import { soundEngine } from './game/audio';
import { setActiveCustomTankDesign } from './game/battlefieldArt';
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
  createTournament,
  getActiveTournamentMatch,
  recordTournamentMatchResult,
  simulateTournamentMatch,
  TournamentBracketSize,
  TournamentState,
} from './game/tournament';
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
  mode: 'roguelite',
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
  tournamentTargetScore: 2,
  tournamentBracketSize: 16,
  tournamentAllBots: false,
};

function loadSavedConfig(): GameConfig {
  try {
    const raw = localStorage.getItem('tanchiki_config');
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw);
    const savedClass = parsed.tankClass as TankClassId;
    const bSize = Number(parsed.tournamentBracketSize);
    return {
      mode:
        parsed.mode === 'teams'
          ? 'teams'
          : parsed.mode === 'tournament' || parsed.mode === 'lab'
            ? 'tournament'
            : parsed.mode === 'ffa'
              ? 'ffa'
              : 'roguelite',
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
      tournamentTargetScore: [1, 2, 3, 5].includes(Number(parsed.tournamentTargetScore))
        ? Number(parsed.tournamentTargetScore)
        : 2,
      tournamentBracketSize: ([2, 4, 8, 16, 32].includes(bSize)
        ? bSize
        : 16) as TournamentBracketSize,
      tournamentAllBots: Boolean(parsed.tournamentAllBots),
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

  const [activeEngineKind, setActiveEngineKind] = useState<'classic' | 'roguelite'>('classic');
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [config, setConfig] = useState<GameConfig>(loadSavedConfig);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [rgHud, setRgHud] = useState<RogueliteHudSnapshot | null>(null);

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

  const [tournament, setTournament] = useState<TournamentState | null>(null);
  const [tournamentPhase, setTournamentPhase] = useState<'bracket' | 'live' | 'champion'>('bracket');
  const [tournamentLiveScore, setTournamentLiveScore] = useState<{ left: number; right: number }>({
    left: 0,
    right: 0,
  });
  const [tournamentSpeed2x, setTournamentSpeed2x] = useState<boolean>(false);

  // Persist & apply audio/particle/AI debug settings
  useEffect(() => {
    soundEngine.setSfxVolume(settings.sfxVolume);
    soundEngine.setBgmVolume(settings.bgmVolume);
    classicEngineRef.current?.setParticleIntensity(settings.particleIntensity);
    classicEngineRef.current?.setShowAiRays(settings.showAiRays);
    rogueEngineRef.current?.setParticleIntensity(settings.particleIntensity);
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
        !tournament &&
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
    tournament,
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

  // Lifecycle manager: mounts TankGameEngine for title/classic modes, RogueliteEngine for solo roguelite runs
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (activeEngineKind === 'classic') {
      rogueEngineRef.current?.destroy();
      rogueEngineRef.current = null;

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
    } else {
      classicEngineRef.current?.destroy();
      classicEngineRef.current = null;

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
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEngineKind]);

  // Push live toggles (graphics mode, auto-turn, tank class) straight to active engines & root theme
  useEffect(() => {
    document.documentElement.classList.toggle('grim-mode', config.graphicsMode === 'grim');
    classicEngineRef.current?.setGraphicsMode(config.graphicsMode);
    classicEngineRef.current?.setAutoHullTurn(config.autoHullTurn);
    rogueEngineRef.current?.setGraphicsMode(config.graphicsMode);
    rogueEngineRef.current?.setAutoHullTurn(config.autoHullTurn);
    rogueEngineRef.current?.setTankClass(config.tankClass);
    rogueEngineRef.current?.setHero(config.rogueliteHero ?? 'vanguard');
  }, [config.graphicsMode, config.autoHullTurn, config.tankClass, config.rogueliteHero]);

  // React to authoritative multiplayer match:started event
  useEffect(() => {
    const started = mp.lastMatchStart;
    if (!started) return;
    setMultiplayerOpen(false);
    lastMpFloorRef.current = 1;
    mpFinishedSentRef.current = false;

    const srvCfg = started.config;
    if (srvCfg.mode === 'roguelite_coop' || srvCfg.mode === 'roguelite_race') {
      launchRogueliteRun(started.seed, config.rogueliteHero ?? 'vanguard', srvCfg.rogueliteMapSize);
    } else if (srvCfg.mode === 'tournament') {
      const nextCfg: GameConfig = {
        ...config,
        mode: 'tournament',
        difficulty: srvCfg.difficulty,
        tournamentBracketSize: srvCfg.bracketSize,
        tournamentTargetScore: Math.max(1, Math.min(5, srvCfg.scoreLimit)),
        tournamentAllBots: false,
      };
      setConfig(nextCfg);
      const tScore = Math.max(1, Math.min(5, srvCfg.scoreLimit));
      if (activeEngineKind !== 'classic') {
        setActiveEngineKind('classic');
        window.setTimeout(() => {
          const nextTour = createTournament({
            targetScore: tScore,
            bracketSize: srvCfg.bracketSize,
            allBots: false,
            playerClass: nextCfg.tankClass,
            difficulty: srvCfg.difficulty,
          });
          setTournament(nextTour);
          setTournamentPhase('bracket');
          setGameState('PAUSED');
        }, 40);
      } else {
        const nextTour = createTournament({
          targetScore: tScore,
          bracketSize: srvCfg.bracketSize,
          allBots: false,
          playerClass: nextCfg.tankClass,
          difficulty: srvCfg.difficulty,
        });
        setTournament(nextTour);
        setTournamentPhase('bracket');
        setGameState('PAUSED');
      }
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
      setTournament(null);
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
    }
  }, [activeEngineKind, rgHud, hud, gameState, mp, profile.nickname]);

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

  const startNewTournament = () => {
    const nextTour = createTournament({
      targetScore: config.tournamentTargetScore ?? 2,
      bracketSize: config.tournamentBracketSize ?? 16,
      allBots: Boolean(config.tournamentAllBots),
      playerClass: config.tankClass,
      difficulty: config.difficulty,
    });
    setTournament(nextTour);
    setTournamentPhase('bracket');
    setTournamentLiveScore({ left: 0, right: 0 });
    setTournamentSpeed2x(false);
    setGameState('PAUSED');
    classicEngineRef.current?.setTimeScale(1);
    soundEngine.setMusicMood('menu');
  };

  const launchActiveTournamentMatch = (tour: TournamentState) => {
    const match = getActiveTournamentMatch(tour);
    if (!match) return;
    setTournamentLiveScore({ left: 0, right: 0 });
    setTournamentSpeed2x(false);
    setTournamentPhase('live');
    soundEngine.setMusicMood('combat');

    const startNow = () => {
      classicEngineRef.current?.startTournamentMatch({
        leftClass: match.leftClass,
        rightClass: match.rightClass,
        leftIsPlayer: match.leftIsPlayer,
        rightIsPlayer: match.rightIsPlayer,
        targetScore: tour.targetScore,
        arenaIndex: match.arenaIndex,
        difficulty: config.difficulty,
        onScore: (l, r) => setTournamentLiveScore({ left: l, right: r }),
        onComplete: (winnerSide, l, r) => {
          setTournament((prev) => {
            if (!prev) return prev;
            const updated = recordTournamentMatchResult(prev, winnerSide, l, r);
            setTournamentPhase(updated.champion ? 'champion' : 'bracket');
            return updated;
          });
          setTournamentSpeed2x(false);
          soundEngine.setMusicMood('menu');
        },
      });
    };

    if (activeEngineKind !== 'classic') {
      setActiveEngineKind('classic');
      window.setTimeout(startNow, 30);
    } else {
      startNow();
    }
  };

  const handleSimulateTournamentMatch = () => {
    if (!tournament) return;
    const match = getActiveTournamentMatch(tournament);
    if (!match) return;
    const sim = simulateTournamentMatch(match, tournament.targetScore);
    const updated = recordTournamentMatchResult(
      tournament,
      sim.winnerSide,
      sim.leftScore,
      sim.rightScore
    );
    classicEngineRef.current?.pauseGame();
    classicEngineRef.current?.setTimeScale(1);
    setTournamentSpeed2x(false);
    setTournament(updated);
    setTournamentPhase(updated.champion ? 'champion' : 'bracket');
    soundEngine.setMusicMood('menu');
  };

  const handleToggleTournamentSpeed = () => {
    setTournamentSpeed2x((prev) => {
      const next = !prev;
      classicEngineRef.current?.setTimeScale(next ? 2 : 1);
      return next;
    });
  };

  const launchRogueliteRun = (
    seedToUse: string,
    heroIdToUse: RogueliteHeroId,
    mapSizeOverride?: RogueliteMapSize
  ) => {
    soundEngine.unlock();
    setCheatsOpen(false);
    setRunStatsOpen(false);
    setTournament(null);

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

  const handleStart = () => {
    soundEngine.unlock();
    setCheatsOpen(false);
    setRunStatsOpen(false);
    if (config.mode === 'roguelite') {
      launchRogueliteRun(config.seed, config.rogueliteHero ?? 'vanguard');
    } else if (config.mode === 'tournament') {
      if (activeEngineKind !== 'classic') {
        setActiveEngineKind('classic');
        window.setTimeout(() => startNewTournament(), 30);
      } else {
        startNewTournament();
      }
    } else {
      setTournament(null);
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
    setTournament(null);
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
    setTournament(null);
    setTournamentSpeed2x(false);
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
    !(tournament && tournament.allBots);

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
          else classicEngineRef.current?.handleCanvasClick();
        }}
        className="block h-full w-full touch-none"
      />

      {/* New Main Menu over Live Battle Backdrop */}
      {gameState === 'TITLE_MENU' && !tournament && (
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
      {activeEngineKind === 'classic' && !tournament && gameState === 'PLAYING' && hud && (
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

      {/* Tournament Overlay */}
      {activeEngineKind === 'classic' && tournament && (
        <TournamentOverlay
          tournament={tournament}
          phase={tournamentPhase}
          liveScore={tournamentLiveScore}
          speed2x={tournamentSpeed2x}
          graphicsMode={config.graphicsMode}
          playerNickname={profile.nickname}
          onStartMatch={() => launchActiveTournamentMatch(tournament)}
          onSimulateMatch={handleSimulateTournamentMatch}
          onToggleSpeed={handleToggleTournamentSpeed}
          onOpenBracket={() => {
            classicEngineRef.current?.pauseGame();
            classicEngineRef.current?.setTimeScale(1);
            setTournamentSpeed2x(false);
            setTournamentPhase('bracket');
          }}
          onRestartTournament={startNewTournament}
          onExitMenu={handleReturnToMenu}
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
        showBombButton={activeEngineKind === 'roguelite'}
        bombCount={rgHud?.bombs ?? 0}
        onDropBomb={() => rogueEngineRef.current?.dropBomb()}
        showActiveButton={activeEngineKind === 'roguelite' && Boolean(rgHud?.activeItem)}
        activeReady={
          Boolean(rgHud?.activeItem) &&
          (rgHud?.activeCharges ?? 0) >= (rgHud?.activeItem?.maxCharges ?? 1)
        }
        onUseActive={() => rogueEngineRef.current?.useActiveItem()}
      />

      {/* Classic Pause / Game Over */}
      {activeEngineKind === 'classic' &&
        !tournament &&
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
