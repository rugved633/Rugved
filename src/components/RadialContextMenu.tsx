import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Car,
  Compass,
  DoorOpen,
  Hammer,
  LogOut,
  MessageCircle,
  Smartphone,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { GameHudState } from '../game/types';

export type RadialActionId =
  | 'vehicle'
  | 'recruit_gang'
  | 'switch_char'
  | 'car_gate'
  | 'interact'
  | 'phone'
  | 'map'
  | 'build';

interface RadialSlice {
  id: RadialActionId;
  label: string;
  subtitle: string;
  accentHex: string;
  fillActive: string;
  icon: React.ReactNode;
}

interface RadialContextMenuProps {
  x: number;
  y: number;
  openedByTouch: boolean;
  rotatedLandscape?: boolean;
  hud: GameHudState;
  onSelect: (action: RadialActionId) => void;
  onClose: () => void;
}

const WHEEL_SIZE = 316;
const CX = WHEEL_SIZE / 2;
const CY = WHEEL_SIZE / 2;
const OUTER_R = 148;
const INNER_R = 52;
const ICON_R = 101;
const DEADZONE_R = 44;

function polarToCartesian(cx: number, cy: number, r: number, angleDegFromTop: number) {
  const rad = ((angleDegFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function createWedgePath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
): string {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p3 = polarToCartesian(cx, cy, rInner, endDeg);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const RadialContextMenu: React.FC<RadialContextMenuProps> = ({
  x,
  y,
  openedByTouch,
  rotatedLandscape = false,
  hud,
  onSelect,
  onClose,
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const activeIndexRef = useRef<number | null>(null);
  const hasDraggedOutRef = useRef(false);

  // Clamp wheel inside stage margins so slices never clip off screen
  const pos = useMemo(() => {
    const margin = WHEEL_SIZE / 2 + 12;
    const rawW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const rawH = typeof window !== 'undefined' ? window.innerHeight : 720;
    const vw = rotatedLandscape ? rawH : rawW;
    const vh = rotatedLandscape ? rawW : rawH;
    return {
      cx: Math.max(margin, Math.min(vw - margin, x)),
      cy: Math.max(margin, Math.min(vh - margin, y)),
    };
  }, [x, y, rotatedLandscape]);

  const slices: RadialSlice[] = useMemo(() => {
    const nextChar = hud.characterId === 'rugved' ? 'Vinod' : 'Rugved';
    const vehicleLabel = hud.ridingTrain
      ? 'Disembark'
      : hud.inVehicle
        ? 'Exit Vehicle'
        : 'Enter Vehicle';
    const vehicleSub = hud.ridingTrain
      ? 'Express Train'
      : hud.inVehicle
        ? 'Step Out'
        : hud.nearestCarLabel || 'Nearest / Summon';

    const recruitSub = hud.nearbyPrompt?.canRecruit
      ? `Recruit (${hud.gangCount}/${hud.gangMax})`
      : hud.gangCount >= hud.gangMax
        ? `Squad Full (${hud.gangMax}/${hud.gangMax})`
        : `Squad ${hud.gangCount}/${hud.gangMax}`;

    const interactLabel = hud.inVehicle ? 'Honk Horn' : 'Interact';
    const interactSub = hud.inVehicle
      ? 'Alert Street'
      : hud.nearbyPrompt?.label || 'Meet / Place';

    return [
      {
        id: 'vehicle',
        label: vehicleLabel,
        subtitle: vehicleSub,
        accentHex: hud.inVehicle ? '#f43f5e' : '#38bdf8',
        fillActive: hud.inVehicle ? 'rgba(244, 63, 94, 0.28)' : 'rgba(56, 189, 248, 0.26)',
        icon: hud.inVehicle ? <LogOut className="w-5 h-5" /> : <Car className="w-5 h-5" />,
      },
      {
        id: 'recruit_gang',
        label: 'Recruit Gang',
        subtitle: recruitSub,
        accentHex: '#22c55e',
        fillActive: 'rgba(34, 197, 94, 0.28)',
        icon: <UserPlus className="w-5 h-5" />,
      },
      {
        id: 'switch_char',
        label: 'Switch Character',
        subtitle: `To ${nextChar}`,
        accentHex: '#f59e0b',
        fillActive: 'rgba(245, 158, 11, 0.28)',
        icon: <Users className="w-5 h-5" />,
      },
      {
        id: 'car_gate',
        label: hud.carDoorOpen ? 'Close Gate' : 'Open Gate',
        subtitle: 'Vehicle Door',
        accentHex: '#22d3ee',
        fillActive: 'rgba(34, 211, 238, 0.26)',
        icon: <DoorOpen className="w-5 h-5" />,
      },
      {
        id: 'interact',
        label: interactLabel,
        subtitle: interactSub,
        accentHex: '#fbbf24',
        fillActive: 'rgba(251, 191, 36, 0.26)',
        icon: <MessageCircle className="w-5 h-5" />,
      },
      {
        id: 'phone',
        label: 'Phone',
        subtitle: 'Crew & Vehicles',
        accentHex: '#10b981',
        fillActive: 'rgba(16, 185, 129, 0.26)',
        icon: <Smartphone className="w-5 h-5" />,
      },
      {
        id: 'map',
        label: 'India Atlas',
        subtitle: 'Map & Travel',
        accentHex: '#60a5fa',
        fillActive: 'rgba(96, 165, 250, 0.26)',
        icon: <Compass className="w-5 h-5" />,
      },
      {
        id: 'build',
        label: 'Build',
        subtitle: `Structures (${hud.builtBuildings.length})`,
        accentHex: '#f59e0b',
        fillActive: 'rgba(245, 158, 11, 0.28)',
        icon: <Hammer className="w-5 h-5" />,
      },
    ];
  }, [hud]);

  const sliceAngle = 360 / slices.length;

  const updateSelectionFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const stageX = rotatedLandscape ? clientY : clientX;
      const stageY =
        rotatedLandscape && typeof window !== 'undefined'
          ? window.innerWidth - clientX
          : clientY;
      const dx = stageX - pos.cx;
      const dy = stageY - pos.cy;
      const dist = Math.hypot(dx, dy);

      if (dist < DEADZONE_R || dist > OUTER_R + 48) {
        activeIndexRef.current = null;
        setActiveIndex(null);
        return null;
      }

      hasDraggedOutRef.current = true;
      const deg = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
      const idx = Math.floor(((deg + sliceAngle / 2) % 360) / sliceAngle);
      activeIndexRef.current = idx;
      setActiveIndex(idx);
      return idx;
    },
    [pos.cx, pos.cy, rotatedLandscape, sliceAngle],
  );

  // Support long-press drag-and-release as well as desktop mouse move
  useEffect(() => {
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      const t = e.touches[0];
      updateSelectionFromClient(t.clientX, t.clientY);
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!openedByTouch) return;
      // If user held & dragged onto a slice, trigger immediately on lift!
      // If they stayed in center deadzone, keep menu open so they can tap any slice.
      if (hasDraggedOutRef.current) {
        e.preventDefault();
        const idx = activeIndexRef.current;
        if (idx !== null && slices[idx]) {
          onSelect(slices[idx].id);
        } else {
          onClose();
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, onSelect, openedByTouch, slices, updateSelectionFromClient]);

  const activeSlice = activeIndex !== null ? slices[activeIndex] : null;

  return (
    <div
      className="fixed inset-0 z-30 select-none cursor-pointer"
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseMove={(e) => {
        updateSelectionFromClient(e.clientX, e.clientY);
      }}
      onMouseDown={(e) => {
        if (e.button === 2) {
          e.preventDefault();
          onClose();
        }
      }}
      onClick={(e) => {
        const idx = updateSelectionFromClient(e.clientX, e.clientY);
        if (idx === null) {
          onClose();
        } else if (slices[idx]) {
          onSelect(slices[idx].id);
        }
      }}
    >
      {/* Radial Wheel Positioned at Cursor / Finger */}
      <div
        className="absolute pointer-events-none"
        style={{
          left: pos.cx - CX,
          top: pos.cy - CY,
          width: WHEEL_SIZE,
          height: WHEEL_SIZE,
        }}
      >
        <svg
          width={WHEEL_SIZE}
          height={WHEEL_SIZE}
          viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
          className="overflow-visible drop-shadow-[0_14px_34px_rgba(0,0,0,0.85)]"
        >
          {/* Outer subtle ring border */}
          <circle
            cx={CX}
            cy={CY}
            r={OUTER_R + 2}
            fill="rgba(7, 11, 20, 0.88)"
            stroke="rgba(148, 163, 184, 0.35)"
            strokeWidth="1.5"
          />

          {/* 8 Interactive Radial Sectors */}
          {slices.map((slice, idx) => {
            const startDeg = idx * sliceAngle - sliceAngle / 2 + 1.4;
            const endDeg = idx * sliceAngle + sliceAngle / 2 - 1.4;
            const isActive = activeIndex === idx;
            const d = createWedgePath(
              CX,
              CY,
              INNER_R,
              isActive ? OUTER_R + 6 : OUTER_R,
              startDeg,
              endDeg,
            );
            return (
              <path
                key={slice.id}
                d={d}
                fill={isActive ? slice.fillActive : 'rgba(15, 23, 42, 0.86)'}
                stroke={isActive ? slice.accentHex : 'rgba(51, 65, 85, 0.7)'}
                strokeWidth={isActive ? 2.2 : 1}
                className="transition-all duration-100"
              />
            );
          })}

          {/* Inner Hub Ring */}
          <circle
            cx={CX}
            cy={CY}
            r={INNER_R - 3}
            fill="rgba(9, 13, 22, 0.96)"
            stroke={activeSlice ? activeSlice.accentHex : 'rgba(251, 191, 36, 0.5)'}
            strokeWidth="2"
          />
        </svg>

        {/* Slice Icons + Short Labels */}
        {slices.map((slice, idx) => {
          const angleDeg = idx * sliceAngle;
          const pt = polarToCartesian(CX, CY, ICON_R, angleDeg);
          const isActive = activeIndex === idx;
          return (
            <div
              key={slice.id}
              style={{
                left: pt.x,
                top: pt.y,
                color: isActive ? '#ffffff' : slice.accentHex,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center w-16 transition-transform duration-100 ${
                isActive ? 'scale-110' : 'opacity-90'
              }`}
            >
              <div
                className="p-1.5 rounded-full"
                style={{
                  backgroundColor: isActive ? slice.accentHex : 'rgba(15, 23, 42, 0.85)',
                  color: isActive ? '#090d14' : slice.accentHex,
                }}
              >
                {slice.icon}
              </div>
              <span className="mt-0.5 text-[9.5px] font-bold tracking-tight text-center leading-tight text-slate-100 whitespace-nowrap">
                {slice.label.replace(' Character', '').replace(' Vehicle', '')}
              </span>
            </div>
          );
        })}

        {/* Center Hub Status / Cancel */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="pointer-events-auto absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[90px] h-[90px] rounded-full flex flex-col items-center justify-center text-center px-1.5 cursor-pointer"
          title="Close Quick Wheel"
        >
          {activeSlice ? (
            <>
              <span
                className="text-[11px] font-extrabold uppercase tracking-wider leading-tight"
                style={{ color: activeSlice.accentHex }}
              >
                {activeSlice.label}
              </span>
              <span className="mt-0.5 text-[9.5px] text-slate-300 leading-tight line-clamp-2">
                {activeSlice.subtitle}
              </span>
            </>
          ) : (
            <>
              <X className="w-4 h-4 text-slate-400 mb-0.5" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 leading-tight">
                Quick Wheel
              </span>
              <span className="text-[9px] text-slate-400 leading-tight mt-0.5">
                Pick Action
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
