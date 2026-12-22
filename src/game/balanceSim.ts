import { generateMaze } from './maze';
import {
  normalizeAngle,
  pointToSegmentDistSq,
  raycastWalls,
  resolveCircleWalls,
} from './physics';
import {
  BASE_CLASSIC_DAMAGE,
  getTankClass,
  setTankOverride,
  TANK_CLASSES,
  TankClassId,
  turnTowardAngle,
} from './tankClasses';
import { WallRect } from './types';

export interface SimTankStats {
  id: TankClassId;
  matches: number;
  wins: number;
  kills: number;
  deaths: number;
  damageDealt: number;
}

export interface BalanceSimReport {
  ffaDone: number;
  ffaTarget: number;
  teamsDone: number;
  teamsTarget: number;
  running: boolean;
  speedMultiplier: number;
  ffaStats: Record<TankClassId, SimTankStats>;
  teamStats: Record<TankClassId, SimTankStats>;
  elapsedMs: number;
}

interface SimTank {
  id: number;
  tankClass: TankClassId;
  teamId: number;
  x: number;
  y: number;
  angle: number;
  turretAngle: number;
  hp: number;
  maxHp: number;
  radius: number;
  alive: boolean;
  cooldown: number;
  ammo: number;
  maxAmmo: number;
  reloadTimer: number;
  slowTimer: number;
  burnTimer: number;
  burnTick: number;
  burnOwner: number;
  burnDmg: number;
  wanderAngle: number;
  wanderTimer: number;
  damageDealt: number;
  kills: number;
}

interface SimBullet {
  ownerId: number;
  ownerTeam: number;
  tankClass: TankClassId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  bounces: number;
  maxBounces: number;
  age: number;
  maxLife: number;
  pierce: boolean;
  lobbing: boolean;
  lobDuration: number;
  splashRadius: number;
  cryo: boolean;
  incendiary: boolean;
  burnDmg: number;
  homing: boolean;
  isMine: boolean;
  mineArmed: boolean;
  hitIds: Set<number>;
}

function emptyStatsMap(): Record<TankClassId, SimTankStats> {
  const map = {} as Record<TankClassId, SimTankStats>;
  for (const tc of TANK_CLASSES) {
    map[tc.id] = {
      id: tc.id,
      matches: 0,
      wins: 0,
      kills: 0,
      deaths: 0,
      damageDealt: 0,
    };
  }
  return map;
}

export function createEmptyBalanceReport(gamesPerMode = 200): BalanceSimReport {
  return {
    ffaDone: 0,
    ffaTarget: gamesPerMode,
    teamsDone: 0,
    teamsTarget: gamesPerMode,
    running: false,
    speedMultiplier: 20,
    ffaStats: emptyStatsMap(),
    teamStats: emptyStatsMap(),
    elapsedMs: 0,
  };
}

