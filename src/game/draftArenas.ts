import { SeededRng } from './rng';
import { createVoxelWall, VoxelMaterial, VoxelShape, VoxelWallData } from './voxelWalls';
import { BotDifficulty, WallRect } from './types';

export type DraftSubMode = '1v1' | '2v2' | '2v2v2' | '3v3' | '1v1v1' | '1v1v1v1';
export type DraftMultiPickMode = 'same_hand' | 'new_hand';

export interface DraftVoxelBlock extends WallRect {
  id: number;
  kind: 'brick' | 'concrete' | 'pillar' | 'ravine';
  material?: VoxelMaterial;
  shape?: VoxelShape;
  voxel?: VoxelWallData;
  hp: number;
}

export interface DraftFloorZone {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'ice' | 'oil' | 'mud';
}

export interface DraftSawTrap {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  radius: number;
  speed: number; // cycles per second (0 for stationary spinning hub)
  phase: number;
  curX: number;
  curY: number;
  spinAngle: number;
}

export interface DraftMovingBlock {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  w: number;
  h: number;
  speed: number; // oscillation frequency (rad/sec)
  phase: number;
  curX: number;
  curY: number;
  prevX: number;
  prevY: number;
}

export interface DraftSpikePad {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  retractable: boolean;
  period: number; // full cycle in seconds
  activeWindow: number; // active duration in seconds
  phase: number;
  active: boolean;
  warn: boolean;
}

export interface DraftLaserTrap {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  period: number;
  activeWindow: number;
  telegraphSec: number; // 0.7s thin warning line before lethal beam
  phase: number;
  state: 'off' | 'telegraph' | 'active';
}

export interface DraftTeleporter {
  id: number;
  x: number;
  y: number;
  pairId: number;
  radius: number;
  cooldown: number;
}

export interface DraftBoostPad {
  id: number;
  x: number;
  y: number;
  radius: number;
  cooldown: number;
}

export interface DraftFlameVent {
  id: number;
  x: number;
  y: number;
  radius: number;
  period: number;
  activeWindow: number;
  phase: number;
  active: boolean;
  warn: boolean;
  extinguishTimer: number;
}

export interface DraftArenaButton {
  id: number;
  x: number;
  y: number;
  radius: number;
  cooldown: number;
}

export interface DraftSpawnSlot {
  teamIndex: number; // 0, 1, 2 for teams; 0..3 for FFA
  x: number;
  y: number;
  angle: number;
}

export interface DraftArenaInstance {
  id: string;
  name: string;
  width: number;
  height: number;
  wallThickness: number;
  outerWalls: WallRect[];
  blocks: DraftVoxelBlock[];
  zones: DraftFloorZone[];
  saws: DraftSawTrap[];
  movingBlocks: DraftMovingBlock[];
  spikes: DraftSpikePad[];
  lasers: DraftLaserTrap[];
  teleporters: DraftTeleporter[];
  boostPads: DraftBoostPad[];
  flameVents: DraftFlameVent[];
  buttons: DraftArenaButton[];
  /** Team-indexed spawn lists: teamSpawns[teamIndex] has 1..3 positions in that team's corner/base */
  teamSpawns: Record<number, Array<{ x: number; y: number; angle: number }>>;
  accentColor: string;
}

export const DRAFT_ARENA_W = 1120;
export const DRAFT_ARENA_H = 680;
const WALL_T = 26;

interface ArenaBlueprint {
  id: string;
  name: string;
  accent: string;
  blocks: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    kind: 'brick' | 'concrete' | 'pillar' | 'ravine';
    material?: VoxelMaterial;
    shape?: VoxelShape;
    mirror4?: boolean;
    mirror2?: boolean;
  }>;
  zones?: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    kind: 'ice' | 'oil' | 'mud';
    mirror4?: boolean;
  }>;
  saws?: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    radius: number;
    speed: number;
    phase: number;
    mirror2?: boolean;
  }>;
  movingBlocks?: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    w: number;
    h: number;
    speed: number;
    phase: number;
    mirror2?: boolean;
  }>;
  spikes?: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    retractable: boolean;
    period: number;
    activeWindow: number;
    phase: number;
    mirror4?: boolean;
    mirror2?: boolean;
  }>;
  lasers?: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    period: number;
    activeWindow: number;
    phase: number;
    mirror2?: boolean;
  }>;
  teleporters?: Array<{
    x: number;
    y: number;
    pairId: number;
    mirror2?: boolean;
  }>;
  boostPads?: Array<{
    x: number;
    y: number;
    mirror2?: boolean;
    mirror4?: boolean;
  }>;
  flameVents?: Array<{
    x: number;
    y: number;
    radius: number;
    period: number;
    activeWindow: number;
    phase: number;
    mirror2?: boolean;
    mirror4?: boolean;
  }>;
  buttons?: Array<{
    x: number;
    y: number;
    mirror2?: boolean;
  }>;
}

