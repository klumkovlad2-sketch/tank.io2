import { CamoPatternId, CustomTankDesign, loadCustomTankDesign } from './playerMeta';
import { RogueliteHeroId } from './rogueliteHeroes';
import { getTankClass, TankClassId } from './tankClasses';
import { WallRect } from './types';

let cachedCustomTankDesign: CustomTankDesign | null = null;
const camoPatternCache = new Map<string, CanvasPattern | null>();

export function setActiveCustomTankDesign(design: CustomTankDesign): void {
  cachedCustomTankDesign = { ...design };
}

export function getActiveCustomTankDesign(): CustomTankDesign {
  if (!cachedCustomTankDesign) {
    cachedCustomTankDesign = loadCustomTankDesign();
  }
  return cachedCustomTankDesign;
}

function getCamoFill(
  ctx: CanvasRenderingContext2D,
  pattern: CamoPatternId,
  baseColor: string,
  accentColor: string
): string | CanvasPattern {
  if (pattern === 'steel') return baseColor;
  const key = `${pattern}:${baseColor}:${accentColor}`;
  if (camoPatternCache.has(key)) {
    return camoPatternCache.get(key) ?? baseColor;
  }
  if (typeof document === 'undefined') return baseColor;
  const tile = document.createElement('canvas');
  tile.width = 24;
  tile.height = 24;
  const tctx = tile.getContext('2d');
  if (!tctx) return baseColor;

  tctx.fillStyle = baseColor;
  tctx.fillRect(0, 0, 24, 24);

  if (pattern === 'forest') {
    tctx.fillStyle = 'rgba(20, 50, 26, 0.58)';
    tctx.beginPath();
    tctx.ellipse(6, 7, 7, 4, 0.4, 0, Math.PI * 2);
    tctx.ellipse(19, 18, 6, 4.5, -0.3, 0, Math.PI * 2);
    tctx.fill();
    tctx.fillStyle = 'rgba(134, 178, 86, 0.42)';
    tctx.beginPath();
    tctx.ellipse(18, 5, 5, 3, -0.5, 0, Math.PI * 2);
    tctx.ellipse(5, 19, 5, 3.2, 0.2, 0, Math.PI * 2);
    tctx.fill();
  } else if (pattern === 'urban') {
    tctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    tctx.fillRect(0, 0, 8, 8);
    tctx.fillRect(12, 8, 8, 8);
    tctx.fillRect(4, 16, 8, 8);
    tctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
    tctx.fillRect(8, 0, 6, 6);
    tctx.fillRect(16, 16, 8, 6);
  } else if (pattern === 'desert') {
    tctx.fillStyle = 'rgba(180, 130, 72, 0.48)';
    tctx.beginPath();
    tctx.moveTo(0, 8);
    tctx.quadraticCurveTo(12, 2, 24, 9);
    tctx.lineTo(24, 15);
    tctx.quadraticCurveTo(12, 9, 0, 15);
    tctx.closePath();
    tctx.fill();
    tctx.fillStyle = 'rgba(254, 243, 199, 0.26)';
    tctx.fillRect(0, 19, 24, 3);
  } else if (pattern === 'carbon') {
    tctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    for (let y = 0; y < 24; y += 6) {
      for (let x = 0; x < 24; x += 6) {
        if (((x + y) / 6) % 2 === 0) tctx.fillRect(x, y, 5, 5);
      }
    }
    tctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    for (let y = 0; y < 24; y += 6) {
      tctx.fillRect(0, y, 24, 1);
    }
  } else if (pattern === 'hazard') {
    tctx.strokeStyle = 'rgba(15, 23, 42, 0.62)';
    tctx.lineWidth = 4;
    for (let i = -24; i < 48; i += 10) {
      tctx.beginPath();
      tctx.moveTo(i, 0);
      tctx.lineTo(i + 24, 24);
      tctx.stroke();
    }
  } else if (pattern === 'rust') {
    tctx.fillStyle = 'rgba(124, 45, 18, 0.55)';
    tctx.beginPath();
    tctx.arc(6, 6, 4.5, 0, Math.PI * 2);
    tctx.arc(18, 16, 5.2, 0, Math.PI * 2);
    tctx.fill();
    tctx.fillStyle = 'rgba(234, 88, 12, 0.35)';
    tctx.beginPath();
    tctx.arc(17, 6, 3, 0, Math.PI * 2);
    tctx.arc(7, 19, 3.2, 0, Math.PI * 2);
    tctx.fill();
  } else if (pattern === 'neon') {
    tctx.strokeStyle = accentColor;
    tctx.globalAlpha = 0.65;
    tctx.lineWidth = 1.6;
    tctx.strokeRect(2, 2, 20, 20);
    tctx.beginPath();
    tctx.moveTo(0, 12);
    tctx.lineTo(24, 12);
    tctx.moveTo(12, 0);
    tctx.lineTo(12, 24);
    tctx.stroke();
  }

  const pat = ctx.createPattern(tile, 'repeat');
  camoPatternCache.set(key, pat);
  return pat ?? baseColor;
}

export interface BattlefieldPalette {
  baseA: string;
  baseB: string;
  dirtPatch: string;
  grassPatch: string;
  mudPatch: string;
  craterRim: string;
  craterInner: string;
  pebble: string;
  gridLine: string;
  wallTop: string;
  wallFace: string;
  wallTrim: string;
  wallRivet: string;
  shadow: string;
  dust: string;
  trackColor: string;
}

export const ARENA_BATTLEFIELD_PALETTE: BattlefieldPalette = {
  baseA: '#4a523e',
  baseB: '#3c4333',
  dirtPatch: '#5d4f38',
  grassPatch: '#3b4a2c',
  mudPatch: '#2e2a22',
  craterRim: '#6d5e45',
  craterInner: '#26211b',
  pebble: '#7d786a',
  gridLine: 'rgba(15, 20, 14, 0.14)',
  wallTop: '#565d63',
  wallFace: '#2b3036',
  wallTrim: '#7c858c',
  wallRivet: '#9aa3aa',
  shadow: 'rgba(10, 12, 8, 0.56)',
  dust: 'rgba(220, 210, 180, 0.24)',
  trackColor: 'rgba(28, 24, 18, 0.42)',
};