function simulateSingleMatch(mode: 'ffa' | 'teams'): {
  tanks: SimTank[];
  winnerTeam: number;
  winnerTankId: number;
} {
  const cols = 10;
  const rows = 7;
  const cellSize = 86;
  const wallT = 9;
  const maze = generateMaze(cols, rows, cellSize, wallT);
  const outerWalls: WallRect[] = [
    { x: -20, y: -20, w: maze.width + 40, h: 20, highWall: true },
    { x: -20, y: maze.height, w: maze.width + 40, h: 20, highWall: true },
    { x: -20, y: 0, w: 20, h: maze.height, highWall: true },
    { x: maze.width, y: 0, w: 20, h: maze.height, highWall: true },
  ];
  const highWalls: WallRect[] = [
    ...outerWalls,
    ...maze.walls.filter((w) => w.highWall),
  ];

  // Shuffle tank classes so every class gets balanced representation across matches
  const pool = [...TANK_CLASSES.map((c) => c.id)];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const count = 6; // 6-tank FFA or 3v3 Teams
  const tanks: SimTank[] = [];
  for (let i = 0; i < count; i++) {
    const cls = pool[i % pool.length];
    const spec = getTankClass(cls);
    const col = i % 3 === 0 ? 1 : i % 3 === 1 ? cols - 2 : Math.floor(cols / 2);
    const row = i < 3 ? 1 : rows - 2;
    const tx = (col + 0.5) * cellSize;
    const ty = (row + 0.5) * cellSize;
    const ang = Math.random() * Math.PI * 2;
    tanks.push({
      id: i,
      tankClass: cls,
      teamId: mode === 'ffa' ? i : i < 3 ? 0 : 1,
      x: tx,
      y: ty,
      angle: ang,
      turretAngle: ang,
      hp: spec.classicHp,
      maxHp: spec.classicHp,
      radius: spec.radius,
      alive: true,
      cooldown: 0.15 + Math.random() * 0.25,
      ammo: spec.classicMaxAmmo,
      maxAmmo: spec.classicMaxAmmo,
      reloadTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnTick: 0.45,
      burnOwner: -1,
      burnDmg: 2,
      wanderAngle: ang,
      wanderTimer: 0.4,
      damageDealt: 0,
      kills: 0,
    });
  }

  const bullets: SimBullet[] = [];
  const dt = 0.05; // 20 Hz fast deterministic tick (20× faster than 60fps per match)
  const maxTime = 42;
  const baseMoveSpeed = 136;
  const baseBulletSpeed = 340;
  const baseShotCooldown = 0.24;
  const baseReloadTime = 1.65;

  const dealDamage = (victim: SimTank, rawDmg: number, ownerId: number): void => {
    if (!victim.alive) return;
    const dmg = Math.max(1, Math.round(rawDmg));
    const applied = Math.min(victim.hp, dmg);
    victim.hp -= applied;
    const attacker = tanks.find((t) => t.id === ownerId);
    if (attacker && attacker.id !== victim.id) {
      if (mode === 'ffa' || attacker.teamId !== victim.teamId) {
        attacker.damageDealt += applied;
      }
    }
    if (victim.hp <= 0) {
      victim.alive = false;
      if (attacker && attacker.id !== victim.id && (mode === 'ffa' || attacker.teamId !== victim.teamId)) {
        attacker.kills += 1;
      }
    }
  };

  const triggerBlast = (b: SimBullet, bx: number, by: number): void => {
    for (const t of tanks) {
      if (!t.alive) continue;
      const dist = Math.hypot(t.x - bx, t.y - by);
      if (dist <= b.splashRadius) {
        const falloff = dist <= b.splashRadius * 0.45 ? 1.0 : 0.62;
        dealDamage(t, b.damage * falloff, b.ownerId);
      }
    }
  };

  for (let tSec = 0; tSec < maxTime; tSec += dt) {
    // Check end condition
    const alive = tanks.filter((t) => t.alive);
    if (alive.length <= 1) break;
    if (mode === 'teams') {
      const teamsAlive = new Set(alive.map((t) => t.teamId));
      if (teamsAlive.size <= 1) break;
    }

    // Update tanks
    for (const t of tanks) {
      if (!t.alive) continue;
      const spec = getTankClass(t.tankClass);
      if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);
      if (t.slowTimer > 0) t.slowTimer = Math.max(0, t.slowTimer - dt);
      if (t.burnTimer > 0) {
        t.burnTimer = Math.max(0, t.burnTimer - dt);
        t.burnTick -= dt;
        if (t.burnTick <= 0) {
          t.burnTick = 0.45;
          dealDamage(t, t.burnDmg, t.burnOwner);
          if (!t.alive) continue;
        }
      }
      if (t.ammo < t.maxAmmo) {
        t.reloadTimer += dt;
        if (t.reloadTimer >= baseReloadTime) {
          t.reloadTimer -= baseReloadTime;
          t.ammo++;
        }
      }

      // Find nearest enemy
      let target: SimTank | null = null;
      let bestDist = Infinity;
      for (const other of tanks) {
        if (!other.alive || other.id === t.id) continue;
        if (mode === 'teams' && other.teamId === t.teamId) continue;
        const d = Math.hypot(other.x - t.x, other.y - t.y);
        if (d < bestDist) {
          bestDist = d;
          target = other;
        }
      }
      if (!target) continue;

      const angToTarget = Math.atan2(target.y - t.y, target.x - t.x);
      const hasLos = !raycastWalls(
        t.x,
        t.y,
        target.x - t.x,
        target.y - t.y,
        spec.lobbing ? highWalls : maze.walls,
        4
      );

      // Move steering (close in for short-range weapons, keep spacing otherwise)
      const preferredDist = spec.incendiary ? 115 : spec.id === 'shotgun' ? 145 : 230;
      t.wanderTimer -= dt;
      if (t.wanderTimer <= 0) {
        t.wanderTimer = 0.7 + Math.random() * 0.9;
        t.wanderAngle = angToTarget + (Math.random() - 0.5) * 1.1;
      }
      const desiredMove =
        bestDist < preferredDist * 0.7
          ? angToTarget + Math.PI * 0.75
          : hasLos
            ? bestDist > preferredDist
              ? angToTarget + Math.sin(tSec * 2 + t.id) * 0.35
              : angToTarget + Math.PI * 0.5 * (t.id % 2 === 0 ? 1 : -1)
            : t.wanderAngle;

      const cryoMult = t.slowTimer > 0 ? 0.58 : 1;
      const hullTurn = spec.hullTurnSpeed * cryoMult;
      t.angle = turnTowardAngle(t.angle, desiredMove, hullTurn * dt);

      if (!spec.hasRotatingTurret) {
        t.turretAngle = turnTowardAngle(t.turretAngle, angToTarget, hullTurn * dt);
        t.angle = t.turretAngle;
      } else {
        t.turretAngle = turnTowardAngle(t.turretAngle, angToTarget, spec.turretTurnSpeed * cryoMult * dt);
      }

      const spd = baseMoveSpeed * spec.classicSpeedMult * cryoMult;
      const res = resolveCircleWalls(
        t.x + Math.cos(t.angle) * spd * dt,
        t.y + Math.sin(t.angle) * spd * dt,
        t.radius,
        maze,
        spec.flying
      );
      if (Math.hypot(res.x - t.x, res.y - t.y) < spd * dt * 0.25) {
        t.wanderAngle = Math.random() * Math.PI * 2;
      }
      t.x = res.x;
      t.y = res.y;

      // Ram damage (Juggernaut)
      if (spec.ramDamage > 0 && bestDist < t.radius + target.radius + 4 && t.cooldown <= 0) {
        dealDamage(target, spec.ramDamage, t.id);
      }

      // Fire when aimed & in effective range
      const aimDiff = Math.abs(normalizeAngle(t.turretAngle - angToTarget));
      const inRange =
        spec.incendiary ? bestDist < 195 : spec.id === 'shotgun' ? bestDist < 260 : spec.lobbing ? bestDist < (spec.lobRange ?? 360) : true;
      if (t.cooldown <= 0 && t.ammo > 0 && aimDiff < 0.28 && inRange && (hasLos || spec.homing || spec.lobbing || spec.maxBounces === 3)) {
        t.ammo -= 1;
        t.cooldown = baseShotCooldown * spec.classicCooldownMult;
        const dmg = Math.max(1, Math.round(BASE_CLASSIC_DAMAGE * spec.damageMult));

        if (spec.laserBeam) {
          // Instant laser beam with 1 wall ricochet
          let cx = t.x + Math.cos(t.turretAngle) * 24;
          let cy = t.y + Math.sin(t.turretAngle) * 24;
          let dx = Math.cos(t.turretAngle);
          let dy = Math.sin(t.turretAngle);
          const hitSet = new Set<number>();
          const bounces = Math.max(0, spec.maxBounces ?? 1);
          for (let b = 0; b <= bounces; b++) {
            const hit = raycastWalls(cx, cy, dx * 960, dy * 960, maze.walls, 2.5);
            const ex = hit ? hit.x : cx + dx * 960;
            const ey = hit ? hit.y : cy + dy * 960;
            for (const other of tanks) {
              if (!other.alive || hitSet.has(other.id)) continue;
              if (other.id === t.id && b === 0) continue;
              const dSq = pointToSegmentDistSq(other.x, other.y, cx, cy, ex, ey);
              if (dSq <= (other.radius + 5) * (other.radius + 5)) {
                hitSet.add(other.id);
                dealDamage(other, dmg, t.id);
              }
            }
            if (!hit) break;
            const dot = dx * hit.nx + dy * hit.ny;
            dx -= 2 * dot * hit.nx;
            dy -= 2 * dot * hit.ny;
            cx = hit.x + hit.nx * 1.2;
            cy = hit.y + hit.ny * 1.2;
          }
        } else {
          const pellets = spec.pelletCount ?? 1;
          const spread = spec.pelletSpread ?? 0;
          const barrels = spec.dualBarrel ? 2 : 1;
          let bSpeed = baseBulletSpeed * spec.bulletSpeedMult;
          let lobDur = 0;
          if (spec.lobbing) {
            const d = Math.max(spec.lobMinRange ?? 60, Math.min(spec.lobRange ?? 360, bestDist));
            lobDur = Math.max(0.32, Math.min(1.05, d / Math.max(180, bSpeed)));
            bSpeed = d / lobDur;
          }
          for (let br = 0; br < barrels; br++) {
            const lat = barrels === 2 ? (br === 0 ? -5.5 : 5.5) : 0;
            for (let p = 0; p < pellets; p++) {
              const frac = pellets > 1 ? p / (pellets - 1) - 0.5 : 0;
              const ang = t.turretAngle + frac * spread + (Math.random() - 0.5) * (spread > 0 ? 0.05 : 0);
              const sx = t.x + Math.cos(ang) * 26 - Math.sin(ang) * lat;
              const sy = t.y + Math.sin(ang) * 26 + Math.cos(ang) * lat;
              bullets.push({
                ownerId: t.id,
                ownerTeam: t.teamId,
                tankClass: t.tankClass,
                x: sx,
                y: sy,
                vx: Math.cos(ang) * bSpeed,
                vy: Math.sin(ang) * bSpeed,
                radius: Math.max(3.1, 4.5 + spec.bulletSizeBonus * 0.45),
                damage: dmg,
                bounces: 0,
                maxBounces: spec.lobbing || spec.homing ? 0 : (spec.maxBounces ?? 3),
                age: 0,
                maxLife: spec.bulletLife ?? 4.2,
                pierce: spec.pierce,
                lobbing: spec.lobbing,
                lobDuration: lobDur,
                splashRadius: spec.splashRadius ?? (spec.homing ? 52 : 64),
                cryo: Boolean(spec.cryo),
                incendiary: Boolean(spec.incendiary),
                burnDmg: spec.burnDamage ?? 2,
                homing: Boolean(spec.homing),
                isMine: Boolean(spec.mineLayer),
                mineArmed: false,
                hitIds: new Set(),
              });
            }
          }
        }
      }
    }

    // Update bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.age += dt;
      if (b.isMine && b.mineArmed) {
        if (b.age >= b.maxLife) {
          triggerBlast(b, b.x, b.y);
          bullets.splice(i, 1);
          continue;
        }
        const trig = tanks.some(
          (t) => t.alive && (t.id !== b.ownerId || b.age > 1.2) && Math.hypot(t.x - b.x, t.y - b.y) <= t.radius + 20
        );
        if (trig) {
          triggerBlast(b, b.x, b.y);
          bullets.splice(i, 1);
        }
        continue;
      }
      if (!b.isMine && b.age >= b.maxLife) {
        if (b.homing) triggerBlast(b, b.x, b.y);
        bullets.splice(i, 1);
        continue;
      }
      if (b.homing) {
        let best: SimTank | null = null;
        let bd = 420;
        for (const t of tanks) {
          if (!t.alive || t.id === b.ownerId) continue;
          if (mode === 'teams' && t.teamId === b.ownerTeam) continue;
          const d = Math.hypot(t.x - b.x, t.y - b.y);
          if (d < bd) { bd = d; best = t; }
        }
        if (best) {
          const curA = Math.atan2(b.vy, b.vx);
          const wantA = Math.atan2(best.y - b.y, best.x - b.x);
          const spd = Math.hypot(b.vx, b.vy);
          const na = turnTowardAngle(curA, wantA, 3.9 * dt);
          b.vx = Math.cos(na) * spd;
          b.vy = Math.sin(na) * spd;
        }
      }
      if (b.lobbing && b.age >= b.lobDuration) {
        if (b.isMine) {
          b.lobbing = false;
          b.vx = 0;
          b.vy = 0;
          b.mineArmed = true;
        } else {
          triggerBlast(b, b.x, b.y);
          bullets.splice(i, 1);
        }
        continue;
      }

      const wallsToCheck = b.lobbing ? highWalls : maze.walls;
      const dx = b.vx * dt;
      const dy = b.vy * dt;
      const hit = raycastWalls(b.x, b.y, dx, dy, wallsToCheck, b.radius);
      const ex = hit ? hit.x : b.x + dx;
      const ey = hit ? hit.y : b.y + dy;

      let destroyed = false;
      if (!b.lobbing) {
        for (const t of tanks) {
          if (!t.alive || b.hitIds.has(t.id)) continue;
          if (t.id === b.ownerId && b.bounces === 0 && b.age < 0.2) continue;
          const r = t.radius + b.radius;
          if (pointToSegmentDistSq(t.x, t.y, b.x, b.y, ex, ey) <= r * r) {
            if (b.cryo) t.slowTimer = 2.6;
            if (b.incendiary) {
              t.burnTimer = 2.2;
              t.burnOwner = b.ownerId;
              t.burnDmg = b.burnDmg;
            }
            if (b.homing && !b.pierce) {
              triggerBlast(b, ex, ey);
              destroyed = true;
              break;
            } else {
              dealDamage(t, b.damage, b.ownerId);
              if (b.pierce) {
                b.hitIds.add(t.id);
              } else {
                destroyed = true;
                break;
              }
            }
          }
        }
      }
      if (destroyed) {
        bullets.splice(i, 1);
        continue;
      }

      if (hit) {
        if (b.lobbing || b.homing || b.bounces >= b.maxBounces) {
          if (b.lobbing || b.homing) triggerBlast(b, hit.x, hit.y);
          bullets.splice(i, 1);
          continue;
        }
        b.bounces += 1;
        const dot = b.vx * hit.nx + b.vy * hit.ny;
        b.vx -= 2 * dot * hit.nx;
        b.vy -= 2 * dot * hit.ny;
        b.x = hit.x + hit.nx * 0.8;
        b.y = hit.y + hit.ny * 0.8;
      } else {
        b.x = ex;
        b.y = ey;
      }
    }
  }

  // Pick winner (alive or highest remaining HP ratio)
  const alive = tanks.filter((t) => t.alive);
  if (mode === 'teams') {
    const t0Hp = tanks.filter((t) => t.teamId === 0).reduce((s, t) => s + t.hp, 0);
    const t1Hp = tanks.filter((t) => t.teamId === 1).reduce((s, t) => s + t.hp, 0);
    return { tanks, winnerTeam: t0Hp >= t1Hp ? 0 : 1, winnerTankId: -1 };
  }
  const best = (alive.length > 0 ? alive : tanks).sort(
    (a, b) => b.hp - a.hp || b.kills - a.kills || b.damageDealt - a.damageDealt
  )[0];
  return { tanks, winnerTeam: best.teamId, winnerTankId: best.id };
}

