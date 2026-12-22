import { WallRect } from './types';

/**
 * Teardown-стиль під-сітка вокселів для руйнівних стін.
 * Кожен блок 56x56 (або 48x48) ділиться на під-сітку 6x6 зі станами:
 *   0 = зруйнований, 1 = тріснутий, 2 = цілий, 3 = оголена арматура (кулі летять крізь, танк НЕ проїде).
 */
export const VOXEL_DIM = 6;

export type VoxelMaterial = 'brick' | 'concrete' | 'rebar';

export interface VoxelWallData {
  material: VoxelMaterial;
  /** length = VOXEL_DIM * VOXEL_DIM (row-major: r * VOXEL_DIM + c) */
  cells: Uint8Array;
  dirty: boolean;
}

export interface DebrisParticle {
  x: number;
  y: number;
  size: number;
  rot: number;
  color: string;
}

export function createVoxelWall(material: VoxelMaterial): VoxelWallData {
  const cells = new Uint8Array(VOXEL_DIM * VOXEL_DIM);
  cells.fill(2);
  return { material, cells, dirty: true };
}

export function isVoxelWallIntact(v: VoxelWallData): boolean {
  for (let i = 0; i < v.cells.length; i++) {
    if (v.cells[i] !== 2) return false;
  }
  return true;
}

export function hasAnySolidVoxel(v: VoxelWallData): boolean {
  for (let i = 0; i < v.cells.length; i++) {
    if (v.cells[i] > 0) return true;
  }
  return false;
}

/**
 * Повертає true, якщо у точці (wx, wy) є цілий або тріснутий воксель, що блокує кулю.
 * Оголена арматура (3) пропускає кулі!
 */
export function bulletHitsVoxel(
  v: VoxelWallData,
  tileX: number,
  tileY: number,
  tileW: number,
  tileH: number,
  wx: number,
  wy: number
): boolean {
  const lx = wx - tileX;
  const ly = wy - tileY;
  if (lx < 0 || ly < 0 || lx >= tileW || ly >= tileH) return false;
  const c = Math.min(VOXEL_DIM - 1, Math.floor((lx / tileW) * VOXEL_DIM));
  const r = Math.min(VOXEL_DIM - 1, Math.floor((ly / tileH) * VOXEL_DIM));
  const st = v.cells[r * VOXEL_DIM + c];
  return st === 1 || st === 2;
}

/**
 * Повертає true, якщо танк у цій клітинці блокується (арматура 3 також блокує танк).
 */
export function tankBlockedByVoxel(v: VoxelWallData): boolean {
  return hasAnySolidVoxel(v);
}

/**
 * Будує оптимізований список горизонтально злитих прямокутників колізії для куль (стани 1 і 2).
 * Зруйновані клітинки (0) та оголена арматура (3) НЕ додаються — крізь них можна стріляти!
 */
export function buildVoxelBulletRects(
  v: VoxelWallData,
  tileX: number,
  tileY: number,
  tileW: number,
  tileH: number
): WallRect[] {
  if (isVoxelWallIntact(v)) {
    return [{ x: tileX, y: tileY, w: tileW, h: tileH }];
  }
  const cellW = tileW / VOXEL_DIM;
  const cellH = tileH / VOXEL_DIM;
  const rects: WallRect[] = [];

  for (let r = 0; r < VOXEL_DIM; r++) {
    let runStart = -1;
    for (let c = 0; c <= VOXEL_DIM; c++) {
      const solid = c < VOXEL_DIM && (v.cells[r * VOXEL_DIM + c] === 1 || v.cells[r * VOXEL_DIM + c] === 2);
      if (solid && runStart === -1) {
        runStart = c;
      } else if (!solid && runStart !== -1) {
        rects.push({
          x: tileX + runStart * cellW,
          y: tileY + r * cellH,
          w: (c - runStart) * cellW,
          h: cellH,
        });
        runStart = -1;
      }
    }
  }
  return rects;
}

/**
 * Будує прямокутники колізії для танків (стани 1, 2 і оголена арматура 3).
 */
export function buildVoxelTankRects(
  v: VoxelWallData,
  tileX: number,
  tileY: number,
  tileW: number,
  tileH: number
): WallRect[] {
  if (isVoxelWallIntact(v)) {
    return [{ x: tileX, y: tileY, w: tileW, h: tileH }];
  }
  const cellW = tileW / VOXEL_DIM;
  const cellH = tileH / VOXEL_DIM;
  const rects: WallRect[] = [];

  for (let r = 0; r < VOXEL_DIM; r++) {
    let runStart = -1;
    for (let c = 0; c <= VOXEL_DIM; c++) {
      const solid = c < VOXEL_DIM && v.cells[r * VOXEL_DIM + c] > 0;
      if (solid && runStart === -1) {
        runStart = c;
      } else if (!solid && runStart !== -1) {
        rects.push({
          x: tileX + runStart * cellW,
          y: tileY + r * cellH,
          w: (c - runStart) * cellW,
          h: cellH,
        });
        runStart = -1;
      }
    }
  }
  return rects;
}

