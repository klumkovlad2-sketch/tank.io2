import React, { useEffect, useRef, useState } from 'react';
import {
  Bomb,
  Crosshair,
  Zap,
  RotateCcw,
  Check,
  Move,
  Shield,
  RefreshCw,
  Wind,
  Sparkles,
} from 'lucide-react';
import {
  AppLanguage,
  DEFAULT_MOBILE_LAYOUT,
  MobileControlKey,
  MobileLayoutConfig,
  tr,
} from '../game/playerMeta';
import { TouchInputState } from '../game/types';

interface TouchControlsProps {
  visible: boolean;
  layout: MobileLayoutConfig;
  lang: AppLanguage;
  editMode?: boolean;
  onChangeLayout?: (next: MobileLayoutConfig) => void;
  onExitEdit?: () => void;
  onUpdate: (input: TouchInputState) => void;

  // Draft Arena Shield button
  showShieldButton?: boolean;
  shieldActive?: boolean;
  shieldReady?: boolean;
  shieldCooldown?: number;
  shieldCharges?: number;
  shieldMaxCharges?: number;
  onTriggerShield?: () => void;

  // Draft Arena Reload button
  showReloadButton?: boolean;
  ammo?: number;
  maxAmmo?: number;
  reloading?: boolean;
  reloadProgress?: number;
  onTriggerReload?: () => void;

  // Universal Dash / Phase Shift / Blink button (Classic Phantom, Roguelite Phantom, Draft Dash cards)
  showDashButton?: boolean;
  dashReady?: boolean;
  dashCooldown?: number;
  dashLabel?: string;
  onTriggerDash?: () => void;

  // Roguelite Bomb button
  showBombButton?: boolean;
  bombCount?: number;
  onDropBomb?: () => void;

  // Roguelite Active Artifact button
  showActiveButton?: boolean;
  activeReady?: boolean;
  activeCharges?: number;
  activeMaxCharges?: number;
  onUseActive?: () => void;

  // Roguelite Consumable button
  showConsumableButton?: boolean;
  consumableName?: string | null;
  onUseConsumable?: () => void;
}

const STICK_RADIUS = 44;

const CONTROL_KEYS: MobileControlKey[] = [
  'move',
  'aim',
  'shield',
  'reload',
  'dash',
  'bomb',
  'active',
  'consumable',
];

