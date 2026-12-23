import { RogueliteHeroId } from './rogueliteHeroes';
import { GraphicsMode, TankClassId } from './tankClasses';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type GameMode = 'ffa' | 'teams' | 'roguelite' | 'draft_arena';

export type MapSize = 'small' | 'medium' | 'large' | 'huge';

export type RogueliteMapSize = 'compact' | 'standard' | 'operation';

export type MatchRule = 'score' | 'elimination';

export type BotDifficulty = 'easy' | 'medium' | 'hard';
export type Difficulty = BotDifficulty;

export type PowerUpType =
  | 'shield'
  | 'speed'
  | 'triple'
  | 'rapid'
  | 'laser'
  | 'mega';

export interface GameConfig {
  mode: GameMode;
  rule: MatchRule;
  difficulty: BotDifficulty;
  mapSize: MapSize;
  ffaBotCount: number; // 1..7 bots (2..8 tanks total)
  teamCount: number; // 2..4 teams
  botsPerTeam: number; // 1..3 bots added per team (player is in Team 0)
  targetScore: number; // 5, 10, 15, 20
  seed: string; // deterministic roguelite seed code
  graphicsMode: GraphicsMode;
  autoHullTurn: boolean;
  tankClass: TankClassId;
  experimentalTanks: boolean; // enables unique tank classes for player & bots in classic modes
  rogueliteHero?: RogueliteHeroId;
  rogueliteMapSize?: RogueliteMapSize;
  playerName?: string;
  // Draft Arena configuration
  draftSubMode?: '1v1' | '2v2' | '2v2v2' | '3v3' | '1v1v1' | '1v1v1v1';
  draftFriendlyFire?: boolean;
  draftTargetScore?: number; // points to win match (default 5)
  draftWinsPerPoint?: number; // round wins needed for 1 point & card draft (default 2)
  draftCardsPerDraft?: number; // how many cards each drafting player picks per point (default 1)
  draftOfferCount?: number; // how many cards are offered to choose from (default 5)
  draftMultiPickMode?: 'same_hand' | 'new_hand'; // pick multiple from same deck/hand or fresh deck per pick
}

export interface TeamPalette {
  id: number;
  name: string;
  shortName: string;
  color: string;
  dark: string;
  light: string;
}

export const TEAM_PALETTES: TeamPalette[] = [
  { id: 0, name: 'Сині', shortName: 'СИН', color: '#2563EB', dark: '#1D4ED8', light: '#DBEAFE' },
  { id: 1, name: 'Червоні', shortName: 'ЧЕР', color: '#DC2626', dark: '#B91C1C', light: '#FEE2E2' },
  { id: 2, name: 'Зелені', shortName: 'ЗЕЛ', color: '#16A34A', dark: '#15803D', light: '#DCFCE7' },
  { id: 3, name: 'Жовті', shortName: 'ЖОВ', color: '#D97706', dark: '#B45309', light: '#FEF3C7' },
];

export const FFA_PALETTES: TeamPalette[] = [
  { id: 0, name: 'Синій', shortName: 'ВИ', color: '#2563EB', dark: '#1D4ED8', light: '#DBEAFE' },
  { id: 1, name: 'Червоний', shortName: 'Б1', color: '#DC2626', dark: '#B91C1C', light: '#FEE2E2' },
  { id: 2, name: 'Зелений', shortName: 'Б2', color: '#16A34A', dark: '#15803D', light: '#DCFCE7' },
  { id: 3, name: 'Помаранчевий', shortName: 'Б3', color: '#EA580C', dark: '#C2410C', light: '#FFEDD5' },
  { id: 4, name: 'Фіолетовий', shortName: 'Б4', color: '#7C3AED', dark: '#6D28D9', light: '#EDE9FE' },
  { id: 5, name: 'Бірюзовий', shortName: 'Б5', color: '#0D9488', dark: '#0F766E', light: '#CCFBF1' },
  { id: 6, name: 'Малиновий', shortName: 'Б6', color: '#DB2777', dark: '#BE185D', light: '#FCE7F3' },
  { id: 7, name: 'Графітовий', shortName: 'Б7', color: '#475569', dark: '#334155', light: '#E2E8F0' },
];

