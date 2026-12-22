import { SeededRng } from './rng';
import { createVoxelWall, VoxelMaterial, VoxelWallData } from './voxelWalls';
import { BotDifficulty, WallRect } from './types';

export type DraftSubMode = '1v1' | '2v2' | '2v2v2' | '3v3' | '1v1v1' | '1v1v1v1';
export type DraftMultiPickMode = 'same_hand' | 'new_hand';

export interface DraftVoxelBlock extends WallRect {
  id: number;
  kind: 'brick' | 'concrete' | 'pillar' | 'ravine';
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
  /** Mirrored layout specification (symmetric around center!) */
  blocks: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    kind: 'brick' | 'concrete' | 'pillar' | 'ravine';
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
}

const ARENA_BLUEPRINTS: ArenaBlueprint[] = [
  {
    id: 'citadel_cross',
    name: 'Цитадельний Хрест',
    accent: '#F59E0B',
    blocks: [
      // Central reinforced pillar + 4 Teardown brick bastions
      { x: 528, y: 308, w: 64, h: 64, kind: 'pillar' },
      { x: 420, y: 215, w: 56, h: 56, kind: 'brick', mirror4: true },
      { x: 265, y: 175, w: 72, h: 48, kind: 'concrete', mirror4: true },
      { x: 265, y: 223, w: 48, h: 56, kind: 'brick', mirror4: true },
      { x: 528, y: 135, w: 64, h: 52, kind: 'brick', mirror2: true },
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
  },
  {
    id: 'billiard_hall',
    name: 'Більярдний Бастіон',
    accent: '#38BDF8',
    blocks: [
      { x: 350, y: 160, w: 52, h: 112, kind: 'concrete', mirror4: true },
      { x: 472, y: 270, w: 44, h: 44, kind: 'brick', mirror4: true },
      { x: 220, y: 280, w: 56, h: 56, kind: 'brick', mirror4: true },
      { x: 532, y: 92, w: 56, h: 64, kind: 'pillar', mirror2: true },
    ],
    zones: [{ x: 480, y: 290, w: 160, h: 100, kind: 'ice' }],
    movingBlocks: [
      { x1: 440, y1: 186, x2: 616, y2: 186, w: 64, h: 36, speed: 1.15, phase: 0, mirror2: true },
    ],
    saws: [
      { x1: 560, y1: 340, x2: 560, y2: 340, radius: 24, speed: 0, phase: 0 },
    ],
  },
  {
    id: 'teardown_factory',
    name: 'Цегляний Цех',
    accent: '#EF4444',
    blocks: [
      // Dense destructible brick corridors for heavy Teardown chaos
      { x: 300, y: 150, w: 60, h: 60, kind: 'brick', mirror4: true },
      { x: 360, y: 150, w: 60, h: 60, kind: 'brick', mirror4: true },
      { x: 440, y: 250, w: 56, h: 56, kind: 'brick', mirror4: true },
      { x: 220, y: 275, w: 54, h: 54, kind: 'concrete', mirror4: true },
      { x: 532, y: 312, w: 56, h: 56, kind: 'concrete' },
    ],
    zones: [{ x: 290, y: 290, w: 96, h: 96, kind: 'oil', mirror4: true }],
    saws: [
      { x1: 420, y1: 112, x2: 700, y2: 112, radius: 22, speed: 1.35, phase: 0, mirror2: true },
    ],
    movingBlocks: [
      { x1: 324, y1: 235, x2: 324, y2: 390, w: 40, h: 60, speed: 1.25, phase: 0.6, mirror2: true },
    ],
  },
  {
    id: 'twin_bridges',
    name: 'Мости над Прорвою',
    accent: '#10B981',
    blocks: [
      // Ravines in center lanes (passable by flying/hover tanks & bullets) + brick covers
      { x: 528, y: 150, w: 64, h: 120, kind: 'ravine', mirror2: true },
      { x: 330, y: 290, w: 60, h: 100, kind: 'brick', mirror2: true },
      { x: 245, y: 165, w: 56, h: 56, kind: 'concrete', mirror4: true },
      { x: 430, y: 195, w: 48, h: 48, kind: 'brick', mirror4: true },
    ],
    spikes: [
      { x: 530, y: 310, w: 60, h: 60, retractable: true, period: 4.2, activeWindow: 1.8, phase: 0 },
      { x: 338, y: 170, w: 48, h: 48, retractable: false, period: 4, activeWindow: 4, phase: 0, mirror4: true },
    ],
    lasers: [
      { x1: 420, y1: 26, x2: 420, y2: 195, period: 4.8, activeWindow: 1.3, phase: 0, mirror2: true },
    ],
  },
  {
    id: 'obsidian_pillars',
    name: 'Колонада Рикошетів',
    accent: '#A855F7',
    blocks: [
      { x: 310, y: 195, w: 52, h: 52, kind: 'pillar', mirror4: true },
      { x: 455, y: 135, w: 52, h: 52, kind: 'brick', mirror4: true },
      { x: 528, y: 308, w: 64, h: 64, kind: 'brick' },
      { x: 210, y: 290, w: 48, h: 100, kind: 'brick', mirror2: true },
    ],
    lasers: [
      { x1: 336, y1: 247, x2: 336, y2: 433, period: 5.0, activeWindow: 1.5, phase: 0.4, mirror2: true },
      { x1: 362, y1: 221, x2: 758, y2: 221, period: 5.5, activeWindow: 1.4, phase: 2.6, mirror2: true },
    ],
    saws: [
      { x1: 450, y1: 340, x2: 450, y2: 340, radius: 20, speed: 0, phase: 0, mirror2: true },
    ],
  },
  {
    id: 'frozen_depot',
    name: 'Крижане Депо',
    accent: '#06B6D4',
    blocks: [
      { x: 365, y: 170, w: 80, h: 44, kind: 'concrete', mirror4: true },
      { x: 260, y: 265, w: 48, h: 48, kind: 'brick', mirror4: true },
      { x: 524, y: 256, w: 72, h: 52, kind: 'brick', mirror2: true },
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
  },
  {
    id: 'bunker_courtyard',
    name: 'Двір Бункерів',
    accent: '#EAB308',
    blocks: [
      // Protective L-walls near each base + open tactical middle with 4 brick crates
      { x: 225, y: 185, w: 84, h: 44, kind: 'concrete', mirror4: true },
      { x: 225, y: 229, w: 44, h: 48, kind: 'brick', mirror4: true },
      { x: 458, y: 268, w: 54, h: 54, kind: 'brick', mirror4: true },
      { x: 536, y: 120, w: 48, h: 64, kind: 'brick', mirror2: true },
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
  },
  {
    id: 'reactor_ring',
    name: 'Кільце Реактора',
    accent: '#F97316',
    blocks: [
      { x: 522, y: 302, w: 76, h: 76, kind: 'pillar' },
      { x: 385, y: 215, w: 56, h: 56, kind: 'concrete', mirror4: true },
      { x: 270, y: 130, w: 56, h: 56, kind: 'brick', mirror4: true },
      { x: 215, y: 312, w: 60, h: 56, kind: 'brick', mirror2: true },
    ],
    zones: [{ x: 465, y: 140, w: 190, h: 60, kind: 'mud', mirror4: false }],
    saws: [
      { x1: 456, y1: 225, x2: 456, y2: 455, radius: 21, speed: 1.5, phase: 0, mirror2: true },
    ],
    lasers: [
      { x1: 275, y1: 340, x2: 522, y2: 340, period: 4.8, activeWindow: 1.35, phase: 0.5, mirror2: true },
    ],
    spikes: [
      { x: 534, y: 222, w: 52, h: 48, retractable: true, period: 4.2, activeWindow: 1.8, phase: 0.7, mirror2: true },
    ],
  },
];

function buildTeamSpawns(subMode: DraftSubMode): Record<number, Array<{ x: number; y: number; angle: number }>> {
  const W = DRAFT_ARENA_W;
  const H = DRAFT_ARENA_H;
  const m = 86;

  if (subMode === '1v1') {
    // Classic symmetric duel: Left center vs Right center
    return {
      0: [{ x: m + 16, y: H * 0.5, angle: 0 }],
      1: [{ x: W - m - 16, y: H * 0.5, angle: Math.PI }],
    };
  }

  if (subMode === '2v2') {
    // Team 0 = Top-Left corner base; Team 1 = Bottom-Right corner base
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
    // Team 0 = Left Base; Team 1 = Right Base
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
    // 3 symmetric team bases: Top-Left, Top-Right, Bottom-Center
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
    // 3 symmetric corners/points for FFA 1v1v1
    return {
      0: [{ x: m + 12, y: m + 16, angle: Math.PI * 0.22 }],
      1: [{ x: W - m - 12, y: m + 16, angle: Math.PI * 0.78 }],
      2: [{ x: W * 0.5, y: H - m - 8, angle: -Math.PI * 0.5 }],
    };
  }

  // 1v1v1v1: 4 symmetric corners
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
    kind: 'brick' | 'concrete' | 'pillar' | 'ravine'
  ) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const key = `${rx}_${ry}_${w}_${h}`;
    if (seenKeys.has(key)) return;
    // Guarantee spawn safety clearance (at least 64px around every spawn point!)
    for (const sp of allSpawns) {
      const cx = Math.max(rx, Math.min(sp.x, rx + w));
      const cy = Math.max(ry, Math.min(sp.y, ry + h));
      if (Math.hypot(sp.x - cx, sp.y - cy) < 58) return;
    }
    seenKeys.add(key);

    let voxel: VoxelWallData | undefined;
    if (kind === 'brick' || kind === 'concrete') {
      const mat: VoxelMaterial = kind === 'brick' ? 'brick' : 'concrete';
      voxel = createVoxelWall(mat);
    }

    blocks.push({
      id: nextId++,
      x: rx,
      y: ry,
      w,
      h,
      kind,
      highWall: kind === 'pillar',
      voxel,
      hp: kind === 'brick' ? 60 : kind === 'concrete' ? 120 : 9999,
    });
  };

  for (const b of bp.blocks) {
    tryPushBlock(b.x, b.y, b.w, b.h, b.kind);
    if (b.mirror4) {
      tryPushBlock(W - b.x - b.w, b.y, b.w, b.h, b.kind);
      tryPushBlock(b.x, H - b.y - b.h, b.w, b.h, b.kind);
      tryPushBlock(W - b.x - b.w, H - b.y - b.h, b.w, b.h, b.kind);
    } else if (b.mirror2) {
      const mx = W - b.x - b.w;
      const my = H - b.y - b.h;
      if (Math.abs(mx - b.x) > 4 || Math.abs(my - b.y) > 4) {
        tryPushBlock(mx, my, b.w, b.h, b.kind);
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
      x1,
      y1,
      x2,
      y2,
      radius,
      speed,
      phase,
      curX: mx,
      curY: my,
      spinAngle: 0,
    });
  };
  for (const s of bp.saws ?? []) {
    pushSaw(s.x1, s.y1, s.x2, s.y2, s.radius, s.speed, s.phase);
    if (s.mirror2) {
      const mx1 = W - s.x1;
      const my1 = H - s.y1;
      const mx2 = W - s.x2;
      const my2 = H - s.y2;
      if (Math.hypot(mx1 - s.x1, my1 - s.y1) > 10) {
        pushSaw(mx1, my1, mx2, my2, s.radius, s.speed, s.phase);
      }
    }
  }

  const movingBlocks: DraftMovingBlock[] = [];
  const pushMovingBlock = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    w: number,
    h: number,
    speed: number,
    phase: number
  ) => {
    const startX = (x1 + x2) * 0.5;
    const startY = (y1 + y2) * 0.5;
    movingBlocks.push({
      id: nextTrapId++,
      x1,
      y1,
      x2,
      y2,
      w,
      h,
      speed,
      phase,
      curX: startX,
      curY: startY,
      prevX: startX,
      prevY: startY,
    });
  };
  for (const mb of bp.movingBlocks ?? []) {
    pushMovingBlock(mb.x1, mb.y1, mb.x2, mb.y2, mb.w, mb.h, mb.speed, mb.phase);
    if (mb.mirror2) {
      const mx1 = W - mb.x1 - mb.w;
      const my1 = H - mb.y1 - mb.h;
      const mx2 = W - mb.x2 - mb.w;
      const my2 = H - mb.y2 - mb.h;
      if (Math.hypot(mx1 - mb.x1, my1 - mb.y1) > 10) {
        pushMovingBlock(mx1, my1, mx2, my2, mb.w, mb.h, mb.speed, mb.phase);
      }
    }
  }

  const spikes: DraftSpikePad[] = [];
  const seenSpikes = new Set<string>();
  const pushSpike = (
    x: number,
    y: number,
    w: number,
    h: number,
    retractable: boolean,
    period: number,
    activeWindow: number,
    phase: number
  ) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const key = `${rx}_${ry}_${w}_${h}`;
    if (seenSpikes.has(key)) return;
    for (const sp of allSpawns) {
      const cx = Math.max(rx, Math.min(sp.x, rx + w));
      const cy = Math.max(ry, Math.min(sp.y, ry + h));
      if (Math.hypot(sp.x - cx, sp.y - cy) < 54) return;
    }
    seenSpikes.add(key);
    spikes.push({
      id: nextTrapId++,
      x: rx,
      y: ry,
      w,
      h,
      retractable,
      period,
      activeWindow,
      phase,
      active: !retractable,
      warn: false,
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
  const pushLaser = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    period: number,
    activeWindow: number,
    phase: number
  ) => {
    lasers.push({
      id: nextTrapId++,
      x1,
      y1,
      x2,
      y2,
      period,
      activeWindow,
      telegraphSec: 0.7,
      phase,
      state: 'off',
    });
  };
  for (const l of bp.lasers ?? []) {
    pushLaser(l.x1, l.y1, l.x2, l.y2, l.period, l.activeWindow, l.phase);
    if (l.mirror2) {
      const mx1 = W - l.x1;
      const my1 = H - l.y1;
      const mx2 = W - l.x2;
      const my2 = H - l.y2;
      if (Math.hypot(mx1 - l.x1, my1 - l.y1) > 10 || Math.hypot(mx2 - l.x2, my2 - l.y2) > 10) {
        pushLaser(mx1, my1, mx2, my2, l.period, l.activeWindow, l.phase);
      }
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
    // 1v1v1v1
    slots.push(makeSlot(0, 0, 'human', playerName || 'Командир'));
    slots.push(makeSlot(1, 1, 'bot', DEFAULT_BOT_NAMES[0]));
    slots.push(makeSlot(2, 2, 'bot', DEFAULT_BOT_NAMES[1]));
    slots.push(makeSlot(3, 3, 'bot', DEFAULT_BOT_NAMES[2]));
  }
  return slots;
}
