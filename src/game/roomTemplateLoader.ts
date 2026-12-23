import rawTemplates from './roomTemplates.json';
import { SeededRng } from './rng';
import {
  GRID_ORIGIN_X,
  GRID_ORIGIN_Y,
  pickBiomeMaterialAndShape,
  RoomTile,
  TILE_SIZE,
} from './roomLayouts';
import { createVoxelWall, VoxelMaterial } from './voxelWalls';

export type RoomShape = '1x1' | '1x2' | '2x1' | 'narrow' | 'L-shape';

export interface AsciiRoomTemplate {
  id: string;
  zone: number;
  type: 'combat' | 'treasure' | 'shop' | 'secret' | 'boss';
  shape: RoomShape;
  difficulty: number; // 1..10
  weight: number;     // spawn probability weight
  grid: string[];
}

export const ASCII_ROOM_TEMPLATES = rawTemplates as AsciiRoomTemplate[];

export interface ParsedTemplateResult {
  name: string;
  shape: RoomShape;
  difficulty: number;
  weight: number;
  tiles: RoomTile[];
  enemySpots: Array<{ x: number; y: number }>;
  crateSpots: Array<{ x: number; y: number; barrel: boolean }>;
}

/**
 * Picks an ASCII room template for the zone matching the floor's difficulty range
 * using weighted random sampling (`weight`).
 */
export function pickWeightedAsciiTemplate(
  zone: number,
  minDifficulty: number,
  maxDifficulty: number,
  rng: SeededRng
): AsciiRoomTemplate | null {
  const zonePool = ASCII_ROOM_TEMPLATES.filter((t) => t.zone === zone && t.type === 'combat');
  if (zonePool.length === 0) return null;

  const matching = zonePool.filter(
    (t) => t.difficulty >= minDifficulty && t.difficulty <= maxDifficulty
  );
  const candidates = matching.length > 0 ? matching : zonePool;

  let totalWeight = 0;
  for (const tpl of candidates) {
    totalWeight += Math.max(0.05, tpl.weight || 1);
  }
  let roll = rng.next() * totalWeight;
  for (const tpl of candidates) {
    roll -= Math.max(0.05, tpl.weight || 1);
    if (roll <= 0) return tpl;
  }
  return candidates[candidates.length - 1];
}

/**
 * Перетворює ASCII-шаблон із roomTemplates.json у живі тайли (з Teardown-вокселями, формами та новими матеріалами),
 * точки спавну ворогів та ящики/бочки.
 */
export function parseAsciiTemplate(
  tpl: AsciiRoomTemplate,
  nextIdFn: () => number
): ParsedTemplateResult {
  const tiles: RoomTile[] = [];
  const enemySpots: Array<{ x: number; y: number }> = [];
  const crateSpots: Array<{ x: number; y: number; barrel: boolean }> = [];
  const tplSeed = tpl.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  for (let r = 0; r < tpl.grid.length && r < 9; r++) {
    const rowStr = tpl.grid[r];
    for (let c = 0; c < rowStr.length && c < 15; c++) {
      const ch = rowStr[c];
      const x = GRID_ORIGIN_X + c * TILE_SIZE;
      const y = GRID_ORIGIN_Y + r * TILE_SIZE;
      const cx = x + TILE_SIZE / 2;
      const cy = y + TILE_SIZE / 2;

      if (ch === 'B' || ch === 'S' || ch === '#') {
        const tileKind = ch === '#' ? 'iron' : 'stone';
        const baseMaterial: VoxelMaterial = ch === 'B' ? 'brick' : ch === 'S' ? 'concrete' : 'rebar';
        const biomePick = pickBiomeMaterialAndShape(tpl.zone, tileKind, c, r, tplSeed);
        // Keep ~45% base material for structural identity, ~55% biome functional material + non-cube shape!
        const material: VoxelMaterial = (c * 13 + r * 7 + tplSeed) % 10 < 5 ? biomePick.material : baseMaterial;
        tiles.push({
          id: nextIdFn(),
          kind: tileKind,
          col: c,
          row: r,
          x,
          y,
          w: TILE_SIZE,
          h: TILE_SIZE,
          hp: ch === 'B' ? 2 : ch === 'S' ? 4 : 999,
          voxel: createVoxelWall(material, biomePick.shape),
        });
      } else if (ch === 'P') {
        tiles.push({
          id: nextIdFn(),
          kind: 'pillar',
          col: c,
          row: r,
          x,
          y,
          w: TILE_SIZE,
          h: TILE_SIZE,
          hp: 999,
        });
      } else if (ch === 'R') {
        tiles.push({
          id: nextIdFn(),
          kind: 'ravine',
          col: c,
          row: r,
          x,
          y,
          w: TILE_SIZE,
          h: TILE_SIZE,
          hp: 999,
        });
      } else if (ch === 'E') {
        enemySpots.push({ x: cx, y: cy });
      } else if (ch === 'C') {
        crateSpots.push({ x: cx, y: cy, barrel: (r + c) % 2 === 0 });
      }
    }
  }

  return {
    name: `${tpl.id.toUpperCase()} (${tpl.shape} · D${tpl.difficulty})`,
    shape: tpl.shape,
    difficulty: tpl.difficulty,
    weight: tpl.weight,
    tiles,
    enemySpots,
    crateSpots,
  };
}