export function getRogueliteBattlefieldPalette(floorNum: number): BattlefieldPalette {
  switch (floorNum) {
    case 1:
      // Proving ground: olive grass & damp earth
      return ARENA_BATTLEFIELD_PALETTE;
    case 2:
      // Yellow zone: arid desert canyon & dusty trenches
      return {
        baseA: '#7a6544',
        baseB: '#665236',
        dirtPatch: '#927950',
        grassPatch: '#5b5b34',
        mudPatch: '#4b3b24',
        craterRim: '#a99164',
        craterInner: '#3e301d',
        pebble: '#b3a384',
        gridLine: 'rgba(40, 28, 12, 0.14)',
        wallTop: '#6b5e4b',
        wallFace: '#3d3326',
        wallTrim: '#94836a',
        wallRivet: '#b8a88d',
        shadow: 'rgba(24, 16, 8, 0.52)',
        dust: 'rgba(242, 212, 152, 0.26)',
        trackColor: 'rgba(54, 38, 18, 0.40)',
      };
    case 3:
      // Red zone: scorched warzone, ash & embers
      return {
        baseA: '#4a3531',
        baseB: '#382623',
        dirtPatch: '#5f3f38',
        grassPatch: '#46332c',
        mudPatch: '#251917',
        craterRim: '#754e45',
        craterInner: '#1b1110',
        pebble: '#856e68',
        gridLine: 'rgba(18, 6, 4, 0.18)',
        wallTop: '#524444',
        wallFace: '#271e1e',
        wallTrim: '#7a6260',
        wallRivet: '#a38986',
        shadow: 'rgba(12, 4, 4, 0.60)',
        dust: 'rgba(255, 145, 80, 0.34)',
        trackColor: 'rgba(22, 14, 12, 0.48)',
      };
    case 4:
      // Enemy depot: wet industrial concrete & steel
      return {
        baseA: '#3b424a',
        baseB: '#2f353c',
        dirtPatch: '#4b525a',
        grassPatch: '#363f43',
        mudPatch: '#21262c',
        craterRim: '#626b75',
        craterInner: '#171b20',
        pebble: '#8a95a1',
        gridLine: 'rgba(15, 23, 34, 0.20)',
        wallTop: '#4e5a68',
        wallFace: '#212830',
        wallTrim: '#7b8a9b',
        wallRivet: '#a8b6c7',
        shadow: 'rgba(6, 10, 16, 0.60)',
        dust: 'rgba(180, 200, 225, 0.20)',
        trackColor: 'rgba(16, 20, 26, 0.46)',
      };
    default:
      // Citadel: volcanic basalt & crimson veins
      return {
        baseA: '#2d2430',
        baseB: '#211924',
        dirtPatch: '#3f2c3f',
        grassPatch: '#2a2233',
        mudPatch: '#18111b',
        craterRim: '#5c3c55',
        craterInner: '#120a15',
        pebble: '#7f627a',
        gridLine: 'rgba(10, 4, 14, 0.22)',
        wallTop: '#3e3244',
        wallFace: '#1c1520',
        wallTrim: '#6f5178',
        wallRivet: '#a07aa8',
        shadow: 'rgba(6, 2, 10, 0.66)',
        dust: 'rgba(232, 95, 165, 0.28)',
        trackColor: 'rgba(14, 8, 16, 0.50)',
      };
  }
}

