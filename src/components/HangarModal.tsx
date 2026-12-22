import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Sparkles, X, Check } from 'lucide-react';
import { drawCustomHangarTank } from '../game/battlefieldArt';
import {
  AppLanguage,
  CamoPatternId,
  CustomTankDesign,
  DEFAULT_CUSTOM_TANK,
  HullAddonId,
  HullStyleId,
  TrackStyleId,
  TurretAddonId,
  TurretStyleId,
  tr,
} from '../game/playerMeta';

interface HangarModalProps {
  design: CustomTankDesign;
  lang: AppLanguage;
  onChange: (next: CustomTankDesign) => void;
  onClose: () => void;
}

const TURRET_STYLES: Array<{ id: TurretStyleId; ua: string; en: string }> = [
  { id: 'classic', ua: 'Класика', en: 'Classic' },
  { id: 'twin', ua: 'Спарена ×2', en: 'Twin ×2' },
  { id: 'sniper', ua: 'Рейкотрон', en: 'Railgun' },
  { id: 'howitzer', ua: 'Гаубиця', en: 'Howitzer' },
  { id: 'radar', ua: 'Радарна', en: 'Radar' },
  { id: 'laser_prism', ua: 'Лазер-призма', en: 'Laser Prism' },
];

const TURRET_ADDONS: Array<{ id: TurretAddonId; ua: string; en: string }> = [
  { id: 'none', ua: 'Немає', en: 'None' },
  { id: 'antenna', ua: 'Антена', en: 'Antenna' },
  { id: 'rangefinder', ua: 'Далекомір', en: 'Rangefinder' },
  { id: 'reactive', ua: 'ДЗ-блоки', en: 'ERA Bricks' },
  { id: 'visor', ua: 'Візор', en: 'Optic Visor' },
];

const HULL_STYLES: Array<{ id: HullStyleId; ua: string; en: string }> = [
  { id: 'standard', ua: 'Базовий', en: 'Standard' },
  { id: 'sloped', ua: 'Похила броня', en: 'Sloped' },
  { id: 'heavy_skirt', ua: 'Важкі екрани', en: 'Heavy Skirt' },
  { id: 'wedge', ua: 'Клин', en: 'Wedge' },
  { id: 'compact', ua: 'Компакт', en: 'Compact' },
];

const HULL_ADDONS: Array<{ id: HullAddonId; ua: string; en: string }> = [
  { id: 'none', ua: 'Немає', en: 'None' },
  { id: 'dozer', ua: 'Відвал', en: 'Dozer Blade' },
  { id: 'fuel_drums', ua: 'Баки', en: 'Fuel Drums' },
  { id: 'side_plates', ua: 'Борт-плити', en: 'Side Plates' },
  { id: 'ammo_rack', ua: 'Боєкомплект', en: 'Ammo Rack' },
];

const TRACK_STYLES: Array<{ id: TrackStyleId; ua: string; en: string }> = [
  { id: 'standard', ua: 'Стандарт', en: 'Standard' },
  { id: 'heavy_wide', ua: 'Широкі важкі', en: 'Heavy Wide' },
  { id: 'light_narrow', ua: 'Вузькі легкі', en: 'Light Narrow' },
  { id: 'spiked', ua: 'Шиповані', en: 'Spiked' },
  { id: 'dual', ua: 'Подвійні', en: 'Dual Track' },
  { id: 'hover', ua: 'Антиграв', en: 'Hover' },
];

const CAMO_PATTERNS: Array<{ id: CamoPatternId; ua: string; en: string }> = [
  { id: 'steel', ua: 'Сталь', en: 'Steel' },
  { id: 'forest', ua: 'Лісовий', en: 'Forest' },
  { id: 'urban', ua: 'Міський', en: 'Urban' },
  { id: 'desert', ua: 'Пустеля', en: 'Desert' },
  { id: 'carbon', ua: 'Карбон', en: 'Carbon' },
  { id: 'hazard', ua: 'Смуги', en: 'Hazard' },
  { id: 'rust', ua: 'Іржа', en: 'Rust' },
  { id: 'neon', ua: 'Неон-сітка', en: 'Neon Grid' },
];

const SWATCHES = [
  '#2563EB',
  '#1E3A8A',
  '#DC2626',
  '#16A34A',
  '#365314',
  '#CA8A04',
  '#EA580C',
  '#7C3AED',
  '#0891B2',
  '#475569',
  '#1E293B',
  '#F59E0B',
];

type HangarTab = 'turret' | 'hull' | 'tracks' | 'paint';

