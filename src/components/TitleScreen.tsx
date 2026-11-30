import React, { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  Camera,
  Car,
  Crosshair,
  Download,
  FileCode,
  Gamepad2,
  IdCard,
  Music,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scissors,
  Shield,
  Shirt,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trash2,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { gameAudio } from '../game/audio';
import {
  BeardStyleId,
  CameraViewMode,
  CharacterId,
  GameHudState,
  HairStyleId,
  WeaponId,
  WeaponUpgradeStat,
  WeatherType,
} from '../game/types';
import {
  BEARDS,
  CHARACTERS,
  getUpgradedWeaponStats,
  getWeaponUpgradeCost,
  HAIR_COLORS,
  HAIRSTYLES,
  MAX_WEAPON_UPGRADE_LEVEL,
  OUTFITS,
  WEAPONS,
} from '../game/worldData';

type BootStage =
  | 'loading'
  | 'rotate'
  | 'title_reveal'
  | 'creator_name'
  | 'creator_photo'
  | 'create_id'
  | 'home';

type HomeTab = 'haircut' | 'guns' | 'dress' | 'settings';

interface TitleScreenProps {
  hud: GameHudState;
  gamepadVisible: boolean;
  autoRotateLandscape?: boolean;
  skipIntroToIdGate?: boolean;
  onCreateGameId: (playerName: string, customCode?: string) => { ok: boolean; error?: string };
  onSelectGameId: (gameId: string) => void;
  onDeleteGameId: (gameId: string) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onShowroomPreview: (mode: 'none' | 'gun_shop' | 'dress_shop' | 'barbershop') => void;
  onBuyWeapon: (id: WeaponId) => void;
  onUpgradeWeapon: (id: WeaponId, stat: WeaponUpgradeStat) => void;
  onBuyArmor: () => void;
  onBuyOutfit: (id: string) => void;
  onSetHairStyle: (style: HairStyleId) => void;
  onSetHairColor: (hex: number) => void;
  onSetBeardStyle: (beard: BeardStyleId) => void;
  onSetWeather: (weather: WeatherType) => void;
  onSetTimeOfDay: (hour: number) => void;
  onSetCameraMode: (mode: CameraViewMode) => void;
  onSetDriveMode: (mode: 'manual' | 'cruise') => void;
  onToggleMusic: () => void;
  onToggleMute: () => void;
  onAddCustomSongs?: (files: FileList) => void;
  onToggleGamepad: () => void;
  onToggleAutoRotate?: () => void;
  onOpenControls: () => void;
  onResetSave: () => void;
  onStart: () => void;
}

const CREATOR_PHOTO_SRC = '/assets/aistudio/IMG_20261121_192959_afe0d8f1.jpg';

const WEATHER_OPTIONS: { id: WeatherType; label: string }[] = [
  { id: 'sunny', label: 'Sunny' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
  { id: 'monsoon', label: 'Monsoon' },
  { id: 'mist', label: 'Mist' },
];

const CAMERA_OPTIONS: { id: CameraViewMode; label: string }[] = [
  { id: 'chase', label: 'Chase' },
  { id: 'close', label: 'Close' },
  { id: 'wide', label: 'Wide' },
  { id: 'hood', label: 'Hood' },
];

function makeDraftGameId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let digits = '';
  for (let i = 0; i < 4; i++) {
    digits += Math.floor(Math.random() * 10);
  }
  const tail =
    chars[Math.floor(Math.random() * chars.length)] +
    chars[Math.floor(Math.random() * chars.length)];
  return `BV-${digits}-${tail}`;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hud,
  gamepadVisible,
  autoRotateLandscape = true,
  skipIntroToIdGate = false,
  onCreateGameId,
  onSelectGameId,
  onDeleteGameId,
  onSelectCharacter,
  onShowroomPreview,
  onBuyWeapon,
  onUpgradeWeapon,
  onBuyArmor,
  onBuyOutfit,
  onSetHairStyle,
  onSetHairColor,
  onSetBeardStyle,
  onSetWeather,
  onSetTimeOfDay,
  onSetCameraMode,
  onSetDriveMode,
  onToggleMusic,
  onToggleMute,
  onAddCustomSongs,
  onToggleGamepad,
  onToggleAutoRotate,
  onOpenControls,
  onResetSave,
  onStart,
}) => {
  const [stage, setStage] = useState<BootStage>(skipIntroToIdGate ? 'create_id' : 'loading');
  const [loadProgress, setLoadProgress] = useState(0);
  const [homeTab, setHomeTab] = useState<HomeTab>('haircut');
  const [gunSubTab, setGunSubTab] = useState<'armory' | 'upgrade'>('armory');
  const [confirmReset, setConfirmReset] = useState(false);
  const [draftPlayerName, setDraftPlayerName] = useState('');
  const [draftGameId, setDraftGameId] = useState<string>(() => makeDraftGameId());
  const [idError, setIdError] = useState<string | null>(null);

  useEffect(() => {
    if (skipIntroToIdGate) {
      setStage('create_id');
    }
  }, [skipIntroToIdGate]);

  // Automatic progression through Loading -> Rotate -> Title -> Creator Name -> Creator Photo -> Create Game ID (if none) or Home
  useEffect(() => {
    if (stage === 'loading') {
      setLoadProgress(0);
      const start = performance.now();
      const duration = 1650;
      let raf = 0;
      const tick = (now: number) => {
        const pct = Math.min(100, Math.round(((now - start) / duration) * 100));
        setLoadProgress(pct);
        if (pct < 100) {
          raf = requestAnimationFrame(tick);
        } else {
          setStage('rotate');
        }
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }

    if (stage === 'rotate') {
      const t = window.setTimeout(() => setStage('title_reveal'), 2000);
      return () => window.clearTimeout(t);
    }

    if (stage === 'title_reveal') {
      const t = window.setTimeout(() => setStage('creator_name'), 1900);
      return () => window.clearTimeout(t);
    }

    if (stage === 'creator_name') {
      const t = window.setTimeout(() => setStage('creator_photo'), 1700);
      return () => window.clearTimeout(t);
    }

    if (stage === 'creator_photo') {
      const t = window.setTimeout(() => setStage(hud.gameId ? 'home' : 'create_id'), 2400);
      return () => window.clearTimeout(t);
    }
  }, [stage, hud.gameId]);

  // Sync live 3D showroom camera zoom when on the Home Page
  useEffect(() => {
    if (stage !== 'home') {
      onShowroomPreview('none');
      return;
    }
    if (homeTab === 'haircut') {
      onShowroomPreview('barbershop');
    } else if (homeTab === 'guns') {
      onShowroomPreview('gun_shop');
    } else if (homeTab === 'dress') {
      onShowroomPreview('dress_shop');
    } else {
      onShowroomPreview('none');
    }
  }, [stage, homeTab, onShowroomPreview]);

  const prof = CHARACTERS[hud.characterId];
  const equippedOutfit =
    hud.characterId === 'rugved' ? hud.equippedOutfitRugved : hud.equippedOutfitVinod;

  const hrs = Math.floor(hud.timeOfDay);
  const mins = Math.floor((hud.timeOfDay % 1) * 60);
  const timeStr = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  // STAGE 1: LOADING SCREEN
  if (stage === 'loading') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#060911] p-6 select-none">
        <div className="w-full max-w-md text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-400">
            Mumbai Coast Open-World Sandbox
          </p>
          <h1 className="mt-3 font-display text-6xl sm:text-7xl tracking-wider text-white">
            BHARAT VICE
          </h1>
          <div className="mt-8 w-full h-2.5 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 transition-[width] duration-75"
              style={{ width: `${loadProgress}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400 font-mono-nums">
            <span>
              {loadProgress < 35
                ? 'Loading Mumbai Metro & Sea Link...'
                : loadProgress < 70
                  ? 'Preparing Protagonist 3D Rigs...'
                  : 'Initializing Armory & Weather Engine...'}
            </span>
            <span className="text-amber-400 font-bold">{loadProgress}%</span>
          </div>
        </div>
      </div>
    );
  }

  // STAGE 2: ROTATED SCREEN
  if (stage === 'rotate') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#060911] p-6 text-center select-none">
        <div className="relative flex items-center justify-center w-28 h-28 rounded-2xl bg-[#0d1424] border border-slate-700 shadow-2xl">
          <Smartphone className="w-14 h-14 text-amber-400 animate-phone-rotate" />
          <RotateCw className="w-6 h-6 text-sky-400 absolute -top-2.5 -right-2.5 bg-[#060911] rounded-full p-1 border border-slate-700" />
        </div>
        <h2 className="mt-6 font-display text-4xl sm:text-5xl tracking-wider text-white">
          AUTO-ROTATE LANDSCAPE READY
        </h2>
        <p className="mt-2 text-sm text-slate-400 max-w-md">
          Screen automatically rotates into widescreen landscape while playing, with corner-aligned touch controls.
        </p>
        <div className="mt-6 flex items-center justify-center">
          <button
            type="button"
            onClick={() => setStage('title_reveal')}
            className="px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer min-h-[44px]"
          >
            Continue
          </button>
        </div>
      </div>
    );
  }

  // STAGE 3: BIG WORD GAME NAME
  if (stage === 'title_reveal') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#060911]/94 p-6 text-center select-none">
        <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.4em] text-slate-400">
          Open-World Action Edition
        </p>
        <h1 className="mt-3 font-display text-7xl sm:text-9xl md:text-[136px] leading-none tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 drop-shadow-[0_10px_28px_rgba(0,0,0,0.85)]">
          BHARAT VICE
        </h1>
        <div className="mt-4 w-32 h-1 bg-amber-400" />
        <p className="mt-4 font-display text-2xl sm:text-4xl tracking-[0.28em] text-slate-100">
          RUGVED &amp; VINOD
        </p>
      </div>
    );
  }

  // STAGE 4: CREATOR NAME ("Rugved Deshpande")
  if (stage === 'creator_name') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#060911]/95 p-6 text-center select-none">
        <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.42em] text-amber-400">
          Created &amp; Directed By
        </p>
        <h2 className="mt-4 font-display text-6xl sm:text-8xl md:text-9xl tracking-wider text-white">
          RUGVED DESHPANDE
        </h2>
        <div className="mt-5 flex items-center gap-3 text-xs sm:text-sm text-slate-400">
          <span>Mumbai Sandbox</span>
          <span aria-hidden="true">·</span>
          <span>3D Action World</span>
          <span aria-hidden="true">·</span>
          <span>Creator Showcase</span>
        </div>
      </div>
    );
  }

  // STAGE 5: CREATOR PHOTO SHOWCASE
  if (stage === 'creator_photo') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#060911]/95 p-4 sm:p-6 text-center select-none">
        <div className="w-full max-w-md rounded-2xl bg-[#0d1422] border border-slate-700 p-4 sm:p-5 shadow-2xl">
          <div className="relative w-full aspect-[3/4] max-h-[58vh] rounded-xl overflow-hidden border border-slate-700 bg-slate-950">
            <img
              src={CREATOR_PHOTO_SRC}
              alt="Rugved Deshpande"
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="mt-4">
            <h2 className="font-display text-4xl tracking-wider text-amber-400">
              RUGVED DESHPANDE
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Creator &amp; Lead Architect · Bharat Vice
            </p>
          </div>
          <div className="mt-4 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setStage(hud.gameId ? 'home' : 'create_id')}
              className="flex-1 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer min-h-[44px]"
            >
              {hud.gameId ? 'Open Home Page' : 'Create Game ID to Play'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmitCreateId = (andStart: boolean) => {
    setIdError(null);
    const res = onCreateGameId(draftPlayerName, draftGameId);
    if (!res.ok) {
      setIdError(res.error ?? 'Could not create Game ID.');
      return;
    }
    setDraftPlayerName('');
    setDraftGameId(makeDraftGameId());
    if (andStart) {
      onStart();
    } else {
      setStage('home');
    }
  };

  // STAGE 5B: CREATE GAME ID GATE (Mandatory before first play; also acts as ID switcher)
  if (stage === 'create_id') {
    const previewName = draftPlayerName.trim() || 'YOUR NAME';
    const previewId =
      draftGameId
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '') || 'BV-0000-IN';

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060911]/90 p-3 sm:p-6 overflow-y-auto">
        <div className="w-full max-w-3xl rounded-2xl bg-[#0b111d]/96 border border-slate-700 shadow-2xl overflow-hidden">
          <div className="px-5 py-4 bg-[#070b14] border-b border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <IdCard className="w-6 h-6 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <h2 className="font-display text-3xl sm:text-4xl tracking-wider text-white leading-none">
                  CREATE YOUR GAME ID
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Create your Bharat Vice player profile &amp; unique Game ID before entering Mumbai.
                </p>
              </div>
            </div>
            {hud.gameId && (
              <button
                type="button"
                onClick={() => setStage('home')}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Back to Hub
              </button>
            )}
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Left: Create New Game ID Form */}
            <div className="md:col-span-7 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Player Name
                </label>
                <input
                  type="text"
                  maxLength={18}
                  value={draftPlayerName}
                  onChange={(e) => {
                    setDraftPlayerName(e.target.value);
                    if (idError) setIdError(null);
                  }}
                  placeholder="Enter your player name (e.g. RugvedKing)"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Unique Game ID
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftGameId(makeDraftGameId());
                      setIdError(null);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Generate New ID
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={16}
                  value={draftGameId}
                  onChange={(e) => {
                    setDraftGameId(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''));
                    if (idError) setIdError(null);
                  }}
                  placeholder="BV-4829-IN"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 focus:outline-none font-mono-nums text-sm font-bold tracking-wider text-amber-300"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Your cash, weapons, vehicles, gang loyalty &amp; heists save to this Game ID.
                </p>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Starting Protagonist
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['rugved', 'vinod'] as CharacterId[]).map((id) => {
                    const p = CHARACTERS[id];
                    const active = hud.characterId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectCharacter(id)}
                        className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-800 border-amber-400 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display text-lg tracking-wider leading-none">
                            {p.name}
                          </span>
                          <span
                            className="w-2.5 h-2.5 rounded-sm"
                            style={{ backgroundColor: id === 'rugved' ? '#ef4444' : '#10b981' }}
                          />
                        </div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5">{p.role}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {idError && (
                <div className="px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-500/60 text-xs font-semibold text-rose-200">
                  {idError}
                </div>
              )}

              <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSubmitCreateId(true)}
                  className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 min-h-[46px]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Create Game ID &amp; Play
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmitCreateId(false)}
                  className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 min-h-[46px]"
                >
                  Create ID &amp; Customize
                </button>
              </div>
            </div>

            {/* Right: Live ID Card Preview + Existing Saved IDs */}
            <div className="md:col-span-5 flex flex-col gap-4 border-t md:border-t-0 md:border-l border-slate-800 pt-4 md:pt-0 md:pl-5">
              <div className="p-4 rounded-xl bg-[#070b14] border border-amber-500/40 space-y-2.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-amber-400">
                  <span>Bharat Vice Pass</span>
                  <span>Mumbai Syndicate</span>
                </div>
                <div className="font-display text-3xl tracking-wider text-white truncate">
                  {previewName}
                </div>
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400">GAME ID</span>
                  <span className="font-mono-nums font-bold text-amber-300">{previewId}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">PROTAGONIST</span>
                  <span className="font-semibold text-white">{prof.name}</span>
                </div>
              </div>

              <div className="flex-1 flex flex-col min-h-0">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                  Saved Game IDs ({hud.savedProfiles.length})
                </div>
                {hud.savedProfiles.length === 0 ? (
                  <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-400 leading-relaxed">
                    No Game ID created yet on this device. Enter your Player Name on the left to generate your Game ID and start playing.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {hud.savedProfiles.map((p) => {
                      const isCurrent = hud.gameId === p.gameId;
                      return (
                        <div
                          key={p.gameId}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                            isCurrent
                              ? 'bg-amber-500/10 border-amber-400/70'
                              : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                              {isCurrent && <UserCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                              <span className="truncate">{p.playerName}</span>
                            </div>
                            <div className="text-[11px] font-mono-nums text-amber-300">
                              {p.gameId}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onSelectGameId(p.gameId);
                                setStage('home');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {isCurrent ? 'Active' : 'Load'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteGameId(p.gameId)}
                              title={`Delete ${p.gameId}`}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/80 text-slate-300 hover:text-white cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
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
      </div>
    );
  }

  // STAGE 6: INTERACTIVE GAME HOME PAGE (Haircut, Gun Shop, Dress, Game Settings + Start Button)
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none p-3 sm:p-5 md:p-6 select-none">
      {/* Top Bar: Game Title + Creator Portrait + Active Game ID + Cash + Replay Intro */}
      <div className="flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
        <div className="flex items-center gap-3 bg-[#090e18]/92 border border-slate-700/80 rounded-xl px-3.5 py-2 shadow-lg">
          <img
            src={CREATOR_PHOTO_SRC}
            alt="Rugved Deshpande"
            className="w-11 h-11 rounded-lg object-cover object-top border border-amber-400/70 shrink-0"
          />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-2xl sm:text-3xl tracking-wider text-amber-400 leading-none">
                BHARAT VICE
              </span>
            </div>
            <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-1.5 mt-0.5">
              <span className="font-semibold text-white">
                {hud.playerName ?? 'Guest'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums text-amber-300 font-bold">
                {hud.gameId ?? 'NO ID'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums text-emerald-400 font-bold">
                ₹{hud.cash.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/download-zip"
            download="bharat-vice-game.zip"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0b111d]/92 hover:bg-slate-800 border border-emerald-500/50 text-xs font-semibold text-emerald-300 cursor-pointer min-h-[40px] whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Download ZIP
          </a>
          <button
            type="button"
            onClick={() => setStage('create_id')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0b111d]/92 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer min-h-[40px] whitespace-nowrap shrink-0"
          >
            <IdCard className="w-3.5 h-3.5 text-amber-400" />
            Game ID
          </button>
          <button
            type="button"
            onClick={() => setStage('loading')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0b111d]/92 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer min-h-[40px] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            Replay Intro
          </button>
          <button
            type="button"
            onClick={() => {
              if (!hud.gameId) {
                setStage('create_id');
                return;
              }
              onStart();
            }}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm tracking-wide uppercase shadow-lg cursor-pointer min-h-[40px] whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            Start Game
          </button>
        </div>
      </div>

      {/* Main Split: Left reveals live 3D Protagonist Showroom; Right hosts Home Hub */}
      <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 sm:gap-4 my-1.5 sm:my-2 min-h-0">
        {/* Right-Aligned Home Customizer & Game Settings Hub */}
        <div className="pointer-events-auto w-full sm:w-[400px] md:w-[440px] lg:w-[480px] max-h-full flex flex-col rounded-2xl bg-[#0b111d]/95 border border-slate-700 shadow-2xl overflow-hidden">
          {/* Protagonist Switcher */}
          <div className="px-4 pt-3.5 pb-2.5 border-b border-slate-800 bg-[#080c15]">
            <div className="grid grid-cols-2 gap-2">
              {(['rugved', 'vinod'] as CharacterId[]).map((id) => {
                const p = CHARACTERS[id];
                const active = hud.characterId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectCharacter(id)}
                    className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-800 border-amber-400 text-white'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xl tracking-wider leading-none">
                        {p.name}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-sm"
                        style={{ backgroundColor: id === 'rugved' ? '#ef4444' : '#10b981' }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-300 font-semibold truncate mt-0.5">
                      {p.traitLabel}
                    </div>
                    <div className="text-[10px] text-amber-300/90 truncate mt-0.5">
                      {p.traitSummary}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Home Page Primary Tabs */}
            <div className="mt-2.5 grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
              {(
                [
                  { id: 'haircut', label: 'Haircut', icon: <Scissors className="w-3.5 h-3.5" /> },
                  { id: 'guns', label: 'Guns Shop', icon: <Crosshair className="w-3.5 h-3.5" /> },
                  { id: 'dress', label: 'Dress', icon: <Shirt className="w-3.5 h-3.5" /> },
                  {
                    id: 'settings',
                    label: 'Settings',
                    icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
                  },
                ] as { id: HomeTab; label: string; icon: React.ReactNode }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHomeTab(tab.id)}
                  className={`py-2 px-1 rounded-lg text-[11px] font-bold flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer transition-colors ${
                    homeTab === tab.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Tab Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {/* TAB 1: CHARACTER HAIRCUT & GROOMING */}
            {homeTab === 'haircut' && (
              <>
                <div className="text-xs text-slate-400">
                  Live 3D Haircut &amp; Grooming for <strong className="text-white">{prof.name}</strong>
                </div>

                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5">
                    Haircut Styles
                  </div>
                  <div className="space-y-1.5">
                    {HAIRSTYLES.map((h) => {
                      const active = hud.hairStyle === h.id;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => onSetHairStyle(h.id)}
                          className={`w-full px-3 py-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-colors ${
                            active
                              ? 'bg-slate-800 border-amber-400 text-white font-bold'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <span>{h.label}</span>
                          <span className="font-mono-nums text-amber-400 font-bold">
                            {active ? 'Active' : h.price === 0 ? 'Free' : `₹${h.price}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5">
                    Hair Color (₹150)
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {HAIR_COLORS.map((c) => {
                      const active = hud.hairColor === c.hex;
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => onSetHairColor(c.hex)}
                          title={c.name}
                          className={`h-9 rounded-lg border-2 cursor-pointer transition-transform ${
                            active ? 'border-amber-400 scale-105' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: `#${c.hex.toString(16).padStart(6, '0')}` }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5">
                    Beard &amp; Trim
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {BEARDS.map((b) => {
                      const active = hud.beardStyle === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onSetBeardStyle(b.id)}
                          className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer ${
                            active
                              ? 'bg-slate-800 border-amber-400 text-white font-bold'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <span className="truncate">{b.label}</span>
                          <span className="font-mono-nums text-amber-400 ml-1">
                            {active ? '✓' : b.price === 0 ? 'Free' : `₹${b.price}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* TAB 2: GUNS SHOP (ARMORY + UPGRADES) */}
            {homeTab === 'guns' && (
              <>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setGunSubTab('armory')}
                    className={`py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wider cursor-pointer ${
                      gunSubTab === 'armory'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Armory
                  </button>
                  <button
                    type="button"
                    onClick={() => setGunSubTab('upgrade')}
                    className={`py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer ${
                      gunSubTab === 'upgrade'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <ArrowUpCircle className="w-3.5 h-3.5" />
                    Upgrade
                  </button>
                </div>

                {gunSubTab === 'armory' ? (
                  <>
                    <div className="space-y-2">
                      {(Object.keys(WEAPONS) as WeaponId[]).map((wId) => {
                        const w = WEAPONS[wId];
                        const owned = hud.ownedWeapons.includes(wId);
                        const equipped = hud.weaponId === wId;
                        const stats = getUpgradedWeaponStats(wId, hud.weaponUpgrades[wId]);
                        return (
                          <div
                            key={wId}
                            className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                          >
                            <div>
                              <div className="text-xs font-bold text-white">{w.name}</div>
                              <div className="text-[11px] text-slate-400 font-mono-nums">
                                DMG {stats.damage}
                                {stats.magSize > 0
                                  ? ` · MAG ${stats.magSize} · RLD ${stats.reloadTime}s`
                                  : ` · Range ${w.range}m`}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onBuyWeapon(wId)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shrink-0 ${
                                equipped
                                  ? 'bg-emerald-500 text-slate-950'
                                  : owned
                                    ? 'bg-slate-700 hover:bg-slate-600 text-white'
                                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              }`}
                            >
                              {equipped ? 'Equipped' : owned ? 'Equip' : `₹${w.price.toLocaleString()}`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={onBuyArmor}
                      className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Shield className="w-4 h-4" />
                      Fill Kevlar Armor to 100% (₹500)
                    </button>
                  </>
                ) : (
                  <div className="space-y-2.5">
                    {hud.ownedWeapons.map((wId) => {
                      const w = WEAPONS[wId];
                      const levels = hud.weaponUpgrades[wId];
                      const stats = getUpgradedWeaponStats(wId, levels);
                      const isMelee = w.magSize === 0;
                      const statRows: {
                        stat: WeaponUpgradeStat;
                        label: string;
                        valLabel: string;
                        level: number;
                        show: boolean;
                      }[] = [
                        {
                          stat: 'damage',
                          label: isMelee ? 'Strike Power' : 'Firepower',
                          valLabel: `${stats.damage} DMG`,
                          level: levels.damageLevel,
                          show: true,
                        },
                        {
                          stat: 'mag',
                          label: 'Mag Capacity',
                          valLabel: `${stats.magSize} RDS`,
                          level: levels.magLevel,
                          show: !isMelee,
                        },
                        {
                          stat: 'reload',
                          label: 'Reload Speed',
                          valLabel: `${stats.reloadTime}s`,
                          level: levels.reloadLevel,
                          show: !isMelee,
                        },
                      ];

                      return (
                        <div
                          key={wId}
                          className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-white">{w.name}</span>
                            <span className="text-[11px] font-mono-nums text-emerald-400">
                              DMG {stats.damage}
                              {!isMelee ? ` · ${stats.magSize}rd` : ''}
                            </span>
                          </div>
                          {statRows
                            .filter((r) => r.show)
                            .map((r) => {
                              const isMax = r.level >= MAX_WEAPON_UPGRADE_LEVEL;
                              const cost = getWeaponUpgradeCost(wId, r.stat, r.level);
                              const canAfford = hud.cash >= cost;
                              return (
                                <div
                                  key={r.stat}
                                  className="flex items-center justify-between gap-2 bg-slate-950/70 rounded-lg px-2.5 py-1.5"
                                >
                                  <div>
                                    <div className="text-[11px] font-semibold text-slate-200">
                                      {r.label} ·{' '}
                                      <span className="font-mono-nums text-amber-400">
                                        Lv.{r.level}/{MAX_WEAPON_UPGRADE_LEVEL}
                                      </span>
                                    </div>
                                    <div className="text-[10px] text-slate-400 font-mono-nums">
                                      {r.valLabel}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={isMax || !canAfford}
                                    onClick={() => onUpgradeWeapon(wId, r.stat)}
                                    className={`px-2.5 py-1 rounded text-[11px] font-bold font-mono-nums ${
                                      isMax
                                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                                        : canAfford
                                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                    }`}
                                  >
                                    {isMax ? 'MAX' : `₹${cost.toLocaleString()}`}
                                  </button>
                                </div>
                              );
                            })}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {/* TAB 3: DRESS WARDROBE */}
            {homeTab === 'dress' && (
              <>
                <div className="text-xs text-slate-400">
                  Equip designer outfits live on <strong className="text-white">{prof.name}</strong>
                </div>
                <div className="space-y-2">
                  {OUTFITS.map((o) => {
                    const owned = hud.ownedOutfits.includes(o.id);
                    const equipped = equippedOutfit === o.id;
                    return (
                      <div
                        key={o.id}
                        className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-7 h-7 rounded-lg border border-slate-600 shrink-0"
                            style={{
                              backgroundColor: `#${o.jacketColor.toString(16).padStart(6, '0')}`,
                            }}
                          />
                          <div>
                            <div className="text-xs font-bold text-white">{o.label}</div>
                            <div className="text-[11px] text-slate-400">
                              {equipped ? 'Currently Equipped' : owned ? 'Owned in Wardrobe' : 'Boutique Release'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onBuyOutfit(o.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shrink-0 ${
                            equipped
                              ? 'bg-emerald-500 text-slate-950'
                              : owned
                                ? 'bg-slate-700 hover:bg-slate-600 text-white'
                                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                        >
                          {equipped ? 'Equipped' : owned ? 'Wear' : `₹${o.price.toLocaleString()}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* TAB 4: GAME SETTINGS */}
            {homeTab === 'settings' && (
              <div className="space-y-3.5">
                {/* Audio & Music */}
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5">
                    Audio &amp; Radio
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={onToggleMute}
                      className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {hud.muted ? (
                        <VolumeX className="w-4 h-4 text-rose-400" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-emerald-400" />
                      )}
                      {hud.muted ? 'Sound: Muted' : 'Sound: On'}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleMusic}
                      className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Music
                        className={`w-4 h-4 ${hud.musicEnabled ? 'text-amber-400' : 'text-slate-500'}`}
                      />
                      {hud.musicEnabled ? 'Radio: On' : 'Radio: Off'}
                    </button>
                  </div>
                  {onAddCustomSongs && (
                    <label className="mt-2 w-full py-2 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-xs font-extrabold text-emerald-200 flex items-center justify-between cursor-pointer">
                      <span className="flex items-center gap-2">
                        <Plus className="w-4 h-4 text-emerald-400" />
                        <span>Add Your Songs (.mp3)</span>
                      </span>
                      <span className="text-[10px] font-mono-nums text-emerald-300/90">
                        {gameAudio.getPlaylist().length} Tracks
                      </span>
                      <input
                        type="file"
                        accept="audio/*,.mp3,.wav,.m4a,.ogg"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files && e.target.files.length > 0) {
                            onAddCustomSongs(e.target.files);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                  )}
                </div>

                {/* Weather */}
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5 flex items-center gap-1.5">
                    <Sun className="w-3.5 h-3.5" />
                    City Weather
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {WEATHER_OPTIONS.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onSetWeather(w.id)}
                        className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border ${
                          hud.weather === w.id
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Time of Day */}
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-bold text-slate-200">Time of Day</span>
                    <span className="font-mono-nums font-bold text-amber-400">{timeStr}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={23.5}
                    step={0.5}
                    value={hud.timeOfDay}
                    onChange={(e) => onSetTimeOfDay(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                {/* Camera Mode */}
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5" />
                    Camera Perspective
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {CAMERA_OPTIONS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onSetCameraMode(c.id)}
                        className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer border ${
                          hud.cameraMode === c.id
                            ? 'bg-sky-500 text-slate-950 border-sky-400'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Controls: Driving Mode, Touch Gamepad & Auto-Rotate Landscape */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSetDriveMode(hud.driveMode === 'manual' ? 'cruise' : 'manual')
                    }
                    className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Car className="w-4 h-4 text-amber-400" />
                    Drive: {hud.driveMode === 'manual' ? 'Manual' : 'Cruise'}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleGamepad}
                    className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Gamepad2
                      className={`w-4 h-4 ${gamepadVisible ? 'text-emerald-400' : 'text-slate-500'}`}
                    />
                    Touch Pad: {gamepadVisible ? 'On' : 'Off'}
                  </button>
                  {onToggleAutoRotate && (
                    <button
                      type="button"
                      onClick={onToggleAutoRotate}
                      className="col-span-2 py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCw
                        className={`w-4 h-4 ${autoRotateLandscape ? 'text-sky-400' : 'text-slate-500'}`}
                      />
                      Auto-Rotate Landscape: {autoRotateLandscape ? 'On' : 'Off'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenControls}
                    className="col-span-2 py-2.5 px-3 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 text-xs font-extrabold text-cyan-200 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-cyan-300" />
                    Customize All Buttons (Move, Size, Aim &amp; Hand)
                  </button>
                </div>

                {/* Download Game Archive & HTML Launcher */}
                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    Download Game Package
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href="/api/download-zip"
                      download="bharat-vice-game.zip"
                      className="py-2 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/60 text-xs font-bold text-emerald-200 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-4 h-4 text-emerald-400 shrink-0" />
                      Download ZIP
                    </a>
                    <a
                      href="/api/download-html"
                      download="bharat-vice.html"
                      className="py-2 px-3 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/60 text-xs font-bold text-sky-200 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <FileCode className="w-4 h-4 text-sky-400 shrink-0" />
                      Launcher HTML
                    </a>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    ZIP includes full source, assets, compiled web build, and Capacitor instructions to build an Android APK locally.
                  </p>
                </div>

                {/* Reset Save */}
                <div className="pt-1 border-t border-slate-800">
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="w-full py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-xs font-bold cursor-pointer"
                    >
                      Reset Saved Game Progress
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResetSave();
                          setConfirmReset(false);
                        }}
                        className="flex-1 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Primary Start Game Footer */}
          <div className="p-3.5 border-t border-slate-800 bg-[#080c15]">
            <button
              type="button"
              onClick={() => {
                if (!hud.gameId) {
                  setStage('create_id');
                  return;
                }
                onStart();
              }}
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-extrabold text-base tracking-wider uppercase shadow-lg flex items-center justify-center gap-2.5 cursor-pointer transition-transform active:scale-95 min-h-[48px]"
            >
              <Play className="w-5 h-5 fill-current" />
              {hud.gameId ? 'Start Game · Enter City' : 'Create Game ID to Play'}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Controls Reference Strip */}
      <div className="hidden md:block pointer-events-auto">
        <div className="inline-block px-4 py-2 rounded-md bg-[#090d14]/92 border border-slate-800 text-xs text-slate-300 font-mono-nums">
          WASD / Joystick Move · Mouse / Fire Shoot · Swipe Actions · F Interact/Vehicle · M Google Map · Esc Pause
        </div>
      </div>
    </div>
  );
};
