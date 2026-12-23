import { ItemPool, pickItemFromPool, pickWeightedItem, RogueliteItem } from './items';
import { SeededRng } from './rng';
import {
  generateLocationFeatures,
  instantiateTilesFromBlueprint,
  pickRoomLayout,
  RoomInteractive,
  RoomLayoutBlueprint,
  RoomTile,
  RoomTrap,
  tileCenter,
} from './roomLayouts';
import {
  ASCII_ROOM_TEMPLATES,
  parseAsciiTemplate,
  pickWeightedAsciiTemplate,
  RoomShape,
} from './roomTemplateLoader';
import { DebrisParticle } from './voxelWalls';
import { Difficulty, RogueliteMapSize, WallRect } from './types';

export type FloorModifier = 'none' | 'xl' | 'lost' | 'abyss';

export type FloorCurse =
  | 'none'
  | 'blindness'
  | 'confusion'
  | 'xl'
  | 'blackout'
  | 'unknown_hp';

export const CURSE_META: Record<
  Exclude<FloorCurse, 'none'>,
  { label: string; short: string; desc: string; color: string; bg: string }
> = {
  blindness: {
    label: 'Сліпота',
    short: 'Сліпота',
    desc: 'Усі предмети на пʼєдесталах та в Складі приховані під знаком «?» до підбору.',
    color: '#A855F7',
    bg: 'rgba(168, 85, 247, 0.16)',
  },
  confusion: {
    label: 'Плутанина',
    short: 'Плутанина',
    desc: '10% шанс при вході у нову кімнату телепортуватися у випадкову іншу кімнату поверху.',
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.16)',
  },
  xl: {
    label: 'Сектор XL',
    short: 'Сектор XL',
    desc: 'Здвоєний поверх (×1.7 кімнат), 2 Арсенали та 2 послідовні Боси. Люк веде в наступну зону!',
    color: '#EF4444',
    bg: 'rgba(239, 68, 68, 0.16)',
  },
  blackout: {
    label: 'Темрява',
    short: 'Темрява',
    desc: 'Кімнати занурені у темряву. Освітлює лише фара башти, спалахи вибухів, вогонь і трасери.',
    color: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.16)',
  },
  unknown_hp: {
    label: 'Невідоме HP',
    short: 'Невідоме HP',
    desc: 'Точна кількість сердець прихована під «?». Орієнтуйся на дим (<2 серця) та іскри (≤0.5 серця).',
    color: '#EC4899',
    bg: 'rgba(236, 72, 153, 0.16)',
  },
};

export type RoomType =
  | 'start'
  | 'combat'
  | 'treasure'
  | 'shop'
  | 'secret'
  | 'super_secret'
  | 'ultra_secret'
  | 'challenge'
  | 'sacrifice'
  | 'angel'
  | 'devil'
  | 'orbital_beacon'
  | 'archive'
  | 'minefield'
  | 'mini_boss'
  | 'boss';

export interface FloorLocationTheme {
  floor: number;
  name: string;
  subtitle: string;
  floorBg: string;
  floorBgAlt: string;
  minorGrid: string;
  majorGrid: string;
  wallColor: string;
  wallHighlight: string;
  stoneColor: string;
  ironColor: string;
  ravineColor: string;
  ravineRim: string;
  pillarColor: string;
  accent: string;
  outerBg: string;
}

export const FLOOR_LOCATIONS: FloorLocationTheme[] = [
  {
    floor: 1,
    name: 'Тренувальний полігон',
    subtitle: 'Навчальний сектор',
    floorBg: '#FAFBF7',
    floorBgAlt: '#F0F3EB',
    minorGrid: 'rgba(100, 116, 139, 0.22)',
    majorGrid: 'rgba(71, 85, 105, 0.24)',
    wallColor: '#1E293B',
    wallHighlight: '#334155',
    stoneColor: '#94A3B8',
    ironColor: '#334155',
    ravineColor: '#0F172A',
    ravineRim: '#64748B',
    pillarColor: '#475569',
    accent: '#2563EB',
    outerBg: '#E2E8F0',
  },
  {
    floor: 2,
    name: 'Поле битви · Жовта зона',
    subtitle: 'Піщаний рубіж',
    floorBg: '#FDF6E3',
    floorBgAlt: '#F5E7C1',
    minorGrid: 'rgba(180, 130, 30, 0.19)',
    majorGrid: 'rgba(146, 94, 14, 0.24)',
    wallColor: '#451A03',
    wallHighlight: '#78350F',
    stoneColor: '#B48A5A',
    ironColor: '#57534E',
    ravineColor: '#291709',
    ravineRim: '#A16207',
    pillarColor: '#78350F',
    accent: '#D97706',
    outerBg: '#EDE0C2',
  },
  {
    floor: 3,
    name: 'Червона зона',
    subtitle: 'Вогневий периметр',
    floorBg: '#FCEEEB',
    floorBgAlt: '#F4D8D2',
    minorGrid: 'rgba(185, 28, 28, 0.17)',
    majorGrid: 'rgba(127, 29, 29, 0.23)',
    wallColor: '#2A0F0F',
    wallHighlight: '#4C1D1D',
    stoneColor: '#9E6464',
    ironColor: '#3F3F46',
    ravineColor: '#190505',
    ravineRim: '#B91C1C',
    pillarColor: '#7F1D1D',
    accent: '#DC2626',
    outerBg: '#E8CECA',
  },
  {
    floor: 4,
    name: 'Територія противника',
    subtitle: 'Укріплений штаб',
    floorBg: '#EEF2F6',
    floorBgAlt: '#DFE6EE',
    minorGrid: 'rgba(51, 65, 85, 0.20)',
    majorGrid: 'rgba(30, 41, 59, 0.26)',
    wallColor: '#0F172A',
    wallHighlight: '#1E293B',
    stoneColor: '#64748B',
    ironColor: '#1E293B',
    ravineColor: '#020617',
    ravineRim: '#475569',
    pillarColor: '#0F172A',
    accent: '#7C3AED',
    outerBg: '#CBD5E1',
  },
  {
    floor: 5,
    name: 'Цитадель Безодні',
    subtitle: 'Останній рубіж',
    floorBg: '#F9ECF2',
    floorBgAlt: '#EED6E2',
    minorGrid: 'rgba(157, 23, 77, 0.19)',
    majorGrid: 'rgba(112, 26, 117, 0.25)',
    wallColor: '#180B1A',
    wallHighlight: '#3B1240',
    stoneColor: '#865A7D',
    ironColor: '#27272A',
    ravineColor: '#09030B',
    ravineRim: '#BE185D',
    pillarColor: '#581C87',
    accent: '#BE185D',
    outerBg: '#E3CFD9',
  },
];

export function getZoneForFloor(floorNum: number): 1 | 2 | 3 | 4 {
  return Math.max(1, Math.min(4, Math.ceil(floorNum / 2))) as 1 | 2 | 3 | 4;
}

export interface BossDefinition {
  key: string;
  name: string;
  baseKind: 'boss_fortress' | 'boss_ricochet' | 'boss_tesla';
  color: string;
  hpMult: number;
  subZoneOnly?: string;
}

export const ZONE_BOSS_POOLS: Record<1 | 2 | 3 | 4, BossDefinition[]> = {
  1: [
    { key: 'boss_btr_instructor', name: 'БТР-Інструктор', baseKind: 'boss_fortress', color: '#2563EB', hpMult: 1.0 },
    { key: 'boss_giant_bulldozer', name: 'Велетень-Бульдозер', baseKind: 'boss_ricochet', color: '#D97706', hpMult: 1.15 },
    { key: 'boss_turret_mk3', name: 'Навчальна Турель МК-3', baseKind: 'boss_tesla', color: '#475569', hpMult: 1.05 },
    { key: 'boss_kamikaze_mother', name: 'Камікадзе-Матка', baseKind: 'boss_fortress', color: '#DC2626', hpMult: 1.1, subZoneOnly: 'Старий Ангар' },
    { key: 'boss_fuel_tanker', name: 'Бензовоз-Підривник', baseKind: 'boss_ricochet', color: '#EA580C', hpMult: 1.12, subZoneOnly: 'Склад ГСМ' },
  ],
  2: [
    { key: 'boss_rail_draisine', name: 'Бронепоїзд-Дрезина', baseKind: 'boss_ricochet', color: '#B45309', hpMult: 1.15 },
    { key: 'boss_sapper_commander', name: 'Сапер-Командир', baseKind: 'boss_fortress', color: '#CA8A04', hpMult: 1.1 },
    { key: 'boss_excavator', name: 'Кран-Екскаватор', baseKind: 'boss_fortress', color: '#78716C', hpMult: 1.25, subZoneOnly: 'Сіра промзона' },
    { key: 'boss_quarry_drill', name: 'Карʼєрний Бур', baseKind: 'boss_ricochet', color: '#92400E', hpMult: 1.22, subZoneOnly: 'Глиняний карʼєр' },
    { key: 'boss_twin_wardens', name: 'Близнюки-Вартові', baseKind: 'boss_tesla', color: '#0284C7', hpMult: 1.18 },
    { key: 'boss_aa_gun', name: 'ППО-Зенітка', baseKind: 'boss_tesla', color: '#65A30D', hpMult: 1.14 },
  ],
  3: [
    { key: 'boss_grad_division', name: 'Арт-дивізіон «Град»', baseKind: 'boss_fortress', color: '#B91C1C', hpMult: 1.28 },
    { key: 'boss_double_grasp', name: 'Подвійний Захват', baseKind: 'boss_tesla', color: '#9333EA', hpMult: 1.24 },
    { key: 'boss_smelter_golem', name: 'Плавильний Голем', baseKind: 'boss_fortress', color: '#EA580C', hpMult: 1.32, subZoneOnly: 'Ливарня' },
    { key: 'boss_desert_scorpion', name: 'Пустельний Скорпіон', baseKind: 'boss_ricochet', color: '#16A34A', hpMult: 1.26, subZoneOnly: 'Випалена пустеля' },
    { key: 'boss_zeus_railgun', name: 'Рейкотрон «Зевс»', baseKind: 'boss_tesla', color: '#06B6D4', hpMult: 1.22 },
    { key: 'boss_pyro_dreadnought', name: 'Піроман-Дредноут', baseKind: 'boss_ricochet', color: '#DC2626', hpMult: 1.3 },
  ],
  4: [
    { key: 'boss_mammoth_cruiser', name: 'Крейсер «Мамонт»', baseKind: 'boss_fortress', color: '#1E293B', hpMult: 1.4 },
    { key: 'boss_factory_core', name: 'Головне Ядро Заводу', baseKind: 'boss_tesla', color: '#4F46E5', hpMult: 1.38 },
    { key: 'boss_shadow_prototype', name: 'Прототип «Тінь»', baseKind: 'boss_ricochet', color: '#7C3AED', hpMult: 1.34 },
    { key: 'boss_cyber_storm', name: 'Кібер-Штурм', baseKind: 'boss_tesla', color: '#0D9488', hpMult: 1.32 },
    { key: 'boss_giga_crusher', name: 'Гіга-Крош', baseKind: 'boss_fortress', color: '#BE123C', hpMult: 1.36 },
    { key: 'boss_monolith_titan', name: 'Фінальний Титан «Моноліт»', baseKind: 'boss_fortress', color: '#09090B', hpMult: 1.55 },
  ],
};