export const HangarModal: React.FC<HangarModalProps> = ({
  design,
  lang,
  onChange,
  onClose,
}) => {
  const [tab, setTab] = useState<HangarTab>('turret');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const designRef = useRef<CustomTankDesign>(design);
  designRef.current = design;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      t += dt;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = 320;
      const h = 210;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Hangar floor blueprint grid
      const bg = ctx.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, 180);
      bg.addColorStop(0, '#1B2636');
      bg.addColorStop(1, '#090E16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
        ctx.stroke();
      }

      // Turntable ring
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 72, t * 0.3, t * 0.3 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const hullAng = -0.35 + Math.sin(t * 0.55) * 0.25;
      const turretAng = hullAng + Math.sin(t * 1.15) * 0.55;
      const cycle = (t % 1.8) / 1.8;
      const recoil = cycle < 0.14 ? (1 - cycle / 0.14) * 6.5 : 0;

      // Muzzle flash pulse
      if (cycle < 0.08) {
        const mx = w / 2 + Math.cos(turretAng) * 58;
        const my = h / 2 + Math.sin(turretAng) * 58;
        const f = 1 - cycle / 0.08;
        const fg = ctx.createRadialGradient(mx, my, 1, mx, my, 20 * f);
        fg.addColorStop(0, `rgba(254, 240, 138, ${0.9 * f})`);
        fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(mx, my, 20 * f, 0, Math.PI * 2);
        ctx.fill();
      }

      drawCustomHangarTank(
        ctx,
        {
          x: w / 2,
          y: h / 2,
          hullAngle: hullAng,
          turretAngle: turretAng,
          radius: 36,
          tankClass: 'standard',
          color: designRef.current.hullColor,
          darkColor: '#0F172A',
          recoil,
          isPlayer: true,
          timeSec: t,
        },
        designRef.current
      );

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const update = (patch: Partial<CustomTankDesign>) => {
    onChange({ ...design, ...patch, enabled: patch.enabled ?? true });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-3 backdrop-blur-sm">
      <div className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-amber-500/75 bg-slate-900/95 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700/80 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold tracking-tight text-white">
                {tr(lang, 'АНГАР · КАСТОМІЗАЦІЯ ТАНКА', 'HANGAR · TANK CUSTOMIZATION')}
              </h2>
              <p className="text-[11px] text-slate-400">
                {tr(
                  lang,
                  'Збирайте башту, корпус, гусениці та окремі камуфляжі',
                  'Customize turret, hull, tracks, addons and separate camo patterns'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 md:grid-cols-[320px_1fr]">
          {/* Left: Live Turntable Preview + Activation Scope */}
          <div className="flex flex-col gap-3">
            <div className="overflow-hidden rounded-xl border border-slate-700 bg-slate-950 shadow-inner">
              <canvas ref={canvasRef} className="block h-[210px] w-full" />
            </div>

            {/* Enable Toggle */}
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-700/80 bg-slate-800/60 px-3 py-2.5">
              <div>
                <div className="text-xs font-bold text-white">
                  {tr(lang, 'Використовувати кастомний скін', 'Enable Custom Tank Skin')}
                </div>
                <div className="text-[10px] text-slate-400">
                  {tr(lang, 'Замінює стандартний вигляд у бою', 'Replaces default hull/turret visuals in battle')}
                </div>
              </div>
              <input
                type="checkbox"
                checked={design.enabled}
                onChange={(e) => onChange({ ...design, enabled: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>

            {/* Apply Scope: Player Only vs All Tanks */}
            <div className="rounded-xl border border-slate-700/80 bg-slate-800/50 p-2.5">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {tr(lang, 'Застосувати до', 'Apply Skin To')}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => update({ applyScope: 'player_only' })}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-bold transition ${
                    design.applyScope === 'player_only'
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tr(lang, 'Тільки мій танк', 'My Tank Only')}
                </button>
                <button
                  type="button"
                  onClick={() => update({ applyScope: 'all_tanks' })}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-bold transition ${
                    design.applyScope === 'all_tanks'
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tr(lang, 'Усі танки на карті', 'All Tanks')}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_CUSTOM_TANK, enabled: true })}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 py-2 text-xs font-bold text-slate-300 hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {tr(lang, 'Скинути до базового', 'Reset Defaults')}
            </button>
          </div>

          {/* Right: Modular Tabs */}
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/70 p-1">
              {(
                [
                  ['turret', tr(lang, 'Башта', 'Turret')],
                  ['hull', tr(lang, 'Корпус', 'Hull')],
                  ['tracks', tr(lang, 'Гусениці', 'Tracks')],
                  ['paint', tr(lang, 'Камуфляж', 'Camo')],
                ] as Array<[HangarTab, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`rounded-lg py-1.5 text-xs font-extrabold transition ${
                    tab === id
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === 'turret' && (
              <div className="space-y-3">
                <div>
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {tr(lang, 'Тип башти та гармати', 'Turret & Barrel Type')}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {TURRET_STYLES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => update({ turretStyle: item.id })}
                        className={`rounded-lg border px-2.5 py-2 text-left text-xs font-bold transition ${
                          design.turretStyle === item.id
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {lang === 'en' ? item.en : item.ua}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {tr(lang, 'Обвіс башти / щогла', 'Turret Mast / Addon')}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {TURRET_ADDONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => update({ turretAddon: item.id })}
                        className={`rounded-lg border px-2.5 py-2 text-left text-xs font-bold transition ${
                          design.turretAddon === item.id
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {lang === 'en' ? item.en : item.ua}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'hull' && (
              <div className="space-y-3">
                <div>
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {tr(lang, 'Форма корпусу', 'Hull Silhouette')}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {HULL_STYLES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => update({ hullStyle: item.id })}
                        className={`rounded-lg border px-2.5 py-2 text-left text-xs font-bold transition ${
                          design.hullStyle === item.id
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {lang === 'en' ? item.en : item.ua}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {tr(lang, 'Додатковий обвіс корпусу', 'Hull Armor Addon')}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {HULL_ADDONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => update({ hullAddon: item.id })}
                        className={`rounded-lg border px-2.5 py-2 text-left text-xs font-bold transition ${
                          design.hullAddon === item.id
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {lang === 'en' ? item.en : item.ua}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'tracks' && (
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {tr(lang, 'Ходова частина та гусениці', 'Tracks & Propulsion')}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {TRACK_STYLES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => update({ trackStyle: item.id })}
                      className={`rounded-lg border px-2.5 py-2.5 text-left text-xs font-bold transition ${
                        design.trackStyle === item.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {lang === 'en' ? item.en : item.ua}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === 'paint' && (
              <div className="space-y-3">
                {/* Separate Turret Pattern & Color */}
                <div className="rounded-xl border border-slate-700/80 bg-slate-800/40 p-2.5">
                  <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    {tr(lang, 'Башта — Камуфляж і колір (окремо)', 'Turret — Camo & Color')}
                  </div>
                  <div className="mb-2 grid grid-cols-4 gap-1">
                    {CAMO_PATTERNS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => update({ turretPattern: p.id })}
                        className={`rounded border px-1.5 py-1 text-[10px] font-bold ${
                          design.turretPattern === p.id
                            ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                            : 'border-slate-700 bg-slate-900/70 text-slate-300'
                        }`}
                      >
                        {lang === 'en' ? p.en : p.ua}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SWATCHES.map((hex) => (
                      <button
                        key={`t_${hex}`}
                        type="button"
                        onClick={() => update({ turretColor: hex })}
                        className={`h-6 w-6 rounded-md border-2 transition ${
                          design.turretColor === hex ? 'scale-110 border-white' : 'border-slate-900'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Separate Hull Pattern & Color */}
                <div className="rounded-xl border border-slate-700/80 bg-slate-800/40 p-2.5">
                  <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-sky-300">
                    {tr(lang, 'Корпус — Камуфляж і колір (окремо)', 'Hull — Camo & Color')}
                  </div>
                  <div className="mb-2 grid grid-cols-4 gap-1">
                    {CAMO_PATTERNS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => update({ hullPattern: p.id })}
                        className={`rounded border px-1.5 py-1 text-[10px] font-bold ${
                          design.hullPattern === p.id
                            ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                            : 'border-slate-700 bg-slate-900/70 text-slate-300'
                        }`}
                      >
                        {lang === 'en' ? p.en : p.ua}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SWATCHES.map((hex) => (
                      <button
                        key={`h_${hex}`}
                        type="button"
                        onClick={() => update({ hullColor: hex })}
                        className={`h-6 w-6 rounded-md border-2 transition ${
                          design.hullColor === hex ? 'scale-110 border-white' : 'border-slate-900'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Accent Trim */}
                <div className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-slate-800/40 px-2.5 py-2">
                  <span className="text-[11px] font-bold text-slate-300">
                    {tr(lang, 'Колір акцентів і візора', 'Accent & Visor Color')}
                  </span>
                  <div className="flex gap-1.5">
                    {['#F59E0B', '#38BDF8', '#EF4444', '#22C55E', '#A855F7', '#F8FAFC'].map((hex) => (
                      <button
                        key={`a_${hex}`}
                        type="button"
                        onClick={() => update({ accentColor: hex })}
                        className={`h-5 w-5 rounded border-2 ${
                          design.accentColor === hex ? 'scale-110 border-white' : 'border-slate-900'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-700/80 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-amber-400 bg-amber-500 px-5 py-2 font-display text-xs font-extrabold text-slate-950 hover:brightness-110"
          >
            <Check className="h-4 w-4 stroke-[3]" />
            {tr(lang, 'Готово', 'Done')}
          </button>
        </div>
      </div>
    </div>
  );
};
