import { ItemIconKey, ItemRarity, RogueliteItem } from './items';

const OUTLINE = '#090D16';

const RARITY_RIM: Record<ItemRarity, string> = {
  common: '#E2E8F0',
  uncommon: '#4ADE80',
  rare: '#60A5FA',
  epic: '#C084FC',
  legendary: '#FACC15',
};

function lighten(hex: string, factor = 0.35): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const nr = Math.min(255, Math.round(r + (255 - r) * factor));
  const ng = Math.min(255, Math.round(g + (255 - g) * factor));
  const nb = Math.min(255, Math.round(b + (255 - b) * factor));
  return `rgb(${nr}, ${ng}, ${nb})`;
}

function darken(hex: string, factor = 0.32): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#1E293B';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgb(${Math.round(r * (1 - factor))}, ${Math.round(g * (1 - factor))}, ${Math.round(b * (1 - factor))})`;
}

/**
 * Unified crisp, dark-outlined vector sprite renderer for all 34 Roguelite
 * item archetypes (`ItemIconKey`). Drawn directly with transparent background
 * (zero white circle/square) so floor pedestals, shop goods, and right-side HUD
 * icons look 100% consistent and readable on both classic and grim dark floors.
 */
export function drawOutlinedItemSprite(
  ctx: CanvasRenderingContext2D,
  icon: ItemIconKey,
  primaryColor: string,
  x: number,
  y: number,
  size: number,
  itemId = 0,
  rarity: ItemRarity = 'common'
): void {
  const s = size / 24;
  const hi = lighten(primaryColor, 0.42);
  const lo = darken(primaryColor, 0.32);
  const rim = RARITY_RIM[rarity];

  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.5, 2.1 * s);

  const fillStroke = (fill: string) => {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  };

  switch (icon) {
    case 'heart': {
      ctx.beginPath();
      ctx.moveTo(0, 9.5 * s);
      ctx.bezierCurveTo(-11 * s, 2 * s, -10.5 * s, -8.5 * s, -4.5 * s, -8.8 * s);
      ctx.bezierCurveTo(-1.5 * s, -9 * s, 0, -5.5 * s, 0, -4.2 * s);
      ctx.bezierCurveTo(0, -5.5 * s, 1.5 * s, -9 * s, 4.5 * s, -8.8 * s);
      ctx.bezierCurveTo(10.5 * s, -8.5 * s, 11 * s, 2 * s, 0, 9.5 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.fillStyle = '#FFFFFFAA';
      ctx.beginPath();
      ctx.arc(-4.2 * s, -4.2 * s, 2 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'shield': {
      ctx.beginPath();
      ctx.moveTo(0, -10.5 * s);
      ctx.lineTo(8.5 * s, -6.5 * s);
      ctx.lineTo(7.2 * s, 2.8 * s);
      ctx.lineTo(0, 10.5 * s);
      ctx.lineTo(-7.2 * s, 2.8 * s);
      ctx.lineTo(-8.5 * s, -6.5 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.beginPath();
      ctx.moveTo(0, -7.2 * s);
      ctx.lineTo(5.2 * s, -4.5 * s);
      ctx.lineTo(4.4 * s, 1.6 * s);
      ctx.lineTo(0, 6.8 * s);
      ctx.lineTo(-4.4 * s, 1.6 * s);
      ctx.lineTo(-5.2 * s, -4.5 * s);
      ctx.closePath();
      ctx.fillStyle = hi;
      ctx.fill();
      break;
    }

    case 'sword': {
      ctx.rotate(-0.75);
      // Blade
      ctx.beginPath();
      ctx.moveTo(-2.4 * s, 3 * s);
      ctx.lineTo(-2.4 * s, -7.5 * s);
      ctx.lineTo(0, -11.5 * s);
      ctx.lineTo(2.4 * s, -7.5 * s);
      ctx.lineTo(2.4 * s, 3 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.fillStyle = hi;
      ctx.fillRect(-0.8 * s, -8.5 * s, 1.6 * s, 10.5 * s);
      // Crossguard & hilt
      ctx.beginPath();
      ctx.roundRect(-6.5 * s, 2.4 * s, 13 * s, 3 * s, 1.2 * s);
      fillStroke('#F59E0B');
      ctx.beginPath();
      ctx.roundRect(-1.8 * s, 5.2 * s, 3.6 * s, 5.2 * s, 1.2 * s);
      fillStroke(lo);
      break;
    }

    case 'bolt': {
      ctx.beginPath();
      ctx.moveTo(2.5 * s, -11 * s);
      ctx.lineTo(-7.5 * s, 1 * s);
      ctx.lineTo(-0.8 * s, 1 * s);
      ctx.lineTo(-3 * s, 11 * s);
      ctx.lineTo(7.5 * s, -1.5 * s);
      ctx.lineTo(1 * s, -1.5 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.moveTo(1.2 * s, -7 * s);
      ctx.lineTo(-3.2 * s, -0.5 * s);
      ctx.lineTo(1.5 * s, -0.5 * s);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'flame': {
      ctx.beginPath();
      ctx.moveTo(0, -11 * s);
      ctx.bezierCurveTo(6 * s, -5 * s, 9.5 * s, 1 * s, 6.5 * s, 7.2 * s);
      ctx.quadraticCurveTo(0, 11.5 * s, -6.5 * s, 7.2 * s);
      ctx.bezierCurveTo(-9.5 * s, 1 * s, -6 * s, -5 * s, 0, -11 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.beginPath();
      ctx.moveTo(0, -4.5 * s);
      ctx.quadraticCurveTo(4.2 * s, 2 * s, 2.8 * s, 6.2 * s);
      ctx.quadraticCurveTo(0, 8.2 * s, -2.8 * s, 6.2 * s);
      ctx.quadraticCurveTo(-4.2 * s, 2 * s, 0, -4.5 * s);
      ctx.closePath();
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
      break;
    }

    case 'snowflake': {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 2;
        const px = Math.cos(a) * 10 * s;
        const py = Math.sin(a) * 10 * s;
        const a2 = a + Math.PI / 6;
        const ix = Math.cos(a2) * 4.2 * s;
        const iy = Math.sin(a2) * 4.2 * s;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
        ctx.lineTo(ix, iy);
      }
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.fillStyle = '#ECFEFF';
      ctx.beginPath();
      ctx.arc(0, 0, 2.8 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'crosshair': {
      ctx.beginPath();
      ctx.arc(0, 0, 8.6 * s, 0, Math.PI * 2);
      fillStroke(lo);
      ctx.beginPath();
      ctx.arc(0, 0, 5.6 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.moveTo(-10.5 * s, 0);
      ctx.lineTo(10.5 * s, 0);
      ctx.moveTo(0, -10.5 * s);
      ctx.lineTo(0, 10.5 * s);
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, 0, 2 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = (i % 2 === 0 ? 10.2 : 4.6) * s;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.arc(-1.5 * s, -2 * s, 2.1 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'coin': {
      ctx.beginPath();
      ctx.arc(0, 0, 9.2 * s, 0, Math.PI * 2);
      fillStroke(primaryColor);
      ctx.beginPath();
      ctx.arc(0, 0, 6.2 * s, 0, Math.PI * 2);
      ctx.strokeStyle = hi;
      ctx.lineWidth = 1.5 * s;
      ctx.stroke();
      ctx.fillStyle = lo;
      ctx.fillRect(-1.6 * s, -4.5 * s, 3.2 * s, 9 * s);
      break;
    }

    case 'key': {
      ctx.beginPath();
      ctx.arc(-4.5 * s, 0, 5.2 * s, 0, Math.PI * 2);
      fillStroke(primaryColor);
      ctx.beginPath();
      ctx.roundRect(0.2 * s, -2 * s, 10 * s, 4 * s, 1.2 * s);
      fillStroke(primaryColor);
      ctx.fillStyle = primaryColor;
      ctx.fillRect(5 * s, 1.8 * s, 2.3 * s, 4.2 * s);
      ctx.strokeRect(5 * s, 1.8 * s, 2.3 * s, 4.2 * s);
      ctx.fillRect(8 * s, 1.8 * s, 2.3 * s, 3.2 * s);
      ctx.strokeRect(8 * s, 1.8 * s, 2.3 * s, 3.2 * s);
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(-4.5 * s, 0, 2.1 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bomb': {
      ctx.beginPath();
      ctx.arc(-0.5 * s, 2.2 * s, 7.8 * s, 0, Math.PI * 2);
      fillStroke(primaryColor);
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.arc(-3.2 * s, -0.5 * s, 2.3 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(2.5 * s, -4.8 * s);
      ctx.quadraticCurveTo(6.5 * s, -9.5 * s, 9.2 * s, -7.8 * s);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.2 * s;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(9.5 * s, -7.8 * s, 2.6 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'battery': {
      ctx.beginPath();
      ctx.roundRect(-3.5 * s, -10.5 * s, 7 * s, 3 * s, 1 * s);
      fillStroke('#94A3B8');
      ctx.beginPath();
      ctx.roundRect(-7 * s, -7.8 * s, 14 * s, 17.8 * s, 2.2 * s);
      fillStroke('#1E293B');
      ctx.fillStyle = primaryColor;
      ctx.fillRect(-4.6 * s, -4.2 * s, 9.2 * s, 3.6 * s);
      ctx.fillRect(-4.6 * s, 0.8 * s, 9.2 * s, 3.6 * s);
      ctx.fillRect(-4.6 * s, 5.4 * s, 9.2 * s, 2.8 * s);
      break;
    }

    case 'magnet': {
      ctx.beginPath();
      ctx.arc(0, -1 * s, 8 * s, Math.PI, 0, false);
      ctx.lineTo(8 * s, 7.5 * s);
      ctx.lineTo(3.5 * s, 7.5 * s);
      ctx.lineTo(3.5 * s, -1 * s);
      ctx.arc(0, -1 * s, 3.5 * s, 0, Math.PI, true);
      ctx.lineTo(-3.5 * s, 7.5 * s);
      ctx.lineTo(-8 * s, 7.5 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-8 * s, 4.2 * s, 4.5 * s, 3.3 * s);
      ctx.fillRect(3.5 * s, 4.2 * s, 4.5 * s, 3.3 * s);
      break;
    }

    case 'crown': {
      ctx.beginPath();
      ctx.moveTo(-9 * s, 7.2 * s);
      ctx.lineTo(-9.5 * s, -4.5 * s);
      ctx.lineTo(-4 * s, 1 * s);
      ctx.lineTo(0, -8.5 * s);
      ctx.lineTo(4 * s, 1 * s);
      ctx.lineTo(9.5 * s, -4.5 * s);
      ctx.lineTo(9 * s, 7.2 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, 3.4 * s, 2 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'dice': {
      ctx.beginPath();
      ctx.roundRect(-8.5 * s, -8.5 * s, 17 * s, 17 * s, 3 * s);
      fillStroke(primaryColor);
      ctx.fillStyle = '#FFFFFF';
      for (const [px, py] of [
        [-4, -4],
        [4, -4],
        [0, 0],
        [-4, 4],
        [4, 4],
      ]) {
        ctx.beginPath();
        ctx.arc(px * s, py * s, 1.65 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'skull': {
      ctx.beginPath();
      ctx.arc(0, -2.5 * s, 7.6 * s, Math.PI * 0.85, Math.PI * 2.15);
      ctx.lineTo(5.2 * s, 4.5 * s);
      ctx.lineTo(4.2 * s, 9.2 * s);
      ctx.lineTo(-4.2 * s, 9.2 * s);
      ctx.lineTo(-5.2 * s, 4.5 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(-2.8 * s, -1.8 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.arc(2.8 * s, -1.8 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-1.1 * s, 2 * s, 2.2 * s, 2.2 * s);
      ctx.fillRect(-2.5 * s, 6.2 * s, 1.2 * s, 2.8 * s);
      ctx.fillRect(1.3 * s, 6.2 * s, 1.2 * s, 2.8 * s);
      break;
    }

    case 'droplet': {
      ctx.beginPath();
      ctx.moveTo(0, -10.5 * s);
      ctx.bezierCurveTo(7.5 * s, -1.5 * s, 8.8 * s, 5 * s, 6.2 * s, 8.2 * s);
      ctx.quadraticCurveTo(0, 11.8 * s, -6.2 * s, 8.2 * s);
      ctx.bezierCurveTo(-8.8 * s, 5 * s, -7.5 * s, -1.5 * s, 0, -10.5 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.arc(-2.6 * s, 2.8 * s, 2.1 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'layers': {
      // Stacked isometric armor plates
      for (const dy of [5.5, 0, -5.5]) {
        ctx.beginPath();
        ctx.moveTo(0, (dy - 4.2) * s);
        ctx.lineTo(9.5 * s, dy * s);
        ctx.lineTo(0, (dy + 4.2) * s);
        ctx.lineTo(-9.5 * s, dy * s);
        ctx.closePath();
        fillStroke(dy < 0 ? hi : dy === 0 ? primaryColor : lo);
      }
      break;
    }

    case 'orbit': {
      // Glowing orbital rings + core
      ctx.beginPath();
      ctx.ellipse(0, 0, 10 * s, 4.2 * s, -0.55, 0, Math.PI * 2);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 4.2 * s;
      ctx.stroke();
      ctx.strokeStyle = hi;
      ctx.lineWidth = 1.9 * s;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 10 * s, 4.2 * s, 0.55, 0, Math.PI * 2);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 4.2 * s;
      ctx.stroke();
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 1.9 * s;
      ctx.stroke();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = Math.max(1.5, 2.1 * s);
      ctx.beginPath();
      ctx.arc(0, 0, 4.2 * s, 0, Math.PI * 2);
      fillStroke(primaryColor);
      break;
    }

    case 'sparkles': {
      const draw4Star = (cx: number, cy: number, r: number, fill: string) => {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const rad = (i % 2 === 0 ? r : r * 0.34) * s;
          const px = cx * s + Math.cos(a) * rad;
          const py = cy * s + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        fillStroke(fill);
      };
      draw4Star(-2.2, -1.2, 8.2, primaryColor);
      draw4Star(6.2, 5.2, 4.8, hi);
      break;
    }

    case 'feather': {
      ctx.rotate(-0.65);
      ctx.beginPath();
      ctx.moveTo(0, -10.5 * s);
      ctx.quadraticCurveTo(6.5 * s, -4.5 * s, 4.8 * s, 4.5 * s);
      ctx.lineTo(0, 9.5 * s);
      ctx.lineTo(-4.8 * s, 4.5 * s);
      ctx.quadraticCurveTo(-6.5 * s, -4.5 * s, 0, -10.5 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.strokeStyle = hi;
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.moveTo(0, -8 * s);
      ctx.lineTo(0, 10.5 * s);
      ctx.stroke();
      break;
    }

    case 'wings': {
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        ctx.beginPath();
        ctx.moveTo(1.2 * s, 2.5 * s);
        ctx.quadraticCurveTo(4.5 * s, -9.5 * s, 10.5 * s, -7.2 * s);
        ctx.quadraticCurveTo(9 * s, -1.2 * s, 5.5 * s, 1 * s);
        ctx.quadraticCurveTo(8 * s, 2.5 * s, 4 * s, 5.5 * s);
        ctx.quadraticCurveTo(2.2 * s, 6.5 * s, 1.2 * s, 2.5 * s);
        ctx.closePath();
        fillStroke(primaryColor);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 1.5 * s, 3 * s, 0, Math.PI * 2);
      fillStroke(hi);
      break;
    }

    case 'gear': {
      const teeth = 8;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i * Math.PI) / teeth;
        const r = (i % 2 === 0 ? 10 : 7) * s;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.beginPath();
      ctx.arc(0, 0, 3.6 * s, 0, Math.PI * 2);
      fillStroke('#0F172A');
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.arc(-2 * s, -4.5 * s, 1.5 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'eye': {
      ctx.beginPath();
      ctx.moveTo(-10 * s, 0);
      ctx.quadraticCurveTo(0, -9.5 * s, 10 * s, 0);
      ctx.quadraticCurveTo(0, 9.5 * s, -10 * s, 0);
      ctx.closePath();
      fillStroke('#F8FAFC');
      ctx.beginPath();
      ctx.arc(0, 0, 4.5 * s, 0, Math.PI * 2);
      fillStroke(primaryColor);
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(0, 0, 2 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'gem': {
      ctx.beginPath();
      ctx.moveTo(-5.5 * s, -8.5 * s);
      ctx.lineTo(5.5 * s, -8.5 * s);
      ctx.lineTo(9.8 * s, -2.5 * s);
      ctx.lineTo(0, 10 * s);
      ctx.lineTo(-9.8 * s, -2.5 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.beginPath();
      ctx.moveTo(-5.5 * s, -8.5 * s);
      ctx.lineTo(-3.5 * s, -2.5 * s);
      ctx.lineTo(3.5 * s, -2.5 * s);
      ctx.lineTo(5.5 * s, -8.5 * s);
      ctx.closePath();
      ctx.fillStyle = hi;
      ctx.fill();
      break;
    }

    case 'rocket': {
      ctx.rotate(-0.72);
      ctx.beginPath();
      ctx.moveTo(10.5 * s, 0);
      ctx.lineTo(4 * s, -4.2 * s);
      ctx.lineTo(-8.5 * s, -4.2 * s);
      ctx.lineTo(-11 * s, -7.5 * s);
      ctx.lineTo(-10 * s, -3 * s);
      ctx.lineTo(-10 * s, 3 * s);
      ctx.lineTo(-11 * s, 7.5 * s);
      ctx.lineTo(-8.5 * s, 4.2 * s);
      ctx.lineTo(4 * s, 4.2 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-4 * s, -2.5 * s, 7 * s, 5 * s);
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(-10.5 * s, 0, 2.4 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'compass': {
      ctx.beginPath();
      ctx.arc(0, 0, 9.2 * s, 0, Math.PI * 2);
      fillStroke('#0F172A');
      ctx.beginPath();
      ctx.moveTo(0, -7.5 * s);
      ctx.lineTo(2.8 * s, 0);
      ctx.lineTo(-2.8 * s, 0);
      ctx.closePath();
      fillStroke('#EF4444');
      ctx.beginPath();
      ctx.moveTo(0, 7.5 * s);
      ctx.lineTo(2.8 * s, 0);
      ctx.lineTo(-2.8 * s, 0);
      ctx.closePath();
      fillStroke(primaryColor);
      break;
    }

    case 'anvil': {
      ctx.beginPath();
      ctx.moveTo(-10 * s, -5 * s);
      ctx.lineTo(10 * s, -5 * s);
      ctx.lineTo(7 * s, 0.5 * s);
      ctx.lineTo(4.5 * s, 0.5 * s);
      ctx.lineTo(6.5 * s, 7.5 * s);
      ctx.lineTo(-6.5 * s, 7.5 * s);
      ctx.lineTo(-4.5 * s, 0.5 * s);
      ctx.lineTo(-7.5 * s, 0.5 * s);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.fillStyle = hi;
      ctx.fillRect(-6 * s, -3.8 * s, 12 * s, 1.8 * s);
      break;
    }

    case 'anchor': {
      ctx.beginPath();
      ctx.arc(0, -7.5 * s, 2.6 * s, 0, Math.PI * 2);
      fillStroke(primaryColor);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 4.6 * s;
      ctx.beginPath();
      ctx.moveTo(0, -4.8 * s);
      ctx.lineTo(0, 8.5 * s);
      ctx.moveTo(-5.5 * s, -2 * s);
      ctx.lineTo(5.5 * s, -2 * s);
      ctx.moveTo(-7.5 * s, 3.5 * s);
      ctx.quadraticCurveTo(0, 11.5 * s, 7.5 * s, 3.5 * s);
      ctx.stroke();
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 2.2 * s;
      ctx.stroke();
      break;
    }

    case 'flask': {
      ctx.beginPath();
      ctx.moveTo(-3 * s, -10.5 * s);
      ctx.lineTo(3 * s, -10.5 * s);
      ctx.lineTo(3 * s, -4.8 * s);
      ctx.lineTo(8.5 * s, 5.8 * s);
      ctx.quadraticCurveTo(8.8 * s, 10 * s, 4.5 * s, 10 * s);
      ctx.lineTo(-4.5 * s, 10 * s);
      ctx.quadraticCurveTo(-8.8 * s, 10 * s, -8.5 * s, 5.8 * s);
      ctx.lineTo(-3 * s, -4.8 * s);
      ctx.closePath();
      fillStroke('#334155');
      ctx.beginPath();
      ctx.moveTo(-5.8 * s, 2 * s);
      ctx.lineTo(5.8 * s, 2 * s);
      ctx.lineTo(7 * s, 6.2 * s);
      ctx.quadraticCurveTo(6.8 * s, 8.6 * s, 4 * s, 8.6 * s);
      ctx.lineTo(-4 * s, 8.6 * s);
      ctx.quadraticCurveTo(-6.8 * s, 8.6 * s, -7 * s, 6.2 * s);
      ctx.closePath();
      ctx.fillStyle = primaryColor;
      ctx.fill();
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.arc(-2 * s, 5.2 * s, 1.6 * s, 0, Math.PI * 2);
      ctx.arc(2.5 * s, 6.5 * s, 1.1 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'chip': {
      ctx.beginPath();
      ctx.roundRect(-7.2 * s, -7.2 * s, 14.4 * s, 14.4 * s, 2 * s);
      fillStroke('#1E293B');
      ctx.fillStyle = primaryColor;
      ctx.fillRect(-4 * s, -4 * s, 8 * s, 8 * s);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.4 * s;
      for (const p of [-4, 0, 4]) {
        ctx.beginPath();
        ctx.moveTo(p * s, -7.5 * s);
        ctx.lineTo(p * s, -10.2 * s);
        ctx.moveTo(p * s, 7.5 * s);
        ctx.lineTo(p * s, 10.2 * s);
        ctx.moveTo(-7.5 * s, p * s);
        ctx.lineTo(-10.2 * s, p * s);
        ctx.moveTo(7.5 * s, p * s);
        ctx.lineTo(10.2 * s, p * s);
        ctx.stroke();
      }
      break;
    }

    case 'vortex': {
      ctx.beginPath();
      ctx.arc(0, 0, 9.2 * s, 0, Math.PI * 2);
      fillStroke(lo);
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 2.2 * s;
      for (let arm = 0; arm < 3; arm++) {
        const base = (arm * Math.PI * 2) / 3;
        ctx.beginPath();
        for (let t = 0; t <= 12; t++) {
          const r = (t / 12) * 8 * s;
          const a = base + t * 0.28;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (t === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.arc(0, 0, 2.5 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'hourglass': {
      ctx.beginPath();
      ctx.roundRect(-7.5 * s, -10 * s, 15 * s, 2.8 * s, 1 * s);
      fillStroke('#F59E0B');
      ctx.beginPath();
      ctx.roundRect(-7.5 * s, 7.2 * s, 15 * s, 2.8 * s, 1 * s);
      fillStroke('#F59E0B');
      ctx.beginPath();
      ctx.moveTo(-5.8 * s, -7.2 * s);
      ctx.lineTo(5.8 * s, -7.2 * s);
      ctx.lineTo(1.2 * s, 0);
      ctx.lineTo(5.8 * s, 7.2 * s);
      ctx.lineTo(-5.8 * s, 7.2 * s);
      ctx.lineTo(-1.2 * s, 0);
      ctx.closePath();
      fillStroke(primaryColor);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(-3.4 * s, 5.8 * s);
      ctx.lineTo(3.4 * s, 5.8 * s);
      ctx.lineTo(0, 1.8 * s);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'biohazard': {
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
        const cx = Math.cos(a) * 4.4 * s;
        const cy = Math.sin(a) * 4.4 * s;
        ctx.beginPath();
        ctx.arc(cx, cy, 4.6 * s, 0, Math.PI * 2);
        fillStroke(primaryColor);
      }
      ctx.beginPath();
      ctx.arc(0, 0, 2.6 * s, 0, Math.PI * 2);
      fillStroke(OUTLINE);
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.arc(0, 0, 1.3 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  // Subtle deterministic rarity jewel sparkle on epic/legendary artifacts
  if (rarity === 'legendary' || rarity === 'epic') {
    const corner = itemId % 2 === 0 ? 1 : -1;
    ctx.fillStyle = rim;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.arc(corner * 7.5 * s, -7.5 * s, 2.3 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

const spriteCache = new Map<string, string>();

/**
 * Generates and caches a crisp 40×40 transparent PNG data URL for any Roguelite item,
 * guaranteeing identical visuals between floor pedestals, shops, and the right-side HUD.
 */
export function getItemSpriteDataUrl(
  item: Pick<RogueliteItem, 'id' | 'icon' | 'color' | 'rarity'>
): string {
  const key = `${item.id}:${item.icon}:${item.color}:${item.rarity}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 40;
  canvas.height = 40;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  drawOutlinedItemSprite(ctx, item.icon, item.color, 20, 20, 28, item.id, item.rarity);
  const url = canvas.toDataURL('image/png');
  spriteCache.set(key, url);
  return url;
}
