import React from 'react';
import { Monitor, Volume2, Sliders, Smartphone, Eye, X, Check, Radar, Shield } from 'lucide-react';
import {
  AppSettings,
  MinimapSizeOption,
  ParticleIntensity,
  ShieldKeyOption,
  tr,
} from '../game/playerMeta';
import { GraphicsMode } from '../game/tankClasses';

interface OptionsModalProps {
  settings: AppSettings;
  graphicsMode: GraphicsMode;
  onChangeSettings: (patch: Partial<AppSettings>) => void;
  onChangeGraphicsMode: (mode: GraphicsMode) => void;
  onOpenMobileLayoutEditor: () => void;
  onClose: () => void;
}

export const OptionsModal: React.FC<OptionsModalProps> = ({
  settings,
  graphicsMode,
  onChangeSettings,
  onChangeGraphicsMode,
  onOpenMobileLayoutEditor,
  onClose,
}) => {
  const lang = settings.language;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-3 backdrop-blur-sm">
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-2 border-slate-600 bg-slate-900/95 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700/80 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-white">
                {tr(lang, 'НАЛАШТУВАННЯ', 'OPTIONS')}
              </h2>
              <p className="text-[11px] text-slate-400">
                {tr(lang, 'Графіка, інтерфейс HUD, звук та керування', 'Graphics, HUD, Audio & Controls')}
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

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* 1. Graphics & Effects */}
          <section className="rounded-xl border border-slate-700/80 bg-slate-950/60 p-3.5">
            <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-400">
              <Monitor className="h-3.5 w-3.5" />
              {tr(lang, 'Графіка та ефекти', 'Graphics & Effects')}
            </div>

            <div className="space-y-3">
              {/* Theme */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-200">
                  {tr(lang, 'Тема графіки', 'Visual Theme')}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeGraphicsMode('classic')}
                    className={`rounded-lg border px-3 py-1 text-xs font-bold transition ${
                      graphicsMode === 'classic'
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {tr(lang, 'Класика', 'Classic')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeGraphicsMode('grim')}
                    className={`rounded-lg border px-3 py-1 text-xs font-bold transition ${
                      graphicsMode === 'grim'
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {tr(lang, 'Темна (Grim)', 'Dark (Grim)')}
                  </button>
                </div>
              </div>

              {/* CRT Mode Toggle (Default OFF) */}
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-200">
                    {tr(lang, 'CRT-режим (ретро-сканлінії)', 'CRT Mode (Scanlines & Aberration)')}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {tr(lang, 'Вимкнено за замовчуванням для максимальної чіткості', 'Off by default for crisp clarity')}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.crtMode}
                  onChange={(e) => onChangeSettings({ crtMode: e.target.checked })}
                  className="h-4 w-4 accent-amber-500"
                />
              </label>

              {/* Particle / Teardown Debris Intensity */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-200">
                  {tr(lang, 'Частинки та уламки (Teardown)', 'Particles & Debris Intensity')}
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ['low', tr(lang, 'Низька', 'Low')],
                      ['medium', tr(lang, 'Середня', 'Med')],
                      ['high', tr(lang, 'Висока', 'High')],
                    ] as Array<[ParticleIntensity, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeSettings({ particleIntensity: val })}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                        settings.particleIntensity === val
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-700 bg-slate-800 text-slate-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 2. HUD & Interface */}
          <section className="rounded-xl border border-slate-700/80 bg-slate-950/60 p-3.5">
            <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
              <Eye className="h-3.5 w-3.5" />
              {tr(lang, 'Інтерфейс HUD (Roguelite)', 'HUD & Interface')}
            </div>

            <div className="space-y-2.5">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-200">
                  {tr(lang, 'Показувати характеристики зліва', 'Show Left-Side Live Stats')}
                </span>
                <input
                  type="checkbox"
                  checked={settings.showLeftStats}
                  onChange={(e) => onChangeSettings({ showLeftStats: e.target.checked })}
                  className="h-4 w-4 accent-emerald-500"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-200">
                  {tr(lang, 'Показувати зібрані артефакти справа', 'Show Right-Side Artifacts List')}
                </span>
                <input
                  type="checkbox"
                  checked={settings.showRightArtifacts}
                  onChange={(e) => onChangeSettings({ showRightArtifacts: e.target.checked })}
                  className="h-4 w-4 accent-emerald-500"
                />
              </label>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-200">
                  {tr(lang, 'Розмір мінікарти', 'Minimap Size')}
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ['small', tr(lang, 'Мала', 'Small')],
                      ['medium', tr(lang, 'Середня', 'Medium')],
                      ['large', tr(lang, 'Велика', 'Large')],
                    ] as Array<[MinimapSizeOption, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeSettings({ minimapSize: val })}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                        settings.minimapSize === val
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-700 bg-slate-800 text-slate-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-slate-800 pt-2.5">
                <div>
                  <div className="text-xs font-semibold text-slate-200">
                    {tr(lang, 'Точні цифри на картах (Драфт-Арена)', 'Exact Card Stat Numbers (Draft Arena)')}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {tr(
                      lang,
                      'Увімкнено: точні % та секунди · Вимкнено: якісні описи (як у ROUNDS)',
                      'On: exact % and seconds · Off: qualitative labels (ROUNDS style)'
                    )}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showExactCardStats}
                  onChange={(e) => onChangeSettings({ showExactCardStats: e.target.checked })}
                  className="h-4 w-4 accent-emerald-500"
                />
              </label>
            </div>
          </section>

          {/* 3. Audio */}
          <section className="rounded-xl border border-slate-700/80 bg-slate-950/60 p-3.5">
            <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-sky-400">
              <Volume2 className="h-3.5 w-3.5" />
              {tr(lang, 'Звук та музика', 'Audio & Music')}
            </div>

            <div className="space-y-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-200">
                    {tr(lang, 'Гучність ефектів (SFX)', 'Sound Effects (SFX)')}
                  </span>
                  <span className="font-mono text-sky-300">
                    {Math.round(settings.sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.sfxVolume * 100)}
                  onChange={(e) => onChangeSettings({ sfxVolume: Number(e.target.value) / 100 })}
                  className="w-full accent-sky-400"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-200">
                    {tr(lang, 'Гучність музики (BGM)', 'Background Music (BGM)')}
                  </span>
                  <span className="font-mono text-sky-300">
                    {Math.round(settings.bgmVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.bgmVolume * 100)}
                  onChange={(e) => onChangeSettings({ bgmVolume: Number(e.target.value) / 100 })}
                  className="w-full accent-sky-400"
                />
              </div>
            </div>
          </section>

          {/* 4. Mobile Controls & AI Debug */}
          <section className="rounded-xl border border-slate-700/80 bg-slate-950/60 p-3.5">
            <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-violet-400">
              <Smartphone className="h-3.5 w-3.5" />
              {tr(lang, 'Керування та відлагодження', 'Controls & Debug')}
            </div>

            <div className="space-y-2.5">
              {/* PC Shield Keybind for Draft Arena */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-sky-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-200">
                      {tr(lang, 'Клавіша щита (ПК · Драфт-Арена)', 'Shield Key (PC · Draft Arena)')}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {tr(
                        lang,
                        'Універсальний блок снарядів (можна змінити у будь-який момент)',
                        'Universal projectile block (changeable anytime)'
                      )}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ['shift', 'Shift'],
                      ['rmb', tr(lang, 'ПКМ', 'RMB')],
                      ['e', 'E'],
                    ] as Array<[ShieldKeyOption, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeSettings({ shieldKey: val })}
                      className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-extrabold transition ${
                        settings.shieldKey === val
                          ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                          : 'border-slate-700 bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-200">
                    {tr(lang, 'Мобільні сенсорні джойстики', 'Enable On-Screen Touch Controls')}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {tr(lang, 'Автоматично активується на сенсорних екранах', 'Auto-enabled on touch devices')}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.forceTouchControls}
                  onChange={(e) => onChangeSettings({ forceTouchControls: e.target.checked })}
                  className="h-4 w-4 accent-violet-500"
                />
              </label>

              <button
                type="button"
                onClick={onOpenMobileLayoutEditor}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-violet-500/60 bg-violet-950/50 py-2 text-xs font-bold text-violet-200 hover:bg-violet-900/60"
              >
                <Smartphone className="h-3.5 w-3.5" />
                {tr(lang, 'Редактор розкладки мобільного керування', 'Edit Mobile Controls Layout')}
              </button>

              <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-slate-800 pt-2.5">
                <div className="flex items-center gap-2">
                  <Radar className="h-4 w-4 text-emerald-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-200">
                      {tr(lang, 'Показувати промені ШІ (8-Ray Feelers)', 'Show AI Navigation Rays (8-Ray)')}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {tr(
                        lang,
                        'Зелені — вільно, червоні — перешкода, жовтий — обраний курс',
                        'Green = clear, Red = blocked, Yellow = steering vector'
                      )}
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showAiRays}
                  onChange={(e) => onChangeSettings({ showAiRays: e.target.checked })}
                  className="h-4 w-4 accent-emerald-500"
                />
              </label>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-700/80 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-sky-400 bg-sky-500 px-5 py-2 font-display text-xs font-extrabold text-slate-950 hover:brightness-110"
          >
            <Check className="h-4 w-4 stroke-[3]" />
            {tr(lang, 'Застосувати', 'Apply & Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