export function getLocationTheme(floorNum: number, variantIdx = 0): FloorLocationTheme {
  if (floorNum >= 9) {
    return {
      ...FLOOR_LOCATIONS[4],
      floor: floorNum,
      name: 'Полігон Безодні',
      subtitle: 'Глибокий ендгейм',
    };
  }
  const zone = getZoneForFloor(floorNum);
  const base = FLOOR_LOCATIONS[Math.min(FLOOR_LOCATIONS.length - 1, zone - 1)];
  const floorSpecific: Record<number, Partial<FloorLocationTheme>> = {
    1: {
      name: 'Зона 1.1 · Навчальний табір',
      subtitle: 'Початковий полігон',
      floorBg: '#FAFBF7',
      floorBgAlt: '#F0F3EB',
      accent: '#2563EB',
      outerBg: '#E2E8F0',
    },
    2: {
      name: 'Зона 1.2 · Старий Ангар',
      subtitle: variantIdx % 2 === 0 ? 'Старий Ангар' : 'Склад ГСМ',
      floorBg: '#F1F5F2',
      floorBgAlt: '#E4ECE6',
      accent: '#0D9488',
      outerBg: '#CBD5D1',
    },
    3: {
      name: 'Зона 2.1 · Жовта зона',
      subtitle: 'Піщаний рубіж',
      floorBg: '#FDF6E3',
      floorBgAlt: '#F5E7C1',
      accent: '#D97706',
      outerBg: '#EDE0C2',
    },
    4: {
      name: 'Зона 2.2 · Промзона / Карʼєр',
      subtitle: variantIdx % 2 === 0 ? 'Сіра промзона' : 'Глиняний карʼєр',
      floorBg: '#ECEEEB',
      floorBgAlt: '#DDE0DA',
      accent: '#B45309',
      outerBg: '#C8CBC5',
    },
    5: {
      name: 'Зона 3.1 · Червона зона',
      subtitle: 'Вогневий периметр',
      floorBg: '#FCEEEB',
      floorBgAlt: '#F4D8D2',
      accent: '#DC2626',
      outerBg: '#E8CECA',
    },
    6: {
      name: 'Зона 3.2 · Ливарня / Пустеля',
      subtitle: variantIdx % 2 === 0 ? 'Ливарня' : 'Випалена пустеля',
      floorBg: '#FCEBE2',
      floorBgAlt: '#F4D4C3',
      accent: '#EA580C',
      outerBg: '#E6C6B5',
    },
    7: {
      name: 'Зона 4.1 · Територія противника',
      subtitle: 'Укріплений рубіж (2× урон)',
      floorBg: '#EEF2F6',
      floorBgAlt: '#DFE6EE',
      accent: '#7C3AED',
      outerBg: '#CBD5E1',
    },
    8: {
      name: 'Зона 4.2 · Цитадель',
      subtitle: variantIdx % 2 === 0 ? 'Цитадель' : 'Підземний завод',
      floorBg: '#ECEFF1',
      floorBgAlt: '#DAE0E4',
      accent: '#BE123C',
      outerBg: '#C4CCD2',
    },
  };
  return { ...base, ...(floorSpecific[floorNum] ?? {}), floor: floorNum };
}

export const FINAL_BOSS_FLOOR = 8;

export type DoorDir = 'N' | 'S' | 'E' | 'W';

export type EnemyKind =
  // Tank-like enemies
  | 'scout'
  | 'soldier'
  | 'sniper'
  | 'turret'
  | 'bomber'
  | 'charger'
  | 'splitter'
  | 'mini'
  // New NON-TANK melee enemies (ближники)
  | 'saw_drone'
  | 'blade_beetle'
  | 'ram_hound'
  // New PUDDLE-LEAVING enemies (лишають калюжу)
  | 'acid_slug'
  | 'oil_crawler'
  // New SPECIAL-CONDITION enemies
  | 'shield_guard'   // blocks frontal bullets! Flank or bomb it
  | 'kamikaze_bot'   // rushes and explodes on proximity/death
  | 'mortar_bug'     // fires telegraphed artillery rings from afar
  | 'summoner_hive'  // stationary hive spawning saw drones
  // NEW SMALL FLYING ENEMIES (малі летуни)
  | 'wasp_drone'
  | 'spark_fly'
  | 'dart_gnat'
  | 'ember_moth'
  | 'void_mote'
  // NEW EXTRA SPECIALISTS
  | 'flame_bug'
  | 'frost_orb'
  | 'rail_spider'
  // Bosses
  | 'boss_fortress'
  | 'boss_ricochet'
  | 'boss_tesla';

export interface RoomCrate {
  id: number;
  x: number;
  y: number;
  size: number;
  hp: number;
  kind: 'crate' | 'barrel';
}

export interface RoomPedestal {
  id: number;
  x: number;
  y: number;
  item: RogueliteItem;
  cost: number;
  heartCost: number;
  pool: ItemPool;
  exclusiveGroup?: number;
  taken: boolean;
}

export interface FloorPickup {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'coin' | 'coin5' | 'key' | 'bomb' | 'heart' | 'half_heart' | 'soul_heart' | 'battery' | 'consumable';
  item?: RogueliteItem;
  bobPhase: number;
  age: number;
}

export interface HazardPuddle {
  id: number;
  x: number;
  y: number;
  radius: number;
  kind: 'acid' | 'fire' | 'steam';
  life: number;
  maxLife: number;
  fromPlayer?: boolean;
  tickTimer?: number;
}

export interface MortarStrike {
  id: number;
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
}

export interface EnemyState {
  id: number;
  kind: EnemyKind;
  name: string;
  isBoss: boolean;
  flying: boolean;
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  color: string;
  darkColor: string;
  cooldown: number;
  stateTimer: number;
  puddleTimer: number;
  chargeDirX: number;
  chargeDirY: number;
  charging: boolean;
  laserWindup: number;
  freezeTimer: number;
  burnTimer: number;
  burnTick: number;
  hitFlash: number;
  recoil: number;
  treadAccum: number;
  phase: number;
  spawnAnim: number;
  bossKey?: string;
  corrosionTimer?: number;
  blindTimer?: number;
  stuckTimer?: number;
  navSteerDir?: number;
  lastNavX?: number;
  lastNavY?: number;
}

export interface PlacedBomb {
  id: number;
  x: number;
  y: number;
  fuse: number;
  maxFuse: number;
  radius: number;
  blastRadius: number;
  fromPlayer: boolean;
}

export interface RoomNode {
  id: string;
  gx: number;
  gy: number;
  type: RoomType;
  doors: Partial<Record<DoorDir, string>>;
  lockedTreasure: boolean;
  secretWallDir: DoorDir | null;
  secretRevealed: boolean;
  visited: boolean;
  cleared: boolean;
  revealedOnMap: boolean;
  layoutName: string;
  tiles: RoomTile[];
  decorSpots: RoomLayoutBlueprint['decorSpots'];
  walls: WallRect[]; // kept for compatibility / extra rects
  crates: RoomCrate[];
  pedestals: RoomPedestal[];
  pickups: FloorPickup[];
  enemies: EnemyState[];
  puddles: HazardPuddle[];
  mortars: MortarStrike[];
  debris: DebrisParticle[];
  traps: RoomTrap[];
  interactives: RoomInteractive[];
  trapdoorOpen: boolean;
  bossName: string | null;
  layoutStyle: number;
  shape?: RoomShape;
  difficulty?: number;
  isSpecial?: boolean;
  isSecondBoss?: boolean;
  challengeWavesLeft?: number;
  sacrificePaid?: boolean;
  lockedBlockpost?: boolean;
  bossRushPortalOpen?: boolean;
  endgamePortalOpen?: boolean;
  hqPortalOpen?: boolean;
}

export interface RogueliteFloor {
  floorNumber: number;
  location: FloorLocationTheme;
  seedStr: string;
  gridSize: 13;
  modifier: FloorModifier;
  modifierLabel: string | null;
  curse: FloorCurse;
  curseLabel: string | null;
  curseDesc: string | null;
  difficultyRange: [number, number];
  deadEndCount: number;
  roomW: number;
  roomH: number;
  wallT: number;
  doorW: number;
  rooms: Map<string, RoomNode>;
  startRoomId: string;
  bossRoomId: string;
  secondBossRoomId?: string | null;
  treasureRoomId: string;
  secondTreasureRoomId?: string | null;
  shopRoomId: string;
  secretRoomId: string | null;
  superSecretRoomId?: string | null;
  ultraSecretRoomId?: string | null;
  specialRoomId: string | null;
}

const ROOM_W = 1024;
const ROOM_H = 640;
const WALL_T = 18;
const DOOR_W = 108;

export function roomKey(gx: number, gy: number): string {
  return `${gx},${gy}`;
}

export function buildOuterWallsForRoom(
  room: RoomNode,
  w: number,
  h: number,
  wallT: number,
  doorW: number
): WallRect[] {
  const walls: WallRect[] = [];
  const halfGap = doorW / 2;
  const midX = w / 2;
  const midY = h / 2;

  const isOpen = (dir: DoorDir) => {
    const nb = room.doors[dir];
    if (!nb) return false;
    if (room.secretWallDir === dir && !room.secretRevealed) return false;
    return true;
  };

  if (isOpen('N')) {
    walls.push({ x: 0, y: 0, w: midX - halfGap, h: wallT });
    walls.push({ x: midX + halfGap, y: 0, w: w - (midX + halfGap), h: wallT });
  } else {
    walls.push({ x: 0, y: 0, w, h: wallT });
  }
  if (isOpen('S')) {
    walls.push({ x: 0, y: h - wallT, w: midX - halfGap, h: wallT });
    walls.push({ x: midX + halfGap, y: h - wallT, w: w - (midX + halfGap), h: wallT });
  } else {
    walls.push({ x: 0, y: h - wallT, w, h: wallT });
  }
  if (isOpen('W')) {
    walls.push({ x: 0, y: 0, w: wallT, h: midY - halfGap });
    walls.push({ x: 0, y: midY + halfGap, w: wallT, h: h - (midY + halfGap) });
  } else {
    walls.push({ x: 0, y: 0, w: wallT, h });
  }
  if (isOpen('E')) {
    walls.push({ x: w - wallT, y: 0, w: wallT, h: midY - halfGap });
    walls.push({ x: w - wallT, y: midY + halfGap, w: wallT, h: h - (midY + halfGap) });
  } else {
    walls.push({ x: w - wallT, y: 0, w: wallT, h });
  }

  return walls;
}