function mirrorShapeH(s?: VoxelShape): VoxelShape | undefined {
  if (!s) return undefined;
  switch (s) {
    case 'diag_tl': return 'diag_tr';
    case 'diag_tr': return 'diag_tl';
    case 'diag_bl': return 'diag_br';
    case 'diag_br': return 'diag_bl';
    case 'l_tl': return 'l_tr';
    case 'l_tr': return 'l_tl';
    case 'l_bl': return 'l_br';
    case 'l_br': return 'l_bl';
    default: return s;
  }
}

function mirrorShapeV(s?: VoxelShape): VoxelShape | undefined {
  if (!s) return undefined;
  switch (s) {
    case 'diag_tl': return 'diag_bl';
    case 'diag_bl': return 'diag_tl';
    case 'diag_tr': return 'diag_br';
    case 'diag_br': return 'diag_tr';
    case 'l_tl': return 'l_bl';
    case 'l_bl': return 'l_tl';
    case 'l_tr': return 'l_br';
    case 'l_br': return 'l_tr';
    default: return s;
  }
}

const ARENA_BLUEPRINTS: ArenaBlueprint[] = [
  {
    id: 'citadel_cross',
    name: 'Цитадельний Хрест',
    accent: '#F59E0B',
    blocks: [
      { x: 528, y: 308, w: 64, h: 64, kind: 'concrete', material: 'rebar', shape: 'cross' },
      { x: 420, y: 215, w: 56, h: 56, kind: 'brick', material: 'brick', shape: 'diag_tl', mirror4: true },
      { x: 265, y: 175, w: 72, h: 48, kind: 'concrete', material: 'concrete', shape: 'slab_h', mirror4: true },
      { x: 265, y: 223, w: 48, h: 56, kind: 'brick', material: 'sandbag', shape: 'arch', mirror4: true },
      { x: 528, y: 135, w: 64, h: 52, kind: 'brick', material: 'explosive', shape: 'octa', mirror2: true },
    ],
    saws: [
      { x1: 350, y1: 280, x2: 350, y2: 400, radius: 22, speed: 1.5, phase: 0, mirror2: true },
    ],
    spikes: [
      { x: 472, y: 145, w: 46, h: 46, retractable: true, period: 4.5, activeWindow: 2.0, phase: 0, mirror4: true },
    ],
    lasers: [
      { x1: 560, y1: 26, x2: 560, y2: 308, period: 5.2, activeWindow: 1.4, phase: 0.8, mirror2: true },
    ],
    buttons: [{ x: 380, y: 340, mirror2: true }],
  },
  {
    id: 'billiard_hall',
    name: 'Більярдний Бастіон',
    accent: '#38BDF8',
    blocks: [
      { x: 350, y: 160, w: 56, h: 108, kind: 'concrete', material: 'rubber', shape: 'slab_v', mirror4: true },
      { x: 472, y: 270, w: 48, h: 48, kind: 'brick', material: 'mirror', shape: 'diag_tl', mirror4: true },
      { x: 220, y: 280, w: 56, h: 56, kind: 'brick', material: 'glass', shape: 'octa', mirror4: true },
      { x: 532, y: 92, w: 56, h: 64, kind: 'pillar', mirror2: true },
    ],
    zones: [{ x: 480, y: 290, w: 160, h: 100, kind: 'ice' }],
    movingBlocks: [
      { x1: 440, y1: 186, x2: 616, y2: 186, w: 64, h: 36, speed: 1.15, phase: 0, mirror2: true },
    ],
    saws: [
      { x1: 560, y1: 340, x2: 560, y2: 340, radius: 24, speed: 0, phase: 0 },
    ],
    boostPads: [{ x: 280, y: 340, mirror2: true }],
  },
  {
    id: 'teardown_factory',
    name: 'Цегляний Цех',
    accent: '#EF4444',
    blocks: [
      { x: 300, y: 150, w: 60, h: 60, kind: 'brick', material: 'brick', shape: 'l_tl', mirror4: true },
      { x: 360, y: 150, w: 60, h: 60, kind: 'brick', material: 'explosive', shape: 'octa', mirror4: true },
      { x: 440, y: 250, w: 56, h: 56, kind: 'brick', material: 'sandbag', shape: 'arch', mirror4: true },
      { x: 220, y: 275, w: 54, h: 54, kind: 'concrete', material: 'concrete', shape: 'octa', mirror4: true },
      { x: 532, y: 312, w: 56, h: 56, kind: 'brick', material: 'explosive', shape: 'cross' },
    ],
    zones: [{ x: 290, y: 290, w: 96, h: 96, kind: 'oil', mirror4: true }],
    saws: [
      { x1: 420, y1: 112, x2: 700, y2: 112, radius: 22, speed: 1.35, phase: 0, mirror2: true },
    ],
    movingBlocks: [
      { x1: 324, y1: 235, x2: 324, y2: 390, w: 40, h: 60, speed: 1.25, phase: 0.6, mirror2: true },
    ],
    flameVents: [{ x: 460, y: 175, radius: 36, period: 4.2, activeWindow: 1.5, phase: 0.4, mirror2: true }],
  },
  {
    id: 'twin_bridges',
    name: 'Мости над Прорвою',
    accent: '#10B981',
    blocks: [
      { x: 528, y: 150, w: 64, h: 120, kind: 'ravine', mirror2: true },
      { x: 330, y: 290, w: 60, h: 100, kind: 'brick', material: 'sandbag', shape: 'arch', mirror2: true },
      { x: 245, y: 165, w: 56, h: 56, kind: 'concrete', material: 'rebar', shape: 'diag_tl', mirror4: true },
      { x: 430, y: 195, w: 48, h: 48, kind: 'brick', material: 'glass', shape: 'slab_v', mirror4: true },
    ],
    spikes: [
      { x: 530, y: 310, w: 60, h: 60, retractable: true, period: 4.2, activeWindow: 1.8, phase: 0 },
      { x: 338, y: 170, w: 48, h: 48, retractable: false, period: 4, activeWindow: 4, phase: 0, mirror4: true },
    ],
    lasers: [
      { x1: 420, y1: 26, x2: 420, y2: 195, period: 4.8, activeWindow: 1.3, phase: 0, mirror2: true },
    ],
    teleporters: [{ x: 455, y: 105, pairId: 1, mirror2: true }],
  },
  {
    id: 'obsidian_pillars',
    name: 'Колонада Рикошетів',
    accent: '#A855F7',
    blocks: [
      { x: 310, y: 195, w: 52, h: 52, kind: 'concrete', material: 'tesla', shape: 'octa', mirror4: true },
      { x: 455, y: 135, w: 52, h: 52, kind: 'concrete', material: 'rubber', shape: 'diag_tl', mirror4: true },
      { x: 528, y: 308, w: 64, h: 64, kind: 'concrete', material: 'mirror', shape: 'cross' },
      { x: 210, y: 290, w: 48, h: 100, kind: 'brick', material: 'glass', shape: 'slab_v', mirror2: true },
    ],
    lasers: [
      { x1: 336, y1: 247, x2: 336, y2: 433, period: 5.0, activeWindow: 1.5, phase: 0.4, mirror2: true },
      { x1: 362, y1: 221, x2: 758, y2: 221, period: 5.5, activeWindow: 1.4, phase: 2.6, mirror2: true },
    ],
    saws: [
      { x1: 450, y1: 340, x2: 450, y2: 340, radius: 20, speed: 0, phase: 0, mirror2: true },
    ],
    buttons: [{ x: 560, y: 112, mirror2: true }],
  },
  {
    id: 'frozen_depot',
    name: 'Крижане Депо',
    accent: '#06B6D4',
    blocks: [
      { x: 365, y: 170, w: 80, h: 48, kind: 'brick', material: 'cryo', shape: 'slab_h', mirror4: true },
      { x: 260, y: 265, w: 52, h: 52, kind: 'brick', material: 'glass', shape: 'diag_tl', mirror4: true },
      { x: 524, y: 256, w: 72, h: 52, kind: 'brick', material: 'cryo', shape: 'octa', mirror2: true },
    ],
    zones: [
      { x: 400, y: 220, w: 320, h: 240, kind: 'ice' },
    ],
    movingBlocks: [
      { x1: 345, y1: 316, x2: 470, y2: 316, w: 46, h: 48, speed: 1.4, phase: 0, mirror2: true },
    ],
    spikes: [
      { x: 534, y: 144, w: 52, h: 48, retractable: true, period: 4.0, activeWindow: 1.9, phase: 1.0, mirror2: true },
    ],
    boostPads: [{ x: 295, y: 150, mirror4: true }],
  },
  {
    id: 'bunker_courtyard',
    name: 'Двір Бункерів',
    accent: '#EAB308',
    blocks: [
      { x: 225, y: 185, w: 84, h: 44, kind: 'concrete', material: 'rebar', shape: 'l_tl', mirror4: true },
      { x: 225, y: 229, w: 48, h: 48, kind: 'brick', material: 'sandbag', shape: 'arch', mirror4: true },
      { x: 458, y: 268, w: 54, h: 54, kind: 'brick', material: 'explosive', shape: 'octa', mirror4: true },
      { x: 536, y: 120, w: 48, h: 64, kind: 'brick', material: 'brick', shape: 'slab_v', mirror2: true },
    ],
    saws: [
      { x1: 560, y1: 225, x2: 560, y2: 455, radius: 24, speed: 1.4, phase: 0 },
    ],
    spikes: [
      { x: 356, y: 314, w: 52, h: 52, retractable: true, period: 4.4, activeWindow: 2.0, phase: 0, mirror2: true },
    ],
    movingBlocks: [
      { x1: 355, y1: 120, x2: 475, y2: 120, w: 54, h: 34, speed: 1.1, phase: 0.5, mirror2: true },
    ],
    buttons: [{ x: 410, y: 340, mirror2: true }],
  },
  {
    id: 'reactor_ring',
    name: 'Кільце Реактора',
    accent: '#F97316',
    blocks: [
      { x: 522, y: 302, w: 76, h: 76, kind: 'concrete', material: 'tesla', shape: 'octa' },
      { x: 385, y: 215, w: 56, h: 56, kind: 'brick', material: 'cryo', shape: 'diag_tl', mirror4: true },
      { x: 270, y: 130, w: 56, h: 56, kind: 'brick', material: 'explosive', shape: 'octa', mirror4: true },
      { x: 215, y: 312, w: 60, h: 56, kind: 'brick', material: 'rebar', shape: 'arch', mirror2: true },
    ],
    zones: [{ x: 465, y: 140, w: 190, h: 60, kind: 'mud', mirror4: false }],
    saws: [
      { x1: 456, y1: 225, x2: 456, y2: 455, radius: 21, speed: 1.5, phase: 0, mirror2: true },
    ],
    lasers: [
      { x1: 275, y1: 340, x2: 522, y2: 340, period: 4.8, activeWindow: 1.35, phase: 0.5, mirror2: true },
    ],
    flameVents: [{ x: 560, y: 215, radius: 38, period: 4.0, activeWindow: 1.5, phase: 0, mirror2: true }],
  },

  // === 4 BRAND-NEW INTERACTIVE ARENAS ===
  {
    id: 'prism_lab',
    name: 'Призмова Лабораторія',
    accent: '#E879F9',
    blocks: [
      { x: 320, y: 165, w: 58, h: 58, kind: 'concrete', material: 'mirror', shape: 'diag_tl', mirror4: true },
      { x: 465, y: 255, w: 52, h: 52, kind: 'brick', material: 'glass', shape: 'octa', mirror4: true },
      { x: 528, y: 308, w: 64, h: 64, kind: 'concrete', material: 'mirror', shape: 'cross' },
      { x: 225, y: 295, w: 46, h: 90, kind: 'brick', material: 'glass', shape: 'slab_v', mirror2: true },
    ],
    teleporters: [
      { x: 320, y: 340, pairId: 1, mirror2: true },
      { x: 560, y: 120, pairId: 2, mirror2: true },
    ],
    lasers: [
      { x1: 420, y1: 120, x2: 700, y2: 120, period: 5.0, activeWindow: 1.35, phase: 0.5, mirror2: true },
    ],
    boostPads: [{ x: 410, y: 340, mirror2: true }],
  },
  {
    id: 'tesla_foundry',
    name: 'Тесла-Ливарня',
    accent: '#22D3EE',
    blocks: [
      { x: 365, y: 205, w: 58, h: 58, kind: 'concrete', material: 'tesla', shape: 'octa', mirror4: true },
      { x: 250, y: 155, w: 56, h: 56, kind: 'brick', material: 'explosive', shape: 'octa', mirror4: true },
      { x: 524, y: 150, w: 72, h: 52, kind: 'concrete', material: 'rebar', shape: 'arch', mirror2: true },
      { x: 530, y: 310, w: 60, h: 60, kind: 'brick', material: 'explosive', shape: 'cross' },
    ],
    flameVents: [
      { x: 455, y: 340, radius: 40, period: 3.8, activeWindow: 1.5, phase: 0.2, mirror2: true },
      { x: 310, y: 340, radius: 34, period: 4.4, activeWindow: 1.4, phase: 1.8, mirror2: true },
    ],
    buttons: [{ x: 560, y: 245, mirror2: true }],
    zones: [{ x: 240, y: 280, w: 70, h: 120, kind: 'oil', mirror4: false }],
  },
  {
    id: 'pinball_vault',
    name: 'Рикошетний Сейф',
    accent: '#FACC15',
    blocks: [
      { x: 270, y: 155, w: 62, h: 62, kind: 'concrete', material: 'rubber', shape: 'diag_tl', mirror4: true },
      { x: 430, y: 185, w: 54, h: 54, kind: 'concrete', material: 'rubber', shape: 'octa', mirror4: true },
      { x: 325, y: 308, w: 52, h: 64, kind: 'brick', material: 'sandbag', shape: 'arch', mirror2: true },
      { x: 530, y: 310, w: 60, h: 60, kind: 'brick', material: 'explosive', shape: 'octa' },
    ],
    boostPads: [
      { x: 440, y: 340, mirror2: true },
      { x: 560, y: 135, mirror2: true },
    ],
    saws: [
      { x1: 560, y1: 185, x2: 560, y2: 265, radius: 20, speed: 1.8, phase: 0, mirror2: true },
    ],
  },
  {
    id: 'cryo_citadel',
    name: 'Кріо-Цитадель',
    accent: '#38BDF8',
    blocks: [
      { x: 335, y: 180, w: 60, h: 60, kind: 'brick', material: 'cryo', shape: 'octa', mirror4: true },
      { x: 235, y: 245, w: 56, h: 56, kind: 'brick', material: 'sandbag', shape: 'l_tl', mirror4: true },
      { x: 470, y: 140, w: 60, h: 50, kind: 'concrete', material: 'rebar', shape: 'arch', mirror4: true },
      { x: 528, y: 308, w: 64, h: 64, kind: 'brick', material: 'cryo', shape: 'cross' },
    ],
    zones: [{ x: 420, y: 240, w: 280, h: 200, kind: 'ice' }],
    teleporters: [{ x: 265, y: 120, pairId: 1, mirror2: true }],
    spikes: [
      { x: 405, y: 316, w: 52, h: 48, retractable: true, period: 4.0, activeWindow: 1.7, phase: 0.4, mirror2: true },
    ],
    buttons: [{ x: 560, y: 215, mirror2: true }],
  },
];