export const BOT_NAMES = [
  'Сокіл',
  'Вовк',
  'Барс',
  'Рись',
  'Коршун',
  'Тигр',
  'Кобра',
  'Беркут',
  'Фокс',
  'Пантера',
  'Гром',
  'Вихор',
];

export interface PowerUpMeta {
  type: PowerUpType;
  label: string;
  short: string;
  color: string;
  bg: string;
  duration?: number; // seconds
  charges?: number;
}

export const POWERUP_META: Record<PowerUpType, PowerUpMeta> = {
  shield: {
    type: 'shield',
    label: 'Щит',
    short: 'Щит',
    color: '#2563EB',
    bg: '#EFF6FF',
  },
  speed: {
    type: 'speed',
    label: 'Прискорення',
    short: 'Швидк.',
    color: '#D97706',
    bg: '#FFFBEB',
    duration: 7.5,
  },
  triple: {
    type: 'triple',
    label: 'Потрійний залп',
    short: '×3',
    color: '#DC2626',
    bg: '#FEF2F2',
    charges: 3,
  },
  rapid: {
    type: 'rapid',
    label: 'Швидкостріл',
    short: 'Темп',
    color: '#7C3AED',
    bg: '#F5F3FF',
    duration: 8.5,
  },
  laser: {
    type: 'laser',
    label: 'Приціл рикошету',
    short: 'Лазер',
    color: '#059669',
    bg: '#ECFDF5',
    duration: 11,
  },
  mega: {
    type: 'mega',
    label: 'Мега-снаряд',
    short: 'Мега',
    color: '#111111',
    bg: '#F3F4F6',
    charges: 2,
  },
};

export interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
  highWall?: boolean; // Reinforced tall wall: blocks flying tanks AND lobbing/mortar shells!
}

export interface MazeGrid {
  cols: number;
  rows: number;
  cellSize: number;
  wallThickness: number;
  width: number;
  height: number;
  /** vertical[r][c] is true if there is a wall on the LEFT edge of cell (c,r), for c in 0..cols */
  vertical: boolean[][];
  /** horizontal[r][c] is true if there is a wall on the TOP edge of cell (c,r), for r in 0..rows */
  horizontal: boolean[][];
  walls: WallRect[];
}

export interface TankActiveEffects {
  shield: boolean;
  speedTimer: number;
  rapidTimer: number;
  laserTimer: number;
  tripleCharges: number;
  megaCharges: number;
  slowTimer?: number;
  burnTimer?: number;
  burnTickTimer?: number;
  burnOwnerId?: string;
  burnOwnerTeamId?: number;
  burnDamage?: number;
  stunTimer?: number;
  freezeHits?: number;
  frozenTimer?: number;
  invulnTimer?: number;
  mimicClass?: TankClassId | null;
  mimicTimer?: number;
}

export type WeaponBulletKind =
  | 'shell'
  | 'slug'
  | 'pellet'
  | 'flame'
  | 'tracer'
  | 'frost'
  | 'mine'
  | 'mortar'
  | 'rocket'
  | 'laser'
  | 'boomerang'
  | 'harpoon'
  | 'sawdisc'
  | 'gravity'
  | 'acid'
  | 'marker'
  | 'boulder';

