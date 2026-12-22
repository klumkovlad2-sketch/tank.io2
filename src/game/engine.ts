import { soundEngine } from './audio';
import { findCellPath, generateMaze } from './maze';
import {
  hasLineOfSight,
  normalizeAngle,
  pointToSegmentDistSq,
  raycastWalls,
  resolveCircleWalls,
  traceRicochetPath,
} from './physics';
import { ParticleIntensity } from './playerMeta';
import {
  BOT_NAMES,
  Bullet,
  FFA_PALETTES,
  FloatingText,
  GameConfig,
  GameState,
  HudScoreEntry,
  HudSnapshot,
  LaserBeamFx,
  MazeGrid,
  Particle,
  POWERUP_META,
  PowerUpItem,
  PowerUpType,
  Tank,
  TEAM_PALETTES,
  TouchInputState,
  WallRect,
  WeaponBulletKind,
} from './types';
import {
  BASE_CLASSIC_DAMAGE,
  getTankClass,
  GraphicsMode,
  TANK_CLASSES,
  TankClassId,
  turnTowardAngle,
} from './tankClasses';
import {
  ARENA_BATTLEFIELD_PALETTE,
  drawBattlefieldAtmosphere,
  drawBattlefieldWall,
  drawDetailedTank,
  paintBattlefieldFloor,
} from './battlefieldArt';
import { TOURNAMENT_ARENAS } from './tournamentArenas';

const POWERUP_TYPES: PowerUpType[] = ['shield', 'speed', 'triple', 'rapid', 'laser', 'mega'];

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameStateChange: (state: GameState) => void;
}

