import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Car,
  Crosshair,
  DoorOpen,
  Focus,
  Gauge,
  LogOut,
  MessageCircle,
  Repeat,
  RotateCw,
  UserPlus,
  Volume2,
  Zap,
} from 'lucide-react';
import { GameHudState, WeaponId } from '../game/types';
import { ButtonLayoutConfig, ControlButtonId } from '../game/buttonLayout';

export interface MobileGamepadProps {
  hud: GameHudState;
  buttonLayout: ButtonLayoutConfig;
  rotatedLandscape?: boolean;
  compactLandscape?: boolean;
  onMove: (x: number, y: number, sprint?: boolean) => void;
  onDriveInput: (throttle: number, steer: number, lift?: number, handbrake?: boolean) => void;
  onFireChange: (firing: boolean) => void;
  onToggleAim: () => void;
  onJump: () => void;
  onReload: () => void;
  onCycleCamera: () => void;
  onInteract: () => void;
  onEnterOrExitVehicle: () => void;
  onToggleCarGate: () => void;
  onSetDriveMode: (mode: 'manual' | 'cruise') => void;
  onHonkHorn: () => void;
  onStartTaxiJob: () => void;
  onRecruitGang: () => void;
  onSelectWeapon: (id: WeaponId) => void;
}

interface StickVec {
  x: number;
  y: number;
}

const ZERO_STICK: StickVec = { x: 0, y: 0 };

