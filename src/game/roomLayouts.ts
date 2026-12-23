import { SeededRng } from './rng';
import { WallRect } from './types';
import {
  createVoxelWall,
  VoxelMaterial,
  VoxelShape,
  VoxelWallData,
} from './voxelWalls';

export type RoomTileKind =
  | 'ravine'     // овраг: blocks ground tanks, passable by flying tanks, bullets pass over
  | 'stone'      // кам'яна/цегляна/інтерактивна стіна: Teardown voxel destruction
  | 'iron'       // залізна/армована/особлива стіна
  | 'pillar'     // колона: tall column blocking EVEN flying tanks & bullets
  | 'key_wall'   // стіна-ключ: vanishes when player spends 1 key
  | 'bomb_wall'; // стіна-бомба: explodes when bombed, drops bonus loot

export type RoomTrapKind =
  | 'spike_pad'
  | 'saw_rail'
  | 'flame_vent'
  | 'laser_beam'
  | 'tesla_pylon';

export interface RoomTrap {
  id: number;
  kind: RoomTrapKind;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  radius: number;
  phase: number;
  period: number;
  activeWindow: number;
  disabled: boolean;
  extinguishTimer?: number;
  damageCooldown?: number;
}

export type RoomInteractiveKind =
  | 'floor_button'
  | 'conveyor'
  | 'teleporter'
  | 'boost_pad'
  | 'shield_pad'
  | 'target_dummy';

export interface RoomInteractive {
  id: number;
  kind: RoomInteractiveKind;
  x: number;
  y: number;
  w: number;
  h: number;
  dirX?: number;
  dirY?: number;
  pairId?: number;
  activated?: boolean;
  hp?: number;
  maxHp?: number;
  cooldown?: number;
}

export interface RoomTile extends WallRect {
  id: number;
  kind: RoomTileKind;
  col: number;
  row: number;
  hp: number;
  voxel?: VoxelWallData;
}

export interface RoomLayoutBlueprint {
  id: number;
  name: string;
  tiles: Array<{
    c: number;
    r: number;
    kind: RoomTileKind;
    material?: VoxelMaterial;
    shape?: VoxelShape;
  }>;
  enemySpots: Array<{ c: number; r: number; role: 'melee' | 'ranged' | 'puddle' | 'special' | 'any' }>;
  crateSpots: Array<{ c: number; r: number; barrel?: boolean }>;
  pickupSpots: Array<{ c: number; r: number }>;
  decorSpots: Array<{ x: number; y: number; kind: 'sign' | 'crack' | 'scorch' | 'stripe' | 'plate' | 'rune' }>;
}

// Grid dimensions inside 1024x640 room (leaving outer walls + clean door aprons)
export const GRID_COLS = 15;
export const GRID_ROWS = 9;
export const TILE_SIZE = 56;
export const GRID_ORIGIN_X = Math.round((1024 - GRID_COLS * TILE_SIZE) / 2); // 92
export const GRID_ORIGIN_Y = Math.round((640 - GRID_ROWS * TILE_SIZE) / 2);  // 68

export function tileCenter(c: number, r: number): { x: number; y: number } {
  return {
    x: GRID_ORIGIN_X + (c + 0.5) * TILE_SIZE,
    y: GRID_ORIGIN_Y + (r + 0.5) * TILE_SIZE,
  };
}

export function isDoorLane(c: number, r: number): boolean {
  const midC = Math.floor(GRID_COLS / 2); // 7
  const midR = Math.floor(GRID_ROWS / 2); // 4
  if (Math.abs(c - midC) <= 1 && (r === 0 || r === GRID_ROWS - 1)) return true;
  if (Math.abs(r - midR) <= 1 && (c === 0 || c === GRID_COLS - 1)) return true;
  return false;
}

