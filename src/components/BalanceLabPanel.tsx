import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
  Swords,
  Trash2,
} from 'lucide-react';
import {
  applyAutoBalance,
  BalanceBatchSimulator,
  BalanceSimReport,
  createEmptyBalanceReport,
} from '../game/balanceSim';
import {
  BASE_CLASSIC_DAMAGE,
  getTankClass,
  GraphicsMode,
  resetAllTankOverrides,
  resetTankOverride,
  setTankOverride,
  TANK_CLASSES,
  TankBalanceOverride,
  TankClassId,
} from '../game/tankClasses';
import { TankPreviewCard } from './TankPreviewCard';

interface BalanceLabPanelProps {
  playerClass: TankClassId;
  graphicsMode: GraphicsMode;
  onSelectPlayerClass: (id: TankClassId) => void;
  onSpawnEnemy: (id: TankClassId) => void;
  onClearEnemies: () => void;
  onToggleEnemyFire: (enabled: boolean) => void;
  onStatsUpdated: () => void;
  onExit: () => void;
}

export const BalanceLabPanel: React.FC<BalanceLabPanelProps> = ({
  playerClass,
  graphicsMode,
  onSelectPlayerClass,
  onSpawnEnemy,
  onClearEnemies,
  onToggleEnemyFire,
  onStatsUpdated,
  onExit,
}) => {
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<'tune' | 'sim'>('tune');
  const [editingClass, setEditingClass] = useState<TankClassId>(playerClass);
  const [hoveredTank, setHoveredTank] = useState<TankClassId | null>(null);
  const [enemyFire, setEnemyFire] = useState(false);
  const [simModeView, setSimModeView] = useState<'both' | 'ffa' | 'teams'>('both');
  const [report, setReport] = useState<BalanceSimReport>(() => createEmptyBalanceReport(200));
  const [autoMsg, setAutoMsg] = useState<string | null>(null);
  const simRef = useRef<BalanceBatchSimulator | null>(null);
  const [, bump] = useState(0);

  useEffect(() => {
    simRef.current = new BalanceBatchSimulator((next) => setReport(next), 200);
    return () => {
      simRef.current?.stop();
    };
  }, []);

  const spec = getTankClass(editingClass);

  const applyPatch = (patch: TankBalanceOverride) => {
    setTankOverride(editingClass, patch);
    onStatsUpdated();
    bump((v) => v + 1);
  };

  const handleResetOne = () => {
    resetTankOverride(editingClass);
    onStatsUpdated();
    bump((v) => v + 1);
  };

  const handleResetAll = () => {
    resetAllTankOverrides();
    onStatsUpdated();
    setAutoMsg(null);
    bump((v) => v + 1);
  };

  const handleToggleFire = () => {
    const next = !enemyFire;
    setEnemyFire(next);
    onToggleEnemyFire(next);
  };

  const handleStartSim = () => {
    setAutoMsg(null);
    simRef.current?.start(200);
  };

  const handleStopSim = () => {
    simRef.current?.stop();
  };

  const handleAutoBalance = () => {
    const count = applyAutoBalance(report);
    onStatsUpdated();
    bump((v) => v + 1);
    setAutoMsg(
      count > 0
        ? `Підкручено ${count} танків — запусти тест ще раз!`
        : 'Усі танки вже в доброму балансі!'
    );
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ink-btn ui-btn fixed right-2.5 top-16 z-30 flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold"
      >
        <ChevronLeft className="h-4 w-4" />
        <Sliders className="h-3.5 w-3.5 text-[#3B82F6]" />
        Баланс
      </button>
    );
  }

  const totalDone = report.ffaDone + report.teamsDone;
  const totalTarget = report.ffaTarget + report.teamsTarget;
  const progressPct = totalTarget > 0 ? Math.round((totalDone / totalTarget) * 100) : 0;

  const simRows = TANK_CLASSES.map((tc) => {
    const f = report.ffaStats[tc.id];
    const tm = report.teamStats[tc.id];
    const fWr = f.matches > 0 ? (f.wins / f.matches) * 100 : 0;
    const tWr = tm.matches > 0 ? (tm.wins / tm.matches) * 100 : 0;
    const matches = simModeView === 'ffa' ? f.matches : simModeView === 'teams' ? tm.matches : f.matches + tm.matches;
    const kills = simModeView === 'ffa' ? f.kills : simModeView === 'teams' ? tm.kills : f.kills + tm.kills;
    const deaths = simModeView === 'ffa' ? f.deaths : simModeView === 'teams' ? tm.deaths : f.deaths + tm.deaths;
    const dmg = simModeView === 'ffa' ? f.damageDealt : simModeView === 'teams' ? tm.damageDealt : f.damageDealt + tm.damageDealt;
    const score =
      simModeView === 'ffa'
        ? fWr
        : simModeView === 'teams'
          ? tWr
          : fWr * 0.5 + tWr * 0.5;
    return {
      tc,
      cur: getTankClass(tc.id),
      fWr,
      tWr,
      matches,
      kd: deaths > 0 ? kills / deaths : kills,
      avgDmg: matches > 0 ? Math.round(dmg / matches) : 0,
      score,
    };
  }).sort((a, b) => b.score - a.score);

  return (
    <aside className="ink-card pointer-events-auto fixed bottom-2 right-2 top-14 z-30 flex w-[308px] max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-xl backdrop-blur-[2px]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-subpanel)] px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Sliders className="h-4 w-4 text-[#3B82F6]" />
          <span className="font-display text-xs font-extrabold text-[var(--text-main)]">
            ЛАБОРАТОРІЯ БАЛАНСУ
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded p-1 text-[var(--text-main)] hover:bg-[var(--bg-btn-hover)]"
          title="Згорнути панель"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Mode Tabs */}
      <div className="grid grid-cols-2 border-b border-[var(--border-subtle)] bg-[var(--bg-subpanel)] p-1 text-[10px] font-bold">
        <button
          type="button"
          onClick={() => setTab('tune')}
          className={`flex items-center justify-center gap-1 rounded py-1 ${
            tab === 'tune'
              ? 'bg-[var(--bg-card)] text-[var(--text-main)] shadow-sm'
              : 'text-[var(--text-muted)]'
          }`}
        >
          <Sliders className="h-3 w-3" /> Танки (HP×10)
        </button>
        <button
          type="button"
          onClick={() => setTab('sim')}
          className={`flex items-center justify-center gap-1 rounded py-1 ${
            tab === 'sim' ? 'bg-[#2563EB] text-white shadow-sm' : 'text-[var(--text-muted)]'
          }`}
        >
          <Activity className="h-3 w-3" /> Тест ×20 (200+200)
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
        {tab === 'tune' ? (
          <>
            {/* Player Tank Selector */}
            <div>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Ваш танк (клік — пересісти)
              </div>
              <div className="grid grid-cols-3 gap-1">
                {TANK_CLASSES.map((tc) => {
                  const active = playerClass === tc.id;
                  return (
                    <button
                      key={tc.id}
                      type="button"
                      onMouseEnter={() => setHoveredTank(tc.id)}
                      onMouseLeave={() => setHoveredTank(null)}
                      onClick={() => {
                        onSelectPlayerClass(tc.id);
                        setEditingClass(tc.id);
                      }}
                      className={`truncate rounded px-1 py-1 text-[10px] font-bold ${
                        active ? 'ink-btn-flat text-white' : 'ui-btn'
                      }`}
                      style={active ? { backgroundColor: tc.accent } : undefined}
                    >
                      {tc.short}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Tank Preview Card */}
            <TankPreviewCard tankId={hoveredTank ?? editingClass} graphicsMode={graphicsMode} />

            {/* Spawn Dummy Enemies */}
            <div className="border-t border-[var(--border-subtle)] pt-2">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  Додати мішень
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={handleToggleFire}
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                      enemyFire ? 'ink-btn-flat bg-[#DC2626] text-white' : 'ui-btn'
                    }`}
                  >
                    <Swords className="h-2.5 w-2.5" /> {enemyFire ? 'БʼЮТЬ' : 'СТОЯТЬ'}
                  </button>
                  <button
                    type="button"
                    onClick={onClearEnemies}
                    className="ui-btn rounded p-0.5"
                    title="Прибрати всі мішені"
                  >
                    <Trash2 className="h-3 w-3 text-[#DC2626]" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {TANK_CLASSES.map((tc) => (
                  <button
                    key={`sp_${tc.id}`}
                    type="button"
                    onMouseEnter={() => setHoveredTank(tc.id)}
                    onMouseLeave={() => setHoveredTank(null)}
                    onClick={() => onSpawnEnemy(tc.id)}
                    className="ui-btn rounded px-1 py-0.5 text-[9px] font-bold"
                  >
                    +{tc.short}
                  </button>
                ))}
              </div>
            </div>

            {/* Balance Sliders for Selected Tank */}
            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[var(--text-main)]">
                  <Crosshair className="h-3 w-3" /> {spec.name}
                </span>
                <button
                  type="button"
                  onClick={handleResetOne}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-[#3B82F6] hover:underline"
                >
                  <RotateCcw className="h-2.5 w-2.5" /> Скинути
                </button>
              </div>

              <SliderRow
                label="HP (×10 шкала)"
                value={spec.classicHp}
                min={10}
                max={140}
                step={2}
                fmt={(v) => `${v} HP`}
                onChange={(v) => applyPatch({ classicHp: v })}
              />
              <SliderRow
                label="Швидкість"
                value={spec.classicSpeedMult}
                min={0.4}
                max={1.8}
                step={0.04}
                fmt={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => applyPatch({ classicSpeedMult: v, moveSpeed: Math.round(210 * v) })}
              />
              <SliderRow
                label="Шкода (×10)"
                value={spec.damageMult}
                min={0.2}
                max={3.5}
                step={0.05}
                fmt={(v) => `${Math.round(BASE_CLASSIC_DAMAGE * v)} (${Math.round(v * 100)}%)`}
                onChange={(v) => applyPatch({ damageMult: v })}
              />
              <SliderRow
                label="КД пострілу"
                value={spec.classicCooldownMult}
                min={0.2}
                max={2.4}
                step={0.05}
                fmt={(v) => `${v.toFixed(2)}×`}
                onChange={(v) =>
                  applyPatch({ classicCooldownMult: v, fireRateMult: Number((1 / v).toFixed(2)) })
                }
              />
              <SliderRow
                label="Швидк. снаряду"
                value={spec.bulletSpeedMult}
                min={0.5}
                max={2.4}
                step={0.05}
                fmt={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => applyPatch({ bulletSpeedMult: v })}
              />
              <SliderRow
                label="Поворот башти"
                value={spec.turretTurnSpeed}
                min={0}
                max={8}
                step={0.15}
                fmt={(v) => `${v.toFixed(1)}`}
                onChange={(v) => applyPatch({ turretTurnSpeed: v })}
              />
              <SliderRow
                label="Магазин"
                value={spec.classicMaxAmmo}
                min={1}
                max={18}
                step={1}
                fmt={(v) => `${v}`}
                onChange={(v) => applyPatch({ classicMaxAmmo: v })}
              />
              {!spec.lobbing && !spec.homing && (
                <SliderRow
                  label="Рикошети"
                  value={spec.maxBounces ?? 3}
                  min={0}
                  max={6}
                  step={1}
                  fmt={(v) => `${v}`}
                  onChange={(v) => applyPatch({ maxBounces: v })}
                />
              )}
              {spec.lobbing && (
                <>
                  <SliderRow
                    label="Макс. дальність"
                    value={spec.lobRange ?? 360}
                    min={140}
                    max={600}
                    step={10}
                    fmt={(v) => `${v}px`}
                    onChange={(v) => applyPatch({ lobRange: v })}
                  />
                  <SliderRow
                    label="Радіус вибуху"
                    value={spec.splashRadius ?? 64}
                    min={28}
                    max={130}
                    step={4}
                    fmt={(v) => `${v}px`}
                    onChange={(v) => applyPatch({ splashRadius: v })}
                  />
                </>
              )}
            </div>
          </>
        ) : (
          <div className="space-y-2.5">
            <div className="ui-subpanel rounded-lg p-2 text-[10px] leading-snug text-[var(--text-muted)]">
              Симуляція <b className="text-[var(--text-main)]">200 ігор у 1/1/1</b> +{' '}
              <b className="text-[var(--text-main)]">200 ігор у Командах</b> на швидкості{' '}
              <b className="text-[var(--text-main)]">×20</b>. Запускається лише натисканням кнопки нижче.
            </div>

            {/* Explicit Launch / Stop Buttons */}
            <div className="flex gap-1.5">
              {!report.running ? (
                <button
                  type="button"
                  onClick={handleStartSim}
                  className="ink-btn-flat flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] py-2 text-[11px] font-extrabold text-white"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> ЗАПУСТИТИ ×20 (200+200)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopSim}
                  className="ink-btn-flat flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#DC2626] py-2 text-[11px] font-extrabold text-white"
                >
                  <Square className="h-3.5 w-3.5 fill-current" /> ЗУПИНИТИ
                </button>
              )}
            </div>

            {/* Live Progress Bar */}
            {(totalDone > 0 || report.running) && (
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[9px] font-bold text-[var(--text-muted)]">
                  <span>1/1/1: {report.ffaDone}/{report.ffaTarget}</span>
                  <span>КОМ: {report.teamsDone}/{report.teamsTarget}</span>
                  <span>{progressPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--border-btn)] bg-[var(--bg-badge)]">
                  <div
                    className="h-full bg-[#2563EB] transition-all duration-100"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Filter & Auto-Balance */}
            {totalDone > 0 && (
              <>
                <div className="grid grid-cols-3 gap-1 text-[9px] font-bold">
                  {([
                    { id: 'both', label: 'Обидва' },
                    { id: 'ffa', label: '1/1/1' },
                    { id: 'teams', label: 'Команди' },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSimModeView(m.id)}
                      className={`rounded py-1 ${
                        simModeView === m.id ? 'ui-btn-active' : 'ui-btn'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {!report.running && (
                  <button
                    type="button"
                    onClick={handleAutoBalance}
                    className="ink-btn-flat flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#16A34A] py-1.5 text-[10px] font-extrabold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> АВТО-БАЛАНС ПО РЕЗУЛЬТАТАХ
                  </button>
                )}

                {autoMsg && (
                  <div className="rounded border border-emerald-500/50 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-400">
                    {autoMsg}
                  </div>
                )}

                {/* Results Table */}
                <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)]">
                  <table className="w-full text-left font-mono text-[9px]">
                    <thead className="bg-[var(--bg-subpanel)] text-[var(--text-muted)]">
                      <tr>
                        <th className="px-1.5 py-1">Танк</th>
                        <th className="px-1 py-1 text-right">Win%</th>
                        <th className="px-1 py-1 text-right">K/D</th>
                        <th className="px-1.5 py-1 text-right">Dmg</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-card)]">
                      {simRows.map((row) => {
                        const wr =
                          simModeView === 'ffa'
                            ? row.fWr
                            : simModeView === 'teams'
                              ? row.tWr
                              : (row.fWr + row.tWr) * 0.5;
                        const hot =
                          (simModeView === 'ffa' && row.fWr > 24) ||
                          (simModeView === 'teams' && row.tWr > 58);
                        const cold =
                          (simModeView === 'ffa' && row.fWr < 10) ||
                          (simModeView === 'teams' && row.tWr < 42);
                        return (
                          <tr
                            key={row.tc.id}
                            onClick={() => {
                              setEditingClass(row.tc.id);
                              setTab('tune');
                            }}
                            className="cursor-pointer hover:bg-[var(--bg-btn-hover)]"
                            title={`HP: ${row.cur.classicHp}, Шкода: ${Math.round(BASE_CLASSIC_DAMAGE * row.cur.damageMult)}`}
                          >
                            <td className="px-1.5 py-1 font-sans font-bold text-[var(--text-main)]">
                              <span
                                className="mr-1 inline-block h-2 w-2 rounded-sm"
                                style={{ backgroundColor: row.tc.accent }}
                              />
                              {row.tc.short}
                            </td>
                            <td
                              className={`px-1 py-1 text-right font-bold ${
                                hot ? 'text-red-500' : cold ? 'text-blue-500' : 'text-[var(--text-main)]'
                              }`}
                            >
                              {wr.toFixed(0)}%
                            </td>
                            <td className="px-1 py-1 text-right text-[var(--text-muted)]">
                              {row.kd.toFixed(1)}
                            </td>
                            <td className="px-1.5 py-1 text-right text-[var(--text-muted)]">
                              {row.avgDmg}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex gap-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subpanel)] p-2">
        <button
          type="button"
          onClick={handleResetAll}
          className="ui-btn flex-1 rounded-md py-1.5 text-[10px] font-bold"
        >
          Скинути все
        </button>
        <button
          type="button"
          onClick={onExit}
          className="ui-btn-active rounded-md px-3 py-1.5 text-[10px] font-bold"
        >
          В меню
        </button>
      </div>
    </aside>
  );
};

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  fmt: (v: number) => string;
  onChange: (v: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({ label, value, min, max, step, fmt, onChange }) => (
  <label className="block">
    <div className="mb-0.5 flex items-center justify-between text-[10px]">
      <span className="font-semibold text-[var(--text-muted)]">{label}</span>
      <span className="font-mono font-bold tabular-nums text-[var(--text-main)]">{fmt(value)}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="h-1.5 w-full cursor-pointer accent-[#2563EB]"
    />
  </label>
);