function buildTeamSpawns(subMode: DraftSubMode): Record<number, Array<{ x: number; y: number; angle: number }>> {
  const W = DRAFT_ARENA_W;
  const H = DRAFT_ARENA_H;
  const m = 86;

  if (subMode === '1v1') {
    return {
      0: [{ x: m + 16, y: H * 0.5, angle: 0 }],
      1: [{ x: W - m - 16, y: H * 0.5, angle: Math.PI }],
    };
  }

  if (subMode === '2v2') {
    return {
      0: [
        { x: m, y: m + 20, angle: Math.PI * 0.15 },
        { x: m + 56, y: m + 92, angle: Math.PI * 0.12 },
      ],
      1: [
        { x: W - m, y: H - m - 20, angle: -Math.PI * 0.85 },
        { x: W - m - 56, y: H - m - 92, angle: -Math.PI * 0.88 },
      ],
    };
  }

  if (subMode === '3v3') {
    return {
      0: [
        { x: m, y: m + 26, angle: 0.15 },
        { x: m + 12, y: H * 0.5, angle: 0 },
        { x: m, y: H - m - 26, angle: -0.15 },
      ],
      1: [
        { x: W - m, y: m + 26, angle: Math.PI - 0.15 },
        { x: W - m - 12, y: H * 0.5, angle: Math.PI },
        { x: W - m, y: H - m - 26, angle: Math.PI + 0.15 },
      ],
    };
  }

  if (subMode === '2v2v2') {
    return {
      0: [
        { x: m, y: m + 16, angle: Math.PI * 0.2 },
        { x: m + 64, y: m + 76, angle: Math.PI * 0.2 },
      ],
      1: [
        { x: W - m, y: m + 16, angle: Math.PI * 0.8 },
        { x: W - m - 64, y: m + 76, angle: Math.PI * 0.8 },
      ],
      2: [
        { x: W * 0.5 - 64, y: H - m, angle: -Math.PI * 0.5 },
        { x: W * 0.5 + 64, y: H - m, angle: -Math.PI * 0.5 },
      ],
    };
  }

  if (subMode === '1v1v1') {
    return {
      0: [{ x: m + 12, y: m + 16, angle: Math.PI * 0.22 }],
      1: [{ x: W - m - 12, y: m + 16, angle: Math.PI * 0.78 }],
      2: [{ x: W * 0.5, y: H - m - 8, angle: -Math.PI * 0.5 }],
    };
  }

  return {
    0: [{ x: m + 10, y: m + 10, angle: Math.PI * 0.25 }],
    1: [{ x: W - m - 10, y: m + 10, angle: Math.PI * 0.75 }],
    2: [{ x: m + 10, y: H - m - 10, angle: -Math.PI * 0.25 }],
    3: [{ x: W - m - 10, y: H - m - 10, angle: -Math.PI * 0.75 }],
  };
}