export function getDoorBlockingWalls(
  room: RoomNode,
  lockedByCombat: boolean,
  w: number,
  h: number,
  wallT: number,
  doorW: number
): WallRect[] {
  const blockers: WallRect[] = [];
  const half = doorW / 2;
  const midX = w / 2;
  const midY = h / 2;

  const blockDir = (dir: DoorDir) => {
    if (dir === 'N') blockers.push({ x: midX - half, y: 0, w: doorW, h: wallT });
    if (dir === 'S') blockers.push({ x: midX - half, y: h - wallT, w: doorW, h: wallT });
    if (dir === 'W') blockers.push({ x: 0, y: midY - half, w: wallT, h: doorW });
    if (dir === 'E') blockers.push({ x: w - wallT, y: midY - half, w: wallT, h: doorW });
  };

  if (lockedByCombat) {
    (['N', 'S', 'E', 'W'] as DoorDir[]).forEach((d) => {
      if (room.doors[d]) blockDir(d);
    });
  }
  return blockers;
}

export function makeEnemy(
  id: number,
  kind: EnemyKind,
  x: number,
  y: number,
  floorNum: number
): EnemyState {
  const scale = 1 + (floorNum - 1) * 0.34;
  // +35% HP to all regular (non-boss) enemies on Floors 1–2 (Zone 1 «Навчальний табір»)
  const mobScale = floorNum <= 2 ? scale * 1.35 : scale;
  const base = {
    id, kind, isBoss: false, flying: false, x, y, angle: 0, vx: 0, vy: 0,
    cooldown: 1.2, stateTimer: 1.0, puddleTimer: 0.7, chargeDirX: 0, chargeDirY: 0,
    charging: false, laserWindup: 0, freezeTimer: 0, burnTimer: 0, burnTick: 0,
    hitFlash: 0, recoil: 0, treadAccum: 0, phase: 0, spawnAnim: 0,
  };
  switch (kind) {
    case 'saw_drone':
      return { ...base, name: 'Пила-дрон', flying: true, radius: 15, hp: 3.0 * mobScale, maxHp: 3.0 * mobScale, color: '#64748B', darkColor: '#334155' };
    case 'blade_beetle':
      return { ...base, name: 'Лезо-жук', radius: 14, hp: 3.5 * mobScale, maxHp: 3.5 * mobScale, color: '#0F766E', darkColor: '#115E59' };
    case 'ram_hound':
      return { ...base, name: 'Мисливець-таран', radius: 16, hp: 4.5 * mobScale, maxHp: 4.5 * mobScale, color: '#EA580C', darkColor: '#9A3412', stateTimer: 1.1 };
    case 'acid_slug':
      return { ...base, name: 'Кислотний слимак', radius: 17, hp: 4.2 * mobScale, maxHp: 4.2 * mobScale, color: '#65A30D', darkColor: '#3F6212', puddleTimer: 0.9 };
    case 'oil_crawler':
      return { ...base, name: 'Нафто-повзун', radius: 18, hp: 5.0 * mobScale, maxHp: 5.0 * mobScale, color: '#B45309', darkColor: '#78350F', puddleTimer: 1.1 };
    case 'shield_guard':
      return { ...base, name: 'Щитовик', radius: 19, hp: 6.5 * mobScale, maxHp: 6.5 * mobScale, color: '#334155', darkColor: '#0F172A', cooldown: 1.7 };
    case 'kamikaze_bot':
      return { ...base, name: 'Бот-камікадзе', radius: 15, hp: 2.6 * mobScale, maxHp: 2.6 * mobScale, color: '#DC2626', darkColor: '#7F1D1D', stateTimer: 0 };
    case 'mortar_bug':
      return { ...base, name: 'Артилерист', radius: 20, hp: 5.2 * mobScale, maxHp: 5.2 * mobScale, color: '#7E22CE', darkColor: '#581C87', cooldown: 2.6 };
    case 'summoner_hive':
      return { ...base, name: 'Вулик дронів', radius: 23, hp: 8.5 * mobScale, maxHp: 8.5 * mobScale, color: '#9D174D', darkColor: '#500724', cooldown: 3.6 };
    // Small flying enemies that simply glide over walls/ravines toward the player!
    case 'wasp_drone':
      return { ...base, name: 'Оса-дрон', flying: true, radius: 10, hp: 1.7 * mobScale, maxHp: 1.7 * mobScale, color: '#EAB308', darkColor: '#854D0E' };
    case 'spark_fly':
      return { ...base, name: 'Іскра-муха', flying: true, radius: 9, hp: 1.4 * mobScale, maxHp: 1.4 * mobScale, color: '#06B6D4', darkColor: '#155E75' };
    case 'dart_gnat':
      return { ...base, name: 'Комар-дротик', flying: true, radius: 8.5, hp: 1.3 * mobScale, maxHp: 1.3 * mobScale, color: '#F43F5E', darkColor: '#9F1239' };
    case 'ember_moth':
      return { ...base, name: 'Вуглик-міль', flying: true, radius: 10.5, hp: 2.0 * mobScale, maxHp: 2.0 * mobScale, color: '#F97316', darkColor: '#9A3412' };
    case 'void_mote':
      return { ...base, name: 'Пилок Безодні', flying: true, radius: 9.5, hp: 2.2 * mobScale, maxHp: 2.2 * mobScale, color: '#A855F7', darkColor: '#581C87' };
    // Extra specialist enemies
    case 'flame_bug':
      return { ...base, name: 'Вогнежук', radius: 15, hp: 3.8 * mobScale, maxHp: 3.8 * mobScale, color: '#EA580C', darkColor: '#7C2D12', cooldown: 1.3 };
    case 'frost_orb':
      return { ...base, name: 'Кріо-сфера', flying: true, radius: 14, hp: 3.6 * mobScale, maxHp: 3.6 * mobScale, color: '#0EA5E9', darkColor: '#0369A1', cooldown: 1.8 };
    case 'rail_spider':
      return { ...base, name: 'Рейко-павук', radius: 17, hp: 4.8 * mobScale, maxHp: 4.8 * mobScale, color: '#6366F1', darkColor: '#312E81', cooldown: 2.1 };
    case 'scout':
      return { ...base, name: 'Розвідник', radius: 15, hp: 2.5 * mobScale, maxHp: 2.5 * mobScale, color: '#0D9488', darkColor: '#0F766E', cooldown: 1.2 };
    case 'soldier':
      return { ...base, name: 'Штурмовик', radius: 17, hp: 4.5 * mobScale, maxHp: 4.5 * mobScale, color: '#DC2626', darkColor: '#B91C1C', cooldown: 1.4 };
    case 'sniper':
      return { ...base, name: 'Снайпер', radius: 16, hp: 3.5 * mobScale, maxHp: 3.5 * mobScale, color: '#7C3AED', darkColor: '#6D28D9', cooldown: 2.2 };
    case 'turret':
      return { ...base, name: 'Турель', radius: 20, hp: 6 * mobScale, maxHp: 6 * mobScale, color: '#475569', darkColor: '#334155', cooldown: 1.35 };
    case 'bomber':
      return { ...base, name: 'Мінер', radius: 19, hp: 5.5 * mobScale, maxHp: 5.5 * mobScale, color: '#D97706', darkColor: '#B45309', cooldown: 2.8 };
    case 'charger':
      return { ...base, name: 'Таран', radius: 18, hp: 5 * mobScale, maxHp: 5 * mobScale, color: '#EA580C', darkColor: '#C2410C', stateTimer: 0.9 };
    case 'splitter':
      return { ...base, name: 'Ділитель', radius: 20, hp: 5.5 * mobScale, maxHp: 5.5 * mobScale, color: '#16A34A', darkColor: '#15803D', cooldown: 1.5 };
    case 'mini':
      return { ...base, name: 'Дрон', flying: true, radius: 11, hp: 1.6 * mobScale, maxHp: 1.6 * mobScale, color: '#22C55E', darkColor: '#16A34A', cooldown: 1.2 };
    case 'boss_fortress':
      return { ...base, name: 'ЗАЛІЗНИЙ БАСТІОН', isBoss: true, radius: 36, hp: 48 * scale, maxHp: 48 * scale, color: '#334155', darkColor: '#0F172A', cooldown: 1.2, stateTimer: 3.0, phase: 1 };
    case 'boss_ricochet':
      return { ...base, name: 'КОРОЛЬ РИКОШЕТУ', isBoss: true, radius: 34, hp: 44 * scale, maxHp: 44 * scale, color: '#DC2626', darkColor: '#991B1B', cooldown: 1.25, stateTimer: 2.8, phase: 1 };
    case 'boss_tesla':
      return { ...base, name: 'ТЕСЛА-ТИТАН', isBoss: true, radius: 35, hp: 52 * scale, maxHp: 52 * scale, color: '#7C3AED', darkColor: '#5B21B6', cooldown: 1.05, stateTimer: 2.5, phase: 1 };
  }
}

export function spawnMiniTank(id: number, x: number, y: number, floorNum: number): EnemyState {
  return makeEnemy(id, 'mini', x, y, floorNum);
}