export interface LaserBeamFx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface Tank {
  id: string;
  name: string;
  isPlayer: boolean;
  teamId: number;
  color: string;
  darkColor: string;
  x: number;
  y: number;
  angle: number; // hull direction
  turretAngle: number; // independent turret direction (smooth turn delay!)
  tankClass: TankClassId;
  hp: number;
  maxHp: number;
  vx: number;
  vy: number;
  radius: number;
  alive: boolean;
  respawnTimer: number;
  spawnProtectTimer: number;
  cooldown: number;
  ammo: number;
  maxAmmo: number;
  reloadTimer: number;
  recoil: number; // visual barrel recoil offset
  treadAccum: number;
  score: number;
  kills: number;
  deaths: number;
  friendlyHits: number;
  effects: TankActiveEffects;
  // AI internal state
  aiPath: Array<{ c: number; r: number }>;
  aiRepathTimer: number;
  aiShotDelay: number;
  aiStuckTimer: number;
  aiLastX: number;
  aiLastY: number;
  aiUnstuckTimer: number;
  aiUnstuckTurn: number;
  aiTargetAngle: number | null;
  aiAvoidSide?: number; // -1 (CCW/left) or 1 (CW/right) hysteresis lock
  aiAvoidTimer?: number;
  aiUnstuckGoalAngle?: number | null;
  aiDebugRays?: Array<{ x2: number; y2: number; blocked: boolean; chosen: boolean; distRatio: number }>;
  // 32-tank unique ability state
  dashCooldown?: number;
  dashTimer?: number;
  chargeHeld?: number;
  wasFireHeld?: boolean;
  burstRemaining?: number;
  burstTimer?: number;
  sawAngle?: number;
  droneOrbitAngle?: number;
  droneFireTimer?: number;
  minionSpawnTimer?: number;
}

export interface Bullet {
  id: number;
  ownerId: string;
  ownerTeamId: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  bounces: number; // 0..maxBounces; disappears on next wall impact
  maxBounces: number;
  age: number;
  maxLife?: number;
  isMega: boolean;
  pierce?: boolean;
  lobbing?: boolean;
  lobZ?: number;
  lobDuration?: number;
  splashRadius?: number;
  cryo?: boolean;
  incendiary?: boolean;
  burnDamage?: number;
  isMine?: boolean;
  mineArmed?: boolean;
  mineArmAge?: number;
  homing?: boolean;
  isRocket?: boolean;
  weaponKind?: WeaponBulletKind;
  color: string;
  trail: Array<{ x: number; y: number }>;
  // 32-tank unique projectile modifiers
  accelOnBounce?: boolean;
  unstoppable?: boolean;
  pierceLeft?: number;
  isCluster?: boolean;
  clusterSplitDone?: boolean;
  isAcidFlask?: boolean;
  isBoomerang?: boolean;
  boomerangReturn?: boolean;
  boomerangHitIds?: string[];
  isHarpoon?: boolean;
  isMarker?: boolean;
  isGravityOrb?: boolean;
  isSawDisc?: boolean;
  falloffStart?: number;
  originX?: number;
  originY?: number;
  cloakAge?: number;
  breaksWalls?: boolean;
  sourceClass?: TankClassId;
}

export interface PowerUpItem {
  id: number;
  type: PowerUpType;
  x: number;
  y: number;
  col: number;
  row: number;
  age: number;
  bobPhase: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape: 'circle' | 'rect' | 'ring' | 'flame' | 'flash' | 'smoke';
  angle: number;
  vAngle: number;
  drag: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface HudScoreEntry {
  id: string;
  name: string;
  color: string;
  score: number;
  alive: boolean;
  isPlayer: boolean;
  teamId: number;
  kills: number;
  deaths: number;
  friendlyHits: number;
  memberCount?: number;
  aliveCount?: number;
}

export interface HudSnapshot {
  mode: GameMode;
  rule: MatchRule;
  targetScore: number;
  roundNumber: number;
  roundBanner: string | null;
  scoreboard: HudScoreEntry[];
  playerAmmo: number;
  playerMaxAmmo: number;
  playerAlive: boolean;
  playerRespawn: number;
  playerReloadProgress: number;
  playerEffects: TankActiveEffects;
  playerScore: number;
  playerKills: number;
  playerDeaths: number;
  playerFriendlyHits: number;
  winnerId: string | null;
  winnerName: string | null;
  winnerColor: string | null;
  winnerIsPlayerTeam: boolean;
  standings: HudScoreEntry[];
  matchTime: number;
  playerControlHint: string;
  playerTankClass: TankClassId;
  playerHp: number;
  playerMaxHp: number;
  playerHasDash?: boolean;
  playerDashCooldown?: number;
}

export interface TouchInputState {
  active: boolean;
  moveX: number; // -1..1 in screen space (joystick direction)
  moveY: number; // -1..1 in screen space
  magnitude: number; // 0..1
  firePressed: boolean;
  turretActive?: boolean;
  turretX?: number;
  turretY?: number;
  turretMagnitude?: number;
}
