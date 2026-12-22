import React, { useEffect, useRef } from 'react';
import { drawDetailedTank } from '../game/battlefieldArt';
import { RogueliteHeroId } from '../game/rogueliteHeroes';
import { BASE_CLASSIC_DAMAGE, getTankClass, GraphicsMode, TankClassId } from '../game/tankClasses';

interface TankPreviewCardProps {
  tankId: TankClassId;
  heroId?: RogueliteHeroId;
  graphicsMode?: GraphicsMode;
  className?: string;
  titleOverride?: string;
  descOverride?: string;
  accentOverride?: string;
  darkAccentOverride?: string;
  hpLabelOverride?: string;
  passiveBadge?: { name: string; desc: string };
  statsOverride?: { speed: string; damage: string; fireRate: string };
}

export const TankPreviewCard: React.FC<TankPreviewCardProps> = ({
  tankId,
  heroId,
  graphicsMode,
  className = '',
  titleOverride,
  descOverride,
  accentOverride,
  darkAccentOverride,
  hpLabelOverride,
  passiveBadge,
  statsOverride,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tankIdRef = useRef<TankClassId>(tankId);
  const heroIdRef = useRef<RogueliteHeroId | undefined>(heroId);
  const themeRef = useRef<GraphicsMode | undefined>(graphicsMode);
  const accentRef = useRef<string | undefined>(accentOverride);
  const darkAccentRef = useRef<string | undefined>(darkAccentOverride);
  const shotClockRef = useRef<number>(0);

  // Synchronously sync refs during render so switching Roguelite heroes or Classic tanks updates immediately on the very next frame
  if (tankIdRef.current !== tankId || heroIdRef.current !== heroId) {
    tankIdRef.current = tankId;
    heroIdRef.current = heroId;
    shotClockRef.current = 0;
  }
  themeRef.current = graphicsMode;
  accentRef.current = accentOverride;
  darkAccentRef.current = darkAccentOverride;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const h = 86;
    let w = Math.max(220, Math.round(canvas.clientWidth || 260));
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const syncCanvasSize = () => {
      const nextW = Math.max(220, Math.round(canvas.clientWidth || 260));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(nextW * nextDpr) || canvas.height !== Math.round(h * nextDpr)) {
        w = nextW;
        dpr = nextDpr;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
    };

    syncCanvasSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncCanvasSize) : null;
    ro?.observe(canvas);

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let lastNow = performance.now();
    let globalClock = 0;

    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      if (!reducedMotion) {
        globalClock += dt;
        shotClockRef.current += dt;
      }

      const t = shotClockRef.current;
      const cur = getTankClass(tankIdRef.current);
      const drawAccent = accentRef.current ?? cur.accent;
      const drawDarkAccent = darkAccentRef.current ?? cur.darkAccent;
      const isGrim =
        themeRef.current === 'grim' ||
        (themeRef.current === undefined &&
          typeof document !== 'undefined' &&
          document.documentElement.classList.contains('grim-mode'));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Theme-synced backdrop
      if (isGrim) {
        const bgGrad = ctx.createRadialGradient(w * 0.45, h * 0.5, 8, w * 0.5, h * 0.5, w * 0.72);
        bgGrad.addColorStop(0, '#18222e');
        bgGrad.addColorStop(1, '#0c121a');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        // Tactical dark grid
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += 22) {
          ctx.beginPath();
          ctx.moveTo(x + 0.5, 0);
          ctx.lineTo(x + 0.5, h);
          ctx.stroke();
        }
        for (let y = 0; y <= h; y += 22) {
          ctx.beginPath();
          ctx.moveTo(0, y + 0.5);
          ctx.lineTo(w, y + 0.5);
          ctx.stroke();
        }
      } else {
        // Classic graph-paper blueprint backdrop
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += 20) {
          ctx.beginPath();
          ctx.moveTo(x + 0.5, 0);
          ctx.lineTo(x + 0.5, h);
          ctx.stroke();
        }
        for (let y = 0; y <= h; y += 20) {
          ctx.beginPath();
          ctx.moveTo(0, y + 0.5);
          ctx.lineTo(w, y + 0.5);
          ctx.stroke();
        }
      }

      const tx = 48;
      const ty = h / 2 + 1;
      const wallX = w - 26;
      const travelSpan = Math.max(84, wallX - tx - 26);
      const hero = heroIdRef.current;
      const mech = hero ? undefined : cur.attackMechanic;
      const isLobPreview = hero ? hero === 'gunner' : cur.lobbing && mech !== 'cloaked_mine';
      const isMinePreview = hero ? false : cur.mineLayer || mech === 'cloaked_mine';

      // Right target/ricochet wall for direct-fire classes
      if (!isLobPreview && !isMinePreview) {
        if (isGrim) {
          ctx.fillStyle = '#2c3746';
          ctx.fillRect(wallX, 12, 10, h - 24);
          ctx.strokeStyle = '#6b7042';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(wallX + 0.5, 12.5, 9, h - 25);
        } else {
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(wallX, 12, 9, h - 24);
        }
      }

      // Smooth eased firing cycle
      const cycleDur = 1.48;
      const cycle = reducedMotion ? 0.35 : (t % cycleDur) / cycleDur;
      const recoilRaw = cycle < 0.16 ? 1 - cycle / 0.16 : 0;
      const recoil = recoilRaw > 0 ? Math.pow(recoilRaw, 2.2) * 5.2 : 0;
      const muzzleFlash = cycle < 0.085 ? 1 - cycle / 0.085 : 0;

      // Subtle smooth engine bob & aligned turret aim
      const idleBob = reducedMotion ? 0 : Math.sin(globalClock * 4.2) * 0.55;
      const turretAng = cur.hasRotatingTurret
        ? cur.homing
          ? -0.06 + Math.sin(globalClock * 1.6) * 0.04
          : Math.sin(globalClock * 1.5) * 0.035
        : 0;

      const shellStroke = isGrim ? '#020617' : '#111111';
      const muzzleX = tx + Math.cos(turretAng) * (22 - recoil * 0.45);
      const muzzleY = ty + idleBob + Math.sin(turretAng) * (22 - recoil * 0.45);

      // Animated attack example per Roguelite hero or Classic tank class
      ctx.save();
      if (hero === 'chemist') {
        // Хімік: Acid corrosive capsules + toxic splash
        const p = Math.min(1, cycle * 1.25);
        const px = muzzleX + p * (wallX - muzzleX - 6);
        const py = muzzleY + p * (ty - muzzleY);
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = '#15803D';
        ctx.strokeStyle = '#052E16';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(-6.5, -3.8, 13, 7.6, 3.8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#86EFAC';
        ctx.beginPath();
        ctx.arc(2.2, -0.8, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (cycle > 0.72) {
          const bp = (cycle - 0.72) / 0.28;
          ctx.fillStyle = `rgba(34, 197, 94, ${(1 - bp) * 0.42})`;
          ctx.strokeStyle = `rgba(74, 222, 128, ${1 - bp})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(wallX - 5, ty, 5 + bp * 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (hero === 'mole') {
        // Крот: Heavy sapper shell + blast + armed mine charge on lane
        const hitX = wallX - 6;
        if (cycle < 0.7) {
          const p = cycle / 0.7;
          const px = muzzleX + p * (hitX - muzzleX);
          ctx.fillStyle = '#F59E0B';
          ctx.strokeStyle = shellStroke;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px, ty, 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          const p = (cycle - 0.7) / 0.3;
          ctx.strokeStyle = `rgba(249, 115, 22, ${1 - p})`;
          ctx.fillStyle = `rgba(234, 179, 8, ${(1 - p) * 0.32})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(hitX, ty, 6 + p * 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Pulsing sapper mine beside lane
        const mx = tx + 76;
        const my = ty + 20;
        const pulse = 0.5 + 0.5 * Math.sin(globalClock * 10);
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.22 + pulse * 0.26})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(mx, my, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = shellStroke;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(mx, my, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pulse > 0.5 ? '#EF4444' : '#FACC15';
        ctx.beginPath();
        ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (hero === 'herald') {
        // Вісник: Fast scout tracer rounds
        for (let i = 0; i < 4; i++) {
          const p = (globalClock * 2.1 + i / 4) % 1;
          const px = muzzleX + p * (wallX - muzzleX - 5);
          const py = muzzleY + Math.sin(i * 1.9) * 2.4 * p;
          ctx.fillStyle = '#06B6D4';
          ctx.beginPath();
          ctx.ellipse(px, py, 5.6, 2.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ECFEFF';
          ctx.beginPath();
          ctx.ellipse(px + 1.4, py, 2.5, 1.1, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (hero === 'ghost') {
        // Привид: Spectral phase bolt passing right through a regular wall
        const midWallX = tx + travelSpan * 0.48;
        ctx.fillStyle = isGrim ? '#334155' : '#475569';
        ctx.fillRect(midWallX - 4, ty - 19, 8, 38);
        const p = Math.min(1, cycle * 1.15);
        const px = muzzleX + p * (wallX - muzzleX - 4);
        ctx.save();
        ctx.shadowColor = '#A855F7';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#A855F7';
        ctx.strokeStyle = '#F5F3FF';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, ty, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (hero === 'bulldozer') {
        // Бульдозер: Heavy armor-piercing sabot slug
        const p = Math.min(1, cycle * 1.18);
        const px = muzzleX + p * (wallX - muzzleX - 6);
        ctx.save();
        ctx.translate(px, ty);
        ctx.fillStyle = '#E2E8F0';
        ctx.strokeStyle = shellStroke;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(1.5, -4);
        ctx.lineTo(-7, -2.6);
        ctx.lineTo(-7, 2.6);
        ctx.lineTo(1.5, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#EA580C';
        ctx.fillRect(-4.5, -1.4, 6.5, 2.8);
        ctx.restore();
      } else if (hero === 'magnet') {
        // Магніт: Dual golden shells
        for (const oy of [-5.2, 5.2]) {
          const px = muzzleX + cycle * (wallX - muzzleX - 5);
          const py = muzzleY + oy;
          ctx.fillStyle = '#EAB308';
          ctx.strokeStyle = shellStroke;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(px, py, 3.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (hero === 'vanguard') {
        // Авангард: Classic blue ricochet shell
        const r = 4.2;
        const hitX = wallX - r;
        let px = muzzleX;
        let py = muzzleY;
        if (cycle < 0.6) {
          const p = cycle / 0.6;
          px = muzzleX + p * (hitX - muzzleX);
          py = muzzleY + p * (ty - muzzleY);
        } else {
          const p = (cycle - 0.6) / 0.4;
          px = hitX - p * 64;
          py = ty - p * 26;
        }
        ctx.fillStyle = '#2563EB';
        ctx.strokeStyle = shellStroke;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (isLobPreview) {
        // Lobbing over a regular low wall (Mortar / Miner / Gunner)
        const ex = isMinePreview ? Math.min(w - 58, tx + 132) : Math.min(w - 40, tx + 158);
        const midX = (tx + 14 + ex) / 2;
        const midY = 6;

        // Draw a regular low wall obstacle in the middle so "shooting over regular walls" is unmistakable!
        const lowWallX = midX - 5;
        ctx.fillStyle = isGrim ? '#334155' : '#475569';
        ctx.fillRect(lowWallX, ty - 17, 10, 34);
        ctx.strokeStyle = isGrim ? '#64748B' : '#1E293B';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(lowWallX + 0.5, ty - 16.5, 9, 33);

        ctx.strokeStyle = isMinePreview ? 'rgba(234, 179, 8, 0.65)' : 'rgba(249, 115, 22, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(tx + 14, ty);
        ctx.quadraticCurveTo(midX, midY, ex, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        if (cycle < 0.72) {
          const p = cycle / 0.72;
          const inv = 1 - p;
          const px = inv * inv * (tx + 14) + 2 * inv * p * midX + p * p * ex;
          const py = inv * inv * ty + 2 * inv * p * midY + p * p * ty;
          // Ground shadow under arcing shell
          const sx = tx + 14 + p * (ex - tx - 14);
          ctx.fillStyle = isGrim ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.16)';
          ctx.beginPath();
          ctx.ellipse(sx, ty + 6, 5.5 - Math.sin(p * Math.PI) * 1.6, 2.4, 0, 0, Math.PI * 2);
          ctx.fill();

          if (isMinePreview) {
            ctx.fillStyle = '#334155';
            ctx.strokeStyle = shellStroke;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(px, py, 5.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#FACC15';
            ctx.beginPath();
            ctx.arc(px, py, 2.1, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Finned artillery mortar shell
            const txDx = 2 * inv * (midX - (tx + 14)) + 2 * p * (ex - midX);
            const txDy = 2 * inv * (midY - ty) + 2 * p * (ty - midY);
            const ang = Math.atan2(txDy, txDx);
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(ang);
            ctx.fillStyle = '#1E293B';
            ctx.strokeStyle = shellStroke;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.ellipse(0, 0, 6.2, 3.9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#F97316';
            ctx.beginPath();
            ctx.arc(4.4, 0, 2.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        } else if (isMinePreview) {
          const pulse = 0.5 + 0.5 * Math.sin(globalClock * 12);
          ctx.strokeStyle = `rgba(239, 68, 68, ${0.28 + pulse * 0.35})`;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(ex, ty, 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = shellStroke;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(ex, ty, 6.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = pulse > 0.5 ? '#EF4444' : '#FACC15';
          ctx.beginPath();
          ctx.arc(ex, ty, 2.7, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const p = (cycle - 0.72) / 0.28;
          ctx.strokeStyle = `rgba(249, 115, 22, ${1 - p})`;
          ctx.fillStyle = `rgba(249, 115, 22, ${(1 - p) * 0.36})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ex, ty, 7 + p * 23, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (cur.laserBeam) {
        const firing = cycle < 0.36;
        const endY = ty - 6;
        if (firing) {
          const alpha = Math.pow(1 - cycle / 0.36, 1.3);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.globalAlpha = alpha * 0.42;
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 11 * alpha;
          ctx.beginPath();
          ctx.moveTo(muzzleX, muzzleY);
          ctx.lineTo(wallX, endY);
          ctx.lineTo(wallX - 66, 12);
          ctx.stroke();

          ctx.globalAlpha = alpha;
          ctx.lineWidth = 3.2 * alpha;
          ctx.beginPath();
          ctx.moveTo(muzzleX, muzzleY);
          ctx.lineTo(wallX, endY);
          ctx.lineTo(wallX - 66, 12);
          ctx.stroke();

          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.3 * alpha;
          ctx.beginPath();
          ctx.moveTo(muzzleX, muzzleY);
          ctx.lineTo(wallX, endY);
          ctx.lineTo(wallX - 66, 12);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else {
          ctx.strokeStyle = isGrim ? 'rgba(52, 211, 153, 0.45)' : 'rgba(16, 185, 129, 0.5)';
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(muzzleX, muzzleY);
          ctx.lineTo(wallX, endY);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else if (cur.homing) {
        const ex = wallX - 24;
        const ey = 25;
        if (cycle < 0.72) {
          const p = cycle / 0.72;
          for (let s = 7; s >= 0; s--) {
            const sp = Math.max(0, p - s * 0.055);
            const rx = muzzleX + sp * (ex - muzzleX);
            const ry = muzzleY + Math.sin(sp * Math.PI) * 14 - sp * sp * (muzzleY - ey);
            ctx.fillStyle =
              s === 0
                ? '#F97316'
                : isGrim
                  ? `rgba(148, 163, 184, ${0.42 - s * 0.04})`
                  : `rgba(100, 116, 139, ${0.38 - s * 0.035})`;
            ctx.beginPath();
            ctx.arc(rx, ry, s === 0 ? 3.4 : 2.3 + s * 0.35, 0, Math.PI * 2);
            ctx.fill();
          }
          const rx = muzzleX + p * (ex - muzzleX);
          const ry = muzzleY + Math.sin(p * Math.PI) * 14 - p * p * (muzzleY - ey);
          ctx.fillStyle = '#F43F5E';
          ctx.strokeStyle = shellStroke;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(rx, ry, 4.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          const p = (cycle - 0.72) / 0.28;
          ctx.strokeStyle = `rgba(244, 63, 94, ${1 - p})`;
          ctx.fillStyle = `rgba(249, 115, 22, ${(1 - p) * 0.35})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ex, ey, 6 + p * 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.strokeStyle = isGrim ? 'rgba(248, 113, 113, 0.85)' : '#DC2626';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ex, ey, 7, 0, Math.PI * 2);
        ctx.moveTo(ex - 10, ey);
        ctx.lineTo(ex + 10, ey);
        ctx.moveTo(ex, ey - 10);
        ctx.lineTo(ex, ey + 10);
        ctx.stroke();
      } else if (cur.laserSight) {
        ctx.strokeStyle = isGrim ? 'rgba(167, 139, 250, 0.72)' : 'rgba(124, 58, 237, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([8, 4, 2, 4]);
        ctx.beginPath();
        ctx.moveTo(muzzleX, muzzleY);
        ctx.lineTo(wallX, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        const p = Math.min(1, cycle * 1.15);
        const bx = muzzleX + p * (wallX - muzzleX - 3);
        const by = muzzleY + p * (ty - muzzleY);
        ctx.fillStyle = isGrim ? '#A78BFA' : '#7C3AED';
        ctx.beginPath();
        ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (cur.incendiary) {
        for (let i = 0; i < 14; i++) {
          const p = (globalClock * 1.85 + i / 14) % 1;
          const ang = turretAng + Math.sin(i * 2.3 + p * 4.5) * 0.17;
          const dist = p * Math.min(138, travelSpan * 0.85);
          const px = muzzleX + Math.cos(ang) * dist;
          const py = muzzleY + Math.sin(ang) * dist;
          const fr = 4 + p * 10;
          const grad = ctx.createRadialGradient(px, py, 1, px, py, fr);
          grad.addColorStop(0, `rgba(254, 240, 138, ${0.92 * (1 - p)})`);
          grad.addColorStop(0.5, `rgba(249, 115, 22, ${0.82 * (1 - p)})`);
          grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, fr, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (cur.pelletCount && cur.pelletCount > 1) {
        const count = cur.pelletCount;
        const spread = cur.pelletSpread ?? 0.4;
        for (let i = 0; i < count; i++) {
          const frac = i / (count - 1) - 0.5;
          const ang = turretAng + frac * spread;
          const dist = Math.min(travelSpan * 0.9, cycle * travelSpan * 1.25);
          const px = muzzleX + Math.cos(ang) * dist;
          const py = muzzleY + Math.sin(ang) * dist;
          ctx.fillStyle = cur.accent;
          ctx.globalAlpha = Math.max(0.15, 1 - cycle * 0.85);
          ctx.beginPath();
          ctx.arc(px, py, 3.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (cur.visualArchetype === 'gatling') {
        // Smooth continuous glowing tracer stream (synced 1:1 with in-game gatling)
        for (let i = 0; i < 7; i++) {
          const p = (globalClock * 2.5 + i / 7) % 1;
          const spreadY = Math.sin(i * 2.15) * 5.2 * p;
          const px = muzzleX + p * (wallX - muzzleX - 4);
          const py = muzzleY + Math.sin(turretAng) * (px - muzzleX) + spreadY;
          ctx.fillStyle = cur.accent;
          ctx.beginPath();
          ctx.ellipse(px, py, 5.2, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF9C3';
          ctx.beginPath();
          ctx.ellipse(px + 1.2, py, 2.4, 1.0, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (cur.dualBarrel) {
        for (const oy of [-5.2, 5.2]) {
          const px = muzzleX + cycle * (wallX - muzzleX - 5);
          const py = muzzleY + oy;
          ctx.fillStyle = cur.accent;
          ctx.strokeStyle = shellStroke;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(px, py, 3.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (mech === 'sword_slash') {
        // Самурай: Wide katana slash arc slicing incoming bullet
        const slashProg = Math.min(1, cycle * 2.2);
        const alpha = cycle < 0.45 ? 1 - slashProg * 0.85 : 0;
        if (alpha > 0) {
          ctx.strokeStyle = `rgba(248, 250, 252, ${alpha})`;
          ctx.lineWidth = 8 * alpha;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(tx + 8, ty, 34 + slashProg * 14, -1.25, 1.25);
          ctx.stroke();
          ctx.strokeStyle = `rgba(244, 63, 94, ${alpha * 0.7})`;
          ctx.lineWidth = 3 * alpha;
          ctx.beginPath();
          ctx.arc(tx + 8, ty, 24 + slashProg * 10, -1.1, 1.1);
          ctx.stroke();
        }
      } else if (mech === 'shockwave') {
        // Титан / Грім: Expanding kinetic shockwave ring
        const p = cycle;
        ctx.strokeStyle = `rgba(56, 189, 248, ${1 - p})`;
        ctx.fillStyle = `rgba(56, 189, 248, ${(1 - p) * 0.18})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tx + 6, ty, 14 + p * 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (mech === 'boomerang') {
        // Бумеранг: Spinning returning blade
        const outP = cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2;
        const bx = muzzleX + Math.sin(outP * Math.PI * 0.5) * (wallX - muzzleX - 18);
        const by = ty + Math.sin(cycle * Math.PI * 2) * 14;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(globalClock * 16);
        ctx.strokeStyle = '#06B6D4';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, -0.7, Math.PI * 0.85);
        ctx.stroke();
        ctx.restore();
      } else if (mech === 'orbital_marker') {
        // Маркер: Fast dart + falling orbital strike sky beam
        const targetX = wallX - 28;
        if (cycle < 0.45) {
          const p = cycle / 0.45;
          const bx = muzzleX + p * (targetX - muzzleX);
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(bx, ty, 3.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const p = (cycle - 0.45) / 0.55;
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(targetX, ty, 15, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          if (p > 0.55) {
            const bp = (p - 0.55) / 0.45;
            ctx.fillStyle = `rgba(251, 191, 36, ${1 - bp})`;
            ctx.fillRect(targetX - 6 * (1 - bp), 0, 12 * (1 - bp), ty);
            ctx.strokeStyle = `rgba(249, 115, 22, ${1 - bp})`;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(targetX, ty, 8 + bp * 20, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      } else if (mech === 'buzzsaw') {
        // Пилоріз: Spinning buzzsaw front + metallic sparks
        const sx = tx + 24;
        ctx.save();
        ctx.translate(sx, ty);
        ctx.rotate(globalClock * 20);
        ctx.fillStyle = '#E2E8F0';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          const rad = k % 2 === 0 ? 11 : 6.5;
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        const discX = muzzleX + ((globalClock * 1.4) % 1) * (wallX - muzzleX - 10);
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(discX, ty, 5.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (mech === 'gravity_orb') {
        // Гравітон: Pulsing purple gravity vortex sphere
        const gx = muzzleX + Math.min(1, cycle * 1.15) * (wallX - muzzleX - 24);
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(gx, ty, 16 + Math.sin(globalClock * 12) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#581C87';
        ctx.beginPath();
        ctx.arc(gx, ty, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E9D5FF';
        ctx.beginPath();
        ctx.arc(gx, ty, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (mech === 'harpoon') {
        // Гарпун: Tethered harpoon lance
        const hx = muzzleX + (cycle < 0.65 ? (cycle / 0.65) : 1 - (cycle - 0.65) / 0.35) * (wallX - muzzleX - 12);
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(muzzleX, ty);
        ctx.lineTo(hx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(hx + 7, ty);
        ctx.lineTo(hx - 4, ty - 4.5);
        ctx.lineTo(hx - 4, ty + 4.5);
        ctx.closePath();
        ctx.fill();
      } else if (mech === 'turret_builder' || mech === 'drone_carrier') {
        // Інженер / Авіаносець: Deployed autonomous turret or orbiting drones
        for (let i = 0; i < 2; i++) {
          const ang = globalClock * 2.4 + i * Math.PI;
          const dx = mech === 'drone_carrier' ? tx + 22 + Math.cos(ang) * 18 : tx + 68 + i * 32;
          const dy = mech === 'drone_carrier' ? ty + Math.sin(ang) * 20 : ty + (i === 0 ? -15 : 15);
          ctx.fillStyle = cur.accent;
          ctx.strokeStyle = shellStroke;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(dx, dy, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          const bp = (globalClock * 2 + i * 0.5) % 1;
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(dx + 6 + bp * (wallX - dx - 10), dy, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mech === 'acid_flask') {
        // Кислотник: Acid flask + bubbling green puddle
        const fx = muzzleX + Math.min(1, cycle * 1.25) * (wallX - muzzleX - 24);
        ctx.fillStyle = '#84CC16';
        ctx.strokeStyle = '#1A2E05';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(fx, ty - Math.sin(Math.min(1, cycle * 1.25) * Math.PI) * 14, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(132, 204, 22, 0.36)';
        ctx.strokeStyle = 'rgba(163, 230, 53, 0.75)';
        ctx.beginPath();
        ctx.ellipse(wallX - 24, ty + 4, 18, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (mech === 'charge_laser' || mech === 'charge_boulder') {
        // Рейкотрон / Облоговий: Charge ring -> massive piercing bolt or boulder
        if (cycle < 0.45) {
          const cf = cycle / 0.45;
          ctx.strokeStyle = mech === 'charge_laser' ? '#38BDF8' : '#F97316';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(muzzleX + 2, ty, 4 + cf * 8, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const p = (cycle - 0.45) / 0.55;
          if (mech === 'charge_laser') {
            ctx.strokeStyle = `rgba(56, 189, 248, ${1 - p})`;
            ctx.lineWidth = 9 * (1 - p);
            ctx.beginPath();
            ctx.moveTo(muzzleX, ty);
            ctx.lineTo(wallX, ty);
            ctx.stroke();
          } else {
            const bx = muzzleX + p * (wallX - muzzleX - 6);
            ctx.fillStyle = '#78716C';
            ctx.strokeStyle = '#F97316';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(bx, ty, 8.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
      } else if (mech === 'cloaked_mine') {
        // Мінер: Cloaked pulsing mines ahead
        for (let m = 0; m < 2; m++) {
          const mx = tx + 64 + m * 46;
          const my = ty + (m === 0 ? -10 : 12);
          const alpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(globalClock * 6 + m * 2));
          ctx.fillStyle = `rgba(51, 65, 85, ${alpha + 0.2})`;
          ctx.strokeStyle = `rgba(250, 204, 21, ${alpha + 0.3})`;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(mx, my, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (mech === 'ram_shield') {
        // Титан: Glowing curved frontal energy shield + bolt
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(tx, ty, 24, -0.85, 0.85);
        ctx.stroke();
        const px = muzzleX + cycle * (wallX - muzzleX - 6);
        ctx.fillStyle = cur.accent;
        ctx.beginPath();
        ctx.arc(px, ty, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (cur.cryo) {
        const p = Math.min(1, cycle * 1.25);
        const px = muzzleX + p * (wallX - muzzleX - 5);
        ctx.fillStyle = '#06B6D4';
        ctx.strokeStyle = '#083344';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(px, ty, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (cycle > 0.72) {
          const bp = (cycle - 0.72) / 0.28;
          ctx.strokeStyle = `rgba(34, 211, 238, ${1 - bp})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(wallX - 4, ty, 5 + bp * 18, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        const r = cur.visualArchetype === 'destroyer' || cur.visualArchetype === 'juggernaut' ? 5.8 : 4.1;
        const hitX = wallX - r;
        let px = muzzleX;
        let py = muzzleY;
        if (cycle < 0.6) {
          const p = cycle / 0.6;
          px = muzzleX + p * (hitX - muzzleX);
          py = muzzleY + p * (ty - muzzleY);
        } else {
          const p = (cycle - 0.6) / 0.4;
          px = hitX - p * 64;
          py = ty - p * 26;
        }
        ctx.fillStyle = cur.visualArchetype === 'destroyer' ? '#DC2626' : cur.accent;
        ctx.strokeStyle = shellStroke;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Subtle smooth muzzle flash for ballistic classes
      if (muzzleFlash > 0 && (!cur.incendiary || hero === 'chemist') && !cur.laserBeam) {
        const fg = ctx.createRadialGradient(muzzleX, muzzleY, 1, muzzleX, muzzleY, 11 * muzzleFlash);
        fg.addColorStop(0, `rgba(254, 249, 195, ${0.85 * muzzleFlash})`);
        fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(muzzleX, muzzleY, 11 * muzzleFlash, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Subtle ground contact shadow under tank (enhances depth on grim backdrop)
      ctx.save();
      ctx.fillStyle = isGrim ? 'rgba(0, 0, 0, 0.42)' : 'rgba(15, 23, 42, 0.12)';
      ctx.beginPath();
      ctx.ellipse(tx + 2, ty + idleBob + 4, 20, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Draw actual detailed military tank model (or bespoke Roguelite hero silhouette)
      drawDetailedTank(ctx, {
        x: tx,
        y: ty + idleBob,
        hullAngle: 0,
        turretAngle: turretAng,
        radius: Math.min(18, cur.radius),
        tankClass: tankIdRef.current,
        heroId: hero,
        color: drawAccent,
        darkColor: drawDarkAccent,
        recoil,
        isPlayer: true,
        timeSec: globalClock,
        ignoreCustomDesign: true,
      });

      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, []);

  const spec = getTankClass(tankId);
  const tags: string[] = [];
  if (!spec.hasRotatingTurret) tags.push('Без башти');
  if (spec.flying) tags.push('Політ');
  if (spec.pierce) tags.push('Пробиття');
  if (spec.lobbing && !spec.mineLayer) tags.push('Навісна');
  if (spec.mineLayer) tags.push('Міни');
  if (spec.laserBeam) tags.push('Промінь');
  else if (spec.laserSight) tags.push('Лазер');
  if (spec.homing) tags.push('Самонавед.');
  if (spec.dualBarrel) tags.push('×2 дула');
  if (spec.cryo) tags.push('Сповільнює');
  if (spec.incendiary) tags.push('Підпал');
  if (spec.ramDamage > 0) tags.push('Таран');
  if ((spec.pelletCount ?? 1) > 1) tags.push(`${spec.pelletCount} дроби`);
  if (spec.attackMechanic === 'phase_dash') tags.push('Ривок');
  if (spec.attackMechanic === 'accel_ricochet') tags.push('3× Рикошет+');
  if (spec.attackMechanic === 'burst3') tags.push('Черга ×3');
  if (spec.attackMechanic === 'ram_shield') tags.push('Фронт. щит');
  if (spec.attackMechanic === 'shockwave') tags.push('Хвиля');
  if (spec.attackMechanic === 'charge_boulder') tags.push('Заряд 1.5с');
  if (spec.attackMechanic === 'charge_laser') tags.push('Рейка 1.5с');
  if (spec.attackMechanic === 'harpoon') tags.push('Гарпун');
  if (spec.attackMechanic === 'orbital_marker') tags.push('Орбіта');
  if (spec.attackMechanic === 'acid_flask') tags.push('Кислота');
  if (spec.attackMechanic === 'boomerang') tags.push('Бумеранг');
  if (spec.attackMechanic === 'sword_slash') tags.push('Меч');
  if (spec.attackMechanic === 'buzzsaw') tags.push('Пила');
  if (spec.attackMechanic === 'gravity_orb') tags.push('Гравітація');
  if (spec.attackMechanic === 'turret_builder') tags.push('Турелі');
  if (spec.attackMechanic === 'drone_carrier') tags.push('Дрони');
  if (spec.attackMechanic === 'medic_vampire') tags.push('Вампіризм');
  if (spec.attackMechanic === 'mimic') tags.push('Мімик');

  const displayAccent = accentOverride ?? spec.accent;

  return (
    <div className={`ui-card rounded-lg p-2 ${className}`}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm border border-[var(--border-btn)]"
            style={{ backgroundColor: displayAccent }}
          />
          <span className="truncate font-display text-xs font-extrabold text-[var(--text-main)]">
            {titleOverride ?? spec.name}
          </span>
        </div>
        <span className="shrink-0 font-mono text-[10px] font-bold tabular-nums text-[var(--text-muted)]">
          {hpLabelOverride ?? `${spec.classicHp} HP`}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        className="mb-1.5 block h-[86px] w-full rounded border border-[var(--border-subtle)]"
      />

      <p className="text-[10px] leading-snug text-[var(--text-muted)]">
        {descOverride ?? spec.desc}
      </p>

      {passiveBadge ? (
        <div className="mt-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subpanel)] px-2 py-1 text-[10px] leading-snug">
          <span className="font-bold text-[var(--text-main)]">Пасивка «{passiveBadge.name}»: </span>
          <span className="text-[var(--text-muted)]">{passiveBadge.desc}</span>
        </div>
      ) : (
        tags.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {tags.map((tag) => (
              <span
                key={tag}
                className="ui-badge rounded px-1.5 py-0.5 text-[9px] font-bold"
              >
                {tag}
              </span>
            ))}
          </div>
        )
      )}

      <div className="mt-1.5 grid grid-cols-3 gap-1 border-t border-[var(--border-subtle)] pt-1.5 font-mono text-[9px] font-bold tabular-nums text-[var(--text-muted)]">
        <div>ШВИД {statsOverride ? statsOverride.speed : `${Math.round(spec.classicSpeedMult * 100)}%`}</div>
        <div>ШКОД {statsOverride ? statsOverride.damage : Math.round(BASE_CLASSIC_DAMAGE * spec.damageMult)}</div>
        <div>ТЕМП {statsOverride ? statsOverride.fireRate : `${spec.fireRateMult.toFixed(1)}×`}</div>
      </div>
    </div>
  );
};