/**
 * Вирізає вирву/скол у воксельній стіні та повертає легке сміття (debris).
 * @param power 'bullet' (звичайна куля) | 'pierce' (бронебійна) | 'blast' (бомба/вибух) | 'concrete_blast' (Крот)
 */
export function carveVoxelHole(
  v: VoxelWallData,
  tileX: number,
  tileY: number,
  tileW: number,
  tileH: number,
  hitX: number,
  hitY: number,
  radius: number,
  power: 'bullet' | 'pierce' | 'blast' | 'concrete_blast'
): { carved: number; debris: DebrisParticle[] } {
  const cellW = tileW / VOXEL_DIM;
  const cellH = tileH / VOXEL_DIM;
  let carved = 0;
  const debris: DebrisParticle[] = [];

  const isRebarEdge = (r: number, c: number) =>
    v.material === 'rebar' && (r === 1 || r === VOXEL_DIM - 2 || c === 1 || c === VOXEL_DIM - 2);

  for (let r = 0; r < VOXEL_DIM; r++) {
    for (let c = 0; c < VOXEL_DIM; c++) {
      const idx = r * VOXEL_DIM + c;
      const cur = v.cells[idx];
      if (cur === 0 || cur === 3) continue;

      const vx = tileX + (c + 0.5) * cellW;
      const vy = tileY + (r + 0.5) * cellH;
      const dist = Math.hypot(vx - hitX, vy - hitY);

      if (dist <= radius) {
        if (v.material === 'brick') {
          // Цегла кришиться навіть від звичайних куль!
          const nextSt = power === 'bullet' && cur === 2 && dist > radius * 0.62 ? 1 : 0;
          if (nextSt !== cur) {
            v.cells[idx] = nextSt;
            carved++;
            v.dirty = true;
            if (nextSt === 0 || Math.random() < 0.55) {
              debris.push({
                x: vx + (Math.random() - 0.5) * 10,
                y: vy + (Math.random() - 0.5) * 10,
                size: 2.4 + Math.random() * 2.8,
                rot: Math.random() * Math.PI,
                color: Math.random() < 0.65 ? '#B45309' : '#DC2626',
              });
            }
          }
        } else if (v.material === 'concrete') {
          // Бетон/камінь: куля сколює і пробиває при повторних влучаннях, вибухи й бронебійні зносять одразу
          if (power === 'blast' || power === 'concrete_blast') {
            v.cells[idx] = 0;
            carved++;
            v.dirty = true;
            debris.push({
              x: vx + (Math.random() - 0.5) * 12,
              y: vy + (Math.random() - 0.5) * 12,
              size: 2.8 + Math.random() * 3.2,
              rot: Math.random() * Math.PI,
              color: Math.random() < 0.5 ? '#94A3B8' : '#64748B',
            });
          } else if (power === 'pierce') {
            v.cells[idx] = dist < radius * 0.65 || cur === 1 ? 0 : 1;
            carved++;
            v.dirty = true;
            debris.push({
              x: vx + (Math.random() - 0.5) * 8,
              y: vy + (Math.random() - 0.5) * 8,
              size: 2.2 + Math.random() * 2.4,
              rot: Math.random() * Math.PI,
              color: '#CBD5E1',
            });
          } else if (dist < radius * 0.72) {
            v.cells[idx] = cur === 2 ? 1 : 0;
            carved++;
            v.dirty = true;
            debris.push({
              x: vx + (Math.random() - 0.5) * 7,
              y: vy + (Math.random() - 0.5) * 7,
              size: 2 + Math.random() * 2,
              rot: Math.random() * Math.PI,
              color: '#94A3B8',
            });
          }
        } else if (v.material === 'rebar') {
          // Бетон навколо арматури осипається, оголюючи залізний каркас (3)!
          if (power === 'blast' || power === 'concrete_blast' || (power === 'pierce' && dist < radius * 0.68)) {
            v.cells[idx] = isRebarEdge(r, c) ? 3 : 0;
            carved++;
            v.dirty = true;
            debris.push({
              x: vx + (Math.random() - 0.5) * 9,
              y: vy + (Math.random() - 0.5) * 9,
              size: 2.4 + Math.random() * 2.4,
              rot: Math.random() * Math.PI,
              color: '#64748B',
            });
          } else if (cur === 2 && dist < radius * 0.55) {
            v.cells[idx] = 1;
            carved++;
            v.dirty = true;
          }
        }
      } else if (dist <= radius + cellW * 0.75 && cur === 2 && power !== 'bullet') {
        v.cells[idx] = 1;
        v.dirty = true;
      }
    }
  }

  return { carved, debris };
}

/**
 * Малює реалістичну тінь лише під уцілілими вокселями стіни.
 */
export function drawVoxelWallShadow(
  ctx: CanvasRenderingContext2D,
  v: VoxelWallData,
  x: number,
  y: number,
  w: number,
  h: number,
  offset = 5
): void {
  if (isVoxelWallIntact(v)) {
    ctx.fillRect(x + offset, y + offset, w, h);
    return;
  }
  const cellW = w / VOXEL_DIM;
  const cellH = h / VOXEL_DIM;
  for (let r = 0; r < VOXEL_DIM; r++) {
    for (let c = 0; c < VOXEL_DIM; c++) {
      const st = v.cells[r * VOXEL_DIM + c];
      if (st === 1 || st === 2) {
        ctx.fillRect(x + c * cellW + offset, y + r * cellH + offset, cellW + 0.4, cellH + 0.4);
      }
    }
  }
}

