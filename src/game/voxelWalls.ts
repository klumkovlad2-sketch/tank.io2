import { WallRect } from './types';

/**
 * Teardown-стиль під-сітка вокселів для руйнівних та інтерактивних стін.
 * Кожен блок ділиться на під-сітку 6×6 зі станами:
 *   0 = порожньо / зруйновано
 *   1 = тріснутий воксель
 *   2 = цілий воксель
 *   3 = оголена арматура (кулі летять крізь, танк НЕ проїде)
 */
export const VOXEL_DIM = 6;

export type VoxelMaterial =
  | 'brick'     // Цегла: швидко кришиться від будь-яких куль
  | 'concrete'  // Бетон: міцний, сколюється кулями, руйнується вибухами/бронебійними
  | 'rebar'     // Арматура: бетон осипається, лишаючи сталевий каркас (кулі пролітають, танки стоять)
  | 'glass'     // Бронескло: кришиться на гострі осколки (урон поруч), пропускає лазери
  | 'rubber'    // Рикошетний бампер: не ламається кулями, дає +1 рикошет і прискорення снаряда +35%
  | 'explosive' // Вибуховий блок (С4): при руйнуванні детонує з ланцюговою реакцією
  | 'cryo'      // Кріо-блок: при руйнуванні створює крижану хмару, заморожує ворогів і гасить вогонь
  | 'tesla'     // Тесла-блок: при влучанні бʼє ланцюговою блискавкою у найближчу ціль
  | 'sandbag'   // Мішки з піском: гасить рикошети (кулі вʼязнуть), легко пробивається
  | 'mirror';   // Призма-кристал: розщеплює кулю на 2 під кутом ±22°

export type VoxelShape =
  | 'full'     // Класичний блок
  | 'octa'     // Восьмикутний бастіон (зрізані кути)
  | 'slab_h'   // Горизонтальна барикада / брус
  | 'slab_v'   // Вертикальна стіна-ребро
  | 'diag_tl'  // Трикутний клин (прямий кут зверху-зліва)
  | 'diag_tr'  // Трикутний клин (прямий кут зверху-справа)
  | 'diag_bl'  // Трикутний клин (прямий кут знизу-зліва)
  | 'diag_br'  // Трикутний клин (прямий кут знизу-справа)
  | 'l_tl'     // Г-подібне укриття (верх-ліво)
  | 'l_tr'     // Г-подібне укриття (верх-право)
  | 'l_bl'     // Г-подібне укриття (низ-ліво)
  | 'l_br'     // Г-подібне укриття (низ-право)
  | 'cross'    // Хрестоподібний дот
  | 'arch';    // Амбразура (бійниця в центрі — кулі летять крізь щілину!)

export type VoxelSpecialEvent =
  | 'explode'
  | 'cryo_burst'
  | 'tesla_zap'
  | 'glass_shatter'
  | 'rubber_bounce'
  | 'mirror_split'
  | 'sandbag_absorb';

export interface VoxelWallData {
  material: VoxelMaterial;
  shape: VoxelShape;
  /** length = VOXEL_DIM * VOXEL_DIM (row-major: r * VOXEL_DIM + c) */
  cells: Uint8Array;
  dirty: boolean;
  /** Cooldown (seconds) for repeatable effects like tesla zap or mirror split */
  effectCooldown?: number;
  /** True once one-shot shatter/explosion payload fired */
  payloadTriggered?: boolean;
}

export interface DebrisParticle {
  x: number;
  y: number;
  size: number;
  rot: number;
  color: string;
}

