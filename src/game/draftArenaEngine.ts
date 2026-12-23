import { soundEngine } from './audio';
import {
  ARENA_BATTLEFIELD_PALETTE,
  drawBattlefieldAtmosphere,
  drawDetailedTank,
  paintBattlefieldFloor,
} from './battlefieldArt';
import {
  DraftArenaInstance,
  DraftMultiPickMode,
  DraftSlotConfig,
  DraftSubMode,
  DraftVoxelBlock,
  generateDraftArena,
  isDraftTeamMode,
} from './draftArenas';
import {
  chooseSmartBotCard,
  DRAFT_CARD_MAP,
  DraftCard,
  rollDraftCardOffers,
} from './draftCards';
import {
  normalizeAngle,
  pointToSegmentDistSq,
  raycastWalls,
  resolveCircleRect,
} from './physics';
import { ParticleIntensity, ShieldKeyOption } from './playerMeta';
import { SeededRng } from './rng';
import { GraphicsMode, turnTowardAngle } from './tankClasses';
import {
  BotDifficulty,
  FFA_PALETTES,
  FloatingText,
  GameState,
  Particle,
  TEAM_PALETTES,
  TouchInputState,
  WallRect,
} from './types';
import {
  buildVoxelBulletRects,
  buildVoxelTankRects,
  carveVoxelHole,
  DebrisParticle,
  drawDebrisParticles,
  drawVoxelWall,
  drawVoxelWallShadow,
  getMaterialDebrisColor,
  hasAnySolidVoxel,
  VoxelSpecialEvent,
} from './voxelWalls';

export interface DraftMatchConfig {
  subMode: DraftSubMode;
  friendlyFire: boolean;
  targetScore: number; // points to win match (default 5)
  winsPerPoint: number; // round wins required to earn 1 point & trigger opponent card draft (default 2)
  cardsPerDraft: number; // how many cards each drafting player picks when opponent scores 1 point (default 1)
  offerCount: number; // how many cards are shown to pick from (default 5)
  multiPickMode: DraftMultiPickMode; // 'same_hand' = pick from same offered hand, 'new_hand' = fresh hand per pick
  slots: DraftSlotConfig[];
  seed: string;
  graphicsMode: GraphicsMode;
  autoHullTurn: boolean;
  localPlayerSlotId?: string | null; // null => Spectator mode
  isMultiplayer?: boolean;
  isMultiplayerHost?: boolean;
}

export interface DraftTankBuild {
  maxHp: number;
  shieldMax: number;
  damage: number;
  maxAmmo: number;
  reloadTime: number;
  fireRate: number;
  moveSpeed: number;
  bulletSpeed: number;
  bulletSize: number;
  bulletRange: number;
  turretTraverse: number;
  spreadRad: number;
  extraBullets: number;
  ricochet: number;
  pierce: number;
  homing: number;
  splashRadius: number;
  armor: number;
  critChance: number;
  hitboxScale: number;
  recoilKnockback: number;
  ffMult: number;
  blockCd: number;
  blockDuration: number;
  blockSizeMult: number;
  maxBlockCharges: number;
  flags: Set<string>;
}

interface DraftTank {
  id: string;
  slotId: string;
  name: string;
  teamId: number;
  role: 'human' | 'bot';
  isLocalHuman: boolean;
  remotePlayerId: string | null;
  botDifficulty: BotDifficulty;
  color: string;
  darkColor: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  turretAngle: number;
  radius: number;
  alive: boolean;
  hp: number;
  maxHp: number;
  shieldHp: number;
  shieldMax: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadTimer: number;
  reloadDuration: number;
  cooldown: number;
  recoil: number;
  // Draft cards & score
  cardIds: number[];
  extraPicksNext: number;
  lossesCount: number;
  kills: number;
  deaths: number;
  roundShotsFired: number;
  roundShotsHit: number;
  shotIndexInMag: number;
  totalShotsFired: number;
  build: DraftTankBuild;
  // Combat states
  dashCooldown: number;
  dashCharges: number;
  dashTimer: number;
  blockActiveTimer: number;
  blockCooldown: number;
  blockCdMax: number;
  blockCharges: number;
  blockMaxCharges: number;
  blockBlockedCount: number;
  blockEmpowered: boolean;
  empowerNextShot: boolean;
  heavyCounterReady: boolean;
  emergencySaveUsed: boolean;
  echoBlockTimer: number;
  chargeDashTimer: number;
  sawOrbTimer: number;
  sawOrbAngle: number;
  laserWardTimer: number;
  abyssalStandTimer: number;
  silenceTimer: number;
  dashBoostTimer: number;
  cryoTempShieldTimer: number;
  cryoTempShieldAmt: number;
  trapHitCooldown: number;
  invulnTimer: number;
  cheatDeathUsed: boolean;
  firstHitAbsorbed: boolean;
  reviveUsed: boolean;
  reviveProgress: number;
  burnTimer: number;
  burnTick: number;
  burnOwnerId: string | null;
  cryoTimer: number;
  cryoHits: number;
  frozenTimer: number;
  empTimer: number;
  turretStunTimer: number;
  corrodedArmor: number;
  markedTimer: number;
  markedByTeam: number;
  idleTimer: number;
  postReloadBoostTimer: number;
  hitSpeedStacks: number;
  hitSpeedTimer: number;
  grazeBoostTimer: number;
  allyKillBoostTimer: number;
  allyOverclockTimer: number;
  allyDashBoostTimer: number;
  overchargeHeld: number;
  wasFireHeld: boolean;
  teslaTimer: number;
  staticDist: number;
  staticCharged: boolean;
  medicDroneAngle: number;
  medicDroneTimer: number;
  deathX: number;
  deathY: number;
  // AI state
  aiAvoidSide: number;
  aiAvoidTimer: number;
  aiStrafeSign: number;
  aiStrafeTimer: number;
  aiShotDelay: number;
  aiStuckTimer: number;
  aiLastX: number;
  aiLastY: number;
  aiDebugRays?: Array<{ x2: number; y2: number; blocked: boolean; chosen: boolean }>;
}

interface DraftBullet {
  id: number;
  ownerId: string;
  ownerTeamId: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  bounces: number;
  maxBounces: number;
  pierceLeft: number;
  wallPhaseLeft: number;
  age: number;
  maxAge: number;
  color: string;
  trail: Array<{ x: number; y: number }>;
  hitIds: Set<string>;
  homing: number;
  splashRadius: number;
  ffMult: number;
  originX: number;
  originY: number;
  flags: Set<string>;
  // Special trajectories
  wavePhase: number;
  zigzagTimer: number;
  boomerangReturning: boolean;
  orbitalTimer: number;
  orbitalAngle: number;
  splitDone: boolean;
  lobbing: boolean;
  lobDuration: number;
  skyDropDelay: number;
  skyTargetX: number;
  skyTargetY: number;
  stuckTargetId: string | null;
  stuckTimer: number;
  rotorTimer: number;
  echoSpawned: boolean;
  freezeTimer?: number;
  empowerOnHit?: boolean;
  mirrorSplitDone?: boolean;
  tpCooldown?: number;
}

interface DraftHazard {
  x: number;
  y: number;
  radius: number;
  kind:
    | 'fire'
    | 'acid'
    | 'oil'
    | 'smoke'
    | 'poison'
    | 'cryo_mine'
    | 'ice_wall'
    | 'heal_field'
    | 'static_field'
    | 'supernova'
    | 'mine'
    | 'decoy'
    | 'turret_guard';
  ownerId: string;
  ownerTeamId: number;
  life: number;
  maxLife: number;
  damage: number;
  angle?: number;
  fireTimer?: number;
  pulseDone?: boolean;
  color?: string;
}

interface DraftBeamFx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  life: number;
  maxLife: number;
}

export type DraftPhase = 'COMBAT' | 'ROUND_END' | 'DRAFT' | 'MATCH_OVER';

export interface DraftParticipantSummary {
  id: string;
  slotId: string;
  name: string;
  teamId: number;
  role: 'human' | 'bot';
  isLocalHuman: boolean;
  color: string;
  alive: boolean;
  hp: number;
  maxHp: number;
  shieldHp: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  kills: number;
  deaths: number;
  score: number;
  roundWins: number;
  cardIds: number[];
}

export interface DraftPickSlotState {
  tankId: string;
  name: string;
  color: string;
  teamId: number;
  role: 'human' | 'bot';
  isLocalHuman: boolean;
  offers: DraftCard[];
  picksRemaining: number;
  totalPicks: number;
  pickedCardIds: number[];
  done: boolean;
  botPickCountdown: number;
}

export interface DraftHudSnapshot {
  phase: DraftPhase;
  subMode: DraftSubMode;
  isTeamMode: boolean;
  friendlyFire: boolean;
  roundNumber: number;
  targetScore: number;
  winsPerPoint: number;
  cardsPerDraft: number;
  offerCount: number;
  multiPickMode: DraftMultiPickMode;
  arenaName: string;
  isSpectator: boolean;
  timeScale: number;
  roundBanner: string | null;
  roundWinnerLabel: string | null;
  roundWinnerColor: string | null;
  pointScorerLabel: string | null;
  matchWinnerLabel: string | null;
  matchWinnerColor: string | null;
  teamScores: Array<{
    teamId: number;
    name: string;
    color: string;
    score: number;
    roundWins: number;
    aliveCount: number;
    totalCount: number;
  }>;
  participants: DraftParticipantSummary[];
  localTank: {
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    shieldHp: number;
    shieldMax: number;
    ammo: number;
    maxAmmo: number;
    reloading: boolean;
    reloadProgress: number;
    alive: boolean;
    hasBlock: boolean;
    hasDash: boolean;
    abilityReady: boolean;
    abilityCooldown: number;
    blockActive: boolean;
    blockCooldown: number;
    blockCdMax: number;
    blockCharges: number;
    blockMaxCharges: number;
    shieldKey: ShieldKeyOption;
    damage: number;
    moveSpeed: number;
    turretTraverse: number;
    ricochet: number;
    cardIds: number[];
  } | null;
  draftState: {
    active: boolean;
    multiPickMode: DraftMultiPickMode;
    offerCount: number;
    pointScorerLabel: string | null;
    queue: DraftPickSlotState[];
    recentPickLog: Array<{ tankName: string; color: string; card: DraftCard }>;
  } | null;
}

export interface DraftRemoteTankPacket {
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
}

export interface DraftEngineCallbacks {
  onHudUpdate: (snap: DraftHudSnapshot) => void;
  onStateChange: (state: GameState) => void;
  onMultiplayerLocalSync?: (pkt: DraftRemoteTankPacket) => void;
  onMultiplayerLocalFire?: (tankId: string, angle: number, x: number, y: number) => void;
  onMultiplayerPickCard?: (tankId: string, cardId: number) => void;
}

// =========================================================================
// EQUAL ROUND-1 BASELINE CONSTANTS (Absolute parity on Round 1!)
// =========================================================================
const BASE_HP = 100;
const BASE_DAMAGE = 28;
const BASE_AMMO = 3; // Exactly 3 shells in magazine!
const BASE_RELOAD_TIME = 1.55; // Full magazine reload!
const BASE_FIRE_RATE = 2.8;
const BASE_MOVE_SPEED = 175;
const BASE_BULLET_SPEED = 420;
const BASE_BULLET_SIZE = 5.5;
const BASE_BULLET_RANGE = 2.2; // seconds of flight
const BASE_TURRET_TRAVERSE = 5.4; // rad/s baseline (= 1.00x)
const BASE_TANK_RADIUS = 16;
const BASE_BLOCK_CD = 2.6; // Baseline PC Shield cooldown
const BASE_BLOCK_DURATION = 0.48; // Baseline PC Shield active window

function computeBuildFromCards(cardIds: number[], lossesCount: number): DraftTankBuild {
  let damagePct = 0;
  let maxAmmo = BASE_AMMO;
  let doubleAmmoCount = 0;
  let reloadAdd = 0;
  let reloadMult = 1;
  let fireRatePct = 0;
  let spreadPct = 0;
  let extraBullets = 0;
  let pierce = 0;
  let bulletSpeedPct = 0;
  let bulletSizePct = 0;
  let bulletSizeMult = 1;
  let rangePct = 0;
  let ricochet = 0; // Starts at STRICTLY 0!
  let maxHpPct = 0;
  let maxHpAdd = 0;
  let moveSpeedPct = 0;
  let turretTraversePct = 0;
  let recoilKnockback = 0;
  let splashRadius = 0;
  let splashMult = 1;
  let homing = 0;
  let armor = 0;
  let critChance = 0;
  let hitboxScalePct = 0;
  let shieldMax = 0;
  let ffMult = 1;
  let blockCdAdd = 0;
  let blockCdPct = 0;
  let blockDurPct = 0;
  let blockSizePct = 0;
  const flags = new Set<string>();

  for (const id of cardIds) {
    const card = DRAFT_CARD_MAP.get(id);
    if (!card) continue;
    const e = card.effect;
    if (e.damagePct) damagePct += e.damagePct;
    if (e.maxAmmoAdd) maxAmmo += e.maxAmmoAdd;
    if (e.doubleAmmo) doubleAmmoCount += 1;
    if (e.reloadAddSec) reloadAdd += e.reloadAddSec;
    if (e.reloadMult) reloadMult *= e.reloadMult;
    if (e.fireRatePct) fireRatePct += e.fireRatePct;
    if (e.spreadPct) spreadPct += e.spreadPct;
    if (e.extraBullets) extraBullets += e.extraBullets;
    if (e.pierceAdd) pierce += e.pierceAdd;
    if (e.bulletSpeedPct) bulletSpeedPct += e.bulletSpeedPct;
    if (e.bulletSizePct) bulletSizePct += e.bulletSizePct;
    if (e.bulletSizeMult) bulletSizeMult *= e.bulletSizeMult;
    if (e.rangePct) rangePct += e.rangePct;
    if (e.ricochetAdd) ricochet += e.ricochetAdd;
    if (e.maxHpPct) maxHpPct += e.maxHpPct;
    if (e.maxHpAdd) maxHpAdd += e.maxHpAdd;
    if (e.moveSpeedPct) moveSpeedPct += e.moveSpeedPct;
    if (e.turretTraversePct) turretTraversePct += e.turretTraversePct;
    if (e.recoilKnockback) recoilKnockback += e.recoilKnockback;
    if (e.splashRadiusAdd) splashRadius += e.splashRadiusAdd;
    if (e.splashMult) splashMult *= e.splashMult;
    if (e.homingAdd) homing += e.homingAdd;
    if (e.armorAdd) armor += e.armorAdd;
    if (e.critChanceAdd) critChance += e.critChanceAdd;
    if (e.hitboxScalePct) hitboxScalePct += e.hitboxScalePct;
    if (e.shieldHpAdd) shieldMax += e.shieldHpAdd;
    if (e.blockCdAddSec) blockCdAdd += e.blockCdAddSec;
    if (e.blockCdPct) blockCdPct += e.blockCdPct;
    if (e.blockDurPct) blockDurPct += e.blockDurPct;
    if (e.blockSizePct) blockSizePct += e.blockSizePct;
    if (e.ffMult !== undefined) {
      ffMult = e.ffMult === 0 ? 0 : ffMult * e.ffMult;
    }
    if (e.flags) {
      for (const fl of e.flags) flags.add(fl);
    }
  }

  // Marathon card: +10% speed per lost round
  if (flags.has('marathon_loss_speed') && lossesCount > 0) {
    moveSpeedPct += Math.min(0.6, lossesCount * 0.1);
  }
  // Symbiosis: +15% dmg & +10% speed if >= 3 cards
  if (flags.has('symbiosis') && cardIds.length >= 3) {
    damagePct += 0.15;
    moveSpeedPct += 0.1;
  }
  if (flags.has('fast_block_cd')) blockCdPct -= 0.25;

  maxAmmo = Math.max(1, maxAmmo);
  for (let i = 0; i < doubleAmmoCount; i++) {
    maxAmmo = Math.min(24, maxAmmo * 2);
  }

  const blockCd = Math.max(0.65, Math.min(6.5, (BASE_BLOCK_CD + blockCdAdd) * Math.max(0.35, 1 + blockCdPct)));
  const blockDuration = Math.max(0.28, Math.min(2.2, BASE_BLOCK_DURATION * Math.max(0.6, 1 + blockDurPct)));
  const blockSizeMult = Math.max(0.85, Math.min(2.4, 1 + blockSizePct));
  const maxBlockCharges = flags.has('shield_dual_layer') ? 2 : 1;

  return {
    maxHp: Math.max(35, Math.round(BASE_HP * Math.max(0.4, 1 + maxHpPct) + maxHpAdd)),
    shieldMax: Math.max(0, Math.round(shieldMax)),
    damage: Math.max(5, BASE_DAMAGE * Math.max(0.35, 1 + damagePct)),
    maxAmmo,
    reloadTime: Math.max(0.45, Math.min(4.2, (BASE_RELOAD_TIME + reloadAdd) * reloadMult)),
    fireRate: Math.max(0.8, Math.min(14, BASE_FIRE_RATE * Math.max(0.4, 1 + fireRatePct))),
    moveSpeed: Math.max(85, Math.min(340, BASE_MOVE_SPEED * Math.max(0.5, 1 + moveSpeedPct))),
    bulletSpeed: Math.max(180, Math.min(1100, BASE_BULLET_SPEED * Math.max(0.45, 1 + bulletSpeedPct))),
    bulletSize: Math.max(3, Math.min(18, BASE_BULLET_SIZE * Math.max(0.5, 1 + bulletSizePct) * bulletSizeMult)),
    bulletRange: Math.max(0.7, Math.min(5.0, BASE_BULLET_RANGE * Math.max(0.45, 1 + rangePct))),
    turretTraverse: Math.max(0.35, Math.min(3.5, 1 + turretTraversePct)),
    spreadRad: Math.max(0, 0.03 * Math.max(0, 1 + spreadPct)),
    extraBullets: Math.min(8, extraBullets),
    ricochet: Math.max(0, Math.min(12, ricochet)),
    pierce: Math.max(0, Math.min(5, pierce)),
    homing: Math.max(0, Math.min(1.2, homing)),
    splashRadius: Math.max(0, Math.min(160, splashRadius * splashMult)),
    armor: Math.max(0, Math.min(0.65, armor)),
    critChance: Math.max(0, Math.min(0.75, critChance)),
    hitboxScale: Math.max(0.68, Math.min(1.3, 1 + hitboxScalePct)),
    recoilKnockback: Math.min(2.5, recoilKnockback),
    ffMult,
    blockCd,
    blockDuration,
    blockSizeMult,
    maxBlockCharges,
    flags,
  };
}