export class BalanceBatchSimulator {
  private rafId: number | null = null;
  private report: BalanceSimReport;
  private onUpdate: (r: BalanceSimReport) => void;
  private startedAt = 0;

  constructor(onUpdate: (r: BalanceSimReport) => void, gamesPerMode = 200) {
    this.onUpdate = onUpdate;
    this.report = createEmptyBalanceReport(gamesPerMode);
  }

  public start(gamesPerMode = 200): void {
    this.stop();
    this.report = createEmptyBalanceReport(gamesPerMode);
    this.report.running = true;
    this.startedAt = performance.now();
    this.onUpdate({ ...this.report });

    const step = () => {
      if (!this.report.running) return;
      // Execute batches at ×20 pacing (10 FFA + 10 Teams per frame tick)
      const batch = 8;
      for (let i = 0; i < batch; i++) {
        if (this.report.ffaDone < this.report.ffaTarget) {
          const res = simulateSingleMatch('ffa');
          this.report.ffaDone += 1;
          for (const t of res.tanks) {
            const st = this.report.ffaStats[t.tankClass];
            st.matches += 1;
            st.kills += t.kills;
            st.deaths += t.alive ? 0 : 1;
            st.damageDealt += t.damageDealt;
            if (t.id === res.winnerTankId) st.wins += 1;
          }
        }
        if (this.report.teamsDone < this.report.teamsTarget) {
          const res = simulateSingleMatch('teams');
          this.report.teamsDone += 1;
          for (const t of res.tanks) {
            const st = this.report.teamStats[t.tankClass];
            st.matches += 1;
            st.kills += t.kills;
            st.deaths += t.alive ? 0 : 1;
            st.damageDealt += t.damageDealt;
            if (t.teamId === res.winnerTeam) st.wins += 1;
          }
        }
      }
      this.report.elapsedMs = Math.round(performance.now() - this.startedAt);
      const done =
        this.report.ffaDone >= this.report.ffaTarget &&
        this.report.teamsDone >= this.report.teamsTarget;
      if (done) {
        this.report.running = false;
        this.onUpdate({
          ...this.report,
          ffaStats: { ...this.report.ffaStats },
          teamStats: { ...this.report.teamStats },
        });
        return;
      }
      this.onUpdate({
        ...this.report,
        ffaStats: { ...this.report.ffaStats },
        teamStats: { ...this.report.teamStats },
      });
      this.rafId = requestAnimationFrame(step);
    };

    this.rafId = requestAnimationFrame(step);
  }