const CONTROL_LABELS: Record<MobileControlKey, { ua: string; en: string }> = {
  move: { ua: 'Рух', en: 'Move' },
  aim: { ua: 'Приціл', en: 'Aim/Fire' },
  shield: { ua: 'Щит', en: 'Shield' },
  reload: { ua: 'Перезар.', en: 'Reload' },
  dash: { ua: 'Ривок', en: 'Dash' },
  bomb: { ua: 'Бомба', en: 'Bomb' },
  active: { ua: 'Артефакт', en: 'Active' },
  consumable: { ua: 'Предмет', en: 'Item' },
};

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  layout,
  lang,
  editMode = false,
  onChangeLayout,
  onExitEdit,
  onUpdate,
  showShieldButton = false,
  shieldActive = false,
  shieldReady = false,
  shieldCooldown = 0,
  shieldCharges = 1,
  shieldMaxCharges = 1,
  onTriggerShield,
  showReloadButton = false,
  ammo = 0,
  maxAmmo = 3,
  reloading = false,
  reloadProgress = 1,
  onTriggerReload,
  showDashButton = false,
  dashReady = true,
  dashCooldown = 0,
  dashLabel,
  onTriggerDash,
  showBombButton = false,
  bombCount = 0,
  onDropBomb,
  showActiveButton = false,
  activeReady = false,
  activeCharges = 0,
  activeMaxCharges = 1,
  onUseActive,
  showConsumableButton = false,
  consumableName = null,
  onUseConsumable,
}) => {
  const [moveKnob, setMoveKnob] = useState({ x: 0, y: 0 });
  const [moveActive, setMoveActive] = useState(false);
  const [aimKnob, setAimKnob] = useState({ x: 0, y: 0 });
  const [aimActive, setAimActive] = useState(false);
  const [selectedControl, setSelectedControl] = useState<MobileControlKey>('move');

  const moveZoneRef = useRef<HTMLDivElement | null>(null);
  const aimZoneRef = useRef<HTMLDivElement | null>(null);
  const movePointerId = useRef<number | null>(null);
  const aimPointerId = useRef<number | null>(null);
  const dragControlRef = useRef<{ key: MobileControlKey; pointerId: number } | null>(null);

  const stateRef = useRef<TouchInputState>({
    active: false,
    moveX: 0,
    moveY: 0,
    magnitude: 0,
    firePressed: false,
    turretActive: false,
    turretX: 0,
    turretY: 0,
    turretMagnitude: 0,
  });

  const emit = () => onUpdate({ ...stateRef.current });

  useEffect(() => {
    if (!visible || editMode) {
      movePointerId.current = null;
      aimPointerId.current = null;
      setMoveKnob({ x: 0, y: 0 });
      setMoveActive(false);
      setAimKnob({ x: 0, y: 0 });
      setAimActive(false);
      stateRef.current = {
        active: false,
        moveX: 0,
        moveY: 0,
        magnitude: 0,
        firePressed: false,
        turretActive: false,
        turretX: 0,
        turretY: 0,
        turretMagnitude: 0,
      };
      emit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, editMode]);

  if (!visible && !editMode) return null;

  const updateMoveStick = (clientX: number, clientY: number) => {
    const el = moveZoneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const maxR = STICK_RADIUS * layout.move.scale;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    if (dist > 0.001) {
      dx = (dx / dist) * clamped;
      dy = (dy / dist) * clamped;
    }
    setMoveKnob({ x: dx / layout.move.scale, y: dy / layout.move.scale });
    stateRef.current.active = true;
    stateRef.current.moveX = dx / maxR;
    stateRef.current.moveY = dy / maxR;
    stateRef.current.magnitude = clamped / maxR;
    emit();
  };

  const updateAimStick = (clientX: number, clientY: number, justTapped = false) => {
    const el = aimZoneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const maxR = STICK_RADIUS * layout.aim.scale;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    if (dist > 0.001) {
      dx = (dx / dist) * clamped;
      dy = (dy / dist) * clamped;
    }
    setAimKnob({ x: dx / layout.aim.scale, y: dy / layout.aim.scale });
    const mag = clamped / maxR;
    stateRef.current.turretActive = mag > 0.08;
    stateRef.current.turretX = dx / maxR;
    stateRef.current.turretY = dy / maxR;
    stateRef.current.turretMagnitude = mag;
    // Allow either dragging outside deadzone OR tapping center to fire!
    stateRef.current.firePressed = mag >= 0.24 || justTapped;
    emit();
  };

  // Drag handlers for Mobile Layout Editor
  const startDragSlot = (key: MobileControlKey, e: React.PointerEvent<HTMLElement>) => {
    if (!editMode) return;
    e.preventDefault();
    e.stopPropagation();
    setSelectedControl(key);
    dragControlRef.current = { key, pointerId: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const moveDragSlot = (e: React.PointerEvent<HTMLElement>) => {
    if (!editMode || !dragControlRef.current || dragControlRef.current.pointerId !== e.pointerId) return;
    e.preventDefault();
    const key = dragControlRef.current.key;
    const xPct = Math.max(5, Math.min(95, (e.clientX / window.innerWidth) * 100));
    const yPct = Math.max(12, Math.min(93, (e.clientY / window.innerHeight) * 100));
    onChangeLayout?.({
      ...layout,
      [key]: { ...layout[key], xPct: Math.round(xPct * 10) / 10, yPct: Math.round(yPct * 10) / 10 },
    });
  };

  const endDragSlot = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragControlRef.current || dragControlRef.current.pointerId !== e.pointerId) return;
    dragControlRef.current = null;
  };

  const slotStyle = (key: MobileControlKey): React.CSSProperties => ({
    left: `${layout[key].xPct}%`,
    top: `${layout[key].yPct}%`,
    transform: `translate(-50%, -50%) scale(${layout[key].scale})`,
  });

  const editHighlight = (key: MobileControlKey) =>
    editMode
      ? selectedControl === key
        ? 'ring-4 ring-amber-400 cursor-grab active:cursor-grabbing z-50'
        : 'ring-2 ring-sky-400/75 cursor-grab'
      : '';

  const shortConsumable = consumableName
    ? consumableName.length > 7
      ? `${consumableName.slice(0, 6)}.`
      : consumableName
    : tr(lang, 'ПРЕДМ.', 'ITEM');

  return (
    <div
      className={`fixed inset-0 select-none touch-none ${
        editMode ? 'z-50 bg-slate-950/70 backdrop-blur-[2px]' : 'pointer-events-none z-20'
      }`}
    >
      {/* Interactive Mobile Layout Editor Top Banner */}
      {editMode && (
        <div className="pointer-events-auto mx-auto mt-2.5 flex w-[95%] max-w-xl flex-col gap-2 rounded-2xl border-2 border-amber-400/80 bg-slate-900/95 p-3 text-slate-100 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-300">
              <Move className="h-4 w-4 shrink-0" />
              <span>
                {tr(lang, 'Редактор керування — перетягуй кнопки', 'Touch Editor — Drag Any Control')}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeLayout?.(DEFAULT_MOBILE_LAYOUT)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
              >
                <RotateCcw className="h-3 w-3" />
                {tr(lang, 'Скинути', 'Reset')}
              </button>
              <button
                type="button"
                onClick={onExitEdit}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-400 bg-emerald-500 px-3 py-1 text-[11px] font-extrabold text-slate-950"
              >
                <Check className="h-3.5 w-3.5 stroke-[3]" />
                {tr(lang, 'Готово', 'Done')}
              </button>
            </div>
          </div>

          {/* Quick-select control chips */}
          <div className="flex flex-wrap gap-1">
            {CONTROL_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedControl(key)}
                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                  selectedControl === key
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                    : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500'
                }`}
              >
                {lang === 'en' ? CONTROL_LABELS[key].en : CONTROL_LABELS[key].ua}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-1.5">
            <span className="shrink-0 text-[11px] font-bold text-slate-300">
              {lang === 'en' ? CONTROL_LABELS[selectedControl].en : CONTROL_LABELS[selectedControl].ua}:
            </span>
            <input
              type="range"
              min={70}
              max={140}
              value={Math.round(layout[selectedControl].scale * 100)}
              onChange={(e) => {
                const scale = Number(e.target.value) / 100;
                onChangeLayout?.({
                  ...layout,
                  [selectedControl]: { ...layout[selectedControl], scale },
                });
              }}
              className="flex-1 accent-amber-400"
            />
            <span className="w-10 text-right font-mono text-xs font-bold text-amber-300">
              {layout[selectedControl].scale.toFixed(2)}×
            </span>
          </div>
        </div>
      )}

      {/* 1. MOVE JOYSTICK */}
      <div
        ref={moveZoneRef}
        style={slotStyle('move')}
        onPointerDown={(e) => {
          if (editMode) {
            startDragSlot('move', e);
            return;
          }
          if (movePointerId.current !== null) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          movePointerId.current = e.pointerId;
          setMoveActive(true);
          updateMoveStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (editMode) {
            moveDragSlot(e);
            return;
          }
          if (movePointerId.current !== e.pointerId) return;
          e.preventDefault();
          updateMoveStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (editMode) {
            endDragSlot(e);
            return;
          }
          if (movePointerId.current !== e.pointerId) return;
          movePointerId.current = null;
          setMoveKnob({ x: 0, y: 0 });
          setMoveActive(false);
          stateRef.current.active = false;
          stateRef.current.moveX = 0;
          stateRef.current.moveY = 0;
          stateRef.current.magnitude = 0;
          emit();
        }}
        onPointerCancel={(e) => {
          if (editMode) {
            endDragSlot(e);
            return;
          }
          if (movePointerId.current !== e.pointerId) return;
          movePointerId.current = null;
          setMoveKnob({ x: 0, y: 0 });
          setMoveActive(false);
          stateRef.current.active = false;
          stateRef.current.moveX = 0;
          stateRef.current.moveY = 0;
          stateRef.current.magnitude = 0;
          emit();
        }}
        className={`pointer-events-auto fixed flex h-28 w-28 items-center justify-center rounded-full border-2 border-slate-400/50 bg-slate-900/45 shadow-xl backdrop-blur-[2px] ${editHighlight('move')}`}
      >
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-full border-2 border-slate-950 font-mono text-[9px] font-black text-white shadow-md transition-colors duration-75 ${
            moveActive ? 'bg-blue-500' : 'bg-slate-800/90'
          }`}
          style={{ transform: `translate(${moveKnob.x}px, ${moveKnob.y}px)` }}
        >
          {tr(lang, 'РУХ', 'MOVE')}
        </div>
      </div>

      {/* 2. AIM & FIRE JOYSTICK */}
      <div
        ref={aimZoneRef}
        style={slotStyle('aim')}
        onPointerDown={(e) => {
          if (editMode) {
            startDragSlot('aim', e);
            return;
          }
          if (aimPointerId.current !== null) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          aimPointerId.current = e.pointerId;
          setAimActive(true);
          updateAimStick(e.clientX, e.clientY, true);
        }}
        onPointerMove={(e) => {
          if (editMode) {
            moveDragSlot(e);
            return;
          }
          if (aimPointerId.current !== e.pointerId) return;
          e.preventDefault();
          updateAimStick(e.clientX, e.clientY, false);
        }}
        onPointerUp={(e) => {
          if (editMode) {
            endDragSlot(e);
            return;
          }
          if (aimPointerId.current !== e.pointerId) return;
          aimPointerId.current = null;
          setAimKnob({ x: 0, y: 0 });
          setAimActive(false);
          stateRef.current.turretActive = false;
          stateRef.current.turretX = 0;
          stateRef.current.turretY = 0;
          stateRef.current.turretMagnitude = 0;
          stateRef.current.firePressed = false;
          emit();
        }}
        onPointerCancel={(e) => {
          if (editMode) {
            endDragSlot(e);
            return;
          }
          if (aimPointerId.current !== e.pointerId) return;
          aimPointerId.current = null;
          setAimKnob({ x: 0, y: 0 });
          setAimActive(false);
          stateRef.current.turretActive = false;
          stateRef.current.turretX = 0;
          stateRef.current.turretY = 0;
          stateRef.current.turretMagnitude = 0;
          stateRef.current.firePressed = false;
          emit();
        }}
        className={`pointer-events-auto fixed flex h-28 w-28 items-center justify-center rounded-full border-2 border-rose-400/75 bg-rose-950/45 shadow-xl backdrop-blur-[2px] ${editHighlight('aim')}`}
      >
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-full border-2 border-slate-950 text-white shadow-md transition-colors duration-75 ${
            aimActive ? 'bg-red-500' : 'bg-rose-600/90'
          }`}
          style={{ transform: `translate(${aimKnob.x}px, ${aimKnob.y}px)` }}
        >
          <Crosshair className="h-5 w-5" />
        </div>
      </div>

      {/* 3. SHIELD / BLOCK BUTTON (Draft Arena) */}
      {(showShieldButton || editMode) && (
        <button
          type="button"
          style={slotStyle('shield')}
          onPointerDown={(e) => {
            if (editMode) {
              startDragSlot('shield', e);
              return;
            }
            e.preventDefault();
            e.stopPropagation();
            onTriggerShield?.();
          }}
          onPointerMove={(e) => editMode && moveDragSlot(e)}
          onPointerUp={(e) => editMode && endDragSlot(e)}
          className={`pointer-events-auto fixed flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 shadow-lg transition active:scale-95 ${
            shieldActive
              ? 'border-cyan-200 bg-cyan-400 text-slate-950 shadow-cyan-400/40'
              : shieldReady || editMode
              ? 'border-sky-400 bg-slate-900/90 text-sky-300'
              : 'border-slate-600 bg-slate-900/75 text-slate-400'
          } ${editHighlight('shield')}`}
        >
          <Shield className="h-5 w-5" />
          <span className="font-mono text-[9px] font-black leading-tight">
            {editMode
              ? tr(lang, 'ЩИТ', 'SHIELD')
              : shieldActive
              ? tr(lang, 'БЛОК', 'BLOCK')
              : shieldCharges > 0
              ? shieldMaxCharges > 1
                ? `${shieldCharges}/${shieldMaxCharges}`
                : tr(lang, 'ЩИТ', 'SHIELD')
              : `${Math.max(0.1, shieldCooldown).toFixed(1)}s`}
          </span>
        </button>
      )}

      {/* 4. RELOAD BUTTON (Draft Arena) */}
      {(showReloadButton || editMode) && (
        <button
          type="button"
          style={slotStyle('reload')}
          onPointerDown={(e) => {
            if (editMode) {
              startDragSlot('reload', e);
              return;
            }
            e.preventDefault();
            e.stopPropagation();
            onTriggerReload?.();
          }}
          onPointerMove={(e) => editMode && moveDragSlot(e)}
          onPointerUp={(e) => editMode && endDragSlot(e)}
          className={`pointer-events-auto fixed flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 shadow-lg transition active:scale-95 ${
            reloading
              ? 'border-amber-300 bg-amber-500/25 text-amber-200'
              : ammo < maxAmmo || editMode
              ? 'border-slate-300 bg-slate-900/90 text-slate-100'
              : 'border-slate-600 bg-slate-900/70 text-slate-400'
          } ${editHighlight('reload')}`}
        >
          <RefreshCw className={`h-4 w-4 ${reloading ? 'animate-spin' : ''}`} />
          <span className="mt-0.5 font-mono text-[9px] font-black leading-none">
            {editMode
              ? 'R'
              : reloading
              ? `${Math.round(reloadProgress * 100)}%`
              : `${ammo}/${maxAmmo}`}
          </span>
        </button>
      )}

      {/* 5. DASH / PHASE SHIFT / ABILITY BUTTON (Classic Phantom, Roguelite Phantom, Draft Dash Cards) */}
      {(showDashButton || editMode) && (
        <button
          type="button"
          style={slotStyle('dash')}
          onPointerDown={(e) => {
            if (editMode) {
              startDragSlot('dash', e);
              return;
            }
            e.preventDefault();
            e.stopPropagation();
            onTriggerDash?.();
          }}
          onPointerMove={(e) => editMode && moveDragSlot(e)}
          onPointerUp={(e) => editMode && endDragSlot(e)}
          className={`pointer-events-auto fixed flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 shadow-lg transition active:scale-95 ${
            dashReady || editMode
              ? 'border-cyan-400 bg-slate-900/90 text-cyan-300'
              : 'border-slate-600 bg-slate-900/75 text-slate-400'
          } ${editHighlight('dash')}`}
        >
          <Wind className="h-5 w-5" />
          <span className="font-mono text-[9px] font-black leading-none">
            {editMode
              ? tr(lang, 'РИВОК', 'DASH')
              : dashReady
              ? dashLabel ?? tr(lang, 'РИВОК', 'DASH')
              : `${Math.max(0.1, dashCooldown).toFixed(1)}s`}
          </span>
        </button>
      )}

      {/* 6. BOMB BUTTON (Roguelite) */}
      {(showBombButton || editMode) && (
        <button
          type="button"
          style={slotStyle('bomb')}
          onPointerDown={(e) => {
            if (editMode) {
              startDragSlot('bomb', e);
              return;
            }
            e.preventDefault();
            e.stopPropagation();
            onDropBomb?.();
          }}
          onPointerMove={(e) => editMode && moveDragSlot(e)}
          onPointerUp={(e) => editMode && endDragSlot(e)}
          className={`pointer-events-auto fixed flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 shadow-lg transition active:scale-95 ${
            bombCount > 0 || editMode
              ? 'border-amber-400 bg-slate-900/90 text-amber-300'
              : 'border-slate-600 bg-slate-900/75 text-slate-400'
          } ${editHighlight('bomb')}`}
        >
          <Bomb className="h-5 w-5" />
          <span className="font-mono text-[10px] font-black leading-none">
            {editMode ? tr(lang, 'МІНА', 'BOMB') : bombCount}
          </span>
        </button>
      )}

      {/* 7. ACTIVE ARTIFACT BUTTON (Roguelite Q) */}
      {(showActiveButton || editMode) && (
        <button
          type="button"
          style={slotStyle('active')}
          onPointerDown={(e) => {
            if (editMode) {
              startDragSlot('active', e);
              return;
            }
            e.preventDefault();
            e.stopPropagation();
            onUseActive?.();
          }}
          onPointerMove={(e) => editMode && moveDragSlot(e)}
          onPointerUp={(e) => editMode && endDragSlot(e)}
          className={`pointer-events-auto fixed flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 shadow-lg transition active:scale-95 ${
            activeReady
              ? 'border-amber-300 bg-amber-500 text-slate-950'
              : 'border-slate-500 bg-slate-900/85 text-slate-300'
          } ${editHighlight('active')}`}
        >
          <Zap className="h-5 w-5" />
          <span className="font-mono text-[9px] font-black leading-none">
            {editMode
              ? 'Q'
              : activeReady
              ? 'Q'
              : `${activeCharges}/${Math.max(1, activeMaxCharges)}`}
          </span>
        </button>
      )}

      {/* 8. CONSUMABLE BUTTON (Roguelite F) */}
      {(showConsumableButton || editMode) && (
        <button
          type="button"
          style={slotStyle('consumable')}
          onPointerDown={(e) => {
            if (editMode) {
              startDragSlot('consumable', e);
              return;
            }
            e.preventDefault();
            e.stopPropagation();
            onUseConsumable?.();
          }}
          onPointerMove={(e) => editMode && moveDragSlot(e)}
          onPointerUp={(e) => editMode && endDragSlot(e)}
          className={`pointer-events-auto fixed flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-emerald-400 bg-slate-900/90 px-1 text-emerald-300 shadow-lg transition active:scale-95 ${editHighlight('consumable')}`}
        >
          <Sparkles className="h-4 w-4" />
          <span className="max-w-full truncate font-mono text-[8px] font-black leading-tight">
            {editMode ? 'F' : shortConsumable}
          </span>
        </button>
      )}
    </div>
  );
};
