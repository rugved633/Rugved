import { useCallback, useEffect, useRef, useState } from 'react';
import { BharatViceEngine } from './game/BharatViceEngine';
import {
  ButtonLayoutConfig,
  loadButtonLayout,
  saveButtonLayout,
} from './game/buttonLayout';
import { GameHudState, InteractKind, ModalType, WeaponId, WeatherType } from './game/types';
import {
  createDailyMissionsState,
  createDefaultWeaponUpgrades,
  createEmptyGangLoyalty,
} from './game/worldData';
import { TitleScreen } from './components/TitleScreen';
import { GameHud } from './components/GameHud';
import { PhoneModal } from './components/PhoneModal';
import { LaptopModal } from './components/LaptopModal';
import { IndiaMapModal } from './components/IndiaMapModal';
import { ShopHomeModal } from './components/ShopHomeModal';
import { PauseModal } from './components/PauseModal';
import { RadialActionId, RadialContextMenu } from './components/RadialContextMenu';
import { MobileGamepad } from './components/MobileGamepad';
import { BuildingConstructionComponent } from './components/BuildingConstructionComponent';
import { ButtonCustomizerModal } from './components/ButtonCustomizerModal';

const INITIAL_HUD: GameHudState = {
  phase: 'title',
  gameId: null,
  playerName: null,
  savedProfiles: [],
  characterId: 'rugved',
  partnerDistrict: 'Mumbai Metro Downtown',
  partnerHealth: 100,
  activeTurfLabel: null,
  cash: 6500,
  bankIncomeRate: 0,
  health: 100,
  maxHealth: 100,
  isRegeneratingHealth: false,
  armor: 50,
  staminaLevel: 1,
  wantedStars: 0,
  pursuitIntensity: 0,
  pursuitStatus: 'clear',
  inPoliceZone: false,
  policeZoneLabel: null,
  cooldownRemainingSec: 0,
  cooldownTotalSec: 18,
  weaponId: 'pistol',
  ownedWeapons: ['fists', 'pistol'],
  weaponUpgrades: createDefaultWeaponUpgrades(),
  ammoInMag: 12,
  magCapacity: 12,
  isReloading: false,
  reloadProgress: 0,
  cameraMode: 'chase',
  lastGestureFeedback: null,
  weather: 'sunny',
  timeOfDay: 10.5,
  districtLabel: 'Mumbai Metro Downtown',
  playerX: -10,
  playerZ: 12,
  playerYaw: Math.PI,
  inVehicle: null,
  vehicleSpeedKmh: 0,
  vehicleDepth: 0,
  vehicleColor: 0xe11d48,
  driveMode: 'manual',
  nearestCarLabel: null,
  carDoorOpen: false,
  ridingTrain: false,
  taxiJobState: 'idle',
  taxiMeterFare: 0,
  taxiDestinationLabel: null,
  gangCount: 0,
  gangMax: 4,
  gangBoardedCount: 0,
  gangLoyalty: createEmptyGangLoyalty(),
  hasDrivingLicense: false,
  relationshipRugved: 65,
  relationshipVinod: 60,
  ownedBusinesses: [],
  ownedOutfits: ['classic', 'emerald_tactical'],
  equippedOutfitRugved: 'classic',
  equippedOutfitVinod: 'emerald_tactical',
  hairStyle: 'pompadour',
  hairColor: 0x161412,
  beardStyle: 'stubble',
  completedHeists: [],
  crewActive: false,
  builtBuildings: [],
  nearbyPrompt: null,
  activeMission: null,
  toastMessage: null,
  dialogueCard: null,
  peopleMetCount: 0,
  musicEnabled: true,
  muted: false,
  currentTrackTitle: 'Bairan x Barsaat (Romantic Mashup)',
  currentTrackArtist: 'Fusiq x Spider-Man Banjaare',
  currentTrackIndex: 0,
  radioStationId: 'mirchi_983',
  radioStationFreq: '98.3 FM',
  radioStationName: 'Radio Mirchi Mumbai',
  radioHostName: 'RJ Bantai',
  radioSegmentTitle: null,
  radioSegmentText: null,
  aiming: false,
  aimTargetLocked: false,
  activeRace: null,
  raceResultsCard: null,
  dailyMissions: createDailyMissionsState(1),
  dailyTimeRemainingLabel: '24h 00m',
  pendingLoyaltyXp: 0,
  missionCompleteCard: null,
};