export function buildShapeMask(shape: VoxelShape): Uint8Array {
  const cells = new Uint8Array(VOXEL_DIM * VOXEL_DIM);
  for (let r = 0; r < VOXEL_DIM; r++) {
    for (let c = 0; c < VOXEL_DIM; c++) {
      let val = 2;
      switch (shape) {
        case 'full':
          val = 2;
          break;
        case 'octa': {
          const isCorner =
            (r === 0 || r === VOXEL_DIM - 1) && (c === 0 || c === VOXEL_DIM - 1);
          val = isCorner ? 0 : 2;
          break;
        }
        case 'slab_h':
          val = r >= 1 && r <= VOXEL_DIM - 2 ? 2 : 0;
          break;
        case 'slab_v':
          val = c >= 1 && c <= VOXEL_DIM - 2 ? 2 : 0;
          break;
        case 'diag_tl':
          val = r + c <= VOXEL_DIM - 1 ? 2 : 0;
          break;
        case 'diag_tr':
          val = r + (VOXEL_DIM - 1 - c) <= VOXEL_DIM - 1 ? 2 : 0;
          break;
        case 'diag_bl':
          val = (VOXEL_DIM - 1 - r) + c <= VOXEL_DIM - 1 ? 2 : 0;
          break;
        case 'diag_br':
          val = (VOXEL_DIM - 1 - r) + (VOXEL_DIM - 1 - c) <= VOXEL_DIM - 1 ? 2 : 0;
          break;
        case 'l_tl':
          val = r < 2 || c < 2 ? 2 : 0;
          break;
        case 'l_tr':
          val = r < 2 || c >= VOXEL_DIM - 2 ? 2 : 0;
          break;
        case 'l_bl':
          val = r >= VOXEL_DIM - 2 || c < 2 ? 2 : 0;
          break;
        case 'l_br':
          val = r >= VOXEL_DIM - 2 || c >= VOXEL_DIM - 2 ? 2 : 0;
          break;
        case 'cross':
          val = (r >= 2 && r <= 3) || (c >= 2 && c <= 3) ? 2 : 0;
          break;
        case 'arch': {
          // Outer fortified frame with a central firing slit (state 3 = bullets pass, tanks blocked!)
          const inCenter = r >= 2 && r <= 3 && c >= 2 && c <= 3;
          val = inCenter ? 3 : 2;
          break;
        }
      }
      cells[r * VOXEL_DIM + c] = val;
    }
  }
  return cells;
}

export function createVoxelWall(
  material: VoxelMaterial,
  shape: VoxelShape = 'full'
): VoxelWallData {
  const cells = buildShapeMask(shape);
  return {
    material,
    shape,
    cells,
    dirty: true,
    effectCooldown: 0,
    payloadTriggered: false,
  };
}

export function isVoxelWallIntact(v: VoxelWallData): boolean {
  if (v.shape !== 'full') return false;
  for (let i = 0; i < v.cells.length; i++) {
    if (v.cells[i] !== 2) return false;
  }
  return true;
}

export function countSolidVoxels(v: VoxelWallData): number {
  let n = 0;
  for (let i = 0; i < v.cells.length; i++) {
    if (v.cells[i] === 1 || v.cells[i] === 2) n++;
  }
  return n;
}

export function hasAnySolidVoxel(v: VoxelWallData): boolean {
  for (let i = 0; i < v.cells.length; i++) {
    if (v.cells[i] > 0) return true;
  }
  return false;
}