// Unique enemy rosters per location!
export function pickEnemyForRole(
  floorNum: number,
  role: 'melee' | 'ranged' | 'puddle' | 'special' | 'any',
  rng: SeededRng
): EnemyKind {
  const f = Math.max(1, Math.min(5, floorNum));
  const rosters: Record<number, Record<typeof role, EnemyKind[]>> = {
    1: {
      // Тренувальний полігон (10 видів, БЕЗ щитовика!)
      melee: ['saw_drone', 'blade_beetle', 'wasp_drone', 'spark_fly'],
      ranged: ['scout', 'turret', 'frost_orb'],
      puddle: ['acid_slug'],
      special: ['splitter', 'bomber', 'dart_gnat'],
      any: ['scout', 'turret', 'saw_drone', 'acid_slug', 'blade_beetle', 'wasp_drone', 'spark_fly', 'dart_gnat', 'splitter', 'frost_orb'],
    },
    2: {
      // Поле битви · Жовта зона (10 видів, БЕЗ щитовика!)
      melee: ['saw_drone', 'ram_hound', 'blade_beetle', 'wasp_drone', 'dart_gnat'],
      ranged: ['soldier', 'turret', 'bomber', 'flame_bug'],
      puddle: ['acid_slug', 'oil_crawler'],
      special: ['kamikaze_bot', 'splitter', 'charger', 'ember_moth'],
      any: ['soldier', 'acid_slug', 'oil_crawler', 'ram_hound', 'kamikaze_bot', 'bomber', 'wasp_drone', 'dart_gnat', 'flame_bug', 'ember_moth'],
    },
    3: {
      // Червона зона (10+ видів, щитовик зʼявляється тут)
      melee: ['ram_hound', 'blade_beetle', 'ember_moth', 'dart_gnat'],
      ranged: ['soldier', 'sniper', 'bomber', 'flame_bug', 'rail_spider'],
      puddle: ['oil_crawler', 'acid_slug'],
      special: ['kamikaze_bot', 'mortar_bug', 'shield_guard', 'frost_orb'],
      any: ['oil_crawler', 'kamikaze_bot', 'mortar_bug', 'sniper', 'bomber', 'ram_hound', 'shield_guard', 'ember_moth', 'flame_bug', 'rail_spider'],
    },
    4: {
      // Територія противника (10+ видів)
      melee: ['saw_drone', 'ram_hound', 'blade_beetle', 'spark_fly', 'void_mote'],
      ranged: ['sniper', 'soldier', 'turret', 'rail_spider', 'frost_orb'],
      puddle: ['acid_slug', 'oil_crawler'],
      special: ['shield_guard', 'summoner_hive', 'mortar_bug', 'kamikaze_bot'],
      any: ['shield_guard', 'summoner_hive', 'mortar_bug', 'sniper', 'saw_drone', 'kamikaze_bot', 'spark_fly', 'void_mote', 'rail_spider', 'frost_orb'],
    },
    5: {
      // Цитадель Безодні (10+ видів)
      melee: ['ram_hound', 'saw_drone', 'blade_beetle', 'void_mote', 'ember_moth'],
      ranged: ['sniper', 'bomber', 'soldier', 'rail_spider', 'flame_bug'],
      puddle: ['oil_crawler', 'acid_slug'],
      special: ['summoner_hive', 'mortar_bug', 'shield_guard', 'kamikaze_bot', 'frost_orb'],
      any: ['summoner_hive', 'mortar_bug', 'shield_guard', 'kamikaze_bot', 'sniper', 'oil_crawler', 'void_mote', 'ember_moth', 'rail_spider', 'flame_bug'],
    },
  };
  return rng.pick(rosters[f][role]);
}

export interface GenerateFloorOptions {
  mapSize?: RogueliteMapSize;
  difficulty?: Difficulty;
  forceModifier?: FloorModifier;
  forceCurse?: FloorCurse;
  hasSpecialShopModule?: boolean;
}

const GRID_SIZE = 13;
const START_GX = 6;
const START_GY = 6;

const CARDINAL_DIRS: Array<{ dir: DoorDir; dx: number; dy: number; opp: DoorDir }> = [
  { dir: 'N', dx: 0, dy: -1, opp: 'S' },
  { dir: 'S', dx: 0, dy: 1, opp: 'N' },
  { dir: 'E', dx: 1, dy: 0, opp: 'W' },
  { dir: 'W', dx: -1, dy: 0, opp: 'E' },
];

function inGrid13(gx: number, gy: number): boolean {
  return gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE;
}

function getFloorDifficultyRange(floorNumber: number, difficulty: Difficulty): [number, number] {
  const hardBoost = difficulty === 'hard' ? 1 : 0;
  if (floorNumber >= 9) return [7, 10];
  switch (floorNumber) {
    case 1:
      return [1, 5 + hardBoost];
    case 2:
      return [5, 10];
    case 3:
      return [1, 5 + hardBoost];
    case 4:
      return [5, 10];
    case 5:
      return [3, 8 + hardBoost];
    case 6:
      return [6, 10];
    case 7:
      return [5, 10];
    default:
      return [7, 10];
  }
}

