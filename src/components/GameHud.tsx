import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Crosshair,
  Flag,
  Gamepad2,
  Hammer,
  HeartHandshake,
  Laptop,
  MessageCircle,
  Moon,
  Music,
  Pause,
  Radio,
  RotateCw,
  Shield,
  ShieldCheck,
  Siren,
  SkipForward,
  SlidersHorizontal,
  Smartphone,
  Snowflake,
  Star,
  Sun,
  Sunset,
  Train,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameHudState, ModalType, WeaponId, WeatherType } from '../game/types';
import { gameAudio } from '../game/audio';
import { ButtonLayoutConfig, ControlButtonId } from '../game/buttonLayout';
import { CHARACTERS, VEHICLE_LABELS, WEAPONS } from '../game/worldData';

interface GameHudProps {
  hud: GameHudState;
  buttonLayout: ButtonLayoutConfig;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  gamepadVisible: boolean;
  compactLandscape?: boolean;
  autoRotateLandscape?: boolean;
  onToggleGamepad: () => void;
  onToggleAutoRotate?: () => void;
  onOpenModal: (m: ModalType) => void;
  onOpenDailyOps: () => void;
  onSwitchChar: () => void;
  onCycleWeather: () => void;
  onToggleMusic: () => void;
  onNextTrack: () => void;
  onToggleMute: () => void;
  onSelectWeapon: (id: 'fists' | 'pistol' | 'rifle' | 'sniper') => void;
  onDismissGang: () => void;
  onDisembarkTrain: () => void;
  onAbortRace: () => void;
  onRaceAgain: (raceId: string) => void;
  onDismissRaceResults: () => void;
  onContinueDialogue: () => void;
  onReplayDialogueAudio: () => void;
  onDismissDialogue: () => void;
  onDismissMissionComplete: () => void;
}