/**
 * Повертає true, якщо у точці (wx, wy) є цілий або тріснутий воксель, що блокує кулю.
 * Оголена арматура / амбразура (3) пропускає кулі!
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
 * Зруйновані клітинки (0) та оголена арматура/бійниця (3) НЕ додаються — крізь них можна стріляти!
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
      const solid =
        c < VOXEL_DIM &&
        (v.cells[r * VOXEL_DIM + c] === 1 || v.cells[r * VOXEL_DIM + c] === 2);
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

export function getMaterialDebrisColor(mat: VoxelMaterial): string {
  switch (mat) {
    case 'brick':
      return Math.random() < 0.65 ? '#B45309' : '#DC2626';
    case 'concrete':
      return Math.random() < 0.5 ? '#94A3B8' : '#64748B';
    case 'rebar':
      return '#64748B';
    case 'glass':
      return Math.random() < 0.6 ? '#BAE6FD' : '#38BDF8';
    case 'rubber':
      return '#FACC15';
    case 'explosive':
      return Math.random() < 0.5 ? '#EF4444' : '#F97316';
    case 'cryo':
      return Math.random() < 0.55 ? '#67E8F9' : '#E0F2FE';
    case 'tesla':
      return Math.random() < 0.5 ? '#A855F7' : '#38BDF8';
    case 'sandbag':
      return Math.random() < 0.6 ? '#D6B882' : '#A88B59';
    case 'mirror':
      return Math.random() < 0.5 ? '#F0ABFC' : '#67E8F9';
  }
}

/**
 * Вирізає вирву/скол у воксельній стіні, повертає сміття (debris) та спец-подію матеріалу!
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
): { carved: number; debris: DebrisParticle[]; specialEvent?: VoxelSpecialEvent } {
  const cellW = tileW / VOXEL_DIM;
  const cellH = tileH / VOXEL_DIM;
  let carved = 0;
  const debris: DebrisParticle[] = [];
  let specialEvent: VoxelSpecialEvent | undefined;

  // Rubber bumper blocks ordinary bullets cleanly and bounces them faster!
  if (v.material === 'rubber' && power !== 'blast' && power !== 'concrete_blast') {
    return { carved: 0, debris: [], specialEvent: 'rubber_bounce' };
  }

  // Mirror crystal splits bullets and only cracks slowly
  if (v.material === 'mirror' && power === 'bullet') {
    specialEvent = 'mirror_split';
  }

  // Tesla block emits a lightning zap on bullet hit (cooldown-gated by engine)
  if (v.material === 'tesla' && (v.effectCooldown ?? 0) <= 0) {
    specialEvent = 'tesla_zap';
    v.effectCooldown = 0.85;
  }

  // Sandbag absorbs bullet ricochet
  if (v.material === 'sandbag' && power === 'bullet') {
    specialEvent = 'sandbag_absorb';
  }

  const isRebarEdge = (r: number, c: number) =>
    v.material === 'rebar' &&
    (r === 1 || r === VOXEL_DIM - 2 || c === 1 || c === VOXEL_DIM - 2);

  const beforeSolid = countSolidVoxels(v);

  for (let r = 0; r < VOXEL_DIM; r++) {
    for (let c = 0; c < VOXEL_DIM; c++) {
      const idx = r * VOXEL_DIM + c;
      const cur = v.cells[idx];
      if (cur === 0 || cur === 3) continue;

      const vx = tileX + (c + 0.5) * cellW;
      const vy = tileY + (r + 0.5) * cellH;
      const dist = Math.hypot(vx - hitX, vy - hitY);

      if (dist <= radius) {
        if (v.material === 'brick' || v.material === 'sandbag') {
          const nextSt = power === 'bullet' && cur === 2 && dist > radius * 0.62 ? 1 : 0;
          if (nextSt !== cur) {
            v.cells[idx] = nextSt;
            carved++;
            v.dirty = true;
            if (nextSt === 0 || Math.random() < 0.55) {
              debris.push({
                x: vx + (Math.random() - 0.5) * 10,
                y: vy + (Math.random() - 0.5) * 10,
                size: 2.2 + Math.random() * 2.6,
                rot: Math.random() * Math.PI,
                color: getMaterialDebrisColor(v.material),
              });
            }
          }
        } else if (v.material === 'glass') {
          // Glass shatters rapidly across a larger shatter radius!
          v.cells[idx] = 0;
          carved++;
          v.dirty = true;
          if (Math.random() < 0.7) {
            debris.push({
              x: vx + (Math.random() - 0.5) * 14,
              y: vy + (Math.random() - 0.5) * 14,
              size: 2 + Math.random() * 2.5,
              rot: Math.random() * Math.PI,
              color: getMaterialDebrisColor('glass'),
            });
          }
        } else if (v.material === 'explosive' || v.material === 'cryo') {
          // Chips quickly; once ~30% broken or blasted, entire block triggers payload!
          v.cells[idx] = power === 'blast' || power === 'concrete_blast' || cur === 1 || dist < radius * 0.7 ? 0 : 1;
          carved++;
          v.dirty = true;
          if (Math.random() < 0.65) {
            debris.push({
              x: vx + (Math.random() - 0.5) * 11,
              y: vy + (Math.random() - 0.5) * 11,
              size: 2.4 + Math.random() * 2.8,
              rot: Math.random() * Math.PI,
              color: getMaterialDebrisColor(v.material),
            });
          }
        } else if (v.material === 'concrete' || v.material === 'tesla' || v.material === 'mirror') {
          if (power === 'blast' || power === 'concrete_blast') {
            v.cells[idx] = 0;
            carved++;
            v.dirty = true;
            debris.push({
              x: vx + (Math.random() - 0.5) * 12,
              y: vy + (Math.random() - 0.5) * 12,
              size: 2.6 + Math.random() * 3,
              rot: Math.random() * Math.PI,
              color: getMaterialDebrisColor(v.material),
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
              color: getMaterialDebrisColor(v.material),
            });
          } else if (dist < radius * 0.68) {
            v.cells[idx] = cur === 2 ? 1 : 0;
            carved++;
            v.dirty = true;
            debris.push({
              x: vx + (Math.random() - 0.5) * 7,
              y: vy + (Math.random() - 0.5) * 7,
              size: 2 + Math.random() * 2,
              rot: Math.random() * Math.PI,
              color: getMaterialDebrisColor(v.material),
            });
          }
        } else if (v.material === 'rubber') {
          // Only explosions destroy rubber bumpers
          if (power === 'blast' || power === 'concrete_blast') {
            v.cells[idx] = 0;
            carved++;
            v.dirty = true;
            debris.push({
              x: vx + (Math.random() - 0.5) * 10,
              y: vy + (Math.random() - 0.5) * 10,
              size: 2.6 + Math.random() * 2.5,
              rot: Math.random() * Math.PI,
              color: '#FACC15',
            });
          }
        } else if (v.material === 'rebar') {
          if (
            power === 'blast' ||
            power === 'concrete_blast' ||
            (power === 'pierce' && dist < radius * 0.68)
          ) {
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

  const afterSolid = countSolidVoxels(v);

  // Trigger dramatic chain-reaction / shatter payloads on destructive materials!
  if (!v.payloadTriggered && carved > 0) {
    if (v.material === 'explosive' && (power === 'blast' || power === 'concrete_blast' || afterSolid <= Math.max(4, beforeSolid * 0.68))) {
      v.payloadTriggered = true;
      v.cells.fill(0);
      v.dirty = true;
      specialEvent = 'explode';
    } else if (v.material === 'cryo' && (power === 'blast' || afterSolid <= Math.max(4, beforeSolid * 0.65))) {
      v.payloadTriggered = true;
      v.cells.fill(0);
      v.dirty = true;
      specialEvent = 'cryo_burst';
    } else if (v.material === 'glass' && afterSolid <= Math.max(3, beforeSolid * 0.5)) {
      v.payloadTriggered = true;
      v.cells.fill(0);
      v.dirty = true;
      specialEvent = 'glass_shatter';
    }
  }

  return { carved, debris, specialEvent };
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
    ctx.fillStyle = isGrim ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.2)';
    ctx.fillRect(-d.size * 0.6 + 1, -d.size * 0.45 + 1.2, d.size * 1.25, d.size * 0.9);
    ctx.fillStyle = d.color;
    ctx.fillRect(-d.size * 0.6, -d.size * 0.45, d.size * 1.2, d.size * 0.85);
    ctx.fillStyle = isGrim ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(-d.size * 0.6, -d.size * 0.45, d.size * 1.2, 1);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Рендерить воксельну стіну (всі 10 матеріалів + некубічні форми) прямо на Canvas.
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
  const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;

  for (let r = 0; r < VOXEL_DIM; r++) {
    for (let c = 0; c < VOXEL_DIM; c++) {
      const st = v.cells[r * VOXEL_DIM + c];
      if (st === 0) continue;

      const cx = x + c * cellW;
      const cy = y + r * cellH;

      if (st === 3) {
        // Оголена арматура або бійниця амбразури (кулі летять крізь!)
        ctx.fillStyle = isGrim ? '#334155' : '#475569';
        ctx.fillRect(cx + cellW * 0.35, cy, cellW * 0.3, cellH);
        ctx.fillRect(cx, cy + cellH * 0.35, cellW, cellH * 0.3);
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(cx + cellW * 0.42, cy, 1.5, cellH);
        continue;
      }

      const alt = (r + c) % 2 === 0;
      switch (v.material) {
        case 'brick':
          ctx.fillStyle =
            st === 1
              ? isGrim ? '#6B2A1E' : '#C2593E'
              : alt
                ? isGrim ? '#7C2D12' : '#B45309'
                : isGrim ? '#9A3412' : '#9F3A26';
          break;
        case 'concrete':
          ctx.fillStyle =
            st === 1
              ? isGrim ? '#3B4252' : '#94A3B8'
              : alt
                ? isGrim ? '#4C566A' : '#64748B'
                : isGrim ? '#434C5E' : '#738296';
          break;
        case 'rebar':
          ctx.fillStyle = st === 1 ? '#334155' : isGrim ? '#374151' : '#475569';
          break;
        case 'glass':
          ctx.fillStyle =
            st === 1
              ? 'rgba(186, 230, 253, 0.72)'
              : alt
                ? 'rgba(56, 189, 248, 0.68)'
                : 'rgba(125, 211, 252, 0.74)';
          break;
        case 'rubber':
          // High-contrast bouncy amber/dark hazard stripes
          ctx.fillStyle = (r + c) % 2 === 0 ? '#EAB308' : '#1E293B';
          break;
        case 'explosive':
          ctx.fillStyle =
            st === 1
              ? '#DC2626'
              : (r + c) % 2 === 0
                ? '#991B1B'
                : '#B91C1C';
          break;
        case 'cryo':
          ctx.fillStyle =
            st === 1
              ? '#E0F2FE'
              : alt
                ? '#06B6D4'
                : '#22D3EE';
          break;
        case 'tesla':
          ctx.fillStyle =
            st === 1
              ? '#581C87'
              : alt
                ? '#4C1D95'
                : '#3B0764';
          break;
        case 'sandbag':
          ctx.fillStyle =
            st === 1
              ? '#92754A'
              : alt
                ? '#C2A36B'
                : '#AE8E57';
          break;
        case 'mirror':
          ctx.fillStyle =
            st === 1
              ? '#F5D0FE'
              : alt
                ? '#C084FC'
                : '#38BDF8';
          break;
      }

      ctx.fillRect(cx, cy, cellW + 0.4, cellH + 0.4);

      // Material-specific surface detail
      if (v.material === 'brick') {
        ctx.strokeStyle = isGrim ? 'rgba(15, 23, 42, 0.55)' : 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(cx + 0.35, cy + 0.35, cellW - 0.7, cellH - 0.7);
      } else if (v.material === 'sandbag') {
        ctx.strokeStyle = 'rgba(69, 45, 16, 0.45)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.roundRect(cx + 0.6, cy + 0.8, cellW - 1.2, cellH - 1.6, 2.5);
        ctx.stroke();
      } else if (v.material === 'glass' || v.material === 'cryo' || v.material === 'mirror') {
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(cx + 0.8, cy + 0.8, cellW * 0.45, 1.5);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(cx, cy, cellW, 1.4);
      }

      // Exposed jagged edge dark contour when adjacent cell is empty
      const topOpen = r === 0 || v.cells[(r - 1) * VOXEL_DIM + c] === 0;
      const botOpen = r === VOXEL_DIM - 1 || v.cells[(r + 1) * VOXEL_DIM + c] === 0;
      const leftOpen = c === 0 || v.cells[r * VOXEL_DIM + (c - 1)] === 0;
      const rightOpen = c === VOXEL_DIM - 1 || v.cells[r * VOXEL_DIM + (c + 1)] === 0;
      ctx.fillStyle =
        v.material === 'glass'
          ? 'rgba(224, 242, 254, 0.85)'
          : v.material === 'cryo'
            ? 'rgba(165, 243, 252, 0.85)'
            : v.material === 'tesla'
              ? 'rgba(192, 132, 252, 0.85)'
              : v.material === 'mirror'
                ? 'rgba(240, 171, 252, 0.9)'
                : isGrim
                  ? 'rgba(2, 6, 23, 0.76)'
                  : 'rgba(15, 23, 42, 0.58)';
      if (topOpen) ctx.fillRect(cx, cy, cellW + 0.4, 1.4);
      if (botOpen) ctx.fillRect(cx, cy + cellH - 1.4, cellW + 0.4, 1.4);
      if (leftOpen) ctx.fillRect(cx, cy, 1.4, cellH + 0.4);
      if (rightOpen) ctx.fillRect(cx + cellW - 1.4, cy, 1.4, cellH + 0.4);

      if (st === 1) {
        ctx.strokeStyle = v.material === 'glass' || v.material === 'cryo' ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.68)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx + 1, cy + 1);
        ctx.lineTo(cx + cellW * 0.55, cy + cellH * 0.45);
        ctx.lineTo(cx + cellW - 1, cy + cellH - 1);
        ctx.stroke();
      }
    }
  }

  // Center functional emblem for interactive special blocks (so players read their power at a glance!)
  const midX = x + w * 0.5;
  const midY = y + h * 0.5;
  if (v.cells[2 * VOXEL_DIM + 2] > 0 || v.cells[3 * VOXEL_DIM + 3] > 0) {
    if (v.material === 'explosive') {
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 7.5);
      ctx.fillStyle = '#18181B';
      ctx.fillRect(midX - 9, midY - 6, 18, 12);
      ctx.fillStyle = pulse > 0.5 ? '#FEF08A' : '#EF4444';
      ctx.beginPath();
      ctx.arc(midX, midY, 3.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (v.material === 'tesla') {
      const pulse = 0.55 + 0.45 * Math.sin(nowSec * 9);
      ctx.strokeStyle = `rgba(103, 232, 249, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(midX + 2, midY - 9);
      ctx.lineTo(midX - 4, midY);
      ctx.lineTo(midX + 1, midY);
      ctx.lineTo(midX - 3, midY + 9);
      ctx.stroke();
    } else if (v.material === 'cryo') {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.6;
      for (let a = 0; a < 3; a++) {
        const ang = (a * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(midX - Math.cos(ang) * 7, midY - Math.sin(ang) * 7);
        ctx.lineTo(midX + Math.cos(ang) * 7, midY + Math.sin(ang) * 7);
        ctx.stroke();
      }
    } else if (v.material === 'rubber') {
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(midX, midY, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (v.material === 'mirror') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(midX, midY - 8);
      ctx.lineTo(midX + 7, midY);
      ctx.lineTo(midX, midY + 8);
      ctx.lineTo(midX - 7, midY);
      ctx.closePath();
      ctx.stroke();
    }
  }
}