const WEATHER_ORDER: WeatherType[] = ['sunny', 'sunset', 'night', 'monsoon', 'mist'];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BharatViceEngine | null>(null);

  const [hud, setHud] = useState<GameHudState>(INITIAL_HUD);
  const [modal, setModal] = useState<ModalType>(null);
  const [laptopTab, setLaptopTab] = useState<'heists' | 'empire' | 'buildings' | 'daily'>('heists');
  const [gamepadVisible, setGamepadVisible] = useState(true);
  const [autoRotateLandscape, setAutoRotateLandscape] = useState(true);
  const [buttonLayout, setButtonLayout] = useState<ButtonLayoutConfig>(() => loadButtonLayout());
  const [controlsOpen, setControlsOpen] = useState(false);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const [radialMenu, setRadialMenu] = useState<{
    x: number;
    y: number;
    openedByTouch: boolean;
  } | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [skipIntroToIdGate, setSkipIntroToIdGate] = useState(false);

  const rightClickStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number; touchId: number } | null>(null);

  const isRotatedStage =
    hud.phase === 'playing' && autoRotateLandscape && viewport.w < viewport.h;
  const isCompactLandscape =
    isRotatedStage || (viewport.w >= 560 && viewport.h <= 500);

  useEffect(() => {
    const syncDims = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', syncDims);
    window.addEventListener('orientationchange', syncDims);
    return () => {
      window.removeEventListener('resize', syncDims);
      window.removeEventListener('orientationchange', syncDims);
    };
  }, []);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const tryLockLandscapeOrientation = useCallback((lock: boolean) => {
    try {
      const orientation = window.screen?.orientation as
        | (ScreenOrientation & {
            lock?: (orientation: 'landscape' | 'portrait' | 'any') => Promise<void>;
            unlock?: () => void;
          })
        | undefined;
      if (!orientation) return;
      if (lock && typeof orientation.lock === 'function') {
        void orientation.lock('landscape').catch(() => {});
      } else if (!lock && typeof orientation.unlock === 'function') {
        orientation.unlock();
      }
    } catch {
      // Ignore browser sandbox / iOS permission errors
    }
  }, []);

  useEffect(() => {
    engineRef.current?.setRotatedStage(isRotatedStage);
    const raf = window.requestAnimationFrame(() => {
      engineRef.current?.syncViewport();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isRotatedStage, viewport.w, viewport.h]);

  const handleOpenInteractModal = useCallback((kind: InteractKind) => {
    if (kind === 'home_rugved' || kind === 'home_vinod') {
      setModal('home');
    } else if (
      kind === 'gun_shop' ||
      kind === 'dress_shop' ||
      kind === 'barbershop' ||
      kind === 'car_garage' ||
      kind === 'driving_school' ||
      kind === 'gym_club' ||
      kind === 'sports_ground' ||
      kind === 'railway_station' ||
      kind === 'airport_terminal' ||
      kind === 'taxi_stand'
    ) {
      setModal(kind);
    }
  }, []);

  // Initialize isolated 3D Three.js Engine once
  useEffect(() => {
    if (!canvasMountRef.current) return;
    const engine = new BharatViceEngine(
      canvasMountRef.current,
      (nextHud) => setHud(nextHud),
      handleOpenInteractModal,
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleOpenInteractModal]);

  // Sync engine pause & 3D showroom camera mode with active gameplay modal
  useEffect(() => {
    if (hud.phase !== 'playing') return;
    const isShowroom =
      modal === 'gun_shop' || modal === 'dress_shop' || modal === 'barbershop';
    engineRef.current?.setShowroomPreview(isShowroom ? modal : 'none');
    engineRef.current?.setPaused((modal !== null && !isShowroom) || controlsOpen);
  }, [modal, controlsOpen, hud.phase]);

  const handleHomeShowroomPreview = useCallback(
    (mode: 'none' | 'gun_shop' | 'dress_shop' | 'barbershop') => {
      engineRef.current?.setShowroomPreview(mode);
    },
    [],
  );

  // Update live minimap canvas without React re-renders
  useEffect(() => {
    if (hud.phase !== 'playing') return;
    const id = window.setInterval(() => {
      if (minimapRef.current && engineRef.current) {
        engineRef.current.drawMinimap(minimapRef.current);
      }
    }, 65);
    return () => clearInterval(id);
  }, [hud.phase]);

  // Right-click & Long-press detection on WebGL canvas for Radial Context Menu
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount || hud.phase !== 'playing' || modal !== null) {
      setRadialMenu(null);
      return;
    }

    const clearLongPress = () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      longPressStartRef.current = null;
    };

    const toStagePos = (clientX: number, clientY: number) =>
      isRotatedStage ? { x: clientY, y: viewport.w - clientX } : { x: clientX, y: clientY };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2) {
        rightClickStartRef.current = { x: e.clientX, y: e.clientY };
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button !== 2 || !rightClickStartRef.current) return;
      const start = rightClickStartRef.current;
      rightClickStartRef.current = null;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) <= 6) {
        engineRef.current?.cancelPointerInteractions();
        const pt = toStagePos(e.clientX, e.clientY);
        setRadialMenu({ x: pt.x, y: pt.y, openedByTouch: false });
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      clearLongPress();
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      const cx = t.clientX;
      const cy = t.clientY;
      longPressStartRef.current = { x: cx, y: cy, touchId: t.identifier };
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        longPressStartRef.current = null;
        engineRef.current?.cancelPointerInteractions();
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(16);
          } catch {
            // ignore vibration permissions
          }
        }
        const pt = toStagePos(cx, cy);
        setRadialMenu({ x: pt.x, y: pt.y, openedByTouch: true });
      }, 420);
    };

    const onTouchMove = (e: TouchEvent) => {
      const start = longPressStartRef.current;
      if (!start || longPressTimerRef.current === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === start.touchId) {
          if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) {
            clearLongPress();
          }
          break;
        }
      }
    };

    const onTouchEnd = () => {
      clearLongPress();
    };

    mount.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    mount.addEventListener('touchstart', onTouchStart, { passive: true });
    mount.addEventListener('touchmove', onTouchMove, { passive: true });
    mount.addEventListener('touchend', onTouchEnd);
    mount.addEventListener('touchcancel', onTouchEnd);

    return () => {
      clearLongPress();
      rightClickStartRef.current = null;
      mount.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      mount.removeEventListener('touchstart', onTouchStart);
      mount.removeEventListener('touchmove', onTouchMove);
      mount.removeEventListener('touchend', onTouchEnd);
      mount.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [hud.phase, modal, isRotatedStage, viewport.w]);

  const handleRadialAction = useCallback(
    (action: RadialActionId) => {
      setRadialMenu(null);
      const engine = engineRef.current;
      if (!engine) return;
      switch (action) {
        case 'vehicle':
          engine.enterOrExitNearestVehicle();
          break;
        case 'recruit_gang':
          engine.recruitNearestPedestrian();
          break;
        case 'switch_char':
          engine.switchCharacter(hud.characterId === 'rugved' ? 'vinod' : 'rugved');
          break;
        case 'car_gate':
          engine.toggleCarGate();
          break;
        case 'interact':
          if (hud.inVehicle) {
            engine.honkHorn();
          } else {
            engine.triggerPrimaryInteract();
          }
          break;
        case 'phone':
          setModal('phone');
          break;
        case 'map':
          setModal('map');
          break;
        case 'build':
          setModal('build');
          break;
      }
    },
    [hud.characterId, hud.inVehicle],
  );

  // Global UI Shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (hud.phase === 'title') {
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        if (controlsOpen) {
          setControlsOpen(false);
          return;
        }
        if (radialMenu) {
          setRadialMenu(null);
          return;
        }
        setModal((prev) => (prev ? null : 'pause'));
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        controlsOpen ||
        (target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable))
      ) {
        return;
      }

      if (e.code === 'KeyP') {
        e.preventDefault();
        setModal((prev) => (prev === 'phone' ? null : 'phone'));
        return;
      }
      if (e.code === 'KeyL') {
        e.preventDefault();
        setModal((prev) => {
          if (prev === 'laptop' && laptopTab === 'heists') return null;
          setLaptopTab('heists');
          return 'laptop';
        });
        return;
      }
      if (e.code === 'KeyJ') {
        e.preventDefault();
        setModal((prev) => {
          if (prev === 'laptop' && laptopTab === 'daily') return null;
          setLaptopTab('daily');
          return 'laptop';
        });
        return;
      }
      if (e.code === 'KeyK') {
        e.preventDefault();
        setModal((prev) => (prev === 'build' ? null : 'build'));
        return;
      }
      if (e.code === 'KeyM') {
        e.preventDefault();
        setModal((prev) => (prev === 'map' ? null : 'map'));
        return;
      }
      if (e.code === 'KeyB') {
        e.preventDefault();
        engineRef.current?.toggleMusic();
        return;
      }
      if (e.code === 'KeyN') {
        e.preventDefault();
        engineRef.current?.nextMusicTrack();
        return;
      }
      if (e.code === 'Tab') {
        if (modal !== null) return;
        e.preventDefault();
        const nextChar = hud.characterId === 'rugved' ? 'vinod' : 'rugved';
        engineRef.current?.switchCharacter(nextChar);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.phase, hud.characterId, modal, controlsOpen, radialMenu, laptopTab]);

  const handleCycleWeather = () => {
    const idx = WEATHER_ORDER.indexOf(hud.weather);
    const next = WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
    engineRef.current?.setWeather(next);
  };

  const handleGamepadMove = useCallback((x: number, y: number, s?: boolean) => {
    engineRef.current?.setJoystickMove(x, y, s);
  }, []);

  const handleGamepadDriveInput = useCallback(
    (t: number, st: number, l?: number, hb?: boolean) => {
      engineRef.current?.setVirtualDriveInput(t, st, l, hb);
    },
    [],
  );

  const handleGamepadFireChange = useCallback((f: boolean) => {
    engineRef.current?.setVirtualFiring(f);
  }, []);

  const handleGamepadToggleAim = useCallback(() => engineRef.current?.toggleAim(), []);
  const handleGamepadJump = useCallback(() => engineRef.current?.triggerJump(), []);
  const handleGamepadReload = useCallback(() => engineRef.current?.reloadWeapon(), []);
  const handleGamepadCycleCamera = useCallback(() => engineRef.current?.cycleCameraMode(), []);
  const handleGamepadInteract = useCallback(() => engineRef.current?.triggerPrimaryInteract(), []);
  const handleGamepadVehicle = useCallback(() => engineRef.current?.enterOrExitNearestVehicle(), []);
  const handleGamepadCarGate = useCallback(() => engineRef.current?.toggleCarGate(), []);
  const handleGamepadDriveMode = useCallback((m: 'manual' | 'cruise') => engineRef.current?.setDriveMode(m), []);
  const handleGamepadHorn = useCallback(() => engineRef.current?.honkHorn(), []);
  const handleGamepadTaxi = useCallback(() => engineRef.current?.startTaxiJob(), []);
  const handleGamepadRecruit = useCallback(() => engineRef.current?.recruitNearestPedestrian(), []);
  const handleGamepadWeapon = useCallback((w: WeaponId) => engineRef.current?.equipWeapon(w), []);

  const handleSaveButtonLayout = useCallback((nextLayout: ButtonLayoutConfig) => {
    setButtonLayout(nextLayout);
    saveButtonLayout(nextLayout);
    setControlsOpen(false);
    setModal((prev) => (prev === 'controls' ? null : prev));
  }, []);

  const handleToggleAutoRotate = useCallback(() => {
    setAutoRotateLandscape((prev) => {
      const next = !prev;
      tryLockLandscapeOrientation(next);
      return next;
    });
  }, [tryLockLandscapeOrientation]);

  const handleStartGame = useCallback(() => {
    if (!engineRef.current) return;
    if (autoRotateLandscape) {
      tryLockLandscapeOrientation(true);
    }
    setSkipIntroToIdGate(false);
    engineRef.current.startGame();
  }, [autoRotateLandscape, tryLockLandscapeOrientation]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#090d14]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Stage Shell: Auto-rotates +90deg into widescreen landscape during gameplay on portrait screens */}
      <div
        className={`game-stage-shell ${isRotatedStage ? 'rotated-landscape' : ''} ${
          isCompactLandscape ? 'landscape-compact' : ''
        }`}
        style={isRotatedStage ? { width: viewport.h, height: viewport.w } : undefined}
      >
        {/* Isolated WebGL Mount Container */}
        <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

        {hud.phase === 'title' && (
          <TitleScreen
            hud={hud}
            gamepadVisible={gamepadVisible}
            autoRotateLandscape={autoRotateLandscape}
            skipIntroToIdGate={skipIntroToIdGate}
            onCreateGameId={(playerName, customCode) =>
              engineRef.current?.createGameId(playerName, customCode) ?? {
                ok: false,
                error: 'Game engine not ready.',
              }
            }
            onSelectGameId={(id) => engineRef.current?.selectGameId(id)}
            onDeleteGameId={(id) => engineRef.current?.deleteGameId(id)}
            onSelectCharacter={(id) => engineRef.current?.switchCharacter(id)}
            onShowroomPreview={handleHomeShowroomPreview}
            onBuyWeapon={(id) => engineRef.current?.buyWeapon(id)}
            onUpgradeWeapon={(id, stat) => engineRef.current?.upgradeWeapon(id, stat)}
            onBuyArmor={() => engineRef.current?.buyArmor()}
            onBuyOutfit={(id) => engineRef.current?.buyOrEquipOutfit(id)}
            onSetHairStyle={(s) => engineRef.current?.setHairStyle(s)}
            onSetHairColor={(c) => engineRef.current?.setHairColor(c)}
            onSetBeardStyle={(b) => engineRef.current?.setBeardStyle(b)}
            onSetWeather={(w) => engineRef.current?.setWeather(w)}
            onSetTimeOfDay={(h) => engineRef.current?.setTimeOfDay(h)}
            onSetCameraMode={(m) => engineRef.current?.setCameraMode(m)}
            onSetDriveMode={(m) => engineRef.current?.setDriveMode(m)}
            onToggleMusic={() => engineRef.current?.toggleMusic()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onAddCustomSongs={(files) => void engineRef.current?.addCustomSongs(files)}
            onToggleGamepad={() => setGamepadVisible((v) => !v)}
            onToggleAutoRotate={handleToggleAutoRotate}
            onOpenControls={() => setControlsOpen(true)}
            onResetSave={() => engineRef.current?.resetSave()}
            onStart={handleStartGame}
          />
        )}

        {hud.phase === 'playing' && (
          <div className="game-hud-grid">
            <GameHud
              hud={hud}
              buttonLayout={buttonLayout}
              minimapRef={minimapRef}
              gamepadVisible={gamepadVisible}
              compactLandscape={isCompactLandscape}
              autoRotateLandscape={autoRotateLandscape}
              onToggleGamepad={() => setGamepadVisible((v) => !v)}
              onToggleAutoRotate={handleToggleAutoRotate}
              onOpenModal={(m) => {
                if (m === 'laptop') setLaptopTab('heists');
                setModal(m);
              }}
              onOpenDailyOps={() => {
                setLaptopTab('daily');
                setModal('laptop');
              }}
              onSwitchChar={() =>
                engineRef.current?.switchCharacter(
                  hud.characterId === 'rugved' ? 'vinod' : 'rugved',
                )
              }
              onCycleWeather={handleCycleWeather}
              onToggleMusic={() => engineRef.current?.toggleMusic()}
              onNextTrack={() => engineRef.current?.nextMusicTrack()}
              onToggleMute={() => engineRef.current?.toggleMute()}
              onSelectWeapon={(w) => engineRef.current?.equipWeapon(w)}
              onDismissGang={() => engineRef.current?.dismissGangRecruits()}
              onDisembarkTrain={() => engineRef.current?.disembarkTrain()}
              onAbortRace={() => engineRef.current?.abortStreetRace(false)}
              onRaceAgain={(id) => engineRef.current?.startStreetRace(id)}
              onDismissRaceResults={() => engineRef.current?.dismissRaceResults()}
              onContinueDialogue={() => engineRef.current?.continueNpcDialogue()}
              onReplayDialogueAudio={() => engineRef.current?.replayDialogueAudio()}
              onDismissDialogue={() => engineRef.current?.dismissDialogue()}
              onDismissMissionComplete={() => engineRef.current?.dismissMissionCompleteCard()}
            />

            {gamepadVisible && !modal && !controlsOpen && (
              <MobileGamepad
                hud={hud}
                buttonLayout={buttonLayout}
                rotatedLandscape={isRotatedStage}
                compactLandscape={isCompactLandscape}
                onMove={handleGamepadMove}
                onDriveInput={handleGamepadDriveInput}
                onFireChange={handleGamepadFireChange}
                onToggleAim={handleGamepadToggleAim}
                onJump={handleGamepadJump}
                onReload={handleGamepadReload}
                onCycleCamera={handleGamepadCycleCamera}
                onInteract={handleGamepadInteract}
                onEnterOrExitVehicle={handleGamepadVehicle}
                onToggleCarGate={handleGamepadCarGate}
                onSetDriveMode={handleGamepadDriveMode}
                onHonkHorn={handleGamepadHorn}
                onStartTaxiJob={handleGamepadTaxi}
                onRecruitGang={handleGamepadRecruit}
                onSelectWeapon={handleGamepadWeapon}
              />
            )}
          </div>
        )}

        {hud.phase === 'playing' && !modal && radialMenu && (
          <RadialContextMenu
            x={radialMenu.x}
            y={radialMenu.y}
            openedByTouch={radialMenu.openedByTouch}
            rotatedLandscape={isRotatedStage}
            hud={hud}
            onSelect={handleRadialAction}
            onClose={() => setRadialMenu(null)}
          />
        )}

      {modal === 'phone' && (
        <PhoneModal
          hud={hud}
          onClose={() => setModal(null)}
          onSwitchChar={(id) => engineRef.current?.switchCharacter(id)}
          onCallCrew={() => engineRef.current?.callGangsterCrew()}
          onDeliverVehicle={(v) => engineRef.current?.deliverVehicle(v)}
          onSetWeather={(w) => engineRef.current?.setWeather(w)}
          onTeleport={(x, z, label) => engineRef.current?.teleportTo(x, z, label)}
          onSpouseDate={() => engineRef.current?.doHomeAction('date')}
          onStartTaxiJob={() => engineRef.current?.startTaxiJob()}
          onDismissGang={() => engineRef.current?.dismissGangRecruits()}
          onSelectStation={(id) => engineRef.current?.selectRadioStation(id)}
          onPrevStation={() => engineRef.current?.prevRadioStation()}
          onNextStation={() => engineRef.current?.nextRadioStation()}
          onPlayTalkSegment={() => engineRef.current?.playRadioTalkSegment()}
          onToggleMusic={() => engineRef.current?.toggleMusic()}
          onPrevTrack={() => engineRef.current?.prevMusicTrack()}
          onNextTrack={() => engineRef.current?.nextMusicTrack()}
          onSelectTrack={(idx) => engineRef.current?.selectMusicTrack(idx)}
          onAddCustomSongs={(files) => void engineRef.current?.addCustomSongs(files)}
          onRemoveCustomSong={(id) => void engineRef.current?.removeCustomSong(id)}
        />
      )}

      {modal === 'laptop' && (
        <LaptopModal
          hud={hud}
          initialTab={laptopTab}
          onTabChange={setLaptopTab}
          onClose={() => setModal(null)}
          onStartHeist={(id) => engineRef.current?.startHeist(id)}
          onBuyBusiness={(id) => engineRef.current?.buyBusiness(id)}
          onConstructBuilding={(id) => engineRef.current?.constructBuilding(id)}
        />
      )}

      {modal === 'build' && (
        <BuildingConstructionComponent
          bankBalance={hud.cash}
          builtBuildings={hud.builtBuildings}
          onConstructBuilding={(id) => engineRef.current?.constructBuilding(id)}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'map' && (
        <IndiaMapModal
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          characterId={hud.characterId}
          onClose={() => setModal(null)}
          onTeleport={(x, z, label) => engineRef.current?.teleportTo(x, z, label)}
        />
      )}

      {(modal === 'gun_shop' ||
        modal === 'dress_shop' ||
        modal === 'barbershop' ||
        modal === 'car_garage' ||
        modal === 'home' ||
        modal === 'driving_school' ||
        modal === 'gym_club' ||
        modal === 'sports_ground' ||
        modal === 'railway_station' ||
        modal === 'airport_terminal' ||
        modal === 'taxi_stand') && (
        <ShopHomeModal
          modal={modal}
          hud={hud}
          onClose={() => setModal(null)}
          onBuyWeapon={(id) => engineRef.current?.buyWeapon(id)}
          onUpgradeWeapon={(id, stat) => engineRef.current?.upgradeWeapon(id, stat)}
          onBuyArmor={() => engineRef.current?.buyArmor()}
          onBuyOutfit={(id) => engineRef.current?.buyOrEquipOutfit(id)}
          onSetHairStyle={(s) => engineRef.current?.setHairStyle(s)}
          onSetHairColor={(c) => engineRef.current?.setHairColor(c)}
          onSetBeardStyle={(b) => engineRef.current?.setBeardStyle(b)}
          onPaintVehicle={(c) => engineRef.current?.customizeActiveVehicleColor(c)}
          onHomeAction={(a) => engineRef.current?.doHomeAction(a)}
          onStartDrivingTest={() => engineRef.current?.startDrivingTest()}
          onWorkout={() => engineRef.current?.doGymWorkout()}
          onPlaySport={(s) => engineRef.current?.playSportsChallenge(s)}
          onBoardExpressTrain={() => engineRef.current?.boardExpressTrain()}
          onTravelByTrain={(id) => engineRef.current?.travelByTrainTo(id)}
          onSpawnRunwayJet={() => engineRef.current?.spawnRunwayJet()}
          onFlyCharter={(l, x, z, f) => engineRef.current?.flyCharterTo(l, x, z, f)}
          onStartTaxiJob={() => engineRef.current?.startTaxiJob()}
          onRideTaxi={(id) => engineRef.current?.rideTaxiAsPassenger(id)}
        />
      )}

      {modal === 'pause' && (
        <PauseModal
          gameId={hud.gameId}
          playerName={hud.playerName}
          muted={hud.muted}
          onResume={() => setModal(null)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onSwitchGameId={() => {
            setModal(null);
            setSkipIntroToIdGate(true);
            engineRef.current?.returnToTitleScreen();
          }}
          onResetSave={() => engineRef.current?.resetSave()}
        />
      )}

      {(controlsOpen || modal === 'controls') && (
        <ButtonCustomizerModal
          layout={buttonLayout}
          rotatedLandscape={isRotatedStage}
          onSave={handleSaveButtonLayout}
          onClose={() => {
            setControlsOpen(false);
            setModal((prev) => (prev === 'controls' ? null : prev));
          }}
        />
      )}
      </div>
    </div>
  );
}