export class TankGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private trailCanvas: HTMLCanvasElement;
  private trailCtx: CanvasRenderingContext2D;
  private floorCanvas: HTMLCanvasElement;
  private floorCtx: CanvasRenderingContext2D;

  private callbacks: EngineCallbacks;
  private state: GameState = 'TITLE_MENU';
  private config: GameConfig;
  private maze!: MazeGrid;

  private tanks: Tank[] = [];
  private bullets: Bullet[] = [];
  private laserBeams: LaserBeamFx[] = [];
  private acidPuddles: Array<{
    x: number;
    y: number;
    radius: number;
    life: number;
    maxLife: number;
    ownerId: string;
    ownerTeamId: number;
    tickTimer: number;
  }> = [];
  private orbitalStrikes: Array<{
    x: number;
    y: number;
    radius: number;
    timer: number;
    maxTimer: number;
    damage: number;
    ownerId: string;
    ownerTeamId: number;
    color: string;
  }> = [];
  private deployedTurrets: Array<{
    id: number;
    ownerId: string;
    ownerTeamId: number;
    x: number;
    y: number;
    angle: number;
    hp: number;
    maxHp: number;
    fireTimer: number;
    life: number;
    color: string;
  }> = [];
  private alliedMinions: Array<{
    id: number;
    ownerId: string;
    ownerTeamId: number;
    x: number;
    y: number;
    angle: number;
    hp: number;
    maxHp: number;
    fireTimer: number;
    life: number;
    color: string;
  }> = [];
  private slashArcs: Array<{
    x: number;
    y: number;
    angle: number;
    arc: number;
    radius: number;
    life: number;
    maxLife: number;
    color: string;
    isShockwave?: boolean;
  }> = [];
  private nextEntityId = 1;
  private powerUps: PowerUpItem[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private teamScores: Map<number, { score: number; kills: number; deaths: number; friendlyHits: number }> = new Map();

  private nextBulletId = 1;
  private nextPowerUpId = 1;
  private powerUpSpawnTimer = 3.2;
  private trailFadeAccum = 0;
  private roundNumber = 1;
  private roundEndTimer = 0;
  private roundBanner: string | null = null;
  private matchTime = 0;
  private winnerId: string | null = null;
  private winnerName: string | null = null;
  private winnerColor: string | null = null;
  private winnerIsPlayerTeam = false;

  private shakeTime = 0;
  private shakeIntensity = 0;

  // Rendering transform (contain fit)
  private dpr = 1;
  private viewWidth = 800;
  private viewHeight = 600;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;
  private paddingTop = 0;
  private paddingBottom = 0;

  // Input state
  private keys: Set<string> = new Set();
  private mouseFireQueued = false;
  private mouseDown = false;
  private mouseAimActive = false;
  private mouseClientX = 0;
  private mouseClientY = 0;
  private outerWalls: WallRect[] = [];
  private highWalls: WallRect[] = [];
  private pierceHits: Map<number, Set<string>> = new Map();
  private timeScale = 1;
  private particleScale = 1;
  private showAiRays = false;
  private tournamentArenaIndex = 0;
  private tournamentSpawns: { left: { x: number; y: number }; right: { x: number; y: number } } | null = null;
  private onTournamentScore?: (leftScore: number, rightScore: number) => void;
  private onTournamentComplete?: (winnerSide: 'left' | 'right', leftScore: number, rightScore: number) => void;

  public setParticleIntensity(level: ParticleIntensity): void {
    this.particleScale = level === 'low' ? 0.35 : level === 'medium' ? 0.65 : 1;
  }

  public setShowAiRays(show: boolean): void {
    this.showAiRays = show;
  }
  private touch: TouchInputState = {
    active: false,
    moveX: 0,
    moveY: 0,
    magnitude: 0,
    firePressed: false,
    turretActive: false,
    turretX: 0,
    turretY: 0,
    turretMagnitude: 0,
  };

  // Loop management
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private hudTimer = 0;
  private destroyed = false;

  // Fixed tuning constants (deliberate, precise steering)
  private readonly tankRadius = 17;
  private readonly barrelLength = 25;
  private readonly baseMoveSpeed = 136;
  private readonly reverseSpeedFactor = 0.7;
  private readonly baseTurnSpeed = 2.25; // rad/s
  private readonly bulletSpeed = 340;
  private readonly bulletMaxBounces = 3; // bounces 3 times, disappears on 4th wall hit
  private readonly baseMaxAmmo = 4;
  private readonly baseReloadTime = 1.65;
  private readonly baseShotCooldown = 0.24;

  constructor(canvas: HTMLCanvasElement, initialConfig: GameConfig, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D context');
    this.ctx = context;

    this.trailCanvas = document.createElement('canvas');
    this.trailCtx = this.trailCanvas.getContext('2d')!;

    this.floorCanvas = document.createElement('canvas');
    this.floorCtx = this.floorCanvas.getContext('2d')!;

    this.config = { ...initialConfig };
    this.callbacks = callbacks;

    this.handleResize();
    this.setupDemoMatch();
    this.bindEvents();
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
  }

  private handleMouseMove = (e: MouseEvent): void => {
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    this.mouseAimActive = true;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    if (this.state !== 'PLAYING') return;
    soundEngine.unlock();
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    this.mouseAimActive = true;
    this.mouseDown = true;
    this.mouseFireQueued = true;
  };

  private handlePointerUp = (): void => {
    this.mouseDown = false;
  };

  public setGraphicsMode(mode: GraphicsMode): void {
    if (this.config.graphicsMode === mode) return;
    this.config.graphicsMode = mode;
    this.rebuildFloorLayer();
  }

  public setAutoHullTurn(enabled: boolean): void {
    this.config.autoHullTurn = enabled;
  }

  private handleBlur = (): void => {
    this.keys.clear();
    this.mouseDown = false;
    this.mouseFireQueued = false;
    this.touch.active = false;
    this.touch.magnitude = 0;
    this.touch.firePressed = false;
    this.touch.turretActive = false;
    this.touch.turretMagnitude = 0;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    soundEngine.unlock();
    const code = e.code;

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.state === 'PLAYING') {
        this.pauseGame();
      } else if (this.state === 'PAUSED') {
        this.resumeGame();
      }
      return;
    }

    if (code === 'KeyR' && this.state === 'GAME_OVER') {
      this.startMatch(this.config);
      return;
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public handleCanvasClick = (): void => {
    if (this.state !== 'PLAYING') return;
    soundEngine.unlock();
    this.mouseFireQueued = true;
  };

  public setTouchInput(next: Partial<TouchInputState>): void {
    if (next.firePressed !== undefined) {
      soundEngine.unlock();
    }
    this.touch = { ...this.touch, ...next };
  }

  public setHudInsets(topPx: number, bottomPx: number): void {
    this.paddingTop = topPx;
    this.paddingBottom = bottomPx;
    this.recomputeTransform();
  }

  public handleResize = (): void => {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewWidth = Math.max(200, width);
    this.viewHeight = Math.max(200, height);

    this.canvas.width = Math.round(this.viewWidth * this.dpr);
    this.canvas.height = Math.round(this.viewHeight * this.dpr);
    this.recomputeTransform();
  };

  private recomputeTransform(): void {
    if (!this.maze) return;
    const isNarrow = this.viewWidth < 640;
    const isShortLandscape = this.viewHeight < 500 && this.viewWidth > this.viewHeight;
    const sidePad = isShortLandscape ? 8 : isNarrow ? 10 : 24;
    const topPad = this.paddingTop + (isShortLandscape ? 4 : isNarrow ? 6 : 12);
    const botPad = this.paddingBottom + (isShortLandscape ? 4 : isNarrow ? 8 : 12);

    const availW = Math.max(120, this.viewWidth - sidePad * 2);
    const availH = Math.max(120, this.viewHeight - topPad - botPad);

    const scaleX = availW / (this.maze.width + this.maze.wallThickness);
    const scaleY = availH / (this.maze.height + this.maze.wallThickness);
    this.scale = Math.min(scaleX, scaleY);

    const drawnW = this.maze.width * this.scale;
    const drawnH = this.maze.height * this.scale;
    this.offsetX = (this.viewWidth - drawnW) / 2;
    this.offsetY = topPad + (availH - drawnH) / 2;
  }

  private getGridDimensions(): { cols: number; rows: number } {
    if (this.config.mode === 'tournament') {
      return { cols: 12, rows: 7 };
    }
    const isPortrait = this.viewHeight > this.viewWidth * 1.12;
    switch (this.config.mapSize) {
      case 'small':
        return isPortrait ? { cols: 6, rows: 8 } : { cols: 8, rows: 5 };
      case 'large':
        return isPortrait ? { cols: 8, rows: 12 } : { cols: 14, rows: 9 };
      case 'huge':
        return isPortrait ? { cols: 9, rows: 14 } : { cols: 17, rows: 11 };
      case 'medium':
      default: {
        const totalTanks =
          this.config.mode === 'ffa'
            ? 1 + this.config.ffaBotCount
            : this.config.teamCount * (1 + this.config.botsPerTeam);
        if (isPortrait) {
          if (totalTanks >= 7) return { cols: 7, rows: 11 };
          return { cols: 6, rows: 9 };
        }
        if (totalTanks >= 8) return { cols: 12, rows: 8 };
        if (totalTanks >= 5) return { cols: 11, rows: 7 };
        return { cols: 10, rows: 6 };
      }
    }
  }

  private buildStaticLayers(): void {
    const pad = 16;
    const w = this.maze.width + pad * 2;
    const h = this.maze.height + pad * 2;

    // Cache outer border walls and reinforced high walls (block flying tanks & lobbing shells!)
    const wt = this.maze.wallThickness;
    this.outerWalls = [
      { x: 0, y: 0, w: this.maze.width, h: wt, highWall: true },
      { x: 0, y: this.maze.height - wt, w: this.maze.width, h: wt, highWall: true },
      { x: 0, y: 0, w: wt, h: this.maze.height, highWall: true },
      { x: this.maze.width - wt, y: 0, w: wt, h: this.maze.height, highWall: true },
    ];
    this.highWalls = [
      ...this.outerWalls,
      ...this.maze.walls.filter((wall) => wall.highWall),
    ];

    // Trail & scorch offscreen layer (world coordinates offset by pad)
    this.trailCanvas.width = w;
    this.trailCanvas.height = h;
    this.trailCtx.clearRect(0, 0, w, h);

    this.floorCanvas.width = w;
    this.floorCanvas.height = h;
    this.rebuildFloorLayer();
  }

  private rebuildFloorLayer(): void {
    if (!this.maze) return;
    const pad = 16;
    const w = this.maze.width + pad * 2;
    const h = this.maze.height + pad * 2;
    const isGrim = this.config.graphicsMode === 'grim';
    const fctx = this.floorCtx;
    fctx.clearRect(0, 0, w, h);
    fctx.save();
    fctx.translate(pad, pad);

    if (isGrim) {
      const seed = this.roundNumber * 7919 + this.maze.cols * 97 + this.maze.rows * 31;
      paintBattlefieldFloor(
        fctx,
        this.maze.width,
        this.maze.height,
        this.maze.cellSize,
        this.maze.walls,
        ARENA_BATTLEFIELD_PALETTE,
        seed
      );
      fctx.restore();
      return;
    }

    fctx.fillStyle = '#FFFFFF';
    fctx.fillRect(0, 0, this.maze.width, this.maze.height);

    // Minor graph paper grid (4x4 per maze cell)
    const subStep = this.maze.cellSize / 4;
    fctx.lineWidth = 1;
    fctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    fctx.beginPath();
    for (let x = 0; x <= this.maze.width; x += subStep) {
      fctx.moveTo(x + 0.5, 0);
      fctx.lineTo(x + 0.5, this.maze.height);
    }
    for (let y = 0; y <= this.maze.height; y += subStep) {
      fctx.moveTo(0, y + 0.5);
      fctx.lineTo(this.maze.width, y + 0.5);
    }
    fctx.stroke();

    // Major cell grid lines
    fctx.strokeStyle = 'rgba(100, 116, 139, 0.22)';
    fctx.beginPath();
    for (let x = 0; x <= this.maze.width; x += this.maze.cellSize) {
      fctx.moveTo(x + 0.5, 0);
      fctx.lineTo(x + 0.5, this.maze.height);
    }
    for (let y = 0; y <= this.maze.height; y += this.maze.cellSize) {
      fctx.moveTo(0, y + 0.5);
      fctx.lineTo(this.maze.width, y + 0.5);
    }
    fctx.stroke();

    // Wall drop shadow
    fctx.fillStyle = 'rgba(15, 23, 42, 0.13)';
    for (const wall of this.maze.walls) {
      fctx.fillRect(wall.x + 3.5, wall.y + 3.5, wall.w, wall.h);
    }

    fctx.restore();
  }

  private drawMazeWallsOnCanvas(ctx: CanvasRenderingContext2D): void {
    const isGrim = this.config.graphicsMode === 'grim';
    if (isGrim) {
      for (const wall of this.maze.walls) {
        drawBattlefieldWall(ctx, wall, ARENA_BATTLEFIELD_PALETTE);
      }
    } else {
      for (const wall of this.maze.walls) {
        if (wall.highWall) {
          // Tall reinforced bunker wall (blocks flying tanks & mortar shells)
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(wall.x - 1, wall.y - 1, wall.w + 2, wall.h + 2);
          ctx.save();
          ctx.beginPath();
          ctx.rect(wall.x, wall.y, wall.w, wall.h);
          ctx.clip();
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
          ctx.lineWidth = 3;
          const step = 12;
          for (let sx = -wall.h; sx < wall.w + wall.h; sx += step) {
            ctx.beginPath();
            ctx.moveTo(wall.x + sx, wall.y);
            ctx.lineTo(wall.x + sx + wall.h * 0.65, wall.y + wall.h);
            ctx.stroke();
          }
          ctx.restore();
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(wall.x + 0.5, wall.y + 0.5, Math.max(0, wall.w - 1), Math.max(0, wall.h - 1));
        } else {
          ctx.fillStyle = '#111111';
          ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
        }
      }
    }
  }

  private setupDemoMatch(): void {
    this.state = 'TITLE_MENU';
    this.roundNumber = 1;
    this.roundBanner = null;
    this.roundEndTimer = 0;
    this.bullets = [];
    this.laserBeams = [];
    this.acidPuddles = [];
    this.orbitalStrikes = [];
    this.deployedTurrets = [];
    this.alliedMinions = [];
    this.slashArcs = [];
    this.powerUps = [];
    this.particles = [];
    this.floatingTexts = [];
    this.winnerId = null;

    const dims = this.viewHeight > this.viewWidth * 1.1 ? { cols: 7, rows: 10 } : { cols: 11, rows: 7 };
    this.maze = generateMaze(dims.cols, dims.rows, 96, 8);
    this.buildStaticLayers();
    this.recomputeTransform();

    this.tanks = [];
    const demoCount = 6;
    const spawns = this.pickSpreadSpawnPoints(demoCount);
    const showcasePool: TankClassId[] = [
      'laser',
      'missile',
      'flamer',
      'twin',
      'sniper',
      'mortar',
      'gatling',
      'cryo',
      'hover',
      'destroyer',
      'juggernaut',
      'shotgun',
    ];
    // Pick 6 distinct exciting classes so the live menu battle shows lasers, rockets, flames, ricochets!
    const picked: TankClassId[] = [];
    const poolCopy = [...showcasePool];
    while (picked.length < demoCount && poolCopy.length > 0) {
      const idx = Math.floor(Math.random() * poolCopy.length);
      picked.push(poolCopy.splice(idx, 1)[0]);
    }
    for (let i = 0; i < demoCount; i++) {
      const pal = FFA_PALETTES[i % FFA_PALETTES.length];
      this.tanks.push(
        this.createTank({
          id: `demo_${i}`,
          name: BOT_NAMES[i % BOT_NAMES.length],
          isPlayer: false,
          teamId: i,
          color: pal.color,
          darkColor: pal.dark,
          x: spawns[i].x,
          y: spawns[i].y,
          angle: Math.random() * Math.PI * 2,
          tankClass: picked[i % picked.length],
        })
      );
    }
    this.powerUpSpawnTimer = 2.2;
    this.spawnPowerUp();
    this.spawnPowerUp();
    this.callbacks.onGameStateChange(this.state);
    this.emitHud();
  }

  public startMatch(config: GameConfig): void {
    soundEngine.unlock();
    this.config = { ...config };
    this.state = 'PLAYING';
    this.roundNumber = 1;
    this.matchTime = 0;
    this.roundBanner = null;
    this.roundEndTimer = 0;
    this.winnerId = null;
    this.winnerName = null;
    this.winnerColor = null;
    this.winnerIsPlayerTeam = false;
    this.keys.clear();
    this.mouseFireQueued = false;

    this.teamScores.clear();
    if (this.config.mode === 'teams') {
      for (let t = 0; t < this.config.teamCount; t++) {
        this.teamScores.set(t, { score: 0, kills: 0, deaths: 0, friendlyHits: 0 });
      }
    }

    this.buildNewArena(true);
    this.callbacks.onGameStateChange(this.state);
    this.emitHud();
  }

  // -------------------- TOURNAMENT MODE --------------------
  public setTimeScale(scale: number): void {
    this.timeScale = Math.max(0.5, Math.min(3, scale));
  }

  public startTournamentMatch(opts: {
    leftClass: TankClassId;
    rightClass: TankClassId;
    leftIsPlayer: boolean;
    rightIsPlayer: boolean;
    targetScore: number;
    arenaIndex: number;
    difficulty: GameConfig['difficulty'];
    onScore?: (leftScore: number, rightScore: number) => void;
    onComplete: (winnerSide: 'left' | 'right', leftScore: number, rightScore: number) => void;
  }): void {
    soundEngine.unlock();
    this.timeScale = 1;
    this.tournamentArenaIndex = opts.arenaIndex;
    this.onTournamentScore = opts.onScore;
    this.onTournamentComplete = opts.onComplete;

    this.config = {
      ...this.config,
      mode: 'tournament',
      rule: 'elimination',
      targetScore: Math.max(1, opts.targetScore),
      difficulty: opts.difficulty,
      experimentalTanks: true,
      tankClass: opts.leftIsPlayer ? opts.leftClass : opts.rightIsPlayer ? opts.rightClass : this.config.tankClass,
    };

    this.state = 'PLAYING';
    this.roundNumber = 1;
    this.matchTime = 0;
    this.roundBanner = null;
    this.roundEndTimer = 0;
    this.winnerId = null;
    this.winnerName = null;
    this.winnerColor = null;
    this.winnerIsPlayerTeam = false;
    this.bullets = [];
    this.laserBeams = [];
    this.acidPuddles = [];
    this.orbitalStrikes = [];
    this.deployedTurrets = [];
    this.alliedMinions = [];
    this.slashArcs = [];
    this.pierceHits.clear();
    this.powerUps = [];
    this.particles = [];
    this.floatingTexts = [];
    this.keys.clear();
    this.mouseFireQueued = false;

    const arenaDef = TOURNAMENT_ARENAS[opts.arenaIndex % TOURNAMENT_ARENAS.length];
    const built = arenaDef.build();
    this.maze = built.maze;
    this.tournamentSpawns = { left: built.leftSpawn, right: built.rightSpawn };
    this.buildStaticLayers();
    this.recomputeTransform();

    this.teamScores.clear();
    this.teamScores.set(0, { score: 0, kills: 0, deaths: 0, friendlyHits: 0 });
    this.teamScores.set(1, { score: 0, kills: 0, deaths: 0, friendlyHits: 0 });

    const leftSpec = getTankClass(opts.leftClass);
    const rightSpec = getTankClass(opts.rightClass);

    this.tanks = [
      this.createTank({
        id: 'tour_left',
        name: opts.leftIsPlayer ? `Ви (${leftSpec.short})` : leftSpec.short,
        isPlayer: opts.leftIsPlayer,
        teamId: 0,
        color: '#2563EB',
        darkColor: '#1D4ED8',
        x: built.leftSpawn.x,
        y: built.leftSpawn.y,
        angle: 0,
        tankClass: opts.leftClass,
      }),
      this.createTank({
        id: 'tour_right',
        name: opts.rightIsPlayer ? `Ви (${rightSpec.short})` : rightSpec.short,
        isPlayer: opts.rightIsPlayer,
        teamId: 1,
        color: '#DC2626',
        darkColor: '#B91C1C',
        x: built.rightSpawn.x,
        y: built.rightSpawn.y,
        angle: Math.PI,
        tankClass: opts.rightClass,
      }),
    ];

    this.spawnPowerUp();
    this.lastTimestamp = performance.now();
    this.callbacks.onGameStateChange(this.state);
    this.emitHud();
  }

  public regenerateMapKeepingScores(): void {
    if (this.state !== 'PLAYING' && this.state !== 'PAUSED') return;
    soundEngine.unlock();
    this.roundNumber += 1;
    this.roundBanner = null;
    this.roundEndTimer = 0;
    this.buildNewArena(false);
    if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.callbacks.onGameStateChange(this.state);
    }
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.state !== 'PLAYING') return;
    this.state = 'PAUSED';
    this.keys.clear();
    this.callbacks.onGameStateChange(this.state);
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.state !== 'PAUSED') return;
    this.state = 'PLAYING';
    this.lastTimestamp = performance.now();
    this.callbacks.onGameStateChange(this.state);
    this.emitHud();
  }

  public returnToMenu(): void {
    this.keys.clear();
    this.timeScale = 1;
    this.tournamentSpawns = null;
    this.onTournamentScore = undefined;
    this.onTournamentComplete = undefined;
    this.setupDemoMatch();
  }

  private buildNewArena(resetScores: boolean): void {
    if (this.config.mode === 'tournament' && this.tournamentSpawns) {
      // Keep the prepared symmetric arena for the entire tournament match
      const arenaDef = TOURNAMENT_ARENAS[this.tournamentArenaIndex % TOURNAMENT_ARENAS.length];
      const built = arenaDef.build();
      this.maze = built.maze;
      this.tournamentSpawns = { left: built.leftSpawn, right: built.rightSpawn };
      this.buildStaticLayers();
      this.recomputeTransform();
    } else {
      const dims = this.getGridDimensions();
      this.maze = generateMaze(dims.cols, dims.rows, 96, 8);
      this.buildStaticLayers();
      this.recomputeTransform();
    }

    this.bullets = [];
    this.laserBeams = [];
    this.acidPuddles = [];
    this.orbitalStrikes = [];
    this.deployedTurrets = [];
    this.alliedMinions = [];
    this.slashArcs = [];
    this.pierceHits.clear();
    this.powerUps = [];
    this.particles = [];
    this.floatingTexts = [];
    this.powerUpSpawnTimer = 2.6;

    const prevTanks = this.tanks;

    const pickBotClass = (seedIdx: number): TankClassId => {
      if (!this.config.experimentalTanks) return 'standard';
      return TANK_CLASSES[(seedIdx + 1) % TANK_CLASSES.length].id;
    };

    if (resetScores || prevTanks.length === 0) {
      this.tanks = [];
      let usedNames = 0;
      const takeBotName = () => BOT_NAMES[usedNames++ % BOT_NAMES.length];

      const playerDisplayName = (this.config.playerName || 'Ви').trim().slice(0, 14) || 'Ви';
      if (this.config.mode === 'ffa') {
        const total = 1 + this.config.ffaBotCount;
        const spawns = this.pickSpreadSpawnPoints(total);
        // Player
        const pPal = FFA_PALETTES[0];
        this.tanks.push(
          this.createTank({
            id: 'player',
            name: playerDisplayName,
            isPlayer: true,
            teamId: 0,
            color: pPal.color,
            darkColor: pPal.dark,
            x: spawns[0].x,
            y: spawns[0].y,
            angle: Math.atan2(this.maze.height / 2 - spawns[0].y, this.maze.width / 2 - spawns[0].x),
            tankClass: this.config.experimentalTanks ? this.config.tankClass : 'standard',
          })
        );
        for (let i = 1; i < total; i++) {
          const pal = FFA_PALETTES[i % FFA_PALETTES.length];
          this.tanks.push(
            this.createTank({
              id: `bot_${i}`,
              name: takeBotName(),
              isPlayer: false,
              teamId: i,
              color: pal.color,
              darkColor: pal.dark,
              x: spawns[i].x,
              y: spawns[i].y,
              angle: Math.atan2(this.maze.height / 2 - spawns[i].y, this.maze.width / 2 - spawns[i].x),
              tankClass: pickBotClass(i),
            })
          );
        }
      } else {
        const teamSize = Math.max(2, Math.min(4, this.config.botsPerTeam + 1));
        const total = this.config.teamCount * teamSize;
        const spawns = this.pickTeamSpawnPoints(this.config.teamCount, teamSize);
        let idx = 0;

        for (let t = 0; t < this.config.teamCount; t++) {
          const pal = TEAM_PALETTES[t % TEAM_PALETTES.length];
          for (let m = 0; m < teamSize; m++) {
            const isPlayer = t === 0 && m === 0;
            const sp = spawns[idx++];
            this.tanks.push(
              this.createTank({
                id: isPlayer ? 'player' : `bot_${t}_${m}`,
                name: isPlayer ? playerDisplayName : `${pal.shortName}-${takeBotName()}`,
                isPlayer,
                teamId: t,
                color: pal.color,
                darkColor: pal.dark,
                x: sp.x,
                y: sp.y,
                angle: Math.atan2(this.maze.height / 2 - sp.y, this.maze.width / 2 - sp.x),
                tankClass: isPlayer
                  ? this.config.experimentalTanks
                    ? this.config.tankClass
                    : 'standard'
                  : pickBotClass(idx),
              })
            );
          }
        }
        void total;
      }
    } else if (this.config.mode === 'tournament' && this.tournamentSpawns) {
      // Reset both duelists cleanly to their opposite symmetric bases
      const { left, right } = this.tournamentSpawns;
      prevTanks.forEach((tank) => {
        const isLeft = tank.teamId === 0;
        const sp = isLeft ? left : right;
        const spec = getTankClass(tank.tankClass);
        tank.x = sp.x;
        tank.y = sp.y;
        tank.vx = 0;
        tank.vy = 0;
        tank.angle = isLeft ? 0 : Math.PI;
        tank.turretAngle = tank.angle;
        tank.hp = spec.classicHp;
        tank.maxHp = spec.classicHp;
        tank.alive = true;
        tank.respawnTimer = 0;
        tank.spawnProtectTimer = 1.2;
        tank.ammo = spec.classicMaxAmmo;
        tank.maxAmmo = spec.classicMaxAmmo;
        tank.reloadTimer = 0;
        tank.cooldown = 0.25;
        tank.recoil = 0;
        tank.effects = this.emptyEffects();
        tank.aiPath = [];
        tank.aiRepathTimer = 0.1 + Math.random() * 0.3;
        tank.aiStuckTimer = 0;
        tank.aiTargetAngle = null;
      });
    } else {
      // Keep scores across elimination rounds
      if (this.config.mode === 'teams') {
        // Assign each team strictly to its own corner base spawns
        const maxTeamSize = Math.max(
          1,
          ...Array.from({ length: this.config.teamCount }, (_, t) => prevTanks.filter((tk) => tk.teamId === t).length)
        );
        const spawns = this.pickTeamSpawnPoints(this.config.teamCount, maxTeamSize);
        const perTeamIdx = new Map<number, number>();
        prevTanks.forEach((tank) => {
          const slot = perTeamIdx.get(tank.teamId) ?? 0;
          perTeamIdx.set(tank.teamId, slot + 1);
          const sp = spawns[tank.teamId * maxTeamSize + slot] ?? this.cellCenter(0, 0);
          tank.x = sp.x;
          tank.y = sp.y;
          tank.vx = 0;
          tank.vy = 0;
          const spec = getTankClass(tank.tankClass);
          tank.angle = Math.atan2(this.maze.height / 2 - sp.y, this.maze.width / 2 - sp.x);
          tank.turretAngle = tank.angle;
          tank.hp = spec.classicHp;
          tank.maxHp = spec.classicHp;
          tank.alive = true;
          tank.respawnTimer = 0;
          tank.spawnProtectTimer = 1.4;
          tank.ammo = spec.classicMaxAmmo;
          tank.maxAmmo = spec.classicMaxAmmo;
          tank.reloadTimer = 0;
          tank.cooldown = 0.3;
          tank.recoil = 0;
          tank.effects = this.emptyEffects();
          tank.aiPath = [];
          tank.aiRepathTimer = 0.1 + Math.random() * 0.4;
          tank.aiStuckTimer = 0;
          tank.aiTargetAngle = null;
        });
      } else {
        const spawns = this.pickSpreadSpawnPoints(prevTanks.length);
        prevTanks.forEach((tank, idx) => {
          const sp = spawns[idx % spawns.length];
          tank.x = sp.x;
          tank.y = sp.y;
          tank.vx = 0;
          tank.vy = 0;
          const spec = getTankClass(tank.tankClass);
          tank.angle = Math.atan2(this.maze.height / 2 - sp.y, this.maze.width / 2 - sp.x);
          tank.turretAngle = tank.angle;
          tank.hp = spec.classicHp;
          tank.maxHp = spec.classicHp;
          tank.alive = true;
          tank.respawnTimer = 0;
          tank.spawnProtectTimer = 1.4;
          tank.ammo = spec.classicMaxAmmo;
          tank.maxAmmo = spec.classicMaxAmmo;
          tank.reloadTimer = 0;
          tank.cooldown = 0.3;
          tank.recoil = 0;
          tank.effects = this.emptyEffects();
          tank.aiPath = [];
          tank.aiRepathTimer = 0.1 + Math.random() * 0.4;
          tank.aiStuckTimer = 0;
          tank.aiTargetAngle = null;
        });
      }
    }

    // Spawn 1-2 initial power-ups so the map feels rewarding right away
    this.spawnPowerUp();
    if (this.tanks.length >= 4) this.spawnPowerUp();
  }

  private emptyEffects() {
    return {
      shield: false,
      speedTimer: 0,
      rapidTimer: 0,
      laserTimer: 0,
      tripleCharges: 0,
      megaCharges: 0,
    };
  }

  private createTank(params: {
    id: string;
    name: string;
    isPlayer: boolean;
    teamId: number;
    color: string;
    darkColor: string;
    x: number;
    y: number;
    angle: number;
    tankClass?: TankClassId;
  }): Tank {
    const cls: TankClassId = params.tankClass ?? 'standard';
    const spec = getTankClass(cls);
    return {
      ...params,
      turretAngle: params.angle,
      tankClass: cls,
      hp: spec.classicHp,
      maxHp: spec.classicHp,
      vx: 0,
      vy: 0,
      radius: spec.radius,
      alive: true,
      respawnTimer: 0,
      spawnProtectTimer: 1.4,
      cooldown: 0.25,
      ammo: spec.classicMaxAmmo,
      maxAmmo: spec.classicMaxAmmo,
      reloadTimer: 0,
      recoil: 0,
      treadAccum: 0,
      score: 0,
      kills: 0,
      deaths: 0,
      friendlyHits: 0,
      effects: this.emptyEffects(),
      aiPath: [],
      aiRepathTimer: Math.random() * 0.4,
      aiShotDelay: 0.2,
      aiStuckTimer: 0,
      aiLastX: params.x,
      aiLastY: params.y,
      aiUnstuckTimer: 0,
      aiUnstuckTurn: 1,
      aiTargetAngle: null,
      aiAvoidSide: 0,
      aiAvoidTimer: 0,
      aiUnstuckGoalAngle: null,
      aiDebugRays: [],
    };
  }

  private cellCenter(c: number, r: number): { x: number; y: number } {
    return {
      x: (c + 0.5) * this.maze.cellSize,
      y: (r + 0.5) * this.maze.cellSize,
    };
  }

  private pickSpreadSpawnPoints(count: number): Array<{ x: number; y: number }> {
    const cells: Array<{ c: number; r: number }> = [];
    for (let r = 0; r < this.maze.rows; r++) {
      for (let c = 0; c < this.maze.cols; c++) {
        cells.push({ c, r });
      }
    }
    const chosen: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < count; i++) {
      let best = this.cellCenter(cells[0].c, cells[0].r);
      let bestScore = -1;
      for (const cell of cells) {
        const pt = this.cellCenter(cell.c, cell.r);
        let minDist = Infinity;
        for (const ex of chosen) {
          const d = Math.hypot(pt.x - ex.x, pt.y - ex.y);
          if (d < minDist) minDist = d;
        }
        const score = chosen.length === 0 ? Math.random() * 100 : minDist + Math.random() * 28;
        if (score > bestScore) {
          bestScore = score;
          best = pt;
        }
      }
      chosen.push(best);
    }
    return chosen;
  }

  private getTeamCornerAnchor(teamId: number): { c: number; r: number } {
    // Opposite corners first for 2-team games: Team 0 = top-left, Team 1 = bottom-right,
    // Team 2 = top-right, Team 3 = bottom-left.
    const anchors = [
      { c: 0, r: 0 },
      { c: this.maze.cols - 1, r: this.maze.rows - 1 },
      { c: this.maze.cols - 1, r: 0 },
      { c: 0, r: this.maze.rows - 1 },
    ];
    return anchors[teamId % anchors.length];
  }

  private hasMazePassage(c: number, r: number, nc: number, nr: number): boolean {
    if (nc < 0 || nc >= this.maze.cols || nr < 0 || nr >= this.maze.rows) return false;
    if (nc === c + 1 && nr === r) return !this.maze.vertical[r][c + 1];
    if (nc === c - 1 && nr === r) return !this.maze.vertical[r][c];
    if (nc === c && nr === r + 1) return !this.maze.horizontal[r + 1][c];
    if (nc === c && nr === r - 1) return !this.maze.horizontal[r][c];
    return false;
  }

  private pickTeamSpawnPoints(teamCount: number, teamSize: number): Array<{ x: number; y: number }> {
    const used = new Set<string>();
    const out: Array<{ x: number; y: number }> = [];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    for (let t = 0; t < teamCount; t++) {
      const anc = this.getTeamCornerAnchor(t);
      // Pass 1: passage-aware BFS from the team's corner base so squadmates start together in connected cells
      const q: Array<{ c: number; r: number; dist: number }> = [{ c: anc.c, r: anc.r, dist: 0 }];
      const seen = new Set<string>([`${anc.c},${anc.r}`]);
      const pickedCells: Array<{ c: number; r: number }> = [];

      while (q.length > 0 && pickedCells.length < teamSize) {
        const cur = q.shift()!;
        const key = `${cur.c},${cur.r}`;
        if (!used.has(key) && Math.abs(cur.c - anc.c) + Math.abs(cur.r - anc.r) <= 3) {
          used.add(key);
          pickedCells.push({ c: cur.c, r: cur.r });
        }
        for (const [dc, dr] of dirs) {
          const nc = cur.c + dc;
          const nr = cur.r + dr;
          if (!this.hasMazePassage(cur.c, cur.r, nc, nr)) continue;
          const nk = `${nc},${nr}`;
          if (!seen.has(nk)) {
            seen.add(nk);
            q.push({ c: nc, r: nr, dist: cur.dist + 1 });
          }
        }
      }

      // Pass 2: if maze walls made a tiny pocket, fill remaining teammates strictly in the nearest corner cells
      if (pickedCells.length < teamSize) {
        const cornerCells: Array<{ c: number; r: number; d: number }> = [];
        for (let r = 0; r < this.maze.rows; r++) {
          for (let c = 0; c < this.maze.cols; c++) {
            const k = `${c},${r}`;
            if (used.has(k)) continue;
            const d = Math.abs(c - anc.c) + Math.abs(r - anc.r);
            cornerCells.push({ c, r, d });
          }
        }
        cornerCells.sort((a, b) => a.d - b.d);
        for (const cell of cornerCells) {
          if (pickedCells.length >= teamSize) break;
          used.add(`${cell.c},${cell.r}`);
          pickedCells.push({ c: cell.c, r: cell.r });
        }
      }

      for (const cell of pickedCells) {
        out.push(this.cellCenter(cell.c, cell.r));
      }
      while (pickedCells.length < teamSize) {
        out.push(this.cellCenter(anc.c, anc.r));
        pickedCells.push(anc);
      }
    }
    return out;
  }

  private pickSafeRespawnPoint(forTank: Tank): { x: number; y: number } {
    if (this.config.mode === 'tournament' && this.tournamentSpawns) {
      return forTank.teamId === 0 ? this.tournamentSpawns.left : this.tournamentSpawns.right;
    }

    // In Teams mode, EVERY respawn stays strictly inside the team's own corner base!
    if (this.config.mode === 'teams') {
      const anc = this.getTeamCornerAnchor(forTank.teamId);
      const maxRadius = Math.max(2, Math.min(3, Math.floor(Math.min(this.maze.cols, this.maze.rows) / 3)));
      const baseCells: Array<{ c: number; r: number; distToCorner: number }> = [];
      for (let r = 0; r < this.maze.rows; r++) {
        for (let c = 0; c < this.maze.cols; c++) {
          const dCorner = Math.abs(c - anc.c) + Math.abs(r - anc.r);
          if (dCorner <= maxRadius) {
            baseCells.push({ c, r, distToCorner: dCorner });
          }
        }
      }
      let best = this.cellCenter(anc.c, anc.r);
      let bestScore = -Infinity;
      for (const cell of baseCells) {
        const pt = this.cellCenter(cell.c, cell.r);
        let minEnemyDist = Infinity;
        let minAnyDist = Infinity;
        for (const t of this.tanks) {
          if (!t.alive || t.id === forTank.id) continue;
          const d = Math.hypot(pt.x - t.x, pt.y - t.y);
          if (d < minAnyDist) minAnyDist = d;
          if (!this.isSameTeam(t, forTank) && d < minEnemyDist) {
            minEnemyDist = d;
          }
        }
        let bulletPenalty = 0;
        for (const b of this.bullets) {
          if (Math.hypot(pt.x - b.x, pt.y - b.y) < 110) bulletPenalty += 240;
        }
        const overlapPenalty = minAnyDist < 42 ? 260 : 0;
        const score =
          Math.min(minEnemyDist, 420) -
          cell.distToCorner * 36 -
          bulletPenalty -
          overlapPenalty +
          Math.random() * 14;
        if (score > bestScore) {
          bestScore = score;
          best = pt;
        }
      }
      return best;
    }

    let best = this.cellCenter(Math.floor(this.maze.cols / 2), Math.floor(this.maze.rows / 2));
    let bestScore = -1;
    const samples = 24;
    for (let i = 0; i < samples; i++) {
      const c = Math.floor(Math.random() * this.maze.cols);
      const r = Math.floor(Math.random() * this.maze.rows);
      const pt = this.cellCenter(c, r);
      let minEnemyDist = Infinity;
      let minAnyDist = Infinity;
      for (const t of this.tanks) {
        if (!t.alive || t.id === forTank.id) continue;
        const d = Math.hypot(pt.x - t.x, pt.y - t.y);
        if (d < minAnyDist) minAnyDist = d;
        if (!this.isSameTeam(t, forTank) && d < minEnemyDist) {
          minEnemyDist = d;
        }
      }
      let bulletPenalty = 0;
      for (const b of this.bullets) {
        const d = Math.hypot(pt.x - b.x, pt.y - b.y);
        if (d < 120) bulletPenalty += 220;
      }
      const score = Math.min(minEnemyDist, 500) + Math.min(minAnyDist, 140) * 0.4 - bulletPenalty + Math.random() * 40;
      if (score > bestScore) {
        bestScore = score;
        best = pt;
      }
    }
    return best;
  }

  private isSameTeam(a: Tank, b: Tank): boolean {
    if (this.config.mode === 'ffa') return a.id === b.id;
    return a.teamId === b.teamId;
  }

  private loop = (timestamp: number): void => {
    if (this.destroyed) return;
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const baseDt = Math.min(Math.max(rawDt, 0), 0.05);

    if (this.state === 'PLAYING' || this.state === 'TITLE_MENU') {
      const steps = this.state === 'PLAYING' && this.timeScale > 1.25 ? Math.ceil(this.timeScale) : 1;
      const stepDt = (baseDt * (this.state === 'PLAYING' ? this.timeScale : 1)) / steps;
      for (let s = 0; s < steps; s++) {
        if (this.state !== 'PLAYING' && this.state !== 'TITLE_MENU') break;
        this.update(stepDt);
      }
    }

    this.render();

    this.hudTimer += baseDt;
    if (this.hudTimer >= 0.09) {
      this.hudTimer = 0;
      if (this.state === 'PLAYING') {
        this.emitHud();
      }
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    if (this.state === 'PLAYING') {
      this.matchTime += dt;
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    // Gently fade old tread marks on trailCanvas so tracks stay readable
    this.trailFadeAccum += dt;
    if (this.trailFadeAccum >= 0.5) {
      this.trailFadeAccum = 0;
      this.trailCtx.save();
      this.trailCtx.globalCompositeOperation = 'destination-out';
      this.trailCtx.fillStyle = 'rgba(0, 0, 0, 0.014)';
      this.trailCtx.fillRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
      this.trailCtx.restore();
    }

    // Handle elimination round transition timer
    if (this.roundEndTimer > 0) {
      this.roundEndTimer -= dt;
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
      if (this.roundEndTimer <= 0) {
        if (!this.checkMatchWinner()) {
          this.roundNumber += 1;
          this.roundBanner = null;
          this.buildNewArena(false);
          this.emitHud();
        }
      }
      return;
    }

    // Spawn power-ups periodically
    const maxPowerUps = Math.min(4, Math.max(2, Math.floor(this.tanks.length / 2) + 1));
    this.powerUpSpawnTimer -= dt;
    if (this.powerUpSpawnTimer <= 0 && this.powerUps.length < maxPowerUps) {
      this.spawnPowerUp();
      this.powerUpSpawnTimer = 5.5 + Math.random() * 3.5;
    }
    for (const p of this.powerUps) {
      p.age += dt;
      p.bobPhase += dt * 3.2;
    }

    // Update tanks
    for (const tank of this.tanks) {
      this.updateTank(tank, dt);
    }

    // Resolve gentle tank-vs-tank separation
    for (let i = 0; i < this.tanks.length; i++) {
      const a = this.tanks[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.tanks.length; j++) {
        const b = this.tanks[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius + 1;
        if (dist > 0.001 && dist < minDist) {
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          const flyA = getTankClass(a.tankClass).flying;
          const flyB = getTankClass(b.tankClass).flying;
          // Heavy ramming / frozen ice block pushback
          const specA = getTankClass(a.tankClass);
          const specB = getTankClass(b.tankClass);
          const aFrozen = (a.effects.frozenTimer ?? 0) > 0;
          const bFrozen = (b.effects.frozenTimer ?? 0) > 0;
          const pushA = aFrozen ? push * 1.9 : specA.attackMechanic === 'ram_shield' ? push * 0.25 : push;
          const pushB = bFrozen ? push * 1.9 : specB.attackMechanic === 'ram_shield' ? push * 0.25 : push;
          const resA = resolveCircleWalls(a.x - nx * pushA, a.y - ny * pushA, a.radius, this.maze, flyA);
          const resB = resolveCircleWalls(b.x + nx * pushB, b.y + ny * pushB, b.radius, this.maze, flyB);
          a.x = resA.x;
          a.y = resA.y;
          b.x = resB.x;
          b.y = resB.y;

          // Ramming damage (Бастіон / Таран-Пили / Тяжі)
          const sameTeam = this.config.mode === 'teams' && a.teamId === b.teamId;
          if (!sameTeam) {
            if (specA.ramDamage > 0 && Math.hypot(a.vx, a.vy) > 55 && a.cooldown <= 0.15) {
              const kb = specA.attackMechanic === 'ram_shield' ? 28 : 14;
              const pushed = resolveCircleWalls(b.x + nx * kb, b.y + ny * kb, b.radius, this.maze, flyB);
              b.x = pushed.x;
              b.y = pushed.y;
              if (b.spawnProtectTimer <= 0 && (b.effects.invulnTimer ?? 0) <= 0) {
                this.applyTankDamage(b, specA.ramDamage, a.id, a.teamId, b.x, b.y);
                a.cooldown = Math.max(a.cooldown, 0.45);
              }
            }
            if (specB.ramDamage > 0 && Math.hypot(b.vx, b.vy) > 55 && b.cooldown <= 0.15) {
              const kb = specB.attackMechanic === 'ram_shield' ? 28 : 14;
              const pushed = resolveCircleWalls(a.x - nx * kb, a.y - ny * kb, a.radius, this.maze, flyA);
              a.x = pushed.x;
              a.y = pushed.y;
              if (a.spawnProtectTimer <= 0 && (a.effects.invulnTimer ?? 0) <= 0) {
                this.applyTankDamage(a, specB.ramDamage, b.id, b.teamId, a.x, a.y);
                b.cooldown = Math.max(b.cooldown, 0.45);
              }
            }
          }
        }
      }
    }

    // Update bullets & 32-tank special battlefield entities
    this.updateBullets(dt);
    this.updateSpecialEntities(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    // Check win conditions
    if (this.state === 'PLAYING') {
      if (this.config.rule === 'score') {
        this.checkMatchWinner();
      } else {
        this.checkEliminationRoundEnd();
      }
    } else if (this.state === 'TITLE_MENU') {
      // Respawn demo bots continuously
      const aliveDemo = this.tanks.filter((t) => t.alive).length;
      if (aliveDemo <= 1) {
        this.setupDemoMatch();
      }
    }
  }

  private updateTank(tank: Tank, dt: number): void {
    const spec = getTankClass(tank.tankClass);
    if (!tank.alive) {
      if (this.state === 'TITLE_MENU' || this.config.rule === 'score') {
        tank.respawnTimer -= dt;
        if (tank.respawnTimer <= 0) {
          const sp = this.pickSafeRespawnPoint(tank);
          tank.x = sp.x;
          tank.y = sp.y;
          tank.vx = 0;
          tank.vy = 0;
          tank.angle = Math.random() * Math.PI * 2;
          tank.turretAngle = tank.angle;
          tank.hp = spec.classicHp;
          tank.maxHp = spec.classicHp;
          tank.alive = true;
          tank.spawnProtectTimer = 1.5;
          tank.ammo = spec.classicMaxAmmo;
          tank.maxAmmo = spec.classicMaxAmmo;
          tank.reloadTimer = 0;
          tank.effects = this.emptyEffects();
          tank.aiPath = [];
          tank.aiTargetAngle = null;
          this.spawnRingBurst(sp.x, sp.y, tank.color, 26);
        }
      }
      return;
    }

    // Timers & active bonuses
    if (tank.spawnProtectTimer > 0) tank.spawnProtectTimer = Math.max(0, tank.spawnProtectTimer - dt);
    if (tank.cooldown > 0) tank.cooldown = Math.max(0, tank.cooldown - dt);
    if (tank.recoil > 0) tank.recoil = Math.max(0, tank.recoil - dt * 28);
    if ((tank.dashCooldown ?? 0) > 0) tank.dashCooldown = Math.max(0, (tank.dashCooldown ?? 0) - dt);
    if ((tank.dashTimer ?? 0) > 0) tank.dashTimer = Math.max(0, (tank.dashTimer ?? 0) - dt);
    if ((tank.effects.invulnTimer ?? 0) > 0) {
      tank.effects.invulnTimer = Math.max(0, (tank.effects.invulnTimer ?? 0) - dt);
    }
    if ((tank.effects.stunTimer ?? 0) > 0) {
      tank.effects.stunTimer = Math.max(0, (tank.effects.stunTimer ?? 0) - dt);
    }
    if ((tank.effects.frozenTimer ?? 0) > 0) {
      tank.effects.frozenTimer = Math.max(0, (tank.effects.frozenTimer ?? 0) - dt);
    }
    if ((tank.effects.mimicTimer ?? 0) > 0) {
      tank.effects.mimicTimer = Math.max(0, (tank.effects.mimicTimer ?? 0) - dt);
      if (tank.effects.mimicTimer <= 0) {
        tank.effects.mimicClass = null;
      }
    }

    if (tank.effects.speedTimer > 0) tank.effects.speedTimer = Math.max(0, tank.effects.speedTimer - dt);
    if (tank.effects.laserTimer > 0) tank.effects.laserTimer = Math.max(0, tank.effects.laserTimer - dt);
    if ((tank.effects.slowTimer ?? 0) > 0) {
      tank.effects.slowTimer = Math.max(0, (tank.effects.slowTimer ?? 0) - dt);
    }
    if ((tank.effects.burnTimer ?? 0) > 0) {
      tank.effects.burnTimer = Math.max(0, (tank.effects.burnTimer ?? 0) - dt);
      tank.effects.burnTickTimer = (tank.effects.burnTickTimer ?? 0.42) - dt;
      if (Math.random() < dt * 14) {
        this.particles.push({
          x: tank.x + (Math.random() - 0.5) * tank.radius * 1.1,
          y: tank.y + (Math.random() - 0.5) * tank.radius * 1.1,
          vx: (Math.random() - 0.5) * 20,
          vy: -25 - Math.random() * 25,
          size: 3 + Math.random() * 3.5,
          color: Math.random() < 0.5 ? '#F97316' : '#FACC15',
          life: 0.28,
          maxLife: 0.28,
          shape: 'circle',
          angle: 0,
          vAngle: 0,
          drag: 0.92,
        });
      }
      if (tank.effects.burnTickTimer <= 0) {
        tank.effects.burnTickTimer = 0.45;
        this.applyTankDamage(
          tank,
          tank.effects.burnDamage ?? 2,
          tank.effects.burnOwnerId ?? '',
          tank.effects.burnOwnerTeamId ?? -1,
          tank.x,
          tank.y
        );
        if (!tank.alive) return;
      }
    }
    if (tank.effects.rapidTimer > 0) {
      tank.effects.rapidTimer = Math.max(0, tank.effects.rapidTimer - dt);
      tank.maxAmmo = spec.classicMaxAmmo + 3;
    } else {
      tank.maxAmmo = spec.classicMaxAmmo;
      if (tank.ammo > tank.maxAmmo) tank.ammo = tank.maxAmmo;
    }

    // Ammo reload (rapid stream weapons like flamer & gatling reload proportionally faster)
    const reloadScale = spec.incendiary
      ? 0.22
      : spec.id === 'gatling'
        ? 0.19
        : spec.dualBarrel
          ? 0.72
          : 1;
    const reloadDur =
      (tank.effects.rapidTimer > 0 ? this.baseReloadTime * 0.45 : this.baseReloadTime) * reloadScale;
    if (tank.ammo < tank.maxAmmo) {
      tank.reloadTimer += dt;
      if (tank.reloadTimer >= reloadDur) {
        tank.reloadTimer -= reloadDur;
        tank.ammo++;
      }
    } else {
      tank.reloadTimer = 0;
    }

    // Gather movement controls
    let throttle = 0; // -1 reverse .. +1 forward
    let turn = 0; // -1 left .. +1 right
    let wantsFire = false;
    let desiredTurretAngle: number | null = null;

    if (tank.isPlayer && this.state === 'PLAYING') {
      const kUp = this.keys.has('KeyW') || this.keys.has('ArrowUp');
      const kDown = this.keys.has('KeyS') || this.keys.has('ArrowDown');
      const kLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
      const kRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');
      const kFire = this.keys.has('Space') || this.keys.has('Enter');

      if (this.config.autoHullTurn) {
        const kx = (kRight ? 1 : 0) - (kLeft ? 1 : 0);
        const ky = (kDown ? 1 : 0) - (kUp ? 1 : 0);
        if (kx !== 0 || ky !== 0) {
          const targetAng = Math.atan2(ky, kx);
          let diff = normalizeAngle(targetAng - tank.angle);
          const shouldRev = !spec.flying && Math.abs(diff) > Math.PI * 0.72;
          if (shouldRev) diff = normalizeAngle(targetAng - (tank.angle + Math.PI));
          turn = Math.max(-1, Math.min(1, diff * 3.1));
          throttle = (shouldRev ? -1 : 1) * Math.max(0.28, Math.cos(diff));
        }
      } else {
        if (kUp) throttle += 1;
        if (kDown) throttle -= 1;
        if (kLeft) turn -= 1;
        if (kRight) turn += 1;
      }

      // Hold-to-autofire: holding Space/Enter/Left-Mouse continuously fires & reloads!
      if (kFire || this.mouseDown || this.mouseFireQueued) {
        wantsFire = true;
        this.mouseFireQueued = false;
      }

      // Mobile virtual left joystick input
      if (this.touch.active && this.touch.magnitude > 0.16) {
        const desiredAngle = Math.atan2(this.touch.moveY, this.touch.moveX);
        let diff = normalizeAngle(desiredAngle - tank.angle);
        const shouldReverse = !spec.flying && Math.abs(diff) > Math.PI * 0.68;
        if (shouldReverse) {
          diff = normalizeAngle(desiredAngle - (tank.angle + Math.PI));
        }
        const turnGain = Math.max(-1, Math.min(1, diff * 2.8));
        turn = turnGain;
        const speedScale = Math.min(1, (this.touch.magnitude - 0.1) / 0.7);
        const alignFactor = Math.max(0.25, Math.cos(diff));
        throttle = (shouldReverse ? -1 : 1) * speedScale * alignFactor;
      }

      // Independent turret aiming (right joystick OR PC mouse cursor)
      if (spec.hasRotatingTurret) {
        if (this.touch.turretActive && (this.touch.turretMagnitude ?? 0) > 0.16) {
          desiredTurretAngle = Math.atan2(this.touch.turretY ?? 0, this.touch.turretX ?? 0);
        } else if (this.mouseAimActive) {
          const rect = this.canvas.getBoundingClientRect();
          const worldX = (this.mouseClientX - rect.left - this.offsetX) / this.scale;
          const worldY = (this.mouseClientY - rect.top - this.offsetY) / this.scale;
          if (Math.hypot(worldX - tank.x, worldY - tank.y) > 8) {
            desiredTurretAngle = Math.atan2(worldY - tank.y, worldX - tank.x);
          }
        }
      }

      // Mobile hold-to-autofire
      if (this.touch.firePressed) {
        wantsFire = true;
      }
    } else {
      const ai = this.computeBotControls(tank, dt);
      throttle = ai.throttle;
      turn = ai.turn;
      wantsFire = ai.fire;
      if (spec.hasRotatingTurret) {
        desiredTurretAngle = tank.aiTargetAngle ?? tank.angle;
      }
    }

    // Apply hull movement & rotation (stunned/frozen immobilizes tank!)
    const isFrozen = (tank.effects.frozenTimer ?? 0) > 0;
    const isStunned = (tank.effects.stunTimer ?? 0) > 0;
    const effSpec =
      tank.effects.mimicClass && (tank.effects.mimicTimer ?? 0) > 0
        ? getTankClass(tank.effects.mimicClass)
        : spec;

    // Фантом (phase_dash): Space/Shift dash with 0.35s invulnerability!
    if (effSpec.attackMechanic === 'phase_dash' && (tank.dashCooldown ?? 0) <= 0) {
      const wantsDash = tank.isPlayer
        ? this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyE')
        : wantsFire && Math.random() < dt * 1.1;
      if (wantsDash && !isFrozen && !isStunned) {
        tank.dashTimer = 0.35;
        tank.effects.invulnTimer = 0.35;
        tank.dashCooldown = 2.0;
        this.spawnRingBurst(tank.x, tank.y, '#38BDF8', 28);
      }
    }

    const dashBoost = (tank.dashTimer ?? 0) > 0 ? 2.15 : 1;
    const cryoMult = (tank.effects.slowTimer ?? 0) > 0 ? 0.58 : 1;
    const speedMult =
      (tank.effects.speedTimer > 0 ? 1.45 : 1) * spec.classicSpeedMult * cryoMult * dashBoost;
    const hullTurnBase = spec.hullTurnSpeed * (tank.effects.speedTimer > 0 ? 1.2 : 1) * cryoMult;
    const moveSpeed =
      isFrozen || isStunned
        ? 0
        : this.baseMoveSpeed * speedMult * (throttle < 0 ? this.reverseSpeedFactor : 1);

    if (!isFrozen && !isStunned) {
      tank.angle = normalizeAngle(tank.angle + turn * hullTurnBase * dt);
    }

    // Apply independent turret rotation WITH realistic turn delay!
    if (!spec.hasRotatingTurret) {
      tank.turretAngle = tank.angle;
    } else if (desiredTurretAngle !== null && !isFrozen) {
      const tSpeed = spec.turretTurnSpeed * (tank.effects.speedTimer > 0 ? 1.15 : 1) * cryoMult;
      tank.turretAngle = turnTowardAngle(tank.turretAngle, desiredTurretAngle, tSpeed * dt);
    }

    const effectiveThrottle = (tank.dashTimer ?? 0) > 0 ? 1 : throttle;
    const targetVx = Math.cos(tank.angle) * effectiveThrottle * moveSpeed;
    const targetVy = Math.sin(tank.angle) * effectiveThrottle * moveSpeed;
    tank.vx = targetVx;
    tank.vy = targetVy;

    const prevX = tank.x;
    const prevY = tank.y;
    const resolved = resolveCircleWalls(
      tank.x + tank.vx * dt,
      tank.y + tank.vy * dt,
      tank.radius,
      this.maze,
      spec.flying
    );
    tank.x = resolved.x;
    tank.y = resolved.y;

    const moved = Math.hypot(tank.x - prevX, tank.y - prevY);
    if (moved > 0.2 && !spec.flying) {
      tank.treadAccum += moved;
      if (tank.treadAccum >= 5.2) {
        tank.treadAccum = 0;
        this.stampTreadMark(tank.x, tank.y, tank.angle, tank.effects.speedTimer > 0);
      }
    }

    // Check power-up pickups
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const p = this.powerUps[i];
      if (Math.hypot(tank.x - p.x, tank.y - p.y) < tank.radius + 17) {
        this.applyPowerUp(tank, p.type);
        this.powerUps.splice(i, 1);
      }
    }

    // Passive unique mechanics per frame:
    // 1. Таран-Пили: front spinning buzzsaw slices close enemies continuously
    if (effSpec.attackMechanic === 'buzzsaw') {
      tank.sawAngle = (tank.sawAngle ?? 0) + dt * 16;
      const sawX = tank.x + Math.cos(tank.angle) * (tank.radius + 10);
      const sawY = tank.y + Math.sin(tank.angle) * (tank.radius + 10);
      if (tank.cooldown <= 0.1) {
        for (const other of this.tanks) {
          if (!other.alive || other.id === tank.id || this.isSameTeam(other, tank)) continue;
          if (Math.hypot(other.x - sawX, other.y - sawY) <= other.radius + 13) {
            if (other.spawnProtectTimer <= 0 && (other.effects.invulnTimer ?? 0) <= 0) {
              this.applyTankDamage(other, 6, tank.id, tank.teamId, sawX, sawY);
              this.spawnSparkBurst(sawX, sawY, '#F43F5E', 6);
              tank.cooldown = 0.22;
            }
          }
        }
      }
    }

    // 2. Дрон-Носій: 2 orbiting mini allied tanks auto-shoot nearest enemy!
    if (effSpec.attackMechanic === 'drone_carrier') {
      tank.droneOrbitAngle = (tank.droneOrbitAngle ?? 0) + dt * 2.5;
      tank.droneFireTimer = (tank.droneFireTimer ?? 0.35) - dt;
      if (tank.droneFireTimer <= 0 && !isFrozen) {
        let nearest: Tank | null = null;
        let bestD = 360;
        for (const other of this.tanks) {
          if (!other.alive || other.id === tank.id || this.isSameTeam(other, tank)) continue;
          const d = Math.hypot(other.x - tank.x, other.y - tank.y);
          if (d < bestD) {
            bestD = d;
            nearest = other;
          }
        }
        if (nearest) {
          tank.droneFireTimer = wantsFire ? 0.42 : 0.68;
          for (let dIdx = 0; dIdx < 2; dIdx++) {
            const orbAng = (tank.droneOrbitAngle ?? 0) + dIdx * Math.PI;
            const dx = tank.x + Math.cos(orbAng) * (tank.radius + 17);
            const dy = tank.y + Math.sin(orbAng) * (tank.radius + 17);
            const aim = Math.atan2(nearest.y - dy, nearest.x - dx);
            this.bullets.push({
              id: this.nextBulletId++,
              ownerId: tank.id,
              ownerTeamId: tank.teamId,
              x: dx,
              y: dy,
              vx: Math.cos(aim) * this.bulletSpeed * 1.2,
              vy: Math.sin(aim) * this.bulletSpeed * 1.2,
              radius: 3.4,
              damage: Math.max(4, Math.round(BASE_CLASSIC_DAMAGE * effSpec.damageMult)),
              bounces: 0,
              maxBounces: 1,
              age: 0,
              isMega: false,
              weaponKind: 'tracer',
              color: '#38BDF8',
              trail: [{ x: dx, y: dy }],
              sourceClass: tank.tankClass,
            });
          }
        }
      }
    }

    // 3. Командир: auto-spawns up to 3 allied mini-tanks hunting enemies
    if (effSpec.attackMechanic === 'mini_army') {
      tank.minionSpawnTimer = (tank.minionSpawnTimer ?? 1.8) - dt;
      const myMinions = this.alliedMinions.filter((m) => m.ownerId === tank.id);
      if (tank.minionSpawnTimer <= 0 && myMinions.length < 3) {
        tank.minionSpawnTimer = 4.2;
        const spawnX = tank.x + Math.cos(tank.angle) * (tank.radius + 14);
        const spawnY = tank.y + Math.sin(tank.angle) * (tank.radius + 14);
        const safe = resolveCircleWalls(spawnX, spawnY, 9, this.maze, false);
        this.alliedMinions.push({
          id: this.nextEntityId++,
          ownerId: tank.id,
          ownerTeamId: tank.teamId,
          x: safe.x,
          y: safe.y,
          angle: tank.turretAngle,
          hp: 16,
          maxHp: 16,
          fireTimer: 0.5,
          life: 18,
          color: tank.color,
        });
        this.spawnRingBurst(safe.x, safe.y, '#EC4899', 20);
      }
    }

    // 4. Темп: continue active 3-round burst
    if ((tank.burstRemaining ?? 0) > 0 && !isFrozen && !isStunned) {
      tank.burstTimer = (tank.burstTimer ?? 0) - dt;
      if (tank.burstTimer <= 0) {
        tank.burstRemaining = (tank.burstRemaining ?? 1) - 1;
        tank.burstTimer = 0.085;
        this.fireSingleBurstRound(tank, effSpec);
      }
    }

    // 5. Chargeable weapons (Титан charge_boulder & Світлонос charge_laser)
    if (
      (effSpec.attackMechanic === 'charge_boulder' || effSpec.attackMechanic === 'charge_laser') &&
      !isFrozen &&
      !isStunned
    ) {
      const maxCharge = effSpec.chargeTime ?? 1.2;
      if (wantsFire && tank.cooldown <= 0 && tank.ammo > 0) {
        tank.chargeHeld = Math.min(maxCharge, (tank.chargeHeld ?? 0) + dt);
        if (tank.chargeHeld >= maxCharge) {
          this.fireTankWeapon(tank, 1);
          tank.chargeHeld = 0;
        }
      } else if ((tank.chargeHeld ?? 0) > 0.14 && tank.cooldown <= 0 && tank.ammo > 0) {
        const ratio = Math.min(1, (tank.chargeHeld ?? 0) / maxCharge);
        if (effSpec.attackMechanic === 'charge_boulder' || ratio >= 0.85) {
          this.fireTankWeapon(tank, ratio);
        }
        tank.chargeHeld = 0;
      } else if (!wantsFire) {
        tank.chargeHeld = 0;
      }
      tank.wasFireHeld = wantsFire;
      return;
    }

    // Standard fire trigger (handle fresh click for Тінь-9 marker split)
    const freshFirePress = wantsFire && !tank.wasFireHeld;
    tank.wasFireHeld = wantsFire;

    if (
      effSpec.attackMechanic === 'marker_split' &&
      freshFirePress &&
      !isFrozen &&
      !isStunned
    ) {
      const markerIdx = this.bullets.findIndex((b) => b.ownerId === tank.id && b.isMarker);
      if (markerIdx >= 0) {
        const mb = this.bullets[markerIdx];
        this.bullets.splice(markerIdx, 1);
        for (const offset of [-0.14, 0.14]) {
          const ang = tank.turretAngle + offset;
          this.bullets.push({
            id: this.nextBulletId++,
            ownerId: tank.id,
            ownerTeamId: tank.teamId,
            x: mb.x,
            y: mb.y,
            vx: Math.cos(ang) * this.bulletSpeed * 1.7,
            vy: Math.sin(ang) * this.bulletSpeed * 1.7,
            radius: 4.5,
            damage: Math.round(BASE_CLASSIC_DAMAGE * effSpec.damageMult * 0.9),
            bounces: 0,
            maxBounces: 1,
            age: 0,
            isMega: false,
            weaponKind: 'slug',
            color: '#A855F7',
            trail: [{ x: mb.x, y: mb.y }],
            sourceClass: tank.tankClass,
          });
        }
        this.spawnRingBurst(mb.x, mb.y, '#A855F7', 26);
        if (this.state === 'PLAYING') soundEngine.playFire(false);
        return;
      }
    }

    // Fire shot
    if (wantsFire && tank.cooldown <= 0 && tank.ammo > 0 && !isFrozen && !isStunned) {
      this.fireTankWeapon(tank);
    }
  }

  private stampTreadMark(x: number, y: number, angle: number, energized: boolean): void {
    const pad = 16;
    const tctx = this.trailCtx;
    const perpX = -Math.sin(angle);
    const perpY = Math.cos(angle);
    const trackOffset = 10.5;

    tctx.save();
    tctx.fillStyle = energized
      ? 'rgba(245, 158, 11, 0.34)'
      : this.config.graphicsMode === 'grim'
      ? 'rgba(20, 16, 12, 0.36)'
      : 'rgba(15, 23, 42, 0.16)';

    for (const side of [-1, 1]) {
      const tx = x + perpX * trackOffset * side + pad;
      const ty = y + perpY * trackOffset * side + pad;
      tctx.save();
      tctx.translate(tx, ty);
      tctx.rotate(angle);
      tctx.fillRect(-2.1, -2.6, 4.2, 5.2);
      tctx.restore();
    }
    tctx.restore();
  }

  private stampScorchMark(x: number, y: number, radius: number): void {
    const pad = 16;
    const tctx = this.trailCtx;
    tctx.save();
    const grad = tctx.createRadialGradient(x + pad, y + pad, 2, x + pad, y + pad, radius);
    grad.addColorStop(0, 'rgba(17, 17, 17, 0.55)');
    grad.addColorStop(0.55, 'rgba(51, 65, 85, 0.28)');
    grad.addColorStop(1, 'rgba(17, 17, 17, 0)');
    tctx.fillStyle = grad;
    tctx.beginPath();
    tctx.arc(x + pad, y + pad, radius, 0, Math.PI * 2);
    tctx.fill();
    tctx.restore();
  }

  private computeLobDistance(tank: Tank, maxRange: number, minRange: number): number {
    if (tank.isPlayer && this.touch.turretActive && (this.touch.turretMagnitude ?? 0) > 0.1) {
      const mag = Math.max(0, Math.min(1, this.touch.turretMagnitude ?? 1));
      return minRange + (maxRange - minRange) * mag;
    }
    if (tank.isPlayer && this.mouseAimActive) {
      const rect = this.canvas.getBoundingClientRect();
      const worldX = (this.mouseClientX - rect.left - this.offsetX) / Math.max(0.01, this.scale);
      const worldY = (this.mouseClientY - rect.top - this.offsetY) / Math.max(0.01, this.scale);
      const dist = Math.hypot(worldX - tank.x, worldY - tank.y);
      return Math.max(minRange, Math.min(maxRange, dist));
    }
    if (!tank.isPlayer) {
      const enemy = this.tanks.find((t) => t.alive && !this.isSameTeam(t, tank));
      if (enemy) {
        return Math.max(minRange, Math.min(maxRange, Math.hypot(enemy.x - tank.x, enemy.y - tank.y)));
      }
    }
    return maxRange;
  }

  private fireSingleBurstRound(tank: Tank, spec: ReturnType<typeof getTankClass>): void {
    const ang = tank.turretAngle + (Math.random() - 0.5) * 0.06;
    const reach = this.barrelLength + 4;
    const sx = tank.x + Math.cos(ang) * reach;
    const sy = tank.y + Math.sin(ang) * reach;
    const spd = this.bulletSpeed * spec.bulletSpeedMult;
    this.bullets.push({
      id: this.nextBulletId++,
      ownerId: tank.id,
      ownerTeamId: tank.teamId,
      x: sx,
      y: sy,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      radius: 3.8,
      damage: Math.max(4, Math.round(BASE_CLASSIC_DAMAGE * spec.damageMult)),
      bounces: 0,
      maxBounces: spec.maxBounces ?? 1,
      age: 0,
      isMega: false,
      weaponKind: 'tracer',
      color: spec.accent,
      trail: [{ x: sx, y: sy }],
      sourceClass: tank.tankClass,
    });
    tank.recoil = 3.5;
    if (this.state === 'PLAYING') soundEngine.playFire(false);
  }

  private fireTankWeapon(tank: Tank, chargeRatio = 1): void {
    const baseSpec = getTankClass(tank.tankClass);
    const spec =
      tank.effects.mimicClass && (tank.effects.mimicTimer ?? 0) > 0
        ? getTankClass(tank.effects.mimicClass)
        : baseSpec;
    const mech = spec.attackMechanic;
    const isRapid = tank.effects.rapidTimer > 0;
    const isTriple = tank.effects.tripleCharges > 0;
    const isMega = tank.effects.megaCharges > 0 || spec.id === 'destroyer';

    // Дрон-Носій doesn't fire directly (orbiting drones auto-fire)
    if (mech === 'drone_carrier') {
      tank.cooldown = 0.25;
      return;
    }

    tank.ammo = Math.max(0, tank.ammo - 1);
    tank.cooldown =
      (isRapid ? this.baseShotCooldown * 0.48 : this.baseShotCooldown) * spec.classicCooldownMult;
    tank.recoil =
      spec.id === 'destroyer' || spec.id === 'juggernaut' || mech === 'charge_boulder'
        ? 8.5
        : mech === 'rapid_ballistic' || mech === 'burst3'
          ? 3.2
          : 6.2;

    const aimAng = tank.turretAngle;
    const baseDmg = Math.max(
      1,
      Math.round(BASE_CLASSIC_DAMAGE * spec.damageMult * (isMega && spec.id !== 'destroyer' ? 1.65 : 1))
    );

    // === SPECIAL NON-STANDARD MECHANICS ===

    // 1. Темп (burst3): 3 rapid rounds + short pause
    if (mech === 'burst3') {
      this.fireSingleBurstRound(tank, spec);
      tank.burstRemaining = 2;
      tank.burstTimer = 0.085;
      return;
    }

    // 2. Танк-Брикет (shockwave): compressed-air cone reflecting enemy bullets!
    if (mech === 'shockwave') {
      const coneRange = 128;
      const coneHalf = 0.92;
      this.slashArcs.push({
        x: tank.x,
        y: tank.y,
        angle: aimAng,
        arc: coneHalf * 2,
        radius: coneRange,
        life: 0.24,
        maxLife: 0.24,
        color: '#38BDF8',
        isShockwave: true,
      });
      // Reflect enemy bullets in cone (except unstoppable Juggernaut cores!)
      for (const b of this.bullets) {
        if (b.ownerId === tank.id || b.unstoppable || b.isMine) continue;
        const dx = b.x - tank.x;
        const dy = b.y - tank.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= coneRange) {
          const diff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - aimAng));
          if (diff <= coneHalf) {
            const spd = Math.hypot(b.vx, b.vy) * 1.25;
            b.vx = Math.cos(aimAng) * spd;
            b.vy = Math.sin(aimAng) * spd;
            b.ownerId = tank.id;
            b.ownerTeamId = tank.teamId;
            b.color = '#38BDF8';
            this.spawnSparkBurst(b.x, b.y, '#38BDF8', 6);
          }
        }
      }
      // Push & damage enemies in cone
      for (const t of this.tanks) {
        if (!t.alive || t.id === tank.id || this.isSameTeam(t, tank)) continue;
        const dx = t.x - tank.x;
        const dy = t.y - tank.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= coneRange + t.radius) {
          const diff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - aimAng));
          if (diff <= coneHalf) {
            const nx = dist > 1 ? dx / dist : Math.cos(aimAng);
            const ny = dist > 1 ? dy / dist : Math.sin(aimAng);
            const res = resolveCircleWalls(t.x + nx * 38, t.y + ny * 38, t.radius, this.maze, getTankClass(t.tankClass).flying);
            t.x = res.x;
            t.y = res.y;
            if (t.spawnProtectTimer <= 0 && (t.effects.invulnTimer ?? 0) <= 0) {
              this.applyTankDamage(t, baseDmg, tank.id, tank.teamId, t.x, t.y);
            }
          }
        }
      }
      if (this.state === 'PLAYING') soundEngine.playFire(true);
      return;
    }

    // 3. Гладиатор (sword_slash): wide 210° blade sweep slashing enemies & destroying enemy bullets!
    if (mech === 'sword_slash') {
      const slashRange = 84;
      const slashHalf = 1.85; // ~212 degrees
      this.slashArcs.push({
        x: tank.x,
        y: tank.y,
        angle: aimAng,
        arc: slashHalf * 2,
        radius: slashRange,
        life: 0.22,
        maxLife: 0.22,
        color: '#F43F5E',
      });
      // Destroy enemy bullets in arc (except unstoppable Juggernaut shells!)
      for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
        const b = this.bullets[bi];
        if (b.ownerId === tank.id || b.unstoppable || b.isMine) continue;
        const dx = b.x - tank.x;
        const dy = b.y - tank.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= slashRange + b.radius) {
          const diff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - aimAng));
          if (diff <= slashHalf) {
            this.spawnSparkBurst(b.x, b.y, '#F43F5E', 5);
            this.bullets.splice(bi, 1);
          }
        }
      }
      for (const t of this.tanks) {
        if (!t.alive || t.id === tank.id || this.isSameTeam(t, tank)) continue;
        const dx = t.x - tank.x;
        const dy = t.y - tank.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= slashRange + t.radius) {
          const diff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - aimAng));
          if (diff <= slashHalf) {
            if (t.spawnProtectTimer <= 0 && (t.effects.invulnTimer ?? 0) <= 0) {
              this.applyTankDamage(t, baseDmg, tank.id, tank.teamId, t.x, t.y);
            }
          }
        }
      }
      if (this.state === 'PLAYING') soundEngine.playFire(true);
      return;
    }

    // 4. Око (orbital_marker): places red target reticle -> orbital strike drops in 1.0s
    if (mech === 'orbital_marker') {
      const dist = this.computeLobDistance(tank, 440, 50);
      const tx = Math.max(24, Math.min(this.maze.width - 24, tank.x + Math.cos(aimAng) * dist));
      const ty = Math.max(24, Math.min(this.maze.height - 24, tank.y + Math.sin(aimAng) * dist));
      this.orbitalStrikes.push({
        x: tx,
        y: ty,
        radius: spec.splashRadius ?? 76,
        timer: 1.0,
        maxTimer: 1.0,
        damage: baseDmg,
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        color: '#EF4444',
      });
      if (this.state === 'PLAYING') soundEngine.playFire(false);
      return;
    }

    // 5. Турельщик (turret_builder): deploys up to 2 stationary auto-turrets
    if (mech === 'turret_builder') {
      const mine = this.deployedTurrets.filter((t) => t.ownerId === tank.id);
      if (mine.length >= 2) {
        const oldest = mine[0];
        const idx = this.deployedTurrets.indexOf(oldest);
        if (idx >= 0) this.deployedTurrets.splice(idx, 1);
      }
      const tx = tank.x + Math.cos(aimAng) * (tank.radius + 16);
      const ty = tank.y + Math.sin(aimAng) * (tank.radius + 16);
      const safe = resolveCircleWalls(tx, ty, 11, this.maze, false);
      this.deployedTurrets.push({
        id: this.nextEntityId++,
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        x: safe.x,
        y: safe.y,
        angle: aimAng,
        hp: 22,
        maxHp: 22,
        fireTimer: 0.45,
        life: 24,
        color: tank.color,
      });
      this.spawnRingBurst(safe.x, safe.y, '#EAB308', 22);
      if (this.state === 'PLAYING') soundEngine.playFire(false);
      return;
    }

    // 6. Санітар (medic_vampire): heals ally beam in Teams, drains HP (lifesteal) in Solo/Duel
    if (mech === 'medic_vampire') {
      const range = 290;
      const startX = tank.x + Math.cos(aimAng) * (this.barrelLength + 2);
      const startY = tank.y + Math.sin(aimAng) * (this.barrelLength + 2);
      const hitWall = raycastWalls(startX, startY, Math.cos(aimAng) * range, Math.sin(aimAng) * range, this.maze.walls, 2);
      const endX = hitWall ? hitWall.x : startX + Math.cos(aimAng) * range;
      const endY = hitWall ? hitWall.y : startY + Math.sin(aimAng) * range;
      let healedAlly = false;
      for (const t of this.tanks) {
        if (!t.alive || t.id === tank.id) continue;
        const dSq = pointToSegmentDistSq(t.x, t.y, startX, startY, endX, endY);
        if (dSq <= (t.radius + 9) * (t.radius + 9)) {
          if (this.config.mode === 'teams' && t.teamId === tank.teamId) {
            const heal = Math.min(t.maxHp - t.hp, 8);
            if (heal > 0) {
              t.hp += heal;
              healedAlly = true;
              this.spawnRingBurst(t.x, t.y, '#10B981', 24);
              this.floatingTexts.push({
                x: t.x,
                y: t.y - 20,
                vy: -28,
                text: `+${heal} HP`,
                color: '#10B981',
                life: 0.75,
                maxLife: 0.75,
                scale: 0.95,
              });
            }
          } else if (t.spawnProtectTimer <= 0 && (t.effects.invulnTimer ?? 0) <= 0) {
            this.applyTankDamage(t, baseDmg, tank.id, tank.teamId, t.x, t.y);
            const steal = Math.max(2, Math.round(baseDmg * 0.5));
            tank.hp = Math.min(tank.maxHp, tank.hp + steal);
            this.spawnRingBurst(tank.x, tank.y, '#14B8A6', 18);
          }
          break;
        }
      }
      this.laserBeams.push({
        x1: startX,
        y1: startY,
        x2: endX,
        y2: endY,
        color: healedAlly ? '#10B981' : '#14B8A6',
        life: 0.2,
        maxLife: 0.2,
        width: 6,
      });
      if (this.state === 'PLAYING') soundEngine.playFire(false);
      return;
    }

    const baseAngles = isTriple ? [aimAng - 0.17, aimAng, aimAng + 0.17] : [aimAng];
    const pelletCount = spec.pelletCount ?? 1;
    const spread = spec.pelletSpread ?? 0;
    const angles: number[] = [];
    for (const ba of baseAngles) {
      if (pelletCount > 1) {
        for (let p = 0; p < pelletCount; p++) {
          const frac = pelletCount === 1 ? 0 : p / (pelletCount - 1) - 0.5;
          angles.push(ba + frac * spread + (Math.random() - 0.5) * 0.04);
        }
      } else if (spread > 0) {
        angles.push(ba + (Math.random() - 0.5) * spread);
      } else {
        angles.push(ba);
      }
    }
    if (isTriple) tank.effects.tripleCharges--;
    if (tank.effects.megaCharges > 0) tank.effects.megaCharges--;

    // 7. Світлонос (charge_laser): ONLY laser tank — thick full-map Brimstone beam!
    if (spec.laserBeam || mech === 'charge_laser') {
      const beamBounces = Math.max(0, spec.maxBounces ?? 0);
      const beamDmg = Math.round(baseDmg * (0.7 + chargeRatio * 0.6));
      for (const ang of angles) {
        this.fireLaserBeam(tank, ang, beamDmg, beamBounces, '#10B981', 13);
      }
      if (this.state === 'PLAYING') {
        soundEngine.playFire(true);
      }
      return;
    }

    const weaponKind: WeaponBulletKind =
      mech === 'boomerang'
        ? 'boomerang'
        : mech === 'harpoon'
          ? 'harpoon'
          : mech === 'buzzsaw'
            ? 'sawdisc'
            : mech === 'gravity_orb'
              ? 'gravity'
              : mech === 'acid_flask'
                ? 'acid'
                : mech === 'marker_split'
                  ? 'marker'
                  : mech === 'charge_boulder' || mech === 'unstoppable_shell'
                    ? 'boulder'
                    : spec.homing
                      ? 'rocket'
                      : spec.mineLayer
                        ? 'mine'
                        : spec.lobbing
                          ? 'mortar'
                          : spec.incendiary
                            ? 'flame'
                            : spec.cryo
                              ? 'frost'
                              : mech === 'pierce_td' || mech === 'phase_dash'
                                ? 'slug'
                                : mech === 'shotgun6'
                                  ? 'pellet'
                                  : mech === 'rapid_ballistic'
                                    ? 'tracer'
                                    : 'shell';

    const bRadius = Math.max(
      3.1,
      (isMega ? 7.0 : spec.incendiary ? 6.4 : spec.homing ? 5.2 : 4.5) + spec.bulletSizeBonus * 0.45
    );
    let bSpeed =
      (isMega ? this.bulletSpeed * 1.15 : this.bulletSpeed) * spec.bulletSpeedMult;
    let lobDuration: number | undefined;
    if (spec.lobbing) {
      const maxR = spec.lobRange ?? 360;
      const minR = spec.lobMinRange ?? 65;
      const targetDist = this.computeLobDistance(tank, maxR, minR);
      lobDuration = Math.max(0.32, Math.min(1.08, targetDist / Math.max(180, bSpeed)));
      bSpeed = targetDist / lobDuration;
    }
    const offsets = spec.dualBarrel ? [-5.5, 5.5] : [0];
    const wallsToCheck = spec.lobbing ? this.highWalls : this.maze.walls;
    const bulletColor = spec.cryo
      ? '#06B6D4'
      : spec.incendiary
        ? '#F97316'
        : spec.homing
          ? '#F43F5E'
          : spec.mineLayer
            ? '#CA8A04'
            : spec.id === 'sniper'
              ? '#7C3AED'
              : spec.id === 'mortar'
                ? '#EA580C'
                : spec.id === 'shotgun'
                  ? '#65A30D'
                  : spec.id === 'gatling'
                    ? '#0D9488'
                    : isMega
                      ? '#111111'
                      : tank.color;

    for (const ang of angles) {
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const perpX = -sinA;
      const perpY = cosA;

      for (const lat of offsets) {
        const reach =
          spec.incendiary
            ? this.barrelLength - 2
            : (spec.id === 'sniper' ? this.barrelLength + 8 : this.barrelLength) + bRadius + 1;
        const originX = tank.x + perpX * lat;
        const originY = tank.y + perpY * lat;
        let sx = originX + cosA * reach;
        let sy = originY + sinA * reach;
        let vx = cosA * bSpeed * (spec.incendiary ? 0.88 + Math.random() * 0.28 : 1);
        let vy = sinA * bSpeed * (spec.incendiary ? 0.88 + Math.random() * 0.28 : 1);
        let bounces = 0;

        const wallCheck = raycastWalls(originX, originY, cosA * reach, sinA * reach, wallsToCheck, bRadius);
        if (wallCheck) {
          sx = wallCheck.x + wallCheck.nx * 0.8;
          sy = wallCheck.y + wallCheck.ny * 0.8;
          if (spec.mineLayer) {
            // Miner firing close to a high wall drops & arms a mine cleanly instead of blowing up on the muzzle
            const safePos = resolveCircleWalls(
              wallCheck.x + wallCheck.nx * 8,
              wallCheck.y + wallCheck.ny * 8,
              bRadius + 3,
              this.maze,
              false
            );
            this.bullets.push({
              id: this.nextBulletId++,
              ownerId: tank.id,
              ownerTeamId: tank.teamId,
              x: safePos.x,
              y: safePos.y,
              vx: 0,
              vy: 0,
              radius: bRadius,
              damage: baseDmg,
              bounces: 0,
              maxBounces: 0,
              age: 0,
              maxLife: Math.max(9.5, spec.bulletLife ?? 9.5),
              isMega: false,
              lobbing: false,
              lobZ: 0,
              splashRadius: spec.splashRadius ?? 70,
              isMine: true,
              mineArmed: true,
              mineArmAge: 0,
              weaponKind: 'mine',
              color: bulletColor,
              trail: [],
            });
            this.spawnRingBurst(safePos.x, safePos.y, '#CA8A04', 20);
            continue;
          }
          if (spec.lobbing || spec.homing) {
            this.triggerMegaBlast(
              {
                id: this.nextBulletId++,
                ownerId: tank.id,
                ownerTeamId: tank.teamId,
                x: sx,
                y: sy,
                vx: 0,
                vy: 0,
                radius: bRadius,
                damage: baseDmg,
                bounces: 0,
                maxBounces: 0,
                age: 0,
                isMega: true,
                splashRadius: spec.splashRadius ?? 62,
                color: bulletColor,
                trail: [],
              },
              wallCheck.x,
              wallCheck.y
            );
            continue;
          }
          if (!spec.incendiary) {
            const dot = vx * wallCheck.nx + vy * wallCheck.ny;
            if (dot < 0) {
              vx -= 2 * dot * wallCheck.nx;
              vy -= 2 * dot * wallCheck.ny;
              bounces = 1;
              this.spawnSparkBurst(wallCheck.x, wallCheck.y, tank.color, 4);
              if (this.state === 'PLAYING') soundEngine.playRicochet(1);
            }
          }
        }

        const boulderScale = mech === 'charge_boulder' ? 0.65 + chargeRatio * 1.15 : 1;
        this.bullets.push({
          id: this.nextBulletId++,
          ownerId: tank.id,
          ownerTeamId: tank.teamId,
          x: sx,
          y: sy,
          vx,
          vy,
          radius: bRadius * boulderScale,
          damage: Math.max(1, Math.round(baseDmg * (mech === 'charge_boulder' ? 0.65 + chargeRatio * 1.15 : 1))),
          bounces,
          maxBounces:
            spec.lobbing || spec.homing || mech === 'boomerang' || mech === 'gravity_orb'
              ? 0
              : (spec.maxBounces ?? this.bulletMaxBounces),
          age: 0,
          maxLife:
            spec.mineLayer
              ? Math.max(10, spec.bulletLife ?? 10)
              : mech === 'boomerang'
                ? 2.2
                : mech === 'marker_split'
                  ? 3.8
                  : spec.bulletLife,
          isMega:
            tank.effects.megaCharges > 0 ||
            spec.id === 'mortar' ||
            mech === 'charge_boulder' ||
            mech === 'unstoppable_shell' ||
            isMega,
          pierce: spec.pierce || mech === 'boomerang' || mech === 'gravity_orb' || mech === 'buzzsaw',
          pierceLeft: mech === 'pierce_td' ? 2 : undefined,
          lobbing: spec.lobbing,
          lobZ: 0,
          lobDuration,
          splashRadius: spec.splashRadius ?? (spec.homing ? 52 : 68),
          cryo: spec.cryo,
          incendiary: spec.incendiary,
          burnDamage: spec.burnDamage ?? 3,
          isMine: Boolean(spec.mineLayer),
          mineArmed: false,
          mineArmAge: 0,
          homing: spec.homing,
          isRocket: spec.homing,
          weaponKind,
          color: bulletColor,
          trail: [{ x: sx, y: sy }],
          accelOnBounce: mech === 'accel_ricochet',
          unstoppable: Boolean(spec.unstoppableShell),
          isCluster: mech === 'cluster_mortar',
          clusterSplitDone: false,
          isAcidFlask: mech === 'acid_flask',
          isBoomerang: mech === 'boomerang',
          boomerangReturn: false,
          boomerangHitIds: [],
          isHarpoon: mech === 'harpoon',
          isMarker: mech === 'marker_split',
          isGravityOrb: mech === 'gravity_orb',
          isSawDisc: mech === 'buzzsaw',
          falloffStart: mech === 'shotgun6' ? 105 : undefined,
          originX: sx,
          originY: sy,
          cloakAge: 0,
          breaksWalls: mech === 'charge_boulder',
          sourceClass: tank.tankClass,
        });

        // Preview-synced muzzle VFX
        if (spec.incendiary) {
          // Billowing continuous golden-orange-red flame plumes right out of the barrel
          for (let f = 0; f < 2; f++) {
            const spreadA = ang + (Math.random() - 0.5) * 0.26;
            const fSpd = bSpeed * (0.65 + Math.random() * 0.45);
            this.particles.push({
              x: sx + cosA * (f * 6),
              y: sy + sinA * (f * 6),
              vx: Math.cos(spreadA) * fSpd,
              vy: Math.sin(spreadA) * fSpd,
              size: 7 + Math.random() * 5,
              color: '#F97316',
              life: 0.3 + Math.random() * 0.16,
              maxLife: 0.46,
              shape: 'flame',
              angle: 0,
              vAngle: 0,
              drag: 0.94,
            });
          }
        } else {
          // Crisp radial muzzle flash (matches TankPreviewCard)
          this.particles.push({
            x: sx,
            y: sy,
            vx: cosA * 18,
            vy: sinA * 18,
            size: isMega ? 15 : spec.id === 'shotgun' ? 14 : spec.id === 'gatling' ? 10.5 : 11,
            color: spec.cryo
              ? '#67E8F9'
              : spec.id === 'sniper'
                ? '#A78BFA'
                : isMega
                  ? '#F97316'
                  : '#FEF08A',
            life: spec.id === 'gatling' ? 0.08 : 0.11,
            maxLife: spec.id === 'gatling' ? 0.08 : 0.11,
            shape: 'flash',
            angle: ang,
            vAngle: 0,
            drag: 0.85,
          });
        }
      }
    }

    if (this.state === 'PLAYING') {
      soundEngine.playFire(isMega);
    }
  }

  private fireLaserBeam(
    tank: Tank,
    angle: number,
    dmg: number,
    maxBounces: number,
    color: string,
    beamWidth = 7
  ): void {
    const startX = tank.x + Math.cos(angle) * (this.barrelLength + 4);
    const startY = tank.y + Math.sin(angle) * (this.barrelLength + 4);
    const hitSet = new Set<string>();
    let curX = startX;
    let curY = startY;
    let dirX = Math.cos(angle);
    let dirY = Math.sin(angle);
    const maxSegLen = 960;

    for (let bounce = 0; bounce <= maxBounces; bounce++) {
      const hit = raycastWalls(curX, curY, dirX * maxSegLen, dirY * maxSegLen, this.maze.walls, 2.5);
      const endX = hit ? hit.x : curX + dirX * maxSegLen;
      const endY = hit ? hit.y : curY + dirY * maxSegLen;

      this.laserBeams.push({
        x1: curX,
        y1: curY,
        x2: endX,
        y2: endY,
        color,
        life: 0.3,
        maxLife: 0.3,
        width: beamWidth,
      });

      // Pierce all tanks intersected by this laser segment
      for (const t of this.tanks) {
        if (!t.alive || hitSet.has(t.id)) continue;
        if (t.id === tank.id && bounce === 0) continue;
        const dSq = pointToSegmentDistSq(t.x, t.y, curX, curY, endX, endY);
        const r = t.radius + 5;
        if (dSq <= r * r) {
          hitSet.add(t.id);
          if (t.spawnProtectTimer > 0) {
            this.spawnSparkBurst(t.x, t.y, '#94A3B8', 6);
          } else if (t.effects.shield) {
            t.effects.shield = false;
            this.spawnRingBurst(t.x, t.y, '#2563EB', 28);
          } else {
            this.applyTankDamage(t, dmg, tank.id, tank.teamId, t.x, t.y);
            this.spawnSparkBurst(t.x, t.y, color, 9);
          }
        }
      }

      if (!hit) break;
      this.spawnSparkBurst(hit.x, hit.y, color, 6);
      const dot = dirX * hit.nx + dirY * hit.ny;
      dirX -= 2 * dot * hit.nx;
      dirY -= 2 * dot * hit.ny;
      curX = hit.x + hit.nx * 1.2;
      curY = hit.y + hit.ny * 1.2;
    }
  }

  private applyPowerUp(tank: Tank, type: PowerUpType): void {
    const meta = POWERUP_META[type];
    switch (type) {
      case 'shield':
        tank.effects.shield = true;
        break;
      case 'speed':
        tank.effects.speedTimer = meta.duration ?? 7.5;
        break;
      case 'triple':
        tank.effects.tripleCharges += meta.charges ?? 3;
        break;
      case 'rapid':
        tank.effects.rapidTimer = meta.duration ?? 8.5;
        tank.ammo = Math.max(tank.ammo, 6);
        break;
      case 'laser':
        tank.effects.laserTimer = meta.duration ?? 11;
        break;
      case 'mega':
        tank.effects.megaCharges += meta.charges ?? 2;
        break;
    }

    this.spawnRingBurst(tank.x, tank.y, meta.color, 24);
    if (this.state === 'PLAYING') {
      if (tank.isPlayer) soundEngine.playPickup();
      this.floatingTexts.push({
        x: tank.x,
        y: tank.y - 26,
        vy: -36,
        text: meta.label,
        color: meta.color,
        life: 1.05,
        maxLife: 1.05,
        scale: tank.isPlayer ? 1.05 : 0.85,
      });
    }
  }

  private spawnPowerUp(): void {
    const candidates: Array<{ c: number; r: number }> = [];
    for (let r = 0; r < this.maze.rows; r++) {
      for (let c = 0; c < this.maze.cols; c++) {
        const pt = this.cellCenter(c, r);
        const occupied = this.powerUps.some((p) => p.col === c && p.row === r);
        if (occupied) continue;
        const nearTank = this.tanks.some((t) => t.alive && Math.hypot(t.x - pt.x, t.y - pt.y) < 75);
        if (nearTank) continue;
        const insideWall = this.maze.walls.some(
          (w) => pt.x >= w.x - 18 && pt.x <= w.x + w.w + 18 && pt.y >= w.y - 18 && pt.y <= w.y + w.h + 18
        );
        if (insideWall) continue;
        candidates.push({ c, r });
      }
    }
    if (candidates.length === 0) return;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    const type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    const pt = this.cellCenter(picked.c, picked.r);

    this.powerUps.push({
      id: this.nextPowerUpId++,
      type,
      x: pt.x,
      y: pt.y,
      col: picked.c,
      row: picked.r,
      age: 0,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private updateBullets(dt: number): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.age += dt;
      let remT = dt;
      let destroyed = false;

      // Armed stationary proximity mines (Сапер: cloaks invisible to enemies after 1.5s)
      if (b.isMine && b.mineArmed) {
        b.mineArmAge = (b.mineArmAge ?? 0) + dt;
        b.cloakAge = (b.cloakAge ?? 0) + dt;
        const armedLife = b.maxLife ?? 10;
        if (b.mineArmAge >= armedLife) {
          this.triggerMegaBlast(b, b.x, b.y);
          this.pierceHits.delete(b.id);
          this.bullets.splice(i, 1);
          continue;
        }
        let triggered = false;
        for (const t of this.tanks) {
          if (!t.alive || (t.id === b.ownerId && b.mineArmAge < 1.6)) continue;
          if (this.config.mode === 'teams' && t.teamId === b.ownerTeamId && t.id !== b.ownerId) continue;
          if (Math.hypot(t.x - b.x, t.y - b.y) <= t.radius + 21) {
            triggered = true;
            break;
          }
        }
        if (triggered) {
          this.triggerMegaBlast(b, b.x, b.y);
          this.pierceHits.delete(b.id);
          this.bullets.splice(i, 1);
        }
        continue;
      }

      // Max lifetime for short-range weapons (shotgun, flamer, rockets, gravity orb, boomerang)
      if (!b.isMine && b.maxLife && b.age >= b.maxLife) {
        if (b.isRocket || b.isGravityOrb) {
          this.triggerMegaBlast(b, b.x, b.y);
        } else {
          this.spawnSparkBurst(b.x, b.y, b.color, b.incendiary ? 2 : 3);
        }
        this.pierceHits.delete(b.id);
        this.bullets.splice(i, 1);
        continue;
      }

      // Бумеранг: decelerates, briefly hovers, then curves back toward owner (damages both ways!)
      if (b.isBoomerang) {
        const owner = this.tanks.find((t) => t.id === b.ownerId && t.alive);
        if (!b.boomerangReturn) {
          const drag = Math.pow(0.955, dt * 60);
          b.vx *= drag;
          b.vy *= drag;
          if (b.age >= 0.58) {
            b.boomerangReturn = true;
            this.pierceHits.delete(b.id); // Can hit targets again on return trip!
          }
        } else if (owner) {
          const dx = owner.x - b.x;
          const dy = owner.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < owner.radius + 10) {
            this.pierceHits.delete(b.id);
            this.bullets.splice(i, 1);
            continue;
          }
          const wantSpd = this.bulletSpeed * 1.2;
          b.vx += ((dx / dist) * wantSpd - b.vx) * Math.min(1, dt * 7.5);
          b.vy += ((dy / dist) * wantSpd - b.vy) * Math.min(1, dt * 7.5);
        }
      }

      // Гравитон (gravity_orb): pulls enemies AND enemy bullets inward!
      if (b.isGravityOrb) {
        const pullRadius = 148;
        for (const t of this.tanks) {
          if (!t.alive || t.id === b.ownerId) continue;
          if (this.config.mode === 'teams' && t.teamId === b.ownerTeamId) continue;
          const dx = b.x - t.x;
          const dy = b.y - t.y;
          const d = Math.hypot(dx, dy);
          if (d > 6 && d < pullRadius) {
            const pull = (1 - d / pullRadius) * 145 * dt;
            const res = resolveCircleWalls(
              t.x + (dx / d) * pull,
              t.y + (dy / d) * pull,
              t.radius,
              this.maze,
              getTankClass(t.tankClass).flying
            );
            t.x = res.x;
            t.y = res.y;
          }
        }
        for (const otherB of this.bullets) {
          if (otherB.id === b.id || otherB.ownerId === b.ownerId || otherB.unstoppable || otherB.isMine) continue;
          const dx = b.x - otherB.x;
          const dy = b.y - otherB.y;
          const d = Math.hypot(dx, dy);
          if (d > 6 && d < pullRadius) {
            otherB.vx += (dx / d) * 320 * dt;
            otherB.vy += (dy / d) * 320 * dt;
          }
        }
      }

      // Homing missile smooth steering & billowing smoke trail
      if (b.homing) {
        let nearest: Tank | null = null;
        let bestDist = 420;
        for (const t of this.tanks) {
          if (!t.alive || t.id === b.ownerId) continue;
          if (this.config.mode === 'teams' && t.teamId === b.ownerTeamId) continue;
          const d = Math.hypot(t.x - b.x, t.y - b.y);
          if (d < bestDist) {
            bestDist = d;
            nearest = t;
          }
        }
        if (nearest) {
          const curAng = Math.atan2(b.vy, b.vx);
          const wantAng = Math.atan2(nearest.y - b.y, nearest.x - b.x);
          const spd = Math.hypot(b.vx, b.vy);
          const newAng = turnTowardAngle(curAng, wantAng, 3.9 * dt);
          b.vx = Math.cos(newAng) * spd;
          b.vy = Math.sin(newAng) * spd;
        }
        if (Math.random() < dt * 42) {
          this.particles.push({
            x: b.x,
            y: b.y,
            vx: (Math.random() - 0.5) * 14,
            vy: (Math.random() - 0.5) * 14,
            size: 3.4 + Math.random() * 2.8,
            color: Math.random() < 0.78 ? '#94A3B8' : '#F97316',
            life: 0.38,
            maxLife: 0.38,
            shape: 'smoke',
            angle: 0,
            vAngle: 0,
            drag: 0.92,
          });
        }
      }

      // Flame drag & expanding billowing flame plumes (matches TankPreviewCard)
      if (b.incendiary) {
        const drag = Math.pow(0.955, dt * 60);
        b.vx *= drag;
        b.vy *= drag;
        if (Math.random() < dt * 30) {
          this.particles.push({
            x: b.x + (Math.random() - 0.5) * 5,
            y: b.y + (Math.random() - 0.5) * 5,
            vx: b.vx * 0.2 + (Math.random() - 0.5) * 20,
            vy: b.vy * 0.2 + (Math.random() - 0.5) * 20,
            size: 5.5 + Math.random() * 5.5,
            color: '#F97316',
            life: 0.24,
            maxLife: 0.24,
            shape: 'flame',
            angle: 0,
            vAngle: 0,
            drag: 0.92,
          });
        }
      }

      // Lobbing mortar/mine/cluster/acid shell arc over regular walls (blocked ONLY by high walls!)
      if (b.lobbing && b.lobDuration) {
        const t = Math.min(1, b.age / b.lobDuration);
        b.lobZ = Math.sin(t * Math.PI) * 42;

        // Касета (cluster_mortar): splits at apex (t >= 0.5) into 5 mini bombs in a circle!
        if (b.isCluster && !b.clusterSplitDone && t >= 0.5) {
          b.clusterSplitDone = true;
          const remDur = Math.max(0.24, b.lobDuration - b.age);
          for (let k = 0; k < 5; k++) {
            const ang = (Math.PI * 2 * k) / 5;
            const spreadSpd = 120;
            this.bullets.push({
              id: this.nextBulletId++,
              ownerId: b.ownerId,
              ownerTeamId: b.ownerTeamId,
              x: b.x,
              y: b.y,
              vx: b.vx * 0.45 + Math.cos(ang) * spreadSpd,
              vy: b.vy * 0.45 + Math.sin(ang) * spreadSpd,
              radius: 4.0,
              damage: Math.max(4, Math.round(b.damage * 0.85)),
              bounces: 0,
              maxBounces: 0,
              age: 0,
              isMega: true,
              lobbing: true,
              lobZ: b.lobZ,
              lobDuration: remDur,
              splashRadius: 42,
              weaponKind: 'mortar',
              color: '#F97316',
              trail: [],
              sourceClass: b.sourceClass,
            });
          }
          this.spawnSparkBurst(b.x, b.y - b.lobZ, '#F97316', 10);
          this.pierceHits.delete(b.id);
          this.bullets.splice(i, 1);
          continue;
        }

        if (!b.isMine && Math.random() < dt * 22) {
          this.particles.push({
            x: b.x,
            y: b.y - b.lobZ,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.5) * 10,
            size: 2.6 + Math.random() * 2,
            color: b.isAcidFlask ? '#84CC16' : '#CBD5E1',
            life: 0.26,
            maxLife: 0.26,
            shape: 'smoke',
            angle: 0,
            vAngle: 0,
            drag: 0.92,
          });
        }
        if (b.age >= b.lobDuration) {
          if (b.isMine) {
            const safePos = resolveCircleWalls(b.x, b.y, b.radius + 3, this.maze, false);
            b.x = safePos.x;
            b.y = safePos.y;
            b.lobbing = false;
            b.lobZ = 0;
            b.vx = 0;
            b.vy = 0;
            b.mineArmed = true;
            b.mineArmAge = 0;
            b.cloakAge = 0;
            b.age = 0;
            this.spawnRingBurst(b.x, b.y, '#CA8A04', 20);
          } else if (b.isAcidFlask) {
            this.acidPuddles.push({
              x: b.x,
              y: b.y,
              radius: b.splashRadius ?? 60,
              life: 4.8,
              maxLife: 4.8,
              ownerId: b.ownerId,
              ownerTeamId: b.ownerTeamId,
              tickTimer: 0.1,
            });
            this.spawnRingBurst(b.x, b.y, '#84CC16', 44);
            this.pierceHits.delete(b.id);
            this.bullets.splice(i, 1);
          } else {
            this.triggerMegaBlast(b, b.x, b.y);
            this.pierceHits.delete(b.id);
            this.bullets.splice(i, 1);
          }
          continue;
        }
      }

      // Lobbing shells fly freely over regular interior walls, stopped ONLY by high walls & outer borders
      const wallsToCheck = b.lobbing ? this.highWalls : this.maze.walls;

      // Swept sub-stepping for exact wall ricochets without tunneling
      for (let step = 0; step < 4 && remT > 1e-6 && !destroyed; step++) {
        const dx = b.vx * remT;
        const dy = b.vy * remT;
        const hit = raycastWalls(b.x, b.y, dx, dy, wallsToCheck, b.radius);

        if (!hit) {
          const nextX = b.x + dx;
          const nextY = b.y + dy;
          if (!b.lobbing && this.checkBulletTankHit(b, b.x, b.y, nextX, nextY)) {
            destroyed = true;
            break;
          }
          b.x = nextX;
          b.y = nextY;
          remT = 0;
        } else {
          if (!b.lobbing && this.checkBulletTankHit(b, b.x, b.y, hit.x, hit.y)) {
            destroyed = true;
            break;
          }

          b.x = hit.x + hit.nx * 0.6;
          b.y = hit.y + hit.ny * 0.6;
          remT *= Math.max(0, 1 - hit.t);

          // Lobbed mine hitting a high wall drops & arms cleanly instead of exploding immediately
          if (b.isMine && b.lobbing) {
            const safePos = resolveCircleWalls(
              hit.x + hit.nx * 8,
              hit.y + hit.ny * 8,
              b.radius + 3,
              this.maze,
              false
            );
            b.x = safePos.x;
            b.y = safePos.y;
            b.lobbing = false;
            b.lobZ = 0;
            b.vx = 0;
            b.vy = 0;
            b.mineArmed = true;
            b.mineArmAge = 0;
            b.age = 0;
            this.spawnRingBurst(b.x, b.y, '#CA8A04', 20);
            remT = 0;
            break;
          }

          // Lobbing mortar or rocket explodes immediately at the wall edge!
          if (b.lobbing || b.isRocket || b.bounces >= b.maxBounces) {
            if (b.cryo) {
              this.spawnRingBurst(hit.x, hit.y, '#22D3EE', 22);
            }
            this.spawnSparkBurst(hit.x, hit.y, this.config.graphicsMode === 'grim' ? '#F8FAFC' : '#111111', 7);
            if (b.isMega || b.lobbing || b.isRocket) {
              this.triggerMegaBlast(b, hit.x, hit.y);
            }
            if (this.state === 'PLAYING') {
              soundEngine.playBulletPop();
            }
            destroyed = true;
            break;
          }

          b.bounces += 1;
          const dot = b.vx * hit.nx + b.vy * hit.ny;
          const bounceBoost = b.accelOnBounce ? 1.28 : 1;
          b.vx = (b.vx - 2 * dot * hit.nx) * bounceBoost;
          b.vy = (b.vy - 2 * dot * hit.ny) * bounceBoost;
          if (b.accelOnBounce) {
            b.damage = Math.round(b.damage * 1.12);
          }

          if (b.cryo) {
            this.spawnRingBurst(hit.x, hit.y, '#22D3EE', 16);
          }
          this.spawnSparkBurst(hit.x, hit.y, b.color, 5);
          if (this.state === 'PLAYING') {
            soundEngine.playRicochet(b.bounces);
          }
        }
      }

      if (destroyed) {
        this.pierceHits.delete(b.id);
        this.bullets.splice(i, 1);
        continue;
      }

      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > (b.isMega || b.isRocket ? 11 : 7)) {
        b.trail.shift();
      }
    }
  }

  private checkBulletTankHit(
    b: Bullet,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): boolean {
    const hitSet = this.pierceHits.get(b.id);
    for (const tank of this.tanks) {
      if (!tank.alive) continue;
      if (hitSet && hitSet.has(tank.id)) continue;
      if (tank.id === b.ownerId && b.bounces === 0 && b.age < 0.16) continue;
      const hitRadius = tank.radius + b.radius - 1;
      const dSq = pointToSegmentDistSq(tank.x, tank.y, x1, y1, x2, y2);
      if (dSq <= hitRadius * hitRadius) {
        if (tank.spawnProtectTimer > 0 || (tank.effects.invulnTimer ?? 0) > 0) {
          this.spawnSparkBurst(x2, y2, '#94A3B8', 6);
          return true;
        }
        if (tank.effects.shield) {
          tank.effects.shield = false;
          this.spawnRingBurst(tank.x, tank.y, '#2563EB', 30);
          this.spawnSparkBurst(x2, y2, '#3B82F6', 12);
          if (this.state === 'PLAYING') {
            soundEngine.playShieldBlock();
            this.floatingTexts.push({
              x: tank.x,
              y: tank.y - 24,
              vy: -32,
              text: 'ЩИТ!',
              color: '#2563EB',
              life: 0.9,
              maxLife: 0.9,
              scale: 1,
            });
          }
          return true;
        }

        // Мімик (mimic): copies attacker's attack type for 5 seconds on hit!
        const victimSpec = getTankClass(tank.tankClass);
        if (
          victimSpec.attackMechanic === 'mimic' &&
          b.sourceClass &&
          b.sourceClass !== tank.tankClass &&
          b.ownerId !== tank.id
        ) {
          tank.effects.mimicClass = b.sourceClass;
          tank.effects.mimicTimer = 5.0;
          const copied = getTankClass(b.sourceClass);
          this.spawnRingBurst(tank.x, tank.y, '#10B981', 30);
          this.floatingTexts.push({
            x: tank.x,
            y: tank.y - 26,
            vy: -30,
            text: `МІМІК: ${copied.short}!`,
            color: '#10B981',
            life: 1.15,
            maxLife: 1.15,
            scale: 1,
          });
        }

        // Айсберг (cryo_freeze): slows, and 3rd hit freezes enemy solid into pushable ice block!
        if (b.cryo) {
          tank.effects.slowTimer = 2.6;
          tank.effects.freezeHits = (tank.effects.freezeHits ?? 0) + 1;
          this.spawnRingBurst(tank.x, tank.y, '#06B6D4', 24);
          if (tank.effects.freezeHits >= 3) {
            tank.effects.freezeHits = 0;
            tank.effects.frozenTimer = 2.2;
            this.floatingTexts.push({
              x: tank.x,
              y: tank.y - 26,
              vy: -26,
              text: 'КРИГА!',
              color: '#22D3EE',
              life: 1.0,
              maxLife: 1.0,
              scale: 1.05,
            });
          }
        }

        // Арбалетник (harpoon): pulls enemy closer & stuns 0.4s!
        if (b.isHarpoon) {
          const shooter = this.tanks.find((t) => t.id === b.ownerId && t.alive);
          tank.effects.stunTimer = 0.4;
          if (shooter) {
            const dx = shooter.x - tank.x;
            const dy = shooter.y - tank.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 36) {
              const pull = Math.min(95, dist - 34);
              const res = resolveCircleWalls(
                tank.x + (dx / dist) * pull,
                tank.y + (dy / dist) * pull,
                tank.radius,
                this.maze,
                victimSpec.flying
              );
              tank.x = res.x;
              tank.y = res.y;
            }
          }
        }

        if (b.incendiary) {
          tank.effects.burnTimer = 2.2;
          tank.effects.burnOwnerId = b.ownerId;
          tank.effects.burnOwnerTeamId = b.ownerTeamId;
          tank.effects.burnDamage = b.burnDamage ?? 3;
        }

        // Distance falloff for Рубака (shotgun6)
        let dmgToApply = b.damage;
        if (b.falloffStart && b.originX !== undefined && b.originY !== undefined) {
          const travel = Math.hypot(x2 - b.originX, y2 - b.originY);
          if (travel > b.falloffStart) {
            const fallMult = Math.max(0.45, 1 - (travel - b.falloffStart) / 260);
            dmgToApply = Math.max(2, Math.round(dmgToApply * fallMult));
          }
        }

        // Бастіон frontal shield: -50% damage from front 120° arc!
        if (victimSpec.frontalShield) {
          const incomingAng = Math.atan2(y1 - tank.y, x1 - tank.x);
          const diff = Math.abs(normalizeAngle(incomingAng - tank.angle));
          if (diff <= 1.05) {
            dmgToApply = Math.max(1, Math.round(dmgToApply * 0.5));
            this.spawnSparkBurst(x2, y2, '#94A3B8', 8);
          }
        }

        if ((b.isMega || b.isRocket || b.isGravityOrb) && !b.pierce) {
          this.triggerMegaBlast({ ...b, damage: dmgToApply }, x2, y2);
        } else {
          this.applyTankDamage(tank, dmgToApply, b.ownerId, b.ownerTeamId, x2, y2);
        }
        if (b.pierce) {
          let s = this.pierceHits.get(b.id);
          if (!s) {
            s = new Set<string>();
            this.pierceHits.set(b.id, s);
          }
          s.add(tank.id);
          if (b.pierceLeft !== undefined) {
            b.pierceLeft -= 1;
            if (b.pierceLeft <= 0) return true;
          }
          continue;
        }
        return true;
      }
    }
    return false;
  }

  private updateSpecialEntities(dt: number): void {
    // 1. Acid puddles (Гієна)
    for (let i = this.acidPuddles.length - 1; i >= 0; i--) {
      const p = this.acidPuddles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.acidPuddles.splice(i, 1);
        continue;
      }
      p.tickTimer -= dt;
      if (p.tickTimer <= 0) {
        p.tickTimer = 0.45;
        for (const t of this.tanks) {
          if (!t.alive || t.id === p.ownerId) continue;
          if (this.config.mode === 'teams' && t.teamId === p.ownerTeamId) continue;
          if (Math.hypot(t.x - p.x, t.y - p.y) <= p.radius + t.radius * 0.6) {
            if (t.spawnProtectTimer <= 0 && (t.effects.invulnTimer ?? 0) <= 0) {
              this.applyTankDamage(t, 4, p.ownerId, p.ownerTeamId, t.x, t.y);
            }
          }
        }
      }
    }

    // 2. Orbital strikes (Око)
    for (let i = this.orbitalStrikes.length - 1; i >= 0; i--) {
      const os = this.orbitalStrikes[i];
      os.timer -= dt;
      if (os.timer <= 0) {
        this.orbitalStrikes.splice(i, 1);
        this.laserBeams.push({
          x1: os.x,
          y1: os.y - 260,
          x2: os.x,
          y2: os.y,
          color: '#EF4444',
          life: 0.35,
          maxLife: 0.35,
          width: 18,
        });
        this.triggerMegaBlast(
          {
            id: -1,
            ownerId: os.ownerId,
            ownerTeamId: os.ownerTeamId,
            x: os.x,
            y: os.y,
            vx: 0,
            vy: 0,
            radius: 10,
            damage: os.damage,
            bounces: 0,
            maxBounces: 0,
            age: 0,
            isMega: true,
            splashRadius: os.radius,
            color: os.color,
            trail: [],
          },
          os.x,
          os.y
        );
      }
    }

    // 3. Deployed stationary turrets (Турельщик)
    for (let i = this.deployedTurrets.length - 1; i >= 0; i--) {
      const tur = this.deployedTurrets[i];
      tur.life -= dt;
      if (tur.life <= 0 || tur.hp <= 0) {
        this.deployedTurrets.splice(i, 1);
        continue;
      }
      tur.fireTimer -= dt;
      let target: Tank | null = null;
      let bestD = 320;
      for (const t of this.tanks) {
        if (!t.alive || t.id === tur.ownerId) continue;
        if (this.config.mode === 'teams' && t.teamId === tur.ownerTeamId) continue;
        const d = Math.hypot(t.x - tur.x, t.y - tur.y);
        if (d < bestD) {
          bestD = d;
          target = t;
        }
      }
      if (target) {
        tur.angle = turnTowardAngle(tur.angle, Math.atan2(target.y - tur.y, target.x - tur.x), 4.5 * dt);
        if (tur.fireTimer <= 0) {
          tur.fireTimer = 0.88;
          this.bullets.push({
            id: this.nextBulletId++,
            ownerId: tur.ownerId,
            ownerTeamId: tur.ownerTeamId,
            x: tur.x + Math.cos(tur.angle) * 14,
            y: tur.y + Math.sin(tur.angle) * 14,
            vx: Math.cos(tur.angle) * this.bulletSpeed * 1.05,
            vy: Math.sin(tur.angle) * this.bulletSpeed * 1.05,
            radius: 3.5,
            damage: 6,
            bounces: 0,
            maxBounces: 0,
            age: 0,
            isMega: false,
            weaponKind: 'tracer',
            color: '#EAB308',
            trail: [],
          });
        }
      }
    }

    // 4. Allied autonomous mini-tanks (Командир)
    for (let i = this.alliedMinions.length - 1; i >= 0; i--) {
      const m = this.alliedMinions[i];
      m.life -= dt;
      if (m.life <= 0 || m.hp <= 0) {
        this.alliedMinions.splice(i, 1);
        continue;
      }
      m.fireTimer -= dt;
      let target: Tank | null = null;
      let bestD = 520;
      for (const t of this.tanks) {
        if (!t.alive || t.id === m.ownerId) continue;
        if (this.config.mode === 'teams' && t.teamId === m.ownerTeamId) continue;
        const d = Math.hypot(t.x - m.x, t.y - m.y);
        if (d < bestD) {
          bestD = d;
          target = t;
        }
      }
      if (target) {
        const wantAng = Math.atan2(target.y - m.y, target.x - m.x);
        m.angle = turnTowardAngle(m.angle, wantAng, 4.2 * dt);
        if (bestD > 95) {
          const res = resolveCircleWalls(
            m.x + Math.cos(m.angle) * 115 * dt,
            m.y + Math.sin(m.angle) * 115 * dt,
            9,
            this.maze,
            false
          );
          m.x = res.x;
          m.y = res.y;
        }
        if (m.fireTimer <= 0 && bestD < 280) {
          m.fireTimer = 0.95;
          this.bullets.push({
            id: this.nextBulletId++,
            ownerId: m.ownerId,
            ownerTeamId: m.ownerTeamId,
            x: m.x + Math.cos(m.angle) * 12,
            y: m.y + Math.sin(m.angle) * 12,
            vx: Math.cos(m.angle) * this.bulletSpeed * 1.05,
            vy: Math.sin(m.angle) * this.bulletSpeed * 1.05,
            radius: 3.3,
            damage: 5,
            bounces: 0,
            maxBounces: 0,
            age: 0,
            isMega: false,
            weaponKind: 'tracer',
            color: '#EC4899',
            trail: [],
          });
        }
      }
    }

    // 5. Fading slash / shockwave arcs
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) {
        this.slashArcs.splice(i, 1);
      }
    }
  }

  private applyTankDamage(
    tank: Tank,
    dmg: number,
    ownerId: string,
    ownerTeamId: number,
    hitX: number,
    hitY: number
  ): void {
    if (!tank.alive) return;
    const rounded = Math.max(1, Math.round(dmg));
    tank.hp = Math.max(0, tank.hp - rounded);
    if (tank.hp <= 0) {
      this.destroyTank(tank, ownerId, ownerTeamId);
      return;
    }
    this.spawnSparkBurst(hitX, hitY, rounded >= 15 ? '#EF4444' : '#F59E0B', rounded >= 15 ? 12 : 7);
    this.spawnRingBurst(tank.x, tank.y, rounded >= 15 ? '#DC2626' : '#64748B', 18);
    if (this.state === 'PLAYING') {
      soundEngine.playShieldBlock();
      this.floatingTexts.push({
        x: tank.x,
        y: tank.y - tank.radius - 10,
        vy: -30,
        text: `-${rounded}`,
        color: rounded >= 15 ? '#DC2626' : '#D97706',
        life: 0.72,
        maxLife: 0.72,
        scale: rounded >= 15 ? 1.05 : 0.9,
      });
    }
  }

  private triggerMegaBlast(b: Bullet, bx: number, by: number): void {
    const blastRadius = b.splashRadius ?? 68;
    this.stampScorchMark(bx, by, blastRadius * 0.55);
    this.spawnRingBurst(bx, by, b.isMine ? '#EAB308' : b.isRocket ? '#F43F5E' : '#DC2626', blastRadius * 0.9);
    this.spawnSparkBurst(bx, by, '#F97316', 16);
    this.shake(0.24, 6);
    if (this.state === 'PLAYING') soundEngine.playExplosion(true);

    for (const tank of this.tanks) {
      if (!tank.alive || tank.spawnProtectTimer > 0) continue;
      const dist = Math.hypot(tank.x - bx, tank.y - by);
      if (dist <= blastRadius) {
        if (tank.effects.shield) {
          tank.effects.shield = false;
          this.spawnRingBurst(tank.x, tank.y, '#2563EB', 26);
        } else {
          const falloff = dist <= blastRadius * 0.45 ? 1.0 : 0.62;
          const splashDmg = Math.max(2, Math.round(b.damage * falloff));
          this.applyTankDamage(tank, splashDmg, b.ownerId, b.ownerTeamId, tank.x, tank.y);
        }
      }
    }
  }

  private destroyTank(victim: Tank, shooterId: string, shooterTeamId: number): void {
    if (!victim.alive) return;
    victim.alive = false;
    victim.respawnTimer = 2.1;
    victim.deaths += 1;
    victim.effects = this.emptyEffects();

    const shooter = this.tanks.find((t) => t.id === shooterId);
    const isSelf = victim.id === shooterId;
    const isFriendlyFire =
      !isSelf && this.config.mode === 'teams' && victim.teamId === shooterTeamId;

    if (this.state === 'PLAYING') {
      if (this.config.mode === 'tournament') {
        if (!isSelf && shooter) {
          shooter.kills += 1;
        }
      } else if (this.config.mode === 'teams') {
        const victimStats = this.teamScores.get(victim.teamId);
        if (victimStats) victimStats.deaths += 1;

        const shooterStats = this.teamScores.get(shooterTeamId);
        if (isSelf || isFriendlyFire) {
          if (shooterStats) {
            shooterStats.score -= 1;
            shooterStats.friendlyHits += 1;
          }
          if (shooter) {
            shooter.score -= 1;
            shooter.friendlyHits += 1;
          }
          soundEngine.playFriendlyFire();
          this.floatingTexts.push({
            x: victim.x,
            y: victim.y - 22,
            vy: -40,
            text: isSelf ? '-1 САМОПІДРИВ' : '-1 СВІЙ!',
            color: '#DC2626',
            life: 1.35,
            maxLife: 1.35,
            scale: 1.1,
          });
        } else {
          if (shooterStats) {
            shooterStats.score += 1;
            shooterStats.kills += 1;
          }
          if (shooter) {
            shooter.score += 1;
            shooter.kills += 1;
          }
          this.floatingTexts.push({
            x: victim.x,
            y: victim.y - 22,
            vy: -40,
            text: '+1',
            color: shooter ? shooter.color : '#16A34A',
            life: 1.1,
            maxLife: 1.1,
            scale: 1.25,
          });
        }
      } else {
        // FFA mode
        if (isSelf) {
          victim.score -= 1;
          soundEngine.playFriendlyFire();
          this.floatingTexts.push({
            x: victim.x,
            y: victim.y - 22,
            vy: -40,
            text: '-1',
            color: '#DC2626',
            life: 1.2,
            maxLife: 1.2,
            scale: 1.1,
          });
        } else if (shooter) {
          shooter.score += 1;
          shooter.kills += 1;
          this.floatingTexts.push({
            x: victim.x,
            y: victim.y - 22,
            vy: -40,
            text: '+1',
            color: shooter.color,
            life: 1.1,
            maxLife: 1.1,
            scale: 1.25,
          });
        }
      }
      soundEngine.playExplosion(false);
    }

    // Visual explosion FX + permanent scorch mark on graph paper
    this.stampScorchMark(victim.x, victim.y, 34);
    this.shake(0.22, 5.5);
    this.spawnRingBurst(victim.x, victim.y, '#111111', 38);
    this.spawnRingBurst(victim.x, victim.y, victim.color, 26);

    for (let i = 0; i < 20; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 190;
      const isDebris = i < 9;
      this.particles.push({
        x: victim.x,
        y: victim.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: isDebris ? 5 + Math.random() * 5 : 4 + Math.random() * 6,
        color: isDebris
          ? Math.random() < 0.65
            ? victim.color
            : '#111111'
          : Math.random() < 0.5
            ? '#F97316'
            : '#475569',
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        shape: isDebris ? 'rect' : 'circle',
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 12,
        drag: 0.92,
      });
    }

    if (this.state === 'PLAYING') {
      this.emitHud();
    }
  }

  private checkEliminationRoundEnd(): void {
    const alive = this.tanks.filter((t) => t.alive);
    if (this.config.mode === 'tournament') {
      if (alive.length <= 1) {
        if (alive.length === 1) {
          const w = alive[0];
          const ts = this.teamScores.get(w.teamId);
          if (ts) ts.score += 1;
          w.score += 1;
          this.roundBanner = `РАУНД: ${w.name.toUpperCase()}!`;
        } else {
          this.roundBanner = 'НІЧИЯ В РАУНДІ!';
        }
        const ls = this.teamScores.get(0)?.score ?? 0;
        const rs = this.teamScores.get(1)?.score ?? 0;
        this.onTournamentScore?.(ls, rs);
        this.roundEndTimer = 1.6;
        this.emitHud();
      }
      return;
    }
    if (this.config.mode === 'ffa') {
      if (alive.length <= 1) {
        if (alive.length === 1) {
          const w = alive[0];
          w.score += 1;
          this.roundBanner = w.isPlayer ? 'РАУНД ЗА ВАМИ!' : `РАУНД: ${w.name.toUpperCase()}`;
        } else {
          this.roundBanner = 'НІЧИЯ В РАУНДІ!';
        }
        this.roundEndTimer = 1.9;
        this.emitHud();
      }
    } else {
      const aliveTeams = new Set(alive.map((t) => t.teamId));
      if (aliveTeams.size <= 1) {
        if (aliveTeams.size === 1) {
          const winTeamId = Array.from(aliveTeams)[0];
          const ts = this.teamScores.get(winTeamId);
          if (ts) ts.score += 1;
          const pal = TEAM_PALETTES[winTeamId % TEAM_PALETTES.length];
          this.roundBanner = `РАУНД: ${pal.name.toUpperCase()}!`;
        } else {
          this.roundBanner = 'НІЧИЯ В РАУНДІ!';
        }
        this.roundEndTimer = 1.9;
        this.emitHud();
      }
    }
  }

  private checkMatchWinner(): boolean {
    const target = this.config.targetScore;
    if (this.config.mode === 'tournament') {
      const ls = this.teamScores.get(0)?.score ?? 0;
      const rs = this.teamScores.get(1)?.score ?? 0;
      if (ls >= target || rs >= target) {
        const winnerSide: 'left' | 'right' = ls >= rs ? 'left' : 'right';
        this.state = 'PAUSED';
        this.timeScale = 1;
        this.keys.clear();
        const winnerTank = this.tanks.find((t) => t.teamId === (winnerSide === 'left' ? 0 : 1));
        soundEngine.playVictory(Boolean(winnerTank?.isPlayer));
        this.callbacks.onGameStateChange(this.state);
        this.onTournamentComplete?.(winnerSide, ls, rs);
        return true;
      }
      return false;
    }
    if (this.config.mode === 'ffa') {
      const leader = [...this.tanks].sort((a, b) => b.score - a.score || b.kills - a.kills)[0];
      if (leader && leader.score >= target) {
        this.finishMatch(leader.id, leader.name, leader.color, leader.isPlayer);
        return true;
      }
    } else {
      for (const [teamId, st] of this.teamScores.entries()) {
        if (st.score >= target) {
          const pal = TEAM_PALETTES[teamId % TEAM_PALETTES.length];
          this.finishMatch(`team_${teamId}`, `Команда «${pal.name}»`, pal.color, teamId === 0);
          return true;
        }
      }
    }
    return false;
  }

  private finishMatch(id: string, name: string, color: string, isPlayerTeam: boolean): void {
    this.state = 'GAME_OVER';
    this.winnerId = id;
    this.winnerName = name;
    this.winnerColor = color;
    this.winnerIsPlayerTeam = isPlayerTeam;
    this.keys.clear();
    soundEngine.playVictory(isPlayerTeam);

    // Record local stats
    try {
      const raw = localStorage.getItem('tanchiki_stats');
      const stats = raw ? JSON.parse(raw) : { wins: 0, matches: 0, bestKills: 0 };
      stats.matches = (stats.matches || 0) + 1;
      if (isPlayerTeam) stats.wins = (stats.wins || 0) + 1;
      const p = this.tanks.find((t) => t.isPlayer);
      if (p && p.kills > (stats.bestKills || 0)) stats.bestKills = p.kills;
      localStorage.setItem('tanchiki_stats', JSON.stringify(stats));
    } catch {
      // ignore storage errors
    }

    this.callbacks.onGameStateChange(this.state);
    this.emitHud();
  }

  // -------------------- SMART BOT AI (8-RAY FEELERS + CONTEXT STEERING) --------------------
  private castEightFeelers(
    tank: Tank,
    rayLength: number
  ): Array<{
    relAngle: number;
    worldAngle: number;
    dist: number;
    distRatio: number;
    blocked: boolean;
    x2: number;
    y2: number;
  }> {
    const spec = getTankClass(tank.tankClass);
    const activeWalls = spec.flying ? this.highWalls : this.maze.walls;
    const rays: Array<{
      relAngle: number;
      worldAngle: number;
      dist: number;
      distRatio: number;
      blocked: boolean;
      x2: number;
      y2: number;
    }> = [];

    for (let i = 0; i < 8; i++) {
      const relAngle = (i * Math.PI) / 4; // 0°, 45°, 90°, 135°, 180°, 225°, 270°, 315°
      const worldAngle = tank.angle + relAngle;
      const dx = Math.cos(worldAngle) * rayLength;
      const dy = Math.sin(worldAngle) * rayLength;

      let bestDist = rayLength;
      let hit = false;

      // 1. Raycast against walls & arena bounds (inflated by tank clearance)
      const wallHit = raycastWalls(tank.x, tank.y, dx, dy, activeWalls, tank.radius * 0.72);
      if (wallHit) {
        const wd = Math.hypot(wallHit.x - tank.x, wallHit.y - tank.y);
        if (wd < bestDist) {
          bestDist = wd;
          hit = true;
        }
      }

      // 2. Check arena outer bounds explicitly so bots never hug map edges
      const margin = tank.radius + 6;
      const dirX = Math.cos(worldAngle);
      const dirY = Math.sin(worldAngle);
      if (dirX < -0.001) {
        const d = (margin - tank.x) / dirX;
        if (d > 0 && d < bestDist) {
          bestDist = d;
          hit = true;
        }
      } else if (dirX > 0.001) {
        const d = (this.maze.width - margin - tank.x) / dirX;
        if (d > 0 && d < bestDist) {
          bestDist = d;
          hit = true;
        }
      }
      if (dirY < -0.001) {
        const d = (margin - tank.y) / dirY;
        if (d > 0 && d < bestDist) {
          bestDist = d;
          hit = true;
        }
      } else if (dirY > 0.001) {
        const d = (this.maze.height - margin - tank.y) / dirY;
        if (d > 0 && d < bestDist) {
          bestDist = d;
          hit = true;
        }
      }

      // 3. Check other live tanks as dynamic obstacles
      for (const other of this.tanks) {
        if (!other.alive || other.id === tank.id) continue;
        const ox = other.x - tank.x;
        const oy = other.y - tank.y;
        const proj = ox * dirX + oy * dirY;
        if (proj <= 0 || proj >= bestDist) continue;
        const perpSq = ox * ox + oy * oy - proj * proj;
        const minSep = tank.radius + other.radius + 4;
        if (perpSq < minSep * minSep) {
          const hitD = Math.max(4, proj - Math.sqrt(Math.max(0, minSep * minSep - perpSq)));
          if (hitD < bestDist) {
            bestDist = hitD;
            hit = true;
          }
        }
      }

      const distRatio = Math.max(0, Math.min(1, bestDist / rayLength));
      rays.push({
        relAngle,
        worldAngle,
        dist: bestDist,
        distRatio,
        blocked: hit && distRatio < 0.94,
        x2: tank.x + dirX * bestDist,
        y2: tank.y + dirY * bestDist,
      });
    }
    return rays;
  }

  private computeBotControls(
    tank: Tank,
    dt: number
  ): { throttle: number; turn: number; fire: boolean } {
    const diff = this.state === 'TITLE_MENU' ? 'medium' : this.config.difficulty;
    const turnSkill = diff === 'easy' ? 0.82 : diff === 'medium' ? 0.96 : 1.08;
    const aimTol = diff === 'easy' ? 0.24 : diff === 'medium' ? 0.14 : 0.08;
    const canRicochetPlan = diff !== 'easy';
    const spec = getTankClass(tank.tankClass);

    // 8-ray radar feelers (1.5–2.5 hull diameters: 2.1 * diameter)
    const rayLength = Math.max(66, Math.min(92, tank.radius * 2 * 2.15));
    const rays = this.castEightFeelers(tank, rayLength);

    // Decrement wall-avoidance hysteresis timer
    tank.aiAvoidTimer = Math.max(0, (tank.aiAvoidTimer ?? 0) - dt);
    if (tank.aiAvoidTimer <= 0) {
      tank.aiAvoidSide = 0;
    }

    // --- 1. Unstuck Fallback (1.2s stuck window -> reverse + 90° turn toward longest clear ray) ---
    tank.aiStuckTimer += dt;
    if (tank.aiStuckTimer >= 1.2) {
      tank.aiStuckTimer = 0;
      const moved = Math.hypot(tank.x - tank.aiLastX, tank.y - tank.aiLastY);
      tank.aiLastX = tank.x;
      tank.aiLastY = tank.y;
      if (moved < 13) {
        // Pick the side/diagonal ray with maximum clearance
        let bestRay = rays[2];
        let bestScore = -1;
        for (let i = 1; i < rays.length; i++) {
          const r = rays[i];
          // Prefer 90° / 135° / 45° clear rays over straight forward
          const sideBonus = i === 2 || i === 6 ? 1.15 : i === 3 || i === 5 ? 1.08 : 1.0;
          const sc = r.distRatio * sideBonus;
          if (sc > bestScore) {
            bestScore = sc;
            bestRay = r;
          }
        }
        const rel = normalizeAngle(bestRay.relAngle);
        tank.aiUnstuckTimer = 0.65;
        tank.aiUnstuckTurn = rel >= 0 ? 1 : -1;
        tank.aiUnstuckGoalAngle = bestRay.worldAngle;
        tank.aiAvoidSide = rel >= 0 ? 1 : -1;
        tank.aiAvoidTimer = 0.9;
        tank.aiPath = [];
      }
    }

    if (tank.aiUnstuckTimer > 0) {
      tank.aiUnstuckTimer -= dt;
      if (this.showAiRays) {
        tank.aiDebugRays = rays.map((r) => ({
          x2: r.x2,
          y2: r.y2,
          blocked: r.blocked,
          chosen: false,
          distRatio: r.distRatio,
        }));
      }
      // First 0.32s: back up while turning; next 0.33s: rotate sharply toward the longest free ray
      const reversing = tank.aiUnstuckTimer > 0.33;
      const goalAng = tank.aiUnstuckGoalAngle ?? tank.angle + tank.aiUnstuckTurn * (Math.PI / 2);
      const diffGoal = normalizeAngle(goalAng - tank.angle);
      const turnCmd = Math.max(-1, Math.min(1, diffGoal * 3.2));
      return {
        throttle: reversing ? -0.85 : 0.45,
        turn: Math.abs(turnCmd) < 0.25 ? tank.aiUnstuckTurn : turnCmd,
        fire: false,
      };
    }

    // --- 2. Find nearest alive enemy & close power-up ---
    let target: Tank | null = null;
    let bestEnemyDist = Infinity;
    for (const other of this.tanks) {
      if (!other.alive || this.isSameTeam(tank, other)) continue;
      const d = Math.hypot(other.x - tank.x, other.y - tank.y);
      if (d < bestEnemyDist) {
        bestEnemyDist = d;
        target = other;
      }
    }

    let goalX = target ? target.x : this.maze.width / 2;
    let goalY = target ? target.y : this.maze.height / 2;
    let closestPowerDist = Infinity;
    for (const p of this.powerUps) {
      const pd = Math.hypot(p.x - tank.x, p.y - tank.y);
      if (pd < closestPowerDist && pd < 260 && pd < bestEnemyDist * 0.85) {
        closestPowerDist = pd;
        goalX = p.x;
        goalY = p.y;
      }
    }

    // --- 3. Evaluate Combat Aim & Firing (direct, lobbing over walls, or ricochet bank shot) ---
    let wantsFire = false;
    let shootAngle: number | null = null;

    if (target && tank.ammo > 0 && tank.cooldown <= 0.1) {
      const hasLOS = spec.lobbing
        ? hasLineOfSight(tank.x, tank.y, target.x, target.y, this.highWalls, 4)
        : hasLineOfSight(tank.x, tank.y, target.x, target.y, this.maze.walls, 4);
      const engageRange = spec.lobbing ? (spec.lobRange ?? 360) : 540;
      if (hasLOS && bestEnemyDist < engageRange) {
        shootAngle = Math.atan2(target.y - tank.y, target.x - tank.x);
      } else if (canRicochetPlan && !spec.lobbing && !spec.mineLayer && bestEnemyDist < 420) {
        const samples = diff === 'hard' ? 16 : 8;
        for (let i = 0; i < samples; i++) {
          const testAng = (i / samples) * Math.PI * 2;
          const path = traceRicochetPath(
            tank.x,
            tank.y,
            testAng,
            this.maze.walls,
            2,
            460,
            4.5
          );
          if (this.pathHitsTankSafely(path, tank, target)) {
            shootAngle = testAng;
            break;
          }
        }
      }
    }

    if (shootAngle !== null) {
      tank.aiTargetAngle = shootAngle;
      const refAngle = spec.hasRotatingTurret ? tank.turretAngle : tank.angle;
      const angleDiff = normalizeAngle(shootAngle - refAngle);
      if (Math.abs(angleDiff) < aimTol) {
        const safetyPath = spec.lobbing
          ? [{ x: tank.x, y: tank.y }, { x: target!.x, y: target!.y }]
          : traceRicochetPath(
              tank.x + Math.cos(refAngle) * (this.barrelLength + 4),
              tank.y + Math.sin(refAngle) * (this.barrelLength + 4),
              refAngle,
              this.maze.walls,
              2,
              360,
              4.5
            );
        if (!this.pathHitsFriendly(safetyPath, tank)) {
          tank.aiShotDelay -= dt;
          if (tank.aiShotDelay <= 0) {
            wantsFire = true;
            tank.aiShotDelay = diff === 'easy' ? 0.45 : diff === 'medium' ? 0.24 : 0.12;
          }
        }
      }
    } else {
      tank.aiTargetAngle = target ? Math.atan2(target.y - tank.y, target.x - tank.x) : null;
    }

    // --- 4. Determine Desired Goal Direction (BFS path + bullet dodge urgency) ---
    let desiredWorldAngle: number;
    let dodgeActive = false;

    // Check incoming bullet dodge vector
    let dodgeX = 0;
    let dodgeY = 0;
    for (const b of this.bullets) {
      if (b.ownerId === tank.id && b.bounces === 0 && b.age < 0.25) continue;
      const dx = tank.x - b.x;
      const dy = tank.y - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 155 || dist < 10) continue;
      const bSpeed = Math.hypot(b.vx, b.vy);
      if (bSpeed < 1) continue;
      const dot = (dx * b.vx + dy * b.vy) / (dist * bSpeed);
      if (dot > 0.76) {
        dodgeActive = true;
        // Perpendicular evade direction
        const perp = Math.atan2(b.vy, b.vx) + Math.PI / 2;
        const sideSign = Math.cos(perp - tank.angle) >= 0 ? 1 : -1;
        dodgeX += Math.cos(perp) * sideSign * (1 - dist / 160);
        dodgeY += Math.sin(perp) * sideSign * (1 - dist / 160);
      }
    }

    if (dodgeActive && Math.hypot(dodgeX, dodgeY) > 0.01) {
      desiredWorldAngle = Math.atan2(dodgeY, dodgeX);
    } else if (shootAngle !== null && !spec.hasRotatingTurret) {
      // Turretless tank destroyer aligns hull to fire unless front is blocked
      desiredWorldAngle = shootAngle;
    } else {
      // BFS pathfinding toward goal
      tank.aiRepathTimer -= dt;
      if (tank.aiRepathTimer <= 0 || tank.aiPath.length === 0) {
        tank.aiRepathTimer = 0.45 + Math.random() * 0.25;
        const sc = Math.floor(tank.x / this.maze.cellSize);
        const sr = Math.floor(tank.y / this.maze.cellSize);
        const gc = Math.floor(goalX / this.maze.cellSize);
        const gr = Math.floor(goalY / this.maze.cellSize);
        tank.aiPath = findCellPath(this.maze, sc, sr, gc, gr);
      }

      let wpX = goalX;
      let wpY = goalY;
      if (tank.aiPath.length > 0) {
        const next = tank.aiPath[0];
        const pt = this.cellCenter(next.c, next.r);
        if (Math.hypot(pt.x - tank.x, pt.y - tank.y) < 36) {
          tank.aiPath.shift();
          if (tank.aiPath.length > 0) {
            const n2 = this.cellCenter(tank.aiPath[0].c, tank.aiPath[0].r);
            wpX = n2.x;
            wpY = n2.y;
          }
        } else {
          wpX = pt.x;
          wpY = pt.y;
        }
      }

      // If we already have LOS and are too close, strafe/back off instead of ramming
      if (shootAngle !== null && target && bestEnemyDist < 125) {
        desiredWorldAngle = shootAngle + Math.PI * 0.72 * (tank.aiAvoidSide || 1);
      } else {
        desiredWorldAngle = Math.atan2(wpY - tank.y, wpX - tank.x);
      }
    }

    // --- 5. Context Steering across the 8 Rays (Interest - Danger + Hysteresis) ---
    const frontRay = rays[0];
    const frontLeftRay = rays[7]; // -45° (315°)
    const frontRightRay = rays[1]; // +45°
    const frontBlocked = frontRay.distRatio < 0.72 || (frontLeftRay.distRatio < 0.48 && frontRightRay.distRatio < 0.48);

    // Engage or sustain wall-avoidance hysteresis when obstacle lies ahead
    if (frontBlocked && (!tank.aiAvoidSide || (tank.aiAvoidTimer ?? 0) <= 0)) {
      const leftClear = rays[7].distRatio * 1.1 + rays[6].distRatio * 0.9;
      const rightClear = rays[1].distRatio * 1.1 + rays[2].distRatio * 0.9;
      tank.aiAvoidSide = rightClear >= leftClear ? 1 : -1;
      tank.aiAvoidTimer = 0.65 + Math.random() * 0.35; // 0.65–1.0s commitment
    }

    let bestRayIdx = 0;
    let bestRayScore = -Infinity;

    for (let i = 0; i < 8; i++) {
      const r = rays[i];
      // Interest: alignment with desired goal angle (-1..+1)
      const align = Math.cos(normalizeAngle(r.worldAngle - desiredWorldAngle));
      let interest = align;

      // Slight forward momentum preference so bots cruise smoothly
      const fwdAlign = Math.cos(r.relAngle);
      interest += fwdAlign * 0.16;

      // Danger penalty from ray obstacle distance
      let danger = 0;
      if (r.distRatio < 0.94) {
        const closeness = 1 - r.distRatio;
        danger = closeness * closeness * 2.6;
        if (r.distRatio < 0.42) danger += 1.45;
      }

      // Neighbor clearance bleed (don't squeeze into a narrow crack between two red rays)
      const prevR = rays[(i + 7) % 8];
      const nextR = rays[(i + 1) % 8];
      if (prevR.distRatio < 0.4) danger += (0.4 - prevR.distRatio) * 0.65;
      if (nextR.distRatio < 0.4) danger += (0.4 - nextR.distRatio) * 0.65;

      // Hysteresis bonus: favor rays on the committed avoidance side (left = indices 5,6,7; right = indices 1,2,3)
      let hysteresisBonus = 0;
      if (tank.aiAvoidSide && (tank.aiAvoidTimer ?? 0) > 0) {
        const relSigned = normalizeAngle(r.relAngle);
        if (relSigned * tank.aiAvoidSide > 0.15 && Math.abs(relSigned) < Math.PI * 0.85) {
          hysteresisBonus = 0.48;
        }
      }

      const score = interest - danger + hysteresisBonus;
      if (score > bestRayScore) {
        bestRayScore = score;
        bestRayIdx = i;
      }
    }

    const chosenRay = rays[bestRayIdx];

    if (this.showAiRays) {
      tank.aiDebugRays = rays.map((r, idx) => ({
        x2: r.x2,
        y2: r.y2,
        blocked: r.blocked,
        chosen: idx === bestRayIdx,
        distRatio: r.distRatio,
      }));
    }

    // If tank has NO rotating turret and has a clean shot, prioritize aiming hull
    if (shootAngle !== null && !spec.hasRotatingTurret && !dodgeActive) {
      const hullDiff = normalizeAngle(shootAngle - tank.angle);
      const turnCmd = Math.max(-1, Math.min(1, hullDiff * 3.8 * turnSkill));
      const keepDist =
        target && bestEnemyDist < 120
          ? frontRay.distRatio < 0.45
            ? -0.7
            : -0.45
          : frontRay.distRatio > 0.55 && target && bestEnemyDist > 210
            ? 0.55
            : 0;
      return { throttle: keepDist, turn: turnCmd, fire: wantsFire };
    }

    // Smooth steering toward the winning context ray
    const steerAngle =
      bestRayIdx === 0 && !frontBlocked
        ? desiredWorldAngle
        : chosenRay.worldAngle;
    const diffAng = normalizeAngle(steerAngle - tank.angle);

    // If best open direction is behind us and front is tightly blocked, reverse smoothly
    if (frontRay.distRatio < 0.36 && Math.abs(diffAng) > Math.PI * 0.68 && rays[4].distRatio > 0.45) {
      const revDiff = normalizeAngle(steerAngle + Math.PI - tank.angle);
      return {
        throttle: -0.78,
        turn: Math.max(-1, Math.min(1, revDiff * 3.2 * turnSkill)),
        fire: wantsFire,
      };
    }

    const turn = Math.max(-1, Math.min(1, diffAng * 3.2 * turnSkill));
    // Never press full throttle into a wall right in front of the nose!
    let throttle = Math.abs(diffAng) < 0.95 ? 0.94 : Math.abs(diffAng) < 1.55 ? 0.42 : 0.12;
    if (frontRay.distRatio < 0.42) {
      throttle = Math.min(throttle, 0.08);
    } else if (frontRay.distRatio < 0.62) {
      throttle *= 0.62;
    }

    return { throttle, turn, fire: wantsFire };
  }

  private pathHitsTankSafely(
    path: Array<{ x: number; y: number }>,
    shooter: Tank,
    target: Tank
  ): boolean {
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      // Check friendly fire first
      for (const t of this.tanks) {
        if (!t.alive || !this.isSameTeam(t, shooter)) continue;
        if (t.id === shooter.id && i === 0) continue;
        const dSq = pointToSegmentDistSq(t.x, t.y, a.x, a.y, b.x, b.y);
        if (dSq <= (t.radius + 9) * (t.radius + 9)) return false;
      }
      const dTargetSq = pointToSegmentDistSq(target.x, target.y, a.x, a.y, b.x, b.y);
      if (dTargetSq <= (target.radius + 5) * (target.radius + 5)) return true;
    }
    return false;
  }

  private pathHitsFriendly(path: Array<{ x: number; y: number }>, shooter: Tank): boolean {
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      for (const t of this.tanks) {
        if (!t.alive || !this.isSameTeam(t, shooter)) continue;
        if (t.id === shooter.id && i === 0) continue;
        const dSq = pointToSegmentDistSq(t.x, t.y, a.x, a.y, b.x, b.y);
        if (dSq <= (t.radius + 6) * (t.radius + 6)) return true;
      }
    }
    return false;
  }

  // -------------------- PARTICLES & FX --------------------
  private shake(duration: number, intensity: number): void {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private spawnSparkBurst(x: number, y: number, color: string, count: number): void {
    const scaled = Math.max(1, Math.round(count * this.particleScale));
    for (let i = 0; i < scaled; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 115;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.2 + Math.random() * 2.5,
        color,
        life: 0.22 + Math.random() * 0.16,
        maxLife: 0.38,
        shape: 'circle',
        angle: 0,
        vAngle: 0,
        drag: 0.89,
      });
    }
  }

  private spawnRingBurst(x: number, y: number, color: string, maxRadius: number): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: maxRadius,
      color,
      life: 0.32,
      maxLife: 0.32,
      shape: 'ring',
      angle: 0,
      vAngle: 0,
      drag: 1,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.shape !== 'ring') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy *= Math.pow(p.drag, dt * 60);
        p.angle += p.vAngle * dt;
      }
    }
    for (let i = this.laserBeams.length - 1; i >= 0; i--) {
      this.laserBeams[i].life -= dt;
      if (this.laserBeams[i].life <= 0) this.laserBeams.splice(i, 1);
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  // -------------------- RENDERING --------------------
  private render(): void {
    const ctx = this.ctx;
    const isGrim = this.config.graphicsMode === 'grim';
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Outer subtle graph paper / earthy dark olive battlefield backdrop matching the arena
    ctx.fillStyle = isGrim ? '#1b1f18' : '#F8FAFC';
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
    ctx.strokeStyle = isGrim ? 'rgba(220, 210, 180, 0.045)' : 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    const outerGrid = 28;
    ctx.beginPath();
    for (let x = 0; x <= this.viewWidth; x += outerGrid) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, this.viewHeight);
    }
    for (let y = 0; y <= this.viewHeight; y += outerGrid) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(this.viewWidth, y + 0.5);
    }
    ctx.stroke();

    // Screen shake offset
    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      const mag = this.shakeIntensity * (this.shakeTime / 0.24);
      sx = (Math.random() - 0.5) * 2 * mag;
      sy = (Math.random() - 0.5) * 2 * mag;
    }

    ctx.translate(this.offsetX + sx, this.offsetY + sy);
    ctx.scale(this.scale, this.scale);

    // 1. Static floor + wall drop shadows
    const pad = 16;
    ctx.drawImage(this.floorCanvas, -pad, -pad);

    // 2. Persistent tread marks & explosion scorch craters
    ctx.drawImage(this.trailCanvas, -pad, -pad);

    // 3. Dynamic aim sights tailored to tank class & active attack power-ups
    for (const tank of this.tanks) {
      if (!tank.alive) continue;
      const spec = getTankClass(tank.tankClass);
      if (tank.effects.laserTimer > 0 || (spec.laserSight && tank.isPlayer)) {
        this.drawLaserSight(ctx, tank);
      } else if (tank.isPlayer && this.state === 'PLAYING') {
        this.drawTankAimSight(ctx, tank);
      }
    }

    // 4. Power-up crates
    for (const p of this.powerUps) {
      this.drawPowerUp(ctx, p);
    }

    // 4b. Acid puddles & orbital strike reticles (under tanks)
    for (const p of this.acidPuddles) {
      const alpha = Math.min(0.62, (p.life / p.maxLife) * 0.72);
      ctx.save();
      ctx.fillStyle = `rgba(132, 204, 22, ${alpha * 0.52})`;
      ctx.strokeStyle = `rgba(163, 230, 53, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    for (const os of this.orbitalStrikes) {
      const prog = 1 - os.timer / os.maxTimer;
      ctx.save();
      ctx.strokeStyle = '#EF4444';
      ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + prog * 0.22})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(os.x, os.y, os.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(os.x, os.y, os.radius * (1 - prog), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4c. Deployed turrets & allied mini-tanks
    for (const tur of this.deployedTurrets) {
      ctx.save();
      ctx.translate(tur.x, tur.y);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.rotate(tur.angle);
      ctx.fillStyle = '#EAB308';
      ctx.fillRect(0, -2.5, 14, 5);
      ctx.restore();
    }
    for (const m of this.alliedMinions) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      ctx.fillStyle = m.color;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-9, -7, 18, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(2, -2, 10, 4);
      ctx.restore();
    }

    // 5. Ground bullets & trails
    for (const b of this.bullets) {
      if (!b.lobbing) this.drawBullet(ctx, b);
    }

    // 6. Tanks
    for (const tank of this.tanks) {
      if (tank.alive) this.drawTank(ctx, tank);
    }

    // 6a. Active sword slashes & shockwave cones
    for (const arc of this.slashArcs) {
      const a = Math.max(0, arc.life / arc.maxLife);
      ctx.save();
      ctx.translate(arc.x, arc.y);
      ctx.fillStyle = arc.isShockwave
        ? `rgba(56, 189, 248, ${a * 0.28})`
        : `rgba(244, 63, 94, ${a * 0.34})`;
      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = arc.isShockwave ? 3.5 : 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, arc.radius * (1.05 - a * 0.12), arc.angle - arc.arc * 0.5, arc.angle + arc.arc * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, arc.radius, arc.angle - arc.arc * 0.5, arc.angle + arc.arc * 0.5);
      ctx.stroke();
      ctx.restore();
    }

    // 6b. Optional Debug Overlay: 8-Ray AI Feelers (green = free, red = obstacle, yellow = chosen steering)
    if (this.showAiRays) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const tank of this.tanks) {
        if (!tank.alive || tank.isPlayer || !tank.aiDebugRays || tank.aiDebugRays.length === 0) continue;
        for (const ray of tank.aiDebugRays) {
          ctx.strokeStyle = ray.blocked
            ? 'rgba(239, 68, 68, 0.88)'
            : ray.chosen
              ? 'rgba(250, 204, 21, 0.96)'
              : 'rgba(34, 197, 94, 0.72)';
          ctx.lineWidth = ray.chosen ? 2.4 : 1.4;
          ctx.beginPath();
          ctx.moveTo(tank.x, tank.y);
          ctx.lineTo(ray.x2, ray.y2);
          ctx.stroke();

          ctx.fillStyle = ray.blocked ? '#EF4444' : ray.chosen ? '#FACC15' : '#22C55E';
          ctx.beginPath();
          ctx.arc(ray.x2, ray.y2, ray.chosen ? 3.2 : 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 7. Crisp solid maze walls on top so trails/glows stay cleanly bounded
    this.drawMazeWallsOnCanvas(ctx);

    // 7b. Airborne mortar shells over walls
    for (const b of this.bullets) {
      if (b.lobbing) this.drawBullet(ctx, b);
    }

    // 7c. Active fading laser beams
    for (const beam of this.laserBeams) {
      const a = Math.max(0, beam.life / beam.maxLife);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = a * 0.45;
      ctx.strokeStyle = beam.color;
      ctx.lineWidth = beam.width * 2.2 * a;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();

      ctx.globalAlpha = a * 0.9;
      ctx.strokeStyle = beam.color;
      ctx.lineWidth = beam.width * a;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();

      ctx.globalAlpha = a;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.2, beam.width * 0.35 * a);
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Particles & explosions
    this.drawParticles(ctx);

    // 9. Floating combat text (+1 / -1 СВІЙ / bonus label)
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // Battlefield mode drifting dust & moody vignette for depth
    if (isGrim) {
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      drawBattlefieldAtmosphere(
        ctx,
        this.viewWidth,
        this.viewHeight,
        this.matchTime,
        ARENA_BATTLEFIELD_PALETTE.dust
      );
      const vGrad = ctx.createRadialGradient(
        this.viewWidth / 2,
        this.viewHeight / 2,
        Math.min(this.viewWidth, this.viewHeight) * 0.3,
        this.viewWidth / 2,
        this.viewHeight / 2,
        Math.max(this.viewWidth, this.viewHeight) * 0.74
      );
      vGrad.addColorStop(0, 'rgba(0,0,0,0)');
      vGrad.addColorStop(1, 'rgba(8,10,6,0.46)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
      ctx.restore();
    }

    // Slight atmospheric wash on title menu so setup panel pops crisply while live skirmish breathes
    if (this.state === 'TITLE_MENU') {
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.fillStyle = isGrim ? 'rgba(12, 14, 10, 0.36)' : 'rgba(255, 255, 255, 0.36)';
      ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
      ctx.restore();
    }
  }

  private drawTankAimSight(ctx: CanvasRenderingContext2D, tank: Tank): void {
    const aim = tank.turretAngle;
    const isGrim = this.config.graphicsMode === 'grim';
    const spec = getTankClass(tank.tankClass);
    const isTriple = tank.effects.tripleCharges > 0;
    const isMega = tank.effects.megaCharges > 0;

    // Mortar / Miner variable-range parabolic arc (stops at HIGH walls!)
    if (spec.lobbing) {
      const maxR = spec.lobRange ?? 360;
      const minR = spec.lobMinRange ?? 65;
      const splashR = spec.splashRadius ?? 62;
      const reach = this.barrelLength + 6;
      const sx = tank.x + Math.cos(aim) * reach;
      const sy = tank.y + Math.sin(aim) * reach;
      const flightDist = this.computeLobDistance(tank, maxR, minR);
      const dx = Math.cos(aim) * flightDist;
      const dy = Math.sin(aim) * flightDist;
      const wallHit = raycastWalls(sx, sy, dx, dy, this.highWalls, 6);
      const ex = wallHit ? wallHit.x : sx + dx;
      const ey = wallHit ? wallHit.y : sy + dy;
      const midX = (sx + ex) / 2;
      const midY = (sy + ey) / 2 - Math.min(48, Math.max(18, flightDist * 0.14));
      const arcCol = spec.mineLayer ? 'rgba(202, 138, 4, 0.85)' : 'rgba(234, 88, 12, 0.85)';

      ctx.save();
      ctx.strokeStyle = arcCol;
      ctx.lineWidth = 2.1;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(midX, midY, ex, ey);
      ctx.stroke();

      // Splash landing zone circle (shows blocked red tint if stopped by highWall!)
      ctx.fillStyle = wallHit ? 'rgba(220, 38, 38, 0.18)' : spec.mineLayer ? 'rgba(202, 138, 4, 0.12)' : 'rgba(234, 88, 12, 0.12)';
      ctx.strokeStyle = wallHit ? 'rgba(220, 38, 38, 0.9)' : arcCol;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(ex, ey, splashR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(ex - 7, ey);
      ctx.lineTo(ex + 7, ey);
      ctx.moveTo(ex, ey - 7);
      ctx.lineTo(ex, ey + 7);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const baseAngles = isTriple ? [aim - 0.17, aim, aim + 0.17] : [aim];
    const pelletCount = spec.pelletCount ?? 1;
    const spread = spec.pelletSpread ?? 0;
    const angles: number[] = [];
    for (const ba of baseAngles) {
      if (pelletCount > 1) {
        for (let p = 0; p < pelletCount; p++) {
          const frac = p / (pelletCount - 1) - 0.5;
          angles.push(ba + frac * spread);
        }
      } else if (spread > 0) {
        angles.push(ba - spread * 0.5, ba, ba + spread * 0.5);
      } else {
        angles.push(ba);
      }
    }
    const offsets = spec.dualBarrel ? [-5.5, 5.5] : [0];
    const reach = (spec.id === 'sniper' ? this.barrelLength + 8 : this.barrelLength) + 4;

    ctx.save();
    const baseColor =
      isMega
        ? '#DC2626'
        : spec.cryo
          ? '#06B6D4'
          : spec.incendiary
            ? '#F97316'
            : spec.id === 'shotgun'
              ? '#65A30D'
              : spec.id === 'gatling'
                ? '#0D9488'
                : spec.id === 'destroyer'
                  ? '#DC2626'
                  : spec.id === 'twin'
                    ? '#D97706'
                    : spec.id === 'hover'
                      ? '#0284C7'
                      : spec.id === 'juggernaut'
                        ? '#F59E0B'
                        : isGrim
                          ? '#E2E8F0'
                          : '#111111';

    ctx.strokeStyle = baseColor;
    ctx.lineCap = 'round';

    for (const ang of angles) {
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const perpX = -sinA;
      const perpY = cosA;

      for (const lat of offsets) {
        const startX = tank.x + perpX * lat + cosA * reach;
        const startY = tank.y + perpY * lat + sinA * reach;
        const maxLen = spec.id === 'destroyer' ? 740 : spec.id === 'hover' ? 560 : isTriple ? 460 : 680;
        const hit = raycastWalls(startX, startY, cosA * maxLen, sinA * maxLen, this.maze.walls, 4.5);
        const endX = hit ? hit.x : startX + cosA * maxLen;
        const endY = hit ? hit.y : startY + sinA * maxLen;

        ctx.globalAlpha = ang === aim ? (isGrim ? 0.58 : 0.44) : 0.28;
        ctx.lineWidth = isMega ? 3.2 : spec.id === 'destroyer' ? 2.8 : spec.id === 'juggernaut' ? 2.4 : spec.id === 'hover' ? 1.3 : 1.7;

        if (spec.id === 'destroyer') {
          ctx.setLineDash([12, 5]);
        } else if (spec.id === 'twin') {
          ctx.setLineDash([5, 4]);
        } else if (spec.id === 'juggernaut' || isMega) {
          ctx.setLineDash([8, 6]);
        } else if (spec.id === 'hover') {
          ctx.setLineDash([2, 4.5]);
        } else {
          ctx.setLineDash([2.5, 6.5]);
        }

        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // Impact reticle tuned to attack type
        if (hit) {
          ctx.setLineDash([]);
          ctx.globalAlpha = ang === aim ? 0.85 : 0.5;
          if (isMega) {
            ctx.strokeStyle = '#DC2626';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(endX, endY, 68, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          if (spec.id === 'destroyer' || spec.pierce) {
            // Piercing sharp diamond tip
            ctx.fillStyle = '#DC2626';
            ctx.save();
            ctx.translate(endX, endY);
            ctx.rotate(ang);
            ctx.beginPath();
            ctx.moveTo(6, 0);
            ctx.lineTo(0, -4.5);
            ctx.lineTo(-4, 0);
            ctx.lineTo(0, 4.5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          } else if (spec.id === 'hover') {
            ctx.strokeStyle = '#0284C7';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(endX, endY, 4.5, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.fillStyle = isMega ? '#DC2626' : tank.color;
            ctx.beginPath();
            ctx.arc(endX, endY, isMega ? 4 : 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = baseColor;
        }
      }
    }

    ctx.restore();
  }

  private drawLaserSight(ctx: CanvasRenderingContext2D, tank: Tank): void {
    const aim = tank.turretAngle;
    const spec = getTankClass(tank.tankClass);
    const isSniper = spec.id === 'sniper';
    const isTriple = tank.effects.tripleCharges > 0;
    const startDist = (isSniper ? this.barrelLength + 8 : this.barrelLength) + 4;
    const angles = isTriple ? [aim - 0.17, aim, aim + 0.17] : [aim];
    const col = isSniper ? '#8B5CF6' : '#059669';

    ctx.save();
    for (const ang of angles) {
      const startX = tank.x + Math.cos(ang) * startDist;
      const startY = tank.y + Math.sin(ang) * startDist;
      const pts = traceRicochetPath(startX, startY, ang, this.maze.walls, isSniper ? 3 : 2, isSniper ? 720 : 520, 4);

      ctx.globalAlpha = ang === aim ? 0.82 : 0.4;
      ctx.strokeStyle = col;
      ctx.lineWidth = isSniper ? 2.1 : 2.2;
      ctx.setLineDash(isSniper ? [14, 4, 2, 4] : [7, 7]);
      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = col;
      for (let i = 1; i < pts.length - 1; i++) {
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (pts.length > 1 && ang === aim) {
        const last = pts[pts.length - 1];
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(last.x, last.y, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(last.x - 10, last.y);
        ctx.lineTo(last.x + 10, last.y);
        ctx.moveTo(last.x, last.y - 10);
        ctx.lineTo(last.x, last.y + 10);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawPowerUp(ctx: CanvasRenderingContext2D, p: PowerUpItem): void {
    const meta = POWERUP_META[p.type];
    const isGrim = this.config.graphicsMode === 'grim';
    const scaleIn = Math.min(1, p.age / 0.22);
    const bob = Math.sin(p.bobPhase) * 2.2;

    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.scale(scaleIn, scaleIn);

    // Subtle crisp offset shadow
    ctx.fillStyle = isGrim ? 'rgba(0, 0, 0, 0.42)' : 'rgba(17, 17, 17, 0.16)';
    ctx.beginPath();
    ctx.roundRect(-13, -11, 30, 30, isGrim ? 5 : 7);
    ctx.fill();

    // Crate body (steel/olive military supply crate in battlefield mode)
    ctx.fillStyle = meta.bg;
    ctx.strokeStyle = isGrim ? '#2c332d' : '#111111';
    ctx.lineWidth = isGrim ? 2.6 : 2.2;
    ctx.beginPath();
    ctx.roundRect(-15, -15, 30, 30, isGrim ? 5 : 7);
    ctx.fill();
    ctx.stroke();

    if (isGrim) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-12, -12, 24, 24);
      ctx.fillStyle = '#334155';
      for (const cx of [-11.5, 11.5]) {
        for (const cy of [-11.5, 11.5]) {
          ctx.beginPath();
          ctx.arc(cx, cy, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Icon glyph
    ctx.strokeStyle = meta.color;
    ctx.fillStyle = meta.color;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    switch (p.type) {
      case 'shield':
        ctx.beginPath();
        ctx.moveTo(0, -8.5);
        ctx.lineTo(7.5, -5);
        ctx.lineTo(6.5, 3);
        ctx.lineTo(0, 9);
        ctx.lineTo(-6.5, 3);
        ctx.lineTo(-7.5, -5);
        ctx.closePath();
        ctx.stroke();
        break;
      case 'speed':
        ctx.beginPath();
        ctx.moveTo(1.5, -8.5);
        ctx.lineTo(-5.5, 1);
        ctx.lineTo(0, 1);
        ctx.lineTo(-1.5, 8.5);
        ctx.lineTo(5.5, -1);
        ctx.lineTo(0, -1);
        ctx.closePath();
        ctx.fill();
        break;
      case 'triple':
        for (const ox of [-6, 0, 6]) {
          ctx.beginPath();
          ctx.arc(ox, ox === 0 ? -3 : 3, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      case 'rapid':
        for (const oy of [-4, 3]) {
          ctx.beginPath();
          ctx.moveTo(-6, oy + 2);
          ctx.lineTo(0, oy - 3.5);
          ctx.lineTo(6, oy + 2);
          ctx.stroke();
        }
        break;
      case 'laser':
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(9, 0);
        ctx.moveTo(0, -9);
        ctx.lineTo(0, 9);
        ctx.stroke();
        break;
      case 'mega':
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.stroke();
        break;
    }

    ctx.restore();
  }

  private drawBullet(ctx: CanvasRenderingContext2D, b: Bullet): void {
    const isGrim = this.config.graphicsMode === 'grim';
    const z = b.lobZ ?? 0;

    if (b.trail.length > 1 && !b.lobbing && !b.incendiary && !b.isRocket) {
      ctx.save();
      const isTracer = b.weaponKind === 'tracer';
      const isPellet = b.weaponKind === 'pellet';
      ctx.strokeStyle = b.isMega
        ? 'rgba(220, 38, 38, 0.35)'
        : isTracer
          ? `${b.color}95`
          : isPellet
            ? `${b.color}60`
            : `${b.color}55`;
      ctx.lineWidth = isTracer ? b.radius * 0.9 : isPellet ? b.radius * 1.05 : b.radius * 1.45;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      b.trail.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Dynamic ground shadow under airborne lobbing shells (shrinks cleanly at peak altitude!)
    if (z > 1) {
      const shScale = Math.max(0.55, 1 - z / 95);
      ctx.save();
      ctx.fillStyle = isGrim ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 4, b.radius * 1.15 * shScale, b.radius * 0.65 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(b.x, b.y - z);
    if (isGrim) {
      ctx.shadowColor = b.bounces === b.maxBounces && !b.incendiary ? '#EF4444' : b.color;
      ctx.shadowBlur = b.incendiary ? 16 : 10;
    }
    const drawR = b.isMine ? b.radius * 1.25 : b.radius * (1 + z * 0.012);

    // Armed proximity mine (Сапер: cloaks semi-invisible to enemies after 1.5s!)
    if (b.isMine && b.mineArmed) {
      const playerTank = this.tanks.find((t) => t.isPlayer);
      const isEnemyMine =
        playerTank &&
        b.ownerId !== playerTank.id &&
        !(this.config.mode === 'teams' && b.ownerTeamId === playerTank.teamId);
      const isCloaked = (b.cloakAge ?? 0) >= 1.5;
      if (isEnemyMine && isCloaked) {
        ctx.globalAlpha = 0.14;
      } else if (isCloaked) {
        ctx.globalAlpha = 0.52;
      }
      const pulse = 0.5 + 0.5 * Math.sin(this.matchTime * 12 + b.id);
      ctx.strokeStyle = pulse > 0.5 ? 'rgba(239, 68, 68, 0.42)' : 'rgba(250, 204, 21, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, drawR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pulse > 0.5 ? '#EF4444' : '#FACC15';
      ctx.beginPath();
      ctx.arc(0, 0, drawR * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Harpoon cable back to shooter + barbed spearhead (Арбалетник)
    if (b.isHarpoon) {
      const owner = this.tanks.find((t) => t.id === b.ownerId && t.alive);
      if (owner) {
        ctx.save();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 2]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(owner.x - b.x, owner.y - b.y);
        ctx.stroke();
        ctx.restore();
      }
      ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-1, 0);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Spinning steel Boomerang / Buzzsaw disc
    if (b.isBoomerang || b.isSawDisc) {
      ctx.rotate(this.matchTime * 18);
      ctx.fillStyle = b.isSawDisc ? '#F43F5E' : '#38BDF8';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      const r = drawR * 1.35;
      ctx.beginPath();
      const teeth = b.isSawDisc ? 8 : 3;
      for (let k = 0; k < teeth * 2; k++) {
        const a = (Math.PI * 2 * k) / (teeth * 2);
        const rad = k % 2 === 0 ? r : r * 0.56;
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Purple Gravity Singularity Orb (Гравитон)
    if (b.isGravityOrb) {
      const r = drawR * 1.45;
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.2);
      g.addColorStop(0, '#1E1B4B');
      g.addColorStop(0.55, 'rgba(147, 51, 234, 0.88)');
      g.addColorStop(1, 'rgba(147, 51, 234, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E9D5FF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Layered billowing flame fireball (matches TankPreviewCard flamethrower cone)
    if (b.incendiary) {
      const lifeRatio = b.maxLife ? Math.min(1, b.age / b.maxLife) : 0;
      const r = drawR * (0.95 + lifeRatio * 1.55);
      const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
      grad.addColorStop(0, `rgba(254, 240, 138, ${0.95 * (1 - lifeRatio * 0.55)})`);
      grad.addColorStop(0.45, `rgba(249, 115, 22, ${0.86 * (1 - lifeRatio * 0.62)})`);
      grad.addColorStop(0.82, `rgba(220, 38, 38, ${0.52 * (1 - lifeRatio * 0.78)})`);
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Homing rocket silhouette with fins & thruster glow
    if (b.isRocket) {
      const ang = Math.atan2(b.vy, b.vx);
      ctx.rotate(ang);
      const fl = 4 + Math.random() * 5;
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-drawR * 1.1, -2.5);
      ctx.lineTo(-drawR * 1.1 - fl, 0);
      ctx.lineTo(-drawR * 1.1, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.fillRect(-drawR * 1.2, -drawR * 0.95, drawR * 0.9, drawR * 1.9);
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-drawR * 0.9, -drawR * 0.55, drawR * 1.6, drawR * 1.1, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.moveTo(drawR * 1.65, 0);
      ctx.lineTo(drawR * 0.5, -drawR * 0.62);
      ctx.lineTo(drawR * 0.5, drawR * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Gatling rapid glowing tracer stream (sleek bright dot/bolt matching TankPreviewCard)
    if (b.weaponKind === 'tracer') {
      const ang = Math.atan2(b.vy, b.vx);
      ctx.rotate(ang);
      const len = drawR * 3.2;
      const grad = ctx.createLinearGradient(-len * 0.65, 0, len * 0.55, 0);
      grad.addColorStop(0, `${b.color}00`);
      grad.addColorStop(0.55, b.color);
      grad.addColorStop(1, '#FEF9C3');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(-len * 0.65, -drawR * 0.52, len * 1.2, drawR * 1.04, drawR * 0.5);
      ctx.fill();
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(len * 0.36, 0, drawR * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(len * 0.44, 0, drawR * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Shotgun bright fanning buckshot pellet with fade-out near end of range
    if (b.weaponKind === 'pellet') {
      const lifeRatio = b.maxLife ? Math.min(1, b.age / b.maxLife) : 0;
      const ang = Math.atan2(b.vy, b.vx);
      ctx.globalAlpha = Math.max(0.22, 1 - lifeRatio * 0.72);
      ctx.rotate(ang);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, drawR * 1.35, drawR * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(drawR * 0.35, 0, drawR * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Elongated high-velocity sniper / destroyer slug
    if (b.weaponKind === 'slug') {
      const ang = Math.atan2(b.vy, b.vx);
      ctx.rotate(ang);
      const len = drawR * 3.2;
      const wid = drawR * 0.95;
      ctx.fillStyle = b.color;
      ctx.strokeStyle = isGrim ? '#F8FAFC' : '#111111';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-len * 0.5, -wid * 0.5, len, wid, wid * 0.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, -wid * 0.22, len * 0.38, wid * 0.44);
      ctx.restore();
      return;
    }

    // Crystalline frost orb/shard (matches TankPreviewCard cyan cryo round)
    if (b.weaponKind === 'frost') {
      const ang = Math.atan2(b.vy, b.vx);
      ctx.rotate(ang);
      ctx.fillStyle = '#06B6D4';
      ctx.strokeStyle = '#083344';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, drawR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#CFFAFE';
      ctx.beginPath();
      ctx.moveTo(drawR * 0.75, 0);
      ctx.lineTo(0, -drawR * 0.5);
      ctx.lineTo(-drawR * 0.65, 0);
      ctx.lineTo(0, drawR * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.fillStyle = b.bounces === b.maxBounces && !b.lobbing && !b.cryo ? '#EF4444' : b.color;
    ctx.strokeStyle = isGrim ? '#E2E8F0' : '#111111';
    ctx.lineWidth = b.isMega ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, drawR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-drawR * 0.28, -drawR * 0.28, drawR * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawTank(ctx: CanvasRenderingContext2D, tank: Tank): void {
    const spec = getTankClass(tank.tankClass);
    const isGrim = this.config.graphicsMode === 'grim';
    const blink =
      tank.spawnProtectTimer > 0 && Math.floor(tank.spawnProtectTimer * 12) % 2 === 0;
    const strokeCol = isGrim ? '#020617' : '#111111';

    if (isGrim) {
      // Active speed aura drawn underneath detailed military tank
      if (tank.effects.speedTimer > 0) {
        ctx.save();
        ctx.translate(tank.x, tank.y);
        if (blink) ctx.globalAlpha = 0.55;
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, tank.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      drawDetailedTank(ctx, {
        x: tank.x,
        y: tank.y,
        hullAngle: tank.angle,
        turretAngle: tank.turretAngle,
        radius: tank.radius,
        tankClass: tank.tankClass,
        color: tank.color,
        darkColor: tank.darkColor,
        recoil: tank.recoil,
        isPlayer: tank.isPlayer,
        blink,
        timeSec: this.matchTime,
      });

      ctx.save();
      ctx.translate(tank.x, tank.y);
      if (blink) ctx.globalAlpha = 0.55;
    } else {
      ctx.save();
      ctx.translate(tank.x, tank.y);

      if (blink) ctx.globalAlpha = 0.55;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(2.5, spec.flying ? 8 : 3.5, tank.radius + 1, tank.radius - 1, tank.angle, 0, Math.PI * 2);
      ctx.fill();

      // Active Speed aura
      if (tank.effects.speedTimer > 0) {
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, tank.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // --- HULL LAYER (rotated by tank.angle) ---
      ctx.save();
      ctx.rotate(tank.angle);

      if (spec.id === 'hover') {
        // Sleek flying wedge drone
        ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
        ctx.beginPath();
        ctx.arc(-12, 0, 7 + Math.sin(performance.now() * 0.02) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = tank.color;
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-12, -13);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-12, 13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        const rScale = tank.radius / 17;
        // Twin treads
        ctx.fillStyle = '#1F2937';
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 1.6;
        const treadW = spec.id === 'juggernaut' ? 9.5 : 7.6;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.roundRect(-16 * rScale, side * 11 * rScale - treadW / 2, 32 * rScale, treadW, 2.5);
          ctx.fill();
          ctx.stroke();
        }

        // Hull body
        ctx.fillStyle = tank.color;
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        if (spec.id === 'destroyer') {
          ctx.moveTo(17, -9);
          ctx.lineTo(17, 9);
          ctx.lineTo(-14, 13);
          ctx.lineTo(-16, -13);
          ctx.closePath();
        } else {
          ctx.roundRect(-14 * rScale, -10.5 * rScale, 28 * rScale, 21 * rScale, 4);
        }
        ctx.fill();
        ctx.stroke();

        // Front directional highlight stripe
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.fillRect(6 * rScale, -8.5 * rScale, 5 * rScale, 17 * rScale);
      }

      ctx.restore();

      // --- TURRET LAYER (rotated independently by tank.turretAngle!) ---
      ctx.save();
      ctx.rotate(tank.turretAngle);

      const barrelX = 4 - tank.recoil;
      ctx.fillStyle = tank.darkColor;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2.1;

      if (spec.dualBarrel) {
        for (const oy of [-5.2, 5.2]) {
          ctx.beginPath();
          ctx.roundRect(barrelX, oy - 2.9, this.barrelLength - 2, 5.8, 1.5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = strokeCol;
          ctx.fillRect(barrelX + this.barrelLength - 5, oy - 3.3, 4, 6.6);
          ctx.fillStyle = tank.darkColor;
        }
      } else if (spec.id === 'sniper') {
        ctx.beginPath();
        ctx.roundRect(barrelX, -2.8, this.barrelLength + 8, 5.6, 1.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#A78BFA';
        ctx.fillRect(barrelX + 8, -1.2, this.barrelLength - 2, 2.4);
      } else if (spec.id === 'mortar') {
        ctx.beginPath();
        ctx.roundRect(barrelX - 2, -6.5, this.barrelLength - 6, 13, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = strokeCol;
        ctx.fillRect(barrelX + this.barrelLength - 11, -7.2, 4.5, 14.4);
      } else if (spec.id === 'destroyer') {
        ctx.beginPath();
        ctx.roundRect(barrelX + 2, -5.2, this.barrelLength + 1, 10.4, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = strokeCol;
        ctx.fillRect(barrelX + this.barrelLength - 1, -6.2, 5.5, 12.4);
      } else {
        const bThick = spec.id === 'juggernaut' ? 10 : 8;
        ctx.beginPath();
        ctx.roundRect(barrelX, -bThick / 2, this.barrelLength - 2, bThick, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = strokeCol;
        ctx.fillRect(barrelX + this.barrelLength - 5, -bThick / 2 - 0.8, 4.5, bThick + 1.6);
      }

      // Turret dome
      ctx.fillStyle = tank.color;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      if (spec.id === 'destroyer') {
        ctx.roundRect(-8, -7.5, 14, 15, 3);
      } else if (spec.id === 'juggernaut') {
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
      } else {
        ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();

      if (tank.isPlayer) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // Active Shield ring
    if (tank.effects.shield) {
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = 3;
      ctx.fillStyle = 'rgba(59, 130, 246, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, tank.radius + 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Active Cryo slow frost ring & solid frozen ice block (Айсберг 3-hit freeze!)
    if ((tank.effects.frozenTimer ?? 0) > 0) {
      ctx.fillStyle = 'rgba(103, 232, 249, 0.45)';
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-tank.radius - 4, -tank.radius - 4, (tank.radius + 4) * 2, (tank.radius + 4) * 2, 5);
      ctx.fill();
      ctx.stroke();
    } else if ((tank.effects.slowTimer ?? 0) > 0) {
      ctx.strokeStyle = '#06B6D4';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, tank.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Бастіон frontal steel shield arc
    if (spec.frontalShield) {
      ctx.save();
      ctx.rotate(tank.angle);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, tank.radius + 5, -1.0, 1.0);
      ctx.stroke();
      ctx.restore();
    }

    // Таран-Пили spinning frontal buzzsaw blade
    if (spec.attackMechanic === 'buzzsaw') {
      ctx.save();
      ctx.rotate(tank.angle);
      ctx.translate(tank.radius + 9, 0);
      ctx.rotate(tank.sawAngle ?? 0);
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = (Math.PI * 2 * k) / 16;
        const r = k % 2 === 0 ? 11 : 7;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Дрон-Носій 2 orbiting allied mini-tank drones
    if (spec.attackMechanic === 'drone_carrier') {
      for (let dIdx = 0; dIdx < 2; dIdx++) {
        const oa = (tank.droneOrbitAngle ?? 0) + dIdx * Math.PI;
        const dx = Math.cos(oa) * (tank.radius + 17);
        const dy = Math.sin(oa) * (tank.radius + 17);
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(oa + Math.PI * 0.5);
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-6, -4.5, 12, 9, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(2, -1.5, 6, 3);
        ctx.restore();
      }
    }

    // Charge gauge ring for Титан & Світлонос
    if ((tank.chargeHeld ?? 0) > 0.05 && spec.chargeTime) {
      const frac = Math.min(1, (tank.chargeHeld ?? 0) / spec.chargeTime);
      ctx.strokeStyle = spec.attackMechanic === 'charge_laser' ? '#10B981' : '#F59E0B';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, tank.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
    }

    // Smooth HP bar under every tank scaled cleanly for 10× HP values
    if (tank.maxHp > 1) {
      const barW = Math.min(48, Math.max(26, 20 + tank.maxHp * 0.42));
      const barH = 4.5;
      const bx = -barW / 2;
      const by = tank.radius + 6;
      const ratio = Math.max(0, Math.min(1, tank.hp / tank.maxHp));
      ctx.fillStyle = isGrim ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.92)';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx - 1, by - 1, barW + 2, barH + 2, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isGrim ? 'rgba(71, 85, 105, 0.45)' : 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(bx, by, barW, barH);
      const fillCol = ratio > 0.6 ? '#22C55E' : ratio > 0.34 ? '#F59E0B' : '#EF4444';
      ctx.fillStyle = fillCol;
      ctx.fillRect(bx, by, barW * ratio, barH);

      // Subtle 10-HP tick dividers
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      for (let hpMark = 10; hpMark < tank.maxHp; hpMark += 10) {
        const tx = bx + (hpMark / tank.maxHp) * barW;
        ctx.fillRect(tx, by, 1, barH);
      }
    }

    // Floating crisp marker above player tank
    if (tank.isPlayer && this.state === 'PLAYING') {
      ctx.fillStyle = isGrim ? '#FFFFFF' : '#111111';
      ctx.beginPath();
      ctx.moveTo(0, -tank.radius - 6);
      ctx.lineTo(-5.5, -tank.radius - 13);
      ctx.lineTo(5.5, -tank.radius - 13);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = isGrim ? '#0F172A' : '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, -tank.radius - 7.8);
      ctx.lineTo(-3.2, -tank.radius - 11.8);
      ctx.lineTo(3.2, -tank.radius - 11.8);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      const progress = 1 - alpha;
      ctx.save();
      if (p.shape === 'ring') {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4 * alpha + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, p.size * progress), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'flame') {
        const r = Math.max(2, p.size * (0.75 + progress * 1.25));
        const grad = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r);
        grad.addColorStop(0, `rgba(254, 240, 138, ${0.9 * alpha})`);
        grad.addColorStop(0.5, `rgba(249, 115, 22, ${0.78 * alpha})`);
        grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'flash') {
        const r = Math.max(2, p.size * (0.65 + alpha * 0.55));
        const grad = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r);
        grad.addColorStop(0, `rgba(254, 249, 195, ${0.92 * alpha})`);
        grad.addColorStop(0.6, `rgba(249, 115, 22, ${0.45 * alpha})`);
        grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'smoke') {
        ctx.globalAlpha = alpha * 0.45;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.8 + progress * 1.1), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'rect') {
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size);
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(14 * ft.scale)}px "Rubik", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  private emitHud(): void {
    const player = this.tanks.find((t) => t.isPlayer);
    let scoreboard: HudScoreEntry[] = [];
    let standings: HudScoreEntry[] = [];

    if (this.config.mode === 'ffa') {
      scoreboard = this.tanks
        .map((t) => ({
          id: t.id,
          name: t.name,
          color: t.color,
          score: t.score,
          alive: t.alive,
          isPlayer: t.isPlayer,
          teamId: t.teamId,
          kills: t.kills,
          deaths: t.deaths,
          friendlyHits: t.friendlyHits,
        }))
        .sort((a, b) => b.score - a.score || b.kills - a.kills || (a.isPlayer ? -1 : 1));
      standings = scoreboard;
    } else {
      scoreboard = Array.from(this.teamScores.entries())
        .map(([teamId, st]) => {
          const pal = TEAM_PALETTES[teamId % TEAM_PALETTES.length];
          const members = this.tanks.filter((t) => t.teamId === teamId);
          return {
            id: `team_${teamId}`,
            name: pal.name,
            color: pal.color,
            score: st.score,
            alive: members.some((m) => m.alive),
            isPlayer: teamId === 0,
            teamId,
            kills: st.kills,
            deaths: st.deaths,
            friendlyHits: st.friendlyHits,
            memberCount: members.length,
            aliveCount: members.filter((m) => m.alive).length,
          };
        })
        .sort((a, b) => b.score - a.score || b.kills - a.kills || a.teamId - b.teamId);
      standings = [...this.tanks]
        .map((t) => ({
          id: t.id,
          name: t.name,
          color: t.color,
          score: t.score,
          alive: t.alive,
          isPlayer: t.isPlayer,
          teamId: t.teamId,
          kills: t.kills,
          deaths: t.deaths,
          friendlyHits: t.friendlyHits,
        }))
        .sort((a, b) => b.score - a.score || b.kills - a.kills);
    }

    const reloadDur =
      player && player.effects.rapidTimer > 0 ? this.baseReloadTime * 0.45 : this.baseReloadTime;

    this.callbacks.onHudUpdate({
      mode: this.config.mode,
      rule: this.config.rule,
      targetScore: this.config.targetScore,
      roundNumber: this.roundNumber,
      roundBanner: this.roundBanner,
      scoreboard,
      playerAmmo: player ? player.ammo : 0,
      playerMaxAmmo: player ? player.maxAmmo : this.baseMaxAmmo,
      playerAlive: player ? player.alive : false,
      playerRespawn: player ? Math.max(0, player.respawnTimer) : 0,
      playerReloadProgress: player ? Math.min(1, player.reloadTimer / reloadDur) : 0,
      playerEffects: player ? { ...player.effects } : this.emptyEffects(),
      playerScore: player ? player.score : 0,
      playerKills: player ? player.kills : 0,
      playerDeaths: player ? player.deaths : 0,
      playerFriendlyHits: player ? player.friendlyHits : 0,
      winnerId: this.winnerId,
      winnerName: this.winnerName,
      winnerColor: this.winnerColor,
      winnerIsPlayerTeam: this.winnerIsPlayerTeam,
      standings,
      matchTime: this.matchTime,
      playerControlHint: 'WASD / Стрілки · Миша · Пробіл',
      playerTankClass: player ? player.tankClass : 'standard',
      playerHp: player ? player.hp : 1,
      playerMaxHp: player ? player.maxHp : 1,
    });
  }
}