/**
 * Малює легкі уламки сміття (debris) на підлозі після руйнування стін.
 */
export function drawDebrisParticles(
  ctx: CanvasRenderingContext2D,
  debris: DebrisParticle[],
  isGrim: boolean
): void {
  if (debris.length === 0) return;
  ctx.save();
  for (let i = 0; i < debris.length; i++) {
    const d = debris[i];
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    // Tiny grounded shadow
    ctx.fillStyle = isGrim ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.2)';
    ctx.fillRect(-d.size * 0.6 + 1, -d.size * 0.45 + 1.2, d.size * 1.25, d.size * 0.9);
    // Rubble chip
    ctx.fillStyle = d.color;
    ctx.fillRect(-d.size * 0.6, -d.size * 0.45, d.size * 1.2, d.size * 0.85);
    // Crisp highlight sliver
    ctx.fillStyle = isGrim ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(-d.size * 0.6, -d.size * 0.45, d.size * 1.2, 1);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Рендерить воксельну стіну (цегла / бетон / арматура) прямо на Canvas.
 */
export function drawVoxelWall(
  ctx: CanvasRenderingContext2D,
  v: VoxelWallData,
  x: number,
  y: number,
  w: number,
  h: number,
  isGrim: boolean
): void {
  const cellW = w / VOXEL_DIM;
  const cellH = h / VOXEL_DIM;

  for (let r = 0; r < VOXEL_DIM; r++) {
    for (let c = 0; c < VOXEL_DIM; c++) {
      const st = v.cells[r * VOXEL_DIM + c];
      if (st === 0) continue;

      const cx = x + c * cellW;
      const cy = y + r * cellH;

      if (st === 3) {
        // Оголена арматура (перехресні залізні прути)
        ctx.fillStyle = isGrim ? '#334155' : '#475569';
        ctx.fillRect(cx + cellW * 0.35, cy, cellW * 0.3, cellH);
        ctx.fillRect(cx, cy + cellH * 0.35, cellW, cellH * 0.3);
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(cx + cellW * 0.42, cy, 1.5, cellH);
        continue;
      }

      if (v.material === 'brick') {
        const alt = (r + c) % 2 === 0;
        ctx.fillStyle =
          st === 1
            ? isGrim
              ? '#6B2A1E'
              : '#C2593E'
            : alt
              ? isGrim
                ? '#7C2D12'
                : '#B45309'
              : isGrim
                ? '#9A3412'
                : '#9F3A26';
      } else if (v.material === 'concrete') {
        const alt = (r + c) % 2 === 0;
        ctx.fillStyle =
          st === 1
            ? isGrim
              ? '#3B4252'
              : '#94A3B8'
            : alt
              ? isGrim
                ? '#4C566A'
                : '#64748B'
              : isGrim
                ? '#434C5E'
                : '#738296';
      } else {
        // rebar concrete outer shell
        ctx.fillStyle = st === 1 ? '#334155' : isGrim ? '#374151' : '#475569';
      }

      ctx.fillRect(cx, cy, cellW + 0.4, cellH + 0.4);

      // Subtle bevel & brick mortar
      if (v.material === 'brick') {
        ctx.strokeStyle = isGrim ? 'rgba(15, 23, 42, 0.55)' : 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(cx + 0.35, cy + 0.35, cellW - 0.7, cellH - 0.7);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(cx, cy, cellW, 1.4);
      }

      // Exposed jagged edge dark contour when adjacent cell is broken
      const topOpen = r === 0 || v.cells[(r - 1) * VOXEL_DIM + c] === 0;
      const botOpen = r === VOXEL_DIM - 1 || v.cells[(r + 1) * VOXEL_DIM + c] === 0;
      const leftOpen = c === 0 || v.cells[r * VOXEL_DIM + (c - 1)] === 0;
      const rightOpen = c === VOXEL_DIM - 1 || v.cells[r * VOXEL_DIM + (c + 1)] === 0;
      ctx.fillStyle = isGrim ? 'rgba(2, 6, 23, 0.72)' : 'rgba(15, 23, 42, 0.55)';
      if (topOpen) ctx.fillRect(cx, cy, cellW + 0.4, 1.3);
      if (botOpen) ctx.fillRect(cx, cy + cellH - 1.3, cellW + 0.4, 1.3);
      if (leftOpen) ctx.fillRect(cx, cy, 1.3, cellH + 0.4);
      if (rightOpen) ctx.fillRect(cx + cellW - 1.3, cy, 1.3, cellH + 0.4);

      if (st === 1) {
        // Crack lines
        ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx + 1, cy + 1);
        ctx.lineTo(cx + cellW * 0.55, cy + cellH * 0.45);
        ctx.lineTo(cx + cellW - 1, cy + cellH - 1);
        ctx.stroke();
      }
    }
  }
}