export function generateDraftArena(
  subMode: DraftSubMode,
  seed: string,
  roundNumber: number
): DraftArenaInstance {
  const rng = new SeededRng(`${seed}_draft_arena_${roundNumber}`);
  const bp = ARENA_BLUEPRINTS[(roundNumber - 1 + rng.int(0, ARENA_BLUEPRINTS.length - 1)) % ARENA_BLUEPRINTS.length];
  const W = DRAFT_ARENA_W;
  const H = DRAFT_ARENA_H;

  const outerWalls: WallRect[] = [
    { x: 0, y: 0, w: W, h: WALL_T, highWall: true },
    { x: 0, y: H - WALL_T, w: W, h: WALL_T, highWall: true },
    { x: 0, y: 0, w: WALL_T, h: H, highWall: true },
    { x: W - WALL_T, y: 0, w: WALL_T, h: H, highWall: true },
  ];

  const teamSpawns = buildTeamSpawns(subMode);
  const allSpawns = Object.values(teamSpawns).flat();

  let nextId = 1;
  const blocks: DraftVoxelBlock[] = [];
  const seenKeys = new Set<string>();

  const tryPushBlock = (
    x: number,
    y: number,
    w: number,
    h: number,
    kind: 'brick' | 'concrete' | 'pillar' | 'ravine',
    material?: VoxelMaterial,
    shape?: VoxelShape
  ) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const key = `${rx}_${ry}_${w}_${h}`;
    if (seenKeys.has(key)) return;
    for (const sp of allSpawns) {
      const cx = Math.max(rx, Math.min(sp.x, rx + w));
      const cy = Math.max(ry, Math.min(sp.y, ry + h));
      if (Math.hypot(sp.x - cx, sp.y - cy) < 58) return;
    }
    seenKeys.add(key);

    let voxel: VoxelWallData | undefined;
    const mat: VoxelMaterial | undefined =
      kind === 'brick' || kind === 'concrete'
        ? material ?? (kind === 'brick' ? 'brick' : 'concrete')
        : undefined;
    if (mat) {
      voxel = createVoxelWall(mat, shape ?? 'full');
    }

    blocks.push({
      id: nextId++,
      x: rx,
      y: ry,
      w,
      h,
      kind,
      material: mat,
      shape: shape ?? 'full',
      highWall: kind === 'pillar',
      voxel,
      hp: kind === 'brick' ? 60 : kind === 'concrete' ? 120 : 9999,
    });
  };

  for (const b of bp.blocks) {
    tryPushBlock(b.x, b.y, b.w, b.h, b.kind, b.material, b.shape);
    if (b.mirror4) {
      tryPushBlock(W - b.x - b.w, b.y, b.w, b.h, b.kind, b.material, mirrorShapeH(b.shape));
      tryPushBlock(b.x, H - b.y - b.h, b.w, b.h, b.kind, b.material, mirrorShapeV(b.shape));
      tryPushBlock(
        W - b.x - b.w,
        H - b.y - b.h,
        b.w,
        b.h,
        b.kind,
        b.material,
        mirrorShapeV(mirrorShapeH(b.shape))
      );
    } else if (b.mirror2) {
      const mx = W - b.x - b.w;
      const my = H - b.y - b.h;
      if (Math.abs(mx - b.x) > 4 || Math.abs(my - b.y) > 4) {
        tryPushBlock(mx, my, b.w, b.h, b.kind, b.material, mirrorShapeV(mirrorShapeH(b.shape)));
      }
    }
  }

  const zones: DraftFloorZone[] = [];
  for (const z of bp.zones ?? []) {
    zones.push({ x: z.x, y: z.y, w: z.w, h: z.h, kind: z.kind });
    if (z.mirror4) {
      zones.push({ x: W - z.x - z.w, y: z.y, w: z.w, h: z.h, kind: z.kind });
      zones.push({ x: z.x, y: H - z.y - z.h, w: z.w, h: z.h, kind: z.kind });
      zones.push({ x: W - z.x - z.w, y: H - z.y - z.h, w: z.w, h: z.h, kind: z.kind });
    }
  }

  let nextTrapId = 1;
  const saws: DraftSawTrap[] = [];
  const pushSaw = (x1: number, y1: number, x2: number, y2: number, radius: number, speed: number, phase: number) => {
    for (const sp of allSpawns) {
      if (Math.hypot(sp.x - x1, sp.y - y1) < radius + 54 || Math.hypot(sp.x - x2, sp.y - y2) < radius + 54) return;
    }
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    saws.push({
      id: nextTrapId++,
      x1, y1, x2, y2, radius, speed, phase,
      curX: mx, curY: my, spinAngle: 0,
    });
  };
  for (const s of bp.saws ?? []) {
    pushSaw(s.x1, s.y1, s.x2, s.y2, s.radius, s.speed, s.phase);
    if (s.mirror2) {
      const mx1 = W - s.x1, my1 = H - s.y1, mx2 = W - s.x2, my2 = H - s.y2;
      if (Math.hypot(mx1 - s.x1, my1 - s.y1) > 10) pushSaw(mx1, my1, mx2, my2, s.radius, s.speed, s.phase);
    }
  }

  const movingBlocks: DraftMovingBlock[] = [];
  const pushMovingBlock = (
    x1: number, y1: number, x2: number, y2: number, w: number, h: number, speed: number, phase: number
  ) => {
    const startX = (x1 + x2) * 0.5;
    const startY = (y1 + y2) * 0.5;
    movingBlocks.push({
      id: nextTrapId++,
      x1, y1, x2, y2, w, h, speed, phase,
      curX: startX, curY: startY, prevX: startX, prevY: startY,
    });
  };
  for (const mb of bp.movingBlocks ?? []) {
    pushMovingBlock(mb.x1, mb.y1, mb.x2, mb.y2, mb.w, mb.h, mb.speed, mb.phase);
    if (mb.mirror2) {
      const mx1 = W - mb.x1 - mb.w, my1 = H - mb.y1 - mb.h;
      const mx2 = W - mb.x2 - mb.w, my2 = H - mb.y2 - mb.h;
      if (Math.hypot(mx1 - mb.x1, my1 - mb.y1) > 10) {
        pushMovingBlock(mx1, my1, mx2, my2, mb.w, mb.h, mb.speed, mb.phase);
      }
    }
  }

  const spikes: DraftSpikePad[] = [];
  const seenSpikes = new Set<string>();
  const pushSpike = (
    x: number, y: number, w: number, h: number, retractable: boolean, period: number, activeWindow: number, phase: number
  ) => {
    const rx = Math.round(x), ry = Math.round(y);
    const key = `${rx}_${ry}_${w}_${h}`;
    if (seenSpikes.has(key)) return;
    for (const sp of allSpawns) {
      const cx = Math.max(rx, Math.min(sp.x, rx + w));
      const cy = Math.max(ry, Math.min(sp.y, ry + h));
      if (Math.hypot(sp.x - cx, sp.y - cy) < 54) return;
    }
    seenSpikes.add(key);
    spikes.push({
      id: nextTrapId++, x: rx, y: ry, w, h, retractable, period, activeWindow, phase,
      active: !retractable, warn: false,
    });
  };
  for (const sp of bp.spikes ?? []) {
    pushSpike(sp.x, sp.y, sp.w, sp.h, sp.retractable, sp.period, sp.activeWindow, sp.phase);
    if (sp.mirror4) {
      pushSpike(W - sp.x - sp.w, sp.y, sp.w, sp.h, sp.retractable, sp.period, sp.activeWindow, sp.phase);
      pushSpike(sp.x, H - sp.y - sp.h, sp.w, sp.h, sp.retractable, sp.period, sp.activeWindow, sp.phase);
      pushSpike(W - sp.x - sp.w, H - sp.y - sp.h, sp.w, sp.h, sp.retractable, sp.period, sp.activeWindow, sp.phase);
    } else if (sp.mirror2) {
      pushSpike(W - sp.x - sp.w, H - sp.y - sp.h, sp.w, sp.h, sp.retractable, sp.period, sp.activeWindow, sp.phase);
    }
  }

  const lasers: DraftLaserTrap[] = [];
  const pushLaser = (x1: number, y1: number, x2: number, y2: number, period: number, activeWindow: number, phase: number) => {
    lasers.push({
      id: nextTrapId++, x1, y1, x2, y2, period, activeWindow, telegraphSec: 0.7, phase, state: 'off',
    });
  };
  for (const l of bp.lasers ?? []) {
    pushLaser(l.x1, l.y1, l.x2, l.y2, l.period, l.activeWindow, l.phase);
    if (l.mirror2) {
      const mx1 = W - l.x1, my1 = H - l.y1, mx2 = W - l.x2, my2 = H - l.y2;
      if (Math.hypot(mx1 - l.x1, my1 - l.y1) > 10 || Math.hypot(mx2 - l.x2, my2 - l.y2) > 10) {
        pushLaser(mx1, my1, mx2, my2, l.period, l.activeWindow, l.phase);
      }
    }
  }

  const teleporters: DraftTeleporter[] = [];
  for (const tp of bp.teleporters ?? []) {
    teleporters.push({ id: nextTrapId++, x: tp.x, y: tp.y, pairId: tp.pairId, radius: 22, cooldown: 0 });
    if (tp.mirror2) {
      teleporters.push({ id: nextTrapId++, x: W - tp.x, y: H - tp.y, pairId: tp.pairId, radius: 22, cooldown: 0 });
    }
  }

  const boostPads: DraftBoostPad[] = [];
  for (const pad of bp.boostPads ?? []) {
    const coords: Array<[number, number]> = [[pad.x, pad.y]];
    if (pad.mirror4) {
      coords.push([W - pad.x, pad.y], [pad.x, H - pad.y], [W - pad.x, H - pad.y]);
    } else if (pad.mirror2) {
      coords.push([W - pad.x, H - pad.y]);
    }
    for (const [px, py] of coords) {
      boostPads.push({ id: nextTrapId++, x: px, y: py, radius: 22, cooldown: 0 });
    }
  }

  const flameVents: DraftFlameVent[] = [];
  for (const fv of bp.flameVents ?? []) {
    const coords: Array<[number, number]> = [[fv.x, fv.y]];
    if (fv.mirror4) {
      coords.push([W - fv.x, fv.y], [fv.x, H - fv.y], [W - fv.x, H - fv.y]);
    } else if (fv.mirror2) {
      coords.push([W - fv.x, H - fv.y]);
    }
    for (const [fx, fy] of coords) {
      flameVents.push({
        id: nextTrapId++,
        x: fx, y: fy,
        radius: fv.radius,
        period: fv.period,
        activeWindow: fv.activeWindow,
        phase: fv.phase,
        active: false,
        warn: false,
        extinguishTimer: 0,
      });
    }
  }

  const buttons: DraftArenaButton[] = [];
  for (const btn of bp.buttons ?? []) {
    buttons.push({ id: nextTrapId++, x: btn.x, y: btn.y, radius: 18, cooldown: 0 });
    if (btn.mirror2) {
      buttons.push({ id: nextTrapId++, x: W - btn.x, y: H - btn.y, radius: 18, cooldown: 0 });
    }
  }

  return {
    id: bp.id,
    name: bp.name,
    width: W,
    height: H,
    wallThickness: WALL_T,
    outerWalls,
    blocks,
    zones,
    saws,
    movingBlocks,
    spikes,
    lasers,
    teleporters,
    boostPads,
    flameVents,
    buttons,
    teamSpawns,
    accentColor: bp.accent,
  };
}

