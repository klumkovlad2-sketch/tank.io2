import React, { useEffect, useRef, useState } from 'react';
import { Bomb, Crosshair, Zap, RotateCcw, Check, Move } from 'lucide-react';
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
  showBombButton?: boolean;
  bombCount?: number;
  onDropBomb?: () => void;
  showActiveButton?: boolean;
  activeReady?: boolean;
  onUseActive?: () => void;
}

const STICK_RADIUS = 44;

const CONTROL_LABELS: Record<MobileControlKey, { ua: string; en: string }> = {
  move: { ua: 'Джойстик руху', en: 'Move Stick' },
  aim: { ua: 'Джойстик вогню', en: 'Aim & Fire Stick' },
  bomb: { ua: 'Кнопка бомби', en: 'Bomb Button' },
  active: { ua: 'Активний артефакт', en: 'Active Item' },
};

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  layout,
  lang,
  editMode = false,
  onChangeLayout,
  onExitEdit,
  onUpdate,
  showBombButton = false,
  bombCount = 0,
  onDropBomb,
  showActiveButton = false,
  activeReady = false,
  onUseActive,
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

  const updateAimStick = (clientX: number, clientY: number) => {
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
    stateRef.current.turretActive = true;
    stateRef.current.turretX = dx / maxR;
    stateRef.current.turretY = dy / maxR;
    stateRef.current.turretMagnitude = mag;
    stateRef.current.firePressed = mag >= 0.3;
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
    const xPct = Math.max(6, Math.min(94, (e.clientX / window.innerWidth) * 100));
    const yPct = Math.max(14, Math.min(92, (e.clientY / window.innerHeight) * 100));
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
        ? 'ring-4 ring-amber-400 cursor-grab active:cursor-grabbing'
        : 'ring-2 ring-sky-400/75 cursor-grab'
      : '';

  return (
    <div
      className={`fixed inset-0 select-none touch-none ${
        editMode ? 'z-50 bg-slate-950/65 backdrop-blur-[2px]' : 'pointer-events-none z-20'
      }`}
    >
      {/* Interactive Mobile Layout Editor Top Banner */}
      {editMode && (
        <div className="pointer-events-auto mx-auto mt-3 flex w-[94%] max-w-lg flex-col gap-2 rounded-2xl border-2 border-amber-400/80 bg-slate-900/95 p-3 text-slate-100 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-300">
              <Move className="h-4 w-4" />
              <span>
                {tr(lang, 'Редактор розкладки — перетягуйте елементи', 'Layout Editor — Drag Controls')}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeLayout?.(DEFAULT_MOBILE_LAYOUT)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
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
                {tr(lang, 'Зберегти', 'Save')}
              </button>
            </div>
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
        className={`pointer-events-auto fixed flex h-28 w-28 items-center justify-center rounded-full border-2 border-slate-900 bg-slate-900/45 shadow-lg backdrop-blur-[2px] ${editHighlight('move')}`}
      >
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-full border-2 border-slate-950 font-mono text-[9px] font-black text-white transition-transform duration-75 ${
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
          updateAimStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (editMode) {
            moveDragSlot(e);
            return;
          }
          if (aimPointerId.current !== e.pointerId) return;
          e.preventDefault();
          updateAimStick(e.clientX, e.clientY);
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
        className={`pointer-events-auto fixed flex h-28 w-28 items-center justify-center rounded-full border-2 border-rose-500/80 bg-rose-950/45 shadow-lg backdrop-blur-[2px] ${editHighlight('aim')}`}
      >
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-full border-2 border-slate-950 text-white transition-transform duration-75 ${
            aimActive ? 'bg-red-500' : 'bg-rose-600/90'
          }`}
          style={{ transform: `translate(${aimKnob.x}px, ${aimKnob.y}px)` }}
        >
          <Crosshair className="h-5 w-5" />
        </div>
      </div>

      {/* 3. BOMB BUTTON */}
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
          className={`pointer-events-auto fixed flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-amber-400 bg-slate-900/90 text-amber-300 shadow-lg active:scale-95 ${editHighlight('bomb')}`}
        >
          <Bomb className="h-5 w-5" />
          <span className="font-mono text-[10px] font-black">{bombCount}</span>
        </button>
      )}

      {/* 4. ACTIVE ITEM BUTTON */}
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
          className={`pointer-events-auto fixed flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 shadow-lg active:scale-95 ${
            activeReady
              ? 'border-amber-300 bg-amber-500 text-slate-950'
              : 'border-slate-500 bg-slate-900/85 text-slate-300'
          } ${editHighlight('active')}`}
        >
          <Zap className="h-5 w-5" />
          <span className="font-mono text-[9px] font-black">Q</span>
        </button>
      )}
    </div>
  );
};