export function generateRogueliteFloor(
  seedStr: string,
  floorNumber: number,
  seenItemIds: Set<number>,
  mapSizeOrOpts: RogueliteMapSize | GenerateFloorOptions = 'standard'
): RogueliteFloor {
  const opts: GenerateFloorOptions =
    typeof mapSizeOrOpts === 'string' ? { mapSize: mapSizeOrOpts } : mapSizeOrOpts;
  const mapSize = opts.mapSize ?? 'standard';
  const difficulty: Difficulty = opts.difficulty ?? 'medium';
  const hasSpecialShopModule = Boolean(opts.hasSpecialShopModule);

  const rng = new SeededRng(`${seedStr}_floor_${floorNumber}_grid13`);
  const location = getLocationTheme(floorNumber, rng.int(0, 1));
  const zone = getZoneForFloor(floorNumber);
  const difficultyRange = getFloorDifficultyRange(floorNumber, difficulty);

  // Determine Floor Modifier & Floor Curse (5 Curses: blindness, confusion, xl, blackout, unknown_hp)
  // Strict XL rule: ONLY allowed on odd floors 1, 3, 5, 7 — NEVER above floor 8!
  const xlAllowedHere = floorNumber <= 7 && floorNumber % 2 === 1;
  let modifier: FloorModifier = opts.forceModifier ?? 'none';
  let curse: FloorCurse = opts.forceCurse ?? 'none';

  if (floorNumber >= 9) {
    modifier = 'abyss';
    if (curse === 'xl') curse = 'none';
  } else {
    if (modifier === 'xl' && !xlAllowedHere) {
      modifier = 'none';
    }
    if (curse === 'xl' && !xlAllowedHere) {
      curse = 'none';
    }
    if (modifier === 'none' && mapSize === 'operation' && xlAllowedHere) {
      modifier = 'xl';
      curse = 'xl';
    }
    if (curse === 'none' && modifier === 'none') {
      const curseChance = floorNumber === 1 ? 0.18 : difficulty === 'hard' ? 0.48 : 0.36;
      if (rng.chance(curseChance)) {
        const cursePool: Exclude<FloorCurse, 'none'>[] = xlAllowedHere
          ? ['blindness', 'confusion', 'xl', 'blackout', 'unknown_hp']
          : ['blindness', 'confusion', 'blackout', 'unknown_hp'];
        curse = rng.pick(cursePool);
      } else if (floorNumber >= 2 && rng.chance(0.1)) {
        modifier = 'lost';
      }
    }
    if (curse === 'xl' && xlAllowedHere) {
      modifier = 'xl';
    } else if (modifier === 'xl' && xlAllowedHere) {
      curse = 'xl';
    }
  }

  const curseMeta = curse !== 'none' ? CURSE_META[curse] : null;
  const curseLabel = curseMeta ? curseMeta.label : null;
  const curseDesc = curseMeta ? curseMeta.desc : null;

  const modifierLabel =
    modifier === 'abyss'
      ? 'ПОЛІГОН БЕЗОДНІ'
      : modifier === 'xl'
        ? 'СЕКТОР XL (ЗДВОЄНИЙ)'
        : modifier === 'lost'
          ? 'ЗАГУБЛЕНИЙ СИГНАЛ'
          : null;

  // NumberOfRooms formula per GDD + 800.md spec (XL = ×1.7 rooms)
  const floorDepth = Math.max(1, floorNumber);
  const baseRoll = rng.int(5, 6);
  const baseStandardRooms = Math.min(20, Math.floor(3.33 * floorDepth + baseRoll));
  let targetRoomCount: number;
  if (modifier === 'abyss') {
    targetRoomCount = rng.int(50, 59);
  } else if (modifier === 'xl') {
    targetRoomCount = Math.min(42, Math.max(18, Math.round(baseStandardRooms * 1.7)));
  } else {
    targetRoomCount = baseStandardRooms;
    if (mapSize === 'compact') {
      targetRoomCount = Math.max(8, targetRoomCount - 2);
    }
  }

  if (difficulty === 'hard' && modifier !== 'abyss') {
    const hardBonus = rng.int(2, 3);
    targetRoomCount = Math.min(modifier === 'xl' ? 44 : 22, targetRoomCount + hardBonus);
  }
  if (modifier === 'lost') {
    targetRoomCount = Math.min(24, targetRoomCount + 4);
  }

  // Minimum Dead Ends requirement: >= 5 on Floor 1, >= 6 on Floors 2+
  const minDeadEnds = Math.min(floorNumber === 1 ? 5 : 6, Math.max(4, targetRoomCount - 2));

  // === 13×13 BFS Queue Topology Generation with Anti-Clumping & Dead-End Restart ===
  let bestCoords: Array<{ gx: number; gy: number }> = [];
  let bestDeadEndCount = -1;

  for (let attempt = 0; attempt < 48; attempt++) {
    const attemptRng = new SeededRng(`${seedStr}_floor_${floorNumber}_topo_${attempt}`);
    const occupied = new Set<string>([roomKey(START_GX, START_GY)]);
    const coords: Array<{ gx: number; gy: number }> = [{ gx: START_GX, gy: START_GY }];
    const queue: Array<{ gx: number; gy: number }> = [{ gx: START_GX, gy: START_GY }];

    const countNeighbors = (gx: number, gy: number): number => {
      let c = 0;
      for (const d of CARDINAL_DIRS) {
        if (occupied.has(roomKey(gx + d.dx, gy + d.dy))) c++;
      }
      return c;
    };

    let guard = 0;
    while (coords.length < targetRoomCount && guard < 600) {
      guard++;
      if (queue.length === 0) {
        // Re-seed BFS frontier from existing nodes that still have valid non-clumping exits
        const frontier = coords.filter((n) =>
          CARDINAL_DIRS.some((d) => {
            const nx = n.gx + d.dx;
            const ny = n.gy + d.dy;
            return inGrid13(nx, ny) && !occupied.has(roomKey(nx, ny)) && countNeighbors(nx, ny) <= 1;
          })
        );
        if (frontier.length === 0) break;
        queue.push(attemptRng.pick(frontier));
      }

      const cur = queue.shift()!;
      const shuffledDirs = attemptRng.shuffle([...CARDINAL_DIRS]);
      let expandedHere = 0;

      for (const d of shuffledDirs) {
        if (coords.length >= targetRoomCount) break;
        const nx = cur.gx + d.dx;
        const ny = cur.gy + d.dy;
        if (!inGrid13(nx, ny)) continue;
        const nk = roomKey(nx, ny);
        if (occupied.has(nk)) continue;

        // Anti-clumping rule: NEVER create a room if target cell already has > 1 filled neighbor
        if (countNeighbors(nx, ny) > 1) continue;

        // Branching probability (ensures lively dead-end tree branches)
        const isStart = cur.gx === START_GX && cur.gy === START_GY;
        const branchProb = isStart ? 0.8 : expandedHere === 0 ? 0.68 : 0.44;
        if (!attemptRng.chance(branchProb)) continue;

        occupied.add(nk);
        const node = { gx: nx, gy: ny };
        coords.push(node);
        queue.push(node);
        expandedHere++;
      }
    }

    // Count dead ends (non-start rooms with degree === 1)
    let deadEnds = 0;
    for (const c of coords) {
      if (c.gx === START_GX && c.gy === START_GY) continue;
      if (countNeighbors(c.gx, c.gy) === 1) deadEnds++;
    }

    const scoreMatch =
      coords.length === targetRoomCount && deadEnds >= minDeadEnds;
    if (
      coords.length > bestCoords.length ||
      (coords.length === bestCoords.length && deadEnds > bestDeadEndCount)
    ) {
      bestCoords = coords;
      bestDeadEndCount = deadEnds;
    }
    if (scoreMatch) break;
  }

  // Instantiate RoomNodes on the 13×13 grid
  const rooms = new Map<string, RoomNode>();
  let nextEntityId = 1;
  const startId = roomKey(START_GX, START_GY);

  for (const c of bestCoords) {
    const id = roomKey(c.gx, c.gy);
    rooms.set(id, {
      id,
      gx: c.gx,
      gy: c.gy,
      type: id === startId ? 'start' : 'combat',
      doors: {},
      lockedTreasure: false,
      secretWallDir: null,
      secretRevealed: false,
      visited: id === startId,
      cleared: id === startId,
      revealedOnMap: id === startId,
      layoutName: id === startId ? 'Стартовий сектор [6,6]' : '',
      tiles: [],
      decorSpots: [],
      walls: [],
      crates: [],
      pedestals: [],
      pickups: [],
      enemies: [],
      puddles: [],
      mortars: [],
      debris: [],
      traps: [],
      interactives: [],
      trapdoorOpen: false,
      bossName: null,
      layoutStyle: rng.int(0, 39),
    });
  }

  for (const room of rooms.values()) {
    for (const d of CARDINAL_DIRS) {
      const nbId = roomKey(room.gx + d.dx, room.gy + d.dy);
      if (rooms.has(nbId)) room.doors[d.dir] = nbId;
    }
  }

  // Compute exact BFS distances from start [6,6]
  const bfsDist = new Map<string, number>([[startId, 0]]);
  const distQueue: string[] = [startId];
  while (distQueue.length > 0) {
    const curId = distQueue.shift()!;
    const curD = bfsDist.get(curId)!;
    const curRoom = rooms.get(curId)!;
    for (const nbId of Object.values(curRoom.doors)) {
      if (nbId && rooms.has(nbId) && !bfsDist.has(nbId)) {
        bfsDist.set(nbId, curD + 1);
        distQueue.push(nbId);
      }
    }
  }
  const distFromStart = (r: RoomNode) =>
    bfsDist.get(r.id) ?? (Math.abs(r.gx - START_GX) + Math.abs(r.gy - START_GY));

  const isSpecialType = (t: RoomType) => t !== 'combat' && t !== 'start';
  const hasSpecialNeighbor = (room: RoomNode): boolean => {
    for (const nbId of Object.values(room.doors)) {
      if (!nbId) continue;
      const nb = rooms.get(nbId);
      if (nb && isSpecialType(nb.type)) return true;
    }
    return false;
  };
  const isInteriorCell = (r: RoomNode) =>
    r.gx > 0 && r.gx < GRID_SIZE - 1 && r.gy > 0 && r.gy < GRID_SIZE - 1;

  const nonStart = Array.from(rooms.values()).filter((r) => r.type !== 'start');
  const allDeadEnds = nonStart
    .filter((r) => Object.keys(r.doors).length === 1)
    .sort((a, b) => distFromStart(b) - distFromStart(a));
  const deadEndCount = allDeadEnds.length;

  const pickDeadEnd = (
    predicate: (r: RoomNode) => boolean,
    fallbackNonStart = false
  ): RoomNode | null => {
    const found = allDeadEnds.find((r) => r.type === 'combat' && predicate(r));
    if (found) return found;
    if (!fallbackNonStart) return null;
    const fb = nonStart
      .filter((r) => r.type === 'combat' && predicate(r))
      .sort((a, b) => distFromStart(b) - distFromStart(a));
    return fb[0] ?? null;
  };

  // === PRIORITY 1: BOSS ROOM (farthest dead end from [6,6]) ===
  const bossRoom =
    pickDeadEnd(() => true, true) ?? nonStart[nonStart.length - 1];
  bossRoom.type = 'boss';
  bossRoom.isSpecial = true;
  bossRoom.cleared = false;

  // On XL floors: generate 2 adjacent Boss rooms!
  let secondBossRoomId: string | null = null;
  if (modifier === 'xl') {
    for (const d of rng.shuffle([...CARDINAL_DIRS])) {
      const bx = bossRoom.gx + d.dx;
      const by = bossRoom.gy + d.dy;
      const bk = roomKey(bx, by);
      if (!inGrid13(bx, by) || rooms.has(bk)) continue;
      let adj = 0;
      for (const ad of CARDINAL_DIRS) {
        if (rooms.has(roomKey(bx + ad.dx, by + ad.dy))) adj++;
      }
      if (adj <= 1) {
        const b2: RoomNode = {
          id: bk,
          gx: bx,
          gy: by,
          type: 'boss',
          doors: { [d.opp]: bossRoom.id },
          lockedTreasure: false,
          secretWallDir: null,
          secretRevealed: true,
          visited: false,
          cleared: false,
          revealedOnMap: false,
          layoutName: 'Подвійний сектор Боса (XL)',
          tiles: [],
          decorSpots: [],
          walls: [],
          crates: [],
          pedestals: [],
          pickups: [],
          enemies: [],
          puddles: [],
          mortars: [],
          debris: [],
          traps: [],
          interactives: [],
          trapdoorOpen: false,
          bossName: null,
          layoutStyle: rng.int(0, 39),
          isSpecial: true,
          isSecondBoss: true,
        };
        rooms.set(bk, b2);
        bossRoom.doors[d.dir] = bk;
        secondBossRoomId = bk;
        break;
      }
    }
  }

  // === PRIORITY 2: SUPER SECRET (dead end bordering ONLY 1 normal combat room, never special, never on 13×13 edge) ===
  let superSecretRoomId: string | null = null;
  const superDeadEnd = pickDeadEnd((r) => {
    if (!isInteriorCell(r) || hasSpecialNeighbor(r)) return false;
    const neighborIds = Object.values(r.doors).filter(Boolean) as string[];
    if (neighborIds.length !== 1) return false;
    const nb = rooms.get(neighborIds[0]);
    return Boolean(nb && nb.type === 'combat');
  }, false);

  if (superDeadEnd) {
    superDeadEnd.type = 'super_secret';
    superDeadEnd.isSpecial = true;
    superDeadEnd.cleared = true;
    superDeadEnd.revealedOnMap = false;
    superDeadEnd.layoutName = 'Супер-секретний бункер';
    superSecretRoomId = superDeadEnd.id;
  }

  // === PRIORITY 3: SHOP & TREASURE (Guaranteed ONLY in Zones 1–3, i.e., Floors 1–6; XL gets 2 Treasure rooms!) ===
  const allowSupplyRooms = floorNumber <= 6 || hasSpecialShopModule;
  let treasureRoomId = '';
  let secondTreasureRoomId: string | null = null;
  let shopRoomId = '';

  if (allowSupplyRooms) {
    const treasureRoom =
      pickDeadEnd((r) => !hasSpecialNeighbor(r), false) ??
      pickDeadEnd(() => true, true);
    if (treasureRoom) {
      treasureRoom.type = 'treasure';
      treasureRoom.isSpecial = true;
      treasureRoom.cleared = true;
      treasureRoom.lockedTreasure = floorNumber >= 2;
      treasureRoom.layoutName = 'Арсенал';
      treasureRoomId = treasureRoom.id;
    }

    // XL floors guarantee a 2nd Treasure room!
    if (modifier === 'xl') {
      const treasureRoom2 =
        pickDeadEnd((r) => !hasSpecialNeighbor(r), false) ??
        pickDeadEnd(() => true, true);
      if (treasureRoom2) {
        treasureRoom2.type = 'treasure';
        treasureRoom2.isSpecial = true;
        treasureRoom2.cleared = true;
        treasureRoom2.lockedTreasure = floorNumber >= 2;
        treasureRoom2.layoutName = 'Арсенал II (XL)';
        secondTreasureRoomId = treasureRoom2.id;
      }
    }

    const shopRoom =
      pickDeadEnd((r) => !hasSpecialNeighbor(r), false) ??
      pickDeadEnd(() => true, true);
    if (shopRoom) {
      shopRoom.type = 'shop';
      shopRoom.isSpecial = true;
      shopRoom.cleared = true;
      shopRoom.layoutName = 'Склад постачання';
      shopRoomId = shopRoom.id;
    }
  }

  // === PRIORITY 4: OPTIONAL SPECIAL ROOMS IN REMAINING DEAD ENDS ===
  // 4a. Orbital Beacon / Обсерваторія (1% base in Zones 1–3)
  if (zone <= 3 && rng.chance(0.01)) {
    const beacon = pickDeadEnd((r) => !hasSpecialNeighbor(r), false);
    if (beacon) {
      beacon.type = 'orbital_beacon';
      beacon.isSpecial = true;
      beacon.cleared = true;
      beacon.layoutName = 'Орбітальний маяк · Обсерваторія';
    }
  }

  // 4b. Sacrifice / Блокпост (~14%)
  if (rng.chance(0.14)) {
    const sacRoom = pickDeadEnd((r) => !hasSpecialNeighbor(r), false);
    if (sacRoom) {
      sacRoom.type = 'sacrifice';
      sacRoom.isSpecial = true;
      sacRoom.layoutName = 'Блокпост (за ключ)';
      sacRoom.cleared = true;
      sacRoom.sacrificePaid = false;
      sacRoom.lockedBlockpost = true;
    }
  }

  // 4c. Archive / Штабна бібліотека (5%)
  if (rng.chance(0.05)) {
    const archiveRoom = pickDeadEnd((r) => !hasSpecialNeighbor(r), false);
    if (archiveRoom) {
      archiveRoom.type = 'archive';
      archiveRoom.isSpecial = true;
      archiveRoom.cleared = true;
      archiveRoom.layoutName = 'Штабна бібліотека';
    }
  }

  // 4d. Minefield / Мінована зона (50%)
  if (rng.chance(0.5)) {
    const mfRoom = pickDeadEnd((r) => !hasSpecialNeighbor(r), false);
    if (mfRoom) {
      mfRoom.type = 'minefield';
      mfRoom.isSpecial = true;
      mfRoom.cleared = true;
      mfRoom.layoutName = 'Мінована зона';
    }
  }

  // 4e. Mini-boss (50% on Floor 1, 25% on Floors 2+)
  if (rng.chance(floorNumber === 1 ? 0.5 : 0.25)) {
    const mbRoom = pickDeadEnd((r) => !hasSpecialNeighbor(r), false);
    if (mbRoom) {
      mbRoom.type = 'mini_boss';
      mbRoom.isSpecial = true;
      mbRoom.cleared = false;
      mbRoom.layoutName = 'Засідка міні-боса';
    }
  }

  // 4f. Challenge Arena (occasional on Floors 2+ if spare dead end exists)
  if (floorNumber >= 2 && rng.chance(0.32)) {
    const chRoom = pickDeadEnd((r) => !hasSpecialNeighbor(r), false);
    if (chRoom) {
      chRoom.type = 'challenge';
      chRoom.isSpecial = true;
      chRoom.layoutName = 'Арена випробувань';
      chRoom.challengeWavesLeft = 2;
      chRoom.cleared = false;
    }
  }

  // === PRIORITY 5: SECRET ROOM (empty cell inside 13×13 bordering 3-4 rooms, NEVER next to boss) ===
  let secretRoomId: string | null = null;
  const secretCandidates: Array<{
    sx: number;
    sy: number;
    adj: Array<{ room: RoomNode; dir: DoorDir; opp: DoorDir }>;
  }> = [];
  const checkedEmpty = new Set<string>();

  for (const room of rooms.values()) {
    if (room.type === 'boss' || room.type === 'super_secret' || room.secretWallDir) continue;
    for (const d of CARDINAL_DIRS) {
      if (room.doors[d.dir]) continue;
      const sx = room.gx + d.dx;
      const sy = room.gy + d.dy;
      if (!inGrid13(sx, sy)) continue;
      const sk = roomKey(sx, sy);
      if (rooms.has(sk) || checkedEmpty.has(sk)) continue;
      checkedEmpty.add(sk);

      const adj: Array<{ room: RoomNode; dir: DoorDir; opp: DoorDir }> = [];
      let touchesBossOrSuper = false;
      for (const ad of CARDINAL_DIRS) {
        const nb = rooms.get(roomKey(sx + ad.dx, sy + ad.dy));
        if (!nb) continue;
        if (nb.type === 'boss' || nb.type === 'super_secret') touchesBossOrSuper = true;
        adj.push({ room: nb, dir: ad.opp, opp: ad.dir });
      }
      if (!touchesBossOrSuper && adj.length > 0) {
        secretCandidates.push({ sx, sy, adj });
      }
    }
  }
  // Prefer 3-4 adjacent rooms first, then 2, then 1
  secretCandidates.sort((a, b) => b.adj.length - a.adj.length);
  const chosenSecret = secretCandidates[0];
  if (chosenSecret) {
    const sk = roomKey(chosenSecret.sx, chosenSecret.sy);
    const primary = chosenSecret.adj[0];
    const secretNode: RoomNode = {
      id: sk,
      gx: chosenSecret.sx,
      gy: chosenSecret.sy,
      type: 'secret',
      doors: { [primary.opp]: primary.room.id },
      lockedTreasure: false,
      secretWallDir: null,
      secretRevealed: true,
      visited: false,
      cleared: true,
      revealedOnMap: false,
      layoutName: 'Секретний бункер',
      tiles: [],
      decorSpots: [],
      walls: [],
      crates: [],
      pedestals: [],
      pickups: [],
      enemies: [],
      puddles: [],
      mortars: [],
      debris: [],
      traps: [],
      interactives: [],
      trapdoorOpen: false,
      bossName: null,
      layoutStyle: 0,
      isSpecial: true,
    };
    rooms.set(sk, secretNode);
    primary.room.doors[primary.dir] = sk;
    primary.room.secretWallDir = primary.dir;
    primary.room.secretRevealed = false;
    secretRoomId = sk;
  }

  // === PRIORITY 6: ULTRA SECRET ROOM (outside main map between 2+ red-room slots adjacent to special rooms) ===
  let ultraSecretRoomId: string | null = null;
  const redRoomSlots = new Map<string, { gx: number; gy: number; hostSpecial: RoomNode; dirFromHost: DoorDir; oppDir: DoorDir }>();
  for (const room of rooms.values()) {
    if (!isSpecialType(room.type) || room.type === 'boss' || room.type === 'secret' || room.type === 'super_secret') continue;
    for (const d of CARDINAL_DIRS) {
      const rx = room.gx + d.dx;
      const ry = room.gy + d.dy;
      const rk = roomKey(rx, ry);
      if (inGrid13(rx, ry) && !rooms.has(rk) && !redRoomSlots.has(rk)) {
        redRoomSlots.set(rk, { gx: rx, gy: ry, hostSpecial: room, dirFromHost: d.dir, oppDir: d.opp });
      }
    }
  }
  const ultraCandidates: Array<{ ux: number; uy: number; redNeighbors: number; viaRed: { gx: number; gy: number; hostSpecial: RoomNode; dirFromHost: DoorDir; oppDir: DoorDir } }> = [];
  const checkedUltra = new Set<string>();
  for (const red of redRoomSlots.values()) {
    for (const d of CARDINAL_DIRS) {
      const ux = red.gx + d.dx;
      const uy = red.gy + d.dy;
      const uk = roomKey(ux, uy);
      if (!inGrid13(ux, uy) || rooms.has(uk) || redRoomSlots.has(uk) || checkedUltra.has(uk)) continue;
      checkedUltra.add(uk);
      // Must NOT directly touch any existing normal/main room (strictly outside main map)
      let touchesMain = false;
      let redAdj = 0;
      for (const ad of CARDINAL_DIRS) {
        const nk = roomKey(ux + ad.dx, uy + ad.dy);
        if (rooms.has(nk)) touchesMain = true;
        if (redRoomSlots.has(nk)) redAdj++;
      }
      if (!touchesMain && redAdj >= 2) {
        ultraCandidates.push({ ux, uy, redNeighbors: redAdj, viaRed: red });
      }
    }
  }
  ultraCandidates.sort((a, b) => b.redNeighbors - a.redNeighbors);
  if (ultraCandidates.length > 0) {
    const pickUltra = ultraCandidates[0];
    const uk = roomKey(pickUltra.ux, pickUltra.uy);
    const ultraNode: RoomNode = {
      id: uk,
      gx: pickUltra.ux,
      gy: pickUltra.uy,
      type: 'ultra_secret',
      doors: {},
      lockedTreasure: false,
      secretWallDir: null,
      secretRevealed: true,
      visited: false,
      cleared: true,
      revealedOnMap: false,
      layoutName: 'Ультра-секретний архів',
      tiles: [],
      decorSpots: [],
      walls: [],
      crates: [],
      pedestals: [],
      pickups: [],
      enemies: [],
      puddles: [],
      mortars: [],
      debris: [],
      traps: [],
      interactives: [],
      trapdoorOpen: false,
      bossName: null,
      layoutStyle: 0,
      isSpecial: true,
    };
    rooms.set(uk, ultraNode);
    ultraSecretRoomId = uk;
  }

  // Angel (Штаб командування) or Devil (Чорний ринок) room (unlocked/guaranteed portal after Floor 2+ boss)
  let specialRoomId: string | null = null;
  const specialType: 'angel' | 'devil' = rng.chance(0.5) ? 'angel' : 'devil';
  for (const room of rooms.values()) {
    if (isSpecialType(room.type) || room.type === 'start') continue;
    for (const d of CARDINAL_DIRS) {
      if (room.doors[d.dir]) continue;
      const sx = room.gx + d.dx;
      const sy = room.gy + d.dy;
      if (!inGrid13(sx, sy)) continue;
      const sk = roomKey(sx, sy);
      if (rooms.has(sk)) continue;
      let adj = 0;
      for (const ad of CARDINAL_DIRS) {
        if (rooms.has(roomKey(sx + ad.dx, sy + ad.dy))) adj++;
      }
      if (adj > 1) continue;
      const spNode: RoomNode = {
        id: sk,
        gx: sx,
        gy: sy,
        type: specialType,
        doors: { [d.opp]: room.id },
        lockedTreasure: false,
        secretWallDir: null,
        secretRevealed: true,
        visited: false,
        cleared: true,
        revealedOnMap: modifier !== 'lost',
        layoutName: specialType === 'angel' ? 'Штаб командування' : 'Чорний ринок',
        tiles: [],
        decorSpots: [],
        walls: [],
        crates: [],
        pedestals: [],
        pickups: [],
        enemies: [],
        puddles: [],
        mortars: [],
        debris: [],
        traps: [],
        interactives: [],
        trapdoorOpen: false,
        bossName: null,
        layoutStyle: 0,
        isSpecial: true,
      };
      rooms.set(sk, spNode);
      room.doors[d.dir] = sk;
      specialRoomId = sk;
      break;
    }
    if (specialRoomId) break;
  }

  // Anti-softlock BFS reachability check from Start [6,6] -> Boss & Treasure
  const reachable = new Set<string>([startId]);
  const reachQueue: string[] = [startId];
  while (reachQueue.length > 0) {
    const cur = rooms.get(reachQueue.shift()!)!;
    for (const nbId of Object.values(cur.doors)) {
      if (nbId && rooms.has(nbId) && !reachable.has(nbId)) {
        reachable.add(nbId);
        reachQueue.push(nbId);
      }
    }
  }
  const startNode = rooms.get(startId)!;
  const mustReach = [bossRoom, ...(treasureRoomId ? [rooms.get(treasureRoomId)!] : [])];
  for (const keyRoom of mustReach) {
    if (keyRoom && !reachable.has(keyRoom.id)) {
      const openDir = CARDINAL_DIRS.find((d) => !startNode.doors[d.dir]);
      if (openDir) {
        startNode.doors[openDir.dir] = keyRoom.id;
        keyRoom.doors[openDir.opp] = startNode.id;
        reachable.add(keyRoom.id);
      }
    }
  }

  const pickPoolItem = (pool: ItemPool, minQ: 0 | 1 | 2 | 3 | 4 = 0): RogueliteItem => {
    const item = pickItemFromPool(rng, pool, minQ, seenItemIds);
    seenItemIds.add(item.id);
    return item;
  };

  // === POPULATE ALL ROOMS ===
  for (const room of rooms.values()) {
    if (
      room.type === 'treasure' ||
      room.type === 'angel' ||
      room.type === 'devil' ||
      room.type === 'orbital_beacon' ||
      room.type === 'archive' ||
      room.type === 'ultra_secret'
    ) {
      room.tiles = [
        { id: nextEntityId++, kind: 'pillar', col: 1, row: 1, x: 148, y: 124, w: 56, h: 56, hp: 999 },
        { id: nextEntityId++, kind: 'pillar', col: 13, row: 1, x: 820, y: 124, w: 56, h: 56, hp: 999 },
        { id: nextEntityId++, kind: 'pillar', col: 1, row: 7, x: 148, y: 460, w: 56, h: 56, hp: 999 },
        { id: nextEntityId++, kind: 'pillar', col: 13, row: 7, x: 820, y: 460, w: 56, h: 56, hp: 999 },
      ];
    } else if (room.type === 'boss' || room.type === 'mini_boss') {
      room.tiles = [
        { id: nextEntityId++, kind: 'pillar', col: 2, row: 2, x: 204, y: 180, w: 56, h: 56, hp: 999 },
        { id: nextEntityId++, kind: 'pillar', col: 12, row: 2, x: 764, y: 180, w: 56, h: 56, hp: 999 },
        { id: nextEntityId++, kind: 'pillar', col: 2, row: 6, x: 204, y: 404, w: 56, h: 56, hp: 999 },
        { id: nextEntityId++, kind: 'pillar', col: 12, row: 6, x: 764, y: 404, w: 56, h: 56, hp: 999 },
      ];
    }

    if (room.type === 'treasure') {
      const item = pickPoolItem('treasure', 0);
      room.pedestals.push({
        id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2, item,
        cost: 0, heartCost: 0, pool: 'treasure', taken: false,
      });
      room.pickups.push({
        id: nextEntityId++, x: ROOM_W / 2 - 115, y: ROOM_H / 2 + 12, vx: 0, vy: 0,
        kind: rng.chance(0.5) ? 'bomb' : 'key', bobPhase: rng.next() * Math.PI * 2, age: 0,
      });
    } else if (room.type === 'orbital_beacon') {
      const cosmic = pickPoolItem('angel', 3);
      room.pedestals.push({
        id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2, item: cosmic,
        cost: 0, heartCost: 0, pool: 'angel', taken: false,
      });
      room.pickups.push({
        id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2 + 95, vx: 0, vy: 0,
        kind: 'soul_heart', bobPhase: 0.6, age: 0,
      });
    } else if (room.type === 'archive') {
      const b1 = pickPoolItem('treasure', 1);
      const b2 = pickPoolItem('shop', 1);
      room.pedestals.push(
        { id: nextEntityId++, x: ROOM_W / 2 - 110, y: ROOM_H / 2, item: b1, cost: 0, heartCost: 0, pool: 'treasure', exclusiveGroup: 2, taken: false },
        { id: nextEntityId++, x: ROOM_W / 2 + 110, y: ROOM_H / 2, item: b2, cost: 0, heartCost: 0, pool: 'shop', exclusiveGroup: 2, taken: false }
      );
      room.pickups.push({
        id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2 + 88, vx: 0, vy: 0,
        kind: 'battery', bobPhase: 1.1, age: 0,
      });
    } else if (room.type === 'minefield') {
      // Tactical minefield / barrel depot with valuable supply pickups
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        room.crates.push({
          id: nextEntityId++,
          x: ROOM_W / 2 + Math.cos(a) * 145,
          y: ROOM_H / 2 + Math.sin(a) * 105,
          size: 32,
          hp: 2,
          kind: i % 2 === 0 ? 'barrel' : 'crate',
        });
      }
      room.pickups.push(
        { id: nextEntityId++, x: ROOM_W / 2 - 42, y: ROOM_H / 2, vx: 0, vy: 0, kind: 'bomb', bobPhase: 0, age: 0 },
        { id: nextEntityId++, x: ROOM_W / 2 + 42, y: ROOM_H / 2, vx: 0, vy: 0, kind: 'coin5', bobPhase: 1.4, age: 0 },
        { id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2 - 52, vx: 0, vy: 0, kind: 'key', bobPhase: 2.3, age: 0 }
      );
    } else if (room.type === 'mini_boss') {
      const miniKind = rng.pick(['shield_guard', 'mortar_bug', 'summoner_hive', 'rail_spider', 'charger'] as EnemyKind[]);
      const miniBoss = makeEnemy(nextEntityId++, miniKind, ROOM_W / 2, ROOM_H / 2, floorNumber);
      miniBoss.name = `ЕЛІТА · ${miniBoss.name.toUpperCase()}`;
      miniBoss.hp *= 2.4;
      miniBoss.maxHp *= 2.4;
      miniBoss.radius += 6;
      room.enemies.push(miniBoss);
      for (let i = 0; i < 2; i++) {
        const escortKind = pickEnemyForRole(zone, 'melee', rng);
        room.enemies.push(makeEnemy(nextEntityId++, escortKind, ROOM_W / 2 + (i === 0 ? -155 : 155), ROOM_H / 2, floorNumber));
      }
    } else if (room.type === 'angel') {
      const a1 = pickPoolItem('angel', 2);
      const a2 = pickPoolItem('angel', 2);
      room.pedestals.push(
        { id: nextEntityId++, x: ROOM_W / 2 - 115, y: ROOM_H / 2, item: a1, cost: 0, heartCost: 0, pool: 'angel', exclusiveGroup: 1, taken: false },
        { id: nextEntityId++, x: ROOM_W / 2 + 115, y: ROOM_H / 2, item: a2, cost: 0, heartCost: 0, pool: 'angel', exclusiveGroup: 1, taken: false }
      );
      room.pickups.push({ id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2 + 95, vx: 0, vy: 0, kind: 'soul_heart', bobPhase: 0, age: 0 });
    } else if (room.type === 'devil') {
      const d1 = pickPoolItem('devil', 3);
      const d2 = pickPoolItem('devil', 2);
      room.pedestals.push(
        { id: nextEntityId++, x: ROOM_W / 2 - 115, y: ROOM_H / 2, item: d1, cost: 0, heartCost: d1.heartCost || 2, pool: 'devil', taken: false },
        { id: nextEntityId++, x: ROOM_W / 2 + 115, y: ROOM_H / 2, item: d2, cost: 0, heartCost: d2.heartCost || 1, pool: 'devil', taken: false }
      );
    } else if (room.type === 'shop') {
      const item1 = pickPoolItem('shop', 0);
      const item2 = pickPoolItem('shop', 1);
      room.pedestals.push(
        { id: nextEntityId++, x: ROOM_W / 2 - 145, y: ROOM_H / 2 - 24, item: item1, cost: item1.price, heartCost: 0, pool: 'shop', taken: false },
        { id: nextEntityId++, x: ROOM_W / 2 + 145, y: ROOM_H / 2 - 24, item: item2, cost: item2.price, heartCost: 0, pool: 'shop', taken: false }
      );
      if (floorNumber >= 2) {
        const item3 = pickPoolItem('shop', 1);
        room.pedestals.push({
          id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2 - 58, item: item3, cost: item3.price, heartCost: 0, pool: 'shop', taken: false,
        });
      }
      const cons = pickWeightedItem(rng, 'consumable', undefined, seenItemIds);
      seenItemIds.add(cons.id);
      room.pickups.push(
        { id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2 + 72, vx: 0, vy: 0, kind: 'heart', bobPhase: 0, age: 0 },
        { id: nextEntityId++, x: ROOM_W / 2 - 105, y: ROOM_H / 2 + 80, vx: 0, vy: 0, kind: 'consumable', item: cons, bobPhase: 1.5, age: 0 },
        { id: nextEntityId++, x: ROOM_W / 2 + 105, y: ROOM_H / 2 + 80, vx: 0, vy: 0, kind: rng.chance(0.5) ? 'bomb' : 'key', bobPhase: 2.4, age: 0 }
      );
    } else if (room.type === 'secret') {
      const secretItem = pickPoolItem('secret', 2);
      room.pedestals.push({
        id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2 - 20, item: secretItem,
        cost: 0, heartCost: 0, pool: 'secret', taken: false,
      });
      for (let i = 0; i < 4; i++) {
        room.pickups.push({
          id: nextEntityId++, x: ROOM_W / 2 + (i - 1.5) * 48, y: ROOM_H / 2 + 64,
          vx: 0, vy: 0, kind: i === 0 ? 'bomb' : i === 1 ? 'key' : 'coin5', bobPhase: i * 0.8, age: 0,
        });
      }
    } else if (room.type === 'super_secret' || room.type === 'ultra_secret') {
      const ssItem = pickPoolItem('secret', room.type === 'ultra_secret' ? 4 : 3);
      room.pedestals.push({
        id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2 - 22, item: ssItem,
        cost: 0, heartCost: 0, pool: 'secret', taken: false,
      });
      room.pickups.push(
        { id: nextEntityId++, x: ROOM_W / 2 - 90, y: ROOM_H / 2 + 70, vx: 0, vy: 0, kind: 'soul_heart', bobPhase: 0, age: 0 },
        { id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2 + 78, vx: 0, vy: 0, kind: 'heart', bobPhase: 1, age: 0 },
        { id: nextEntityId++, x: ROOM_W / 2 + 90, y: ROOM_H / 2 + 70, vx: 0, vy: 0, kind: 'coin5', bobPhase: 2, age: 0 }
      );
    } else if (room.type === 'sacrifice') {
      room.tiles = [
        { id: nextEntityId++, kind: 'pillar', col: 2, row: 2, x: 204, y: 180, w: 56, h: 56, hp: 999 },
        { id: nextEntityId++, kind: 'pillar', col: 12, row: 2, x: 764, y: 180, w: 56, h: 56, hp: 999 },
      ];
      room.crates.push(
        { id: nextEntityId++, x: ROOM_W / 2 - 120, y: ROOM_H / 2 + 10, size: 34, hp: 2, kind: 'crate' },
        { id: nextEntityId++, x: ROOM_W / 2 + 120, y: ROOM_H / 2 + 10, size: 34, hp: 2, kind: 'crate' },
        { id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2 + 95, size: 34, hp: 2, kind: 'barrel' }
      );
      room.pickups.push(
        { id: nextEntityId++, x: ROOM_W / 2 - 55, y: ROOM_H / 2 - 40, vx: 0, vy: 0, kind: 'coin5', bobPhase: 0.4, age: 0 },
        { id: nextEntityId++, x: ROOM_W / 2 + 55, y: ROOM_H / 2 - 40, vx: 0, vy: 0, kind: 'key', bobPhase: 1.4, age: 0 },
        { id: nextEntityId++, x: ROOM_W / 2, y: ROOM_H / 2 - 90, vx: 0, vy: 0, kind: 'soul_heart', bobPhase: 2.2, age: 0 }
      );
    } else if (room.type === 'challenge') {
      room.tiles = [
        { id: nextEntityId++, kind: 'pillar', col: 2, row: 2, x: 204, y: 180, w: 56, h: 56, hp: 999 },
        { id: nextEntityId++, kind: 'pillar', col: 12, row: 2, x: 764, y: 180, w: 56, h: 56, hp: 999 },
        { id: nextEntityId++, kind: 'pillar', col: 2, row: 6, x: 204, y: 404, w: 56, h: 56, hp: 999 },
        { id: nextEntityId++, kind: 'pillar', col: 12, row: 6, x: 764, y: 404, w: 56, h: 56, hp: 999 },
      ];
      const waveInit = 3 + Math.min(2, Math.floor(floorNumber / 2));
      for (let i = 0; i < waveInit; i++) {
        const a = (i / waveInit) * Math.PI * 2;
        const ex = ROOM_W / 2 + Math.cos(a) * 190;
        const ey = ROOM_H / 2 + Math.sin(a) * 125;
        const kind = pickEnemyForRole(floorNumber, 'any', rng);
        room.enemies.push(makeEnemy(nextEntityId++, kind, ex, ey, floorNumber));
      }
      const chFeat = generateLocationFeatures(zone, room.tiles, rng, () => nextEntityId++, false);
      room.traps = chFeat.traps;
      room.interactives = chFeat.interactives;
    } else if (room.type === 'boss') {
      const zonePool = ZONE_BOSS_POOLS[zone].filter(
        (b) => !b.subZoneOnly || b.subZoneOnly === location.subtitle
      );
      const chosenDef =
        floorNumber >= FINAL_BOSS_FLOOR && !room.isSecondBoss
          ? ZONE_BOSS_POOLS[4][ZONE_BOSS_POOLS[4].length - 1]
          : rng.pick(zonePool.length > 0 ? zonePool : ZONE_BOSS_POOLS[zone]);
      const boss = makeEnemy(nextEntityId++, chosenDef.baseKind, ROOM_W / 2, ROOM_H / 2 - 20, floorNumber);
      boss.name = room.isSecondBoss ? `${chosenDef.name} II` : chosenDef.name;
      boss.color = chosenDef.color;
      boss.bossKey = chosenDef.key;
      boss.hp *= chosenDef.hpMult;
      boss.maxHp *= chosenDef.hpMult;
      if (chosenDef.key === 'boss_monolith_titan' || chosenDef.key === 'boss_mammoth_cruiser') {
        boss.radius = 40;
      }
      room.enemies.push(boss);
      room.bossName = boss.name;
      room.shape = '2x1';
      const bossFeat = generateLocationFeatures(zone, room.tiles, rng, () => nextEntityId++, true);
      room.traps = bossFeat.traps;
      room.interactives = bossFeat.interactives;
    } else if (room.type === 'combat') {
      // Weighted ASCII JSON room templates filtered by floor's difficulty range
      const pickedTpl = pickWeightedAsciiTemplate(zone, difficultyRange[0], difficultyRange[1], rng);
      const useAscii = Boolean(pickedTpl) && rng.chance(0.58);
      const diffScale = (difficultyRange[0] + difficultyRange[1]) * 0.5;
      const targetEnemies = Math.min(
        9,
        Math.max(3, Math.round(2.5 + floorNumber * 0.45 + diffScale * 0.22 + rng.int(0, 1)))
      );

      if (useAscii && pickedTpl) {
        const parsed = parseAsciiTemplate(pickedTpl, () => nextEntityId++);
        room.layoutName = parsed.name;
        room.shape = parsed.shape;
        room.difficulty = parsed.difficulty;
        room.tiles = parsed.tiles;
        const planned = Math.min(parsed.enemySpots.length, targetEnemies);
        for (let i = 0; i < planned; i++) {
          const pt = parsed.enemySpots[i];
          const kind = pickEnemyForRole(zone, 'any', rng);
          room.enemies.push(makeEnemy(nextEntityId++, kind, pt.x, pt.y, floorNumber));
        }
        for (const cs of parsed.crateSpots) {
          room.crates.push({
            id: nextEntityId++,
            x: cs.x,
            y: cs.y,
            size: 32,
            hp: 2,
            kind: cs.barrel ? 'barrel' : 'crate',
          });
        }
      } else {
        const bp = pickRoomLayout(zone, rng);
        room.layoutName = bp.name;
        room.shape = rng.pick(['1x1', '1x1', '1x2', '2x1', 'narrow', 'L-shape'] as RoomShape[]);
        room.difficulty = rng.int(difficultyRange[0], difficultyRange[1]);
        room.tiles = instantiateTilesFromBlueprint(bp, () => nextEntityId++, zone);
        room.decorSpots = bp.decorSpots;

        const plannedCount = Math.min(bp.enemySpots.length, targetEnemies);
        for (let i = 0; i < plannedCount; i++) {
          const spot = bp.enemySpots[i];
          const pt = tileCenter(spot.c, spot.r);
          const kind = pickEnemyForRole(zone, spot.role, rng);
          room.enemies.push(makeEnemy(nextEntityId++, kind, pt.x, pt.y, floorNumber));
        }
        for (const cs of bp.crateSpots) {
          const pt = tileCenter(cs.c, cs.r);
          const blocked = room.tiles.some(
            (t) => pt.x > t.x - 16 && pt.x < t.x + t.w + 16 && pt.y > t.y - 16 && pt.y < t.y + t.h + 16
          );
          if (blocked) continue;
          room.crates.push({
            id: nextEntityId++,
            x: pt.x,
            y: pt.y,
            size: 32,
            hp: 2,
            kind: cs.barrel ? 'barrel' : 'crate',
          });
        }
      }

      // Floor 4+ (Промзона / Кар'єр & deeper): higher density of explosive barrels / mine traps
      if (floorNumber >= 4 && room.crates.length < 4 && rng.chance(0.55)) {
        const pt = tileCenter(rng.int(3, 11), rng.int(2, 6));
        const blocked = room.tiles.some(
          (t) => pt.x > t.x - 18 && pt.x < t.x + t.w + 18 && pt.y > t.y - 18 && pt.y < t.y + t.h + 18
        );
        if (!blocked) {
          room.crates.push({ id: nextEntityId++, x: pt.x, y: pt.y, size: 32, hp: 2, kind: 'barrel' });
        }
      }

      // Extra enemies on verified clear floor tiles away from doorways
      let extraAttempts = 0;
      while (room.enemies.length < targetEnemies && extraAttempts < 40) {
        extraAttempts++;
        const ec = rng.int(2, 12);
        const er = rng.int(1, 7);
        if ((ec === 7 && (er <= 1 || er >= 7)) || (er === 4 && (ec <= 2 || ec >= 12))) continue;
        const pt = tileCenter(ec, er);
        const hitsTile = room.tiles.some(
          (t) => pt.x > t.x - 18 && pt.x < t.x + t.w + 18 && pt.y > t.y - 18 && pt.y < t.y + t.h + 18
        );
        if (hitsTile) continue;
        const tooClose = room.enemies.some((e) => Math.hypot(e.x - pt.x, e.y - pt.y) < 62);
        if (tooClose) continue;
        const kind = pickEnemyForRole(zone, 'any', rng);
        room.enemies.push(makeEnemy(nextEntityId++, kind, pt.x, pt.y, floorNumber));
      }

      if (rng.chance(0.55)) {
        const pt = tileCenter(rng.int(2, 12), rng.int(2, 6));
        const insideSolid = room.tiles.some(
          (t) => t.kind !== 'ravine' && pt.x > t.x && pt.x < t.x + t.w && pt.y > t.y && pt.y < t.y + t.h
        );
        if (!insideSolid) {
          const pkKind = rng.pick(['coin', 'key', 'bomb', 'half_heart'] as const);
          room.pickups.push({
            id: nextEntityId++,
            x: pt.x,
            y: pt.y,
            vx: 0,
            vy: 0,
            kind: pkKind,
            bobPhase: rng.next() * 6,
            age: 0,
          });
        }
      }

      // Generate location-specific traps & interactive props for combat rooms
      const combatFeat = generateLocationFeatures(zone, room.tiles, rng, () => nextEntityId++, false);
      room.traps = combatFeat.traps;
      room.interactives = combatFeat.interactives;
    }
  }

  // Reveal immediate neighbors of Start [6,6] unless Lost Signal modifier is active
  if (modifier !== 'lost') {
    Object.values(startNode.doors).forEach((nbId) => {
      const nb = rooms.get(nbId!);
      if (
        nb &&
        nb.type !== 'secret' &&
        nb.type !== 'super_secret' &&
        nb.type !== 'ultra_secret'
      ) {
        nb.revealedOnMap = true;
      }
    });
  }

  return {
    floorNumber,
    location,
    seedStr,
    gridSize: GRID_SIZE,
    modifier,
    modifierLabel,
    curse,
    curseLabel,
    curseDesc,
    difficultyRange,
    deadEndCount,
    roomW: ROOM_W,
    roomH: ROOM_H,
    wallT: WALL_T,
    doorW: DOOR_W,
    rooms,
    startRoomId: startId,
    bossRoomId: bossRoom.id,
    secondBossRoomId,
    treasureRoomId,
    secondTreasureRoomId,
    shopRoomId,
    secretRoomId,
    superSecretRoomId,
    ultraSecretRoomId,
    specialRoomId,
  };
}