export const MobileGamepad: React.FC<MobileGamepadProps> = ({
  hud,
  buttonLayout,
  rotatedLandscape = false,
  compactLandscape = false,
  onMove,
  onDriveInput,
  onFireChange,
  onToggleAim,
  onJump,
  onReload,
  onCycleCamera,
  onInteract,
  onEnterOrExitVehicle,
  onToggleCarGate,
  onSetDriveMode,
  onHonkHorn,
  onStartTaxiJob,
  onRecruitGang,
  onSelectWeapon,
}) => {
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const stickTravelPxRef = useRef<number>(compactLandscape ? 32 : 40);

  const onMoveRef = useRef(onMove);
  const onDriveInputRef = useRef(onDriveInput);
  const onFireChangeRef = useRef(onFireChange);
  onMoveRef.current = onMove;
  onDriveInputRef.current = onDriveInput;
  onFireChangeRef.current = onFireChange;

  const [stick, setStick] = useState<StickVec>(ZERO_STICK);
  const stickRef = useRef<StickVec>(ZERO_STICK);
  const [sprintLocked, setSprintLocked] = useState(false);
  const sprintRef = useRef(false);
  const [firingActive, setFiringActive] = useState(false);

  const actionFlagsRef = useRef({
    up: false,
    down: false,
    handbrake: false,
  });

  const isAirOrSub =
    hud.inVehicle === 'helicopter' ||
    hud.inVehicle === 'airplane' ||
    hud.inVehicle === 'submarine';

  const isVis = (id: ControlButtonId) => buttonLayout.buttons[id]?.visible !== false;
  const btnStyle = (id: ControlButtonId): React.CSSProperties | undefined => {
    const c = buttonLayout.buttons[id];
    if (!c) return undefined;
    if (c.x === 0 && c.y === 0 && c.scale === 1 && c.opacity === 1) return undefined;
    return {
      transform: `translate3d(${c.x}px, ${c.y}px, 0) scale(${c.scale})`,
      opacity: c.opacity,
    };
  };

  const syncMovementOutput = useCallback(
    (vec: StickVec, sprint: boolean) => {
      if (hud.inVehicle) {
        const flags = actionFlagsRef.current;
        const throttle = Math.abs(vec.y) > 0.08 ? -vec.y : 0;
        const steer = Math.abs(vec.x) > 0.06 ? vec.x : 0;
        const lift = (flags.up ? 1 : 0) - (flags.down ? 1 : 0);
        onDriveInputRef.current(throttle, steer, lift, flags.handbrake);
        onMoveRef.current(0, 0, false);
        return;
      }

      const mag = Math.hypot(vec.x, vec.y);
      const active = mag > 0.06;
      onMoveRef.current(active ? vec.x : 0, active ? vec.y : 0, active && (sprint || mag > 0.55));
    },
    [hud.inVehicle],
  );

  const setActionFlag = (key: keyof typeof actionFlagsRef.current, val: boolean) => {
    actionFlagsRef.current[key] = val;
    syncMovementOutput(stickRef.current, sprintRef.current);
  };

  // Only reset active inputs when switching between foot, vehicle, or express train
  useEffect(() => {
    stickPointerIdRef.current = null;
    stickRef.current = ZERO_STICK;
    actionFlagsRef.current = {
      up: false,
      down: false,
      handbrake: false,
    };
    setStick(ZERO_STICK);
    setFiringActive(false);
    onDriveInputRef.current(0, 0, 0, false);
    onMoveRef.current(0, 0, false);
    onFireChangeRef.current(false);
  }, [hud.inVehicle, hud.ridingTrain]);

  useEffect(() => {
    const resetAllInputs = () => {
      stickPointerIdRef.current = null;
      stickRef.current = ZERO_STICK;
      actionFlagsRef.current = {
        up: false,
        down: false,
        handbrake: false,
      };
      setStick(ZERO_STICK);
      setFiringActive(false);
      onDriveInputRef.current(0, 0, 0, false);
      onMoveRef.current(0, 0, false);
      onFireChangeRef.current(false);
    };
    window.addEventListener('blur', resetAllInputs);
    return () => {
      window.removeEventListener('blur', resetAllInputs);
      resetAllInputs();
    };
  }, []);

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const baseSize = Math.min(rect.width, rect.height);
    const maxRadius = baseSize * 0.36;
    stickTravelPxRef.current = Math.round(baseSize * 0.31);

    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const dx = rotatedLandscape ? rawDy : rawDx;
    const dy = rotatedLandscape ? -rawDx : rawDy;
    const dist = Math.hypot(dx, dy);

    if (dist < 4) {
      stickRef.current = ZERO_STICK;
      setStick(ZERO_STICK);
      syncMovementOutput(ZERO_STICK, sprintRef.current);
      return;
    }

    const clamped = Math.min(dist, maxRadius);
    const nx = ((dx / dist) * clamped) / maxRadius;
    const ny = ((dy / dist) * clamped) / maxRadius;
    const next = { x: nx, y: ny };

    stickRef.current = next;
    setStick(next);
    syncMovementOutput(next, sprintRef.current);
  };

  const releaseStick = () => {
    stickPointerIdRef.current = null;
    stickRef.current = ZERO_STICK;
    setStick(ZERO_STICK);
    syncMovementOutput(ZERO_STICK, sprintRef.current);
  };

  const toggleSprint = () => {
    const next = !sprintLocked;
    sprintRef.current = next;
    setSprintLocked(next);
    syncMovementOutput(stickRef.current, next);
  };

  const cycleNextWeapon = () => {
    const fallback: WeaponId[] = ['fists'];
    const list = hud.ownedWeapons.length > 0 ? hud.ownedWeapons : fallback;
    const idx = list.indexOf(hud.weaponId);
    const next = list[(idx + 1) % list.length];
    onSelectWeapon(next);
  };

  if (hud.ridingTrain) {
    return null;
  }

  const stickMag = Math.hypot(stick.x, stick.y);
  const stickActive = stickMag > 0.08;
  const isLeftHanded = buttonLayout.handedness === 'left';

  return (
    <>
      {/* MOVEMENT / STEERING JOYSTICK CORNER (BL by default, swaps to BR if left-handed) */}
      <div
        className={`${isLeftHanded ? 'hud-zone-br' : 'hud-zone-bl'} pointer-events-auto`}
        aria-label="Movement Joystick Corner"
      >
        {hud.inVehicle ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {isVis('sprint') && (
              <button
                type="button"
                style={btnStyle('sprint')}
                onClick={() => onSetDriveMode(hud.driveMode === 'manual' ? 'cruise' : 'manual')}
                className={`gamepad-btn-touch px-2.5 sm:px-3 rounded-xl border text-[11px] font-extrabold uppercase flex items-center gap-1 cursor-pointer shadow-lg ${
                  hud.driveMode === 'cruise'
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : 'bg-[#0b101b]/94 border-slate-600 text-slate-200'
                }`}
              >
                <Gauge className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>{hud.driveMode === 'cruise' ? 'Cruise' : 'Manual'}</span>
              </button>
            )}
            {isVis('horn') && (
              <button
                type="button"
                style={btnStyle('horn')}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onHonkHorn();
                }}
                className="gamepad-btn-touch px-2.5 sm:px-3 rounded-xl bg-[#0b101b]/94 border border-amber-400/70 text-amber-300 text-[11px] font-extrabold active:bg-amber-500 active:text-slate-950 flex items-center gap-1 cursor-pointer shadow-lg"
              >
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>HORN</span>
              </button>
            )}
            {isVis('cam') && (
              <button
                type="button"
                style={btnStyle('cam')}
                onClick={onCycleCamera}
                className="gamepad-btn-touch px-2.5 rounded-xl bg-[#0b101b]/94 border border-sky-400/60 text-sky-300 text-[10px] font-extrabold active:bg-sky-500 active:text-slate-950 flex items-center gap-1 cursor-pointer shadow-lg"
                title="Switch Camera View [V]"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>CAM</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            {isVis('sprint') && (
              <button
                type="button"
                style={btnStyle('sprint')}
                onClick={toggleSprint}
                className={`gamepad-btn-touch px-2.5 sm:px-3 rounded-xl border text-[11px] font-extrabold uppercase flex items-center gap-1 cursor-pointer shadow-lg transition-colors ${
                  sprintLocked
                    ? 'bg-amber-400 text-slate-950 border-white'
                    : 'bg-[#0b101b]/94 border-slate-600 text-slate-200'
                }`}
                title="Toggle Sprint Mode for Joystick"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{sprintLocked ? 'FAST ON' : 'RUN'}</span>
              </button>
            )}
            {isVis('cam') && (
              <button
                type="button"
                style={btnStyle('cam')}
                onClick={onCycleCamera}
                className="gamepad-btn-touch px-2.5 rounded-xl bg-[#0b101b]/94 border border-sky-400/60 text-sky-300 text-[10px] font-extrabold active:bg-sky-500 active:text-slate-950 flex items-center gap-1 cursor-pointer shadow-lg"
                title="Switch Camera View [V]"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>CAM</span>
              </button>
            )}
          </div>
        )}

        {isVis('joystick') && (
          <div
            ref={stickBaseRef}
            style={btnStyle('joystick')}
            onPointerDown={(e) => {
              e.stopPropagation();
              stickPointerIdRef.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateStickFromClient(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (stickPointerIdRef.current !== e.pointerId) return;
              e.stopPropagation();
              updateStickFromClient(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (stickPointerIdRef.current !== e.pointerId) return;
              e.stopPropagation();
              releaseStick();
            }}
            onPointerCancel={(e) => {
              if (stickPointerIdRef.current !== e.pointerId) return;
              releaseStick();
            }}
            className={`gamepad-joystick-base bg-[#0b101b]/92 border-2 shadow-2xl cursor-grab active:cursor-grabbing flex items-center justify-center ${
              stickActive
                ? (sprintLocked || stickMag > 0.55) && !hud.inVehicle
                  ? 'border-amber-400'
                  : 'border-emerald-400'
                : 'border-slate-700/90'
            }`}
            role="slider"
            aria-label={hud.inVehicle ? 'Drive & Steer Joystick' : 'Player Movement Joystick'}
            aria-valuetext={`${Math.round(stick.x * 100)}%, ${Math.round(-stick.y * 100)}%`}
          >
            <div className="w-[62%] h-[62%] rounded-full border border-slate-700/80 pointer-events-none" />
            <div className="absolute inset-x-4 h-px bg-slate-800/80 pointer-events-none" />
            <div className="absolute inset-y-4 w-px bg-slate-800/80 pointer-events-none" />

            <span className="absolute bottom-2 text-[9px] font-extrabold uppercase tracking-widest text-slate-500 pointer-events-none">
              {hud.inVehicle ? 'DRIVE' : 'MOVE'}
            </span>

            <div
              style={{
                transform: `translate3d(${stick.x * stickTravelPxRef.current}px, ${stick.y * stickTravelPxRef.current}px, 0)`,
              }}
              className={`absolute ${
                compactLandscape ? 'w-10 h-10' : 'w-12 h-12 sm:w-14 sm:h-14'
              } rounded-full border-2 shadow-xl pointer-events-none flex items-center justify-center transition-colors ${
                stickActive
                  ? (sprintLocked || stickMag > 0.55) && !hud.inVehicle
                    ? 'bg-amber-400 border-white text-slate-950'
                    : 'bg-emerald-400 border-white text-slate-950'
                  : 'bg-slate-800/95 border-slate-500 text-slate-200'
              }`}
            >
              <div className="w-3 h-3 rounded-full bg-current opacity-85" />
            </div>
          </div>
        )}
      </div>

      {/* COMBAT & VEHICLE ACTION CONTROLS CORNER (BR by default, swaps to BL if left-handed) */}
      <div
        className={`${isLeftHanded ? 'hud-zone-bl' : 'hud-zone-br'} pointer-events-auto`}
        aria-label="Combat & Action Controls Corner"
      >
        {hud.inVehicle ? (
          <>
            <div className={`gamepad-utility-row ${isLeftHanded ? 'justify-start' : ''}`}>
              {isAirOrSub && isVis('lift') && (
                <>
                  <button
                    type="button"
                    style={btnStyle('lift')}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setActionFlag('up', true);
                    }}
                    onPointerUp={() => setActionFlag('up', false)}
                    onPointerCancel={() => setActionFlag('up', false)}
                    onPointerLeave={() => setActionFlag('up', false)}
                    className="gamepad-btn-touch px-3 rounded-xl bg-sky-500/25 active:bg-sky-400 active:text-slate-950 border border-sky-400 text-sky-200 text-xs font-extrabold flex items-center gap-1 cursor-pointer shadow-lg"
                  >
                    <ArrowUp className="w-4 h-4" />
                    <span>{hud.inVehicle === 'submarine' ? 'RISE' : 'UP'}</span>
                  </button>
                  <button
                    type="button"
                    style={btnStyle('lift')}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setActionFlag('down', true);
                    }}
                    onPointerUp={() => setActionFlag('down', false)}
                    onPointerCancel={() => setActionFlag('down', false)}
                    onPointerLeave={() => setActionFlag('down', false)}
                    className="gamepad-btn-touch px-3 rounded-xl bg-indigo-500/25 active:bg-indigo-400 active:text-slate-950 border border-indigo-400 text-indigo-200 text-xs font-extrabold flex items-center gap-1 cursor-pointer shadow-lg"
                  >
                    <ArrowDown className="w-4 h-4" />
                    <span>{hud.inVehicle === 'submarine' ? 'DIVE' : 'DOWN'}</span>
                  </button>
                </>
              )}

              {hud.nearbyPrompt?.kind === 'street_race' && isVis('interact') && (
                <button
                  type="button"
                  style={btnStyle('interact')}
                  onClick={onInteract}
                  className="gamepad-btn-touch px-3 rounded-xl bg-cyan-400 active:bg-cyan-300 text-slate-950 border border-white text-xs font-extrabold flex items-center gap-1 cursor-pointer shadow-lg"
                >
                  <span>RACE</span>
                </button>
              )}

              {hud.inVehicle === 'taxi' && hud.taxiJobState === 'idle' && (
                <button
                  type="button"
                  onClick={onStartTaxiJob}
                  className="gamepad-btn-touch px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer shadow-lg"
                >
                  TAXI FARE
                </button>
              )}

              {isVis('gate') && (
                <button
                  type="button"
                  style={btnStyle('gate')}
                  onClick={onToggleCarGate}
                  className={`gamepad-btn-touch px-3 rounded-xl border text-xs font-extrabold flex items-center gap-1 cursor-pointer shadow-lg ${
                    hud.carDoorOpen
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-[#0b101b]/94 border-cyan-400/60 text-cyan-200'
                  }`}
                >
                  <DoorOpen className="w-4 h-4" />
                  <span>{hud.carDoorOpen ? 'CLOSE' : 'GATE'}</span>
                </button>
              )}

              {isVis('car') && (
                <button
                  type="button"
                  style={btnStyle('car')}
                  onClick={onEnterOrExitVehicle}
                  className="gamepad-btn-touch px-3 rounded-xl bg-rose-600 active:bg-rose-500 text-white border border-rose-400 text-xs font-extrabold flex items-center gap-1 cursor-pointer shadow-lg"
                >
                  <LogOut className="w-4 h-4" />
                  <span>EXIT</span>
                </button>
              )}
            </div>

            <div className="flex items-end gap-2">
              {isVis('jump') && (
                <button
                  type="button"
                  style={btnStyle('jump')}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setActionFlag('handbrake', true);
                  }}
                  onPointerUp={() => setActionFlag('handbrake', false)}
                  onPointerCancel={() => setActionFlag('handbrake', false)}
                  onPointerLeave={() => setActionFlag('handbrake', false)}
                  className="gamepad-btn-touch w-14 h-14 sm:w-15 sm:h-15 rounded-2xl bg-[#0b101b]/94 active:bg-amber-500 active:text-slate-950 border-2 border-amber-400/70 text-amber-300 flex flex-col items-center justify-center shadow-lg cursor-pointer"
                >
                  <span className="text-[11px] font-extrabold">DRIFT</span>
                </button>
              )}

              {isVis('fire') && (
                <button
                  type="button"
                  style={btnStyle('fire')}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setFiringActive(true);
                    onFireChange(true);
                  }}
                  onPointerUp={() => {
                    setFiringActive(false);
                    onFireChange(false);
                  }}
                  onPointerCancel={() => {
                    setFiringActive(false);
                    onFireChange(false);
                  }}
                  onPointerLeave={() => {
                    setFiringActive(false);
                    onFireChange(false);
                  }}
                  className={`gamepad-btn-touch w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-2xl border-2 text-white flex flex-col items-center justify-center shadow-2xl cursor-pointer ${
                    firingActive
                      ? 'bg-rose-400 border-white text-slate-950'
                      : 'bg-rose-600/95 border-rose-300'
                  }`}
                  title="Drive-By Fire"
                >
                  <Crosshair className="w-6 h-6" />
                  <span className="text-[10px] font-extrabold mt-0.5">FIRE</span>
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className={`gamepad-utility-row ${isLeftHanded ? 'justify-start' : ''}`}>
              {hud.nearbyPrompt && isVis('interact') && (
                <button
                  type="button"
                  style={btnStyle('interact')}
                  onClick={onInteract}
                  className="gamepad-btn-touch px-2.5 sm:px-3 rounded-xl bg-amber-500 active:bg-amber-400 text-slate-950 border border-amber-300 text-xs font-extrabold flex items-center gap-1 shadow-lg cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>
                    {hud.nearbyPrompt.kind === 'meet'
                      ? 'MEET'
                      : hud.nearbyPrompt.kind === 'street_race'
                        ? 'RACE'
                        : 'USE'}
                  </span>
                </button>
              )}

              {hud.magCapacity > 0 && isVis('reload') && (
                <button
                  type="button"
                  style={btnStyle('reload')}
                  onClick={onReload}
                  className={`gamepad-btn-touch px-2.5 rounded-xl border text-xs font-extrabold flex items-center gap-1 shadow-lg cursor-pointer ${
                    hud.isReloading || hud.ammoInMag === 0
                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                      : 'bg-[#0b101b]/94 border-amber-400/60 text-amber-300'
                  }`}
                  title="Reload Weapon [Z]"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${hud.isReloading ? 'animate-spin' : ''}`} />
                  <span>{hud.isReloading ? '...' : 'RLD'}</span>
                </button>
              )}

              {isVis('gang') && (
                <button
                  type="button"
                  style={btnStyle('gang')}
                  onClick={onRecruitGang}
                  className={`gamepad-btn-touch px-2.5 sm:px-3 rounded-xl border text-xs font-extrabold flex items-center gap-1 shadow-lg cursor-pointer ${
                    hud.nearbyPrompt?.canRecruit
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-[#0b101b]/94 border-emerald-500/60 text-emerald-300'
                  }`}
                  title="Recruit Street NPC into Gang [R]"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>GANG</span>
                </button>
              )}

              {isVis('gate') && (
                <button
                  type="button"
                  style={btnStyle('gate')}
                  onClick={onToggleCarGate}
                  className={`gamepad-btn-touch px-2.5 sm:px-3 rounded-xl border text-xs font-extrabold flex items-center gap-1 shadow-lg cursor-pointer ${
                    hud.carDoorOpen
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-[#0b101b]/94 border-cyan-400/60 text-cyan-200'
                  }`}
                  title="Open / Close Car Door Gate"
                >
                  <DoorOpen className="w-4 h-4" />
                  <span>{hud.carDoorOpen ? 'CLOSE' : 'GATE'}</span>
                </button>
              )}
            </div>

            <div className="gamepad-action-grid">
              {isVis('weapon') && (
                <button
                  type="button"
                  style={btnStyle('weapon')}
                  onClick={cycleNextWeapon}
                  className="gamepad-btn-touch col-start-1 row-start-1 px-2.5 rounded-xl bg-[#0b101b]/94 active:bg-amber-500 active:text-slate-950 border border-amber-400/70 text-amber-300 flex items-center justify-center gap-1 text-[10px] font-extrabold shadow-lg cursor-pointer"
                  title="Cycle Owned Weapon"
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span className="uppercase">{hud.weaponId}</span>
                </button>
              )}

              {isVis('car') && (
                <button
                  type="button"
                  style={btnStyle('car')}
                  onClick={onEnterOrExitVehicle}
                  className="gamepad-btn-touch col-start-1 row-start-2 px-2.5 rounded-xl bg-sky-600/95 active:bg-sky-400 border-2 border-sky-300 text-white active:text-slate-950 flex items-center justify-center gap-1 text-xs font-extrabold shadow-lg cursor-pointer"
                  title="Drive Nearest Car (or Summon Sedan)"
                >
                  <Car className="w-4 h-4" />
                  <span>{hud.nearestCarLabel ? 'DRIVE' : 'CAR'}</span>
                </button>
              )}

              {isVis('aim') && hud.weaponId !== 'fists' && (
                <button
                  type="button"
                  style={btnStyle('aim')}
                  onClick={onToggleAim}
                  className={`gamepad-btn-touch col-start-2 row-start-1 px-2.5 rounded-xl border-2 flex items-center justify-center gap-1 text-[10px] font-extrabold shadow-lg cursor-pointer transition-colors ${
                    hud.aiming
                      ? hud.aimTargetLocked
                        ? 'bg-rose-500 text-white border-white'
                        : 'bg-cyan-400 text-slate-950 border-white'
                      : 'bg-[#0b101b]/94 border-cyan-400/70 text-cyan-300'
                  }`}
                  title="Toggle Aim / ADS Zoom [X]"
                >
                  <Focus className="w-3.5 h-3.5" />
                  <span>AIM</span>
                </button>
              )}

              {isVis('jump') && (
                <button
                  type="button"
                  style={btnStyle('jump')}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onJump();
                  }}
                  className={`gamepad-btn-touch col-start-2 ${
                    isVis('aim') && hud.weaponId !== 'fists'
                      ? 'row-start-2 h-9'
                      : 'row-start-1 row-span-2 h-14 sm:h-15'
                  } ${
                    compactLandscape ? 'w-12' : 'w-14 sm:w-15'
                  } self-end rounded-2xl bg-[#0b101b]/94 active:bg-amber-500 active:text-slate-950 border-2 border-slate-500 text-white flex flex-col items-center justify-center shadow-lg cursor-pointer`}
                  title="Jump [Space]"
                >
                  <ArrowUp className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-[8.5px] sm:text-[9px] font-extrabold mt-0.5">JUMP</span>
                </button>
              )}

              {isVis('fire') && (
                <button
                  type="button"
                  style={btnStyle('fire')}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setFiringActive(true);
                    onFireChange(true);
                  }}
                  onPointerUp={() => {
                    setFiringActive(false);
                    onFireChange(false);
                  }}
                  onPointerCancel={() => {
                    setFiringActive(false);
                    onFireChange(false);
                  }}
                  onPointerLeave={() => {
                    setFiringActive(false);
                    onFireChange(false);
                  }}
                  className={`gamepad-btn-touch col-start-3 row-start-1 row-span-2 ${
                    compactLandscape ? 'w-14 h-14' : 'w-16 h-16 sm:w-[70px] sm:h-[70px]'
                  } self-end rounded-2xl border-2 flex flex-col items-center justify-center shadow-2xl cursor-pointer transition-transform ${
                    firingActive
                      ? 'scale-95 bg-rose-400 border-white text-slate-950'
                      : 'bg-rose-600/95 border-rose-300 text-white'
                  }`}
                  title="Hold to Fire / Strike"
                >
                  <Crosshair className={compactLandscape ? 'w-5 h-5' : 'w-6 h-6 sm:w-7 sm:h-7'} />
                  <span className="text-[9.5px] sm:text-[11px] font-extrabold mt-0.5">
                    {hud.weaponId === 'fists' ? 'STRIKE' : 'FIRE'}
                  </span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
};

