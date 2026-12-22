import React from 'react';
import { X, Shield, Crosshair, Zap, Heart, Wind, Flame, Snowflake, Skull, Eye, Magnet, Orbit } from 'lucide-react';
import { CATEGORY_LABELS, QUALITY_META } from '../game/items';
import { RogueliteHudSnapshot } from '../game/rogueliteEngine';
import { ItemIcon } from './ItemIcon';

interface RunStatsModalProps {
  hud: RogueliteHudSnapshot;
  onClose: () => void;
}

export const RunStatsModal: React.FC<RunStatsModalProps> = ({ hud, onClose }) => {
  const s = hud.stats;

  const isUnknownHp = hud.floorCurse === 'unknown_hp';
  const hpDisplay = isUnknownHp
    ? hud.hullStatusBadge === 'green'
      ? 'Справна'
      : hud.hullStatusBadge === 'yellow'
        ? 'Пошкоджена'
        : hud.hullStatusBadge === 'red'
          ? 'Критична'
          : '???'
    : `${s.hp / 2}/${s.maxHp / 2} ♥`;
  const soulDisplay = isUnknownHp ? '???' : `${s.soulHp / 2} ⛨`;

  const statRows = [
    { label: 'Здоровʼя', value: hpDisplay, accent: '#EF4444' },
    { label: 'Броне-серця', value: soulDisplay, accent: '#3B82F6' },
    { label: 'Шкода', value: s.damage.toFixed(1), accent: 'var(--text-main)' },
    { label: 'Темп стрільби', value: `${s.fireRate.toFixed(1)}/с`, accent: '#38BDF8' },
    { label: 'Швидкість руху', value: `${Math.round(s.moveSpeed)}`, accent: '#14B8A6' },
    { label: 'Поворот башти', value: `${(s.turretTraverse ?? 1).toFixed(2)}×`, accent: '#06B6D4' },
    { label: 'Швидкість кулі', value: `${Math.round(s.bulletSpeed)}`, accent: 'var(--text-main)' },
    { label: 'Розмір кулі', value: s.bulletSize.toFixed(1), accent: 'var(--text-main)' },
    { label: 'Дальність', value: `${s.range.toFixed(1)} с`, accent: 'var(--text-main)' },
    { label: 'Рикошет', value: `${s.ricochet} відск.`, accent: '#F59E0B' },
    { label: 'Крит. шанс', value: `${Math.round(s.critChance * 100)}%`, accent: '#F97316' },
    { label: 'Броня (блок)', value: `${Math.round(s.armor * 100)}%`, accent: '#3B82F6' },
    { label: 'Удача', value: `${s.luck}`, accent: '#22C55E' },
    { label: 'Дод. снаряди', value: `+${s.extraShots}`, accent: '#A78BFA' },
  ];

  const flags = [
    { active: s.flying, label: 'Левітація', icon: Wind, color: '#38BDF8' },
    { active: s.pierce, label: 'Пробиття', icon: Crosshair, color: '#EF4444' },
    { active: s.homing, label: 'Самонаведення', icon: Eye, color: '#A78BFA' },
    { active: s.explosive, label: 'Вибухові кулі', icon: Flame, color: '#F97316' },
    { active: s.freeze, label: 'Заморозка', icon: Snowflake, color: '#38BDF8' },
    { active: s.burn, label: 'Підпал', icon: Flame, color: '#EF4444' },
    { active: s.chainLightning, label: 'Блискавка', icon: Zap, color: '#A78BFA' },
    { active: s.vampirism, label: 'Вампіризм', icon: Heart, color: '#F43F5E' },
    { active: s.orbitalShield, label: 'Орбіт. щит', icon: Orbit, color: '#3B82F6' },
    { active: s.laserSight, label: 'Лазер-приціл', icon: Eye, color: '#10B981' },
    { active: s.rangefinder, label: 'Далекомір', icon: Crosshair, color: '#38BDF8' },
    { active: s.ricochetSight, label: 'Калькулятор рикошету', icon: Crosshair, color: '#F59E0B' },
    { active: s.magnet, label: 'Магніт', icon: Magnet, color: '#94A3B8' },
    { active: s.splitShot, label: 'Розщеплення', icon: Shield, color: '#F59E0B' },
    { active: s.giantShot, label: 'Мега-снаряд', icon: Skull, color: 'var(--text-main)' },
  ].filter((f) => f.active);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5 backdrop-blur-[2px]">
      <div className="ink-card flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[var(--border-btn)] bg-[var(--bg-card)] px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-display text-base font-extrabold text-[var(--text-main)] sm:text-lg">
              Статистика й артефакти
            </h2>
            <p className="font-mono text-[11px] text-[var(--text-muted)]">
              {hud.heroName} ({hud.heroPassiveName}) · {hud.locationName} ({hud.floorNumber}/{hud.floorTotal})
              {hud.floorCurse !== 'none' && hud.floorCurseLabel ? ` · ${hud.floorCurseLabel}` : ''}
              {hud.roomLayoutName ? ` · ${hud.roomLayoutName}` : ''} · Зібрано: {hud.collectedItems.length}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ui-btn flex h-9 w-9 items-center justify-center rounded-lg"
            aria-label="Закрити"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {statRows.map((row) => (
              <div
                key={row.label}
                className="ui-subpanel rounded-lg px-2.5 py-2"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  {row.label}
                </div>
                <div
                  className="mt-0.5 font-mono text-sm font-bold tabular-nums"
                  style={{ color: row.accent }}
                >
                  {row.value}
                </div>
              </div>
            ))}
          </div>

          {/* Active Flags */}
          {flags.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Активні властивості
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {flags.map((f) => {
                  const Icon = f.icon;
                  return (
                    <span
                      key={f.label}
                      className="ui-card inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold shadow-none"
                    >
                      <Icon className="h-3.5 w-3.5" style={{ color: f.color }} />
                      {f.label}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Synergies */}
          {hud.activeSynergies && hud.activeSynergies.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-amber-500">
                Активні синергії атак ({hud.activeSynergies.length})
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {hud.activeSynergies.map((syn) => (
                  <span
                    key={syn}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-400"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    {syn}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Collected Artifacts */}
          <div className="mt-5">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Зібрані артефакти ({hud.collectedItems.length})
            </h3>
            {hud.collectedItems.length === 0 ? (
              <div className="ui-subpanel rounded-lg border-dashed p-6 text-center text-xs text-[var(--text-muted)]">
                Ще не знайдено жодного артефакту. Заходь у скарбниці, Штаб командування, Чорний ринок або Блокпост!
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {hud.collectedItems.map((item, idx) => {
                  const qMeta = QUALITY_META[item.quality];
                  return (
                    <div
                      key={`${item.id}_${idx}`}
                      className="flex items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5"
                    >
                      <div
                        className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-[var(--border-btn)] text-white"
                        style={{ backgroundColor: item.color }}
                      >
                        <ItemIcon icon={item.icon} className="h-5 w-5" />
                        <span
                          className="absolute -bottom-1.5 -right-1.5 rounded border border-[var(--border-btn)] px-1 font-mono text-[8px] font-bold leading-tight text-white"
                          style={{ backgroundColor: qMeta.border }}
                        >
                          {qMeta.short}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-[var(--text-main)]">
                          {item.name}
                        </div>
                        <div className="text-[10px] font-semibold" style={{ color: qMeta.color }}>
                          {qMeta.label} · {CATEGORY_LABELS[item.category]}
                        </div>
                        <div className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                          {item.description}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