function hashRand(seed: number): () => number {
  let s = seed | 0;
  if (s === 0) s = 1234567;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/**
 * Pre-renders a rich, organic top-down battlefield floor with soil patches,
 * grass tufts, tire/tank mud ruts, shell craters, pebbles, spent casings,
 * and soft wall ambient occlusion.
 */
export function paintBattlefieldFloor(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cellSize: number,
  walls: WallRect[],
  pal: BattlefieldPalette,
  seed: number
): void {
  const rnd = hashRand(seed);

  // 1. Base earthy gradient
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    Math.min(width, height) * 0.1,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  );
  grad.addColorStop(0, pal.baseA);
  grad.addColorStop(1, pal.baseB);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 2. Large soft terrain patches (dirt, olive grass, damp mud)
  for (let i = 0; i < 24; i++) {
    const px = rnd() * width;
    const py = rnd() * height;
    const rx = 38 + rnd() * 96;
    const ry = 28 + rnd() * 72;
    const ang = rnd() * Math.PI;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.globalAlpha = 0.28 + rnd() * 0.18;
    ctx.fillStyle = i % 3 === 0 ? pal.dirtPatch : i % 3 === 1 ? pal.grassPatch : pal.mudPatch;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. Subtle worn tactical grid / concrete slab seams
  ctx.strokeStyle = pal.gridLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= width; x += cellSize) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += cellSize) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // 4. Faint pre-existing tank track ruts across the field
  ctx.save();
  ctx.strokeStyle = pal.trackColor;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.26;
  ctx.setLineDash([4, 5]);
  for (let i = 0; i < 4; i++) {
    const y1 = 40 + rnd() * (height - 80);
    const y2 = 40 + rnd() * (height - 80);
    const cx = width * (0.3 + rnd() * 0.4);
    const cy = 40 + rnd() * (height - 80);
    for (const off of [-8, 8]) {
      ctx.beginPath();
      ctx.moveTo(0, y1 + off);
      ctx.quadraticCurveTo(cx, cy + off, width, y2 + off);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 5. Shell craters with raised earthy rims
  const craterCount = Math.max(4, Math.floor((width * height) / 110000));
  for (let i = 0; i < craterCount; i++) {
    const cx = 42 + rnd() * (width - 84);
    const cy = 42 + rnd() * (height - 84);
    const r = 12 + rnd() * 20;

    // Outer ejecta rim
    const rGrad = ctx.createRadialGradient(cx, cy, r * 0.35, cx, cy, r * 1.3);
    rGrad.addColorStop(0, pal.craterInner);
    rGrad.addColorStop(0.55, pal.mudPatch);
    rGrad.addColorStop(0.8, pal.craterRim);
    rGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Inner dark pit highlight
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 1, r * 0.68, Math.PI * 0.85, Math.PI * 1.9);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Small grass / scrub tufts & rubble pebbles
  for (let i = 0; i < 65; i++) {
    const gx = 16 + rnd() * (width - 32);
    const gy = 16 + rnd() * (height - 32);
    if (i % 3 === 0) {
      // Grass/scrub cluster
      ctx.save();
      ctx.translate(gx, gy);
      ctx.strokeStyle = pal.grassPatch;
      ctx.globalAlpha = 0.62;
      ctx.lineWidth = 1.6;
      for (let b = -2; b <= 2; b++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(b * 2.6 + (rnd() - 0.5) * 2, -5 - rnd() * 4);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // Pebble / concrete chip
      ctx.save();
      ctx.fillStyle = rnd() > 0.5 ? pal.pebble : pal.mudPatch;
      ctx.globalAlpha = 0.42 + rnd() * 0.25;
      ctx.beginPath();
      ctx.ellipse(gx, gy, 1.5 + rnd() * 2.8, 1.2 + rnd() * 2, rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 7. Tiny spent brass shell casings scattered around
  ctx.save();
  ctx.fillStyle = '#c9a24b';
  ctx.globalAlpha = 0.48;
  for (let i = 0; i < 18; i++) {
    const bx = 28 + rnd() * (width - 56);
    const by = 28 + rnd() * (height - 56);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rnd() * Math.PI);
    ctx.fillRect(-2.2, -0.8, 4.4, 1.6);
    ctx.restore();
  }
  ctx.restore();

  // 8. Wall ambient occlusion & crisp directional cast shadow
  ctx.fillStyle = pal.shadow;
  for (const w of walls) {
    ctx.fillRect(w.x + 5, w.y + 6, w.w, w.h);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (const w of walls) {
    ctx.fillRect(w.x - 2, w.y - 2, w.w + 4, w.h + 4);
  }
}

/**
 * Draws a richly detailed 3D-beveled concrete bunker wall with steel trim,
 * masonry seams, corner rivets, and subtle weathering.
 */
export function drawBattlefieldWall(
  ctx: CanvasRenderingContext2D,
  w: WallRect,
  pal: BattlefieldPalette
): void {
  const isHigh = Boolean(w.highWall);
  const bevel = Math.min(isHigh ? 4.5 : 3.5, Math.min(w.w, w.h) * (isHigh ? 0.28 : 0.22));

  // Extra drop shadow for tall reinforced walls
  if (isHigh) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(w.x + 3.5, w.y + 4.5, w.w, w.h);
  }

  // Dark side/base body
  ctx.fillStyle = isHigh ? '#15191f' : pal.wallFace;
  ctx.fillRect(w.x, w.y, w.w, w.h);

  // Raised concrete / armored steel top face
  ctx.fillStyle = isHigh ? '#2f3742' : pal.wallTop;
  ctx.fillRect(w.x + 1, w.y + 1, Math.max(0, w.w - 2), Math.max(0, w.h - bevel));

  // Upper highlight lip
  ctx.fillStyle = isHigh ? '#94a3b8' : pal.wallTrim;
  ctx.fillRect(w.x + 1, w.y + 1, Math.max(0, w.w - 2), Math.min(isHigh ? 2.8 : 2.2, w.h));

  // Amber reinforced warning stripe on high walls
  if (isHigh) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(w.x + 1, w.y + 1, Math.max(0, w.w - 2), Math.max(0, w.h - 2));
    ctx.clip();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
    ctx.lineWidth = 3;
    const step = 14;
    for (let sx = -w.h; sx < w.w + w.h; sx += step) {
      ctx.beginPath();
      ctx.moveTo(w.x + sx, w.y);
      ctx.lineTo(w.x + sx + w.h * 0.65, w.y + w.h);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Outer crisp border
  ctx.strokeStyle = isHigh ? 'rgba(245, 158, 11, 0.55)' : 'rgba(10, 12, 16, 0.85)';
  ctx.lineWidth = isHigh ? 1.4 : 1;
  ctx.strokeRect(w.x + 0.5, w.y + 0.5, Math.max(0, w.w - 1), Math.max(0, w.h - 1));

  // Concrete block seams & subtle corner steel rivets
  const horiz = w.w > w.h;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 1;
  if (horiz && w.w > 40) {
    for (let sx = w.x + 32; sx < w.x + w.w - 14; sx += 32) {
      ctx.beginPath();
      ctx.moveTo(sx, w.y + 1);
      ctx.lineTo(sx, w.y + w.h - bevel);
      ctx.stroke();
    }
  } else if (!horiz && w.h > 40) {
    for (let sy = w.y + 32; sy < w.y + w.h - 14; sy += 32) {
      ctx.beginPath();
      ctx.moveTo(w.x + 1, sy);
      ctx.lineTo(w.x + w.w - 1, sy);
      ctx.stroke();
    }
  }

  // Steel rivets near corners for long walls
  if (w.w >= 14 && w.h >= 8) {
    ctx.fillStyle = isHigh ? '#f59e0b' : pal.wallRivet;
    const rx1 = w.x + 3;
    const rx2 = w.x + w.w - 3;
    const ry1 = w.y + Math.min(3.5, w.h * 0.35);
    ctx.beginPath();
    ctx.arc(rx1, ry1, isHigh ? 1.2 : 1.0, 0, Math.PI * 2);
    ctx.arc(rx2, ry1, isHigh ? 1.2 : 1.0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export interface DetailedTankDrawOpts {
  x: number;
  y: number;
  hullAngle: number;
  turretAngle: number;
  radius: number;
  tankClass: TankClassId;
  heroId?: RogueliteHeroId;
  color: string;
  darkColor: string;
  recoil: number;
  isPlayer: boolean;
  hasShield?: boolean;
  blink?: boolean;
  timeSec: number;
  ignoreCustomDesign?: boolean;
  customDesignOverride?: CustomTankDesign;
}

/**
 * Draws a fully customized Hangar tank with independent hull & turret camo/colors,
 * swappable track styles, hull silhouettes, hull addons, turret weapons, and turret addons.
 */
export function drawCustomHangarTank(
  ctx: CanvasRenderingContext2D,
  opts: DetailedTankDrawOpts,
  design: CustomTankDesign
): void {
  const { x, y, hullAngle, turretAngle, radius, recoil, isPlayer, timeSec, blink } = opts;
  const s = radius / 17;
  const hullFill = getCamoFill(ctx, design.hullPattern, design.hullColor, design.accentColor);
  const turretFill = getCamoFill(ctx, design.turretPattern, design.turretColor, design.accentColor);

  ctx.save();
  ctx.translate(x, y);
  if (blink) ctx.globalAlpha = 0.55;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.ellipse(
    3.5 * s,
    (design.trackStyle === 'hover' ? 9.5 : 4.8) * s,
    radius + 2.5,
    radius - 0.5,
    hullAngle,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // --- HULL & TRACKS LAYER ---
  ctx.save();
  ctx.rotate(hullAngle);

  // 1. Tracks / Antigrav pods
  if (design.trackStyle === 'hover') {
    const pulse = 0.8 + Math.sin(timeSec * 14) * 0.2;
    const thrustGrad = ctx.createRadialGradient(-12 * s, 0, 1, -14 * s, 0, 13 * s * pulse);
    thrustGrad.addColorStop(0, `${design.accentColor}EE`);
    thrustGrad.addColorStop(0.55, `${design.accentColor}55`);
    thrustGrad.addColorStop(1, `${design.accentColor}00`);
    ctx.fillStyle = thrustGrad;
    ctx.beginPath();
    ctx.arc(-13 * s, 0, 13 * s * pulse, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-13 * s, side * 11 * s - 3 * s, 22 * s, 6 * s, 3 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = design.accentColor;
      ctx.fillRect(-13.5 * s, side * 11 * s - 1.4 * s, 4 * s, 2.8 * s);
    }
  } else {
    const treadLen = (design.trackStyle === 'light_narrow' ? 30 : design.trackStyle === 'heavy_wide' ? 36 : 34) * s;
    const treadW =
      (design.trackStyle === 'heavy_wide'
        ? 10.6
        : design.trackStyle === 'light_narrow'
          ? 6.2
          : design.trackStyle === 'dual'
            ? 9.6
            : 8.2) * s;
    const treadY = (design.trackStyle === 'heavy_wide' ? 12.2 : 11.4) * s;

    for (const side of [-1, 1]) {
      const ty = side * treadY - treadW / 2;
      ctx.fillStyle = '#181C20';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-treadLen / 2, ty, treadLen, treadW, 2.4 * s);
      ctx.fill();
      ctx.stroke();

      if (design.trackStyle === 'dual') {
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-treadLen / 2 + 2, ty + treadW / 2);
        ctx.lineTo(treadLen / 2 - 2, ty + treadW / 2);
        ctx.stroke();
      }

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.1;
      for (let gx = -treadLen / 2 + 3.5 * s; gx < treadLen / 2 - 2 * s; gx += 4.5 * s) {
        ctx.beginPath();
        ctx.moveTo(gx, ty + 1);
        ctx.lineTo(gx, ty + treadW - 1);
        ctx.stroke();
      }

      if (design.trackStyle === 'spiked') {
        ctx.fillStyle = design.accentColor;
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 1;
        for (let sx = -treadLen / 2 + 5 * s; sx <= treadLen / 2 - 4 * s; sx += 7 * s) {
          const outerY = side > 0 ? ty + treadW : ty;
          ctx.beginPath();
          ctx.moveTo(sx - 2 * s, outerY);
          ctx.lineTo(sx, outerY + side * 3.4 * s);
          ctx.lineTo(sx + 2 * s, outerY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  }

  // 2. Hull Body (with independent hull camo pattern)
  ctx.fillStyle = hullFill;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  if (design.hullStyle === 'wedge') {
    ctx.moveTo(19 * s, 0);
    ctx.lineTo(10 * s, -11.5 * s);
    ctx.lineTo(-15.5 * s, -12.2 * s);
    ctx.lineTo(-17 * s, 0);
    ctx.lineTo(-15.5 * s, 12.2 * s);
    ctx.lineTo(10 * s, 11.5 * s);
    ctx.closePath();
  } else if (design.hullStyle === 'sloped') {
    ctx.moveTo(17.5 * s, -8.5 * s);
    ctx.lineTo(17.5 * s, 8.5 * s);
    ctx.lineTo(10 * s, 11.6 * s);
    ctx.lineTo(-15 * s, 11.6 * s);
    ctx.lineTo(-16.5 * s, 7.5 * s);
    ctx.lineTo(-16.5 * s, -7.5 * s);
    ctx.lineTo(-15 * s, -11.6 * s);
    ctx.lineTo(10 * s, -11.6 * s);
    ctx.closePath();
  } else if (design.hullStyle === 'heavy_skirt') {
    ctx.roundRect(-16.5 * s, -13.2 * s, 33 * s, 26.4 * s, 3.2 * s);
  } else if (design.hullStyle === 'compact') {
    ctx.roundRect(-12.5 * s, -9.8 * s, 25 * s, 19.6 * s, 5.5 * s);
  } else {
    ctx.roundRect(-15 * s, -10.8 * s, 30 * s, 21.6 * s, 3.5 * s);
  }
  ctx.fill();
  ctx.stroke();

  // Subtle glacis sheen & engine deck
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(6.5 * s, -8 * s, 5 * s, 16 * s);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-13 * s, -6.4 * s, 5.5 * s, 12.8 * s);
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 0.9;
  ctx.strokeRect(-13 * s, -6.4 * s, 5.5 * s, 12.8 * s);

  // 3. Hull Addon
  if (design.hullAddon === 'dozer') {
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(16.5 * s, -14.5 * s);
    ctx.lineTo(21 * s, -12 * s);
    ctx.lineTo(21 * s, 12 * s);
    ctx.lineTo(16.5 * s, 14.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = design.accentColor;
    for (let hy = -10; hy <= 8; hy += 6) {
      ctx.fillRect(17.8 * s, hy * s, 2.2 * s, 3 * s);
    }
  } else if (design.hullAddon === 'fuel_drums') {
    for (const side of [-1, 1]) {
      ctx.fillStyle = design.accentColor;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-19 * s, side * 5.2 * s - 2.6 * s, 5.2 * s, 5.2 * s, 1.8 * s);
      ctx.fill();
      ctx.stroke();
    }
  } else if (design.hullAddon === 'side_plates') {
    ctx.fillStyle = design.accentColor;
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.1;
    for (const side of [-1, 1]) {
      for (let b = 0; b < 3; b++) {
        ctx.fillRect((-9 + b * 7) * s, side * 10.6 * s - 1.5 * s, 5.4 * s, 3 * s);
        ctx.strokeRect((-9 + b * 7) * s, side * 10.6 * s - 1.5 * s, 5.4 * s, 3 * s);
      }
    }
  } else if (design.hullAddon === 'ammo_rack') {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.3;
    ctx.fillRect(-18.5 * s, -8 * s, 4.5 * s, 16 * s);
    ctx.strokeRect(-18.5 * s, -8 * s, 4.5 * s, 16 * s);
    ctx.fillStyle = design.accentColor;
    for (const sy of [-5.2, 0, 5.2]) {
      ctx.beginPath();
      ctx.arc(-16.2 * s, sy * s, 1.5 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // --- TURRET & WEAPON LAYER ---
  ctx.save();
  ctx.rotate(turretAngle);
  const rx = 3.5 * s - recoil;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 1.8;

  if (design.turretStyle === 'twin') {
    for (const oy of [-5 * s, 5 * s]) {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(rx, oy - 2.4 * s, 21.5 * s, 4.8 * s, 1.4 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = design.accentColor;
      ctx.fillRect(rx + 14 * s, oy - 2.8 * s, 3.2 * s, 5.6 * s);
    }
  } else if (design.turretStyle === 'sniper') {
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(rx, -2.9 * s, 31 * s, 5.8 * s, 1.4 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = design.accentColor;
    ctx.fillRect(rx + 6 * s, -1.1 * s, 21 * s, 2.2 * s);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(rx + 27 * s, -3.8 * s, 4.5 * s, 7.6 * s);
  } else if (design.turretStyle === 'howitzer') {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(rx - 2 * s, -6.2 * s, 19 * s, 12.4 * s, 2.8 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = design.accentColor;
    ctx.fillRect(rx + 6 * s, -6.6 * s, 3.5 * s, 13.2 * s);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(rx + 14 * s, -7 * s, 4 * s, 14 * s);
  } else if (design.turretStyle === 'laser_prism') {
    for (const oy of [-4.2 * s, 4.2 * s]) {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(rx + 1 * s, oy - 1.8 * s, 23 * s, 3.6 * s);
      ctx.strokeRect(rx + 1 * s, oy - 1.8 * s, 23 * s, 3.6 * s);
    }
    ctx.fillStyle = design.accentColor;
    ctx.fillRect(rx + 4 * s, -1.7 * s, 19 * s, 3.4 * s);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(rx + 24.5 * s, 0, 2.8 * s, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Classic or Radar autocannon barrel
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(rx, -3.5 * s, 23 * s, 7 * s, 1.8 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = design.accentColor;
    ctx.fillRect(rx + 9.5 * s, -4.4 * s, 4.6 * s, 8.8 * s);
    ctx.strokeRect(rx + 9.5 * s, -4.4 * s, 4.6 * s, 8.8 * s);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(rx + 19.5 * s, -4.6 * s, 4.4 * s, 9.2 * s);
  }

  // Gun mantlet
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(3.5 * s - recoil * 0.25, -7 * s, 4.2 * s, 14 * s);
  ctx.strokeRect(3.5 * s - recoil * 0.25, -7 * s, 4.2 * s, 14 * s);

  // Turret body (with independent turret camo pattern!)
  ctx.fillStyle = turretFill;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  if (design.turretStyle === 'howitzer') {
    ctx.roundRect(-10.5 * s, -9.2 * s, 18.5 * s, 18.4 * s, 4 * s);
  } else if (design.turretStyle === 'sniper' || design.turretStyle === 'laser_prism') {
    ctx.moveTo(9.5 * s, -6.5 * s);
    ctx.lineTo(9.5 * s, 6.5 * s);
    ctx.lineTo(-9.5 * s, 9.5 * s);
    ctx.lineTo(-12 * s, 0);
    ctx.lineTo(-9.5 * s, -9.5 * s);
    ctx.closePath();
  } else {
    ctx.roundRect(-9.5 * s, -8.2 * s, 17.5 * s, 16.4 * s, 6.2 * s);
  }
  ctx.fill();
  ctx.stroke();

  // Commander cupola
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.beginPath();
  ctx.arc(-2.5 * s, -1.6 * s, 3.8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (isPlayer) {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(-2.5 * s, -1.6 * s, 1.7 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spinning radar dish for 'radar' turret style
  if (design.turretStyle === 'radar') {
    ctx.save();
    ctx.translate(-5.5 * s, 0);
    ctx.rotate(timeSec * 3.8);
    ctx.strokeStyle = design.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 5.6 * s, -0.95, 0.95);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(1.5 * s, 0, 1.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Turret Addons
  if (design.turretAddon === 'antenna') {
    const sway = Math.sin(timeSec * 6 + x * 0.05) * 2.8 * s;
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7.2 * s, 4.5 * s);
    ctx.lineTo(-16.5 * s, 8.6 * s + sway);
    ctx.stroke();
    ctx.fillStyle = design.accentColor;
    ctx.beginPath();
    ctx.arc(-16.5 * s, 8.6 * s + sway, 1.6 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (design.turretAddon === 'rangefinder') {
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.1;
    ctx.fillRect(0, -10.8 * s, 5.2 * s, 3.4 * s);
    ctx.strokeRect(0, -10.8 * s, 5.2 * s, 3.4 * s);
    ctx.fillStyle = design.accentColor;
    ctx.fillRect(4 * s, -10.2 * s, 1.5 * s, 2.2 * s);
  } else if (design.turretAddon === 'reactive') {
    ctx.fillStyle = design.accentColor;
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      ctx.fillRect(-5 * s, side * 8.4 * s - 1.5 * s, 4.5 * s, 3 * s);
      ctx.strokeRect(-5 * s, side * 8.4 * s - 1.5 * s, 4.5 * s, 3 * s);
      ctx.fillRect(0.5 * s, side * 8.4 * s - 1.5 * s, 4.5 * s, 3 * s);
      ctx.strokeRect(0.5 * s, side * 8.4 * s - 1.5 * s, 4.5 * s, 3 * s);
    }
  } else if (design.turretAddon === 'visor') {
    ctx.strokeStyle = design.accentColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(1 * s, 0, 6.2 * s, -0.75, 0.75);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

/**
 * Draws a richly detailed top-down military armored vehicle with segmented
 * steel tracks, sloped hull gradient, ERA armor bricks, rear engine louver vents,
 * headlights, cast turret with hatch cupola, coaxial MG, gun mantlet, and muzzle brake.
 * When `heroId` is provided, renders bespoke silhouettes for all 8 Roguelite heroes.
 */
export function drawDetailedTank(ctx: CanvasRenderingContext2D, opts: DetailedTankDrawOpts): void {
  if (opts.customDesignOverride) {
    drawCustomHangarTank(ctx, opts, opts.customDesignOverride);
    return;
  }
  if (!opts.ignoreCustomDesign && !opts.heroId) {
    const activeCustom = getActiveCustomTankDesign();
    if (activeCustom.enabled && (activeCustom.applyScope === 'all_tanks' || opts.isPlayer)) {
      drawCustomHangarTank(ctx, opts, activeCustom);
      return;
    }
  }

  const {
    x,
    y,
    hullAngle,
    turretAngle,
    radius,
    tankClass,
    heroId,
    color,
    darkColor,
    recoil,
    isPlayer,
    timeSec,
    blink,
  } = opts;
  const spec = getTankClass(tankClass);
  const arch = spec.visualArchetype;
  const s = radius / 17;
  const isHoverChassis = heroId ? heroId === 'ghost' : arch === 'hover';

  ctx.save();
  ctx.translate(x, y);
  if (blink) ctx.globalAlpha = 0.55;

  // Ground contact shadow (shifted down-right for depth)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.ellipse(3.5 * s, ((spec.flying || heroId === 'ghost') ? 10 : 4.8) * s, radius + 2.5, radius - 0.5, hullAngle, 0, Math.PI * 2);
  ctx.fill();

  // --- HULL LAYER ---
  ctx.save();
  ctx.rotate(hullAngle);

  if (isHoverChassis) {
    // Detailed stealth gunship hover-drone (cyan for classic Hover, violet EW for Привид)
    const isGhost = heroId === 'ghost';
    const pulse = 0.8 + Math.sin(timeSec * 14) * 0.2;
    const thrustGrad = ctx.createRadialGradient(-12 * s, 0, 1, -15 * s, 0, 12 * s * pulse);
    thrustGrad.addColorStop(0, isGhost ? 'rgba(233, 213, 255, 0.92)' : 'rgba(186, 230, 253, 0.92)');
    thrustGrad.addColorStop(0.5, isGhost ? 'rgba(168, 85, 247, 0.46)' : 'rgba(56, 189, 248, 0.42)');
    thrustGrad.addColorStop(1, isGhost ? 'rgba(168, 85, 247, 0)' : 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = thrustGrad;
    ctx.beginPath();
    ctx.arc(-13 * s, 0, 12 * s * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Side thruster nacelles
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-13 * s, side * 9.5 * s - 3 * s, 14 * s, 6 * s, 2.5 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isGhost ? '#c084fc' : '#38bdf8';
      ctx.fillRect(-13.5 * s, side * 9.5 * s - 1.5 * s, 2.2 * s, 3 * s);
    }

    // Main swept wing hull
    const hullGrad = ctx.createLinearGradient(-12 * s, -12 * s, 16 * s, 12 * s);
    hullGrad.addColorStop(0, darkColor);
    hullGrad.addColorStop(0.5, color);
    hullGrad.addColorStop(1, isGhost ? '#f3e8ff' : '#e0f2fe');
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(17.5 * s, 0);
    ctx.lineTo(-10 * s, -13.5 * s);
    ctx.lineTo(-13 * s, -7 * s);
    ctx.lineTo(-7 * s, 0);
    ctx.lineTo(-13 * s, 7 * s);
    ctx.lineTo(-10 * s, 13.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // EW phase conduits for Привид
    if (isGhost) {
      ctx.strokeStyle = '#d8b4fe';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(11 * s, 0);
      ctx.lineTo(-7 * s, -8.5 * s);
      ctx.moveTo(11 * s, 0);
      ctx.lineTo(-7 * s, 8.5 * s);
      ctx.stroke();
    }

    // Cockpit visor stripe
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(11 * s, 0);
    ctx.lineTo(2 * s, -4.2 * s);
    ctx.lineTo(4 * s, 0);
    ctx.lineTo(2 * s, 4.2 * s);
    ctx.closePath();
    ctx.fill();
  } else {
    // Soft tactical headlight cones on front glacis
    if (isPlayer) {
      const coneGrad = ctx.createLinearGradient(14 * s, 0, 58 * s, 0);
      coneGrad.addColorStop(0, 'rgba(254, 243, 199, 0.22)');
      coneGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(13 * s, -8 * s);
      ctx.lineTo(58 * s, -22 * s);
      ctx.lineTo(58 * s, 22 * s);
      ctx.lineTo(13 * s, 8 * s);
      ctx.closePath();
      ctx.fill();
    }

    // 1. Articulated segmented steel tracks
    const treadLen = 34 * s;
    const treadW = (arch === 'juggernaut' ? 10.2 : 8.0) * s;
    const treadY = 11.4 * s;
    for (const side of [-1, 1]) {
      const ty = side * treadY - treadW / 2;
      ctx.fillStyle = '#181c20';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-treadLen / 2, ty, treadLen, treadW, 2.5 * s);
      ctx.fill();
      ctx.stroke();

      // Track steel grouser cleats
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.1;
      for (let gx = -treadLen / 2 + 3.5 * s; gx < treadLen / 2 - 2 * s; gx += 4.5 * s) {
        ctx.beginPath();
        ctx.moveTo(gx, ty + 1);
        ctx.lineTo(gx, ty + treadW - 1);
        ctx.stroke();
      }
      // Subtle front drive sprocket highlight
      ctx.fillStyle = '#64748b';
      ctx.fillRect(treadLen / 2 - 3.5 * s, ty + 1.5, 2.1 * s, treadW - 3);
    }

    // 2. Main armored chassis with gradient shading
    const hullGrad = ctx.createLinearGradient(-15 * s, -12 * s, 15 * s, 12 * s);
    hullGrad.addColorStop(0, darkColor);
    hullGrad.addColorStop(0.45, color);
    hullGrad.addColorStop(1, darkColor);
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2.0;

    ctx.beginPath();
    if (arch === 'destroyer') {
      // Heavy sloped casemate wedge
      ctx.moveTo(18 * s, -8.5 * s);
      ctx.lineTo(18 * s, 8.5 * s);
      ctx.lineTo(-14.5 * s, 12.8 * s);
      ctx.lineTo(-16.5 * s, -12.8 * s);
      ctx.closePath();
    } else {
      ctx.roundRect(-15 * s, -10.8 * s, 30 * s, 21.6 * s, 3.5 * s);
    }
    ctx.fill();
    ctx.stroke();

    // 3. Reactive armor bricks (ERA) along flanks for Juggernaut / heavy look
    if (arch === 'juggernaut' || arch === 'standard' || arch === 'twin') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.lineWidth = 0.8;
      const brickCount = arch === 'juggernaut' ? 4 : 3;
      for (const side of [-1, 1]) {
        for (let b = 0; b < brickCount; b++) {
          const bx = (-8 + b * 6.2) * s;
          const by = side * (arch === 'juggernaut' ? 8.2 : 8.0) * s - 1.6 * s;
          ctx.fillRect(bx, by, 5 * s, 3.2 * s);
          ctx.strokeRect(bx, by, 5 * s, 3.2 * s);
        }
      }
    }

    // 4. Sloped front glacis plate + driver vision slit + headlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(8 * s, -8.8 * s, 5.2 * s, 17.6 * s);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(10.5 * s, -3 * s, 2.2 * s, 6 * s);
    // Amber/warm headlights
    ctx.fillStyle = isPlayer ? '#fef08a' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(13.8 * s, -6.5 * s, 1.5 * s, 0, Math.PI * 2);
    ctx.arc(13.8 * s, 6.5 * s, 1.5 * s, 0, Math.PI * 2);
    ctx.fill();

    // 5. Rear engine deck louver vents & twin exhaust pipes
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 0.9;
    ctx.fillRect(-13.5 * s, -6.8 * s, 6 * s, 13.6 * s);
    ctx.strokeRect(-13.5 * s, -6.8 * s, 6 * s, 13.6 * s);
    ctx.strokeStyle = '#475569';
    for (let vy = -5; vy <= 5; vy += 2.5) {
      ctx.beginPath();
      ctx.moveTo(-12.5 * s, vy * s);
      ctx.lineTo(-8.5 * s, vy * s);
      ctx.stroke();
    }
    // Twin rear exhaust mufflers
    ctx.fillStyle = '#334155';
    ctx.fillRect(-16.5 * s, -6 * s, 3 * s, 2.6 * s);
    ctx.fillRect(-16.5 * s, 3.4 * s, 3 * s, 2.6 * s);
    // Corner rivets
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (const rx of [-6, 6.5]) {
      for (const ry of [-8.8, 8.8]) {
        ctx.beginPath();
        ctx.arc(rx * s, ry * s, 0.85 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Hero-specific distinctive hull attachments (8 Roguelite heroes!)
    if (heroId === 'bulldozer') {
      // Heavy front steel dozer blade with hazard stripes
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.8;
      ctx.fillRect(14 * s, -9 * s, 3.2 * s, 4 * s);
      ctx.fillRect(14 * s, 5 * s, 3.2 * s, 4 * s);
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(17 * s, -15.2 * s);
      ctx.lineTo(21.2 * s, -12.8 * s);
      ctx.lineTo(21.2 * s, 12.8 * s);
      ctx.lineTo(17 * s, 15.2 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Amber hazard stripe along blade face
      ctx.fillStyle = '#f59e0b';
      for (let hy = -11; hy <= 8; hy += 5.5) {
        ctx.fillRect(18.2 * s, hy * s, 2.2 * s, 2.8 * s);
      }
    } else if (heroId === 'mole') {
      // Sapper front mine-clearing prongs + rear TNT pack
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.3;
      for (const py of [-7.5, 0, 7.5]) {
        ctx.beginPath();
        ctx.moveTo(15 * s, (py - 1.6) * s);
        ctx.lineTo(20.5 * s, py * s);
        ctx.lineTo(15 * s, (py + 1.6) * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Rear strapped mine canisters
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-16.5 * s, -7.5 * s, 3.2 * s, 5 * s);
      ctx.fillRect(-16.5 * s, 2.5 * s, 3.2 * s, 5 * s);
    } else if (heroId === 'chemist') {
      // Twin pressurized glowing green acid cylinders along rear flanks
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#15803d';
        ctx.strokeStyle = '#052e16';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-14.5 * s, side * 9.8 * s - 2.6 * s, 11.5 * s, 5.2 * s, 2.5 * s);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#86efac';
        ctx.fillRect(-12 * s, side * 9.8 * s - 1 * s, 6.5 * s, 2 * s);
      }
    } else if (heroId === 'gunner') {
      // Rear artillery recoil spades
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.4;
      for (const side of [-1, 1]) {
        ctx.fillRect(-19 * s, side * 7.5 * s - 2.5 * s, 4.5 * s, 5 * s);
        ctx.strokeRect(-19 * s, side * 7.5 * s - 2.5 * s, 4.5 * s, 5 * s);
      }
    } else if (heroId === 'magnet') {
      // Salvage cargo rack + copper side pickup coils
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-17.5 * s, -8.5 * s, 4 * s, 17 * s);
      ctx.strokeRect(-17.5 * s, -8.5 * s, 4 * s, 17 * s);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-16.8 * s, -6.5 * s, 2.2 * s, 4 * s);
      ctx.fillRect(-16.8 * s, 2.5 * s, 2.2 * s, 4 * s);
    }
  }

  ctx.restore();

  // --- TURRET & WEAPON LAYER (independent turretAngle!) ---
  ctx.save();
  ctx.rotate(turretAngle);

  const rx = 3.5 * s - recoil;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 1.8;

  if (heroId === 'chemist') {
    // Chemical acid capsule projector with glowing green reaction chamber
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(rx, -4.6 * s, 20.5 * s, 9.2 * s, 2.2 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(rx + 4.5 * s, -2.5 * s, 11.5 * s, 5 * s);
    ctx.fillStyle = '#bbf7d0';
    ctx.fillRect(rx + 6 * s, -1.1 * s, 8 * s, 2.2 * s);
    ctx.fillStyle = '#052e16';
    ctx.fillRect(rx + 18 * s, -5.2 * s, 3.6 * s, 10.4 * s);
  } else if (heroId === 'herald') {
    // Sleek rapid recon autocannon with cyan optical barrel shroud
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(rx, -2.8 * s, 24.5 * s, 5.6 * s, 1.5 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(rx + 6 * s, -1.1 * s, 11 * s, 2.2 * s);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx + 21.5 * s, -3.5 * s, 3.6 * s, 7 * s);
  } else if (heroId === 'ghost') {
    // Violet EW twin phase-emitter rails with pulsing core
    for (const oy of [-4.2 * s, 4.2 * s]) {
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(rx + 1 * s, oy - 1.7 * s, 21.5 * s, 3.4 * s);
      ctx.strokeRect(rx + 1 * s, oy - 1.7 * s, 21.5 * s, 3.4 * s);
    }
    const pulse = 0.75 + Math.sin(timeSec * 14) * 0.25;
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(rx + 3 * s, -1.6 * s, 16 * s, 3.2 * s);
    ctx.fillStyle = '#f5f3ff';
    ctx.beginPath();
    ctx.arc(rx + 21.5 * s, 0, 2.7 * s * pulse, 0, Math.PI * 2);
    ctx.fill();
  } else if (heroId === 'magnet') {
    // Twin brass-trimmed cannon flanked by copper magnetic coil prongs
    for (const oy of [-4.6 * s, 4.6 * s]) {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(rx, oy - 2.2 * s, 19.5 * s, 4.4 * s, 1.4 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(rx + 9 * s, oy - 2.7 * s, 3.2 * s, 5.4 * s);
    }
    // Red/blue magnetized tips
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(rx + 17 * s, -6.4 * s, 3 * s, 3.2 * s);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(rx + 17 * s, 3.2 * s, 3 * s, 3.2 * s);
  } else if (heroId === 'mole') {
    // Heavy short-barrel sapper demolition cannon with amber hazard bands
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(rx - 1 * s, -5.8 * s, 18.5 * s, 11.6 * s, 2.5 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(rx + 6.5 * s, -6.2 * s, 3.4 * s, 12.4 * s);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx + 14.5 * s, -6.6 * s, 3.8 * s, 13.2 * s);
  } else if (heroId === 'bulldozer') {
    // Thick armored assault breech cannon
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.roundRect(rx, -4.9 * s, 21.5 * s, 9.8 * s, 2 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(rx + 7.5 * s, -5.8 * s, 5.2 * s, 11.6 * s);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx + 18.5 * s, -6.4 * s, 4.4 * s, 12.8 * s);
  } else if (heroId === 'gunner') {
    // Heavy siege howitzer barrel
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(rx - 2 * s, -6.4 * s, 20.5 * s, 12.8 * s, 3 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(rx + 7 * s, -6.9 * s, 3.6 * s, 13.8 * s);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx + 15.5 * s, -7.2 * s, 4 * s, 14.4 * s);
  } else if (spec.dualBarrel) {
    // Dual heavy cannons with muzzle brakes & cooling jackets
    for (const oy of [-5.2 * s, 5.2 * s]) {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(rx, oy - 2.6 * s, 21.5 * s, 5.2 * s, 1.4 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = darkColor;
      ctx.fillRect(rx + 2 * s, oy - 3.3 * s, 6.5 * s, 6.6 * s);
      // Muzzle brake
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(rx + 18.5 * s, oy - 3.2 * s, 3.8 * s, 6.4 * s);
    }
  } else if (arch === 'sniper') {
    // Long precision railgun with glowing violet rail core
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(rx, -3.1 * s, 31 * s, 6.2 * s, 1.5 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a78bfa';
    ctx.fillRect(rx + 7 * s, -1.1 * s, 21 * s, 2.2 * s);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx + 27 * s, -3.8 * s, 4.5 * s, 7.6 * s);
    // Rail cooling fins
    ctx.fillStyle = '#475569';
    for (let fx = 8; fx <= 20; fx += 6) {
      ctx.fillRect(rx + fx * s, -4.1 * s, 2 * s, 8.2 * s);
    }
  } else if (arch === 'mortar') {
    // Short wide siege howitzer mortar tube with collar
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(rx - 2 * s, -6.4 * s, 18.5 * s, 12.8 * s, 3 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(rx + 6 * s, -6.8 * s, 3.2 * s, 13.6 * s);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx + 13.5 * s, -7.2 * s, 3.8 * s, 14.4 * s);
  } else if (arch === 'destroyer') {
    // Massive tank-destroyer AT gun with slotted muzzle brake
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.roundRect(rx + 1 * s, -4.8 * s, 25.5 * s, 9.6 * s, 1.8 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.fillRect(rx + 9 * s, -5.6 * s, 5.5 * s, 11.2 * s);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx + 22.5 * s, -6.4 * s, 5.2 * s, 12.8 * s);
  } else if (arch === 'shotgun') {
    // Wide flared double-bore scattergun
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(rx, -4.6 * s);
    ctx.lineTo(rx + 16.5 * s, -6.8 * s);
    ctx.lineTo(rx + 16.5 * s, 6.8 * s);
    ctx.lineTo(rx, 4.6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(rx + 5 * s, -4.6 * s, 3 * s, 9.2 * s);
  } else if (arch === 'flamer') {
    // Twin pressurized nozzle + glowing pilot flame ring
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(rx, -5.2 * s, 18.5 * s, 10.4 * s, 2 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(rx + 15.5 * s, -4.1 * s, 4 * s, 8.2 * s);
    // Live flickering pilot flame
    const pf = 0.75 + Math.sin(timeSec * 24) * 0.25;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(rx + 21 * s, 0, 2.8 * s * pf, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(rx + 20.5 * s, 0, 1.4 * s * pf, 0, Math.PI * 2);
    ctx.fill();
    // Fuel tank pods behind turret
    ctx.fillStyle = '#be123c';
    ctx.fillRect(-12 * s, -7.2 * s, 5 * s, 4.4 * s);
    ctx.fillRect(-12 * s, 2.8 * s, 5 * s, 4.4 * s);
  } else if (arch === 'laser') {
    // Twin capacitor focusing rails + glowing emerald prism core
    for (const oy of [-4.4 * s, 4.4 * s]) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(rx + 1 * s, oy - 1.9 * s, 24 * s, 3.8 * s);
      ctx.strokeRect(rx + 1 * s, oy - 1.9 * s, 24 * s, 3.8 * s);
    }
    const pulse = 0.75 + Math.sin(timeSec * 14) * 0.25;
    ctx.fillStyle = '#34d399';
    ctx.fillRect(rx + 4 * s, -1.8 * s, 20 * s, 3.6 * s);
    ctx.fillStyle = '#ecfdf5';
    ctx.beginPath();
    ctx.arc(rx + 25.5 * s, 0, 2.9 * s * pulse, 0, Math.PI * 2);
    ctx.fill();
  } else if (arch === 'missile') {
    // Armored quad rocket launcher pods with red warhead tips
    for (const oy of [-7.5 * s, 2.5 * s]) {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(rx - 3 * s, oy, 18 * s, 5.2 * s, 1.6 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(rx + 17.5 * s, oy + 2.6 * s);
      ctx.lineTo(rx + 14.5 * s, oy + 0.6 * s);
      ctx.lineTo(rx + 14.5 * s, oy + 4.6 * s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(rx + 2 * s, -8 * s, 2.6 * s, 16 * s);
  } else if (arch === 'gatling') {
    // Multi-barrel rotary minigun cluster
    for (const oy of [-4.2 * s, 0, 4.2 * s]) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(rx + 2 * s, oy - 1.5 * s, 23 * s, 3 * s);
      ctx.strokeRect(rx + 2 * s, oy - 1.5 * s, 23 * s, 3 * s);
    }
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx + 14 * s, -6.2 * s, 3.2 * s, 12.4 * s);
    ctx.fillRect(rx + 22 * s, -6.2 * s, 3.2 * s, 12.4 * s);
  } else if (arch === 'miner') {
    // Short wide mine-launcher chute + yellow hazard stripe
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(rx - 1 * s, -7.2 * s, 16.5 * s, 14.4 * s, 2.8 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(rx + 7.5 * s, -7.5 * s, 3.5 * s, 15 * s);
  } else if (arch === 'cryo') {
    // Frost projector barrel with cyan glowing coils
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(rx, -4 * s, 23 * s, 8 * s, 2.2 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(rx + 6 * s, -4.6 * s, 3 * s, 9.2 * s);
    ctx.fillRect(rx + 13 * s, -4.6 * s, 3 * s, 9.2 * s);
    ctx.fillRect(rx + 20 * s, -3.2 * s, 3.8 * s, 6.4 * s);
  } else {
    const bw = (arch === 'juggernaut' ? 9.2 : 6.8) * s;
    const bl = (arch === 'juggernaut' ? 23 : 22) * s;
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(rx, -bw / 2, bl, bw, 1.8 * s);
    ctx.fill();
    ctx.stroke();
    // Bore evacuator sleeve
    ctx.fillStyle = darkColor;
    ctx.fillRect(rx + bl * 0.42, -bw * 0.62, 5.2 * s, bw * 1.24);
    ctx.strokeRect(rx + bl * 0.42, -bw * 0.62, 5.2 * s, bw * 1.24);
    // Muzzle brake
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx + bl - 3.6 * s, -bw * 0.68, 4.4 * s, bw * 1.36);
  }

  // Coaxial machine-gun stub on standard/juggernaut
  if (arch === 'standard' || arch === 'juggernaut') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(5 * s, -6.2 * s, 7.5 * s, 1.8 * s);
  }

  // Armored Gun Mantlet shield
  ctx.fillStyle = darkColor;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 1.4;
  ctx.fillRect(3.5 * s - recoil * 0.25, -7.2 * s, 4.5 * s, 14.4 * s);
  ctx.strokeRect(3.5 * s - recoil * 0.25, -7.2 * s, 4.5 * s, 14.4 * s);

  // Cast metallic turret body
  const tGrad = ctx.createRadialGradient(-2.5 * s, -2.5 * s, 1, 0, 0, 11.5 * s);
  tGrad.addColorStop(0, '#ffffff44');
  tGrad.addColorStop(0.32, color);
  tGrad.addColorStop(1, darkColor);
  ctx.fillStyle = tGrad;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  if (arch === 'destroyer') {
    ctx.roundRect(-9.5 * s, -8.5 * s, 17 * s, 17 * s, 3 * s);
  } else if (arch === 'juggernaut') {
    ctx.moveTo(10.5 * s, -6.5 * s);
    ctx.lineTo(10.5 * s, 6.5 * s);
    ctx.lineTo(4 * s, 11 * s);
    ctx.lineTo(-10 * s, 11 * s);
    ctx.lineTo(-13 * s, 6 * s);
    ctx.lineTo(-13 * s, -6 * s);
    ctx.lineTo(-10 * s, -11 * s);
    ctx.lineTo(4 * s, -11 * s);
    ctx.closePath();
  } else {
    ctx.roundRect(-9.5 * s, -8 * s, 17 * s, 16 * s, 6.5 * s);
  }
  ctx.fill();
  ctx.stroke();

  // Smoke grenade launcher pods on turret cheeks
  ctx.fillStyle = '#1e293b';
  for (const side of [-1, 1]) {
    ctx.fillRect(1.5 * s, side * 7.8 * s - 1.2 * s, 4 * s, 2.4 * s);
  }

  // Commander hatch cupola
  ctx.fillStyle = darkColor;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(-2.5 * s, -1.8 * s, 4.1 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (isPlayer) {
    // Crisp high-visibility player hatch dot
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-2.5 * s, -1.8 * s, 1.9 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spinning recon radar dish on Вісник turret bustle
  if (heroId === 'herald') {
    ctx.save();
    ctx.translate(-5.5 * s, 0);
    ctx.rotate(timeSec * 3.8);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2 * s, -0.9, 0.9);
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(1.5 * s, 0, 1.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Whip radio antenna swaying lightly
  const sway = Math.sin(timeSec * 6 + x * 0.05) * 2.5 * s;
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-7.2 * s, 4.5 * s);
  ctx.lineTo(-15.5 * s, 8.2 * s + sway);
  ctx.stroke();
  ctx.fillStyle = isPlayer ? '#38bdf8' : '#ef4444';
  ctx.beginPath();
  ctx.arc(-15.5 * s, 8.2 * s + sway, 1.2 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

/** Draws subtle drifting atmospheric dust/ember particles over the battlefield. */
export function drawBattlefieldAtmosphere(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  timeSec: number,
  dustColor: string
): void {
  ctx.save();
  ctx.fillStyle = dustColor;
  for (let i = 0; i < 22; i++) {
    const px = ((i * 97 + timeSec * (14 + (i % 5) * 4)) % (viewW + 40)) - 20;
    const py = ((i * 73 + Math.sin(timeSec * 0.8 + i) * 26) % (viewH + 40) + viewH + 40) % (viewH + 40) - 20;
    const r = 1.2 + (i % 3) * 0.85;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