  public stop(): void {
    this.report.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.onUpdate({ ...this.report });
  }
}

/**
 * Computes gentle HP (×10 integer steps) & damage tweaks to pull strong/weak
 * outlier tanks toward balanced FFA (~16.7%) and Team (50%) win rates.
 */
export function applyAutoBalance(report: BalanceSimReport): number {
  let adjusted = 0;
  for (const tc of TANK_CLASSES) {
    const ffa = report.ffaStats[tc.id];
    const tm = report.teamStats[tc.id];
    if (ffa.matches < 5 && tm.matches < 5) continue;

    const ffaWr = ffa.matches > 0 ? ffa.wins / ffa.matches : 1 / 6;
    const teamWr = tm.matches > 0 ? tm.wins / tm.matches : 0.5;
    // Normalized balance score: 0 = balanced, + = too strong, - = too weak
    const score = (ffaWr - 1 / 6) * 3.0 + (teamWr - 0.5) * 1.4;
    if (Math.abs(score) < 0.08) continue;

    const cur = getTankClass(tc.id);
    const dmgDelta = Math.max(-0.18, Math.min(0.18, -score * 0.28));
    const hpDelta = Math.round(Math.max(-6, Math.min(6, -score * 10)));
    const nextDmg = Math.max(0.2, Math.min(3.2, Number((cur.damageMult + dmgDelta).toFixed(2))));
    const nextHp = Math.max(12, Math.min(120, cur.classicHp + hpDelta));
    setTankOverride(tc.id, { damageMult: nextDmg, classicHp: nextHp });
    adjusted += 1;
  }
  return adjusted;
}
