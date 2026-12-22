import { ASSETS_MANIFEST } from './assetsManifest';

type LoadState = 'loading' | 'ready' | 'missing';

interface CachedAsset {
  state: LoadState;
  img: HTMLImageElement | null;
}

const cache = new Map<string, CachedAsset>();

/**
 * Безпечно запитує зовнішній спрайт із assetsManifest.
 * Якщо файл ще не доданий — повертає null і не викликає помилок.
 */
export function getLoadedAsset(key: string): HTMLImageElement | null {
  const entry = ASSETS_MANIFEST[key];
  if (!entry) return null;

  const existing = cache.get(key);
  if (existing) {
    return existing.state === 'ready' ? existing.img : null;
  }

  // Lazy browser-only load
  if (typeof Image === 'undefined') return null;
  const rec: CachedAsset = { state: 'loading', img: null };
  cache.set(key, rec);

  const img = new Image();
  img.onload = () => {
    rec.state = 'ready';
    rec.img = img;
  };
  img.onerror = () => {
    rec.state = 'missing';
    rec.img = null;
  };
  img.src = `/${entry.path}`;
  return null;
}

/**
 * Малює зовнішній спрайт із заданим pivot або викликає векторну заглушку.
 */
export function drawSpriteOrFallback(
  ctx: CanvasRenderingContext2D,
  key: string,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  fallback: () => void
): boolean {
  const img = getLoadedAsset(key);
  if (!img) {
    fallback();
    return false;
  }
  const pivot = ASSETS_MANIFEST[key]?.pivot ?? { x: 0.5, y: 0.5 };
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(img, -w * pivot.x, -h * pivot.y, w, h);
  ctx.restore();
  return true;
}

/**
 * Окремий рендер корпусу та башти танка зі спрайтів із незалежним обертанням.
 * Якщо хоча б один спрайт відсутній — рендериться векторна заглушка.
 */
export function drawTankPartsOrFallback(
  ctx: CanvasRenderingContext2D,
  bodyKey: string,
  turretKey: string,
  opts: {
    x: number;
    y: number;
    size: number;
    hullAngle: number;
    turretAngle: number;
    recoil?: number;
    blink?: boolean;
  },
  fallback: () => void
): boolean {
  const bodyImg = getLoadedAsset(bodyKey);
  const turretImg = getLoadedAsset(turretKey);
  if (!bodyImg || !turretImg) {
    fallback();
    return false;
  }
  const bodyPivot = ASSETS_MANIFEST[bodyKey]?.pivot ?? { x: 0.5, y: 0.5 };
  const turretPivot = ASSETS_MANIFEST[turretKey]?.pivot ?? { x: 0.5, y: 0.5 };
  const s = opts.size;

  ctx.save();
  if (opts.blink) ctx.globalAlpha = 0.55;

  // Body layer
  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.rotate(opts.hullAngle);
  ctx.drawImage(bodyImg, -s * bodyPivot.x, -s * bodyPivot.y, s, s);
  ctx.restore();

  // Independent turret layer with recoil
  const recoil = opts.recoil ?? 0;
  ctx.save();
  ctx.translate(
    opts.x - Math.cos(opts.turretAngle) * recoil * 0.6,
    opts.y - Math.sin(opts.turretAngle) * recoil * 0.6
  );
  ctx.rotate(opts.turretAngle);
  ctx.drawImage(turretImg, -s * turretPivot.x, -s * turretPivot.y, s, s);
  ctx.restore();

  ctx.restore();
  return true;
}