export function isDraftTeamMode(subMode: DraftSubMode): boolean {
  return subMode === '2v2' || subMode === '2v2v2' || subMode === '3v3';
}

export interface DraftSlotConfig {
  slotId: string;
  teamId: number; // 0, 1, 2 for teams; 0..3 for FFA
  role: 'human' | 'bot' | 'empty';
  botDifficulty: BotDifficulty;
  name: string;
  remotePlayerId?: string | null;
}

const DEFAULT_BOT_NAMES = ['Вектор', 'Граніт', 'Кобальт', 'Сапфір', 'Імпульс', 'Шторм'];

export function createDefaultDraftSlots(
  subMode: DraftSubMode,
  playerName: string,
  defaultBotDiff: BotDifficulty = 'medium'
): DraftSlotConfig[] {
  const slots: DraftSlotConfig[] = [];
  const makeSlot = (
    idx: number,
    teamId: number,
    role: 'human' | 'bot',
    name: string
  ): DraftSlotConfig => ({
    slotId: `slot_${idx}`,
    teamId,
    role,
    botDifficulty: defaultBotDiff,
    name,
  });

  if (subMode === '1v1') {
    slots.push(makeSlot(0, 0, 'human', playerName || 'Командир'));
    slots.push(makeSlot(1, 1, 'bot', DEFAULT_BOT_NAMES[0]));
  } else if (subMode === '2v2') {
    slots.push(makeSlot(0, 0, 'human', playerName || 'Командир'));
    slots.push(makeSlot(1, 0, 'bot', DEFAULT_BOT_NAMES[0]));
    slots.push(makeSlot(2, 1, 'bot', DEFAULT_BOT_NAMES[1]));
    slots.push(makeSlot(3, 1, 'bot', DEFAULT_BOT_NAMES[2]));
  } else if (subMode === '2v2v2') {
    slots.push(makeSlot(0, 0, 'human', playerName || 'Командир'));
    slots.push(makeSlot(1, 0, 'bot', DEFAULT_BOT_NAMES[0]));
    slots.push(makeSlot(2, 1, 'bot', DEFAULT_BOT_NAMES[1]));
    slots.push(makeSlot(3, 1, 'bot', DEFAULT_BOT_NAMES[2]));
    slots.push(makeSlot(4, 2, 'bot', DEFAULT_BOT_NAMES[3]));
    slots.push(makeSlot(5, 2, 'bot', DEFAULT_BOT_NAMES[4]));
  } else if (subMode === '3v3') {
    slots.push(makeSlot(0, 0, 'human', playerName || 'Командир'));
    slots.push(makeSlot(1, 0, 'bot', DEFAULT_BOT_NAMES[0]));
    slots.push(makeSlot(2, 0, 'bot', DEFAULT_BOT_NAMES[1]));
    slots.push(makeSlot(3, 1, 'bot', DEFAULT_BOT_NAMES[2]));
    slots.push(makeSlot(4, 1, 'bot', DEFAULT_BOT_NAMES[3]));
    slots.push(makeSlot(5, 1, 'bot', DEFAULT_BOT_NAMES[4]));
  } else if (subMode === '1v1v1') {
    slots.push(makeSlot(0, 0, 'human', playerName || 'Командир'));
    slots.push(makeSlot(1, 1, 'bot', DEFAULT_BOT_NAMES[0]));
    slots.push(makeSlot(2, 2, 'bot', DEFAULT_BOT_NAMES[1]));
  } else {
    slots.push(makeSlot(0, 0, 'human', playerName || 'Командир'));
    slots.push(makeSlot(1, 1, 'bot', DEFAULT_BOT_NAMES[0]));
    slots.push(makeSlot(2, 2, 'bot', DEFAULT_BOT_NAMES[1]));
    slots.push(makeSlot(3, 3, 'bot', DEFAULT_BOT_NAMES[2]));
  }
  return slots;
}