export class DraftArenaEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: DraftEngineCallbacks;

  private config: DraftMatchConfig;
  private arena: DraftArenaInstance;
  private gameState: GameState = 'PLAYING';
  private phase: DraftPhase = 'COMBAT';
  private roundNumber = 1;
  private roundTimer = 0;
  private roundEndTimer = 0;
  private roundBanner: string | null = null;
  private roundWinnerLabel: string | null = null;
  private roundWinnerColor: string | null = null;
  private matchWinnerLabel: string | null = null;
  private matchWinnerColor: string | null = null;

  private tanks: DraftTank[] = [];
  private bullets: DraftBullet[] = [];
  private hazards: DraftHazard[] = [];
  private particles: Particle[] = [];
  private debris: DebrisParticle[] = [];
  private floatingTexts: FloatingText[] = [];
  private beams: DraftBeamFx[] = [];
  private teamScores: Map<number, number> = new Map();
  private teamRoundWins: Map<number, number> = new Map();
  private pointScoredThisRoundTeamId: number | null = null;
  private pointScorerLabel: string | null = null;
  private wallRectsCache: WallRect[] = [];
  private bulletWallRectsCache: WallRect[] = [];
  private movingBlockRects: WallRect[] = [];
  private shieldKey: ShieldKeyOption = 'shift';
  private arenaTrapPauseTimer = 0;

  // Draft phase state
  private draftQueue: DraftPickSlotState[] = [];
  private recentPickLog: Array<{ tankName: string; color: string; card: DraftCard }> = [];
  private draftFinishDelay = 0;

  private rafId: number | null = null;
  private lastTime = 0;
  private hudTimer = 0;
  private mpSyncTimer = 0;
  private nextBulletId = 1;
  private screenShake = 0;
  private timeScale = 1;
  private particleIntensity: ParticleIntensity = 'medium';
  private floorCacheCanvas: HTMLCanvasElement | null = null;
  private floorCacheKey = '';
  private showAiRays = false;
  private topInset = 56;
  private bottomInset = 6;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;

  // Input
  private keys = new Set<string>();
  private mouseWorldX = 560;
  private mouseWorldY = 340;
  private mouseDown = false;
  private touchInput: TouchInputState = {
    active: false,
    moveX: 0,
    moveY: 0,
    magnitude: 0,
    firePressed: false,
  };

  constructor(
    canvas: HTMLCanvasElement,
    config: DraftMatchConfig,
    callbacks: DraftEngineCallbacks
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.config = config;
    this.arena = generateDraftArena(config.subMode, config.seed, 1);

    this.bindEvents();
    this.initMatch(config);
    this.resize();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('mouseup', this.handleMouseUp);
  }

  public destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('mouseup', this.handleMouseUp);
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  public setShieldKey(key: ShieldKeyOption): void {
    this.shieldKey = key;
    this.emitHud();
  }

  private handleResize = (): void => {
    this.resize();
  };

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const availW = Math.max(200, w - 16);
    const availH = Math.max(200, h - this.topInset - this.bottomInset - 8);
    this.scale = Math.min(availW / this.arena.width, availH / this.arena.height);
    this.offsetX = (w - this.arena.width * this.scale) * 0.5;
    this.offsetY = this.topInset + (availH - this.arena.height * this.scale) * 0.5;
  }

  public setInsets(top: number, bottom: number): void {
    this.topInset = top;
    this.bottomInset = bottom;
    this.resize();
  }

  public setGraphicsMode(mode: GraphicsMode): void {
    this.config = { ...this.config, graphicsMode: mode };
  }

  public setAutoHullTurn(auto: boolean): void {
    this.config = { ...this.config, autoHullTurn: auto };
  }

  public setParticleIntensity(p: ParticleIntensity): void {
    this.particleIntensity = p;
  }

  public setShowAiRays(show: boolean): void {
    this.showAiRays = show;
  }

  public setTouchInput(input: TouchInputState): void {
    this.touchInput = input;
  }

  public triggerLocalShield(): void {
    if (this.gameState !== 'PLAYING' || this.phase !== 'COMBAT') return;
    const local = this.tanks.find((t) => t.isLocalHuman && t.alive);
    if (local) this.activateShield(local);
  }

  public triggerLocalReload(): void {
    if (this.gameState !== 'PLAYING' || this.phase !== 'COMBAT') return;
    const local = this.tanks.find((t) => t.isLocalHuman && t.alive);
    if (local) this.triggerReload(local);
  }

  public triggerLocalAbility(): void {
    if (this.gameState !== 'PLAYING' || this.phase !== 'COMBAT') return;
    const local = this.tanks.find((t) => t.isLocalHuman && t.alive);
    if (!local) return;
    const fl = local.build.flags;
    if (fl.has('jet_dash') || fl.has('blink_teleport') || fl.has('ally_swap')) {
      this.triggerTankAbility(local);
    } else {
      this.activateShield(local);
    }
  }

  public toggleTimeScale(): void {
    this.timeScale = this.timeScale === 1 ? 2 : 1;
    this.emitHud();
  }

  public pause(): void {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.callbacks.onStateChange('PAUSED');
    }
  }

  public resume(): void {
    if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.callbacks.onStateChange('PLAYING');
      this.lastTime = performance.now();
    }
  }

  public handleCanvasClick(): void {
    // Allow clicking canvas to focus if needed
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.code === 'Escape') {
      if (this.gameState === 'PLAYING' && this.phase !== 'MATCH_OVER') {
        this.pause();
      } else if (this.gameState === 'PAUSED') {
        this.resume();
      }
      return;
    }

    // Hotkeys 1..8 for picking cards during Draft Phase
    if (this.phase === 'DRAFT' && this.gameState === 'PLAYING') {
      const digit = e.code.match(/^Digit([1-8])$/)?.[1];
      if (digit) {
        const idx = Number(digit) - 1;
        const localSlot = this.getActiveLocalDraftSlot();
        if (localSlot && localSlot.offers[idx]) {
          this.pickDraftCard(localSlot.tankId, localSlot.offers[idx].id);
        }
        return;
      }
    }

    this.keys.add(e.code);

    if (this.gameState === 'PLAYING' && this.phase === 'COMBAT') {
      const local = this.tanks.find((t) => t.isLocalHuman && t.alive);
      if (!local) return;
      if (e.code === 'KeyR') {
        this.triggerReload(local);
      }
      const isShiftShield = this.shieldKey === 'shift' && (e.code === 'ShiftLeft' || e.code === 'ShiftRight');
      const isEShield = this.shieldKey === 'e' && e.code === 'KeyE';
      if (isShiftShield || isEShield) {
        this.activateShield(local);
      } else if (e.code === 'Space') {
        const fl = local.build.flags;
        if (fl.has('jet_dash') || fl.has('blink_teleport') || fl.has('ally_swap')) {
          this.triggerTankAbility(local);
        } else {
          this.activateShield(local);
        }
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    this.mouseWorldX = (sx - this.offsetX) / this.scale;
    this.mouseWorldY = (sy - this.offsetY) / this.scale;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseDown = true;
    if (e.button === 2 && this.shieldKey === 'rmb' && this.gameState === 'PLAYING' && this.phase === 'COMBAT') {
      const local = this.tanks.find((t) => t.isLocalHuman && t.alive);
      if (local) this.activateShield(local);
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseDown = false;
  };

  // =========================================================================
  // MATCH & ROUND LIFECYCLE
  // =========================================================================

  public initMatch(config: DraftMatchConfig): void {
    this.config = config;
    this.roundNumber = 1;
    this.phase = 'COMBAT';
    this.gameState = 'PLAYING';
    this.matchWinnerLabel = null;
    this.matchWinnerColor = null;
    this.recentPickLog = [];
    this.teamScores.clear();
    this.teamRoundWins.clear();
    this.pointScoredThisRoundTeamId = null;
    this.pointScorerLabel = null;

    const activeSlots = config.slots.filter((s) => s.role !== 'empty');
    const teamMode = isDraftTeamMode(config.subMode);
    const palettes = teamMode ? TEAM_PALETTES : FFA_PALETTES;

    this.tanks = activeSlots.map((slot, idx) => {
      const pal = palettes[slot.teamId % palettes.length];
      const isLocalHuman =
        slot.role === 'human' &&
        (config.localPlayerSlotId
          ? slot.slotId === config.localPlayerSlotId
          : !slot.remotePlayerId);
      const build = computeBuildFromCards([], 0);
      this.teamScores.set(slot.teamId, 0);
      this.teamRoundWins.set(slot.teamId, 0);

      return {
        id: `dt_${idx}_${slot.slotId}`,
        slotId: slot.slotId,
        name: slot.name,
        teamId: slot.teamId,
        role: slot.role === 'human' ? 'human' : 'bot',
        isLocalHuman,
        remotePlayerId: slot.remotePlayerId ?? null,
        botDifficulty: slot.botDifficulty,
        color: pal.color,
        darkColor: pal.dark,
        x: 200,
        y: 200,
        vx: 0,
        vy: 0,
        angle: 0,
        turretAngle: 0,
        radius: BASE_TANK_RADIUS,
        alive: true,
        hp: build.maxHp,
        maxHp: build.maxHp,
        shieldHp: build.shieldMax,
        shieldMax: build.shieldMax,
        ammo: build.maxAmmo,
        maxAmmo: build.maxAmmo,
        reloading: false,
        reloadTimer: 0,
        reloadDuration: build.reloadTime,
        cooldown: 0,
        recoil: 0,
        cardIds: [],
        extraPicksNext: 0,
        lossesCount: 0,
        kills: 0,
        deaths: 0,
        roundShotsFired: 0,
        roundShotsHit: 0,
        shotIndexInMag: 0,
        totalShotsFired: 0,
        build,
        dashCooldown: 0,
        dashCharges: 1,
        dashTimer: 0,
        blockActiveTimer: 0,
        blockCooldown: 0,
        blockCdMax: build.blockCd,
        blockCharges: build.maxBlockCharges,
        blockMaxCharges: build.maxBlockCharges,
        blockBlockedCount: 0,
        blockEmpowered: false,
        empowerNextShot: false,
        heavyCounterReady: false,
        emergencySaveUsed: false,
        echoBlockTimer: 0,
        chargeDashTimer: 0,
        sawOrbTimer: 0,
        sawOrbAngle: 0,
        laserWardTimer: 0,
        abyssalStandTimer: 0,
        silenceTimer: 0,
        dashBoostTimer: 0,
        cryoTempShieldTimer: 0,
        cryoTempShieldAmt: 0,
        trapHitCooldown: 0,
        invulnTimer: 0,
        cheatDeathUsed: false,
        firstHitAbsorbed: false,
        reviveUsed: false,
        reviveProgress: 0,
        burnTimer: 0,
        burnTick: 0,
        burnOwnerId: null,
        cryoTimer: 0,
        cryoHits: 0,
        frozenTimer: 0,
        empTimer: 0,
        turretStunTimer: 0,
        corrodedArmor: 0,
        markedTimer: 0,
        markedByTeam: -1,
        idleTimer: 0,
        postReloadBoostTimer: 0,
        hitSpeedStacks: 0,
        hitSpeedTimer: 0,
        grazeBoostTimer: 0,
        allyKillBoostTimer: 0,
        allyOverclockTimer: 0,
        allyDashBoostTimer: 0,
        overchargeHeld: 0,
        wasFireHeld: false,
        teslaTimer: 2.5,
        staticDist: 0,
        staticCharged: false,
        medicDroneAngle: idx * 1.3,
        medicDroneTimer: 1.5,
        deathX: 0,
        deathY: 0,
        aiAvoidSide: 1,
        aiAvoidTimer: 0,
        aiStrafeSign: idx % 2 === 0 ? 1 : -1,
        aiStrafeTimer: 1.5,
        aiShotDelay: 0.4,
        aiStuckTimer: 0,
        aiLastX: 200,
        aiLastY: 200,
      };
    });

    this.startRound(1);
    this.callbacks.onStateChange('PLAYING');
  }

  private startRound(roundNum: number): void {
    this.roundNumber = roundNum;
    this.phase = 'COMBAT';
    this.roundTimer = 0;
    this.roundBanner = `РАУНД ${roundNum}`;
    this.roundWinnerLabel = null;
    this.roundWinnerColor = null;
    this.bullets = [];
    this.hazards = [];
    this.particles = [];
    this.debris = [];
    this.floatingTexts = [];
    this.beams = [];
    this.draftQueue = [];
    this.arenaTrapPauseTimer = 0;

    this.arena = generateDraftArena(this.config.subMode, this.config.seed, roundNum);
    this.rebuildWallCaches();
    this.resize();

    // Place each tank in its guaranteed team corner/base
    const teamMemberIndex = new Map<number, number>();
    for (const t of this.tanks) {
      t.build = computeBuildFromCards(t.cardIds, t.lossesCount);
      const idxInTeam = teamMemberIndex.get(t.teamId) ?? 0;
      teamMemberIndex.set(t.teamId, idxInTeam + 1);
      const spawns = this.arena.teamSpawns[t.teamId] ?? this.arena.teamSpawns[0];
      const sp = spawns[idxInTeam % spawns.length];

      t.x = sp.x;
      t.y = sp.y;
      t.vx = 0;
      t.vy = 0;
      t.angle = sp.angle;
      t.turretAngle = sp.angle;
      t.radius = BASE_TANK_RADIUS * t.build.hitboxScale;
      t.alive = true;
      t.maxHp = t.build.maxHp;
      t.hp = t.build.maxHp;
      t.shieldMax = t.build.shieldMax;
      t.shieldHp = t.build.shieldMax;
      t.maxAmmo = t.build.maxAmmo;
      t.ammo = t.build.maxAmmo;
      t.reloading = false;
      t.reloadTimer = 0;
      t.reloadDuration = t.build.reloadTime;
      t.cooldown = 0.25;
      t.recoil = 0;
      t.roundShotsFired = 0;
      t.roundShotsHit = 0;
      t.shotIndexInMag = 0;
      t.dashCooldown = 0;
      t.dashCharges = t.build.flags.has('double_dash') ? 2 : 1;
      t.dashTimer = 0;
      t.blockActiveTimer = 0;
      t.blockCooldown = 0;
      t.blockCdMax = t.build.blockCd;
      t.blockCharges = t.build.maxBlockCharges;
      t.blockMaxCharges = t.build.maxBlockCharges;
      t.blockBlockedCount = 0;
      t.blockEmpowered = false;
      t.empowerNextShot = false;
      t.heavyCounterReady = false;
      t.emergencySaveUsed = false;
      t.echoBlockTimer = 0;
      t.chargeDashTimer = 0;
      t.sawOrbTimer = 0;
      t.sawOrbAngle = 0;
      t.laserWardTimer = 0;
      t.abyssalStandTimer = 0;
      t.silenceTimer = 0;
      t.dashBoostTimer = 0;
      t.cryoTempShieldTimer = 0;
      t.cryoTempShieldAmt = 0;
      t.trapHitCooldown = 0;
      t.invulnTimer = 0.6;
      t.cheatDeathUsed = false;
      t.firstHitAbsorbed = false;
      t.reviveUsed = false;
      t.reviveProgress = 0;
      t.burnTimer = 0;
      t.cryoTimer = 0;
      t.cryoHits = 0;
      t.frozenTimer = 0;
      t.empTimer = 0;
      t.turretStunTimer = 0;
      t.corrodedArmor = 0;
      t.markedTimer = 0;
      t.idleTimer = 0;
      t.postReloadBoostTimer = 0;
      t.hitSpeedStacks = 0;
      t.grazeBoostTimer = 0;
      t.allyKillBoostTimer = 0;
      t.allyOverclockTimer = 0;
      t.allyDashBoostTimer = 0;
      t.overchargeHeld = 0;
      t.staticDist = 0;
      t.staticCharged = false;
      t.aiLastX = sp.x;
      t.aiLastY = sp.y;
      t.aiStuckTimer = 0;
    }

    // Card #296 Shared Armor Pool: average team MaxHP +10%
    if (isDraftTeamMode(this.config.subMode)) {
      const teamGroups = new Map<number, DraftTank[]>();
      for (const t of this.tanks) {
        const list = teamGroups.get(t.teamId) ?? [];
        list.push(t);
        teamGroups.set(t.teamId, list);
      }
      for (const members of teamGroups.values()) {
        if (members.some((m) => m.build.flags.has('shared_armor_pool')) && members.length > 1) {
          const avg = Math.round(
            (members.reduce((s, m) => s + m.maxHp, 0) / members.length) * 1.1
          );
          for (const m of members) {
            m.maxHp = Math.max(m.maxHp, avg);
            m.hp = m.maxHp;
          }
        }
      }
    }

    soundEngine.playDoorUnlock();
    this.emitHud();
  }

  private rebuildWallCaches(): void {
    const tankWalls: WallRect[] = [...this.arena.outerWalls];
    const bulletWalls: WallRect[] = [...this.arena.outerWalls];

    for (const blk of this.arena.blocks) {
      if (blk.kind === 'ravine') {
        tankWalls.push(blk);
      } else if (blk.kind === 'pillar') {
        tankWalls.push(blk);
        bulletWalls.push(blk);
      } else if (blk.voxel && hasAnySolidVoxel(blk.voxel)) {
        tankWalls.push(...buildVoxelTankRects(blk.voxel, blk.x, blk.y, blk.w, blk.h));
        bulletWalls.push(...buildVoxelBulletRects(blk.voxel, blk.x, blk.y, blk.w, blk.h));
      }
    }

    this.wallRectsCache = tankWalls;
    this.bulletWallRectsCache = bulletWalls;
  }

  // =========================================================================
  // MAIN LOOP
  // =========================================================================

  private loop = (now: number): void => {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.gameState === 'PLAYING') {
      const dt = rawDt * (this.isSpectator() ? this.timeScale : 1);
      this.update(dt);
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private isSpectator(): boolean {
    return !this.tanks.some((t) => t.isLocalHuman);
  }

  private update(dt: number): void {
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);

    // Update particles, beams, floating texts in all phases
    this.updateEffects(dt);

    if (this.phase === 'COMBAT') {
      this.roundTimer += dt;
      if (this.roundTimer > 1.35) this.roundBanner = null;
      this.updateCombat(dt);
      this.checkRoundOver();
    } else if (this.phase === 'ROUND_END') {
      this.roundEndTimer -= dt;
      this.updateBullets(dt * 0.35);
      if (this.roundEndTimer <= 0) {
        this.beginDraftOrFinish();
      }
    } else if (this.phase === 'DRAFT') {
      this.updateDraft(dt);
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHud();
    }

    // Multiplayer live tank sync (~20 Hz)
    if (this.config.isMultiplayer && this.phase === 'COMBAT') {
      this.mpSyncTimer += dt;
      if (this.mpSyncTimer >= 0.05) {
        this.mpSyncTimer = 0;
        const local = this.tanks.find((t) => t.isLocalHuman);
        if (local && this.callbacks.onMultiplayerLocalSync) {
          this.callbacks.onMultiplayerLocalSync({
            tankId: local.slotId,
            x: Math.round(local.x),
            y: Math.round(local.y),
            angle: Number(local.angle.toFixed(3)),
            turretAngle: Number(local.turretAngle.toFixed(3)),
            hp: Math.round(local.hp),
            shieldHp: Math.round(local.shieldHp),
            ammo: local.ammo,
            reloading: local.reloading,
            alive: local.alive,
          });
        }
      }
    }
  }

  // =========================================================================
  // COMBAT UPDATE
  // =========================================================================

  private updateCombat(dt: number): void {
    const teamMode = isDraftTeamMode(this.config.subMode);

    // Update symmetric dynamic arena traps first (moving blocks, saws, spikes, lasers)
    this.updateArenaTraps(dt);

    for (const tank of this.tanks) {
      if (!tank.alive) {
        // Card #264 Revive Ally check: living ally stands near fallen teammate for 2s
        if (teamMode) {
          for (const ally of this.tanks) {
            if (
              ally.alive &&
              ally.teamId === tank.teamId &&
              ally.build.flags.has('revive_ally') &&
              !ally.reviveUsed &&
              Math.hypot(ally.x - tank.deathX, ally.y - tank.deathY) < 62
            ) {
              tank.reviveProgress += dt;
              if (tank.reviveProgress >= 2.0) {
                ally.reviveUsed = true;
                tank.alive = true;
                tank.x = tank.deathX;
                tank.y = tank.deathY;
                tank.hp = Math.round(tank.maxHp * 0.3);
                tank.invulnTimer = 1.0;
                this.spawnRing(tank.x, tank.y, '#10B981', 54);
                this.spawnFloatingText(tank.x, tank.y - 24, 'ВІДНОВЛЕНО!', '#34D399');
              }
            }
          }
        }
        continue;
      }

      // Timers
      if (tank.cooldown > 0) tank.cooldown = Math.max(0, tank.cooldown - dt);
      if (tank.recoil > 0) tank.recoil = Math.max(0, tank.recoil - dt * 24);
      if (tank.invulnTimer > 0) tank.invulnTimer = Math.max(0, tank.invulnTimer - dt);
      if (tank.dashTimer > 0) tank.dashTimer = Math.max(0, tank.dashTimer - dt);
      if (tank.trapHitCooldown > 0) tank.trapHitCooldown = Math.max(0, tank.trapHitCooldown - dt);
      if (tank.silenceTimer > 0) tank.silenceTimer = Math.max(0, tank.silenceTimer - dt);
      if (tank.dashBoostTimer > 0) tank.dashBoostTimer = Math.max(0, tank.dashBoostTimer - dt);

      // Active Shield Timer + Kinetic Burst (#339) on end
      if (tank.blockActiveTimer > 0) {
        tank.blockActiveTimer = Math.max(0, tank.blockActiveTimer - dt);
        if (tank.blockActiveTimer === 0 && tank.build.flags.has('shield_kinetic_burst') && tank.blockBlockedCount > 0) {
          const burstDmg = Math.min(90, 18 + tank.blockBlockedCount * 22);
          this.triggerExplosion(tank.x, tank.y, 115, burstDmg, tank, tank.build.ffMult, new Set(), tank.id);
          this.spawnFloatingText(tank.x, tank.y - 24, `КІНЕТИКА ×${tank.blockBlockedCount}!`, '#F59E0B');
          tank.blockBlockedCount = 0;
        }
      }

      // Shield Cooldown & Dual Layer charges (#337)
      if (tank.blockCooldown > 0) {
        tank.blockCooldown = Math.max(0, tank.blockCooldown - dt);
        if (tank.blockCooldown === 0 && tank.blockCharges < tank.blockMaxCharges) {
          tank.blockCharges++;
          if (tank.blockCharges < tank.blockMaxCharges) {
            tank.blockCooldown = tank.blockCdMax;
          }
        }
      }

      // Echo (#301): delayed 2nd shield trigger after 0.4s
      if (tank.echoBlockTimer > 0) {
        tank.echoBlockTimer -= dt;
        if (tank.echoBlockTimer <= 0) {
          tank.echoBlockTimer = 0;
          this.activateShield(tank, tank.x, tank.y, true);
        }
      }

      // Shield Charge (#307): forward rush + 2nd shield at end
      if (tank.chargeDashTimer > 0) {
        tank.chargeDashTimer -= dt;
        tank.vx = Math.cos(tank.turretAngle) * tank.build.moveSpeed * 2.55;
        tank.vy = Math.sin(tank.turretAngle) * tank.build.moveSpeed * 2.55;
        if (tank.chargeDashTimer <= 0) {
          tank.chargeDashTimer = 0;
          this.activateShield(tank, tank.x, tank.y, true);
        }
      }

      // Cryo Armor (#335): expire temporary blue shield after 3s
      if (tank.cryoTempShieldTimer > 0) {
        tank.cryoTempShieldTimer -= dt;
        if (tank.cryoTempShieldTimer <= 0 && tank.cryoTempShieldAmt > 0) {
          tank.shieldHp = Math.max(0, tank.shieldHp - tank.cryoTempShieldAmt);
          tank.cryoTempShieldAmt = 0;
        }
      }

      // Saw Shield (#311): spinning orbital blade for 2s
      if (tank.sawOrbTimer > 0) {
        tank.sawOrbTimer = Math.max(0, tank.sawOrbTimer - dt);
        tank.sawOrbAngle += dt * 11;
        const orbRad = tank.radius + 26;
        const sx = tank.x + Math.cos(tank.sawOrbAngle) * orbRad;
        const sy = tank.y + Math.sin(tank.sawOrbAngle) * orbRad;
        for (const other of this.tanks) {
          if (!other.alive || other.id === tank.id) continue;
          if (teamMode && !this.config.friendlyFire && other.teamId === tank.teamId) continue;
          if (Math.hypot(other.x - sx, other.y - sy) < other.radius + 16) {
            this.applyDamage(other, 52 * dt, tank, { isDot: true, labelColor: '#F59E0B' });
          }
        }
      }

      // Laser Ward (#332): rotating short laser beam in front for 1.2s
      if (tank.laserWardTimer > 0) {
        tank.laserWardTimer = Math.max(0, tank.laserWardTimer - dt);
        const sweep = Math.sin((1.2 - tank.laserWardTimer) * 6.5) * 0.65;
        const ang = tank.turretAngle + sweep;
        const len = 145;
        const hit = raycastWalls(tank.x, tank.y, Math.cos(ang) * len, Math.sin(ang) * len, this.getAllBulletWalls());
        const actualLen = hit ? hit.t * len : len;
        const lx = tank.x + Math.cos(ang) * actualLen;
        const ly = tank.y + Math.sin(ang) * actualLen;
        for (const other of this.tanks) {
          if (!other.alive || other.id === tank.id) continue;
          if (teamMode && !this.config.friendlyFire && other.teamId === tank.teamId) continue;
          if (pointToSegmentDistSq(other.x, other.y, tank.x, tank.y, lx, ly) < (other.radius + 6) * (other.radius + 6)) {
            this.applyDamage(other, 45 * dt, tank, { isDot: true, labelColor: '#F43F5E' });
          }
        }
      }

      // Abyssal Countdown (#303): standing still 2.2s auto-triggers shield + pull
      if (tank.build.flags.has('shield_abyssal')) {
        if (Math.hypot(tank.vx, tank.vy) < 18) {
          tank.abyssalStandTimer += dt;
          if (tank.abyssalStandTimer >= 2.2) {
            tank.abyssalStandTimer = 0;
            this.activateShield(tank, tank.x, tank.y, true);
            for (const other of this.tanks) {
              if (!other.alive || other.id === tank.id) continue;
              if (teamMode && other.teamId === tank.teamId) continue;
              const d = Math.hypot(other.x - tank.x, other.y - tank.y);
              if (d < 220 && d > 12) {
                other.x -= ((other.x - tank.x) / d) * 62;
                other.y -= ((other.y - tank.y) / d) * 62;
              }
            }
            this.spawnFloatingText(tank.x, tank.y - 24, 'БЕЗОДНЯ!', '#A855F7');
          }
        } else {
          tank.abyssalStandTimer = Math.max(0, tank.abyssalStandTimer - dt * 1.5);
        }
      }
      if (tank.dashCooldown > 0) {
        tank.dashCooldown = Math.max(0, tank.dashCooldown - dt);
        const maxCharges = tank.build.flags.has('double_dash') ? 2 : 1;
        if (tank.dashCooldown === 0 && tank.dashCharges < maxCharges) {
          tank.dashCharges++;
          if (tank.dashCharges < maxCharges) tank.dashCooldown = 3.2;
        }
      }
      if (tank.cryoTimer > 0) tank.cryoTimer = Math.max(0, tank.cryoTimer - dt);
      if (tank.frozenTimer > 0) tank.frozenTimer = Math.max(0, tank.frozenTimer - dt);
      if (tank.empTimer > 0) tank.empTimer = Math.max(0, tank.empTimer - dt);
      if (tank.turretStunTimer > 0) tank.turretStunTimer = Math.max(0, tank.turretStunTimer - dt);
      if (tank.markedTimer > 0) tank.markedTimer = Math.max(0, tank.markedTimer - dt);
      if (tank.postReloadBoostTimer > 0) tank.postReloadBoostTimer = Math.max(0, tank.postReloadBoostTimer - dt);
      if (tank.grazeBoostTimer > 0) tank.grazeBoostTimer = Math.max(0, tank.grazeBoostTimer - dt);
      if (tank.allyKillBoostTimer > 0) tank.allyKillBoostTimer = Math.max(0, tank.allyKillBoostTimer - dt);
      if (tank.allyOverclockTimer > 0) tank.allyOverclockTimer = Math.max(0, tank.allyOverclockTimer - dt);
      if (tank.allyDashBoostTimer > 0) tank.allyDashBoostTimer = Math.max(0, tank.allyDashBoostTimer - dt);
      if (tank.hitSpeedTimer > 0) {
        tank.hitSpeedTimer = Math.max(0, tank.hitSpeedTimer - dt);
        if (tank.hitSpeedTimer === 0) tank.hitSpeedStacks = 0;
      }

      // Burn DoT
      if (tank.burnTimer > 0) {
        tank.burnTimer = Math.max(0, tank.burnTimer - dt);
        tank.burnTick -= dt;
        if (tank.burnTick <= 0) {
          tank.burnTick = 0.5;
          const attacker = this.tanks.find((a) => a.id === tank.burnOwnerId) ?? null;
          this.applyDamage(tank, 4.5, attacker, { isDot: true, labelColor: '#FB923C' });
          if (tank.build.flags.has('napalm_trail') || attacker?.build.flags.has('napalm_trail')) {
            this.hazards.push({
              x: tank.x,
              y: tank.y,
              radius: 22,
              kind: 'fire',
              ownerId: attacker?.id ?? tank.id,
              ownerTeamId: attacker?.teamId ?? tank.teamId,
              life: 2.2,
              maxLife: 2.2,
              damage: 10,
            });
          }
        }
      }

      // Passive Regeneration (#164, #159, #193)
      if (tank.build.flags.has('regen_2') && tank.hp < tank.maxHp) {
        tank.hp = Math.min(tank.maxHp, tank.hp + 2 * dt);
      }
      if (tank.build.flags.has('shield_regen') && tank.shieldHp < tank.shieldMax && tank.idleTimer > 1.2) {
        tank.shieldHp = Math.min(tank.shieldMax, tank.shieldHp + 4 * dt);
      }
      if (tank.build.flags.has('idle_repair') && tank.idleTimer >= 2.0 && tank.hp < tank.maxHp) {
        tank.hp = Math.min(tank.maxHp, tank.hp + 5 * dt);
      }

      // Cryo Aura (#116)
      if (tank.build.flags.has('cryo_aura')) {
        for (const other of this.tanks) {
          if (other.alive && other.id !== tank.id && (!teamMode || other.teamId !== tank.teamId)) {
            if (Math.hypot(other.x - tank.x, other.y - tank.y) < 115) {
              other.cryoTimer = Math.max(other.cryoTimer, 0.35);
            }
          }
        }
      }

      // Tesla Coil (#124) — hits nearest tank every 3s (even ally if FF!)
      if (tank.build.flags.has('tesla_coil')) {
        tank.teslaTimer -= dt;
        if (tank.teslaTimer <= 0) {
          tank.teslaTimer = 3.0;
          let target: DraftTank | null = null;
          let bestD = 185;
          for (const other of this.tanks) {
            if (!other.alive || other.id === tank.id) continue;
            if (!this.config.friendlyFire && teamMode && other.teamId === tank.teamId) continue;
            const d = Math.hypot(other.x - tank.x, other.y - tank.y);
            if (d < bestD) {
              bestD = d;
              target = other;
            }
          }
          if (target) {
            this.beams.push({
              x1: tank.x,
              y1: tank.y,
              x2: target.x,
              y2: target.y,
              color: '#38BDF8',
              width: 3,
              life: 0.22,
              maxLife: 0.22,
            });
            this.applyDamage(target, 14, tank, { labelColor: '#38BDF8' });
          }
        }
      }

      // Team Medic Drone (#262) & Ally Tether Beam (#279)
      if (teamMode) {
        if (tank.build.flags.has('medic_drone')) {
          tank.medicDroneAngle += dt * 2.6;
          tank.medicDroneTimer -= dt;
          if (tank.medicDroneTimer <= 0) {
            tank.medicDroneTimer = 1.6;
            const hurtAlly = this.tanks.find(
              (a) =>
                a.alive &&
                a.id !== tank.id &&
                a.teamId === tank.teamId &&
                a.hp < a.maxHp &&
                Math.hypot(a.x - tank.x, a.y - tank.y) < 190
            );
            if (hurtAlly) {
              hurtAlly.hp = Math.min(hurtAlly.maxHp, hurtAlly.hp + 7);
              this.spawnFloatingText(hurtAlly.x, hurtAlly.y - 20, '+7 HP', '#34D399');
            }
          }
        }
        if (tank.build.flags.has('ally_tether_beam')) {
          const ally = this.tanks.find(
            (a) => a.alive && a.id !== tank.id && a.teamId === tank.teamId && Math.hypot(a.x - tank.x, a.y - tank.y) < 260
          );
          if (ally) {
            for (const enemy of this.tanks) {
              if (!enemy.alive || enemy.teamId === tank.teamId) continue;
              const dSq = pointToSegmentDistSq(enemy.x, enemy.y, tank.x, tank.y, ally.x, ally.y);
              if (dSq < (enemy.radius + 6) * (enemy.radius + 6)) {
                this.applyDamage(enemy, 26 * dt, tank, { isDot: true });
              }
            }
          }
        }
      }

      // Full-Magazine Reload Progress
      if (tank.reloading) {
        let reloadSpeedMult = 1.0;
        // #32 Wall Fast Reload
        if (tank.build.flags.has('wall_fast_reload') && this.isNearWall(tank.x, tank.y, 44)) {
          reloadSpeedMult *= 1.25;
        }
        // #175 Berserk Reload (<30% HP)
        if (tank.build.flags.has('berserk_reload') && tank.hp / tank.maxHp < 0.3) {
          reloadSpeedMult *= 1.4;
        }
        // #217 Move Fast Reload
        if (tank.build.flags.has('move_fast_reload')) {
          const spdRatio = Math.min(1, Math.hypot(tank.vx, tank.vy) / tank.build.moveSpeed);
          reloadSpeedMult *= 1 + spdRatio * 0.25;
        }
        // #253 Ally Reload Aura
        if (teamMode) {
          const nearAura = this.tanks.some(
            (a) =>
              a.alive &&
              a.id !== tank.id &&
              a.teamId === tank.teamId &&
              a.build.flags.has('ally_reload_aura') &&
              Math.hypot(a.x - tank.x, a.y - tank.y) < 155
          );
          if (nearAura) reloadSpeedMult *= 1.2;
        }
        // #251 Reload Heal Field: heals nearby allies (+8 HP/s) while reloading
        if (teamMode && tank.build.flags.has('reload_heal_field')) {
          for (const ally of this.tanks) {
            if (ally.alive && ally.id !== tank.id && ally.teamId === tank.teamId) {
              if (Math.hypot(ally.x - tank.x, ally.y - tank.y) < 95 && ally.hp < ally.maxHp) {
                ally.hp = Math.min(ally.maxHp, ally.hp + 8 * dt);
              }
            }
          }
        }
        // #293 Rescue Tether: gently pulls wounded ally toward reloader
        if (teamMode && tank.build.flags.has('rescue_tether')) {
          for (const ally of this.tanks) {
            if (ally.alive && ally.id !== tank.id && ally.teamId === tank.teamId && ally.hp / ally.maxHp < 0.5) {
              const dx = tank.x - ally.x;
              const dy = tank.y - ally.y;
              const d = Math.hypot(dx, dy);
              if (d > 48 && d < 240) {
                ally.x += (dx / d) * 65 * dt;
                ally.y += (dy / d) * 65 * dt;
              }
            }
          }
        }

        tank.reloadTimer -= dt * reloadSpeedMult;
        if (tank.reloadTimer <= 0) {
          tank.reloading = false;
          tank.reloadTimer = 0;
          tank.ammo = tank.maxAmmo;
          tank.shotIndexInMag = 0;
          if (tank.build.flags.has('post_reload_boost')) {
            tank.postReloadBoostTimer = 3.0;
          }
          // #255 Shared Magazine: +1 ammo to nearest ally
          if (teamMode && tank.build.flags.has('shared_mag')) {
            const ally = this.tanks.find(
              (a) => a.alive && a.id !== tank.id && a.teamId === tank.teamId && a.ammo < a.maxAmmo
            );
            if (ally) {
              ally.ammo = Math.min(ally.maxAmmo, ally.ammo + 1);
              this.spawnFloatingText(ally.x, ally.y - 22, '+1 ПАТР', '#FBBF24');
            }
          }
        }
      }

      if (tank.frozenTimer > 0) {
        tank.vx *= 0.85;
        tank.vy *= 0.85;
        continue;
      }

      // Control Tank
      if (tank.isLocalHuman) {
        this.updateLocalPlayer(tank, dt);
      } else if (tank.role === 'bot') {
        this.updateBotTank(tank, dt);
      }
      // Remote human tanks are interpolated via applyRemoteTankState
    }

    this.updateTankCollisions();
    this.updateBullets(dt);
    this.updateHazards(dt);
  }

  private getTankEffectiveSpeed(tank: DraftTank): number {
    let spd = tank.build.moveSpeed;
    if (tank.cryoTimer > 0) spd *= 0.75;
    if (tank.reloading) {
      if (tank.build.flags.has('reload_move_35')) spd *= 1.35;
      else if (tank.build.flags.has('reload_move_10')) spd *= 1.1;
    }
    if (tank.postReloadBoostTimer > 0) spd *= 1.3;
    if (tank.grazeBoostTimer > 0) spd *= 1.2;
    if (tank.allyKillBoostTimer > 0) spd *= 1.3;
    if (tank.allyDashBoostTimer > 0) spd *= 1.2;
    if (tank.hitSpeedStacks > 0) spd *= 1 + tank.hitSpeedStacks * 0.1;
    if (tank.dashBoostTimer > 0) spd *= 1.4;
    if (tank.dashTimer > 0 || tank.chargeDashTimer > 0) spd *= 2.55;
    // #269 Team start boost
    if (this.roundTimer < 4.0 && this.teamHasFlag(tank.teamId, 'team_start_boost')) {
      spd *= 1.2;
    }
    // #277 Clutch Hero: last alive vs 2+ enemies
    if (this.isClutchActive(tank)) {
      spd *= 1.25;
    }

    // Floor zones (ice/oil/mud)
    for (const z of this.arena.zones) {
      if (tank.x >= z.x && tank.x <= z.x + z.w && tank.y >= z.y && tank.y <= z.y + z.h) {
        if (z.kind === 'ice') {
          spd *= tank.build.flags.has('ice_skater') ? 1.4 : 1.12;
        } else if ((z.kind === 'oil' || z.kind === 'mud') && !tank.build.flags.has('all_terrain') && !tank.build.flags.has('hover_drive') && !tank.build.flags.has('flight')) {
          spd *= 0.65;
        }
      }
    }
    return spd;
  }

  private updateLocalPlayer(tank: DraftTank, dt: number): void {
    let mx = 0;
    let my = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;

    if (this.touchInput.active && this.touchInput.magnitude > 0.12) {
      mx = this.touchInput.moveX;
      my = this.touchInput.moveY;
    }

    const moveMag = Math.hypot(mx, my);
    const spd = this.getTankEffectiveSpeed(tank);

    if (moveMag > 0.05) {
      const nx = mx / moveMag;
      const ny = my / moveMag;
      const targetHull = Math.atan2(ny, nx);
      const turnRate = tank.build.flags.has('instant_hull_turn') ? 26 : 9.5;
      tank.angle = turnTowardAngle(tank.angle, targetHull, turnRate * dt);
      tank.vx = nx * spd;
      tank.vy = ny * spd;
      tank.idleTimer = 0;
    } else {
      const drag = tank.build.flags.has('drift_turn') ? 0.91 : 0.78;
      tank.vx *= Math.pow(drag, dt * 60);
      tank.vy *= Math.pow(drag, dt * 60);
      tank.idleTimer += dt;
    }

    this.moveTankWithWalls(tank, dt);

    // Turret Aiming with Turret Traverse stat!
    if (tank.turretStunTimer <= 0) {
      if (tank.build.flags.has('lock_turret')) {
        tank.turretAngle = tank.angle;
      } else {
        let desiredTurret = tank.turretAngle;
        if (this.touchInput.turretActive && (this.touchInput.turretMagnitude ?? 0) > 0.15) {
          desiredTurret = Math.atan2(this.touchInput.turretY ?? 0, this.touchInput.turretX ?? 1);
        } else {
          desiredTurret = Math.atan2(this.mouseWorldY - tank.y, this.mouseWorldX - tank.x);
        }
        const tSpeed = BASE_TURRET_TRAVERSE * tank.build.turretTraverse;
        tank.turretAngle = turnTowardAngle(tank.turretAngle, desiredTurret, tSpeed * dt);
      }
    }

    // Firing & Overcharge (#41)
    const fireHeld = this.mouseDown || this.touchInput.firePressed || this.keys.has('KeyF');
    if (tank.build.flags.has('overcharge_hold')) {
      if (fireHeld && !tank.reloading && tank.ammo > 0) {
        tank.overchargeHeld = Math.min(1.2, tank.overchargeHeld + dt);
      } else if (!fireHeld && tank.wasFireHeld && tank.overchargeHeld > 0.05) {
        const mult = 1 + (tank.overchargeHeld / 1.2) * 1.2;
        this.fireTank(tank, mult);
        tank.overchargeHeld = 0;
      }
      tank.wasFireHeld = fireHeld;
    } else if (fireHeld) {
      this.fireTank(tank, 1.0);
    }
  }

  // =========================================================================
  // SMART DRAFT ARENA BOT AI (8-Ray Feelers + Reload Cover + FF Control + FFA Focus)
  // =========================================================================

  private updateBotTank(tank: DraftTank, dt: number): void {
    const teamMode = isDraftTeamMode(this.config.subMode);
    const enemies = this.tanks.filter(
      (o) => o.alive && o.id !== tank.id && (!teamMode || o.teamId !== tank.teamId)
    );
    if (enemies.length === 0) return;

    // 1. Target Selection:
    // In FFA: prioritize finishing wounded targets and focusing the match leader!
    let leaderTeamId = -1;
    let maxScore = 0;
    for (const [tid, sc] of this.teamScores.entries()) {
      if (sc > maxScore) {
        maxScore = sc;
        leaderTeamId = tid;
      }
    }

    let bestTarget = enemies[0];
    let bestTargetScore = -Infinity;
    for (const e of enemies) {
      const dist = Math.hypot(e.x - tank.x, e.y - tank.y);
      let s = 500 - dist;
      const los = this.hasLineOfSight(tank.x, tank.y, e.x, e.y);
      if (los) s += 190;
      // Finish wounded targets
      if (e.hp / e.maxHp < 0.45) s += 140;
      // Focus match leader in FFA
      if (!teamMode && e.teamId === leaderTeamId && maxScore > 0) s += 130;
      // Prioritize enemies currently reloading (vulnerable!)
      if (e.reloading) s += 70;
      if (s > bestTargetScore) {
        bestTargetScore = s;
        bestTarget = e;
      }
    }

    const dxToTarget = bestTarget.x - tank.x;
    const dyToTarget = bestTarget.y - tank.y;
    const distToTarget = Math.hypot(dxToTarget, dyToTarget);
    const angleToTarget = Math.atan2(dyToTarget, dxToTarget);

    // 2. Tactical Desire Angle:
    // - If RELOADING: seek cover / retreat away from enemy!
    // - In FFA: keep healthy spacing (~220-340px), don't blindly rush center!
    // - In Teams: flank & support!
    tank.aiStrafeTimer -= dt;
    if (tank.aiStrafeTimer <= 0) {
      tank.aiStrafeTimer = 1.1 + Math.random() * 1.4;
      tank.aiStrafeSign = Math.random() < 0.5 ? -1 : 1;
    }

    let desiredAngle = angleToTarget;
    if (tank.reloading) {
      // Retreat behind cover when reloading!
      const coverAngle = this.findNearestCoverAngle(tank, bestTarget);
      desiredAngle = coverAngle !== null ? coverAngle : angleToTarget + Math.PI + tank.aiStrafeSign * 0.45;
    } else if (!teamMode && distToTarget < 240) {
      // FFA spacing: strafe/kite to stay out of crossfire
      desiredAngle = angleToTarget + Math.PI * 0.65 * tank.aiStrafeSign;
    } else if (distToTarget < 145) {
      desiredAngle = angleToTarget + Math.PI * 0.55 * tank.aiStrafeSign;
    } else if (distToTarget < 260 && this.hasLineOfSight(tank.x, tank.y, bestTarget.x, bestTarget.y)) {
      desiredAngle = angleToTarget + Math.PI * 0.38 * tank.aiStrafeSign;
    }

    // Check Friendly Fire line-of-fire obstruction in team mode -> sidestep!
    let allyInLineOfFire = false;
    if (teamMode && this.config.friendlyFire && !tank.build.flags.has('heal_bullet') && !tank.build.flags.has('friendly_ricochet')) {
      for (const ally of this.tanks) {
        if (!ally.alive || ally.id === tank.id || ally.teamId !== tank.teamId) continue;
        const dSq = pointToSegmentDistSq(ally.x, ally.y, tank.x, tank.y, bestTarget.x, bestTarget.y);
        if (dSq < (ally.radius + 18) * (ally.radius + 18)) {
          allyInLineOfFire = true;
          // Sidestep perpendicular to clear friendly fire lane
          desiredAngle = angleToTarget + Math.PI * 0.5 * tank.aiStrafeSign;
          break;
        }
      }
    }

    // 3. 8-Ray Context Steering (Raycast Feelers) to smoothly avoid walls & obstacles!
    const feelerDist = tank.radius * 4.2;
    let bestDirAngle = desiredAngle;
    let bestDirScore = -Infinity;
    const debugRays: Array<{ x2: number; y2: number; blocked: boolean; chosen: boolean }> = [];

    for (let i = 0; i < 8; i++) {
      const rayAngle = (i * Math.PI) / 4;
      const hit = raycastWalls(
        tank.x,
        tank.y,
        Math.cos(rayAngle) * feelerDist,
        Math.sin(rayAngle) * feelerDist,
        this.getAllTankWalls()
      );
      const clearDist = hit ? hit.t * feelerDist : feelerDist;
      const blocked = clearDist < feelerDist * 0.92;

      const align = Math.cos(normalizeAngle(rayAngle - desiredAngle));
      const dangerPenalty = blocked ? (1 - clearDist / feelerDist) * 2.8 : 0;
      // Bullet & Arena Trap dodge penalty
      let bulletPenalty = 0;
      for (const b of this.bullets) {
        if (b.ownerId === tank.id) continue;
        const bDist = Math.hypot(b.x - tank.x, b.y - tank.y);
        if (bDist < 120) {
          const toBullet = Math.atan2(b.y - tank.y, b.x - tank.x);
          if (Math.cos(normalizeAngle(rayAngle - toBullet)) > 0.6) {
            bulletPenalty += 1.4;
          }
        }
      }
      // Avoid saws & active/telegraph lasers & active spikes
      const probeX = tank.x + Math.cos(rayAngle) * (tank.radius + 32);
      const probeY = tank.y + Math.sin(rayAngle) * (tank.radius + 32);
      for (const saw of this.arena.saws) {
        if (Math.hypot(probeX - saw.curX, probeY - saw.curY) < saw.radius + 36) {
          bulletPenalty += 2.4;
        }
      }
      for (const sp of this.arena.spikes) {
        if ((sp.active || sp.warn) && !tank.build.flags.has('flight')) {
          if (probeX >= sp.x - 10 && probeX <= sp.x + sp.w + 10 && probeY >= sp.y - 10 && probeY <= sp.y + sp.h + 10) {
            bulletPenalty += 2.0;
          }
        }
      }
      for (const lz of this.arena.lasers) {
        if (lz.state !== 'off') {
          if (pointToSegmentDistSq(probeX, probeY, lz.x1, lz.y1, lz.x2, lz.y2) < 34 * 34) {
            bulletPenalty += 2.8;
          }
        }
      }

      const dirScore = align * 1.4 - dangerPenalty - bulletPenalty;
      debugRays.push({
        x2: tank.x + Math.cos(rayAngle) * clearDist,
        y2: tank.y + Math.sin(rayAngle) * clearDist,
        blocked,
        chosen: false,
      });

      if (dirScore > bestDirScore) {
        bestDirScore = dirScore;
        bestDirAngle = rayAngle;
      }
    }

    const chosenIdx = Math.round(((normalizeAngle(bestDirAngle) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
    if (debugRays[chosenIdx]) debugRays[chosenIdx].chosen = true;
    tank.aiDebugRays = debugRays;

    // Anti-stuck check
    if (Math.hypot(tank.x - tank.aiLastX, tank.y - tank.aiLastY) < 4) {
      tank.aiStuckTimer += dt;
      if (tank.aiStuckTimer > 0.65) {
        bestDirAngle += Math.PI * 0.75 * tank.aiAvoidSide;
        tank.aiAvoidSide *= -1;
        tank.aiStuckTimer = 0;
      }
    } else {
      tank.aiStuckTimer = 0;
      tank.aiLastX = tank.x;
      tank.aiLastY = tank.y;
    }

    const spd = this.getTankEffectiveSpeed(tank) * (tank.botDifficulty === 'easy' ? 0.82 : tank.botDifficulty === 'hard' ? 1.0 : 0.92);
    tank.angle = turnTowardAngle(tank.angle, bestDirAngle, 7.5 * dt);
    tank.vx = Math.cos(bestDirAngle) * spd;
    tank.vy = Math.sin(bestDirAngle) * spd;
    this.moveTankWithWalls(tank, dt);

    // 4. Turret Aiming with lead prediction on Medium/Hard bots
    if (tank.turretStunTimer <= 0) {
      let aimX = bestTarget.x;
      let aimY = bestTarget.y;
      if (tank.botDifficulty !== 'easy') {
        const tFlight = distToTarget / Math.max(200, tank.build.bulletSpeed);
        const leadFactor = tank.botDifficulty === 'hard' ? 0.75 : 0.4;
        aimX += bestTarget.vx * tFlight * leadFactor;
        aimY += bestTarget.vy * tFlight * leadFactor;
      }
      const aimAngle = Math.atan2(aimY - tank.y, aimX - tank.x);
      const tSpeed = BASE_TURRET_TRAVERSE * tank.build.turretTraverse;
      tank.turretAngle = turnTowardAngle(tank.turretAngle, aimAngle, tSpeed * dt);

      // Defensive shield/dash trigger when incoming bullet is close
      if (tank.botDifficulty !== 'easy') {
        for (const b of this.bullets) {
          if (b.ownerId === tank.id) continue;
          if (teamMode && !this.config.friendlyFire && b.ownerTeamId === tank.teamId) continue;
          if (Math.hypot(b.x - tank.x, b.y - tank.y) < 82) {
            if (tank.blockCharges > 0 && tank.blockActiveTimer <= 0) {
              this.activateShield(tank);
            } else {
              this.triggerTankAbility(tank);
            }
            break;
          }
        }
      }

      // 5. Firing Decision (respects Friendly Fire control!)
      tank.aiShotDelay = Math.max(0, tank.aiShotDelay - dt);
      const angleErr = Math.abs(normalizeAngle(aimAngle - tank.turretAngle));
      const canSeeTarget = this.hasLineOfSight(tank.x, tank.y, bestTarget.x, bestTarget.y);
      const canLobOrBounce = tank.build.ricochet >= 2 || tank.build.flags.has('parabolic_lob') || tank.build.flags.has('lobbing_bounce');

      if (!allyInLineOfFire && tank.aiShotDelay <= 0 && !tank.reloading && tank.ammo > 0) {
        if ((canSeeTarget || canLobOrBounce) && angleErr < (tank.botDifficulty === 'hard' ? 0.16 : 0.28)) {
          this.fireTank(tank, 1.0);
          tank.aiShotDelay = tank.botDifficulty === 'easy' ? 0.45 : tank.botDifficulty === 'medium' ? 0.2 : 0.06;
        }
      }
    }
  }

  private findNearestCoverAngle(tank: DraftTank, threat: DraftTank): number | null {
    let bestAngle: number | null = null;
    let bestScore = -Infinity;
    for (const blk of this.arena.blocks) {
      if (blk.kind === 'ravine') continue;
      if (blk.voxel && !hasAnySolidVoxel(blk.voxel)) continue;
      const cx = blk.x + blk.w * 0.5;
      const cy = blk.y + blk.h * 0.5;
      const d = Math.hypot(cx - tank.x, cy - tank.y);
      if (d > 260) continue;
      // Spot on the opposite side of block from threat
      const awayFromThreat = Math.atan2(cy - threat.y, cx - threat.x);
      const coverX = cx + Math.cos(awayFromThreat) * (Math.max(blk.w, blk.h) * 0.6 + 24);
      const coverY = cy + Math.sin(awayFromThreat) * (Math.max(blk.w, blk.h) * 0.6 + 24);
      const score = 300 - Math.hypot(coverX - tank.x, coverY - tank.y);
      if (score > bestScore) {
        bestScore = score;
        bestAngle = Math.atan2(coverY - tank.y, coverX - tank.x);
      }
    }
    return bestAngle;
  }

  private getAllTankWalls(): WallRect[] {
    return this.movingBlockRects.length > 0
      ? this.wallRectsCache.concat(this.movingBlockRects)
      : this.wallRectsCache;
  }

  private getAllBulletWalls(): WallRect[] {
    return this.movingBlockRects.length > 0
      ? this.bulletWallRectsCache.concat(this.movingBlockRects)
      : this.bulletWallRectsCache;
  }

  private hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return true;
    const scale = Math.max(0, (dist - 8) / dist);
    const hit = raycastWalls(x1, y1, dx * scale, dy * scale, this.getAllBulletWalls());
    return !hit;
  }

  private isNearWall(x: number, y: number, dist: number): boolean {
    for (const w of this.getAllTankWalls()) {
      const cx = Math.max(w.x, Math.min(x, w.x + w.w));
      const cy = Math.max(w.y, Math.min(y, w.y + w.h));
      if (Math.hypot(x - cx, y - cy) < dist) return true;
    }
    return false;
  }

  private moveTankWithWalls(tank: DraftTank, dt: number): void {
    const prevX = tank.x;
    const prevY = tank.y;
    tank.x += tank.vx * dt;
    tank.y += tank.vy * dt;

    // #117 Fire Exhaust
    if (tank.build.flags.has('fire_exhaust') && Math.hypot(tank.vx, tank.vy) > 90 && Math.random() < dt * 3.5) {
      this.hazards.push({
        x: prevX,
        y: prevY,
        radius: 18,
        kind: 'fire',
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        life: 2.0,
        maxLife: 2.0,
        damage: 9,
      });
    }

    // #129 Static Charge
    if (tank.build.flags.has('static_charge')) {
      tank.staticDist += Math.hypot(tank.x - prevX, tank.y - prevY);
      if (tank.staticDist >= 220) {
        tank.staticCharged = true;
        tank.staticDist = 0;
      }
    }

    // #228 Bulldozer Ram / #227 Heavy Motor: smash brick walls on contact
    if (tank.build.flags.has('bulldozer_ram') || tank.build.flags.has('ram_break_soft')) {
      let carved = false;
      for (const blk of this.arena.blocks) {
        if (blk.kind === 'brick' && blk.voxel && hasAnySolidVoxel(blk.voxel)) {
          const cx = Math.max(blk.x, Math.min(tank.x, blk.x + blk.w));
          const cy = Math.max(blk.y, Math.min(tank.y, blk.y + blk.h));
          if (Math.hypot(tank.x - cx, tank.y - cy) < tank.radius + 4) {
            const res = carveVoxelHole(blk.voxel, blk.x, blk.y, blk.w, blk.h, cx, cy, 24, 'blast');
            this.debris.push(...res.debris);
            if (res.carved > 0) carved = true;
          }
        }
      }
      if (carved) this.rebuildWallCaches();
    }

    // Flying / Hover ignores ravines & low brick walls, but still respects outer walls, pillars & moving blocks
    const baseWalls = this.getAllTankWalls();
    const wallsToUse: WallRect[] = tank.build.flags.has('flight')
      ? this.arena.outerWalls
          .concat(this.arena.blocks.filter((b) => b.kind === 'pillar'))
          .concat(this.movingBlockRects)
      : tank.build.flags.has('hover_drive')
        ? baseWalls.filter((w) => (w as DraftVoxelBlock).kind !== 'ravine')
        : baseWalls;

    let rx = tank.x;
    let ry = tank.y;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < wallsToUse.length; i++) {
        const r = resolveCircleRect(rx, ry, tank.radius, wallsToUse[i]);
        if (r.collided) {
          rx = r.x;
          ry = r.y;
        }
      }
    }
    tank.x = Math.max(this.arena.wallThickness + tank.radius, Math.min(this.arena.width - this.arena.wallThickness - tank.radius, rx));
    tank.y = Math.max(this.arena.wallThickness + tank.radius, Math.min(this.arena.height - this.arena.wallThickness - tank.radius, ry));
  }

  private updateTankCollisions(): void {
    for (let i = 0; i < this.tanks.length; i++) {
      const a = this.tanks[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.tanks.length; j++) {
        const b = this.tanks[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;
        if (dist > 0.01 && dist < minDist) {
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          // Ram damage (#182 Spiked Hull, #239 Ram Sprint)
          const sameTeam = isDraftTeamMode(this.config.subMode) && a.teamId === b.teamId;
          if (!sameTeam || this.config.friendlyFire) {
            if (a.dashTimer > 0 && a.build.flags.has('ram_sprint_30')) {
              this.applyDamage(b, 30, a, { labelColor: '#F59E0B' });
              a.dashTimer = 0;
            }
            if (b.dashTimer > 0 && b.build.flags.has('ram_sprint_30')) {
              this.applyDamage(a, 30, b, { labelColor: '#F59E0B' });
              b.dashTimer = 0;
            }
            if (a.build.flags.has('ram_spikes_25') && Math.hypot(b.vx, b.vy) > 100) {
              this.applyDamage(b, 12, a);
            }
            if (b.build.flags.has('ram_spikes_25') && Math.hypot(a.vx, a.vy) > 100) {
              this.applyDamage(a, 12, b);
            }
          }
        }
      }
    }
  }

  // =========================================================================
  // RELOAD, ABILITIES & FIRING
  // =========================================================================

  private triggerReload(tank: DraftTank): void {
    if (!tank.alive || tank.reloading || tank.ammo >= tank.maxAmmo) return;
    tank.reloading = true;
    let dur = tank.build.reloadTime;

    // #16 Empty Mag Miss Reload (-50% reload if missed every shot in mag)
    if (tank.build.flags.has('miss_fast_reload') && tank.ammo === 0 && tank.roundShotsFired > 0 && tank.roundShotsHit === 0) {
      dur *= 0.5;
    }
    // #298 Quick Rise after ally death
    if (tank.build.flags.has('ally_down_reload') && isDraftTeamMode(this.config.subMode)) {
      const deadAlly = this.tanks.some((a) => a.teamId === tank.teamId && !a.alive);
      if (deadAlly) dur = Math.max(0.35, dur - 0.35);
    }

    tank.reloadDuration = dur;
    tank.reloadTimer = dur;
    tank.roundShotsFired = 0;
    tank.roundShotsHit = 0;

    // #10 Smoke on reload
    if (tank.build.flags.has('smoke_on_reload')) {
      this.hazards.push({
        x: tank.x,
        y: tank.y,
        radius: 68,
        kind: 'smoke',
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        life: 3.0,
        maxLife: 3.0,
        damage: 0,
      });
    }
    // #122 Cryo Mine on reload
    if (tank.build.flags.has('cryo_mine_reload')) {
      this.hazards.push({
        x: tank.x,
        y: tank.y,
        radius: 24,
        kind: 'cryo_mine',
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        life: 10.0,
        maxLife: 10.0,
        damage: 22,
      });
    }
    // #274 Ally Reload Smoke
    if (isDraftTeamMode(this.config.subMode)) {
      const allyHasSupport = this.tanks.some(
        (a) => a.alive && a.id !== tank.id && a.teamId === tank.teamId && a.build.flags.has('ally_reload_smoke')
      );
      if (allyHasSupport) {
        this.hazards.push({
          x: tank.x,
          y: tank.y,
          radius: 56,
          kind: 'smoke',
          ownerId: tank.id,
          ownerTeamId: tank.teamId,
          life: 2.5,
          maxLife: 2.5,
          damage: 0,
        });
      }
    }
    // #350 Reload Guard: 0.5s free shield when reload starts
    if (tank.build.flags.has('shield_reload_guard')) {
      tank.blockActiveTimer = Math.max(tank.blockActiveTimer, 0.5);
      this.spawnRing(tank.x, tank.y, '#38BDF8', tank.radius + 14);
    }
  }

  // =========================================================================
  // UNIVERSAL PC SHIELD (BLOCK) + ALL 50 SHIELD CARDS
  // =========================================================================

  private activateShield(
    tank: DraftTank,
    originX?: number,
    originY?: number,
    isFreeTrigger = false
  ): void {
    if (!tank.alive) return;
    if (!isFreeTrigger) {
      if (tank.silenceTimer > 0) {
        this.spawnFloatingText(tank.x, tank.y - 22, 'ТИША!', '#A855F7');
        return;
      }
      if (tank.blockCharges <= 0) return;
      tank.blockCharges--;
      if (tank.blockCooldown <= 0) {
        tank.blockCooldown = tank.blockCdMax;
      }
    }

    const fl = tank.build.flags;
    const ox = originX ?? tank.x;
    const oy = originY ?? tank.y;
    tank.blockActiveTimer = Math.max(tank.blockActiveTimer, tank.build.blockDuration);
    tank.blockBlockedCount = 0;

    soundEngine.playRicochet(0.8);
    this.spawnRing(ox, oy, '#38BDF8', (tank.radius + 14) * tank.build.blockSizeMult);

    // #301 Echo: repeat block after 0.4s (only on non-free manual trigger so it doesn't loop infinitely)
    if (!isFreeTrigger && fl.has('shield_echo')) {
      tank.echoBlockTimer = 0.4;
    }

    // #306 Teleport: instant jump 150px along turretAngle
    if (fl.has('shield_teleport') && !isFreeTrigger) {
      const dist = 150;
      const dir = tank.turretAngle;
      const hit = raycastWalls(tank.x, tank.y, Math.cos(dir) * dist, Math.sin(dir) * dist, this.getAllTankWalls());
      const moveD = hit ? Math.max(0, hit.t * dist - tank.radius - 4) : dist;
      this.spawnRing(tank.x, tank.y, '#38BDF8', 36);
      tank.x += Math.cos(dir) * moveD;
      tank.y += Math.sin(dir) * moveD;
      this.spawnRing(tank.x, tank.y, '#A855F7', 42);
    }

    // #307 Shield Charge: dash forward 0.3s and trigger 2nd shield at end
    if (fl.has('shield_charge') && !isFreeTrigger) {
      tank.chargeDashTimer = 0.3;
    }

    // #308 Empower: next shot +50% speed, +40% dmg, triggers shield AoE at impact
    if (fl.has('shield_empower')) {
      tank.empowerNextShot = true;
      this.spawnFloatingText(tank.x, tank.y - 24, 'ЗАРЯД!', '#FBBF24');
    }

    // #311 Saw: spinning orbital saw blade for 2s
    if (fl.has('shield_saw')) {
      tank.sawOrbTimer = 2.0;
    }

    // #325 Dash Boost: +40% move speed for 1.5s
    if (fl.has('shield_dash_boost')) {
      tank.dashBoostTimer = 1.5;
    }

    // #330 Phase Blink: 0.35s full invulnerability passing through lasers/saws/spikes
    if (fl.has('shield_phase_blink')) {
      tank.invulnTimer = Math.max(tank.invulnTimer, 0.35);
      this.spawnFloatingText(tank.x, tank.y - 22, 'ФАЗА!', '#C084FC');
    }

    // #331 Overclock Reload: cuts remaining reload timer by 60%
    if (fl.has('shield_overclock_reload') && tank.reloading) {
      tank.reloadTimer *= 0.4;
      this.spawnFloatingText(tank.x, tank.y - 22, '⚡ РОЗГІН', '#FBBF24');
    }

    // #332 Laser Ward: 1.2s sweeping short front laser
    if (fl.has('shield_laser_ward')) {
      tank.laserWardTimer = 1.2;
    }

    // #335 Cryo Armor: +25 temporary blue shield for 3s
    if (fl.has('shield_cryo_armor')) {
      tank.shieldHp += 25;
      tank.cryoTempShieldAmt += 25;
      tank.cryoTempShieldTimer = 3.0;
    }

    // #349 Ally Aegis: grant active shield to nearest teammate
    if (fl.has('shield_ally_aegis') && isDraftTeamMode(this.config.subMode)) {
      const ally = this.tanks.find((a) => a.alive && a.id !== tank.id && a.teamId === tank.teamId);
      if (ally) {
        ally.blockActiveTimer = Math.max(ally.blockActiveTimer, tank.build.blockDuration);
        this.spawnRing(ally.x, ally.y, '#38BDF8', ally.radius + 16);
        this.spawnFloatingText(ally.x, ally.y - 22, 'ЕГІДА!', '#38BDF8');
      }
    }

    // #327 Mirror Image: 2s hologram decoy drawing bot fire
    if (fl.has('shield_mirror_image')) {
      const side = tank.turretAngle + Math.PI * 0.5;
      this.hazards.push({
        x: Math.max(40, Math.min(this.arena.width - 40, tank.x + Math.cos(side) * 42)),
        y: Math.max(40, Math.min(this.arena.height - 40, tank.y + Math.sin(side) * 42)),
        radius: tank.radius,
        kind: 'decoy',
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        life: 2.0,
        maxLife: 2.0,
        damage: 0,
        angle: tank.turretAngle,
        color: tank.color,
      });
    }

    // #336 Turret Guard: drops 3s mini-turret firing at enemies
    if (fl.has('shield_turret_guard')) {
      this.hazards.push({
        x: tank.x,
        y: tank.y,
        radius: 14,
        kind: 'turret_guard',
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        life: 3.0,
        maxLife: 3.0,
        damage: 14,
        angle: tank.turretAngle,
        fireTimer: 0.25,
        color: tank.color,
      });
    }

    // Fire AoE/utility payload at tank's current position
    this.triggerShieldPayloadAt(tank, tank.x, tank.y, false);
  }

  private triggerShieldPayloadAt(
    tank: DraftTank,
    ox: number,
    oy: number,
    isEmpowerImpact: boolean
  ): void {
    const fl = tank.build.flags;
    const teamMode = isDraftTeamMode(this.config.subMode);
    const areaScale = tank.build.blockSizeMult;

    // #309 Bombs Away: scatter 6 mini-bombs around origin
    if (fl.has('shield_bombs_away')) {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.random() * 0.25;
        const bx = ox + Math.cos(a) * 26;
        const by = oy + Math.sin(a) * 26;
        this.spawnBullet(tank, bx, by, a, 24, new Set(['parabolic_lob']), true);
        const last = this.bullets[this.bullets.length - 1];
        if (last) {
          last.splashRadius = 56 * areaScale;
          last.maxAge = 0.55;
          last.lobDuration = 0.55;
          last.vx = Math.cos(a) * 165;
          last.vy = Math.sin(a) * 165;
          last.color = '#F97316';
        }
      }
    }

    // #310 Overpower: AoE damage equal to 15% of Max HP
    if (fl.has('shield_overpower')) {
      const dmg = Math.round(tank.maxHp * 0.15);
      const rad = 115 * areaScale;
      this.spawnRing(ox, oy, '#EF4444', rad);
      for (const other of this.tanks) {
        if (!other.alive || other.id === tank.id) continue;
        if (teamMode && !this.config.friendlyFire && other.teamId === tank.teamId) continue;
        if (Math.hypot(other.x - ox, other.y - oy) < rad + other.radius) {
          this.applyDamage(other, dmg, tank, { labelColor: '#EF4444' });
        }
      }
    }

    // #312 Radar Shot: auto-fires fast shots at enemies within 250px
    if (fl.has('shield_radar_shot')) {
      for (const other of this.tanks) {
        if (!other.alive || other.id === tank.id) continue;
        if (teamMode && other.teamId === tank.teamId) continue;
        if (Math.hypot(other.x - ox, other.y - oy) < 255 * areaScale) {
          const ang = Math.atan2(other.y - oy, other.x - ox);
          this.spawnBullet(tank, ox, oy, ang, tank.build.damage * 0.65, new Set(), true);
        }
      }
    }

    // #313 EMP: ring of 8 slowing energy bullets (-50% enemy speed)
    if (fl.has('shield_emp')) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        this.spawnBullet(tank, ox, oy, a, 12, new Set(['cryo']), true);
        const last = this.bullets[this.bullets.length - 1];
        if (last) {
          last.color = '#38BDF8';
          last.maxAge = 0.7;
        }
      }
    }

    // #314 Static Field: 3.5s electric hazard zone slowing & zapping enemies
    if (fl.has('shield_static_field')) {
      this.hazards.push({
        x: ox,
        y: oy,
        radius: 82 * areaScale,
        kind: 'static_field',
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        life: 3.5,
        maxLife: 3.5,
        damage: 14,
      });
    }

    // #315 Supernova: 1s gravity pull -> stun burst
    if (fl.has('shield_supernova')) {
      this.hazards.push({
        x: ox,
        y: oy,
        radius: 130 * areaScale,
        kind: 'supernova',
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        life: 1.0,
        maxLife: 1.0,
        damage: 16,
        pulseDone: false,
      });
    }

    // #316 Healing Field: 4s green healing zone
    if (fl.has('shield_healing_field')) {
      this.hazards.push({
        x: ox,
        y: oy,
        radius: 84 * areaScale,
        kind: 'heal_field',
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        life: 4.0,
        maxLife: 4.0,
        damage: 14, // heal per sec
      });
    }

    // #317 Shockwave / #329 Force Push / legacy block_push: push enemies & enemy bullets away
    if (fl.has('shield_shockwave') || fl.has('shield_repulse_80') || fl.has('block_push')) {
      const mult = fl.has('shield_repulse_80') ? 1.8 : 1.0;
      const rad = 135 * areaScale;
      this.spawnRing(ox, oy, '#38BDF8', rad);
      for (const other of this.tanks) {
        if (!other.alive || other.id === tank.id) continue;
        if (teamMode && !this.config.friendlyFire && other.teamId === tank.teamId) continue;
        const d = Math.hypot(other.x - ox, other.y - oy);
        if (d < rad && d > 1) {
          other.x += ((other.x - ox) / d) * 62 * mult;
          other.y += ((other.y - oy) / d) * 62 * mult;
        }
      }
      for (const b of this.bullets) {
        if (b.ownerId === tank.id) continue;
        const d = Math.hypot(b.x - ox, b.y - oy);
        if (d < rad && d > 1) {
          const spd = Math.hypot(b.vx, b.vy) * (fl.has('shield_reflector_150') ? 1.5 : 1.1);
          const ang = Math.atan2(b.y - oy, b.x - ox);
          b.vx = Math.cos(ang) * spd;
          b.vy = Math.sin(ang) * spd;
          b.ownerId = tank.id;
          b.ownerTeamId = tank.teamId;
          b.hitIds.clear();
          b.hitIds.add(tank.id);
        }
      }
    }

    // #318 Implode: pulls nearby enemies sharply inward
    if (fl.has('shield_implode')) {
      const rad = 165 * areaScale;
      this.spawnRing(ox, oy, '#A855F7', rad);
      for (const other of this.tanks) {
        if (!other.alive || other.id === tank.id) continue;
        if (teamMode && other.teamId === tank.teamId) continue;
        const d = Math.hypot(other.x - ox, other.y - oy);
        if (d < rad && d > 18) {
          other.x -= ((other.x - ox) / d) * Math.min(72, d - 18);
          other.y -= ((other.y - oy) / d) * Math.min(72, d - 18);
        }
      }
    }

    // #319 Frost Slam: freezes/slows nearby enemies -45% for 2.5s
    if (fl.has('shield_frost_slam')) {
      const rad = 130 * areaScale;
      this.spawnRing(ox, oy, '#38BDF8', rad);
      for (const other of this.tanks) {
        if (!other.alive || other.id === tank.id) continue;
        if (teamMode && !this.config.friendlyFire && other.teamId === tank.teamId) continue;
        if (Math.hypot(other.x - ox, other.y - oy) < rad) {
          other.cryoTimer = Math.max(other.cryoTimer, 2.5);
          this.spawnFloatingText(other.x, other.y - 22, 'МОРОЗ!', '#38BDF8');
        }
      }
    }

    // #320 Silence: locks enemy weapon & shield for 1.5s
    if (fl.has('shield_silence')) {
      const rad = 140 * areaScale;
      this.spawnRing(ox, oy, '#C084FC', rad);
      for (const other of this.tanks) {
        if (!other.alive || other.id === tank.id) continue;
        if (teamMode && other.teamId === tank.teamId) continue;
        if (Math.hypot(other.x - ox, other.y - oy) < rad) {
          other.silenceTimer = Math.max(other.silenceTimer, 1.5);
          other.empTimer = Math.max(other.empTimer, 1.5);
          this.spawnFloatingText(other.x, other.y - 22, 'ТИША 1.5с', '#C084FC');
        }
      }
    }

    // #326 Smoke Screen / legacy smoke_block
    if (fl.has('shield_smoke_screen') || fl.has('smoke_block')) {
      this.hazards.push({
        x: ox,
        y: oy,
        radius: 68 * areaScale,
        kind: 'smoke',
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        life: 3.0,
        maxLife: 3.0,
        damage: 0,
      });
    }

    // #327 Mine Dropper
    if (fl.has('shield_mine_dropper')) {
      this.hazards.push({
        x: ox,
        y: oy,
        radius: 22,
        kind: 'mine',
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        life: 14.0,
        maxLife: 14.0,
        damage: 42,
      });
    }

    // #328 Thorns: 4 sharp spikes in cardinal directions
    if (fl.has('shield_thorns')) {
      for (let k = 0; k < 4; k++) {
        const a = tank.turretAngle + (k * Math.PI) / 2;
        this.spawnBullet(tank, ox, oy, a, 16, new Set(), true);
      }
    }

    // #333 Magnet Field: freeze nearby enemy bullets for 0.8s then scatter
    if (fl.has('shield_magnet_field')) {
      const rad = 140 * areaScale;
      this.spawnRing(ox, oy, '#60A5FA', rad);
      for (const b of this.bullets) {
        if (b.ownerId === tank.id) continue;
        if (Math.hypot(b.x - ox, b.y - oy) < rad) {
          b.freezeTimer = 0.8;
        }
      }
    }

    // #334 Acid Mist: 3.5s corrosive acid pool (15 HP/s)
    if (fl.has('shield_acid_mist')) {
      this.hazards.push({
        x: ox,
        y: oy,
        radius: 66 * areaScale,
        kind: 'acid',
        ownerId: tank.id,
        ownerTeamId: tank.teamId,
        life: 3.5,
        maxLife: 3.5,
        damage: 15,
      });
    }

    // #347 Pyro Nova: ignite nearby enemies for 3s DoT
    if (fl.has('shield_pyro_nova')) {
      const rad = 135 * areaScale;
      this.spawnRing(ox, oy, '#FB923C', rad);
      for (const other of this.tanks) {
        if (!other.alive || other.id === tank.id) continue;
        if (teamMode && !this.config.friendlyFire && other.teamId === tank.teamId) continue;
        if (Math.hypot(other.x - ox, other.y - oy) < rad) {
          other.burnTimer = Math.max(other.burnTimer, 3.0);
          other.burnTick = 0.35;
          other.burnOwnerId = tank.id;
          this.applyDamage(other, 10, tank, { labelColor: '#FB923C' });
        }
      }
    }

    // #348 Chain Zap: lightning strikes nearest enemy & chains to 2 more
    if (fl.has('shield_chain_zap')) {
      const hitSet = new Set<string>([tank.id]);
      let cx = ox;
      let cy = oy;
      for (let hop = 0; hop < 3; hop++) {
        let best: DraftTank | null = null;
        let bestD = 200 * areaScale;
        for (const other of this.tanks) {
          if (!other.alive || hitSet.has(other.id)) continue;
          if (teamMode && other.teamId === tank.teamId) continue;
          const d = Math.hypot(other.x - cx, other.y - cy);
          if (d < bestD) {
            bestD = d;
            best = other;
          }
        }
        if (!best) break;
        hitSet.add(best.id);
        this.beams.push({
          x1: cx,
          y1: cy,
          x2: best.x,
          y2: best.y,
          color: '#38BDF8',
          width: 3,
          life: 0.28,
          maxLife: 0.28,
        });
        this.applyDamage(best, 18 - hop * 3, tank, { labelColor: '#38BDF8' });
        cx = best.x;
        cy = best.y;
      }
    }

    if (isEmpowerImpact) {
      this.spawnRing(ox, oy, '#FBBF24', 56);
    }
  }

  private triggerTankAbility(tank: DraftTank): void {
    if (!tank.alive) return;
    const fl = tank.build.flags;

    // #281 Ally Position Swap
    if (fl.has('ally_swap') && tank.dashCooldown <= 0 && isDraftTeamMode(this.config.subMode)) {
      const ally = this.tanks.find((a) => a.alive && a.id !== tank.id && a.teamId === tank.teamId);
      if (ally) {
        const tx = tank.x;
        const ty = tank.y;
        tank.x = ally.x;
        tank.y = ally.y;
        ally.x = tx;
        ally.y = ty;
        tank.dashCooldown = 4.0;
        this.spawnRing(tank.x, tank.y, '#A855F7', 40);
        this.spawnRing(ally.x, ally.y, '#A855F7', 40);
        return;
      }
    }

    // #218 Teleport Module (140px forward)
    if (fl.has('blink_teleport') && tank.dashCooldown <= 0) {
      const dir = Math.hypot(tank.vx, tank.vy) > 20 ? Math.atan2(tank.vy, tank.vx) : tank.turretAngle;
      const dist = 140;
      const hit = raycastWalls(
        tank.x,
        tank.y,
        Math.cos(dir) * dist,
        Math.sin(dir) * dist,
        this.getAllTankWalls()
      );
      const moveD = hit ? Math.max(0, hit.t * dist - tank.radius - 4) : dist;
      this.spawnRing(tank.x, tank.y, '#38BDF8', 32);
      tank.x += Math.cos(dir) * moveD;
      tank.y += Math.sin(dir) * moveD;
      this.spawnRing(tank.x, tank.y, '#38BDF8', 38);
      tank.dashCooldown = 4.0;
      return;
    }

    // #203 Jet Dash
    if (fl.has('jet_dash') && tank.dashCharges > 0) {
      tank.dashCharges--;
      tank.dashTimer = fl.has('long_dash') ? 0.28 : 0.2;
      if (tank.dashCooldown <= 0) {
        tank.dashCooldown = fl.has('double_dash') ? 3.5 : 2.6;
      }
      if (fl.has('dash_fire_trail')) {
        this.hazards.push({
          x: tank.x,
          y: tank.y,
          radius: 26,
          kind: 'fire',
          ownerId: tank.id,
          ownerTeamId: tank.teamId,
          life: 2.4,
          maxLife: 2.4,
          damage: 11,
        });
      }
      if (fl.has('dash_snap_aim')) {
        const nearest = this.findNearestEnemy(tank);
        if (nearest) tank.turretAngle = Math.atan2(nearest.y - tank.y, nearest.x - tank.x);
      }
      if (isDraftTeamMode(this.config.subMode)) {
        for (const ally of this.tanks) {
          if (ally.alive && ally.id !== tank.id && ally.teamId === tank.teamId && ally.build.flags.has('ally_dash_boost')) {
            ally.allyDashBoostTimer = 2.5;
          }
        }
      }
      this.spawnRing(tank.x, tank.y, tank.color, 34);
      return;
    }

    // Fallback: activate PC Shield
    this.activateShield(tank);
  }

  private fireTank(tank: DraftTank, chargeMult: number): void {
    if (!tank.alive || tank.reloading || tank.cooldown > 0 || tank.empTimer > 0 || tank.silenceTimer > 0) return;
    if (tank.ammo <= 0) {
      this.triggerReload(tank);
      return;
    }

    const fl = tank.build.flags;
    let rate = tank.build.fireRate;
    if (tank.allyOverclockTimer > 0) rate *= 1.35;
    // #283 Pair Hunt: +25% fire rate if aiming within 25° of teammate
    if (fl.has('pair_hunt') && isDraftTeamMode(this.config.subMode)) {
      const aligned = this.tanks.some(
        (a) =>
          a.alive &&
          a.id !== tank.id &&
          a.teamId === tank.teamId &&
          Math.abs(normalizeAngle(a.turretAngle - tank.turretAngle)) < 0.45
      );
      if (aligned) rate *= 1.25;
    }

    tank.cooldown = 1 / rate;
    tank.ammo -= 1;
    tank.recoil = 6;
    tank.roundShotsFired += 1;
    tank.totalShotsFired += 1;
    const isFirstInMag = tank.shotIndexInMag === 0;
    const isLastInMag = tank.ammo === 0;
    tank.shotIndexInMag += 1;

    // Damage modifiers per shot
    let dmg = tank.build.damage * chargeMult;
    if (fl.has('first_shot_60') && isFirstInMag) dmg *= 1.6;
    if (fl.has('last_shot_boom') && isLastInMag) dmg *= 1.25;
    if (fl.has('hot_barrel')) {
      dmg *= 1 + (tank.shotIndexInMag - 1) * 0.15;
      if (isLastInMag) tank.cooldown += 0.2;
    }
    if (fl.has('unstable_powder')) dmg *= 0.8 + Math.random() * 0.9;
    if (fl.has('blood_armor_50')) {
      const missingRatio = 1 - tank.hp / tank.maxHp;
      dmg *= 1 + missingRatio * 0.5;
    }
    if (fl.has('speed_to_dmg_30')) {
      const spdRatio = Math.min(1, Math.hypot(tank.vx, tank.vy) / Math.max(100, tank.build.moveSpeed));
      dmg *= 1 + spdRatio * 0.3;
    }
    if (tank.blockEmpowered) {
      dmg *= 1.4;
      tank.blockEmpowered = false;
    }
    const isEmpoweredShot = tank.empowerNextShot;
    if (isEmpoweredShot) {
      dmg *= 1.4;
      tank.empowerNextShot = false;
    }
    if (tank.heavyCounterReady) {
      dmg *= 2.0;
      tank.heavyCounterReady = false;
      this.spawnFloatingText(tank.x, tank.y - 24, 'КОНТРУДАР ×2!', '#FBBF24');
    }
    if (this.isClutchActive(tank)) dmg *= 1.5;

    // Team damage synergies (#254, #266, #259, #291)
    if (isDraftTeamMode(this.config.subMode)) {
      const teamAllies = this.tanks.filter((a) => a.id !== tank.id && a.teamId === tank.teamId);
      if (fl.has('ally_death_rage') && teamAllies.some((a) => !a.alive)) dmg *= 1.4;
      if (fl.has('living_ally_dmg')) {
        const aliveAllies = teamAllies.filter((a) => a.alive).length;
        dmg *= 1 + aliveAllies * 0.1;
      }
      if (fl.has('sync_volley') && teamAllies.some((a) => a.alive && a.cooldown > 0.05)) {
        dmg *= 1.25;
      }
      // #147 Galvanic: shots charge ally shield +5%
      if (fl.has('galvanic_shield')) {
        for (const a of teamAllies) {
          if (a.alive && a.shieldMax > 0) a.shieldHp = Math.min(a.shieldMax, a.shieldHp + Math.max(2, a.shieldMax * 0.05));
        }
      }
    } else if (fl.has('wolf_pack_ffa')) {
      const otherAlive = this.tanks.filter((o) => o.alive && o.id !== tank.id);
      if (otherAlive.length >= 2) dmg *= 1.25;
    }

    // Build projectile angle list
    const baseAngle =
      fl.has('first_side_90') && isFirstInMag ? tank.turretAngle + Math.PI * 0.5 : tank.turretAngle;
    const angles: number[] = [];

    if (fl.has('diag_15')) {
      angles.push(baseAngle - 0.26, baseAngle + 0.26);
    } else if (fl.has('dual_6deg')) {
      angles.push(baseAngle - 0.105, baseAngle + 0.105);
    } else {
      const totalCount = 1 + tank.build.extraBullets;
      const fanStep = totalCount > 1 ? Math.max(0.11, tank.build.spreadRad * 1.4) : 0;
      for (let i = 0; i < totalCount; i++) {
        const offset = totalCount > 1 ? (i - (totalCount - 1) * 0.5) * fanStep : 0;
        const jitter = (Math.random() - 0.5) * 2 * tank.build.spreadRad;
        angles.push(baseAngle + offset + jitter);
      }
    }

    const muzzleDist = tank.radius + 11;
    const spawnX = tank.x + Math.cos(tank.turretAngle) * muzzleDist;
    const spawnY = tank.y + Math.sin(tank.turretAngle) * muzzleDist;

    const bulletFlags = new Set(fl);
    if (isLastInMag && fl.has('last_shot_boom')) bulletFlags.add('last_shot_boom_active');
    if (tank.staticCharged) {
      bulletFlags.add('chain_shock');
      tank.staticCharged = false;
    }
    if (fl.has('every_4th_fire') && tank.totalShotsFired % 4 === 0) {
      bulletFlags.add('burn');
      bulletFlags.add('pyro_wave_4');
    }

    for (const a of angles) {
      this.spawnBullet(tank, spawnX, spawnY, a, dmg, bulletFlags, false);
      if (isEmpoweredShot) {
        const spawned = this.bullets[this.bullets.length - 1];
        if (spawned) {
          spawned.vx *= 1.5;
          spawned.vy *= 1.5;
          spawned.empowerOnHit = true;
          spawned.color = '#FBBF24';
        }
      }
    }

    // #36 Rear Shot
    if (fl.has('rear_shot')) {
      this.spawnBullet(tank, tank.x - Math.cos(tank.turretAngle) * muzzleDist, tank.y - Math.sin(tank.turretAngle) * muzzleDist, tank.turretAngle + Math.PI, dmg * 0.75, bulletFlags, false);
    }
    // #64 Crossfire ±45°
    if (fl.has('crossfire_45')) {
      this.spawnBullet(tank, spawnX, spawnY, baseAngle - Math.PI * 0.25, dmg * 0.45, bulletFlags, false);
      this.spawnBullet(tank, spawnX, spawnY, baseAngle + Math.PI * 0.25, dmg * 0.45, bulletFlags, false);
    }

    // Recoil pushback (#17, #24)
    if (tank.build.recoilKnockback > 0 && !fl.has('knockback_immune')) {
      tank.x -= Math.cos(tank.turretAngle) * 14 * tank.build.recoilKnockback;
      tank.y -= Math.sin(tank.turretAngle) * 14 * tank.build.recoilKnockback;
    }

    soundEngine.playFire(tank.build.bulletSize >= 1.35);

    if (tank.isLocalHuman && this.config.isMultiplayer && this.callbacks.onMultiplayerLocalFire) {
      this.callbacks.onMultiplayerLocalFire(tank.slotId, tank.turretAngle, spawnX, spawnY);
    }

    // #302 Last Ammo Shield: automatically triggers free shield on final round in magazine!
    if (isLastInMag && fl.has('shield_last_ammo')) {
      this.activateShield(tank, tank.x, tank.y, true);
    }

    // Automatic full-magazine reload once 0 shells remain!
    if (tank.ammo <= 0) {
      this.triggerReload(tank);
    }
  }

  private spawnBullet(
    owner: DraftTank,
    x: number,
    y: number,
    angle: number,
    damage: number,
    flags: Set<string>,
    isSubProjectile: boolean
  ): void {
    const speed = owner.build.bulletSpeed;
    const isLob = flags.has('parabolic_lob') || flags.has('lobbing_bounce');
    const isSkyDrop = flags.has('sky_drop') && !isSubProjectile;
    const splash =
      owner.build.splashRadius +
      (flags.has('last_shot_boom_active') ? 48 : 0) +
      (this.anyTankHasFlag('anarchy_boom') ? 20 : 0);

    const bulletColor = flags.has('heal_bullet')
      ? '#34D399'
      : flags.has('cryo')
        ? '#38BDF8'
        : flags.has('burn')
          ? '#F97316'
          : flags.has('acid_puddle')
            ? '#84CC16'
            : owner.color;

    this.bullets.push({
      id: this.nextBulletId++,
      ownerId: owner.id,
      ownerTeamId: owner.teamId,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: isSubProjectile ? Math.max(3, owner.build.bulletSize * 0.65) : owner.build.bulletSize,
      damage,
      bounces: 0,
      maxBounces: flags.has('parabolic_lob') ? 0 : owner.build.ricochet,
      pierceLeft: owner.build.pierce,
      wallPhaseLeft:
        (flags.has('phase_first_wall') ? 1 : 0) +
        (flags.has('wall_pierce_1') ? 1 : 0) +
        (flags.has('teardown_pierce') ? 1 : 0),
      age: 0,
      maxAge: owner.build.bulletRange,
      color: bulletColor,
      trail: [{ x, y }],
      hitIds: new Set(),
      homing: owner.build.homing,
      splashRadius: splash,
      ffMult: owner.build.ffMult,
      originX: x,
      originY: y,
      flags: new Set(flags),
      wavePhase: 0,
      zigzagTimer: 0.25,
      boomerangReturning: false,
      orbitalTimer: flags.has('orbital_charge') && !isSubProjectile ? 0.95 : 0,
      orbitalAngle: angle,
      splitDone: isSubProjectile,
      lobbing: isLob,
      lobDuration: 0.65,
      skyDropDelay: isSkyDrop ? 0.6 : 0,
      skyTargetX: owner.isLocalHuman ? this.mouseWorldX : x + Math.cos(angle) * 240,
      skyTargetY: owner.isLocalHuman ? this.mouseWorldY : y + Math.sin(angle) * 240,
      stuckTargetId: null,
      stuckTimer: 0,
      rotorTimer: 0,
      echoSpawned: isSubProjectile,
    });
  }

  // =========================================================================
  // BULLETS, TRAJECTORIES, VOXEL TEARDOWN & STATUSES
  // =========================================================================

  private updateBullets(dt: number): void {
    const teamMode = isDraftTeamMode(this.config.subMode);

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.age += dt;
      const owner = this.tanks.find((t) => t.id === b.ownerId) ?? null;

      // #87 Echo Shot (spawns 2nd bullet at 0.5s)
      if (b.flags.has('echo_shot') && !b.echoSpawned && b.age >= 0.45 && owner) {
        b.echoSpawned = true;
        this.spawnBullet(owner, b.originX, b.originY, Math.atan2(b.vy, b.vx), b.damage * 0.4, b.flags, true);
      }

      // #86 Sky Drop (falls onto target after 0.6s)
      if (b.skyDropDelay > 0) {
        b.skyDropDelay -= dt;
        b.x = b.skyTargetX;
        b.y = b.skyTargetY;
        if (b.skyDropDelay <= 0) {
          this.triggerExplosion(b.skyTargetX, b.skyTargetY, Math.max(52, b.splashRadius), b.damage, owner, b.ffMult, b.flags);
          this.bullets.splice(i, 1);
        }
        continue;
      }

      // #140 Sticky Plastid attached to enemy
      if (b.stuckTargetId) {
        const tgt = this.tanks.find((t) => t.id === b.stuckTargetId && t.alive);
        if (tgt) {
          b.x = tgt.x;
          b.y = tgt.y;
        }
        b.stuckTimer -= dt;
        if (b.stuckTimer <= 0) {
          this.triggerExplosion(b.x, b.y, Math.max(56, b.splashRadius), b.damage * 0.9, owner, b.ffMult, b.flags);
          this.bullets.splice(i, 1);
        }
        continue;
      }

      // #58 Orbital Charge (orbits player briefly before launching)
      if (b.orbitalTimer > 0 && owner && owner.alive) {
        b.orbitalTimer -= dt;
        b.orbitalAngle += dt * 7.5;
        b.x = owner.x + Math.cos(b.orbitalAngle) * (owner.radius + 20);
        b.y = owner.y + Math.sin(b.orbitalAngle) * (owner.radius + 20);
        continue;
      }

      // #57 Boomerang return
      if (b.flags.has('boomerang') && !b.boomerangReturning && b.age >= b.maxAge * 0.45) {
        b.boomerangReturning = true;
        b.hitIds.clear();
      }
      if (b.boomerangReturning && owner && owner.alive) {
        const ang = Math.atan2(owner.y - b.y, owner.x - b.x);
        const spd = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(ang) * spd;
        b.vy = Math.sin(ang) * spd;
        if (Math.hypot(owner.x - b.x, owner.y - b.y) < owner.radius + 8) {
          this.bullets.splice(i, 1);
          continue;
        }
      }

      // #65 Split at 50% flight
      if (b.flags.has('split_midflight') && !b.splitDone && b.age >= b.maxAge * 0.38 && owner) {
        b.splitDone = true;
        const baseA = Math.atan2(b.vy, b.vx);
        this.spawnBullet(owner, b.x, b.y, baseA - 0.25, b.damage * 0.65, b.flags, true);
        this.spawnBullet(owner, b.x, b.y, baseA + 0.25, b.damage * 0.65, b.flags, true);
        this.bullets.splice(i, 1);
        continue;
      }

      // #56 Spiral Wave & #91 Zigzag
      if (b.flags.has('wave_spiral')) {
        b.wavePhase += dt * 16;
        const curA = Math.atan2(b.vy, b.vx) + Math.cos(b.wavePhase) * 2.2 * dt;
        const spd = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(curA) * spd;
        b.vy = Math.sin(curA) * spd;
      }
      if (b.flags.has('zigzag')) {
        b.zigzagTimer -= dt;
        if (b.zigzagTimer <= 0) {
          b.zigzagTimer = 0.24;
          const sign = Math.floor(b.age / 0.24) % 2 === 0 ? 1 : -1;
          const curA = Math.atan2(b.vy, b.vx) + sign * 0.42;
          const spd = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(curA) * spd;
          b.vy = Math.sin(curA) * spd;
        }
      }

      // Homing (#59, #60, #69, #83, #94)
      let effectiveHoming = b.homing;
      if (b.flags.has('behind_wall_homing')) effectiveHoming += 0.35;
      if (effectiveHoming > 0 && !b.boomerangReturning) {
        let bestTgt: DraftTank | null = null;
        let bestDist = 260;
        for (const t of this.tanks) {
          if (!t.alive || t.id === b.ownerId) continue;
          if (!b.flags.has('homing_all') && teamMode && t.teamId === b.ownerTeamId) continue;
          const d = Math.hypot(t.x - b.x, t.y - b.y);
          const priorityDist = t.build.flags.has('aggro_magnet') ? d * 0.65 : d;
          if (priorityDist < bestDist) {
            bestDist = priorityDist;
            bestTgt = t;
          }
        }
        if (bestTgt) {
          const desired = Math.atan2(bestTgt.y - b.y, bestTgt.x - b.x);
          const curA = Math.atan2(b.vy, b.vx);
          const nextA = turnTowardAngle(curA, desired, effectiveHoming * 4.2 * dt);
          const spd = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(nextA) * spd;
          b.vy = Math.sin(nextA) * spd;
        }
      }

      // #79 Black Hole Bullet pulls nearby bullets
      if (b.flags.has('black_hole_bullet')) {
        for (const ob of this.bullets) {
          if (ob.id === b.id) continue;
          const d = Math.hypot(b.x - ob.x, b.y - ob.y);
          if (d > 4 && d < 85) {
            ob.vx += ((b.x - ob.x) / d) * 280 * dt;
            ob.vy += ((b.y - ob.y) / d) * 280 * dt;
          }
        }
      }

      // #111 Radiation Bullet Aura micro-damage
      if (b.flags.has('rad_bullet_aura')) {
        for (const t of this.tanks) {
          if (!t.alive || t.id === b.ownerId) continue;
          if (!this.config.friendlyFire && teamMode && t.teamId === b.ownerTeamId) continue;
          if (Math.hypot(t.x - b.x, t.y - b.y) < 42) {
            this.applyDamage(t, 14 * dt, owner, { isDot: true });
          }
        }
      }

      // #118 Acid Trail
      if (b.flags.has('acid_trail') && Math.random() < dt * 7) {
        this.hazards.push({
          x: b.x,
          y: b.y,
          radius: 16,
          kind: 'acid',
          ownerId: b.ownerId,
          ownerTeamId: b.ownerTeamId,
          life: 2.0,
          maxLife: 2.0,
          damage: 9,
        });
      }

      // Step movement
      const nextX = b.x + b.vx * dt;
      const nextY = b.y + b.vy * dt;

      // #62 Portal Wrap around arena edges
      if (b.flags.has('portal_wrap')) {
        const wt = this.arena.wallThickness;
        if (nextX < wt) {
          b.x = this.arena.width - wt - 4;
          b.y = nextY;
          b.trail = [{ x: b.x, y: b.y }];
          continue;
        } else if (nextX > this.arena.width - wt) {
          b.x = wt + 4;
          b.y = nextY;
          b.trail = [{ x: b.x, y: b.y }];
          continue;
        } else if (nextY < wt) {
          b.x = nextX;
          b.y = this.arena.height - wt - 4;
          b.trail = [{ x: b.x, y: b.y }];
          continue;
        } else if (nextY > this.arena.height - wt) {
          b.x = nextX;
          b.y = wt + 4;
          b.trail = [{ x: b.x, y: b.y }];
          continue;
        }
      }

      // #333 Magnet Field: frozen bullets suspend mid-air for 0.8s then scatter
      if (b.freezeTimer && b.freezeTimer > 0) {
        b.freezeTimer -= dt;
        if (b.freezeTimer <= 0) {
          b.freezeTimer = 0;
          const spd = Math.hypot(b.vx, b.vy);
          const randA = Math.random() * Math.PI * 2;
          b.vx = Math.cos(randA) * spd;
          b.vy = Math.sin(randA) * spd;
        }
        continue;
      }

      // Wall Collision Check (Lobbing shells fly over low blocks until landing!)
      const activeWallList =
        b.lobbing && b.age < b.lobDuration
          ? this.arena.outerWalls
              .concat(this.arena.blocks.filter((bl) => bl.kind === 'pillar'))
              .concat(this.movingBlockRects)
          : this.getAllBulletWalls();

      const hitWall = this.findBulletWallHit(b.x, b.y, nextX, nextY, b.radius, activeWallList);

      if (hitWall) {
        // Check if impacted wall belongs to a special functional voxel block
        const hitBlock = this.arena.blocks.find(
          (bl) =>
            Boolean(bl.voxel) &&
            hitWall.hx >= bl.x - 4 &&
            hitWall.hx <= bl.x + bl.w + 4 &&
            hitWall.hy >= bl.y - 4 &&
            hitWall.hy <= bl.y + bl.h + 4
        );
        const hitMat = hitBlock?.voxel?.material;

        // Carve Teardown Voxel Hole on hit!
        this.damageVoxelBlocksAt(hitWall.hx, hitWall.hy, b.damage, b.flags, owner);
        if (b.empowerOnHit && owner && owner.alive) {
          b.empowerOnHit = false;
          this.triggerShieldPayloadAt(owner, hitWall.hx, hitWall.hy, true);
        }

        // Functional block modifiers on bullet impact
        if (hitMat === 'sandbag') {
          b.bounces = b.maxBounces;
          this.spawnSparks(hitWall.hx, hitWall.hy, '#D6B88C', 7);
        } else if (hitMat === 'rubber') {
          b.maxBounces = Math.max(b.maxBounces, b.bounces + 1);
          const curSpd = Math.hypot(b.vx, b.vy);
          if (curSpd > 1 && curSpd < 1050) {
            const boost = Math.min(1050 / curSpd, 1.3);
            b.vx *= boost;
            b.vy *= boost;
          }
          this.spawnRing(hitWall.hx, hitWall.hy, '#FACC15', 24);
        } else if (hitMat === 'mirror' && !b.mirrorSplitDone && owner && this.bullets.length < 220) {
          b.mirrorSplitDone = true;
          const rvx = hitWall.nx !== 0 ? -b.vx : b.vx;
          const rvy = hitWall.ny !== 0 ? -b.vy : b.vy;
          const baseAng = Math.atan2(rvy, rvx);
          for (const offset of [-0.36, 0.36]) {
            const beforeLen = this.bullets.length;
            this.spawnBullet(
              owner,
              hitWall.hx + hitWall.nx * (b.radius + 2),
              hitWall.hy + hitWall.ny * (b.radius + 2),
              baseAng + offset,
              b.damage * 0.72,
              b.flags,
              true
            );
            if (this.bullets.length > beforeLen) {
              const spawned = this.bullets[this.bullets.length - 1];
              spawned.mirrorSplitDone = true;
              spawned.maxBounces = Math.max(spawned.maxBounces, 1);
            }
          }
          this.spawnRing(hitWall.hx, hitWall.hy, '#E879F9', 26);
          soundEngine.playRicochet(b.bounces + 1);
          this.bullets.splice(i, 1);
          continue;
        }

        if (b.wallPhaseLeft > 0 && !hitWall.rect.highWall) {
          b.wallPhaseLeft -= 1;
          b.x = nextX;
          b.y = nextY;
        } else if (b.bounces < b.maxBounces) {
          b.bounces += 1;
          if (hitWall.nx !== 0) b.vx = -b.vx;
          if (hitWall.ny !== 0) b.vy = -b.vy;
          b.x = hitWall.hx + hitWall.nx * (b.radius + 1.5);
          b.y = hitWall.hy + hitWall.ny * (b.radius + 1.5);
          b.hitIds.clear();

          // Ricochet Card Modifiers!
          if (b.flags.has('bounce_dmg_10')) b.damage *= 1.1;
          if (b.flags.has('bounce_decay_15')) b.damage *= 0.85;
          if (b.flags.has('steel_ricochet_3') && b.bounces >= 3) b.damage *= 1.5;
          if (b.flags.has('bounce_speed_20')) {
            b.vx *= 1.2;
            b.vy *= 1.2;
          }
          if (b.flags.has('double_speed_after_1') && b.bounces === 1) {
            b.vx *= 1.75;
            b.vy *= 1.75;
          }
          if (b.flags.has('bounce_grow_30')) b.radius = Math.min(20, b.radius * 1.3);
          if (b.flags.has('smart_ricochet')) {
            const tgt = this.findNearestEnemyFromPoint(b.x, b.y, b.ownerId, b.ownerTeamId);
            if (tgt) {
              const spd = Math.hypot(b.vx, b.vy);
              const ang = Math.atan2(tgt.y - b.y, tgt.x - b.x);
              const cur = Math.atan2(b.vy, b.vx);
              const steered = turnTowardAngle(cur, ang, 0.7);
              b.vx = Math.cos(steered) * spd;
              b.vy = Math.sin(steered) * spd;
            }
          }
          if (b.flags.has('tri_split_bounce') && b.bounces === 1 && owner) {
            const baseA = Math.atan2(b.vy, b.vx);
            this.spawnBullet(owner, b.x, b.y, baseA + (Math.PI * 2) / 3, b.damage * 0.6, b.flags, true);
            this.spawnBullet(owner, b.x, b.y, baseA - (Math.PI * 2) / 3, b.damage * 0.6, b.flags, true);
          }
          if (b.flags.has('bounce_spark') && owner) {
            this.spawnBullet(owner, b.x, b.y, Math.random() * Math.PI * 2, b.damage * 0.25, new Set(), true);
          }
          if (b.flags.has('cryo_bounce')) {
            this.hazards.push({
              x: b.x,
              y: b.y,
              radius: 32,
              kind: 'cryo_mine',
              ownerId: b.ownerId,
              ownerTeamId: b.ownerTeamId,
              life: 3.5,
              maxLife: 3.5,
              damage: 12,
            });
          }
          if (b.flags.has('bounce_laser')) {
            const curA = Math.atan2(b.vy, b.vx);
            this.beams.push({
              x1: b.x,
              y1: b.y,
              x2: b.x + Math.cos(curA) * 140,
              y2: b.y + Math.sin(curA) * 140,
              color: '#38BDF8',
              width: 4,
              life: 0.16,
              maxLife: 0.16,
            });
          }
          soundEngine.playRicochet(b.bounces);
        } else {
          // Final wall impact
          if (b.flags.has('wall_cluster_2') && !b.splitDone && owner) {
            const reflA = Math.atan2(hitWall.ny, hitWall.nx);
            this.spawnBullet(owner, hitWall.hx + hitWall.nx * 6, hitWall.hy + hitWall.ny * 6, reflA - 0.45, b.damage * 0.55, b.flags, true);
            this.spawnBullet(owner, hitWall.hx + hitWall.nx * 6, hitWall.hy + hitWall.ny * 6, reflA + 0.45, b.damage * 0.55, b.flags, true);
          }
          if (b.splashRadius > 0 || b.flags.has('wall_hit_boom')) {
            this.triggerExplosion(hitWall.hx, hitWall.hy, Math.max(36, b.splashRadius), b.damage * 0.75, owner, b.ffMult, b.flags);
          }
          this.spawnSparks(hitWall.hx, hitWall.hy, b.color, 5);
          this.bullets.splice(i, 1);
          continue;
        }
      } else {
        b.x = nextX;
        b.y = nextY;
      }

      // Smoke Evaporation (#137)
      if (b.flags.has('smoke_dmg_25')) {
        for (const h of this.hazards) {
          if (h.kind === 'smoke' && Math.hypot(b.x - h.x, b.y - h.y) < h.radius) {
            b.damage *= 1.25;
            b.flags.delete('smoke_dmg_25');
            break;
          }
        }
      }

      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 7) b.trail.shift();

      // Bullet-vs-Bullet Reflection (#84)
      if (b.flags.has('bullet_reflector')) {
        for (const ob of this.bullets) {
          if (ob.id === b.id || ob.ownerId === b.ownerId) continue;
          if (Math.hypot(ob.x - b.x, ob.y - b.y) < b.radius + ob.radius + 6) {
            ob.vx = -ob.vx;
            ob.vy = -ob.vy;
            ob.ownerId = b.ownerId;
            ob.ownerTeamId = b.ownerTeamId;
          }
        }
      }

      // Tank Hit Detection
      let consumed = false;
      for (const target of this.tanks) {
        if (!target.alive) continue;
        // Don't hit self unless bounced!
        if (target.id === b.ownerId && b.bounces === 0 && b.age < 0.25) continue;
        if (b.hitIds.has(target.id)) continue;

        const d = Math.hypot(target.x - b.x, target.y - b.y);
        // #219 Graze Boost
        if (d < target.radius + 36 && d > target.radius + b.radius && target.id !== b.ownerId && target.build.flags.has('graze_boost')) {
          target.grazeBoostTimer = 1.0;
        }

        if (d < target.radius + b.radius) {
          const isAlly = teamMode && target.teamId === b.ownerTeamId && target.id !== b.ownerId;

          // #256 Heal Bullet: heals teammate instead of Friendly Fire!
          if (isAlly && b.flags.has('heal_bullet')) {
            const heal = Math.round(b.damage * 0.7);
            target.hp = Math.min(target.maxHp, target.hp + heal);
            this.spawnFloatingText(target.x, target.y - 20, `+${heal} HP`, '#34D399');
            this.spawnRing(target.x, target.y, '#34D399', 26);
            consumed = true;
            break;
          }

          // #257 Friendly Ricochet / #295 Partner Kinetics: bounces off ally toward enemies!
          if (isAlly && b.flags.has('friendly_ricochet')) {
            const enemy = this.findNearestEnemyFromPoint(target.x, target.y, b.ownerId, b.ownerTeamId);
            const spd = Math.hypot(b.vx, b.vy);
            const ang = enemy ? Math.atan2(enemy.y - target.y, enemy.x - target.x) : Math.atan2(-b.vy, -b.vx);
            b.vx = Math.cos(ang) * spd;
            b.vy = Math.sin(ang) * spd;
            b.hitIds.add(target.id);
            if (b.flags.has('ally_bounce_60')) b.damage *= 1.6;
            soundEngine.playRicochet(1);
            break;
          }

          // #265 Ally Overclock Shot
          if (isAlly && b.flags.has('ally_overclock_shot')) {
            target.allyOverclockTimer = 2.0;
            this.spawnFloatingText(target.x, target.y - 20, '⚡ +35% ТЕМП', '#FBBF24');
          }

          // If Friendly Fire is OFF in lobby, pass through allies harmlessly
          if (isAlly && !this.config.friendlyFire) {
            continue;
          }

          // Universal PC Shield / Active Block Ring (360° baseline + all 50 Shield Cards!)
          if (target.blockActiveTimer > 0) {
            target.blockBlockedCount += 1;
            this.spawnRing(target.x, target.y, '#38BDF8', (target.radius + 14) * target.build.blockSizeMult);
            if (target.build.flags.has('block_empower_40')) target.blockEmpowered = true;
            if (target.build.flags.has('block_to_ammo') || target.build.flags.has('shield_scavenger_ammo')) {
              target.ammo = Math.min(target.maxAmmo, target.ammo + 1);
              this.spawnFloatingText(target.x, target.y - 20, '+1 ПАТР', '#38BDF8');
            }
            if (target.build.flags.has('shield_vampiric')) {
              target.hp = Math.min(target.maxHp, target.hp + 12);
              this.spawnFloatingText(target.x, target.y - 20, '+12 HP', '#34D399');
            }
            if (target.build.flags.has('shield_heavy_counter')) {
              target.heavyCounterReady = true;
            }
            if (target.build.flags.has('share_block_shield') && teamMode) {
              const ally = this.tanks.find((a) => a.alive && a.id !== target.id && a.teamId === target.teamId);
              if (ally) ally.shieldHp = Math.min(Math.max(ally.shieldMax, 30), ally.shieldHp + 10);
            }
            if (target.build.flags.has('block_sparks_3')) {
              for (let s = -1; s <= 1; s++) {
                this.spawnBullet(target, target.x, target.y, target.turretAngle + s * 0.3, 12, new Set(), true);
              }
            }
            // Baseline PC Shield reflects enemy bullets back (Reflector #321 adds +150% dmg & speed!)
            const reflectMult = target.build.flags.has('shield_reflector_150') ? 2.5 : 1.05;
            const speedMult = target.build.flags.has('shield_reflector_150') ? 1.85 : 1.05;
            b.vx = -b.vx * speedMult;
            b.vy = -b.vy * speedMult;
            b.damage *= reflectMult;
            b.ownerId = target.id;
            b.ownerTeamId = target.teamId;
            b.hitIds.clear();
            b.hitIds.add(target.id);
            b.color = '#38BDF8';
            soundEngine.playRicochet(1);
            this.spawnFloatingText(target.x, target.y - 22, target.build.flags.has('shield_reflector_150') ? 'ВІДБИТТЯ ×2.5!' : 'БЛОК!', '#38BDF8');
            break;
          }

          // #194 Hull Deflect 15%
          if (target.build.flags.has('hull_deflect_15') && Math.random() < 0.15) {
            b.vx = -b.vx;
            b.vy = -b.vy;
            b.ownerId = target.id;
            b.ownerTeamId = target.teamId;
            b.hitIds.add(target.id);
            soundEngine.playRicochet(1);
            break;
          }

          // Compute hit damage with modifiers
          let hitDmg = b.damage;
          if (isAlly) hitDmg *= b.ffMult;
          if (b.flags.has('bonus_vs_cryo') && (target.cryoTimer > 0 || target.frozenTimer > 0)) hitDmg *= 1.2;
          if (b.flags.has('crystal_ricochet') && b.bounces > 0 && target.frozenTimer > 0) hitDmg *= 1.35;
          if (b.flags.has('thermal_shock') && ((b.flags.has('burn') && target.cryoTimer > 0) || (b.flags.has('cryo') && target.burnTimer > 0))) {
            hitDmg *= 1.8;
          }
          if (target.markedTimer > 0 && teamMode && target.markedByTeam === b.ownerTeamId) {
            hitDmg *= 1.25;
          }
          if (b.flags.has('leader_hunter') && this.isTeamLeader(target.teamId)) {
            hitDmg *= 1.3;
          }
          if (b.bounces > 0 && target.build.flags.has('ricochet_resist_40')) {
            hitDmg *= 0.6;
          }
          if (target.build.flags.has('anti_sniper_30') && Math.hypot(b.x - b.originX, b.y - b.originY) > 360) {
            hitDmg *= 0.7;
          }

          // Apply hit!
          if (owner) {
            owner.roundShotsHit += 1;
            // #304 Refresh: enemy hit instantly resets shield cooldown
            if (!isAlly && owner.id !== target.id && owner.build.flags.has('shield_refresh_on_hit')) {
              owner.blockCooldown = 0;
              owner.blockCharges = owner.blockMaxCharges;
            }
          }
          this.applyDamage(target, hitDmg, owner, {
            fromAngle: Math.atan2(b.vy, b.vx),
            isShieldBonus: b.flags.has('plasma_anti_shield') || b.flags.has('anti_shield_wall_40'),
            isFriendlyFire: isAlly,
          });

          // #308 Empower: trigger all shield AoE effects at bullet impact point!
          if (b.empowerOnHit && owner && owner.alive) {
            b.empowerOnHit = false;
            this.triggerShieldPayloadAt(owner, target.x, target.y, true);
          }

          // Apply Bullet Status Effects
          this.applyBulletStatuses(b, target, owner);

          // #140 Sticky Plastid
          if (b.flags.has('sticky_plastid')) {
            b.stuckTargetId = target.id;
            b.stuckTimer = 1.0;
            break;
          }

          // Splash on direct hit
          if (b.splashRadius > 0) {
            this.triggerExplosion(b.x, b.y, b.splashRadius, hitDmg * 0.6, owner, b.ffMult, b.flags, target.id);
          }

          b.hitIds.add(target.id);
          if (b.pierceLeft > 0) {
            b.pierceLeft -= 1;
          } else {
            consumed = true;
            break;
          }
        }
      }

      if (consumed || b.age >= b.maxAge) {
        if (!consumed && b.splashRadius > 0 && b.lobbing) {
          this.triggerExplosion(b.x, b.y, b.splashRadius, b.damage, owner, b.ffMult, b.flags);
        }
        this.bullets.splice(i, 1);
      }
    }
  }

  private applyBulletStatuses(b: DraftBullet, target: DraftTank, owner: DraftTank | null): void {
    const fl = b.flags;
    const durScale = target.build.flags.has('status_resist') ? 0.5 : 1.0;

    if (fl.has('burn')) {
      target.burnTimer = Math.max(target.burnTimer, 3.0 * durScale);
      target.burnTick = 0.4;
      target.burnOwnerId = owner?.id ?? null;
    }
    if (fl.has('cryo')) {
      target.cryoTimer = Math.max(target.cryoTimer, 2.0 * durScale);
      if (fl.has('deep_freeze')) {
        target.cryoHits += 1;
        if (target.cryoHits >= 3) {
          target.cryoHits = 0;
          target.frozenTimer = 1.5 * durScale;
          this.spawnFloatingText(target.x, target.y - 24, 'ЗАМОРОЖЕНО!', '#38BDF8');
        }
      }
    }
    if (fl.has('acid_puddle')) {
      this.hazards.push({
        x: target.x,
        y: target.y,
        radius: 36,
        kind: 'acid',
        ownerId: b.ownerId,
        ownerTeamId: b.ownerTeamId,
        life: 3.5,
        maxLife: 3.5,
        damage: 14,
      });
    }
    if (fl.has('oil_slick')) {
      this.hazards.push({
        x: target.x,
        y: target.y,
        radius: 38,
        kind: 'oil',
        ownerId: b.ownerId,
        ownerTeamId: b.ownerTeamId,
        life: 4.5,
        maxLife: 4.5,
        damage: 0,
      });
    }
    if (fl.has('corrosive')) {
      target.corrodedArmor = Math.min(0.45, target.corrodedArmor + 0.05);
    }
    if (fl.has('turret_stun')) {
      target.turretStunTimer = Math.max(target.turretStunTimer, 0.35);
    }
    if (fl.has('emp_silence')) {
      target.empTimer = Math.max(target.empTimer, 0.7);
    }
    if (fl.has('sniper_mark_25')) {
      target.markedTimer = 4.0;
      target.markedByTeam = b.ownerTeamId;
    }
    if (fl.has('harpoon_pull') && owner && owner.alive && !target.build.flags.has('knockback_immune')) {
      const ang = Math.atan2(owner.y - target.y, owner.x - target.x);
      target.x += Math.cos(ang) * 44;
      target.y += Math.sin(ang) * 44;
    }
    if (fl.has('water_push') && !target.build.flags.has('knockback_immune')) {
      target.burnTimer = 0;
      const ang = Math.atan2(b.vy, b.vx);
      target.x += Math.cos(ang) * 38;
      target.y += Math.sin(ang) * 38;
    }
    if (fl.has('hit_shrapnel_3') && owner) {
      const base = Math.atan2(b.vy, b.vx);
      for (const off of [-1.2, 0, 1.2]) {
        this.spawnBullet(owner, target.x, target.y, base + Math.PI + off, b.damage * 0.2, new Set(), true);
      }
    }
    if (fl.has('pyro_wave_4') && owner) {
      for (let k = 0; k < 4; k++) {
        this.spawnBullet(owner, target.x, target.y, (k * Math.PI) / 2, b.damage * 0.22, new Set(['burn']), true);
      }
    }
    if (fl.has('chain_shock')) {
      const teamMode = isDraftTeamMode(this.config.subMode);
      for (const other of this.tanks) {
        if (!other.alive || other.id === target.id || other.id === b.ownerId) continue;
        if (teamMode && other.teamId === b.ownerTeamId && fl.has('elec_net')) continue;
        if (!this.config.friendlyFire && teamMode && other.teamId === b.ownerTeamId) continue;
        if (Math.hypot(other.x - target.x, other.y - target.y) < 115) {
          this.beams.push({
            x1: target.x,
            y1: target.y,
            x2: other.x,
            y2: other.y,
            color: '#60A5FA',
            width: 2.5,
            life: 0.2,
            maxLife: 0.2,
          });
          this.applyDamage(other, b.damage * 0.3, owner, { labelColor: '#60A5FA' });
          break;
        }
      }
    }
    if (fl.has('smoke_on_hit')) {
      this.hazards.push({
        x: target.x,
        y: target.y,
        radius: 48,
        kind: 'smoke',
        ownerId: b.ownerId,
        ownerTeamId: b.ownerTeamId,
        life: 2.5,
        maxLife: 2.5,
        damage: 0,
      });
    }
    if (fl.has('shake_hit') && target.isLocalHuman) {
      this.screenShake = Math.max(this.screenShake, 7);
    }
  }

  private applyDamage(
    target: DraftTank,
    rawDmg: number,
    attacker: DraftTank | null,
    opts?: {
      fromAngle?: number;
      isDot?: boolean;
      isShieldBonus?: boolean;
      isFriendlyFire?: boolean;
      labelColor?: string;
    }
  ): void {
    if (!target.alive || rawDmg <= 0) return;
    if (target.invulnTimer > 0 && !opts?.isDot) return;

    // #181 Membrane Shield absorbs first hit completely
    if (!opts?.isDot && target.build.flags.has('first_hit_absorb') && !target.firstHitAbsorbed) {
      target.firstHitAbsorbed = true;
      this.spawnRing(target.x, target.y, '#38BDF8', 32);
      this.spawnFloatingText(target.x, target.y - 22, 'ПОГЛИНУТО', '#38BDF8');
      return;
    }

    let dmg = rawDmg;
    const fl = target.build.flags;

    // Armor reductions
    let armor = Math.max(0, target.build.armor - target.corrodedArmor);
    if (target.reloading && fl.has('reload_armor_25')) armor += 0.25;
    if (this.roundTimer < 5.0 && fl.has('start_armor_5s')) armor += 0.5;
    if (isDraftTeamMode(this.config.subMode) && fl.has('ally_armor_aura')) {
      const nearAlly = this.tanks.some(
        (a) => a.alive && a.id !== target.id && a.teamId === target.teamId && Math.hypot(a.x - target.x, a.y - target.y) < 130
      );
      if (nearAlly) armor += 0.15;
    }
    dmg *= Math.max(0.25, 1 - Math.min(0.75, armor));

    if (target.reloading && fl.has('reload_shield_30')) dmg *= 0.7;
    if (opts?.fromAngle !== undefined && fl.has('frontal_armor_35')) {
      const frontDiff = Math.abs(normalizeAngle(opts.fromAngle + Math.PI - target.angle));
      if (frontDiff < 0.85) dmg *= 0.65;
    }

    // Shield absorption first
    if (target.shieldHp > 0) {
      const shieldDmg = opts?.isShieldBonus ? dmg * 1.35 : dmg;
      const absorbed = Math.min(target.shieldHp, shieldDmg);
      target.shieldHp -= absorbed;
      dmg = Math.max(0, dmg - absorbed);
      if (target.shieldHp <= 0 && fl.has('collective_shield') && isDraftTeamMode(this.config.subMode)) {
        for (const a of this.tanks) {
          if (a.alive && a.id !== target.id && a.teamId === target.teamId) {
            a.shieldHp = Math.min(Math.max(a.shieldMax, 25), a.shieldHp + 15);
          }
        }
      }
    }

    // #267 Damage Split 30% to ally shield
    if (dmg > 0 && fl.has('damage_split') && isDraftTeamMode(this.config.subMode)) {
      const ally = this.tanks.find((a) => a.alive && a.id !== target.id && a.teamId === target.teamId && a.shieldHp > 0);
      if (ally) {
        const share = Math.min(ally.shieldHp, dmg * 0.3);
        ally.shieldHp -= share;
        dmg -= share;
      }
    }

    if (dmg <= 0) return;

    // #340 Emergency Save: auto-triggers free shield once per round on lethal damage!
    if (target.hp - dmg <= 0 && !target.emergencySaveUsed && fl.has('shield_emergency_save')) {
      target.emergencySaveUsed = true;
      target.hp = 1;
      target.invulnTimer = 0.65;
      this.activateShield(target, target.x, target.y, true);
      this.spawnFloatingText(target.x, target.y - 26, 'ПОРЯТУНОК!', '#38BDF8');
      return;
    }

    // #160 Cheat Death Dome / #195 Critical Rescue
    if (target.hp - dmg <= 0 && !target.cheatDeathUsed) {
      if (fl.has('cheat_death_dome') || fl.has('death_repulse')) {
        target.cheatDeathUsed = true;
        target.hp = fl.has('death_repulse') ? 15 : 10;
        target.invulnTimer = 1.0;
        this.spawnRing(target.x, target.y, '#FBBF24', 56);
        this.spawnFloatingText(target.x, target.y - 26, 'КУПОЛ!', '#FBBF24');
        if (fl.has('death_repulse')) {
          for (const o of this.tanks) {
            if (o.alive && o.id !== target.id) {
              const d = Math.hypot(o.x - target.x, o.y - target.y);
              if (d < 150 && d > 1) {
                o.x += ((o.x - target.x) / d) * 65;
                o.y += ((o.y - target.y) / d) * 65;
              }
            }
          }
        }
        return;
      }
    }

    target.hp -= dmg;

    // Reactive defenses on hit
    if (!opts?.isDot) {
      if (fl.has('hit_phase')) target.invulnTimer = Math.max(target.invulnTimer, 0.55);
      if (fl.has('hit_speed_stack')) {
        target.hitSpeedStacks = Math.min(3, target.hitSpeedStacks + 1);
        target.hitSpeedTimer = 3.0;
      }
      if (fl.has('freeze_retaliate') && attacker && attacker.alive) {
        attacker.cryoTimer = Math.max(attacker.cryoTimer, 1.5);
      }
      if (fl.has('mirror_thorns_20') && attacker && attacker.alive && attacker.id !== target.id) {
        attacker.hp = Math.max(1, attacker.hp - dmg * 0.2);
      }
      if (fl.has('low_hp_smoke') && target.hp / target.maxHp < 0.2) {
        this.hazards.push({
          x: target.x,
          y: target.y,
          radius: 62,
          kind: 'smoke',
          ownerId: target.id,
          ownerTeamId: target.teamId,
          life: 2.5,
          maxLife: 2.5,
          damage: 0,
        });
      }
      if (fl.has('blood_transfer') && dmg >= 10 && isDraftTeamMode(this.config.subMode)) {
        const ally = this.tanks.find((a) => a.alive && a.id !== target.id && a.teamId === target.teamId);
        if (ally) ally.hp = Math.min(ally.maxHp, ally.hp + 15);
      }
      if (fl.has('bodyguard_reload') && target.reloading && isDraftTeamMode(this.config.subMode)) {
        const hurtAlly = this.tanks.some(
          (a) => a.alive && a.id !== target.id && a.teamId === target.teamId && a.hp / a.maxHp < 0.6 && Math.hypot(a.x - target.x, a.y - target.y) < 120
        );
        if (hurtAlly) {
          target.reloading = false;
          target.ammo = target.maxAmmo;
        }
      }
      if (attacker && attacker.alive && attacker.build.flags.has('vampirism_15') && !opts?.isFriendlyFire) {
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + dmg * 0.15);
      }

      if (dmg >= 3) {
        this.spawnFloatingText(
          target.x + (Math.random() - 0.5) * 14,
          target.y - 18,
          opts?.isFriendlyFire ? `FF −${Math.round(dmg)}` : `−${Math.round(dmg)}`,
          opts?.isFriendlyFire ? '#F472B6' : opts?.labelColor ?? '#F87171'
        );
      }
    }

    if (target.hp <= 0) {
      this.killTank(target, attacker);
    }
  }

  private killTank(victim: DraftTank, killer: DraftTank | null): void {
    victim.alive = false;
    victim.hp = 0;
    victim.deaths += 1;
    victim.deathX = victim.x;
    victim.deathY = victim.y;
    victim.reviveProgress = 0;

    this.screenShake = Math.max(this.screenShake, 10);
    this.spawnRing(victim.x, victim.y, victim.color, 52);
    this.spawnSparks(victim.x, victim.y, victim.color, 18);
    soundEngine.playExplosion();

    if (killer && killer.id !== victim.id) {
      const sameTeam = isDraftTeamMode(this.config.subMode) && killer.teamId === victim.teamId;
      if (!sameTeam) {
        killer.kills += 1;
        // #190 Kill Heal +15 HP
        if (killer.build.flags.has('kill_heal_15')) {
          killer.hp = Math.min(killer.maxHp, killer.hp + 15);
        }
        // #297 FFA Leader Bounty
        if (killer.build.flags.has('ffa_leader_bounty') && this.isTeamLeader(victim.teamId)) {
          killer.hp = Math.min(killer.maxHp, killer.hp + 50);
          killer.reloading = false;
          killer.ammo = killer.maxAmmo;
        }
        // #132 Explosive Death
        if (killer.build.flags.has('corpse_boom')) {
          this.triggerExplosion(victim.x, victim.y, 75, victim.maxHp * 0.5, killer, killer.build.ffMult, killer.build.flags, victim.id);
        }
        // #263 Revenge Pact & #288 Team Kill Reload
        if (isDraftTeamMode(this.config.subMode)) {
          for (const a of this.tanks) {
            if (!a.alive || a.teamId !== killer.teamId) continue;
            if (a.id !== killer.id && a.build.flags.has('ally_kill_boost')) {
              a.allyKillBoostTimer = 3.0;
            }
            if (this.teamHasFlag(killer.teamId, 'team_kill_reload')) {
              a.reloading = false;
              a.ammo = a.maxAmmo;
            }
          }
        }
      }
    }

    // Team Death Triggers (#270 Ally Death Bomb, #285 Ally Death Smoke)
    if (isDraftTeamMode(this.config.subMode)) {
      if (this.teamHasFlag(victim.teamId, 'ally_death_bomb')) {
        this.triggerExplosion(victim.x, victim.y, 92, 42, victim, 0, new Set(), victim.id);
      }
      if (this.teamHasFlag(victim.teamId, 'ally_death_smoke')) {
        this.hazards.push({
          x: victim.x,
          y: victim.y,
          radius: 170,
          kind: 'smoke',
          ownerId: victim.id,
          ownerTeamId: victim.teamId,
          life: 4.5,
          maxLife: 4.5,
          damage: 0,
        });
      }
    }
  }

  private triggerExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    owner: DraftTank | null,
    ffMult: number,
    flags: Set<string>,
    excludeTankId?: string
  ): void {
    const teamMode = isDraftTeamMode(this.config.subMode);
    const finalRadius = this.anyTankHasFlag('anarchy_boom') ? radius * 1.4 : radius;
    this.spawnRing(x, y, '#F97316', finalRadius);
    this.spawnSparks(x, y, '#FBBF24', 12);
    this.damageVoxelBlocksAt(x, y, damage * 1.4, flags, owner, finalRadius * 0.55);

    if (flags.has('poison_cloud')) {
      this.hazards.push({
        x,
        y,
        radius: finalRadius * 0.85,
        kind: 'poison',
        ownerId: owner?.id ?? '',
        ownerTeamId: owner?.teamId ?? -1,
        life: 3.0,
        maxLife: 3.0,
        damage: 12,
      });
    }

    for (const t of this.tanks) {
      if (!t.alive || t.id === excludeTankId) continue;
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < finalRadius + t.radius) {
        const isSelf = owner && t.id === owner.id;
        const isAlly = owner && teamMode && t.teamId === owner.teamId && !isSelf;
        if (isAlly && !this.config.friendlyFire) continue;
        let falloff = 1 - Math.max(0, d - t.radius) / (finalRadius + 10);
        let dAmt = damage * Math.max(0.35, falloff);
        if (isSelf && t.build.flags.has('self_blast_resist')) dAmt *= 0.25;
        if (isAlly) dAmt *= ffMult;
        if (t.blockActiveTimer > 0 && t.build.flags.has('blast_heal_10')) {
          t.hp = Math.min(t.maxHp, t.hp + 10);
          continue;
        }
        this.applyDamage(t, dAmt, owner, { isFriendlyFire: Boolean(isAlly) });
        if (flags.has('emp_silence')) t.empTimer = Math.max(t.empTimer, 0.7);
        if (!t.build.flags.has('knockback_immune') && d > 1) {
          const push = flags.has('double_blast_push') ? 54 : 26;
          t.x += ((t.x - x) / d) * push;
          t.y += ((t.y - y) / d) * push;
        }
      }
    }

    // Chain detonate nearby cryo mines (#150)
    if (flags.has('chain_detonate')) {
      for (let k = this.hazards.length - 1; k >= 0; k--) {
        const h = this.hazards[k];
        if (h.kind === 'cryo_mine' && Math.hypot(h.x - x, h.y - y) < 140) {
          this.hazards.splice(k, 1);
          this.spawnRing(h.x, h.y, '#38BDF8', 58);
        }
      }
    }
  }

  private damageVoxelBlocksAt(
    x: number,
    y: number,
    damage: number,
    flags: Set<string>,
    owner: DraftTank | null,
    carveRadius?: number,
    chainDepth = 0
  ): void {
    let anyChanged = false;
    const rad = carveRadius ?? (flags.has('wall_breaker_30') || flags.has('anti_shield_wall_40') ? 24 : 17);
    const heavy = damage >= 36 || flags.has('wall_breaker_30');
    const specialEvents: Array<{ ev: VoxelSpecialEvent; cx: number; cy: number }> = [];

    for (const blk of this.arena.blocks) {
      if (!blk.voxel || !hasAnySolidVoxel(blk.voxel)) continue;
      const cx = Math.max(blk.x, Math.min(x, blk.x + blk.w));
      const cy = Math.max(blk.y, Math.min(y, blk.y + blk.h));
      if (Math.hypot(x - cx, y - cy) < rad + 4) {
        const mat = blk.voxel.material;
        const power = heavy ? 'blast' : 'bullet';
        const res = carveVoxelHole(blk.voxel, blk.x, blk.y, blk.w, blk.h, cx, cy, rad, power);
        if (res.specialEvent) {
          specialEvents.push({
            ev: res.specialEvent,
            cx: blk.x + blk.w / 2,
            cy: blk.y + blk.h / 2,
          });
        }
        if (res.carved > 0 || res.debris.length > 0) {
          this.debris.push(...res.debris);
          if (this.debris.length > 180) this.debris.splice(0, this.debris.length - 180);
          this.spawnSparks(cx, cy, getMaterialDebrisColor(mat), Math.min(7, 2 + res.carved));
          anyChanged = true;
          // #282 Team Wall Break Heal
          if (owner && isDraftTeamMode(this.config.subMode) && this.teamHasFlag(owner.teamId, 'wall_break_heal')) {
            for (const a of this.tanks) {
              if (a.alive && a.teamId === owner.teamId) a.hp = Math.min(a.maxHp, a.hp + 2);
            }
          }
        }
      }
    }

    // Also allow shots/explosions to trigger arena trap-pause buttons!
    for (const btn of this.arena.buttons) {
      if (btn.cooldown <= 0 && Math.hypot(btn.x - x, btn.y - y) <= rad + btn.radius) {
        this.triggerArenaButton(btn);
      }
    }

    if (anyChanged) {
      this.rebuildWallCaches();
    }
    if (specialEvents.length > 0 && chainDepth < 3) {
      for (const item of specialEvents) {
        this.handleDraftVoxelEvent(item.ev, item.cx, item.cy, owner, chainDepth + 1);
      }
    }
  }

  private handleDraftVoxelEvent(
    ev: VoxelSpecialEvent,
    cx: number,
    cy: number,
    owner: DraftTank | null,
    chainDepth: number
  ): void {
    if (ev === 'explode') {
      soundEngine.playExplosion(true);
      this.screenShake = Math.max(this.screenShake, 0.3);
      this.spawnRing(cx, cy, '#EF4444', 102);
      this.spawnSparks(cx, cy, '#FDE047', 16);
      this.floatingTexts.push({
        x: cx, y: cy - 18, vy: -36, text: 'C4 БУМ!', color: '#EF4444', life: 0.75, maxLife: 0.75, scale: 1.0,
      });
      for (const t of this.tanks) {
        if (!t.alive || t.invulnTimer > 0) continue;
        if (Math.hypot(t.x - cx, t.y - cy) <= 105 + t.radius) {
          this.applyDamage(t, 36, owner, { labelColor: '#EF4444' });
        }
      }
      this.damageVoxelBlocksAt(cx, cy, 60, new Set(), owner, 72, chainDepth);
    } else if (ev === 'cryo_burst') {
      this.spawnRing(cx, cy, '#38BDF8', 115);
      this.spawnSparks(cx, cy, '#BAE6FD', 14);
      this.floatingTexts.push({
        x: cx, y: cy - 18, vy: -32, text: 'КРІО!', color: '#38BDF8', life: 0.75, maxLife: 0.75, scale: 0.95,
      });
      for (const t of this.tanks) {
        if (!t.alive || t.invulnTimer > 0) continue;
        if (Math.hypot(t.x - cx, t.y - cy) <= 125 + t.radius) {
          t.cryoTimer = Math.max(t.cryoTimer, 3.0);
          t.frozenTimer = Math.max(t.frozenTimer, 0.85);
          this.applyDamage(t, 14, owner, { labelColor: '#38BDF8' });
        }
      }
      for (const fv of this.arena.flameVents) {
        if (Math.hypot(fv.x - cx, fv.y - cy) <= 165) {
          fv.extinguishTimer = 6.5;
        }
      }
    } else if (ev === 'tesla_zap') {
      let nearest: DraftTank | null = null;
      let bestDist = 270;
      for (const t of this.tanks) {
        if (!t.alive) continue;
        const d = Math.hypot(t.x - cx, t.y - cy);
        if (d < bestDist) {
          bestDist = d;
          nearest = t;
        }
      }
      this.spawnRing(cx, cy, '#22D3EE', 52);
      if (nearest) {
        this.beams.push({
          x1: cx, y1: cy, x2: nearest.x, y2: nearest.y,
          color: '#22D3EE', width: 5, life: 0.22, maxLife: 0.22,
        });
        this.spawnSparks(nearest.x, nearest.y, '#67E8F9', 10);
        this.applyDamage(nearest, 18, owner, { labelColor: '#22D3EE' });
      }
    } else if (ev === 'glass_shatter') {
      this.spawnRing(cx, cy, '#BAE6FD', 76);
      this.spawnSparks(cx, cy, '#E0F2FE', 10);
      for (const t of this.tanks) {
        if (!t.alive || t.invulnTimer > 0) continue;
        if (Math.hypot(t.x - cx, t.y - cy) <= 90 + t.radius) {
          this.applyDamage(t, 10, owner, { labelColor: '#7DD3FC' });
        }
      }
    }
  }

  private triggerArenaButton(btn: { x: number; y: number; cooldown: number }): void {
    btn.cooldown = 10.0;
    this.arenaTrapPauseTimer = Math.max(this.arenaTrapPauseTimer, 6.0);
    soundEngine.playSecretFound();
    this.spawnRing(btn.x, btn.y, '#22C55E', 52);
    this.floatingTexts.push({
      x: btn.x,
      y: btn.y - 18,
      vy: -34,
      text: 'ПАСТКИ НА ПАУЗІ 6с!',
      color: '#22C55E',
      life: 1.1,
      maxLife: 1.1,
      scale: 0.95,
    });
  }

  private updateHazards(dt: number): void {
    const teamMode = isDraftTeamMode(this.config.subMode);
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      const owner = this.tanks.find((t) => t.id === h.ownerId) ?? null;

      // #315 Supernova: pull during life, then stun blast right at expiry!
      if (h.kind === 'supernova') {
        for (const t of this.tanks) {
          if (!t.alive || t.id === h.ownerId) continue;
          if (teamMode && !this.config.friendlyFire && t.teamId === h.ownerTeamId) continue;
          const d = Math.hypot(t.x - h.x, t.y - h.y);
          if (d < h.radius && d > 12) {
            t.x -= ((t.x - h.x) / d) * 95 * dt;
            t.y -= ((t.y - h.y) / d) * 95 * dt;
          }
        }
        if (h.life <= 0) {
          this.spawnRing(h.x, h.y, '#C084FC', h.radius);
          for (const t of this.tanks) {
            if (!t.alive || t.id === h.ownerId) continue;
            if (teamMode && !this.config.friendlyFire && t.teamId === h.ownerTeamId) continue;
            if (Math.hypot(t.x - h.x, t.y - h.y) < h.radius) {
              t.frozenTimer = Math.max(t.frozenTimer, 1.0);
              this.applyDamage(t, h.damage, owner, { labelColor: '#C084FC' });
            }
          }
          this.hazards.splice(i, 1);
          continue;
        }
      }

      if (h.life <= 0) {
        this.hazards.splice(i, 1);
        continue;
      }

      // #336 Turret Guard: aims and shoots at nearest enemy every 0.45s
      if (h.kind === 'turret_guard' && owner) {
        const tgt = this.findNearestEnemyFromPoint(h.x, h.y, h.ownerId, h.ownerTeamId);
        if (tgt) {
          h.angle = Math.atan2(tgt.y - h.y, tgt.x - h.x);
          h.fireTimer = (h.fireTimer ?? 0.45) - dt;
          if (h.fireTimer <= 0) {
            h.fireTimer = 0.45;
            this.spawnBullet(owner, h.x + Math.cos(h.angle) * 14, h.y + Math.sin(h.angle) * 14, h.angle, h.damage, new Set(), true);
          }
        }
        continue;
      }

      for (const t of this.tanks) {
        if (!t.alive) continue;
        const d = Math.hypot(t.x - h.x, t.y - h.y);
        if (d > h.radius + t.radius) continue;

        if (h.kind === 'heal_field') {
          if (t.id === h.ownerId || (teamMode && t.teamId === h.ownerTeamId)) {
            if (t.hp < t.maxHp) {
              t.hp = Math.min(t.maxHp, t.hp + h.damage * dt);
            }
          }
          continue;
        }

        if (h.kind === 'static_field' && t.id !== h.ownerId) {
          if (teamMode && !this.config.friendlyFire && t.teamId === h.ownerTeamId) continue;
          t.cryoTimer = Math.max(t.cryoTimer, 0.35);
          this.applyDamage(t, h.damage * dt, owner, { isDot: true, labelColor: '#38BDF8' });
          continue;
        }

        if (h.kind === 'mine' && t.id !== h.ownerId) {
          if (teamMode && !this.config.friendlyFire && t.teamId === h.ownerTeamId) continue;
          this.triggerExplosion(h.x, h.y, 68, h.damage, owner, 1, new Set());
          this.hazards.splice(i, 1);
          break;
        }

        if (h.kind === 'cryo_mine' && t.id !== h.ownerId) {
          if (teamMode && !this.config.friendlyFire && t.teamId === h.ownerTeamId) continue;
          t.cryoTimer = Math.max(t.cryoTimer, 2.5);
          this.applyDamage(t, h.damage, owner, { labelColor: '#38BDF8' });
          this.spawnRing(h.x, h.y, '#38BDF8', 50);
          this.hazards.splice(i, 1);
          break;
        }
        if ((h.kind === 'acid' || h.kind === 'fire' || h.kind === 'poison') && h.damage > 0) {
          if (t.build.flags.has('hazard_immune') && h.kind !== 'fire') continue;
          if (t.id === h.ownerId && h.kind !== 'fire') continue;
          if (teamMode && !this.config.friendlyFire && t.teamId === h.ownerTeamId) continue;
          this.applyDamage(t, h.damage * dt, owner, { isDot: true });
        }
        if (h.kind === 'smoke' && owner?.build.flags.has('toxic_smoke') && t.id !== h.ownerId) {
          this.applyDamage(t, 5 * dt, owner, { isDot: true });
        }
        if (h.kind === 'oil' && !t.build.flags.has('all_terrain')) {
          t.cryoTimer = Math.max(t.cryoTimer, 0.25);
        }
      }
    }
  }

  // =========================================================================
  // DYNAMIC SYMMETRIC ARENA TRAPS (Moving Blocks, Saws, Spikes, Lasers)
  // =========================================================================

  private updateArenaTraps(dt: number): void {
    const tNow = this.roundTimer;

    // 1. Moving Blocks (glide smoothly along tracks & push overlapping tanks)
    const mbRects: WallRect[] = [];
    for (const mb of this.arena.movingBlocks) {
      mb.prevX = mb.curX;
      mb.prevY = mb.curY;
      const u = 0.5 + 0.5 * Math.sin(tNow * mb.speed + mb.phase);
      mb.curX = mb.x1 + (mb.x2 - mb.x1) * u;
      mb.curY = mb.y1 + (mb.y2 - mb.y1) * u;
      const rect: WallRect = { x: mb.curX, y: mb.curY, w: mb.w, h: mb.h, highWall: true };
      mbRects.push(rect);

      for (const tank of this.tanks) {
        if (!tank.alive) continue;
        const res = resolveCircleRect(tank.x, tank.y, tank.radius, rect);
        if (res.collided) {
          tank.x = Math.max(this.arena.wallThickness + tank.radius, Math.min(this.arena.width - this.arena.wallThickness - tank.radius, res.x));
          tank.y = Math.max(this.arena.wallThickness + tank.radius, Math.min(this.arena.height - this.arena.wallThickness - tank.radius, res.y));
        }
      }
    }
    this.movingBlockRects = mbRects;

    // 2. Circular Saws (spin & oscillate along rails; damage + knockback unless invuln or paused)
    for (const saw of this.arena.saws) {
      if (this.arenaTrapPauseTimer > 0) continue;
      saw.spinAngle += dt * 10.5;
      if (saw.speed > 0) {
        const u = 0.5 + 0.5 * Math.sin(tNow * saw.speed + saw.phase);
        saw.curX = saw.x1 + (saw.x2 - saw.x1) * u;
        saw.curY = saw.y1 + (saw.y2 - saw.y1) * u;
      } else {
        saw.curX = saw.x1;
        saw.curY = saw.y1;
      }

      for (const tank of this.tanks) {
        if (!tank.alive || tank.invulnTimer > 0) continue;
        const dx = tank.x - saw.curX;
        const dy = tank.y - saw.curY;
        const d = Math.hypot(dx, dy);
        if (d < saw.radius + tank.radius) {
          const nx = d > 0.1 ? dx / d : 1;
          const ny = d > 0.1 ? dy / d : 0;
          tank.x += nx * 18;
          tank.y += ny * 18;
          if (tank.trapHitCooldown <= 0) {
            tank.trapHitCooldown = 0.42;
            this.applyDamage(tank, 22, null, { labelColor: '#F59E0B' });
            this.spawnSparks(tank.x, tank.y, '#F59E0B', 10);
            soundEngine.playRicochet(1.1);
          }
        }
      }
    }

    // 3. Floor Spikes (stationary or cyclic retractable; ignored by flight & Phase Blink invuln)
    for (const sp of this.arena.spikes) {
      if (sp.retractable) {
        const cyc = (tNow + sp.phase) % sp.period;
        const warnStart = Math.max(0, sp.period - sp.activeWindow - 0.55);
        const activeStart = Math.max(0, sp.period - sp.activeWindow);
        sp.active = cyc >= activeStart;
        sp.warn = !sp.active && cyc >= warnStart;
      } else {
        sp.active = true;
        sp.warn = false;
      }

      if (sp.active && this.arenaTrapPauseTimer <= 0) {
        for (const tank of this.tanks) {
          if (!tank.alive || tank.invulnTimer > 0 || tank.build.flags.has('flight')) continue;
          if (
            tank.x + tank.radius * 0.5 > sp.x &&
            tank.x - tank.radius * 0.5 < sp.x + sp.w &&
            tank.y + tank.radius * 0.5 > sp.y &&
            tank.y - tank.radius * 0.5 < sp.y + sp.h
          ) {
            this.applyDamage(tank, 28 * dt, null, { isDot: true, labelColor: '#EF4444' });
          }
        }
      }
    }

    // 4. Toggling Lasers (0.7s thin telegraph warning -> lethal blazing beam; ignored by Phase Blink invuln)
    for (const lz of this.arena.lasers) {
      const cyc = (tNow + lz.phase) % lz.period;
      const activeStart = Math.max(0, lz.period - lz.activeWindow);
      const telegraphStart = Math.max(0, activeStart - lz.telegraphSec);
      if (cyc >= activeStart) {
        lz.state = 'active';
      } else if (cyc >= telegraphStart) {
        lz.state = 'telegraph';
      } else {
        lz.state = 'off';
      }

      if (lz.state === 'active' && this.arenaTrapPauseTimer <= 0) {
        for (const tank of this.tanks) {
          if (!tank.alive || tank.invulnTimer > 0) continue;
          const dSq = pointToSegmentDistSq(tank.x, tank.y, lz.x1, lz.y1, lz.x2, lz.y2);
          if (dSq < (tank.radius + 5) * (tank.radius + 5)) {
            this.applyDamage(tank, 64 * dt, null, { isDot: true, labelColor: '#F43F5E' });
            if (Math.random() < dt * 12) {
              this.spawnSparks(tank.x, tank.y, '#F43F5E', 3);
            }
          }
        }
      }
    }

    // Tick voxel special cooldowns & trap pause timer
    if (this.arenaTrapPauseTimer > 0) {
      this.arenaTrapPauseTimer = Math.max(0, this.arenaTrapPauseTimer - dt);
    }
    for (const blk of this.arena.blocks) {
      if (blk.voxel && blk.voxel.effectCooldown && blk.voxel.effectCooldown > 0) {
        blk.voxel.effectCooldown = Math.max(0, blk.voxel.effectCooldown - dt);
      }
    }

    // 5. Arena Buttons (step on to pause traps for 6s!)
    for (const btn of this.arena.buttons) {
      if (btn.cooldown > 0) btn.cooldown = Math.max(0, btn.cooldown - dt);
      if (btn.cooldown <= 0) {
        for (const tank of this.tanks) {
          if (tank.alive && Math.hypot(tank.x - btn.x, tank.y - btn.y) <= tank.radius + btn.radius) {
            this.triggerArenaButton(btn);
            break;
          }
        }
      }
    }

    // 6. Linked Teleporters (warp tanks AND bullets!)
    for (const tp of this.arena.teleporters) {
      if (tp.cooldown > 0) tp.cooldown = Math.max(0, tp.cooldown - dt);
      if (tp.cooldown <= 0) {
        const partner = this.arena.teleporters.find((o) => o.pairId === tp.pairId && o.id !== tp.id);
        if (partner) {
          for (const tank of this.tanks) {
            if (tank.alive && Math.hypot(tank.x - tp.x, tank.y - tp.y) <= tank.radius + tp.radius - 4) {
              this.spawnRing(tp.x, tp.y, '#A855F7', 42);
              tank.x = partner.x;
              tank.y = partner.y;
              tp.cooldown = 2.0;
              partner.cooldown = 2.0;
              this.spawnRing(partner.x, partner.y, '#C084FC', 46);
              this.spawnSparks(partner.x, partner.y, '#E879F9', 10);
              break;
            }
          }
        }
      }
    }
    // Bullet warping through teleporters
    for (const b of this.bullets) {
      if ((b.tpCooldown ?? 0) > 0) {
        b.tpCooldown = Math.max(0, (b.tpCooldown ?? 0) - dt);
        continue;
      }
      for (const tp of this.arena.teleporters) {
        if (Math.hypot(b.x - tp.x, b.y - tp.y) <= tp.radius) {
          const partner = this.arena.teleporters.find((o) => o.pairId === tp.pairId && o.id !== tp.id);
          if (partner) {
            b.x = partner.x;
            b.y = partner.y;
            b.tpCooldown = 0.45;
            b.trail = [{ x: b.x, y: b.y }];
            this.spawnRing(tp.x, tp.y, '#A855F7', 22);
            this.spawnRing(partner.x, partner.y, '#C084FC', 22);
            break;
          }
        }
      }
    }

    // 7. Speed Boost Pads
    for (const pad of this.arena.boostPads) {
      if (pad.cooldown > 0) pad.cooldown = Math.max(0, pad.cooldown - dt);
      if (pad.cooldown <= 0) {
        for (const tank of this.tanks) {
          if (tank.alive && Math.hypot(tank.x - pad.x, tank.y - pad.y) <= tank.radius + pad.radius) {
            pad.cooldown = 4.5;
            tank.allyDashBoostTimer = Math.max(tank.allyDashBoostTimer, 2.8);
            this.spawnRing(pad.x, pad.y, '#10B981', 44);
            this.floatingTexts.push({
              x: pad.x, y: pad.y - 18, vy: -30, text: 'ПРИСКОРЕННЯ!', color: '#10B981', life: 0.75, maxLife: 0.75, scale: 0.9,
            });
            break;
          }
        }
      }
    }

    // 8. Flame Vents (cyclic fire burst, extinguished by cryo blocks or paused by button!)
    for (const fv of this.arena.flameVents) {
      if (fv.extinguishTimer > 0) {
        fv.extinguishTimer = Math.max(0, fv.extinguishTimer - dt);
        fv.active = false;
        fv.warn = false;
        continue;
      }
      if (this.arenaTrapPauseTimer > 0) {
        fv.active = false;
        fv.warn = false;
        continue;
      }
      const cyc = (tNow + fv.phase) % fv.period;
      const activeStart = Math.max(0, fv.period - fv.activeWindow);
      const warnStart = Math.max(0, activeStart - 0.55);
      fv.active = cyc >= activeStart;
      fv.warn = !fv.active && cyc >= warnStart;
      if (fv.active) {
        for (const tank of this.tanks) {
          if (!tank.alive || tank.invulnTimer > 0) continue;
          if (Math.hypot(tank.x - fv.x, tank.y - fv.y) <= fv.radius + tank.radius - 4) {
            tank.burnTimer = Math.max(tank.burnTimer, 2.0);
            this.applyDamage(tank, 38 * dt, null, { isDot: true, labelColor: '#F97316' });
          }
        }
      }
    }
  }

  // =========================================================================
  // ROUND END & DRAFT PHASE
  // =========================================================================

  private checkRoundOver(): void {
    const aliveTanks = this.tanks.filter((t) => t.alive);
    const aliveTeams = new Set(aliveTanks.map((t) => t.teamId));

    if (aliveTeams.size <= 1) {
      this.phase = 'ROUND_END';
      this.roundEndTimer = 1.9;
      this.pointScoredThisRoundTeamId = null;
      this.pointScorerLabel = null;
      const teamMode = isDraftTeamMode(this.config.subMode);
      const winsNeeded = Math.max(1, this.config.winsPerPoint || 2);

      if (aliveTeams.size === 1) {
        const winTeamId = Array.from(aliveTeams)[0];
        const nextRoundWins = (this.teamRoundWins.get(winTeamId) ?? 0) + 1;
        const winnerDisplayName = teamMode
          ? `Команда «${TEAM_PALETTES[winTeamId % TEAM_PALETTES.length].name}»`
          : aliveTanks[0].name;
        const winnerColor = teamMode
          ? TEAM_PALETTES[winTeamId % TEAM_PALETTES.length].color
          : aliveTanks[0].color;

        if (nextRoundWins >= winsNeeded) {
          // 1 Point completed! Award +1 Point AND reset ALL partial round wins to 0!
          const nextPoints = (this.teamScores.get(winTeamId) ?? 0) + 1;
          this.teamScores.set(winTeamId, nextPoints);
          for (const key of this.teamRoundWins.keys()) {
            this.teamRoundWins.set(key, 0);
          }
          this.pointScoredThisRoundTeamId = winTeamId;
          this.pointScorerLabel = winnerDisplayName;

          this.roundWinnerLabel =
            nextPoints >= this.config.targetScore
              ? `${winnerDisplayName} закрив матч (${nextPoints}/${this.config.targetScore})!`
              : `${winnerDisplayName} +1 ОЧКО (${nextPoints}/${this.config.targetScore}) · Суперники тягнуть карти!`;
          this.roundWinnerColor = winnerColor;

          // Increment lossesCount for participants who conceded the point (Marathon card)
          for (const t of this.tanks) {
            if (t.teamId !== winTeamId) {
              t.lossesCount += 1;
            }
          }
        } else {
          // Round win inside current set — no point closed yet, no draft yet
          this.teamRoundWins.set(winTeamId, nextRoundWins);
          this.roundWinnerLabel = `${winnerDisplayName} виграв раунд (${nextRoundWins}/${winsNeeded} до очка)`;
          this.roundWinnerColor = winnerColor;
        }
      } else {
        this.roundWinnerLabel = 'Нічия в раунді!';
        this.roundWinnerColor = '#94A3B8';
      }

      this.roundBanner = this.roundWinnerLabel;
      this.emitHud();
    }
  }

  private beginDraftOrFinish(): void {
    // Check if any team/player reached targetScore (points to win match)
    const teamMode = isDraftTeamMode(this.config.subMode);
    for (const [tid, sc] of this.teamScores.entries()) {
      if (sc >= this.config.targetScore) {
        this.phase = 'MATCH_OVER';
        this.gameState = 'GAME_OVER';
        if (teamMode) {
          const pal = TEAM_PALETTES[tid % TEAM_PALETTES.length];
          this.matchWinnerLabel = `Команда «${pal.name}» перемогла!`;
          this.matchWinnerColor = pal.color;
        } else {
          const winner = this.tanks.find((t) => t.teamId === tid);
          this.matchWinnerLabel = `${winner?.name ?? 'Переможець'} переміг у Драфт-Арені!`;
          this.matchWinnerColor = winner?.color ?? '#F59E0B';
        }
        this.emitHud();
        this.callbacks.onStateChange('GAME_OVER');
        return;
      }
    }

    // Card Draft ONLY triggers when someone completed a full Point (winsPerPoint round wins)!
    if (this.pointScoredThisRoundTeamId === null) {
      this.startRound(this.roundNumber + 1);
      return;
    }

    const scoringTeamId = this.pointScoredThisRoundTeamId;
    this.pointScoredThisRoundTeamId = null;

    // Opponents of whoever closed 1 Point receive cards to choose from!
    const drafters = this.tanks.filter((t) => t.teamId !== scoringTeamId);

    if (drafters.length === 0) {
      this.startRound(this.roundNumber + 1);
      return;
    }

    const baseCardsPerDraft = Math.max(1, this.config.cardsPerDraft || 1);
    const configuredOfferCount = Math.max(2, this.config.offerCount || 5);
    const rng = new SeededRng(`${this.config.seed}_draft_r${this.roundNumber}`);

    this.draftQueue = drafters.map((t, idx) => {
      const totalPicks = baseCardsPerDraft + t.extraPicksNext;
      t.extraPicksNext = 0;
      const initialOfferSize =
        this.config.multiPickMode === 'same_hand'
          ? Math.max(configuredOfferCount, totalPicks)
          : configuredOfferCount;
      const offers = rollDraftCardOffers(initialOfferSize, teamMode, () => rng.next());
      return {
        tankId: t.id,
        name: t.name,
        color: t.color,
        teamId: t.teamId,
        role: t.role,
        isLocalHuman: t.isLocalHuman,
        offers,
        picksRemaining: totalPicks,
        totalPicks,
        pickedCardIds: [],
        done: false,
        botPickCountdown: 0.65 + (idx % 4) * 0.2 + rng.next() * 0.35,
      };
    });

    this.draftFinishDelay = 0;
    this.phase = 'DRAFT';
    this.emitHud();
  }

  private getActiveLocalDraftSlot(): DraftPickSlotState | null {
    if (this.phase !== 'DRAFT') return null;
    return this.draftQueue.find((q) => !q.done && q.isLocalHuman) ?? null;
  }

  private updateDraft(dt: number): void {
    const allDone = this.draftQueue.every((q) => q.done);
    if (allDone) {
      this.draftFinishDelay += dt;
      if (this.draftFinishDelay >= 0.75) {
        this.startRound(this.roundNumber + 1);
      }
      return;
    }

    const teamMode = isDraftTeamMode(this.config.subMode);

    // Simultaneous drafting: bots pick smoothly with 0.65–1.2s visual delay
    for (const slot of this.draftQueue) {
      if (slot.done || slot.role !== 'bot') continue;
      slot.botPickCountdown -= dt;
      if (slot.botPickCountdown <= 0) {
        const tank = this.tanks.find((t) => t.id === slot.tankId);
        if (tank && slot.offers.length > 0) {
          const best = chooseSmartBotCard(slot.offers, tank.cardIds, teamMode, tank.botDifficulty);
          this.pickDraftCard(slot.tankId, best.id);
        }
      }
    }
  }

  public pickDraftCard(tankId: string, cardId: number, fromRemote = false): void {
    if (this.phase !== 'DRAFT') return;
    const slot = this.draftQueue.find((q) => q.tankId === tankId || q.tankId.endsWith(tankId));
    if (!slot || slot.done) return;

    const card = DRAFT_CARD_MAP.get(cardId);
    const tank = this.tanks.find((t) => t.id === slot.tankId);
    if (!card || !tank) return;

    tank.cardIds.push(card.id);
    if (card.effect.flags?.includes('extra_draft_pick')) {
      tank.extraPicksNext += 1;
    }
    tank.build = computeBuildFromCards(tank.cardIds, tank.lossesCount);

    slot.pickedCardIds.push(card.id);
    slot.picksRemaining -= 1;

    this.recentPickLog.unshift({ tankName: tank.name, color: tank.color, card });
    if (this.recentPickLog.length > 8) this.recentPickLog.pop();

    if (slot.picksRemaining > 0) {
      const offerSize = Math.max(2, this.config.offerCount || 5);
      if (this.config.multiPickMode === 'same_hand') {
        // Pick next card from the SAME offered deck/hand (excluding already picked card)
        slot.offers = slot.offers.filter((c) => c.id !== card.id);
        if (slot.offers.length === 0) {
          slot.offers = rollDraftCardOffers(offerSize, isDraftTeamMode(this.config.subMode));
        }
      } else {
        // Deal a fresh new deck/hand for the next pick
        slot.offers = rollDraftCardOffers(offerSize, isDraftTeamMode(this.config.subMode));
      }
      slot.botPickCountdown = 0.7;
    } else {
      slot.done = true;
    }

    soundEngine.playPickup(1);

    if (!fromRemote && tank.isLocalHuman && this.config.isMultiplayer && this.callbacks.onMultiplayerPickCard) {
      this.callbacks.onMultiplayerPickCard(tank.slotId, card.id);
    }

    this.emitHud();
  }

  // =========================================================================
  // MULTIPLAYER REMOTE SYNC HOOKS
  // =========================================================================

  public applyRemoteTankState(pkt: DraftRemoteTankPacket): void {
    const tank = this.tanks.find((t) => t.slotId === pkt.tankId && !t.isLocalHuman);
    if (!tank) return;
    tank.x = pkt.x;
    tank.y = pkt.y;
    tank.angle = pkt.angle;
    tank.turretAngle = pkt.turretAngle;
    tank.hp = pkt.hp;
    tank.shieldHp = pkt.shieldHp;
    tank.ammo = pkt.ammo;
    tank.reloading = pkt.reloading;
    tank.alive = pkt.alive;
  }

  public applyRemoteFire(slotId: string, angle: number, x: number, y: number): void {
    const tank = this.tanks.find((t) => t.slotId === slotId && !t.isLocalHuman);
    if (!tank || !tank.alive) return;
    tank.turretAngle = angle;
    tank.x = x - Math.cos(angle) * (tank.radius + 11);
    tank.y = y - Math.sin(angle) * (tank.radius + 11);
    this.fireTank(tank, 1.0);
  }

  // =========================================================================
  // HELPERS
  // =========================================================================

  private teamHasFlag(teamId: number, flag: string): boolean {
    return this.tanks.some((t) => t.teamId === teamId && t.build.flags.has(flag));
  }

  private anyTankHasFlag(flag: string): boolean {
    return this.tanks.some((t) => t.build.flags.has(flag));
  }

  private isTeamLeader(teamId: number): boolean {
    let maxS = 0;
    for (const sc of this.teamScores.values()) if (sc > maxS) maxS = sc;
    return maxS > 0 && (this.teamScores.get(teamId) ?? 0) === maxS;
  }

  private isClutchActive(tank: DraftTank): boolean {
    if (!tank.build.flags.has('clutch_hero')) return false;
    const teamMode = isDraftTeamMode(this.config.subMode);
    const alliesAlive = teamMode
      ? this.tanks.filter((a) => a.alive && a.teamId === tank.teamId).length
      : 1;
    const enemiesAlive = this.tanks.filter(
      (e) => e.alive && e.id !== tank.id && (!teamMode || e.teamId !== tank.teamId)
    ).length;
    return alliesAlive === 1 && enemiesAlive >= 2;
  }

  private findNearestEnemy(tank: DraftTank): DraftTank | null {
    return this.findNearestEnemyFromPoint(tank.x, tank.y, tank.id, tank.teamId);
  }

  private findNearestEnemyFromPoint(
    x: number,
    y: number,
    ownerId: string,
    ownerTeamId: number
  ): DraftTank | null {
    const teamMode = isDraftTeamMode(this.config.subMode);
    let best: DraftTank | null = null;
    let bestD = Infinity;
    for (const t of this.tanks) {
      if (!t.alive || t.id === ownerId) continue;
      if (teamMode && t.teamId === ownerTeamId) continue;
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }

  private findBulletWallHit(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    r: number,
    walls: WallRect[]
  ): { hx: number; hy: number; nx: number; ny: number; rect: WallRect } | null {
    for (const w of walls) {
      if (x2 + r > w.x && x2 - r < w.x + w.w && y2 + r > w.y && y2 - r < w.y + w.h) {
        const overlapL = x2 + r - w.x;
        const overlapR = w.x + w.w - (x2 - r);
        const overlapT = y2 + r - w.y;
        const overlapB = w.y + w.h - (y2 - r);
        const minO = Math.min(overlapL, overlapR, overlapT, overlapB);
        let nx = 0;
        let ny = 0;
        if (minO === overlapL) nx = -1;
        else if (minO === overlapR) nx = 1;
        else if (minO === overlapT) ny = -1;
        else ny = 1;
        return {
          hx: (x1 + x2) * 0.5,
          hy: (y1 + y2) * 0.5,
          nx,
          ny,
          rect: w,
        };
      }
    }
    return null;
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    const mult = this.particleIntensity === 'low' ? 0.45 : this.particleIntensity === 'high' ? 1.35 : 1;
    const n = Math.max(2, Math.round(count * mult));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 170;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 3.5,
        color,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.5,
        shape: 'rect',
        angle: a,
        vAngle: (Math.random() - 0.5) * 10,
        drag: 0.92,
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, radius: number): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: radius,
      color,
      life: 0.3,
      maxLife: 0.3,
      shape: 'ring',
      angle: 0,
      vAngle: 0,
      drag: 1,
    });
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -36,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      scale: 1,
    });
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.angle += p.vAngle * dt;
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  // =========================================================================
  // RENDERING (Full Grim / Classic Theme + Reload Arc + Teardown Voxels)
  // =========================================================================

  private render(): void {
    const ctx = this.ctx;
    const cw = this.canvas.clientWidth || window.innerWidth;
    const ch = this.canvas.clientHeight || window.innerHeight;
    const isGrim = this.config.graphicsMode === 'grim';

    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = isGrim ? '#0B0F17' : '#E2E8F0';
    ctx.fillRect(0, 0, cw, ch);

    ctx.save();
    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    ctx.translate(this.offsetX + shakeX, this.offsetY + shakeY);
    ctx.scale(this.scale, this.scale);

    // Cached Arena Floor (60 FPS crisp rendering for both Grim & Classic modes)
    const floorKey = `${this.arena.id}_${this.roundNumber}_${isGrim ? 'grim' : 'classic'}`;
    if (!this.floorCacheCanvas || this.floorCacheKey !== floorKey) {
      const fc = document.createElement('canvas');
      fc.width = this.arena.width;
      fc.height = this.arena.height;
      const fctx = fc.getContext('2d');
      if (fctx) {
        if (isGrim) {
          paintBattlefieldFloor(
            fctx,
            this.arena.width,
            this.arena.height,
            48,
            this.arena.outerWalls,
            ARENA_BATTLEFIELD_PALETTE,
            this.roundNumber * 131 + 17
          );
        } else {
          fctx.fillStyle = '#F8FAFC';
          fctx.fillRect(0, 0, this.arena.width, this.arena.height);
          fctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
          fctx.lineWidth = 1;
          for (let gx = 0; gx <= this.arena.width; gx += 40) {
            fctx.beginPath();
            fctx.moveTo(gx, 0);
            fctx.lineTo(gx, this.arena.height);
            fctx.stroke();
          }
          for (let gy = 0; gy <= this.arena.height; gy += 40) {
            fctx.beginPath();
            fctx.moveTo(0, gy);
            fctx.lineTo(this.arena.width, gy);
            fctx.stroke();
          }
        }
      }
      this.floorCacheCanvas = fc;
      this.floorCacheKey = floorKey;
    }
    if (this.floorCacheCanvas) {
      ctx.drawImage(this.floorCacheCanvas, 0, 0);
    }

    // Team base floor markings
    const teamMode = isDraftTeamMode(this.config.subMode);
    const palettes = teamMode ? TEAM_PALETTES : FFA_PALETTES;
    for (const [tidStr, spawns] of Object.entries(this.arena.teamSpawns)) {
      const tid = Number(tidStr);
      const pal = palettes[tid % palettes.length];
      for (const sp of spawns) {
        ctx.save();
        ctx.strokeStyle = `${pal.color}44`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Floor Zones (Ice / Oil / Mud)
    for (const z of this.arena.zones) {
      ctx.save();
      ctx.fillStyle =
        z.kind === 'ice'
          ? 'rgba(56, 189, 248, 0.22)'
          : z.kind === 'oil'
            ? 'rgba(15, 23, 42, 0.55)'
            : 'rgba(120, 74, 36, 0.35)';
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = z.kind === 'ice' ? 'rgba(125, 211, 252, 0.5)' : 'rgba(100,116,139,0.28)';
      ctx.strokeRect(z.x, z.y, z.w, z.h);
      ctx.restore();
    }

    // Debris particles on ground
    drawDebrisParticles(ctx, this.debris, isGrim);

    // Floor Spikes Traps
    for (const sp of this.arena.spikes) {
      ctx.save();
      ctx.fillStyle = sp.active
        ? 'rgba(239, 68, 68, 0.24)'
        : sp.warn
          ? 'rgba(245, 158, 11, 0.2)'
          : 'rgba(30, 41, 59, 0.55)';
      ctx.fillRect(sp.x, sp.y, sp.w, sp.h);
      ctx.strokeStyle = sp.active ? '#EF4444' : sp.warn ? '#F59E0B' : '#475569';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(sp.x, sp.y, sp.w, sp.h);
      const cols = Math.max(2, Math.floor(sp.w / 14));
      const rows = Math.max(2, Math.floor(sp.h / 14));
      const cellW = sp.w / cols;
      const cellH = sp.h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const sx = sp.x + (c + 0.5) * cellW;
          const sy = sp.y + (r + 0.5) * cellH;
          if (sp.active) {
            ctx.fillStyle = '#E2E8F0';
            ctx.beginPath();
            ctx.moveTo(sx, sy - 5);
            ctx.lineTo(sx - 4, sy + 4);
            ctx.lineTo(sx + 4, sy + 4);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#EF4444';
            ctx.beginPath();
            ctx.arc(sx, sy - 3, 1.4, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = sp.warn ? '#F59E0B' : '#1E293B';
            ctx.beginPath();
            ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    // Hazards (Fire / Acid / Oil / Cryo Mines / Shield Fields / Turrets / Decoys)
    for (const h of this.hazards) {
      if (h.kind === 'smoke') continue; // smoke drawn above tanks!
      ctx.save();
      const alpha = Math.min(1, h.life / 0.8);
      if (h.kind === 'decoy') {
        ctx.globalAlpha = 0.55 * alpha;
        ctx.strokeStyle = '#38BDF8';
        ctx.fillStyle = h.color ?? '#38BDF8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        continue;
      }
      if (h.kind === 'turret_guard') {
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = h.color ?? '#F59E0B';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const a = h.angle ?? 0;
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(h.x, h.y);
        ctx.lineTo(h.x + Math.cos(a) * 16, h.y + Math.sin(a) * 16);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      ctx.globalAlpha = alpha * (h.kind === 'heal_field' || h.kind === 'static_field' || h.kind === 'supernova' ? 0.34 : 0.7);
      ctx.fillStyle =
        h.kind === 'fire'
          ? '#EA580C'
          : h.kind === 'acid'
            ? '#65A30D'
            : h.kind === 'poison'
              ? '#9333EA'
              : h.kind === 'cryo_mine'
                ? '#38BDF8'
                : h.kind === 'heal_field'
                  ? '#10B981'
                  : h.kind === 'static_field'
                    ? '#38BDF8'
                    : h.kind === 'supernova'
                      ? '#A855F7'
                      : h.kind === 'mine'
                        ? '#EF4444'
                        : '#1E293B';
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fill();
      if (h.kind === 'cryo_mine' || h.kind === 'mine' || h.kind === 'heal_field' || h.kind === 'static_field' || h.kind === 'supernova') {
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle =
          h.kind === 'heal_field'
            ? '#34D399'
            : h.kind === 'supernova'
              ? '#E879F9'
              : h.kind === 'mine'
                ? '#FCA5A5'
                : '#E0F2FE';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Outer Walls
    ctx.fillStyle = isGrim ? '#243044' : '#334155';
    for (const w of this.arena.outerWalls) {
      ctx.fillRect(w.x, w.y, w.w, w.h);
    }

    // Arena Blocks & Teardown Voxel Walls
    for (const blk of this.arena.blocks) {
      if (blk.kind === 'ravine') {
        ctx.fillStyle = '#060A11';
        ctx.fillRect(blk.x, blk.y, blk.w, blk.h);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(blk.x, blk.y, blk.w, blk.h);
      } else if (blk.kind === 'pillar') {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fillRect(blk.x + 5, blk.y + 6, blk.w, blk.h);
        ctx.fillStyle = isGrim ? '#334155' : '#475569';
        ctx.fillRect(blk.x, blk.y, blk.w, blk.h);
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.strokeRect(blk.x + 2, blk.y + 2, blk.w - 4, blk.h - 4);
      } else if (blk.voxel && hasAnySolidVoxel(blk.voxel)) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        drawVoxelWallShadow(ctx, blk.voxel, blk.x, blk.y, blk.w, blk.h);
        drawVoxelWall(ctx, blk.voxel, blk.x, blk.y, blk.w, blk.h, isGrim);
      }
    }

    // Interactive Arena Props: Teleporters, Boost Pads, Buttons, Flame Vents
    const nowSec = performance.now() * 0.001;
    for (const tp of this.arena.teleporters) {
      const ready = tp.cooldown <= 0;
      ctx.save();
      ctx.fillStyle = ready ? 'rgba(168, 85, 247, 0.25)' : 'rgba(71, 85, 105, 0.3)';
      ctx.strokeStyle = ready ? '#A855F7' : '#64748B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, tp.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = ready ? '#E879F9' : '#94A3B8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, tp.radius * 0.55 + Math.sin(nowSec * 6) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const pad of this.arena.boostPads) {
      const ready = pad.cooldown <= 0;
      ctx.save();
      ctx.fillStyle = ready ? 'rgba(16, 185, 129, 0.22)' : 'rgba(51, 65, 85, 0.28)';
      ctx.strokeStyle = ready ? '#10B981' : '#64748B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(pad.x - pad.radius, pad.y - pad.radius, pad.radius * 2, pad.radius * 2, 8);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = ready ? '#34D399' : '#94A3B8';
      ctx.lineWidth = 2.5;
      for (const dy of [-5, 5]) {
        ctx.beginPath();
        ctx.moveTo(pad.x - 8, pad.y + dy + 4);
        ctx.lineTo(pad.x, pad.y + dy - 4);
        ctx.lineTo(pad.x + 8, pad.y + dy + 4);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const btn of this.arena.buttons) {
      const ready = btn.cooldown <= 0;
      ctx.save();
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(btn.x - 16, btn.y - 16, 32, 32, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ready ? '#EF4444' : '#22C55E';
      ctx.beginPath();
      ctx.arc(btn.x, btn.y, ready ? 10 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
    for (const fv of this.arena.flameVents) {
      ctx.save();
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = fv.extinguishTimer > 0 ? '#38BDF8' : fv.active ? '#F97316' : '#475569';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(fv.x, fv.y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (fv.warn) {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
        ctx.beginPath();
        ctx.arc(fv.x, fv.y, fv.radius * 0.72, 0, Math.PI * 2);
        ctx.fill();
      } else if (fv.active) {
        const g = ctx.createRadialGradient(fv.x, fv.y, 4, fv.x, fv.y, fv.radius);
        g.addColorStop(0, '#FEF08A');
        g.addColorStop(0.55, 'rgba(249, 115, 22, 0.85)');
        g.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fv.x, fv.y, fv.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Moving Blocks (tracks + heavy steel gliding slabs)
    for (const mb of this.arena.movingBlocks) {
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(mb.x1 + mb.w * 0.5, mb.y1 + mb.h * 0.5);
      ctx.lineTo(mb.x2 + mb.w * 0.5, mb.y2 + mb.h * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.fillRect(mb.curX + 4, mb.curY + 5, mb.w, mb.h);
      ctx.fillStyle = '#334155';
      ctx.fillRect(mb.curX, mb.curY, mb.w, mb.h);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.strokeRect(mb.curX + 1.5, mb.curY + 1.5, mb.w - 3, mb.h - 3);
      ctx.restore();
    }

    // Circular Saws (rails + spinning toothed metallic blades)
    for (const saw of this.arena.saws) {
      ctx.save();
      if (saw.speed > 0) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(saw.x1, saw.y1);
        ctx.lineTo(saw.x2, saw.y2);
        ctx.stroke();
      }
      ctx.translate(saw.curX, saw.curY);
      ctx.rotate(saw.spinAngle);
      const teeth = 10;
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let t = 0; t < teeth * 2; t++) {
        const rad = t % 2 === 0 ? saw.radius : saw.radius * 0.72;
        const a = (t / (teeth * 2)) * Math.PI * 2;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, 0, saw.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Toggling Laser Traps (emitters + 0.7s thin telegraph beam + blazing active beam)
    for (const lz of this.arena.lasers) {
      ctx.save();
      // Emitter sockets
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = lz.state === 'active' ? '#F43F5E' : lz.state === 'telegraph' ? '#FBBF24' : '#64748B';
      ctx.lineWidth = 2;
      for (const [ex, ey] of [[lz.x1, lz.y1], [lz.x2, lz.y2]]) {
        ctx.beginPath();
        ctx.arc(ex, ey, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (lz.state === 'telegraph') {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(lz.x1, lz.y1);
        ctx.lineTo(lz.x2, lz.y2);
        ctx.stroke();
      } else if (lz.state === 'active') {
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(lz.x1, lz.y1);
        ctx.lineTo(lz.x2, lz.y2);
        ctx.stroke();
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(lz.x1, lz.y1);
        ctx.lineTo(lz.x2, lz.y2);
        ctx.stroke();
        ctx.strokeStyle = '#FFF1F2';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(lz.x1, lz.y1);
        ctx.lineTo(lz.x2, lz.y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Ally Tether Beams (#279)
    if (teamMode) {
      for (let i = 0; i < this.tanks.length; i++) {
        const a = this.tanks[i];
        if (!a.alive || !a.build.flags.has('ally_tether_beam')) continue;
        for (let j = i + 1; j < this.tanks.length; j++) {
          const b = this.tanks[j];
          if (!b.alive || b.teamId !== a.teamId) continue;
          if (Math.hypot(a.x - b.x, a.y - b.y) < 260) {
            ctx.save();
            ctx.strokeStyle = '#F43F5E';
            ctx.lineWidth = 4;
            ctx.shadowColor = '#F43F5E';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    // Tanks!
    for (const tank of this.tanks) {
      if (!tank.alive) {
        // Draw faint revive marker if teammate has Revive Ally (#264)
        if (teamMode && this.teamHasFlag(tank.teamId, 'revive_ally')) {
          ctx.save();
          ctx.strokeStyle = '#34D399';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(tank.deathX, tank.deathY, 22, 0, Math.PI * 2);
          ctx.stroke();
          if (tank.reviveProgress > 0) {
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(tank.deathX, tank.deathY, 22, -Math.PI / 2, -Math.PI / 2 + (tank.reviveProgress / 2) * Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
        continue;
      }

      // Reload Repair Field Aura (#251)
      if (tank.reloading && tank.build.flags.has('reload_heal_field')) {
        ctx.save();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, 92, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Optional AI Raycast Feelers Debug
      if (this.showAiRays && tank.role === 'bot' && tank.aiDebugRays) {
        ctx.save();
        for (const r of tank.aiDebugRays) {
          ctx.strokeStyle = r.chosen ? '#22C55E' : r.blocked ? 'rgba(239,68,68,0.55)' : 'rgba(148,163,184,0.3)';
          ctx.lineWidth = r.chosen ? 2 : 1;
          ctx.beginPath();
          ctx.moveTo(tank.x, tank.y);
          ctx.lineTo(r.x2, r.y2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Detailed Tank (uses standard equal tank visual for everyone!)
      ctx.save();
      if (tank.invulnTimer > 0 && Math.floor(tank.invulnTimer * 18) % 2 === 0) {
        ctx.globalAlpha = 0.65;
      } else if (tank.build.flags.has('stealth_hull')) {
        ctx.globalAlpha = 0.6;
      }
      drawDetailedTank(ctx, {
        x: tank.x,
        y: tank.y,
        hullAngle: tank.angle,
        turretAngle: tank.turretAngle,
        radius: tank.radius,
        color: tank.color,
        darkColor: tank.darkColor,
        tankClass: 'standard',
        recoil: tank.recoil,
        isPlayer: tank.isLocalHuman,
        hasShield: tank.shieldHp > 0,
        timeSec: this.lastTime * 0.001,
        ignoreCustomDesign: true,
      });
      ctx.restore();

      // Active Universal PC Shield Ring (360° glowing barrier!)
      if (tank.blockActiveTimer > 0) {
        ctx.save();
        const shieldRad = (tank.radius + 11) * Math.min(1.45, tank.build.blockSizeMult);
        ctx.strokeStyle = '#38BDF8';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = 4.5;
        ctx.shadowColor = '#38BDF8';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, shieldRad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Saw Shield Orbital Blade (#311)
      if (tank.sawOrbTimer > 0) {
        const orbRad = tank.radius + 26;
        const sx = tank.x + Math.cos(tank.sawOrbAngle) * orbRad;
        const sy = tank.y + Math.sin(tank.sawOrbAngle) * orbRad;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(tank.sawOrbAngle * 3);
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let k = 0; k < 12; k++) {
          const r = k % 2 === 0 ? 13 : 8;
          const a = (k / 12) * Math.PI * 2;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Laser Ward Sweeping Beam (#332)
      if (tank.laserWardTimer > 0) {
        const sweep = Math.sin((1.2 - tank.laserWardTimer) * 6.5) * 0.65;
        const ang = tank.turretAngle + sweep;
        const len = 145;
        const hit = raycastWalls(tank.x, tank.y, Math.cos(ang) * len, Math.sin(ang) * len, this.getAllBulletWalls());
        const actualLen = hit ? hit.t * len : len;
        ctx.save();
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 4;
        ctx.shadowColor = '#F43F5E';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(tank.x, tank.y);
        ctx.lineTo(tank.x + Math.cos(ang) * actualLen, tank.y + Math.sin(ang) * actualLen);
        ctx.stroke();
        ctx.restore();
      }

      // Shield Ring
      if (tank.shieldHp > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, tank.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Frozen Overlay
      if (tank.frozenTimer > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, tank.radius + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // THIN RELOAD ARC AROUND TANK (Requirement #1!)
      if (tank.reloading) {
        const progress = Math.max(0, Math.min(1, 1 - tank.reloadTimer / Math.max(0.1, tank.reloadDuration)));
        ctx.save();
        // Background thin ring
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, tank.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
        // Filling amber/cyan arc
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, tank.radius + 10, -Math.PI * 0.5, -Math.PI * 0.5 + progress * Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Overcharge ring (#41)
      if (tank.overchargeHeld > 0.05) {
        ctx.save();
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, tank.radius + 13, -Math.PI * 0.5, -Math.PI * 0.5 + (tank.overchargeHeld / 1.2) * Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Overhead Name + HP Bar + Compact Magazine Pips
      const barW = 36;
      const barX = tank.x - barW * 0.5;
      const barY = tank.y - tank.radius - 13;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(barX - 1, barY - 1, barW + 2, 6);
      ctx.fillStyle = tank.hp / tank.maxHp > 0.35 ? '#22C55E' : '#EF4444';
      ctx.fillRect(barX, barY, barW * Math.max(0, tank.hp / tank.maxHp), 4);
      if (tank.shieldHp > 0 && tank.shieldMax > 0) {
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(barX, barY - 3, barW * Math.min(1, tank.shieldHp / tank.shieldMax), 2);
      }

      // Compact Ammo Pips directly underneath tank
      const showPips = Math.min(8, tank.maxAmmo);
      const pipW = showPips > 5 ? 3.5 : 4.8;
      const pipGap = 2;
      const totalPipW = showPips * pipW + (showPips - 1) * pipGap;
      const pipStartX = tank.x - totalPipW * 0.5;
      const pipY = tank.y + tank.radius + 7;
      for (let p = 0; p < showPips; p++) {
        ctx.fillStyle = p < tank.ammo ? '#FBBF24' : 'rgba(148, 163, 184, 0.32)';
        ctx.fillRect(pipStartX + p * (pipW + pipGap), pipY, pipW, 3);
      }

      // Medic Drone visual (#262)
      if (tank.build.flags.has('medic_drone')) {
        const dx = tank.x + Math.cos(tank.medicDroneAngle) * 30;
        const dy = tank.y + Math.sin(tank.medicDroneAngle) * 30;
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.arc(dx, dy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(dx - 3, dy - 1, 6, 2);
        ctx.fillRect(dx - 1, dy - 3, 2, 6);
      }
    }

    // Bullets
    for (const b of this.bullets) {
      if (b.skyDropDelay > 0) {
        // Draw sky drop target reticle
        ctx.save();
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(b.skyTargetX, b.skyTargetY, Math.max(36, b.splashRadius), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      ctx.save();
      if (b.flags.has('stealth_bullet') && b.bounces === 0) ctx.globalAlpha = 0.2;
      if (b.flags.has('blink_flight') && b.age > 0.15 && b.age < 0.55) ctx.globalAlpha = 0.1;

      // Trail
      if (b.trail.length > 1) {
        ctx.strokeStyle = `${b.color}66`;
        ctx.lineWidth = Math.max(2, b.radius * 0.9);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.trail[0].x, b.trail[0].y);
        for (let k = 1; k < b.trail.length; k++) ctx.lineTo(b.trail[k].x, b.trail[k].y);
        ctx.stroke();
      }

      const lobScale = b.lobbing && b.age < b.lobDuration ? 1 + Math.sin((b.age / b.lobDuration) * Math.PI) * 0.7 : 1;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * lobScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // Beams
    for (const bm of this.beams) {
      ctx.save();
      ctx.globalAlpha = bm.life / bm.maxLife;
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = bm.width;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Smoke clouds drawn ON TOP of tanks
    for (const h of this.hazards) {
      if (h.kind !== 'smoke') continue;
      ctx.save();
      ctx.globalAlpha = Math.min(0.82, (h.life / h.maxLife) * 0.9);
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      ctx.save();
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.shape === 'ring') {
        const rad = p.size * (1 - alpha * 0.55);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
      }
      ctx.restore();
    }

    // Floating Damage / Status Texts
    for (const f of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = '800 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090D16';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    drawBattlefieldAtmosphere(
      ctx,
      this.arena.width,
      this.arena.height,
      this.lastTime * 0.001,
      isGrim ? 'rgba(248, 250, 252, 0.14)' : 'rgba(15, 23, 42, 0.06)'
    );

    ctx.restore();
  }

  // =========================================================================
  // HUD SNAPSHOT
  // =========================================================================

  private emitHud(): void {
    const teamMode = isDraftTeamMode(this.config.subMode);
    const palettes = teamMode ? TEAM_PALETTES : FFA_PALETTES;

    const teamMap = new Map<number, { alive: number; total: number; name: string; color: string }>();
    for (const t of this.tanks) {
      const pal = palettes[t.teamId % palettes.length];
      const entry = teamMap.get(t.teamId) ?? {
        alive: 0,
        total: 0,
        name: teamMode ? pal.name : t.name,
        color: pal.color,
      };
      entry.total += 1;
      if (t.alive) entry.alive += 1;
      teamMap.set(t.teamId, entry);
    }

    const teamScores = Array.from(teamMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([teamId, info]) => ({
        teamId,
        name: info.name,
        color: info.color,
        score: this.teamScores.get(teamId) ?? 0,
        roundWins: this.teamRoundWins.get(teamId) ?? 0,
        aliveCount: info.alive,
        totalCount: info.total,
      }));

    const local = this.tanks.find((t) => t.isLocalHuman) ?? null;

    const participants: DraftParticipantSummary[] = this.tanks.map((t) => ({
      id: t.id,
      slotId: t.slotId,
      name: t.name,
      teamId: t.teamId,
      role: t.role,
      isLocalHuman: t.isLocalHuman,
      color: t.color,
      alive: t.alive,
      hp: Math.ceil(t.hp),
      maxHp: t.maxHp,
      shieldHp: Math.ceil(t.shieldHp),
      ammo: t.ammo,
      maxAmmo: t.maxAmmo,
      reloading: t.reloading,
      reloadProgress: t.reloading ? Math.max(0, Math.min(1, 1 - t.reloadTimer / Math.max(0.1, t.reloadDuration))) : 1,
      kills: t.kills,
      deaths: t.deaths,
      score: this.teamScores.get(t.teamId) ?? 0,
      roundWins: this.teamRoundWins.get(t.teamId) ?? 0,
      cardIds: [...t.cardIds],
    }));

    this.callbacks.onHudUpdate({
      phase: this.phase,
      subMode: this.config.subMode,
      isTeamMode: teamMode,
      friendlyFire: this.config.friendlyFire,
      roundNumber: this.roundNumber,
      targetScore: this.config.targetScore,
      winsPerPoint: Math.max(1, this.config.winsPerPoint || 2),
      cardsPerDraft: Math.max(1, this.config.cardsPerDraft || 1),
      offerCount: Math.max(2, this.config.offerCount || 5),
      multiPickMode: this.config.multiPickMode ?? 'new_hand',
      arenaName: this.arena.name,
      isSpectator: this.isSpectator(),
      timeScale: this.timeScale,
      roundBanner: this.roundBanner,
      roundWinnerLabel: this.roundWinnerLabel,
      roundWinnerColor: this.roundWinnerColor,
      pointScorerLabel: this.pointScorerLabel,
      matchWinnerLabel: this.matchWinnerLabel,
      matchWinnerColor: this.matchWinnerColor,
      teamScores,
      participants,
      localTank: local
        ? {
            id: local.id,
            name: local.name,
            hp: Math.ceil(local.hp),
            maxHp: local.maxHp,
            shieldHp: Math.ceil(local.shieldHp),
            shieldMax: local.shieldMax,
            ammo: local.ammo,
            maxAmmo: local.maxAmmo,
            reloading: local.reloading,
            reloadProgress: local.reloading
              ? Math.max(0, Math.min(1, 1 - local.reloadTimer / Math.max(0.1, local.reloadDuration)))
              : 1,
            alive: local.alive,
            hasBlock: true,
            hasDash:
              local.build.flags.has('jet_dash') ||
              local.build.flags.has('blink_teleport') ||
              local.build.flags.has('ally_swap'),
            abilityReady: local.blockCharges > 0,
            abilityCooldown: local.blockCooldown,
            blockActive: local.blockActiveTimer > 0,
            blockCooldown: local.blockCooldown,
            blockCdMax: local.blockCdMax,
            blockCharges: local.blockCharges,
            blockMaxCharges: local.blockMaxCharges,
            shieldKey: this.shieldKey,
            damage: Math.round(local.build.damage),
            moveSpeed: Math.round(local.build.moveSpeed),
            turretTraverse: Number(local.build.turretTraverse.toFixed(2)),
            ricochet: local.build.ricochet,
            cardIds: [...local.cardIds],
          }
        : null,
      draftState:
        this.phase === 'DRAFT'
          ? {
              active: true,
              multiPickMode: this.config.multiPickMode ?? 'new_hand',
              offerCount: Math.max(2, this.config.offerCount || 5),
              pointScorerLabel: this.pointScorerLabel,
              queue: this.draftQueue.map((q) => ({ ...q, offers: [...q.offers], pickedCardIds: [...q.pickedCardIds] })),
              recentPickLog: [...this.recentPickLog],
            }
          : null,
    });
  }
}
