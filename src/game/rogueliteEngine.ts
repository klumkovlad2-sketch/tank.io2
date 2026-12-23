import { drawSpriteOrFallback } from './assetLoader';
import { soundEngine } from './audio';
import {
  CATEGORY_LABELS,
  ITEM_CATALOG,
  ItemIconKey,
  ItemRarity,
  pickItemFromPool,
  pickWeightedItem,
  RARITY_META,
  RogueliteItem,
} from './items';
import { drawOutlinedItemSprite } from './itemSprites';
import {
  normalizeAngle,
  pointToSegmentDistSq,
  raycastWalls,
  resolveCircleWalls,
  traceRicochetPath,
} from './physics';
import { ParticleIntensity } from './playerMeta';
import { SeededRng } from './rng';
import {
  buildOuterWallsForRoom,
  DoorDir,
  EnemyKind,
  EnemyState,
  FINAL_BOSS_FLOOR,
  FloorCurse,
  FloorModifier,
  FloorPickup,
  generateRogueliteFloor,
  getDoorBlockingWalls,
  getZoneForFloor,
  HazardPuddle,
  makeEnemy,
  MortarStrike,
  pickEnemyForRole,
  PlacedBomb,
  RogueliteFloor,
  RoomNode,
  RoomPedestal,
  RoomType,
  spawnMiniTank,
  ZONE_BOSS_POOLS,
} from './rogueliteFloor';
import { getRogueliteHero, RogueliteHeroId, RogueliteHeroSpec } from './rogueliteHeroes';
import { GRID_ORIGIN_X, GRID_ORIGIN_Y, RoomInteractive, RoomTile, TILE_SIZE } from './roomLayouts';
import { RoomShape } from './roomTemplateLoader';
import { getTankClass, GraphicsMode, TankClassId, turnTowardAngle } from './tankClasses';
import { Difficulty, GameState, Particle, FloatingText, RogueliteMapSize, TouchInputState, WallRect } from './types';
import {
  drawBattlefieldAtmosphere,
  drawBattlefieldWall,
  drawDetailedTank,
  getRogueliteBattlefieldPalette,
  paintBattlefieldFloor,
} from './battlefieldArt';
import {
  buildVoxelBulletRects,
  buildVoxelTankRects,
  carveVoxelHole,
  createVoxelWall,
  drawDebrisParticles,
  drawVoxelWall,
  drawVoxelWallShadow,
  getMaterialDebrisColor,
  hasAnySolidVoxel,
  VoxelSpecialEvent,
} from './voxelWalls';

export interface MinimapRoomInfo {
  id: string;
  gx: number;
  gy: number;
  type: RoomType;
  visited: boolean;
  revealed: boolean;
  cleared: boolean;
  current: boolean;
  lockedTreasure: boolean;
  lockedBlockpost?: boolean;
  shape?: RoomShape;
}

export interface RoguelitePlayerStats {
  hp: number;
  maxHp: number; // red heart containers * 2
  soulHp: number; // blue armor hearts
  damage: number;
  fireRate: number;
  moveSpeed: number;
  bulletSpeed: number;
  bulletSize: number;
  range: number;
  ricochet: number;
  critChance: number;
  armor: number;
  luck: number;
  extraShots: number;
  pierce: boolean;
  homing: boolean;
  explosive: boolean;
  freeze: boolean;
  burn: boolean;
  vampirism: boolean;
  chainLightning: boolean;
  laserSight: boolean;
  rangefinder: boolean;
  ricochetSight: boolean;
  magnet: boolean;
  orbitalShield: boolean;
  giantShot: boolean;
  splitShot: boolean;
  flying: boolean;
  // 24 attack-changing modifiers
  spectral: boolean;
  continuum: boolean;
  shieldingBullets: boolean;
  deflectingBullets: boolean;
  stickyBullets: boolean;
  multiDirectional: boolean;
  mergingBullets: boolean;
  enemyRicochet: boolean;
  bouncingFloor: boolean;
  boomerang: boolean;
  orbitalBullets: boolean;
  beamAlignment: boolean;
  remoteControl: boolean;
  inFlightSteering: boolean;
  antiGravity: boolean;
  wavePath: boolean;
  dynamicScaling: boolean;
  floatingBumping: boolean;
  auraChain: boolean;
  lobbingSplash: boolean;
  laserBeam: boolean;
  homingRocket: boolean;
  // 10 Signature Buff + Debuff artifact flags
  brimstoneLaser: boolean;
  steelKatana: boolean;
  colossusShot: boolean;
  capMaxRedHearts: number;
  microFactory: boolean;
  overchargedCapacitor: boolean;
  turretTurnMult: number;
  turretTraverse: number;
  nervousSpread: boolean;
  disableDroneAutoAim: boolean;
  // Group III Status Effects
  fearChance: number;
  charmChance: number;
  blindChance: number;
  corrosiveChance: number;
  gravTrap: boolean;
  midasChance: number;
  stunChance: number;
  radAura: boolean;
  // Group IV Companions & Orbitals
  sawOrbital: boolean;
  medicDrone: boolean;
  laserDrone: boolean;
  // Group VI Economy & Rules
  xraySecret: boolean;
  vipDiscount: boolean;
  freeDoorsOnZeroKeys: boolean;
  extraLife: boolean;
  compassBossShop: boolean;
  // Group VII-A Curse Counters & Light Modules
  lightConeMult: number;
  thermalVision: boolean;
  glowingCasings: boolean;
  antiConfusion: boolean;
  antiBlindness: boolean;
  hullDetector: boolean;
  nightOps: boolean;
  lightTracers: boolean;
  // Group VII-B Teardown Voxel & Debris
  wallBreakerMult: number;
  wallShrapnel: boolean;
  bulldozerRam: boolean;
  debrisVacuum: boolean;
  armorCutter: boolean;
  wallResonator: boolean;
  stoneSkin: boolean;
  // Group VII-C Turret & Hull
  rearTurret: boolean;
  flickBonus: boolean;
  frontalArmor: boolean;
  fanTurret: boolean;
  flywheelBonus: boolean;
  equalReverse: boolean;
  // Group VII-D Crew & Tactics
  fieldCook: boolean;
  dieselTurbo: boolean;
  minePusher: boolean;
  smokeOnLowHp: boolean;
  chargePer5Kills: boolean;
}

export interface RogueliteHudSnapshot {
  seed: string;
  floorNumber: number;
  floorTotal: number;
  floorModifier?: FloorModifier;
  floorModifierLabel?: string | null;
  floorCurse: FloorCurse;
  floorCurseLabel: string | null;
  floorCurseDesc: string | null;
  hullStatusBadge: 'green' | 'yellow' | 'red' | null;
  roomId?: string;
  roomCount?: number;
  deadEndCount?: number;
  zoneNumber: 1 | 2 | 3 | 4;
  subZoneName: string;
  locationName: string;
  roomLayoutName: string;
  runTime: number;
  kills: number;
  roomsCleared: number;
  roomType: RoomType;
  roomCleared: boolean;
  coins: number;
  keys: number;
  bombs: number;
  stats: RoguelitePlayerStats;
  activeItem: RogueliteItem | null;
  activeCharges: number;
  consumable: RogueliteItem | null;
  collectedItems: RogueliteItem[];
  minimap: MinimapRoomInfo[];
  boss: { name: string; hp: number; maxHp: number; color: string } | null;
  nearbyItem: {
    item: RogueliteItem;
    cost: number;
    heartCost: number;
    canAfford: boolean;
    isPedestal: boolean;
    blinded?: boolean;
    hintLabel?: string;
  } | null;
  pickupBanner: { name: string; desc: string; rarity: ItemRarity; color: string; category: string } | null;
  victoryRun: boolean;
  endingTitle: string | null;
  endingDesc: string | null;
  isDead: boolean;
  tankClass: TankClassId;
  heroId: RogueliteHeroId;
  heroName: string;
  heroPassiveName: string;
  onlySoulHearts: boolean;
  hasPhaseShift: boolean;
  phaseShiftCooldown: number;
  phaseShiftMaxCooldown: number;
  hasRotatingTurret: boolean;
  transformations?: string[];
  activeSynergies: string[];
  godMode: boolean;
}

interface RgBullet {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  bounces: number;
  maxBounces: number;
  age: number;
  maxAge: number;
  color: string;
  isCrit: boolean;
  pierce: boolean;
  hitIds: Set<number>;
  homing: boolean;
  explosive: boolean;
  freeze: boolean;
  burn: boolean;
  chainLightning: boolean;
  splitShot: boolean;
  giant: boolean;
  // Attack-modifier runtime flags
  spectral?: boolean;
  continuum?: boolean;
  shielding?: boolean;
  deflecting?: boolean;
  sticky?: boolean;
  stuckEnemyId?: number | null;
  stuckOffX?: number;
  stuckOffY?: number;
  stickyTimer?: number;
  merging?: boolean;
  enemyRicochet?: boolean;
  bouncingFloor?: boolean;
  bouncePhase?: number;
  mirrorSplitDone?: boolean;
  tpCooldown?: number;
  boomerang?: boolean;
  boomOriginSpeed?: number;
  boomDirX?: number;
  boomDirY?: number;
  boomReversed?: boolean;
  colossus?: boolean;
  orbital?: boolean;
  orbitAngle?: number;
  orbitRadius?: number;
  beamRail?: boolean;
  railOriginX?: number;
  railOriginY?: number;
  railDirX?: number;
  railDirY?: number;
  remoteControl?: boolean;
  inFlightSteering?: boolean;
  antiGravityHeld?: boolean;
  savedVx?: number;
  savedVy?: number;
  wavePath?: boolean;
  wavePhase?: number;
  waveAmp?: number;
  dynamicScaling?: boolean;
  baseRadius?: number;
  baseDamage?: number;
  floatingBumping?: boolean;
  auraChain?: boolean;
  lobbing?: boolean;
  lobDuration?: number;
  corrosive?: boolean;
  pellet?: boolean;
  homingRocket?: boolean;
  clusterSubmunition?: boolean;
  trail: Array<{ x: number; y: number }>;
}

interface OrbitalStrikeOrder {
  x: number;
  y: number;
  delay: number;
  maxDelay: number;
  damage: number;
  radius: number;
  color: string;
  isCrit: boolean;
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
  color: string;
}

export interface RogueliteCallbacks {
  onHudUpdate: (snap: RogueliteHudSnapshot) => void;
  onStateChange: (state: GameState) => void;
}

export class RogueliteEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private trailCanvas: HTMLCanvasElement;
  private trailCtx: CanvasRenderingContext2D;
  private callbacks: RogueliteCallbacks;

  private state: GameState = 'PLAYING';
  private floor!: RogueliteFloor;
  private room!: RoomNode;
  private rng!: SeededRng;
  private seedStr: string;
  private seenItemIds: Set<number> = new Set();
  private graphicsMode: GraphicsMode = 'classic';
  private autoHullTurn = false;
  private tankClass: TankClassId = 'standard';
  private heroId: RogueliteHeroId = 'vanguard';
  private mapSize: RogueliteMapSize = 'standard';
  private difficulty: Difficulty = 'medium';
  private prevWantsFire = false;

  // Player state
  private px = 512;
  private py = 320;
  private pAngle = -Math.PI / 2;
  private turretAngle = -Math.PI / 2;
  private hasManualTurret = false;
  private pRadius = 17;
  private pCooldown = 0;
  private bombCooldown = 0;
  private phaseShiftCooldown = 0;
  private readonly PHASE_SHIFT_CD = 3.0;
  private pRecoil = 0;
  private pInvuln = 0;
  private pTreadAccum = 0;
  private pOrbitAngle = 0;
  private dashTimer = 0;
  private dashDx = 0;
  private dashDy = 0;
  private hqDropTimer = 0;
  private activeSynergies: string[] = [];

  // Room-scoped buffs from consumables/actives
  private roomDmgMult = 1;
  private roomSpeedMult = 1;
  private roomTriple = false;
  private overdriveTimer = 0;

  private coins = 5;
  private keys = 1;
  private bombs = 3;
  private runTime = 0;
  private totalKills = 0;
  private roomsCleared = 0;
  private angelItemsTaken = 0;
  private devilItemsTaken = 0;
  private secretsFound = 0;
  private q0ItemsTaken = 0;
  private victoryRun = false;
  private endingTitle: string | null = null;
  private endingDesc: string | null = null;

  // GDD Roguelite systems: flawless floor tracking, synergies, drones & transformations
  private readonly MAX_BULLETS = 400;
  private tookRedDamageOnFloor = false;
  private skippedDevil = false;
  private playerShotCounter = 0;
  private bombShieldUsedInRoom = false;
  private drones: Array<{ kind: 'gunner' | 'collector' | 'sapper'; angle: number; x: number; y: number; cooldown: number }> = [];
  private transformations: string[] = [];
  // 10 Signature Buff+Debuff runtime state
  private brimstoneCharge = 0;
  private capacitorCharge = 0;
  private overheatStallTimer = 0;
  private microFactoryTimer = 10;
  private alliedMinions: Array<{ id: number; x: number; y: number; angle: number; hp: number; maxHp: number; cooldown: number; life: number }> = [];
  private katanaSlashes: Array<{ x: number; y: number; angle: number; radius: number; life: number; maxLife: number }> = [];
  // 800-item & Curse runtime state
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private glowingCasingsList: Array<{ x: number; y: number; life: number; maxLife: number }> = [];
  private dynamicFlashes: Array<{ x: number; y: number; radius: number; life: number; maxLife: number }> = [];
  private prevTurretAngle = 0;
  private flickReadyTimer = 0;
  private stillTimer = 0;
  private dieselBuffTimer = 0;
  private debrisBuffTimer = 0;
  private debrisBuffStacks = 0;
  private rearTurretCooldown = 0;
  private laserDroneCooldown = 0;
  private radAuraTimer = 0;
  private sawOrbitalAngle = 0;
  private unknownHpCueTimer = 0;
  private tookDamageInRoom = false;
  private flawlessRoomsStreak = 0;
  private smokeTriggeredInRoom = false;
  private extraLivesLeft = 0;

  private stats: RoguelitePlayerStats = this.baseStats();
  private activeItem: RogueliteItem | null = null;
  private activeCharges = 0;
  private consumable: RogueliteItem | null = null;
  private collectedItems: RogueliteItem[] = [];
  private godMode = false;

  // Active room dynamic objects
  private bullets: RgBullet[] = [];
  private laserBeams: Array<{ x1: number; y1: number; x2: number; y2: number; color: string; life: number; maxLife: number; width?: number }> = [];
  private orbitalStrikes: OrbitalStrikeOrder[] = [];
  private placedBombs: PlacedBomb[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private lightningBolts: LightningBolt[] = [];
  private cachedWalls: WallRect[] = [];        // bullet collision walls (no ravines!)
  private cachedOuterWalls: WallRect[] = [];   // outer walls only (for spectral/lobbing)
  private cachedGroundWalls: WallRect[] = [];  // ground tank collision walls (includes ravines!)
  private cachedFlyingWalls: WallRect[] = [];  // flying tank collision walls (pillars + solid walls, NO ravines!)
  private combatLocked = false;

  private nextId = 10000;
  private trailFadeAccum = 0;
  private bfFloorCanvas: HTMLCanvasElement | null = null;
  private bfFloorKey = '';
  private shakeTime = 0;
  private shakeIntensity = 0;
  private hitStopTimer = 0;

  // Room slide transition animation
  private transitionTimer = 0;
  private transitionDirX = 0;
  private transitionDirY = 0;

  // Toast banner for newly picked-up items
  private pickupBanner: RogueliteHudSnapshot['pickupBanner'] = null;
  private pickupBannerTimer = 0;
  private floorBannerTimer = 0;

  // Viewport transform
  private dpr = 1;
  private viewWidth = 800;
  private viewHeight = 600;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;
  private padTop = 76;
  private padBottom = 16;

  // Input state
  private keysDown: Set<string> = new Set();
  private mouseFire = false;
  private mouseDown = false;
  private mouseAimActive = false;
  private mouseClientX = 0;
  private mouseClientY = 0;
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

  private rafId: number | null = null;
  private lastTs = 0;
  private hudTimer = 0;
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    seedStr: string,
    callbacks: RogueliteCallbacks,
    opts?: {
      graphicsMode?: GraphicsMode;
      autoHullTurn?: boolean;
      tankClass?: TankClassId;
      rogueliteHero?: RogueliteHeroId;
      rogueliteMapSize?: RogueliteMapSize;
    }
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;

    this.trailCanvas = document.createElement('canvas');
    this.trailCtx = this.trailCanvas.getContext('2d')!;
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;

    this.callbacks = callbacks;
    this.seedStr = seedStr.trim().toUpperCase() || 'TANK-77';
    if (opts?.graphicsMode) this.graphicsMode = opts.graphicsMode;
    if (opts?.autoHullTurn !== undefined) this.autoHullTurn = opts.autoHullTurn;
    if (opts?.rogueliteHero) this.heroId = opts.rogueliteHero;
    if (opts?.rogueliteMapSize) this.mapSize = opts.rogueliteMapSize;
    this.tankClass = getRogueliteHero(this.heroId).visualClass;

    this.initRun(this.seedStr, this.tankClass, this.heroId, this.mapSize);
    this.handleResize();
    this.bindEvents();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private particleScale = 1;

  public setGraphicsMode(mode: GraphicsMode): void {
    this.graphicsMode = mode;
  }

  public setParticleIntensity(level: ParticleIntensity): void {
    this.particleScale = level === 'low' ? 0.35 : level === 'medium' ? 0.65 : 1;
  }

  public setAutoHullTurn(enabled: boolean): void {
    this.autoHullTurn = enabled;
  }

  public setTankClass(cls: TankClassId): void {
    this.tankClass = cls;
  }

  public setHero(heroId: RogueliteHeroId): void {
    this.heroId = heroId;
    this.tankClass = getRogueliteHero(heroId).visualClass;
  }

  private getHero(): RogueliteHeroSpec {
    return getRogueliteHero(this.heroId);
  }

  private baseStats(): RoguelitePlayerStats {
    const hero = this.getHero();
    const maxHp = hero.onlySoulHearts ? 0 : Math.max(2, hero.redHearts * 2);
    return {
      hp: maxHp,
      maxHp,
      soulHp: hero.soulHearts * 2,
      damage: hero.damage,
      fireRate: hero.fireRate,
      moveSpeed: Math.round(158 * (hero.moveSpeed / 210)),
      bulletSpeed: hero.bulletSpeed,
      bulletSize: hero.id === 'bulldozer' ? 6.0 : hero.id === 'gunner' ? 6.2 : 5.0,
      range: 1.55,
      ricochet: 0, // start with NO ricochet — unlock bounces via artifacts!
      critChance: hero.id === 'herald' ? 0.12 : 0.06,
      armor: hero.id === 'bulldozer' ? 0.15 : 0,
      luck: hero.id === 'magnet' ? 2 : 0,
      extraShots: 0,
      pierce: false,
      homing: false,
      explosive: hero.id === 'gunner',
      freeze: false,
      burn: false,
      vampirism: false,
      chainLightning: false,
      // Clean default aim: all optical aiming guides are unlocked via optics modules!
      laserSight: false,
      rangefinder: false,
      ricochetSight: false,
      magnet: hero.magnetRadius >= 100,
      orbitalShield: false,
      giantShot: hero.id === 'bulldozer',
      splitShot: false,
      flying: hero.id === 'ghost',
      spectral: false,
      continuum: false,
      shieldingBullets: false,
      deflectingBullets: false,
      stickyBullets: false,
      multiDirectional: false,
      mergingBullets: false,
      enemyRicochet: false,
      bouncingFloor: false,
      boomerang: false,
      orbitalBullets: false,
      beamAlignment: false,
      remoteControl: false,
      inFlightSteering: false,
      antiGravity: false,
      wavePath: false,
      dynamicScaling: false,
      floatingBumping: false,
      auraChain: false,
      lobbingSplash: hero.lobbing,
      laserBeam: false,
      homingRocket: false,
      brimstoneLaser: false,
      steelKatana: false,
      colossusShot: false,
      capMaxRedHearts: 0,
      microFactory: false,
      overchargedCapacitor: false,
      turretTurnMult: hero.turretTraverseMult,
      turretTraverse: hero.turretTraverseMult,
      nervousSpread: false,
      disableDroneAutoAim: false,
      fearChance: 0,
      charmChance: 0,
      blindChance: 0,
      corrosiveChance: 0,
      gravTrap: false,
      midasChance: 0,
      stunChance: 0,
      radAura: false,
      sawOrbital: false,
      medicDrone: false,
      laserDrone: false,
      xraySecret: false,
      vipDiscount: false,
      freeDoorsOnZeroKeys: false,
      extraLife: false,
      compassBossShop: false,
      lightConeMult: 0,
      thermalVision: false,
      glowingCasings: false,
      antiConfusion: false,
      antiBlindness: false,
      hullDetector: false,
      nightOps: false,
      lightTracers: false,
      wallBreakerMult: 0,
      wallShrapnel: false,
      bulldozerRam: hero.ramWallBreaker,
      debrisVacuum: false,
      armorCutter: false,
      wallResonator: false,
      stoneSkin: false,
      rearTurret: false,
      flickBonus: false,
      frontalArmor: false,
      fanTurret: false,
      flywheelBonus: false,
      equalReverse: false,
      fieldCook: false,
      dieselTurbo: false,
      minePusher: false,
      smokeOnLowHp: false,
      chargePer5Kills: false,
    };
  }

  public initRun(
    seedStr: string,
    _tankClassOverride?: TankClassId,
    heroOverride?: RogueliteHeroId,
    mapSizeOverride?: RogueliteMapSize,
    difficultyOverride?: Difficulty
  ): void {
    soundEngine.unlock();
    this.seedStr = seedStr.trim().toUpperCase() || 'TANK-77';
    if (heroOverride) this.heroId = heroOverride;
    if (mapSizeOverride) this.mapSize = mapSizeOverride;
    if (difficultyOverride) this.difficulty = difficultyOverride;
    const hero = this.getHero();
    this.tankClass = hero.visualClass;
    this.rng = new SeededRng(this.seedStr);
    this.seenItemIds.clear();
    this.pRadius = hero.id === 'bulldozer' ? 20 : hero.id === 'herald' || hero.id === 'ghost' ? 15 : 17;
    this.stats = this.baseStats();
    this.coins = hero.startCoins;
    this.keys = hero.startKeys;
    this.bombs = hero.startBombs;
    this.runTime = 0;
    this.totalKills = 0;
    this.roomsCleared = 0;
    this.angelItemsTaken = 0;
    this.devilItemsTaken = 0;
    this.secretsFound = 0;
    this.q0ItemsTaken = 0;
    this.activeItem = null;
    this.activeCharges = 0;
    this.consumable = null;
    this.collectedItems = [];
    this.victoryRun = false;
    this.endingTitle = null;
    this.endingDesc = null;
    this.tookRedDamageOnFloor = false;
    this.skippedDevil = false;
    this.playerShotCounter = 0;
    this.bombShieldUsedInRoom = false;
    this.phaseShiftCooldown = 0;
    this.hqDropTimer = 0;
    this.orbitalStrikes = [];
    this.activeSynergies = [];
    this.drones = [];
    this.transformations = [];
    this.brimstoneCharge = 0;
    this.capacitorCharge = 0;
    this.overheatStallTimer = 0;
    this.microFactoryTimer = 10;
    this.alliedMinions = [];
    this.katanaSlashes = [];
    this.glowingCasingsList = [];
    this.dynamicFlashes = [];
    this.flickReadyTimer = 0;
    this.stillTimer = 0;
    this.dieselBuffTimer = 0;
    this.debrisBuffTimer = 0;
    this.debrisBuffStacks = 0;
    this.flawlessRoomsStreak = 0;
    this.extraLivesLeft = 0;
    this.state = 'PLAYING';
    this.pickupBanner = null;
    this.pickupBannerTimer = 0;
    this.bombCooldown = 0;
    this.mouseDown = false;
    this.touch.firePressed = false;
    this.touch.turretActive = false;
    this.touch.turretMagnitude = 0;
    this.keysDown.clear();

    this.loadFloor(1);
    this.callbacks.onStateChange(this.state);
    this.emitHud();
  }

  private loadFloor(floorNum: number): void {
    this.tookRedDamageOnFloor = false;
    const hasShopModule = this.collectedItems.some((it) => it.icon === 'compass' || it.icon === 'crown');
    this.floor = generateRogueliteFloor(this.seedStr, floorNum, this.seenItemIds, {
      mapSize: this.mapSize,
      difficulty: this.difficulty,
      hasSpecialShopModule: hasShopModule,
    });
    const hero = this.getHero();
    // Вісник passive: Tactical Radar reveals all non-secret rooms at floor start!
    if (hero.radarRevealAll && this.floor.modifier !== 'lost') {
      for (const r of this.floor.rooms.values()) {
        if (r.type !== 'secret' && r.type !== 'super_secret' && r.type !== 'ultra_secret') {
          r.revealedOnMap = true;
        }
      }
    }
    // Магніт passive + VIP Card: shop discount applied to shop pedestals
    const totalShopDiscount = Math.min(0.65, hero.shopDiscount + (this.stats.vipDiscount ? 0.5 : 0));
    if (totalShopDiscount > 0) {
      for (const r of this.floor.rooms.values()) {
        if (r.type === 'shop') {
          for (const ped of r.pedestals) {
            if (ped.cost > 0) {
              ped.cost = Math.max(1, Math.round(ped.cost * (1 - totalShopDiscount)));
            }
          }
        }
      }
    }
    // Compass & X-Ray Secret reveals on floor entry
    if (this.stats.compassBossShop && this.floor.modifier !== 'lost') {
      for (const r of this.floor.rooms.values()) {
        if (r.type === 'boss' || r.type === 'shop' || r.type === 'treasure') {
          r.revealedOnMap = true;
        }
      }
    }
    if (this.stats.xraySecret) {
      for (const r of this.floor.rooms.values()) {
        if (r.type === 'secret' || r.type === 'super_secret') {
          r.revealedOnMap = true;
        }
      }
    }
    this.trailCanvas.width = this.floor.roomW;
    this.trailCanvas.height = this.floor.roomH;
    this.trailCtx.clearRect(0, 0, this.floor.roomW, this.floor.roomH);
    this.lightCanvas.width = this.floor.roomW;
    this.lightCanvas.height = this.floor.roomH;
    this.enterRoom(this.floor.startRoomId, null);
    this.floorBannerTimer = 2.0;
    if (this.floor.curse !== 'none' && this.floor.curseLabel) {
      this.showToast(
        `Прокляття: ${this.floor.curseLabel}`,
        this.floor.curseDesc ?? 'Особлива умова поверху',
        this.floor.curse === 'xl' ? 'legendary' : 'epic',
        this.floor.curse === 'blackout' ? '#38BDF8' : this.floor.curse === 'xl' ? '#EF4444' : '#A855F7',
        'Прокляття поверху'
      );
    } else if (this.floor.modifierLabel) {
      this.showToast(
        this.floor.modifierLabel,
        `${this.floor.rooms.size} кімнат · Сітка 13×13`,
        this.floor.modifier === 'abyss' ? 'legendary' : 'rare',
        this.floor.modifier === 'abyss' ? '#A855F7' : '#F59E0B',
        'Модифікатор'
      );
    }
  }

  private enterRoom(roomId: string, fromDir: DoorDir | null): void {
    const nextRoom = this.floor.rooms.get(roomId);
    if (!nextRoom) return;
    if (this.room && this.room.type === 'devil' && this.devilItemsTaken === 0) {
      this.skippedDevil = true;
    }
    const wasVisited = nextRoom.visited;
    this.room = nextRoom;
    nextRoom.visited = true;
    nextRoom.revealedOnMap = true;

    // Reveal neighboring non-secret rooms on minimap (disabled during Lost Signal modifier)
    if (this.floor.modifier !== 'lost') {
      Object.values(nextRoom.doors).forEach((nbId) => {
        const nb = this.floor.rooms.get(nbId!);
        if (nb && nb.type !== 'secret' && nb.type !== 'super_secret' && nb.type !== 'ultra_secret') {
          nb.revealedOnMap = true;
        }
      });
    }

    // Clear per-room volatile entities & buffs
    this.bullets = [];
    this.laserBeams = [];
    this.orbitalStrikes = [];
    this.placedBombs = [];
    this.particles = [];
    this.lightningBolts = [];
    this.glowingCasingsList = [];
    this.dynamicFlashes = [];
    this.tookDamageInRoom = false;
    this.smokeTriggeredInRoom = false;
    this.floatingTexts = [];
    this.roomDmgMult = 1;
    this.roomSpeedMult = 1;
    this.roomTriple = false;
    this.overdriveTimer = 0;
    this.bombShieldUsedInRoom = false;
    this.brimstoneCharge = 0;
    this.capacitorCharge = 0;
    this.overheatStallTimer = 0;
    this.alliedMinions = [];
    this.katanaSlashes = [];
    this.trailCtx.clearRect(0, 0, this.floor.roomW, this.floor.roomH);

    // HQ (Штаб командування) supply drop parachute animation on first visit!
    if (this.room.type === 'angel' && !wasVisited) {
      this.hqDropTimer = 1.15;
      soundEngine.playSecretFound();
    } else {
      this.hqDropTimer = 0;
    }

    // Position player smoothly near entry doorway
    const { roomW, roomH, wallT } = this.floor;
    if (fromDir === 'N') {
      this.px = roomW / 2;
      this.py = wallT + 46;
      this.pAngle = Math.PI / 2;
      this.transitionDirX = 0;
      this.transitionDirY = -1;
    } else if (fromDir === 'S') {
      this.px = roomW / 2;
      this.py = roomH - wallT - 46;
      this.pAngle = -Math.PI / 2;
      this.transitionDirX = 0;
      this.transitionDirY = 1;
    } else if (fromDir === 'W') {
      this.px = wallT + 46;
      this.py = roomH / 2;
      this.pAngle = 0;
      this.transitionDirX = -1;
      this.transitionDirY = 0;
    } else if (fromDir === 'E') {
      this.px = roomW - wallT - 46;
      this.py = roomH / 2;
      this.pAngle = Math.PI;
      this.transitionDirX = 1;
      this.transitionDirY = 0;
    } else {
      this.px = roomW / 2;
      this.py = roomH / 2;
      this.pAngle = -Math.PI / 2;
      this.transitionDirX = 0;
      this.transitionDirY = 0;
    }
    this.turretAngle = this.pAngle;
    this.hasManualTurret = false;

    this.transitionTimer = fromDir ? 0.24 : 0;
    this.combatLocked = !this.room.cleared && this.room.enemies.length > 0;
    this.pInvuln = Math.max(this.pInvuln, 0.55);
    this.rebuildWalls();

    // Dynamic music mood!
    if (this.room.type === 'boss' && this.combatLocked) {
      soundEngine.setMusicMood('boss');
    } else {
      soundEngine.setMusicMood('combat');
    }

    // Secret / Super-secret room discovery
    if ((this.room.type === 'secret' || this.room.type === 'super_secret') && !wasVisited) {
      this.secretsFound += 1;
      soundEngine.playSecretFound();
    }
    if ((this.room.type === 'secret' || this.room.type === 'super_secret') && !this.room.cleared) {
      this.room.cleared = true;
    }

    this.emitHud();
  }

  private rebuildWalls(): void {
    const outer = buildOuterWallsForRoom(
      this.room,
      this.floor.roomW,
      this.floor.roomH,
      this.floor.wallT,
      this.floor.doorW
    );
    const doorBlocks = getDoorBlockingWalls(
      this.room,
      this.combatLocked,
      this.floor.roomW,
      this.floor.roomH,
      this.floor.wallT,
      this.floor.doorW
    );
    const crateRects: WallRect[] = this.room.crates.map((c) => ({
      x: c.x - c.size / 2,
      y: c.y - c.size / 2,
      w: c.size,
      h: c.size,
    }));
    const bulletTileRects: WallRect[] = [];
    const tankTileRects: WallRect[] = [];
    const ravineTiles: WallRect[] = [];
    for (const t of this.room.tiles) {
      if (t.kind === 'ravine') {
        ravineTiles.push(t);
      } else if (t.voxel) {
        bulletTileRects.push(...buildVoxelBulletRects(t.voxel, t.x, t.y, t.w, t.h));
        tankTileRects.push(...buildVoxelTankRects(t.voxel, t.x, t.y, t.w, t.h));
      } else {
        bulletTileRects.push(t);
        tankTileRects.push(t);
      }
    }
    this.cachedOuterWalls = [...outer, ...doorBlocks];
    this.cachedWalls = [...outer, ...doorBlocks, ...bulletTileRects, ...this.room.walls, ...crateRects];
    this.cachedFlyingWalls = [...outer, ...doorBlocks, ...tankTileRects, ...this.room.walls, ...crateRects];
    this.cachedGroundWalls = [...this.cachedFlyingWalls, ...ravineTiles];
  }

  private carveWallsAt(
    x: number,
    y: number,
    radius: number,
    power: 'bullet' | 'pierce' | 'blast' | 'concrete_blast',
    chainDepth = 0
  ): boolean {
    let anyChanged = false;
    const triggeredEvents: Array<{ ev: VoxelSpecialEvent; cx: number; cy: number }> = [];

    for (let ti = this.room.tiles.length - 1; ti >= 0; ti--) {
      const tile = this.room.tiles[ti];
      if (!tile.voxel) continue;
      if (
        x + radius < tile.x ||
        x - radius > tile.x + tile.w ||
        y + radius < tile.y ||
        y - radius > tile.y + tile.h
      ) {
        continue;
      }
      const mat = tile.voxel.material;
      const { carved, debris, specialEvent } = carveVoxelHole(
        tile.voxel,
        tile.x,
        tile.y,
        tile.w,
        tile.h,
        x,
        y,
        radius,
        power
      );
      if (specialEvent) {
        triggeredEvents.push({
          ev: specialEvent,
          cx: tile.x + tile.w / 2,
          cy: tile.y + tile.h / 2,
        });
      }
      if (carved > 0) {
        anyChanged = true;
        if (debris.length > 0) {
          this.room.debris.push(...debris);
          if (this.room.debris.length > 260) {
            this.room.debris.splice(0, this.room.debris.length - 260);
          }
        }
        const sparkColor = getMaterialDebrisColor(mat);
        this.spawnSparks(x, y, sparkColor, Math.min(8, 2 + Math.ceil(carved / 2)));
        if (!hasAnySolidVoxel(tile.voxel)) {
          this.room.tiles.splice(ti, 1);
        }
      }
    }
    if (anyChanged) {
      this.rebuildWalls();
    }
    if (triggeredEvents.length > 0 && chainDepth < 3) {
      for (const item of triggeredEvents) {
        this.handleVoxelSpecialEvent(item.ev, item.cx, item.cy, chainDepth + 1);
      }
    }
    return anyChanged;
  }

  private handleVoxelSpecialEvent(
    ev: VoxelSpecialEvent,
    cx: number,
    cy: number,
    chainDepth: number
  ): void {
    if (ev === 'explode') {
      soundEngine.playExplosion(true);
      this.shake(0.24, 5.5);
      this.stampScorch(cx, cy, 48);
      this.spawnRing(cx, cy, '#EF4444', 96);
      this.spawnSparks(cx, cy, '#FDE047', 16);
      this.floatingTexts.push({
        x: cx,
        y: cy - 18,
        vy: -38,
        text: 'C4 БУМ!',
        color: '#EF4444',
        life: 0.75,
        maxLife: 0.75,
        scale: 1.05,
      });
      for (const e of [...this.room.enemies]) {
        if (Math.hypot(e.x - cx, e.y - cy) <= 108 + e.radius) {
          this.damageEnemy(e, Math.max(8, this.stats.damage * 2.8), '#EF4444', true);
        }
      }
      if (Math.hypot(this.px - cx, this.py - cy) <= 72 + this.pRadius) {
        this.damagePlayer(1);
      }
      this.carveWallsAt(cx, cy, 74, 'blast', chainDepth);
    } else if (ev === 'cryo_burst') {
      this.spawnRing(cx, cy, '#38BDF8', 118);
      this.spawnSparks(cx, cy, '#BAE6FD', 14);
      this.floatingTexts.push({
        x: cx,
        y: cy - 18,
        vy: -32,
        text: 'КРІО!',
        color: '#38BDF8',
        life: 0.75,
        maxLife: 0.75,
        scale: 0.95,
      });
      for (const e of this.room.enemies) {
        if (Math.hypot(e.x - cx, e.y - cy) <= 130 + e.radius) {
          e.freezeTimer = Math.max(e.freezeTimer, 2.8);
          this.damageEnemy(e, Math.max(1.5, this.stats.damage * 0.65), '#38BDF8', false);
        }
      }
      // Extinguish fire puddles & flame vents nearby!
      for (let pi = this.room.puddles.length - 1; pi >= 0; pi--) {
        const p = this.room.puddles[pi];
        if (p.kind === 'fire' && Math.hypot(p.x - cx, p.y - cy) <= 145) {
          this.room.puddles.splice(pi, 1);
        }
      }
      for (const trap of this.room.traps) {
        if (trap.kind === 'flame_vent' && Math.hypot(trap.x - cx, trap.y - cy) <= 155) {
          trap.extinguishTimer = 6.5;
        }
      }
    } else if (ev === 'tesla_zap') {
      let nearest: EnemyState | null = null;
      let bestDist = 270;
      for (const e of this.room.enemies) {
        const d = Math.hypot(e.x - cx, e.y - cy);
        if (d < bestDist) {
          bestDist = d;
          nearest = e;
        }
      }
      this.spawnRing(cx, cy, '#22D3EE', 54);
      if (nearest) {
        this.laserBeams.push({
          x1: cx,
          y1: cy,
          x2: nearest.x,
          y2: nearest.y,
          color: '#22D3EE',
          life: 0.22,
          maxLife: 0.22,
          width: 5,
        });
        this.spawnSparks(nearest.x, nearest.y, '#67E8F9', 10);
        this.damageEnemy(nearest, Math.max(2.6, this.stats.damage * 1.15), '#22D3EE', true);
      }
    } else if (ev === 'glass_shatter') {
      this.spawnRing(cx, cy, '#BAE6FD', 78);
      this.spawnSparks(cx, cy, '#E0F2FE', 12);
      for (const e of [...this.room.enemies]) {
        if (Math.hypot(e.x - cx, e.y - cy) <= 95 + e.radius) {
          this.damageEnemy(e, Math.max(1.2, this.stats.damage * 0.55), '#7DD3FC', false);
        }
      }
    }
  }

  /**
   * Універсальний урон по всіх руйнівних структурах (цегла, камінь/бетон, арматура, bomb_wall, ящики, бочки).
   * Гарантує, що БУДЬ-ЯКА атака (кулі, лазер, вогнемет, кріо, міномет, ракети, дробовик, вибухи, таран)
   * коректно пошкоджує структури, вирізає вокселі, спавнить сміття (debris) і детонує бочки.
   */
  private damageStructuresAt(
    x: number,
    y: number,
    radius: number,
    damage: number,
    power: 'bullet' | 'pierce' | 'blast' | 'concrete_blast'
  ): boolean {
    const effPower =
      power === 'bullet' && this.stats.armorCutter ? 'concrete_blast' : power;
    const effRadius =
      this.stats.wallBreakerMult > 0
        ? radius * (1 + Math.min(0.8, this.stats.wallBreakerMult * 0.25))
        : radius;
    const effDmg = damage * (1 + this.stats.wallBreakerMult);
    let changed = this.carveWallsAt(x, y, effRadius, effPower);
    if (changed && this.stats.wallBreakerMult >= 1) {
      // Extra carve pass for rapid Teardown destruction (Відбійний Молот)
      this.carveWallsAt(x, y, effRadius * 0.9, effPower);
    }
    if (changed && this.stats.wallShrapnel && this.room.enemies.length > 0 && this.bullets.length < this.MAX_BULLETS - 4) {
      // Шрапнельний Скол (642): launch 3 sharp wall fragments toward enemies!
      const target = this.room.enemies[0];
      const baseAng = Math.atan2(target.y - y, target.x - x);
      for (let k = -1; k <= 1; k++) {
        const ang = baseAng + k * 0.22;
        this.bullets.push({
          id: this.nextId++,
          fromPlayer: true,
          x,
          y,
          vx: Math.cos(ang) * 440,
          vy: Math.sin(ang) * 440,
          radius: 4.2,
          damage: Math.max(0.8, this.stats.damage * 0.55),
          bounces: 0,
          maxBounces: 1,
          age: 0,
          maxAge: 0.9,
          color: '#F97316',
          isCrit: false,
          pierce: false,
          hitIds: new Set(),
          homing: false,
          explosive: false,
          freeze: false,
          burn: false,
          chainLightning: false,
          splitShot: false,
          giant: false,
          trail: [{ x, y }],
        });
      }
    }

    // 1. Crates & explosive barrels inside impact radius
    for (let ci = this.room.crates.length - 1; ci >= 0; ci--) {
      const c = this.room.crates[ci];
      if (Math.hypot(c.x - x, c.y - y) <= effRadius + c.size * 0.56) {
        c.hp -= Math.max(0.6, effDmg);
        this.spawnSparks(c.x, c.y, c.kind === 'barrel' ? '#DC2626' : '#92400E', 5);
        if (c.hp <= 0) {
          this.breakCrate(ci);
          changed = true;
        }
      }
    }

    // 1.5. Interactive floor buttons & shootable target dummies
    for (const inter of this.room.interactives) {
      if (inter.activated) continue;
      if (inter.kind === 'floor_button' && Math.hypot(inter.x - x, inter.y - y) <= effRadius + 20) {
        this.activateFloorButton(inter);
      } else if (inter.kind === 'target_dummy' && Math.hypot(inter.x - x, inter.y - y) <= effRadius + 20) {
        inter.hp = (inter.hp ?? 3) - Math.max(1, Math.round(effDmg * 0.5));
        this.spawnSparks(inter.x, inter.y, '#F59E0B', 6);
        if ((inter.hp ?? 0) <= 0) {
          inter.activated = true;
          this.spawnRing(inter.x, inter.y, '#F59E0B', 54);
          this.floatingTexts.push({
            x: inter.x,
            y: inter.y - 16,
            vy: -36,
            text: 'МІШЕНЬ! +ЛУТ',
            color: '#F59E0B',
            life: 0.9,
            maxLife: 0.9,
            scale: 1,
          });
          const reward = this.rng.pick(['coin5', 'key', 'bomb', 'half_heart'] as const);
          this.room.pickups.push({
            id: this.nextId++,
            x: inter.x,
            y: inter.y,
            vx: (Math.random() - 0.5) * 40,
            vy: (Math.random() - 0.5) * 40,
            kind: reward,
            bobPhase: 0,
            age: 0,
          });
        }
      }
    }

    // 2. Non-voxel legacy stone & bomb_wall tiles
    let tileChanged = false;
    for (let ti = this.room.tiles.length - 1; ti >= 0; ti--) {
      const tile = this.room.tiles[ti];
      if (tile.kind !== 'bomb_wall' && !(tile.kind === 'stone' && !tile.voxel)) continue;
      const nearX = Math.max(tile.x, Math.min(x, tile.x + tile.w));
      const nearY = Math.max(tile.y, Math.min(y, tile.y + tile.h));
      if (Math.hypot(x - nearX, y - nearY) > effRadius + 2) continue;

      const isBlast = effPower === 'blast' || effPower === 'concrete_blast';
      tile.hp -= isBlast ? 99 : Math.max(0.45, effDmg * 0.45);
      const cx = tile.x + tile.w / 2;
      const cy = tile.y + tile.h / 2;
      this.spawnSparks(nearX, nearY, tile.kind === 'bomb_wall' ? '#F59E0B' : '#94A3B8', 5);

      if (tile.hp <= 0) {
        this.room.tiles.splice(ti, 1);
        tileChanged = true;
        for (let k = 0; k < 6; k++) {
          this.room.debris.push({
            x: cx + (Math.random() - 0.5) * 30,
            y: cy + (Math.random() - 0.5) * 30,
            size: 2.5 + Math.random() * 3,
            rot: Math.random() * Math.PI,
            color: tile.kind === 'bomb_wall' ? '#D97706' : '#94A3B8',
          });
        }
        if (this.room.debris.length > 260) {
          this.room.debris.splice(0, this.room.debris.length - 260);
        }
        if (tile.kind === 'bomb_wall') {
          const loot = this.rng.pick(['coin5', 'heart', 'key', 'bomb'] as const);
          const ang = Math.random() * Math.PI * 2;
          this.room.pickups.push({
            id: this.nextId++,
            x: cx,
            y: cy,
            vx: Math.cos(ang) * 95,
            vy: Math.sin(ang) * 95,
            kind: loot,
            bobPhase: 0,
            age: 0,
          });
        }
      }
    }
    if (tileChanged) {
      this.rebuildWalls();
      changed = true;
    }
    return changed;
  }

  /** Промені лазера також ламають ящики, бочки та bomb_wall уздовж усього сегмента. */
  private damageStructuresAlongRay(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    damage: number
  ): void {
    for (let ci = this.room.crates.length - 1; ci >= 0; ci--) {
      const c = this.room.crates[ci];
      const hr = c.size * 0.58 + 5;
      if (pointToSegmentDistSq(c.x, c.y, x1, y1, x2, y2) <= hr * hr) {
        c.hp -= Math.max(0.8, damage);
        this.spawnSparks(c.x, c.y, c.kind === 'barrel' ? '#DC2626' : '#92400E', 6);
        if (c.hp <= 0) this.breakCrate(ci);
      }
    }
  }

  public triggerPhaseShift(): void {
    if (this.state !== 'PLAYING') return;
    const hero = this.getHero();
    if (!hero.phaseShift || this.phaseShiftCooldown > 0) return;
    this.phaseShiftCooldown = this.PHASE_SHIFT_CD;
    this.dashTimer = 0.2;
    const dashAngle = this.pAngle;
    this.dashDx = Math.cos(dashAngle) * 590;
    this.dashDy = Math.sin(dashAngle) * 590;
    this.pInvuln = Math.max(this.pInvuln, 0.42);
    this.spawnRing(this.px, this.py, '#7C3AED', 48);
    this.spawnSparks(this.px, this.py, '#A78BFA', 12);
    soundEngine.playPickup(1);
    this.floatingTexts.push({
      x: this.px,
      y: this.py - 28,
      vy: -32,
      text: 'ФАЗОВИЙ ЗСУВ',
      color: '#A78BFA',
      life: 0.75,
      maxLife: 0.75,
      scale: 0.9,
    });
    this.emitHud();
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
  }

  private updateTurretFromClientPoint(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const wx = (clientX - rect.left - this.offsetX) / this.scale;
    const wy = (clientY - rect.top - this.offsetY) / this.scale;
    if (Math.hypot(wx - this.px, wy - this.py) > 6) {
      this.turretAngle = Math.atan2(wy - this.py, wx - this.px);
    }
  }

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.touch.turretActive) return;
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    this.mouseAimActive = true;
    this.hasManualTurret = true;
    if (this.state === 'PLAYING') {
      this.updateTurretFromClientPoint(e.clientX, e.clientY);
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0 || this.state !== 'PLAYING' || this.touch.turretActive) return;
    soundEngine.unlock();
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    this.mouseAimActive = true;
    this.hasManualTurret = true;
    this.updateTurretFromClientPoint(e.clientX, e.clientY);
    this.mouseDown = true;
    this.mouseFire = true;
  };

  private handleMouseUp = (): void => {
    this.mouseDown = false;
  };

  private handleBlur = (): void => {
    this.keysDown.clear();
    this.mouseDown = false;
    this.touch.active = false;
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
      if (this.state === 'PLAYING') this.pause();
      else if (this.state === 'PAUSED') this.resume();
      return;
    }
    if (this.state === 'PLAYING') {
      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        if (this.getHero().phaseShift) {
          this.triggerPhaseShift();
        } else {
          this.dropBomb();
        }
      }
      if (code === 'KeyE' || code === 'KeyB') {
        this.dropBomb();
      }
      if (code === 'KeyQ') this.useActiveItem();
      if (code === 'KeyF') this.useConsumable();
    }
    this.keysDown.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  public handleCanvasClick = (): void => {
    if (this.state !== 'PLAYING' || this.touch.turretActive) return;
    soundEngine.unlock();
    this.mouseFire = true;
  };

  public setTouchInput(next: Partial<TouchInputState>): void {
    soundEngine.unlock();
    if (next.turretActive) {
      this.mouseAimActive = false;
      this.hasManualTurret = true;
    }
    this.touch = { ...this.touch, ...next };
  }

  public setInsets(top: number, bottom: number): void {
    this.padTop = top;
    this.padBottom = bottom;
    this.recomputeTransform();
  }

  public pause(): void {
    if (this.state !== 'PLAYING') return;
    this.state = 'PAUSED';
    this.keysDown.clear();
    this.callbacks.onStateChange(this.state);
    this.emitHud();
  }

  public resume(): void {
    if (this.state !== 'PAUSED') return;
    this.state = 'PLAYING';
    this.lastTs = performance.now();
    this.callbacks.onStateChange(this.state);
    this.emitHud();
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
    if (!this.floor) return;
    const isLandscapePhone = this.viewHeight < 500 && this.viewWidth > this.viewHeight;
    const sidePad = isLandscapePhone ? 4 : this.viewWidth < 640 ? 6 : 16;
    const topPad = this.padTop;
    const botPad = this.padBottom;
    const availW = Math.max(120, this.viewWidth - sidePad * 2);
    const availH = Math.max(120, this.viewHeight - topPad - botPad);
    this.scale = Math.min(availW / this.floor.roomW, availH / this.floor.roomH);
    this.offsetX = (this.viewWidth - this.floor.roomW * this.scale) / 2;
    this.offsetY = topPad + (availH - this.floor.roomH * this.scale) / 2;
  }

  // ==================== ACTIONS: BOMB, ACTIVE, CONSUMABLE ====================
  public dropBomb(): void {
    if (this.state !== 'PLAYING') return;
    if (this.bombCooldown > 0) return;
    if (this.bombs <= 0) {
      this.floatingTexts.push({
        x: this.px,
        y: this.py - 28,
        vy: -28,
        text: 'НЕМАЄ МІН',
        color: '#DC2626',
        life: 0.75,
        maxLife: 0.75,
        scale: 0.9,
      });
      return;
    }
    this.bombCooldown = 0.22;
    this.bombs -= 1;
    const hero = this.getHero();
    this.placedBombs.push({
      id: this.nextId++,
      x: this.px,
      y: this.py,
      fuse: 1.85,
      maxFuse: 1.85,
      radius: 12,
      blastRadius: Math.round(122 * hero.blastRadiusMult),
      fromPlayer: true,
    });
    this.spawnRing(this.px, this.py, '#111111', 26);
    soundEngine.playFire(false);

    // GDD Synergy #853: Using a bomb restores half shield once per room (with 3+ items)
    if (this.collectedItems.length >= 3 && !this.bombShieldUsedInRoom) {
      this.bombShieldUsedInRoom = true;
      this.stats.soulHp = Math.min(8, this.stats.soulHp + 1);
      this.floatingTexts.push({
        x: this.px,
        y: this.py - 32,
        vy: -28,
        text: 'ЩИТ +0.5',
        color: '#2563EB',
        life: 0.9,
        maxLife: 0.9,
        scale: 0.95,
      });
    }

    this.emitHud();
  }

  public useActiveItem(): void {
    if (
      this.state !== 'PLAYING' ||
      !this.activeItem ||
      this.activeCharges < (this.activeItem.maxCharges || 1)
    ) {
      return;
    }
    this.activeCharges = 0;
    const fx = this.activeItem.activeEffect;
    soundEngine.playPickup(2);

    switch (fx) {
      case 'reroll':
        this.rerollPedestals();
        break;
      case 'bomb_rain':
        for (let i = 0; i < 5; i++) {
          const target = this.room.enemies[i % Math.max(1, this.room.enemies.length)];
          const bx = target ? target.x + (Math.random() - 0.5) * 60 : this.px + (Math.random() - 0.5) * 140;
          const by = target ? target.y + (Math.random() - 0.5) * 60 : this.py + (Math.random() - 0.5) * 140;
          this.placedBombs.push({
            id: this.nextId++,
            x: Math.max(40, Math.min(this.floor.roomW - 40, bx)),
            y: Math.max(40, Math.min(this.floor.roomH - 40, by)),
            fuse: 1.1 + i * 0.15,
            maxFuse: 1.7,
            radius: 11,
            blastRadius: 105,
            fromPlayer: true,
          });
        }
        break;
      case 'freeze_room':
        for (const e of this.room.enemies) e.freezeTimer = 4.6;
        this.spawnRing(this.px, this.py, '#0284C7', 260);
        break;
      case 'heal_full':
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 4);
        this.stats.soulHp += 2;
        this.spawnRing(this.px, this.py, '#16A34A', 46);
        break;
      case 'shield_dome':
        this.pInvuln = Math.max(this.pInvuln, 4.2);
        this.spawnRing(this.px, this.py, '#2563EB', 56);
        break;
      case 'mega_barrage':
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2;
          this.spawnPlayerBullet(ang, this.stats.damage * 1.15);
        }
        soundEngine.playFire(true);
        break;
      case 'coin_shower':
        for (let i = 0; i < this.rng.int(4, 8); i++) {
          const a = Math.random() * Math.PI * 2;
          this.room.pickups.push({
            id: this.nextId++,
            x: this.px + Math.cos(a) * 30,
            y: this.py + Math.sin(a) * 30,
            vx: Math.cos(a) * (80 + Math.random() * 80),
            vy: Math.sin(a) * (80 + Math.random() * 80),
            kind: 'coin',
            bobPhase: Math.random() * 6,
            age: 0,
          });
        }
        break;
      case 'laser_nova':
        this.spawnRing(this.px, this.py, '#059669', 260);
        soundEngine.playExplosion(true);
        for (const e of [...this.room.enemies]) {
          if (Math.hypot(e.x - this.px, e.y - this.py) < 280) {
            this.damageEnemy(e, this.stats.damage * 5.2, '#059669', true);
          }
        }
        break;
      case 'dash_blast':
        this.dashTimer = 0.22;
        this.dashDx = Math.cos(this.pAngle) * 580;
        this.dashDy = Math.sin(this.pAngle) * 580;
        this.pInvuln = Math.max(this.pInvuln, 0.45);
        this.spawnRing(this.px, this.py, '#D97706', 84);
        break;
      case 'overdrive':
        this.overdriveTimer = 6.0;
        this.spawnRing(this.px, this.py, '#BE185D', 70);
        break;
      case 'orbital_strike':
        soundEngine.playExplosion(true);
        this.shake(0.3, 7);
        for (let i = 0; i < 3; i++) {
          const t = this.room.enemies[i % Math.max(1, this.room.enemies.length)];
          const ex = t ? t.x : this.floor.roomW / 2;
          const ey = t ? t.y : this.floor.roomH / 2;
          this.stampScorch(ex, ey, 48);
          this.spawnRing(ex, ey, '#7E22CE', 95);
          for (const e of [...this.room.enemies]) {
            if (Math.hypot(e.x - ex, e.y - ey) < 110) {
              this.damageEnemy(e, this.stats.damage * 4.5, '#7E22CE', true);
            }
          }
        }
        break;
      case 'teleport_treasure':
        if (!this.combatLocked) {
          this.enterRoom(this.floor.treasureRoomId, null);
        } else {
          this.showToast(this.activeItem.name, 'Недоступно під час бою!', 'common', '#64748B', 'Інфо');
        }
        break;
      case 'emp_wave':
        // ЕМП-Хвиля (402): wipes all enemy bullets & stuns enemies for 2.5s
        this.bullets = this.bullets.filter((b) => b.fromPlayer);
        for (const e of this.room.enemies) {
          e.freezeTimer = Math.max(e.freezeTimer, 2.5);
          e.blindTimer = Math.max(e.blindTimer ?? 0, 2.5);
        }
        this.spawnRing(this.px, this.py, '#38BDF8', 320);
        this.dynamicFlashes.push({ x: this.px, y: this.py, radius: 280, life: 0.55, maxLife: 0.55 });
        soundEngine.playExplosion(false);
        break;
      case 'combat_clone':
        // Бойовий Клон (404): spawns 2 allied mini-tanks
        for (let i = 0; i < 2; i++) {
          const ang = this.pAngle + (i === 0 ? -0.9 : 0.9);
          this.alliedMinions.push({
            id: this.nextId++,
            x: this.px + Math.cos(ang) * 34,
            y: this.py + Math.sin(ang) * 34,
            angle: this.turretAngle,
            hp: 5,
            maxHp: 5,
            cooldown: 0.4,
            life: 24,
          });
        }
        this.spawnRing(this.px, this.py, '#7C3AED', 64);
        break;
      case 'cement_wall': {
        // Цементна Суміш (646): builds a protective brick tile ahead of the player
        const wx = Math.max(this.floor.wallT + 44, Math.min(this.floor.roomW - this.floor.wallT - 84, this.px + Math.cos(this.turretAngle) * 58 - 28));
        const wy = Math.max(this.floor.wallT + 44, Math.min(this.floor.roomH - this.floor.wallT - 84, this.py + Math.sin(this.turretAngle) * 58 - 28));
        this.room.tiles.push({
          id: this.nextId++,
          kind: 'stone',
          col: Math.max(0, Math.floor((wx - GRID_ORIGIN_X) / TILE_SIZE)),
          row: Math.max(0, Math.floor((wy - GRID_ORIGIN_Y) / TILE_SIZE)),
          x: wx,
          y: wy,
          w: 56,
          h: 56,
          hp: 10,
          voxel: createVoxelWall('concrete'),
        });
        this.rebuildWalls();
        this.spawnRing(wx + 28, wy + 28, '#94A3B8', 48);
        break;
      }
      case 'trash_compactor': {
        // Кишеньковий Компресор (406): converts debris/crates into coins or bomb
        const gainCoins = Math.min(10, Math.max(2, Math.floor(this.room.debris.length / 8) + this.room.crates.length * 2));
        this.room.debris = [];
        this.coins += gainCoins;
        if (Math.random() < 0.45) this.bombs += 1;
        this.spawnRing(this.px, this.py, '#CA8A04', 76);
        this.floatingTexts.push({
          x: this.px, y: this.py - 34, vy: -32, text: `+${gainCoins}₴`, color: '#F59E0B', life: 1.0, maxLife: 1.0, scale: 1.05,
        });
        break;
      }
      case 'recycle_pedestal': {
        // Сміттєпереробник (407): converts an untaken pedestal into permanent damage + fireRate
        const ped = this.room.pedestals.find((p) => !p.taken);
        if (ped) {
          ped.taken = true;
          this.stats.damage += 0.6;
          this.stats.fireRate = Math.min(12, this.stats.fireRate + 0.4);
          this.spawnRing(ped.x, ped.y, '#10B981', 56);
          this.showToast('Утилізовано!', '+0.6 шкоди · +0.4 темпу назавжди', 'rare', '#10B981', 'Сміттєпереробник');
        } else {
          this.stats.damage += 0.2;
          this.showToast('Немає пʼєдесталів', '+0.2 базової шкоди', 'common', '#64748B', 'Утилізація');
        }
        break;
      }
    }

    this.floatingTexts.push({
      x: this.px,
      y: this.py - 28,
      vy: -36,
      text: this.activeItem.name,
      color: this.activeItem.color,
      life: 1.0,
      maxLife: 1.0,
      scale: 0.95,
    });
    this.emitHud();
  }

  public useConsumable(): void {
    if (this.state !== 'PLAYING' || !this.consumable) return;
    const item = this.consumable;
    this.consumable = null;
    soundEngine.playPickup(1);

    switch (item.consumableEffect) {
      case 'heal_half':
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 1);
        break;
      case 'heal_two':
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 4);
        break;
      case 'soul_two':
        this.stats.soulHp += 4;
        break;
      case 'dmg_boost_room':
        this.roomDmgMult += 0.6;
        break;
      case 'speed_boost_room':
        this.roomSpeedMult += 0.45;
        break;
      case 'drop_coins':
        this.coins += 6;
        break;
      case 'drop_keys':
        this.keys += 2;
        break;
      case 'drop_bombs':
        this.bombs += 3;
        break;
      case 'charge_active':
        if (this.activeItem) this.activeCharges = this.activeItem.maxCharges || 1;
        break;
      case 'reveal_map':
        for (const r of this.floor.rooms.values()) r.revealedOnMap = true;
        break;
      case 'nuke_room':
        soundEngine.playExplosion(true);
        this.shake(0.35, 8);
        this.spawnRing(this.floor.roomW / 2, this.floor.roomH / 2, '#991B1B', 420);
        for (const e of [...this.room.enemies]) {
          this.damageEnemy(e, this.stats.damage * 6 + 10, '#DC2626', true);
        }
        break;
      case 'reroll_room':
        this.rerollPedestals();
        break;
      case 'luck_up':
        this.stats.luck += 2;
        break;
      case 'triple_shot_room':
        this.roomTriple = true;
        break;
      case 'invuln_short':
        this.pInvuln = Math.max(this.pInvuln, 5.0);
        break;
    }

    this.showToast(item.name, item.description, item.rarity, item.color, 'Розхідник');
    this.emitHud();
  }

  private rerollPedestals(): void {
    for (const ped of this.room.pedestals) {
      if (ped.taken) continue;
      ped.item = pickWeightedItem(this.rng, 'passive', undefined, this.seenItemIds);
      this.seenItemIds.add(ped.item.id);
      this.spawnRing(ped.x, ped.y, ped.item.color, 34);
    }
  }

  // ==================== LOOP ====================
  private loop = (ts: number): void => {
    if (this.destroyed) return;
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    if (this.state === 'PLAYING') {
      if (this.hitStopTimer > 0) {
        this.hitStopTimer -= dt;
      } else {
        this.update(dt);
      }
    }

    this.render();

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08 && this.state === 'PLAYING') {
      this.hudTimer = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.runTime += dt;
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.transitionTimer > 0) this.transitionTimer = Math.max(0, this.transitionTimer - dt);
    if (this.floorBannerTimer > 0) this.floorBannerTimer = Math.max(0, this.floorBannerTimer - dt);
    if (this.pickupBannerTimer > 0) {
      this.pickupBannerTimer -= dt;
      if (this.pickupBannerTimer <= 0) this.pickupBanner = null;
    }

    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    if (this.pInvuln > 0) this.pInvuln = Math.max(0, this.pInvuln - dt);
    if (this.pCooldown > 0) this.pCooldown = Math.max(0, this.pCooldown - dt);
    if (this.phaseShiftCooldown > 0) this.phaseShiftCooldown = Math.max(0, this.phaseShiftCooldown - dt);
    if (this.hqDropTimer > 0) this.hqDropTimer = Math.max(0, this.hqDropTimer - dt);
    if (this.pRecoil > 0) this.pRecoil = Math.max(0, this.pRecoil - dt * 28);
    this.pOrbitAngle += dt * 3.2;

    // Update Orbital Laser Strikes (Synergy: Laser + Lobbing)
    for (let i = this.orbitalStrikes.length - 1; i >= 0; i--) {
      const os = this.orbitalStrikes[i];
      os.delay -= dt;
      if (os.delay <= 0) {
        this.orbitalStrikes.splice(i, 1);
        soundEngine.playExplosion(true);
        this.shake(0.26, 6.5);
        this.stampScorch(os.x, os.y, os.radius * 0.65);
        this.spawnRing(os.x, os.y, os.color, os.radius * 1.1);
        this.spawnSparks(os.x, os.y, '#FEF08A', 18);
        this.laserBeams.push({
          x1: os.x,
          y1: -80,
          x2: os.x,
          y2: os.y,
          color: os.color,
          life: 0.34,
          maxLife: 0.34,
          width: 22,
        });
        this.damageStructuresAt(os.x, os.y, os.radius * 0.88, os.damage, 'blast');
        this.pushPickupsFromBlast(os.x, os.y, os.radius * 1.35);
        for (const e of [...this.room.enemies]) {
          if (Math.hypot(e.x - os.x, e.y - os.y) <= os.radius + e.radius) {
            if (this.stats.burn) { e.burnTimer = 3.2; e.burnTick = 0.4; }
            if (this.stats.freeze) e.freezeTimer = Math.max(e.freezeTimer, 2.4);
            this.damageEnemy(e, os.damage, os.color, os.isCrit);
          }
        }
        if (this.stats.burn && this.stats.freeze) {
          this.spawnSteamCloud(os.x, os.y, os.radius * 0.95);
        } else if (this.getHero().lobbing || this.stats.burn) {
          this.spawnPlayerFireCrater(os.x, os.y, 40);
        }
      }
    }

    // Gentle tread fade
    this.trailFadeAccum += dt;
    if (this.trailFadeAccum >= 0.5) {
      this.trailFadeAccum = 0;
      this.trailCtx.save();
      this.trailCtx.globalCompositeOperation = 'destination-out';
      this.trailCtx.fillStyle = 'rgba(0,0,0,0.015)';
      this.trailCtx.fillRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
      this.trailCtx.restore();
    }

    this.updatePlayer(dt);
    this.updateDrones(dt);
    this.updateAlliedMinions(dt);
    for (let ki = this.katanaSlashes.length - 1; ki >= 0; ki--) {
      this.katanaSlashes[ki].life -= dt;
      if (this.katanaSlashes[ki].life <= 0) this.katanaSlashes.splice(ki, 1);
    }
    this.updateEnemies(dt);
    this.updateRoomTrapsAndInteractives(dt);
    this.updatePuddlesAndMortars(dt);
    this.updateBullets(dt);
    this.updateBombs(dt);
    this.updatePickupsAndPedestals(dt);
    this.updateParticles(dt);

    // Check room clear!
    if (this.combatLocked && this.room.enemies.length === 0) {
      this.onRoomCleared();
    }

    // Check trapdoor descent & special Floor 2/6/8 portals in cleared Boss room!
    if (this.room.trapdoorOpen && this.floorBannerTimer <= 0) {
      const dist = Math.hypot(this.px - this.floor.roomW / 2, this.py - this.floor.roomH / 2);
      if (dist < 30) {
        soundEngine.playSecretFound();
        if (this.room.endgamePortalOpen) {
          this.triggerVictoryEnding();
          return;
        }
        // Sector XL skips directly to the start of the next zone (floorNumber + 2)!
        const nextFloor =
          this.floor.modifier === 'xl'
            ? Math.min(FINAL_BOSS_FLOOR, this.floor.floorNumber + 2)
            : this.floor.floorNumber + 1;
        this.loadFloor(nextFloor);
        return;
      }
    }
    if (this.room.hqPortalOpen && this.floor.specialRoomId && this.floorBannerTimer <= 0) {
      const distHq = Math.hypot(this.px - (this.floor.roomW / 2 + 195), this.py - (this.floor.roomH / 2 - 115));
      if (distHq < 30) {
        soundEngine.playSecretFound();
        this.enterRoom(this.floor.specialRoomId, null);
        return;
      }
    }
    if (this.room.bossRushPortalOpen && this.floorBannerTimer <= 0) {
      const distRush = Math.hypot(this.px - (this.floor.roomW / 2 - 195), this.py - (this.floor.roomH / 2 - 115));
      if (distRush < 30) {
        this.room.bossRushPortalOpen = false;
        this.room.type = 'challenge';
        this.room.challengeWavesLeft = 2;
        this.room.cleared = false;
        this.combatLocked = true;
        this.rebuildWalls();
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          const kind = pickEnemyForRole(this.floor.floorNumber, 'special', this.rng);
          this.room.enemies.push(
            makeEnemy(this.nextId++, kind, this.floor.roomW / 2 + Math.cos(a) * 200, this.floor.roomH / 2 + Math.sin(a) * 130, this.floor.floorNumber)
          );
        }
        soundEngine.playSecretFound();
        this.showToast('ФІНАЛЬНИЙ РИВОК!', 'Витримайте 3 хвилі за легендарний трофей!', 'legendary', '#DC2626', 'Бос-раш');
        return;
      }
    }
    if (this.room.endgamePortalOpen && this.floorBannerTimer <= 0) {
      // Left portal: Полігон Безодні (Floor 9, 50-59 rooms!)
      const distAbyss = Math.hypot(this.px - (this.floor.roomW / 2 - 205), this.py - (this.floor.roomH / 2 - 95));
      if (distAbyss < 32) {
        soundEngine.playSecretFound();
        this.loadFloor(9);
        return;
      }
      // Right portal: Дзеркальний рейд (Floor 9 Mirror seed)
      const distMirror = Math.hypot(this.px - (this.floor.roomW / 2 + 205), this.py - (this.floor.roomH / 2 - 95));
      if (distMirror < 32) {
        soundEngine.playSecretFound();
        this.seedStr = `${this.seedStr}-MIR`;
        this.loadFloor(9);
        return;
      }
    }
  }

  private onRoomCleared(): void {
    // Challenge room spawns up to 3 waves before unlocking!
    if (this.room.type === 'challenge' && (this.room.challengeWavesLeft ?? 0) > 0) {
      this.room.challengeWavesLeft = (this.room.challengeWavesLeft ?? 1) - 1;
      const waveCount = 3 + Math.min(3, Math.floor(this.floor.floorNumber * 0.7));
      for (let i = 0; i < waveCount; i++) {
        const a = (i / waveCount) * Math.PI * 2 + this.runTime;
        const ex = this.floor.roomW / 2 + Math.cos(a) * 210;
        const ey = this.floor.roomH / 2 + Math.sin(a) * 135;
        const kind = pickEnemyForRole(this.floor.floorNumber, 'any', this.rng);
        this.room.enemies.push(makeEnemy(this.nextId++, kind, ex, ey, this.floor.floorNumber));
      }
      soundEngine.playSecretFound();
      this.showToast(
        'НОВА ХВИЛЯ АРЕНИ!',
        `Залишилось хвиль: ${(this.room.challengeWavesLeft ?? 0) + 1}`,
        'rare',
        '#DC2626',
        'Арена'
      );
      this.emitHud();
      return;
    }

    this.combatLocked = false;
    this.room.cleared = true;
    this.roomsCleared += 1;
    this.rebuildWalls();
    soundEngine.playDoorUnlock();

    // Авангард passive: every 5th cleared room grants +0.5 blue armor shield (+1 soulHp)
    if (this.heroId === 'vanguard' && this.roomsCleared % 5 === 0) {
      this.stats.soulHp = Math.min(16, this.stats.soulHp + 1);
      this.spawnRing(this.px, this.py, '#2563EB', 44);
      this.floatingTexts.push({
        x: this.px,
        y: this.py - 32,
        vy: -30,
        text: 'РЕМКОМПЛЕКТ +0.5 ЩИТ',
        color: '#3B82F6',
        life: 1.15,
        maxLife: 1.15,
        scale: 0.92,
      });
    }

    // Польовий Кухар (721): every 2 flawless cleared combat rooms -> +1 soul shield
    if (!this.tookDamageInRoom) {
      this.flawlessRoomsStreak += 1;
      if (this.stats.fieldCook && this.flawlessRoomsStreak % 2 === 0) {
        this.stats.soulHp = Math.min(16, this.stats.soulHp + 2);
        this.spawnRing(this.px, this.py, '#22C55E', 46);
        this.floatingTexts.push({
          x: this.px, y: this.py - 32, vy: -30, text: 'КУХАР +1 ЩИТ', color: '#22C55E', life: 1.1, maxLife: 1.1, scale: 0.92,
        });
      }
    } else {
      this.flawlessRoomsStreak = 0;
    }

    // Дрон-Медик (305): every 4 cleared combat rooms -> heal +1 HP
    if (this.stats.medicDrone && this.roomsCleared % 4 === 0) {
      if (this.getHero().onlySoulHearts) {
        this.stats.soulHp = Math.min(16, this.stats.soulHp + 1);
      } else {
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 1);
      }
      this.spawnRing(this.px, this.py, '#16A34A', 40);
    }

    // Charge active item (+1 per cleared room)
    if (this.activeItem && this.activeCharges < (this.activeItem.maxCharges || 1)) {
      this.activeCharges += 1;
    }

    if (this.room.type === 'boss') {
      soundEngine.setMusicMood('combat');
      soundEngine.playSecretFound();

      // Floor 9+ (Abyss / Mirror Endgame Boss) completes the run with ultimate victory
      if (this.floor.floorNumber >= 9) {
        this.triggerVictoryEnding();
        return;
      }

      // On XL floors with 2 Boss rooms, trapdoor opens once both or final boss room is cleared
      const otherBossUncleared =
        this.floor.secondBossRoomId &&
        this.room.id === this.floor.bossRoomId &&
        !this.floor.rooms.get(this.floor.secondBossRoomId)?.cleared;

      if (!otherBossUncleared) {
        this.room.trapdoorOpen = true;
      }

      // Floor 2: guaranteed portal to Штаб / Чорний ринок
      if (this.floor.floorNumber === 2 && this.floor.specialRoomId) {
        this.room.hqPortalOpen = true;
      }
      // Floor 6: Boss Rush portal if run time <= 20:00 (1200s)
      if (this.floor.floorNumber === 6 && this.runTime <= 20 * 60) {
        this.room.bossRushPortalOpen = true;
      }
      // Floor 8: Endgame portals (Полігон Безодні / Дзеркальний рейд / Евакуація-Перемога)
      if (this.floor.floorNumber === FINAL_BOSS_FLOOR) {
        this.room.endgamePortalOpen = true;
        this.room.trapdoorOpen = true;
      }

      // Drop a Boss reward pedestal beside trapdoor!
      const reward = pickWeightedItem(
        this.rng,
        'passive',
        this.floor.floorNumber >= 2 ? 'epic' : 'rare',
        this.seenItemIds
      );
      this.seenItemIds.add(reward.id);
      this.room.pedestals.push({
        id: this.nextId++,
        x: this.floor.roomW / 2 - 125,
        y: this.floor.roomH / 2,
        item: reward,
        cost: 0,
        heartCost: 0,
        pool: 'boss',
        taken: false,
      });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        this.room.pickups.push({
          id: this.nextId++,
          x: this.floor.roomW / 2 + Math.cos(a) * 65,
          y: this.floor.roomH / 2 + Math.sin(a) * 65,
          vx: Math.cos(a) * 40,
          vy: Math.sin(a) * 40,
          kind: i === 0 ? 'heart' : i === 1 ? 'key' : 'coin',
          bobPhase: i,
          age: 0,
        });
      }
      if (this.room.endgamePortalOpen) {
        this.showToast(
          'ЦИТАДЕЛЬ ПІДКОРЕНО!',
          'Оберіть: Евакуація (центр), Безодня (ліворуч) або Дзеркальний рейд (праворуч)!',
          'legendary',
          '#A855F7',
          'Ендгейм'
        );
      } else if (!this.tookRedDamageOnFloor) {
        const dealPool: 'devil' | 'angel' = this.skippedDevil ? 'angel' : 'devil';
        const dealItem = pickItemFromPool(this.rng, dealPool, 2, this.seenItemIds);
        this.seenItemIds.add(dealItem.id);
        this.room.pedestals.push({
          id: this.nextId++,
          x: this.floor.roomW / 2 + 125,
          y: this.floor.roomH / 2,
          item: dealItem,
          cost: 0,
          heartCost: dealPool === 'devil' ? (dealItem.heartCost || 1) : 0,
          pool: dealPool,
          taken: false,
        });
        this.showToast(
          'БОС ПОВЕРЖЕНИЙ БЕЗ УШКОДЖЕНЬ!',
          dealPool === 'angel'
            ? 'Штаб командування відкрив дар праворуч!'
            : 'Чорний ринок пропонує угоду праворуч!',
          'legendary',
          dealPool === 'angel' ? '#0284C7' : '#DC2626',
          'Бонус'
        );
      } else {
        this.showToast(
          'БОС ПОВЕРЖЕНИЙ!',
          otherBossUncleared
            ? 'Пройдіть у суміжну кімнату 2-го боса XL-сектора!'
            : `Люк на Поверх ${this.floor.floorNumber + 1} відкрито`,
          'legendary',
          '#D97706',
          'Поверх'
        );
      }
    } else if (this.room.type === 'mini_boss') {
      const reward = pickItemFromPool(this.rng, 'boss', 1, this.seenItemIds);
      this.seenItemIds.add(reward.id);
      this.room.pedestals.push({
        id: this.nextId++,
        x: this.floor.roomW / 2,
        y: this.floor.roomH / 2,
        item: reward,
        cost: 0,
        heartCost: 0,
        pool: 'boss',
        taken: false,
      });
      this.showToast('МІНІ-БОСА ЗНИЩЕНО!', 'Отримайте трофейний модуль', 'rare', '#F97316', 'Еліта');
    } else if (this.room.type === 'challenge') {
      const reward = pickItemFromPool(this.rng, 'treasure', 1, this.seenItemIds);
      this.seenItemIds.add(reward.id);
      this.room.pedestals.push({
        id: this.nextId++,
        x: this.floor.roomW / 2,
        y: this.floor.roomH / 2,
        item: reward,
        cost: 0,
        heartCost: 0,
        pool: 'treasure',
        taken: false,
      });
      this.showToast('АРЕНУ ПРОЙДЕНО!', 'Отримайте нагороду в центрі', 'epic', '#D97706', 'Нагорода');
    } else if (this.rng.chance(0.55 + this.stats.luck * 0.04)) {
      // Room clear bonus drop!
      const roll = this.rng.next();
      const kind: FloorPickup['kind'] =
        roll < 0.42
          ? 'coin'
          : roll < 0.62
            ? 'bomb'
            : roll < 0.78
              ? 'key'
              : roll < 0.9
                ? 'half_heart'
                : 'consumable';
      const item =
        kind === 'consumable'
          ? pickWeightedItem(this.rng, 'consumable', undefined, this.seenItemIds)
          : undefined;
      if (item) this.seenItemIds.add(item.id);
      this.room.pickups.push({
        id: this.nextId++,
        x: this.floor.roomW / 2,
        y: this.floor.roomH / 2,
        vx: 0,
        vy: 0,
        kind,
        item,
        bobPhase: 0,
        age: 0,
      });
    }

    this.emitHud();
  }

  private updatePlayer(dt: number): void {
    let throttle = 0;
    let turn = 0;
    let wantsFire = false;

    const kUp = this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp');
    const kDown = this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown');
    const kLeft = this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft');
    const kRight = this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight');
    const kFire = this.keysDown.has('Space') || this.keysDown.has('Enter');

    if (kUp) throttle += 1;
    if (kDown) throttle -= 1;
    if (kLeft) turn -= 1;
    if (kRight) turn += 1;
    if (kFire || this.mouseFire || this.mouseDown) {
      wantsFire = true;
      this.mouseFire = false;
    }

    const spec = getTankClass(this.tankClass);
    const inBlackout = this.floor.curse === 'blackout';
    const effectiveTraverse = Math.max(
      0.35,
      this.stats.turretTraverse * (inBlackout && this.stats.nightOps ? 1.4 : 1)
    );
    // For fixed-gun / TD tanks without rotating turret, turretTraverse boosts hull turn speed!
    const turnSpeed = spec.hasRotatingTurret
      ? spec.hullTurnSpeed
      : spec.hullTurnSpeed * effectiveTraverse;

    // Movement input: either Auto-Turn (hull turns directly to WASD/stick vector) or classic tank steering
    const kx = (kRight ? 1 : 0) - (kLeft ? 1 : 0);
    const ky = (kDown ? 1 : 0) - (kUp ? 1 : 0);

    if (this.touch.active && this.touch.magnitude > 0.16) {
      const targetAng = Math.atan2(this.touch.moveY, this.touch.moveX);
      if (this.autoHullTurn) {
        this.pAngle = turnTowardAngle(this.pAngle, targetAng, turnSpeed * 2.15 * dt);
        throttle = Math.min(1, (this.touch.magnitude - 0.1) / 0.7);
      } else {
        let diff = targetAng - this.pAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const rev = Math.abs(diff) > Math.PI * 0.68;
        if (rev) {
          diff = targetAng - (this.pAngle + Math.PI);
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
        }
        turn = Math.max(-1, Math.min(1, diff * 2.8));
        throttle = (rev ? -1 : 1) * Math.min(1, (this.touch.magnitude - 0.1) / 0.7) * Math.max(0.28, Math.cos(diff));
        this.pAngle = turnTowardAngle(this.pAngle, this.pAngle + turn * turnSpeed * dt, Math.abs(turn) * turnSpeed * dt);
      }
    } else if (this.autoHullTurn && (kx !== 0 || ky !== 0)) {
      const targetAng = Math.atan2(ky, kx);
      this.pAngle = turnTowardAngle(this.pAngle, targetAng, turnSpeed * 2.15 * dt);
      throttle = 1;
    } else {
      this.pAngle = turnTowardAngle(this.pAngle, this.pAngle + turn * turnSpeed * dt, Math.abs(turn) * turnSpeed * dt);
    }
    if (this.touch.firePressed) wantsFire = true;

    // Independent turret aiming with realistic TURRET ROTATION DELAY (turretTraverse)!
    if (this.bombCooldown > 0) this.bombCooldown = Math.max(0, this.bombCooldown - dt);
    this.prevTurretAngle = this.turretAngle;
    if (!spec.hasRotatingTurret) {
      // Fixed-gun tank (e.g. Винищувач ПТ-САУ): cannon locked straight forward!
      this.turretAngle = this.pAngle;
      if (this.touch.turretActive && (this.touch.turretMagnitude ?? 0) > 0.25) wantsFire = true;
    } else {
      const turretSpeed = spec.turretTurnSpeed * effectiveTraverse;
      if (this.touch.turretActive && (this.touch.turretMagnitude ?? 0) > 0.14) {
        const targetTurret = Math.atan2(this.touch.turretY ?? 0, this.touch.turretX ?? 1);
        this.turretAngle = turnTowardAngle(this.turretAngle, targetTurret, turretSpeed * dt);
        if ((this.touch.turretMagnitude ?? 0) > 0.3) wantsFire = true;
      } else if (this.mouseAimActive) {
        const rect = this.canvas.getBoundingClientRect();
        const wx = (this.mouseClientX - rect.left - this.offsetX) / this.scale;
        const wy = (this.mouseClientY - rect.top - this.offsetY) / this.scale;
        if (Math.hypot(wx - this.px, wy - this.py) > 6) {
          this.turretAngle = turnTowardAngle(this.turretAngle, Math.atan2(wy - this.py, wx - this.px), turretSpeed * dt);
        }
      } else if (!this.hasManualTurret) {
        this.turretAngle = turnTowardAngle(this.turretAngle, this.pAngle, turretSpeed * dt);
      }
    }

    // Turret angular velocity checks for Динамічна Інерція (683) & Башта-Вентилятор (686)
    const turretDelta = Math.abs(normalizeAngle(this.turretAngle - this.prevTurretAngle));
    const turretAngVel = dt > 1e-4 ? turretDelta / dt : 0;
    if (this.flickReadyTimer > 0) this.flickReadyTimer = Math.max(0, this.flickReadyTimer - dt);
    if (this.stats.flickBonus && turretAngVel > 4.2) {
      this.flickReadyTimer = 0.65;
    }
    if (this.stats.fanTurret && turretAngVel > 3.6) {
      for (const b of this.bullets) {
        if (b.fromPlayer) continue;
        const bd = Math.hypot(b.x - this.px, b.y - this.py);
        if (bd < 92 && bd > 2) {
          const pushAng = Math.atan2(b.y - this.py, b.x - this.px);
          b.vx += Math.cos(pushAng) * 420 * dt;
          b.vy += Math.sin(pushAng) * 420 * dt;
        }
      }
    }

    // Decay glowing casings, flashes, diesel & debris timers
    for (let i = this.glowingCasingsList.length - 1; i >= 0; i--) {
      this.glowingCasingsList[i].life -= dt;
      if (this.glowingCasingsList[i].life <= 0) this.glowingCasingsList.splice(i, 1);
    }
    for (let i = this.dynamicFlashes.length - 1; i >= 0; i--) {
      this.dynamicFlashes[i].life -= dt;
      if (this.dynamicFlashes[i].life <= 0) this.dynamicFlashes.splice(i, 1);
    }
    if (this.dieselBuffTimer > 0) this.dieselBuffTimer = Math.max(0, this.dieselBuffTimer - dt);
    if (this.debrisBuffTimer > 0) {
      this.debrisBuffTimer = Math.max(0, this.debrisBuffTimer - dt);
      if (this.debrisBuffTimer === 0) this.debrisBuffStacks = 0;
    }

    // Unknown HP Curse: visual/audio hull cues (<2 hearts = smoke, <=0.5 heart = sparks + warning)
    const totalHpUnits = this.stats.hp + this.stats.soulHp;
    if (this.floor.curse === 'unknown_hp' && totalHpUnits > 0 && totalHpUnits < 4) {
      this.unknownHpCueTimer -= dt;
      if (this.unknownHpCueTimer <= 0) {
        const critical = totalHpUnits <= 1;
        this.unknownHpCueTimer = critical ? 0.24 : 0.48;
        this.spawnSparks(this.px, this.py, critical ? '#EF4444' : '#94A3B8', critical ? 4 : 2);
        if (critical && Math.random() < 0.35) {
          this.spawnRing(this.px, this.py, '#EF4444', 28);
        }
      }
    }

    // Passive companion & aura ticks (Радіоактивне ядро 214, Циркулярний орбітал 306, Двовісна Башта 682, Лазерний дрон 307, Пилосос уламків 644)
    if (this.stats.radAura && this.room.enemies.length > 0) {
      this.radAuraTimer -= dt;
      if (this.radAuraTimer <= 0) {
        this.radAuraTimer = 0.45;
        for (const e of [...this.room.enemies]) {
          if (Math.hypot(e.x - this.px, e.y - this.py) < 115) {
            this.damageEnemy(e, Math.max(0.45, this.stats.damage * 0.28), '#84CC16', false);
          }
        }
      }
    }
    if (this.stats.sawOrbital) {
      this.sawOrbitalAngle += dt * 4.4;
      const sx = this.px + Math.cos(this.sawOrbitalAngle) * 44;
      const sy = this.py + Math.sin(this.sawOrbitalAngle) * 44;
      for (const e of [...this.room.enemies]) {
        if (Math.hypot(e.x - sx, e.y - sy) < e.radius + 14 && Math.random() < dt * 6) {
          this.damageEnemy(e, Math.max(0.6, this.stats.damage * 0.45), '#DC2626', false);
        }
      }
    }
    if (this.stats.rearTurret && this.room.enemies.length > 0) {
      this.rearTurretCooldown -= dt;
      if (this.rearTurretCooldown <= 0) {
        const backAng = this.pAngle + Math.PI;
        const backTarget = this.room.enemies.find((e) => {
          const ang = Math.atan2(e.y - this.py, e.x - this.px);
          return Math.abs(normalizeAngle(ang - backAng)) < 1.15 && Math.hypot(e.x - this.px, e.y - this.py) < 340;
        });
        if (backTarget) {
          this.rearTurretCooldown = 0.65;
          this.spawnPlayerBullet(Math.atan2(backTarget.y - this.py, backTarget.x - this.px), this.stats.damage * 0.6, 0, 0, 0.8);
        }
      }
    }
    if (this.stats.laserDrone && this.room.enemies.length > 0) {
      this.laserDroneCooldown -= dt;
      if (this.laserDroneCooldown <= 0) {
        const nearest = this.room.enemies[0];
        this.laserDroneCooldown = 1.15;
        const dx = this.px + Math.cos(this.runTime * 2.2) * 34;
        const dy = this.py + Math.sin(this.runTime * 2.2) * 34;
        this.laserBeams.push({ x1: dx, y1: dy, x2: nearest.x, y2: nearest.y, color: '#10B981', life: 0.16, maxLife: 0.16, width: 3 });
        this.damageEnemy(nearest, Math.max(0.7, this.stats.damage * 0.65), '#10B981', false);
      }
    }
    if (this.stats.debrisVacuum && this.room.debris.length > 0) {
      for (let di = this.room.debris.length - 1; di >= 0; di--) {
        const d = this.room.debris[di];
        const dist = Math.hypot(this.px - d.x, this.py - d.y);
        if (dist < 140) {
          d.x += ((this.px - d.x) / Math.max(1, dist)) * 220 * dt;
          d.y += ((this.py - d.y) / Math.max(1, dist)) * 220 * dt;
          if (dist < this.pRadius + 8) {
            this.room.debris.splice(di, 1);
            this.debrisBuffStacks = Math.min(8, this.debrisBuffStacks + 1);
            this.debrisBuffTimer = 5.0;
          }
        }
      }
    }

    // Anti-Gravity release launch!
    if (this.prevWantsFire && !wantsFire && this.stats.antiGravity) {
      let launched = false;
      for (const b of this.bullets) {
        if (b.fromPlayer && b.antiGravityHeld) {
          b.antiGravityHeld = false;
          b.vx = b.savedVx ?? Math.cos(this.turretAngle) * this.stats.bulletSpeed * 1.18;
          b.vy = b.savedVy ?? Math.sin(this.turretAngle) * this.stats.bulletSpeed * 1.18;
          b.age = 0;
          launched = true;
        }
      }
      if (launched) soundEngine.playFire(false);
    }
    this.prevWantsFire = wantsFire;

    // Дизельний Турбонаддув (722): stand still 2s -> next movement gives dash + 50% dmg for 3s!
    if (this.stats.dieselTurbo) {
      if (Math.abs(throttle) < 0.08 && this.dashTimer <= 0) {
        this.stillTimer = Math.min(2.2, this.stillTimer + dt);
      } else if (this.stillTimer >= 2.0) {
        this.stillTimer = 0;
        this.dieselBuffTimer = 3.0;
        this.dashTimer = 0.16;
        this.dashDx = Math.cos(this.pAngle) * 440;
        this.dashDy = Math.sin(this.pAngle) * 440;
        this.spawnRing(this.px, this.py, '#EA580C', 46);
      } else {
        this.stillTimer = 0;
      }
    }

    let vx = 0;
    let vy = 0;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      vx = this.dashDx;
      vy = this.dashDy;
    } else {
      const reverseFactor = this.stats.equalReverse ? 1.0 : 0.72;
      const spd = this.stats.moveSpeed * this.roomSpeedMult * (throttle < 0 ? reverseFactor : 1);
      vx = Math.cos(this.pAngle) * throttle * spd;
      vy = Math.sin(this.pAngle) * throttle * spd;
    }

    const prevX = this.px;
    const prevY = this.py;

    // Resolve against walls (flying tanks glide OVER ravines, but tall pillars STILL block them!)
    let nx = this.px + vx * dt;
    let ny = this.py + vy * dt;

    // Check interactive KEY_WALL unlock on contact!
    for (let ti = this.room.tiles.length - 1; ti >= 0; ti--) {
      const tile = this.room.tiles[ti];
      if (tile.kind !== 'key_wall') continue;
      const nearX = Math.max(tile.x, Math.min(nx, tile.x + tile.w));
      const nearY = Math.max(tile.y, Math.min(ny, tile.y + tile.h));
      const d = Math.hypot(nx - nearX, ny - nearY);
      if (d < this.pRadius + 2.5) {
        if (this.keys > 0) {
          this.keys -= 1;
          this.room.tiles.splice(ti, 1);
          this.rebuildWalls();
          soundEngine.playDoorUnlock();
          this.spawnRing(tile.x + tile.w / 2, tile.y + tile.h / 2, '#0284C7', 38);
          this.spawnSparks(tile.x + tile.w / 2, tile.y + tile.h / 2, '#F59E0B', 14);
          this.floatingTexts.push({
            x: tile.x + tile.w / 2, y: tile.y, vy: -30,
            text: '-1 КЛЮЧ', color: '#0284C7', life: 0.9, maxLife: 0.9, scale: 0.95,
          });
          this.emitHud();
        }
      }
    }

    // Бульдозер passive OR Броня-Бульдозер (643): rams through brick walls, crates & barrels with hull!
    const hero = this.getHero();
    if ((hero.ramWallBreaker || this.stats.bulldozerRam) && (Math.hypot(vx, vy) > 45 || this.dashTimer > 0)) {
      const frontX = nx + Math.cos(this.pAngle) * (this.pRadius + 5);
      const frontY = ny + Math.sin(this.pAngle) * (this.pRadius + 5);
      if (this.damageStructuresAt(frontX, frontY, this.pRadius * 0.9, 5.5, 'bullet')) {
        this.shake(0.08, 2.2);
      }
    }

    // Мінний Штовхач (723): tank hull pushes placed bombs/mines across the room!
    if (this.stats.minePusher && this.placedBombs.length > 0) {
      for (const pb of this.placedBombs) {
        const bd = Math.hypot(pb.x - nx, pb.y - ny);
        if (bd < this.pRadius + pb.radius + 6 && bd > 0.1) {
          const pushAng = Math.atan2(pb.y - ny, pb.x - nx);
          pb.x = Math.max(this.floor.wallT + 14, Math.min(this.floor.roomW - this.floor.wallT - 14, pb.x + Math.cos(pushAng) * 260 * dt));
          pb.y = Math.max(this.floor.wallT + 14, Math.min(this.floor.roomH - this.floor.wallT - 14, pb.y + Math.sin(pushAng) * 260 * dt));
        }
      }
    }

    const resolveWalls = this.stats.flying ? this.cachedFlyingWalls : this.cachedGroundWalls;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < resolveWalls.length; i++) {
        const w = resolveWalls[i];
        const nearX = Math.max(w.x, Math.min(nx, w.x + w.w));
        const nearY = Math.max(w.y, Math.min(ny, w.y + w.h));
        const dx = nx - nearX;
        const dy = ny - nearY;
        const dSq = dx * dx + dy * dy;
        if (dSq < this.pRadius * this.pRadius) {
          if (dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            nx += (dx / d) * (this.pRadius - d);
            ny += (dy / d) * (this.pRadius - d);
          } else {
            nx += 1;
          }
        }
      }
    }

    this.px = nx;
    this.py = ny;

    const moved = Math.hypot(this.px - prevX, this.py - prevY);
    if (moved > 0.2) {
      this.pTreadAccum += moved;
      if (this.pTreadAccum >= 5.5) {
        this.pTreadAccum = 0;
        this.stampTread(this.px, this.py, this.pAngle, this.overdriveTimer > 0);
      }
    }

    // Check passing through an OPEN doorway to next room!
    if (!this.combatLocked && this.transitionTimer <= 0) {
      const { roomW, roomH, doorW, wallT } = this.floor;
      const inHorizDoor = Math.abs(this.px - roomW / 2) < doorW * 0.45;
      const inVertDoor = Math.abs(this.py - roomH / 2) < doorW * 0.45;

      if (inHorizDoor && this.py < wallT + this.pRadius + 4 && this.room.doors.N) {
        this.tryEnterDoor('N', this.room.doors.N);
      } else if (inHorizDoor && this.py > roomH - wallT - this.pRadius - 4 && this.room.doors.S) {
        this.tryEnterDoor('S', this.room.doors.S);
      } else if (inVertDoor && this.px < wallT + this.pRadius + 4 && this.room.doors.W) {
        this.tryEnterDoor('W', this.room.doors.W);
      } else if (inVertDoor && this.px > roomW - wallT - this.pRadius - 4 && this.room.doors.E) {
        this.tryEnterDoor('E', this.room.doors.E);
      }
    }

    // Overheat stall timer (Перевантажений Конденсатор)
    if (this.overheatStallTimer > 0) {
      this.overheatStallTimer = Math.max(0, this.overheatStallTimer - dt);
    }

    // Firing (with Brimstone charge, Overcharged Capacitor, Steel Katana, Nervous Spread)
    const canAct = this.overheatStallTimer <= 0;
    if (canAct && this.stats.brimstoneLaser && !this.stats.steelKatana) {
      const chargeNeed = 1.2;
      if (wantsFire && this.pCooldown <= 0) {
        this.brimstoneCharge = Math.min(chargeNeed, this.brimstoneCharge + dt);
        if (this.brimstoneCharge >= chargeNeed) {
          this.fireBrimstoneLaser(this.turretAngle, 1);
          this.brimstoneCharge = 0;
          const effRate = this.stats.fireRate * (this.overdriveTimer > 0 ? 1.85 : 1);
          this.pCooldown = 1 / Math.max(0.35, effRate);
          this.pRecoil = 11;
        }
      } else if (!wantsFire && this.brimstoneCharge >= chargeNeed * 0.72 && this.pCooldown <= 0) {
        this.fireBrimstoneLaser(this.turretAngle, this.brimstoneCharge / chargeNeed);
        this.brimstoneCharge = 0;
        const effRate = this.stats.fireRate * (this.overdriveTimer > 0 ? 1.85 : 1);
        this.pCooldown = 1 / Math.max(0.35, effRate);
        this.pRecoil = 9;
      } else if (!wantsFire) {
        this.brimstoneCharge = Math.max(0, this.brimstoneCharge - dt * 2.5);
      }
    } else if (canAct && this.stats.overchargedCapacitor && !this.stats.steelKatana) {
      if (wantsFire) {
        this.capacitorCharge += dt;
        if (this.capacitorCharge > 3.0) {
          // Overheat! Self-damage 0.5 heart (1 HP unit) + 0.5s stall
          this.capacitorCharge = 0;
          this.overheatStallTimer = 0.5;
          this.spawnSparks(this.px, this.py, '#EF4444', 18);
          this.spawnRing(this.px, this.py, '#EF4444', 44);
          this.floatingTexts.push({
            x: this.px, y: this.py - 32, vy: -32,
            text: 'ПЕРЕГРІВ! -0.5❤', color: '#EF4444', life: 1.0, maxLife: 1.0, scale: 0.95,
          });
          if (!this.godMode) {
            if (this.stats.soulHp > 0) this.stats.soulHp = Math.max(0, this.stats.soulHp - 1);
            else this.stats.hp = Math.max(1, this.stats.hp - 1);
            this.emitHud();
          }
          soundEngine.playExplosion(false);
        }
      } else if (this.capacitorCharge > 0.05 && this.pCooldown <= 0) {
        const chargeRatio = Math.min(1, this.capacitorCharge / 2.0);
        const mult = 1 + chargeRatio * 1.8; // up to x2.8 dmg & size!
        this.capacitorCharge = 0;
        const effRate = this.stats.fireRate * (this.overdriveTimer > 0 ? 1.85 : 1);
        this.pCooldown = 1 / Math.max(0.5, effRate);
        this.pRecoil = 7 + chargeRatio * 5;
        this.firePlayerVolley(spec, mult, 1 + chargeRatio * 1.5);
      } else if (!wantsFire) {
        this.capacitorCharge = 0;
      }
    } else if (canAct && wantsFire && this.pCooldown <= 0) {
      const effRate = this.stats.fireRate * (this.overdriveTimer > 0 ? 1.85 : 1);
      this.pCooldown = 1 / Math.max(0.45, effRate);
      this.pRecoil = spec.id === 'destroyer' ? 10 : 7;
      if (this.stats.steelKatana) {
        this.performKatanaSlash(this.turretAngle);
      } else {
        this.firePlayerVolley(spec, 1, 1);
      }
    }
  }

  private firePlayerVolley(spec: ReturnType<typeof getTankClass>, dmgMult = 1, sizeScale = 1): void {
    const jitter = () => (this.stats.nervousSpread ? (Math.random() - 0.5) * 0.64 : 0);
    const extra = this.stats.extraShots + (this.roomTriple ? 2 : 0);
    const dmgOverride = dmgMult !== 1 ? this.stats.damage * dmgMult : undefined;
    if (spec.dualBarrel) {
      const pxPerp = -Math.sin(this.turretAngle) * 6;
      const pyPerp = Math.cos(this.turretAngle) * 6;
      this.spawnPlayerBullet(this.turretAngle + jitter(), dmgOverride, pxPerp, pyPerp, sizeScale);
      this.spawnPlayerBullet(this.turretAngle + jitter(), dmgOverride, -pxPerp, -pyPerp, sizeScale);
      for (let i = 0; i < extra; i++) {
        this.spawnPlayerBullet(this.turretAngle + ((i % 2 === 0 ? 1 : -1) * (0.14 + Math.floor(i / 2) * 0.1)) + jitter(), dmgOverride, 0, 0, sizeScale);
      }
    } else {
      const total = 1 + extra;
      const spread = this.stats.nervousSpread ? 0.24 : 0.14;
      for (let i = 0; i < total; i++) {
        const off = (i - (total - 1) / 2) * spread + jitter();
        this.spawnPlayerBullet(this.turretAngle + off, dmgOverride, 0, 0, sizeScale);
      }
    }
    if (this.stats.multiDirectional) {
      for (const q of [Math.PI / 2, Math.PI, -Math.PI / 2]) {
        this.spawnPlayerBullet(this.turretAngle + q + jitter(), dmgOverride, 0, 0, sizeScale);
      }
    }
    soundEngine.playFire(this.stats.giantShot || this.stats.colossusShot || dmgMult > 1.8);
  }

  private fireBrimstoneLaser(angle: number, chargeFrac: number): void {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const startX = this.px + dx * 24;
    const startY = this.py + dy * 24;
    const outerHit = raycastWalls(startX, startY, dx * 1200, dy * 1200, this.cachedOuterWalls, 3);
    const ex = outerHit ? outerHit.x : startX + dx * 1100;
    const ey = outerHit ? outerHit.y : startY + dy * 1100;
    const dmg = this.stats.damage * 2.55 * chargeFrac * this.roomDmgMult * (this.overdriveTimer > 0 ? 1.5 : 1);

    this.laserBeams.push({
      x1: startX, y1: startY, x2: ex, y2: ey,
      color: '#DC2626', life: 0.42, maxLife: 0.42, width: 16,
    });

    // Brimstone smashes destructible bricks & crates along the entire ray!
    const dist = Math.hypot(ex - startX, ey - startY);
    const steps = Math.max(4, Math.ceil(dist / 26));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const px = startX + (ex - startX) * t;
      const py = startY + (ey - startY) * t;
      this.damageStructuresAt(px, py, 22, dmg * 2, 'blast');
    }
    this.damageStructuresAlongRay(startX, startY, ex, ey, dmg * 2);

    // Pierces all enemies along the thick beam
    for (const en of [...this.room.enemies]) {
      const dSq = pointToSegmentDistSq(en.x, en.y, startX, startY, ex, ey);
      const er = en.radius + 15;
      if (dSq <= er * er) {
        if (this.stats.burn) { en.burnTimer = 3.5; en.burnTick = 0.45; }
        if (this.stats.freeze) en.freezeTimer = Math.max(en.freezeTimer, 2.2);
        this.damageEnemy(en, dmg, '#DC2626', true);
      }
    }
    this.shakeTime = Math.max(this.shakeTime, 0.22);
    this.shakeIntensity = Math.max(this.shakeIntensity, 6);
    soundEngine.playExplosion(false);
  }

  private performKatanaSlash(angle: number): void {
    const slashRadius = 96;
    const halfArc = 1.72; // ~200° wide katana arc
    const dmg = this.stats.damage * this.roomDmgMult * (this.overdriveTimer > 0 ? 1.5 : 1);
    const isCrit = Math.random() < this.stats.critChance + this.stats.luck * 0.015;
    const finalDmg = dmg * (isCrit ? 1.85 : 1);

    this.katanaSlashes.push({
      x: this.px, y: this.py, angle, radius: slashRadius, life: 0.19, maxLife: 0.19,
    });
    soundEngine.playFire(false);

    // Slice & destroy enemy bullets inside the katana arc!
    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const b = this.bullets[bi];
      if (b.fromPlayer) continue;
      const d = Math.hypot(b.x - this.px, b.y - this.py);
      if (d <= slashRadius + b.radius) {
        const ang = Math.atan2(b.y - this.py, b.x - this.px);
        if (Math.abs(normalizeAngle(ang - angle)) <= halfArc) {
          this.spawnSparks(b.x, b.y, '#E2E8F0', 5);
          this.bullets.splice(bi, 1);
        }
      }
    }

    // Slice enemies inside melee arc
    for (const en of [...this.room.enemies]) {
      const d = Math.hypot(en.x - this.px, en.y - this.py);
      if (d <= slashRadius + en.radius) {
        const ang = Math.atan2(en.y - this.py, en.x - this.px);
        if (Math.abs(normalizeAngle(ang - angle)) <= halfArc) {
          if (this.stats.burn) { en.burnTimer = 3.0; en.burnTick = 0.45; }
          if (this.stats.freeze) en.freezeTimer = Math.max(en.freezeTimer, 2.0);
          this.damageEnemy(en, finalDmg, '#E2E8F0', isCrit);
          this.spawnSparks(en.x, en.y, '#FFFFFF', 7);
        }
      }
    }

    // Damage crates & structures right in front of the blade
    const fx = this.px + Math.cos(angle) * 52;
    const fy = this.py + Math.sin(angle) * 52;
    this.damageStructuresAt(fx, fy, 42, finalDmg, 'pierce');
  }

  private tryEnterDoor(dir: DoorDir, targetId: string): void {
    const target = this.floor.rooms.get(targetId);
    if (!target) return;
    if (this.room.secretWallDir === dir && !this.room.secretRevealed) return;

    // Locked treasure room OR locked Blockpost (Блокпост за ключ) check!
    if (target.lockedTreasure || target.lockedBlockpost) {
      const isBlockpost = Boolean(target.lockedBlockpost);
      if (this.keys > 0 || this.stats.freeDoorsOnZeroKeys) {
        const usedFree = this.keys === 0 && this.stats.freeDoorsOnZeroKeys;
        if (!usedFree) this.keys -= 1;
        target.lockedTreasure = false;
        target.lockedBlockpost = false;
        soundEngine.playDoorUnlock();
        this.showToast(
          isBlockpost ? 'Блокпост відімкнено' : 'Скарбницю відімкнено',
          usedFree ? 'Броньовані двері (0 ключів)' : '-1 ключ',
          'rare',
          '#0284C7',
          'Двері'
        );
      } else {
        // Nudge back politely
        const push = 16;
        if (dir === 'N') this.py += push;
        if (dir === 'S') this.py -= push;
        if (dir === 'W') this.px += push;
        if (dir === 'E') this.px -= push;
        this.floatingTexts.push({
          x: this.px,
          y: this.py - 28,
          vy: -26,
          text: isBlockpost ? 'БЛОКПОСТ: ПОТРІБЕН КЛЮЧ' : 'ПОТРІБЕН КЛЮЧ',
          color: '#0284C7',
          life: 0.95,
          maxLife: 0.95,
          scale: 0.88,
        });
        return;
      }
    }

    // Curse of Confusion (Плутанина): 10% chance when entering an unvisited room to teleport to a random safe room!
    // Anti-softlock: NEVER into locked treasure/blockpost, already visited/cleared room, or unrevealed secret rooms.
    if (
      this.floor.curse === 'confusion' &&
      !this.stats.antiConfusion &&
      !target.visited &&
      Math.random() < 0.1
    ) {
      const candidates = Array.from(this.floor.rooms.values()).filter(
        (r) =>
          r.id !== this.room.id &&
          r.id !== targetId &&
          !r.visited &&
          !r.cleared &&
          !r.lockedTreasure &&
          !r.lockedBlockpost &&
          r.type !== 'secret' &&
          r.type !== 'super_secret' &&
          r.type !== 'ultra_secret'
      );
      if (candidates.length > 0) {
        const warped = candidates[Math.floor(Math.random() * candidates.length)];
        soundEngine.playSecretFound();
        this.showToast(
          'ПЛУТАНИНА!',
          'Сигнал збито — телепортація в інший сектор поверху!',
          'epic',
          '#F59E0B',
          'Прокляття'
        );
        this.enterRoom(warped.id, null);
        return;
      }
    }

    const opp: Record<DoorDir, DoorDir> = { N: 'S', S: 'N', E: 'W', W: 'E' };
    this.enterRoom(targetId, opp[dir]);
  }

  private spawnPlayerBullet(
    angle: number,
    damageOverride?: number,
    offX = 0,
    offY = 0,
    sizeScale = 1
  ): void {
    // GDD optimization: hard projectile cap of 400 active bullets
    if (this.bullets.length >= this.MAX_BULLETS) {
      const idx = this.bullets.findIndex((b) => !b.orbital);
      if (idx !== -1) this.bullets.splice(idx, 1);
      else return;
    }

    const hero = this.getHero();
    this.playerShotCounter += 1;
    const isCorrosiveShot = hero.corrosiveEvery3 && this.playerShotCounter % 3 === 0;
    const isMegaTenthShot =
      this.playerShotCounter % 10 === 0 &&
      (this.stats.giantShot || this.stats.explosive || this.collectedItems.length >= 4);

    const nightCritBonus = this.floor.curse === 'blackout' && this.stats.nightOps ? 0.15 : 0;
    const isCrit = isMegaTenthShot || Math.random() < this.stats.critChance + nightCritBonus + this.stats.luck * 0.015;
    const flickMult = this.flickReadyTimer > 0 ? 1.3 : 1;
    const dieselMult = this.dieselBuffTimer > 0 ? 1.5 : 1;
    const debrisMult = this.debrisBuffTimer > 0 ? 1 + this.debrisBuffStacks * 0.07 : 1;
    const baseDmg =
      (damageOverride ?? this.stats.damage) *
      this.roomDmgMult *
      (this.overdriveTimer > 0 ? 1.5 : 1) *
      (isMegaTenthShot ? 1.65 : 1) *
      flickMult *
      dieselMult *
      debrisMult;
    const dmg = baseDmg * (isCrit ? 1.85 : 1);

    // Аварійний Маяк (603): eject a glowing casing on the floor for 10s!
    if (this.stats.glowingCasings) {
      const sideAng = angle + Math.PI * 0.55;
      this.glowingCasingsList.push({
        x: this.px + Math.cos(sideAng) * 14,
        y: this.py + Math.sin(sideAng) * 14,
        life: 10.0,
        maxLife: 10.0,
      });
      if (this.glowingCasingsList.length > 26) this.glowingCasingsList.shift();
    }
    this.dynamicFlashes.push({ x: this.px + Math.cos(angle) * 20, y: this.py + Math.sin(angle) * 20, radius: 75, life: 0.12, maxLife: 0.12 });

    // SYNERGY 1: Орбітальний удар (Laser + Lobbing) -> delayed vertical sky beam at target zone!
    if (this.stats.laserBeam && this.stats.lobbingSplash && !this.stats.orbitalBullets) {
      const dist = this.computeLobDistance();
      const tx = Math.max(this.floor.wallT + 20, Math.min(this.floor.roomW - this.floor.wallT - 20, this.px + Math.cos(angle) * dist));
      const ty = Math.max(this.floor.wallT + 20, Math.min(this.floor.roomH - this.floor.wallT - 20, this.py + Math.sin(angle) * dist));
      this.orbitalStrikes.push({
        x: tx,
        y: ty,
        delay: 0.42,
        maxDelay: 0.42,
        damage: dmg * 1.35,
        radius: Math.round((this.stats.explosive ? 78 : 62) * hero.blastRadiusMult),
        color: isCrit ? '#F59E0B' : '#06B6D4',
        isCrit,
      });
      return;
    }

    // SYNERGY 2 & 3: Laser Beam (with Homing adaptive bend + Ricochet prism reflections + universal structure damage)
    if (this.stats.laserBeam && !this.stats.orbitalBullets) {
      const startX = this.px + offX + Math.cos(angle) * 26;
      const startY = this.py + offY + Math.sin(angle) * 26;
      let cx = startX;
      let cy = startY;
      let dx = Math.cos(angle);
      let dy = Math.sin(angle);
      const hitIds = new Set<number>();
      const beamWalls = this.stats.spectral ? this.cachedOuterWalls : this.cachedWalls;
      const maxBounces = this.stats.ricochet > 0 ? Math.min(6, this.stats.ricochet + 1) : 1;
      const beamColor = isCorrosiveShot
        ? '#22C55E'
        : this.stats.homing
          ? '#EC4899'
          : isCrit
            ? '#F59E0B'
            : '#10B981';

      for (let b = 0; b <= maxBounces; b++) {
        // Adaptive Homing Laser bends toward nearest unhit enemy within cone
        if (this.stats.homing) {
          let bestEnemy: EnemyState | null = null;
          let bestScore = Infinity;
          for (const en of this.room.enemies) {
            if (hitIds.has(en.id)) continue;
            const d = Math.hypot(en.x - cx, en.y - cy);
            if (d > 420 || d < 8) continue;
            const toAng = Math.atan2(en.y - cy, en.x - cx);
            const diff = Math.abs(normalizeAngle(toAng - Math.atan2(dy, dx)));
            if (diff < 0.72 && d * (0.45 + diff) < bestScore) {
              bestScore = d * (0.45 + diff);
              bestEnemy = en;
            }
          }
          if (bestEnemy) {
            const toAng = Math.atan2(bestEnemy.y - cy, bestEnemy.x - cx);
            const curAng = Math.atan2(dy, dx);
            const bent = curAng + normalizeAngle(toAng - curAng) * 0.65;
            dx = Math.cos(bent);
            dy = Math.sin(bent);
          }
        }

        const hit = raycastWalls(cx, cy, dx * 980, dy * 980, beamWalls, 2.5);
        const ex = hit ? hit.x : cx + dx * 980;
        const ey = hit ? hit.y : cy + dy * 980;
        this.laserBeams.push({
          x1: cx,
          y1: cy,
          x2: ex,
          y2: ey,
          color: beamColor,
          life: 0.24,
          maxLife: 0.24,
          width: this.stats.ricochet > 0 ? 7 : 6,
        });

        // Universal structure damage along laser ray (crates, barrels)
        this.damageStructuresAlongRay(cx, cy, ex, ey, dmg);

        for (const en of [...this.room.enemies]) {
          if (hitIds.has(en.id)) continue;
          const dSq = pointToSegmentDistSq(en.x, en.y, cx, cy, ex, ey);
          const er = en.radius + 7;
          if (dSq <= er * er) {
            hitIds.add(en.id);
            if (isCorrosiveShot) en.corrosionTimer = 4.5;
            if (this.stats.freeze) en.freezeTimer = Math.max(en.freezeTimer, 2.2);
            if (this.stats.burn) { en.burnTimer = 3.0; en.burnTick = 0.45; }
            if (this.stats.burn && this.stats.freeze) {
              this.spawnSteamCloud(en.x, en.y, 68);
            }
            if (this.stats.explosive) this.bulletBlast(en.x, en.y, dmg * 0.65);
            this.damageEnemy(en, dmg, beamColor, isCrit);
          }
        }
        if (!hit) break;
        this.damageStructuresAt(hit.x - hit.nx * 4, hit.y - hit.ny * 4, 15, dmg, this.stats.explosive ? 'blast' : 'pierce');
        if (this.stats.explosive) {
          this.bulletBlast(hit.x + hit.nx * 2, hit.y + hit.ny * 2, dmg * 0.55);
        }
        const dot = dx * hit.nx + dy * hit.ny;
        dx -= 2 * dot * hit.nx;
        dy -= 2 * dot * hit.ny;
        cx = hit.x + hit.nx * 1.2;
        cy = hit.y + hit.ny * 1.2;
      }
      return;
    }

    const baseR = this.stats.bulletSize + (this.stats.giantShot ? 3.5 : 0) + (isMegaTenthShot ? 4.5 : 0);
    const r = Math.min(26, baseR * (this.stats.colossusShot ? 2.15 : 1) * sizeScale);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const reach = 26 + r;
    const ox = this.px + offX;
    const oy = this.py + offY;
    let sx = ox + cosA * reach;
    let sy = oy + sinA * reach;
    const baseSpeed = this.stats.bulletSpeed * (this.stats.floatingBumping ? 0.55 : 1);
    let vx = cosA * baseSpeed;
    let vy = sinA * baseSpeed;
    let bounces = 0;

    // FIX wall-shooting bug: NEVER spawn bullet inside or past a wall (spectral/lobbing ignore interior walls)!
    const spawnWalls = this.stats.spectral || this.stats.lobbingSplash ? this.cachedOuterWalls : this.cachedWalls;
    const wallHit = raycastWalls(ox, oy, cosA * reach, sinA * reach, spawnWalls, r);
    const isPellet = this.stats.extraShots >= 2;
    const isCluster = (this.stats.explosive || this.stats.homingRocket) && isPellet;
    const color = isCorrosiveShot
      ? '#22C55E'
      : this.stats.spectral
        ? '#0891B2'
        : this.stats.continuum
          ? '#7C3AED'
          : this.stats.lobbingSplash
            ? '#EA580C'
            : isCrit
              ? '#D97706'
              : this.stats.freeze
                ? '#0284C7'
                : this.stats.burn
                  ? '#EA580C'
                  : this.stats.chainLightning
                    ? '#7C3AED'
                    : '#2563EB';

    // Point-blank hit check: if an enemy is right against the turret barrel before `reach`, hit it directly!
    if (!this.stats.lobbingSplash && !this.stats.orbitalBullets) {
      const checkDist = wallHit ? Math.hypot(wallHit.x - ox, wallHit.y - oy) : reach;
      const exCheck = ox + cosA * checkDist;
      const eyCheck = oy + sinA * checkDist;
      let hitPointBlank = false;
      for (const e of [...this.room.enemies]) {
        const hr = e.radius + r + 1;
        if (pointToSegmentDistSq(e.x, e.y, ox, oy, exCheck, eyCheck) <= hr * hr) {
          if (e.kind === 'shield_guard') {
            const angFromGuard = Math.atan2(oy - e.y, ox - e.x);
            if (Math.abs(normalizeAngle(angFromGuard - e.angle)) < 1.05) {
              this.spawnSparks(e.x + Math.cos(angFromGuard) * e.radius, e.y + Math.sin(angFromGuard) * e.radius, '#94A3B8', 5);
              soundEngine.playRicochet(1);
              hitPointBlank = true;
              break;
            }
          }
          if (isCorrosiveShot) e.corrosionTimer = 4.5;
          if (this.stats.freeze) e.freezeTimer = Math.max(e.freezeTimer, 2.2);
          if (this.stats.burn) { e.burnTimer = 3.2; e.burnTick = 0.5; }
          if (this.stats.burn && this.stats.freeze) this.spawnSteamCloud(e.x, e.y, 68);
          if (this.stats.explosive) this.bulletBlast(e.x, e.y, dmg * 0.72);
          this.damageEnemy(e, dmg, color, isCrit);
          // Small knockback so point-blank enemies step back cleanly
          if (!e.isBoss && e.kind !== 'turret' && e.kind !== 'summoner_hive') {
            e.x += cosA * 6;
            e.y += sinA * 6;
          }
          if (!this.stats.pierce) {
            hitPointBlank = true;
            break;
          }
        }
      }
      if (hitPointBlank) return;
    }

    if (wallHit && !this.stats.continuum && !this.stats.orbitalBullets) {
      this.damageStructuresAt(
        wallHit.x - wallHit.nx * 4,
        wallHit.y - wallHit.ny * 4,
        Math.max(14, r * 2.4),
        dmg,
        this.stats.explosive ? 'blast' : this.stats.pierce ? 'pierce' : 'bullet'
      );
      if (this.stats.ricochet <= 0) {
        this.spawnSparks(wallHit.x, wallHit.y, color, 5);
        if (this.stats.explosive || this.stats.lobbingSplash) {
          this.bulletBlast(wallHit.x + wallHit.nx * 2, wallHit.y + wallHit.ny * 2, dmg * 0.65);
        }
        return;
      }
      sx = wallHit.x + wallHit.nx * 0.9;
      sy = wallHit.y + wallHit.ny * 0.9;
      const dot = vx * wallHit.nx + vy * wallHit.ny;
      if (dot < 0) {
        vx -= 2 * dot * wallHit.nx;
        vy -= 2 * dot * wallHit.ny;
        bounces = 1;
        this.spawnSparks(wallHit.x, wallHit.y, color, 4);
        soundEngine.playRicochet(1);
      }
    }

    const antiGrav = this.stats.antiGravity && !this.stats.orbitalBullets;
    let finalVx = vx;
    let finalVy = vy;
    let lobDur: number | undefined;
    if (this.stats.lobbingSplash) {
      const targetDist = this.computeLobDistance();
      lobDur = Math.max(0.32, Math.min(1.12, targetDist / Math.max(190, baseSpeed)));
      const lobSpd = targetDist / lobDur;
      finalVx = cosA * lobSpd;
      finalVy = sinA * lobSpd;
    }

    this.bullets.push({
      id: this.nextId++,
      fromPlayer: true,
      x: sx,
      y: sy,
      vx: antiGrav ? 0 : finalVx,
      vy: antiGrav ? 0 : finalVy,
      radius: r,
      damage: dmg,
      bounces,
      maxBounces: this.stats.ricochet,
      age: 0,
      maxAge: lobDur ?? (this.stats.orbitalBullets ? 4.2 : this.stats.range),
      color,
      isCrit,
      pierce: this.stats.pierce || this.stats.boomerang || this.stats.remoteControl,
      hitIds: new Set(),
      homing: this.stats.homing && !this.stats.disableDroneAutoAim,
      explosive: this.stats.explosive || this.stats.lobbingSplash || isMegaTenthShot,
      freeze: this.stats.freeze,
      burn: this.stats.burn,
      chainLightning: this.stats.chainLightning,
      splitShot: this.stats.splitShot,
      giant: this.stats.giantShot || this.stats.colossusShot,
      colossus: this.stats.colossusShot,
      spectral: this.stats.spectral,
      continuum: this.stats.continuum,
      shielding: this.stats.shieldingBullets,
      deflecting: this.stats.deflectingBullets,
      sticky: this.stats.stickyBullets,
      merging: this.stats.mergingBullets,
      enemyRicochet: this.stats.enemyRicochet,
      bouncingFloor: this.stats.bouncingFloor,
      bouncePhase: 0,
      boomerang: this.stats.boomerang,
      boomOriginSpeed: baseSpeed,
      boomDirX: cosA,
      boomDirY: sinA,
      boomReversed: false,
      orbital: this.stats.orbitalBullets,
      orbitAngle: angle,
      orbitRadius: 56 + (this.bullets.filter((b) => b.orbital).length % 6) * 8,
      beamRail: this.stats.beamAlignment,
      railOriginX: this.px,
      railOriginY: this.py,
      railDirX: Math.cos(this.turretAngle),
      railDirY: Math.sin(this.turretAngle),
      remoteControl: this.stats.remoteControl,
      inFlightSteering: this.stats.inFlightSteering,
      antiGravityHeld: antiGrav,
      savedVx: vx,
      savedVy: vy,
      wavePath: this.stats.wavePath,
      wavePhase: Math.random() * Math.PI * 2,
      waveAmp: 120,
      dynamicScaling: this.stats.dynamicScaling,
      baseRadius: r,
      baseDamage: dmg,
      floatingBumping: this.stats.floatingBumping,
      auraChain: this.stats.auraChain,
      lobbing: this.stats.lobbingSplash,
      lobDuration: lobDur,
      corrosive: isCorrosiveShot,
      pellet: isPellet,
      homingRocket: this.stats.homingRocket,
      clusterSubmunition: isCluster,
      trail: [{ x: sx, y: sy }],
    });

    // Preview-matched muzzle VFX
    if (!antiGrav && !this.stats.orbitalBullets) {
      const mx = ox + cosA * 22;
      const my = oy + sinA * 22;
      if (this.stats.burn && !this.stats.lobbingSplash) {
        for (let k = 0; k < 2; k++) {
          const sp = angle + (Math.random() - 0.5) * 0.24;
          const spd = 95 + Math.random() * 65;
          this.particles.push({
            x: mx,
            y: my,
            vx: Math.cos(sp) * spd,
            vy: Math.sin(sp) * spd,
            size: 9 + Math.random() * 5,
            color: '#F97316',
            life: 0.24 + Math.random() * 0.1,
            maxLife: 0.34,
            angle: 0,
            vAngle: 0,
            drag: 0.92,
            shape: 'flame',
          });
        }
      } else {
        this.particles.push({
          x: mx,
          y: my,
          vx: cosA * 22,
          vy: sinA * 22,
          size: this.stats.lobbingSplash ? 14 : 11,
          color: '#FEF9C3',
          life: 0.09,
          maxLife: 0.09,
          angle: 0,
          vAngle: 0,
          drag: 0.85,
          shape: 'flash',
        });
      }
    }
  }

  private spawnEnemyBullet(
    e: EnemyState,
    angle: number,
    speed = 265,
    radius = 5.5,
    bounces = 0, // enemies start with NO ricochet by default!
    color?: string
  ): void {
    if (this.bullets.length >= this.MAX_BULLETS) return;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const reach = e.radius + radius + 5;
    let sx = e.x + cosA * reach;
    let sy = e.y + sinA * reach;
    let vx = cosA * speed;
    let vy = sinA * speed;
    let curBounces = 0;

    // Prevent enemy bullets from shooting through walls when close
    const wallHit = raycastWalls(e.x, e.y, cosA * reach, sinA * reach, this.cachedWalls, radius);
    if (wallHit) {
      if (bounces <= 0) {
        this.spawnSparks(wallHit.x, wallHit.y, color || e.color, 3);
        return;
      }
      sx = wallHit.x + wallHit.nx * 0.8;
      sy = wallHit.y + wallHit.ny * 0.8;
      const dot = vx * wallHit.nx + vy * wallHit.ny;
      if (dot < 0) {
        vx -= 2 * dot * wallHit.nx;
        vy -= 2 * dot * wallHit.ny;
        curBounces = 1;
      }
    }

    this.bullets.push({
      id: this.nextId++,
      fromPlayer: false,
      x: sx,
      y: sy,
      vx,
      vy,
      radius,
      damage: 1,
      bounces: curBounces,
      maxBounces: bounces,
      age: 0,
      maxAge: 3.4,
      color: color || e.color,
      isCrit: false,
      pierce: false,
      hitIds: new Set(),
      homing: false,
      explosive: false,
      freeze: false,
      burn: false,
      chainLightning: false,
      splitShot: false,
      giant: false,
      trail: [{ x: sx, y: sy }],
    });
  }

  private canEntityFitAt(x: number, y: number, radius: number, walls: WallRect[]): boolean {
    const rSq = radius * radius;
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const nearX = Math.max(w.x, Math.min(x, w.x + w.w));
      const nearY = Math.max(w.y, Math.min(y, w.y + w.h));
      const dx = x - nearX;
      const dy = y - nearY;
      if (dx * dx + dy * dy < rSq) return false;
    }
    return true;
  }

  /** Block F: Width-aware navigation respecting live Teardown voxel geometry & hull width + margin */
  private steerEnemyAroundObstacles(e: EnemyState, walls: WallRect[], dt: number): void {
    const spd = Math.hypot(e.vx, e.vy);
    if (spd < 6 || e.kind === 'turret' || e.kind === 'summoner_hive') return;

    const wantAng = Math.atan2(e.vy, e.vx);
    const probeDist = e.radius + 14;
    const fitRad = e.radius + 3.5; // hull width + clearance margin
    const frontClear =
      this.canEntityFitAt(e.x + Math.cos(wantAng) * probeDist, e.y + Math.sin(wantAng) * probeDist, fitRad, walls) &&
      this.canEntityFitAt(e.x + Math.cos(wantAng) * (probeDist * 0.55), e.y + Math.sin(wantAng) * (probeDist * 0.55), fitRad, walls);

    if (frontClear) {
      e.stuckTimer = Math.max(0, (e.stuckTimer ?? 0) - dt * 1.5);
      return;
    }

    // Try steering around obstacle / narrow voxel gap that hull cannot fit through
    const prefDir = e.navSteerDir || (e.id % 2 === 0 ? 1 : -1);
    const offsets = [
      prefDir * 0.65,
      -prefDir * 0.65,
      prefDir * 1.2,
      -prefDir * 1.2,
      prefDir * 1.75,
      -prefDir * 1.75,
    ];
    for (const off of offsets) {
      const candAng = wantAng + off;
      if (
        this.canEntityFitAt(
          e.x + Math.cos(candAng) * probeDist,
          e.y + Math.sin(candAng) * probeDist,
          fitRad,
          walls
        )
      ) {
        e.navSteerDir = off >= 0 ? 1 : -1;
        e.vx = Math.cos(candAng) * spd;
        e.vy = Math.sin(candAng) * spd;
        return;
      }
    }

    // Tightly blocked — accumulate stuck timer; ranged bots shoot destructible wall to widen breach!
    e.stuckTimer = (e.stuckTimer ?? 0) + dt;
    if (e.stuckTimer > 0.75 && e.cooldown <= 0 && !e.flying && e.kind !== 'saw_drone' && e.kind !== 'blade_beetle' && e.kind !== 'kamikaze_bot') {
      e.stuckTimer = 0.25;
      e.cooldown = 0.9;
      e.recoil = 4;
      this.spawnEnemyBullet(e, wantAng, 260, 5.2, 0, e.color);
    }
  }

  private updateEnemies(dt: number): void {
    // Scale enemy movement speed by floor — Floor 1 enemies MUST be slower than the slowest tank class!
    const floorNum = this.floor.floorNumber;
    const floorSpeedMult =
      floorNum === 1 ? 0.62 : floorNum === 2 ? 0.75 : floorNum === 3 ? 0.85 : floorNum === 4 ? 0.92 : floorNum <= 6 ? 1.0 : 1.08;
    const slowestTankSpeed = Math.round(158 * (getTankClass('juggernaut').moveSpeed / 210)); // 125 px/s
    const floor1Cap = slowestTankSpeed - 22; // 103 px/s max on Floor 1
    const hero = this.getHero();

    const roomMazeFor = (flying: boolean) => ({
      cols: 1,
      rows: 1,
      cellSize: 100,
      wallThickness: this.floor.wallT,
      width: this.floor.roomW,
      height: this.floor.roomH,
      vertical: [] as boolean[][],
      horizontal: [] as boolean[][],
      walls: flying ? this.cachedFlyingWalls : this.cachedGroundWalls,
    });

    for (let i = this.room.enemies.length - 1; i >= 0; i--) {
      const e = this.room.enemies[i];
      e.spawnAnim = Math.min(1, e.spawnAnim + dt * 3.5);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      if (e.recoil > 0) e.recoil = Math.max(0, e.recoil - dt * 24);
      if ((e.corrosionTimer ?? 0) > 0) e.corrosionTimer = Math.max(0, (e.corrosionTimer ?? 0) - dt);
      if ((e.blindTimer ?? 0) > 0) e.blindTimer = Math.max(0, (e.blindTimer ?? 0) - dt);

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick -= dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.55;
          this.damageEnemy(e, 0.75, '#EA580C', false);
          if (!this.room.enemies.includes(e)) continue;
        }
      }

      const frozen = e.freezeTimer > 0;
      if (frozen) e.freezeTimer -= dt;
      const blinded = (e.blindTimer ?? 0) > 0;
      const slow = (frozen ? 0.25 : 1) * (blinded ? 0.72 : 1);
      const edx = this.px - e.x;
      const edy = this.py - e.y;
      const distToP = Math.hypot(edx, edy);
      const angToP = Math.atan2(edy, edx) + (blinded ? Math.sin(this.runTime * 7 + e.id) * 0.42 : 0);

      if (e.isBoss) {
        this.updateBossAI(e, dt * slow, angToP, distToP);
      } else {
        this.updateNormalEnemyAI(e, dt * slow, angToP, distToP);
      }

      // Apply floor speed tuning and strict Floor 1 speed cap below Juggernaut!
      if (!e.isBoss) {
        e.vx *= floorSpeedMult;
        e.vy *= floorSpeedMult;
        if (floorNum === 1) {
          const spd = Math.hypot(e.vx, e.vy);
          const cap = e.charging ? slowestTankSpeed - 12 : floor1Cap;
          if (spd > cap && spd > 0.001) {
            e.vx = (e.vx / spd) * cap;
            e.vy = (e.vy / spd) * cap;
          }
        }
      }

      // Block F: Width-aware navigation respecting live Teardown voxel geometry
      const navWalls = e.flying ? this.cachedFlyingWalls : this.cachedGroundWalls;
      this.steerEnemyAroundObstacles(e, navWalls, dt);

      // Apply movement with wall collision (flying enemies glide over ravines, pillars still block!)
      const prevX = e.x;
      const prevY = e.y;
      const res = resolveCircleWalls(e.x + e.vx * dt * slow, e.y + e.vy * dt * slow, e.radius, roomMazeFor(e.flying));
      e.x = res.x;
      e.y = res.y;

      // Track stuck progression
      const moved = Math.hypot(e.x - prevX, e.y - prevY);
      if (Math.hypot(e.vx, e.vy) > 20 && moved < 0.35) {
        e.stuckTimer = (e.stuckTimer ?? 0) + dt;
        if (e.stuckTimer > 1.2) {
          e.navSteerDir = -(e.navSteerDir || 1);
          e.stuckTimer = 0.2;
        }
      }

      if (moved > 0.2 && !e.flying && e.kind !== 'turret' && e.kind !== 'summoner_hive') {
        e.treadAccum += moved;
        if (e.treadAccum >= 7) {
          e.treadAccum = 0;
          this.stampTread(e.x, e.y, e.angle, false);
        }
      }

      // Contact damage (with Бульдозер Таран passive: shoves enemies without taking damage!)
      const curDist = Math.hypot(this.px - e.x, this.py - e.y);
      if (curDist < e.radius + this.pRadius + 2) {
        if (e.kind === 'kamikaze_bot') {
          this.damageEnemy(e, 999, '#DC2626', false);
          continue;
        }
        if (hero.ramWallBreaker && !e.isBoss) {
          const pushAng = Math.atan2(e.y - this.py, e.x - this.px);
          const pushed = resolveCircleWalls(
            e.x + Math.cos(pushAng) * 42,
            e.y + Math.sin(pushAng) * 42,
            e.radius,
            roomMazeFor(e.flying)
          );
          e.x = pushed.x;
          e.y = pushed.y;
          this.spawnSparks((e.x + this.px) / 2, (e.y + this.py) / 2, '#F59E0B', 10);
          this.shake(0.12, 3.8);
          this.damageEnemy(e, this.stats.damage * 1.2, '#F59E0B', false);
          continue;
        }
        this.damagePlayer(this.floor.floorNumber >= 7 ? 2 : 1);
      }
    }

    // --- ENEMY-vs-ENEMY solid separation so swarms don't stack into one hitbox ---
    const enemies = this.room.enemies;
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      const aFixed = a.kind === 'turret' || a.kind === 'summoner_hive' || a.isBoss;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        const bFixed = b.kind === 'turret' || b.kind === 'summoner_hive' || b.isBoss;
        if (aFixed && bFixed) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius + 1;
        if (dist < minDist) {
          const nx = dist > 0.001 ? dx / dist : Math.cos(i * 1.7 + j);
          const ny = dist > 0.001 ? dy / dist : Math.sin(i * 1.7 + j);
          const overlap = minDist - dist;
          if (!aFixed && !bFixed) {
            a.x -= nx * overlap * 0.5;
            a.y -= ny * overlap * 0.5;
            b.x += nx * overlap * 0.5;
            b.y += ny * overlap * 0.5;
          } else if (aFixed) {
            b.x += nx * overlap;
            b.y += ny * overlap;
          } else {
            a.x -= nx * overlap;
            a.y -= ny * overlap;
          }
        }
      }
    }

    // --- PLAYER-vs-ENEMY solid separation so enemies can NEVER crawl inside the player ---
    const playerMaze = roomMazeFor(this.stats.flying);
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const eFixed = e.kind === 'turret' || e.kind === 'summoner_hive' || e.isBoss;
      const dx = e.x - this.px;
      const dy = e.y - this.py;
      const dist = Math.hypot(dx, dy);
      const minDist = e.radius + this.pRadius + 2;
      if (dist < minDist) {
        const nx = dist > 0.001 ? dx / dist : Math.cos(this.turretAngle);
        const ny = dist > 0.001 ? dy / dist : Math.sin(this.turretAngle);
        const overlap = minDist - dist;
        if (eFixed) {
          this.px -= nx * overlap;
          this.py -= ny * overlap;
        } else {
          // Push enemy mostly back so the player holds ground and can shoot clearly!
          e.x += nx * overlap * 0.78;
          e.y += ny * overlap * 0.78;
          this.px -= nx * overlap * 0.22;
          this.py -= ny * overlap * 0.22;
          const re = resolveCircleWalls(e.x, e.y, e.radius, roomMazeFor(e.flying));
          e.x = re.x;
          e.y = re.y;
        }
        const rp = resolveCircleWalls(this.px, this.py, this.pRadius, playerMaze);
        this.px = rp.x;
        this.py = rp.y;
      }
    }
  }

  private spawnSteamCloud(x: number, y: number, radius: number): void {
    if (this.room.puddles.length >= 26) this.room.puddles.shift();
    this.room.puddles.push({
      id: this.nextId++,
      x,
      y,
      radius,
      kind: 'steam',
      life: 4.0,
      maxLife: 4.0,
      fromPlayer: true,
      tickTimer: 0.1,
    });
    this.spawnRing(x, y, '#E2E8F0', radius * 0.9);
  }

  private spawnPlayerFireCrater(x: number, y: number, radius: number): void {
    if (this.room.puddles.length >= 26) this.room.puddles.shift();
    this.room.puddles.push({
      id: this.nextId++,
      x,
      y,
      radius,
      kind: 'fire',
      life: 3.8,
      maxLife: 3.8,
      fromPlayer: true,
      tickTimer: 0.15,
    });
  }

  /** Block C: Explosions & blasts scatter nearby pickups realistically */
  private pushPickupsFromBlast(x: number, y: number, radius: number): void {
    const reach = radius * 1.45;
    for (const p of this.room.pickups) {
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < reach) {
        const ang = d > 1 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
        const strength = (1 - d / reach) * 420 + 110;
        p.vx += Math.cos(ang) * strength;
        p.vy += Math.sin(ang) * strength;
      }
    }
  }

  private activateFloorButton(inter: RoomInteractive): void {
    if (inter.activated) return;
    inter.activated = true;
    soundEngine.playSecretFound();
    let disabledCount = 0;
    for (const trap of this.room.traps) {
      if (!trap.disabled) {
        trap.disabled = true;
        disabledCount++;
        this.spawnRing(trap.x, trap.y, '#22C55E', 36);
      }
    }
    this.spawnRing(inter.x, inter.y, '#22C55E', 46);
    if (disabledCount > 0) {
      this.floatingTexts.push({
        x: inter.x,
        y: inter.y - 18,
        vy: -36,
        text: 'ПАСТКИ ВИМКНЕНО!',
        color: '#22C55E',
        life: 1.0,
        maxLife: 1.0,
        scale: 1.0,
      });
    } else {
      this.floatingTexts.push({
        x: inter.x,
        y: inter.y - 18,
        vy: -36,
        text: '+2 МОНЕТИ!',
        color: '#FACC15',
        life: 0.9,
        maxLife: 0.9,
        scale: 1.0,
      });
      for (let i = 0; i < 2; i++) {
        this.room.pickups.push({
          id: this.nextId++,
          x: inter.x + (i === 0 ? -12 : 12),
          y: inter.y,
          vx: (i === 0 ? -1 : 1) * 35,
          vy: -20,
          kind: 'coin',
          bobPhase: i,
          age: 0,
        });
      }
    }
  }

  private updateRoomTrapsAndInteractives(dt: number): void {
    // Tick functional voxel cooldowns (e.g., Tesla wall recharge)
    for (const tile of this.room.tiles) {
      if (tile.voxel && tile.voxel.effectCooldown && tile.voxel.effectCooldown > 0) {
        tile.voxel.effectCooldown = Math.max(0, tile.voxel.effectCooldown - dt);
      }
    }

    const playerFlying = Boolean(this.stats.flying);
    const groundMaze = {
      cols: 1,
      rows: 1,
      cellSize: TILE_SIZE,
      wallThickness: this.floor.wallT,
      width: this.floor.roomW,
      height: this.floor.roomH,
      vertical: [] as boolean[][],
      horizontal: [] as boolean[][],
      walls: this.cachedGroundWalls,
    };

    // 1. Update Interactive Props
    for (const inter of this.room.interactives) {
      if (inter.cooldown && inter.cooldown > 0) {
        inter.cooldown = Math.max(0, inter.cooldown - dt);
      }

      if (inter.kind === 'floor_button' && !inter.activated) {
        if (Math.hypot(this.px - inter.x, this.py - inter.y) <= this.pRadius + 18) {
          this.activateFloorButton(inter);
        }
      } else if (inter.kind === 'conveyor') {
        const pushSpd = 148 * dt;
        const dx = (inter.dirX ?? 0) * pushSpd;
        const dy = (inter.dirY ?? 0) * pushSpd;
        if (
          !playerFlying &&
          Math.abs(this.px - inter.x) <= inter.w * 0.56 &&
          Math.abs(this.py - inter.y) <= inter.h * 0.56
        ) {
          const res = resolveCircleWalls(this.px + dx, this.py + dy, this.pRadius, groundMaze);
          this.px = res.x;
          this.py = res.y;
        }
        for (const e of this.room.enemies) {
          if (e.flying) continue;
          if (Math.abs(e.x - inter.x) <= inter.w * 0.56 && Math.abs(e.y - inter.y) <= inter.h * 0.56) {
            const res = resolveCircleWalls(e.x + dx, e.y + dy, e.radius, groundMaze);
            e.x = res.x;
            e.y = res.y;
          }
        }
      } else if (inter.kind === 'teleporter' && inter.pairId && (inter.cooldown ?? 0) <= 0) {
        if (Math.hypot(this.px - inter.x, this.py - inter.y) <= this.pRadius + 16) {
          const partner = this.room.interactives.find(
            (o) => o.kind === 'teleporter' && o.pairId === inter.pairId && o.id !== inter.id
          );
          if (partner) {
            this.spawnRing(inter.x, inter.y, '#A855F7', 42);
            this.px = partner.x;
            this.py = partner.y;
            inter.cooldown = 1.6;
            partner.cooldown = 1.6;
            this.spawnRing(partner.x, partner.y, '#C084FC', 46);
            this.spawnSparks(partner.x, partner.y, '#E879F9', 10);
            this.floatingTexts.push({
              x: partner.x,
              y: partner.y - 22,
              vy: -30,
              text: 'ТЕЛЕПОРТ!',
              color: '#C084FC',
              life: 0.65,
              maxLife: 0.65,
              scale: 0.9,
            });
          }
        }
      } else if (inter.kind === 'boost_pad' && (inter.cooldown ?? 0) <= 0) {
        if (Math.hypot(this.px - inter.x, this.py - inter.y) <= this.pRadius + 18) {
          inter.cooldown = 5.0;
          this.overdriveTimer = Math.max(this.overdriveTimer, 3.2);
          this.spawnRing(inter.x, inter.y, '#10B981', 48);
          this.spawnSparks(this.px, this.py, '#34D399', 10);
          this.floatingTexts.push({
            x: inter.x,
            y: inter.y - 20,
            vy: -34,
            text: 'ПРИСКОРЕННЯ!',
            color: '#10B981',
            life: 0.85,
            maxLife: 0.85,
            scale: 0.95,
          });
        }
      } else if (inter.kind === 'shield_pad' && !inter.activated) {
        if (Math.hypot(this.px - inter.x, this.py - inter.y) <= this.pRadius + 18) {
          inter.activated = true;
          this.pInvuln = Math.max(this.pInvuln, 2.4);
          this.stats.soulHp = Math.min(16, this.stats.soulHp + 1);
          this.spawnRing(inter.x, inter.y, '#38BDF8', 54);
          this.floatingTexts.push({
            x: inter.x,
            y: inter.y - 20,
            vy: -34,
            text: '+БРОНЯ!',
            color: '#38BDF8',
            life: 0.9,
            maxLife: 0.9,
            scale: 1.0,
          });
        }
      }
    }

    // 2. Update Floor & Arena Traps
    for (const trap of this.room.traps) {
      if (trap.disabled) continue;
      if (trap.damageCooldown && trap.damageCooldown > 0) {
        trap.damageCooldown = Math.max(0, trap.damageCooldown - dt);
      }
      if (trap.extinguishTimer && trap.extinguishTimer > 0) {
        trap.extinguishTimer = Math.max(0, trap.extinguishTimer - dt);
        continue;
      }
      trap.phase = (trap.phase + dt) % Math.max(0.5, trap.period);

      if (trap.kind === 'saw_rail') {
        const t = 0.5 - 0.5 * Math.cos((trap.phase / trap.period) * Math.PI * 2);
        const sx = trap.x + ((trap.x2 ?? trap.x) - trap.x) * t;
        const sy = trap.y + ((trap.y2 ?? trap.y) - trap.y) * t;
        if (!playerFlying && Math.hypot(this.px - sx, this.py - sy) <= trap.radius + this.pRadius - 3) {
          this.damagePlayer(1);
        }
        if ((trap.damageCooldown ?? 0) <= 0) {
          for (const e of [...this.room.enemies]) {
            if (!e.flying && Math.hypot(e.x - sx, e.y - sy) <= trap.radius + e.radius) {
              this.damageEnemy(e, 2.5, '#F59E0B', false);
              trap.damageCooldown = 0.4;
            }
          }
        }
        continue;
      }

      const activeStart = trap.period - trap.activeWindow;
      const isActive = trap.phase >= activeStart;
      if (!isActive) continue;

      if (trap.kind === 'spike_pad') {
        if (!playerFlying && Math.hypot(this.px - trap.x, this.py - trap.y) <= trap.radius + this.pRadius - 6) {
          this.damagePlayer(1);
        }
        if ((trap.damageCooldown ?? 0) <= 0) {
          for (const e of [...this.room.enemies]) {
            if (!e.flying && Math.hypot(e.x - trap.x, e.y - trap.y) <= trap.radius + e.radius - 4) {
              this.damageEnemy(e, 2.0, '#94A3B8', false);
              trap.damageCooldown = 0.5;
            }
          }
        }
      } else if (trap.kind === 'flame_vent') {
        if (Math.hypot(this.px - trap.x, this.py - trap.y) <= trap.radius + this.pRadius - 5) {
          this.damagePlayer(1);
        }
        if ((trap.damageCooldown ?? 0) <= 0) {
          for (const e of [...this.room.enemies]) {
            if (Math.hypot(e.x - trap.x, e.y - trap.y) <= trap.radius + e.radius) {
              e.burnTimer = Math.max(e.burnTimer, 2.2);
              this.damageEnemy(e, 1.8, '#F97316', false);
              trap.damageCooldown = 0.45;
            }
          }
        }
      } else if (trap.kind === 'laser_beam') {
        const x2 = trap.x2 ?? trap.x;
        const y2 = trap.y2 ?? trap.y;
        const pDistSq = pointToSegmentDistSq(this.px, this.py, trap.x, trap.y, x2, y2);
        if (pDistSq <= (this.pRadius + 6) * (this.pRadius + 6)) {
          this.damagePlayer(1);
        }
        if ((trap.damageCooldown ?? 0) <= 0) {
          for (const e of [...this.room.enemies]) {
            const eDistSq = pointToSegmentDistSq(e.x, e.y, trap.x, trap.y, x2, y2);
            if (eDistSq <= (e.radius + 6) * (e.radius + 6)) {
              this.damageEnemy(e, 2.4, '#EF4444', false);
              trap.damageCooldown = 0.42;
            }
          }
        }
      } else if (trap.kind === 'tesla_pylon') {
        if (Math.hypot(this.px - trap.x, this.py - trap.y) <= trap.radius + this.pRadius - 4) {
          this.damagePlayer(1);
        }
        if ((trap.damageCooldown ?? 0) <= 0) {
          for (const e of [...this.room.enemies]) {
            if (Math.hypot(e.x - trap.x, e.y - trap.y) <= trap.radius + e.radius) {
              this.damageEnemy(e, 2.2, '#22D3EE', false);
              trap.damageCooldown = 0.45;
            }
          }
        }
      }
    }
  }

  private updatePuddlesAndMortars(dt: number): void {
    // Hazard puddles (enemy acid/fire + player fire craters & Thermal Shock steam clouds!)
    for (let i = this.room.puddles.length - 1; i >= 0; i--) {
      const p = this.room.puddles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.room.puddles.splice(i, 1);
        continue;
      }
      if (p.fromPlayer) {
        p.tickTimer = (p.tickTimer ?? 0) - dt;
        if (p.tickTimer <= 0) {
          p.tickTimer = 0.45;
          for (const e of [...this.room.enemies]) {
            if (Math.hypot(e.x - p.x, e.y - p.y) < p.radius + e.radius) {
              if (p.kind === 'steam') {
                e.blindTimer = Math.max(e.blindTimer ?? 0, 1.6);
                e.freezeTimer = Math.max(e.freezeTimer, 0.65);
                this.damageEnemy(e, Math.max(0.7, this.stats.damage * 0.42), '#94A3B8', false);
              } else {
                e.burnTimer = Math.max(e.burnTimer, 2.0);
                e.burnTick = Math.min(e.burnTick || 0.4, 0.4);
                this.damageEnemy(e, Math.max(0.65, this.stats.damage * 0.36), '#EA580C', false);
              }
            }
          }
        }
      } else {
        // Enemy puddles hurt grounded player (flying tanks hover safely!)
        if (!this.stats.flying && Math.hypot(this.px - p.x, this.py - p.y) < p.radius + this.pRadius * 0.5) {
          this.damagePlayer(this.floor.floorNumber >= 7 ? 2 : 1);
        }
      }
    }

    // Telegraphed mortar artillery strikes
    for (let i = this.room.mortars.length - 1; i >= 0; i--) {
      const m = this.room.mortars[i];
      m.timer -= dt;
      if (m.timer <= 0) {
        this.room.mortars.splice(i, 1);
        this.explodeBomb(m.x, m.y, m.radius, false);
      }
    }
  }

  private updateNormalEnemyAI(e: EnemyState, dt: number, angToP: number, distToP: number): void {
    e.cooldown -= dt;
    e.phase += dt * 7;
    // ALL enemies smoothly turn with realistic angular speed (turret/hull delay!)
    const turnRate =
      e.kind === 'shield_guard' ? 1.55
        : e.kind === 'turret' || e.kind === 'summoner_hive' ? 2.1
          : e.kind === 'sniper' || e.kind === 'rail_spider' ? 2.4
            : e.flying ? 4.2
              : 2.9;
    if (e.kind !== 'saw_drone') {
      e.angle = turnTowardAngle(e.angle, angToP, turnRate * dt);
    }

    switch (e.kind) {
      // === SMALL FLYING ENEMIES (малі летуни — просто летять над оврагами!) ===
      case 'wasp_drone': {
        const weave = Math.sin(e.phase * 1.4) * 0.45;
        e.vx = Math.cos(angToP + weave) * 148;
        e.vy = Math.sin(angToP + weave) * 148;
        break;
      }
      case 'spark_fly': {
        const jitter = Math.sin(e.phase * 2.2) * 0.65;
        e.vx = Math.cos(angToP + jitter) * 165;
        e.vy = Math.sin(angToP + jitter) * 165;
        break;
      }
      case 'dart_gnat': {
        e.vx = Math.cos(e.angle) * 182;
        e.vy = Math.sin(e.angle) * 182;
        break;
      }
      case 'ember_moth': {
        const orbit = distToP < 120 ? 1.1 : 0.35;
        e.vx = Math.cos(angToP + Math.sin(e.phase * 0.8) * orbit) * 136;
        e.vy = Math.sin(angToP + Math.sin(e.phase * 0.8) * orbit) * 136;
        break;
      }
      case 'void_mote': {
        e.vx = Math.cos(e.angle + Math.sin(e.phase) * 0.5) * 152;
        e.vy = Math.sin(e.angle + Math.sin(e.phase) * 0.5) * 152;
        break;
      }
      case 'flame_bug': {
        e.vx = Math.cos(e.angle) * 86 * (distToP > 170 ? 1 : -0.4);
        e.vy = Math.sin(e.angle) * 86 * (distToP > 170 ? 1 : -0.4);
        if (e.cooldown <= 0 && distToP < 480) {
          e.cooldown = 1.45;
          e.recoil = 4;
          this.spawnEnemyBullet(e, e.angle - 0.1, 270, 5, 0, '#EA580C');
          this.spawnEnemyBullet(e, e.angle + 0.1, 270, 5, 0, '#F97316');
        }
        break;
      }
      case 'frost_orb': {
        const moveAng = angToP + Math.sin(this.runTime * 1.5 + e.id) * 0.8;
        e.vx = Math.cos(moveAng) * 78;
        e.vy = Math.sin(moveAng) * 78;
        if (e.cooldown <= 0 && distToP < 500) {
          e.cooldown = 2.0;
          this.spawnEnemyBullet(e, e.angle, 225, 5.5, 0, '#0EA5E9');
          this.spawnEnemyBullet(e, e.angle + 0.25, 225, 5.5, 0, '#38BDF8');
          this.spawnEnemyBullet(e, e.angle - 0.25, 225, 5.5, 0, '#38BDF8');
        }
        break;
      }
      case 'rail_spider': {
        const strafe = distToP < 260 ? angToP + Math.PI * 0.5 : angToP;
        e.vx = Math.cos(strafe) * 68;
        e.vy = Math.sin(strafe) * 68;
        if (e.cooldown <= 0) {
          e.laserWindup += dt;
          if (e.laserWindup >= 0.85) {
            e.laserWindup = 0;
            e.cooldown = 2.2;
            e.recoil = 7;
            this.spawnEnemyBullet(e, e.angle, 480, 5.2, 0, '#6366F1');
          }
        }
        break;
      }
      // === MELEE (БЛИЖНИКИ) ===
      case 'saw_drone': {
        e.vx = Math.cos(angToP) * 142;
        e.vy = Math.sin(angToP) * 142;
        e.angle += dt * 10;
        break;
      }
      case 'blade_beetle': {
        const weave = Math.sin(e.phase * 0.9) * 0.55;
        e.vx = Math.cos(angToP + weave) * 126;
        e.vy = Math.sin(angToP + weave) * 126;
        break;
      }
      case 'ram_hound':
      case 'charger':
        if (e.charging) {
          e.stateTimer -= dt;
          e.vx = e.chargeDirX * 285;
          e.vy = e.chargeDirY * 285;
          if (e.stateTimer <= 0) {
            e.charging = false;
            e.stateTimer = 1.25;
          }
        } else {
          e.vx = Math.cos(e.angle) * 58;
          e.vy = Math.sin(e.angle) * 58;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.charging = true;
            e.stateTimer = 0.72;
            e.chargeDirX = Math.cos(angToP);
            e.chargeDirY = Math.sin(angToP);
            e.angle = angToP;
          }
        }
        break;

      // === PUDDLE-LEAVERS (КАЛЮЖНИКИ) ===
      case 'acid_slug': {
        const weave = Math.sin(e.phase * 0.4) * 0.6;
        e.vx = Math.cos(angToP + weave) * 74;
        e.vy = Math.sin(angToP + weave) * 74;
        e.puddleTimer -= dt;
        if (e.puddleTimer <= 0 && this.room.puddles.length < 18) {
          e.puddleTimer = 1.15;
          this.room.puddles.push({ id: this.nextId++, x: e.x, y: e.y, radius: 28, kind: 'acid', life: 5.2, maxLife: 5.2 });
        }
        break;
      }
      case 'oil_crawler': {
        e.vx = Math.cos(angToP) * 90;
        e.vy = Math.sin(angToP) * 90;
        e.puddleTimer -= dt;
        if (e.puddleTimer <= 0 && this.room.puddles.length < 18) {
          e.puddleTimer = 1.05;
          this.room.puddles.push({ id: this.nextId++, x: e.x, y: e.y, radius: 30, kind: 'fire', life: 5.0, maxLife: 5.0 });
        }
        break;
      }

      // === SPECIAL CONDITION ENEMIES ===
      case 'shield_guard': {
        e.vx = Math.cos(e.angle) * 54 * (distToP > 140 ? 1 : 0.15);
        e.vy = Math.sin(e.angle) * 54 * (distToP > 140 ? 1 : 0.15);
        if (e.cooldown <= 0 && distToP < 480) {
          e.cooldown = 1.9;
          e.recoil = 5;
          this.spawnEnemyBullet(e, e.angle, 240, 5.5, 0, '#334155');
        }
        break;
      }
      case 'kamikaze_bot': {
        e.vx = Math.cos(angToP) * 168;
        e.vy = Math.sin(angToP) * 168;
        if (distToP < 70) {
          e.stateTimer += dt * 3;
          if (e.stateTimer >= 0.7) {
            this.damageEnemy(e, 999, '#DC2626', false);
          }
        }
        break;
      }
      case 'mortar_bug': {
        e.vx = Math.cos(e.angle) * (distToP < 230 ? -48 : 32);
        e.vy = Math.sin(e.angle) * (distToP < 230 ? -48 : 32);
        if (e.cooldown <= 0) {
          e.cooldown = 2.8;
          e.recoil = 7;
          this.room.mortars.push({
            id: this.nextId++,
            x: this.px + (Math.random() - 0.5) * 44,
            y: this.py + (Math.random() - 0.5) * 44,
            radius: 66,
            timer: 1.25,
            maxTimer: 1.25,
          });
        }
        break;
      }
      case 'summoner_hive': {
        e.vx = 0;
        e.vy = 0;
        if (e.cooldown <= 0 && this.room.enemies.length < 8) {
          e.cooldown = 4.0;
          const a = Math.random() * Math.PI * 2;
          const sx = Math.max(80, Math.min(this.floor.roomW - 80, e.x + Math.cos(a) * 38));
          const sy = Math.max(80, Math.min(this.floor.roomH - 80, e.y + Math.sin(a) * 38));
          this.room.enemies.push(makeEnemy(this.nextId++, 'saw_drone', sx, sy, this.floor.floorNumber));
          this.spawnRing(sx, sy, '#9D174D', 26);
        }
        break;
      }

      // === CLASSIC TANK ENEMIES (0 default bounce!) ===
      case 'turret':
        e.vx = 0;
        e.vy = 0;
        if (e.cooldown <= 0) {
          e.cooldown = 1.5;
          e.recoil = 5;
          this.spawnEnemyBullet(e, e.angle - 0.14, 245, 5, 0);
          this.spawnEnemyBullet(e, e.angle + 0.14, 245, 5, 0);
        }
        break;
      case 'scout':
      case 'mini': {
        const spd = e.kind === 'mini' ? 145 : 118;
        const moveFactor = distToP > 130 ? 1 : -0.4;
        e.vx = Math.cos(e.angle) * spd * moveFactor;
        e.vy = Math.sin(e.angle) * spd * moveFactor;
        if (e.cooldown <= 0 && distToP < 520) {
          e.cooldown = e.kind === 'mini' ? 1.5 : 1.35;
          e.recoil = 4;
          this.spawnEnemyBullet(e, e.angle, 275, 4.8, 0);
        }
        break;
      }
      case 'soldier':
      case 'splitter': {
        const spd = e.kind === 'splitter' ? 76 : 92;
        e.vx = Math.cos(e.angle) * spd * (distToP > 160 ? 1 : -0.35);
        e.vy = Math.sin(e.angle) * spd * (distToP > 160 ? 1 : -0.35);
        if (e.cooldown <= 0 && distToP < 560) {
          e.cooldown = 1.65;
          e.recoil = 5.5;
          this.spawnEnemyBullet(e, e.angle, 280, 5.5, 0);
        }
        break;
      }
      case 'sniper':
        e.vx = Math.cos(e.angle) * 45 * (distToP < 240 ? -1 : 0.4);
        e.vy = Math.sin(e.angle) * 45 * (distToP < 240 ? -1 : 0.4);
        if (e.cooldown <= 0) {
          e.laserWindup += dt;
          if (e.laserWindup >= 0.95) {
            e.laserWindup = 0;
            e.cooldown = 2.1;
            e.recoil = 8;
            this.spawnEnemyBullet(e, e.angle, 520, 5, 0, '#7C3AED');
          }
        }
        break;
      case 'bomber':
        e.vx = Math.cos(e.angle) * 72 * (distToP > 190 ? 1 : -0.5);
        e.vy = Math.sin(e.angle) * 72 * (distToP > 190 ? 1 : -0.5);
        if (e.cooldown <= 0) {
          e.cooldown = 3.2;
          this.placedBombs.push({
            id: this.nextId++,
            x: e.x,
            y: e.y,
            fuse: 2.0,
            maxFuse: 2.0,
            radius: 12,
            blastRadius: 92,
            fromPlayer: false,
          });
        }
        break;
    }
  }

  private updateBossAI(e: EnemyState, dt: number, angToP: number, distToP: number): void {
    e.cooldown -= dt;
    e.stateTimer -= dt;
    const enraged = e.hp < e.maxHp * 0.45;
    const key = e.bossKey ?? e.kind;
    e.angle = normalizeAngle(e.angle + normalizeAngle(angToP - e.angle) * dt * (enraged ? 3.2 : 2.1));

    // Specialized movement patterns per boss archetype
    if (key === 'boss_giant_bulldozer' || key === 'boss_rail_draisine' || key === 'boss_shadow_prototype') {
      if (e.charging) {
        e.vx = e.chargeDirX * (enraged ? 310 : 250);
        e.vy = e.chargeDirY * (enraged ? 310 : 250);
        if (key === 'boss_giant_bulldozer') {
          this.damageStructuresAt(e.x + e.chargeDirX * e.radius, e.y + e.chargeDirY * e.radius, e.radius * 0.9, 6, 'bullet');
        }
      } else {
        const strafeAng = angToP + Math.sin(this.runTime * 1.5) * 0.7;
        e.vx = Math.cos(strafeAng) * 66;
        e.vy = Math.sin(strafeAng) * 66;
      }
    } else if (key === 'boss_turret_mk3' || key === 'boss_factory_core') {
      e.vx = 0;
      e.vy = 0;
    } else {
      const moveAng = angToP + Math.sin(this.runTime * 1.4) * 0.9;
      const spd = key === 'boss_monolith_titan' || key === 'boss_mammoth_cruiser' ? 46 : 64;
      e.vx = Math.cos(moveAng) * (distToP > 200 ? spd : -32) * (enraged ? 1.25 : 1);
      e.vy = Math.sin(moveAng) * (distToP > 200 ? spd : -32) * (enraged ? 1.25 : 1);
    }

    // Primary weapon volley tailored to bossKey
    if (e.cooldown <= 0) {
      e.recoil = 8;
      if (key === 'boss_zeus_railgun' || key === 'boss_aa_gun') {
        e.cooldown = enraged ? 0.65 : 0.95;
        const shots = key === 'boss_aa_gun' ? 3 : 1;
        for (let i = 0; i < shots; i++) {
          const off = shots === 1 ? 0 : (i - 1) * 0.14;
          this.spawnEnemyBullet(e, e.angle + off, key === 'boss_zeus_railgun' ? 470 : 340, 5.5, 1, e.color);
        }
      } else if (key === 'boss_grad_division' || key === 'boss_excavator') {
        e.cooldown = enraged ? 1.1 : 1.45;
        for (let i = -1; i <= 1; i++) {
          this.spawnEnemyBullet(e, e.angle + i * 0.22, 260, 6.2, 0, e.color);
        }
      } else if (key === 'boss_monolith_titan' || key === 'boss_mammoth_cruiser') {
        e.cooldown = enraged ? 0.72 : 1.0;
        const count = enraged ? 10 : 7;
        for (let i = 0; i < count; i++) {
          this.spawnEnemyBullet(e, e.angle + (i / count) * Math.PI * 2 + this.runTime * 0.4, 255, 6.5, 1, e.color);
        }
      } else if (e.kind === 'boss_fortress') {
        e.cooldown = enraged ? 0.95 : 1.3;
        const count = enraged ? 8 : 6;
        for (let i = 0; i < count; i++) {
          this.spawnEnemyBullet(e, e.angle + (i / count) * Math.PI * 2, 245, 6.5, 0, e.color);
        }
      } else if (e.kind === 'boss_ricochet') {
        e.cooldown = enraged ? 0.85 : 1.2;
        for (let i = -2; i <= 2; i++) {
          this.spawnEnemyBullet(e, e.angle + i * 0.22, 295, 6.5, 2, e.color);
        }
      } else {
        e.cooldown = enraged ? 0.78 : 1.05;
        for (let i = -1; i <= 1; i++) {
          this.spawnEnemyBullet(e, e.angle + i * 0.28, 320, 6.5, 1, e.color);
        }
      }
    }

    // Periodic signature special move per boss
    if (e.stateTimer <= 0) {
      if (e.charging) {
        e.charging = false;
        e.stateTimer = enraged ? 2.6 : 3.6;
        return;
      }
      e.stateTimer = enraged ? 3.8 : 5.2;
      if (key === 'boss_giant_bulldozer' || key === 'boss_rail_draisine' || key === 'boss_shadow_prototype') {
        e.charging = true;
        e.chargeDirX = Math.cos(angToP);
        e.chargeDirY = Math.sin(angToP);
        e.stateTimer = 0.85;
        this.spawnRing(e.x, e.y, e.color, 52);
      } else if (key === 'boss_kamikaze_mother' && this.room.enemies.length < 5) {
        this.room.enemies.push(makeEnemy(this.nextId++, 'kamikaze_bot', e.x + Math.cos(angToP) * 46, e.y + Math.sin(angToP) * 46, this.floor.floorNumber));
        this.spawnRing(e.x, e.y, '#DC2626', 44);
      } else if (key === 'boss_fuel_tanker' || key === 'boss_smelter_golem' || key === 'boss_pyro_dreadnought') {
        this.room.puddles.push({ id: this.nextId++, x: e.x, y: e.y, radius: 52, kind: 'fire', life: 6.5, maxLife: 6.5 });
        for (let i = 0; i < 8; i++) {
          this.spawnEnemyBullet(e, (i / 8) * Math.PI * 2, 240, 6, 0, '#EA580C');
        }
      } else if (key === 'boss_desert_scorpion') {
        this.room.puddles.push({ id: this.nextId++, x: this.px, y: this.py, radius: 44, kind: 'acid', life: 5.5, maxLife: 5.5 });
      } else if (key === 'boss_sapper_commander') {
        for (let k = -1; k <= 1; k++) {
          const a = angToP + k * 0.55;
          this.placedBombs.push({
            id: this.nextId++,
            x: Math.max(55, Math.min(this.floor.roomW - 55, e.x + Math.cos(a) * 62)),
            y: Math.max(55, Math.min(this.floor.roomH - 55, e.y + Math.sin(a) * 62)),
            fuse: 2.1,
            maxFuse: 2.1,
            radius: 12,
            blastRadius: 88,
            fromPlayer: false,
          });
        }
      } else if (key === 'boss_grad_division' || key === 'boss_cyber_storm' || key === 'boss_monolith_titan') {
        const salvo = key === 'boss_monolith_titan' ? 4 : 3;
        for (let m = 0; m < salvo; m++) {
          this.room.mortars.push({
            id: this.nextId++,
            x: Math.max(60, Math.min(this.floor.roomW - 60, this.px + (Math.random() - 0.5) * 180)),
            y: Math.max(60, Math.min(this.floor.roomH - 60, this.py + (Math.random() - 0.5) * 140)),
            radius: 74,
            timer: 1.25 + m * 0.25,
            maxTimer: 1.25 + m * 0.25,
          });
        }
        if (key === 'boss_monolith_titan' && this.room.enemies.length < 4) {
          this.room.enemies.push(spawnMiniTank(this.nextId++, e.x + 56, e.y, this.floor.floorNumber));
        }
      } else if (e.kind === 'boss_fortress' && this.room.enemies.length < 4) {
        this.room.enemies.push(spawnMiniTank(this.nextId++, e.x + 50, e.y, this.floor.floorNumber));
        this.spawnRing(e.x + 50, e.y, '#16A34A', 30);
      } else if (e.kind === 'boss_tesla') {
        this.room.mortars.push({
          id: this.nextId++,
          x: this.px + (Math.random() - 0.5) * 80,
          y: this.py + (Math.random() - 0.5) * 80,
          radius: 78,
          timer: 1.4,
          maxTimer: 1.4,
        });
      } else if (e.kind === 'boss_ricochet') {
        for (let i = 0; i < 10; i++) {
          this.spawnEnemyBullet(e, (i / 10) * Math.PI * 2, 230, 6, 3, '#EA580C');
        }
      }
    }
  }

  private updateBullets(dt: number): void {
    // Aura & Chain: periodic electric links between nearby player bullets
    if (this.stats.auraChain) {
      const pBullets = this.bullets.filter((bb) => bb.fromPlayer);
      if (Math.random() < dt * 8 && pBullets.length >= 2) {
        for (let a = 0; a < pBullets.length; a++) {
          for (let bIdx = a + 1; bIdx < pBullets.length; bIdx++) {
            const b1 = pBullets[a];
            const b2 = pBullets[bIdx];
            if (Math.hypot(b1.x - b2.x, b1.y - b2.y) < 175) {
              this.lightningBolts.push({
                points: [
                  { x: b1.x, y: b1.y },
                  { x: (b1.x + b2.x) / 2 + (Math.random() - 0.5) * 14, y: (b1.y + b2.y) / 2 + (Math.random() - 0.5) * 14 },
                  { x: b2.x, y: b2.y },
                ],
                life: 0.08,
                maxLife: 0.08,
                color: '#A78BFA',
              });
              for (const e of [...this.room.enemies]) {
                if (pointToSegmentDistSq(e.x, e.y, b1.x, b1.y, b2.x, b2.y) < (e.radius + 10) ** 2) {
                  this.damageEnemy(e, b1.damage * 0.16, '#7C3AED', false);
                }
              }
            }
          }
        }
      }
    }

    // Merging bullets: nearby player shots combine into larger explosive shot!
    if (this.stats.mergingBullets) {
      for (let a = this.bullets.length - 1; a >= 0; a--) {
        const b1 = this.bullets[a];
        if (!b1 || !b1.fromPlayer || !b1.merging || b1.age < 0.08) continue;
        for (let c = a - 1; c >= 0; c--) {
          const b2 = this.bullets[c];
          if (!b2 || !b2.fromPlayer || !b2.merging || b2.age < 0.08) continue;
          if (Math.hypot(b1.x - b2.x, b1.y - b2.y) < b1.radius + b2.radius + 4) {
            b2.radius = Math.min(20, b2.radius + b1.radius * 0.45);
            b2.damage += b1.damage * 0.75;
            b2.color = '#9333EA';
            this.spawnRing(b2.x, b2.y, '#9333EA', b2.radius + 16);
            this.bullets.splice(a, 1);
            if (b2.radius >= 16) {
              for (let k = 0; k < 6; k++) {
                const ang = (k / 6) * Math.PI * 2;
                this.bullets.push({
                  ...b2, id: this.nextId++, x: b2.x, y: b2.y,
                  vx: Math.cos(ang) * 340, vy: Math.sin(ang) * 340,
                  radius: 4, damage: b2.damage * 0.25, merging: false, age: 0, maxAge: 0.7, hitIds: new Set(), trail: [],
                });
              }
              this.bullets.splice(c, 1);
            }
            break;
          }
        }
      }
    }

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (!b) continue;
      b.age += dt;

      // Sticky bullet attached to enemy!
      if (b.sticky && b.stuckEnemyId != null) {
        const target = this.room.enemies.find((e) => e.id === b.stuckEnemyId);
        b.stickyTimer = (b.stickyTimer ?? 0.9) - dt;
        if (target) {
          b.x = target.x + (b.stuckOffX ?? 0);
          b.y = target.y + (b.stuckOffY ?? 0);
        }
        if (b.stickyTimer <= 0 || !target) {
          this.bulletBlast(b.x, b.y, b.damage * 1.1);
          this.bullets.splice(i, 1);
        }
        continue;
      }

      if (b.age >= b.maxAge) {
        if (b.lobbing) {
          this.bulletBlast(b.x, b.y, b.damage * 1.15);
          if (b.burn && b.freeze) {
            this.spawnSteamCloud(b.x, b.y, 72);
          } else if (this.getHero().lobbing || b.burn) {
            this.spawnPlayerFireCrater(b.x, b.y, 38);
          }
          if (b.clusterSubmunition) {
            this.spawnClusterFragments(b.x, b.y, b.damage * 0.42, b.color);
          }
          soundEngine.playExplosion(false);
        }
        this.bullets.splice(i, 1);
        continue;
      }

      // Anti-gravity hold (wait until player releases fire button)
      if (b.antiGravityHeld) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 4) b.trail.shift();
        continue;
      }

      // Dynamic scaling (bigger & stronger with flight time!)
      if (b.fromPlayer && b.dynamicScaling && b.baseRadius && b.baseDamage) {
        const grow = 1 + Math.min(1.6, b.age * 1.15);
        b.radius = b.baseRadius * grow;
        b.damage = b.baseDamage * grow;
      }

      // Aura passive tick damage around bullet
      if (b.fromPlayer && b.auraChain) {
        for (const e of [...this.room.enemies]) {
          if (Math.hypot(e.x - b.x, e.y - b.y) < b.radius + e.radius + 32) {
            this.damageEnemy(e, b.damage * 0.25 * dt * 4, '#7C3AED', false);
          }
        }
      }

      // Floating & Bumping (slow to hover & push sibling shots apart)
      if (b.fromPlayer && b.floatingBumping) {
        b.vx *= Math.pow(0.28, dt);
        b.vy *= Math.pow(0.28, dt);
        for (let j = 0; j < this.bullets.length; j++) {
          if (j === i) continue;
          const o = this.bullets[j];
          if (!o.fromPlayer) continue;
          const dx = b.x - o.x;
          const dy = b.y - o.y;
          const d = Math.hypot(dx, dy);
          const minD = b.radius + o.radius + 10;
          if (d > 0.1 && d < minD) {
            const push = (minD - d) * 6 * dt;
            b.vx += (dx / d) * push * 40;
            b.vy += (dy / d) * push * 40;
          }
        }
      }

      // Bouncing floor (hops with mini shockwaves!)
      if (b.fromPlayer && b.bouncingFloor) {
        const prevSin = Math.sin(b.bouncePhase ?? 0);
        b.bouncePhase = (b.bouncePhase ?? 0) + dt * 11;
        const curSin = Math.sin(b.bouncePhase);
        if (prevSin > 0 && curSin <= 0) {
          this.spawnRing(b.x, b.y, '#0D9488', 36);
          for (const e of [...this.room.enemies]) {
            if (Math.hypot(e.x - b.x, e.y - b.y) < 38 + e.radius) {
              this.damageEnemy(e, b.damage * 0.45, '#0D9488', false);
            }
          }
        }
      }

      // Orbital bullets revolve around player!
      if (b.fromPlayer && b.orbital) {
        b.orbitAngle = (b.orbitAngle ?? 0) + dt * 3.8;
        const rad = b.orbitRadius ?? 58;
        const tx = this.px + Math.cos(b.orbitAngle) * rad;
        const ty = this.py + Math.sin(b.orbitAngle) * rad;
        b.vx = (tx - b.x) / Math.max(0.008, dt);
        b.vy = (ty - b.y) / Math.max(0.008, dt);
      }

      // Boomerang decelerates & reverses back past player (double hit on return!)
      if (b.fromPlayer && b.boomerang && b.boomOriginSpeed && b.boomDirX !== undefined && b.boomDirY !== undefined) {
        const revFactor = 1 - b.age * 2.2;
        if (revFactor <= 0 && !b.boomReversed) {
          b.boomReversed = true;
          b.hitIds.clear();
        }
        b.vx = b.boomDirX * b.boomOriginSpeed * revFactor;
        b.vy = b.boomDirY * b.boomOriginSpeed * revFactor;
      }

      // Beam alignment: pulls bullets toward turret's straight firing rail
      if (b.fromPlayer && b.beamRail && b.railDirX !== undefined && b.railDirY !== undefined) {
        const rx = b.x - (b.railOriginX ?? this.px);
        const ry = b.y - (b.railOriginY ?? this.py);
        const proj = rx * b.railDirX + ry * b.railDirY;
        const pxRail = (b.railOriginX ?? this.px) + b.railDirX * proj;
        const pyRail = (b.railOriginY ?? this.py) + b.railDirY * proj;
        b.vx += (pxRail - b.x) * 8 * dt;
        b.vy += (pyRail - b.y) * 8 * dt;
      }

      // Remote control & In-Flight Steering
      if (b.fromPlayer && (b.remoteControl || b.inFlightSteering)) {
        const spd = Math.max(180, Math.hypot(b.vx, b.vy));
        const curA = Math.atan2(b.vy, b.vx);
        const targetA = this.turretAngle;
        const steerRate = b.remoteControl ? 10 : 3.2;
        const nextA = curA + normalizeAngle(targetA - curA) * Math.min(1, dt * steerRate);
        b.vx = Math.cos(nextA) * spd;
        b.vy = Math.sin(nextA) * spd;
      }

      // Wave / Erratic sinusoidal trajectory
      if (b.fromPlayer && b.wavePath) {
        const spd = Math.hypot(b.vx, b.vy);
        if (spd > 10) {
          const nx = -b.vy / spd;
          const ny = b.vx / spd;
          const wave = Math.sin(b.age * 16 + (b.wavePhase ?? 0)) * (b.waveAmp ?? 120);
          b.x += nx * wave * dt;
          b.y += ny * wave * dt;
        }
      }

      // Homing steering for player bullets (disabled by Проклята Матриця)
      if (b.fromPlayer && b.homing && !this.stats.disableDroneAutoAim && this.room.enemies.length > 0) {
        let closest: EnemyState | null = null;
        let bestD = 340;
        for (const e of this.room.enemies) {
          const d = Math.hypot(e.x - b.x, e.y - b.y);
          if (d < bestD) { bestD = d; closest = e; }
        }
        if (closest) {
          const spd = Math.hypot(b.vx, b.vy);
          const curA = Math.atan2(b.vy, b.vx);
          const wantA = Math.atan2(closest.y - b.y, closest.x - b.x);
          const nextA = curA + normalizeAngle(wantA - curA) * Math.min(1, dt * 6.8);
          b.vx = Math.cos(nextA) * spd;
          b.vy = Math.sin(nextA) * spd;
        }
      }

      // Shielding / Deflecting bullets vs enemy bullets!
      if (b.fromPlayer && (b.shielding || b.deflecting)) {
        for (let eb = this.bullets.length - 1; eb >= 0; eb--) {
          const o = this.bullets[eb];
          if (!o || o.fromPlayer) continue;
          if (Math.hypot(o.x - b.x, o.y - b.y) <= b.radius + o.radius + 5) {
            if (b.deflecting) {
              o.fromPlayer = true;
              o.vx = -o.vx * 1.25;
              o.vy = -o.vy * 1.25;
              o.damage = Math.max(1.5, b.damage * 0.8);
              o.color = '#0284C7';
              this.spawnSparks(o.x, o.y, '#0284C7', 6);
              soundEngine.playShieldBlock();
            } else {
              this.spawnSparks(o.x, o.y, '#94A3B8', 5);
              this.bullets.splice(eb, 1);
              if (eb < i) i--;
            }
          }
        }
      }

      const activeBulletWalls =
        b.spectral || b.lobbing
          ? this.cachedOuterWalls
          : this.cachedWalls;

      let remT = dt;
      let gone = false;
      for (let step = 0; step < 3 && remT > 1e-6 && !gone; step++) {
        const dx = b.vx * remT;
        const dy = b.vy * remT;
        const hit = b.orbital ? null : raycastWalls(b.x, b.y, dx, dy, activeBulletWalls, b.radius);
        const endX = hit ? hit.x : b.x + dx;
        const endY = hit ? hit.y : b.y + dy;

        if (b.fromPlayer) {
          // Check enemy hit (lobbing bullets pass over while high in the air)
          const lobAirborne = b.lobbing && b.lobDuration && b.age < b.lobDuration * 0.72;
          if (!lobAirborne) {
            for (const e of [...this.room.enemies]) {
              if (b.hitIds.has(e.id)) continue;
              const hr = e.radius + b.radius;
              if (pointToSegmentDistSq(e.x, e.y, b.x, b.y, endX, endY) <= hr * hr) {
                b.hitIds.add(e.id);
                // SHIELD_GUARD blocks frontal shots! Must flank or bomb it.
                if (e.kind === 'shield_guard' && !b.spectral && !b.lobbing) {
                  const hitFromAng = Math.atan2(b.y - e.y, b.x - e.x);
                  const diff = Math.abs(normalizeAngle(hitFromAng - e.angle));
                  if (diff < 1.15) {
                    this.spawnSparks(endX, endY, '#94A3B8', 7);
                    soundEngine.playShieldBlock();
                    this.floatingTexts.push({
                      x: e.x, y: e.y - e.radius - 8, vy: -30,
                      text: 'ЩИТ!', color: '#475569', life: 0.6, maxLife: 0.6, scale: 0.85,
                    });
                    gone = true;
                    break;
                  }
                }
                this.onPlayerBulletHitEnemy(b, e, endX, endY);
                if (b.sticky) {
                  b.stuckEnemyId = e.id;
                  b.stuckOffX = endX - e.x;
                  b.stuckOffY = endY - e.y;
                  b.stickyTimer = 0.85;
                  remT = 0;
                  break;
                }
                if (b.enemyRicochet && b.bounces < Math.max(1, b.maxBounces)) {
                  b.bounces += 1;
                  const nx = (endX - e.x) / Math.max(1, Math.hypot(endX - e.x, endY - e.y));
                  const ny = (endY - e.y) / Math.max(1, Math.hypot(endX - e.x, endY - e.y));
                  const dot = b.vx * nx + b.vy * ny;
                  b.vx -= 2 * dot * nx;
                  b.vy -= 2 * dot * ny;
                  b.hitIds.delete(e.id);
                  break;
                }
                if (!b.pierce) {
                  gone = true;
                  break;
                }
              }
            }
          }
          if (gone || b.stuckEnemyId != null) break;

          // Check destructible crates (spectral & lobbing pass over crates!)
          if (!b.spectral && !b.lobbing) {
            for (let ci = this.room.crates.length - 1; ci >= 0; ci--) {
              const c = this.room.crates[ci];
              const hr = c.size * 0.58 + b.radius;
              if (pointToSegmentDistSq(c.x, c.y, b.x, b.y, endX, endY) <= hr * hr) {
                c.hp -= b.damage;
                this.spawnSparks(c.x, c.y, '#92400E', 5);
                if (c.hp <= 0) this.breakCrate(ci);
                if (!b.pierce) { gone = true; break; }
              }
            }
          }
          if (gone) break;
        } else {
          // Enemy bullet vs Player
          const hr = this.pRadius + b.radius - 2;
          if (pointToSegmentDistSq(this.px, this.py, b.x, b.y, endX, endY) <= hr * hr) {
            this.damagePlayer(this.floor.floorNumber >= 7 ? 2 : 1);
            this.spawnSparks(endX, endY, b.color, 6);
            gone = true;
            break;
          }
          // Orbital shield block!
          if (this.stats.orbitalShield) {
            const ox = this.px + Math.cos(this.pOrbitAngle) * 30;
            const oy = this.py + Math.sin(this.pOrbitAngle) * 30;
            if (Math.hypot(endX - ox, endY - oy) < 13 + b.radius) {
              this.spawnSparks(ox, oy, '#2563EB', 8);
              soundEngine.playShieldBlock();
              gone = true;
              break;
            }
          }
        }

        if (!hit) {
          b.x = endX;
          b.y = endY;
          remT = 0;
        } else {
          // Continuum wraps bullet across opposite room wall!
          if (b.continuum && b.fromPlayer) {
            const { roomW, roomH, wallT } = this.floor;
            if (hit.x <= wallT + b.radius + 3) b.x = roomW - wallT - b.radius - 5;
            else if (hit.x >= roomW - wallT - b.radius - 3) b.x = wallT + b.radius + 5;
            else b.x = hit.x + hit.nx * 0.7;
            if (hit.y <= wallT + b.radius + 3) b.y = roomH - wallT - b.radius - 5;
            else if (hit.y >= roomH - wallT - b.radius - 3) b.y = wallT + b.radius + 5;
            else b.y = hit.y + hit.ny * 0.7;
            b.trail = [{ x: b.x, y: b.y }];
            remT *= Math.max(0, 1 - hit.t);
            continue;
          }
          b.x = hit.x + hit.nx * 0.7;
          b.y = hit.y + hit.ny * 0.7;
          remT *= Math.max(0, 1 - hit.t);
          const impactX = hit.x - hit.nx * 4;
          const impactY = hit.y - hit.ny * 4;
          const hitVoxelTile = this.room.tiles.find(
            (t) =>
              Boolean(t.voxel) &&
              impactX >= t.x - 4 &&
              impactX <= t.x + t.w + 4 &&
              impactY >= t.y - 4 &&
              impactY <= t.y + t.h + 4
          );
          const hitMat = hitVoxelTile?.voxel?.material;

          this.damageStructuresAt(
            impactX,
            impactY,
            b.colossus ? 34 : b.giant ? 20 : b.pierce ? 16 : Math.max(13, b.radius * 2.5),
            b.colossus ? b.damage * 2.5 : b.damage,
            b.explosive || b.colossus ? 'blast' : b.pierce || b.giant || b.damage >= 5 ? 'pierce' : 'bullet'
          );

          // Functional block impact modifiers: Sandbag absorbs, Rubber super-bounces, Mirror splits!
          if (hitMat === 'sandbag') {
            b.bounces = b.maxBounces;
            this.spawnSparks(hit.x, hit.y, '#D6B88C', 7);
          } else if (hitMat === 'rubber') {
            b.maxBounces = Math.max(b.maxBounces, b.bounces + 1);
            const curSpd = Math.hypot(b.vx, b.vy);
            if (curSpd > 1 && curSpd < 920) {
              const boost = Math.min(920 / curSpd, 1.3);
              b.vx *= boost;
              b.vy *= boost;
            }
            this.spawnRing(hit.x, hit.y, '#FACC15', 24);
          } else if (hitMat === 'mirror' && !b.mirrorSplitDone && this.bullets.length < this.MAX_BULLETS - 2) {
            b.maxBounces = Math.max(b.maxBounces, b.bounces + 1);
            b.mirrorSplitDone = true;
            const dotM = b.vx * hit.nx + b.vy * hit.ny;
            const rvx = b.vx - 2 * dotM * hit.nx;
            const rvy = b.vy - 2 * dotM * hit.ny;
            const baseAng = Math.atan2(rvy, rvx);
            const spd = Math.hypot(rvx, rvy);
            for (const offset of [-0.36, 0.36]) {
              const ang = baseAng + offset;
              this.bullets.push({
                ...b,
                id: this.nextId++,
                x: hit.x + hit.nx * 2,
                y: hit.y + hit.ny * 2,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                bounces: b.bounces + 1,
                maxBounces: Math.max(b.maxBounces, b.bounces + 2),
                damage: b.damage * 0.72,
                hitIds: new Set(),
                mirrorSplitDone: true,
                trail: [{ x: hit.x, y: hit.y }],
              });
            }
            this.spawnRing(hit.x, hit.y, '#E879F9', 26);
            soundEngine.playRicochet(b.bounces + 1);
            gone = true;
            break;
          }

          if (b.bounces >= b.maxBounces) {
            this.spawnSparks(hit.x, hit.y, b.color, 5);
            if (b.freeze) {
              this.particles.push({
                x: hit.x, y: hit.y, vx: 0, vy: 0, size: 22,
                color: '#22D3EE', life: 0.24, maxLife: 0.24, angle: 0, vAngle: 0, drag: 1, shape: 'ring',
              });
            }
            if (b.explosive) this.bulletBlast(b.x, b.y, b.damage * 0.8);
            if (b.clusterSubmunition) this.spawnClusterFragments(b.x, b.y, b.damage * 0.4, b.color);
            gone = true;
            break;
          }
          b.bounces += 1;
          // SYNERGY 7: Pierce + Ricochet clears hitIds on wall bounce so shells slice back through enemies!
          if (b.pierce) {
            b.hitIds.clear();
          }
          const dot = b.vx * hit.nx + b.vy * hit.ny;
          b.vx -= 2 * dot * hit.nx;
          b.vy -= 2 * dot * hit.ny;
          this.spawnSparks(hit.x, hit.y, b.color, 4);
          if (b.freeze) {
            this.particles.push({
              x: hit.x, y: hit.y, vx: 0, vy: 0, size: 18,
              color: '#22D3EE', life: 0.2, maxLife: 0.2, angle: 0, vAngle: 0, drag: 1, shape: 'ring',
            });
          }
          soundEngine.playRicochet(b.bounces);
        }
      }

      // Bullet warp through linked teleporter pads!
      if (!gone) {
        if ((b.tpCooldown ?? 0) > 0) b.tpCooldown = Math.max(0, (b.tpCooldown ?? 0) - dt);
        else {
          for (const inter of this.room.interactives) {
            if (inter.kind !== 'teleporter' || !inter.pairId) continue;
            if (Math.hypot(b.x - inter.x, b.y - inter.y) <= 22) {
              const partner = this.room.interactives.find(
                (o) => o.kind === 'teleporter' && o.pairId === inter.pairId && o.id !== inter.id
              );
              if (partner) {
                b.x = partner.x;
                b.y = partner.y;
                b.tpCooldown = 0.45;
                b.trail = [{ x: b.x, y: b.y }];
                this.spawnRing(inter.x, inter.y, '#A855F7', 22);
                this.spawnRing(partner.x, partner.y, '#A855F7', 24);
                break;
              }
            }
          }
        }
      }

      if (gone) {
        this.bullets.splice(i, 1);
      } else {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 8) b.trail.shift();
        if (b.fromPlayer && !b.orbital) {
          if (b.lobbing && b.lobDuration && Math.random() < dt * 24) {
            const p = Math.min(1, b.age / b.lobDuration);
            const zLift = Math.sin(p * Math.PI) * 38;
            this.particles.push({
              x: b.x + (Math.random() - 0.5) * 3,
              y: b.y - zLift + (Math.random() - 0.5) * 3,
              vx: (Math.random() - 0.5) * 14,
              vy: (Math.random() - 0.5) * 14,
              size: 4.5 + Math.random() * 2.5,
              color: '#94A3B8',
              life: 0.26,
              maxLife: 0.26,
              angle: 0,
              vAngle: 0,
              drag: 0.92,
              shape: 'smoke',
            });
          } else if ((b.homing || b.homingRocket) && Math.random() < dt * 28) {
            this.particles.push({
              x: b.x + (Math.random() - 0.5) * 3,
              y: b.y + (Math.random() - 0.5) * 3,
              vx: -b.vx * 0.08 + (Math.random() - 0.5) * 16,
              vy: -b.vy * 0.08 + (Math.random() - 0.5) * 16,
              size: 4.2 + Math.random() * 2.4,
              color: '#94A3B8',
              life: 0.28,
              maxLife: 0.28,
              angle: 0,
              vAngle: 0,
              drag: 0.92,
              shape: 'smoke',
            });
          } else if (b.burn && !b.lobbing && Math.random() < dt * 30) {
            this.particles.push({
              x: b.x + (Math.random() - 0.5) * 4,
              y: b.y + (Math.random() - 0.5) * 4,
              vx: b.vx * 0.12 + (Math.random() - 0.5) * 24,
              vy: b.vy * 0.12 + (Math.random() - 0.5) * 24,
              size: b.radius * 1.45,
              color: '#F97316',
              life: 0.2,
              maxLife: 0.2,
              angle: 0,
              vAngle: 0,
              drag: 0.92,
              shape: 'flame',
            });
          }
        }
      }
    }
  }

  private spawnClusterFragments(x: number, y: number, dmg: number, color: string): void {
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + 0.4;
      this.bullets.push({
        id: this.nextId++,
        fromPlayer: true,
        x: x + Math.cos(ang) * 10,
        y: y + Math.sin(ang) * 10,
        vx: Math.cos(ang) * 295,
        vy: Math.sin(ang) * 295,
        radius: 4,
        damage: dmg,
        bounces: 0,
        maxBounces: 0,
        age: 0,
        maxAge: 0.45,
        color,
        isCrit: false,
        pierce: false,
        hitIds: new Set(),
        homing: false,
        explosive: true,
        freeze: this.stats.freeze,
        burn: this.stats.burn,
        chainLightning: false,
        splitShot: false,
        giant: false,
        pellet: true,
        clusterSubmunition: false,
        trail: [{ x, y }],
      });
    }
  }

  private onPlayerBulletHitEnemy(b: RgBullet, e: EnemyState, hx: number, hy: number): void {
    if (b.corrosive) e.corrosionTimer = 4.5;
    if (b.freeze) {
      e.freezeTimer = Math.max(e.freezeTimer, 2.2);
      this.particles.push({
        x: hx, y: hy, vx: 0, vy: 0, size: 22,
        color: '#22D3EE', life: 0.24, maxLife: 0.24, angle: 0, vAngle: 0, drag: 1, shape: 'ring',
      });
    }
    if (b.burn) { e.burnTimer = 3.0; e.burnTick = 0.4; }
    // SYNERGY 5: Thermal Shock (Burn + Cryo) -> blinding damaging steam cloud!
    if ((b.burn && b.freeze) || (b.burn && e.freezeTimer > 0) || (b.freeze && e.burnTimer > 0)) {
      this.spawnSteamCloud(hx, hy, 68);
    }
    this.damageEnemy(e, b.damage, b.corrosive ? '#22C55E' : b.isCrit ? '#D97706' : '#111111', b.isCrit);

    if (b.explosive) this.bulletBlast(hx, hy, b.damage * 0.75);
    if (b.clusterSubmunition) this.spawnClusterFragments(hx, hy, b.damage * 0.42, b.color);

    if (b.chainLightning && this.room.enemies.length > 0) {
      const others = this.room.enemies.filter((o) => o.id !== e.id && Math.hypot(o.x - e.x, o.y - e.y) < 180);
      if (others.length > 0) {
        const target = others[0];
        this.lightningBolts.push({
          points: [
            { x: e.x, y: e.y },
            { x: (e.x + target.x) / 2 + (Math.random() - 0.5) * 24, y: (e.y + target.y) / 2 + (Math.random() - 0.5) * 24 },
            { x: target.x, y: target.y },
          ],
          life: 0.16,
          maxLife: 0.16,
          color: '#7C3AED',
        });
        this.damageEnemy(target, b.damage * 0.6, '#7C3AED', false);
      }
    }

    if (b.splitShot && b.age > 0.04) {
      for (const off of [-0.55, 0.55]) {
        const ang = Math.atan2(b.vy, b.vx) + off;
        this.bullets.push({
          ...b,
          id: this.nextId++,
          x: hx + Math.cos(ang) * 14,
          y: hy + Math.sin(ang) * 14,
          vx: Math.cos(ang) * 340,
          vy: Math.sin(ang) * 340,
          radius: 3.5,
          damage: b.damage * 0.5,
          maxBounces: 1,
          bounces: 0,
          splitShot: false,
          clusterSubmunition: false,
          hitIds: new Set([e.id]),
          trail: [],
        });
      }
    }
  }

  private bulletBlast(x: number, y: number, dmg: number): void {
    const hero = this.getHero();
    const blastR = Math.round(62 * hero.blastRadiusMult);
    this.spawnRing(x, y, '#EA580C', blastR * 0.88);
    this.spawnSparks(x, y, '#F97316', 10);
    this.damageStructuresAt(x, y, Math.round(44 * hero.blastRadiusMult), Math.max(2, dmg), 'blast');
    this.pushPickupsFromBlast(x, y, blastR * 1.15);
    for (const e of [...this.room.enemies]) {
      if (Math.hypot(e.x - x, e.y - y) < blastR + e.radius * 0.5) {
        this.damageEnemy(e, dmg, '#EA580C', false);
      }
    }
  }

  private damageEnemy(e: EnemyState, dmg: number, textColor: string, isCrit: boolean): void {
    // Apply Group III Status Effects on hit
    if (this.stats.corrosiveChance > 0 && Math.random() < this.stats.corrosiveChance) {
      e.corrosionTimer = Math.max(e.corrosionTimer ?? 0, 4.0);
    }
    if (this.stats.blindChance > 0 && Math.random() < this.stats.blindChance) {
      e.blindTimer = Math.max(e.blindTimer ?? 0, 2.5);
    }
    if (this.stats.stunChance > 0 && !e.isBoss && Math.random() < this.stats.stunChance) {
      e.freezeTimer = Math.max(e.freezeTimer, 1.2);
    }
    if (this.stats.fearChance > 0 && !e.isBoss && Math.random() < this.stats.fearChance) {
      const away = Math.atan2(e.y - this.py, e.x - this.px);
      e.vx += Math.cos(away) * 160;
      e.vy += Math.sin(away) * 160;
    }
    if (this.stats.charmChance > 0 && !e.isBoss && this.room.enemies.length > 1 && Math.random() < this.stats.charmChance) {
      const other = this.room.enemies.find((o) => o.id !== e.id);
      if (other) {
        other.hp -= Math.max(0.6, dmg * 0.65);
        other.hitFlash = 1;
        this.spawnRing(e.x, e.y, '#EC4899', 26);
      }
    }
    if (this.stats.gravTrap) {
      for (const other of this.room.enemies) {
        if (other.id === e.id || other.isBoss) continue;
        const d = Math.hypot(e.x - other.x, e.y - other.y);
        if (d < 130 && d > 8) {
          other.x += ((e.x - other.x) / d) * 18;
          other.y += ((e.y - other.y) / d) * 18;
        }
      }
    }

    const finalDmg = (e.corrosionTimer ?? 0) > 0 ? dmg * 1.35 : dmg;
    e.hp -= finalDmg;
    e.hitFlash = 1;
    this.floatingTexts.push({
      x: e.x + (Math.random() - 0.5) * 16,
      y: e.y - e.radius - 6,
      vy: -42,
      text: isCrit ? `${finalDmg.toFixed(1)}!` : finalDmg.toFixed(1),
      color: (e.corrosionTimer ?? 0) > 0 ? '#22C55E' : textColor,
      life: 0.6,
      maxLife: 0.6,
      scale: isCrit ? 1.15 : 0.85,
    });

    if (e.hp <= 0) {
      const idx = this.room.enemies.indexOf(e);
      if (idx === -1) return;
      this.room.enemies.splice(idx, 1);
      this.totalKills += 1;
      this.hitStopTimer = e.isBoss ? 0.08 : 0.025;
      this.shake(e.isBoss ? 0.35 : 0.16, e.isBoss ? 8 : 4.5);
      this.stampScorch(e.x, e.y, e.isBoss ? 58 : 30);
      this.spawnRing(e.x, e.y, e.color, e.isBoss ? 82 : 38);
      this.spawnSparks(e.x, e.y, e.color, e.isBoss ? 28 : 14);
      this.dynamicFlashes.push({ x: e.x, y: e.y, radius: e.isBoss ? 240 : 140, life: 0.4, maxLife: 0.4 });
      soundEngine.playExplosion(e.isBoss);

      // Заряджений Снарядник (729): every 5 kills grants +1 active [Q] charge
      if (this.stats.chargePer5Kills && this.totalKills % 5 === 0 && this.activeItem) {
        if (this.activeCharges < (this.activeItem.maxCharges || 1)) {
          this.activeCharges += 1;
        }
      }

      // Золоте торкання (212): chance to drop 2–3 extra coins!
      if (this.stats.midasChance > 0 && Math.random() < this.stats.midasChance) {
        for (let mc = 0; mc < 2; mc++) {
          this.room.pickups.push({
            id: this.nextId++,
            x: e.x, y: e.y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90,
            kind: 'coin', bobPhase: Math.random() * 6, age: 0,
          });
        }
      }

      if (this.stats.vampirism && Math.random() < 0.22 && this.stats.hp < this.stats.maxHp) {
        this.stats.hp += 1;
        this.floatingTexts.push({ x: this.px, y: this.py - 26, vy: -30, text: '+HP', color: '#DC2626', life: 0.8, maxLife: 0.8, scale: 0.9 });
      }

      if (e.kind === 'splitter') {
        this.room.enemies.push(spawnMiniTank(this.nextId++, e.x - 16, e.y, this.floor.floorNumber));
        this.room.enemies.push(spawnMiniTank(this.nextId++, e.x + 16, e.y, this.floor.floorNumber));
      } else if (e.kind === 'acid_slug') {
        this.room.puddles.push({ id: this.nextId++, x: e.x, y: e.y, radius: 42, kind: 'acid', life: 6.5, maxLife: 6.5 });
      } else if (e.kind === 'oil_crawler') {
        this.room.puddles.push({ id: this.nextId++, x: e.x, y: e.y, radius: 44, kind: 'fire', life: 6.0, maxLife: 6.0 });
      } else if (e.kind === 'kamikaze_bot') {
        this.explodeBomb(e.x, e.y, 92, false);
      } else if ((this.stats.explosive || this.transformations.includes('Вогнемет')) && Math.random() < 0.18) {
        // GDD Synergy #852: chance to spawn explosive barrel on kill
        this.room.crates.push({ id: this.nextId++, x: e.x, y: e.y, size: 30, hp: 1, kind: 'barrel' });
      }

      // Chance to drop coin on kill
      if (this.rng.chance(0.32 + this.stats.luck * 0.03)) {
        this.room.pickups.push({
          id: this.nextId++,
          x: e.x, y: e.y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60,
          kind: 'coin', bobPhase: Math.random() * 6, age: 0,
        });
      }
    }
  }

  private breakCrate(idx: number): void {
    const c = this.room.crates[idx];
    this.room.crates.splice(idx, 1);
    this.rebuildWalls();
    this.spawnSparks(c.x, c.y, c.kind === 'barrel' ? '#DC2626' : '#92400E', 10);
    if (c.kind === 'barrel') {
      this.explodeBomb(c.x, c.y, 92, true);
    } else if (this.rng.chance(0.5)) {
      const k = this.rng.pick(['coin', 'coin', 'bomb', 'key', 'half_heart'] as const);
      this.room.pickups.push({
        id: this.nextId++, x: c.x, y: c.y, vx: 0, vy: 0, kind: k, bobPhase: 0, age: 0,
      });
    }
  }

  private damagePlayer(rawDmg: number): void {
    if (this.godMode || this.pInvuln > 0 || this.state !== 'PLAYING') return;
    // Armor + Камʼяна Шкіра (648) + Кований Фронт (684) block chance!
    const stoneBonus = this.stats.stoneSkin ? Math.min(0.35, this.room.debris.length * 0.008) : 0;
    const frontalBonus = this.stats.frontalArmor ? 0.22 : 0;
    const totalBlock = Math.min(0.75, this.stats.armor + stoneBonus + frontalBonus);
    if (totalBlock > 0 && Math.random() < totalBlock) {
      this.spawnRing(this.px, this.py, '#2563EB', 30);
      soundEngine.playShieldBlock();
      this.pInvuln = 0.5;
      return;
    }

    // Floors 7+ double ALL incoming damage to at least 1 full heart (2 HP)
    const effectiveDmg = this.floor.floorNumber >= 7 ? Math.max(2, rawDmg) : rawDmg;

    this.pInvuln = 1.05;
    this.tookDamageInRoom = true;
    this.shake(0.24, 6.5);
    soundEngine.playHurt();

    if (this.stats.soulHp > 0) {
      this.stats.soulHp = Math.max(0, this.stats.soulHp - effectiveDmg);
    } else {
      this.stats.hp = Math.max(0, this.stats.hp - effectiveDmg);
      this.tookRedDamageOnFloor = true;
    }

    // Захисний Дим (728): below 1 heart -> smoke screen blinds all enemies in room!
    if (this.stats.smokeOnLowHp && !this.smokeTriggeredInRoom && this.stats.hp + this.stats.soulHp <= 2 && this.stats.hp + this.stats.soulHp > 0) {
      this.smokeTriggeredInRoom = true;
      for (const e of this.room.enemies) e.blindTimer = Math.max(e.blindTimer ?? 0, 4.0);
      this.spawnRing(this.px, this.py, '#94A3B8', 220);
      this.showToast('ЗАХИСНИЙ ДИМ!', 'Вороги засліплені на 4с', 'rare', '#94A3B8', 'Тактика');
    }

    // GDD Synergy #851: on damage when low HP -> launch 2 homing counter-rockets
    if (this.stats.hp > 0 && this.stats.hp <= 4 && this.collectedItems.length >= 2 && this.room.enemies.length > 0) {
      for (let i = 0; i < 2; i++) {
        const ang = Math.atan2(this.room.enemies[0].y - this.py, this.room.enemies[0].x - this.px) + (i === 0 ? -0.35 : 0.35);
        this.bullets.push({
          id: this.nextId++,
          fromPlayer: true,
          x: this.px,
          y: this.py,
          vx: Math.cos(ang) * 320,
          vy: Math.sin(ang) * 320,
          radius: 7,
          damage: this.stats.damage * 1.4,
          bounces: 0,
          maxBounces: 0,
          age: 0,
          maxAge: 2.2,
          color: '#F97316',
          isCrit: true,
          pierce: false,
          hitIds: new Set(),
          homing: true,
          explosive: true,
          freeze: false,
          burn: true,
          chainLightning: false,
          splitShot: false,
          giant: false,
          trail: [{ x: this.px, y: this.py }],
        });
      }
    }

    if (this.stats.hp <= 0 && this.stats.soulHp <= 0) {
      // Страховий поліс (508): revive once with 1 full heart!
      if (this.extraLivesLeft > 0) {
        this.extraLivesLeft -= 1;
        if (this.getHero().onlySoulHearts) {
          this.stats.soulHp = 2;
        } else {
          this.stats.hp = Math.min(this.stats.maxHp, 2);
        }
        this.pInvuln = 2.5;
        this.spawnRing(this.px, this.py, '#16A34A', 120);
        soundEngine.playSecretFound();
        this.showToast('СТРАХОВИЙ ПОЛІС!', 'Аварійне відродження з 1 серцем!', 'legendary', '#16A34A', 'Захист');
        this.emitHud();
        return;
      }
      this.state = 'GAME_OVER';
      this.victoryRun = false;
      soundEngine.playVictory(false);
      soundEngine.setMusicMood('menu');
      this.callbacks.onStateChange(this.state);
    }
    this.emitHud();
  }

  private updateBombs(dt: number): void {
    for (let i = this.placedBombs.length - 1; i >= 0; i--) {
      const b = this.placedBombs[i];
      b.fuse -= dt;
      if (b.fuse <= 0) {
        this.placedBombs.splice(i, 1);
        this.explodeBomb(b.x, b.y, b.blastRadius, b.fromPlayer);
      }
    }
  }

  private explodeBomb(x: number, y: number, radius: number, fromPlayer: boolean): void {
    soundEngine.playExplosion(true);
    this.shake(0.3, 8);
    this.stampScorch(x, y, radius * 0.52);
    this.spawnRing(x, y, '#111111', radius);
    this.spawnRing(x, y, '#EA580C', radius * 0.72);
    this.spawnSparks(x, y, '#F97316', 22);

    // Damage enemies
    for (const e of [...this.room.enemies]) {
      if (Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
        this.damageEnemy(e, fromPlayer ? 12 + this.stats.damage * 2 : 5, '#EA580C', true);
      }
    }
    // Damage player if inside blast!
    if (Math.hypot(this.px - x, this.py - y) <= radius * 0.85) {
      this.damagePlayer(fromPlayer ? 1 : 1);
    }
    // Break nearby crates
    for (let ci = this.room.crates.length - 1; ci >= 0; ci--) {
      if (Math.hypot(this.room.crates[ci].x - x, this.room.crates[ci].y - y) <= radius + 16) {
        this.breakCrate(ci);
      }
    }
    // Universal structure damage (Крот breaks reinforced concrete down to rebar; Резонатор Стін amplifies blast!)
    const hero = this.getHero();
    const blastPower = fromPlayer && (hero.bombBreaksConcrete || this.stats.armorCutter) ? 'concrete_blast' : 'blast';
    const blastMult = fromPlayer && this.stats.wallResonator ? 1.55 : 0.94;
    this.damageStructuresAt(x, y, radius * blastMult, 99, blastPower);
    this.dynamicFlashes.push({ x, y, radius: radius * 2.2, life: 0.55, maxLife: 0.55 });
    // Block C: Scatter nearby pickups realistically from explosion impulse!
    this.pushPickupsFromBlast(x, y, radius);

    // Check cracked SECRET WALL reveal!
    if (this.room.secretWallDir && !this.room.secretRevealed) {
      const d = this.room.secretWallDir;
      const sx = d === 'W' ? 0 : d === 'E' ? this.floor.roomW : this.floor.roomW / 2;
      const sy = d === 'N' ? 0 : d === 'S' ? this.floor.roomH : this.floor.roomH / 2;
      if (Math.hypot(x - sx, y - sy) <= radius + 42) {
        this.room.secretRevealed = true;
        this.secretsFound += 1;
        this.rebuildWalls();
        soundEngine.playSecretFound();
        this.showToast('СЕКРЕТНУ КІМНАТУ ЗНАЙДЕНО!', 'Заходь усередину', 'legendary', '#16A34A', 'Секрет');
      }
    }
  }

  private updatePickupsAndPedestals(dt: number): void {
    const hero = this.getHero();
    const pickupRad = 11;
    const pickupMaze = {
      cols: 1,
      rows: 1,
      cellSize: 100,
      wallThickness: this.floor.wallT,
      width: this.floor.roomW,
      height: this.floor.roomH,
      vertical: [] as boolean[][],
      horizontal: [] as boolean[][],
      walls: this.cachedFlyingWalls,
    };

    // Block C: 1) Pickup-vs-Pickup gentle elastic separation so loot fans out neatly!
    const pickups = this.room.pickups;
    for (let a = 0; a < pickups.length; a++) {
      for (let b = a + 1; b < pickups.length; b++) {
        const p1 = pickups[a];
        const p2 = pickups[b];
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const dist = Math.hypot(dx, dy);
        const minD = pickupRad * 2.1;
        if (dist < minD) {
          const nx = dist > 0.01 ? dx / dist : Math.cos(a * 1.9 + b);
          const ny = dist > 0.01 ? dy / dist : Math.sin(a * 1.9 + b);
          const push = (minD - dist) * 0.5;
          p1.x -= nx * push;
          p1.y -= ny * push;
          p2.x += nx * push;
          p2.y += ny * push;
          p1.vx -= nx * 28 * dt;
          p1.vy -= ny * 28 * dt;
          p2.vx += nx * 28 * dt;
          p2.vy += ny * 28 * dt;
        }
      }
    }

    const magnetRange = this.stats.magnet ? Math.max(210, hero.magnetRadius) : hero.magnetRadius;
    const friction = Math.pow(0.035, dt);

    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.age += dt;
      p.bobPhase += dt * 3.5;

      // Integrate velocity + exponential friction + wall bounce
      const nextX = p.x + p.vx * dt;
      const nextY = p.y + p.vy * dt;
      const resolved = resolveCircleWalls(nextX, nextY, pickupRad, pickupMaze);
      if (Math.abs(resolved.x - nextX) > 0.25) p.vx = -p.vx * 0.45;
      if (Math.abs(resolved.y - nextY) > 0.25) p.vy = -p.vy * 0.45;
      p.x = resolved.x;
      p.y = resolved.y;
      p.vx *= friction;
      p.vy *= friction;
      if (Math.abs(p.vx) < 2) p.vx = 0;
      if (Math.abs(p.vy) < 2) p.vy = 0;

      const baseShopCost = this.room.type === 'shop' ? (p.kind === 'consumable' ? 7 : 5) : 0;
      const shopCost =
        baseShopCost > 0 && hero.shopDiscount > 0
          ? Math.max(1, Math.round(baseShopCost * (1 - hero.shopDiscount)))
          : baseShopCost;

      const isUnusableHeart =
        (p.kind === 'heart' || p.kind === 'half_heart') &&
        (hero.onlySoulHearts || (this.stats.hp >= this.stats.maxHp && shopCost === 0));
      const canCollect = !(shopCost > 0 && this.coins < shopCost) && !isUnusableHeart;

      // Magnet pull (only for collectible items!)
      const dist = Math.hypot(this.px - p.x, this.py - p.y);
      if (canCollect && dist < magnetRange && dist > 4 && p.age > 0.12) {
        const pull = this.stats.magnet ? 265 : hero.magnetRadius > 60 ? 225 : 145;
        p.vx += ((this.px - p.x) / dist) * pull * dt * 4.2;
        p.vy += ((this.py - p.y) / dist) * pull * dt * 4.2;
      }

      if (dist < this.pRadius + 15) {
        if (!canCollect) {
          // Block C: Tank hull physically nudges uncollectible pickups (like full red hearts or shop items)!
          const pushAng = dist > 0.1 ? Math.atan2(p.y - this.py, p.x - this.px) : this.pAngle;
          const overlap = this.pRadius + 15 - dist;
          p.x += Math.cos(pushAng) * overlap;
          p.y += Math.sin(pushAng) * overlap;
          p.vx += Math.cos(pushAng) * 165;
          p.vy += Math.sin(pushAng) * 165;
          continue;
        }

        if (shopCost > 0) this.coins -= shopCost;

        if (p.kind === 'coin') { this.coins += 1; soundEngine.playCoin(); }
        else if (p.kind === 'coin5') { this.coins += 5; soundEngine.playCoin(); }
        else if (p.kind === 'key') { this.keys += 1; soundEngine.playPickup(0); }
        else if (p.kind === 'bomb') { this.bombs += 1; soundEngine.playPickup(0); }
        else if (p.kind === 'heart') {
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 2);
          soundEngine.playPickup(0);
        } else if (p.kind === 'half_heart') {
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 1);
          soundEngine.playPickup(0);
        } else if (p.kind === 'soul_heart') {
          this.stats.soulHp = Math.min(16, this.stats.soulHp + 2);
          soundEngine.playPickup(1);
        } else if (p.kind === 'battery') {
          if (this.activeItem && this.activeCharges < (this.activeItem.maxCharges ?? 4)) {
            this.activeCharges = this.activeItem.maxCharges ?? 4;
            this.floatingTexts.push({
              x: this.px,
              y: this.py - 26,
              vy: -36,
              text: 'ЗАРЯД 100%',
              color: '#10B981',
              life: 0.9,
              maxLife: 0.9,
              scale: 1.05,
            });
          } else {
            this.overdriveTimer = Math.max(this.overdriveTimer, 4.5);
            this.floatingTexts.push({
              x: this.px,
              y: this.py - 26,
              vy: -36,
              text: 'ФОРСАЖ!',
              color: '#06B6D4',
              life: 0.9,
              maxLife: 0.9,
              scale: 1.05,
            });
          }
          soundEngine.playPickup(1);
        } else if (p.kind === 'consumable' && p.item) {
          this.consumable = p.item;
          soundEngine.playPickup(1);
          this.showToast(p.item.name, p.item.description, p.item.rarity, p.item.color, 'Розхідник (F)');
        }
        pickups.splice(i, 1);
        this.emitHud();
      }
    }

    // Item Pedestals (supports coin cost, Black Market heart/shield cost, and HQ exclusive drop!)
    for (const ped of this.room.pedestals) {
      if (ped.taken) continue;
      if (this.hqDropTimer > 0.25 && this.room.type === 'angel') continue;
      if (Math.hypot(this.px - ped.x, this.py - ped.y) < this.pRadius + 20) {
        if (ped.cost > 0 && this.coins < ped.cost) continue;
        if (ped.heartCost > 0) {
          const hpCost = ped.heartCost * 2;
          if (hero.onlySoulHearts) {
            if (this.stats.soulHp <= hpCost) continue;
            this.stats.soulHp -= hpCost;
          } else {
            if (this.stats.maxHp <= hpCost) continue;
            this.stats.maxHp -= hpCost;
            this.stats.hp = Math.min(this.stats.hp, this.stats.maxHp);
          }
          this.devilItemsTaken += 1;
          soundEngine.playHurt();
        } else if (ped.cost > 0) {
          this.coins -= ped.cost;
        }
        if (ped.pool === 'angel') {
          this.angelItemsTaken += 1;
        }
        ped.taken = true;
        // Exclusive group (e.g., Штаб командування: pick 1 of 2!)
        if (ped.exclusiveGroup !== undefined) {
          for (const other of this.room.pedestals) {
            if (other.id !== ped.id && other.exclusiveGroup === ped.exclusiveGroup && !other.taken) {
              other.taken = true;
              this.spawnRing(other.x, other.y, '#94A3B8', 28);
            }
          }
        }
        this.collectItem(ped.item);
      }
    }
  }

  private triggerVictoryEnding(): void {
    this.victoryRun = true;
    this.state = 'GAME_OVER';

    // Determine one of 6 unique endings!
    if (this.devilItemsTaken >= 2) {
      this.endingTitle = 'Тіньовий Контрабандист';
      this.endingDesc = 'Ти уклав угоди на Чорному ринку й розгромив «Моноліт» ціною власної броні.';
    } else if (this.angelItemsTaken >= 1) {
      this.endingTitle = 'Герой Штабу';
      this.endingDesc = 'Підтримка Штабу командування провела тебе крізь усі 4 зони та 8 поверхів.';
    } else if (this.secretsFound >= 2) {
      this.endingTitle = 'Секретний Картограф';
      this.endingDesc = 'Ти розкрив таємні стіни укріплень і знайшов заховані арсенали.';
    } else if (this.q0ItemsTaken >= 1) {
      this.endingTitle = 'Проклятий Виживальщик';
      this.endingDesc = 'Навіть зі згубним предметом Q0 ти вирвав перемогу!';
    } else if (this.runTime < 420) {
      this.endingTitle = 'Швидкісний Ас';
      this.endingDesc = 'Блискавичний штурм! Усі 8 поверхів пройдено швидше ніж за 7 хвилин.';
    } else {
      this.endingTitle = 'Чемпіон Кампанії';
      this.endingDesc = 'Класична перемога! Фінальний Титан «Моноліт» знищений.';
    }

    // Save unlocked ending in localStorage
    try {
      const raw = localStorage.getItem('tanchiki_endings');
      const unlocked: string[] = raw ? JSON.parse(raw) : [];
      if (!unlocked.includes(this.endingTitle)) {
        unlocked.push(this.endingTitle);
        localStorage.setItem('tanchiki_endings', JSON.stringify(unlocked));
      }
    } catch {
      // ignore
    }

    soundEngine.playVictory(true);
    soundEngine.setMusicMood('menu');
    this.callbacks.onStateChange(this.state);
    this.emitHud();
  }

  private collectItem(item: RogueliteItem): void {
    this.collectedItems.push(item);
    if (item.quality === 0) this.q0ItemsTaken += 1;
    const hero = this.getHero();
    const s = item.stats;
    if (s.maxHp) {
      if (hero.onlySoulHearts) {
        this.stats.soulHp = Math.min(16, this.stats.soulHp + Math.max(1, s.maxHp) * 2);
      } else {
        this.stats.maxHp = Math.max(2, this.stats.maxHp + s.maxHp * 2);
        if (this.stats.hp > this.stats.maxHp) this.stats.hp = this.stats.maxHp;
      }
    }
    if (s.heal) {
      if (hero.onlySoulHearts) {
        this.stats.soulHp = Math.min(16, this.stats.soulHp + Math.ceil(s.heal * 0.5));
      } else {
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + s.heal);
      }
    }
    if (s.soulHearts) this.stats.soulHp = Math.min(16, this.stats.soulHp + s.soulHearts);
    if (s.damage) this.stats.damage = Math.max(0.6, this.stats.damage + s.damage);
    if (s.damageMult) this.stats.damage = Math.max(0.6, this.stats.damage * (1 + s.damageMult));
    if (s.fireRate) this.stats.fireRate = Math.min(12, this.stats.fireRate + s.fireRate);
    if (s.moveSpeed) this.stats.moveSpeed = Math.min(390, Math.max(120, this.stats.moveSpeed + s.moveSpeed));
    if (s.bulletSpeed) this.stats.bulletSpeed = Math.min(720, Math.max(220, this.stats.bulletSpeed + s.bulletSpeed));
    if (s.bulletSize) this.stats.bulletSize = Math.min(14, this.stats.bulletSize + s.bulletSize);
    if (s.range) this.stats.range = Math.min(4.5, this.stats.range + s.range);
    if (s.ricochet) this.stats.ricochet = Math.min(8, this.stats.ricochet + s.ricochet);
    if (s.critChance) this.stats.critChance = Math.min(0.85, this.stats.critChance + s.critChance);
    if (s.armor) this.stats.armor = Math.min(0.6, this.stats.armor + s.armor);
    if (s.luck) this.stats.luck += s.luck;
    if (s.extraShots) this.stats.extraShots = Math.min(6, this.stats.extraShots + s.extraShots);
    if (s.coins) this.coins += s.coins;
    if (s.keys) this.keys += s.keys;
    if (s.bombs) this.bombs += s.bombs;
    if (s.pierce) this.stats.pierce = true;
    if (s.homing) this.stats.homing = true;
    if (s.explosive) this.stats.explosive = true;
    if (s.freeze) this.stats.freeze = true;
    if (s.burn) this.stats.burn = true;
    if (s.vampirism) this.stats.vampirism = true;
    if (s.chainLightning) this.stats.chainLightning = true;
    if (s.laserSight) this.stats.laserSight = true;
    if (s.rangefinder) this.stats.rangefinder = true;
    if (s.ricochetSight) this.stats.ricochetSight = true;
    if (s.magnet) this.stats.magnet = true;
    if (s.orbitalShield) this.stats.orbitalShield = true;
    if (s.giantShot) this.stats.giantShot = true;
    if (s.splitShot) this.stats.splitShot = true;
    if (s.flying) this.stats.flying = true;
    if (s.spectral) this.stats.spectral = true;
    if (s.continuum) this.stats.continuum = true;
    if (s.shieldingBullets) this.stats.shieldingBullets = true;
    if (s.deflectingBullets) this.stats.deflectingBullets = true;
    if (s.stickyBullets) this.stats.stickyBullets = true;
    if (s.multiDirectional) this.stats.multiDirectional = true;
    if (s.mergingBullets) this.stats.mergingBullets = true;
    if (s.enemyRicochet) this.stats.enemyRicochet = true;
    if (s.bouncingFloor) this.stats.bouncingFloor = true;
    if (s.boomerang) this.stats.boomerang = true;
    if (s.orbitalBullets) this.stats.orbitalBullets = true;
    if (s.beamAlignment) this.stats.beamAlignment = true;
    if (s.remoteControl) this.stats.remoteControl = true;
    if (s.inFlightSteering) this.stats.inFlightSteering = true;
    if (s.antiGravity) this.stats.antiGravity = true;
    if (s.wavePath) this.stats.wavePath = true;
    if (s.dynamicScaling) this.stats.dynamicScaling = true;
    if (s.floatingBumping) this.stats.floatingBumping = true;
    if (s.auraChain) this.stats.auraChain = true;
    if (s.lobbingSplash) this.stats.lobbingSplash = true;
    if (s.laserBeam) this.stats.laserBeam = true;
    if (s.fireRateMult) this.stats.fireRate = Math.min(12, Math.max(0.45, this.stats.fireRate * (1 + s.fireRateMult)));
    const traverseDelta = (s.turretTraverse ?? 0) + (s.turretTurnMult ?? 0);
    if (traverseDelta) {
      this.stats.turretTraverse = Math.min(3.5, Math.max(0.35, this.stats.turretTraverse + traverseDelta));
      this.stats.turretTurnMult = this.stats.turretTraverse;
    }
    if (s.brimstoneLaser) this.stats.brimstoneLaser = true;
    if (s.steelKatana) this.stats.steelKatana = true;
    if (s.colossusShot) this.stats.colossusShot = true;
    if (s.capMaxRedHearts) {
      this.stats.capMaxRedHearts = this.stats.capMaxRedHearts > 0
        ? Math.min(this.stats.capMaxRedHearts, s.capMaxRedHearts)
        : s.capMaxRedHearts;
    }
    if (this.stats.capMaxRedHearts > 0 && !hero.onlySoulHearts) {
      const capUnits = this.stats.capMaxRedHearts * 2;
      if (this.stats.maxHp > capUnits) this.stats.maxHp = capUnits;
      if (this.stats.hp > this.stats.maxHp) this.stats.hp = this.stats.maxHp;
    }
    if (s.microFactory) {
      this.stats.microFactory = true;
      this.microFactoryTimer = Math.min(this.microFactoryTimer, 2.5);
    }
    if (s.overchargedCapacitor) this.stats.overchargedCapacitor = true;
    if (s.nervousSpread) this.stats.nervousSpread = true;
    if (s.disableDroneAutoAim) this.stats.disableDroneAutoAim = true;
    if (s.homingRocket) {
      this.stats.homingRocket = true;
      this.stats.homing = true;
      this.stats.explosive = true;
    }
    // New 800-item catalog stats
    if (s.fearChance) this.stats.fearChance = Math.min(0.85, this.stats.fearChance + s.fearChance);
    if (s.charmChance) this.stats.charmChance = Math.min(0.7, this.stats.charmChance + s.charmChance);
    if (s.blindChance) this.stats.blindChance = Math.min(0.85, this.stats.blindChance + s.blindChance);
    if (s.corrosiveChance) this.stats.corrosiveChance = Math.min(0.95, this.stats.corrosiveChance + s.corrosiveChance);
    if (s.gravTrap) this.stats.gravTrap = true;
    if (s.midasChance) this.stats.midasChance = Math.min(0.75, this.stats.midasChance + s.midasChance);
    if (s.stunChance) this.stats.stunChance = Math.min(0.75, this.stats.stunChance + s.stunChance);
    if (s.radAura) this.stats.radAura = true;
    if (s.sawOrbital) this.stats.sawOrbital = true;
    if (s.medicDrone) this.stats.medicDrone = true;
    if (s.laserDrone) this.stats.laserDrone = true;
    if (s.xraySecret) {
      this.stats.xraySecret = true;
      for (const r of this.floor.rooms.values()) {
        if (r.type === 'secret' || r.type === 'super_secret') r.revealedOnMap = true;
      }
    }
    if (s.vipDiscount) {
      this.stats.vipDiscount = true;
      for (const r of this.floor.rooms.values()) {
        if (r.type === 'shop') {
          for (const ped of r.pedestals) {
            if (ped.cost > 1) ped.cost = Math.max(1, Math.round(ped.cost * 0.5));
          }
        }
      }
    }
    if (s.freeDoorsOnZeroKeys) this.stats.freeDoorsOnZeroKeys = true;
    if (s.extraLife) {
      this.stats.extraLife = true;
      this.extraLivesLeft += 1;
    }
    if (s.compassBossShop) {
      this.stats.compassBossShop = true;
      for (const r of this.floor.rooms.values()) {
        if (r.type === 'boss' || r.type === 'shop' || r.type === 'treasure') r.revealedOnMap = true;
      }
    }
    if (s.lightConeMult) this.stats.lightConeMult = Math.min(3.0, this.stats.lightConeMult + s.lightConeMult);
    if (s.thermalVision) this.stats.thermalVision = true;
    if (s.glowingCasings) this.stats.glowingCasings = true;
    if (s.antiConfusion) this.stats.antiConfusion = true;
    if (s.antiBlindness) this.stats.antiBlindness = true;
    if (s.hullDetector) this.stats.hullDetector = true;
    if (s.nightOps) this.stats.nightOps = true;
    if (s.lightTracers) this.stats.lightTracers = true;
    if (s.wallBreakerMult) this.stats.wallBreakerMult = Math.min(5.0, this.stats.wallBreakerMult + s.wallBreakerMult);
    if (s.wallShrapnel) this.stats.wallShrapnel = true;
    if (s.bulldozerRam) this.stats.bulldozerRam = true;
    if (s.debrisVacuum) this.stats.debrisVacuum = true;
    if (s.armorCutter) this.stats.armorCutter = true;
    if (s.wallResonator) this.stats.wallResonator = true;
    if (s.stoneSkin) this.stats.stoneSkin = true;
    if (s.rearTurret) this.stats.rearTurret = true;
    if (s.flickBonus) this.stats.flickBonus = true;
    if (s.frontalArmor) this.stats.frontalArmor = true;
    if (s.fanTurret) this.stats.fanTurret = true;
    if (s.flywheelBonus) {
      this.stats.flywheelBonus = true;
      if (this.stats.turretTraverse > 1.5) this.stats.fireRate = Math.min(12, this.stats.fireRate + 0.45);
    }
    if (s.equalReverse) this.stats.equalReverse = true;
    if (s.fieldCook) this.stats.fieldCook = true;
    if (s.dieselTurbo) this.stats.dieselTurbo = true;
    if (s.minePusher) this.stats.minePusher = true;
    if (s.smokeOnLowHp) this.stats.smokeOnLowHp = true;
    if (s.chargePer5Kills) this.stats.chargePer5Kills = true;

    if (item.category === 'active') {
      this.activeItem = item;
      this.activeCharges = item.maxCharges || 1;
    }

    this.recomputeTransformations();
    this.recomputeSynergies();
    const rIdx = ['common', 'uncommon', 'rare', 'epic', 'legendary'].indexOf(item.rarity);
    soundEngine.playPickup(rIdx);
    this.spawnRing(this.px, this.py, RARITY_META[item.rarity].border, 52);
    this.showToast(item.name, item.description, item.rarity, item.color, CATEGORY_LABELS[item.category]);
    this.emitHud();
  }

  /** Block H: Compute active modular attack synergies */
  private recomputeSynergies(): void {
    const s = this.stats;
    const next: string[] = [];
    if (s.laserBeam && s.lobbingSplash) next.push('Орбітальний удар');
    if (s.laserBeam && s.homing) next.push('Адаптивний лазер');
    if (s.laserBeam && s.ricochet > 0) next.push('Призматичний лазер');
    if (s.lobbingSplash && s.homing) next.push('Керований міномет');
    if (s.burn && s.freeze) next.push('Термошок');
    if ((s.explosive || s.homingRocket) && s.extraShots >= 2) next.push('Касетний залп');
    if (s.pierce && s.ricochet > 0) next.push('Рикошет-пробій');

    for (const syn of next) {
      if (!this.activeSynergies.includes(syn)) {
        this.floatingTexts.push({
          x: this.px,
          y: this.py - 40,
          vy: -28,
          text: `СИНЕРГІЯ: ${syn.toUpperCase()}!`,
          color: '#F59E0B',
          life: 1.5,
          maxLife: 1.5,
          scale: 1.0,
        });
      }
    }
    this.activeSynergies = next;
  }

  private recomputeTransformations(): void {
    const items = this.collectedItems;
    const countMatch = (re: RegExp) => items.filter((it) => re.test(`${it.name} ${it.description}`)).length;
    const next: string[] = [];
    if (countMatch(/брон|щит|серц|hp|захист|панцир/i) >= 3) next.push('Броньовик');
    if (countMatch(/вогн|вибух|бомб|ракет|напалм|пал/i) >= 3) next.push('Вогнемет');
    if (countMatch(/кріо|лід|мороз|холод|швидк/i) >= 3) next.push('Кріо-Сталь');
    if (countMatch(/лазер|промін|блискав|електр|самонавід|радар/i) >= 3) next.push('Кібер-Ядро');

    for (const t of next) {
      if (!this.transformations.includes(t)) {
        this.showToast(`ТРАНСФОРМАЦІЯ: ${t.toUpperCase()}`, 'Корпус танка еволюціонував!', 'legendary', '#7C3AED', 'Еволюція');
      }
    }
    this.transformations = next;

    // Unlock autonomous companion drones based on collected item milestones
    const hasDrone = (k: 'gunner' | 'collector' | 'sapper') => this.drones.some((d) => d.kind === k);
    if (items.length >= 3 && !hasDrone('gunner')) {
      this.drones.push({ kind: 'gunner', angle: 0, x: this.px + 38, y: this.py, cooldown: 0.8 });
      this.showToast('ДРОН-КУЛЕМЕТНИК', 'Автономний помічник підтримує вогнем', 'rare', '#0284C7', 'Дрон');
    }
    if (items.length >= 5 && !hasDrone('collector')) {
      this.drones.push({ kind: 'collector', angle: Math.PI * 0.66, x: this.px - 38, y: this.py, cooldown: 0 });
      this.showToast('ДРОН-ІНКАСАТОР', 'Сам збирає монети, ключі та бомби', 'rare', '#D97706', 'Дрон');
    }
    if (items.length >= 7 && !hasDrone('sapper')) {
      this.drones.push({ kind: 'sapper', angle: Math.PI * 1.33, x: this.px, y: this.py + 38, cooldown: 5 });
      this.showToast('ДРОН-САПЕР', 'Періодично залишає міни позаду', 'epic', '#EA580C', 'Дрон');
    }
  }

  private updateDrones(dt: number): void {
    for (let i = 0; i < this.drones.length; i++) {
      const d = this.drones[i];
      d.angle += dt * (d.kind === 'collector' ? 1.8 : 2.3);
      d.cooldown -= dt;
      let tx = this.px + Math.cos(d.angle) * 44;
      let ty = this.py + Math.sin(d.angle) * 44;

      if (d.kind === 'collector') {
        const nearest = this.room.pickups.find(
          (p) => p.kind === 'coin' || p.kind === 'coin5' || p.kind === 'key' || p.kind === 'bomb'
        );
        if (nearest) {
          tx = nearest.x;
          ty = nearest.y;
          if (Math.hypot(d.x - nearest.x, d.y - nearest.y) < 18) {
            nearest.x = this.px;
            nearest.y = this.py;
          }
        }
      }

      d.x += (tx - d.x) * Math.min(1, dt * (d.kind === 'collector' ? 6.5 : 8));
      d.y += (ty - d.y) * Math.min(1, dt * (d.kind === 'collector' ? 6.5 : 8));

      if (d.kind === 'gunner' && d.cooldown <= 0 && this.room.enemies.length > 0 && this.bullets.length < this.MAX_BULLETS) {
        d.cooldown = 1.15;
        const a = this.turretAngle;
        this.bullets.push({
          id: this.nextId++,
          fromPlayer: true,
          x: d.x,
          y: d.y,
          vx: Math.cos(a) * 420,
          vy: Math.sin(a) * 420,
          radius: 4,
          damage: Math.max(0.8, this.stats.damage * 0.45),
          bounces: 0,
          maxBounces: 0,
          age: 0,
          maxAge: 1.4,
          color: '#0284C7',
          isCrit: false,
          pierce: false,
          hitIds: new Set(),
          homing: false,
          explosive: false,
          freeze: false,
          burn: false,
          chainLightning: false,
          splitShot: false,
          giant: false,
          trail: [{ x: d.x, y: d.y }],
        });
      } else if (d.kind === 'sapper' && d.cooldown <= 0 && this.combatLocked && this.placedBombs.length < 3) {
        d.cooldown = 6.5;
        this.placedBombs.push({
          id: this.nextId++,
          x: d.x,
          y: d.y,
          fuse: 1.6,
          maxFuse: 1.6,
          radius: 9,
          blastRadius: 88,
          fromPlayer: true,
        });
      }
    }
  }

  private updateAlliedMinions(dt: number): void {
    // Мікро-Завод: every 10s of active combat spawns an allied mini-tank!
    if (this.stats.microFactory && this.room.enemies.length > 0) {
      this.microFactoryTimer -= dt;
      if (this.microFactoryTimer <= 0) {
        this.microFactoryTimer = 10;
        if (this.alliedMinions.length < 3) {
          const a = Math.random() * Math.PI * 2;
          const sx = Math.max(this.floor.wallT + 20, Math.min(this.floor.roomW - this.floor.wallT - 20, this.px + Math.cos(a) * 34));
          const sy = Math.max(this.floor.wallT + 20, Math.min(this.floor.roomH - this.floor.wallT - 20, this.py + Math.sin(a) * 34));
          this.alliedMinions.push({
            id: this.nextId++,
            x: sx, y: sy, angle: this.turretAngle,
            hp: 4, maxHp: 4, cooldown: 0.4, life: 22,
          });
          this.spawnRing(sx, sy, '#10B981', 26);
          this.floatingTexts.push({
            x: sx, y: sy - 18, vy: -24, text: 'МІНІ-ТАНК!', color: '#10B981', life: 0.9, maxLife: 0.9, scale: 0.85,
          });
        }
      }
    }

    const groundMaze = {
      width: this.floor.roomW,
      height: this.floor.roomH,
      cols: 1,
      rows: 1,
      cellSize: 100,
      wallThickness: this.floor.wallT,
      vertical: [] as boolean[][],
      horizontal: [] as boolean[][],
      walls: this.cachedGroundWalls,
    };

    for (let i = this.alliedMinions.length - 1; i >= 0; i--) {
      const m = this.alliedMinions[i];
      m.life -= dt;
      m.cooldown -= dt;
      if (m.life <= 0 || m.hp <= 0) {
        this.spawnSparks(m.x, m.y, '#10B981', 8);
        this.alliedMinions.splice(i, 1);
        continue;
      }

      // Find target enemy (unless Проклята Матриця disables drone auto-aim)
      let target: EnemyState | null = null;
      let bestD = Infinity;
      if (!this.stats.disableDroneAutoAim) {
        for (const en of this.room.enemies) {
          const d = Math.hypot(en.x - m.x, en.y - m.y);
          if (d < bestD) { bestD = d; target = en; }
        }
      }

      let aimAng = this.turretAngle;
      if (target) {
        aimAng = Math.atan2(target.y - m.y, target.x - m.x);
        m.angle = turnTowardAngle(m.angle, aimAng, 6 * dt);
        const moveDist = bestD > 110 ? 115 : bestD < 70 ? -60 : 25;
        const res = resolveCircleWalls(m.x + Math.cos(m.angle) * moveDist * dt, m.y + Math.sin(m.angle) * moveDist * dt, 10, groundMaze);
        m.x = res.x;
        m.y = res.y;
      } else {
        const toP = Math.atan2(this.py - m.y, this.px - m.x);
        const dp = Math.hypot(this.px - m.x, this.py - m.y);
        m.angle = turnTowardAngle(m.angle, this.stats.disableDroneAutoAim ? this.turretAngle : toP, 5 * dt);
        if (dp > 56) {
          const res = resolveCircleWalls(m.x + Math.cos(toP) * 110 * dt, m.y + Math.sin(toP) * 110 * dt, 10, groundMaze);
          m.x = res.x;
          m.y = res.y;
        }
      }

      if (m.cooldown <= 0 && this.room.enemies.length > 0 && this.bullets.length < this.MAX_BULLETS) {
        m.cooldown = 0.85;
        const fireA = this.stats.disableDroneAutoAim ? this.turretAngle : aimAng;
        this.bullets.push({
          id: this.nextId++,
          fromPlayer: true,
          x: m.x + Math.cos(fireA) * 13,
          y: m.y + Math.sin(fireA) * 13,
          vx: Math.cos(fireA) * 430,
          vy: Math.sin(fireA) * 430,
          radius: 4,
          damage: Math.max(1.0, this.stats.damage * 0.55),
          bounces: 0,
          maxBounces: 0,
          age: 0,
          maxAge: 1.5,
          color: '#10B981',
          isCrit: false,
          pierce: false,
          hitIds: new Set(),
          homing: false,
          explosive: false,
          freeze: false,
          burn: false,
          chainLightning: false,
          splitShot: false,
          giant: false,
          trail: [{ x: m.x, y: m.y }],
        });
      }
    }
  }

  private drawAlliedMinions(ctx: CanvasRenderingContext2D): void {
    for (const m of this.alliedMinions) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-10, -9, 20, 4);
      ctx.fillRect(-10, 5, 20, 4);
      ctx.fillStyle = '#10B981';
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-9, -6.5, 18, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#059669';
      ctx.fillRect(2, -2, 11, 4);
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawDrones(ctx: CanvasRenderingContext2D): void {
    for (const d of this.drones) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.fillStyle = d.kind === 'gunner' ? '#0284C7' : d.kind === 'collector' ? '#D97706' : '#EA580C';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private showToast(name: string, desc: string, rarity: ItemRarity, color: string, category: string): void {
    this.pickupBanner = { name, desc, rarity, color, category };
    this.pickupBannerTimer = 2.8;
  }

  // ==================== FX HELPERS ====================
  private shake(dur: number, intensity: number): void {
    this.shakeTime = Math.max(this.shakeTime, dur);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private spawnRing(x: number, y: number, color: string, maxR: number): void {
    this.particles.push({
      x, y, vx: 0, vy: 0, size: maxR, color, life: 0.34, maxLife: 0.34,
      shape: 'ring', angle: 0, vAngle: 0, drag: 1,
    });
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    const scaled = Math.max(1, Math.round(count * this.particleScale));
    for (let i = 0; i < scaled; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 145;
      this.particles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 3.5, color,
        life: 0.25 + Math.random() * 0.22, maxLife: 0.45,
        shape: Math.random() < 0.4 ? 'rect' : 'circle',
        angle: Math.random() * 6, vAngle: (Math.random() - 0.5) * 10, drag: 0.9,
      });
    }
  }

  private stampTread(x: number, y: number, angle: number, glow: boolean): void {
    const tctx = this.trailCtx;
    const perpX = -Math.sin(angle);
    const perpY = Math.cos(angle);
    tctx.save();
    tctx.fillStyle = glow
      ? 'rgba(217, 119, 6, 0.30)'
      : this.graphicsMode === 'grim'
        ? 'rgba(20, 16, 12, 0.38)'
        : 'rgba(15, 23, 42, 0.14)';
    for (const side of [-1, 1]) {
      tctx.save();
      tctx.translate(x + perpX * 10.5 * side, y + perpY * 10.5 * side);
      tctx.rotate(angle);
      tctx.fillRect(-2, -2.5, 4, 5);
      tctx.restore();
    }
    tctx.restore();
  }

  private stampScorch(x: number, y: number, r: number): void {
    const tctx = this.trailCtx;
    const g = tctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(17,17,17,0.52)');
    g.addColorStop(0.6, 'rgba(51,65,85,0.25)');
    g.addColorStop(1, 'rgba(17,17,17,0)');
    tctx.fillStyle = g;
    tctx.beginPath();
    tctx.arc(x, y, r, 0, Math.PI * 2);
    tctx.fill();
  }

  private updateParticles(dt: number): void {
    for (let i = this.laserBeams.length - 1; i >= 0; i--) {
      this.laserBeams[i].life -= dt;
      if (this.laserBeams[i].life <= 0) this.laserBeams.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      if (p.shape !== 'ring') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy *= Math.pow(p.drag, dt * 60);
        p.angle += p.vAngle * dt;
      }
    }
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      this.lightningBolts[i].life -= dt;
      if (this.lightningBolts[i].life <= 0) this.lightningBolts.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  // ==================== RENDERING ====================
  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const loc = this.floor.location;

    const isGrim = this.graphicsMode === 'grim';
    const bfPal = getRogueliteBattlefieldPalette(this.floor.floorNumber);
    // Subtle graph paper backdrop outside room using floor biome palette
    ctx.fillStyle = isGrim ? bfPal.craterInner : loc.outerBg;
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      const m = this.shakeIntensity * (this.shakeTime / 0.3);
      sx = (Math.random() - 0.5) * 2 * m;
      sy = (Math.random() - 0.5) * 2 * m;
    }
    if (this.transitionTimer > 0) {
      const t = this.transitionTimer / 0.24;
      sx += this.transitionDirX * t * 90;
      sy += this.transitionDirY * t * 90;
    }

    ctx.translate(this.offsetX + sx, this.offsetY + sy);
    ctx.scale(this.scale, this.scale);

    const { roomW, roomH, wallT, doorW } = this.floor;
    const outer = buildOuterWallsForRoom(this.room, roomW, roomH, wallT, doorW);

    // 1. Location-Themed Textured Floor (bright blueprint OR cached detailed Battlefield mode!)
    if (isGrim) {
      const key = `${this.floor.floorNumber}_${this.room.id}`;
      if (!this.bfFloorCanvas || this.bfFloorKey !== key) {
        if (!this.bfFloorCanvas) {
          this.bfFloorCanvas = document.createElement('canvas');
        }
        this.bfFloorCanvas.width = roomW;
        this.bfFloorCanvas.height = roomH;
        const bctx = this.bfFloorCanvas.getContext('2d');
        if (bctx) {
          let roomSeed = this.floor.floorNumber * 10007;
          for (let i = 0; i < this.room.id.length; i++) {
            roomSeed = (roomSeed * 31 + this.room.id.charCodeAt(i)) | 0;
          }
          paintBattlefieldFloor(
            bctx,
            roomW,
            roomH,
            TILE_SIZE,
            [...outer, ...this.room.walls],
            bfPal,
            Math.abs(roomSeed) + 17
          );
        }
        this.bfFloorKey = key;
      }
      ctx.drawImage(this.bfFloorCanvas, 0, 0);

      // Subtle atmospheric tint for Angel / Devil sanctums
      if (this.room.type === 'angel') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.fillRect(0, 0, roomW, roomH);
      } else if (this.room.type === 'devil') {
        ctx.fillStyle = 'rgba(185, 28, 28, 0.22)';
        ctx.fillRect(0, 0, roomW, roomH);
      }
    } else {
      ctx.fillStyle = this.room.type === 'angel'
        ? '#F0F9FF'
        : this.room.type === 'devil'
          ? '#FEF2F2'
          : loc.floorBg;
      ctx.fillRect(0, 0, roomW, roomH);

      // Subtle alternating blueprint tile tint for tactile depth
      ctx.fillStyle = loc.floorBgAlt;
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 15; c++) {
          if ((r + c) % 2 === 0) {
            ctx.fillRect(GRID_ORIGIN_X + c * TILE_SIZE, GRID_ORIGIN_Y + r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          }
        }
      }

      // Subtle outer floor vignette frame
      ctx.strokeStyle = `${loc.accent}22`;
      ctx.lineWidth = 24;
      ctx.strokeRect(wallT + 12, wallT + 12, roomW - wallT * 2 - 24, roomH - wallT * 2 - 24);

      // Minor grid
      ctx.strokeStyle = loc.minorGrid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= roomW; x += 28) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, roomH); }
      for (let y = 0; y <= roomH; y += 28) { ctx.moveTo(0, y + 0.5); ctx.lineTo(roomW, y + 0.5); }
      ctx.stroke();

      // Major grid
      ctx.strokeStyle = loc.majorGrid;
      ctx.beginPath();
      for (let x = 0; x <= roomW; x += 112) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, roomH); }
      for (let y = 0; y <= roomH; y += 112) { ctx.moveTo(0, y + 0.5); ctx.lineTo(roomW, y + 0.5); }
      ctx.stroke();
    }

    // Location-specific floor decals / decor
    this.drawFloorDecor(ctx, loc);

    // Training Ground center target ring decal on start room
    if (this.room.type === 'start' && this.floor.floorNumber === 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.14)';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(roomW / 2, roomH / 2, 110, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(roomW / 2, roomH / 2, 62, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Subtle room title stencil for special rooms / start room
    ctx.save();
    ctx.fillStyle = isGrim ? 'rgba(226, 232, 240, 0.56)' : 'rgba(100, 116, 139, 0.36)';
    ctx.font = '700 17px "Rubik", sans-serif';
    ctx.textAlign = 'center';
    if (this.room.type === 'start') {
      ctx.fillText(
        `${loc.name} · Поверх ${this.floor.floorNumber}/${FINAL_BOSS_FLOOR}`,
        roomW / 2,
        64
      );
      if (this.floor.floorNumber === 1) {
        const shiftHint = this.getHero().phaseShift ? 'Shift — фаз. ривок · E — міна' : 'Shift/E — міна';
        ctx.fillText(`WASD — рух · Миша/Пробіл — вогонь · ${shiftHint} · Q — активка · F — розхідник`, roomW / 2, roomH - 64);
      }
    } else if (this.room.type === 'angel') {
      ctx.fillStyle = 'rgba(2, 132, 199, 0.58)';
      ctx.fillText('ШТАБ КОМАНДУВАННЯ — скидання вантажу (оберіть 1 дар)', roomW / 2, 72);
    } else if (this.room.type === 'devil') {
      ctx.fillStyle = 'rgba(153, 27, 27, 0.62)';
      ctx.fillText('ЧОРНИЙ РИНОК — контрабанда за контейнери броні', roomW / 2, 72);
    } else if (this.room.type === 'challenge') {
      ctx.fillStyle = 'rgba(185, 28, 28, 0.58)';
      ctx.fillText(`АРЕНА ВИПРОБУВАНЬ — залишилось хвиль: ${(this.room.challengeWavesLeft ?? 0) + (this.room.cleared ? 0 : 1)}`, roomW / 2, 72);
    } else if (this.room.type === 'sacrifice') {
      ctx.fillStyle = 'rgba(2, 132, 199, 0.6)';
      ctx.fillText('БЛОКПОСТ — арсенал та трофеї за ключем', roomW / 2, 72);
    } else if (this.room.type === 'super_secret') {
      ctx.fillStyle = 'rgba(124, 58, 237, 0.6)';
      ctx.fillText('СУПЕР-СЕКРЕТНИЙ БУНКЕР', roomW / 2, 72);
    } else if (this.room.type === 'ultra_secret') {
      ctx.fillStyle = 'rgba(225, 29, 72, 0.68)';
      ctx.fillText('УЛЬТРА-СЕКРЕТНИЙ АРХІВ', roomW / 2, 72);
    } else if (this.room.type === 'orbital_beacon') {
      ctx.fillStyle = 'rgba(14, 165, 233, 0.65)';
      ctx.fillText('ОРБІТАЛЬНИЙ МАЯК · ОБСЕРВАТОРІЯ', roomW / 2, 72);
    } else if (this.room.type === 'archive') {
      ctx.fillStyle = 'rgba(217, 119, 6, 0.65)';
      ctx.fillText('ШТАБНА БІБЛІОТЕКА — оберіть креслення', roomW / 2, 72);
    } else if (this.room.type === 'minefield') {
      ctx.fillStyle = 'rgba(234, 88, 12, 0.65)';
      ctx.fillText('МІНОВАНА ЗОНА — обережно з бочками!', roomW / 2, 72);
    } else if (this.room.type === 'mini_boss') {
      ctx.fillStyle = 'rgba(220, 38, 38, 0.65)';
      ctx.fillText('ЗАСІДКА МІНІ-БОСА', roomW / 2, 72);
    }
    ctx.restore();

    // 2. Persistent tread marks & scorch craters
    ctx.drawImage(this.trailCanvas, 0, 0);

    // 3. Boss room trapdoor hatch & Floor 2/6/8 Special Portals!
    const drawPortal = (px: number, py: number, rim: string, core: string, label: string) => {
      ctx.save();
      ctx.fillStyle = core;
      ctx.strokeStyle = rim;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(px, py, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = `${rim}AA`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 19 + Math.sin(this.runTime * 5) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = rim;
      ctx.font = '800 11px "Rubik", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, px, py + 46);
      ctx.restore();
    };

    if (this.room.trapdoorOpen) {
      const cx = roomW / 2;
      const cy = roomH / 2;
      ctx.save();
      ctx.fillStyle = '#111111';
      ctx.strokeStyle = this.room.endgamePortalOpen ? '#FACC15' : '#D97706';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, 34 - i * 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#FBBF24';
      ctx.font = '700 12px "Rubik", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        this.room.endgamePortalOpen ? 'ЕВАКУАЦІЯ (ПЕРЕМОГА)' : `ПОВЕРХ ${this.floor.floorNumber + 1}`,
        cx,
        cy + 52
      );
      ctx.restore();
    }
    if (this.room.hqPortalOpen && this.floor.specialRoomId) {
      drawPortal(roomW / 2 + 195, roomH / 2 - 115, '#38BDF8', '#0C4A6E', 'ШТАБ / РИНОК');
    }
    if (this.room.bossRushPortalOpen) {
      drawPortal(roomW / 2 - 195, roomH / 2 - 115, '#F87171', '#450A0A', 'ФІНАЛЬНИЙ РИВОК');
    }
    if (this.room.endgamePortalOpen) {
      drawPortal(roomW / 2 - 205, roomH / 2 - 95, '#C084FC', '#2E1065', 'ПОЛІГОН БЕЗОДНІ (50+)');
      drawPortal(roomW / 2 + 205, roomH / 2 - 95, '#22D3EE', '#083344', 'ДЗЕРКАЛЬНИЙ РЕЙД');
    }

    // 4. Doorway frames & lock indicators
    this.drawDoors(ctx, roomW, roomH, wallT, doorW);

    // 4.5. Draw RAVINE tiles BELOW treads/puddles/entities
    for (const tile of this.room.tiles) {
      if (tile.kind === 'ravine') this.drawRoomTile(ctx, tile);
    }

    // 4.55. Persistent floor debris rubble from destructible voxel walls
    drawDebrisParticles(ctx, this.room.debris, this.graphicsMode === 'grim');

    // 4.6. Hazard Puddles (acid & fire) + Telegraphed Mortar Strike Rings
    this.drawPuddlesAndMortars(ctx);

    // 4.65. Biome Interactive Props & Floor Traps (conveyors, teleporters, buttons, spikes, saws, flames, lasers)
    this.drawRoomTrapsAndInteractives(ctx);

    // 5. Hard wall shadows + Crates
    ctx.fillStyle = this.graphicsMode === 'grim' ? 'rgba(2, 6, 23, 0.34)' : 'rgba(15, 23, 42, 0.16)';
    for (const tile of this.room.tiles) {
      if (tile.kind !== 'ravine') {
        const off = tile.kind === 'pillar' ? 8 : 5;
        if (tile.voxel) {
          drawVoxelWallShadow(ctx, tile.voxel, tile.x, tile.y, tile.w, tile.h, off);
        } else {
          ctx.fillRect(tile.x + off, tile.y + off, tile.w, tile.h);
        }
      }
    }
    for (const w of this.room.walls) ctx.fillRect(w.x + 4, w.y + 4, w.w, w.h);

    for (const c of this.room.crates) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = 'rgba(15,23,42,0.16)';
      ctx.fillRect(-c.size / 2 + 3, -c.size / 2 + 3, c.size, c.size);
      ctx.fillStyle = c.kind === 'barrel' ? '#DC2626' : '#D97706';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-c.size / 2, -c.size / 2, c.size, c.size, c.kind === 'barrel' ? 12 : 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.6;
      if (c.kind === 'crate') {
        ctx.beginPath();
        ctx.moveTo(-c.size / 2 + 4, -c.size / 2 + 4);
        ctx.lineTo(c.size / 2 - 4, c.size / 2 - 4);
        ctx.moveTo(c.size / 2 - 4, -c.size / 2 + 4);
        ctx.lineTo(-c.size / 2 + 4, c.size / 2 - 4);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Pedestals & Pickups
    for (const ped of this.room.pedestals) this.drawPedestal(ctx, ped);
    for (const p of this.room.pickups) this.drawPickup(ctx, p);

    // 7. Placed bombs (Isaac mines)
    for (const b of this.placedBombs) this.drawBomb(ctx, b);

    // 8. Dynamic aim sight that adapts to tank class & ALL active attack modifiers!
    this.drawPlayerAimSight(ctx);

    // 9. Enemies
    for (const e of this.room.enemies) this.drawEnemy(ctx, e);

    // 10. Player Tank + Companion Drones + Allied Mini-Tanks + Katana Slash Arcs
    this.drawPlayer(ctx);
    this.drawDrones(ctx);
    this.drawAlliedMinions(ctx);
    for (const ks of this.katanaSlashes) {
      const a = Math.max(0, ks.life / ks.maxLife);
      ctx.save();
      ctx.translate(ks.x, ks.y);
      ctx.rotate(ks.angle);
      ctx.strokeStyle = `rgba(226, 232, 240, ${a * 0.92})`;
      ctx.lineWidth = 14 * a;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, ks.radius * (0.86 + (1 - a) * 0.14), -1.65, 1.65);
      ctx.stroke();
      ctx.strokeStyle = `rgba(244, 63, 94, ${a * 0.65})`;
      ctx.lineWidth = 4 * a;
      ctx.beginPath();
      ctx.arc(0, 0, ks.radius * 0.72, -1.5, 1.5);
      ctx.stroke();
      ctx.restore();
    }

    // 11. Bullets, Orbital Strike Beacons & fading laser beams
    for (const os of this.orbitalStrikes) {
      const prog = 1 - Math.max(0, os.delay / os.maxDelay);
      ctx.save();
      ctx.strokeStyle = os.color;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(os.x, os.y, os.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = `${os.color}26`;
      ctx.beginPath();
      ctx.arc(os.x, os.y, os.radius * prog, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `${os.color}88`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(os.x, -40);
      ctx.lineTo(os.x, os.y);
      ctx.stroke();
      ctx.restore();
    }

    for (const b of this.bullets) if (!b.lobbing) this.drawBullet(ctx, b);
    for (const beam of this.laserBeams) {
      const a = Math.max(0, beam.life / beam.maxLife);
      const bw = beam.width ?? 6;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = a * 0.42;
      ctx.strokeStyle = beam.color;
      ctx.lineWidth = (bw * 2.3) * a;
      ctx.beginPath(); ctx.moveTo(beam.x1, beam.y1); ctx.lineTo(beam.x2, beam.y2); ctx.stroke();
      ctx.globalAlpha = a * 0.92;
      ctx.strokeStyle = beam.color;
      ctx.lineWidth = bw * a;
      ctx.beginPath(); ctx.moveTo(beam.x1, beam.y1); ctx.lineTo(beam.x2, beam.y2); ctx.stroke();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.2, bw * 0.36 * a);
      ctx.beginPath(); ctx.moveTo(beam.x1, beam.y1); ctx.lineTo(beam.x2, beam.y2); ctx.stroke();
      ctx.restore();
    }

    // 12. Location-Themed Solid Beveled Outer Walls + Rich Tile Obstacles + Cracked Secret Wall Indicator
    if (isGrim) {
      for (const w of outer) drawBattlefieldWall(ctx, w, bfPal);
    } else {
      for (const w of outer) {
        ctx.fillStyle = loc.wallColor;
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = loc.wallHighlight;
        ctx.fillRect(w.x, w.y, w.w, Math.min(4, w.h));
      }
    }
    for (const tile of this.room.tiles) {
      if (tile.kind !== 'ravine') this.drawRoomTile(ctx, tile);
    }
    if (isGrim) {
      for (const w of this.room.walls) drawBattlefieldWall(ctx, w, bfPal);
    } else {
      ctx.fillStyle = loc.wallColor;
      for (const w of this.room.walls) ctx.fillRect(w.x, w.y, w.w, w.h);
    }

    if (this.room.secretWallDir && !this.room.secretRevealed) {
      this.drawSecretCrackHint(ctx, this.room.secretWallDir, roomW, roomH, wallT);
    }

    // 12b. Airborne lobbing mortar shells flying OVER interior walls!
    for (const b of this.bullets) if (b.lobbing) this.drawBullet(ctx, b);

    // 13. Lightning Bolts, Particles, Floating Text
    for (const bolt of this.lightningBolts) {
      ctx.save();
      ctx.globalAlpha = bolt.life / bolt.maxLife;
      ctx.strokeStyle = bolt.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      bolt.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.restore();
    }
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);

    // Draw glowing casings (603 Аварійний Маяк) & spinning saw orbital (306)
    for (const c of this.glowingCasingsList) {
      const a = Math.min(1, c.life / 2);
      ctx.save();
      ctx.fillStyle = `rgba(250, 204, 21, ${a})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (this.stats.sawOrbital) {
      const sx = this.px + Math.cos(this.sawOrbitalAngle) * 44;
      const sy = this.py + Math.sin(this.sawOrbitalAngle) * 44;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.runTime * 12);
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Atmospheric drifting dust/embers & soft radial vignette in Battlefield mode
    if (isGrim) {
      drawBattlefieldAtmosphere(ctx, roomW, roomH, this.runTime, bfPal.dust);
      const grad = ctx.createRadialGradient(this.px, this.py, 150, roomW / 2, roomH / 2, 720);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(6,8,5,0.5)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, roomW, roomH);
    }

    // === CURSE OF BLACKOUT (Темрява): Offscreen Dynamic Lighting Canvas ===
    if (this.floor.curse === 'blackout') {
      this.renderBlackoutLighting(ctx, roomW, roomH);
    }

    ctx.restore();
  }

  private renderBlackoutLighting(ctx: CanvasRenderingContext2D, roomW: number, roomH: number): void {
    const lctx = this.lightCtx;
    if (this.lightCanvas.width !== roomW || this.lightCanvas.height !== roomH) {
      this.lightCanvas.width = roomW;
      this.lightCanvas.height = roomH;
    }
    lctx.save();
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, roomW, roomH);
    lctx.fillStyle = 'rgba(2, 6, 18, 0.94)';
    lctx.fillRect(0, 0, roomW, roomH);

    lctx.globalCompositeOperation = 'destination-out';

    const punchRadial = (x: number, y: number, r: number, strength = 1) => {
      const g = lctx.createRadialGradient(x, y, r * 0.12, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.65, `rgba(0,0,0,${strength * 0.55})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(x, y, r, 0, Math.PI * 2);
      lctx.fill();
    };

    // 1. Personal soft glow around player tank
    const coneMult = 1 + this.stats.lightConeMult;
    punchRadial(this.px, this.py, 68 * Math.min(1.5, coneMult), 0.96);

    // 2. Turret-mounted directional headlight cone!
    const coneLen = 280 * Math.min(2.6, coneMult);
    const coneHalfAngle = 0.44 * Math.min(1.55, 0.9 + coneMult * 0.25);
    const tipX = this.px + Math.cos(this.turretAngle) * coneLen;
    const tipY = this.py + Math.sin(this.turretAngle) * coneLen;
    const coneGrad = lctx.createLinearGradient(this.px, this.py, tipX, tipY);
    coneGrad.addColorStop(0, 'rgba(0,0,0,0.98)');
    coneGrad.addColorStop(0.7, 'rgba(0,0,0,0.68)');
    coneGrad.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = coneGrad;
    lctx.beginPath();
    lctx.moveTo(this.px, this.py);
    lctx.arc(this.px, this.py, coneLen, this.turretAngle - coneHalfAngle, this.turretAngle + coneHalfAngle);
    lctx.closePath();
    lctx.fill();

    // 3. Dynamic lights: explosions, muzzle flashes, fire puddles, barrels, glowing casings, tracers, laser beams & doors
    for (const fl of this.dynamicFlashes) {
      const a = Math.max(0, fl.life / fl.maxLife);
      punchRadial(fl.x, fl.y, fl.radius * (0.65 + a * 0.45), a);
    }
    for (const c of this.glowingCasingsList) {
      punchRadial(c.x, c.y, 72, Math.min(0.85, c.life / 2));
    }
    for (const b of this.bullets) {
      if (b.burn || b.explosive || this.stats.lightTracers || !b.fromPlayer) {
        punchRadial(b.x, b.y, this.stats.lightTracers && b.fromPlayer ? 76 : 44, 0.78);
      }
    }
    for (const beam of this.laserBeams) {
      lctx.strokeStyle = 'rgba(0,0,0,0.85)';
      lctx.lineWidth = 42;
      lctx.lineCap = 'round';
      lctx.beginPath();
      lctx.moveTo(beam.x1, beam.y1);
      lctx.lineTo(beam.x2, beam.y2);
      lctx.stroke();
    }
    for (const p of this.room.puddles) {
      if (p.kind === 'fire') punchRadial(p.x, p.y, p.radius * 2.1, 0.85);
    }
    for (const c of this.room.crates) {
      if (c.kind === 'barrel') punchRadial(c.x, c.y, 52, 0.55);
    }
    for (const ped of this.room.pedestals) {
      if (!ped.taken) punchRadial(ped.x, ped.y - 12, 68, 0.72);
    }
    // Subtle lantern glow at open doorways so exits remain readable
    const { wallT } = this.floor;
    if (this.room.doors.N) punchRadial(roomW / 2, wallT + 8, 56, 0.52);
    if (this.room.doors.S) punchRadial(roomW / 2, roomH - wallT - 8, 56, 0.52);
    if (this.room.doors.W) punchRadial(wallT + 8, roomH / 2, 56, 0.52);
    if (this.room.doors.E) punchRadial(roomW - wallT - 8, roomH / 2, 56, 0.52);

    lctx.restore();

    // Composite darkness overlay onto main canvas
    ctx.drawImage(this.lightCanvas, 0, 0);

    // Тепловізор (602): render glowing red thermal silhouettes of enemies ON TOP of darkness!
    if (this.stats.thermalVision) {
      ctx.save();
      for (const e of this.room.enemies) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.92)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawDoors(ctx: CanvasRenderingContext2D, w: number, h: number, wallT: number, doorW: number): void {
    const drawDoor = (dir: DoorDir, targetId: string) => {
      if (this.room.secretWallDir === dir && !this.room.secretRevealed) return;
      const target = this.floor.rooms.get(targetId);
      if (!target) return;

      const isKeyLocked = Boolean(target.lockedTreasure || target.lockedBlockpost);
      const isLocked = this.combatLocked || isKeyLocked;
      const accent =
        target.type === 'boss'
          ? '#DC2626'
          : target.type === 'treasure'
            ? '#D97706'
            : target.type === 'shop'
              ? '#2563EB'
              : target.type === 'secret'
                ? '#16A34A'
                : target.type === 'super_secret' || target.type === 'ultra_secret'
                  ? '#9333EA'
                  : target.type === 'challenge' || target.type === 'mini_boss'
                    ? '#B91C1C'
                    : target.type === 'sacrifice' || target.type === 'orbital_beacon'
                      ? '#0284C7'
                      : target.type === 'archive'
                        ? '#CA8A04'
                        : target.type === 'minefield'
                          ? '#EA580C'
                          : target.type === 'angel'
                            ? '#0EA5E9'
                            : target.type === 'devil'
                              ? '#991B1B'
                              : '#64748B';

      const plaque =
        target.type === 'boss'
          ? 'БОС'
          : target.type === 'mini_boss'
            ? 'ЕЛІТА'
            : target.type === 'treasure'
              ? 'СКАРБ'
              : target.type === 'shop'
                ? 'СКЛАД'
                : target.type === 'angel'
                  ? 'ШТАБ'
                  : target.type === 'devil'
                    ? 'РИНОК'
                    : target.type === 'orbital_beacon'
                      ? 'МАЯК'
                      : target.type === 'archive'
                        ? 'АРХІВ'
                        : target.type === 'minefield'
                          ? 'МІНИ'
                          : target.type === 'sacrifice'
                            ? 'БЛОК'
                            : target.type === 'challenge'
                              ? 'АРЕНА'
                              : target.type === 'secret' || target.type === 'super_secret' || target.type === 'ultra_secret'
                                ? '?'
                                : '';

      ctx.save();
      if (dir === 'N') ctx.translate(w / 2, wallT / 2);
      if (dir === 'S') { ctx.translate(w / 2, h - wallT / 2); ctx.rotate(Math.PI); }
      if (dir === 'W') { ctx.translate(wallT / 2, h / 2); ctx.rotate(-Math.PI / 2); }
      if (dir === 'E') { ctx.translate(w - wallT / 2, h / 2); ctx.rotate(Math.PI / 2); }

      // Reinforced military doorway steel jambs & threshold apron
      ctx.fillStyle = isLocked ? '#EF444428' : `${accent}26`;
      ctx.fillRect(-doorW / 2, -wallT / 2, doorW, wallT + 14);

      // Left & right armored jamb pillars with bolts
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-doorW / 2 - 7, -wallT / 2, 9, wallT + 4);
      ctx.strokeRect(-doorW / 2 - 7, -wallT / 2, 9, wallT + 4);
      ctx.fillRect(doorW / 2 - 2, -wallT / 2, 9, wallT + 4);
      ctx.strokeRect(doorW / 2 - 2, -wallT / 2, 9, wallT + 4);

      if (this.combatLocked) {
        // Heavy steel blast shutter with diagonal caution bars & red beacon
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.fillRect(-doorW / 2, -wallT / 2, doorW, wallT);
        ctx.strokeRect(-doorW / 2, -wallT / 2, doorW, wallT);
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-doorW / 2 + 6, 0);
        ctx.lineTo(doorW / 2 - 6, 0);
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (isKeyLocked) {
        // Key-locked armored gate with padlock emblem
        ctx.fillStyle = target.lockedBlockpost ? '#0369A1' : '#B45309';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.fillRect(-doorW / 2 + 2, -wallT / 2 + 2, doorW - 4, wallT - 4);
        ctx.strokeRect(-doorW / 2 + 2, -wallT / 2 + 2, doorW - 4, wallT - 4);
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.roundRect(-8, -5, 16, 12, 2);
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -6, 4.5, Math.PI, 0);
        ctx.stroke();
      } else {
        // Open military doorway glowing guide chevrons
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-10, 14);
        ctx.lineTo(0, 6);
        ctx.lineTo(10, 14);
        ctx.stroke();
      }

      // Overhead military stencil plaque for special rooms
      if (plaque) {
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        const pw = plaque.length <= 2 ? 22 : 42;
        ctx.beginPath();
        ctx.roundRect(-pw / 2, wallT / 2 + 2, pw, 13, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(plaque, 0, wallT / 2 + 9);
      }
      ctx.restore();
    };

    (['N', 'S', 'E', 'W'] as DoorDir[]).forEach((d) => {
      if (this.room.doors[d]) drawDoor(d, this.room.doors[d]!);
    });
  }

  private drawSecretCrackHint(ctx: CanvasRenderingContext2D, dir: DoorDir, w: number, h: number, wallT: number): void {
    ctx.save();
    if (dir === 'N') ctx.translate(w / 2, wallT / 2);
    if (dir === 'S') ctx.translate(w / 2, h - wallT / 2);
    if (dir === 'W') { ctx.translate(wallT / 2, h / 2); ctx.rotate(Math.PI / 2); }
    if (dir === 'E') { ctx.translate(w - wallT / 2, h / 2); ctx.rotate(Math.PI / 2); }
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, -5); ctx.lineTo(-4, 2); ctx.lineTo(10, -4); ctx.lineTo(20, 4);
    ctx.moveTo(-4, 2); ctx.lineTo(-2, 8);
    ctx.stroke();
    ctx.restore();
  }

  private drawPedestal(ctx: CanvasRenderingContext2D, ped: RoomPedestal): void {
    const isGrim = this.graphicsMode === 'grim';
    ctx.save();
    ctx.translate(ped.x, ped.y);
    // Stone plinth
    ctx.fillStyle = isGrim ? '#334155' : '#CBD5E1';
    ctx.strokeStyle = isGrim ? '#0F172A' : '#111111';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-22, -6, 44, 22, 5);
    ctx.fill();
    ctx.stroke();

    // Subtle top bevel on plinth
    ctx.fillStyle = isGrim ? 'rgba(148, 163, 184, 0.16)' : 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(-19, -4, 38, 4);

    if (!ped.taken) {
      const meta = RARITY_META[ped.item.rarity];
      const bob = Math.sin(this.runTime * 3.5 + ped.id) * 3.5;
      const dropLift =
        this.room.type === 'angel' && this.hqDropTimer > 0
          ? Math.pow(this.hqDropTimer / 1.15, 2) * 195
          : 0;

      // Grounded shadow on top of plinth (no white square or circle backing)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 1, Math.max(5, 12 - bob * 0.35 - dropLift * 0.03), 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // HQ parachute canopy descending on first entry!
      if (dropLift > 4) {
        ctx.save();
        ctx.translate(0, -dropLift);
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-16, -42); ctx.lineTo(-4, -18);
        ctx.moveTo(0, -45); ctx.lineTo(0, -18);
        ctx.moveTo(16, -42); ctx.lineTo(4, -18);
        ctx.stroke();
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -42, 18, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Soft transparent radial rarity aura
      const aura = ctx.createRadialGradient(0, -18 + bob - dropLift, 2, 0, -18 + bob - dropLift, 24);
      aura.addColorStop(0, `${meta.border}44`);
      aura.addColorStop(0.65, `${meta.border}18`);
      aura.addColorStop(1, `${meta.border}00`);
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -18 + bob - dropLift, 24, 0, Math.PI * 2);
      ctx.fill();

      // Curse of Blindness (Сліпота): hide pedestal sprite behind glowing '?' unless Сканер Ідентифікації (605) is owned
      if (this.floor.curse === 'blindness') {
        const py = -18 + bob - dropLift;
        if (this.stats.antiBlindness) {
          ctx.save();
          ctx.globalAlpha = 0.35;
          drawOutlinedItemSprite(ctx, ped.item.icon, '#A855F7', 0, py, 30, ped.item.id, ped.item.rarity);
          ctx.restore();
        }
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        ctx.strokeStyle = '#A855F7';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, py, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#E9D5FF';
        ctx.font = '900 18px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, py + 1);
        ctx.restore();
      } else {
        // Unified crisp dark-outlined floating item sprite (matches right-side HUD 1:1!)
        drawOutlinedItemSprite(
          ctx,
          ped.item.icon,
          ped.item.color,
          0,
          -18 + bob - dropLift,
          30,
          ped.item.id,
          ped.item.rarity
        );
      }

      if (ped.cost > 0) {
        const isDiscounted = ped.cost < ped.item.price || this.getHero().shopDiscount > 0;
        ctx.font = '800 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
        const priceLabel = `${ped.cost}₴`;
        ctx.strokeText(priceLabel, 0, 32);
        // Isaac-style shop pricing: crisp WHITE normally, RED when discounted (or unaffordable muted)
        ctx.fillStyle = isDiscounted
          ? '#F87171'
          : this.coins >= ped.cost
            ? '#FFFFFF'
            : '#CBD5E1';
        ctx.fillText(priceLabel, 0, 32);
      } else if (ped.heartCost > 0) {
        const onlySoul = this.getHero().onlySoulHearts;
        const canPay = onlySoul
          ? this.stats.soulHp > ped.heartCost * 2
          : this.stats.maxHp > ped.heartCost * 2;
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = isGrim ? 'rgba(2, 6, 23, 0.9)' : 'rgba(255, 255, 255, 0.9)';
        const costTxt = onlySoul ? `−${ped.heartCost}⛨` : `−${ped.heartCost}♥`;
        ctx.strokeText(costTxt, 0, 32);
        ctx.fillStyle = canPay ? (onlySoul ? '#38BDF8' : '#EF4444') : '#94A3B8';
        ctx.fillText(costTxt, 0, 32);
      }
    }
    ctx.restore();
  }

  private drawPickup(ctx: CanvasRenderingContext2D, p: FloorPickup): void {
    const isGrim = this.graphicsMode === 'grim';
    const bob = Math.sin(p.bobPhase) * 2.5;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Subtle floor contact shadow (no white circle backing!)
    ctx.fillStyle = isGrim ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 9, 8.5 - bob * 0.25, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, bob);

    const col =
      p.kind === 'coin' || p.kind === 'coin5'
        ? '#F59E0B'
        : p.kind === 'key'
          ? '#38BDF8'
          : p.kind === 'bomb'
            ? isGrim
              ? '#475569'
              : '#1E293B'
            : p.kind === 'battery'
              ? '#10B981'
              : p.kind === 'soul_heart'
                ? '#3B82F6'
                : '#EF4444';

    const spriteKey =
      p.kind === 'key'
        ? 'item_keycard'
        : p.kind === 'bomb'
          ? 'item_bomb_pack'
          : p.kind === 'battery'
            ? 'item_battery'
            : p.kind === 'soul_heart'
              ? 'item_shield_cell'
              : p.kind === 'heart' || p.kind === 'half_heart'
                ? 'item_medkit'
                : '';

    const glyph: ItemIconKey =
      p.kind === 'coin' || p.kind === 'coin5'
        ? 'coin'
        : p.kind === 'key'
          ? 'key'
          : p.kind === 'bomb'
            ? 'bomb'
            : p.kind === 'battery'
              ? 'shield'
              : p.kind === 'consumable' && p.item
                ? p.item.icon
                : p.kind === 'soul_heart'
                  ? 'shield'
                  : 'heart';

    const drawVector = () => {
      if (p.kind === 'battery') {
        drawOutlinedItemSprite(ctx, 'battery', '#10B981', 0, 0, 24, 0, 'common');
      } else {
        drawOutlinedItemSprite(
          ctx,
          glyph,
          p.item ? p.item.color : col,
          0,
          0,
          24,
          p.item ? p.item.id : 0,
          p.item ? p.item.rarity : 'common'
        );
      }
    };

    if (spriteKey) {
      drawSpriteOrFallback(ctx, spriteKey, 0, 0, 24, 24, 0, drawVector);
    } else {
      drawVector();
    }

    if (p.kind === 'coin5') {
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#0F172A';
      ctx.strokeText('5', 8, 9);
      ctx.fillStyle = '#FDE047';
      ctx.fillText('5', 8, 9);
    }
    ctx.restore();
  }

  private drawFloorDecor(ctx: CanvasRenderingContext2D, loc: RogueliteFloor['location']): void {
    for (const d of this.room.decorSpots) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.globalAlpha = 0.28;
      if (d.kind === 'stripe') {
        ctx.fillStyle = loc.accent;
        for (let i = -2; i <= 2; i++) {
          ctx.fillRect(i * 12 - 3, -6, 6, 12);
        }
      } else if (d.kind === 'sign') {
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-16, 10); ctx.lineTo(0, -14); ctx.lineTo(16, 10); ctx.closePath(); ctx.stroke();
      } else if (d.kind === 'scorch') {
        ctx.fillStyle = '#450A0A';
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === 'plate') {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(-22, -16, 44, 32);
        ctx.fillStyle = '#334155';
        for (const px of [-17, 17]) for (const py of [-11, 11]) {
          ctx.beginPath(); ctx.arc(px, py, 2, 0, Math.PI * 2); ctx.fill();
        }
      } else if (d.kind === 'rune') {
        ctx.strokeStyle = '#BE185D';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.moveTo(0, -14); ctx.lineTo(0, 14); ctx.stroke();
      } else {
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(-2, 1); ctx.lineTo(10, -4); ctx.lineTo(16, 8); ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawRoomTile(ctx: CanvasRenderingContext2D, t: RoomTile): void {
    const loc = this.floor.location;
    ctx.save();
    if (t.kind === 'ravine') {
      // Deep chasm pit (bullets & flying tanks pass over!)
      ctx.fillStyle = loc.ravineColor;
      ctx.fillRect(t.x, t.y, t.w, t.h);
      // Inner top cliff drop rim
      ctx.fillStyle = loc.ravineRim;
      ctx.fillRect(t.x, t.y, t.w, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(t.x, t.y + 6, t.w, 8);
      // Subtle abyss hatch lines
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(t.x + 8, t.y + t.h - 6); ctx.lineTo(t.x + t.w - 6, t.y + 14);
      ctx.moveTo(t.x + 24, t.y + t.h - 6); ctx.lineTo(t.x + t.w - 6, t.y + 30);
      ctx.stroke();
      ctx.strokeStyle = loc.ravineRim;
      ctx.lineWidth = 2;
      ctx.strokeRect(t.x + 1, t.y + 1, t.w - 2, t.h - 2);
    } else if (t.kind === 'stone') {
      if (t.voxel) {
        drawVoxelWall(ctx, t.voxel, t.x, t.y, t.w, t.h, this.graphicsMode === 'grim');
      } else {
        // Destructible masonry stone block
        ctx.fillStyle = loc.stoneColor;
        ctx.fillRect(t.x, t.y, t.w, t.h);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(t.x, t.y, t.w, 7);
        ctx.strokeStyle = 'rgba(17,17,17,0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(t.x + 1, t.y + 1, t.w - 2, t.h - 2);
        // Brick courses
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y + t.h * 0.34); ctx.lineTo(t.x + t.w, t.y + t.h * 0.34);
        ctx.moveTo(t.x, t.y + t.h * 0.67); ctx.lineTo(t.x + t.w, t.y + t.h * 0.67);
        ctx.moveTo(t.x + t.w * 0.5, t.y); ctx.lineTo(t.x + t.w * 0.5, t.y + t.h * 0.34);
        ctx.moveTo(t.x + t.w * 0.25, t.y + t.h * 0.34); ctx.lineTo(t.x + t.w * 0.25, t.y + t.h * 0.67);
        ctx.moveTo(t.x + t.w * 0.75, t.y + t.h * 0.34); ctx.lineTo(t.x + t.w * 0.75, t.y + t.h * 0.67);
        ctx.moveTo(t.x + t.w * 0.5, t.y + t.h * 0.67); ctx.lineTo(t.x + t.w * 0.5, t.y + t.h);
        ctx.stroke();
      }
    } else if (t.kind === 'iron') {
      if (t.voxel) {
        drawVoxelWall(ctx, t.voxel, t.x, t.y, t.w, t.h, this.graphicsMode === 'grim');
      } else {
        // Indestructible riveted steel wall
        ctx.fillStyle = loc.ironColor;
        ctx.fillRect(t.x, t.y, t.w, t.h);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(t.x + 2, t.y + 2, t.w - 4, 8);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.6;
        ctx.strokeRect(t.x + 1, t.y + 1, t.w - 2, t.h - 2);
        // Diagonal brushed sheen
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(t.x + 8, t.y + t.h - 8); ctx.lineTo(t.x + t.w - 8, t.y + 8); ctx.stroke();
        // Corner rivets
        ctx.fillStyle = '#CBD5E1';
        for (const rx of [t.x + 8, t.x + t.w - 8]) {
          for (const ry of [t.y + 8, t.y + t.h - 8]) {
            ctx.beginPath(); ctx.arc(rx, ry, 2.3, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    } else if (t.kind === 'pillar') {
      // Tall column (blocks EVEN flying tanks!)
      const cx = t.x + t.w / 2;
      const cy = t.y + t.h / 2;
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(t.x + 2, t.y + 2, t.w - 4, t.h - 4, 8);
      ctx.fill();
      ctx.stroke();
      // Elevated cap (visually taller than normal walls!)
      ctx.fillStyle = loc.pillarColor;
      ctx.beginPath();
      ctx.roundRect(t.x + 6, t.y - 7, t.w - 12, t.h - 8, 8);
      ctx.fill();
      ctx.stroke();
      // Top inner diamond emblem
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy - 11, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 19); ctx.lineTo(cx + 8, cy - 11); ctx.lineTo(cx, cy - 3); ctx.lineTo(cx - 8, cy - 11); ctx.closePath();
      ctx.stroke();
    } else if (t.kind === 'key_wall') {
      // Locked golden-blue wall — vanishes when spending 1 Key!
      ctx.fillStyle = '#0369A1';
      ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.strokeStyle = '#0C4A6E';
      ctx.lineWidth = 3;
      ctx.strokeRect(t.x + 1.5, t.y + 1.5, t.w - 3, t.h - 3);
      ctx.strokeStyle = '#FCD34D';
      ctx.lineWidth = 2;
      ctx.strokeRect(t.x + 7, t.y + 7, t.w - 14, t.h - 14);
      // Keyhole icon
      const cx = t.x + t.w / 2;
      const cy = t.y + t.h / 2;
      ctx.fillStyle = '#FCD34D';
      ctx.beginPath(); ctx.arc(cx, cy - 4, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - 4, cy - 1); ctx.lineTo(cx + 4, cy - 1); ctx.lineTo(cx + 6, cy + 12); ctx.lineTo(cx - 6, cy + 12); ctx.closePath(); ctx.fill();
    } else if (t.kind === 'bomb_wall') {
      // Cracked masonry bombable block (drops bonus loot when bombed!)
      ctx.fillStyle = '#92400E';
      ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(t.x + 1, t.y + 1, t.w - 2, t.h - 2);
      // Glowing fracture cracks
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(t.x + 8, t.y + 10); ctx.lineTo(t.x + 24, t.y + 24); ctx.lineTo(t.x + 44, t.y + 14);
      ctx.moveTo(t.x + 24, t.y + 24); ctx.lineTo(t.x + 18, t.y + 42);
      ctx.moveTo(t.x + 24, t.y + 24); ctx.lineTo(t.x + 46, t.y + 44);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRoomTrapsAndInteractives(ctx: CanvasRenderingContext2D): void {
    const now = this.runTime;

    // 1. Interactive Floor Props
    for (const inter of this.room.interactives) {
      ctx.save();
      if (inter.kind === 'conveyor') {
        const x0 = inter.x - inter.w / 2;
        const y0 = inter.y - inter.h / 2;
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.fillRect(x0, y0, inter.w, inter.h);
        ctx.strokeRect(x0, y0, inter.w, inter.h);

        // Animated direction chevrons
        const ang = Math.atan2(inter.dirY ?? 0, inter.dirX ?? 1);
        ctx.translate(inter.x, inter.y);
        ctx.rotate(ang);
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2.4;
        const shift = ((now * 44) % 16) - 8;
        for (let k = -1; k <= 1; k++) {
          const cx = k * 14 + shift * 0.6;
          ctx.beginPath();
          ctx.moveTo(cx - 5, -9);
          ctx.lineTo(cx + 4, 0);
          ctx.lineTo(cx - 5, 9);
          ctx.stroke();
        }
      } else if (inter.kind === 'teleporter') {
        const ready = (inter.cooldown ?? 0) <= 0;
        ctx.fillStyle = ready ? 'rgba(168, 85, 247, 0.25)' : 'rgba(71, 85, 105, 0.3)';
        ctx.strokeStyle = ready ? '#A855F7' : '#64748B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(inter.x, inter.y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = ready ? '#E879F9' : '#94A3B8';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(inter.x, inter.y, 11 + Math.sin(now * 6) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (inter.kind === 'boost_pad') {
        const ready = (inter.cooldown ?? 0) <= 0;
        ctx.fillStyle = ready ? 'rgba(16, 185, 129, 0.22)' : 'rgba(51, 65, 85, 0.25)';
        ctx.strokeStyle = ready ? '#10B981' : '#64748B';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(inter.x - 20, inter.y - 20, 40, 40, 8);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = ready ? '#34D399' : '#94A3B8';
        ctx.lineWidth = 2.6;
        for (const dy of [-5, 5]) {
          ctx.beginPath();
          ctx.moveTo(inter.x - 8, inter.y + dy + 4);
          ctx.lineTo(inter.x, inter.y + dy - 4);
          ctx.lineTo(inter.x + 8, inter.y + dy + 4);
          ctx.stroke();
        }
      } else if (inter.kind === 'shield_pad') {
        const ready = !inter.activated;
        ctx.fillStyle = ready ? 'rgba(56, 189, 248, 0.22)' : 'rgba(51, 65, 85, 0.2)';
        ctx.strokeStyle = ready ? '#38BDF8' : '#475569';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(inter.x, inter.y, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (ready) {
          ctx.strokeStyle = '#BAE6FD';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(inter.x, inter.y - 9);
          ctx.lineTo(inter.x + 8, inter.y - 4);
          ctx.lineTo(inter.x + 6, inter.y + 6);
          ctx.lineTo(inter.x, inter.y + 10);
          ctx.lineTo(inter.x - 6, inter.y + 6);
          ctx.lineTo(inter.x - 8, inter.y - 4);
          ctx.closePath();
          ctx.stroke();
        }
      } else if (inter.kind === 'floor_button') {
        const pressed = Boolean(inter.activated);
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(inter.x - 16, inter.y - 16, 32, 32, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pressed ? '#22C55E' : '#EF4444';
        ctx.beginPath();
        ctx.arc(inter.x, inter.y, pressed ? 8 : 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (inter.kind === 'target_dummy' && !inter.activated) {
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(inter.x, inter.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(inter.x, inter.y, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(inter.x, inter.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Floor & Arena Traps
    for (const trap of this.room.traps) {
      ctx.save();
      const activeStart = trap.period - trap.activeWindow;
      const isTelegraph = !trap.disabled && !(trap.extinguishTimer && trap.extinguishTimer > 0) && trap.phase >= activeStart - 0.55 && trap.phase < activeStart;
      const isActive = !trap.disabled && !(trap.extinguishTimer && trap.extinguishTimer > 0) && trap.phase >= activeStart;

      if (trap.kind === 'spike_pad') {
        ctx.fillStyle = trap.disabled ? '#334155' : isActive ? '#7F1D1D' : isTelegraph ? '#92400E' : '#1E293B';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(trap.x - trap.radius, trap.y - trap.radius, trap.radius * 2, trap.radius * 2, 5);
        ctx.fill();
        ctx.stroke();
        // Spike holes or spikes
        for (const ox of [-11, 0, 11]) {
          for (const oy of [-11, 0, 11]) {
            if (isActive) {
              ctx.fillStyle = '#E2E8F0';
              ctx.beginPath();
              ctx.moveTo(trap.x + ox, trap.y + oy - 5);
              ctx.lineTo(trap.x + ox + 4, trap.y + oy + 4);
              ctx.lineTo(trap.x + ox - 4, trap.y + oy + 4);
              ctx.closePath();
              ctx.fill();
            } else {
              ctx.fillStyle = isTelegraph ? '#FBBF24' : '#0F172A';
              ctx.beginPath();
              ctx.arc(trap.x + ox, trap.y + oy, 2.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      } else if (trap.kind === 'saw_rail') {
        const x2 = trap.x2 ?? trap.x;
        const y2 = trap.y2 ?? trap.y;
        // Rail track
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(trap.x, trap.y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.strokeStyle = trap.disabled ? '#475569' : '#64748B';
        ctx.lineWidth = 3;
        ctx.stroke();

        const t = 0.5 - 0.5 * Math.cos((trap.phase / Math.max(0.5, trap.period)) * Math.PI * 2);
        const sx = trap.x + (x2 - trap.x) * t;
        const sy = trap.y + (y2 - trap.y) * t;
        ctx.translate(sx, sy);
        if (!trap.disabled) ctx.rotate(now * 10);
        ctx.fillStyle = trap.disabled ? '#64748B' : '#CBD5E1';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const teeth = 10;
        for (let i = 0; i < teeth * 2; i++) {
          const r = i % 2 === 0 ? trap.radius : trap.radius - 5;
          const a = (i / (teeth * 2)) * Math.PI * 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = trap.disabled ? '#334155' : '#DC2626';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (trap.kind === 'flame_vent') {
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = trap.extinguishTimer && trap.extinguishTimer > 0 ? '#38BDF8' : isActive ? '#F97316' : '#475569';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(trap.x, trap.y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (isTelegraph) {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
          ctx.beginPath();
          ctx.arc(trap.x, trap.y, trap.radius * 0.75, 0, Math.PI * 2);
          ctx.fill();
        } else if (isActive) {
          const g = ctx.createRadialGradient(trap.x, trap.y, 4, trap.x, trap.y, trap.radius);
          g.addColorStop(0, '#FEF08A');
          g.addColorStop(0.5, 'rgba(249, 115, 22, 0.85)');
          g.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(trap.x, trap.y, trap.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (trap.kind === 'laser_beam') {
        const x2 = trap.x2 ?? trap.x;
        const y2 = trap.y2 ?? trap.y;
        // Emitters
        for (const [ex, ey] of [[trap.x, trap.y], [x2, y2]]) {
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ex, ey, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = trap.disabled ? '#475569' : isActive ? '#EF4444' : '#F59E0B';
          ctx.beginPath();
          ctx.arc(ex, ey, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        if (isTelegraph) {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.6)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(trap.x, trap.y);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (isActive) {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
          ctx.lineWidth = 12;
          ctx.beginPath();
          ctx.moveTo(trap.x, trap.y);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.strokeStyle = '#FEF2F2';
          ctx.lineWidth = 4;
          ctx.stroke();
        }
      } else if (trap.kind === 'tesla_pylon') {
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = trap.disabled ? '#475569' : '#22D3EE';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(trap.x, trap.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (isTelegraph) {
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(trap.x, trap.y, trap.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (isActive) {
          ctx.fillStyle = 'rgba(34, 211, 238, 0.24)';
          ctx.strokeStyle = '#67E8F9';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(trap.x, trap.y, trap.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private drawPuddlesAndMortars(ctx: CanvasRenderingContext2D): void {
    for (const p of this.room.puddles) {
      const a = Math.max(0.25, Math.min(0.85, p.life / 1.5));
      ctx.save();
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.radius);
      if (p.kind === 'steam') {
        g.addColorStop(0, 'rgba(241, 245, 249, 0.78)');
        g.addColorStop(0.55, 'rgba(186, 230, 253, 0.45)');
        g.addColorStop(1, 'rgba(148, 163, 184, 0)');
      } else if (p.kind === 'acid') {
        g.addColorStop(0, '#84CC16');
        g.addColorStop(0.7, '#4D7C0F');
        g.addColorStop(1, 'rgba(77,124,15,0)');
      } else {
        g.addColorStop(0, '#FDE047');
        g.addColorStop(0.55, '#EA580C');
        g.addColorStop(1, 'rgba(234,88,12,0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      if (p.kind === 'steam') {
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        for (let k = 0; k < 3; k++) {
          const ang = this.runTime * 0.9 + k * 2.1 + p.id;
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(ang) * p.radius * 0.36, p.y + Math.sin(ang) * p.radius * 0.36, p.radius * 0.38, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    for (const m of this.room.mortars) {
      const progress = 1 - Math.max(0, m.timer / m.maxTimer);
      ctx.save();
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius * progress, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawItemGlyph(ctx: CanvasRenderingContext2D, icon: ItemIconKey, x: number, y: number, color: string, sc = 1): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1.5;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const outline = '#0B111A';
    switch (icon) {
      case 'heart':
        ctx.beginPath();
        ctx.moveTo(0, 7);
        ctx.bezierCurveTo(-9, 1, -9, -7, -4, -7);
        ctx.bezierCurveTo(-1, -7, 0, -4, 0, -3);
        ctx.bezierCurveTo(0, -4, 1, -7, 4, -7);
        ctx.bezierCurveTo(9, -7, 9, 1, 0, 7);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.3;
        ctx.stroke();
        break;
      case 'shield':
        ctx.beginPath();
        ctx.moveTo(0, -8); ctx.lineTo(7, -4); ctx.lineTo(6, 3); ctx.lineTo(0, 8); ctx.lineTo(-6, 3); ctx.lineTo(-7, -4); ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        break;
      case 'sword':
        ctx.strokeStyle = outline;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-7, 7); ctx.lineTo(7, -7); ctx.moveTo(-4, 0); ctx.lineTo(0, 4); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.1;
        ctx.beginPath(); ctx.moveTo(-7, 7); ctx.lineTo(7, -7); ctx.moveTo(-4, 0); ctx.lineTo(0, 4); ctx.stroke();
        break;
      case 'coin':
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.strokeStyle = '#FEF3C7'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.stroke();
        break;
      case 'key':
        ctx.strokeStyle = outline;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(-4, 0, 4, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(8, 0); ctx.moveTo(5, 0); ctx.lineTo(5, 4); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.1;
        ctx.beginPath(); ctx.arc(-4, 0, 4, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(8, 0); ctx.moveTo(5, 0); ctx.lineTo(5, 4); ctx.stroke();
        break;
      case 'bomb':
        ctx.beginPath(); ctx.arc(0, 2, 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 1.9;
        ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(5.5, -8); ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath(); ctx.arc(6, -8.3, 1.8, 0, Math.PI * 2); ctx.fill();
        break;
      case 'bolt':
        ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(-5, 1); ctx.lineTo(0, 1); ctx.lineTo(-2, 8); ctx.lineTo(5, -1); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        break;
      case 'flame':
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(8, -1, 5, 6); ctx.quadraticCurveTo(0, 9, -5, 6); ctx.quadraticCurveTo(-8, -1, 0, -8); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        break;
      case 'snowflake':
        for (let i = 0; i < 3; i++) {
          ctx.save(); ctx.rotate((i * Math.PI) / 3);
          ctx.strokeStyle = outline; ctx.lineWidth = 3.6;
          ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke();
          ctx.strokeStyle = color; ctx.lineWidth = 1.9;
          ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke();
          ctx.restore();
        }
        break;
      case 'crown':
        ctx.beginPath(); ctx.moveTo(-8, 5); ctx.lineTo(-8, -4); ctx.lineTo(-3, 0); ctx.lineTo(0, -6); ctx.lineTo(3, 0); ctx.lineTo(8, -4); ctx.lineTo(8, 5); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        break;
      case 'skull':
      case 'biohazard':
        ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(-3.5, 2, 7, 5);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(-2.5, -2, 1.5, 0, Math.PI * 2); ctx.arc(2.5, -2, 1.5, 0, Math.PI * 2); ctx.fill();
        break;
      case 'wings':
      case 'feather':
        ctx.beginPath(); ctx.moveTo(0, 3); ctx.quadraticCurveTo(-10, -2, -9, -8); ctx.quadraticCurveTo(-3, -4, 0, -2); ctx.quadraticCurveTo(3, -4, 9, -8); ctx.quadraticCurveTo(10, -2, 0, 3); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        break;
      case 'gem':
      case 'star':
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(7, 0); ctx.lineTo(0, 8); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        break;
      case 'eye':
      case 'crosshair':
        ctx.strokeStyle = outline; ctx.lineWidth = 3.8;
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.stroke();
        break;
      case 'flask':
      case 'droplet':
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(7, 2, 0, 8); ctx.quadraticCurveTo(-7, 2, 0, -8); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        break;
      case 'gear':
      case 'chip':
      case 'orbit':
        ctx.strokeStyle = outline; ctx.lineWidth = 3.8;
        ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
        break;
      default:
        ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = outline; ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(3, 0); ctx.moveTo(0, -3); ctx.lineTo(0, 3); ctx.stroke();
        break;
    }
    ctx.restore();
  }

  private drawBomb(ctx: CanvasRenderingContext2D, b: PlacedBomb): void {
    const progress = 1 - Math.max(0, b.fuse / b.maxFuse);
    const pulse = Math.sin(progress * 30) > 0;
    ctx.save();
    ctx.translate(b.x, b.y);
    // Danger blast outline preview
    ctx.strokeStyle = pulse ? 'rgba(220,38,38,0.5)' : 'rgba(17,17,17,0.18)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, b.blastRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Countdown ring around bomb
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();

    // Bomb body
    ctx.fillStyle = pulse ? '#DC2626' : '#1E293B';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * (pulse ? 1.12 : 1), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fuse stem + spark
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -b.radius);
    ctx.quadraticCurveTo(5, -b.radius - 7, 8, -b.radius - 4);
    ctx.stroke();
    ctx.fillStyle = pulse ? '#FEF08A' : '#F97316';
    ctx.beginPath();
    ctx.arc(8, -b.radius - 4, pulse ? 4.2 : 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private computeLobDistance(): number {
    const spec = getTankClass(this.tankClass);
    const minR = spec.lobMinRange ?? 65;
    const maxR = Math.min(460, Math.max(240, spec.lobRange ?? this.stats.bulletSpeed * 0.92));
    if (this.touch.turretActive && (this.touch.turretMagnitude ?? 0) > 0.1) {
      const mag = Math.max(0, Math.min(1, this.touch.turretMagnitude ?? 1));
      return minR + (maxR - minR) * mag;
    }
    if (this.mouseAimActive) {
      const rect = this.canvas.getBoundingClientRect();
      const wx = (this.mouseClientX - rect.left - this.offsetX) / Math.max(0.01, this.scale);
      const wy = (this.mouseClientY - rect.top - this.offsetY) / Math.max(0.01, this.scale);
      return Math.max(minR, Math.min(maxR, Math.hypot(wx - this.px, wy - this.py)));
    }
    return maxR;
  }

  /**
   * Block G: Clean default aim in Roguelite!
   * By default NO aim lines, arcs, or ricochet previews are drawn — player aims manually by turret direction.
   * Tactical optical helpers are unlocked ONLY when the player collects dedicated optic modules:
   *  - laserSight («Лазерний цілевказівник»)
   *  - rangefinder («Тактичний далекомір»)
   *  - ricochetSight («Балістичний калькулятор»)
   */
  private drawPlayerAimSight(ctx: CanvasRenderingContext2D): void {
    const s = this.stats;
    if (!s.laserSight && !s.rangefinder && !s.ricochetSight) {
      return;
    }

    const baseAngle = this.turretAngle;
    const muzzleDist = 26;
    const maxRange = Math.min(760, Math.max(260, s.bulletSpeed * s.range));
    const wallList = s.spectral || s.lobbingSplash ? this.cachedOuterWalls : this.cachedWalls;
    const cosA = Math.cos(baseAngle);
    const sinA = Math.sin(baseAngle);
    const sx = this.px + cosA * muzzleDist;
    const sy = this.py + sinA * muzzleDist;

    ctx.save();
    ctx.lineCap = 'round';

    // 1. Rangefinder («Тактичний далекомір») — mortar landing arc/zone OR distance ruler
    if (s.rangefinder && s.lobbingSplash) {
      const flightDist = this.computeLobDistance();
      const dx = cosA * flightDist;
      const dy = sinA * flightDist;
      const hit = raycastWalls(sx, sy, dx, dy, this.cachedOuterWalls, s.bulletSize);
      const ex = hit ? hit.x : sx + dx;
      const ey = hit ? hit.y : sy + dy;
      const midX = (sx + ex) / 2;
      const midY = (sy + ey) / 2 - Math.min(50, Math.max(18, flightDist * 0.14));

      ctx.strokeStyle = 'rgba(234, 88, 12, 0.78)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(midX, midY, ex, ey);
      ctx.stroke();

      const blastR = Math.round((s.explosive ? 78 : 62) * this.getHero().blastRadiusMult);
      ctx.fillStyle = 'rgba(234, 88, 12, 0.12)';
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(ex, ey, blastR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      this.drawSightReticle(ctx, ex, ey, baseAngle, '#EA580C', true);
      ctx.restore();
      return;
    }

    // 2. Ballistic Calculator («Балістичний калькулятор») — predicted ricochet path!
    if (s.ricochetSight) {
      const bounces = Math.min(3, Math.max(1, s.ricochet));
      const pts = traceRicochetPath(sx, sy, baseAngle, wallList, bounces, maxRange, s.bulletSize);
      ctx.strokeStyle = '#38BDF8';
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 1.9;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#38BDF8';
      for (let i = 1; i < pts.length - 1; i++) {
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (pts.length > 1) {
        const last = pts[pts.length - 1];
        this.drawSightReticle(ctx, last.x, last.y, baseAngle, '#38BDF8', true);
      }
    }

    // 3. Laser Designator («Лазерний цілевказівник») — crisp direct targeting beam
    if (s.laserSight) {
      const hit = raycastWalls(sx, sy, cosA * maxRange, sinA * maxRange, wallList, s.bulletSize);
      const ex = hit ? hit.x : sx + cosA * maxRange;
      const ey = hit ? hit.y : sy + sinA * maxRange;
      ctx.strokeStyle = '#10B981';
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
      this.drawSightReticle(ctx, ex, ey, baseAngle, '#10B981', true);
    } else if (s.rangefinder && !s.ricochetSight) {
      // Tactical rangefinder line + distance ticks for direct weapons
      const hit = raycastWalls(sx, sy, cosA * maxRange, sinA * maxRange, wallList, s.bulletSize);
      const ex = hit ? hit.x : sx + cosA * maxRange;
      const ey = hit ? hit.y : sy + sinA * maxRange;
      const dist = Math.hypot(ex - sx, ey - sy);
      ctx.strokeStyle = '#F59E0B';
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 6]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
      const perpX = -sinA;
      const perpY = cosA;
      for (let d = 90; d < dist - 20; d += 90) {
        const mx = sx + cosA * d;
        const my = sy + sinA * d;
        ctx.beginPath();
        ctx.moveTo(mx - perpX * 4, my - perpY * 4);
        ctx.lineTo(mx + perpX * 4, my + perpY * 4);
        ctx.stroke();
      }
      this.drawSightReticle(ctx, ex, ey, baseAngle, '#F59E0B', true);
    }

    ctx.restore();
  }

  private drawSightReticle(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    ang: number,
    color: string,
    fullCross: boolean
  ): void {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    if (this.stats.pierce || this.tankClass === 'destroyer') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(6.5, 0);
      ctx.lineTo(0, -4.5);
      ctx.lineTo(-4, 0);
      ctx.lineTo(0, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (fullCross) {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.lineTo(x + 10, y);
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x, y + 10);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    const blink = this.pInvuln > 0 && Math.floor(this.pInvuln * 14) % 2 === 0;
    const spec = getTankClass(this.tankClass);
    const hero = this.getHero();
    const hullCol = this.overdriveTimer > 0 ? '#BE185D' : hero.accent;
    const darkCol = this.overdriveTimer > 0 ? '#831843' : hero.darkAccent;

    // Flying aura, god-mode shimmer & orbital shield in world space around player
    if (this.stats.flying || this.stats.orbitalShield || this.godMode) {
      ctx.save();
      ctx.translate(this.px, this.py);
      if (blink) ctx.globalAlpha = 0.5;
      if (this.godMode) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, this.pRadius + 9, this.runTime * 2, this.runTime * 2 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (this.stats.flying) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.58)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, this.pRadius + 6 + Math.sin(this.runTime * 7) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (this.stats.orbitalShield) {
        const ox = Math.cos(this.pOrbitAngle) * 30;
        const oy = Math.sin(this.pOrbitAngle) * 30;
        ctx.fillStyle = '#3B82F6';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ox, oy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Unified bespoke 8-hero detailed tank rendering in both Classic and Grim themes
    drawDetailedTank(ctx, {
      x: this.px,
      y: this.py,
      hullAngle: this.pAngle,
      turretAngle: spec.hasRotatingTurret ? this.turretAngle : this.pAngle,
      radius: this.pRadius,
      tankClass: this.tankClass,
      heroId: this.heroId,
      color: hullCol,
      darkColor: darkCol,
      recoil: this.pRecoil,
      isPlayer: true,
      blink,
      timeSec: this.runTime,
    });
    // Charge rings for Смертельний промінь / Перевантажений Конденсатор
    if (this.brimstoneCharge > 0.04) {
      const frac = Math.min(1, this.brimstoneCharge / 1.2);
      ctx.save();
      ctx.strokeStyle = frac >= 0.95 ? '#EF4444' : '#F97316';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(this.px, this.py, this.pRadius + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
      ctx.restore();
    }
    if (this.capacitorCharge > 0.04) {
      const frac = Math.min(1, this.capacitorCharge / 2.0);
      const danger = this.capacitorCharge > 2.2;
      ctx.save();
      ctx.strokeStyle = danger ? '#EF4444' : '#F59E0B';
      ctx.lineWidth = danger ? 4 : 3;
      ctx.beginPath();
      ctx.arc(this.px, this.py, this.pRadius + 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
      ctx.restore();
    }
    this.drawTransformOverlays(ctx);
  }

  private drawTransformOverlays(ctx: CanvasRenderingContext2D): void {
    if (this.transformations.length === 0) return;
    ctx.save();
    ctx.translate(this.px, this.py);
    if (this.transformations.includes('Кібер-Ядро')) {
      ctx.strokeStyle = 'rgba(124, 58, 237, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, this.pRadius + 9 + Math.sin(this.runTime * 6) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (this.transformations.includes('Кріо-Сталь')) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.pRadius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.rotate(this.pAngle);
    if (this.transformations.includes('Броньовик')) {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.fillRect(10, -14, 7, 28);
      ctx.strokeRect(10, -14, 7, 28);
    }
    if (this.transformations.includes('Вогнемет')) {
      const f = 5 + Math.sin(this.runTime * 22) * 3;
      ctx.fillStyle = '#F97316';
      for (const s of [-7, 7]) {
        ctx.beginPath();
        ctx.moveTo(-16, s - 3);
        ctx.lineTo(-16 - f, s);
        ctx.lineTo(-16, s + 3);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyState): void {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(e.spawnAnim, e.spawnAnim);

    // Sniper warning laser sight
    if (e.kind === 'sniper' && e.laserWindup > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(124, 58, 237, ${0.35 + e.laserWindup * 0.6})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(e.angle) * 560, Math.sin(e.angle) * 560);
      ctx.stroke();
      ctx.restore();
    }

    // Shadow
    ctx.fillStyle = 'rgba(15,23,42,0.16)';
    ctx.beginPath();
    ctx.arc(3, 4, e.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(e.angle);

    const fill = e.hitFlash > 0.35 ? '#FFFFFF' : e.freezeTimer > 0 ? '#7DD3FC' : e.color;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = e.isBoss ? 3 : 2.1;

    if (e.kind === 'wasp_drone' || e.kind === 'spark_fly' || e.kind === 'dart_gnat' || e.kind === 'ember_moth' || e.kind === 'void_mote') {
      // Animated small flying creatures/drones with fluttering wings!
      const flap = Math.sin(e.phase * 4) * 5;
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.ellipse(-2, -e.radius - flap * 0.4, 7, 4, -0.4, 0, Math.PI * 2);
      ctx.ellipse(-2, e.radius + flap * 0.4, 7, 4, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(e.radius + 5, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.72);
      ctx.lineTo(-e.radius, e.radius * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(e.radius * 0.25, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'frost_orb') {
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.48, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'rail_spider') {
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2;
      for (const s of [-1, 1]) {
        for (const ox of [-6, 0, 6]) {
          ctx.beginPath(); ctx.moveTo(ox, 0); ctx.lineTo(ox + 2, s * (e.radius + 5)); ctx.stroke();
        }
      }
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.75, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#312E81';
      ctx.fillRect(3, -3, e.radius + 8, 6);
    } else if (e.kind === 'flame_bug') {
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.ellipse(0, 0, e.radius, e.radius * 0.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.arc(6, 0, 4.5, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'saw_drone') {
      // Spinning saw blade melee drone!
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rad = i % 2 === 0 ? e.radius + 4 : e.radius - 3;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'blade_beetle') {
      // Armored melee beetle with mandibles
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.ellipse(0, 0, e.radius, e.radius * 0.78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.moveTo(e.radius * 0.6, -7); ctx.lineTo(e.radius + 9, -3); ctx.lineTo(e.radius * 0.7, -1);
      ctx.moveTo(e.radius * 0.6, 7); ctx.lineTo(e.radius + 9, 3); ctx.lineTo(e.radius * 0.7, 1);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath(); ctx.arc(5, -4, 2.2, 0, Math.PI * 2); ctx.arc(5, 4, 2.2, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'acid_slug' || e.kind === 'oil_crawler') {
      // Translucent/oozing puddle-leaver blob!
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(-2, 0, e.radius * 1.15, e.radius * 0.8 + Math.sin(e.phase) * 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = e.kind === 'acid_slug' ? '#D9F99D' : '#FDE047';
      ctx.beginPath(); ctx.arc(-4, -3, 3.5, 0, Math.PI * 2); ctx.arc(3, 4, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'shield_guard') {
      // Tank with massive front riot shield arc!
      ctx.fillStyle = '#1F2937';
      ctx.beginPath(); ctx.roundRect(-e.radius * 0.85, -e.radius * 0.65, e.radius * 1.7, e.radius * 1.3, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Heavy Front Riot Shield
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, 0, e.radius + 3, -1.08, 1.08); ctx.stroke();
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, e.radius + 6, -1.1, 1.1); ctx.stroke();
    } else if (e.kind === 'kamikaze_bot') {
      // Blinking spherical bomb-bot
      const blink = Math.sin(e.phase * 2.5) > 0;
      ctx.fillStyle = blink ? '#EF4444' : fill;
      ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'mortar_bug') {
      // Wide purple artillery walker
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#111111';
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.52, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#E879F9'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.52, 0, Math.PI * 2); ctx.stroke();
    } else if (e.kind === 'summoner_hive') {
      // Pulsing hexagonal bio-hive
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rad = e.radius + Math.sin(e.phase * 0.7) * 1.8;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F472B6';
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'ram_hound') {
      // Sleek sharp wedge rammer
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(e.radius + 7, 0); ctx.lineTo(-e.radius, -e.radius * 0.75); ctx.lineTo(-e.radius * 0.6, 0); ctx.lineTo(-e.radius, e.radius * 0.75);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (e.kind === 'turret') {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = e.darkColor;
      ctx.fillRect(4 - e.recoil, -7, 20, 5);
      ctx.fillRect(4 - e.recoil, 2, 20, 5);
    } else if (e.isBoss) {
      const bKey = e.bossKey || 'boss_monolith_titan';
      drawSpriteOrFallback(ctx, bKey, 0, 0, e.radius * 2.25, e.radius * 2.25, 0, () => {
        if (this.graphicsMode === 'grim') {
          drawDetailedTank(ctx, {
            x: 0,
            y: 0,
            hullAngle: 0,
            turretAngle: 0,
            radius: e.radius,
            tankClass:
              bKey === 'boss_zeus_railgun' ? 'laser'
                : bKey === 'boss_grad_division' ? 'mortar'
                  : bKey === 'boss_twin_wardens' || bKey === 'boss_aa_gun' ? 'twin'
                    : 'juggernaut',
            color: fill,
            darkColor: e.darkColor,
            recoil: e.recoil,
            isPlayer: false,
            timeSec: this.runTime,
          });
        } else {
          // Dramatic heavy Boss Tank silhouette
          ctx.fillStyle = '#1F2937';
          ctx.beginPath(); ctx.roundRect(-e.radius, -e.radius * 0.85, e.radius * 2, e.radius * 1.7, 8); ctx.fill(); ctx.stroke();
          ctx.fillStyle = fill;
          ctx.beginPath(); ctx.roundRect(-e.radius * 0.82, -e.radius * 0.72, e.radius * 1.64, e.radius * 1.44, 8); ctx.fill(); ctx.stroke();
          ctx.fillStyle = e.darkColor;
          ctx.beginPath(); ctx.roundRect(6 - e.recoil, -8, e.radius + 10, 16, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = fill;
          ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        // Signature silhouette details per bossKey!
        if (bKey === 'boss_giant_bulldozer' || bKey === 'boss_giga_crusher') {
          // Front serrated dozer ram blade
          ctx.fillStyle = '#F59E0B';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2;
          ctx.fillRect(e.radius * 0.88, -e.radius * 0.85, 8, e.radius * 1.7);
          ctx.strokeRect(e.radius * 0.88, -e.radius * 0.85, 8, e.radius * 1.7);
        } else if (bKey === 'boss_grad_division') {
          // Multi-tube rocket rack on roof
          ctx.fillStyle = '#7F1D1D';
          for (let r = -2; r <= 2; r++) {
            ctx.fillRect(-10, r * 5.5 - 2, 22, 4);
          }
        } else if (bKey === 'boss_monolith_titan' || bKey === 'boss_mammoth_cruiser') {
          // Twin heavy side sponsons + glowing reactor core
          ctx.fillStyle = '#334155';
          ctx.fillRect(4 - e.recoil, -e.radius * 0.65, e.radius * 0.9, 6);
          ctx.fillRect(4 - e.recoil, e.radius * 0.65 - 6, e.radius * 0.9, 6);
          ctx.fillStyle = bKey === 'boss_monolith_titan' ? '#EF4444' : '#38BDF8';
          ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = '#FBBF24';
          ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
        }
      });
    } else {
      if (this.graphicsMode === 'grim') {
        const cls: TankClassId =
          e.kind === 'sniper' ? 'sniper' : e.kind === 'bomber' ? 'mortar' : 'standard';
        drawDetailedTank(ctx, {
          x: 0,
          y: 0,
          hullAngle: 0,
          turretAngle: 0,
          radius: e.radius,
          tankClass: cls,
          color: fill,
          darkColor: e.darkColor,
          recoil: e.recoil,
          isPlayer: false,
          timeSec: this.runTime,
        });
      } else {
        const r = e.radius;
        ctx.fillStyle = '#1F2937';
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.roundRect(-r * 0.9, s * (r * 0.65) - 3.5, r * 1.8, 7, 2); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = fill;
        ctx.beginPath(); ctx.roundRect(-r * 0.8, -r * 0.58, r * 1.6, r * 1.16, 4); ctx.fill(); ctx.stroke();
        const bLen = e.kind === 'sniper' ? r * 1.65 : r * 1.2;
        ctx.fillStyle = e.darkColor;
        ctx.beginPath(); ctx.roundRect(3 - e.recoil, -3.5, bLen, 7, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = fill;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();

    // Corrosive armor-melt ring (Хімік) & Thermal Shock blind indicator
    if ((e.corrosionTimer ?? 0) > 0) {
      ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if ((e.blindTimer ?? 0) > 0) {
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('?', 0, -e.radius - 14);
    }

    // Small crisp HP bar above non-boss damaged enemies
    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = 30;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-bw / 2, -e.radius - 10, bw, 4);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-bw / 2, -e.radius - 10, bw * Math.max(0, e.hp / e.maxHp), 4);
    }
    ctx.restore();
  }

  private drawBullet(ctx: CanvasRenderingContext2D, b: RgBullet): void {
    // Lobbing / Bouncing shadow + arc lift
    let zLift = 0;
    if (b.lobbing && b.lobDuration) {
      const p = Math.min(1, b.age / b.lobDuration);
      zLift = Math.sin(p * Math.PI) * 38;
    } else if (b.bouncingFloor) {
      zLift = Math.abs(Math.sin(b.bouncePhase ?? 0)) * 12;
    }

    if (b.trail.length > 1 && !b.lobbing) {
      ctx.save();
      ctx.strokeStyle = `${b.color}55`;
      ctx.lineWidth = b.radius * 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      b.trail.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
    }
    if (zLift > 1) {
      const shScale = Math.max(0.52, 1 - zLift / 90);
      ctx.save();
      ctx.fillStyle = this.graphicsMode === 'grim' ? 'rgba(0,0,0,0.42)' : 'rgba(15,23,42,0.22)';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 4, b.radius * 1.05 * shScale, b.radius * 0.58 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(b.x, b.y - zLift);
    if (b.fromPlayer && b.auraChain) {
      ctx.strokeStyle = 'rgba(124,58,237,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, b.radius + 18, 0, Math.PI * 2); ctx.stroke();
    }
    if (b.fromPlayer && (this.graphicsMode === 'grim' || b.spectral || b.continuum)) {
      ctx.shadowColor = b.color;
      ctx.shadowBlur = b.burn ? 14 : 10;
    }

    // Corrosive acid capsule (Хімік)
    if (b.fromPlayer && b.corrosive && !b.orbital) {
      const ang = Math.atan2(b.vy, b.vx);
      const rr = b.radius * (1 + zLift / 90);
      ctx.rotate(ang);
      ctx.fillStyle = '#15803D';
      ctx.strokeStyle = '#052E16';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-rr * 1.2, -rr * 0.72, rr * 2.4, rr * 1.44, rr * 0.7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#86EFAC';
      ctx.beginPath();
      ctx.arc(rr * 0.35, -rr * 0.15, rr * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Finned artillery mortar bomb (Гарматник / Lobbing)
    if (b.fromPlayer && b.lobbing && !b.orbital) {
      const ang = Math.atan2(b.vy, b.vx);
      const rr = b.radius * (1 + zLift / 75);
      ctx.rotate(ang);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      // Tail stabilizer fins
      ctx.beginPath();
      ctx.moveTo(-rr * 1.5, -rr * 0.9);
      ctx.lineTo(-rr * 0.5, -rr * 0.45);
      ctx.lineTo(-rr * 0.5, rr * 0.45);
      ctx.lineTo(-rr * 1.5, rr * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Shell body
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(0, 0, rr * 1.25, rr * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hot orange nose fuse
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(rr * 0.95, 0, rr * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Layered billowing flame fireball in Roguelite
    if (b.fromPlayer && b.burn && !b.sticky && !b.orbital) {
      const lr = Math.min(1, b.age / Math.max(0.1, b.maxAge));
      const fr = b.radius * (1.2 + lr * 0.8);
      const grad = ctx.createRadialGradient(0, 0, fr * 0.12, 0, 0, fr);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      grad.addColorStop(0.45, 'rgba(249, 115, 22, 0.85)');
      grad.addColorStop(0.85, 'rgba(220, 38, 38, 0.5)');
      grad.addColorStop(1, 'rgba(30, 41, 59, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, fr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Homing rocket silhouette in Roguelite
    if (b.fromPlayer && (b.homing || b.homingRocket || this.stats.homingRocket) && !b.orbital) {
      const ang = Math.atan2(b.vy, b.vx);
      const rr = b.radius * (1 + zLift / 90);
      ctx.rotate(ang);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-rr * 1.1, -2.5);
      ctx.lineTo(-rr * 1.9 - Math.random() * 4, 0);
      ctx.lineTo(-rr * 1.1, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.fillRect(-rr * 1.1, -rr * 0.9, rr * 0.8, rr * 1.8);
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-rr * 0.85, -rr * 0.55, rr * 1.5, rr * 1.1, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.moveTo(rr * 1.6, 0);
      ctx.lineTo(rr * 0.5, -rr * 0.62);
      ctx.lineTo(rr * 0.5, rr * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Frost diamond shard
    if (b.fromPlayer && b.freeze && !b.orbital) {
      const ang = Math.atan2(b.vy, b.vx);
      const fr = b.radius * (1 + zLift / 90);
      ctx.rotate(ang);
      ctx.fillStyle = '#67E8F9';
      ctx.strokeStyle = '#0E7490';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(fr * 1.45, 0);
      ctx.lineTo(0, -fr * 0.95);
      ctx.lineTo(-fr * 1.25, 0);
      ctx.lineTo(0, fr * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Armor-piercing elongated AP sabot slug
    if (b.fromPlayer && (b.pierce || b.giant) && !b.orbital) {
      const ang = Math.atan2(b.vy, b.vx);
      const pr = b.radius * (1 + zLift / 90);
      ctx.rotate(ang);
      ctx.fillStyle = b.isCrit ? '#F59E0B' : '#E2E8F0';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pr * 1.85, 0);
      ctx.lineTo(pr * 0.25, -pr * 0.72);
      ctx.lineTo(-pr * 1.35, -pr * 0.45);
      ctx.lineTo(-pr * 1.35, pr * 0.45);
      ctx.lineTo(pr * 0.25, pr * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = b.color;
      ctx.fillRect(-pr * 0.8, -pr * 0.26, pr * 1.3, pr * 0.52);
      ctx.restore();
      return;
    }

    // Compact metallic buckshot pellet
    if (b.fromPlayer && b.pellet && !b.orbital) {
      const ang = Math.atan2(b.vy, b.vx);
      const pr = Math.max(2.8, b.radius * 0.85);
      ctx.rotate(ang);
      ctx.fillStyle = b.explosive ? '#F97316' : '#FDE047';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 1.35, pr * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Rapid-fire glowing tracer bolt (matches preview minigun stream)
    if (
      b.fromPlayer &&
      !b.orbital &&
      !b.sticky &&
      this.stats.fireRate >= 5.5
    ) {
      const ang = Math.atan2(b.vy, b.vx);
      const tr = Math.max(2.6, b.radius * 0.78);
      ctx.rotate(ang);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, tr * 2.1, tr * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.ellipse(tr * 0.35, 0, tr * 1.05, tr * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.fillStyle = b.sticky && b.stuckEnemyId != null ? '#84CC16' : b.color;
    ctx.strokeStyle = this.graphicsMode === 'grim' ? '#FFFFFF' : '#111111';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * (1 + zLift / 90), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      if (p.shape === 'ring') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4 * a + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, p.size * (1 - a)), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'flame') {
        const prog = 1 - a;
        const fr = Math.max(2, p.size * (0.55 + prog * 0.95));
        const grad = ctx.createRadialGradient(p.x, p.y, 0.6, p.x, p.y, fr);
        grad.addColorStop(0, `rgba(254, 240, 138, ${0.92 * a})`);
        grad.addColorStop(0.48, `rgba(249, 115, 22, ${0.82 * a})`);
        grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, fr, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'flash') {
        const fr = Math.max(2, p.size * a);
        const grad = ctx.createRadialGradient(p.x, p.y, 0.8, p.x, p.y, fr);
        grad.addColorStop(0, `rgba(254, 249, 195, ${0.92 * a})`);
        grad.addColorStop(0.55, `rgba(249, 115, 22, ${0.55 * a})`);
        grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, fr, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'smoke') {
        const prog = 1 - a;
        const sr = Math.max(2, p.size * (0.7 + prog * 0.75));
        const grad = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, sr);
        grad.addColorStop(0, `rgba(148, 163, 184, ${0.42 * a})`);
        grad.addColorStop(1, 'rgba(100, 116, 139, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, sr, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'rect') {
        ctx.globalAlpha = a;
        ctx.translate(p.x, p.y); ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * a), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      ctx.font = `700 ${Math.round(14 * ft.scale)}px "Rubik", sans-serif`;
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
    const hero = this.getHero();
    const boss = this.room.enemies.find((e) => e.isBoss);
    let nearbyItem: RogueliteHudSnapshot['nearbyItem'] = null;
    const isBlinded = this.floor.curse === 'blindness';
    for (const ped of this.room.pedestals) {
      if (!ped.taken && Math.hypot(this.px - ped.x, this.py - ped.y) < 110) {
        const maskedItem: RogueliteItem = isBlinded
          ? {
              ...ped.item,
              name: this.stats.antiBlindness ? `??? (${ped.item.group})` : '??? (Сліпота)',
              description: this.stats.antiBlindness
                ? `Сканер: ${ped.item.tags.slice(0, 3).join(' · ')} — підберіть для повної ідентифікації`
                : 'Прокляття Сліпоти приховує властивості предмета до підбору.',
            }
          : ped.item;
        nearbyItem = {
          item: maskedItem,
          cost: ped.cost,
          heartCost: ped.heartCost,
          canAfford:
            ped.heartCost > 0
              ? hero.onlySoulHearts
                ? this.stats.soulHp > ped.heartCost * 2
                : this.stats.maxHp > ped.heartCost * 2
              : this.coins >= ped.cost,
          isPedestal: true,
          blinded: isBlinded,
          hintLabel: isBlinded && this.stats.antiBlindness ? ped.item.group : undefined,
        };
        break;
      }
    }

    const totalHp = this.stats.hp + this.stats.soulHp;
    const hullStatusBadge: 'green' | 'yellow' | 'red' | null =
      this.floor.curse === 'unknown_hp' && this.stats.hullDetector
        ? totalHp <= 2
          ? 'red'
          : totalHp <= 4
            ? 'yellow'
            : 'green'
        : null;

    const minimap: MinimapRoomInfo[] = Array.from(this.floor.rooms.values()).map((r) => ({
      id: r.id,
      gx: r.gx,
      gy: r.gy,
      type: r.type,
      visited: r.visited,
      revealed: r.revealedOnMap,
      cleared: r.cleared,
      current: r.id === this.room.id,
      lockedTreasure: r.lockedTreasure,
      lockedBlockpost: r.lockedBlockpost,
      shape: r.shape,
    }));

    this.callbacks.onHudUpdate({
      seed: this.seedStr,
      floorNumber: this.floor.floorNumber,
      floorTotal: FINAL_BOSS_FLOOR,
      floorModifier: this.floor.modifier,
      floorModifierLabel: this.floor.modifierLabel,
      floorCurse: this.floor.curse,
      floorCurseLabel: this.floor.curseLabel,
      floorCurseDesc: this.floor.curseDesc,
      hullStatusBadge,
      roomId: this.room.id,
      roomCount: this.floor.rooms.size,
      deadEndCount: this.floor.deadEndCount,
      zoneNumber: getZoneForFloor(this.floor.floorNumber),
      locationName: this.floor.location.name,
      subZoneName: this.floor.location.subtitle,
      roomLayoutName: this.room.layoutName,
      runTime: this.runTime,
      kills: this.totalKills,
      roomsCleared: this.roomsCleared,
      roomType: this.room.type,
      roomCleared: this.room.cleared,
      coins: this.coins,
      keys: this.keys,
      bombs: this.bombs,
      stats: { ...this.stats },
      activeItem: this.activeItem,
      activeCharges: this.activeCharges,
      consumable: this.consumable,
      collectedItems: [...this.collectedItems],
      minimap,
      boss: boss ? { name: boss.name, hp: Math.max(0, boss.hp), maxHp: boss.maxHp, color: boss.color } : null,
      nearbyItem,
      pickupBanner: this.pickupBanner,
      victoryRun: this.victoryRun,
      endingTitle: this.endingTitle,
      endingDesc: this.endingDesc,
      isDead: this.stats.hp <= 0 && this.stats.soulHp <= 0,
      tankClass: this.tankClass,
      heroId: this.heroId,
      heroName: hero.name,
      heroPassiveName: hero.passiveName,
      onlySoulHearts: hero.onlySoulHearts,
      hasPhaseShift: Boolean(this.getHero().phaseShift),
      phaseShiftCooldown: this.phaseShiftCooldown,
      phaseShiftMaxCooldown: this.PHASE_SHIFT_CD,
      activeSynergies: [...this.activeSynergies],
      hasRotatingTurret: getTankClass(this.tankClass).hasRotatingTurret,
      transformations: [...this.transformations],
      godMode: this.godMode,
    });
  }

  // -------------------- CHEATS / DEBUG MENU API --------------------
  private pickSafeSpawnNear(targetX: number, targetY: number, radius: number): { x: number; y: number } {
    const pad = this.floor.wallT + radius + 16;
    const clampedX = Math.max(pad, Math.min(this.floor.roomW - pad, targetX));
    const clampedY = Math.max(pad, Math.min(this.floor.roomH - pad, targetY));
    const mockMaze = {
      cols: 1,
      rows: 1,
      cellSize: 100,
      wallThickness: this.floor.wallT,
      width: this.floor.roomW,
      height: this.floor.roomH,
      vertical: [] as boolean[][],
      horizontal: [] as boolean[][],
      walls: this.cachedGroundWalls,
    };
    return resolveCircleWalls(clampedX, clampedY, radius + 4, mockMaze);
  }

  public cheatSpawnItemPedestal(itemId: number): void {
    const item = ITEM_CATALOG.find((it) => it.id === itemId);
    if (!item || !this.room) return;
    const angle = this.pAngle + (Math.random() - 0.5) * 0.8;
    const pos = this.pickSafeSpawnNear(this.px + Math.cos(angle) * 78, this.py + Math.sin(angle) * 78, 22);
    this.room.pedestals.push({
      id: this.nextId++,
      x: pos.x,
      y: pos.y,
      item,
      cost: 0,
      heartCost: 0,
      pool: 'treasure',
      taken: false,
    });
    this.spawnRing(pos.x, pos.y, item.color, 34);
    soundEngine.playPickup(1);
    this.emitHud();
  }

  public cheatGiveItem(itemId: number): void {
    const item = ITEM_CATALOG.find((it) => it.id === itemId);
    if (!item || !this.room) return;
    this.collectItem(item);
    this.emitHud();
  }

  public cheatSpawnEnemy(kind: EnemyKind): void {
    if (!this.room) return;
    const farX = this.px < this.floor.roomW / 2 ? this.floor.roomW * 0.72 : this.floor.roomW * 0.28;
    const farY = this.floor.roomH * (0.28 + Math.random() * 0.44);
    const pos = this.pickSafeSpawnNear(farX, farY, 22);
    const enemy = makeEnemy(this.nextId++, kind, pos.x, pos.y, this.floor.floorNumber);
    this.room.enemies.push(enemy);
    this.room.cleared = false;
    this.combatLocked = true;
    this.rebuildWalls();
    this.spawnRing(pos.x, pos.y, enemy.color, 36);
    this.emitHud();
  }

  public cheatSpawnBoss(bossKey: string): void {
    if (!this.room) return;
    const allBosses = [
      ...ZONE_BOSS_POOLS[1],
      ...ZONE_BOSS_POOLS[2],
      ...ZONE_BOSS_POOLS[3],
      ...ZONE_BOSS_POOLS[4],
    ];
    const def = allBosses.find((b) => b.key === bossKey);
    if (!def) return;
    const farX = this.px < this.floor.roomW / 2 ? this.floor.roomW * 0.74 : this.floor.roomW * 0.26;
    const pos = this.pickSafeSpawnNear(farX, this.floor.roomH * 0.5, 36);
    const boss = makeEnemy(this.nextId++, def.baseKind, pos.x, pos.y, this.floor.floorNumber);
    boss.isBoss = true;
    boss.bossKey = def.key;
    boss.name = def.name;
    boss.color = def.color;
    boss.maxHp = Math.round(boss.maxHp * def.hpMult);
    boss.hp = boss.maxHp;
    this.room.enemies.push(boss);
    this.room.cleared = false;
    this.combatLocked = true;
    this.rebuildWalls();
    this.spawnRing(pos.x, pos.y, boss.color, 52);
    soundEngine.setMusicMood('boss');
    this.emitHud();
  }

  public cheatSpawnPickup(kind: FloorPickup['kind']): void {
    if (!this.room) return;
    const ang = Math.random() * Math.PI * 2;
    const pos = this.pickSafeSpawnNear(this.px + Math.cos(ang) * 48, this.py + Math.sin(ang) * 48, 12);
    this.room.pickups.push({
      id: this.nextId++,
      x: pos.x,
      y: pos.y,
      vx: Math.cos(ang) * 95,
      vy: Math.sin(ang) * 95,
      kind,
      bobPhase: Math.random() * Math.PI * 2,
      age: 0,
    });
    soundEngine.playPickup(0);
    this.emitHud();
  }

  public cheatFullHeal(): void {
    const hero = this.getHero();
    if (hero.onlySoulHearts) {
      this.stats.soulHp = Math.max(this.stats.soulHp, 10);
    } else {
      this.stats.hp = this.stats.maxHp;
      this.stats.soulHp = Math.min(16, this.stats.soulHp + 4);
    }
    if (this.activeItem) {
      this.activeCharges = this.activeItem.maxCharges ?? 4;
    }
    this.spawnRing(this.px, this.py, '#22C55E', 42);
    soundEngine.playPickup(1);
    this.emitHud();
  }

  public cheatClearRoom(): void {
    if (!this.room) return;
    for (const e of this.room.enemies) {
      this.spawnSparks(e.x, e.y, e.color, 10);
    }
    this.room.enemies = [];
    this.bullets = this.bullets.filter((b) => b.fromPlayer);
    this.room.mortars = [];
    if (!this.room.cleared) {
      this.onRoomCleared();
    } else {
      this.combatLocked = false;
      this.rebuildWalls();
    }
    this.emitHud();
  }

  public cheatGiveResources(): void {
    this.coins += 20;
    this.keys += 5;
    this.bombs += 5;
    soundEngine.playCoin();
    this.spawnRing(this.px, this.py, '#F59E0B', 38);
    this.emitHud();
  }

  public cheatToggleGodMode(): boolean {
    this.godMode = !this.godMode;
    this.spawnRing(this.px, this.py, this.godMode ? '#FACC15' : '#94A3B8', 38);
    this.emitHud();
    return this.godMode;
  }

  public cheatJumpFloor(floorNum: number): void {
    const clamped = Math.max(1, Math.min(FINAL_BOSS_FLOOR, Math.round(floorNum)));
    this.loadFloor(clamped);
    this.emitHud();
  }
}