interface Coord {
  c: number;
  r: number;
  kind: RoomTileKind;
  material?: VoxelMaterial;
  shape?: VoxelShape;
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

function mirrorH(list: Coord[]): Coord[] {
  const out: Coord[] = [...list];
  for (const t of list) {
    const mc = GRID_COLS - 1 - t.c;
    if (mc !== t.c) {
      out.push({
        c: mc,
        r: t.r,
        kind: t.kind,
        material: t.material,
        shape: mirrorShapeH(t.shape),
      });
    }
  }
  return out;
}

function mirrorV(list: Coord[]): Coord[] {
  const out: Coord[] = [...list];
  for (const t of list) {
    const mr = GRID_ROWS - 1 - t.r;
    if (mr !== t.r) {
      out.push({
        c: t.c,
        r: mr,
        kind: t.kind,
        material: t.material,
        shape: mirrorShapeV(t.shape),
      });
    }
  }
  return out;
}

function mirror4(list: Coord[]): Coord[] {
  return mirrorV(mirrorH(list));
}

function dedupeTiles(tiles: Coord[]): Coord[] {
  const map = new Map<string, Coord>();
  for (const t of tiles) {
    if (t.c < 0 || t.c >= GRID_COLS || t.r < 0 || t.r >= GRID_ROWS) continue;
    if (isDoorLane(t.c, t.r)) continue;
    map.set(`${t.c},${t.r}`, t);
  }
  return Array.from(map.values());
}

/**
 * Picks biome-authentic non-cube shape and interactive voxel material
 * for any stone/iron block that didn't hardcode an explicit material/shape.
 */
export function pickBiomeMaterialAndShape(
  floorNum: number,
  kind: RoomTileKind,
  c: number,
  r: number,
  seed: number
): { material: VoxelMaterial; shape: VoxelShape } {
  const f = Math.max(1, Math.min(5, floorNum));
  const h = Math.abs((c * 73 + r * 137 + seed * 31 + f * 19) % 100);
  const sHash = Math.abs((c * 41 + r * 97 + seed * 17) % 100);

  // Pick shape — ~55% non-cube tactical shapes, ~45% solid/octa
  let shape: VoxelShape = 'full';
  if (sHash < 12) shape = 'octa';
  else if (sHash < 20) shape = 'slab_h';
  else if (sHash < 28) shape = 'slab_v';
  else if (sHash < 36) shape = 'arch';
  else if (sHash < 42) shape = 'cross';
  else if (sHash < 52) {
    // Orient diagonal wedge neatly toward room center!
    const left = c < GRID_COLS / 2;
    const top = r < GRID_ROWS / 2;
    shape = left ? (top ? 'diag_tl' : 'diag_bl') : top ? 'diag_tr' : 'diag_br';
  } else if (sHash < 60) {
    const left = c < GRID_COLS / 2;
    const top = r < GRID_ROWS / 2;
    shape = left ? (top ? 'l_tl' : 'l_bl') : top ? 'l_tr' : 'l_br';
  }

  // Pick biome-appropriate functional material
  let material: VoxelMaterial = kind === 'iron' ? 'rebar' : h % 2 === 0 ? 'brick' : 'concrete';
  if (f === 1) {
    // Training / Hangar: sandbags, glass observation windows, brick, occasional C4
    if (h < 18) material = 'sandbag';
    else if (h < 30) material = 'glass';
    else if (h < 36 && kind === 'stone') material = 'explosive';
  } else if (f === 2) {
    // Yellow Zone / Quarry: rubber bounce bumpers, explosive charges, concrete
    if (h < 20) material = 'rubber';
    else if (h < 32 && kind === 'stone') material = 'explosive';
    else if (h < 42) material = 'sandbag';
  } else if (f === 3) {
    // Red Zone / Foundry: cryo coolant tanks, explosive cores, mirror prisms, rebar
    if (h < 18) material = 'cryo';
    else if (h < 30) material = 'explosive';
    else if (h < 40) material = 'mirror';
  } else if (f === 4) {
    // Enemy Territory / Citadel: tesla shock coils, mirror prisms, armored glass, rebar
    if (h < 18) material = 'tesla';
    else if (h < 30) material = 'mirror';
    else if (h < 42) material = 'glass';
    else if (h < 48) material = 'cryo';
  } else {
    // Abyss: full high-tech mix
    if (h < 14) material = 'mirror';
    else if (h < 28) material = 'tesla';
    else if (h < 40) material = 'cryo';
    else if (h < 50) material = 'rubber';
    else if (h < 58) material = 'explosive';
  }

  // Ensure explosive/tesla/cryo/mirror blocks have clear readable shapes (octa, full, cross, diag)
  if (
    (material === 'explosive' || material === 'cryo' || material === 'tesla') &&
    (shape === 'slab_h' || shape === 'slab_v' || shape === 'arch')
  ) {
    shape = 'octa';
  }
  if (material === 'mirror' && shape === 'full') {
    const left = c < GRID_COLS / 2;
    const top = r < GRID_ROWS / 2;
    shape = left ? (top ? 'diag_tl' : 'diag_bl') : top ? 'diag_tr' : 'diag_br';
  }

  return { material, shape };
}

/**
 * Generates 55 curated, balanced layout blueprints per location (5 locations × 55 = 275 rooms!),
 * including 5 brand-new signature non-cube functional-block structures.
 */
function buildLayoutPoolForFloor(floorNum: number): RoomLayoutBlueprint[] {
  const f = Math.max(1, Math.min(5, floorNum));
  const layouts: RoomLayoutBlueprint[] = [];

  const primaryWall: RoomTileKind = f === 1 ? 'stone' : f === 2 ? 'stone' : 'iron';
  const secondaryWall: RoomTileKind = f === 1 ? 'pillar' : f === 2 ? 'ravine' : f === 3 ? 'stone' : f === 4 ? 'pillar' : 'ravine';

  // 55 distinct architectural templates (0..49 classic + dense + 50..54 signature functional structures!)
  for (let idx = 0; idx < 55; idx++) {
    const tiles: Coord[] = [];
    const enemySpots: RoomLayoutBlueprint['enemySpots'] = [];
    const crateSpots: RoomLayoutBlueprint['crateSpots'] = [];
    const pickupSpots: RoomLayoutBlueprint['pickupSpots'] = [];

    const variant =
      idx >= 50 ? 30 + (idx - 50) : idx >= 40 ? 20 + (idx - 40) : idx % 20;
    const alt = idx >= 20 && idx < 40;
    const wA: RoomTileKind = alt ? (secondaryWall === 'ravine' ? 'stone' : secondaryWall) : primaryWall;
    const wB: RoomTileKind = alt ? 'pillar' : secondaryWall;

    switch (variant) {
      case 0: // 4 Corner L-Bunkers + Secret Vault
        tiles.push(
          ...mirror4([
            { c: 2, r: 1, kind: wA, shape: 'l_tl' },
            { c: 3, r: 1, kind: wA, shape: 'slab_h' },
            { c: 2, r: 2, kind: 'pillar' },
          ])
        );
        if (f >= 2) tiles.push({ c: 7, r: 4, kind: 'bomb_wall' });
        enemySpots.push({ c: 4, r: 4, role: 'melee' }, { c: 10, r: 4, role: 'ranged' }, { c: 7, r: 2, role: 'puddle' }, { c: 7, r: 6, role: 'special' });
        crateSpots.push({ c: 1, r: 1 }, { c: 13, r: 7, barrel: true });
        pickupSpots.push({ c: 7, r: 4 });
        break;

      case 1: // Twin Ravine Channels + Central Bridge
        for (let c = 2; c <= 5; c++) {
          tiles.push({ c, r: 2, kind: 'ravine' }, { c, r: 6, kind: 'ravine' });
          tiles.push({ c: GRID_COLS - 1 - c, r: 2, kind: 'ravine' }, { c: GRID_COLS - 1 - c, r: 6, kind: 'ravine' });
        }
        tiles.push({ c: 7, r: 4, kind: 'pillar' });
        enemySpots.push({ c: 4, r: 4, role: 'ranged' }, { c: 10, r: 4, role: 'ranged' }, { c: 3, r: 1, role: 'melee' }, { c: 11, r: 7, role: 'puddle' });
        crateSpots.push({ c: 2, r: 4, barrel: true }, { c: 12, r: 4, barrel: true });
        pickupSpots.push({ c: 4, r: 1 }, { c: 10, r: 7 });
        break;

      case 2: // Key Vault Center
        tiles.push(
          { c: 6, r: 3, kind: 'iron', shape: 'l_tl' }, { c: 7, r: 3, kind: 'iron', shape: 'arch' }, { c: 8, r: 3, kind: 'iron', shape: 'l_tr' },
          { c: 6, r: 5, kind: 'iron', shape: 'l_bl' }, { c: 7, r: 5, kind: 'iron', shape: 'arch' }, { c: 8, r: 5, kind: 'iron', shape: 'l_br' },
          { c: 6, r: 4, kind: 'key_wall' }, { c: 8, r: 4, kind: 'bomb_wall' }
        );
        enemySpots.push({ c: 3, r: 2, role: 'special' }, { c: 11, r: 2, role: 'ranged' }, { c: 3, r: 6, role: 'melee' }, { c: 11, r: 6, role: 'puddle' });
        pickupSpots.push({ c: 7, r: 4 });
        crateSpots.push({ c: 1, r: 1 }, { c: 13, r: 1 }, { c: 1, r: 7 }, { c: 13, r: 7 });
        break;

      case 3: // Grand Colonnade (Anti-Flying Pillars!)
        for (const c of [3, 6, 8, 11]) {
          tiles.push({ c, r: 2, kind: 'pillar' }, { c, r: 6, kind: 'pillar' });
        }
        enemySpots.push({ c: 4, r: 4, role: 'melee' }, { c: 7, r: 4, role: 'special' }, { c: 10, r: 4, role: 'ranged' }, { c: 7, r: 2, role: 'puddle' });
        crateSpots.push({ c: 2, r: 4 }, { c: 12, r: 4, barrel: true });
        pickupSpots.push({ c: 1, r: 1 }, { c: 13, r: 7 });
        break;

      case 4: // Diagonal Fortress Wall
        for (let i = 0; i < 4; i++) {
          tiles.push({ c: 3 + i, r: 1 + i, kind: i === 2 ? 'bomb_wall' : wA, shape: 'diag_tl' });
          tiles.push({ c: 11 - i, r: 7 - i, kind: i === 2 ? 'stone' : wA, shape: 'diag_br' });
        }
        tiles.push({ c: 11, r: 2, kind: 'pillar' }, { c: 3, r: 6, kind: 'pillar' });
        enemySpots.push({ c: 9, r: 2, role: 'ranged' }, { c: 5, r: 6, role: 'ranged' }, { c: 7, r: 4, role: 'melee' }, { c: 12, r: 5, role: 'puddle' });
        crateSpots.push({ c: 2, r: 2, barrel: true }, { c: 12, r: 6, barrel: true });
        pickupSpots.push({ c: 7, r: 2 });
        break;

      case 5: // Cracked Quarry (Many Bombable Stone Walls)
        tiles.push(
          ...mirror4([
            { c: 3, r: 2, kind: 'stone', shape: 'octa' },
            { c: 4, r: 2, kind: 'stone', shape: 'slab_h' },
            { c: 3, r: 3, kind: 'bomb_wall' },
            { c: 5, r: 4, kind: 'stone', shape: 'arch' },
          ])
        );
        enemySpots.push({ c: 7, r: 3, role: 'special' }, { c: 2, r: 4, role: 'melee' }, { c: 12, r: 4, role: 'melee' }, { c: 7, r: 5, role: 'puddle' });
        crateSpots.push({ c: 1, r: 2, barrel: true }, { c: 13, r: 6, barrel: true });
        pickupSpots.push({ c: 4, r: 3 }, { c: 10, r: 5 });
        break;

      case 6: // Four Corner Pits + Center Island
        tiles.push(
          ...mirror4([
            { c: 1, r: 1, kind: 'ravine' },
            { c: 2, r: 1, kind: 'ravine' },
            { c: 1, r: 2, kind: 'ravine' },
            { c: 5, r: 3, kind: 'pillar' },
          ])
        );
        enemySpots.push({ c: 7, r: 4, role: 'special' }, { c: 4, r: 4, role: 'melee' }, { c: 10, r: 4, role: 'ranged' }, { c: 7, r: 2, role: 'puddle' });
        crateSpots.push({ c: 3, r: 1 }, { c: 11, r: 7 });
        pickupSpots.push({ c: 1, r: 1 });
        break;

      case 7: // Twin Locked Supply Rooms
        tiles.push(
          ...mirrorH([
            { c: 1, r: 1, kind: 'iron', shape: 'full' }, { c: 2, r: 1, kind: 'iron', shape: 'slab_h' },
            { c: 1, r: 2, kind: 'key_wall' }, { c: 2, r: 2, kind: 'iron', shape: 'octa' },
          ]),
          { c: 7, r: 3, kind: 'pillar' },
          { c: 7, r: 5, kind: 'pillar' }
        );
        enemySpots.push({ c: 4, r: 4, role: 'ranged' }, { c: 10, r: 4, role: 'ranged' }, { c: 6, r: 2, role: 'melee' }, { c: 8, r: 6, role: 'puddle' });
        pickupSpots.push({ c: 1, r: 1 }, { c: 13, r: 1 });
        crateSpots.push({ c: 4, r: 6, barrel: true }, { c: 10, r: 2, barrel: true });
        break;

      case 8: // Central Cross Trench
        tiles.push(
          { c: 7, r: 2, kind: wB, shape: 'slab_v' }, { c: 7, r: 3, kind: wB, shape: 'cross' },
          { c: 7, r: 5, kind: wB, shape: 'cross' }, { c: 7, r: 6, kind: wB, shape: 'slab_v' },
          { c: 4, r: 4, kind: 'stone', shape: 'arch' }, { c: 5, r: 4, kind: 'bomb_wall' },
          { c: 9, r: 4, kind: 'bomb_wall' }, { c: 10, r: 4, kind: 'stone', shape: 'arch' }
        );
        enemySpots.push({ c: 3, r: 2, role: 'melee' }, { c: 11, r: 2, role: 'puddle' }, { c: 3, r: 6, role: 'ranged' }, { c: 11, r: 6, role: 'special' });
        crateSpots.push({ c: 2, r: 4 }, { c: 12, r: 4, barrel: true });
        pickupSpots.push({ c: 7, r: 4 });
        break;

      case 9: // Zig-Zag Corridor
        for (let r = 1; r <= 5; r++) tiles.push({ c: 4, r, kind: r === 3 ? 'bomb_wall' : wA, shape: r % 2 === 0 ? 'slab_v' : 'octa' });
        for (let r = 3; r <= 7; r++) tiles.push({ c: 10, r, kind: r === 5 ? 'bomb_wall' : wA, shape: r % 2 === 0 ? 'slab_v' : 'octa' });
        tiles.push({ c: 7, r: 4, kind: 'pillar' });
        enemySpots.push({ c: 2, r: 2, role: 'ranged' }, { c: 6, r: 2, role: 'melee' }, { c: 8, r: 6, role: 'puddle' }, { c: 12, r: 6, role: 'special' });
        crateSpots.push({ c: 2, r: 6, barrel: true }, { c: 12, r: 2, barrel: true });
        pickupSpots.push({ c: 7, r: 2 }, { c: 7, r: 6 });
        break;

      case 10: // Ravine Moat with 4 Bridges
        for (let c = 3; c <= 11; c++) {
          if (c !== 7) {
            tiles.push({ c, r: 1, kind: 'ravine' }, { c, r: 7, kind: 'ravine' });
          }
        }
        tiles.push(...mirror4([{ c: 4, r: 3, kind: 'pillar' }]));
        enemySpots.push({ c: 2, r: 4, role: 'melee' }, { c: 12, r: 4, role: 'melee' }, { c: 6, r: 4, role: 'special' }, { c: 8, r: 4, role: 'ranged' });
        crateSpots.push({ c: 1, r: 1, barrel: true }, { c: 13, r: 7, barrel: true });
        pickupSpots.push({ c: 7, r: 4 });
        break;

      case 11: // Checkerboard Pillars & Stones
        for (let r = 2; r <= 6; r += 2) {
          for (let c = 3; c <= 11; c += 2) {
            tiles.push({ c, r, kind: (c + r) % 4 === 0 ? 'pillar' : 'stone', shape: 'octa' });
          }
        }
        enemySpots.push({ c: 2, r: 3, role: 'melee' }, { c: 12, r: 5, role: 'puddle' }, { c: 6, r: 1, role: 'ranged' }, { c: 8, r: 7, role: 'special' });
        crateSpots.push({ c: 4, r: 4, barrel: true }, { c: 10, r: 4, barrel: true });
        pickupSpots.push({ c: 2, r: 1 }, { c: 12, r: 7 });
        break;

      case 12: // Bomb Wall Treasure Chamber
        tiles.push(
          { c: 11, r: 2, kind: 'iron' }, { c: 12, r: 2, kind: 'iron' }, { c: 13, r: 2, kind: 'iron' },
          { c: 11, r: 3, kind: 'bomb_wall' },
          { c: 11, r: 4, kind: 'iron' }, { c: 12, r: 4, kind: 'iron' }, { c: 13, r: 4, kind: 'iron' },
          { c: 4, r: 2, kind: 'pillar' }, { c: 4, r: 6, kind: 'pillar' },
          { c: 7, r: 3, kind: 'ravine' }, { c: 7, r: 5, kind: 'ravine' }
        );
        enemySpots.push({ c: 2, r: 2, role: 'ranged' }, { c: 2, r: 6, role: 'melee' }, { c: 9, r: 6, role: 'puddle' }, { c: 6, r: 4, role: 'special' });
        pickupSpots.push({ c: 13, r: 3 });
        crateSpots.push({ c: 9, r: 2, barrel: true }, { c: 5, r: 6 });
        break;

      case 13: // Open Sniper Arena with Tall Pillars
        tiles.push(
          { c: 3, r: 3, kind: 'pillar' }, { c: 3, r: 5, kind: 'pillar' },
          { c: 11, r: 3, kind: 'pillar' }, { c: 11, r: 5, kind: 'pillar' },
          { c: 7, r: 4, kind: 'iron', shape: 'cross' }
        );
        enemySpots.push({ c: 2, r: 1, role: 'ranged' }, { c: 12, r: 1, role: 'ranged' }, { c: 2, r: 7, role: 'melee' }, { c: 12, r: 7, role: 'special' });
        crateSpots.push({ c: 5, r: 4, barrel: true }, { c: 9, r: 4, barrel: true });
        pickupSpots.push({ c: 5, r: 2 }, { c: 9, r: 6 });
        break;

      case 14: // Double Iron Bunkers
        tiles.push(
          ...mirror4([
            { c: 4, r: 1, kind: 'iron', shape: 'l_tl' },
            { c: 4, r: 2, kind: 'stone', shape: 'arch' },
            { c: 5, r: 2, kind: 'iron', shape: 'slab_h' },
          ])
        );
        tiles.push({ c: 7, r: 4, kind: 'ravine' }, { c: 6, r: 4, kind: 'ravine' }, { c: 8, r: 4, kind: 'ravine' });
        enemySpots.push({ c: 2, r: 4, role: 'special' }, { c: 12, r: 4, role: 'special' }, { c: 7, r: 2, role: 'puddle' }, { c: 7, r: 6, role: 'melee' });
        crateSpots.push({ c: 1, r: 2, barrel: true }, { c: 13, r: 6, barrel: true });
        pickupSpots.push({ c: 1, r: 7 });
        break;

      case 15: // Spiral Chasm
        for (let c = 3; c <= 11; c++) tiles.push({ c, r: 2, kind: c === 7 ? 'stone' : 'ravine' });
        for (let c = 3; c <= 11; c++) tiles.push({ c, r: 6, kind: c === 7 ? 'stone' : 'ravine' });
        tiles.push({ c: 3, r: 3, kind: 'ravine' }, { c: 11, r: 5, kind: 'ravine' });
        enemySpots.push({ c: 5, r: 4, role: 'melee' }, { c: 9, r: 4, role: 'melee' }, { c: 7, r: 4, role: 'special' }, { c: 2, r: 1, role: 'ranged' });
        crateSpots.push({ c: 12, r: 1, barrel: true }, { c: 2, r: 7 });
        pickupSpots.push({ c: 7, r: 4 });
        break;

      case 16: // Twin Key-Pillars Fortress
        tiles.push(
          { c: 5, r: 2, kind: 'pillar' }, { c: 9, r: 2, kind: 'pillar' },
          { c: 5, r: 6, kind: 'pillar' }, { c: 9, r: 6, kind: 'pillar' },
          { c: 7, r: 3, kind: 'key_wall' }, { c: 7, r: 5, kind: 'bomb_wall' },
          { c: 6, r: 4, kind: 'stone', shape: 'arch' }, { c: 8, r: 4, kind: 'stone', shape: 'arch' }
        );
        enemySpots.push({ c: 3, r: 2, role: 'puddle' }, { c: 11, r: 2, role: 'ranged' }, { c: 3, r: 6, role: 'melee' }, { c: 11, r: 6, role: 'special' });
        pickupSpots.push({ c: 7, r: 4 });
        crateSpots.push({ c: 2, r: 4, barrel: true }, { c: 12, r: 4, barrel: true });
        break;

      case 17: // Narrow Artillery Alley
        for (let c = 2; c <= 12; c += 2) {
          tiles.push({ c, r: 3, kind: c === 6 || c === 8 ? 'stone' : 'iron', shape: 'slab_h' });
          tiles.push({ c, r: 5, kind: c === 6 || c === 8 ? 'bomb_wall' : 'iron', shape: 'slab_h' });
        }
        enemySpots.push({ c: 4, r: 4, role: 'melee' }, { c: 10, r: 4, role: 'puddle' }, { c: 3, r: 1, role: 'ranged' }, { c: 11, r: 7, role: 'ranged' });
        crateSpots.push({ c: 7, r: 2 }, { c: 7, r: 6, barrel: true });
        pickupSpots.push({ c: 7, r: 4 });
        break;

      case 18: // Ring of Stones & Ravine Corners
        tiles.push(
          ...mirror4([
            { c: 1, r: 1, kind: 'ravine' },
            { c: 5, r: 2, kind: 'stone', shape: 'diag_tl' },
            { c: 4, r: 3, kind: 'stone', shape: 'octa' },
          ])
        );
        tiles.push({ c: 7, r: 4, kind: 'pillar' });
        enemySpots.push({ c: 3, r: 2, role: 'ranged' }, { c: 11, r: 2, role: 'ranged' }, { c: 3, r: 6, role: 'puddle' }, { c: 11, r: 6, role: 'melee' });
        crateSpots.push({ c: 6, r: 3, barrel: true }, { c: 8, r: 5, barrel: true });
        pickupSpots.push({ c: 12, r: 1 });
        break;

      case 20: // Giant Checkerboard Fortress
        for (let r = 1; r <= 7; r += 2) {
          for (let c = 2; c <= 12; c += 2) {
            if (r === 4 || (c === 7 && (r === 1 || r === 7))) continue;
            tiles.push({ c, r, kind: (r + c) % 4 === 0 ? 'iron' : 'stone', shape: (r + c) % 3 === 0 ? 'octa' : 'cross' });
          }
        }
        tiles.push({ c: 5, r: 4, kind: 'pillar' }, { c: 9, r: 4, kind: 'pillar' });
        enemySpots.push({ c: 3, r: 2, role: 'melee' }, { c: 11, r: 2, role: 'ranged' }, { c: 3, r: 6, role: 'puddle' }, { c: 11, r: 6, role: 'special' }, { c: 7, r: 4, role: 'any' });
        crateSpots.push({ c: 1, r: 1, barrel: true }, { c: 13, r: 7, barrel: true });
        pickupSpots.push({ c: 7, r: 2 }, { c: 7, r: 6 });
        break;

      case 21: // Double-Ring Citadel
        for (let c = 2; c <= 12; c++) {
          if (c !== 7) {
            if (c % 2 === 0 || Math.abs(c - 7) <= 3) {
              tiles.push({ c, r: 1, kind: c % 3 === 0 ? 'iron' : 'stone' });
              tiles.push({ c, r: 7, kind: c % 3 === 0 ? 'iron' : 'stone' });
            }
          }
        }
        for (let r = 2; r <= 6; r++) {
          if (r !== 4) {
            tiles.push({ c: 2, r, kind: 'stone' }, { c: 12, r, kind: 'stone' });
            tiles.push({ c: 4, r, kind: 'iron' }, { c: 10, r, kind: 'iron' });
          }
        }
        tiles.push({ c: 7, r: 3, kind: 'bomb_wall' }, { c: 7, r: 5, kind: 'key_wall' });
        enemySpots.push({ c: 3, r: 2, role: 'melee' }, { c: 11, r: 6, role: 'ranged' }, { c: 6, r: 4, role: 'special' }, { c: 8, r: 4, role: 'puddle' }, { c: 5, r: 2, role: 'any' }, { c: 9, r: 6, role: 'any' });
        pickupSpots.push({ c: 7, r: 4 });
        break;

      case 22: // Trench Warfare
        for (const c of [3, 5, 7, 9, 11]) {
          for (let r = 1; r <= 7; r++) {
            if ((c === 3 && r === 4) || (c === 5 && r === 2) || (c === 7 && r === 4) || (c === 9 && r === 6) || (c === 11 && r === 4)) continue;
            if ((c === 5 && r === 6) || (c === 9 && r === 2)) continue;
            tiles.push({ c, r, kind: c === 7 ? 'pillar' : (r + c) % 2 === 0 ? 'stone' : 'iron' });
          }
        }
        enemySpots.push({ c: 4, r: 2, role: 'melee' }, { c: 6, r: 6, role: 'ranged' }, { c: 8, r: 2, role: 'puddle' }, { c: 10, r: 6, role: 'special' });
        crateSpots.push({ c: 4, r: 6, barrel: true }, { c: 10, r: 2, barrel: true });
        break;

      case 23: // Dense Urban Blocks
        for (const ox of [2, 6, 10]) {
          for (const oy of [1, 5]) {
            tiles.push(
              { c: ox, r: oy, kind: 'iron' }, { c: ox + 1, r: oy, kind: 'stone' },
              { c: ox, r: oy + 1, kind: 'stone' }, { c: ox + 1, r: oy + 1, kind: ox === 6 ? 'bomb_wall' : 'pillar' }
            );
          }
        }
        enemySpots.push({ c: 4, r: 2, role: 'melee' }, { c: 8, r: 2, role: 'ranged' }, { c: 4, r: 6, role: 'puddle' }, { c: 8, r: 6, role: 'special' }, { c: 5, r: 4, role: 'any' }, { c: 9, r: 4, role: 'any' });
        break;

      case 24: // Serpent Corridor Maze
        for (let c = 2; c <= 12; c++) {
          if (c < 11) tiles.push({ c, r: 2, kind: 'iron' });
          if (c > 3) tiles.push({ c, r: 4, kind: c === 7 ? 'bomb_wall' : 'stone' });
          if (c < 11) tiles.push({ c, r: 6, kind: 'iron' });
        }
        enemySpots.push({ c: 3, r: 1, role: 'ranged' }, { c: 9, r: 3, role: 'melee' }, { c: 5, r: 5, role: 'puddle' }, { c: 11, r: 7, role: 'special' });
        pickupSpots.push({ c: 12, r: 3 }, { c: 2, r: 5 });
        break;

      case 25: // Catacombs Grid
        for (let c = 2; c <= 12; c += 2) {
          for (let r = 1; r <= 7; r++) {
            if (r === 4 || (c === 6 && r === 2) || (c === 8 && r === 6)) continue;
            tiles.push({ c, r, kind: r % 2 === 0 ? 'stone' : 'pillar' });
          }
        }
        enemySpots.push({ c: 3, r: 2, role: 'melee' }, { c: 5, r: 6, role: 'ranged' }, { c: 9, r: 2, role: 'special' }, { c: 11, r: 6, role: 'puddle' });
        break;

      case 26: // Crosshair Bunker
        for (let c = 3; c <= 11; c++) {
          if (c !== 7 && c !== 5 && c !== 9) {
            tiles.push({ c, r: 3, kind: 'iron' }, { c, r: 5, kind: 'iron' });
          }
        }
        for (let r = 1; r <= 7; r++) {
          if (r !== 4) {
            tiles.push({ c: 5, r, kind: 'stone' }, { c: 9, r, kind: 'stone' });
          }
        }
        tiles.push({ c: 7, r: 2, kind: 'ravine' }, { c: 7, r: 6, kind: 'ravine' });
        enemySpots.push({ c: 3, r: 2, role: 'ranged' }, { c: 11, r: 2, role: 'ranged' }, { c: 3, r: 6, role: 'melee' }, { c: 11, r: 6, role: 'puddle' }, { c: 7, r: 4, role: 'special' });
        break;

      case 27: // Honeycomb Hive Walls
        tiles.push(
          ...mirror4([
            { c: 2, r: 2, kind: 'pillar' }, { c: 3, r: 1, kind: 'iron' }, { c: 4, r: 2, kind: 'stone' },
            { c: 5, r: 1, kind: 'stone' }, { c: 5, r: 3, kind: 'iron' }, { c: 3, r: 3, kind: 'bomb_wall' },
          ])
        );
        enemySpots.push({ c: 2, r: 1, role: 'melee' }, { c: 12, r: 1, role: 'ranged' }, { c: 2, r: 7, role: 'puddle' }, { c: 12, r: 7, role: 'special' }, { c: 7, r: 4, role: 'any' });
        break;

      case 28: // Spiral Vault
        for (let c = 2; c <= 12; c++) tiles.push({ c, r: 1, kind: c === 7 ? 'key_wall' : 'iron' });
        for (let r = 1; r <= 6; r++) tiles.push({ c: 12, r, kind: 'iron' });
        for (let c = 3; c <= 12; c++) tiles.push({ c, r: 7, kind: c === 7 ? 'bomb_wall' : 'stone' });
        for (let r = 3; r <= 7; r++) tiles.push({ c: 2, r, kind: 'stone' });
        for (let c = 4; c <= 10; c++) tiles.push({ c, r: 3, kind: 'pillar' });
        enemySpots.push({ c: 6, r: 2, role: 'melee' }, { c: 10, r: 5, role: 'ranged' }, { c: 4, r: 5, role: 'puddle' }, { c: 7, r: 5, role: 'special' });
        pickupSpots.push({ c: 7, r: 2 });
        break;

      case 29: // Shattered Barrage
        for (let c = 2; c <= 12; c++) {
          for (let r = 1; r <= 7; r++) {
            if (r === 4 && (c <= 2 || c >= 12)) continue;
            if (c === 7 && (r <= 1 || r >= 7)) continue;
            if ((c * 3 + r * 5) % 4 === 0) {
              tiles.push({
                c, r,
                kind: (c + r) % 3 === 0 ? 'iron' : (c + r) % 5 === 0 ? 'ravine' : 'stone',
              });
            }
          }
        }
        enemySpots.push({ c: 3, r: 2, role: 'melee' }, { c: 11, r: 2, role: 'ranged' }, { c: 3, r: 6, role: 'puddle' }, { c: 11, r: 6, role: 'special' }, { c: 7, r: 3, role: 'any' });
        break;

      // === NEW SIGNATURE FUNCTIONAL STRUCTURES (30..34) ===
      case 30: // Mirror Prism Hall
        tiles.push(
          ...mirror4([
            { c: 3, r: 2, kind: 'iron', material: 'mirror', shape: 'diag_tl' },
            { c: 5, r: 1, kind: 'stone', material: 'glass', shape: 'slab_h' },
            { c: 4, r: 3, kind: 'stone', material: 'glass', shape: 'slab_v' },
          ]),
          { c: 7, r: 4, kind: 'iron', material: 'mirror', shape: 'octa' }
        );
        enemySpots.push({ c: 2, r: 4, role: 'ranged' }, { c: 12, r: 4, role: 'ranged' }, { c: 7, r: 2, role: 'special' }, { c: 7, r: 6, role: 'melee' });
        crateSpots.push({ c: 2, r: 1 }, { c: 12, r: 7, barrel: true });
        pickupSpots.push({ c: 7, r: 2 });
        break;

      case 31: // Rubber Pinball Vault
        tiles.push(
          ...mirror4([
            { c: 2, r: 2, kind: 'iron', material: 'rubber', shape: 'diag_tl' },
            { c: 5, r: 2, kind: 'iron', material: 'rubber', shape: 'octa' },
            { c: 3, r: 3, kind: 'stone', material: 'sandbag', shape: 'slab_h' },
          ]),
          { c: 7, r: 4, kind: 'stone', material: 'explosive', shape: 'octa' },
          { c: 6, r: 4, kind: 'stone', material: 'sandbag', shape: 'arch' },
          { c: 8, r: 4, kind: 'stone', material: 'sandbag', shape: 'arch' }
        );
        enemySpots.push({ c: 4, r: 4, role: 'melee' }, { c: 10, r: 4, role: 'ranged' }, { c: 7, r: 1, role: 'special' }, { c: 7, r: 7, role: 'puddle' });
        crateSpots.push({ c: 1, r: 4, barrel: true }, { c: 13, r: 4, barrel: true });
        pickupSpots.push({ c: 7, r: 4 });
        break;

      case 32: // Cryo-Foundry Reactor
        tiles.push(
          ...mirror4([
            { c: 4, r: 2, kind: 'stone', material: 'cryo', shape: 'octa' },
            { c: 5, r: 3, kind: 'iron', material: 'rebar', shape: 'l_tl' },
            { c: 2, r: 3, kind: 'stone', material: 'explosive', shape: 'octa' },
          ]),
          { c: 7, r: 3, kind: 'stone', material: 'explosive', shape: 'cross' },
          { c: 7, r: 5, kind: 'stone', material: 'cryo', shape: 'cross' }
        );
        enemySpots.push({ c: 3, r: 1, role: 'ranged' }, { c: 11, r: 1, role: 'puddle' }, { c: 3, r: 7, role: 'melee' }, { c: 11, r: 7, role: 'special' });
        crateSpots.push({ c: 7, r: 4, barrel: true });
        pickupSpots.push({ c: 7, r: 2 }, { c: 7, r: 6 });
        break;

      case 33: // Tesla Arc Courtyard
        tiles.push(
          ...mirror4([
            { c: 3, r: 2, kind: 'iron', material: 'tesla', shape: 'octa' },
            { c: 5, r: 2, kind: 'stone', material: 'sandbag', shape: 'slab_h' },
            { c: 3, r: 3, kind: 'stone', material: 'glass', shape: 'slab_v' },
          ]),
          { c: 7, r: 4, kind: 'iron', material: 'tesla', shape: 'cross' }
        );
        enemySpots.push({ c: 4, r: 4, role: 'special' }, { c: 10, r: 4, role: 'melee' }, { c: 7, r: 2, role: 'ranged' }, { c: 7, r: 6, role: 'puddle' });
        crateSpots.push({ c: 1, r: 2 }, { c: 13, r: 6, barrel: true });
        pickupSpots.push({ c: 1, r: 7 }, { c: 13, r: 1 });
        break;

      case 34: // Sniper Arch Fortress
        tiles.push(
          ...mirror4([
            { c: 4, r: 2, kind: 'iron', material: 'rebar', shape: 'arch' },
            { c: 3, r: 2, kind: 'stone', material: 'glass', shape: 'diag_tl' },
            { c: 5, r: 3, kind: 'stone', material: 'sandbag', shape: 'l_tl' },
          ]),
          { c: 7, r: 2, kind: 'stone', material: 'explosive', shape: 'octa' },
          { c: 7, r: 6, kind: 'stone', material: 'cryo', shape: 'octa' }
        );
        enemySpots.push({ c: 2, r: 2, role: 'ranged' }, { c: 12, r: 2, role: 'ranged' }, { c: 2, r: 6, role: 'melee' }, { c: 12, r: 6, role: 'special' }, { c: 7, r: 4, role: 'puddle' });
        crateSpots.push({ c: 6, r: 4 }, { c: 8, r: 4, barrel: true });
        pickupSpots.push({ c: 7, r: 4 });
        break;

      default: // 19: Asymmetric Gauntlet
        tiles.push(
          { c: 2, r: 2, kind: 'iron', shape: 'l_tl' }, { c: 3, r: 2, kind: 'bomb_wall' },
          { c: 5, r: 5, kind: 'ravine' }, { c: 6, r: 5, kind: 'ravine' }, { c: 7, r: 5, kind: 'ravine' },
          { c: 9, r: 2, kind: 'pillar' }, { c: 10, r: 2, kind: 'pillar' },
          { c: 11, r: 5, kind: 'stone', shape: 'arch' }, { c: 12, r: 5, kind: 'key_wall' },
          { c: 12, r: 6, kind: 'iron', shape: 'octa' }
        );
        enemySpots.push({ c: 4, r: 3, role: 'melee' }, { c: 7, r: 2, role: 'special' }, { c: 10, r: 4, role: 'ranged' }, { c: 3, r: 6, role: 'puddle' });
        crateSpots.push({ c: 2, r: 5, barrel: true }, { c: 10, r: 6 });
        pickupSpots.push({ c: 13, r: 6 });
        break;
    }

    const decorSpots: RoomLayoutBlueprint['decorSpots'] = [];
    const decorKind =
      f === 1
        ? 'stripe'
        : f === 2
          ? 'sign'
          : f === 3
            ? 'scorch'
            : f === 4
              ? 'plate'
              : 'rune';
    const dCount = 3 + (idx % 4);
    for (let d = 0; d < dCount; d++) {
      decorSpots.push({
        x: 150 + ((idx * 173 + d * 241) % 724),
        y: 120 + ((idx * 97 + d * 157) % 400),
        kind: d % 2 === 0 ? decorKind : 'crack',
      });
    }

    layouts.push({
      id: idx,
      name: `Сектор ${f}-${String(idx + 1).padStart(2, '0')}`,
      tiles: dedupeTiles(tiles),
      enemySpots,
      crateSpots,
      pickupSpots,
      decorSpots,
    });
  }

  return layouts;
}

const LAYOUT_CACHE = new Map<number, RoomLayoutBlueprint[]>();

export function getFloorLayouts(floorNum: number): RoomLayoutBlueprint[] {
  const f = Math.max(1, Math.min(5, floorNum));
  if (!LAYOUT_CACHE.has(f)) {
    LAYOUT_CACHE.set(f, buildLayoutPoolForFloor(f));
  }
  return LAYOUT_CACHE.get(f)!;
}

export function pickRoomLayout(
  floorNum: number,
  rng: SeededRng
): RoomLayoutBlueprint {
  const pool = getFloorLayouts(floorNum);
  return pool[rng.int(0, pool.length - 1)];
}

export function instantiateTilesFromBlueprint(
  bp: RoomLayoutBlueprint,
  nextIdFn: () => number,
  floorNum = 1
): RoomTile[] {
  return bp.tiles.map((t) => {
    let voxel: VoxelWallData | undefined;
    if (t.kind === 'stone' || t.kind === 'iron') {
      const picked = pickBiomeMaterialAndShape(floorNum, t.kind, t.c, t.r, bp.id);
      const mat = t.material ?? picked.material;
      const shape = t.shape ?? picked.shape;
      voxel = createVoxelWall(mat, shape);
    }
    return {
      id: nextIdFn(),
      kind: t.kind,
      col: t.c,
      row: t.r,
      x: GRID_ORIGIN_X + t.c * TILE_SIZE,
      y: GRID_ORIGIN_Y + t.r * TILE_SIZE,
      w: TILE_SIZE,
      h: TILE_SIZE,
      hp: t.kind === 'stone' ? 2 : t.kind === 'bomb_wall' ? 1 : 999,
      voxel,
    };
  });
}

/**
 * Generates location-authentic traps & interactive mechanisms cleanly on open tiles
 * (guaranteed clear of walls, ravines, and door aprons).
 */
export function generateLocationFeatures(
  floorNum: number,
  tiles: RoomTile[],
  rng: SeededRng,
  nextIdFn: () => number,
  isBossRoom = false
): { traps: RoomTrap[]; interactives: RoomInteractive[] } {
  const f = Math.max(1, Math.min(5, floorNum));
  const traps: RoomTrap[] = [];
  const interactives: RoomInteractive[] = [];
  const usedCells = new Set<string>();

  for (const t of tiles) {
    usedCells.add(`${t.col},${t.row}`);
  }

  const isOpen = (c: number, r: number): boolean => {
    if (c < 1 || c >= GRID_COLS - 1 || r < 1 || r >= GRID_ROWS - 1) return false;
    if (isDoorLane(c, r)) return false;
    // Keep very center clear in boss rooms
    if (isBossRoom && Math.abs(c - 7) <= 2 && Math.abs(r - 4) <= 1) return false;
    return !usedCells.has(`${c},${r}`);
  };

  const pickOpenCell = (minC = 1, maxC = GRID_COLS - 2, minR = 1, maxR = GRID_ROWS - 2): { c: number; r: number } | null => {
    for (let tries = 0; tries < 28; tries++) {
      const c = rng.int(minC, maxC);
      const r = rng.int(minR, maxR);
      if (isOpen(c, r)) {
        usedCells.add(`${c},${r}`);
        return { c, r };
      }
    }
    return null;
  };

  if (isBossRoom) {
    // Boss rooms get 1 tactical boost pad + 1 shield pad or flame/tesla hazard on flanks
    const bCell = pickOpenCell(2, 4, 2, 6);
    if (bCell) {
      const pt = tileCenter(bCell.c, bCell.r);
      interactives.push({
        id: nextIdFn(),
        kind: 'boost_pad',
        x: pt.x,
        y: pt.y,
        w: 44,
        h: 44,
        cooldown: 0,
      });
    }
    const sCell = pickOpenCell(10, 12, 2, 6);
    if (sCell) {
      const pt = tileCenter(sCell.c, sCell.r);
      interactives.push({
        id: nextIdFn(),
        kind: 'shield_pad',
        x: pt.x,
        y: pt.y,
        w: 44,
        h: 44,
        activated: false,
      });
    }
    if (f >= 3) {
      const tCell = pickOpenCell(3, 11, 1, 2);
      if (tCell) {
        const pt = tileCenter(tCell.c, tCell.r);
        traps.push({
          id: nextIdFn(),
          kind: f === 3 ? 'flame_vent' : 'tesla_pylon',
          x: pt.x,
          y: pt.y,
          radius: 34,
          phase: rng.next() * 3,
          period: 4.4,
          activeWindow: 1.5,
          disabled: false,
        });
      }
    }
    return { traps, interactives };
  }

  // --- COMBAT / CHALLENGE ROOMS PER LOCATION ---
  if (f === 1) {
    // Loc 1 (Hangar / Training): Spike pads, Shootable Target Dummy, Floor Button, Boost Pad
    const spikeCount = rng.int(1, 2);
    for (let i = 0; i < spikeCount; i++) {
      const cell = pickOpenCell(2, 12, 1, 7);
      if (!cell) continue;
      const pt = tileCenter(cell.c, cell.r);
      traps.push({
        id: nextIdFn(),
        kind: 'spike_pad',
        x: pt.x,
        y: pt.y,
        radius: 26,
        phase: i * 1.4,
        period: 3.4,
        activeWindow: 1.25,
        disabled: false,
      });
    }
    if (rng.chance(0.7)) {
      const dummyCell = pickOpenCell(3, 11, 1, 7);
      if (dummyCell) {
        const pt = tileCenter(dummyCell.c, dummyCell.r);
        interactives.push({
          id: nextIdFn(),
          kind: 'target_dummy',
          x: pt.x,
          y: pt.y,
          w: 36,
          h: 36,
          hp: 3,
          maxHp: 3,
          activated: false,
        });
      }
    }
    if (rng.chance(0.55)) {
      const boostCell = pickOpenCell(2, 12, 2, 6);
      if (boostCell) {
        const pt = tileCenter(boostCell.c, boostCell.r);
        interactives.push({
          id: nextIdFn(),
          kind: 'boost_pad',
          x: pt.x,
          y: pt.y,
          w: 44,
          h: 44,
          cooldown: 0,
        });
      }
    }
  } else if (f === 2) {
    // Loc 2 (Yellow Zone / Quarry): Sliding Saw Rail + Conveyor Belts + Shield Pad
    const sawRow = rng.pick([2, 6]);
    if (isOpen(3, sawRow) && isOpen(5, sawRow) && isOpen(6, sawRow)) {
      const p1 = tileCenter(3, sawRow);
      const p2 = tileCenter(6, sawRow);
      usedCells.add(`3,${sawRow}`);
      usedCells.add(`6,${sawRow}`);
      traps.push({
        id: nextIdFn(),
        kind: 'saw_rail',
        x: p1.x,
        y: p1.y,
        x2: p2.x,
        y2: p2.y,
        radius: 20,
        phase: rng.next() * 4,
        period: 3.6,
        activeWindow: 3.6,
        disabled: false,
      });
    } else {
      const cell = pickOpenCell(3, 11, 2, 6);
      if (cell) {
        const pt = tileCenter(cell.c, cell.r);
        traps.push({
          id: nextIdFn(),
          kind: 'spike_pad',
          x: pt.x,
          y: pt.y,
          radius: 26,
          phase: rng.next() * 2,
          period: 3.1,
          activeWindow: 1.25,
          disabled: false,
        });
      }
    }
    // 2 conveyor strips
    for (let i = 0; i < 2; i++) {
      const cell = pickOpenCell(2, 12, 2, 6);
      if (!cell) continue;
      const pt = tileCenter(cell.c, cell.r);
      const horiz = rng.chance(0.5);
      const sign = rng.chance(0.5) ? 1 : -1;
      interactives.push({
        id: nextIdFn(),
        kind: 'conveyor',
        x: pt.x,
        y: pt.y,
        w: 52,
        h: 52,
        dirX: horiz ? sign : 0,
        dirY: horiz ? 0 : sign,
      });
    }
    if (rng.chance(0.45)) {
      const sCell = pickOpenCell(2, 12, 1, 7);
      if (sCell) {
        const pt = tileCenter(sCell.c, sCell.r);
        interactives.push({
          id: nextIdFn(),
          kind: 'shield_pad',
          x: pt.x,
          y: pt.y,
          w: 42,
          h: 42,
          activated: false,
        });
      }
    }
  } else if (f === 3) {
    // Loc 3 (Red Zone / Foundry): Flame Vents + Laser Beam + Boost Pad
    const ventCount = rng.int(1, 2);
    for (let i = 0; i < ventCount; i++) {
      const cell = pickOpenCell(2, 12, 1, 7);
      if (!cell) continue;
      const pt = tileCenter(cell.c, cell.r);
      traps.push({
        id: nextIdFn(),
        kind: 'flame_vent',
        x: pt.x,
        y: pt.y,
        radius: 34,
        phase: i * 1.7,
        period: 3.8,
        activeWindow: 1.5,
        disabled: false,
        extinguishTimer: 0,
      });
    }
    // Horizontal or vertical laser gate
    const lCell = pickOpenCell(3, 11, 2, 6);
    if (lCell) {
      const p1 = tileCenter(Math.max(1, lCell.c - 2), lCell.r);
      const p2 = tileCenter(Math.min(GRID_COLS - 2, lCell.c + 2), lCell.r);
      traps.push({
        id: nextIdFn(),
        kind: 'laser_beam',
        x: p1.x,
        y: p1.y,
        x2: p2.x,
        y2: p2.y,
        radius: 10,
        phase: rng.next() * 3,
        period: 4.0,
        activeWindow: 1.35,
        disabled: false,
      });
    }
    if (rng.chance(0.6)) {
      const bCell = pickOpenCell(2, 12, 1, 7);
      if (bCell) {
        const pt = tileCenter(bCell.c, bCell.r);
        interactives.push({
          id: nextIdFn(),
          kind: 'boost_pad',
          x: pt.x,
          y: pt.y,
          w: 44,
          h: 44,
          cooldown: 0,
        });
      }
    }
  } else if (f === 4) {
    // Loc 4 (Enemy Territory / Citadel): Tesla Pylon + Laser Beam + Linked Teleporter Pair
    const tCell = pickOpenCell(3, 11, 2, 6);
    if (tCell) {
      const pt = tileCenter(tCell.c, tCell.r);
      traps.push({
        id: nextIdFn(),
        kind: 'tesla_pylon',
        x: pt.x,
        y: pt.y,
        radius: 42,
        phase: rng.next() * 2.5,
        period: 3.6,
        activeWindow: 1.1,
        disabled: false,
      });
    }
    const lCell = pickOpenCell(3, 11, 2, 6);
    if (lCell) {
      const p1 = tileCenter(lCell.c, Math.max(1, lCell.r - 2));
      const p2 = tileCenter(lCell.c, Math.min(GRID_ROWS - 2, lCell.r + 2));
      traps.push({
        id: nextIdFn(),
        kind: 'laser_beam',
        x: p1.x,
        y: p1.y,
        x2: p2.x,
        y2: p2.y,
        radius: 10,
        phase: rng.next() * 2,
        period: 3.8,
        activeWindow: 1.3,
        disabled: false,
      });
    }
    // Linked teleporter pair (left flank <-> right flank)
    const tpA = pickOpenCell(1, 4, 1, 7);
    const tpB = pickOpenCell(10, 13, 1, 7);
    if (tpA && tpB) {
      const pA = tileCenter(tpA.c, tpA.r);
      const pB = tileCenter(tpB.c, tpB.r);
      const pairId = nextIdFn();
      interactives.push(
        { id: nextIdFn(), kind: 'teleporter', x: pA.x, y: pA.y, w: 42, h: 42, pairId, cooldown: 0 },
        { id: nextIdFn(), kind: 'teleporter', x: pB.x, y: pB.y, w: 42, h: 42, pairId, cooldown: 0 }
      );
    }
  } else {
    // Loc 5 (Abyss): Hybrid Traps + Teleporter Pair + Boost Pad
    const pCell = pickOpenCell(3, 11, 2, 6);
    if (pCell) {
      const pt = tileCenter(pCell.c, pCell.r);
      traps.push({
        id: nextIdFn(),
        kind: rng.chance(0.5) ? 'tesla_pylon' : 'flame_vent',
        x: pt.x,
        y: pt.y,
        radius: 38,
        phase: rng.next() * 2,
        period: 3.4,
        activeWindow: 1.3,
        disabled: false,
      });
    }
    const sRow = rng.pick([2, 6]);
    if (isOpen(4, sRow) && isOpen(10, sRow)) {
      const p1 = tileCenter(4, sRow);
      const p2 = tileCenter(10, sRow);
      traps.push({
        id: nextIdFn(),
        kind: 'saw_rail',
        x: p1.x,
        y: p1.y,
        x2: p2.x,
        y2: p2.y,
        radius: 20,
        phase: rng.next() * 3,
        period: 4.0,
        activeWindow: 4.0,
        disabled: false,
      });
    }
    const tpA = pickOpenCell(1, 5, 1, 7);
    const tpB = pickOpenCell(9, 13, 1, 7);
    if (tpA && tpB) {
      const pA = tileCenter(tpA.c, tpA.r);
      const pB = tileCenter(tpB.c, tpB.r);
      const pairId = nextIdFn();
      interactives.push(
        { id: nextIdFn(), kind: 'teleporter', x: pA.x, y: pA.y, w: 42, h: 42, pairId, cooldown: 0 },
        { id: nextIdFn(), kind: 'teleporter', x: pB.x, y: pB.y, w: 42, h: 42, pairId, cooldown: 0 }
      );
    }
  }

  // Whenever a room has traps, 75% chance to spawn a tactical Floor Button that shuts them down (or drops a reward)!
  if (traps.length > 0 && rng.chance(0.75)) {
    const btnCell = pickOpenCell(2, 12, 1, 7);
    if (btnCell) {
      const pt = tileCenter(btnCell.c, btnCell.r);
      interactives.push({
        id: nextIdFn(),
        kind: 'floor_button',
        x: pt.x,
        y: pt.y,
        w: 36,
        h: 36,
        activated: false,
      });
    }
  }

  return { traps, interactives };
}
