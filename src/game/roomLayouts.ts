import { SeededRng } from './rng';
import { WallRect } from './types';
import { createVoxelWall, VoxelWallData } from './voxelWalls';

export type RoomTileKind =
  | 'ravine'     // овраг: blocks ground tanks, passable by flying tanks, bullets pass over
  | 'stone'      // кам'яна/цегляна стіна: Teardown voxel destruction
  | 'iron'       // залізна/армована стіна: concrete chips away exposing rebar
  | 'pillar'     // колона: tall column blocking EVEN flying tanks & bullets
  | 'key_wall'   // стіна-ключ: vanishes when player spends 1 key
  | 'bomb_wall'; // стіна-бомба: explodes when bombed, drops bonus loot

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
  tiles: Array<{ c: number; r: number; kind: RoomTileKind }>;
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

function isDoorLane(c: number, r: number): boolean {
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
}

function mirrorH(list: Coord[]): Coord[] {
  const out: Coord[] = [...list];
  for (const t of list) {
    const mc = GRID_COLS - 1 - t.c;
    if (mc !== t.c) out.push({ c: mc, r: t.r, kind: t.kind });
  }
  return out;
}

function mirrorV(list: Coord[]): Coord[] {
  const out: Coord[] = [...list];
  for (const t of list) {
    const mr = GRID_ROWS - 1 - t.r;
    if (mr !== t.r) out.push({ c: t.c, r: mr, kind: t.kind });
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
 * Generates 40 curated, balanced layout blueprints per location (5 locations × 40 = 200 rooms!).
 * Each location favors its own terrain signature (Training stone/pillars, Yellow Zone ravines/bomb walls,
 * Red Zone iron bunkers & key vaults, Enemy Territory tight pillar gauntlets, Abyss hybrid arenas).
 */
function buildLayoutPoolForFloor(floorNum: number): RoomLayoutBlueprint[] {
  const f = Math.max(1, Math.min(5, floorNum));
  const layouts: RoomLayoutBlueprint[] = [];

  // Primary tile palettes per location
  const primaryWall: RoomTileKind = f === 1 ? 'stone' : f === 2 ? 'stone' : f === 3 ? 'iron' : f === 4 ? 'iron' : 'iron';
  const secondaryWall: RoomTileKind = f === 1 ? 'pillar' : f === 2 ? 'ravine' : f === 3 ? 'stone' : f === 4 ? 'pillar' : 'ravine';

  // 50 distinct architectural templates (including 10 dense high-wall labyrinths!)
  for (let idx = 0; idx < 50; idx++) {
    const tiles: Coord[] = [];
    const enemySpots: RoomLayoutBlueprint['enemySpots'] = [];
    const crateSpots: RoomLayoutBlueprint['crateSpots'] = [];
    const pickupSpots: RoomLayoutBlueprint['pickupSpots'] = [];

    const variant = idx >= 40 ? 20 + (idx - 40) : idx % 20;
    const alt = idx >= 20 && idx < 40;
    const wA: RoomTileKind = alt ? secondaryWall === 'ravine' ? 'stone' : secondaryWall : primaryWall;
    const wB: RoomTileKind = alt ? 'pillar' : secondaryWall;

    switch (variant) {
      case 0: // 4 Corner L-Bunkers + Secret Vault
        tiles.push(
          ...mirror4([
            { c: 2, r: 1, kind: wA },
            { c: 3, r: 1, kind: wA },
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
          { c: 6, r: 3, kind: 'iron' }, { c: 7, r: 3, kind: 'iron' }, { c: 8, r: 3, kind: 'iron' },
          { c: 6, r: 5, kind: 'iron' }, { c: 7, r: 5, kind: 'iron' }, { c: 8, r: 5, kind: 'iron' },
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
          tiles.push({ c: 3 + i, r: 1 + i, kind: i === 2 ? 'bomb_wall' : wA });
          tiles.push({ c: 11 - i, r: 7 - i, kind: i === 2 ? 'stone' : wA });
        }
        tiles.push({ c: 11, r: 2, kind: 'pillar' }, { c: 3, r: 6, kind: 'pillar' });
        enemySpots.push({ c: 9, r: 2, role: 'ranged' }, { c: 5, r: 6, role: 'ranged' }, { c: 7, r: 4, role: 'melee' }, { c: 12, r: 5, role: 'puddle' });
        crateSpots.push({ c: 2, r: 2, barrel: true }, { c: 12, r: 6, barrel: true });
        pickupSpots.push({ c: 7, r: 2 });
        break;

      case 5: // Cracked Quarry (Many Bombable Stone Walls)
        tiles.push(
          ...mirror4([
            { c: 3, r: 2, kind: 'stone' },
            { c: 4, r: 2, kind: 'stone' },
            { c: 3, r: 3, kind: 'bomb_wall' },
            { c: 5, r: 4, kind: 'stone' },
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
            { c: 1, r: 1, kind: 'iron' }, { c: 2, r: 1, kind: 'iron' },
            { c: 1, r: 2, kind: 'key_wall' }, { c: 2, r: 2, kind: 'iron' },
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
          { c: 7, r: 2, kind: wB }, { c: 7, r: 3, kind: wB },
          { c: 7, r: 5, kind: wB }, { c: 7, r: 6, kind: wB },
          { c: 4, r: 4, kind: 'stone' }, { c: 5, r: 4, kind: 'bomb_wall' },
          { c: 9, r: 4, kind: 'bomb_wall' }, { c: 10, r: 4, kind: 'stone' }
        );
        enemySpots.push({ c: 3, r: 2, role: 'melee' }, { c: 11, r: 2, role: 'puddle' }, { c: 3, r: 6, role: 'ranged' }, { c: 11, r: 6, role: 'special' });
        crateSpots.push({ c: 2, r: 4 }, { c: 12, r: 4, barrel: true });
        pickupSpots.push({ c: 7, r: 4 });
        break;

      case 9: // Zig-Zag Corridor
        for (let r = 1; r <= 5; r++) tiles.push({ c: 4, r, kind: r === 3 ? 'bomb_wall' : wA });
        for (let r = 3; r <= 7; r++) tiles.push({ c: 10, r, kind: r === 5 ? 'bomb_wall' : wA });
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
            tiles.push({ c, r, kind: (c + r) % 4 === 0 ? 'pillar' : 'stone' });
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
          { c: 7, r: 4, kind: 'iron' }
        );
        enemySpots.push({ c: 2, r: 1, role: 'ranged' }, { c: 12, r: 1, role: 'ranged' }, { c: 2, r: 7, role: 'melee' }, { c: 12, r: 7, role: 'special' });
        crateSpots.push({ c: 5, r: 4, barrel: true }, { c: 9, r: 4, barrel: true });
        pickupSpots.push({ c: 5, r: 2 }, { c: 9, r: 6 });
        break;

      case 14: // Double Iron Bunkers
        tiles.push(
          ...mirror4([
            { c: 4, r: 1, kind: 'iron' },
            { c: 4, r: 2, kind: 'stone' },
            { c: 5, r: 2, kind: 'iron' },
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
          { c: 6, r: 4, kind: 'stone' }, { c: 8, r: 4, kind: 'stone' }
        );
        enemySpots.push({ c: 3, r: 2, role: 'puddle' }, { c: 11, r: 2, role: 'ranged' }, { c: 3, r: 6, role: 'melee' }, { c: 11, r: 6, role: 'special' });
        pickupSpots.push({ c: 7, r: 4 });
        crateSpots.push({ c: 2, r: 4, barrel: true }, { c: 12, r: 4, barrel: true });
        break;

      case 17: // Narrow Artillery Alley
        for (let c = 2; c <= 12; c += 2) {
          tiles.push({ c, r: 3, kind: c === 6 || c === 8 ? 'stone' : 'iron' });
          tiles.push({ c, r: 5, kind: c === 6 || c === 8 ? 'bomb_wall' : 'iron' });
        }
        enemySpots.push({ c: 4, r: 4, role: 'melee' }, { c: 10, r: 4, role: 'puddle' }, { c: 3, r: 1, role: 'ranged' }, { c: 11, r: 7, role: 'ranged' });
        crateSpots.push({ c: 7, r: 2 }, { c: 7, r: 6, barrel: true });
        pickupSpots.push({ c: 7, r: 4 });
        break;

      case 18: // Ring of Stones & Ravine Corners
        tiles.push(
          ...mirror4([
            { c: 1, r: 1, kind: 'ravine' },
            { c: 5, r: 2, kind: 'stone' },
            { c: 4, r: 3, kind: 'stone' },
          ])
        );
        tiles.push({ c: 7, r: 4, kind: 'pillar' });
        enemySpots.push({ c: 3, r: 2, role: 'ranged' }, { c: 11, r: 2, role: 'ranged' }, { c: 3, r: 6, role: 'puddle' }, { c: 11, r: 6, role: 'melee' });
        crateSpots.push({ c: 6, r: 3, barrel: true }, { c: 8, r: 5, barrel: true });
        pickupSpots.push({ c: 12, r: 1 });
        break;

      case 20: // Giant Checkerboard Fortress (massive wall count!)
        for (let r = 1; r <= 7; r += 2) {
          for (let c = 2; c <= 12; c += 2) {
            if (r === 4 || (c === 7 && (r === 1 || r === 7))) continue;
            tiles.push({ c, r, kind: (r + c) % 4 === 0 ? 'iron' : 'stone' });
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

      case 22: // Trench Warfare (5 parallel wall lines!)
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

      case 26: // Crosshair Bunker (Giant iron cross + flanking walls)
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

      case 29: // Shattered Barrage (heavy mixed cover)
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

      default: // 19: Asymmetric Gauntlet
        tiles.push(
          { c: 2, r: 2, kind: 'iron' }, { c: 3, r: 2, kind: 'bomb_wall' },
          { c: 5, r: 5, kind: 'ravine' }, { c: 6, r: 5, kind: 'ravine' }, { c: 7, r: 5, kind: 'ravine' },
          { c: 9, r: 2, kind: 'pillar' }, { c: 10, r: 2, kind: 'pillar' },
          { c: 11, r: 5, kind: 'stone' }, { c: 12, r: 5, kind: 'key_wall' },
          { c: 12, r: 6, kind: 'iron' }
        );
        enemySpots.push({ c: 4, r: 3, role: 'melee' }, { c: 7, r: 2, role: 'special' }, { c: 10, r: 4, role: 'ranged' }, { c: 3, r: 6, role: 'puddle' });
        crateSpots.push({ c: 2, r: 5, barrel: true }, { c: 10, r: 6 });
        pickupSpots.push({ c: 13, r: 6 });
        break;
    }

    // Add deterministic per-variant floor decorations (no collision!)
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
  nextIdFn: () => number
): RoomTile[] {
  return bp.tiles.map((t) => ({
    id: nextIdFn(),
    kind: t.kind,
    col: t.c,
    row: t.r,
    x: GRID_ORIGIN_X + t.c * TILE_SIZE,
    y: GRID_ORIGIN_Y + t.r * TILE_SIZE,
    w: TILE_SIZE,
    h: TILE_SIZE,
    hp: t.kind === 'stone' ? 2 : t.kind === 'bomb_wall' ? 1 : 999,
    voxel:
      t.kind === 'stone'
        ? createVoxelWall((t.c + t.r + bp.id) % 2 === 0 ? 'brick' : 'concrete')
        : t.kind === 'iron'
          ? createVoxelWall('rebar')
          : undefined,
  }));
}