const WEATHER_ICON: Record<WeatherType, React.ReactNode> = {
  sunny: <Sun className="w-3.5 h-3.5 text-amber-400" />,
  sunset: <Sunset className="w-3.5 h-3.5 text-orange-400" />,
  night: <Moon className="w-3.5 h-3.5 text-sky-300" />,
  monsoon: <CloudRain className="w-3.5 h-3.5 text-cyan-300" />,
  mist: <Sun className="w-3.5 h-3.5 text-slate-300" />,
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  buttonLayout,
  minimapRef,
  gamepadVisible,
  compactLandscape = false,
  autoRotateLandscape = true,
  onToggleGamepad,
  onToggleAutoRotate,
  onOpenModal,
  onOpenDailyOps,
  onSwitchChar,
  onCycleWeather,
  onToggleMusic,
  onNextTrack,
  onToggleMute,
  onSelectWeapon,
  onDismissGang,
  onDisembarkTrain,
  onAbortRace,
  onRaceAgain,
  onDismissRaceResults,
  onContinueDialogue,
  onReplayDialogueAudio,
  onDismissDialogue,
  onDismissMissionComplete,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [trend, setTrend] = useState<'rising' | 'falling' | 'steady'>('steady');
  const prevIntensityRef = useRef(hud.pursuitIntensity);
  const [loyaltyLevelUpPulse, setLoyaltyLevelUpPulse] = useState(false);
  const prevLoyaltySeqRef = useRef(hud.gangLoyalty.levelUpSeq);

  const isHudVis = (id: ControlButtonId) => buttonLayout.buttons[id]?.visible !== false;
  const hudBtnStyle = (id: ControlButtonId): React.CSSProperties | undefined => {
    const c = buttonLayout.buttons[id];
    if (!c) return undefined;
    if (c.x === 0 && c.y === 0 && c.scale === 1 && c.opacity === 1) return undefined;
    return {
      transform: `translate3d(${c.x}px, ${c.y}px, 0) scale(${c.scale})`,
      opacity: c.opacity,
    };
  };

  useEffect(() => {
    const prev = prevIntensityRef.current;
    if (hud.pursuitIntensity > prev) {
      setTrend('rising');
    } else if (hud.pursuitIntensity < prev) {
      setTrend('falling');
    } else if (hud.pursuitIntensity === 0) {
      setTrend('steady');
    }
    prevIntensityRef.current = hud.pursuitIntensity;
  }, [hud.pursuitIntensity]);

  useEffect(() => {
    const seq = hud.gangLoyalty.levelUpSeq;
    if (seq > prevLoyaltySeqRef.current) {
      prevLoyaltySeqRef.current = seq;
      setLoyaltyLevelUpPulse(true);
      const timerId = window.setTimeout(() => {
        setLoyaltyLevelUpPulse(false);
      }, 1500);
      return () => window.clearTimeout(timerId);
    }
    prevLoyaltySeqRef.current = seq;
  }, [hud.gangLoyalty.levelUpSeq]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'KeyH') {
        setDockCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const prof = CHARACTERS[hud.characterId];
  const weapon = WEAPONS[hud.weaponId];
  const hrs = Math.floor(hud.timeOfDay);
  const mins = Math.floor((hud.timeOfDay % 1) * 60);
  const timeStr = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const dailyList = hud.dailyMissions.missions;
  const dailyDoneCount = dailyList.filter((m) => m.completed).length;

  // Live 8-point Compass Bearing from engine yaw (player forward = -sin(yaw), -cos(yaw) at yaw=0 -> South; yaw=PI -> North)
  const headingDeg = Math.round((((-hud.playerYaw * 180) / Math.PI + 180) % 360 + 360) % 360);
  const compassDirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const compassDir = compassDirs[Math.round(headingDeg / 45) % 8];

  // Simulated Transmission Gear & RPM for realistic vehicle digital cluster
  const vehSpeed = hud.vehicleSpeedKmh;
  const vehGear =
    hud.inVehicle === 'helicopter' || hud.inVehicle === 'airplane'
      ? 'AIR'
      : hud.inVehicle === 'submarine'
        ? 'SUB'
        : vehSpeed <= 1
          ? 'N'
          : vehSpeed < 22
            ? '1'
            : vehSpeed < 46
              ? '2'
              : vehSpeed < 74
                ? '3'
                : vehSpeed < 106
                  ? '4'
                  : vehSpeed < 142
                    ? '5'
                    : '6';
  const vehRpmPct =
    vehSpeed <= 1
      ? 14
      : Math.min(98, 28 + ((vehSpeed % 28) / 28) * 64 + (vehSpeed > 110 ? 10 : 0));
  const isCommercialVeh =
    hud.inVehicle === 'taxi' || hud.inVehicle === 'autorickshaw' || hud.inVehicle === 'bus';
  const vehPlateCode =
    hud.inVehicle === 'police'
      ? 'MH 01 P 100'
      : isCommercialVeh
        ? 'MH 01 BV 8842'
        : 'MH 47 W 6934';

  const cycleNextWeapon = () => {
    const fallback: WeaponId[] = ['fists'];
    const list = hud.ownedWeapons.length > 0 ? hud.ownedWeapons : fallback;
    const idx = list.indexOf(hud.weaponId);
    const next = list[(idx + 1) % list.length];
    onSelectWeapon(next);
  };

  return (
    <>
      {/* CENTER PRECISION AIM / ADS CROSSHAIR RETICLE */}
      {!hud.inVehicle && !hud.ridingTrain && (hud.aiming || hud.weaponId !== 'fists') && (
        <div
          className="fixed inset-0 flex items-center justify-center pointer-events-none z-10"
          aria-hidden="true"
        >
          <div
            className={`relative flex items-center justify-center transition-all duration-150 ${
              hud.aiming ? 'w-11 h-11 scale-100' : 'w-6 h-6 opacity-55 scale-90'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                hud.aimTargetLocked
                  ? 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.95)]'
                  : hud.aiming
                    ? 'bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.9)]'
                    : 'bg-white/80'
              }`}
            />
            {hud.aiming && (
              <>
                <span
                  className={`absolute inset-0 rounded-full border-2 ${
                    hud.aimTargetLocked ? 'border-rose-400 animate-pulse' : 'border-cyan-400/80'
                  }`}
                />
                <span
                  className={`absolute -top-2 w-0.5 h-2.5 ${
                    hud.aimTargetLocked ? 'bg-rose-400' : 'bg-cyan-300'
                  }`}
                />
                <span
                  className={`absolute -bottom-2 w-0.5 h-2.5 ${
                    hud.aimTargetLocked ? 'bg-rose-400' : 'bg-cyan-300'
                  }`}
                />
                <span
                  className={`absolute -left-2 h-0.5 w-2.5 ${
                    hud.aimTargetLocked ? 'bg-rose-400' : 'bg-cyan-300'
                  }`}
                />
                <span
                  className={`absolute -right-2 h-0.5 w-2.5 ${
                    hud.aimTargetLocked ? 'bg-rose-400' : 'bg-cyan-300'
                  }`}
                />
                <span
                  className={`absolute -bottom-6 px-1.5 py-0.5 rounded text-[9px] font-mono-nums font-extrabold tracking-widest uppercase ${
                    hud.aimTargetLocked
                      ? 'bg-rose-500 text-white'
                      : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                  }`}
                >
                  {hud.aimTargetLocked ? 'TARGET LOCK' : 'AIM'}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* STREET RACE 3-2-1-GO COUNTDOWN OVERLAY */}
      {hud.activeRace && (hud.activeRace.phase === 'countdown' || hud.activeRace.goFlashSec > 0) && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none z-30">
          <div className="px-7 py-4 rounded-2xl bg-[#070b14]/88 border-2 border-cyan-400 shadow-2xl text-center">
            <div className="text-[11px] font-bold uppercase tracking-[0.28em] text-cyan-300">
              {hud.activeRace.title}
            </div>
            <div className="mt-1 font-display text-7xl sm:text-8xl leading-none tracking-wider text-amber-400 drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]">
              {hud.activeRace.phase === 'countdown'
                ? Math.max(1, Math.ceil(hud.activeRace.countdownSec))
                : 'GO!'}
            </div>
          </div>
        </div>
      )}

      {/* POST-RACE PODIUM RESULTS MODAL CARD */}
      {hud.raceResultsCard && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#04070e]/80 p-3 pointer-events-auto">
          <div className="w-full max-w-md rounded-2xl bg-[#0b111d] border-2 border-amber-400/80 shadow-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy
                  className={`w-6 h-6 ${
                    hud.raceResultsCard.position === 1 ? 'text-amber-400' : 'text-sky-400'
                  }`}
                />
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                    Street Race Finish · #{hud.raceResultsCard.position} Place
                  </div>
                  <h3 className="font-display text-2xl tracking-wider text-white leading-none">
                    {hud.raceResultsCard.title}
                  </h3>
                </div>
              </div>
              {hud.raceResultsCard.reward > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-xs font-mono-nums font-extrabold text-emerald-300">
                  +₹{hud.raceResultsCard.reward.toLocaleString()}
                </span>
              )}
            </div>

            <div className="mt-3 space-y-1.5">
              {hud.raceResultsCard.leaderboard.map((entry) => (
                <div
                  key={entry.id}
                  className={`px-3 py-2 rounded-lg border flex items-center justify-between text-xs ${
                    entry.isPlayer
                      ? 'bg-amber-500/15 border-amber-400 text-white font-bold'
                      : 'bg-slate-900/90 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-nums font-extrabold text-amber-400 w-5">
                      #{entry.position}
                    </span>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: entry.accentColor }}
                    />
                    <span className="truncate">{entry.name}</span>
                  </div>
                  <span className="font-mono-nums text-[11px] text-slate-300 shrink-0 ml-2">
                    {entry.finishTimeSec !== null
                      ? `${entry.finishTimeSec.toFixed(1)}s`
                      : `CP ${entry.checkpointIndex}/${entry.totalCheckpoints}`}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRaceAgain(hud.raceResultsCard!.raceId)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider cursor-pointer"
              >
                Race Again
              </button>
              <button
                type="button"
                onClick={onDismissRaceResults}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* TOP-LEFT CORNER: AAA GPS Radar + Live Compass + District + Gang Telemetry */}
      <div className="hud-zone-tl pointer-events-auto">
        <div className="rounded-xl overflow-hidden border-2 border-slate-600/90 bg-[#070c15] shadow-2xl">
          <button
            onClick={() => onOpenModal('map')}
            title="Open Full Google Maps & India Atlas (M)"
            className="relative block cursor-pointer hover:brightness-110 transition-all"
          >
            <canvas
              ref={minimapRef}
              width={168}
              height={168}
              className="hud-minimap-canvas block w-[88px] h-[88px] sm:w-[118px] sm:h-[118px] md:w-[152px] md:h-[152px]"
            />
            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#060a12]/90 border border-slate-700/80 text-[8.5px] sm:text-[9.5px] font-mono-nums font-bold text-slate-100">
              {compassDir} {headingDeg}°
            </span>
            <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-[#060a12]/90 text-[8px] sm:text-[9.5px] font-mono-nums font-bold text-amber-400 border border-slate-700/80">
              GPS [M]
            </span>
          </button>

          {/* Attached AAA GPS Sub-Bar: District + Contacts/Gang */}
          <div className="border-t border-slate-700/80 bg-[#09101c] px-1.5 py-1 w-0 min-w-full">
            <div className="truncate text-[9px] sm:text-[10px] font-bold text-slate-100 tracking-wide">
              {hud.districtLabel}
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-1 text-[8.5px] sm:text-[9.5px] font-mono-nums text-slate-300">
              <span className="inline-flex items-center gap-0.5 text-emerald-300">
                <Users className="w-2.5 h-2.5 shrink-0" />
                {hud.peopleMetCount}
              </span>
              <span className="inline-flex items-center gap-0.5 text-amber-300 font-bold">
                <UserPlus className="w-2.5 h-2.5 shrink-0" />
                {hud.gangCount}/{hud.gangMax}
                {hud.gangBoardedCount > 0 && (
                  <span className="text-[7.5px] text-emerald-300 ml-0.5">CAR</span>
                )}
              </span>
              {hud.gangCount > 0 && (
                <button
                  onClick={onDismissGang}
                  className="px-1 rounded bg-rose-500/25 hover:bg-rose-500/45 text-[8px] font-bold text-rose-200 cursor-pointer"
                  title="Dismiss Gang Squad"
                >
                  X
                </button>
              )}
            </div>
          </div>
        </div>

        {/* GANG LOYALTY TELEMETRY BAR */}
        {(() => {
          const gl = hud.gangLoyalty;
          const active = gl.activeAllies > 0;
          const isLegend = active && gl.maxLevel >= 5 && gl.progressPct >= 100;
          const fillPct = active ? (gl.avgLevel >= 5 ? 100 : gl.progressPct) : 0;
          const mins = Math.floor(gl.totalSurvivalSec / 60);
          const secs = gl.totalSurvivalSec % 60;
          const survLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
          return (
            <div
              className={`w-[146px] sm:w-[186px] px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-[#070c15]/94 border shadow-lg transition-colors ${
                loyaltyLevelUpPulse
                  ? 'animate-loyalty-levelup border-amber-400'
                  : isLegend
                    ? 'border-amber-400/75'
                    : active
                      ? 'border-emerald-400/60'
                      : 'border-slate-700/80'
              }`}
              title={
                active
                  ? `Squad Loyalty Lv.${gl.avgLevel} ${gl.rankTitle} · Accuracy ${gl.avgAccuracyPct}% · Max HP ${gl.avgMaxHp}`
                  : 'Recruit street citizens [R] or call crew to build Gang Loyalty'
              }
            >
              <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px]">
                <span className="inline-flex items-center gap-1 font-extrabold tracking-wide text-slate-200 truncate">
                  <HeartHandshake
                    className={`w-3 h-3 shrink-0 ${
                      loyaltyLevelUpPulse || isLegend
                        ? 'text-amber-400'
                        : active
                          ? 'text-emerald-400'
                          : 'text-slate-500'
                    }`}
                  />
                  <span>{active ? `LV.${gl.avgLevel} ${gl.rankTitle.toUpperCase()}` : 'LOYALTY'}</span>
                </span>
                {loyaltyLevelUpPulse ? (
                  <span className="font-mono-nums font-black text-[9px] text-amber-300 tracking-wider shrink-0">
                    LVL UP!
                  </span>
                ) : (
                  <span
                    className={`font-mono-nums font-bold shrink-0 ${
                      isLegend ? 'text-amber-300' : active ? 'text-emerald-300' : 'text-slate-500'
                    }`}
                  >
                    {active ? `${fillPct}%` : '0%'}
                  </span>
                )}
              </div>

              <div className="mt-1 h-1.5 w-full bg-slate-800 rounded-sm overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    isLegend
                      ? 'bg-gradient-to-r from-emerald-400 via-amber-400 to-amber-300'
                      : active
                        ? 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                        : 'bg-slate-700'
                  }`}
                  style={{ width: `${fillPct}%` }}
                />
              </div>

              <div className="mt-1 flex items-center justify-between gap-1 text-[8px] sm:text-[9px] font-mono-nums">
                {active ? (
                  <>
                    <span className="inline-flex items-center gap-0.5 text-cyan-300 font-bold">
                      <Crosshair className="w-2.5 h-2.5" />
                      {gl.avgAccuracyPct}%
                    </span>
                    <span className="text-emerald-300 font-bold">HP {gl.avgMaxHp}</span>
                    <span className="text-slate-400">{survLabel}</span>
                  </>
                ) : (
                  <span className="text-slate-400 truncate font-sans">
                    Recruit [R] to build loyalty
                  </span>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* TOP-CENTER ZONE: Active Mission Strip & Daily Mission Complete Summary Card */}
      {(hud.activeMission || hud.missionCompleteCard) && (
        <div className="hud-zone-tc">
          {hud.activeMission && (
            <div className="w-full max-w-[235px] sm:max-w-sm px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-lg bg-[#0c121e]/94 border border-amber-500/60 shadow-lg">
              <div className="flex items-center justify-between text-[10px] sm:text-xs font-bold text-amber-400 uppercase tracking-wider">
                <span className="truncate">{hud.activeMission.title}</span>
                <span className="font-mono-nums ml-2">{Math.ceil(hud.activeMission.timerSec)}s</span>
              </div>
              <div className="text-[10px] sm:text-xs text-slate-200 mt-0.5 truncate">
                {hud.activeMission.subtitle}
              </div>
              <div className="mt-1 h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-150"
                  style={{ width: `${(hud.activeMission.progress / hud.activeMission.goal) * 100}%` }}
                />
              </div>
            </div>
          )}

          {hud.missionCompleteCard && (() => {
            const mc = hud.missionCompleteCard;
            const totalCash = mc.cashGranted + (mc.sweepTriggered ? mc.sweepCashGranted : 0);
            const totalLoyalty = mc.loyaltyXpGranted + (mc.sweepTriggered ? mc.sweepLoyaltyXpGranted : 0);
            return (
              <div className="pointer-events-auto w-full max-w-[300px] sm:max-w-sm p-3 sm:p-3.5 rounded-xl bg-[#090e18]/96 border border-emerald-400/75 shadow-2xl">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                        Mission Complete
                      </div>
                      <div className="text-sm font-bold text-white truncate">
                        {mc.title}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onDismissMissionComplete}
                    className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
                    aria-label="Dismiss Mission Complete"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="mt-1 text-[11px] text-slate-400 font-mono-nums">
                  Cycle #{mc.cycleNumber} · {mc.completedCount}/{mc.totalCount} Daily Contracts Complete
                </div>

                <div className="mt-2.5 pt-2.5 border-t border-slate-800 grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400">Currency Bonus</div>
                    <div className="text-sm font-mono-nums font-extrabold text-emerald-400">
                      +₹{totalCash.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400">Loyalty Bonus</div>
                    <div className="text-sm font-mono-nums font-extrabold text-amber-300">
                      +{totalLoyalty} XP
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {mc.loyaltyRecipients > 0
                        ? `Applied to ${mc.loyaltyRecipients} active ${mc.loyaltyRecipients === 1 ? 'ally' : 'allies'}`
                        : 'Banked for next recruit'}
                    </div>
                  </div>
                </div>

                {mc.sweepTriggered && (
                  <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-[11px] text-amber-300 font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      All-3 Sweep Bonus Included
                    </span>
                    <span className="font-mono-nums">
                      +₹{mc.sweepCashGranted.toLocaleString()} · +{mc.sweepLoyaltyXpGranted} XP
                    </span>
                  </div>
                )}

                <div className="mt-3 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDismissMissionComplete();
                      onOpenDailyOps();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Daily Ops
                  </button>
                  <button
                    type="button"
                    onClick={onDismissMissionComplete}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Continue
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* TOP-RIGHT CORNER: AAA Open-World Status Cluster & Automotive Telemetry */}
      <div className="hud-zone-tr">
        <div className="hud-tr-main-row">
          <div
            className={`rounded-xl bg-[#070c15]/94 border border-slate-600/80 shadow-2xl ${
              compactLandscape
                ? 'px-2 py-1.5 min-w-[144px] max-w-[178px]'
                : 'px-2.5 py-1.5 sm:px-3 sm:py-2 min-w-[152px] max-w-[186px] sm:max-w-none sm:min-w-[206px] md:min-w-[224px]'
            }`}
          >
            {/* Row 1: Wanted Stars + Clock & Weather */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-0.5" aria-label={`Wanted level ${hud.wantedStars}`}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      s <= hud.wantedStars
                        ? 'text-amber-400 fill-amber-400 scale-105 drop-shadow-[0_0_6px_rgba(251,191,36,0.75)]'
                        : 'text-slate-700/80'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-slate-300 font-mono-nums shrink-0">
                {WEATHER_ICON[hud.weather]}
                <span>{timeStr}</span>
              </div>
            </div>

            {/* Row 2: Protagonist Identity + Crisp Tabular Cash */}
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2 h-2 rounded-[2px] shrink-0"
                  style={{ backgroundColor: hud.characterId === 'rugved' ? '#ef4444' : '#10b981' }}
                />
                <span
                  className={`font-display tracking-wider text-white truncate ${
                    compactLandscape ? 'text-xs' : 'text-sm sm:text-base md:text-lg leading-none'
                  }`}
                >
                  {prof.name.toUpperCase()}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span
                  className={`font-mono-nums font-extrabold text-emerald-400 ${
                    compactLandscape ? 'text-xs' : 'text-sm sm:text-base md:text-lg leading-none'
                  }`}
                >
                  ₹{hud.cash.toLocaleString()}
                </span>
                {hud.bankIncomeRate > 0 && (
                  <span className="ml-1 text-[8.5px] sm:text-[9.5px] font-mono-nums text-emerald-300/80">
                    +₹{hud.bankIncomeRate}
                  </span>
                )}
              </div>
            </div>

            {hud.gameId && (
              <div className="mt-0.5 flex items-center justify-between gap-2 text-[8.5px] sm:text-[9.5px] font-mono-nums text-slate-400">
                <span className="truncate text-slate-300">{hud.playerName}</span>
                <span className="text-amber-300 font-bold shrink-0">{hud.gameId}</span>
              </div>
            )}

            {/* Row 3: Classic AAA Dual Status Bars (Emerald Health + Sky Armor) */}
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 items-center">
              <div className="flex items-center gap-1">
                <span
                  className={`text-[8.5px] font-mono-nums font-extrabold ${
                    hud.health <= 25
                      ? 'text-rose-400'
                      : hud.isRegeneratingHealth
                        ? 'text-emerald-300'
                        : 'text-emerald-400'
                  }`}
                >
                  HP{hud.isRegeneratingHealth ? '+' : ''}
                </span>
                <div
                  className={`flex-1 h-1.5 bg-slate-800/95 rounded-[2px] overflow-hidden ${
                    hud.isRegeneratingHealth ? 'ring-1 ring-emerald-400/50' : ''
                  }`}
                >
                  <div
                    className={`h-full transition-all duration-150 ${
                      hud.health <= 25
                        ? 'bg-rose-500'
                        : hud.isRegeneratingHealth
                          ? 'bg-gradient-to-r from-emerald-500 via-emerald-300 to-teal-300 animate-health-regen'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.max(0, (hud.health / hud.maxHealth) * 100)}%` }}
                  />
                </div>
                <span className="text-[8.5px] font-mono-nums font-bold text-slate-200 w-5 text-right">
                  {hud.health}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Shield className="w-2.5 h-2.5 text-sky-400 shrink-0" />
                <div className="flex-1 h-1.5 bg-slate-800/95 rounded-[2px] overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-all duration-150"
                    style={{ width: `${Math.max(0, hud.armor)}%` }}
                  />
                </div>
                <span className="text-[8.5px] font-mono-nums font-bold text-slate-200 w-4 text-right">
                  {hud.armor}
                </span>
              </div>
            </div>

            {/* Row 4: Equipped Weapon, Magazine Ammo & Camera Mode */}
            <div className="mt-1.5 pt-1 border-t border-slate-800/90 flex items-center justify-between gap-2 text-[9.5px] sm:text-[10.5px] font-mono-nums">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <span className="font-bold text-slate-200 truncate font-sans uppercase text-[9.5px] tracking-wide">
                  {weapon.name}
                </span>
                {hud.magCapacity > 0 ? (
                  hud.isReloading ? (
                    <div className="flex items-center gap-1 flex-1 min-w-[44px]">
                      <div className="flex-1 h-1.5 bg-slate-800 rounded-[2px] overflow-hidden">
                        <div
                          className="h-full bg-amber-400 transition-all duration-75"
                          style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <span
                      className={`font-extrabold ${
                        hud.ammoInMag === 0
                          ? 'text-rose-400'
                          : hud.ammoInMag <= Math.ceil(hud.magCapacity * 0.25)
                            ? 'text-amber-300'
                            : 'text-sky-300'
                      }`}
                    >
                      {hud.ammoInMag}/{hud.magCapacity}
                    </span>
                  )
                ) : (
                  <span className="text-slate-400 text-[8.5px]">MELEE</span>
                )}
              </div>
              <span className="text-[8.5px] font-bold uppercase text-slate-400 shrink-0">
                {hud.cameraMode}
              </span>
            </div>

            {/* Police Pursuit Intensity & Cooldown Visual Indicator (Collapsed inline on compactLandscape when clear) */}
            {!(
              compactLandscape &&
              hud.pursuitStatus === 'clear' &&
              hud.wantedStars === 0 &&
              !hud.inPoliceZone
            ) &&
              (() => {
                const isActive = hud.pursuitStatus === 'active';
                const isAlert = hud.pursuitStatus === 'alert';
                const isCooldown = hud.pursuitStatus === 'cooldown';
                const isRising = hud.inPoliceZone && (isActive || isAlert || trend === 'rising');
                const isFalling = isCooldown || trend === 'falling';
                const segments = 12;
                const activeSegments = Math.round((hud.pursuitIntensity / 100) * segments);

                const containerTone = isActive
                  ? 'bg-rose-950/75 border animate-siren-border'
                  : isCooldown
                    ? 'bg-cyan-950/75 border border-cyan-400/60'
                    : isAlert
                      ? 'bg-amber-950/70 border border-amber-400/60'
                      : 'bg-slate-900/90 border border-slate-800';

                return (
                  <div
                    className={`hud-pursuit-card mt-1.5 p-1.5 rounded-lg transition-all duration-300 ${containerTone}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {isCooldown ? (
                          <Snowflake className="w-3.5 h-3.5 text-cyan-300" />
                        ) : isActive ? (
                          <Siren className="w-3.5 h-3.5 text-rose-400" />
                        ) : isAlert ? (
                          <Radio className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400/80" />
                        )}
                        <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-200">
                          Pursuit
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isRising && <TrendingUp className="w-3 h-3 text-rose-400" />}
                        {!isRising && isFalling && hud.pursuitIntensity > 0 && (
                          <TrendingDown className="w-3 h-3 text-cyan-300" />
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded text-[8.5px] font-extrabold uppercase tracking-wider font-mono-nums ${
                            isCooldown
                              ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
                              : isActive
                                ? 'bg-rose-500/25 text-rose-200 border border-rose-400/40'
                                : isAlert
                                  ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                                  : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {isCooldown
                            ? hud.cooldownRemainingSec > 0
                              ? `COOL ${hud.cooldownRemainingSec}s`
                              : 'COOLDOWN'
                            : isActive
                              ? 'ACTIVE'
                              : isAlert
                                ? 'ALERT'
                                : 'CLEAR'}
                        </span>
                        <span className="text-[9.5px] font-mono-nums font-bold text-slate-200 w-7 text-right">
                          {hud.pursuitIntensity}%
                        </span>
                      </div>
                    </div>

                    {/* Rising / Falling Vertical Equalizer Meter */}
                    <div className="hud-pursuit-equalizer mt-1 flex items-end gap-1 h-2.5">
                      {Array.from({ length: segments }).map((_, i) => {
                        const lit = i < activeSegments;
                        const barHeightPct = 35 + ((i + 1) / segments) * 65;
                        const barColor = !lit
                          ? 'bg-slate-800/90'
                          : isCooldown
                            ? 'bg-cyan-400'
                            : i >= 9
                              ? 'bg-rose-500'
                              : i >= 5
                                ? 'bg-amber-400'
                                : 'bg-sky-400';

                        const animClass = !lit
                          ? ''
                          : isCooldown
                            ? 'animate-eq-fall'
                            : isActive || isAlert
                              ? 'animate-eq-rise'
                              : '';

                        return (
                          <div
                            key={i}
                            className={`flex-1 rounded-[2px] transition-all duration-200 ${barColor} ${animClass}`}
                            style={{
                              height: `${barHeightPct}%`,
                              animationDelay: `${i * 45}ms`,
                            }}
                          />
                        );
                      })}
                    </div>

                    {/* Smooth Continuous Intensity & Cooldown Sweep Bar */}
                    <div className="relative mt-1 h-1.5 w-full bg-slate-800/90 rounded-sm overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ease-out ${
                          isCooldown
                            ? 'bg-cyan-400'
                            : isActive
                              ? 'bg-gradient-to-r from-amber-400 via-rose-500 to-sky-500'
                              : isAlert
                                ? 'bg-amber-400'
                                : 'bg-emerald-500/40'
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, hud.pursuitIntensity))}%` }}
                      />
                      {isCooldown && (
                        <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-cooldown-sweep pointer-events-none" />
                      )}
                    </div>

                    <div className="mt-1 flex items-center justify-between text-[8px] sm:text-[9px] font-medium tracking-wide">
                      <span
                        className={`truncate ${
                          hud.inPoliceZone
                            ? 'text-amber-300'
                            : isCooldown
                              ? 'text-cyan-300'
                              : 'text-slate-400'
                        }`}
                      >
                        {hud.inPoliceZone
                          ? `ZONE: ${hud.policeZoneLabel}`
                          : isCooldown
                            ? 'EVADING LINE OF SIGHT'
                            : 'OUTSIDE PERIMETER'}
                      </span>
                    </div>
                  </div>
                );
              })()}
          </div>

          {/* AAA Automotive / Aviation / Marine Instrument Cluster */}
          {hud.inVehicle && (
            <div className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-[#070c15]/94 border border-sky-500/60 shadow-2xl text-right shrink-0 min-w-[138px] sm:min-w-[164px]">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-1 py-0.5 rounded-[2px] border text-[7.5px] sm:text-[8.5px] font-mono-nums font-black tracking-tight ${
                    isCommercialVeh
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-slate-100 text-slate-950 border-blue-500'
                  }`}
                  title="Registered Indian HSRP Number Plate"
                >
                  {vehPlateCode}
                </span>
                <span className="text-[9.5px] sm:text-[10.5px] font-bold text-sky-300 uppercase truncate">
                  {VEHICLE_LABELS[hud.inVehicle]}
                </span>
              </div>

              <div className="mt-1 flex items-baseline justify-end gap-2">
                <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] sm:text-[10px] font-mono-nums font-extrabold text-amber-300">
                  {vehGear}
                </span>
                <div
                  className={`font-mono-nums font-black text-white leading-none ${
                    compactLandscape ? 'text-base' : 'text-xl sm:text-2xl'
                  }`}
                >
                  {hud.vehicleSpeedKmh}
                  <span className="ml-1 text-[9px] sm:text-[10px] font-bold text-slate-400">KM/H</span>
                </div>
              </div>

              {/* Segmented RPM / Throttle Bar */}
              <div className="mt-1.5 h-1.5 w-full bg-slate-800 rounded-[2px] overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    vehRpmPct > 84
                      ? 'bg-gradient-to-r from-sky-400 via-amber-400 to-rose-500'
                      : 'bg-gradient-to-r from-emerald-400 to-sky-400'
                  }`}
                  style={{ width: `${Math.round(vehRpmPct)}%` }}
                />
              </div>

              <div className="mt-1 flex items-center justify-between gap-2 text-[8.5px] sm:text-[9px] font-mono-nums text-slate-400">
                <span className="uppercase text-amber-300/90 font-bold">{hud.driveMode}</span>
                {hud.inVehicle === 'submarine' ? (
                  <span className="text-cyan-300">DEPTH {hud.vehicleDepth}m</span>
                ) : hud.inVehicle === 'helicopter' || hud.inVehicle === 'airplane' ? (
                  <span className="text-amber-300">SPACE ↑ · C ↓</span>
                ) : (
                  <span>RPM {Math.round(vehRpmPct * 75)}</span>
                )}
              </div>

              {hud.taxiJobState !== 'idle' && (
                <div className="text-[9px] sm:text-[10px] font-mono-nums font-bold text-emerald-300 mt-0.5">
                  METER: ₹{hud.taxiMeterFare} ({hud.taxiJobState.toUpperCase()})
                </div>
              )}
            </div>
          )}
        </div>

        {/* Mobile / Compact Landscape Single Weapon Cycle Button */}
        <div
          className={`items-center gap-1 pointer-events-auto ${
            compactLandscape ? 'flex' : 'flex sm:hidden'
          }`}
        >
          <button
            onClick={cycleNextWeapon}
            className="px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 border border-amber-300 text-[10px] font-extrabold font-mono-nums shadow-md cursor-pointer"
            title="Tap to cycle weapon"
          >
            {hud.weaponId.toUpperCase()} ▸
          </button>
        </div>

        {/* Desktop/Tablet Weapon Quick Strip (1-4) */}
        {!compactLandscape && (
          <div className="hidden sm:flex items-center gap-1 pointer-events-auto">
            {(['fists', 'pistol', 'rifle', 'sniper'] as const).map((wId, idx) => {
              const owned = hud.ownedWeapons.includes(wId);
              const active = hud.weaponId === wId;
              return (
                <button
                  key={wId}
                  onClick={() => onSelectWeapon(wId)}
                  className={`px-2 py-1 rounded text-[11px] font-mono-nums border cursor-pointer transition-colors ${
                    active
                      ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                      : owned
                        ? 'bg-[#0b101b]/92 text-slate-200 border-slate-700 hover:border-slate-500'
                        : 'bg-[#0b101b]/70 text-slate-600 border-slate-800'
                  }`}
                >
                  {idx + 1}:{wId.toUpperCase()}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* LEFT CORNER ZONE: All Game Messages, Prompts, Dialogue, Turf Alerts & Race Leaderboard */}
      {(hud.activeRace ||
        hud.activeTurfLabel ||
        hud.lastGestureFeedback ||
        hud.toastMessage ||
        hud.nearbyPrompt ||
        hud.dialogueCard) && (
        <div className="hud-zone-ml pointer-events-none">
          {hud.activeTurfLabel && (
            <div className="w-full px-2 py-0.5 rounded-md bg-rose-950/90 border border-rose-400/70 text-[9.5px] sm:text-[10.5px] font-extrabold text-rose-200 uppercase tracking-wider shadow-lg">
              {hud.activeTurfLabel}
            </div>
          )}
          {hud.activeRace && (
            <div className="pointer-events-auto w-[184px] sm:w-[228px] rounded-xl bg-[#090f1c]/92 border border-cyan-400/70 shadow-2xl p-2 sm:p-2.5">
              <div className="flex items-center justify-between gap-1.5 border-b border-slate-800 pb-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Flag className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="text-[10px] sm:text-[11px] font-extrabold text-white truncate">
                    {hud.activeRace.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onAbortRace}
                  className="px-1.5 py-0.5 rounded bg-rose-500/25 hover:bg-rose-500/45 text-[9px] font-bold text-rose-200 cursor-pointer shrink-0"
                  title="Quit Street Race"
                >
                  Quit
                </button>
              </div>

              <div className="mt-1 flex items-center justify-between text-[10px] font-mono-nums">
                <span className="text-amber-400 font-extrabold">
                  POS #{hud.activeRace.playerPosition}/4 · CP {hud.activeRace.playerCheckpoint}/
                  {hud.activeRace.totalCheckpoints}
                </span>
                <span className="text-cyan-300 font-bold">
                  {Math.ceil(hud.activeRace.timeRemainingSec)}s
                </span>
              </div>
              <div className="text-[9.5px] font-mono-nums text-slate-400">
                Next CP: {hud.activeRace.nextCheckpointDist}m
              </div>

              <div className="mt-1 space-y-0.5">
                {hud.activeRace.leaderboard.map((row) => (
                  <div
                    key={row.id}
                    className={`px-1.5 py-0.5 rounded flex items-center justify-between text-[10px] ${
                      row.isPlayer
                        ? 'bg-amber-500/20 border border-amber-400/60 text-white font-bold'
                        : 'bg-slate-900/80 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono-nums font-extrabold text-amber-400">
                        #{row.position}
                      </span>
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.accentColor }}
                      />
                      <span className="truncate">{row.name}</span>
                    </div>
                    <span className="font-mono-nums text-[9px] text-slate-300 shrink-0 ml-1">
                      {row.position === 1 ? 'LEAD' : `+${row.gapSec.toFixed(1)}s`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {hud.lastGestureFeedback && (
            <div className="w-full px-2 py-1 rounded-md bg-amber-500/95 border border-amber-300 text-[10px] sm:text-[11px] font-extrabold text-slate-950 shadow-lg tracking-wide leading-tight">
              {hud.lastGestureFeedback}
            </div>
          )}

          {hud.toastMessage && (
            <div className="w-full px-2.5 py-1 rounded-lg bg-[#090d14]/92 border border-slate-600/90 text-[10px] sm:text-[11px] font-medium text-white shadow-lg leading-snug">
              {hud.toastMessage}
            </div>
          )}

          {hud.nearbyPrompt && (
            <div className="w-full px-2.5 py-1 rounded-lg bg-[#090d14]/92 border border-amber-400/75 shadow-lg leading-snug">
              <div className="text-[9.5px] sm:text-[10.5px] font-extrabold text-amber-400 uppercase tracking-wider truncate">
                {hud.nearbyPrompt.label}
              </div>
              <div className="text-[9.5px] sm:text-[10.5px] text-white font-semibold leading-tight">
                {hud.nearbyPrompt.actionHint}
              </div>
            </div>
          )}

          {hud.dialogueCard && (
            <div className="pointer-events-auto w-full px-2.5 py-1.5 rounded-xl bg-[#090e18]/95 border border-emerald-400/75 shadow-2xl">
              <div className="flex items-start justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[11px] sm:text-xs font-bold text-white truncate">
                        {hud.dialogueCard.name}
                      </span>
                      {hud.dialogueCard.scheduleTag && (
                        <span className="px-1 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-[8.5px] font-bold text-sky-200">
                          {hud.dialogueCard.scheduleTag}
                        </span>
                      )}
                      {hud.dialogueCard.slangTag && (
                        <span
                          className={`px-1 py-0.5 rounded border text-[8.5px] font-bold ${
                            hud.dialogueCard.audioSample?.characterId === 'vinod'
                              ? 'bg-orange-500/20 border-orange-400/45 text-orange-200'
                              : 'bg-amber-500/20 border-amber-400/45 text-amber-200'
                          }`}
                        >
                          {hud.dialogueCard.slangTag}
                        </span>
                      )}
                    </div>
                    <div className="text-[9.5px] font-medium text-emerald-300 truncate">
                      {hud.dialogueCard.role}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {hud.dialogueCard.audioSample && (
                    <button
                      type="button"
                      onClick={onReplayDialogueAudio}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-[9px] font-extrabold cursor-pointer"
                      title="Replay localized street-slang voice sample"
                      aria-label="Replay Voice Sample"
                    >
                      <Volume2 className="w-2.5 h-2.5" />
                      <span>Voice</span>
                    </button>
                  )}
                  {hud.dialogueCard.canContinue && (
                    <button
                      type="button"
                      onClick={onContinueDialogue}
                      className="px-1.5 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[9.5px] font-extrabold cursor-pointer"
                    >
                      Chat
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onDismissDialogue}
                    className="p-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    aria-label="Close Dialogue"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
              {hud.dialogueCard.speakerCue && (
                <p className="mt-1 text-[9.5px] sm:text-[10px] font-semibold text-amber-300/95 leading-snug">
                  {hud.dialogueCard.speakerCue}
                </p>
              )}
              <p className="mt-1 text-[10px] sm:text-[11px] text-slate-200 leading-snug line-clamp-3">
                &ldquo;{hud.dialogueCard.text}&rdquo;
              </p>
              {hud.dialogueCard.bonus && (
                <div className="mt-1 inline-block px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[9.5px] font-mono-nums font-bold text-amber-300">
                  {hud.dialogueCard.bonus}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* CENTER-BOTTOM ZONE: Train Banner & Desktop Controls Hint Only */}
      {(hud.ridingTrain || !compactLandscape) && (
        <div className="hud-zone-mc">
          {!compactLandscape && (
            <div className="hidden sm:block px-2.5 py-0.5 rounded bg-[#090d14]/82 border border-slate-800 text-[10px] font-mono-nums text-slate-400 tracking-wide">
              Swipe Screen: ←/→ Weapon · ↓ Reload [Z] · ↑ Camera [V]
            </div>
          )}

          {/* EXPRESS TRAIN BANNER */}
          {hud.ridingTrain && (
            <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-xl bg-[#0b101b]/94 border border-sky-400/60 shadow-xl">
              <Train className="w-5 h-5 text-sky-400" />
              <div>
                <div className="text-xs font-bold text-white">Mumbai Express Train</div>
                <div className="text-[10px] text-sky-300">Scenic Rail Corridor</div>
              </div>
              <button
                onClick={onDisembarkTrain}
                className="gamepad-btn-touch px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                DISEMBARK
              </button>
            </div>
          )}
        </div>
      )}

      {/* BOTTOM-CENTER ZONE: Desktop Collapsible Dock & Compact Rotated/Mobile Quick Bar */}
      <div className="hud-zone-bc">
        {/* DESKTOP (md+ & tall viewport) Collapsible Bottom Dock */}
        <div className={`${compactLandscape ? 'hidden' : 'hidden md:flex'} pointer-events-auto flex-col items-center`}>
          <button
            onClick={() => setDockCollapsed((v) => !v)}
            className="px-3 py-0.5 rounded-t-md bg-[#0c111c]/92 border border-b-0 border-slate-700 text-[11px] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {dockCollapsed ? 'Show Dock [H]' : 'Hide Dock [H]'}
          </button>

          {!dockCollapsed && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0b101b]/94 border border-slate-700/90 shadow-2xl">
              <button
                onClick={() => onOpenModal('phone')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                Phone [P]
              </button>
              <button
                onClick={() => onOpenModal('laptop')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
              >
                <Laptop className="w-3.5 h-3.5 text-sky-400" />
                Kabir Heists [L]
              </button>
              <button
                onClick={onOpenDailyOps}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  dailyDoneCount >= dailyList.length
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200'
                    : 'bg-slate-800/90 hover:bg-slate-700 text-white'
                }`}
                title={`24h Daily Contracts (${hud.dailyTimeRemainingLabel} remaining) [J]`}
              >
                <CalendarCheck className="w-3.5 h-3.5 text-cyan-300" />
                <span>
                  Daily Ops ({dailyDoneCount}/{dailyList.length}) [J]
                </span>
              </button>
              <button
                onClick={() => onOpenModal('build')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
              >
                <Hammer className="w-3.5 h-3.5 text-amber-400" />
                Build [K]
              </button>
              <button
                onClick={() => onOpenModal('map')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-amber-400" />
                India Atlas [M]
              </button>
              <button
                onClick={onSwitchChar}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-rose-400" />
                Switch [Tab]
              </button>
              <button
                onClick={onCycleWeather}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
              >
                {WEATHER_ICON[hud.weather]}
                <span className="capitalize">{hud.weather}</span>
              </button>
              <div className="flex items-center rounded-lg overflow-hidden border border-slate-700/80 bg-slate-800/90">
                <button
                  onClick={onToggleMusic}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    hud.musicEnabled && !hud.muted
                      ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200'
                      : 'hover:bg-slate-700 text-slate-300'
                  }`}
                  title={`${hud.radioStationFreq} ${hud.radioStationName} [B] — ${hud.currentTrackTitle} (${hud.currentTrackIndex + 1}/${gameAudio.getPlaylist().length})`}
                >
                  <Music className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="max-w-[140px] truncate">
                    {hud.musicEnabled
                      ? `${hud.radioStationFreq} · ${hud.radioSegmentTitle ? hud.radioSegmentTitle : hud.currentTrackTitle}`
                      : 'Music OFF'}
                  </span>
                </button>
                <button
                  onClick={onNextTrack}
                  className="px-2 py-1.5 border-l border-slate-700/80 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  title="Next Song [N]"
                >
                  <SkipForward className="w-3.5 h-3.5 text-amber-400" />
                </button>
              </div>
              <button
                onClick={onToggleGamepad}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  gamepadVisible
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200'
                    : 'bg-slate-800/90 hover:bg-slate-700 text-slate-300'
                }`}
                title="Toggle On-Screen Mobile Gamepad"
              >
                <Gamepad2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>{gamepadVisible ? 'Pad ON' : 'Pad OFF'}</span>
              </button>
              <button
                onClick={onToggleMute}
                className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Toggle Audio"
              >
                {hud.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
              </button>
              <button
                onClick={() => onOpenModal('pause')}
                className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Pause [Esc]"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* COMPACT LANDSCAPE & MOBILE Quick Bar & Floating Tools Drawer */}
        <div
          className={`${
            compactLandscape ? 'flex' : 'flex md:hidden'
          } pointer-events-auto flex-col items-center relative`}
        >
          {mobileToolsOpen && (
            <div
              className={`absolute bottom-full mb-2 p-2 rounded-2xl bg-[#0b101b]/96 border border-slate-700 shadow-2xl grid gap-1.5 z-30 ${
                compactLandscape
                  ? 'w-[min(86vw,360px)] max-h-[210px] overflow-y-auto grid-cols-4'
                  : 'w-[min(90vw,330px)] grid-cols-3'
              }`}
            >
              <button
                onClick={() => {
                  setMobileToolsOpen(false);
                  onOpenModal('laptop');
                }}
                className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-[10px] font-bold text-white cursor-pointer"
              >
                <Laptop className="w-4 h-4 text-sky-400" />
                <span>Heists</span>
              </button>
              <button
                onClick={() => {
                  setMobileToolsOpen(false);
                  onOpenDailyOps();
                }}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[10px] font-bold cursor-pointer ${
                  dailyDoneCount >= dailyList.length
                    ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                    : 'bg-slate-800/90 hover:bg-slate-700 text-white'
                }`}
              >
                <CalendarCheck className="w-4 h-4 text-cyan-300" />
                <span>
                  Daily {dailyDoneCount}/{dailyList.length}
                </span>
              </button>
              <button
                onClick={() => {
                  setMobileToolsOpen(false);
                  onOpenModal('build');
                }}
                className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-[10px] font-bold text-white cursor-pointer"
              >
                <Hammer className="w-4 h-4 text-amber-400" />
                <span>Build</span>
              </button>
              <button
                onClick={() => {
                  setMobileToolsOpen(false);
                  onSwitchChar();
                }}
                className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-[10px] font-bold text-white cursor-pointer"
              >
                <Users className="w-4 h-4 text-rose-400" />
                <span>Switch</span>
              </button>
              <button
                onClick={onCycleWeather}
                className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-[10px] font-bold text-white capitalize cursor-pointer"
              >
                {WEATHER_ICON[hud.weather]}
                <span>{hud.weather}</span>
              </button>
              <button
                onClick={onToggleMusic}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[10px] font-bold cursor-pointer ${
                  hud.musicEnabled && !hud.muted
                    ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                    : 'bg-slate-800/90 text-slate-300'
                }`}
              >
                <Music className="w-4 h-4 text-emerald-400" />
                <span className="max-w-full truncate px-1">
                  {hud.musicEnabled ? hud.currentTrackTitle : 'Music OFF'}
                </span>
              </button>
              <button
                onClick={onNextTrack}
                className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-[10px] font-bold text-slate-200 cursor-pointer"
              >
                <SkipForward className="w-4 h-4 text-amber-400" />
                <span>Next Song</span>
              </button>
              <button
                onClick={onToggleGamepad}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[10px] font-bold cursor-pointer ${
                  gamepadVisible
                    ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                    : 'bg-slate-800/90 text-slate-300'
                }`}
              >
                <Gamepad2 className="w-4 h-4 text-emerald-400" />
                <span>{gamepadVisible ? 'Pad ON' : 'Pad OFF'}</span>
              </button>
              {onToggleAutoRotate && (
                <button
                  onClick={onToggleAutoRotate}
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[10px] font-bold cursor-pointer ${
                    autoRotateLandscape
                      ? 'bg-sky-500/20 border border-sky-400/50 text-sky-200'
                      : 'bg-slate-800/90 text-slate-300'
                  }`}
                >
                  <RotateCw className="w-4 h-4 text-sky-400" />
                  <span>{autoRotateLandscape ? 'Rotate ON' : 'Rotate OFF'}</span>
                </button>
              )}
              <button
                onClick={onToggleMute}
                className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-slate-800/90 text-[10px] font-bold text-slate-200 cursor-pointer"
              >
                {hud.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                <span>{hud.muted ? 'Muted' : 'Audio'}</span>
              </button>
              <button
                onClick={() => {
                  setMobileToolsOpen(false);
                  onOpenModal('pause');
                }}
                className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-slate-800/90 text-[10px] font-bold text-slate-200 cursor-pointer"
              >
                <Pause className="w-4 h-4 text-slate-300" />
                <span>Pause</span>
              </button>
            </div>
          )}

          <div className="hud-quick-bar flex items-center gap-1 px-1 py-0.5 sm:px-1.5 sm:py-1 rounded-xl bg-[#0b101b]/94 border border-slate-700/90 shadow-2xl">
            {isHudVis('hud_phone') && (
              <button
                style={hudBtnStyle('hud_phone')}
                onClick={() => onOpenModal('phone')}
                className="gamepad-btn-touch flex items-center gap-1 px-2 sm:px-2.5 rounded-lg bg-slate-800/90 active:bg-slate-700 text-[10px] sm:text-[11px] font-bold text-white cursor-pointer"
              >
                <Smartphone className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400" />
                <span>Phone</span>
              </button>
            )}
            {isHudVis('hud_map') && (
              <button
                style={hudBtnStyle('hud_map')}
                onClick={() => onOpenModal('map')}
                className="gamepad-btn-touch flex items-center gap-1 px-2 sm:px-2.5 rounded-lg bg-slate-800/90 active:bg-slate-700 text-[10px] sm:text-[11px] font-bold text-white cursor-pointer"
              >
                <Compass className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400" />
                <span>Map</span>
              </button>
            )}
            {compactLandscape && isHudVis('hud_song') && (
              <button
                style={hudBtnStyle('hud_song')}
                onClick={onNextTrack}
                className="gamepad-btn-touch flex items-center gap-1 px-2 rounded-lg bg-slate-800/90 active:bg-slate-700 text-[10px] font-bold text-amber-300 cursor-pointer"
                title={`Next Song: ${hud.currentTrackTitle}`}
              >
                <SkipForward className="w-3 h-3" />
                <span>Song</span>
              </button>
            )}
            {isHudVis('hud_tools') && (
              <button
                style={hudBtnStyle('hud_tools')}
                onClick={() => setMobileToolsOpen((v) => !v)}
                className={`gamepad-btn-touch flex items-center gap-1 px-2 sm:px-2.5 rounded-lg text-[10px] sm:text-[11px] font-bold cursor-pointer ${
                  mobileToolsOpen
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800/90 text-slate-200'
                }`}
              >
                {mobileToolsOpen ? (
                  <X className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                ) : (
                  <SlidersHorizontal className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-400" />
                )}
                <span>{mobileToolsOpen ? 'Close' : 'Tools'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

