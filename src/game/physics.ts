import { MazeGrid, WallRect } from './types';

/**
 * Push a circle out of an axis-aligned rectangle (wall).
 */
export function resolveCircleRect(
  cx: number,
  cy: number,
  radius: number,
  rect: WallRect
): { x: number; y: number; collided: boolean } {
  const nearestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const nearestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) {
    return { x: cx, y: cy, collided: false };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return {
      x: cx + (dx / dist) * push,
      y: cy + (dy / dist) * push,
      collided: true,
    };
  }

  // Center is inside rect — push out along shallowest axis
  const leftPen = cx - rect.x;
  const rightPen = rect.x + rect.w - cx;
  const topPen = cy - rect.y;
  const bottomPen = rect.y + rect.h - cy;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

  if (minPen === leftPen) return { x: rect.x - radius, y: cy, collided: true };
  if (minPen === rightPen) return { x: rect.x + rect.w + radius, y: cy, collided: true };
  if (minPen === topPen) return { x: cx, y: rect.y - radius, collided: true };
  return { x: cx, y: rect.y + rect.h + radius, collided: true };
}

export function resolveCircleWalls(
  cx: number,
  cy: number,
  radius: number,
  maze: MazeGrid,
  onlyHighWalls = false
): { x: number; y: number; collided: boolean } {
  let x = cx;
  let y = cy;
  let hit = false;

  // Two passes stabilize corner contacts
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < maze.walls.length; i++) {
      const wall = maze.walls[i];
      if (onlyHighWalls && !wall.highWall) continue;
      const r = resolveCircleRect(x, y, radius, wall);
      if (r.collided) {
        x = r.x;
        y = r.y;
        hit = true;
      }
    }
  }

  // Hard clamp inside outer bounds
  const minBound = maze.wallThickness / 2 + radius;
  const maxX = maze.width - maze.wallThickness / 2 - radius;
  const maxY = maze.height - maze.wallThickness / 2 - radius;
  if (x < minBound) { x = minBound; hit = true; }
  if (x > maxX) { x = maxX; hit = true; }
  if (y < minBound) { y = minBound; hit = true; }
  if (y > maxY) { y = maxY; hit = true; }

  return { x, y, collided: hit };
}

export interface RayHit {
  t: number; // 0..1 along segment
  x: number;
  y: number;
  nx: number;
  ny: number;
}

/**
 * Slab method ray-segment vs expanded AABB (Minkowski sum for bullet radius).
 */
export function raycastWalls(
  x0: number,
  y0: number,
  dx: number,
  dy: number,
  walls: WallRect[],
  expand = 0
): RayHit | null {
  let bestT = Infinity;
  let bestNx = 0;
  let bestNy = 0;

  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const minX = w.x - expand;
    const maxX = w.x + w.w + expand;
    const minY = w.y - expand;
    const maxY = w.y + w.h + expand;

    let tmin = 0;
    let tmax = 1;
    let nx = 0;
    let ny = 0;

    if (Math.abs(dx) < 1e-8) {
      if (x0 < minX || x0 > maxX) continue;
    } else {
      const invD = 1 / dx;
      let t1 = (minX - x0) * invD;
      let t2 = (maxX - x0) * invD;
      let sign = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        sign = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        nx = sign;
        ny = 0;
      }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dy) < 1e-8) {
      if (y0 < minY || y0 > maxY) continue;
    } else {
      const invD = 1 / dy;
      let t1 = (minY - y0) * invD;
      let t2 = (maxY - y0) * invD;
      let sign = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        sign = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        nx = 0;
        ny = sign;
      }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin >= 0 && tmin <= 1 && tmin < bestT) {
      if (nx !== 0 || ny !== 0) {
        bestT = tmin;
        bestNx = nx;
        bestNy = ny;
      } else if (x0 >= minX && x0 <= maxX && y0 >= minY && y0 <= maxY) {
        // Ray starts already inside expanded wall AABB — push out along nearest face
        const dLeft = x0 - minX;
        const dRight = maxX - x0;
        const dTop = y0 - minY;
        const dBottom = maxY - y0;
        const minD = Math.min(dLeft, dRight, dTop, dBottom);
        bestT = 0;
        if (minD === dLeft) { bestNx = -1; bestNy = 0; }
        else if (minD === dRight) { bestNx = 1; bestNy = 0; }
        else if (minD === dTop) { bestNx = 0; bestNy = -1; }
        else { bestNx = 0; bestNy = 1; }
      }
    }
  }

  if (bestT === Infinity) return null;
  return {
    t: bestT,
    x: x0 + dx * bestT,
    y: y0 + dy * bestT,
    nx: bestNx,
    ny: bestNy,
  };
}

/**
 * Returns true if a circle centered at (cx, cy) overlaps any wall in the list.
 */
export function circleHitsAnyWall(
  cx: number,
  cy: number,
  radius: number,
  walls: WallRect[]
): boolean {
  for (let i = 0; i < walls.length; i++) {
    const r = walls[i];
    const nx = Math.max(r.x, Math.min(cx, r.x + r.w));
    const ny = Math.max(r.y, Math.min(cy, r.y + r.h));
    const dx = cx - nx;
    const dy = cy - ny;
    if (dx * dx + dy * dy < radius * radius) return true;
  }
  return false;
}

/**
 * Traces a bouncing laser sight path (used by Laser bonus and bot ricochet planning).
 */
export function traceRicochetPath(
  startX: number,
  startY: number,
  angle: number,
  walls: WallRect[],
  maxBounces: number,
  maxDistance: number,
  bulletRadius = 4
): Array<{ x: number; y: number }> {
  const points: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
  let x = startX;
  let y = startY;
  let dx = Math.cos(angle);
  let dy = Math.sin(angle);
  let remaining = maxDistance;

  for (let b = 0; b <= maxBounces && remaining > 1; b++) {
    const hit = raycastWalls(x, y, dx * remaining, dy * remaining, walls, bulletRadius);
    if (!hit) {
      points.push({ x: x + dx * remaining, y: y + dy * remaining });
      break;
    }
    const segLen = hit.t * remaining;
    points.push({ x: hit.x, y: hit.y });
    remaining -= segLen;
    // Reflect direction across normal
    const dot = dx * hit.nx + dy * hit.ny;
    dx = dx - 2 * dot * hit.nx;
    dy = dy - 2 * dot * hit.ny;
    // Offset slightly along normal to avoid self-intersection
    x = hit.x + hit.nx * 0.5;
    y = hit.y + hit.ny * 0.5;
  }

  return points;
}

export function pointToSegmentDistSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-8) return (px - x1) * (px - x1) + (py - y1) * (py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  const nx = x1 + t * vx;
  const ny = y1 + t * vy;
  return (px - nx) * (px - nx) + (py - ny) * (py - ny);
}

export function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  walls: WallRect[],
  expand = 2
): boolean {
  const hit = raycastWalls(x1, y1, x2 - x1, y2 - y1, walls, expand);
  return hit === null;
}
