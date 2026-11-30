import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ActiveMissionState,
  ActiveRaceState,
  BeardStyleId,
  BuiltStructureSummary,
  CameraViewMode,
  CharacterId,
  DailyMissionCategory,
  DailyMissionCompleteSummary,
  DailyMissionsState,
  DialogueCardState,
  DistrictId,
  GameHudState,
  GameIdProfile,
  GangLoyaltyHudState,
  GangRecruitSummary,
  HairStyleId,
  InteractKind,
  NearbyPrompt,
  PedestrianArchetype,
  PursuitStatus,
  RaceLeaderboardEntry,
  RaceResultsSummary,
  StreetRaceRivalSpec,
  StreetRaceSpec,
  VehicleType,
  WeaponId,
  WeaponUpgradeLevels,
  WeaponUpgradeStat,
  WeatherType,
} from './types';
import {
  BEARDS,
  BUSINESSES,
  CHARACTERS,
  createDailyMissionsState,
  createDefaultWeaponUpgrades,
  DAILY_MISSION_TEMPLATES,
  DAILY_SWEEP_BONUS_LOYALTY_XP,
  DRIVING_CHECKPOINTS,
  formatRemaining24h,
  getDistrictAt,
  getGangLoyaltyTier,
  getUpgradedWeaponStats,
  getWeaponUpgradeCost,
  groundHeightAt,
  HAIRSTYLES,
  HEISTS,
  MAX_WEAPON_UPGRADE_LEVEL,
  OUTFITS,
  RAILWAY_STATIONS,
  RIVAL_TURFS,
  STREET_RACES,
  TAXI_DESTINATIONS,
  VEHICLE_LABELS,
  WATER_LEVEL,
  WEAPONS,
  WORLD_LOCATIONS,
  WORLD_RADIUS,
} from './worldData';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  applyGangRecruitVisual,
  buildCharacterModel,
  buildCityPlants,
  buildConstructedBuildingModel,
  buildInstancedTrees,
  buildVehicleModel,
  buildWorldLandmarks,
  CelestialRig,
  setCharacterWeaponVisual,
  TheaterRig,
  TrafficSignalNode,
} from './models';
import { syndicateBuildingRegistry } from './buildings';
import { GAME_PLAYLIST, gameAudio } from './audio';
import { pickDynamicRecruitDialogue } from './recruitDialogue';

// Pre-allocated math helpers outside render loop (zero GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();

// Shared reusable explosion geometries (zero per-explosion geometry allocation)
const _expCoreGeo = new THREE.SphereGeometry(1, 14, 12);
const _expOuterGeo = new THREE.SphereGeometry(1, 16, 12);
const _expRingGeo = new THREE.RingGeometry(0.65, 1.0, 28);

interface VehicleEntity {
  id: string;
  type: VehicleType;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  vy: number;
  color: number;
  occupied: boolean;
  hp?: number;
  maxHp?: number;
  destroyed?: boolean;
  isTraffic?: boolean;
  trafficDir?: number;
  turnCooldown?: number;
  braking?: boolean;
  steerVisual?: number;
  doorOpen?: boolean;
  doorAngle?: number;
  isPolicePursuit?: boolean;
  cruiserDeployCooldown?: number;
  deliveredByPhone?: boolean;
  hijackCounted?: boolean;
}

type NpcAiState =
  | 'patrol'
  | 'investigate'
  | 'pursue'
  | 'engage'
  | 'search'
  | 'guard_turf'
  | 'warn'
  | 'flank'
  | 'retreat';

interface ProtagonistSlotState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  health: number;
  armor: number;
  weaponId: WeaponId;
  timeSinceDamageSec: number;
}

interface NpcEntity {
  id: string;
  role: 'pedestrian' | 'police' | 'mafia' | 'ally' | 'spouse' | 'contact' | 'partner';
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  wanderTimer: number;
  fireCooldown: number;
  hitFlashTimer: number;
  homeX: number;
  homeZ: number;
  name?: string;
  roleTitle?: string;
  greeting?: string;
  bonusCash?: number;
  bonusHp?: number;
  met?: boolean;
  waveTimer?: number;
  archetype?: PedestrianArchetype;
  districtSpawned?: DistrictId;
  behaviorState?: 'walk' | 'interact_env' | 'flee' | 'report_crime' | 'cautious' | 'sleeping';
  scheduleActivity?: 'sleeping' | 'commute' | 'working' | 'eating' | 'leisure';
  homeAnchor?: [number, number];
  workAnchor?: [number, number];
  foodAnchor?: [number, number];
  behaviorTimer?: number;
  envTarget?: [number, number];
  panicTimer?: number;
  crimeReportTimer?: number;
  conversationStage?: number;
  isDynamicPed?: boolean;
  isRecruit?: boolean;
  isCrew?: boolean;
  isBaseGuard?: boolean;
  loyaltyXp?: number;
  loyaltyLevel?: number;
  survivalSec?: number;
  killsCount?: number;
  boardedVehicleId?: string | null;
  formationIndex?: number;
  raceId?: string;
  partnerId?: CharacterId;
  factionName?: string;
  hostileOnSight?: boolean;
  aiState?: NpcAiState;
  targetNpcId?: string | null;
  targetIsPlayer?: boolean;
  investigateX?: number;
  investigateZ?: number;
  aiTimer?: number;
  warnTimer?: number;
  strafeDir?: number;
  burstShotsLeft?: number;
  aiReloadTimer?: number;
  patrolCenterX?: number;
  patrolCenterZ?: number;
}

interface BulletTracer {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  fromPlayer: boolean;
  shooterRole?: NpcEntity['role'];
  shooterId?: string;
  damage: number;
}

interface ParticleSpark {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface ExplosionEffect {
  coreMesh: THREE.Mesh;
  outerMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  outerMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  elapsed: number;
  duration: number;
  intensity: number;
}

interface ColliderBox {
  x: number;
  z: number;
  hw: number;
  hd: number;
}

interface SavedBuildingRecord {
  id: string;
  defId: string;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  buildProgress: number;
  completed: boolean;
}

interface PlacedBuildingEntity extends SavedBuildingRecord {
  label: string;
  maxHealth: number;
  buildTime: number;
  incomePerTick: number;
  mesh: THREE.Group;
  collider: ColliderBox | null;
}

const SAVE_KEY = 'bharat_vice_save_v1';
const GAME_ID_PROFILES_KEY = 'bharat_vice_game_ids_v1';
const ACTIVE_GAME_ID_KEY = 'bharat_vice_active_game_id_v1';

function getSaveKeyForId(gameId: string): string {
  return `${SAVE_KEY}_${gameId}`;
}

export class BharatViceEngine {
  private container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextures;
  private isSoftwareGl = false;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Lighting & Weather
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private waterMesh!: THREE.Mesh;
  private rainPoints!: THREE.Points;
  private rainMat!: THREE.PointsMaterial;
  private rainSplashPoints!: THREE.Points;
  private rainSplashMat!: THREE.PointsMaterial;
  private fogWispPoints!: THREE.Points;
  private fogWispMat!: THREE.PointsMaterial;
  private fogWispTexture: THREE.CanvasTexture | null = null;
  private readonly rainMaxCount = 1200;
  private weather: WeatherType = 'sunny';
  private timeOfDay = 10.5; // Morning sun
  private weatherTargetTimeOfDay: number | null = null;
  private atmoState = {
    skyColor: new THREE.Color(0x8ecae6),
    sunColor: new THREE.Color(0xfff1d6),
    hemiSkyColor: new THREE.Color(0xa5d8ff),
    hemiGroundColor: new THREE.Color(0x6b5b45),
    sunIntensity: 1.85,
    hemiIntensity: 0.72,
    fogDensity: 0.002,
    exposure: 1.12,
    nightFactor: 0.08,
    rainIntensity: 0,
    fogWispIntensity: 0,
    windStrength: 0.2,
  };
  private readonly tmpSkyColor = new THREE.Color();
  private readonly tmpSunColor = new THREE.Color();
  private readonly tmpHemiSkyColor = new THREE.Color();
  private readonly tmpHemiGroundColor = new THREE.Color();
  private readonly tmpFogWispColor = new THREE.Color();

  // World & Colliders
  private colliders: ColliderBox[] = [];
  private placedBuildings: PlacedBuildingEntity[] = [];
  private savedBuildings: SavedBuildingRecord[] = [];
  private trainGroup!: THREE.Group;
  private trainX = -36;
  private trainStopTimer = 0;
  private lastTrainStationStop = '';
  private ridingTrain = false;
  private ambientAirliner!: THREE.Group;
  private trafficSignals: TrafficSignalNode[] = [];
  private trafficCycleTimer = 0;
  private theaterRig!: TheaterRig;
  private celestialRig!: CelestialRig;
  private radarDish!: THREE.Object3D;
  private barberPole!: THREE.Object3D;
  private ferrisWheel!: THREE.Object3D;
  private beacons: { mesh: THREE.Mesh; kind: InteractKind; x: number; z: number }[] = [];
  private checkpointRing!: THREE.Mesh;
  private drivingCpIndex = 0;

  // Taxi Fare Mission
  private taxiJobState: 'idle' | 'pickup' | 'dropoff' = 'idle';
  private taxiPickupPos: [number, number] = [0, 0];
  private taxiDropoffPos: [number, number] = [0, 0];
  private taxiDestinationLabel: string | null = null;
  private taxiMeterFare = 0;
  private taxiBeacon!: THREE.Mesh;
  private taxiPassengerMesh!: THREE.Group;

  // Player & Game ID state
  private activeGameId: string | null = null;
  private activePlayerName: string | null = null;
  private savedProfiles: GameIdProfile[] = [];
  private phase: 'title' | 'playing' = 'title';
  private paused = false;
  private showroomMode: 'none' | 'gun_shop' | 'dress_shop' | 'barbershop' = 'none';
  private showroomAngle = 0;
  private characterId: CharacterId = 'rugved';
  private playerMesh!: THREE.Group;
  private px = 0;
  private py = 0;
  private pz = 18;
  private pyaw = Math.PI;
  private pvy = 0;
  private onGround = true;
  private walkAnimPhase = 0;

  private health = 100;
  private maxHealth = 100;
  private timeSinceDamageSec = 15;
  private isRegeneratingHealth = false;
  private armor = 50;
  private staminaLevel = 1;
  private cash = 6500;
  private wantedStars = 0;
  private wantedDecayTimer = 0;
  private wantedDecayTotal = 18;
  private pursuitIntensity = 0;
  private pursuitStatus: PursuitStatus = 'clear';
  private inPoliceZone = false;
  private prevInPoliceZone = false;
  private policeZoneLabel: string | null = null;
  private militaryTrespassTimer = 0;
  private weaponId: WeaponId = 'pistol';
  private ownedWeapons: WeaponId[] = ['fists', 'pistol'];
  private weaponUpgrades: Record<WeaponId, WeaponUpgradeLevels> = createDefaultWeaponUpgrades();
  private fireCooldown = 0;
  private weaponAmmo: Record<WeaponId, number> = {
    fists: 0,
    pistol: WEAPONS.pistol.magSize,
    rifle: WEAPONS.rifle.magSize,
    sniper: WEAPONS.sniper.magSize,
  };
  private reloadTimer = 0;
  private reloadTotal = 0;
  private reloadingWeaponId: WeaponId | null = null;

  private ownedBusinesses: string[] = [];
  private ownedOutfits: string[] = ['classic', 'emerald_tactical'];
  private equippedOutfitRugved = 'classic';
  private equippedOutfitVinod = 'emerald_tactical';
  private hairStyle: HairStyleId = 'pompadour';
  private hairColor = 0x161412;
  private beardStyle: BeardStyleId = 'stubble';
  private completedHeists: string[] = [];
  private hasDrivingLicense = false;
  private relationshipRugved = 65;
  private relationshipVinod = 60;
  private crewActive = false;
  private readonly maxGangRecruits = 4;
  private protagonistStates: Record<CharacterId, ProtagonistSlotState> = {
    rugved: {
      x: 0,
      y: 0,
      z: 18,
      yaw: Math.PI,
      health: 100,
      armor: 50,
      weaponId: 'pistol',
      timeSinceDamageSec: 15,
    },
    vinod: {
      x: CHARACTERS.vinod.homePos[0] + 4,
      y: groundHeightAt(CHARACTERS.vinod.homePos[0] + 4, CHARACTERS.vinod.homePos[1] + 5),
      z: CHARACTERS.vinod.homePos[1] + 5,
      yaw: -Math.PI * 0.4,
      health: 100,
      armor: 60,
      weaponId: 'pistol',
      timeSinceDamageSec: 15,
    },
  };

  // Vehicle state
  private vehicles: VehicleEntity[] = [];
  private activeVehicle: VehicleEntity | null = null;
  private driveMode: 'manual' | 'cruise' = 'manual';

  // NPCs, Projectiles, Sparks & Explosions
  private npcs: NpcEntity[] = [];
  private bullets: BulletTracer[] = [];
  private sparks: ParticleSpark[] = [];
  private explosions: ExplosionEffect[] = [];
  private readonly playerBulletGeo = new THREE.BoxGeometry(0.08, 0.08, 0.9);
  private readonly driveByBulletGeo = new THREE.BoxGeometry(0.09, 0.09, 1.0);
  private readonly npcBulletGeo = new THREE.BoxGeometry(0.08, 0.08, 0.7);
  private readonly sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);

  // Camera & Procedural Trauma Shake / Weapon Recoil / Swipe Tracking
  private cameraMode: CameraViewMode = 'chase';
  private rotatedStage = false;
  private camYaw = 0;
  private camPitch = 0.28;
  private camDistance = 9.5;
  private camSwitchBlend = 0;
  private camSwitchFromPos = new THREE.Vector3();
  private camSwitchFromLook = new THREE.Vector3();
  private camShake = 0; // normalized trauma [0..1]
  private camShakeFreq = 48;
  private camRecoilPitch = 0;
  private camShakeAngle = 0;
  private camShakePhase = 0;
  private camFovKick = 0;
  private readonly baseCamFov = 56;
  private weaponRecoil = 0;
  private weaponRecoilVel = 0;
  private weaponAimHoldTimer = 0;
  private meleePunchTimer = 0;
  private muzzleFlashTimer = 0;
  private aiming = false;
  private aimTargetLocked = false;
  private isDraggingCam = false;
  private titleOrbitAngle = 0;
  private activeTouchId: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchStartTime = 0;
  private touchStartCamYaw = 0;
  private touchStartCamPitch = 0;
  private mouseSwipeStartX = 0;
  private mouseSwipeStartY = 0;
  private mouseSwipeStartTime = 0;
  private mouseSwipeCamYaw = 0;
  private mouseSwipeCamPitch = 0;
  private mouseSwipeTracking = false;
  private lastGestureFeedback: string | null = null;
  private gestureFeedbackTimer = 0;

  // Input (held vs edge-triggered + mobile touch)
  private heldKeys = new Set<string>();
  private joystickX = 0;
  private joystickY = 0;
  private joystickSprint = false;
  private virtualDriveThrottle = 0;
  private virtualDriveSteer = 0;
  private virtualDriveLift = 0;
  private virtualHandbrake = false;
  private virtualFiring = false;
  private hudCallback: (state: GameHudState) => void;
  private modalCallback: (kind: InteractKind) => void;
  private hudSyncTimer = 0;
  private bizIncomeTimer = 0;

  // Mission / Street Racing / Toast / Dialogue
  private activeMission: ActiveMissionState | null = null;
  private raceHostHalos: THREE.Mesh[] = [];
  private raceCpMesh!: THREE.Mesh;
  private raceRivals: {
    spec: StreetRaceRivalSpec;
    veh: VehicleEntity;
    cpIdx: number;
    distToNext: number;
    finished: boolean;
    finishTimeSec: number | null;
    stuckTimer: number;
  }[] = [];
  private activeRace: {
    spec: StreetRaceSpec;
    phase: 'countdown' | 'racing';
    countdownSec: number;
    goFlashSec: number;
    elapsedSec: number;
    timeRemainingSec: number;
    playerCpIdx: number;
    playerFinished: boolean;
    playerFinishTimeSec: number | null;
    lastBeepSec: number;
  } | null = null;
  private raceResultsCard: RaceResultsSummary | null = null;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private dialogueCard: DialogueCardState | null = null;
  private dialogueTimer = 0;
  private recentRecruitLineIds: string[] = [];
  private peopleMetCount = 0;
  private hitstopTimer = 0;
  private pedSpawnTimer = 0;
  private witnessToastCooldown = 0;
  private turfWarnCooldown = 0;
  private policeDispatchCooldown = 0;
  private lastCrimeX = 0;
  private lastCrimeZ = 0;
  private activeTurfLabel: string | null = null;
  private dailyMissions: DailyMissionsState = createDailyMissionsState(1);
  private peakWantedDuringPursuit = 0;
  private dailySyncTimer = 0;
  private loyaltyLevelUpSeq = 0;
  private pendingLoyaltyXp = 0;
  private missionCompleteCard: DailyMissionCompleteSummary | null = null;
  private missionCompleteTimer = 0;

  constructor(
    container: HTMLElement,
    onHudUpdate: (state: GameHudState) => void,
    onOpenInteractModal: (kind: InteractKind) => void,
  ) {
    this.container = container;
    this.hudCallback = onHudUpdate;
    this.modalCallback = onOpenInteractModal;

    this.loadProfilesIndex();
    this.loadSave();
    this.initRenderer();
    this.initScene();
    this.initWorld();
    this.initEntities();
    this.bindEvents();

    void gameAudio.initCustomSongs();

    gameAudio.setOnTrackChange((track, idx) => {
      const station = gameAudio.getCurrentStation();
      const total = gameAudio.getPlaylist().length;
      if (this.phase === 'playing' && !this.paused && gameAudio.isMusicEnabled() && !gameAudio.isMuted()) {
        this.showToast(`${station.freq} ${station.name} (${idx + 1}/${total}): ${track.title}`);
      }
      this.emitHud();
    });

    gameAudio.setOnRadioChange(() => {
      const seg = gameAudio.getActiveTalkSegment();
      const station = gameAudio.getCurrentStation();
      if (seg && this.phase === 'playing' && !this.paused && gameAudio.isMusicEnabled() && !gameAudio.isMuted()) {
        this.showToast(`${station.freq} · ${station.host}: "${seg.title}"`);
      }
      this.emitHud();
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHud();
    this.tick();
  }

  private loadProfilesIndex() {
    try {
      const rawProfiles = localStorage.getItem(GAME_ID_PROFILES_KEY);
      if (rawProfiles) {
        const parsed = JSON.parse(rawProfiles);
        if (Array.isArray(parsed)) {
          this.savedProfiles = parsed.filter(
            (p): p is GameIdProfile =>
              Boolean(p) &&
              typeof p.gameId === 'string' &&
              p.gameId.length > 0 &&
              typeof p.playerName === 'string',
          );
        }
      }
      const savedActiveId = localStorage.getItem(ACTIVE_GAME_ID_KEY);
      if (savedActiveId) {
        const match = this.savedProfiles.find((p) => p.gameId === savedActiveId);
        if (match) {
          this.activeGameId = match.gameId;
          this.activePlayerName = match.playerName;
        }
      }
    } catch {
      this.savedProfiles = [];
      this.activeGameId = null;
      this.activePlayerName = null;
    }
  }

  private saveProfilesIndex() {
    try {
      localStorage.setItem(GAME_ID_PROFILES_KEY, JSON.stringify(this.savedProfiles));
      if (this.activeGameId) {
        localStorage.setItem(ACTIVE_GAME_ID_KEY, this.activeGameId);
      } else {
        localStorage.removeItem(ACTIVE_GAME_ID_KEY);
      }
    } catch {
      // ignore storage quota
    }
  }

  private generateUniqueGameId(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 25; attempt++) {
      let digits = '';
      for (let i = 0; i < 4; i++) {
        digits += Math.floor(Math.random() * 10);
      }
      const tail =
        chars[Math.floor(Math.random() * chars.length)] +
        chars[Math.floor(Math.random() * chars.length)];
      const candidate = `BV-${digits}-${tail}`;
      if (!this.savedProfiles.some((p) => p.gameId === candidate)) {
        return candidate;
      }
    }
    return `BV-${Date.now().toString().slice(-6)}`;
  }

  public createGameId(
    playerName: string,
    customCode?: string,
  ): { ok: boolean; error?: string; profile?: GameIdProfile } {
    const cleanName = playerName.trim().replace(/\s+/g, ' ').slice(0, 18);
    if (cleanName.length < 2) {
      return { ok: false, error: 'Please enter a Player Name (at least 2 characters).' };
    }

    let finalId = '';
    if (customCode && customCode.trim().length > 0) {
      finalId = customCode
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '');
      if (finalId.length < 4 || finalId.length > 16) {
        return {
          ok: false,
          error: 'Game ID must be 4–16 characters (letters, numbers, or dashes).',
        };
      }
    } else {
      finalId = this.generateUniqueGameId();
    }

    if (this.savedProfiles.some((p) => p.gameId === finalId)) {
      return {
        ok: false,
        error: `Game ID ${finalId} already exists. Select it below or choose a new ID.`,
      };
    }

    // If switching from an existing profile to a brand-new profile, start fresh for the new ID
    const isAdditionalProfile = this.savedProfiles.length > 0;
    if (isAdditionalProfile) {
      if (this.activeGameId) {
        this.saveGame();
      }
      this.resetRuntimeState(false);
    }

    const now = Date.now();
    const profile: GameIdProfile = {
      gameId: finalId,
      playerName: cleanName,
      createdAtMs: now,
      lastPlayedAtMs: now,
    };

    this.savedProfiles = [profile, ...this.savedProfiles];
    this.activeGameId = profile.gameId;
    this.activePlayerName = profile.playerName;
    this.saveProfilesIndex();
    this.saveGame();

    gameAudio.unlock();
    gameAudio.playCash();
    this.showToast(`Game ID Created: ${profile.playerName} (${profile.gameId})`);
    this.emitHud();
    return { ok: true, profile };
  }

  public selectGameId(gameId: string): boolean {
    const target = this.savedProfiles.find((p) => p.gameId === gameId);
    if (!target) return false;

    if (this.activeGameId && this.activeGameId !== gameId) {
      this.saveGame();
    }

    this.activeGameId = target.gameId;
    this.activePlayerName = target.playerName;
    target.lastPlayedAtMs = Date.now();
    this.savedProfiles = [target, ...this.savedProfiles.filter((p) => p.gameId !== target.gameId)];
    this.saveProfilesIndex();

    this.resetRuntimeState(false);
    this.loadSave();
    this.restoreSavedBuildings();
    this.rebuildPlayerMesh();
    this.syncPartnerNpcInWorld();

    gameAudio.unlock();
    gameAudio.playClick();
    this.showToast(`Loaded Game ID: ${target.playerName} (${target.gameId})`);
    this.emitHud();
    return true;
  }

  public deleteGameId(gameId: string) {
    try {
      localStorage.removeItem(getSaveKeyForId(gameId));
    } catch {
      // ignore
    }
    this.savedProfiles = this.savedProfiles.filter((p) => p.gameId !== gameId);
    if (this.activeGameId === gameId) {
      this.activeGameId = null;
      this.activePlayerName = null;
      this.resetRuntimeState(false);
      this.rebuildPlayerMesh();
      this.syncPartnerNpcInWorld();
    }
    this.saveProfilesIndex();
    this.emitHud();
  }

  public returnToTitleScreen() {
    if (this.activeVehicle) this.exitVehicle();
    if (this.ridingTrain) {
      this.ridingTrain = false;
      this.playerMesh.visible = true;
    }
    if (this.activeRace) this.abortStreetRace(true);
    this.saveGame();
    this.phase = 'title';
    this.paused = false;
    this.heldKeys.clear();
    this.emitHud();
  }

  private loadSave() {
    try {
      const key = this.activeGameId ? getSaveKeyForId(this.activeGameId) : SAVE_KEY;
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (typeof d.cash === 'number') this.cash = d.cash;
      if (Array.isArray(d.ownedWeapons)) this.ownedWeapons = d.ownedWeapons;
      if (d.weaponUpgrades && typeof d.weaponUpgrades === 'object') {
        const defaults = createDefaultWeaponUpgrades();
        (['fists', 'pistol', 'rifle', 'sniper'] as WeaponId[]).forEach((wId) => {
          const saved = d.weaponUpgrades[wId];
          if (saved && typeof saved === 'object') {
            defaults[wId] = {
              magLevel: THREE.MathUtils.clamp(Number(saved.magLevel) || 0, 0, MAX_WEAPON_UPGRADE_LEVEL),
              reloadLevel: THREE.MathUtils.clamp(Number(saved.reloadLevel) || 0, 0, MAX_WEAPON_UPGRADE_LEVEL),
              damageLevel: THREE.MathUtils.clamp(Number(saved.damageLevel) || 0, 0, MAX_WEAPON_UPGRADE_LEVEL),
            };
          }
        });
        this.weaponUpgrades = defaults;
        (['fists', 'pistol', 'rifle', 'sniper'] as WeaponId[]).forEach((wId) => {
          this.weaponAmmo[wId] = getUpgradedWeaponStats(wId, this.weaponUpgrades[wId]).magSize;
        });
      }
      if (Array.isArray(d.ownedBusinesses)) this.ownedBusinesses = d.ownedBusinesses;
      if (Array.isArray(d.ownedOutfits)) this.ownedOutfits = d.ownedOutfits;
      if (Array.isArray(d.completedHeists)) this.completedHeists = d.completedHeists;
      if (typeof d.hasDrivingLicense === 'boolean') this.hasDrivingLicense = d.hasDrivingLicense;
      if (typeof d.staminaLevel === 'number') {
        this.staminaLevel = d.staminaLevel;
        this.maxHealth = 100 + (this.staminaLevel - 1) * 20;
        this.health = this.maxHealth;
      }
      if (typeof d.relationshipRugved === 'number') this.relationshipRugved = d.relationshipRugved;
      if (typeof d.relationshipVinod === 'number') this.relationshipVinod = d.relationshipVinod;
      if (typeof d.equippedOutfitRugved === 'string') this.equippedOutfitRugved = d.equippedOutfitRugved;
      if (typeof d.equippedOutfitVinod === 'string') this.equippedOutfitVinod = d.equippedOutfitVinod;
      if (typeof d.hairStyle === 'string') this.hairStyle = d.hairStyle;
      if (typeof d.hairColor === 'number') this.hairColor = d.hairColor;
      if (typeof d.beardStyle === 'string') this.beardStyle = d.beardStyle;
      if (d.characterId === 'rugved' || d.characterId === 'vinod') {
        this.characterId = d.characterId;
      }
      if (d.protagonistStates && typeof d.protagonistStates === 'object') {
        (['rugved', 'vinod'] as CharacterId[]).forEach((cid) => {
          const st = d.protagonistStates[cid];
          if (st && typeof st.x === 'number' && typeof st.z === 'number') {
            this.protagonistStates[cid] = {
              x: THREE.MathUtils.clamp(st.x, -WORLD_RADIUS + 14, WORLD_RADIUS - 14),
              y: Math.max(WATER_LEVEL - 0.5, groundHeightAt(st.x, st.z)),
              z: THREE.MathUtils.clamp(st.z, -WORLD_RADIUS + 14, WORLD_RADIUS - 14),
              yaw: typeof st.yaw === 'number' ? st.yaw : Math.PI,
              health: THREE.MathUtils.clamp(Number(st.health) || this.maxHealth, 25, this.maxHealth),
              armor: THREE.MathUtils.clamp(Number(st.armor) || 0, 0, 100),
              weaponId:
                st.weaponId && this.ownedWeapons.includes(st.weaponId) ? st.weaponId : 'pistol',
              timeSinceDamageSec: 15,
            };
          }
        });
      }
      // Sync live active protagonist slot on load
      const activeSlot = this.protagonistStates[this.characterId];
      this.px = activeSlot.x;
      this.pz = activeSlot.z;
      this.py = Math.max(WATER_LEVEL - 0.5, groundHeightAt(this.px, this.pz));
      this.pyaw = activeSlot.yaw;
      this.health = activeSlot.health;
      this.armor = activeSlot.armor;
      this.weaponId = activeSlot.weaponId;
      if (Array.isArray(d.placedBuildings)) {
        this.savedBuildings = d.placedBuildings.filter(
          (b: SavedBuildingRecord) =>
            b && typeof b.defId === 'string' && typeof b.x === 'number' && typeof b.z === 'number',
        );
      }
      if (typeof d.pendingLoyaltyXp === 'number') {
        this.pendingLoyaltyXp = Math.max(0, Math.min(1200, d.pendingLoyaltyXp));
      }
      if (d.dailyMissions && typeof d.dailyMissions === 'object' && Array.isArray(d.dailyMissions.missions)) {
        const dm = d.dailyMissions as DailyMissionsState;
        if (typeof dm.expiresAtMs === 'number' && dm.missions.length > 0) {
          this.dailyMissions = {
            ...dm,
            sweepBonusLoyaltyXp:
              typeof dm.sweepBonusLoyaltyXp === 'number'
                ? dm.sweepBonusLoyaltyXp
                : DAILY_SWEEP_BONUS_LOYALTY_XP,
            missions: dm.missions.map((m) => {
              const tpl = DAILY_MISSION_TEMPLATES.find((t) => t.category === m.category);
              return {
                ...m,
                rewardLoyaltyXp:
                  typeof m.rewardLoyaltyXp === 'number'
                    ? m.rewardLoyaltyXp
                    : tpl?.rewardLoyaltyXp ?? 75,
              };
            }),
          };
        }
      }
      this.ensureDailyMissionsFresh();
    } catch {
      // Ignore corrupt save
    }
  }

  private ensureDailyMissionsFresh(): boolean {
    const now = Date.now();
    if (!this.dailyMissions || now >= this.dailyMissions.expiresAtMs) {
      const nextCycle = (this.dailyMissions?.cycleNumber ?? 0) + 1;
      this.dailyMissions = createDailyMissionsState(nextCycle, now);
      if (this.phase === 'playing') {
        this.showToast(`New 24h Daily Contracts Live! (Cycle #${nextCycle})`);
      }
      return true;
    }
    return false;
  }

  private grantSquadOrPendingLoyaltyXp(xp: number): number {
    if (xp <= 0) return 0;
    const allies = this.getSquadLoyaltyAllies();
    if (allies.length > 0) {
      for (const ally of allies) {
        this.grantAllyLoyaltyXp(ally, xp);
      }
      return allies.length;
    }
    this.pendingLoyaltyXp = Math.min(1200, this.pendingLoyaltyXp + xp);
    return 0;
  }

  public dismissMissionCompleteCard() {
    this.missionCompleteCard = null;
    this.missionCompleteTimer = 0;
    this.emitHud();
  }

  private advanceDailyMission(category: DailyMissionCategory, amount = 1) {
    this.ensureDailyMissionsFresh();
    let changed = false;
    let completedMission: DailyMissionsState['missions'][number] | null = null;
    let totalCashGranted = 0;
    let totalLoyaltyGranted = 0;
    let loyaltyRecipients = 0;

    for (const m of this.dailyMissions.missions) {
      if (m.category !== category || m.completed) continue;
      m.progress = Math.min(m.goal, m.progress + amount);
      changed = true;
      if (m.progress >= m.goal) {
        m.completed = true;
        this.cash += m.rewardCash;
        totalCashGranted += m.rewardCash;
        const loyaltyXp = m.rewardLoyaltyXp ?? 75;
        totalLoyaltyGranted += loyaltyXp;
        loyaltyRecipients = this.grantSquadOrPendingLoyaltyXp(loyaltyXp);
        completedMission = m;
        gameAudio.playCash();
        this.showToast(
          `DAILY CONTRACT COMPLETE: ${m.title} (+₹${m.rewardCash.toLocaleString()} · +${loyaltyXp} Loyalty XP)`,
        );
      }
    }

    let sweepTriggered = false;
    let sweepCashGranted = 0;
    let sweepLoyaltyXpGranted = 0;

    if (
      changed &&
      !this.dailyMissions.sweepBonusAwarded &&
      this.dailyMissions.missions.every((m) => m.completed)
    ) {
      this.dailyMissions.sweepBonusAwarded = true;
      sweepTriggered = true;
      sweepCashGranted = this.dailyMissions.sweepBonusCash;
      sweepLoyaltyXpGranted =
        this.dailyMissions.sweepBonusLoyaltyXp ?? DAILY_SWEEP_BONUS_LOYALTY_XP;
      this.cash += sweepCashGranted;
      const sweepRecipients = this.grantSquadOrPendingLoyaltyXp(sweepLoyaltyXpGranted);
      loyaltyRecipients = Math.max(loyaltyRecipients, sweepRecipients);
      gameAudio.playCash();
      this.showToast(
        `ALL 3 DAILY CONTRACTS DONE! 24h Sweep Bonus +₹${sweepCashGranted.toLocaleString()} · +${sweepLoyaltyXpGranted} Loyalty XP`,
      );
    }

    if (completedMission) {
      const doneCount = this.dailyMissions.missions.filter((x) => x.completed).length;
      this.missionCompleteCard = {
        missionId: completedMission.id,
        title: completedMission.title,
        category: completedMission.category,
        cashGranted: totalCashGranted,
        loyaltyXpGranted: totalLoyaltyGranted,
        loyaltyRecipients,
        sweepTriggered,
        sweepCashGranted,
        sweepLoyaltyXpGranted,
        completedCount: doneCount,
        totalCount: this.dailyMissions.missions.length,
        cycleNumber: this.dailyMissions.cycleNumber,
      };
      this.missionCompleteTimer = 10.0;
    }

    if (changed) {
      this.saveGame();
      this.emitHud();
    }
  }

  private saveGame() {
    try {
      if (!this.activeGameId) return;
      this.syncActiveProtagonistSlot();
      const idx = this.savedProfiles.findIndex((p) => p.gameId === this.activeGameId);
      if (idx >= 0) {
        this.savedProfiles[idx].lastPlayedAtMs = Date.now();
        localStorage.setItem(GAME_ID_PROFILES_KEY, JSON.stringify(this.savedProfiles));
      }
      localStorage.setItem(
        getSaveKeyForId(this.activeGameId),
        JSON.stringify({
          gameId: this.activeGameId,
          playerName: this.activePlayerName,
          characterId: this.characterId,
          protagonistStates: this.protagonistStates,
          cash: this.cash,
          ownedWeapons: this.ownedWeapons,
          weaponUpgrades: this.weaponUpgrades,
          ownedBusinesses: this.ownedBusinesses,
          ownedOutfits: this.ownedOutfits,
          completedHeists: this.completedHeists,
          hasDrivingLicense: this.hasDrivingLicense,
          staminaLevel: this.staminaLevel,
          relationshipRugved: this.relationshipRugved,
          relationshipVinod: this.relationshipVinod,
          equippedOutfitRugved: this.equippedOutfitRugved,
          equippedOutfitVinod: this.equippedOutfitVinod,
          hairStyle: this.hairStyle,
          hairColor: this.hairColor,
          beardStyle: this.beardStyle,
          pendingLoyaltyXp: this.pendingLoyaltyXp,
          dailyMissions: this.dailyMissions,
          placedBuildings: this.placedBuildings.map((b) => ({
            id: b.id,
            defId: b.defId,
            x: b.x,
            z: b.z,
            yaw: b.yaw,
            hp: Math.round(b.hp),
            buildProgress: Number(b.buildProgress.toFixed(3)),
            completed: b.completed,
          })),
        }),
      );
    } catch {
      // ignore storage quota
    }
  }

  private initRenderer() {
    // Software WebGL detection per Three.js skill
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.appendChild(this.renderer.domElement);
  }

  private initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x6ab4ee);
    this.scene.fog = new THREE.FogExp2(0x6ab4ee, 0.0014);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.2, 950);

    // Mandatory Studio Environment Reflection via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.textures = createProceduralTextures(this.renderer);

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xa5d8ff, 0x6b5b45, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.sunLight.position.set(60, 90, 45);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowSize = this.isSoftwareGl ? 1024 : 2048;
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    const d = 54;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    this.rimLight.position.set(-60, 40, -50);
    this.scene.add(this.rimLight);
  }

  private initWorld() {
    // 1. Continuous Terrain Mesh (extended beyond playable bounds into horizon fog)
    const size = WORLD_RADIUS * 2.2;
    const segs = 144;
    const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = groundHeightAt(vx, vz);
      posAttr.setY(i, vy);

      if (vy < -0.6) {
        c.setHex(0x164e63); // deep seabed
      } else if (vy < 0.12 && (vx > 76 || (vx >= -25 && vz > 86) || vz > 192 || Math.hypot(vx - 165, vz - 165) < 54)) {
        c.setHex(0xe3c38d); // sandy coast
      } else if (vy > 3.5) {
        c.setHex(0x526347); // rocky hills
      } else if (vx > -135 && vx < -68 && vz > -30 && vz < 70) {
        c.setHex(0x637a43); // Konkan village countryside
      } else {
        c.setHex(0x4b6b43); // urban parks/ground
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    sceneAdd(this.scene, terrain);

    // 2. Arabian Sea Water Plane
    const waterGeo = new THREE.PlaneGeometry(size * 1.4, size * 1.4, 32, 32);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.14,
      metalness: 0.55,
      normalMap: this.textures.waterNormal,
      transparent: true,
      opacity: 0.84,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.y = WATER_LEVEL;
    this.scene.add(this.waterMesh);

    // 3. Urban Asphalt Road Grid (offset Y >= 0.03 with polygonOffset to avoid Z-fighting)
    const addRoad = (x: number, z: number, len: number, width: number, horizontal: boolean) => {
      const roadTex = this.textures.asphalt.clone();
      roadTex.needsUpdate = true;
      roadTex.repeat.set(1, Math.max(1, Math.round(len / 14)));
      const mat = new THREE.MeshStandardMaterial({
        map: roadTex,
        roughness: 0.78,
        metalness: 0.06,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, len), mat);
      mesh.rotation.x = -Math.PI / 2;
      if (horizontal) mesh.rotation.z = Math.PI / 2;
      mesh.position.set(x, 0.035, z);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    // Main Downtown N-S avenues
    addRoad(0, -10, 165, 11, false);
    addRoad(-28, -5, 145, 9, false);
    addRoad(32, -5, 145, 9, false);
    addRoad(60, -2, 130, 8.5, false); // Beach boulevard

    // Main Downtown E-W streets
    addRoad(0, 0, 145, 11, true);
    addRoad(0, -34, 145, 9, true);
    addRoad(0, 32, 145, 9, true);
    addRoad(-15, -72, 175, 9, true); // Airport / Military link road

    // BIG CITY EXPANDED EXPRESSWAYS & OUTER RING CORRIDORS
    addRoad(-64, -174, 212, 12, false);   // North Express Flyover (Downtown -> Cyber City)
    addRoad(0, -230, 118, 11, false);     // Cyber Central Avenue
    addRoad(52, -230, 118, 9.5, false);   // Cyber East Avenue
    addRoad(-182, -42, 480, 11, false);   // Marine West Boulevard (Cyber City -> Film City -> Harbor)
    addRoad(-252, -42, 480, 11, false);   // Film City Outer Ring Highway
    addRoad(-73, 132, 128, 10.5, false);  // South Harbor Express Connector

    addRoad(-92, -180, 336, 11, true);    // North Cyber City Expressway
    addRoad(-92, -255, 336, 10, true);    // BKC Cyber Skyline Ring
    addRoad(-162, -135, 196, 9.5, true);  // West End - Airport Bypass
    addRoad(-218, -18, 78, 9.5, true);    // West End Mid Cross-Street
    addRoad(-218, 36, 78, 9.5, true);     // Film City Plaza Road
    addRoad(-162, 128, 196, 10, true);    // Lower Parel Tech Corridor
    addRoad(-162, 185, 196, 11, true);    // Worli Harbor Waterfront Drive

    // 4. Landmarks & Trees
    const {
      colliders,
      trainGroup,
      radarDish,
      barberPole,
      ferrisWheel,
      ambientAirliner,
      trafficSignals,
      theaterRig,
      celestialRig,
    } = buildWorldLandmarks(this.scene, this.textures, groundHeightAt);
    this.colliders = colliders;
    this.trainGroup = trainGroup;
    this.radarDish = radarDish;
    this.barberPole = barberPole;
    this.ferrisWheel = ferrisWheel;
    this.ambientAirliner = ambientAirliner;
    this.trafficSignals = trafficSignals;
    this.theaterRig = theaterRig;
    this.celestialRig = celestialRig;

    buildInstancedTrees(this.scene, groundHeightAt);
    buildCityPlants(this.scene, groundHeightAt);

    // 5. World Interaction Beacons (Heists, Shops, Safehouses, Gym, Driving School)
    WORLD_LOCATIONS.forEach((loc) => {
      const ringGeo = new THREE.TorusGeometry(1.7, 0.12, 8, 28);
      ringGeo.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshStandardMaterial({
        color: loc.color,
        emissive: loc.color,
        emissiveIntensity: 1.3,
        roughness: 0.2,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      const gy = groundHeightAt(loc.x, loc.z);
      ring.position.set(loc.x, (gy < WATER_LEVEL ? WATER_LEVEL - 4 : gy) + 0.15, loc.z);
      this.scene.add(ring);
      this.beacons.push({ mesh: ring, kind: loc.kind, x: loc.x, z: loc.z });
    });

    // Driving test active checkpoint ring
    this.checkpointRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.24, 10, 32),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xfacc15,
        emissiveIntensity: 1.5,
      }),
    );
    this.checkpointRing.rotation.x = Math.PI / 2;
    this.checkpointRing.visible = false;
    this.scene.add(this.checkpointRing);

    // Street Race active checkpoint pillar + neon ring
    const raceCpGroup = new THREE.Mesh(
      new THREE.TorusGeometry(3.8, 0.28, 12, 36),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 2.0,
      }),
    );
    raceCpGroup.rotation.x = Math.PI / 2;
    const raceBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 3.6, 18, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    raceBeam.rotation.x = Math.PI / 2;
    raceBeam.position.z = -9;
    raceCpGroup.add(raceBeam);
    raceCpGroup.visible = false;
    this.scene.add(raceCpGroup);
    this.raceCpMesh = raceCpGroup;

    // Taxi Fare Pickup/Dropoff Beacon + Hailing Passenger
    this.taxiBeacon = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.22, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.8,
      }),
    );
    this.taxiBeacon.rotation.x = Math.PI / 2;
    this.taxiBeacon.visible = false;
    this.scene.add(this.taxiBeacon);

    this.taxiPassengerMesh = buildCharacterModel(
      {
        jacketColor: 0x0ea5e9,
        pantsColor: 0x1e293b,
        skinColor: 0xc4885a,
        hairStyle: 'undercut',
      },
      this.textures.contactShadow,
    );
    this.taxiPassengerMesh.visible = false;
    this.scene.add(this.taxiPassengerMesh);

    // 6. Smooth Monsoon Rain, Ground Spray & Coastal Fog Wisp Particle Systems
    const rainPos = new Float32Array(this.rainMaxCount * 3);
    for (let i = 0; i < this.rainMaxCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 96;
      rainPos[i * 3 + 1] = Math.random() * 42;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 96;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    rainGeo.setDrawRange(0, 0);
    this.rainMat = new THREE.PointsMaterial({
      color: 0xcbe8ff,
      size: 0.28,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(rainGeo, this.rainMat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.scene.add(this.rainPoints);

    // Street-level rain splash / wet mist spray
    const splashCount = 320;
    const splashPos = new Float32Array(splashCount * 3);
    for (let i = 0; i < splashCount; i++) {
      splashPos[i * 3] = (Math.random() - 0.5) * 76;
      splashPos[i * 3 + 1] = 0.15 + Math.random() * 2.1;
      splashPos[i * 3 + 2] = (Math.random() - 0.5) * 76;
    }
    const splashGeo = new THREE.BufferGeometry();
    splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPos, 3));
    this.rainSplashMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.42,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainSplashPoints = new THREE.Points(splashGeo, this.rainSplashMat);
    this.rainSplashPoints.visible = false;
    this.rainSplashPoints.frustumCulled = false;
    this.scene.add(this.rainSplashPoints);

    // Soft radial canvas texture for volumetric fog / mist wisps
    const wispCanvas = document.createElement('canvas');
    wispCanvas.width = 64;
    wispCanvas.height = 64;
    const wispCtx = wispCanvas.getContext('2d');
    if (wispCtx) {
      const grad = wispCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      grad.addColorStop(0.42, 'rgba(235, 244, 255, 0.45)');
      grad.addColorStop(1, 'rgba(235, 244, 255, 0)');
      wispCtx.fillStyle = grad;
      wispCtx.fillRect(0, 0, 64, 64);
    }
    this.fogWispTexture = new THREE.CanvasTexture(wispCanvas);

    const wispCount = 220;
    const wispPos = new Float32Array(wispCount * 3);
    for (let i = 0; i < wispCount; i++) {
      wispPos[i * 3] = (Math.random() - 0.5) * 116;
      wispPos[i * 3 + 1] = 1.2 + Math.random() * 11.5;
      wispPos[i * 3 + 2] = (Math.random() - 0.5) * 116;
    }
    const wispGeo = new THREE.BufferGeometry();
    wispGeo.setAttribute('position', new THREE.BufferAttribute(wispPos, 3));
    this.fogWispMat = new THREE.PointsMaterial({
      map: this.fogWispTexture,
      color: 0xe2e8f0,
      size: 14,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.fogWispPoints = new THREE.Points(wispGeo, this.fogWispMat);
    this.fogWispPoints.visible = false;
    this.fogWispPoints.frustumCulled = false;
    this.scene.add(this.fogWispPoints);

    // 7. Street Lamps (warm amber glow at night)
    for (let z = -60; z <= 60; z += 30) {
      [-6.5, 6.5].forEach((x) => {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.14, 5.2, 6),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }),
        );
        pole.position.set(x, 2.6, z);
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.2 }),
        );
        bulb.position.set(x, 5.3, z);
        this.scene.add(pole, bulb);
      });
    }
  }

  private initEntities() {
    // 1. Active Player Mesh
    this.rebuildPlayerMesh();

    // 2. Parked & Hero Real Cars + Vehicles across India Map (Rich Realistic Fleet!)
    const spawns: { type: VehicleType; x: number; z: number; color: number; yaw?: number }[] = [
      { type: 'supercar', x: 5, z: 12, color: 0xe11d48, yaw: Math.PI },
      { type: 'sedan', x: -5, z: 18, color: 0x2563eb, yaw: 0.2 },
      { type: 'suv', x: 6, z: 26, color: 0x18181b, yaw: -0.6 },
      { type: 'muscle', x: 38, z: -6, color: 0xf97316, yaw: 1.57 },
      { type: 'taxi', x: -6, z: 4, color: 0x111827, yaw: 0 },
      { type: 'autorickshaw', x: -12, z: 22, color: 0x15803d, yaw: 0.9 },
      { type: 'autorickshaw', x: 18, z: 22, color: 0x15803d, yaw: -0.9 },
      { type: 'bike', x: -6, z: 34, color: 0x0ea5e9, yaw: 0.4 },
      { type: 'supercar', x: 58, z: 48, color: 0x10b981, yaw: 0 },
      { type: 'suv', x: 55, z: 54, color: 0xf8fafc, yaw: 0.8 },
      { type: 'muscle', x: 14, z: -10, color: 0xfacc15, yaw: -1.5 },
      { type: 'sedan', x: -24, z: -10, color: 0x64748b, yaw: 0 },
      { type: 'supercar', x: 24, z: 8, color: 0x7c3aed, yaw: 1.57 },
      { type: 'sedan', x: 26, z: 26, color: 0xdc2626, yaw: 0 },
      { type: 'suv', x: -34, z: -8, color: 0x334155, yaw: 0.4 },
      { type: 'taxi', x: -30, z: 68, color: 0x111827, yaw: 1.57 },
      { type: 'muscle', x: 64, z: -14, color: 0x0ea5e9, yaw: Math.PI },
      { type: 'sedan', x: -8, z: -26, color: 0xf1f5f9, yaw: 0 },
      { type: 'bus', x: -24, z: 66, color: 0xdc2626, yaw: Math.PI / 2 },
      { type: 'police', x: -10, z: -40, color: 0x1e3a8a, yaw: 0 },
      { type: 'police', x: 22, z: -28, color: 0x1e3a8a, yaw: -Math.PI / 2 },
      { type: 'helicopter', x: 24, z: -116, color: 0xf59e0b, yaw: 0.4 },
      { type: 'helicopter', x: 64, z: -2, color: 0x0f172a, yaw: -1.2 },
      { type: 'airplane', x: 42, z: -118, color: 0xf8fafc, yaw: -Math.PI / 2 },
      { type: 'horse', x: -90, z: 22, color: 0x7c3a1d, yaw: 1.2 },
      { type: 'horse', x: 82, z: 26, color: 0xf1f5f9, yaw: -1.5 },
      { type: 'submarine', x: 118, z: 72, color: 0xeab308, yaw: 0.7 },
      // Big City Sector Fleet (Cyber City, Film City & Worli Harbor)
      { type: 'supercar', x: -84, z: -214, color: 0x38bdf8, yaw: 0 },
      { type: 'sedan', x: 18, z: -206, color: 0xf8fafc, yaw: Math.PI / 2 },
      { type: 'bike', x: -58, z: -186, color: 0xf43f5e, yaw: 0 },
      { type: 'helicopter', x: -92, z: -232, color: 0x0ea5e9, yaw: 0 },
      { type: 'muscle', x: -194, z: 12, color: 0xa855f7, yaw: 0 },
      { type: 'suv', x: -186, z: -132, color: 0x1e293b, yaw: Math.PI / 2 },
      { type: 'supercar', x: -124, z: 180, color: 0xf97316, yaw: -Math.PI / 2 },
      { type: 'bus', x: -188, z: 70, color: 0x7c3aed, yaw: Math.PI / 2 },
      // Rugved & Vinod Gang Base Courtyard Fleet
      { type: 'supercar', x: 14, z: 54, color: 0x10b981, yaw: -Math.PI / 2 },
      { type: 'suv', x: 15, z: 62, color: 0x111827, yaw: -Math.PI / 2 },
    ];

    spawns.forEach((s, idx) => {
      const y = s.type === 'submarine' ? WATER_LEVEL - 0.8 : groundHeightAt(s.x, s.z);
      const mesh = buildVehicleModel(s.type, s.color, this.textures.contactShadow, this.isSoftwareGl);
      mesh.position.set(s.x, y, s.z);
      mesh.rotation.y = s.yaw ?? 0;
      this.scene.add(mesh);
      this.vehicles.push({
        id: `veh_${idx}`,
        type: s.type,
        mesh,
        x: s.x,
        y,
        z: s.z,
        yaw: s.yaw ?? 0,
        speed: 0,
        vy: 0,
        color: s.color,
        occupied: false,
      });
    });

    // 3. Ambient AI Traffic Cars (Left-Hand Indian Lanes cruising Downtown, Cyber City, West End & Harbor)
    const trafficSpecs: { x: number; z: number; yaw: number; type: VehicleType; color: number }[] = [
      { x: 2.3, z: -24, yaw: 0, type: 'sedan', color: 0x3b82f6 },
      { x: -2.3, z: 24, yaw: Math.PI, type: 'taxi', color: 0x111827 },
      { x: -20, z: -31.8, yaw: Math.PI / 2, type: 'suv', color: 0xf8fafc },
      { x: 22, z: 29.8, yaw: -Math.PI / 2, type: 'autorickshaw', color: 0x15803d },
      { x: 34.0, z: -18, yaw: 0, type: 'muscle', color: 0xe11d48 },
      { x: -30.0, z: 12, yaw: Math.PI, type: 'supercar', color: 0xfbbf24 },
      { x: 62.0, z: -34, yaw: 0, type: 'supercar', color: 0x10b981 },
      { x: 58.0, z: 28, yaw: Math.PI, type: 'suv', color: 0x1e293b },
      { x: -16, z: 2.3, yaw: Math.PI / 2, type: 'taxi', color: 0x111827 },
      { x: 42, z: -2.3, yaw: -Math.PI / 2, type: 'sedan', color: 0xe2e8f0 },
      { x: -12, z: -69.8, yaw: Math.PI / 2, type: 'bus', color: 0xdc2626 },
      { x: 26, z: -74.2, yaw: -Math.PI / 2, type: 'taxi', color: 0x111827 },
      // Expanded Big City AI Traffic
      { x: -61.8, z: -120, yaw: 0, type: 'supercar', color: 0x38bdf8 },
      { x: -66.2, z: -210, yaw: Math.PI, type: 'sedan', color: 0xf1f5f9 },
      { x: -25, z: -177.8, yaw: Math.PI / 2, type: 'taxi', color: 0x111827 },
      { x: -140, z: -182.2, yaw: -Math.PI / 2, type: 'muscle', color: 0xe11d48 },
      { x: -110, z: -252.8, yaw: Math.PI / 2, type: 'suv', color: 0x0f172a },
      { x: -179.8, z: -60, yaw: 0, type: 'autorickshaw', color: 0x15803d },
      { x: -184.2, z: 20, yaw: Math.PI, type: 'bus', color: 0x7c3aed },
      { x: -249.8, z: -110, yaw: 0, type: 'supercar', color: 0xf59e0b },
      { x: -135, z: 125.8, yaw: Math.PI / 2, type: 'sedan', color: 0x2563eb },
      { x: -145, z: 182.8, yaw: -Math.PI / 2, type: 'taxi', color: 0x111827 },
    ];
    trafficSpecs.forEach((tc, i) => {
      const mesh = buildVehicleModel(tc.type, tc.color, this.textures.contactShadow, this.isSoftwareGl);
      mesh.position.set(tc.x, 0, tc.z);
      mesh.rotation.y = tc.yaw;
      this.scene.add(mesh);
      this.vehicles.push({
        id: `traffic_${i}`,
        type: tc.type,
        mesh,
        x: tc.x,
        y: 0,
        z: tc.z,
        yaw: tc.yaw,
        speed: tc.type === 'autorickshaw' ? 6.8 : tc.type === 'bus' ? 7.4 : 9.8,
        vy: 0,
        color: tc.color,
        occupied: false,
        isTraffic: true,
        trafficDir: tc.yaw,
        turnCooldown: 0,
      });
    });

    // 4. Spouses, Friends, Street Contacts & Many Realistic Citizens to Meet!
    // Ananya at Rugved's Penthouse
    const ananya = this.spawnNpc('spouse', -10, 40, {
      jacketColor: 0xec4899,
      pantsColor: 0x312e81,
      skinColor: 0xc99163,
      isFemale: true,
    });
    ananya.name = 'Ananya';
    ananya.roleTitle = "Rugved's Wife · Art Curator";
    ananya.greeting = 'Hey love! Ready for a sunset drive along Juhu Beach or penthouse dinner tonight?';

    // Meera at Vinod's Sea Villa
    const meera = this.spawnNpc('spouse', 60, 56, {
      jacketColor: 0x14b8a6,
      pantsColor: 0x1e293b,
      skinColor: 0xc4885a,
      isFemale: true,
    });
    meera.name = 'Meera';
    meera.roleTitle = "Vinod's Wife · Motorsport Designer";
    meera.greeting = 'Just tuned the suspension on our ride! Let’s hit the Sea Link after dark.';

    // 12 Named Friends, Crew & City Locals to Meet!
    const contacts: {
      x: number;
      z: number;
      name: string;
      roleTitle: string;
      greeting: string;
      jacket: number;
      pants: number;
      hair: HairStyleId;
      beard: BeardStyleId;
      isFemale?: boolean;
      bonusCash?: number;
      bonusHp?: number;
    }[] = [
      {
        x: 3,
        z: 14.5,
        name: 'Kabir "Zero-Day"',
        roleTitle: 'Syndicate Master Hacker',
        greeting: 'Yo boss! Bank & Museum CCTV grids are ready whenever you open your Laptop [L]. Here’s a crypto cut!',
        jacket: 0x0f172a,
        pants: 0x1e293b,
        hair: 'spiky',
        beard: 'goatee',
        bonusCash: 500,
      },
      {
        x: -3.5,
        z: 15.5,
        name: 'Rohan Sharma',
        roleTitle: 'Syndicate Street Captain',
        greeting: 'Streets are buzzing today, bhai! Call me & Vikram on your Phone [P] anytime you need backup.',
        jacket: 0x7c3aed,
        pants: 0x18181b,
        hair: 'undercut',
        beard: 'stubble',
        bonusCash: 300,
      },
      {
        x: -11.5,
        z: 17.5,
        name: 'Vikram Naik',
        roleTitle: 'Ammu-Bazaar Armorer',
        greeting: 'Fresh shipments landed at Ammu-Bazaar! Walk right inside to inspect rifles on the 3D rack.',
        jacket: 0x9a3412,
        pants: 0x1c1917,
        hair: 'buzz',
        beard: 'full_beard',
      },
      {
        x: 11.5,
        z: 15.5,
        name: 'Priya Kapoor',
        roleTitle: 'Luxury Fashion Stylist',
        greeting: 'Looking sharp! Step inside the Tailor Boutique to try Royal Bandhgala Gold & designer suits.',
        jacket: 0xdb2777,
        pants: 0x1e1b4b,
        hair: 'long_waves',
        beard: 'clean',
        isFemale: true,
        bonusCash: 250,
      },
      {
        x: -11.5,
        z: 2.5,
        name: 'Master Salim',
        roleTitle: 'Bombay 3D Barber',
        greeting: 'Come in for a fresh Mumbai Undercut, Pompadour, or Royal Beard trim right in front of the mirror!',
        jacket: 0xf8fafc,
        pants: 0x1e293b,
        hair: 'pompadour',
        beard: 'goatee',
      },
      {
        x: 38.5,
        z: -10.5,
        name: 'Aarav Patel',
        roleTitle: 'Exotic Car Tuner',
        greeting: 'Got V12 Supercars, Thar 4x4s, and Kaali-Peelis parked all over town. Bring any ride to Desi Garage!',
        jacket: 0x2563eb,
        pants: 0x172554,
        hair: 'undercut',
        beard: 'stubble',
        bonusCash: 400,
      },
      {
        x: -10,
        z: 25,
        name: 'Chacha Hari',
        roleTitle: 'Bazaar Masala Chaiwala',
        greeting: 'Garama-garam cutting chai for Mumbai’s finest! Drink up — feel the energy back in your step.',
        jacket: 0xf59e0b,
        pants: 0x451a03,
        hair: 'buzz',
        beard: 'full_beard',
        bonusHp: 25,
      },
      {
        x: 72,
        z: 21,
        name: 'Maya Verma',
        roleTitle: 'Juhu Beach Club DJ',
        greeting: 'Vibe is unmatched tonight! Turn up the radio music and cruise the coastal promenade.',
        jacket: 0x06b6d4,
        pants: 0x0f172a,
        hair: 'long_waves',
        beard: 'clean',
        isFemale: true,
        bonusCash: 350,
      },
      {
        x: 68,
        z: -22,
        name: 'Coach Arjun',
        roleTitle: 'Cricket & Fitness Coach',
        greeting: 'Hit a sixer at Juhu Ground or pump iron at the Fitness Club to boost max health & win prize cash!',
        jacket: 0x16a34a,
        pants: 0x14532d,
        hair: 'spiky',
        beard: 'stubble',
        bonusHp: 20,
      },
      {
        x: -83,
        z: -3,
        name: 'Sarpanch Kaka',
        roleTitle: 'Konkan Village Elder',
        greeting: 'Namaste beta! Our Konkan stables have fast Marwari horses ready to ride across the hills.',
        jacket: 0xfef3c7,
        pants: 0x78350f,
        hair: 'buzz',
        beard: 'full_beard',
        bonusHp: 25,
      },
      {
        x: -31,
        z: 73,
        name: 'Station Master Rao',
        roleTitle: 'Central Railway Chief',
        greeting: 'Mumbai Express runs right on schedule! Keep an eye on traffic around Central Junction.',
        jacket: 0x1e3a8a,
        pants: 0x0f172a,
        hair: 'pompadour',
        beard: 'clean',
      },
      {
        x: 16,
        z: -124,
        name: 'Capt. Siddharth',
        roleTitle: 'Bharat Airport Chief Pilot',
        greeting: 'Garuda Chopper is fueled on the pad whenever you want to fly over to Mafia Island!',
        jacket: 0x0f172a,
        pants: 0x1e293b,
        hair: 'undercut',
        beard: 'clean',
        bonusCash: 450,
      },
    ];

    contacts.forEach((c) => {
      const npc = this.spawnNpc('contact', c.x, c.z, {
        jacketColor: c.jacket,
        pantsColor: c.pants,
        skinColor: 0xc4885a,
        hairStyle: c.hair,
        beardStyle: c.beard,
        isFemale: c.isFemale,
      });
      npc.name = c.name;
      npc.roleTitle = c.roleTitle;
      npc.greeting = c.greeting;
      npc.bonusCash = c.bonusCash;
      npc.bonusHp = c.bonusHp;
    });

    // Spawn initial district-aware pedestrian archetypes around starting Downtown & nearby sectors
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2;
      const rad = 12 + (i % 5) * 9;
      const sx = THREE.MathUtils.clamp(this.px + Math.cos(ang) * rad, -130, 82);
      const sz = THREE.MathUtils.clamp(this.pz + Math.sin(ang) * rad, -120, 82);
      this.spawnDistrictPedestrianAt(sx, sz);
    }

    // Rival Gang Factions across Indian Open-World Turfs
    for (const turf of RIVAL_TURFS) {
      for (let i = 0; i < turf.count; i++) {
        const ang = (i / Math.max(1, turf.count)) * Math.PI * 2 + 0.3;
        const rad = 4 + (i % 2) * 5;
        const mx = turf.x + Math.cos(ang) * rad;
        const mz = turf.z + Math.sin(ang) * rad;
        const rival = this.spawnNpc('mafia', mx, mz, {
          jacketColor: turf.jacketColor,
          pantsColor: turf.pantsColor,
          accentColor: turf.accentColor,
          skinColor: i % 2 === 0 ? 0xb87b4b : 0xc4885a,
          hasSunglasses: true,
        });
        rival.factionName = turf.factionName;
        rival.hostileOnSight = turf.hostileOnSight;
        rival.aiState = 'guard_turf';
        rival.patrolCenterX = turf.x;
        rival.patrolCenterZ = turf.z;
        rival.name = `${turf.factionName} Enforcer`;
        rival.roleTitle = turf.factionName;
      }
    }

    // Patrolling Mumbai Police Units across Indian Districts & Landmarks
    const policePosts: [number, number][] = [
      [-14, -40],
      [-23, -46],
      [10, -28],
      [-34, 68],  // Central Railway Junction beat
      [18, -124], // Bharat Intl. Airport beat
      [-12, -196], // BKC Cyber City beat
      [68, 12],   // Juhu Promenade beat
    ];
    for (const [px, pz] of policePosts) {
      const cop = this.spawnNpc('police', px, pz, {
        jacketColor: 0x1d4ed8,
        pantsColor: 0x172554,
        skinColor: 0xc4885a,
        isPolice: true,
      });
      cop.aiState = 'patrol';
      cop.patrolCenterX = px;
      cop.patrolCenterZ = pz;
    }

    // Rugved & Vinod Gang Base Courtyard Guards
    const baseGuardSpecs: [number, number, string][] = [
      [10, 55, 'Syndicate Guard'],
      [10, 61, 'Base Enforcer'],
    ];
    for (const [gx, gz, gTitle] of baseGuardSpecs) {
      const guard = this.spawnNpc('ally', gx, gz, {
        jacketColor: 0x064e3b,
        pantsColor: 0x090d14,
        skinColor: 0xc4885a,
        hairStyle: 'undercut',
        beardStyle: 'stubble',
        hasSunglasses: true,
      });
      guard.name = gTitle;
      guard.roleTitle = 'Rugved & Vinod Gang Base Guard';
      guard.greeting = 'Syndicate Base is secure, Boss! Grab the V12 Supercar or armor inside the compound.';
      guard.isBaseGuard = true;
      guard.hp = 150;
      guard.maxHp = 150;
    }

    // Street Racing Marked NPC Hosts across City Districts
    for (const race of STREET_RACES) {
      const [hx, hz] = race.hostPos;
      const host = this.spawnNpc('contact', hx, hz, {
        jacketColor: 0x0ea5e9,
        pantsColor: 0x0f172a,
        skinColor: 0xc4885a,
        hairStyle: 'spiky',
        beardStyle: 'stubble',
        hasSunglasses: true,
      });
      host.name = race.hostName;
      host.roleTitle = `${race.hostTitle} · ${race.title}`;
      host.greeting = `Ready to burn rubber? Tap Interact / F to launch ${race.title} (₹${race.rewards[0].toLocaleString()} 1st Prize)!`;
      host.raceId = race.id;

      // Floating glowing cyan/gold checkered halo above Race Host + ground start ring
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.08, 8, 24),
        new THREE.MeshStandardMaterial({
          color: race.accentColor,
          emissive: race.accentColor,
          emissiveIntensity: 1.9,
        }),
      );
      halo.position.set(hx, groundHeightAt(hx, hz) + 2.55, hz);
      this.scene.add(halo);
      this.raceHostHalos.push(halo);

      const startPad = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.14, 8, 28),
        new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x22d3ee,
          emissiveIntensity: 1.5,
        }),
      );
      startPad.rotation.x = Math.PI / 2;
      startPad.position.set(hx, groundHeightAt(hx, hz) + 0.14, hz);
      this.scene.add(startPad);
    }

    this.restoreSavedBuildings();
    this.syncPartnerNpcInWorld();
  }

  private spawnNpc(
    role: NpcEntity['role'],
    x: number,
    z: number,
    cfg: Parameters<typeof buildCharacterModel>[0],
  ): NpcEntity {
    const mesh = buildCharacterModel(cfg, this.textures.contactShadow);
    const y = groundHeightAt(x, z);
    mesh.position.set(x, y, z);
    if (role === 'police' || role === 'mafia' || role === 'ally') {
      setCharacterWeaponVisual(mesh, 'rifle');
    }
    this.scene.add(mesh);
    const npc: NpcEntity = {
      id: `npc_${Math.random().toString(36).slice(2, 8)}`,
      role,
      mesh,
      x,
      y,
      z,
      yaw: Math.random() * Math.PI * 2,
      hp: role === 'mafia' || role === 'police' ? 95 : role === 'partner' ? 220 : role === 'ally' ? 120 : 50,
      maxHp: role === 'mafia' || role === 'police' ? 95 : role === 'partner' ? 220 : role === 'ally' ? 120 : 50,
      speed: role === 'police' || role === 'mafia' ? 5.2 : 2.3,
      wanderTimer: Math.random() * 3,
      fireCooldown: 0.7 + Math.random() * 0.6,
      hitFlashTimer: 0,
      homeX: x,
      homeZ: z,
      patrolCenterX: x,
      patrolCenterZ: z,
      aiState: role === 'police' ? 'patrol' : role === 'mafia' ? 'guard_turf' : undefined,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      burstShotsLeft: 3,
      aiReloadTimer: 0,
      aiTimer: 0,
      warnTimer: 0,
    };
    this.npcs.push(npc);
    return npc;
  }

  private disposeObject3D(root: THREE.Object3D) {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        const geo = m.geometry;
        if (
          geo &&
          geo !== this.playerBulletGeo &&
          geo !== this.driveByBulletGeo &&
          geo !== this.npcBulletGeo &&
          geo !== this.sparkGeo &&
          geo !== _expCoreGeo &&
          geo !== _expOuterGeo &&
          geo !== _expRingGeo
        ) {
          geo.dispose();
        }
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  }

  private rebuildPlayerMesh() {
    if (this.playerMesh) {
      this.scene.remove(this.playerMesh);
      this.disposeObject3D(this.playerMesh);
    }
    const prof = CHARACTERS[this.characterId];
    const outfitId =
      this.characterId === 'rugved' ? this.equippedOutfitRugved : this.equippedOutfitVinod;
    const outfit = OUTFITS.find((o) => o.id === outfitId);

    this.playerMesh = buildCharacterModel(
      {
        jacketColor: outfit ? outfit.jacketColor : prof.defaultColor,
        pantsColor: outfit ? outfit.pantsColor : prof.pantsColor,
        skinColor: prof.skinColor,
        accentColor: prof.accentColor,
        hairStyle: this.hairStyle,
        hairColor: this.hairColor,
        beardStyle: this.beardStyle,
        hasSunglasses: true,
      },
      this.textures.contactShadow,
    );
    setCharacterWeaponVisual(this.playerMesh, this.weaponId);
    this.playerMesh.position.set(this.px, this.py, this.pz);
    this.playerMesh.rotation.y = this.pyaw;
    this.playerMesh.visible = !this.activeVehicle;
    this.scene.add(this.playerMesh);
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    dom.addEventListener('touchstart', this.onTouchStart, { passive: true });
    dom.addEventListener('touchmove', this.onTouchMove, { passive: false });
    dom.addEventListener('touchend', this.onTouchEnd);
    dom.addEventListener('touchcancel', this.onTouchEnd);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onBlur = () => {
    this.heldKeys.clear();
    this.isDraggingCam = false;
    this.activeTouchId = null;
    this.mouseSwipeTracking = false;
    this.virtualFiring = false;
    this.joystickX = 0;
    this.joystickY = 0;
    this.virtualDriveThrottle = 0;
    this.virtualDriveSteer = 0;
    this.virtualDriveLift = 0;
    this.virtualHandbrake = false;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.phase !== 'playing' || this.paused) return;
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
    const code = e.code;

    // Edge-triggered actions (prevent repeat fire while held)
    if (!this.heldKeys.has(code)) {
      if (code === 'KeyF' || code === 'KeyE') {
        this.handleInteractOrVehicle();
      } else if (code === 'KeyR') {
        this.recruitNearestPedestrian();
      } else if (code === 'KeyZ') {
        this.reloadWeapon();
      } else if (code === 'KeyV') {
        this.cycleCameraMode();
      } else if (code === 'KeyX') {
        this.toggleAim();
      } else if (code === 'KeyG') {
        this.honkHorn();
      } else if (code === 'Digit1') {
        this.equipWeapon('fists');
      } else if (code === 'Digit2') {
        this.equipWeapon('pistol');
      } else if (code === 'Digit3') {
        this.equipWeapon('rifle');
      } else if (code === 'Digit4') {
        this.equipWeapon('sniper');
      } else if (code === 'Space' && !this.activeVehicle && !this.ridingTrain && this.onGround) {
        this.triggerJump();
      }
    }

    this.heldKeys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.paused) return;
    gameAudio.unlock();
    if (e.button === 0) {
      // Left click: fire weapon if on foot, or drag camera if holding right/middle
      if (!this.activeVehicle && !this.ridingTrain) {
        this.tryFireWeapon();
      } else {
        this.isDraggingCam = true;
      }
    } else if (e.button === 2) {
      this.isDraggingCam = true;
      this.mouseSwipeTracking = true;
      this.mouseSwipeStartX = e.clientX;
      this.mouseSwipeStartY = e.clientY;
      this.mouseSwipeStartTime = performance.now();
      this.mouseSwipeCamYaw = this.camYaw;
      this.mouseSwipeCamPitch = this.camPitch;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.isDraggingCam || this.phase !== 'playing' || this.paused) return;
    const dx = this.rotatedStage ? e.movementY : e.movementX;
    const dy = this.rotatedStage ? -e.movementX : e.movementY;
    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, -0.25, 0.95);
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 2 && this.mouseSwipeTracking) {
      this.mouseSwipeTracking = false;
      const rawDx = e.clientX - this.mouseSwipeStartX;
      const rawDy = e.clientY - this.mouseSwipeStartY;
      const dx = this.rotatedStage ? rawDy : rawDx;
      const dy = this.rotatedStage ? -rawDx : rawDy;
      const elapsed = performance.now() - this.mouseSwipeStartTime;
      if (this.phase === 'playing' && !this.paused && elapsed <= 320) {
        const triggered = this.tryTriggerSwipe(dx, dy, 72);
        if (triggered) {
          this.camYaw = this.mouseSwipeCamYaw;
          this.camPitch = this.mouseSwipeCamPitch;
        }
      }
    }
    this.isDraggingCam = false;
  };

  private onTouchStart = (e: TouchEvent) => {
    if (this.phase !== 'playing' || this.paused) return;
    gameAudio.unlock();
    if (this.activeTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      this.activeTouchId = t.identifier;
      this.lastTouchX = t.clientX;
      this.lastTouchY = t.clientY;
      this.touchStartX = t.clientX;
      this.touchStartY = t.clientY;
      this.touchStartTime = performance.now();
      this.touchStartCamYaw = this.camYaw;
      this.touchStartCamPitch = this.camPitch;
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    if (this.activeTouchId === null || this.phase !== 'playing' || this.paused) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.activeTouchId) {
        e.preventDefault();
        const rawDx = t.clientX - this.lastTouchX;
        const rawDy = t.clientY - this.lastTouchY;
        const dx = this.rotatedStage ? rawDy : rawDx;
        const dy = this.rotatedStage ? -rawDx : rawDy;
        this.lastTouchX = t.clientX;
        this.lastTouchY = t.clientY;
        this.camYaw -= dx * 0.0065;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, -0.22, 0.95);
        break;
      }
    }
  };

  private onTouchEnd = (e: TouchEvent) => {
    if (this.activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.activeTouchId) {
        const rawDx = t.clientX - this.touchStartX;
        const rawDy = t.clientY - this.touchStartY;
        const dx = this.rotatedStage ? rawDy : rawDx;
        const dy = this.rotatedStage ? -rawDx : rawDy;
        const elapsed = performance.now() - this.touchStartTime;
        this.activeTouchId = null;

        if (this.phase === 'playing' && !this.paused && elapsed <= 340) {
          const triggered = this.tryTriggerSwipe(dx, dy, 54);
          if (triggered) {
            this.camYaw = this.touchStartCamYaw;
            this.camPitch = this.touchStartCamPitch;
          }
        }
        break;
      }
    }
  };

  private onWheel = (e: WheelEvent) => {
    this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.006, 4.5, 22);
  };

  // ==================== PUBLIC CONTROLS FOR REACT UI ====================

  public setRotatedStage(rotated: boolean) {
    if (this.rotatedStage === rotated) return;
    this.rotatedStage = rotated;
    this.syncViewport();
  }

  public syncViewport() {
    this.onResize();
  }

  public cancelPointerInteractions() {
    this.isDraggingCam = false;
    this.activeTouchId = null;
    this.mouseSwipeTracking = false;
    this.virtualFiring = false;
  }

  public startGame() {
    if (!this.activeGameId) {
      this.showToast('Create your Game ID first before entering Bharat Vice!');
      this.emitHud();
      return;
    }
    gameAudio.unlock();
    gameAudio.playClick();
    this.showroomMode = 'none';
    this.phase = 'playing';
    this.paused = false;
    gameAudio.playPlaylistIfEnabled();
    const track = gameAudio.getCurrentTrack();
    const idx = gameAudio.getTrackIndex();
    const total = gameAudio.getPlaylist().length;
    if (gameAudio.isMusicEnabled() && !gameAudio.isMuted()) {
      this.showToast(`Now Playing (${idx + 1}/${total}): ${track.title} — ${track.artist}`);
    } else {
      this.showToast(
        `Welcome ${this.activePlayerName ?? 'Player'} (${this.activeGameId})! Right-click or long-press anytime for the Quick Action Wheel.`,
      );
    }
    this.emitHud();
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (p) this.heldKeys.clear();
  }

  public toggleMute(): boolean {
    const next = !gameAudio.isMuted();
    gameAudio.setMuted(next);
    this.emitHud();
    return next;
  }

  public toggleMusic(): boolean {
    const enabled = gameAudio.toggleMusic();
    gameAudio.unlock();
    gameAudio.playClick();
    const track = gameAudio.getCurrentTrack();
    const idx = gameAudio.getTrackIndex();
    const total = gameAudio.getPlaylist().length;
    this.showToast(
      enabled
        ? `Radio ON (${idx + 1}/${total}): ${track.title}`
        : 'Radio Music OFF',
    );
    this.emitHud();
    return enabled;
  }

  public nextMusicTrack() {
    gameAudio.unlock();
    gameAudio.playClick();
    const track = gameAudio.nextTrack(false);
    const idx = gameAudio.getTrackIndex();
    const total = gameAudio.getPlaylist().length;
    if (this.phase === 'playing' && !this.paused) {
      gameAudio.playPlaylistIfEnabled();
    }
    this.showToast(`Now Playing (${idx + 1}/${total}): ${track.title} — ${track.artist}`);
    this.emitHud();
  }

  public prevMusicTrack() {
    gameAudio.unlock();
    gameAudio.playClick();
    const track = gameAudio.prevTrack(false);
    const idx = gameAudio.getTrackIndex();
    const total = gameAudio.getPlaylist().length;
    if (this.phase === 'playing' && !this.paused) {
      gameAudio.playPlaylistIfEnabled();
    }
    this.showToast(`Now Playing (${idx + 1}/${total}): ${track.title} — ${track.artist}`);
    this.emitHud();
  }

  public selectMusicTrack(index: number) {
    gameAudio.unlock();
    gameAudio.playClick();
    const track = gameAudio.selectTrack(index, false);
    const idx = gameAudio.getTrackIndex();
    const total = gameAudio.getPlaylist().length;
    if (this.phase === 'playing' && !this.paused) {
      gameAudio.playPlaylistIfEnabled();
    }
    this.showToast(`Now Playing (${idx + 1}/${total}): ${track.title} — ${track.artist}`);
    this.emitHud();
  }

  public async addCustomSongs(files: FileList | File[]) {
    gameAudio.unlock();
    const added = await gameAudio.addCustomSongs(files);
    if (added.length > 0) {
      if (this.phase === 'playing' && !this.paused) {
        gameAudio.playPlaylistIfEnabled();
      }
      this.showToast(
        added.length === 1
          ? `Added & Playing: ${added[0].title}`
          : `Added ${added.length} songs to in-game playlist!`,
      );
      this.emitHud();
    }
  }

  public async removeCustomSong(id: string) {
    await gameAudio.removeCustomSong(id);
    this.showToast('Removed custom song from playlist');
    this.emitHud();
  }

  public selectRadioStation(stationId: string) {
    gameAudio.unlock();
    const station = gameAudio.selectRadioStation(stationId, false);
    if (this.phase === 'playing' && !this.paused) {
      gameAudio.playPlaylistIfEnabled();
    }
    const seg = gameAudio.getActiveTalkSegment();
    this.showToast(
      seg
        ? `Tuned to ${station.freq} ${station.name} — ${station.host}: "${seg.title}"`
        : `Tuned to ${station.freq} ${station.name} (${station.tagline})`,
    );
    this.emitHud();
  }

  public nextRadioStation() {
    const station = gameAudio.nextRadioStation(false);
    if (this.phase === 'playing' && !this.paused) {
      gameAudio.playPlaylistIfEnabled();
    }
    this.showToast(`Tuned to ${station.freq} ${station.name} (${station.host})`);
    this.emitHud();
  }

  public prevRadioStation() {
    const station = gameAudio.prevRadioStation(false);
    if (this.phase === 'playing' && !this.paused) {
      gameAudio.playPlaylistIfEnabled();
    }
    this.showToast(`Tuned to ${station.freq} ${station.name} (${station.host})`);
    this.emitHud();
  }

  public playRadioTalkSegment() {
    gameAudio.unlock();
    const station = gameAudio.getCurrentStation();
    const seg = gameAudio.playTalkSegment(false);
    if (this.phase === 'playing' && !this.paused) {
      gameAudio.playPlaylistIfEnabled();
    }
    this.showToast(`${station.freq} ${station.host}: "${seg.title}"`);
    this.emitHud();
  }

  private syncActiveProtagonistSlot() {
    this.protagonistStates[this.characterId] = {
      x: this.px,
      y: this.py,
      z: this.pz,
      yaw: this.pyaw,
      health: this.health,
      armor: this.armor,
      weaponId: this.weaponId,
      timeSinceDamageSec: this.timeSinceDamageSec,
    };
  }

  private syncPartnerNpcInWorld() {
    const partnerId: CharacterId = this.characterId === 'rugved' ? 'vinod' : 'rugved';
    // Remove any stale partner NPC meshes
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      if (this.npcs[i].role === 'partner') {
        this.scene.remove(this.npcs[i].mesh);
        this.disposeObject3D(this.npcs[i].mesh);
        this.npcs.splice(i, 1);
      }
    }

    const slot = this.protagonistStates[partnerId];
    const prof = CHARACTERS[partnerId];
    const outfitId =
      partnerId === 'rugved' ? this.equippedOutfitRugved : this.equippedOutfitVinod;
    const outfit = OUTFITS.find((o) => o.id === outfitId);

    const partnerNpc = this.spawnNpc('partner', slot.x, slot.z, {
      jacketColor: outfit ? outfit.jacketColor : prof.defaultColor,
      pantsColor: outfit ? outfit.pantsColor : prof.pantsColor,
      skinColor: prof.skinColor,
      accentColor: prof.accentColor,
      hairStyle: partnerId === 'rugved' ? 'pompadour' : 'undercut',
      hairColor: 0x161412,
      beardStyle: partnerId === 'rugved' ? 'stubble' : 'full_beard',
      hasSunglasses: true,
    });
    const partnerWeapon = this.ownedWeapons.includes(slot.weaponId) ? slot.weaponId : 'pistol';
    setCharacterWeaponVisual(partnerNpc.mesh, partnerWeapon);
    partnerNpc.partnerId = partnerId;
    partnerNpc.yaw = slot.yaw;
    partnerNpc.hp = Math.max(40, slot.health);
    partnerNpc.maxHp = this.maxHealth;
    partnerNpc.speed = 6.2 * prof.controllerStats.moveSpeedMult;
    partnerNpc.name = prof.name;
    partnerNpc.roleTitle = `${prof.role} · Partner`;
    partnerNpc.greeting =
      partnerId === 'vinod'
        ? 'Bhai, holding the block steady! Need my Street Enforcer sprint or heavy punch? Switch to me [Tab]!'
        : 'All eyes on the grid, partner! Switch to me [Tab] anytime for fast reloads & precision aim-lock!';
  }

  public switchCharacter(id: CharacterId) {
    if (this.characterId === id) return;
    if (this.activeVehicle) this.exitVehicle();
    if (this.ridingTrain) this.disembarkTrain();

    // Save outgoing protagonist live state
    this.syncActiveProtagonistSlot();

    if (this.phase === 'playing') {
      this.camSwitchFromPos.copy(this.camera.position);
      this.camSwitchFromLook.set(this.px, this.py + 1.5, this.pz);
      this.camSwitchBlend = 1.0;
    }

    this.characterId = id;
    const nextSlot = this.protagonistStates[id];
    const prof = CHARACTERS[id];

    // Update target coordinates & vitals cleanly in gameplay
    if (this.phase === 'playing') {
      const [safeX, safeZ] = this.resolveBuildingOverlap(nextSlot.x, nextSlot.z, 0.5);
      this.px = safeX;
      this.pz = safeZ;
      this.py = Math.max(WATER_LEVEL + 0.2, groundHeightAt(this.px, this.pz));
      this.pyaw = nextSlot.yaw;
      this.pvy = 0;
      this.onGround = true;
      this.health = THREE.MathUtils.clamp(nextSlot.health, 25, this.maxHealth);
      this.armor = THREE.MathUtils.clamp(nextSlot.armor, 0, 100);
      this.timeSinceDamageSec = nextSlot.timeSinceDamageSec;
      this.isRegeneratingHealth = false;
      this.weaponId = this.ownedWeapons.includes(nextSlot.weaponId) ? nextSlot.weaponId : 'pistol';
      this.aiming = false;
      this.aimTargetLocked = false;
      this.reloadTimer = 0;
      this.reloadingWeaponId = null;
      this.camYaw = this.pyaw + Math.PI;
    }

    this.rebuildPlayerMesh();
    this.syncPartnerNpcInWorld();
    if (this.phase === 'playing') {
      this.repositionRecruitedSquadNearPlayer();
      this.pedSpawnTimer = 0.85;
      this.saveGame();
      gameAudio.playSwipeCue();
      this.showToast(`Switched to ${prof.name} (${prof.traitLabel}) · ${prof.traitSummary}`);
    } else {
      gameAudio.playClick();
    }
    this.emitHud();
  }

  public setJoystickMove(x: number, y: number, sprint = false) {
    this.joystickX = THREE.MathUtils.clamp(x, -1, 1);
    this.joystickY = THREE.MathUtils.clamp(y, -1, 1);
    this.joystickSprint = sprint;
  }

  public setVirtualDriveInput(throttle: number, steer: number, lift = 0, handbrake = false) {
    this.virtualDriveThrottle = THREE.MathUtils.clamp(throttle, -1, 1);
    this.virtualDriveSteer = THREE.MathUtils.clamp(steer, -1, 1);
    this.virtualDriveLift = THREE.MathUtils.clamp(lift, -1, 1);
    this.virtualHandbrake = handbrake;
  }

  public setVirtualFiring(firing: boolean) {
    gameAudio.unlock();
    this.virtualFiring = firing;
    if (firing && !this.paused) {
      if (this.activeVehicle) {
        this.triggerDriveByFire();
      } else {
        this.tryFireWeapon();
      }
    }
  }

  public setAiming(active: boolean) {
    if (this.activeVehicle || this.ridingTrain || this.weaponId === 'fists') {
      this.aiming = false;
      this.aimTargetLocked = false;
      this.emitHud();
      return;
    }
    this.aiming = active;
    if (active) {
      this.weaponAimHoldTimer = Math.max(this.weaponAimHoldTimer, 0.35);
      this.pyaw = this.camYaw + Math.PI;
    } else {
      this.aimTargetLocked = false;
    }
    this.emitHud();
  }

  public toggleAim() {
    if (this.paused) return;
    gameAudio.unlock();
    if (!this.aiming && (this.activeVehicle || this.ridingTrain || this.weaponId === 'fists')) {
      this.showGestureFeedback('Equip a Gun on foot to Aim [X]');
      return;
    }
    gameAudio.playClick();
    this.setAiming(!this.aiming);
  }

  public triggerJump() {
    if (this.paused || this.activeVehicle || this.ridingTrain || !this.onGround) return;
    gameAudio.unlock();
    const jumpMult = CHARACTERS[this.characterId].controllerStats.jumpForceMult;
    this.pvy = 8.4 * jumpMult;
    this.onGround = false;
  }

  public triggerPrimaryInteract() {
    if (this.paused) return;
    gameAudio.unlock();
    this.handleInteractOrVehicle();
  }

  public setDriveMode(mode: 'manual' | 'cruise') {
    this.driveMode = mode;
    gameAudio.playClick();
    this.showToast(
      mode === 'cruise'
        ? 'Auto-Cruise Enabled — Vehicle holds steady road speed'
        : 'Manual Drive Mode — Full gas & handbrake drift control',
    );
    this.emitHud();
  }

  public honkHorn() {
    if (this.paused) return;
    gameAudio.unlock();
    gameAudio.playHorn();
    for (const npc of this.npcs) {
      if (npc.role === 'pedestrian' && Math.hypot(npc.x - this.px, npc.z - this.pz) < 16) {
        npc.yaw = Math.atan2(npc.x - this.px, npc.z - this.pz);
        npc.waveTimer = 1.0;
      }
    }
  }

  public toggleCarGate() {
    if (this.paused) return;
    gameAudio.unlock();
    const target = this.activeVehicle ?? this.findNearestVehicle(7.5);
    if (!target) {
      this.showToast('Walk near a car to open its door gate!');
      return;
    }
    if (!target.mesh.userData.doorLeftPivot) {
      this.showToast(`${VEHICLE_LABELS[target.type]} has no side door gate`);
      return;
    }
    target.doorOpen = !target.doorOpen;
    gameAudio.playClick();
    this.showToast(
      target.doorOpen
        ? `${VEHICLE_LABELS[target.type]} Gate Opened`
        : `${VEHICLE_LABELS[target.type]} Gate Closed`,
    );
    this.emitHud();
  }

  public enterOrExitNearestVehicle() {
    if (this.paused) return;
    gameAudio.unlock();
    if (this.ridingTrain) {
      this.disembarkTrain();
      return;
    }
    if (this.activeVehicle) {
      this.exitVehicle();
      return;
    }
    const veh = this.findNearestVehicle(9.0);
    if (veh) {
      this.enterVehicle(veh);
      return;
    }
    this.deliverVehicle('sedan');
    const latest = this.vehicles[this.vehicles.length - 1];
    if (latest) this.enterVehicle(latest);
  }

  public boardExpressTrain() {
    if (this.activeVehicle) this.exitVehicle();
    this.ridingTrain = true;
    this.playerMesh.visible = false;
    gameAudio.playTrainWhistle();
    this.showToast('Boarded Mumbai Express Train! Press F or Disembark anytime.');
    this.emitHud();
  }

  public disembarkTrain() {
    if (!this.ridingTrain) return;
    this.ridingTrain = false;
    this.px = this.trainX;
    this.pz = 74;
    this.py = groundHeightAt(this.px, this.pz);
    this.playerMesh.visible = true;
    this.playerMesh.position.set(this.px, this.py, this.pz);
    this.repositionRecruitedSquadNearPlayer();
    gameAudio.playClick();
    this.showToast('Disembarked from Mumbai Express');
    this.emitHud();
  }

  public travelByTrainTo(stationId: string) {
    const st = RAILWAY_STATIONS.find((s) => s.id === stationId);
    if (!st) return;
    if (this.cash < st.fare) {
      this.showToast(`Need ₹${st.fare} for ticket to ${st.name}`);
      return;
    }
    this.cash -= st.fare;
    this.trainX = st.x;
    this.trainGroup.position.x = st.x;
    this.teleportTo(st.x, st.z, st.name);
    gameAudio.playTrainWhistle();
    this.saveGame();
    this.showToast(`Arrived at ${st.name} (-₹${st.fare})`);
    this.emitHud();
  }

  public spawnRunwayJet() {
    if (this.activeVehicle) this.exitVehicle();
    const jet = this.vehicles.find((v) => v.type === 'airplane');
    if (jet) {
      jet.x = 42;
      jet.y = 0;
      jet.z = -118;
      jet.yaw = -Math.PI / 2;
      jet.speed = 0;
      jet.mesh.position.set(42, 0, -118);
      jet.mesh.rotation.set(0, -Math.PI / 2, 0);
      this.px = 42;
      this.pz = -113;
      this.py = 0;
      this.enterVehicle(jet);
    } else {
      this.deliverVehicle('airplane');
    }
  }

  public flyCharterTo(destLabel: string, x: number, z: number, fare: number) {
    if (this.cash < fare) {
      this.showToast(`Need ₹${fare} for Bharat Air Charter`);
      return;
    }
    this.cash -= fare;
    this.teleportTo(x, z, `${destLabel} (Charter Flight)`);
    gameAudio.playCash();
    this.saveGame();
    this.emitHud();
  }

  private clearActiveMissionVisuals() {
    this.checkpointRing.visible = false;
    this.taxiJobState = 'idle';
    this.taxiDestinationLabel = null;
    this.taxiBeacon.visible = false;
    this.taxiPassengerMesh.visible = false;
  }

  public startTaxiJob() {
    this.clearActiveMissionVisuals();
    if (!this.activeVehicle || this.activeVehicle.type !== 'taxi') {
      const nearTaxi = this.vehicles.find(
        (v) => v.type === 'taxi' && !v.occupied && Math.hypot(v.x - this.px, v.z - this.pz) < 16,
      );
      if (nearTaxi) {
        this.enterVehicle(nearTaxi);
      } else {
        this.deliverVehicle('taxi');
        const created = this.vehicles[this.vehicles.length - 1];
        if (created) this.enterVehicle(created);
      }
    }
    const destA = TAXI_DESTINATIONS[Math.floor(Math.random() * TAXI_DESTINATIONS.length)];
    let destB = TAXI_DESTINATIONS[Math.floor(Math.random() * TAXI_DESTINATIONS.length)];
    if (destB.id === destA.id) {
      destB = TAXI_DESTINATIONS[(TAXI_DESTINATIONS.indexOf(destA) + 2) % TAXI_DESTINATIONS.length];
    }
    this.taxiJobState = 'pickup';
    this.taxiPickupPos = [destA.x, destA.z];
    this.taxiDropoffPos = [destB.x, destB.z];
    this.taxiDestinationLabel = destB.label;
    this.taxiMeterFare = destB.fare + 220;
    this.taxiBeacon.position.set(destA.x, groundHeightAt(destA.x, destA.z) + 0.25, destA.z);
    this.taxiBeacon.visible = true;
    this.taxiPassengerMesh.position.set(destA.x + 1.4, groundHeightAt(destA.x, destA.z), destA.z);
    this.taxiPassengerMesh.visible = true;
    this.activeMission = {
      id: 'taxi_fare',
      title: 'Kaali-Peeli Taxi Fare',
      subtitle: `Pick up passenger near ${destA.label}`,
      progress: 0,
      goal: 2,
      timerSec: 110,
      reward: this.taxiMeterFare,
      type: 'taxi',
    };
    gameAudio.playHorn();
    this.showToast(`Taxi Dispatch: Pick up passenger at ${destA.label}!`);
    this.emitHud();
  }

  public rideTaxiAsPassenger(destId: string) {
    const dest = TAXI_DESTINATIONS.find((d) => d.id === destId);
    if (!dest) return;
    if (this.cash < dest.fare) {
      this.showToast(`Need ₹${dest.fare} for Kaali-Peeli fare`);
      return;
    }
    this.cash -= dest.fare;
    this.teleportTo(dest.x, dest.z, `Kaali-Peeli Dropoff: ${dest.label}`);
    gameAudio.playHorn();
    this.saveGame();
    this.showToast(`Kaali-Peeli Ride Complete (-₹${dest.fare})`);
    this.emitHud();
  }

  public setWeather(w: WeatherType, instant = false) {
    this.weather = w;
    const targetHour =
      w === 'night'
        ? 22.5
        : w === 'sunset'
          ? 17.8
          : w === 'mist'
            ? 6.5
            : w === 'monsoon'
              ? 13.5
              : 11.5;

    if (instant) {
      this.weatherTargetTimeOfDay = null;
      this.timeOfDay = targetHour;
      this.applyAtmosphere(0, true);
    } else {
      this.weatherTargetTimeOfDay = targetHour;
      if (this.phase === 'playing') {
        const label = w.charAt(0).toUpperCase() + w.slice(1);
        this.showToast(`Weather shifting: ${label}`);
      }
    }
    this.emitHud();
  }

  public setTimeOfDay(hour: number) {
    this.weatherTargetTimeOfDay = null;
    this.timeOfDay = ((hour % 24) + 24) % 24;
    this.applyAtmosphere(0, true);
    this.emitHud();
  }

  public equipWeapon(id: WeaponId) {
    if (!this.ownedWeapons.includes(id)) {
      this.showToast(`Buy ${WEAPONS[id].name} at the Gun Shop first!`);
      return;
    }
    this.reloadTimer = 0;
    this.reloadingWeaponId = null;
    this.weaponId = id;
    if (id === 'fists') {
      this.aiming = false;
      this.aimTargetLocked = false;
    }
    setCharacterWeaponVisual(this.playerMesh, id);
    gameAudio.playClick();
    this.emitHud();
  }

  public cycleWeapon(dir: 1 | -1 = 1) {
    const list: WeaponId[] = this.ownedWeapons.length > 0 ? this.ownedWeapons : ['fists'];
    if (list.length <= 1) {
      this.showGestureFeedback(`Only ${WEAPONS[list[0]].name} owned`);
      return;
    }
    const idx = Math.max(0, list.indexOf(this.weaponId));
    const nextId = list[(idx + dir + list.length) % list.length];
    this.equipWeapon(nextId);
    this.weaponAimHoldTimer = 0.7;
    this.showGestureFeedback(
      `${dir > 0 ? '→' : '←'} Equipped: ${WEAPONS[nextId].name}`,
    );
  }

  public reloadWeapon(targetWeapon?: WeaponId) {
    if (this.paused) return;
    const w =
      targetWeapon ??
      (this.activeVehicle && this.weaponId === 'fists' ? 'pistol' : this.weaponId);
    const spec = WEAPONS[w];
    const stats = getUpgradedWeaponStats(w, this.weaponUpgrades[w]);
    if (w === 'fists' || stats.magSize <= 0) {
      this.showGestureFeedback('Melee Fists — No magazine');
      return;
    }
    if (this.reloadTimer > 0) return;
    if (this.weaponAmmo[w] >= stats.magSize) {
      this.showGestureFeedback(`↓ ${spec.name} Mag Full (${stats.magSize}/${stats.magSize})`);
      return;
    }
    const reloadMult = CHARACTERS[this.characterId].controllerStats.reloadSpeedMult;
    const finalReload = Number((stats.reloadTime / Math.max(0.5, reloadMult)).toFixed(2));
    this.reloadingWeaponId = w;
    this.reloadTotal = finalReload;
    this.reloadTimer = finalReload;
    gameAudio.playReload();
    this.showGestureFeedback(`↓ Reloading ${spec.name}...`);
    this.emitHud();
  }

  public cycleCameraMode() {
    const isGroundVeh =
      this.activeVehicle !== null &&
      this.activeVehicle.type !== 'helicopter' &&
      this.activeVehicle.type !== 'airplane' &&
      this.activeVehicle.type !== 'submarine' &&
      this.activeVehicle.type !== 'horse';

    const order: CameraViewMode[] = isGroundVeh
      ? ['chase', 'close', 'wide', 'hood']
      : ['chase', 'close', 'wide'];
    const idx = order.indexOf(this.cameraMode);
    const next = order[(idx + 1) % order.length];
    this.cameraMode = next;
    const labels: Record<CameraViewMode, string> = {
      chase: 'Standard Chase',
      close: 'Close Tactical',
      wide: 'Wide Action',
      hood: 'Hood / Dash Cam',
    };
    this.showGestureFeedback(`↑ Camera: ${labels[next]}`);
    this.emitHud();
  }

  public setCameraMode(mode: CameraViewMode) {
    this.cameraMode = mode;
    gameAudio.playClick();
    this.emitHud();
  }

  private tryTriggerSwipe(dx: number, dy: number, minDist: number): boolean {
    const dist = Math.hypot(dx, dy);
    if (dist < minDist) return false;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    // Require clear directional intent so diagonal camera drags do not misfire
    if (absX >= absY * 1.25) {
      gameAudio.playSwipeCue();
      this.cycleWeapon(dx > 0 ? 1 : -1);
      return true;
    }
    if (absY >= absX * 1.25) {
      gameAudio.playSwipeCue();
      if (dy > 0) {
        this.reloadWeapon();
      } else {
        this.cycleCameraMode();
      }
      return true;
    }
    return false;
  }

  private showGestureFeedback(msg: string) {
    this.lastGestureFeedback = msg;
    this.gestureFeedbackTimer = 1.75;
    this.emitHud();
  }

  public buyWeapon(id: WeaponId) {
    const spec = WEAPONS[id];
    if (this.ownedWeapons.includes(id)) {
      this.equipWeapon(id);
      return;
    }
    if (this.cash < spec.price) {
      this.showToast(`Need ₹${spec.price.toLocaleString()} for ${spec.name}`);
      return;
    }
    this.cash -= spec.price;
    this.ownedWeapons.push(id);
    this.weaponAmmo[id] = getUpgradedWeaponStats(id, this.weaponUpgrades[id]).magSize;
    this.reloadTimer = 0;
    this.reloadingWeaponId = null;
    this.weaponId = id;
    setCharacterWeaponVisual(this.playerMesh, id);
    gameAudio.playCash();
    this.saveGame();
    this.showToast(`Purchased & equipped ${spec.name}!`);
    this.emitHud();
  }

  public upgradeWeapon(id: WeaponId, stat: WeaponUpgradeStat) {
    if (!this.ownedWeapons.includes(id)) {
      this.showToast(`Purchase ${WEAPONS[id].name} first before upgrading!`);
      return;
    }
    if (id === 'fists' && stat !== 'damage') {
      return;
    }
    const levels = this.weaponUpgrades[id];
    const currentLevel =
      stat === 'mag'
        ? levels.magLevel
        : stat === 'reload'
          ? levels.reloadLevel
          : levels.damageLevel;

    if (currentLevel >= MAX_WEAPON_UPGRADE_LEVEL) {
      this.showToast(`${WEAPONS[id].name} ${stat} is already MAXED!`);
      return;
    }

    const cost = getWeaponUpgradeCost(id, stat, currentLevel);
    if (this.cash < cost) {
      this.showToast(`Need ₹${cost.toLocaleString()} for this upgrade`);
      return;
    }

    this.cash -= cost;
    if (stat === 'mag') {
      levels.magLevel += 1;
      this.weaponAmmo[id] = getUpgradedWeaponStats(id, levels).magSize;
    } else if (stat === 'reload') {
      levels.reloadLevel += 1;
    } else {
      levels.damageLevel += 1;
    }

    gameAudio.playCash();
    this.saveGame();
    const label =
      stat === 'mag' ? 'Extended Mag' : stat === 'reload' ? 'Fast Reload' : 'Heavy Barrel';
    this.showToast(`Upgraded ${WEAPONS[id].name}: ${label} Lv.${currentLevel + 1}!`);
    this.emitHud();
  }

  public buyArmor() {
    if (this.cash < 500) {
      this.showToast('Need ₹500 for Tactical Kevlar Armor');
      return;
    }
    this.cash -= 500;
    this.armor = 100;
    gameAudio.playCash();
    this.saveGame();
    this.showToast('Kevlar Armor refilled to 100%!');
    this.emitHud();
  }

  public buyOrEquipOutfit(outfitId: string) {
    const outfit = OUTFITS.find((o) => o.id === outfitId);
    if (!outfit) return;
    if (!this.ownedOutfits.includes(outfitId)) {
      if (this.cash < outfit.price) {
        this.showToast(`Need ₹${outfit.price.toLocaleString()} for ${outfit.label}`);
        return;
      }
      this.cash -= outfit.price;
      this.ownedOutfits.push(outfitId);
      gameAudio.playCash();
    } else {
      gameAudio.playClick();
    }
    if (this.characterId === 'rugved') this.equippedOutfitRugved = outfitId;
    else this.equippedOutfitVinod = outfitId;
    this.rebuildPlayerMesh();
    this.syncPartnerNpcInWorld();
    this.saveGame();
    this.showToast(`Equipped outfit: ${outfit.label}`);
    this.emitHud();
  }

  public setShowroomPreview(mode: 'none' | 'gun_shop' | 'dress_shop' | 'barbershop') {
    this.showroomMode = mode;
    this.showroomAngle = 0;
    if (mode !== 'none' && this.activeVehicle) {
      this.exitVehicle();
    }
    if (mode !== 'none') {
      this.playerMesh.visible = true;
    }
  }

  public setHairStyle(style: HairStyleId) {
    const spec = HAIRSTYLES.find((h) => h.id === style);
    if (!spec) return;
    if (spec.price > 0 && this.cash < spec.price) {
      this.showToast(`Need ₹${spec.price} for ${spec.label}`);
      return;
    }
    if (spec.price > 0) this.cash -= spec.price;
    this.hairStyle = style;
    this.rebuildPlayerMesh();
    gameAudio.playCash();
    this.saveGame();
    this.showToast(`New Hairstyle: ${spec.label}`);
    this.emitHud();
  }

  public setHairColor(colorHex: number) {
    if (this.cash < 150) {
      this.showToast('Need ₹150 for Hair Dye');
      return;
    }
    this.cash -= 150;
    this.hairColor = colorHex;
    this.rebuildPlayerMesh();
    gameAudio.playCash();
    this.saveGame();
    this.showToast('Hair color updated!');
    this.emitHud();
  }

  public setBeardStyle(beard: BeardStyleId) {
    const spec = BEARDS.find((b) => b.id === beard);
    if (!spec) return;
    if (spec.price > 0 && this.cash < spec.price) {
      this.showToast(`Need ₹${spec.price} for ${spec.label}`);
      return;
    }
    if (spec.price > 0) this.cash -= spec.price;
    this.beardStyle = beard;
    this.rebuildPlayerMesh();
    gameAudio.playCash();
    this.saveGame();
    this.showToast(`Beard Groomed: ${spec.label}`);
    this.emitHud();
  }

  public customizeActiveVehicleColor(colorHex: number) {
    if (this.cash < 400) {
      this.showToast('Need ₹400 for Custom Paint');
      return;
    }
    const target = this.activeVehicle ?? this.findNearestVehicle(14);
    if (!target) {
      this.showToast('Park a car or bike near the garage to paint it!');
      return;
    }
    this.cash -= 400;
    target.color = colorHex;
    if (target.mesh.userData.bodyMat) {
      (target.mesh.userData.bodyMat as THREE.MeshStandardMaterial).color.setHex(colorHex);
    }
    gameAudio.playCash();
    this.saveGame();
    this.showToast('Custom metallic paint applied!');
    this.emitHud();
  }

  public buyBusiness(bizId: string) {
    const biz = BUSINESSES.find((b) => b.id === bizId);
    if (!biz) return;
    if (this.ownedBusinesses.includes(bizId)) return;
    if (this.cash < biz.cost) {
      this.showToast(`Need ₹${biz.cost.toLocaleString()} to acquire ${biz.name}`);
      return;
    }
    this.cash -= biz.cost;
    this.ownedBusinesses.push(bizId);
    gameAudio.playCash();
    this.saveGame();
    this.showToast(`Acquired ${biz.name}! Passive income +₹${biz.incomePerTick}`);
    this.emitHud();
  }

  private spawnBuildingInWorld(record: SavedBuildingRecord): PlacedBuildingEntity | null {
    const def = syndicateBuildingRegistry.get(record.defId);
    if (!def) return null;

    const mesh = buildConstructedBuildingModel(def, this.textures.contactShadow);
    const gy = Math.max(WATER_LEVEL + 0.15, groundHeightAt(record.x, record.z));
    mesh.position.set(record.x, gy, record.z);
    mesh.rotation.y = record.yaw;

    const { bodyGroup, scaffoldGroup } = mesh.userData as {
      bodyGroup?: THREE.Group;
      scaffoldGroup?: THREE.Group;
    };
    const progress = THREE.MathUtils.clamp(record.buildProgress, 0, 1);
    const completed = record.completed || progress >= 1;
    if (bodyGroup) {
      bodyGroup.scale.y = 0.12 + 0.88 * (completed ? 1 : progress);
    }
    if (scaffoldGroup) {
      scaffoldGroup.visible = !completed;
    }

    this.scene.add(mesh);

    let collider: ColliderBox | null = null;
    if (def.id !== 'helipad_pad') {
      const cosA = Math.abs(Math.cos(record.yaw));
      const sinA = Math.abs(Math.sin(record.yaw));
      collider = {
        x: record.x,
        z: record.z,
        hw: (def.footprint.w * cosA + def.footprint.h * sinA) * 0.48,
        hd: (def.footprint.w * sinA + def.footprint.h * cosA) * 0.48,
      };
      this.colliders.push(collider);
    }

    const entity: PlacedBuildingEntity = {
      id: record.id,
      defId: def.id,
      label: def.label ?? def.id,
      x: record.x,
      z: record.z,
      yaw: record.yaw,
      hp: THREE.MathUtils.clamp(record.hp, 1, def.maxHealth),
      maxHealth: def.maxHealth,
      buildTime: def.buildTime,
      buildProgress: completed ? 1 : progress,
      completed,
      incomePerTick: def.incomePerTick ?? 0,
      mesh,
      collider,
    };
    this.placedBuildings.push(entity);
    return entity;
  }

  private restoreSavedBuildings() {
    if (this.savedBuildings.length === 0) return;
    for (const rec of this.savedBuildings) {
      this.spawnBuildingInWorld(rec);
    }
    this.savedBuildings = [];
  }

  public constructBuilding(defId: string) {
    const def = syndicateBuildingRegistry.get(defId);
    if (!def) return;
    if (!syndicateBuildingRegistry.canAfford(defId, { cash: this.cash })) {
      const need = def.cost.cash ?? 0;
      this.showToast(`Need ₹${need.toLocaleString()} to build ${def.label ?? def.id}`);
      return;
    }

    const standOff = Math.max(def.footprint.w, def.footprint.h) * 0.65 + 3.4;
    const clearance = Math.max(def.footprint.w, def.footprint.h) * 0.42;
    const angleOffsets = [0, Math.PI / 2, -Math.PI / 2, Math.PI];
    let placeX = this.px;
    let placeZ = this.pz;
    let foundSpot = false;

    for (const offset of angleOffsets) {
      const ang = this.pyaw + offset;
      const candX = THREE.MathUtils.clamp(
        this.px + Math.sin(ang) * standOff,
        -WORLD_RADIUS + 20,
        WORLD_RADIUS - 20,
      );
      const candZ = THREE.MathUtils.clamp(
        this.pz + Math.cos(ang) * standOff,
        -WORLD_RADIUS + 20,
        WORLD_RADIUS - 20,
      );
      if (groundHeightAt(candX, candZ) > WATER_LEVEL + 0.1 && !this.hitsBuilding(candX, candZ, clearance)) {
        placeX = candX;
        placeZ = candZ;
        foundSpot = true;
        break;
      }
    }

    if (!foundSpot) {
      this.showToast('Not enough open land here — step onto a clear plot or street edge!');
      return;
    }

    this.cash -= def.cost.cash ?? 0;
    const placed = this.spawnBuildingInWorld({
      id: `bld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      defId: def.id,
      x: placeX,
      z: placeZ,
      yaw: this.pyaw + Math.PI,
      hp: def.maxHealth,
      buildProgress: 0,
      completed: false,
    });

    if (placed) {
      this.spawnSparks(placeX, groundHeightAt(placeX, placeZ) + 1.2, placeZ, 0xfacc15);
      gameAudio.playCash();
      this.saveGame();
      this.showToast(
        `Constructing ${placed.label} (${def.footprint.w}×${def.footprint.h}m · ${def.buildTime}s)...`,
      );
      this.emitHud();
    }
  }

  public deliverVehicle(type: VehicleType) {
    if (this.activeVehicle) this.exitVehicle();
    const ang = this.pyaw;
    const sx = this.px + Math.sin(ang) * 5;
    const sz = this.pz + Math.cos(ang) * 5;
    const sy = type === 'submarine' ? WATER_LEVEL - 0.5 : groundHeightAt(sx, sz);
    const color =
      type === 'supercar'
        ? 0xf43f5e
        : type === 'helicopter'
          ? 0xf59e0b
          : type === 'horse'
            ? 0x7c3a1d
            : type === 'submarine'
              ? 0xeab308
              : 0x0ea5e9;
    const mesh = buildVehicleModel(type, color, this.textures.contactShadow, this.isSoftwareGl);
    mesh.position.set(sx, sy, sz);
    mesh.rotation.y = ang;
    this.scene.add(mesh);
    this.vehicles.push({
      id: `spawn_${Date.now()}`,
      type,
      mesh,
      x: sx,
      y: sy,
      z: sz,
      yaw: ang,
      speed: 0,
      vy: 0,
      color,
      occupied: false,
      deliveredByPhone: true,
    });
    gameAudio.playCash();
    this.showToast(`${VEHICLE_LABELS[type]} delivered right beside you!`);
  }

  public callGangsterCrew() {
    if (this.crewActive) {
      this.showToast('Rohan & Vikram are already backing you up!');
      return;
    }
    this.crewActive = true;
    const crewNames = ['Rohan', 'Vikram'];
    const baseTier = getGangLoyaltyTier(0).tier;
    [-3, 3].forEach((offset, idx) => {
      const crew = this.spawnNpc('ally', this.px + offset, this.pz - 3, {
        jacketColor: 0x7c3aed,
        pantsColor: 0x18181b,
        skinColor: 0xc4885a,
        hasSunglasses: true,
      });
      crew.name = crewNames[idx] ?? 'Crew Enforcer';
      crew.isCrew = true;
      crew.formationIndex = this.getSquadLoyaltyAllies().length - 1;
      crew.loyaltyXp = 0;
      crew.loyaltyLevel = baseTier.level;
      crew.survivalSec = 0;
      crew.killsCount = 0;
      crew.hp = baseTier.maxHp;
      crew.maxHp = baseTier.maxHp;
    });
    this.reindexSquadFormation();
    if (this.pendingLoyaltyXp > 0) {
      const bonus = this.pendingLoyaltyXp;
      this.pendingLoyaltyXp = 0;
      this.getSquadLoyaltyAllies().forEach((ally) => this.grantAllyLoyaltyXp(ally, bonus));
      this.saveGame();
    }
    gameAudio.playCash();
    this.showToast('Crew Called: Rohan & Vikram joined your squad!');
    this.emitHud();
  }

  public teleportTo(x: number, z: number, label: string) {
    if (this.activeVehicle) this.exitVehicle();
    if (this.ridingTrain) {
      this.ridingTrain = false;
      this.playerMesh.visible = true;
    }
    const [safeX, safeZ] = this.resolveBuildingOverlap(x, z, 0.55);
    this.px = safeX;
    this.pz = safeZ;
    this.py = Math.max(WATER_LEVEL + 0.5, groundHeightAt(this.px, this.pz));
    this.playerMesh.position.set(this.px, this.py, this.pz);
    this.repositionRecruitedSquadNearPlayer();
    this.pedSpawnTimer = 0.85;
    gameAudio.playClick();
    this.showToast(`Fast-traveled to ${label}`);
    this.emitHud();
  }

  private getRecruitedGangNpcs(): NpcEntity[] {
    return this.npcs.filter((n) => n.role === 'ally' && n.isRecruit);
  }

  private repositionRecruitedSquadNearPlayer() {
    const allies = this.npcs.filter((n) => n.role === 'ally');
    allies.forEach((ally, idx) => {
      ally.boardedVehicleId = null;
      ally.mesh.visible = true;
      const ang = this.pyaw + Math.PI + (idx - (allies.length - 1) / 2) * 0.7;
      ally.x = this.px + Math.sin(ang) * 3.2;
      ally.z = this.pz + Math.cos(ang) * 3.2;
      ally.y = Math.max(WATER_LEVEL, groundHeightAt(ally.x, ally.z));
      ally.mesh.position.set(ally.x, ally.y, ally.z);
    });
  }

  private findNearestRecruitablePedestrian(maxDist: number): NpcEntity | null {
    let best: NpcEntity | null = null;
    let bestD = maxDist;
    for (const npc of this.npcs) {
      if (npc.role !== 'pedestrian') continue;
      const d = Math.hypot(npc.x - this.px, npc.z - this.pz);
      if (d < bestD) {
        bestD = d;
        best = npc;
      }
    }
    return best;
  }

  public recruitNearestPedestrian() {
    if (this.paused || this.activeVehicle || this.ridingTrain) return;
    gameAudio.unlock();
    const currentRecruits = this.getRecruitedGangNpcs();
    if (currentRecruits.length >= this.maxGangRecruits) {
      this.showToast(`Gang Squad Full (${this.maxGangRecruits}/${this.maxGangRecruits})! Ready for backup & drive-bys.`);
      return;
    }

    const ped = this.findNearestRecruitablePedestrian(5.5);
    if (!ped) {
      this.showToast('Walk closer to any street citizen to recruit them into your gang!');
      return;
    }

    const baseTier = getGangLoyaltyTier(0).tier;
    ped.role = 'ally';
    ped.isRecruit = true;
    ped.isDynamicPed = false;
    ped.panicTimer = 0;
    ped.behaviorState = 'walk';
    ped.loyaltyXp = 0;
    ped.loyaltyLevel = baseTier.level;
    ped.survivalSec = 0;
    ped.killsCount = 0;
    ped.hp = baseTier.maxHp;
    ped.maxHp = baseTier.maxHp;
    ped.speed = 6.8;
    ped.formationIndex = currentRecruits.length;
    ped.yaw = Math.atan2(this.px - ped.x, this.pz - ped.z);
    ped.waveTimer = 1.2;
    this.reindexSquadFormation();
    applyGangRecruitVisual(ped.mesh);
    if (currentRecruits.length >= 1) {
      setCharacterWeaponVisual(ped.mesh, 'rifle');
    }

    if (!ped.met) {
      ped.met = true;
      this.peopleMetCount += 1;
    }

    const dialogue = pickDynamicRecruitDialogue({
      characterId: this.characterId,
      districtLabel: getDistrictAt(this.px, this.pz).label,
      wantedStars: this.wantedStars,
      weaponId: this.weaponId,
      squadIndex: currentRecruits.length,
      recentLineIds: this.recentRecruitLineIds,
    });
    this.recentRecruitLineIds = [dialogue.id, ...this.recentRecruitLineIds].slice(0, 4);

    const audioSample = {
      characterId: dialogue.characterId,
      speechText: dialogue.speechText,
      slangTag: dialogue.slangTag,
      voicePitch: dialogue.voicePitch,
      voiceRate: dialogue.voiceRate,
      stingPattern: dialogue.stingPattern,
    };

    gameAudio.playLocalizedDialogueSample(audioSample);
    this.dialogueCard = {
      name: ped.name || 'Street Recruit',
      role: `Syndicate Gang · Lv.${baseTier.level} ${baseTier.title} (${currentRecruits.length + 1}/${this.maxGangRecruits})`,
      slangTag: dialogue.slangTag,
      speakerCue: dialogue.protagonistCue,
      text: dialogue.recruitReply,
      bonus: `LOYALTY LV.1 · ${baseTier.accuracyPct}% ACC · ${baseTier.maxHp} HP`,
      audioSample,
    };
    this.dialogueTimer = 6.2;
    let extraLoyaltyToast = '';
    if (this.pendingLoyaltyXp > 0) {
      const banked = this.pendingLoyaltyXp;
      this.pendingLoyaltyXp = 0;
      this.grantAllyLoyaltyXp(ped, banked);
      extraLoyaltyToast = ` (+${banked} Daily Loyalty XP applied!)`;
      this.saveGame();
    }
    this.showToast(
      `${ped.name || 'Citizen'} joined ${this.characterId === 'rugved' ? 'Rugved' : 'Vinod'}’s squad! (${currentRecruits.length + 1}/${this.maxGangRecruits})${extraLoyaltyToast}`,
    );
    this.emitHud();
  }

  public dismissGangRecruits() {
    const recruits = this.getRecruitedGangNpcs();
    if (recruits.length === 0) return;
    for (const r of recruits) {
      r.boardedVehicleId = null;
      r.mesh.visible = true;
      r.role = 'pedestrian';
      r.isRecruit = false;
      r.loyaltyXp = 0;
      r.loyaltyLevel = 1;
      r.survivalSec = 0;
      r.killsCount = 0;
      r.hp = 50;
      r.maxHp = 50;
      r.isDynamicPed = true;
      r.speed = 2.2;
      setCharacterWeaponVisual(r.mesh, 'fists');
    }
    this.reindexSquadFormation();
    gameAudio.playClick();
    this.showToast('Gang recruits dismissed.');
    this.emitHud();
  }

  private getSquadLoyaltyAllies(): NpcEntity[] {
    return this.npcs.filter((n) => n.role === 'ally' && (n.isRecruit || n.isCrew));
  }

  private reindexSquadFormation() {
    this.getSquadLoyaltyAllies().forEach((ally, idx) => {
      ally.formationIndex = idx;
    });
  }

  private grantAllyLoyaltyXp(npc: NpcEntity, deltaXp: number) {
    if (deltaXp <= 0 || npc.role !== 'ally' || (!npc.isRecruit && !npc.isCrew)) return;
    const prevLvl = npc.loyaltyLevel ?? 1;
    npc.loyaltyXp = Math.min(1200, (npc.loyaltyXp ?? 0) + deltaXp);
    const { tier } = getGangLoyaltyTier(npc.loyaltyXp);
    if (tier.level > prevLvl) {
      npc.loyaltyLevel = tier.level;
      this.loyaltyLevelUpSeq += 1;
      const hpDelta = Math.max(0, tier.maxHp - npc.maxHp);
      npc.maxHp = tier.maxHp;
      npc.hp =
        tier.level >= 5
          ? tier.maxHp
          : Math.min(npc.maxHp, npc.hp + Math.max(30, hpDelta + 16));
      if (tier.level >= 3) {
        setCharacterWeaponVisual(npc.mesh, 'rifle');
      }
      this.spawnSparks(npc.x, npc.y + 1.35, npc.z, 0x34d399, 10, 7);
      gameAudio.playCash();
      this.showToast(
        `GANG LOYALTY LV.${tier.level} ${tier.title.toUpperCase()}: ${npc.name || 'Recruit'} (${tier.accuracyPct}% Acc · ${tier.maxHp} HP)`,
      );
      this.emitHud();
    }
  }

  private computeGangLoyaltyHud(): GangLoyaltyHudState {
    const squad = this.getSquadLoyaltyAllies();
    if (squad.length === 0) {
      const base = getGangLoyaltyTier(0).tier;
      return {
        activeAllies: 0,
        avgLevel: 0,
        maxLevel: 0,
        rankTitle: base.title,
        progressPct: 0,
        avgAccuracyPct: base.accuracyPct,
        avgMaxHp: base.maxHp,
        totalSurvivalSec: 0,
        levelUpSeq: this.loyaltyLevelUpSeq,
        roster: [],
      };
    }

    let sumLevel = 0;
    let maxLevel = 1;
    let sumProgress = 0;
    let sumAcc = 0;
    let sumMaxHp = 0;
    let totalSurvivalSec = 0;

    const roster: GangRecruitSummary[] = squad.map((npc) => {
      const xp = npc.loyaltyXp ?? 0;
      const { tier, progressPct } = getGangLoyaltyTier(xp);
      sumLevel += tier.level;
      if (tier.level > maxLevel) maxLevel = tier.level;
      sumProgress += progressPct;
      sumAcc += tier.accuracyPct;
      sumMaxHp += npc.maxHp;
      totalSurvivalSec += npc.survivalSec ?? 0;
      return {
        id: npc.id,
        name: npc.name || (npc.isCrew ? 'Crew Enforcer' : 'Street Recruit'),
        level: tier.level,
        rankTitle: tier.title,
        xp: Math.round(xp),
        progressPct,
        hp: Math.max(0, Math.round(npc.hp)),
        maxHp: Math.round(npc.maxHp),
        accuracyPct: tier.accuracyPct,
        survivalSec: Math.round(npc.survivalSec ?? 0),
        kills: npc.killsCount ?? 0,
        isCrew: Boolean(npc.isCrew),
      };
    });

    const avgLevelNum = sumLevel / squad.length;
    const roundedLvl = Math.max(1, Math.min(5, Math.round(avgLevelNum)));
    const avgTierTitle =
      roster.reduce((best, r) => (r.level >= best.level ? r : best), roster[0]).rankTitle;

    return {
      activeAllies: squad.length,
      avgLevel: Number(avgLevelNum.toFixed(1)),
      maxLevel: roundedLvl === maxLevel ? maxLevel : maxLevel,
      rankTitle: avgTierTitle,
      progressPct: Math.round(sumProgress / squad.length),
      avgAccuracyPct: Math.round(sumAcc / squad.length),
      avgMaxHp: Math.round(sumMaxHp / squad.length),
      totalSurvivalSec: Math.round(totalSurvivalSec),
      levelUpSeq: this.loyaltyLevelUpSeq,
      roster,
    };
  }

  public doHomeAction(action: 'sleep' | 'shower' | 'sofa' | 'date') {
    if (action === 'sleep') {
      this.setWeather('sunny', true);
      this.timeOfDay = 7.5;
      this.health = this.maxHealth;
      this.timeSinceDamageSec = 15;
      this.isRegeneratingHealth = false;
      this.wantedStars = 0;
      this.pursuitIntensity = 0;
      this.pursuitStatus = 'clear';
      this.wantedDecayTimer = 0;
      this.applyAtmosphere(0, true);
      this.showToast('Slept in Bed till Morning — Health 100% & Police Heat Cleared!');
    } else if (action === 'shower') {
      this.health = Math.min(this.maxHealth, this.health + 35);
      this.wantedStars = Math.max(0, this.wantedStars - 1);
      if (this.wantedStars === 0) {
        this.pursuitIntensity = 0;
        this.pursuitStatus = 'clear';
        this.wantedDecayTimer = 0;
      } else {
        this.pursuitIntensity = Math.min(this.pursuitIntensity, this.wantedStars * 20);
      }
      this.showToast('Refreshing Shower — Health boosted & Wanted reduced!');
    } else if (action === 'sofa') {
      this.health = Math.min(this.maxHealth, this.health + 20);
      this.showToast('Relaxed on Penthouse Sofa — Energy restored!');
    } else if (action === 'date') {
      const wife = CHARACTERS[this.characterId].wifeName;
      if (this.characterId === 'rugved') {
        this.relationshipRugved = Math.min(100, this.relationshipRugved + 15);
      } else {
        this.relationshipVinod = Math.min(100, this.relationshipVinod + 15);
      }
      this.armor = Math.min(100, this.armor + 25);
      this.health = this.maxHealth;
      this.showToast(`Romantic Evening & Dinner Date with ${wife}! Relationship +15% & Armor +25`);
    }
    gameAudio.playCash();
    this.saveGame();
    this.emitHud();
  }

  public startHeist(heistId: string) {
    const h = HEISTS.find((x) => x.id === heistId);
    if (!h) return;
    this.clearActiveMissionVisuals();
    this.activeMission = {
      id: h.id,
      title: h.title,
      subtitle: `Reach ${h.target} & crack the vault!`,
      progress: 0,
      goal: 100,
      timerSec: 90,
      reward: h.reward,
      type: 'heist',
    };
    // Teleport near target if far away for snappy fun
    const dist = Math.hypot(this.px - h.pos[0], this.pz - h.pos[1]);
    if (dist > 45 && h.id !== 'sub_heist') {
      this.teleportTo(h.pos[0] + 10, h.pos[1] + 12, h.target);
    }

    // Spawn hostile Mafia defenders around heist site so gang squad provides real combat backup
    if (h.id !== 'sub_heist') {
      const nearbyMafia = this.npcs.filter(
        (n) => n.role === 'mafia' && Math.hypot(n.x - h.pos[0], n.z - h.pos[1]) < 28,
      ).length;
      const toSpawn = Math.max(0, 3 - nearbyMafia);
      for (let i = 0; i < toSpawn; i++) {
        const ang = (i / Math.max(1, toSpawn)) * Math.PI * 2 + 0.4;
        const mx = h.pos[0] + Math.cos(ang) * 9.5;
        const mz = h.pos[1] + Math.sin(ang) * 9.5;
        if (groundHeightAt(mx, mz) > -0.1) {
          this.spawnNpc('mafia', mx, mz, {
            jacketColor: 0x18181b,
            pantsColor: 0x09090b,
            skinColor: 0xb87b4b,
            hasSunglasses: true,
          });
        }
      }
    }

    this.addWanted(h.wantedGain);
    this.showToast(`HEIST STARTED: ${h.title}! Gang backup & vault breach active.`);
    this.emitHud();
  }

  public startDrivingTest() {
    this.clearActiveMissionVisuals();
    this.drivingCpIndex = 0;
    const [cx, cz] = DRIVING_CHECKPOINTS[0];
    this.checkpointRing.position.set(cx, Math.max(WATER_LEVEL + 0.25, groundHeightAt(cx, cz) + 0.25), cz);
    this.checkpointRing.visible = true;
    this.activeMission = {
      id: 'driving_test',
      title: 'Bharat Driving License Test',
      subtitle: 'Drive through all 8 golden checkpoints before time runs out!',
      progress: 0,
      goal: DRIVING_CHECKPOINTS.length,
      timerSec: 75,
      reward: 3500,
      type: 'driving_test',
    };
    this.showToast('Driving License Test Started! Grab a car/bike & hit the yellow rings!');
    this.emitHud();
  }

  public doGymWorkout() {
    if (this.staminaLevel >= 5) {
      this.health = this.maxHealth;
      this.showToast('Max Fitness Achieved! Health refilled.');
      return;
    }
    this.staminaLevel += 1;
    this.maxHealth = 100 + (this.staminaLevel - 1) * 20;
    this.health = this.maxHealth;
    gameAudio.playCash();
    this.saveGame();
    this.showToast(`Fitness Level ${this.staminaLevel}! Max Health increased to ${this.maxHealth}`);
    this.emitHud();
  }

  public playSportsChallenge(sport: 'cricket' | 'football') {
    const reward = sport === 'cricket' ? 1800 : 1500;
    this.cash += reward;
    gameAudio.playCash();
    this.saveGame();
    this.showToast(
      sport === 'cricket'
        ? `Sixer Hit at Juhu Ground! Won ₹${reward.toLocaleString()}`
        : `Top-Corner Goal Scored! Won ₹${reward.toLocaleString()}`,
    );
    this.emitHud();
  }

  private resetRuntimeState(clearStorage = false) {
    if (clearStorage) {
      if (this.activeGameId) {
        localStorage.removeItem(getSaveKeyForId(this.activeGameId));
      }
      localStorage.removeItem(SAVE_KEY);
    }
    if (this.activeVehicle) this.exitVehicle();
    if (this.ridingTrain) {
      this.ridingTrain = false;
      this.playerMesh.visible = true;
    }
    if (this.activeRace) this.abortStreetRace(true);
    this.raceResultsCard = null;
    this.dialogueCard = null;
    this.dialogueTimer = 0;
    this.activeMission = null;
    this.clearActiveMissionVisuals();

    this.crewActive = false;
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const n = this.npcs[i];
      if (n.role === 'ally') {
        if (n.isCrew) {
          this.scene.remove(n.mesh);
          this.disposeObject3D(n.mesh);
          this.npcs.splice(i, 1);
        } else if (n.isRecruit) {
          n.boardedVehicleId = null;
          n.mesh.visible = true;
          n.role = 'pedestrian';
          n.isRecruit = false;
          n.loyaltyXp = 0;
          n.loyaltyLevel = 1;
          n.survivalSec = 0;
          n.killsCount = 0;
          n.hp = 50;
          n.maxHp = 50;
          n.isDynamicPed = true;
          n.speed = 2.2;
          setCharacterWeaponVisual(n.mesh, 'fists');
        }
      }
    }

    this.characterId = 'rugved';
    this.px = 0;
    this.pz = 18;
    this.py = Math.max(WATER_LEVEL + 0.2, groundHeightAt(0, 18));
    this.pyaw = Math.PI;
    this.pvy = 0;
    this.onGround = true;
    this.camYaw = this.pyaw + Math.PI;

    this.cash = 6500;
    this.ownedBusinesses = [];
    this.ownedOutfits = ['classic', 'emerald_tactical'];
    this.equippedOutfitRugved = 'classic';
    this.equippedOutfitVinod = 'emerald_tactical';
    this.hairStyle = 'pompadour';
    this.hairColor = 0x161412;
    this.beardStyle = 'stubble';
    this.completedHeists = [];
    this.ownedWeapons = ['fists', 'pistol'];
    this.weaponId = 'pistol';
    this.weaponUpgrades = createDefaultWeaponUpgrades();
    (['fists', 'pistol', 'rifle', 'sniper'] as WeaponId[]).forEach((wId) => {
      this.weaponAmmo[wId] = WEAPONS[wId].magSize;
    });
    this.reloadTimer = 0;
    this.reloadingWeaponId = null;
    this.aiming = false;
    this.aimTargetLocked = false;
    this.hasDrivingLicense = false;
    this.staminaLevel = 1;
    this.maxHealth = 100;
    this.health = 100;
    this.armor = 50;
    this.relationshipRugved = 65;
    this.relationshipVinod = 60;
    this.peopleMetCount = 0;
    this.timeSinceDamageSec = 15;
    this.isRegeneratingHealth = false;
    this.loyaltyLevelUpSeq = 0;
    this.recentRecruitLineIds = [];
    gameAudio.stopDialogueSample();
    this.wantedStars = 0;
    this.pursuitIntensity = 0;
    this.pursuitStatus = 'clear';
    this.wantedDecayTimer = 0;
    this.peakWantedDuringPursuit = 0;
    this.pendingLoyaltyXp = 0;
    this.missionCompleteCard = null;
    this.missionCompleteTimer = 0;
    this.dailyMissions = createDailyMissionsState(1);
    for (const b of this.placedBuildings) {
      this.scene.remove(b.mesh);
      this.disposeObject3D(b.mesh);
      if (b.collider) {
        this.colliders = this.colliders.filter((c) => c !== b.collider);
      }
    }
    this.placedBuildings = [];
    this.savedBuildings = [];
    this.protagonistStates = {
      rugved: {
        x: 0,
        y: Math.max(WATER_LEVEL + 0.2, groundHeightAt(0, 18)),
        z: 18,
        yaw: Math.PI,
        health: 100,
        armor: 50,
        weaponId: 'pistol',
        timeSinceDamageSec: 15,
      },
      vinod: {
        x: CHARACTERS.vinod.homePos[0] + 4,
        y: Math.max(WATER_LEVEL + 0.2, groundHeightAt(CHARACTERS.vinod.homePos[0] + 4, CHARACTERS.vinod.homePos[1] + 5)),
        z: CHARACTERS.vinod.homePos[1] + 5,
        yaw: -Math.PI * 0.4,
        health: 100,
        armor: 60,
        weaponId: 'pistol',
        timeSinceDamageSec: 15,
      },
    };
    this.rebuildPlayerMesh();
    this.syncPartnerNpcInWorld();
  }

  public resetSave() {
    this.resetRuntimeState(true);
    this.saveGame();
    this.showToast('Game progress reset!');
    this.emitHud();
  }

  // ==================== CORE INTERACTION & COMBAT ====================

  private handleInteractOrVehicle() {
    if (this.paused) return;
    if (this.ridingTrain) {
      this.disembarkTrain();
      return;
    }

    // Check if near a Street Race Host NPC (can launch both on foot or directly from a car!)
    if (!this.activeRace) {
      const nearRaceHost = this.findNearestRaceHost(this.activeVehicle ? 9.5 : 5.5);
      if (nearRaceHost?.raceId) {
        this.startStreetRace(nearRaceHost.raceId);
        return;
      }
    }

    if (this.activeVehicle) {
      this.exitVehicle();
      return;
    }

    // Check nearby world location first if close
    const nearLoc = this.findNearestLocation();
    if (nearLoc) {
      if (nearLoc.kind === 'theater') {
        this.showToast('Royal Grand Theater — Live Stage & Promenade');
        return;
      }
      if (nearLoc.kind === 'neon_city') {
        this.showToast('Neon City Boulevard — Mumbai Nightlife Strip');
        return;
      }
      if (nearLoc.kind === 'cyber_plaza') {
        this.showToast('Cyber Central Plaza — Bandra-Kurla Financial District');
        return;
      }
      if (nearLoc.kind === 'film_city') {
        this.showToast('Bollywood Film City — West End Soundstages');
        return;
      }
      if (nearLoc.kind === 'harbor_docks') {
        this.showToast('Worli Harbor Docks — Deep-Water Container Terminal');
        return;
      }
      if (nearLoc.kind === 'rugved_tower') {
        this.showToast('Rugved City Tower — Flagship Skyline, Live LED TV & Creator Showcase Poster');
        return;
      }
      if (nearLoc.kind === 'gang_base') {
        this.health = this.maxHealth;
        this.armor = Math.min(100, Math.max(this.armor, 80));
        const hasBaseCar = this.vehicles.some(
          (v) => !v.destroyed && Math.hypot(v.x - 14, v.z - 56) < 10,
        );
        if (!hasBaseCar) {
          const mesh = buildVehicleModel('supercar', 0x10b981, this.textures.contactShadow, this.isSoftwareGl);
          const gy = groundHeightAt(14, 54);
          mesh.position.set(14, gy, 54);
          mesh.rotation.y = -Math.PI / 2;
          this.scene.add(mesh);
          this.vehicles.push({
            id: `veh_base_${Date.now()}`,
            type: 'supercar',
            mesh,
            x: 14,
            y: gy,
            z: 54,
            yaw: -Math.PI / 2,
            speed: 0,
            vy: 0,
            color: 0x10b981,
            occupied: false,
          });
        }
        gameAudio.playCash();
        this.showToast('Rugved & Vinod Gang Base — Armor & Health Restocked, Syndicate Garage Ready!');
        this.emitHud();
        return;
      }
      if (nearLoc.kind === 'hospital') {
        this.health = this.maxHealth;
        this.cash = Math.max(0, this.cash - 200);
        gameAudio.playCash();
        this.showToast('City Care Hospital: Treated to 100% Health (-₹200)');
        this.emitHud();
        return;
      }
      if (nearLoc.kind.startsWith('heist_')) {
        const heist = HEISTS.find((h) => h.kind === nearLoc.kind);
        if (heist && (!this.activeMission || this.activeMission.id !== heist.id)) {
          this.startHeist(heist.id);
          return;
        }
      } else {
        this.modalCallback(nearLoc.kind);
        return;
      }
    }

    // Compare distance between nearest meetable person and nearest vehicle
    const person = this.findNearestMeetableNpc(4.2);
    const veh = this.findNearestVehicle(6.5);
    const dPerson = person ? Math.hypot(person.x - this.px, person.z - this.pz) : Infinity;
    const dVeh = veh ? Math.hypot(veh.x - this.px, veh.z - this.pz) : Infinity;

    if (person && (person.role === 'contact' || person.role === 'spouse' || dPerson <= dVeh)) {
      this.meetPerson(person);
      return;
    }

    if (veh) {
      this.enterVehicle(veh);
    }
  }

  private findNearestRaceHost(maxDist: number): NpcEntity | null {
    let best: NpcEntity | null = null;
    let bestD = maxDist;
    for (const npc of this.npcs) {
      if (!npc.raceId) continue;
      const d = Math.hypot(npc.x - this.px, npc.z - this.pz);
      if (d <= bestD) {
        bestD = d;
        best = npc;
      }
    }
    return best;
  }

  public startStreetRace(raceId: string) {
    const spec = STREET_RACES.find((r) => r.id === raceId);
    if (!spec) return;
    if (this.activeRace) {
      this.abortStreetRace(true);
    }
    this.raceResultsCard = null;
    this.dialogueCard = null;
    this.aiming = false;
    this.aimTargetLocked = false;
    if (this.ridingTrain) this.disembarkTrain();

    // Ensure player is in a fast road vehicle on the start grid
    const [hx, hz] = spec.hostPos;
    const [cp0x, cp0z] = spec.checkpoints[0];
    const startYaw = Math.atan2(cp0x - hx, cp0z - hz);

    let playerVeh = this.activeVehicle;
    if (
      !playerVeh ||
      playerVeh.type === 'helicopter' ||
      playerVeh.type === 'airplane' ||
      playerVeh.type === 'submarine' ||
      playerVeh.type === 'horse'
    ) {
      if (playerVeh) this.exitVehicle();
      const mesh = buildVehicleModel('supercar', 0xf59e0b, this.textures.contactShadow, this.isSoftwareGl);
      const gy = groundHeightAt(hx, hz);
      mesh.position.set(hx, gy, hz);
      mesh.rotation.y = startYaw;
      this.scene.add(mesh);
      playerVeh = {
        id: `race_player_${Date.now()}`,
        type: 'supercar',
        mesh,
        x: hx,
        y: gy,
        z: hz,
        yaw: startYaw,
        speed: 0,
        vy: 0,
        color: 0xf59e0b,
        occupied: false,
      };
      this.vehicles.push(playerVeh);
      this.enterVehicle(playerVeh);
    }

    // Place player vehicle neatly at Grid Slot #1 (slightly behind host & facing CP #1)
    const fwdX = Math.sin(startYaw);
    const fwdZ = Math.cos(startYaw);
    const rightX = Math.cos(startYaw);
    const rightZ = -Math.sin(startYaw);
    playerVeh.x = hx - fwdX * 3.5 - rightX * 1.9;
    playerVeh.z = hz - fwdZ * 3.5 - rightZ * 1.9;
    playerVeh.y = groundHeightAt(playerVeh.x, playerVeh.z);
    playerVeh.yaw = startYaw;
    playerVeh.speed = 0;
    playerVeh.mesh.position.set(playerVeh.x, playerVeh.y, playerVeh.z);
    playerVeh.mesh.rotation.y = startYaw;
    this.px = playerVeh.x;
    this.py = playerVeh.y;
    this.pz = playerVeh.z;
    this.camYaw = startYaw + Math.PI;

    // Spawn 3 AI Rival Racers on grid slots #2, #3, #4
    this.raceRivals = spec.rivals.map((rival, idx) => {
      const col = idx % 2 === 0 ? 1 : -1;
      const row = Math.floor((idx + 1) / 2);
      const rx = hx - fwdX * (3.5 + row * 5.2) + rightX * (1.9 * col);
      const rz = hz - fwdZ * (3.5 + row * 5.2) + rightZ * (1.9 * col);
      const ry = groundHeightAt(rx, rz);
      const mesh = buildVehicleModel(rival.vehicle, rival.color, this.textures.contactShadow, this.isSoftwareGl);
      mesh.position.set(rx, ry, rz);
      mesh.rotation.y = startYaw;
      this.scene.add(mesh);
      const veh: VehicleEntity = {
        id: `race_rival_${rival.id}_${Date.now()}`,
        type: rival.vehicle,
        mesh,
        x: rx,
        y: ry,
        z: rz,
        yaw: startYaw,
        speed: 0,
        vy: 0,
        color: rival.color,
        occupied: true,
      };
      this.vehicles.push(veh);
      return {
        spec: rival,
        veh,
        cpIdx: 0,
        distToNext: Math.hypot(cp0x - rx, cp0z - rz),
        finished: false,
        finishTimeSec: null,
        stuckTimer: 0,
      };
    });

    this.activeRace = {
      spec,
      phase: 'countdown',
      countdownSec: 3.0,
      goFlashSec: 0,
      elapsedSec: 0,
      timeRemainingSec: spec.timeLimitSec,
      playerCpIdx: 0,
      playerFinished: false,
      playerFinishTimeSec: null,
      lastBeepSec: 4,
    };

    this.raceCpMesh.position.set(cp0x, groundHeightAt(cp0x, cp0z) + 0.35, cp0z);
    this.raceCpMesh.visible = true;
    gameAudio.playRaceCountdown(false);
    this.showToast(`STREET RACE: ${spec.title} — Get Ready!`);
    this.emitHud();
  }

  public abortStreetRace(silent = false) {
    if (!this.activeRace) return;
    this.cleanupRaceRivals();
    this.raceCpMesh.visible = false;
    const title = this.activeRace.spec.title;
    this.activeRace = null;
    if (!silent) {
      this.showToast(`Left Street Race: ${title}`);
    }
    this.emitHud();
  }

  public dismissRaceResults() {
    this.raceResultsCard = null;
    this.emitHud();
  }

  private cleanupRaceRivals() {
    for (const r of this.raceRivals) {
      this.scene.remove(r.veh.mesh);
      this.disposeObject3D(r.veh.mesh);
      this.vehicles = this.vehicles.filter((v) => v !== r.veh);
    }
    this.raceRivals = [];
  }

  private findNearestMeetableNpc(maxDist: number): NpcEntity | null {
    let best: NpcEntity | null = null;
    let bestScore = Infinity;
    for (const npc of this.npcs) {
      if (npc.role === 'mafia' || npc.role === 'police') continue;
      const d = Math.hypot(npc.x - this.px, npc.z - this.pz);
      if (d <= maxDist) {
        const priorityBias =
          npc.role === 'contact' || npc.role === 'spouse' || npc.role === 'partner' ? -1.4 : 0;
        if (d + priorityBias < bestScore) {
          bestScore = d + priorityBias;
          best = npc;
        }
      }
    }
    return best;
  }

  private getNpcScheduleTag(npc: NpcEntity): string {
    if (npc.role === 'partner') return 'Co-Protagonist · Ally';
    if (npc.behaviorState === 'report_crime') return 'Calling 100 Police!';
    if (npc.behaviorState === 'flee') return 'Fleeing Danger';
    if (npc.behaviorState === 'cautious') return 'Cautious';
    if (npc.role === 'spouse') return 'Home & Family';
    if (npc.role === 'contact') return npc.raceId ? 'Street Race Host' : 'City Contact';
    const act = npc.scheduleActivity ?? this.resolveScheduleActivity(this.timeOfDay, npc.archetype);
    switch (act) {
      case 'sleeping':
        return 'Resting / Sleeping';
      case 'commute':
        return 'Morning Commute';
      case 'working':
        return 'On Work Shift';
      case 'eating':
        return 'Chai & Meal Break';
      case 'leisure':
      default:
        return 'Evening Stroll';
    }
  }

  private buildContextualNpcLine(npc: NpcEntity, stage: number): string {
    if (npc.role === 'partner') {
      if (this.wantedStars > 0) {
        return `Police heat is at ${this.wantedStars}★ — stick close, I’ll lay down cover fire!`;
      }
      if (this.activeTurfLabel) {
        return `We’re standing inside ${this.activeTurfLabel}. Keep your weapon ready or switch to me [Tab]!`;
      }
      if (stage % 2 === 0 && npc.greeting) return npc.greeting;
      const partnerLines =
        npc.partnerId === 'vinod'
          ? [
              'Ready whenever you want heavy punch power, faster sprint, or muscle-car acceleration [Tab]!',
              'I’ve got your six, Rugved. Let’s take a heist or shake down the docks together.',
            ]
          : [
              'I’ve tuned the comms and optics, Vinod. Switch to me [Tab] for quick reloads & wider aim-lock.',
              'Keep an eye on BKC and Worli Docks — rival syndicates get twitchy if you walk in armed.',
            ];
      return partnerLines[stage % partnerLines.length];
    }

    if (npc.role === 'contact' || npc.role === 'spouse') {
      if (stage % 2 === 0 && npc.greeting) return npc.greeting;
      const followUps = [
        npc.role === 'spouse'
          ? `Take care on the streets, ${this.characterId === 'rugved' ? 'Rugved' : 'Vinod'}. Let’s take an evening drive by Juhu Beach soon!`
          : 'Word in the city: check the BKC Cyber Express or Rugved City Tower if you want serious action.',
        npc.role === 'spouse'
          ? 'Everything at home is peaceful — watch out for Mumbai Police patrols around Nariman Core.'
          : 'Tip: You can tune your Syndicate Phone to Indian FM stations for RJ gossip and nonstop music!',
      ];
      return followUps[stage % followUps.length];
    }

    const act = npc.scheduleActivity ?? this.resolveScheduleActivity(this.timeOfDay, npc.archetype);
    const pName = this.characterId === 'rugved' ? 'Rugved bhai' : 'Vinod bhai';

    if (this.wantedStars >= 2) {
      const wantedLines = [
        `Whoa, ${pName}! Police sirens are echoing all over town — lay low outside the patrol perimeter!`,
        'Please don’t drag a shootout into our neighborhood! Cops are sweeping every junction.',
      ];
      return wantedLines[stage % wantedLines.length];
    }

    if (this.weaponId !== 'fists') {
      const armedLines = [
        'Easy there with that weapon! Put it away before someone dials 100 on their phone.',
        'Hey, keep that barrel pointed away from us — folks around here are already nervous!',
      ];
      return armedLines[stage % armedLines.length];
    }

    if (stage === 0) {
      if (act === 'sleeping') {
        return `Yawn... long shift today, ${pName}. Just heading back to rest before sunrise.`;
      }
      if (act === 'eating') {
        return 'Grabbing hot vada pav and cutting masala chai on my break — nothing beats Mumbai street food!';
      }
      if (act === 'commute') {
        return 'Trying to beat the morning rush to work! Central Express and Kaali-Peeli taxis are packed.';
      }
      if (act === 'leisure') {
        return 'Finally clocked out for the evening! The neon lights and ocean breeze feel unreal tonight.';
      }
      if (npc.greeting) return npc.greeting;
    }

    const rumors = [
      `Heard Vikram & Aryan are hosting high-stakes Street Races with ₹5,500–₹9,500 payouts across Juhu and BKC!`,
      `Have you seen Rugved City Tower glowing? Huge LED screen up there — whole city talks about it!`,
      `Listening to ${gameAudio.getCurrentStation().freq} ${gameAudio.getCurrentStation().name} on my walk today — RJ banter keeps me laughing!`,
      `Stay smart around Reserve Bank and Military Base — witnesses here call 100 fast if shots ring out!`,
    ];
    return rumors[(stage + Math.abs(Math.round(npc.homeX))) % rumors.length];
  }

  private meetPerson(npc: NpcEntity) {
    npc.yaw = Math.atan2(this.px - npc.x, this.pz - npc.z);
    npc.waveTimer = 2.0;
    npc.conversationStage = (npc.conversationStage ?? 0);
    gameAudio.playGreet();

    let bonusStr: string | undefined;
    if (!npc.met) {
      npc.met = true;
      this.peopleMetCount += 1;
      if (npc.role === 'pedestrian') {
        this.advanceDailyMission('meet_citizens', 1);
      }
      if (npc.bonusCash && npc.bonusCash > 0) {
        this.cash += npc.bonusCash;
        bonusStr = `+₹${npc.bonusCash.toLocaleString()}`;
        gameAudio.playCash();
        this.saveGame();
      } else if (npc.bonusHp && npc.bonusHp > 0) {
        this.health = Math.min(this.maxHealth, this.health + npc.bonusHp);
        bonusStr = `+${npc.bonusHp} HP`;
      } else if (npc.role === 'spouse') {
        if (this.characterId === 'rugved') {
          this.relationshipRugved = Math.min(100, this.relationshipRugved + 5);
        } else {
          this.relationshipVinod = Math.min(100, this.relationshipVinod + 5);
        }
        bonusStr = '+5% Bond';
      }
    }

    const text = this.buildContextualNpcLine(npc, npc.conversationStage);
    npc.conversationStage = (npc.conversationStage + 1) % 4;

    this.dialogueCard = {
      npcId: npc.id,
      name: npc.name || 'Mumbai Citizen',
      role: npc.roleTitle || 'City Local',
      scheduleTag: this.getNpcScheduleTag(npc),
      text,
      bonus: bonusStr,
      canContinue: true,
    };
    this.dialogueTimer = 7.0;
    this.emitHud();
  }

  public continueNpcDialogue() {
    if (!this.dialogueCard?.npcId) return;
    const npc = this.npcs.find((n) => n.id === this.dialogueCard?.npcId);
    if (!npc) {
      this.dismissDialogue();
      return;
    }
    this.meetPerson(npc);
  }

  public replayDialogueAudio() {
    if (!this.dialogueCard?.audioSample) return;
    gameAudio.unlock();
    gameAudio.playLocalizedDialogueSample(this.dialogueCard.audioSample);
    this.dialogueTimer = Math.max(this.dialogueTimer, 5.2);
  }

  public dismissDialogue() {
    this.dialogueCard = null;
    this.dialogueTimer = 0;
    gameAudio.stopDialogueSample();
    this.emitHud();
  }

  private triggerWitnessCrimeReport(originX: number, originZ: number, crimeLabel: string) {
    let witnessAssigned = false;
    let panickingCount = 0;
    for (const npc of this.npcs) {
      if (npc.role !== 'pedestrian') continue;
      const nd = Math.hypot(npc.x - originX, npc.z - originZ);
      if (nd < 36) {
        // Nearest witness between 9m..28m dials 100 Police; closer ones flee in panic!
        if (!witnessAssigned && nd >= 8 && nd <= 28 && npc.behaviorState !== 'report_crime') {
          witnessAssigned = true;
          npc.behaviorState = 'report_crime';
          npc.crimeReportTimer = 2.9;
          npc.panicTimer = 0;
          npc.yaw = Math.atan2(originX - npc.x, originZ - npc.z);
        } else {
          npc.panicTimer = 6.5;
          npc.behaviorState = 'flee';
          panickingCount += 1;
        }
      }
    }
    if (witnessAssigned && this.witnessToastCooldown <= 0) {
      this.witnessToastCooldown = 7.5;
      this.showToast(`Witness spotted ${crimeLabel} — Dialing 100 Police! (${panickingCount} fleeing)`);
    }
    this.alertPoliceAndRivalsNearby(originX, originZ, 'player', crimeLabel);
  }

  private alertPoliceAndRivalsNearby(
    x: number,
    z: number,
    source: 'player' | 'mafia' | 'explosion',
    reason: string,
  ) {
    this.lastCrimeX = x;
    this.lastCrimeZ = z;
    let copsAlerted = 0;

    for (const npc of this.npcs) {
      const dist = Math.hypot(npc.x - x, npc.z - z);
      if (npc.role === 'police' && dist < 72) {
        if (npc.aiState !== 'engage' && npc.aiState !== 'pursue') {
          npc.aiState = 'investigate';
          npc.investigateX = x;
          npc.investigateZ = z;
          npc.aiTimer = 8.5;
          copsAlerted += 1;
        }
        if ((source === 'player' || source === 'explosion') && dist < 34 && this.wantedStars === 0) {
          this.addWanted(1);
        }
      } else if (npc.role === 'mafia' && dist < 40) {
        npc.aiState = 'engage';
        npc.investigateX = x;
        npc.investigateZ = z;
        npc.aiTimer = 10.0;
        if (source === 'player') {
          npc.targetIsPlayer = true;
        }
      }
    }

    if (copsAlerted > 0 && this.policeDispatchCooldown <= 0 && (source === 'player' || source === 'explosion')) {
      this.policeDispatchCooldown = 11;
      this.showToast(`Mumbai Police Dispatch: Units responding to ${reason}`);
    }
  }

  private enterVehicle(veh: VehicleEntity) {
    this.aiming = false;
    this.aimTargetLocked = false;
    const wasTraffic = Boolean(veh.isTraffic);
    veh.occupied = true;
    veh.isTraffic = false;
    veh.doorOpen = true;
    window.setTimeout(() => {
      if (this.activeVehicle === veh) veh.doorOpen = false;
    }, 650);
    this.activeVehicle = veh;
    this.playerMesh.visible = false;
    gameAudio.playClick();
    if (wasTraffic) {
      this.triggerWitnessCrimeReport(veh.x, veh.z, 'vehicle hijacking');
    }
    if (
      !this.activeRace &&
      !veh.deliveredByPhone &&
      !veh.hijackCounted &&
      (veh.type === 'supercar' || veh.type === 'muscle')
    ) {
      veh.hijackCounted = true;
      this.advanceDailyMission('hijack_luxury', 1);
    }
    const squadCount = this.npcs.filter((n) => n.role === 'ally').length;
    this.showToast(
      squadCount > 0
        ? `Entered ${VEHICLE_LABELS[veh.type]} — Gang squad boarding for drive-by!`
        : `Entered ${VEHICLE_LABELS[veh.type]}`,
    );
    this.emitHud();
  }

  private exitVehicle() {
    if (!this.activeVehicle) return;
    const v = this.activeVehicle;
    v.occupied = false;
    v.speed = 0;
    v.braking = false;
    v.doorOpen = true;
    window.setTimeout(() => {
      if (!v.occupied) v.doorOpen = false;
    }, 950);
    const [exitX, exitZ] = this.resolveBuildingOverlap(
      v.x - Math.cos(v.yaw) * 2.4,
      v.z + Math.sin(v.yaw) * 2.4,
      0.55,
    );
    this.px = exitX;
    this.pz = exitZ;
    this.py = Math.max(WATER_LEVEL, groundHeightAt(this.px, this.pz));
    this.activeVehicle = null;
    if (this.cameraMode === 'hood') {
      this.cameraMode = 'chase';
    }
    this.playerMesh.visible = true;
    this.playerMesh.position.set(this.px, this.py, this.pz);

    // Unboard all gang members cleanly around the car
    let unboardIdx = 0;
    for (const npc of this.npcs) {
      if (npc.role === 'ally' && npc.boardedVehicleId === v.id) {
        npc.boardedVehicleId = null;
        npc.mesh.visible = true;
        const side = unboardIdx % 2 === 0 ? 1 : -1;
        const back = Math.floor(unboardIdx / 2) * 1.6;
        npc.x = v.x + Math.cos(v.yaw) * (2.2 * side) - Math.sin(v.yaw) * back;
        npc.z = v.z - Math.sin(v.yaw) * (2.2 * side) - Math.cos(v.yaw) * back;
        npc.y = Math.max(WATER_LEVEL, groundHeightAt(npc.x, npc.z));
        npc.mesh.position.set(npc.x, npc.y, npc.z);
        unboardIdx += 1;
      }
    }

    gameAudio.playClick();
    this.emitHud();
  }

  public triggerDriveByFire() {
    if (!this.activeVehicle || this.paused || this.fireCooldown > 0 || this.reloadTimer > 0) return;
    const activeWeapon = this.weaponId === 'fists' ? 'pistol' : this.weaponId;
    const spec = WEAPONS[activeWeapon];
    const upgStats = getUpgradedWeaponStats(activeWeapon, this.weaponUpgrades[activeWeapon]);
    if (this.weaponAmmo[activeWeapon] <= 0) {
      gameAudio.playDryFire();
      this.reloadWeapon(activeWeapon);
      return;
    }
    this.weaponAmmo[activeWeapon] = Math.max(0, this.weaponAmmo[activeWeapon] - 1);
    this.fireCooldown = Math.max(0.16, spec.fireRate);
    const dmgLevel = this.weaponUpgrades[activeWeapon]?.damageLevel ?? 0;
    gameAudio.playShot(activeWeapon, 1 + dmgLevel * 0.08);
    const isSniper = activeWeapon === 'sniper';
    const isRifle = activeWeapon === 'rifle';
    this.triggerCameraShake({
      trauma: (isSniper ? 0.56 : isRifle ? 0.31 : 0.17) + dmgLevel * 0.022,
      pitchKick: (isSniper ? 0.036 : isRifle ? 0.016 : 0.01) + dmgLevel * 0.002,
      rollKick: (Math.random() - 0.5) * (isSniper ? 0.032 : isRifle ? 0.016 : 0.008),
      fovKick: isSniper ? 2.4 : isRifle ? 0.85 : 0.35,
      freq: isSniper ? 38 : isRifle ? 56 : 62,
    });

    // Aim at closest hostile within 42m, otherwise along camera view
    let shootYaw = this.camYaw + Math.PI;
    let bestTarget: NpcEntity | null = null;
    let bestDist = 42;
    for (const npc of this.npcs) {
      if (npc.role === 'mafia' || (npc.role === 'police' && this.wantedStars > 0)) {
        const d = Math.hypot(npc.x - this.px, npc.z - this.pz);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = npc;
        }
      }
    }
    if (bestTarget) {
      shootYaw = Math.atan2(bestTarget.x - this.px, bestTarget.z - this.pz);
    }

    const dirX = Math.sin(shootYaw);
    const dirZ = Math.cos(shootYaw);
    const tracerMesh = new THREE.Mesh(
      this.driveByBulletGeo,
      new THREE.MeshBasicMaterial({ color: spec.color }),
    );
    tracerMesh.position.set(this.px + dirX * 1.4, this.py + 1.25, this.pz + dirZ * 1.4);
    tracerMesh.rotation.y = shootYaw;
    this.scene.add(tracerMesh);
    this.bullets.push({
      mesh: tracerMesh,
      x: tracerMesh.position.x,
      y: tracerMesh.position.y,
      z: tracerMesh.position.z,
      vx: dirX * 98,
      vy: 0,
      vz: dirZ * 98,
      life: spec.range / 98,
      fromPlayer: true,
      damage: upgStats.damage,
    });
  }

  private findNearestVehicle(maxDist: number): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      if (v.occupied) continue;
      const d = Math.hypot(v.x - this.px, v.z - this.pz);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private findNearestLocation() {
    for (const loc of WORLD_LOCATIONS) {
      const d = Math.hypot(loc.x - this.px, loc.z - this.pz);
      if (d <= loc.radius) return loc;
    }
    return null;
  }

  private findAimLockedTarget(): NpcEntity | null {
    const viewYaw = this.camYaw + Math.PI;
    const viewDx = Math.sin(viewYaw);
    const viewDz = Math.cos(viewYaw);
    const maxRange = WEAPONS[this.weaponId].range;
    const ctrl = CHARACTERS[this.characterId].controllerStats;
    let best: NpcEntity | null = null;
    let bestScore = Infinity;
    for (const npc of this.npcs) {
      if (
        npc.role === 'spouse' ||
        npc.role === 'ally' ||
        npc.role === 'contact' ||
        npc.role === 'partner'
      ) {
        continue;
      }
      if (npc.role === 'pedestrian' && !this.aiming) continue;
      const dx = npc.x - this.px;
      const dz = npc.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.5 || dist > maxRange) continue;
      const dot = (dx * viewDx + dz * viewDz) / dist;
      const minCos = (this.aiming ? 0.88 : 0.94) - ctrl.aimLockCosBonus;
      if (dot < minCos) continue;
      const hostileBoost = npc.role === 'mafia' || (npc.role === 'police' && this.wantedStars > 0) ? 0.55 : 1.0;
      const score = dist * hostileBoost * (2 - dot);
      if (score < bestScore) {
        bestScore = score;
        best = npc;
      }
    }
    return best;
  }

  public tryFireWeapon() {
    if (this.fireCooldown > 0 || this.activeVehicle || this.paused || this.reloadTimer > 0) return;
    const spec = WEAPONS[this.weaponId];
    const upgStats = getUpgradedWeaponStats(this.weaponId, this.weaponUpgrades[this.weaponId]);
    if (this.weaponId !== 'fists') {
      if (this.weaponAmmo[this.weaponId] <= 0) {
        this.fireCooldown = 0.22;
        gameAudio.playDryFire();
        this.reloadWeapon(this.weaponId);
        return;
      }
      this.weaponAmmo[this.weaponId] = Math.max(0, this.weaponAmmo[this.weaponId] - 1);
    }
    const dmgLevel = this.weaponUpgrades[this.weaponId]?.damageLevel ?? 0;
    this.fireCooldown = spec.fireRate;
    this.weaponAimHoldTimer = 0.85;
    gameAudio.playShot(this.weaponId, 1 + dmgLevel * 0.08);

    // Direction away from camera, with ADS target lock assist when Aim is active
    let shootYaw = this.camYaw + Math.PI;
    if (this.aiming && this.weaponId !== 'fists') {
      const lockNpc = this.findAimLockedTarget();
      if (lockNpc) {
        shootYaw = Math.atan2(lockNpc.x - this.px, lockNpc.z - this.pz);
      }
    }
    this.pyaw = shootYaw;

    const dirX = Math.sin(shootYaw);
    const dirZ = Math.cos(shootYaw);

    if (this.weaponId === 'fists') {
      this.meleePunchTimer = 0.28;
      this.weaponRecoilVel += 6.5;
      this.triggerCameraShake({
        trauma: 0.16,
        pitchKick: 0.006,
        rollKick: (Math.random() - 0.5) * 0.014,
        freq: 52,
      });
      const meleeDmg = Math.round(
        upgStats.damage * CHARACTERS[this.characterId].controllerStats.meleeDamageMult,
      );
      // Melee hit check
      for (const npc of this.npcs) {
        if (
          npc.role === 'spouse' ||
          npc.role === 'ally' ||
          npc.role === 'partner' ||
          npc.role === 'contact'
        ) {
          continue;
        }
        if (Math.hypot(npc.x - this.px, npc.z - this.pz) < 3.4) {
          this.damageNpc(npc, meleeDmg);
        }
      }
      return;
    }

    const isSniper = this.weaponId === 'sniper';
    const isRifle = this.weaponId === 'rifle';
    const aimStabilize = this.aiming ? 0.55 : 1.0;
    const recoilKick = (isSniper ? 1.32 : isRifle ? 0.82 : 0.55) * aimStabilize;
    this.weaponRecoil = Math.min(1.5, this.weaponRecoil + recoilKick * 0.45);
    this.weaponRecoilVel += recoilKick * 12;
    this.muzzleFlashTimer = isSniper ? 0.085 : 0.055;
    this.triggerCameraShake({
      trauma: ((isSniper ? 0.62 : isRifle ? 0.34 : 0.19) + dmgLevel * 0.025) * aimStabilize,
      pitchKick: ((isSniper ? 0.044 : isRifle ? 0.018 : 0.011) + dmgLevel * 0.0025) * aimStabilize,
      rollKick: (Math.random() - 0.5) * (isSniper ? 0.038 : isRifle ? 0.019 : 0.009) * aimStabilize,
      fovKick: (isSniper ? 2.8 : isRifle ? 0.95 : 0.4) * aimStabilize,
      freq: isSniper ? 38 : isRifle ? 56 : 64,
    });

    // Nearby pedestrians, Mumbai Police & rival gang react to gunfire!
    this.triggerWitnessCrimeReport(this.px, this.pz, 'gunfire');

    const tracerMesh = new THREE.Mesh(
      this.playerBulletGeo,
      new THREE.MeshBasicMaterial({ color: spec.color }),
    );
    tracerMesh.position.set(this.px + dirX * 0.8, this.py + 1.35, this.pz + dirZ * 0.8);
    tracerMesh.rotation.y = shootYaw;
    this.scene.add(tracerMesh);

    this.bullets.push({
      mesh: tracerMesh,
      x: tracerMesh.position.x,
      y: tracerMesh.position.y,
      z: tracerMesh.position.z,
      vx: dirX * 95,
      vy: 0,
      vz: dirZ * 95,
      life: spec.range / 95,
      fromPlayer: true,
      damage: upgStats.damage,
    });
  }

  private damageNpc(
    npc: NpcEntity,
    dmg: number,
    attackerRole?: NpcEntity['role'],
    shooterId?: string,
  ) {
    if (npc.role === 'partner' || npc.role === 'contact' || npc.role === 'spouse') return;
    npc.hp -= dmg;
    npc.hitFlashTimer = 0.12;
    const isDirectPlayerHit = !attackerRole;
    const fromPlayerSide = isDirectPlayerHit || attackerRole === 'ally' || attackerRole === 'partner';
    if (isDirectPlayerHit) {
      this.hitstopTimer = 0.035;
      gameAudio.playImpact();
    }
    this.spawnSparks(npc.x, npc.y + 1.2, npc.z, 0xfbbf24);

    if (attackerRole === 'ally' && shooterId) {
      const shooter = this.npcs.find((n) => n.id === shooterId);
      if (shooter) {
        this.grantAllyLoyaltyXp(shooter, 4);
      }
    }

    if (isDirectPlayerHit && (npc.role === 'pedestrian' || npc.role === 'police')) {
      this.addWanted(1);
      if (npc.role === 'pedestrian') {
        this.triggerWitnessCrimeReport(npc.x, npc.z, 'street assault');
      } else {
        this.alertPoliceAndRivalsNearby(npc.x, npc.z, 'player', 'officer assault');
      }
    }

    if (npc.role === 'mafia') {
      npc.aiState = 'engage';
      npc.aiTimer = 11;
      npc.targetIsPlayer = fromPlayerSide;
      for (const allyG of this.npcs) {
        if (allyG.role === 'mafia' && Math.hypot(allyG.x - npc.x, allyG.z - npc.z) < 28) {
          allyG.aiState = 'engage';
          allyG.aiTimer = 11;
          allyG.investigateX = npc.x;
          allyG.investigateZ = npc.z;
          if (fromPlayerSide) allyG.targetIsPlayer = true;
        }
      }
      if (fromPlayerSide) {
        this.alertPoliceAndRivalsNearby(npc.x, npc.z, 'mafia', 'gang firefight');
      }
    } else if (npc.role === 'police') {
      npc.aiState = 'engage';
      npc.aiTimer = 12;
      if (attackerRole === 'mafia') {
        for (const cop of this.npcs) {
          if (cop.role === 'police' && Math.hypot(cop.x - npc.x, cop.z - npc.z) < 36) {
            cop.aiState = 'engage';
            cop.investigateX = npc.x;
            cop.investigateZ = npc.z;
            cop.aiTimer = 10;
          }
        }
      }
    }

    if (npc.hp <= 0) {
      this.scene.remove(npc.mesh);
      this.disposeObject3D(npc.mesh);
      this.npcs = this.npcs.filter((n) => n !== npc);
      if (npc.role === 'ally') {
        this.reindexSquadFormation();
        if (npc.isRecruit) {
          this.showToast(
            `${npc.name || 'Recruit'} (Lv.${npc.loyaltyLevel ?? 1}) fell in battle!`,
          );
        } else if (npc.isCrew) {
          const anyCrewLeft = this.npcs.some((n) => n.role === 'ally' && n.isCrew);
          if (!anyCrewLeft) {
            this.crewActive = false;
          }
          this.showToast(`${npc.name || 'Crew'} went down in the firefight!`);
        }
      }
      if (attackerRole === 'ally' && shooterId) {
        const shooter = this.npcs.find((n) => n.id === shooterId);
        if (shooter) {
          shooter.killsCount = (shooter.killsCount ?? 0) + 1;
          this.grantAllyLoyaltyXp(shooter, 22);
        }
      }
      if (fromPlayerSide) {
        const drop = npc.role === 'mafia' ? 950 : npc.role === 'police' ? 400 : 180;
        this.cash += drop;
        gameAudio.playCash();
        this.saveGame();
        this.showToast(`Target Neutralized! +₹${drop}`);
        if (npc.role === 'mafia') {
          this.advanceDailyMission('neutralize_rivals', 1);
        }
      }
    }
  }

  private spawnSparks(x: number, y: number, z: number, color: number, count = 6, spread = 9) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        this.sparkGeo,
        new THREE.MeshBasicMaterial({ color }),
      );
      m.position.set(x, y, z);
      this.scene.add(m);
      this.sparks.push({
        mesh: m,
        vx: (Math.random() - 0.5) * spread,
        vy: 2 + Math.random() * (spread * 0.65),
        vz: (Math.random() - 0.5) * spread,
        life: 0.32 + Math.random() * 0.18,
      });
    }
  }

  private triggerCameraShake(opts: {
    trauma: number;
    pitchKick?: number;
    rollKick?: number;
    fovKick?: number;
    freq?: number;
    originX?: number;
    originZ?: number;
    falloff?: number;
  }) {
    let atten = 1;
    if (opts.originX !== undefined && opts.originZ !== undefined) {
      const dist = Math.hypot(opts.originX - this.px, opts.originZ - this.pz);
      const falloff = opts.falloff ?? 36;
      atten = 1 / (1 + Math.pow(dist / falloff, 1.6));
      if (atten < 0.04) return;
    }

    const addTrauma = opts.trauma * atten;
    this.camShake = Math.min(1, this.camShake + addTrauma * (1 - this.camShake * 0.35));
    if (opts.pitchKick) {
      this.camRecoilPitch = THREE.MathUtils.clamp(
        this.camRecoilPitch + opts.pitchKick * atten,
        -0.06,
        0.09,
      );
    }
    if (opts.rollKick) {
      this.camShakeAngle = THREE.MathUtils.clamp(
        this.camShakeAngle + opts.rollKick * atten,
        -0.11,
        0.11,
      );
    }
    if (opts.fovKick) {
      this.camFovKick = THREE.MathUtils.clamp(
        this.camFovKick + opts.fovKick * atten,
        -4.5,
        5.5,
      );
    }
    if (opts.freq) {
      this.camShakeFreq = THREE.MathUtils.lerp(this.camShakeFreq, opts.freq, 0.72);
    }
  }

  private getVehicleMaxHp(type: VehicleType): number {
    if (type === 'bus') return 260;
    if (type === 'suv' || type === 'police') return 210;
    if (type === 'helicopter' || type === 'airplane' || type === 'submarine') return 220;
    if (type === 'sedan' || type === 'taxi') return 170;
    if (type === 'supercar' || type === 'muscle') return 155;
    if (type === 'autorickshaw' || type === 'bike') return 110;
    return 140;
  }

  private spawnExplosion(x: number, y: number, z: number, intensity = 1, toast?: string) {
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfdba74,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const coreMesh = new THREE.Mesh(_expCoreGeo, coreMat);
    const outerMesh = new THREE.Mesh(_expOuterGeo, outerMat);
    const ringMesh = new THREE.Mesh(_expRingGeo, ringMat);
    coreMesh.position.set(x, y + 0.5, z);
    outerMesh.position.set(x, y + 0.4, z);
    ringMesh.position.set(x, Math.max(WATER_LEVEL + 0.08, groundHeightAt(x, z) + 0.14), z);
    ringMesh.rotation.x = -Math.PI / 2;

    this.scene.add(coreMesh, outerMesh, ringMesh);
    this.explosions.push({
      coreMesh,
      outerMesh,
      ringMesh,
      coreMat,
      outerMat,
      ringMat,
      elapsed: 0,
      duration: 0.65 + intensity * 0.25,
      intensity,
    });

    const dist = Math.hypot(x - this.px, z - this.pz);
    gameAudio.playExplosion(dist);
    this.spawnSparks(x, y + 0.8, z, 0xf97316, Math.round(14 * intensity), 16 * intensity);
    this.spawnSparks(x, y + 1.0, z, 0xfef08a, Math.round(8 * intensity), 12 * intensity);

    this.triggerCameraShake({
      trauma: 0.86 * intensity,
      pitchKick: 0.042 * intensity,
      rollKick: (Math.random() > 0.5 ? 1 : -1) * (0.045 + Math.random() * 0.03) * intensity,
      fovKick: 3.8 * intensity,
      freq: 22,
      originX: x,
      originZ: z,
      falloff: 46,
    });

    // Nearby blast shockwave damage to player, NPCs & panic
    if (dist < 11 * intensity) {
      const blastFalloff = 1 - dist / (11 * intensity);
      this.applyPlayerDamage(Math.round(36 * blastFalloff * intensity));
    }
    this.triggerWitnessCrimeReport(x, z, 'vehicle explosion');
    this.alertPoliceAndRivalsNearby(x, z, 'explosion', 'explosion');
    for (let ni = this.npcs.length - 1; ni >= 0; ni--) {
      const npc = this.npcs[ni];
      const nd = Math.hypot(npc.x - x, npc.z - z);
      if (
        npc.role !== 'spouse' &&
        npc.role !== 'ally' &&
        npc.role !== 'partner' &&
        npc.role !== 'contact' &&
        nd < 10 * intensity
      ) {
        this.damageNpc(npc, Math.round(140 * (1 - nd / (10 * intensity))));
      }
    }

    if (toast) {
      this.showToast(toast);
    }
  }

  private damageVehicle(v: VehicleEntity, dmg: number) {
    if (v.destroyed || v.type === 'horse') return;
    const maxHp = v.maxHp ?? this.getVehicleMaxHp(v.type);
    v.maxHp = maxHp;
    v.hp = (v.hp ?? maxHp) - dmg;
    if (v.hp <= 0) {
      this.explodeVehicle(v);
    }
  }

  private explodeVehicle(v: VehicleEntity) {
    if (v.destroyed) return;
    v.destroyed = true;
    const ex = v.x;
    const ey = v.y;
    const ez = v.z;
    const label = VEHICLE_LABELS[v.type];

    if (this.activeVehicle === v) {
      this.exitVehicle();
      this.py = Math.max(this.py, groundHeightAt(this.px, this.pz) + 0.6);
      this.pvy = 6.5;
      this.onGround = false;
    }

    // Clear crew boarded in this vehicle if any
    for (const npc of this.npcs) {
      if (npc.boardedVehicleId === v.id) {
        npc.boardedVehicleId = null;
        npc.mesh.visible = true;
      }
    }

    this.scene.remove(v.mesh);
    this.disposeObject3D(v.mesh);
    this.vehicles = this.vehicles.filter((item) => item !== v);

    this.addWanted(1);
    this.spawnExplosion(ex, ey + 0.6, ez, v.type === 'bus' || v.type === 'airplane' ? 1.35 : 1.1, `${label} Exploded!`);
  }

  private addWanted(stars: number) {
    const prev = this.wantedStars;
    this.wantedStars = Math.min(5, this.wantedStars + stars);
    this.peakWantedDuringPursuit = Math.max(this.peakWantedDuringPursuit, this.wantedStars);
    this.wantedDecayTotal = 18;
    this.wantedDecayTimer = this.wantedDecayTotal;
    this.pursuitIntensity = Math.max(
      this.pursuitIntensity,
      Math.min(100, this.wantedStars * 20),
    );
    this.pursuitStatus = 'active';
    if (this.wantedStars > prev) {
      // Spawn police unit nearby (~24m away so active pursuit begins immediately)
      const policeCount = this.npcs.filter((n) => n.role === 'police').length;
      if (policeCount < this.wantedStars * 2 + 2) {
        const ang = Math.random() * Math.PI * 2;
        const sx = THREE.MathUtils.clamp(this.px + Math.cos(ang) * 24, -140, 85);
        const sz = THREE.MathUtils.clamp(this.pz + Math.sin(ang) * 24, -120, 85);
        this.spawnNpc('police', sx, sz, {
          jacketColor: 0x1d4ed8,
          pantsColor: 0x172554,
          skinColor: 0xc4885a,
          isPolice: true,
        });
      }
    }
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    this.toastTimer = 4.2;
  }

  // ==================== MAIN SIMULATION LOOP ====================

  private tick = () => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.1); // Clamped frame delta (consistent speed on all frame rates)

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
    } else if (this.showroomMode !== 'none') {
      this.updateShowroomCamera(dt);
      this.updateWorldAnimations(dt);
    } else if (this.phase === 'title') {
      this.updateTitleCamera(dt);
      this.updateWorldAnimations(dt);
    } else if (!this.paused) {
      this.updatePlayerOrVehicle(dt);
      this.updateTrafficAndNpcs(dt);
      this.updateProjectilesAndSparks(dt);
      this.updateMissionsAndEconomy(dt);
      this.updateWorldAnimations(dt);
      this.updatePlayCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);

    // Software WebGL loop pacing per Three.js skill
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateShowroomCamera(dt: number) {
    this.showroomAngle += dt * 0.45;
    // Rotate player slowly in 3D showroom so user sees full outfit, hair, beard & gun
    this.playerMesh.rotation.y = this.pyaw + Math.sin(this.showroomAngle) * 0.65;
    const dist = this.showroomMode === 'barbershop' ? 2.15 : 3.2;
    const height = this.showroomMode === 'barbershop' ? 1.78 : 1.35;
    const fwdX = Math.sin(this.pyaw);
    const fwdZ = Math.cos(this.pyaw);
    const rightX = Math.cos(this.pyaw);
    const rightZ = -Math.sin(this.pyaw);

    // Offset slightly right so the character sits cleanly on the left side of screen while right drawer is open
    _camDesired.set(
      this.px + fwdX * dist + rightX * 0.55,
      this.py + height,
      this.pz + fwdZ * dist + rightZ * 0.55,
    );
    this.camera.position.lerp(_camDesired, 1 - Math.exp(-8 * dt));
    _lookTarget.set(
      this.px + rightX * 0.45,
      this.py + (this.showroomMode === 'barbershop' ? 1.7 : 1.15),
      this.pz + rightZ * 0.45,
    );
    this.camera.lookAt(_lookTarget);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateTitleCamera(dt: number) {
    this.titleOrbitAngle += dt * 0.14;
    const r = 82;
    this.camera.position.set(
      Math.cos(this.titleOrbitAngle) * r - 24,
      40 + Math.sin(this.titleOrbitAngle * 0.5) * 8,
      Math.sin(this.titleOrbitAngle) * r - 24,
    );
    this.camera.lookAt(-12, 12, -32);
  }

  private updateWorldAnimations(dt: number) {
    // 1. Express train moving along tracks with scheduled station stops
    if (this.trainGroup) {
      if (this.trainStopTimer > 0) {
        this.trainStopTimer -= dt;
      } else {
        this.trainX += dt * 15;
        if (this.trainX > 85) {
          this.trainX = -230;
          this.lastTrainStationStop = '';
        }
        for (const st of RAILWAY_STATIONS) {
          if (Math.abs(this.trainX - st.x) < 0.9 && this.lastTrainStationStop !== st.id) {
            this.trainStopTimer = 3.8;
            this.lastTrainStationStop = st.id;
            if (this.ridingTrain || Math.hypot(this.px - st.x, this.pz - 86) < 42) {
              gameAudio.playTrainWhistle();
              if (this.ridingTrain) {
                this.showToast(`Express Train stopped at ${st.name}`);
              }
            }
            break;
          }
        }
      }
      this.trainGroup.position.x = this.trainX;
      if (this.ridingTrain) {
        this.px = this.trainX;
        this.pz = 86;
        this.py = 3.2;
      }
    }

    // 2. Overhead Commercial Airliner sweep over Airport & Bay
    if (this.ambientAirliner) {
      const t = this.clock.elapsedTime * 0.14;
      const ax = Math.cos(t) * 110 + 10;
      const az = Math.sin(t) * 48 - 115;
      const dx = -Math.sin(t) * 110;
      const dz = Math.cos(t) * 48;
      this.ambientAirliner.position.set(ax, 34 + Math.sin(t * 2) * 2.5, az);
      this.ambientAirliner.rotation.y = Math.atan2(dx, dz);
      this.ambientAirliner.rotation.z = -0.18;
    }

    // 3. Cycling 3-Bulb City Traffic Signals (16s cycle: NS Green -> Amber -> EW Green -> Amber)
    if (this.trafficSignals.length > 0) {
      this.trafficCycleTimer = (this.trafficCycleTimer + dt) % 16;
      const c = this.trafficCycleTimer;
      const nsState: 'green' | 'amber' | 'red' =
        c < 6.5 ? 'green' : c < 8 ? 'amber' : 'red';
      for (const sig of this.trafficSignals) {
        sig.greenMat.emissiveIntensity = nsState === 'green' ? 2.2 : 0.15;
        sig.amberMat.emissiveIntensity = nsState === 'amber' ? 2.2 : 0.15;
        sig.redMat.emissiveIntensity = nsState === 'red' ? 2.2 : 0.15;
      }
    }

    // 4. Taxi beacon + waving hailing passenger
    if (this.taxiBeacon && this.taxiBeacon.visible) {
      this.taxiBeacon.rotation.z += dt * 2.2;
    }
    if (this.taxiPassengerMesh && this.taxiPassengerMesh.visible) {
      const rightArm = this.taxiPassengerMesh.userData.rightArm as THREE.Object3D | undefined;
      if (rightArm) {
        rightArm.rotation.x = -2.3 + Math.sin(this.clock.elapsedTime * 11) * 0.45;
      }
      this.taxiPassengerMesh.rotation.y = Math.atan2(
        this.px - this.taxiPassengerMesh.position.x,
        this.pz - this.taxiPassengerMesh.position.z,
      );
    }

    // Military radar dish spin
    if (this.radarDish) {
      this.radarDish.rotation.y += dt * 1.1;
    }
    // Barbershop 3D pole spin
    if (this.barberPole) {
      this.barberPole.rotation.y += dt * 3.8;
    }
    // Coastal Juhu Ferris Wheel gentle rotation
    if (this.ferrisWheel) {
      this.ferrisWheel.rotation.z += dt * 0.22;
    }
    // Royal Grand Theater floating orbs & twinkling starry dome
    if (this.theaterRig) {
      const t = this.clock.elapsedTime;
      this.theaterRig.mainOrb.position.y = 2.75 + Math.sin(t * 2.0) * 0.16;
      this.theaterRig.mainOrb.rotation.y += dt * 0.8;
      this.theaterRig.mainOrb.rotation.x += dt * 0.35;
      this.theaterRig.sideOrbs.forEach((orb, idx) => {
        orb.position.y = 1.9 + Math.cos(t * 2.4 + idx * 2.1) * 0.2;
        orb.rotation.y += dt * 1.1;
      });
      this.theaterRig.stars.rotation.y += dt * 0.03;
    }
    // Overarching Night Sky stars & pulsing moon aura
    if (this.celestialRig) {
      this.celestialRig.stars.rotation.y += dt * 0.004;
      this.celestialRig.moonGlow.scale.setScalar(
        1 + Math.sin(this.clock.elapsedTime * 0.5) * 0.03,
      );
    }
    // Beacon rings & Street Race halos pulse rotation
    for (const b of this.beacons) {
      b.mesh.rotation.z += dt * 1.6;
    }
    for (const h of this.raceHostHalos) {
      h.rotation.y += dt * 2.4;
      h.rotation.x = Math.sin(this.clock.elapsedTime * 2.1) * 0.28;
    }
    if (this.raceCpMesh && this.raceCpMesh.visible) {
      this.raceCpMesh.rotation.z += dt * 2.4;
    }
    // Gentle water shimmer
    this.textures.waterNormal.offset.x += dt * 0.03;
    this.textures.waterNormal.offset.y += dt * 0.02;

    // Smoothly glide timeOfDay toward requested weather hour, then resume gentle cycle
    if (this.weatherTargetTimeOfDay !== null) {
      let diff = this.weatherTargetTimeOfDay - this.timeOfDay;
      if (diff > 12) diff -= 24;
      if (diff < -12) diff += 24;
      if (Math.abs(diff) < 0.05) {
        this.timeOfDay = this.weatherTargetTimeOfDay;
        this.weatherTargetTimeOfDay = null;
      } else {
        this.timeOfDay = (this.timeOfDay + diff * (1 - Math.exp(-dt * 1.45)) + 24) % 24;
      }
    } else {
      this.timeOfDay = (this.timeOfDay + dt * 0.04) % 24;
    }

    this.applyAtmosphere(dt);

    // Monsoon rain streaks & intensifying wind-driven downpour
    const rainPower = this.atmoState.rainIntensity;
    if (rainPower > 0.015) {
      this.rainPoints.visible = true;
      const activeDrops = Math.max(40, Math.round(this.rainMaxCount * rainPower));
      this.rainPoints.geometry.setDrawRange(0, activeDrops);
      this.rainMat.opacity = rainPower * 0.72;
      this.rainMat.size = 0.22 + rainPower * 0.14;

      const attr = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      const fallSpeed = 24 + rainPower * 22;
      const windDriftX = 4.2 * rainPower;
      const windDriftZ = 1.6 * rainPower;
      for (let i = 0; i < activeDrops; i++) {
        let rx = attr.getX(i) + dt * windDriftX;
        let ry = attr.getY(i) - dt * fallSpeed;
        let rz = attr.getZ(i) + dt * windDriftZ;
        if (ry < 0) ry = 40 + (i % 5) * 0.4;
        if (rx > 48) rx -= 96;
        if (rz > 48) rz -= 96;
        attr.setXYZ(i, rx, ry, rz);
      }
      attr.needsUpdate = true;
      this.rainPoints.position.set(this.px, 0, this.pz);

      // Street-level rain mist/splash spray fades in as rain intensifies
      const splashPower = Math.max(0, (rainPower - 0.15) / 0.85);
      if (splashPower > 0.01) {
        this.rainSplashPoints.visible = true;
        this.rainSplashMat.opacity = splashPower * 0.36;
        const sAttr = this.rainSplashPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < sAttr.count; i++) {
          let sy = sAttr.getY(i) + dt * (1.2 + (i % 3) * 0.45);
          if (sy > 2.3) sy = 0.12 + (i % 7) * 0.08;
          sAttr.setY(i, sy);
        }
        sAttr.needsUpdate = true;
        this.rainSplashPoints.position.set(this.px, Math.max(0, this.py), this.pz);
      } else {
        this.rainSplashPoints.visible = false;
      }
    } else {
      this.rainPoints.visible = false;
      this.rainSplashPoints.visible = false;
    }

    // Coastal Fog / Mist Wisps (Mist weather + humid Monsoon haze)
    const fogPower = this.atmoState.fogWispIntensity;
    if (fogPower > 0.015) {
      this.fogWispPoints.visible = true;
      this.fogWispMat.opacity = fogPower * 0.25;
      this.fogWispMat.size = 11 + fogPower * 5.5;
      this.tmpFogWispColor.copy(this.atmoState.skyColor).lerp(this.tmpSunColor.setHex(0xf8fafc), 0.55);
      this.fogWispMat.color.copy(this.tmpFogWispColor);

      const fAttr = this.fogWispPoints.geometry.attributes.position as THREE.BufferAttribute;
      const breezeX = (1.6 + this.atmoState.windStrength * 2.4) * dt;
      const breezeZ = (0.7 + this.atmoState.windStrength * 1.1) * dt;
      const t = this.clock.elapsedTime;
      for (let i = 0; i < fAttr.count; i++) {
        let fx = fAttr.getX(i) + breezeX * (0.7 + (i % 4) * 0.2);
        let fy = fAttr.getY(i) + Math.sin(t * 0.45 + i * 0.7) * dt * 0.35;
        let fz = fAttr.getZ(i) + breezeZ * (0.6 + (i % 3) * 0.22);
        if (fx > 58) fx -= 116;
        if (fz > 58) fz -= 116;
        if (fy < 1.0) fy = 1.0;
        if (fy > 13.0) fy = 13.0;
        fAttr.setXYZ(i, fx, fy, fz);
      }
      fAttr.needsUpdate = true;
      this.fogWispPoints.position.set(this.px, 0, this.pz);
    } else {
      this.fogWispPoints.visible = false;
    }

    // Update audio engine & procedural music track
    const speedRatio = this.activeVehicle ? this.activeVehicle.speed / 28 : 0;
    gameAudio.updateEngine(this.activeVehicle?.type ?? null, speedRatio, dt, this.wantedStars);
    gameAudio.updateMusic(dt, this.paused || this.phase !== 'playing');
  }

  private applyAtmosphere(dt = 0.016, instant = false) {
    // Target atmospheric parameters from current weather + timeOfDay
    let targetSkyHex = 0x6ab4ee;
    let targetSunHex = 0xfff7e6;
    let targetHemiSkyHex = 0x93c5fd;
    let targetHemiGroundHex = 0x5c5346;
    let targetSunIntensity = 1.95;
    let targetHemiIntensity = 0.78;
    let targetFogDensity = 0.0014;
    let targetExposure = 1.12;
    let targetNightFactor = 0.06;
    let targetRain = 0;
    let targetFogWisps = 0;
    let targetWind = 0.2;

    const isUnderwater =
      this.activeVehicle?.type === 'submarine' && this.activeVehicle.y < WATER_LEVEL - 0.8;

    if (isUnderwater) {
      targetSkyHex = 0x06374a;
      targetSunHex = 0x5eead4;
      targetHemiSkyHex = 0x0e7490;
      targetHemiGroundHex = 0x042f2e;
      targetSunIntensity = 0.65;
      targetHemiIntensity = 0.55;
      targetFogDensity = 0.022;
      targetExposure = 1.02;
      targetNightFactor = 0.25;
      targetRain = 0;
      targetFogWisps = 0;
      targetWind = 0.1;
    } else if (this.weather === 'monsoon') {
      targetSkyHex = 0x3b495c;
      targetSunHex = 0xcbd5e1;
      targetHemiSkyHex = 0x64748b;
      targetHemiGroundHex = 0x2f3b47;
      targetSunIntensity = 0.85;
      targetHemiIntensity = 0.58;
      targetFogDensity = 0.0052;
      targetExposure = 1.04;
      targetNightFactor = 0.42;
      targetRain = 1.0;
      targetFogWisps = 0.36;
      targetWind = 0.95;
    } else if (this.weather === 'mist') {
      targetSkyHex = 0xcbd5e1;
      targetSunHex = 0xf1f5f9;
      targetHemiSkyHex = 0xe2e8f0;
      targetHemiGroundHex = 0x64748b;
      targetSunIntensity = 1.15;
      targetHemiIntensity = 0.82;
      targetFogDensity = 0.0068;
      targetExposure = 1.08;
      targetNightFactor = 0.16;
      targetRain = 0;
      targetFogWisps = 1.0;
      targetWind = 0.35;
    } else if (this.weather === 'night' || this.timeOfDay > 19.5 || this.timeOfDay < 5.5) {
      targetSkyHex = 0x0a0d1c;
      targetSunHex = 0x93c5fd;
      targetHemiSkyHex = 0x1e293b;
      targetHemiGroundHex = 0x0f172a;
      targetSunIntensity = 0.52;
      targetHemiIntensity = 0.42;
      targetFogDensity = 0.0028;
      targetExposure = 1.18;
      targetNightFactor = 1.0;
      targetRain = 0;
      targetFogWisps = 0.08;
      targetWind = 0.15;
    } else if (this.weather === 'sunset' || (this.timeOfDay >= 16.5 && this.timeOfDay <= 19.5)) {
      targetSkyHex = 0xf4845f;
      targetSunHex = 0xffb703;
      targetHemiSkyHex = 0xfda4af;
      targetHemiGroundHex = 0x5c3a2e;
      targetSunIntensity = 1.42;
      targetHemiIntensity = 0.68;
      targetFogDensity = 0.0026;
      targetExposure = 1.14;
      targetNightFactor = 0.45;
      targetRain = 0;
      targetFogWisps = 0.12;
      targetWind = 0.28;
    }

    this.tmpSkyColor.setHex(targetSkyHex);
    this.tmpSunColor.setHex(targetSunHex);
    this.tmpHemiSkyColor.setHex(targetHemiSkyHex);
    this.tmpHemiGroundColor.setHex(targetHemiGroundHex);

    const colorBlend = instant ? 1 : 1 - Math.exp(-Math.max(0.001, dt) * (isUnderwater ? 4.5 : 1.15));
    const particleBlend = instant ? 1 : 1 - Math.exp(-Math.max(0.001, dt) * 0.9);

    this.atmoState.skyColor.lerp(this.tmpSkyColor, colorBlend);
    this.atmoState.sunColor.lerp(this.tmpSunColor, colorBlend);
    this.atmoState.hemiSkyColor.lerp(this.tmpHemiSkyColor, colorBlend);
    this.atmoState.hemiGroundColor.lerp(this.tmpHemiGroundColor, colorBlend);

    this.atmoState.sunIntensity += (targetSunIntensity - this.atmoState.sunIntensity) * colorBlend;
    this.atmoState.hemiIntensity += (targetHemiIntensity - this.atmoState.hemiIntensity) * colorBlend;
    this.atmoState.fogDensity += (targetFogDensity - this.atmoState.fogDensity) * colorBlend;
    this.atmoState.exposure += (targetExposure - this.atmoState.exposure) * colorBlend;
    this.atmoState.nightFactor += (targetNightFactor - this.atmoState.nightFactor) * colorBlend;
    this.atmoState.rainIntensity += (targetRain - this.atmoState.rainIntensity) * particleBlend;
    this.atmoState.fogWispIntensity +=
      (targetFogWisps - this.atmoState.fogWispIntensity) * particleBlend;
    this.atmoState.windStrength += (targetWind - this.atmoState.windStrength) * particleBlend;

    (this.scene.background as THREE.Color).copy(this.atmoState.skyColor);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(this.atmoState.skyColor);
    fog.density = this.atmoState.fogDensity;

    this.sunLight.color.copy(this.atmoState.sunColor);
    this.sunLight.intensity = this.atmoState.sunIntensity;
    this.hemiLight.color.copy(this.atmoState.hemiSkyColor);
    this.hemiLight.groundColor.copy(this.atmoState.hemiGroundColor);
    this.hemiLight.intensity = this.atmoState.hemiIntensity;
    this.renderer.toneMappingExposure = this.atmoState.exposure;

    if (this.celestialRig) {
      const nf = this.atmoState.nightFactor;
      const starVis = Math.max(0, (nf - 0.28) / 0.72);
      this.celestialRig.starsMat.opacity = starVis * 0.82;
      (this.celestialRig.moon.material as THREE.MeshStandardMaterial).opacity = starVis * 0.95;
      (this.celestialRig.moonGlow.material as THREE.MeshBasicMaterial).opacity = starVis * 0.16;
      this.celestialRig.cityLights.forEach((l, idx) => {
        l.intensity = (0.35 + nf * 0.9) * (idx < 5 ? 1.1 : 0.75);
      });
    }

    // Keep shadow camera centered around player
    this.sunLight.position.set(this.px + 55, 85, this.pz + 40);
    this.sunLight.target.position.set(this.px, 0, this.pz);
  }

  private updatePlayerOrVehicle(dt: number) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.reloadTimer > 0) {
      this.reloadTimer = Math.max(0, this.reloadTimer - dt);
      if (this.reloadTimer === 0 && this.reloadingWeaponId) {
        const w = this.reloadingWeaponId;
        const magCap = getUpgradedWeaponStats(w, this.weaponUpgrades[w]).magSize;
        this.weaponAmmo[w] = magCap;
        this.reloadingWeaponId = null;
        gameAudio.playClick();
        this.showGestureFeedback(`Reloaded ${WEAPONS[w].name} (${magCap}/${magCap})`);
      }
    }

    // Camera keyboard orbit assist (ArrowLeft / ArrowRight)
    if (this.heldKeys.has('ArrowLeft')) this.camYaw += dt * 1.9;
    if (this.heldKeys.has('ArrowRight')) this.camYaw -= dt * 1.9;

    // Continuous fire on foot OR drive-by fire from vehicle
    if (this.virtualFiring && !this.ridingTrain) {
      if (this.activeVehicle) {
        this.triggerDriveByFire();
      } else {
        this.tryFireWeapon();
      }
    }

    if (this.ridingTrain) {
      return;
    }

    const kbFwd =
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
    const kbTurn =
      (this.heldKeys.has('KeyA') ? 1 : 0) - (this.heldKeys.has('KeyD') ? 1 : 0);

    let fwdInput = THREE.MathUtils.clamp(kbFwd + this.virtualDriveThrottle, -1, 1);
    const turnInput = THREE.MathUtils.clamp(kbTurn - this.virtualDriveSteer, -1, 1);
    const handbrake = this.heldKeys.has('Space') || this.virtualHandbrake;

    // Update target lock indicator while aiming on foot
    if (!this.activeVehicle && !this.ridingTrain && this.aiming && this.weaponId !== 'fists') {
      const locked = this.findAimLockedTarget();
      this.aimTargetLocked = locked !== null;
    } else {
      this.aimTargetLocked = false;
    }

    if (this.activeVehicle) {
      const v = this.activeVehicle;
      if (this.activeRace?.phase === 'countdown') {
        fwdInput = 0;
        v.speed = 0;
      }
      if (
        this.driveMode === 'cruise' &&
        v.type !== 'helicopter' &&
        v.type !== 'submarine' &&
        v.type !== 'airplane' &&
        fwdInput === 0 &&
        !handbrake &&
        this.activeRace?.phase !== 'countdown'
      ) {
        fwdInput = 0.62;
      }

      if (v.type === 'helicopter') {
        const prevVy = v.vy;
        const accel = fwdInput * 22;
        v.speed = THREE.MathUtils.damp(v.speed, accel, 2.5, dt);
        v.yaw += turnInput * 1.7 * dt;
        const liftInput = THREE.MathUtils.clamp(
          (this.heldKeys.has('Space') || this.heldKeys.has('ShiftLeft') ? 1 : 0) -
            (this.heldKeys.has('KeyC') || this.heldKeys.has('ControlLeft') ? 1 : 0) +
            this.virtualDriveLift,
          -1,
          1,
        );
        v.vy = THREE.MathUtils.damp(v.vy, liftInput * 13, 3.5, dt);
        v.x += Math.sin(v.yaw) * v.speed * dt;
        v.z += Math.cos(v.yaw) * v.speed * dt;
        const floorY = groundHeightAt(v.x, v.z);
        const nextY = v.y + v.vy * dt;
        if (nextY <= floorY && prevVy < -6.5) {
          const impactNorm = THREE.MathUtils.clamp((-prevVy - 6.5) / 8, 0.2, 1.1);
          gameAudio.playImpact(impactNorm);
          this.spawnSparks(v.x, floorY + 0.4, v.z, 0xfbbf24, 8, 10);
          this.triggerCameraShake({
            trauma: 0.25 + impactNorm * 0.45,
            pitchKick: impactNorm * 0.025,
            rollKick: (Math.random() - 0.5) * impactNorm * 0.045,
            fovKick: -impactNorm * 1.8,
            freq: 26,
          });
        }
        v.y = Math.max(floorY, Math.min(82, nextY));
        v.mesh.rotation.x = THREE.MathUtils.damp(v.mesh.rotation.x, (v.speed / 24) * 0.22, 5, dt);
      } else if (v.type === 'airplane') {
        const prevVy = v.vy;
        const targetSpd = fwdInput > 0 ? 52 : fwdInput < 0 ? 8 : Math.max(0, v.speed * 0.94);
        v.speed = THREE.MathUtils.damp(v.speed, targetSpd, fwdInput !== 0 ? 1.8 : 0.9, dt);
        const turnRate = v.y > groundHeightAt(v.x, v.z) + 1.5 ? 1.15 : 1.5;
        v.yaw += turnInput * turnRate * dt;
        const liftInput = THREE.MathUtils.clamp(
          (this.heldKeys.has('Space') || this.heldKeys.has('ShiftLeft') ? 1 : 0) -
            (this.heldKeys.has('KeyC') || this.heldKeys.has('ControlLeft') ? 1 : 0) +
            this.virtualDriveLift,
          -1,
          1,
        );
        const canFly = v.speed > 17;
        const targetVy = canFly ? liftInput * 16 + (v.speed > 28 && liftInput === 0 ? 0.4 : 0) : -6;
        v.vy = THREE.MathUtils.damp(v.vy, targetVy, 3.0, dt);
        v.x = THREE.MathUtils.clamp(v.x + Math.sin(v.yaw) * v.speed * dt, -WORLD_RADIUS + 18, WORLD_RADIUS - 18);
        v.z = THREE.MathUtils.clamp(v.z + Math.cos(v.yaw) * v.speed * dt, -WORLD_RADIUS + 18, WORLD_RADIUS - 18);
        const gy = Math.max(WATER_LEVEL + 0.2, groundHeightAt(v.x, v.z));
        const nextY = v.y + v.vy * dt;
        if (nextY <= gy && prevVy < -5.2) {
          const impactNorm = THREE.MathUtils.clamp((-prevVy - 5) / 10 + v.speed / 65, 0.25, 1.25);
          gameAudio.playImpact(impactNorm);
          this.spawnSparks(v.x, gy + 0.4, v.z, 0xfbbf24, 10, 12);
          this.triggerCameraShake({
            trauma: 0.3 + impactNorm * 0.5,
            pitchKick: impactNorm * 0.03,
            rollKick: (Math.random() - 0.5) * impactNorm * 0.055,
            fovKick: -impactNorm * 2.2,
            freq: 25,
          });
          if (prevVy < -11 && v.speed > 26) {
            this.damageVehicle(v, 85);
          }
        }
        v.y = Math.max(gy, Math.min(110, nextY));
        const pitchTarget = canFly ? THREE.MathUtils.clamp(-v.vy * 0.025, -0.32, 0.32) : 0;
        const rollTarget = v.y > gy + 1 ? -turnInput * 0.36 : 0;
        v.mesh.rotation.x = THREE.MathUtils.damp(v.mesh.rotation.x, pitchTarget, 5, dt);
        v.mesh.rotation.z = THREE.MathUtils.damp(v.mesh.rotation.z, rollTarget, 5, dt);
      } else if (v.type === 'submarine') {
        const maxSpd = 17;
        v.speed = THREE.MathUtils.damp(v.speed, fwdInput * maxSpd, 2.5, dt);
        v.yaw += turnInput * 1.8 * dt;
        const diveInput = THREE.MathUtils.clamp(
          (this.heldKeys.has('Space') || this.heldKeys.has('KeyQ') ? 1 : 0) -
            (this.heldKeys.has('KeyC') || this.heldKeys.has('ShiftLeft') ? 1 : 0) +
            this.virtualDriveLift,
          -1,
          1,
        );
        v.vy = THREE.MathUtils.damp(v.vy, diveInput * 7, 3.5, dt);
        v.x += Math.sin(v.yaw) * v.speed * dt;
        v.z += Math.cos(v.yaw) * v.speed * dt;
        const floorY = groundHeightAt(v.x, v.z) + 0.5;
        const rawSubY = v.y + v.vy * dt;
        if (rawSubY < floorY && v.vy < -2.5 && Math.abs(v.speed) > 6) {
          this.triggerCameraShake({ trauma: 0.16, freq: 24 });
        }
        v.y = THREE.MathUtils.clamp(rawSubY, Math.min(floorY, -12), WATER_LEVEL - 0.4);
      } else {
        // Ground vehicles & Horse (engine force, lerped steering, and idle brake force)
        const maxSpd =
          v.type === 'supercar'
            ? 36
            : v.type === 'muscle'
              ? 33
              : v.type === 'bike'
                ? 32
                : v.type === 'police' || v.type === 'sedan'
                  ? 30
                  : v.type === 'suv' || v.type === 'taxi'
                    ? 27
                    : v.type === 'autorickshaw'
                      ? 21
                      : v.type === 'bus'
                        ? 21
                        : 18; // horse

        const ctrl = CHARACTERS[this.characterId].controllerStats;
        const maxEngineForce =
          (v.type === 'supercar'
            ? 360.0
            : v.type === 'muscle' || v.type === 'bike'
              ? 330.0
              : v.type === 'police' || v.type === 'sedan'
                ? 300.0
                : v.type === 'suv' || v.type === 'taxi'
                  ? 275.0
                  : 225.0) * ctrl.vehicleAccelMult;
        const maxSteer = 0.5;
        const brakeForce = 3.0;

        const prevSpd = v.speed;
        const throttle = Math.abs(fwdInput) > 0.1 ? fwdInput : 0.0;
        const engineForce = throttle * maxEngineForce;
        const appliedBrake = handbrake
          ? brakeForce * 3.5
          : Math.abs(fwdInput) > 0.1
            ? 0.0
            : brakeForce;

        // Lerp steering toward target maxSteer angle (steering = lerp(steering, steer_input * max_steer, 5.0 * delta))
        v.steerVisual = THREE.MathUtils.lerp(
          v.steerVisual ?? 0,
          turnInput * maxSteer,
          Math.min(1, 5.0 * dt),
        );

        if (appliedBrake > 0) {
          const decel = appliedBrake * 4.5 * dt;
          if (Math.abs(v.speed) <= decel) {
            v.speed = 0;
          } else {
            v.speed -= Math.sign(v.speed) * decel;
          }
        }
        if (Math.abs(engineForce) > 0 && !handbrake) {
          const accel = (engineForce / 14.0) * dt;
          const reverseCap = -maxSpd * 0.48;
          v.speed = THREE.MathUtils.clamp(v.speed + accel, reverseCap, maxSpd);
        }

        v.braking = handbrake || (fwdInput < -0.1 && v.speed > 0.5) || (appliedBrake > 0 && Math.abs(v.speed) > 0.6);

        const steerScale = Math.min(1, Math.abs(v.speed) / 4 + 0.35);
        const driftBoost = handbrake && Math.abs(v.speed) > 4 ? 1.45 : 1.0;
        const steerRatio = (v.steerVisual ?? 0) / maxSteer;
        v.yaw +=
          steerRatio *
          (v.type === 'bike' ? 2.4 : 1.95) *
          ctrl.vehicleTurnMult *
          steerScale *
          driftBoost *
          dt *
          (v.speed >= -0.5 ? 1 : -1);

        const nextX = v.x + Math.sin(v.yaw) * v.speed * dt;
        const nextZ = v.z + Math.cos(v.yaw) * v.speed * dt;
        if (!this.hitsBuilding(nextX, nextZ, 1.3)) {
          v.x = THREE.MathUtils.clamp(nextX, -WORLD_RADIUS + 15, WORLD_RADIUS - 15);
          v.z = THREE.MathUtils.clamp(nextZ, -WORLD_RADIUS + 15, WORLD_RADIUS - 15);
        } else {
          const impactSpeed = Math.abs(v.speed);
          v.speed *= -0.35;
          if (impactSpeed > 4.0) {
            const norm = THREE.MathUtils.clamp((impactSpeed - 4) / 26, 0.14, 1.25);
            gameAudio.playImpact(norm);
            this.spawnSparks(
              v.x + Math.sin(v.yaw) * 1.4,
              v.y + 0.8,
              v.z + Math.cos(v.yaw) * 1.4,
              0xfbbf24,
              Math.round(5 + norm * 8),
              8 + norm * 8,
            );
            this.triggerCameraShake({
              trauma: 0.22 + norm * 0.56,
              pitchKick: 0.012 + norm * 0.032,
              rollKick: (Math.random() > 0.5 ? 1 : -1) * (0.018 + norm * 0.052),
              fovKick: norm > 0.38 ? -norm * 2.4 : 0,
              freq: 27,
            });
            if (impactSpeed > 19) {
              this.hitstopTimer = Math.max(this.hitstopTimer, 0.025);
            }
            if (impactSpeed > 16) {
              this.damageVehicle(v, (impactSpeed - 14) * 3.8);
            }
          }
        }

        // Car-to-Car collision resolution with other ground vehicles
        for (let oi = this.vehicles.length - 1; oi >= 0; oi--) {
          const other = this.vehicles[oi];
          if (!other || other === v || other.destroyed) continue;
          if (other.type === 'helicopter' || other.type === 'airplane' || other.type === 'submarine') continue;
          const dx = v.x - other.x;
          const dz = v.z - other.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.01 && d < 3.1) {
            const push = (3.1 - d) * 0.55;
            v.x += (dx / d) * push;
            v.z += (dz / d) * push;
            other.x -= (dx / d) * push * 0.6;
            other.z -= (dz / d) * push * 0.6;
            other.y = Math.max(WATER_LEVEL - 0.3, groundHeightAt(other.x, other.z));
            other.mesh.position.set(other.x, other.y, other.z);
            const relVx = Math.sin(v.yaw) * v.speed - Math.sin(other.yaw) * other.speed;
            const relVz = Math.cos(v.yaw) * v.speed - Math.cos(other.yaw) * other.speed;
            const closingSpeed = Math.hypot(relVx, relVz);
            if (closingSpeed > 4.5) {
              const norm = THREE.MathUtils.clamp((closingSpeed - 4.5) / 24, 0.14, 1.2);
              const lateralCross = Math.sin(v.yaw) * (dz / d) - Math.cos(v.yaw) * (dx / d);
              const rollSign = lateralCross >= 0 ? 1 : -1;
              v.speed *= 0.45;
              other.speed = Math.min(other.speed, 1.5);
              gameAudio.playImpact(norm);
              this.spawnSparks(
                (v.x + other.x) * 0.5,
                v.y + 0.85,
                (v.z + other.z) * 0.5,
                0xfbbf24,
                Math.round(5 + norm * 7),
                8 + norm * 7,
              );
              this.triggerCameraShake({
                trauma: 0.18 + norm * 0.52,
                pitchKick: 0.01 + norm * 0.025,
                rollKick: rollSign * (0.016 + norm * 0.048),
                fovKick: norm > 0.42 ? -norm * 2.0 : 0,
                freq: 30,
              });
              if (closingSpeed > 18) {
                this.hitstopTimer = Math.max(this.hitstopTimer, 0.022);
                this.damageVehicle(other, (closingSpeed - 15) * 3.5);
              }
            }
          }
        }

        v.y = Math.max(WATER_LEVEL - 0.3, groundHeightAt(v.x, v.z));
        // Realistic suspension pitch & body roll
        const dv = (v.speed - prevSpd) / Math.max(0.01, dt);
        const pitchTarget = THREE.MathUtils.clamp(-dv * 0.0022, -0.055, 0.055);
        const rollTarget =
          v.type === 'bike'
            ? -turnInput * 0.28
            : -turnInput * Math.min(1, Math.abs(v.speed) / 14) * 0.055;
        v.mesh.rotation.x = THREE.MathUtils.damp(v.mesh.rotation.x, pitchTarget, 8, dt);
        v.mesh.rotation.z = THREE.MathUtils.damp(v.mesh.rotation.z, rollTarget, 7, dt);
      }

      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.y = v.yaw;
      this.px = v.x;
      this.py = v.y;
      this.pz = v.z;
    } else {
      // On-foot movement relative to camera yaw (keyboard + mobile virtual joystick)
      const kbStrafe = (this.heldKeys.has('KeyD') ? 1 : 0) - (this.heldKeys.has('KeyA') ? 1 : 0);
      const kbForward =
        (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
        (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);

      const strafe = THREE.MathUtils.clamp(kbStrafe + this.joystickX, -1, 1);
      const forward = THREE.MathUtils.clamp(kbForward - this.joystickY, -1, 1);

      _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      _v1.set(0, 0, 0).addScaledVector(_forward, forward).addScaledVector(_right, strafe);

      const inputMag = _v1.length();
      const moving = inputMag > 0.04;
      const sprint =
        this.heldKeys.has('ShiftLeft') ||
        this.heldKeys.has('ShiftRight') ||
        this.joystickSprint ||
        Math.hypot(this.joystickX, this.joystickY) > 0.55;
      const ctrl = CHARACTERS[this.characterId].controllerStats;
      const baseJogSpeed = (10.5 + (this.staminaLevel - 1) * 1.1) * ctrl.moveSpeedMult;
      const fastSprintSpeed = (18.5 + (this.staminaLevel - 1) * 1.4) * ctrl.sprintSpeedMult;
      const moveSpeed = (sprint ? fastSprintSpeed : baseJogSpeed) * Math.min(1, inputMag);

      if (moving) {
        _v1.normalize();
        const stepX = _v1.x * moveSpeed * dt;
        const stepZ = _v1.z * moveSpeed * dt;
        const nx = THREE.MathUtils.clamp(this.px + stepX, -WORLD_RADIUS + 10, WORLD_RADIUS - 10);
        const nz = THREE.MathUtils.clamp(this.pz + stepZ, -WORLD_RADIUS + 10, WORLD_RADIUS - 10);

        if (!this.hitsBuilding(nx, this.pz, 0.48)) {
          this.px = nx;
        }
        if (!this.hitsBuilding(this.px, nz, 0.48)) {
          this.pz = nz;
        }

        // Smooth push-out so character never gets stuck inside building walls or corners
        const [safeX, safeZ] = this.resolveBuildingOverlap(this.px, this.pz, 0.48);
        this.px = THREE.MathUtils.clamp(safeX, -WORLD_RADIUS + 10, WORLD_RADIUS - 10);
        this.pz = THREE.MathUtils.clamp(safeZ, -WORLD_RADIUS + 10, WORLD_RADIUS - 10);

        const targetYaw = Math.atan2(_v1.x, _v1.z);
        let diff = targetYaw - this.pyaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.pyaw += diff * Math.min(1, dt * 18);

        this.walkAnimPhase += dt * (sprint ? 16 : 11);
      } else {
        this.walkAnimPhase = THREE.MathUtils.damp(this.walkAnimPhase, 0, 10, dt);
      }

      // Gravity & Grounding
      const gY = Math.max(WATER_LEVEL - 0.5, groundHeightAt(this.px, this.pz));
      this.pvy -= 24 * dt;
      this.py += this.pvy * dt;
      if (this.py <= gY) {
        this.py = gY;
        this.pvy = 0;
        this.onGround = true;
      }

      this.playerMesh.position.set(this.px, this.py, this.pz);
      this.playerMesh.rotation.y = this.pyaw;
      this.animateCharacterLimbs(this.playerMesh, moving ? Math.sin(this.walkAnimPhase) : 0);
      this.updateWeaponRecoilAnimation(dt);
    }

    // Animate all vehicle wheels, front steering pivots, car door gate, tail lights, rotors, horse legs, police lights
    const elapsed = this.clock.elapsedTime;
    for (const v of this.vehicles) {
      const wheels = v.mesh.userData.wheels as THREE.Group[] | undefined;
      if (wheels && Math.abs(v.speed) > 0.2) {
        for (const w of wheels) w.rotation.x += v.speed * dt * 1.4;
      }
      const frontSteerPivots = v.mesh.userData.frontSteerPivots as THREE.Group[] | undefined;
      if (frontSteerPivots) {
        const targetSteer = THREE.MathUtils.clamp(v.steerVisual ?? 0, -0.5, 0.5);
        for (const sp of frontSteerPivots) sp.rotation.y = targetSteer;
      }
      const doorLeftPivot = v.mesh.userData.doorLeftPivot as THREE.Group | undefined;
      if (doorLeftPivot) {
        v.doorAngle = THREE.MathUtils.damp(v.doorAngle ?? 0, v.doorOpen ? 1.05 : 0, 9, dt);
        doorLeftPivot.rotation.y = v.doorAngle;
      }
      const tailLightMat = v.mesh.userData.tailLightMat as THREE.MeshStandardMaterial | undefined;
      if (tailLightMat) {
        tailLightMat.emissiveIntensity = v.braking ? 2.8 : 1.1;
      }

      if (v.type === 'helicopter') {
        const mr = v.mesh.userData.mainRotor as THREE.Object3D | undefined;
        const tr = v.mesh.userData.tailRotor as THREE.Object3D | undefined;
        const spin = v.occupied ? 18 : 1.5;
        if (mr) mr.rotation.y += dt * spin;
        if (tr) tr.rotation.x += dt * spin * 1.4;
      } else if (v.type === 'horse') {
        const legs = v.mesh.userData.horseLegs as THREE.Group[] | undefined;
        if (legs) {
          const amp = Math.abs(v.speed) > 0.5 ? 0.55 : 0;
          const ph = elapsed * 10;
          legs[0].rotation.x = Math.sin(ph) * amp;
          legs[1].rotation.x = -Math.sin(ph) * amp;
          legs[2].rotation.x = -Math.sin(ph) * amp;
          legs[3].rotation.x = Math.sin(ph) * amp;
        }
      } else if (v.type === 'submarine') {
        const prop = v.mesh.userData.propeller as THREE.Object3D | undefined;
        if (prop) prop.rotation.z += dt * (Math.abs(v.speed) + 2);
      } else if (v.type === 'police') {
        const red = v.mesh.userData.lightBarRed as THREE.MeshStandardMaterial | undefined;
        const blue = v.mesh.userData.lightBarBlue as THREE.MeshStandardMaterial | undefined;
        if (red && blue) {
          const flash = Math.sin(elapsed * 14) > 0;
          red.emissiveIntensity = flash ? 2.5 : 0.2;
          blue.emissiveIntensity = flash ? 0.2 : 2.5;
        }
      }
    }
  }

  private animateCharacterLimbs(charGroup: THREE.Group, swing: number) {
    const { leftLeg, rightLeg, leftArm, rightArm } = charGroup.userData;
    if (!leftLeg) return;
    leftLeg.rotation.x = swing * 0.65;
    rightLeg.rotation.x = -swing * 0.65;
    leftArm.rotation.x = -swing * 0.5;
    rightArm.rotation.x = swing * 0.5;
  }

  private updateWeaponRecoilAnimation(dt: number) {
    if (this.weaponAimHoldTimer > 0) this.weaponAimHoldTimer = Math.max(0, this.weaponAimHoldTimer - dt);
    if (this.meleePunchTimer > 0) this.meleePunchTimer = Math.max(0, this.meleePunchTimer - dt);
    if (this.muzzleFlashTimer > 0) this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);

    // Damped second-order recoil spring
    const springForce = -135 * this.weaponRecoil - 16 * this.weaponRecoilVel;
    this.weaponRecoilVel += springForce * dt;
    this.weaponRecoil = THREE.MathUtils.clamp(this.weaponRecoil + this.weaponRecoilVel * dt, 0, 1.6);
    if (Math.abs(this.weaponRecoil) < 0.002 && Math.abs(this.weaponRecoilVel) < 0.02) {
      this.weaponRecoil = 0;
      this.weaponRecoilVel = 0;
    }

    const { leftArm, rightArm, torso, weaponGroup, muzzleFlash } = this.playerMesh.userData as {
      leftArm?: THREE.Group;
      rightArm?: THREE.Group;
      torso?: THREE.Mesh;
      weaponGroup?: THREE.Group;
      muzzleFlash?: THREE.Group;
    };

    const aimingGun = this.weaponId !== 'fists' && (this.weaponAimHoldTimer > 0 || this.reloadTimer > 0);
    const isTwoHanded = this.weaponId === 'rifle' || this.weaponId === 'sniper';
    const reloading = this.reloadTimer > 0 && this.reloadTotal > 0;
    const reloadWave = reloading
      ? Math.sin((1 - this.reloadTimer / this.reloadTotal) * Math.PI)
      : 0;

    if (rightArm) {
      if (this.meleePunchTimer > 0 && this.weaponId === 'fists') {
        const jab = Math.sin((this.meleePunchTimer / 0.28) * Math.PI);
        rightArm.rotation.x = -jab * 1.45;
        rightArm.rotation.y = 0.22 * jab;
      } else if (reloading) {
        rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -0.78 + reloadWave * 0.35, 16, dt);
        rightArm.rotation.y = THREE.MathUtils.damp(rightArm.rotation.y, 0.38 * reloadWave, 16, dt);
      } else if (aimingGun) {
        const blend = Math.min(1, this.weaponAimHoldTimer / 0.16);
        const aimAngle = -Math.PI * 0.47 - this.weaponRecoil * 0.36;
        rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, aimAngle, blend);
        rightArm.rotation.y = THREE.MathUtils.damp(rightArm.rotation.y, 0.08, 14, dt);
      } else {
        rightArm.rotation.y = THREE.MathUtils.damp(rightArm.rotation.y, 0, 12, dt);
      }
    }

    if (leftArm) {
      if (reloading) {
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -0.95 * reloadWave, 16, dt);
        leftArm.rotation.y = THREE.MathUtils.damp(leftArm.rotation.y, -0.52 * reloadWave, 16, dt);
      } else if (aimingGun && isTwoHanded) {
        const braceAngle = -Math.PI * 0.36 - this.weaponRecoil * 0.22;
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, braceAngle, 16, dt);
        leftArm.rotation.y = THREE.MathUtils.damp(leftArm.rotation.y, -0.35, 16, dt);
      } else {
        leftArm.rotation.y = THREE.MathUtils.damp(leftArm.rotation.y, 0, 12, dt);
      }
    }

    if (torso) {
      const targetTorsoPitch =
        this.meleePunchTimer > 0 && this.weaponId === 'fists'
          ? Math.sin((this.meleePunchTimer / 0.28) * Math.PI) * 0.18
          : reloading
            ? reloadWave * 0.12
            : -this.weaponRecoil * 0.14;
      torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, targetTorsoPitch, 18, dt);
    }

    if (weaponGroup) {
      weaponGroup.position.z = 0.15 - this.weaponRecoil * 0.11;
      weaponGroup.position.y = -0.54 + this.weaponRecoil * 0.03 - reloadWave * 0.08;
      weaponGroup.rotation.x = -this.weaponRecoil * 0.28 + reloadWave * 0.45;
      weaponGroup.rotation.z = reloadWave * 0.32;
    }

    if (muzzleFlash) {
      const showFlash = this.muzzleFlashTimer > 0 && this.weaponId !== 'fists' && !reloading;
      muzzleFlash.visible = showFlash;
      if (showFlash) {
        muzzleFlash.rotation.z += dt * 45;
        const sc = 0.85 + Math.random() * 0.45;
        muzzleFlash.scale.setScalar(sc);
      }
    }
  }

  private hitsBuilding(x: number, z: number, pad: number): boolean {
    for (const c of this.colliders) {
      if (Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad) {
        return true;
      }
    }
    return false;
  }

  private resolveBuildingOverlap(x: number, z: number, pad: number): [number, number] {
    let rx = x;
    let rz = z;
    for (const c of this.colliders) {
      const limX = c.hw + pad;
      const limZ = c.hd + pad;
      const dx = rx - c.x;
      const dz = rz - c.z;
      if (Math.abs(dx) < limX && Math.abs(dz) < limZ) {
        const penX = limX - Math.abs(dx);
        const penZ = limZ - Math.abs(dz);
        if (penX < penZ) {
          rx += (dx >= 0 ? 1 : -1) * (penX + 0.02);
        } else {
          rz += (dz >= 0 ? 1 : -1) * (penZ + 0.02);
        }
      }
    }
    return [rx, rz];
  }

  private updatePolicePursuitCruisers(dt: number) {
    // Manage active Mumbai Police Interceptor Cruisers chasing the player at wantedStars >= 2
    let activeCruiserCount = 0;
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (!v.isPolicePursuit || v.occupied || v.destroyed) continue;
      activeCruiserCount += 1;
      if (v.cruiserDeployCooldown && v.cruiserDeployCooldown > 0) {
        v.cruiserDeployCooldown -= dt;
      }

      if (this.wantedStars < 2) {
        v.speed = THREE.MathUtils.damp(v.speed, 0, 3.5, dt);
        if (Math.hypot(v.x - this.px, v.z - this.pz) > 105) {
          this.scene.remove(v.mesh);
          this.disposeObject3D(v.mesh);
          this.vehicles.splice(i, 1);
          activeCruiserCount -= 1;
        }
        continue;
      }

      const dx = this.px - v.x;
      const dz = this.pz - v.z;
      const dist = Math.hypot(dx, dz);
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - v.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      v.yaw += THREE.MathUtils.clamp(diff, -2.1 * dt, 2.1 * dt);
      v.steerVisual = THREE.MathUtils.clamp(diff * 0.65, -0.45, 0.45);

      const wantSpeed = dist > 20 ? (this.wantedStars >= 4 ? 25 : 20) : dist > 11 ? 10 : 0;
      v.braking = wantSpeed === 0;
      v.speed = THREE.MathUtils.damp(v.speed, wantSpeed, wantSpeed === 0 ? 5.5 : 2.8, dt);

      const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
      const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
      if (!this.hitsBuilding(nx, nz, 1.45)) {
        v.x = THREE.MathUtils.clamp(nx, -WORLD_RADIUS + 15, WORLD_RADIUS - 15);
        v.z = THREE.MathUtils.clamp(nz, -WORLD_RADIUS + 15, WORLD_RADIUS - 15);
      } else {
        v.yaw += Math.PI * 0.45;
        v.speed *= 0.25;
      }
      v.y = Math.max(WATER_LEVEL, groundHeightAt(v.x, v.z));
      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.y = v.yaw;

      // Deploy Mumbai Police backup officers when cruiser closes in
      const policeCount = this.npcs.filter((n) => n.role === 'police').length;
      if (dist < 22 && (!v.cruiserDeployCooldown || v.cruiserDeployCooldown <= 0) && policeCount < 12) {
        v.cruiserDeployCooldown = 14;
        const sideAng = v.yaw + Math.PI / 2;
        const ox = v.x + Math.sin(sideAng) * 2.4;
        const oz = v.z + Math.cos(sideAng) * 2.4;
        if (!this.hitsBuilding(ox, oz, 0.6)) {
          const officer = this.spawnNpc('police', ox, oz, {
            jacketColor: 0x1d4ed8,
            pantsColor: 0x172554,
            skinColor: 0xc4885a,
            isPolice: true,
          });
          officer.aiState = 'pursue';
          officer.aiTimer = 14;
          officer.speed = 5.6;
        }
      }
    }

    const desiredCruisers = this.wantedStars >= 4 ? 2 : this.wantedStars >= 2 ? 1 : 0;
    if (activeCruiserCount < desiredCruisers && this.vehicles.length < 52) {
      const spawnAng = Math.random() * Math.PI * 2;
      const spawnDist = 48 + Math.random() * 16;
      const sx = THREE.MathUtils.clamp(this.px + Math.cos(spawnAng) * spawnDist, -245, 70);
      const sz = THREE.MathUtils.clamp(this.pz + Math.sin(spawnAng) * spawnDist, -265, 185);
      if (!this.hitsBuilding(sx, sz, 2.2) && groundHeightAt(sx, sz) > 0) {
        const mesh = buildVehicleModel('police', 0x1e3a8a, this.textures.contactShadow, this.isSoftwareGl);
        const sy = Math.max(0, groundHeightAt(sx, sz));
        const yaw = Math.atan2(this.px - sx, this.pz - sz);
        mesh.position.set(sx, sy, sz);
        mesh.rotation.y = yaw;
        this.scene.add(mesh);
        this.vehicles.push({
          id: `cop_car_${Math.random().toString(36).slice(2, 8)}`,
          type: 'police',
          mesh,
          x: sx,
          y: sy,
          z: sz,
          yaw,
          speed: 10,
          vy: 0,
          color: 0x1e3a8a,
          occupied: false,
          isPolicePursuit: true,
          cruiserDeployCooldown: 2.5,
        });
      }
    }
  }

  private updateTrafficAndNpcs(dt: number) {
    this.updatePolicePursuitCruisers(dt);
    const cCycle = this.trafficCycleTimer;
    const nsGreen = cCycle < 6.5;
    const ewGreen = cCycle >= 8.0 && cCycle < 14.5;

    // Move ambient traffic cars smoothly with signal obedience, braking & intersection turns
    for (const v of this.vehicles) {
      if (!v.isTraffic) continue;
      if (v.turnCooldown && v.turnCooldown > 0) v.turnCooldown -= dt;

      const baseSpd = v.type === 'autorickshaw' ? 6.8 : v.type === 'bus' ? 7.4 : 9.8;
      const dirX = Math.sin(v.yaw);
      const dirZ = Math.cos(v.yaw);
      const alongZ = Math.abs(dirZ) > Math.abs(dirX);
      let shouldStop = false;

      // 1. Check nearby 3-bulb traffic signal ahead
      for (const sig of this.trafficSignals) {
        const dx = sig.x - v.x;
        const dz = sig.z - v.z;
        const fwdDist = dx * dirX + dz * dirZ;
        const sideDist = Math.abs(dx * dirZ - dz * dirX);
        if (fwdDist > 2.2 && fwdDist < 12.5 && sideDist < 8.5) {
          const green = alongZ ? nsGreen : ewGreen;
          if (!green) {
            shouldStop = true;
            break;
          }
        }
      }

      // 2. Yield / brake for player or vehicles directly ahead
      if (!shouldStop) {
        const pDx = this.px - v.x;
        const pDz = this.pz - v.z;
        const pFwd = pDx * dirX + pDz * dirZ;
        const pSide = Math.abs(pDx * dirZ - pDz * dirX);
        if (pFwd > 1.5 && pFwd < 9.5 && pSide < 2.6) {
          shouldStop = true;
        }
      }
      if (!shouldStop) {
        for (const other of this.vehicles) {
          if (other === v || other.type === 'helicopter' || other.type === 'airplane' || other.type === 'submarine') {
            continue;
          }
          const oDx = other.x - v.x;
          const oDz = other.z - v.z;
          const oFwd = oDx * dirX + oDz * dirZ;
          const oSide = Math.abs(oDx * dirZ - oDz * dirX);
          if (oFwd > 1.5 && oFwd < 9.0 && oSide < 2.3) {
            shouldStop = true;
            break;
          }
        }
      }

      v.braking = shouldStop;
      v.speed = THREE.MathUtils.damp(v.speed, shouldStop ? 0 : baseSpd, shouldStop ? 6.5 : 3.0, dt);

      v.x += dirX * v.speed * dt;
      v.z += dirZ * v.speed * dt;

      // 3. Turn cleanly at green city intersections (Downtown + Cyber City + West End + Harbor)
      if (!shouldStop && (!v.turnCooldown || v.turnCooldown <= 0)) {
        const atCrossX =
          Math.abs(v.x) < 3.6 ||
          Math.abs(Math.abs(v.x) - 32) < 3.6 ||
          Math.abs(v.x + 64) < 4.0 ||
          Math.abs(v.x + 182) < 4.0;
        const atCrossZ =
          Math.abs(v.z) < 3.6 ||
          Math.abs(Math.abs(v.z) - 32) < 3.6 ||
          Math.abs(v.z + 180) < 4.0 ||
          Math.abs(v.z + 255) < 4.0 ||
          Math.abs(v.z - 128) < 4.0;
        if (atCrossX && atCrossZ && Math.random() < 0.02) {
          const turnDir = Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2;
          v.yaw += turnDir;
          v.turnCooldown = 4.5;
        }
      }

      if (v.x > 74 || v.x < -256 || v.z > 192 || v.z < -275) {
        v.x = THREE.MathUtils.clamp(v.x, -255, 73);
        v.z = THREE.MathUtils.clamp(v.z, -274, 191);
        v.yaw += Math.PI;
        v.turnCooldown = 2.0;
      }
      v.mesh.rotation.y = v.yaw;
      v.mesh.position.set(v.x, Math.max(0, groundHeightAt(v.x, v.z)), v.z);
    }

    // Update NPCs
    for (const npc of this.npcs) {
      if (npc.hitFlashTimer > 0) {
        npc.hitFlashTimer -= dt;
      }
      const distPlayer = Math.hypot(npc.x - this.px, npc.z - this.pz);

      if (npc.role === 'police') {
        if (npc.aiTimer && npc.aiTimer > 0) npc.aiTimer -= dt;
        if (npc.aiReloadTimer && npc.aiReloadTimer > 0) npc.aiReloadTimer -= dt;

        // Detect closest hostile target: wanted player OR nearby actively hostile rival gangster
        let targetX = this.px;
        let targetY = this.py + 1.2;
        let targetZ = this.pz;
        let hasTarget = this.wantedStars > 0 && distPlayer < 48;
        let bestTargetDist = hasTarget ? distPlayer : 32;

        for (const other of this.npcs) {
          if (other.role !== 'mafia') continue;
          const d = Math.hypot(other.x - npc.x, other.z - npc.z);
          const mafiaActive =
            other.aiState === 'engage' || other.aiState === 'flank' || d < 16;
          if (mafiaActive && d < bestTargetDist) {
            bestTargetDist = d;
            targetX = other.x;
            targetY = other.y + 1.2;
            targetZ = other.z;
            hasTarget = true;
          }
        }

        if (hasTarget) {
          npc.aiState = bestTargetDist > 16 ? 'pursue' : 'engage';
          const ang = Math.atan2(targetX - npc.x, targetZ - npc.z);
          npc.yaw = ang;

          if (bestTargetDist > 14) {
            const nx = npc.x + Math.sin(ang) * npc.speed * dt;
            const nz = npc.z + Math.cos(ang) * npc.speed * dt;
            if (!this.hitsBuilding(nx, nz, 0.55) && groundHeightAt(nx, nz) > -0.1) {
              npc.x = nx;
              npc.z = nz;
            }
            this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 9.5));
          } else {
            // Tactical lateral strafing while engaging
            const sDir = npc.strafeDir ?? 1;
            const sx = npc.x + Math.cos(ang) * sDir * 2.1 * dt;
            const sz = npc.z - Math.sin(ang) * sDir * 2.1 * dt;
            if (!this.hitsBuilding(sx, sz, 0.55) && groundHeightAt(sx, sz) > -0.1) {
              npc.x = sx;
              npc.z = sz;
            } else {
              npc.strafeDir = -sDir;
            }
            this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 6.5));
          }

          if (bestTargetDist < 30 && (!npc.aiReloadTimer || npc.aiReloadTimer <= 0)) {
            npc.fireCooldown -= dt;
            if (npc.fireCooldown <= 0) {
              const shotsLeft = (npc.burstShotsLeft ?? 3) - 1;
              npc.burstShotsLeft = shotsLeft;
              if (shotsLeft <= 0) {
                npc.burstShotsLeft = 3;
                npc.aiReloadTimer = 1.65;
                npc.fireCooldown = 0.45;
              } else {
                npc.fireCooldown = 0.42;
              }
              this.fireNpcShot(npc, targetX, targetY, targetZ, 7, false);
            }
          }
        } else if (
          npc.aiState === 'investigate' &&
          npc.investigateX !== undefined &&
          npc.investigateZ !== undefined &&
          (npc.aiTimer ?? 0) > 0
        ) {
          const dInv = Math.hypot(npc.investigateX - npc.x, npc.investigateZ - npc.z);
          if (dInv > 3.5) {
            const ang = Math.atan2(npc.investigateX - npc.x, npc.investigateZ - npc.z);
            npc.yaw = ang;
            const nx = npc.x + Math.sin(ang) * (npc.speed * 0.85) * dt;
            const nz = npc.z + Math.cos(ang) * (npc.speed * 0.85) * dt;
            if (!this.hitsBuilding(nx, nz, 0.6) && groundHeightAt(nx, nz) > -0.1) {
              npc.x = nx;
              npc.z = nz;
            } else {
              npc.aiState = 'patrol';
            }
            this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 7.5));
          } else {
            npc.yaw += dt * 1.4;
            this.animateCharacterLimbs(npc.mesh, 0);
          }
        } else {
          npc.aiState = 'patrol';
          const cx = npc.patrolCenterX ?? npc.homeX;
          const cz = npc.patrolCenterZ ?? npc.homeZ;
          npc.wanderTimer -= dt;
          if (npc.wanderTimer <= 0) {
            npc.wanderTimer = 2.5 + Math.random() * 3.5;
            const dHome = Math.hypot(npc.x - cx, npc.z - cz);
            if (dHome > 11) {
              npc.yaw = Math.atan2(cx - npc.x, cz - npc.z);
            } else {
              npc.yaw += (Math.random() - 0.5) * 1.8;
            }
          }
          const nx = npc.x + Math.sin(npc.yaw) * 1.8 * dt;
          const nz = npc.z + Math.cos(npc.yaw) * 1.8 * dt;
          if (!this.hitsBuilding(nx, nz, 0.6) && groundHeightAt(nx, nz) > -0.1) {
            npc.x = nx;
            npc.z = nz;
          } else {
            npc.yaw += Math.PI * 0.7;
          }
          this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 4.5 + npc.homeX));
        }
      } else if (npc.role === 'mafia') {
        if (npc.aiTimer && npc.aiTimer > 0) npc.aiTimer -= dt;
        if (npc.aiReloadTimer && npc.aiReloadTimer > 0) npc.aiReloadTimer -= dt;

        // Pick closest threat: player (when provoked or KOS turf), police, ally, or partner
        let targetX = this.px;
        let targetY = this.py + 1.2;
        let targetZ = this.pz;
        let engagePlayer = false;
        let bestDist = Infinity;

        const playerArmedOrWanted = this.weaponId !== 'fists' || this.wantedStars > 0;
        const playerProvoked =
          Boolean(npc.targetIsPlayer) ||
          Boolean(npc.hostileOnSight) ||
          (npc.aiState === 'engage' && distPlayer < 32);

        if (distPlayer < 26 && (playerProvoked || playerArmedOrWanted)) {
          bestDist = distPlayer;
          engagePlayer = true;
        }

        for (const other of this.npcs) {
          if (other.role !== 'police' && other.role !== 'ally' && other.role !== 'partner') continue;
          const d = Math.hypot(other.x - npc.x, other.z - npc.z);
          const policeClose = other.role === 'police' && (d < 20 || other.aiState === 'engage');
          const allyClose = (other.role === 'ally' || other.role === 'partner') && d < 22;
          if ((policeClose || allyClose) && d < bestDist) {
            bestDist = d;
            targetX = other.x;
            targetY = other.y + 1.2;
            targetZ = other.z;
            engagePlayer = false;
          }
        }

        if (npc.hp < npc.maxHp * 0.26 && bestDist < 24) {
          npc.aiState = 'retreat';
        }

        if (npc.aiState === 'retreat' && bestDist < 26) {
          const awayAng = Math.atan2(npc.x - targetX, npc.z - targetZ);
          npc.yaw = awayAng;
          const nx = npc.x + Math.sin(awayAng) * (npc.speed * 1.05) * dt;
          const nz = npc.z + Math.cos(awayAng) * (npc.speed * 1.05) * dt;
          if (!this.hitsBuilding(nx, nz, 0.55) && groundHeightAt(nx, nz) > -0.1) {
            npc.x = nx;
            npc.z = nz;
          }
          this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 11));
        } else if (bestDist < 28) {
          npc.aiState = bestDist < 13 ? 'flank' : 'engage';
          const ang = Math.atan2(targetX - npc.x, targetZ - npc.z);
          npc.yaw = ang;

          if (bestDist > 11) {
            const nx = npc.x + Math.sin(ang) * npc.speed * dt;
            const nz = npc.z + Math.cos(ang) * npc.speed * dt;
            if (!this.hitsBuilding(nx, nz, 0.55) && groundHeightAt(nx, nz) > -0.1) {
              npc.x = nx;
              npc.z = nz;
            }
            this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 9));
          } else {
            const sDir = npc.strafeDir ?? 1;
            const sx = npc.x + Math.cos(ang) * sDir * 2.4 * dt;
            const sz = npc.z - Math.sin(ang) * sDir * 2.4 * dt;
            if (!this.hitsBuilding(sx, sz, 0.55) && groundHeightAt(sx, sz) > -0.1) {
              npc.x = sx;
              npc.z = sz;
            } else {
              npc.strafeDir = -sDir;
            }
            this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 7));
          }

          if (!npc.aiReloadTimer || npc.aiReloadTimer <= 0) {
            npc.fireCooldown -= dt;
            if (npc.fireCooldown <= 0) {
              const shotsLeft = (npc.burstShotsLeft ?? 3) - 1;
              npc.burstShotsLeft = shotsLeft;
              if (shotsLeft <= 0) {
                npc.burstShotsLeft = 3;
                npc.aiReloadTimer = 1.7;
                npc.fireCooldown = 0.5;
              } else {
                npc.fireCooldown = 0.45;
              }
              this.fireNpcShot(npc, targetX, targetY, targetZ, 8, false);
              if (engagePlayer) npc.targetIsPlayer = true;
            }
          }
        } else if (!npc.hostileOnSight && distPlayer < 17) {
          // Non-KOS turf guards warn unarmed player first before escalating
          npc.aiState = 'warn';
          npc.yaw = Math.atan2(this.px - npc.x, this.pz - npc.z);
          npc.warnTimer = (npc.warnTimer ?? 0) + dt;
          if (this.turfWarnCooldown <= 0) {
            this.turfWarnCooldown = 8.5;
            this.showToast(
              `${npc.factionName ?? 'Rival Gang'}: "Wrong block, bhai! Put away weapons & step back!"`,
            );
          }
          if (npc.warnTimer > 4.2) {
            npc.targetIsPlayer = true;
            npc.aiState = 'engage';
          }
          this.animateCharacterLimbs(npc.mesh, 0);
        } else {
          npc.aiState = 'guard_turf';
          npc.warnTimer = Math.max(0, (npc.warnTimer ?? 0) - dt);
          const cx = npc.patrolCenterX ?? npc.homeX;
          const cz = npc.patrolCenterZ ?? npc.homeZ;
          npc.wanderTimer -= dt;
          if (npc.wanderTimer <= 0) {
            npc.wanderTimer = 3.0 + Math.random() * 3.0;
            const dHome = Math.hypot(npc.x - cx, npc.z - cz);
            npc.yaw = dHome > 9 ? Math.atan2(cx - npc.x, cz - npc.z) : npc.yaw + (Math.random() - 0.5) * 1.4;
          }
          const nx = npc.x + Math.sin(npc.yaw) * 1.35 * dt;
          const nz = npc.z + Math.cos(npc.yaw) * 1.35 * dt;
          if (!this.hitsBuilding(nx, nz, 0.55) && groundHeightAt(nx, nz) > -0.1) {
            npc.x = nx;
            npc.z = nz;
          } else {
            npc.yaw += Math.PI * 0.7;
          }
          this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 3.5 + npc.homeX));
        }
      } else if (npc.role === 'partner') {
        if (distPlayer < 6.5) {
          npc.yaw = Math.atan2(this.px - npc.x, this.pz - npc.z);
        }
        npc.fireCooldown -= dt;
        let threat: NpcEntity | null = null;
        let bestThreatDist = 26;
        for (const e of this.npcs) {
          if (e.role === 'mafia' || (e.role === 'police' && this.wantedStars > 0)) {
            const d = Math.hypot(e.x - npc.x, e.z - npc.z);
            if (d < bestThreatDist) {
              bestThreatDist = d;
              threat = e;
            }
          }
        }
        if (threat) {
          npc.yaw = Math.atan2(threat.x - npc.x, threat.z - npc.z);
          if (npc.fireCooldown <= 0) {
            npc.fireCooldown = 0.72;
            this.fireNpcShot(npc, threat.x, threat.y + 1.2, threat.z, 22, true);
          }
        }
        this.animateCharacterLimbs(npc.mesh, 0);
      } else if (npc.role === 'ally') {
        if (npc.isBaseGuard) {
          const dHome = Math.hypot(npc.homeX - npc.x, npc.homeZ - npc.z);
          if (dHome > 2.2) {
            const ang = Math.atan2(npc.homeX - npc.x, npc.homeZ - npc.z);
            npc.yaw = ang;
            npc.x += Math.sin(ang) * 3.8 * dt;
            npc.z += Math.cos(ang) * 3.8 * dt;
            this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 7));
          } else {
            if (distPlayer < 8) {
              npc.yaw = Math.atan2(this.px - npc.x, this.pz - npc.z);
            }
            this.animateCharacterLimbs(npc.mesh, 0);
          }

          npc.fireCooldown -= dt;
          if (npc.fireCooldown <= 0) {
            let target: NpcEntity | null = null;
            let bestDist = 28;
            for (const e of this.npcs) {
              if (e.role === 'mafia' || (e.role === 'police' && this.wantedStars > 0)) {
                const d = Math.hypot(e.x - npc.x, e.z - npc.z);
                if (d < bestDist) {
                  bestDist = d;
                  target = e;
                }
              }
            }
            if (target) {
              npc.fireCooldown = 0.78;
              npc.yaw = Math.atan2(target.x - npc.x, target.z - npc.z);
              this.fireNpcShot(npc, target.x, target.y + 1.2, target.z, 26, true, 0.35);
            }
          }
        } else {

        const vehicleAllowsGang =
          this.activeVehicle !== null &&
          this.activeVehicle.type !== 'horse' &&
          this.activeVehicle.type !== 'submarine';

        if (vehicleAllowsGang && this.activeVehicle) {
          const av = this.activeVehicle;
          if (npc.boardedVehicleId !== av.id) {
            if (distPlayer < 6.5) {
              npc.boardedVehicleId = av.id;
              npc.mesh.visible = false;
              npc.x = av.x;
              npc.y = av.y;
              npc.z = av.z;
            } else {
              const ang = Math.atan2(av.x - npc.x, av.z - npc.z);
              npc.yaw = ang;
              npc.x += Math.sin(ang) * 9.5 * dt;
              npc.z += Math.cos(ang) * 9.5 * dt;
              this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 13));
            }
          } else {
            // Boarded inside player's vehicle — track vehicle & perform drive-by shots!
            npc.mesh.visible = false;
            npc.x = av.x;
            npc.y = av.y + 0.5;
            npc.z = av.z;
            npc.yaw = av.yaw;
          }
        } else {
          if (npc.boardedVehicleId) {
            npc.boardedVehicleId = null;
            npc.mesh.visible = true;
          }
          // Follow player in staggered gang squad formation
          const fIdx = npc.formationIndex ?? 0;
          const formAngle = this.pyaw + Math.PI + ((fIdx % 4) - 1.5) * 0.65;
          const formRadius = 2.6 + Math.floor(fIdx / 2) * 1.6;
          const goalX = this.px + Math.sin(formAngle) * formRadius;
          const goalZ = this.pz + Math.cos(formAngle) * formRadius;
          const dGoal = Math.hypot(goalX - npc.x, goalZ - npc.z);
          if (dGoal > 18) {
            // Catch up immediately if player sprinted far ahead
            npc.x = goalX;
            npc.z = goalZ;
          } else if (dGoal > 1.4) {
            const ang = Math.atan2(goalX - npc.x, goalZ - npc.z);
            npc.yaw = ang;
            const spd = dGoal > 6 ? 8.8 : 6.6;
            npc.x += Math.sin(ang) * spd * dt;
            npc.z += Math.cos(ang) * spd * dt;
            this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 10));
          } else {
            this.animateCharacterLimbs(npc.mesh, 0);
          }
        }

        // Engage hostile Mafia & pursued Police (both on foot and drive-by inside vehicle!)
        let target: NpcEntity | null = null;
        let bestDist = npc.boardedVehicleId ? 38 : 30;
        for (const e of this.npcs) {
          if (e.role === 'mafia' || (e.role === 'police' && this.wantedStars > 0)) {
            const d = Math.hypot(e.x - npc.x, e.z - npc.z);
            if (d < bestDist) {
              bestDist = d;
              target = e;
            }
          }
        }

        // Gang Loyalty progression while surviving alongside player
        if (this.phase === 'playing' && (npc.isRecruit || npc.isCrew)) {
          if (npc.boardedVehicleId || distPlayer < 46) {
            npc.survivalSec = (npc.survivalSec ?? 0) + dt;
            const inFirefight = Boolean(target) || this.wantedStars > 0;
            const xpRate = 2.4 + (inFirefight ? 2.2 : 0);
            this.grantAllyLoyaltyXp(npc, xpRate * dt);
          }
          const curLvl = npc.loyaltyLevel ?? 1;
          if (curLvl >= 2 && npc.hp < npc.maxHp && npc.hitFlashTimer <= 0) {
            npc.hp = Math.min(npc.maxHp, npc.hp + (0.8 + (curLvl - 1) * 0.65) * dt);
          }
        }

        const { tier } = getGangLoyaltyTier(npc.loyaltyXp ?? 0);
        npc.fireCooldown -= dt;
        if (npc.fireCooldown <= 0 && target) {
          npc.fireCooldown = npc.boardedVehicleId ? tier.fireCooldown * 0.82 : tier.fireCooldown;
          npc.yaw = Math.atan2(target.x - npc.x, target.z - npc.z);
          this.fireNpcShot(
            npc,
            target.x,
            target.y + 1.2,
            target.z,
            tier.damage,
            true,
            tier.spreadRadius,
          );
        }
        }
      } else if (npc.role === 'contact' || npc.role === 'spouse') {
        // Turn gently toward player when close so meeting feels alive
        if (distPlayer < 6.5) {
          npc.yaw = Math.atan2(this.px - npc.x, this.pz - npc.z);
        }
        this.animateCharacterLimbs(npc.mesh, 0);
      } else if (npc.role === 'pedestrian') {
        const leftArm = npc.mesh.userData.leftArm as THREE.Object3D | undefined;
        const rightArm = npc.mesh.userData.rightArm as THREE.Object3D | undefined;
        const tNow = this.clock.elapsedTime + npc.homeX;

        // 1) Update daily schedule phase based on world clock (timeOfDay)
        const nextAct = this.resolveScheduleActivity(this.timeOfDay, npc.archetype);
        if (npc.scheduleActivity !== nextAct) {
          npc.scheduleActivity = nextAct;
          if (
            npc.behaviorState !== 'flee' &&
            npc.behaviorState !== 'report_crime'
          ) {
            npc.behaviorState = 'walk';
            npc.envTarget = this.pickScheduleTarget(npc, nextAct);
          }
        }

        // 2) Realistic threat & crime reaction priority: Flee -> Report Crime -> Cautious -> Schedule
        if (npc.behaviorState === 'report_crime') {
          npc.crimeReportTimer = (npc.crimeReportTimer ?? 0) - dt;
          npc.yaw = Math.atan2(this.px - npc.x, this.pz - npc.z);
          this.animateCharacterLimbs(npc.mesh, 0);
          if (rightArm) {
            // Holding phone up to ear while reporting crime to 100
            rightArm.rotation.x = -2.35 + Math.sin(tNow * 8) * 0.06;
          }
          if (leftArm) {
            leftArm.rotation.x = -0.35;
          }
          // If player moved far out of sight (> 34m), witness loses sight; otherwise crime is reported!
          if ((npc.crimeReportTimer ?? 0) <= 0) {
            if (distPlayer < 34) {
              this.addWanted(1);
              this.showToast(`${npc.name || 'Witness'} reported you to Mumbai Police (+1★)!`);
            }
            npc.behaviorState = 'flee';
            npc.panicTimer = 5.5;
          }
        } else if (npc.panicTimer && npc.panicTimer > 0) {
          npc.panicTimer = Math.max(0, npc.panicTimer - dt);
          npc.behaviorState = 'flee';
        } else if (npc.behaviorState === 'flee') {
          npc.behaviorState = 'walk';
          npc.envTarget = this.pickScheduleTarget(npc, npc.scheduleActivity ?? 'working');
        } else if (
          distPlayer < 9.5 &&
          (this.wantedStars >= 2 || (this.weaponId !== 'fists' && !this.activeVehicle))
        ) {
          npc.behaviorState = 'cautious';
        } else if (npc.behaviorState === 'cautious' && (distPlayer > 13 || (this.wantedStars < 2 && this.weaponId === 'fists'))) {
          npc.behaviorState = 'walk';
        }

        // Reset subtle crouching if waking up
        npc.mesh.position.y = groundHeightAt(npc.x, npc.z);

        if (npc.waveTimer && npc.waveTimer > 0) {
          npc.yaw = Math.atan2(this.px - npc.x, this.pz - npc.z);
          this.animateCharacterLimbs(npc.mesh, 0);
        } else if (npc.behaviorState === 'report_crime') {
          // Handled above
        } else if (npc.behaviorState === 'flee') {
          // Sprint away from gunfire/danger with panicked arms
          const awayAng = Math.atan2(npc.x - this.px, npc.z - this.pz);
          npc.yaw = awayAng;
          const nx = npc.x + Math.sin(awayAng) * 5.1 * dt;
          const nz = npc.z + Math.cos(awayAng) * 5.1 * dt;
          if (!this.hitsBuilding(nx, nz, 0.55) && groundHeightAt(nx, nz) > -0.1) {
            npc.x = nx;
            npc.z = nz;
          }
          this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 13.5 + npc.homeX));
          if (leftArm) leftArm.rotation.x = -2.4 + Math.sin(tNow * 14) * 0.25;
          if (rightArm) rightArm.rotation.x = -2.4 - Math.sin(tNow * 14) * 0.25;
        } else if (npc.behaviorState === 'cautious') {
          // Back away cautiously when player waves a firearm or is wanted nearby
          const awayAng = Math.atan2(npc.x - this.px, npc.z - this.pz);
          npc.yaw = Math.atan2(this.px - npc.x, this.pz - npc.z);
          const nx = npc.x + Math.sin(awayAng) * 1.9 * dt;
          const nz = npc.z + Math.cos(awayAng) * 1.9 * dt;
          if (!this.hitsBuilding(nx, nz, 0.55) && groundHeightAt(nx, nz) > -0.1) {
            npc.x = nx;
            npc.z = nz;
          }
          this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 5 + npc.homeX) * 0.45);
          if (leftArm) leftArm.rotation.x = -1.65;
          if (rightArm) rightArm.rotation.x = -1.65;
        } else if (npc.behaviorState === 'sleeping') {
          // Resting/sleeping posture near home doorway at night
          this.animateCharacterLimbs(npc.mesh, 0);
          npc.mesh.rotation.x = 0.08 * Math.sin(tNow * 1.4);
          if (npc.scheduleActivity !== 'sleeping') {
            npc.mesh.rotation.x = 0;
            npc.behaviorState = 'walk';
            npc.envTarget = this.pickScheduleTarget(npc, npc.scheduleActivity ?? 'commute');
          }
        } else if (npc.behaviorState === 'interact_env') {
          // Schedule-driven destination activity (working / eating / leisure)
          npc.behaviorTimer = (npc.behaviorTimer ?? 2) - dt;
          if (npc.envTarget) {
            npc.yaw = Math.atan2(npc.envTarget[0] - npc.x, npc.envTarget[1] - npc.z);
          }
          this.animateCharacterLimbs(npc.mesh, 0);
          const act = npc.scheduleActivity ?? 'working';
          if (act === 'eating' && rightArm) {
            // Drinking masala chai / eating street food
            rightArm.rotation.x = -1.45 + Math.sin(tNow * 4.2) * 0.32;
            if (leftArm) leftArm.rotation.x = -0.5;
          } else if (act === 'sleeping') {
            npc.behaviorState = 'sleeping';
          } else if (npc.archetype === 'executive' && leftArm) {
            leftArm.rotation.x = -1.18 + Math.sin(tNow * 2) * 0.08;
          } else if (npc.archetype === 'hawker' && rightArm) {
            rightArm.rotation.x = -0.95 + Math.sin(tNow * 6.5) * 0.42;
          } else if (npc.archetype === 'villager' && leftArm && rightArm) {
            leftArm.rotation.x = -0.85;
            rightArm.rotation.x = -0.85;
          } else if (npc.archetype === 'engineer' && rightArm) {
            rightArm.rotation.x = -0.75 + Math.sin(tNow * 3) * 0.2;
          }
          if ((npc.behaviorTimer ?? 0) <= 0 && npc.behaviorState !== 'sleeping') {
            npc.behaviorState = 'walk';
            npc.behaviorTimer = 5 + Math.random() * 5;
            npc.envTarget = this.pickScheduleTarget(npc, npc.scheduleActivity ?? 'working');
          }
        } else {
          // Walk toward scheduled anchor while avoiding moving traffic
          npc.mesh.rotation.x = 0;
          let yieldForTraffic = false;
          for (const v of this.vehicles) {
            if (Math.abs(v.speed) > 1.8 && Math.hypot(v.x - npc.x, v.z - npc.z) < 5.2) {
              npc.yaw = Math.atan2(npc.x - v.x, npc.z - v.z);
              yieldForTraffic = true;
              break;
            }
          }

          if (!yieldForTraffic) {
            npc.wanderTimer -= dt;
            if (npc.envTarget) {
              const dEnv = Math.hypot(npc.envTarget[0] - npc.x, npc.envTarget[1] - npc.z);
              if (dEnv < 3.6) {
                if (npc.scheduleActivity === 'sleeping') {
                  npc.behaviorState = 'sleeping';
                } else {
                  npc.behaviorState = 'interact_env';
                  npc.behaviorTimer = 4.0 + Math.random() * 4.5;
                }
              } else if (npc.wanderTimer <= 0) {
                npc.wanderTimer = 1.6 + Math.random() * 2.2;
                const targetYaw = Math.atan2(npc.envTarget[0] - npc.x, npc.envTarget[1] - npc.z);
                npc.yaw = targetYaw + (Math.random() - 0.5) * 0.48;
              }
            } else if (npc.wanderTimer <= 0) {
              npc.wanderTimer = 2 + Math.random() * 3.5;
              npc.yaw += (Math.random() - 0.5) * 2.0;
            }
          }

          const moveSpd =
            npc.scheduleActivity === 'commute' ? npc.speed * 1.25 : npc.speed;
          const nx = npc.x + Math.sin(npc.yaw) * moveSpd * dt;
          const nz = npc.z + Math.cos(npc.yaw) * moveSpd * dt;
          if (!this.hitsBuilding(nx, nz, 0.55) && groundHeightAt(nx, nz) > -0.1) {
            npc.x = nx;
            npc.z = nz;
          } else {
            npc.yaw += Math.PI * 0.65;
          }
          this.animateCharacterLimbs(npc.mesh, Math.sin(this.clock.elapsedTime * 5.2 + npc.homeX));
        }
      }

      if (npc.waveTimer && npc.waveTimer > 0) {
        npc.waveTimer = Math.max(0, npc.waveTimer - dt);
        const rightArm = npc.mesh.userData.rightArm as THREE.Object3D | undefined;
        if (rightArm) {
          rightArm.rotation.x = -2.25 + Math.sin(this.clock.elapsedTime * 14) * 0.45;
        }
      }

      npc.y = groundHeightAt(npc.x, npc.z);
      const sleepDrop = npc.behaviorState === 'sleeping' ? -0.42 : 0;
      npc.mesh.position.set(npc.x, npc.y + sleepDrop, npc.z);
      npc.mesh.rotation.y = npc.yaw;
    }

    // Dynamic District-Based Pedestrian Archetype Spawner & Recycler
    this.updateDistrictPedestrians(dt);
  }

  private pickArchetypeForCoord(x: number, z: number): { archetype: PedestrianArchetype; district: DistrictId } {
    const dist = getDistrictAt(x, z).id;
    if (dist === 'beach') {
      return { archetype: Math.random() < 0.85 ? 'beachgoer' : 'hawker', district: dist };
    }
    if (dist === 'village') {
      return { archetype: Math.random() < 0.85 ? 'villager' : 'hawker', district: dist };
    }
    if (dist === 'cyber_city') {
      return { archetype: Math.random() < 0.72 ? 'executive' : 'engineer', district: dist };
    }
    if (dist === 'west_end') {
      return { archetype: Math.random() < 0.55 ? 'commuter' : 'hawker', district: dist };
    }
    if (dist === 'south_harbor') {
      return { archetype: Math.random() < 0.65 ? 'engineer' : 'commuter', district: dist };
    }
    if (dist === 'railway' || dist === 'airport') {
      return { archetype: Math.random() < 0.72 ? 'commuter' : 'engineer', district: dist };
    }
    if (dist === 'military' || dist === 'island') {
      return { archetype: Math.random() < 0.6 ? 'engineer' : 'commuter', district: dist };
    }
    // Downtown sub-zones: Construction Site, Bazaar Market, or Financial Core
    if (Math.hypot(x - 44, z - 42) < 26) {
      return { archetype: Math.random() < 0.7 ? 'engineer' : 'executive', district: dist };
    }
    if (z >= 9 && Math.abs(x) < 40) {
      return { archetype: Math.random() < 0.68 ? 'hawker' : 'commuter', district: dist };
    }
    if (z < 9) {
      return { archetype: Math.random() < 0.8 ? 'executive' : 'commuter', district: dist };
    }
    return { archetype: Math.random() < 0.5 ? 'executive' : 'hawker', district: dist };
  }

  private pickEnvTargetForArchetype(archetype: PedestrianArchetype, fx: number, fz: number): [number, number] {
    const pools: Record<PedestrianArchetype, [number, number][]> = {
      executive: [
        [14, -13],
        [-34, -9],
        [-14, -5],
        [-7.2, -16],
        [40, -26],
        [24, -202],
        [-92, -210],
      ],
      hawker: [
        [-18, 25],
        [-11, 25],
        [-4, 25],
        [3, 25],
        [28, 10],
        [-210, 8],
      ],
      beachgoer: [
        [84, 0],
        [76, 32],
        [88, -12],
        [88, 26],
      ],
      commuter: [
        [-36, 73],
        [7.2, 16],
        [-7.2, -16],
        [54, 14],
        [22, -128],
        [-195, 73],
        [-182, 24],
      ],
      villager: [
        [-86, -2],
        [-98, 16],
        [-114, 30],
        [-92, 46],
      ],
      engineer: [
        [44, 34],
        [22, -108],
        [-106, -98],
        [-130, 185],
        [-64, -245],
      ],
    };
    const list = pools[archetype];
    let best = list[Math.floor(Math.random() * list.length)];
    // Prefer a reachable target within same zone
    for (let i = 0; i < 3; i++) {
      const cand = list[Math.floor(Math.random() * list.length)];
      if (Math.hypot(cand[0] - fx, cand[1] - fz) < Math.hypot(best[0] - fx, best[1] - fz)) {
        best = cand;
      }
    }
    return best;
  }

  private resolveScheduleActivity(
    hour: number,
    archetype?: PedestrianArchetype,
  ): NonNullable<NpcEntity['scheduleActivity']> {
    if (hour >= 22.5 || hour < 6.0) {
      // Beachgoers & some commuters stay out a bit later for nightlife
      if (archetype === 'beachgoer' && (hour < 0.5 || hour >= 22.5)) return 'leisure';
      return 'sleeping';
    }
    if (hour >= 6.0 && hour < 9.0) return 'commute';
    if ((hour >= 13.0 && hour < 14.2) || (hour >= 19.5 && hour < 21.0)) return 'eating';
    if (hour >= 18.0 && hour < 22.5) return 'leisure';
    return 'working';
  }

  private pickScheduleTarget(
    npc: NpcEntity,
    activity: NonNullable<NpcEntity['scheduleActivity']>,
  ): [number, number] {
    if (activity === 'sleeping') {
      return npc.homeAnchor ?? [npc.homeX, npc.homeZ];
    }
    if (activity === 'eating') {
      return npc.foodAnchor ?? [-10, 25];
    }
    if (activity === 'leisure') {
      const leisureSpots: [number, number][] = [
        [76, 18],
        [-82, -55],
        [-41, 50],
        [28, 16],
        [-88, 10],
      ];
      return leisureSpots[Math.floor(Math.abs(npc.homeX)) % leisureSpots.length];
    }
    return npc.workAnchor ?? this.pickEnvTargetForArchetype(npc.archetype ?? 'executive', npc.x, npc.z);
  }

  private pickNearestAnchor(pool: [number, number][], x: number, z: number): [number, number] {
    let best = pool[0];
    let bestD = Infinity;
    for (const pt of pool) {
      const d = Math.hypot(pt[0] - x, pt[1] - z);
      if (d < bestD) {
        bestD = d;
        best = pt;
      }
    }
    return best;
  }

  private spawnDistrictPedestrianAt(x: number, z: number): NpcEntity | null {
    if (groundHeightAt(x, z) < -0.05 || this.hitsBuilding(x, z, 0.8)) return null;
    const { archetype, district } = this.pickArchetypeForCoord(x, z);
    const isFem = Math.random() < 0.45;
    const hairOpts: HairStyleId[] = ['pompadour', 'undercut', 'buzz', 'spiky'];

    const profileMap: Record<
      PedestrianArchetype,
      {
        titles: string[];
        jackets: number[];
        pants: number[];
        accents: number[];
        greetings: string[];
        names: string[];
        speed: number;
      }
    > = {
      executive: {
        titles: ['Financial Executive', 'Investment Banker', 'Corporate Advisor', 'Tech Founder'],
        jackets: [0x1e293b, 0x172554, 0x334155, 0x27272a],
        pants: [0x0f172a, 0x18181b],
        accents: [0xb91c1c, 0xd97706, 0x2563eb],
        greetings: [
          'Checking my watch before a high-stakes meeting at Reserve Bank plaza.',
          'Markets in Mumbai are booming! Love seeing exotic supercars outside the towers.',
          'Just stepped out of the glass lobby — stay sharp around the financial district.',
        ],
        names: ['Arjun', 'Rohan V.', 'Nandini', 'Karanvir', 'Meera S.', 'Siddharth'],
        speed: 2.5,
      },
      hawker: {
        titles: ['Bazaar Street Hawker', 'Spice & Mango Vendor', 'Street Chai Seller', 'Market Artisan'],
        jackets: [0xf97316, 0x15803d, 0xca8a04, 0xe11d48],
        pants: [0x451a03, 0x1f2937],
        accents: [0xfacc15, 0xf97316, 0x10b981],
        greetings: [
          'Fresh Alphonso mangoes, masala snacks, and cold nimbu paani right by the stalls!',
          'Best bazaar bargains in town! Come browse our spice baskets anytime.',
          'Bazaar street never slows down — every customer brings good fortune!',
        ],
        names: ['Ramesh', 'Lata', 'Suresh', 'Gopal', 'Kanta', 'Manoj'],
        speed: 1.9,
      },
      beachgoer: {
        titles: ['Juhu Beachgoer', 'Coastal Jogger', 'Promenade Tourist', 'Sunset Stroller'],
        jackets: [0x06b6d4, 0xf43f5e, 0xfacc15, 0xf8fafc],
        pants: [0x3b82f6, 0xd6d3d1],
        accents: [0xfef08a, 0x38bdf8],
        greetings: [
          'The ocean breeze past Gateway of Bharat is unbeatable at this hour!',
          'Heading over toward the Fitness & Pool Club along Juhu Beach.',
          'Saw a chopper and a submarine out on the bay earlier — wild day!',
        ],
        names: ['Tanya', 'Kabir M.', 'Aisha', 'Zoya', 'Devansh', 'Sahil'],
        speed: 2.2,
      },
      commuter: {
        titles: ['Metro Commuter', 'Express Rail Passenger', 'Airport Traveler', 'Bus Rider'],
        jackets: [0x2563eb, 0x4d7c0f, 0x9f1239, 0x475569],
        pants: [0x1e293b, 0x334155],
        accents: [0xf59e0b, 0xe2e8f0],
        greetings: [
          'Just waiting by the bus shelter — the Express Train at Central Junction is right on time!',
          'Heading toward Bharat Intl. Airport with my bag. Safe travels!',
          'Those Kaali-Peeli taxis and Bajaj autos get you anywhere fast.',
        ],
        names: ['Nikhil', 'Pooja', 'Omkar', 'Shruti', 'Pranav', 'Anjali'],
        speed: 2.6,
      },
      villager: {
        titles: ['Konkan Village Artisan', 'Heritage Farmer', 'Mandir Devotee', 'Stable Keeper'],
        jackets: [0xfef3c7, 0xc2410c, 0x65a30d, 0xd97706],
        pants: [0x78350f, 0x451a03],
        accents: [0xf97316, 0xfef08a],
        greetings: [
          'Namaste! Morning bells at the Sandstone Mandir echo across the whole Konkan valley.',
          'Fresh produce from our huts is heading straight to the Downtown Bazaar.',
          'Take a Marwari stallion from the village stables if you love riding the hills!',
        ],
        names: ['Ganpat', 'Savita', 'Tukaram', 'Radha', 'Vithal', 'Laxmi'],
        speed: 1.85,
      },
      engineer: {
        titles: ['Skyline Site Engineer', 'Structural Inspector', 'Runway Technician', 'Tower Foreman'],
        jackets: [0x334155, 0x78716c, 0x1e3a8a],
        pants: [0x1e293b, 0x292524],
        accents: [0xf97316, 0xfacc15],
        greetings: [
          'Checking steel beams on the Skyline Builders crane — five floors up and rising!',
          'Keeping runway beacons and radar towers running smoothly today.',
          'Hard hat on, blueprints checked — Mumbai’s skyline never stops growing.',
        ],
        names: ['Vikrant', 'Deepak', 'Sonal', 'Harish', 'Ritu', 'Ashok'],
        speed: 2.15,
      },
    };

    const p = profileMap[archetype];
    const idx = Math.floor(Math.random() * 100);
    const npc = this.spawnNpc('pedestrian', x, z, {
      jacketColor: p.jackets[idx % p.jackets.length],
      pantsColor: p.pants[idx % p.pants.length],
      accentColor: p.accents[idx % p.accents.length],
      skinColor: idx % 2 === 0 ? 0xb87b4b : 0xc99163,
      hairStyle: isFem ? 'long_waves' : hairOpts[idx % hairOpts.length],
      beardStyle: isFem ? 'clean' : idx % 3 === 0 ? 'stubble' : 'clean',
      hasSunglasses: archetype === 'beachgoer' || (archetype === 'executive' && idx % 3 === 0),
      isFemale: isFem,
      archetype,
    });
    npc.archetype = archetype;
    npc.districtSpawned = district;
    npc.homeAnchor = this.pickNearestAnchor(
      [
        [-16, 40],
        [56, 56],
        [-94, 18],
        [-112, 34],
        [-208, 22],
        [-88, -198],
      ],
      x,
      z,
    );
    npc.workAnchor = this.pickEnvTargetForArchetype(archetype, x, z);
    npc.foodAnchor = this.pickNearestAnchor(
      [
        [-10, 25],
        [28, 12],
        [76, 20],
        [-84, 0],
        [-92, -210],
        [-210, 8],
      ],
      x,
      z,
    );
    npc.scheduleActivity = this.resolveScheduleActivity(this.timeOfDay, archetype);
    npc.behaviorState = npc.scheduleActivity === 'sleeping' ? 'sleeping' : 'walk';
    npc.behaviorTimer = 4 + Math.random() * 4;
    npc.envTarget = this.pickScheduleTarget(npc, npc.scheduleActivity);
    npc.speed = p.speed;
    npc.isDynamicPed = true;
    npc.name = p.names[idx % p.names.length];
    npc.roleTitle = p.titles[idx % p.titles.length];
    npc.greeting = p.greetings[idx % p.greetings.length];
    return npc;
  }

  private updateDistrictPedestrians(dt: number) {
    if (this.witnessToastCooldown > 0) {
      this.witnessToastCooldown = Math.max(0, this.witnessToastCooldown - dt);
    }
    this.pedSpawnTimer += dt;
    if (this.pedSpawnTimer < 0.85) return;
    this.pedSpawnTimer = 0;

    // Recycle dynamic pedestrians far from player (>92m)
    let dynamicCount = 0;
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const npc = this.npcs[i];
      if (!npc.isDynamicPed) continue;
      const dist = Math.hypot(npc.x - this.px, npc.z - this.pz);
      if (dist > 92) {
        this.scene.remove(npc.mesh);
        this.disposeObject3D(npc.mesh);
        this.npcs.splice(i, 1);
      } else {
        dynamicCount += 1;
      }
    }

    // Spawn district-appropriate archetypes when player is on land across Big City
    if (dynamicCount < 32 && groundHeightAt(this.px, this.pz) > -0.1) {
      const toSpawn = Math.min(2, 32 - dynamicCount);
      for (let s = 0; s < toSpawn; s++) {
        for (let attempt = 0; attempt < 4; attempt++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 16 + Math.random() * 44;
          const sx = THREE.MathUtils.clamp(this.px + Math.cos(ang) * dist, -275, 92);
          const sz = THREE.MathUtils.clamp(this.pz + Math.sin(ang) * dist, -285, 200);
          if (this.spawnDistrictPedestrianAt(sx, sz)) break;
        }
      }
    }
  }

  private fireNpcShot(
    npc: NpcEntity,
    tx: number,
    ty: number,
    tz: number,
    dmg: number,
    allyShot = false,
    spreadRadius = 0,
  ) {
    let aimX = tx;
    let aimY = ty;
    let aimZ = tz;
    if (spreadRadius > 0) {
      const distFactor = Math.max(0.45, Math.hypot(tx - npc.x, tz - npc.z) / 20);
      aimX += (Math.random() - 0.5) * 2 * spreadRadius * distFactor;
      aimZ += (Math.random() - 0.5) * 2 * spreadRadius * distFactor;
      aimY += (Math.random() - 0.5) * 0.55 * spreadRadius * distFactor;
    }
    _v1.set(aimX - npc.x, aimY - (npc.y + 1.3), aimZ - npc.z).normalize();
    const tracerColor =
      npc.role === 'police'
        ? 0x38bdf8
        : allyShot
          ? 0xa855f7
          : 0xff4444;
    const tracer = new THREE.Mesh(
      this.npcBulletGeo,
      new THREE.MeshBasicMaterial({ color: tracerColor }),
    );
    tracer.position.set(npc.x, npc.y + 1.3, npc.z);
    this.scene.add(tracer);
    this.bullets.push({
      mesh: tracer,
      x: npc.x,
      y: npc.y + 1.3,
      z: npc.z,
      vx: _v1.x * 60,
      vy: _v1.y * 60,
      vz: _v1.z * 60,
      life: 0.7,
      fromPlayer: allyShot,
      shooterRole: npc.role,
      shooterId: npc.id,
      damage: dmg,
    });
  }

  private updateProjectilesAndSparks(dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.life -= dt;
      b.mesh.position.set(b.x, b.y, b.z);

      let hit = false;
      if (b.fromPlayer) {
        for (const npc of this.npcs) {
          if (
            npc.role === 'spouse' ||
            npc.role === 'ally' ||
            npc.role === 'partner' ||
            npc.role === 'contact'
          ) {
            continue;
          }
          if (Math.hypot(npc.x - b.x, npc.z - b.z) < 0.95 && Math.abs(b.y - (npc.y + 1.1)) < 1.3) {
            this.damageNpc(npc, b.damage, b.shooterRole, b.shooterId);
            hit = true;
            break;
          }
        }
      } else if (b.shooterRole === 'police') {
        for (const npc of this.npcs) {
          if (npc.role !== 'mafia' && npc.role !== 'ally') continue;
          if (Math.hypot(npc.x - b.x, npc.z - b.z) < 0.95 && Math.abs(b.y - (npc.y + 1.1)) < 1.3) {
            this.damageNpc(npc, b.damage, 'police');
            hit = true;
            break;
          }
        }
        if (!hit && this.wantedStars > 0 && Math.hypot(this.px - b.x, this.pz - b.z) < 0.95) {
          this.applyPlayerDamage(b.damage);
          hit = true;
        }
      } else if (b.shooterRole === 'mafia') {
        for (const npc of this.npcs) {
          if (npc.role !== 'police' && npc.role !== 'ally') continue;
          if (Math.hypot(npc.x - b.x, npc.z - b.z) < 0.95 && Math.abs(b.y - (npc.y + 1.1)) < 1.3) {
            this.damageNpc(npc, b.damage, 'mafia');
            hit = true;
            break;
          }
        }
        if (!hit && Math.hypot(this.px - b.x, this.pz - b.z) < 0.95) {
          this.applyPlayerDamage(b.damage);
          hit = true;
        }
      } else {
        if (Math.hypot(this.px - b.x, this.pz - b.z) < 0.95) {
          this.applyPlayerDamage(b.damage);
          hit = true;
        }
      }

      if (!hit) {
        for (let vi = this.vehicles.length - 1; vi >= 0; vi--) {
          const veh = this.vehicles[vi];
          if (veh.destroyed || veh.type === 'horse') continue;
          if (b.fromPlayer && veh === this.activeVehicle) continue;
          const hitRad = veh.type === 'bus' || veh.type === 'airplane' ? 2.8 : 1.95;
          if (
            Math.hypot(veh.x - b.x, veh.z - b.z) < hitRad &&
            Math.abs(b.y - (veh.y + 1.0)) < 1.55
          ) {
            this.spawnSparks(b.x, b.y, b.z, 0xfbbf24, 6, 8);
            gameAudio.playImpact(0.45);
            this.damageVehicle(veh, b.damage);
            hit = true;
            break;
          }
        }
      }

      if (!hit && this.placedBuildings.length > 0) {
        for (let bi = this.placedBuildings.length - 1; bi >= 0; bi--) {
          const bld = this.placedBuildings[bi];
          if (!bld.collider) continue;
          if (
            Math.abs(b.x - bld.collider.x) < bld.collider.hw &&
            Math.abs(b.z - bld.collider.z) < bld.collider.hd &&
            b.y < groundHeightAt(bld.x, bld.z) + 5.2
          ) {
            bld.hp -= b.damage;
            this.spawnSparks(b.x, b.y, b.z, 0xfbbf24);
            hit = true;
            if (bld.hp <= 0) {
              this.scene.remove(bld.mesh);
              this.disposeObject3D(bld.mesh);
              this.colliders = this.colliders.filter((c) => c !== bld.collider);
              this.placedBuildings.splice(bi, 1);
              this.spawnExplosion(
                bld.x,
                groundHeightAt(bld.x, bld.z) + 1.4,
                bld.z,
                1.2,
                `Structure Destroyed: ${bld.label}`,
              );
              this.saveGame();
            }
            break;
          }
        }
      }

      if (hit || b.life <= 0) {
        this.scene.remove(b.mesh);
        if (!Array.isArray(b.mesh.material)) b.mesh.material?.dispose();
        this.bullets.splice(i, 1);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.vy -= 18 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        if (!Array.isArray(s.mesh.material)) s.mesh.material?.dispose();
        this.sparks.splice(i, 1);
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.elapsed += dt;
      const t = Math.min(1, ex.elapsed / ex.duration);
      const easeOut = 1 - Math.pow(1 - t, 3);
      const scaleCore = (0.6 + easeOut * 3.4) * ex.intensity;
      const scaleOuter = (0.9 + easeOut * 5.2) * ex.intensity;
      const scaleRing = (1.0 + easeOut * 9.5) * ex.intensity;

      ex.coreMesh.scale.setScalar(scaleCore);
      ex.outerMesh.scale.setScalar(scaleOuter);
      ex.ringMesh.scale.setScalar(scaleRing);

      ex.coreMat.opacity = Math.max(0, (1 - t * 1.45) * 0.95);
      ex.outerMat.opacity = Math.max(0, (1 - t) * 0.78);
      ex.ringMat.opacity = Math.max(0, (1 - t * 1.15) * 0.72);

      if (t >= 1) {
        this.scene.remove(ex.coreMesh, ex.outerMesh, ex.ringMesh);
        ex.coreMat.dispose();
        ex.outerMat.dispose();
        ex.ringMat.dispose();
        this.explosions.splice(i, 1);
      }
    }
  }

  private applyPlayerDamage(dmg: number) {
    if (dmg <= 0) return;
    this.timeSinceDamageSec = 0;
    this.isRegeneratingHealth = false;
    const absorbed = Math.min(this.armor, dmg * 0.7);
    this.armor -= absorbed;
    this.health -= dmg - absorbed;
    this.triggerCameraShake({
      trauma: THREE.MathUtils.clamp(0.24 + dmg * 0.008, 0.24, 0.65),
      pitchKick: 0.014,
      rollKick: (Math.random() - 0.5) * 0.036,
      freq: 44,
    });
    if (this.health <= 0) {
      // Wasted -> respawn cleanly at City Care Hospital
      if (this.activeVehicle) this.exitVehicle();
      this.health = this.maxHealth;
      this.timeSinceDamageSec = 15;
      this.isRegeneratingHealth = false;
      this.wantedStars = 0;
      this.peakWantedDuringPursuit = 0;
      this.pursuitIntensity = 0;
      this.pursuitStatus = 'clear';
      this.wantedDecayTimer = 0;
      this.cash = Math.max(0, this.cash - 500);
      this.px = -42;
      this.pz = -34;
      this.py = groundHeightAt(this.px, this.pz);
      this.playerMesh.position.set(this.px, this.py, this.pz);
      this.showToast('Discharged from City Care Hospital (-₹500). Wanted level cleared.');
      this.saveGame();
    }
  }

  private detectPoliceZone(): { inZone: boolean; label: string | null } {
    // 1. Police HQ Precinct (-16, -48)
    if (Math.hypot(this.px + 16, this.pz + 48) < 26) {
      return { inZone: true, label: 'Police HQ Precinct' };
    }
    // 2. Fortress Military Cantonment (-115, -108)
    if (Math.hypot(this.px + 115, this.pz + 108) < 44) {
      return { inZone: true, label: 'Military Security Zone' };
    }
    // 3. Active Police Officer Patrol / Pursuit Radius
    for (const npc of this.npcs) {
      if (npc.role === 'police' && Math.hypot(npc.x - this.px, npc.z - this.pz) < 30) {
        return {
          inZone: true,
          label: this.wantedStars > 0 ? 'Police Pursuit Perimeter' : 'Police Patrol Zone',
        };
      }
    }
    // 4. Police Cruiser Radius (when unoccupied or parked)
    for (const v of this.vehicles) {
      if (v.type === 'police' && !v.occupied && Math.hypot(v.x - this.px, v.z - this.pz) < 20) {
        return { inZone: true, label: 'Police Cruiser Perimeter' };
      }
    }
    return { inZone: false, label: null };
  }

  private updateMissionsAndEconomy(dt: number) {
    if (this.turfWarnCooldown > 0) this.turfWarnCooldown = Math.max(0, this.turfWarnCooldown - dt);
    if (this.policeDispatchCooldown > 0) {
      this.policeDispatchCooldown = Math.max(0, this.policeDispatchCooldown - dt);
    }

    let nextTurfLabel: string | null = null;
    for (const turf of RIVAL_TURFS) {
      if (Math.hypot(this.px - turf.x, this.pz - turf.z) <= turf.radius) {
        nextTurfLabel = `${turf.factionName} Turf`;
        break;
      }
    }
    if (nextTurfLabel && nextTurfLabel !== this.activeTurfLabel && this.turfWarnCooldown <= 0) {
      this.showToast(`Entered ${nextTurfLabel}`);
    }
    this.activeTurfLabel = nextTurfLabel;
    this.syncActiveProtagonistSlot();

    // Advance under-construction Syndicate Buildings
    for (const bld of this.placedBuildings) {
      if (bld.completed) continue;
      bld.buildProgress = Math.min(1, bld.buildProgress + dt / Math.max(0.5, bld.buildTime));
      const { bodyGroup, scaffoldGroup } = bld.mesh.userData as {
        bodyGroup?: THREE.Group;
        scaffoldGroup?: THREE.Group;
      };
      if (bodyGroup) {
        bodyGroup.scale.y = 0.12 + 0.88 * bld.buildProgress;
      }
      if (bld.buildProgress >= 1) {
        bld.completed = true;
        if (scaffoldGroup) scaffoldGroup.visible = false;
        gameAudio.playCash();
        this.saveGame();
        this.showToast(
          `Structure Operational: ${bld.label}${
            bld.incomePerTick > 0 ? ` (+₹${bld.incomePerTick}/tick)` : ''
          }`,
        );
      }
    }

    // Passive Business & Structure Income every 12 seconds
    const incomeRate = this.getIncomeRate();
    if (incomeRate > 0) {
      this.bizIncomeTimer += dt;
      if (this.bizIncomeTimer >= 12) {
        this.bizIncomeTimer = 0;
        this.cash += incomeRate;
        this.saveGame();
        this.showToast(`Syndicate Empire Payout: +₹${incomeRate.toLocaleString()}`);
      }
    }

    // Police Zone Detection & Rising/Falling Pursuit Intensity + Cooldown Effect
    const zone = this.detectPoliceZone();
    if (zone.inZone && !this.prevInPoliceZone) {
      if (this.wantedStars > 0) {
        this.showToast(`Entered ${zone.label} — Pursuit Heat Rising!`);
      } else {
        this.showToast(`Entered ${zone.label} — Police Surveillance Alert`);
      }
    } else if (!zone.inZone && this.prevInPoliceZone) {
      if (this.wantedStars > 0) {
        this.showToast('Exited Police Zone — Escape Cooldown Started!');
      } else if (this.pursuitIntensity > 6) {
        this.showToast('Exited Police Zone — Heat Cooling Down');
      }
    }
    this.inPoliceZone = zone.inZone;
    this.policeZoneLabel = zone.label;
    this.prevInPoliceZone = zone.inZone;

    if (this.wantedStars > 0) {
      if (this.inPoliceZone) {
        this.pursuitStatus = 'active';
        this.wantedDecayTotal = 18;
        this.wantedDecayTimer = this.wantedDecayTotal;
        const target = Math.min(100, this.wantedStars * 20 + 14);
        if (this.pursuitIntensity < target) {
          this.pursuitIntensity = Math.min(
            target,
            this.pursuitIntensity + Math.max(18 * dt, (target - this.pursuitIntensity) * dt * 3.5),
          );
        } else {
          this.pursuitIntensity += (target - this.pursuitIntensity) * Math.min(1, dt * 2);
        }
      } else {
        // Exited police zone -> enter Cooldown & fall smoothly
        this.pursuitStatus = 'cooldown';
        this.wantedDecayTimer -= dt;
        const ratio = Math.max(0, this.wantedDecayTimer / Math.max(1, this.wantedDecayTotal));
        const target = Math.max(4, this.wantedStars * 18 * ratio);
        this.pursuitIntensity += (target - this.pursuitIntensity) * Math.min(1, dt * 3.2);
        if (this.wantedDecayTimer <= 0) {
          this.wantedStars = Math.max(0, this.wantedStars - 1);
          if (this.wantedStars > 0) {
            this.wantedDecayTotal = 14;
            this.wantedDecayTimer = 14;
          } else {
            this.pursuitIntensity = 0;
            this.pursuitStatus = 'clear';
            this.showToast('Cooldown Complete — Police Pursuit Evaded!');
            if (this.peakWantedDuringPursuit >= 3) {
              this.advanceDailyMission('escape_pursuit', 1);
            }
            this.peakWantedDuringPursuit = 0;
          }
        }
      }
    } else {
      if (this.inPoliceZone) {
        this.pursuitStatus = 'alert';
        const target = zone.label === 'Military Security Zone' ? 42 : 28;
        this.pursuitIntensity = Math.min(target, this.pursuitIntensity + dt * 32);
        if (zone.label === 'Military Security Zone') {
          this.militaryTrespassTimer += dt;
          if (this.militaryTrespassTimer > 4.5) {
            this.militaryTrespassTimer = 0;
            this.addWanted(1);
            this.showToast('Military Cantonment Breach! Police Pursuit Initiated!');
          }
        } else {
          this.militaryTrespassTimer = 0;
        }
      } else {
        this.militaryTrespassTimer = 0;
        if (this.pursuitIntensity > 0.5) {
          this.pursuitStatus = 'cooldown';
          this.pursuitIntensity = Math.max(0, this.pursuitIntensity - dt * 24);
          this.wantedDecayTotal = 1.2;
          this.wantedDecayTimer = this.pursuitIntensity / 24;
        } else {
          this.pursuitIntensity = 0;
          this.pursuitStatus = 'clear';
          this.wantedDecayTimer = 0;
        }
      }
    }

    // Active Mission Progress
    if (this.activeMission) {
      this.activeMission.timerSec -= dt;
      if (this.activeMission.timerSec <= 0) {
        this.showToast(`Mission Expired: ${this.activeMission.title}`);
        if (this.activeMission.type === 'taxi') {
          this.taxiJobState = 'idle';
          this.taxiDestinationLabel = null;
          this.taxiBeacon.visible = false;
          this.taxiPassengerMesh.visible = false;
        }
        this.activeMission = null;
        this.checkpointRing.visible = false;
      } else if (this.activeMission.type === 'heist') {
        const h = HEISTS.find((x) => x.id === this.activeMission?.id);
        if (h) {
          const dist = Math.hypot(this.px - h.pos[0], this.pz - h.pos[1]);
          if (dist < 11) {
            this.activeMission.progress = Math.min(100, this.activeMission.progress + dt * 28);
            this.activeMission.subtitle = `Cracking Vault... ${Math.floor(this.activeMission.progress)}%`;
            if (this.activeMission.progress >= 100) {
              this.cash += h.reward;
              if (!this.completedHeists.includes(h.id)) this.completedHeists.push(h.id);
              gameAudio.playCash();
              this.saveGame();
              this.showToast(`HEIST COMPLETE! Looted ${h.loot} (+₹${h.reward.toLocaleString()})`);
              this.activeMission = null;
            }
          } else {
            this.activeMission.subtitle = `Stand at ${h.target} beacon (${Math.round(dist)}m away)`;
          }
        }
      } else if (this.activeMission.type === 'driving_test') {
        const [cx, cz] = DRIVING_CHECKPOINTS[this.drivingCpIndex];
        if (Math.hypot(this.px - cx, this.pz - cz) < 5.5) {
          this.drivingCpIndex += 1;
          this.activeMission.progress = this.drivingCpIndex;
          gameAudio.playCash();
          if (this.drivingCpIndex >= DRIVING_CHECKPOINTS.length) {
            this.hasDrivingLicense = true;
            this.cash += this.activeMission.reward;
            this.checkpointRing.visible = false;
            this.saveGame();
            this.showToast('DRIVING LICENSE EARNED! +₹3,500');
            this.activeMission = null;
          } else {
            const [nx, nz] = DRIVING_CHECKPOINTS[this.drivingCpIndex];
            this.checkpointRing.position.set(
              nx,
              Math.max(WATER_LEVEL + 0.25, groundHeightAt(nx, nz) + 0.25),
              nz,
            );
          }
        }
      } else if (this.activeMission.type === 'taxi') {
        if (this.taxiJobState === 'pickup') {
          const [pxTarget, pzTarget] = this.taxiPickupPos;
          const dist = Math.hypot(this.px - pxTarget, this.pz - pzTarget);
          this.activeMission.subtitle = `Pick up passenger (${Math.round(dist)}m away)`;
          if (dist < 6.5) {
            this.taxiJobState = 'dropoff';
            this.taxiPassengerMesh.visible = false;
            const [dxTarget, dzTarget] = this.taxiDropoffPos;
            this.taxiBeacon.position.set(dxTarget, groundHeightAt(dxTarget, dzTarget) + 0.25, dzTarget);
            this.activeMission.progress = 1;
            this.activeMission.subtitle = `Drop off at ${this.taxiDestinationLabel}`;
            gameAudio.playHorn();
            this.showToast(`Passenger picked up! Drive to ${this.taxiDestinationLabel}`);
          }
        } else if (this.taxiJobState === 'dropoff') {
          const [dxTarget, dzTarget] = this.taxiDropoffPos;
          const dist = Math.hypot(this.px - dxTarget, this.pz - dzTarget);
          this.activeMission.subtitle = `Drop off at ${this.taxiDestinationLabel} (${Math.round(dist)}m)`;
          if (dist < 6.8) {
            this.cash += this.taxiMeterFare;
            gameAudio.playCash();
            this.saveGame();
            this.showToast(
              `TAXI FARE COMPLETE! +₹${this.taxiMeterFare.toLocaleString()} (${this.taxiDestinationLabel})`,
            );
            this.taxiJobState = 'idle';
            this.taxiDestinationLabel = null;
            this.taxiBeacon.visible = false;
            this.activeMission = null;
            this.advanceDailyMission('taxi_fares', 1);
          }
        }
      }
    }

    this.dailySyncTimer += dt;
    if (this.dailySyncTimer >= 15) {
      this.dailySyncTimer = 0;
      if (this.ensureDailyMissionsFresh()) {
        this.saveGame();
      }
    }

    this.updateStreetRace(dt);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }

    if (this.gestureFeedbackTimer > 0) {
      this.gestureFeedbackTimer -= dt;
      if (this.gestureFeedbackTimer <= 0) this.lastGestureFeedback = null;
    }

    if (this.dialogueTimer > 0) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) this.dialogueCard = null;
    }

    if (this.missionCompleteTimer > 0) {
      this.missionCompleteTimer -= dt;
      if (this.missionCompleteTimer <= 0) this.missionCompleteCard = null;
    }

    // Gradual health regeneration after 15 seconds without taking damage
    this.timeSinceDamageSec += dt;
    if (this.health > 0 && this.health < this.maxHealth && this.timeSinceDamageSec >= 15) {
      const regenRatePerSec = 4.5 + (this.staminaLevel - 1) * 0.6;
      this.health = Math.min(this.maxHealth, this.health + regenRatePerSec * dt);
      this.isRegeneratingHealth = this.health < this.maxHealth;
    } else {
      this.isRegeneratingHealth = false;
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.14) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private buildRaceLeaderboard(): RaceLeaderboardEntry[] {
    if (!this.activeRace) return [];
    const spec = this.activeRace.spec;
    const total = spec.checkpoints.length;
    const [pTargetX, pTargetZ] =
      spec.checkpoints[Math.min(total - 1, this.activeRace.playerCpIdx)];
    const pDist = this.activeRace.playerFinished
      ? 0
      : Math.hypot(pTargetX - this.px, pTargetZ - this.pz);

    const racers: Omit<RaceLeaderboardEntry, 'position' | 'gapSec'>[] = [
      {
        id: 'player',
        name: `${CHARACTERS[this.characterId].name} (YOU)`,
        vehicleLabel: this.activeVehicle ? VEHICLE_LABELS[this.activeVehicle.type] : 'Supercar',
        isPlayer: true,
        checkpointIndex: this.activeRace.playerCpIdx,
        totalCheckpoints: total,
        distToNext: pDist,
        finished: this.activeRace.playerFinished,
        finishTimeSec: this.activeRace.playerFinishTimeSec,
        accentColor: '#fbbf24',
      },
      ...this.raceRivals.map((r) => ({
        id: r.spec.id,
        name: r.spec.name,
        vehicleLabel: VEHICLE_LABELS[r.spec.vehicle],
        isPlayer: false,
        checkpointIndex: r.cpIdx,
        totalCheckpoints: total,
        distToNext: r.finished ? 0 : r.distToNext,
        finished: r.finished,
        finishTimeSec: r.finishTimeSec,
        accentColor: r.spec.accentColor,
      })),
    ];

    racers.sort((a, b) => {
      if (a.finished && b.finished) {
        return (a.finishTimeSec ?? 999) - (b.finishTimeSec ?? 999);
      }
      if (a.finished) return -1;
      if (b.finished) return 1;
      if (a.checkpointIndex !== b.checkpointIndex) {
        return b.checkpointIndex - a.checkpointIndex;
      }
      return a.distToNext - b.distToNext;
    });

    const leader = racers[0];
    return racers.map((entry, idx) => {
      let gapSec = 0;
      if (idx > 0) {
        if (entry.finished && leader.finishTimeSec !== null && entry.finishTimeSec !== null) {
          gapSec = Math.max(0.1, Number((entry.finishTimeSec - leader.finishTimeSec).toFixed(1)));
        } else {
          const cpGap = Math.max(0, leader.checkpointIndex - entry.checkpointIndex);
          const distGap = Math.max(0, entry.distToNext - leader.distToNext);
          gapSec = Number((cpGap * 4.2 + distGap / 26).toFixed(1));
        }
      }
      return {
        ...entry,
        position: idx + 1,
        gapSec,
      };
    });
  }

  private updateStreetRace(dt: number) {
    if (!this.activeRace) return;
    const race = this.activeRace;
    const spec = race.spec;
    const totalCp = spec.checkpoints.length;

    if (race.phase === 'countdown') {
      race.countdownSec = Math.max(0, race.countdownSec - dt);
      const ceilSec = Math.ceil(race.countdownSec);
      if (ceilSec > 0 && ceilSec < race.lastBeepSec) {
        race.lastBeepSec = ceilSec;
        gameAudio.playRaceCountdown(false);
      }
      if (race.countdownSec <= 0) {
        race.phase = 'racing';
        race.goFlashSec = 1.25;
        gameAudio.playRaceCountdown(true);
        this.showToast(`GO! Race to Checkpoint 1/${totalCp}!`);
      }
      return;
    }

    if (race.goFlashSec > 0) {
      race.goFlashSec = Math.max(0, race.goFlashSec - dt);
    }

    race.elapsedSec += dt;
    race.timeRemainingSec = Math.max(0, race.timeRemainingSec - dt);

    // Check player checkpoint progression
    if (!race.playerFinished) {
      const [cpX, cpZ] = spec.checkpoints[race.playerCpIdx];
      const dist = Math.hypot(cpX - this.px, cpZ - this.pz);
      if (dist < 7.8) {
        race.playerCpIdx += 1;
        gameAudio.playCheckpoint();
        if (race.playerCpIdx >= totalCp) {
          race.playerFinished = true;
          race.playerFinishTimeSec = Number(race.elapsedSec.toFixed(2));
        } else {
          const [nx, nz] = spec.checkpoints[race.playerCpIdx];
          this.raceCpMesh.position.set(nx, groundHeightAt(nx, nz) + 0.35, nz);
        }
      }
    }

    // Update AI Rivals
    for (const rival of this.raceRivals) {
      if (rival.finished) continue;
      const [tx, tz] = spec.checkpoints[rival.cpIdx];
      const dx = tx - rival.veh.x;
      const dz = tz - rival.veh.z;
      const dist = Math.hypot(dx, dz);
      rival.distToNext = dist;

      if (dist < 6.5) {
        rival.cpIdx += 1;
        if (rival.cpIdx >= totalCp) {
          rival.finished = true;
          rival.finishTimeSec = Number(race.elapsedSec.toFixed(2));
          rival.veh.speed = 0;
          continue;
        }
      }

      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - rival.veh.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rival.veh.yaw += THREE.MathUtils.clamp(diff, -2.6 * dt, 2.6 * dt);
      const turnPenalty = Math.max(0.55, 1 - Math.abs(diff) * 0.25);
      const targetSpd = rival.spec.baseSpeed * turnPenalty;
      rival.veh.speed = THREE.MathUtils.damp(rival.veh.speed, targetSpd, 3.2, dt);

      const nx = rival.veh.x + Math.sin(rival.veh.yaw) * rival.veh.speed * dt;
      const nz = rival.veh.z + Math.cos(rival.veh.yaw) * rival.veh.speed * dt;
      if (!this.hitsBuilding(nx, nz, 1.35)) {
        rival.veh.x = nx;
        rival.veh.z = nz;
        rival.stuckTimer = 0;
      } else {
        rival.stuckTimer += dt;
        rival.veh.yaw += 0.9 * dt;
        if (rival.stuckTimer > 1.2) {
          // Gentle lane nudge around obstacle
          rival.veh.x += Math.sin(targetYaw) * 2.2;
          rival.veh.z += Math.cos(targetYaw) * 2.2;
          rival.stuckTimer = 0;
        }
      }
      rival.veh.y = Math.max(WATER_LEVEL - 0.2, groundHeightAt(rival.veh.x, rival.veh.z));
      rival.veh.mesh.position.set(rival.veh.x, rival.veh.y, rival.veh.z);
      rival.veh.mesh.rotation.y = rival.veh.yaw;
      const wheels = rival.veh.mesh.userData.wheels as THREE.Group[] | undefined;
      if (wheels) {
        for (const w of wheels) w.rotation.x += rival.veh.speed * dt * 1.4;
      }
    }

    // Finish or Timeout evaluation
    if (race.playerFinished || race.timeRemainingSec <= 0) {
      const board = this.buildRaceLeaderboard();
      const pEntry = board.find((e) => e.isPlayer);
      const pos = pEntry?.position ?? 4;
      const timedOut = !race.playerFinished && race.timeRemainingSec <= 0;
      const payout = timedOut ? 0 : pos <= 3 ? spec.rewards[pos - 1] : 400;
      if (payout > 0) {
        this.cash += payout;
        gameAudio.playCash();
        this.saveGame();
      }
      if (!timedOut && pos <= 3) {
        this.advanceDailyMission('complete_race', 1);
      }
      this.raceResultsCard = {
        raceId: spec.id,
        title: spec.title,
        won: !timedOut && pos === 1,
        position: pos,
        finishTimeSec: race.playerFinishTimeSec,
        reward: payout,
        leaderboard: board,
      };
      this.showToast(
        timedOut
          ? `Time's Up! Finished #${pos} in ${spec.title}`
          : `Finished #${pos} in ${spec.title}! +₹${payout.toLocaleString()}`,
      );
      this.cleanupRaceRivals();
      this.raceCpMesh.visible = false;
      this.activeRace = null;
      this.emitHud();
    }
  }

  private updatePlayCamera(dt: number) {
    this.camRecoilPitch = THREE.MathUtils.damp(this.camRecoilPitch, 0, 10, dt);
    this.camShakeAngle = THREE.MathUtils.damp(this.camShakeAngle, 0, 11, dt);
    this.camFovKick = THREE.MathUtils.damp(this.camFovKick, 0, 9, dt);
    this.camShake = Math.max(0, this.camShake - dt * 1.45);
    if (this.camShake < 0.002) this.camShake = 0;

    // Speed-sensitive FOV sense + ADS Aim Zoom + impact punch
    const speedFov = this.activeVehicle
      ? Math.min(4.5, Math.abs(this.activeVehicle.speed) * 0.11)
      : 0;
    const aimFovShift = this.aiming && !this.activeVehicle && !this.ridingTrain ? -10 : 0;
    const targetFov = THREE.MathUtils.clamp(this.baseCamFov + speedFov + aimFovShift + this.camFovKick, 40, 68);
    if (Math.abs(this.camera.fov - targetFov) > 0.03) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    // Multi-octave procedural shake sample (trauma^2 nonlinear falloff)
    let shakeRight = 0;
    let shakeUp = 0;
    let shakeRotZ = this.camShakeAngle;
    let shakeRotX = 0;
    let shakeRotY = 0;
    if (this.camShake > 0) {
      this.camShakePhase += dt * this.camShakeFreq;
      const p = this.camShakePhase;
      const amp = this.camShake * this.camShake;
      const nX =
        Math.sin(p) * 0.55 +
        Math.sin(p * 2.37 + 1.4) * 0.3 +
        Math.cos(p * 4.13 + 0.6) * 0.15;
      const nY =
        Math.cos(p * 1.19 + 0.8) * 0.55 +
        Math.sin(p * 2.71 + 2.3) * 0.3 +
        Math.cos(p * 4.61 + 1.9) * 0.15;
      const nR =
        Math.sin(p * 0.93 + 2.1) * 0.6 +
        Math.cos(p * 2.11 + 0.4) * 0.4;

      shakeRight = nX * amp * 0.68;
      shakeUp = nY * amp * 0.56;
      shakeRotZ += nR * amp * 0.042;
      shakeRotX = nY * amp * 0.024;
      shakeRotY = nX * amp * 0.02;
    }

    // First-person Hood / Windshield Dash Cam for ground vehicles
    if (this.cameraMode === 'hood' && this.activeVehicle) {
      const v = this.activeVehicle;
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      const rightX = Math.cos(v.yaw);
      const rightZ = -Math.sin(v.yaw);
      const hoodHeight = v.type === 'bus' ? 2.65 : v.type === 'suv' ? 1.82 : 1.48;
      const hoodFwd = v.type === 'bus' ? 2.4 : 0.75;
      _camDesired.set(
        v.x + fwdX * hoodFwd + rightX * shakeRight * 0.45,
        v.y + hoodHeight + shakeUp * 0.45,
        v.z + fwdZ * hoodFwd + rightZ * shakeRight * 0.45,
      );
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-18 * dt));
      _lookTarget.set(
        v.x + fwdX * 18 + rightX * shakeRotY * 18,
        v.y + hoodHeight - 0.35 + (this.camRecoilPitch + shakeRotX) * 8.0,
        v.z + fwdZ * 18 + rightZ * shakeRotY * 18,
      );
      this.camera.lookAt(_lookTarget);
      if (Math.abs(shakeRotZ) > 0.0004) {
        this.camera.rotation.z += shakeRotZ;
      }
      return;
    }

    const baseDist = this.ridingTrain
      ? 15.5
      : this.activeVehicle
        ? this.activeVehicle.type === 'airplane'
          ? this.camDistance + 6.5
          : this.activeVehicle.type === 'helicopter' || this.activeVehicle.type === 'bus'
            ? this.camDistance + 4.5
            : this.camDistance + 1.8
        : this.camDistance;

    const aimScale = this.aiming && !this.activeVehicle && !this.ridingTrain ? 0.68 : 1.0;
    const dist =
      (this.cameraMode === 'close'
        ? baseDist * 0.66
        : this.cameraMode === 'wide'
          ? baseDist * 1.38
          : baseDist) * aimScale;

    // Gentle auto-follow yaw when driving without manual drag
    if (this.activeVehicle && !this.isDraggingCam && Math.abs(this.activeVehicle.speed) > 2) {
      const targetCamYaw = this.activeVehicle.yaw + Math.PI;
      let diff = targetCamYaw - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * Math.min(1, dt * 2.4);
    }

    const pitchBias = this.cameraMode === 'close' ? -0.06 : this.cameraMode === 'wide' ? 0.08 : 0;
    const effectivePitch = Math.max(-0.2, this.camPitch + pitchBias - this.camRecoilPitch);
    const horiz = Math.cos(effectivePitch) * dist;
    const vert = Math.sin(effectivePitch) * dist + (this.cameraMode === 'close' ? 1.85 : 2.2);
    const shoulderOffset = !this.activeVehicle && !this.ridingTrain && this.cameraMode === 'close' ? 0.68 : 0;

    _camDesired.set(
      this.px + Math.sin(this.camYaw) * horiz + Math.cos(this.camYaw) * (shoulderOffset + shakeRight),
      Math.max(groundHeightAt(this.px, this.pz) + 0.8, this.py + vert + shakeUp),
      this.pz + Math.cos(this.camYaw) * horiz - Math.sin(this.camYaw) * (shoulderOffset + shakeRight),
    );

    _lookTarget.set(
      this.px + Math.cos(this.camYaw) * (shoulderOffset * 0.6 + shakeRight * 0.35 + shakeRotY * 6),
      this.py + 1.5 + this.camRecoilPitch * 2.6 + shakeRotX * 6,
      this.pz - Math.sin(this.camYaw) * (shoulderOffset * 0.6 + shakeRight * 0.35 + shakeRotY * 6),
    );

    if (this.camSwitchBlend > 0) {
      this.camSwitchBlend = Math.max(0, this.camSwitchBlend - dt * 1.45);
      const t = 1 - this.camSwitchBlend;
      const smooth = t * t * (3 - 2 * t);
      this.camera.position.lerpVectors(this.camSwitchFromPos, _camDesired, smooth);
      _v2.lerpVectors(this.camSwitchFromLook, _lookTarget, smooth);
      this.camera.lookAt(_v2);
    } else {
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-10 * dt));
      this.camera.lookAt(_lookTarget);
    }
    if (Math.abs(shakeRotZ) > 0.0004) {
      this.camera.rotation.z += shakeRotZ;
    }
  }

  private getIncomeRate(): number {
    const bizIncome = this.ownedBusinesses.reduce((sum, id) => {
      const b = BUSINESSES.find((x) => x.id === id);
      return sum + (b ? b.incomePerTick : 0);
    }, 0);
    const structureIncome = this.placedBuildings.reduce(
      (sum, b) => sum + (b.completed ? b.incomePerTick : 0),
      0,
    );
    return bizIncome + structureIncome;
  }

  private computeNearbyPrompt(): NearbyPrompt | null {
    if (this.ridingTrain) {
      return {
        label: 'Mumbai Express Train',
        actionHint: 'Press F / Exit to Disembark',
        kind: 'vehicle',
      };
    }

    if (!this.activeRace) {
      const raceHost = this.findNearestRaceHost(this.activeVehicle ? 9.5 : 5.5);
      if (raceHost?.raceId) {
        const spec = STREET_RACES.find((r) => r.id === raceHost.raceId);
        if (spec) {
          return {
            label: `🏁 ${spec.title}`,
            actionHint: `Press F / USE to Start Street Race (₹${spec.rewards[0].toLocaleString()} Prize)`,
            kind: 'street_race',
            targetId: spec.id,
          };
        }
      }
    }

    if (this.activeVehicle) {
      return {
        label: VEHICLE_LABELS[this.activeVehicle.type],
        actionHint: 'Press F to Exit',
        kind: 'vehicle',
      };
    }
    const loc = this.findNearestLocation();
    if (loc) {
      return {
        label: loc.label,
        actionHint: 'Press F to Interact',
        kind: loc.kind,
        targetId: loc.id,
      };
    }

    const person = this.findNearestMeetableNpc(4.5);
    const veh = this.findNearestVehicle(6.5);
    const dPerson = person ? Math.hypot(person.x - this.px, person.z - this.pz) : Infinity;
    const dVeh = veh ? Math.hypot(veh.x - this.px, veh.z - this.pz) : Infinity;

    if (
      person &&
      (person.role === 'contact' ||
        person.role === 'spouse' ||
        person.role === 'partner' ||
        dPerson <= dVeh)
    ) {
      const canRecruit = person.role === 'pedestrian';
      return {
        label: person.name ? `${person.name} (${person.roleTitle || 'Contact'})` : 'Mumbai Citizen',
        actionHint: canRecruit
          ? 'Press F to Meet · Press R / Recruit for Gang'
          : 'Press E / F to Meet & Talk',
        kind: 'meet',
        targetId: person.id,
        canRecruit,
      };
    }

    if (veh) {
      return {
        label: VEHICLE_LABELS[veh.type],
        actionHint: veh.type === 'horse' ? 'Press F to Ride' : 'Press F to Enter',
        kind: 'vehicle',
        targetId: veh.id,
      };
    }
    return null;
  }

  private emitHud() {
    const distInfo = getDistrictAt(this.px, this.pz);
    const nearCar = this.activeVehicle ?? this.findNearestVehicle(8.5);
    const recruits = this.getRecruitedGangNpcs();
    const boardedCount = this.npcs.filter((n) => n.role === 'ally' && n.boardedVehicleId).length;

    let activeRaceHud: ActiveRaceState | null = null;
    if (this.activeRace) {
      const board = this.buildRaceLeaderboard();
      const totalCp = this.activeRace.spec.checkpoints.length;
      const [ncx, ncz] = this.activeRace.spec.checkpoints[Math.min(totalCp - 1, this.activeRace.playerCpIdx)];
      const playerEntry = board.find((e) => e.isPlayer);
      activeRaceHud = {
        raceId: this.activeRace.spec.id,
        title: this.activeRace.spec.title,
        districtLabel: this.activeRace.spec.districtLabel,
        reward: this.activeRace.spec.rewards[0],
        phase: this.activeRace.phase,
        countdownSec: Number(this.activeRace.countdownSec.toFixed(2)),
        goFlashSec: Number(this.activeRace.goFlashSec.toFixed(2)),
        elapsedSec: Number(this.activeRace.elapsedSec.toFixed(2)),
        timeRemainingSec: Number(this.activeRace.timeRemainingSec.toFixed(1)),
        playerCheckpoint: this.activeRace.playerCpIdx,
        totalCheckpoints: totalCp,
        nextCheckpointDist: Math.round(Math.hypot(ncx - this.px, ncz - this.pz)),
        playerPosition: playerEntry?.position ?? 1,
        leaderboard: board,
      };
    }

    const partnerId: CharacterId = this.characterId === 'rugved' ? 'vinod' : 'rugved';
    const partnerSlot = this.protagonistStates[partnerId];
    const partnerDistrict = getDistrictAt(partnerSlot.x, partnerSlot.z).label;

    this.ensureDailyMissionsFresh();

    this.hudCallback({
      phase: this.phase,
      gameId: this.activeGameId,
      playerName: this.activePlayerName,
      savedProfiles: this.savedProfiles.map((p) => ({ ...p })),
      characterId: this.characterId,
      partnerDistrict,
      partnerHealth: Math.round(partnerSlot.health),
      activeTurfLabel: this.activeTurfLabel,
      dailyMissions: {
        ...this.dailyMissions,
        missions: this.dailyMissions.missions.map((m) => ({ ...m })),
      },
      dailyTimeRemainingLabel: formatRemaining24h(this.dailyMissions.expiresAtMs),
      pendingLoyaltyXp: this.pendingLoyaltyXp,
      missionCompleteCard: this.missionCompleteCard ? { ...this.missionCompleteCard } : null,
      cash: this.cash,
      bankIncomeRate: this.getIncomeRate(),
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      isRegeneratingHealth: this.isRegeneratingHealth,
      armor: Math.round(this.armor),
      staminaLevel: this.staminaLevel,
      wantedStars: this.wantedStars,
      pursuitIntensity: Math.round(this.pursuitIntensity),
      pursuitStatus: this.pursuitStatus,
      inPoliceZone: this.inPoliceZone,
      policeZoneLabel: this.policeZoneLabel,
      cooldownRemainingSec:
        this.pursuitStatus === 'cooldown' ? Math.max(0, Math.ceil(this.wantedDecayTimer)) : 0,
      cooldownTotalSec: this.wantedDecayTotal,
      weaponId: this.weaponId,
      ownedWeapons: [...this.ownedWeapons],
      weaponUpgrades: {
        fists: { ...this.weaponUpgrades.fists },
        pistol: { ...this.weaponUpgrades.pistol },
        rifle: { ...this.weaponUpgrades.rifle },
        sniper: { ...this.weaponUpgrades.sniper },
      },
      ammoInMag: this.weaponAmmo[this.weaponId] ?? 0,
      magCapacity: getUpgradedWeaponStats(this.weaponId, this.weaponUpgrades[this.weaponId]).magSize,
      isReloading: this.reloadTimer > 0,
      reloadProgress:
        this.reloadTimer > 0 && this.reloadTotal > 0
          ? 1 - this.reloadTimer / this.reloadTotal
          : 0,
      aiming: this.aiming,
      aimTargetLocked: this.aimTargetLocked,
      cameraMode: this.cameraMode,
      lastGestureFeedback: this.lastGestureFeedback,
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      districtLabel: distInfo.label,
      playerX: Math.round(this.px),
      playerZ: Math.round(this.pz),
      playerYaw: this.pyaw,
      inVehicle: this.activeVehicle?.type ?? null,
      vehicleSpeedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 4.2) : 0,
      vehicleDepth: this.activeVehicle?.type === 'submarine' ? Math.max(0, Math.round((WATER_LEVEL - this.activeVehicle.y) * 5)) : 0,
      vehicleColor: this.activeVehicle?.color ?? 0xe11d48,
      driveMode: this.driveMode,
      nearestCarLabel: nearCar ? VEHICLE_LABELS[nearCar.type] : null,
      carDoorOpen: Boolean(nearCar?.doorOpen),
      ridingTrain: this.ridingTrain,
      taxiJobState: this.taxiJobState,
      taxiMeterFare: this.taxiMeterFare,
      taxiDestinationLabel: this.taxiDestinationLabel,
      gangCount: recruits.length,
      gangMax: this.maxGangRecruits,
      gangBoardedCount: boardedCount,
      gangLoyalty: this.computeGangLoyaltyHud(),
      hasDrivingLicense: this.hasDrivingLicense,
      relationshipRugved: this.relationshipRugved,
      relationshipVinod: this.relationshipVinod,
      ownedBusinesses: [...this.ownedBusinesses],
      ownedOutfits: [...this.ownedOutfits],
      equippedOutfitRugved: this.equippedOutfitRugved,
      equippedOutfitVinod: this.equippedOutfitVinod,
      hairStyle: this.hairStyle,
      hairColor: this.hairColor,
      beardStyle: this.beardStyle,
      completedHeists: [...this.completedHeists],
      crewActive: this.crewActive,
      builtBuildings: this.placedBuildings.map(
        (b): BuiltStructureSummary => ({
          id: b.id,
          defId: b.defId,
          label: b.label,
          hp: Math.round(b.hp),
          maxHealth: b.maxHealth,
          buildProgress: b.buildProgress,
          completed: b.completed,
        }),
      ),
      nearbyPrompt: this.computeNearbyPrompt(),
      activeMission: this.activeMission ? { ...this.activeMission } : null,
      activeRace: activeRaceHud,
      raceResultsCard: this.raceResultsCard ? { ...this.raceResultsCard } : null,
      toastMessage: this.toastMessage,
      dialogueCard: this.dialogueCard
        ? {
            ...this.dialogueCard,
            audioSample: this.dialogueCard.audioSample
              ? { ...this.dialogueCard.audioSample }
              : undefined,
          }
        : null,
      peopleMetCount: this.peopleMetCount,
      musicEnabled: gameAudio.isMusicEnabled(),
      muted: gameAudio.isMuted(),
      currentTrackTitle: gameAudio.getCurrentTrack().title,
      currentTrackArtist: gameAudio.getCurrentTrack().artist,
      currentTrackIndex: gameAudio.getTrackIndex(),
      radioStationId: gameAudio.getCurrentStation().id,
      radioStationFreq: gameAudio.getCurrentStation().freq,
      radioStationName: gameAudio.getCurrentStation().name,
      radioHostName: gameAudio.getCurrentStation().host,
      radioSegmentTitle: gameAudio.getActiveTalkSegment()?.title ?? null,
      radioSegmentText: gameAudio.getActiveTalkSegment()?.script ?? null,
    });
  }

  /**
   * Renders live 2D radar minimap directly into HUD <canvas> without React re-renders.
   */
  public drawMinimap(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const scale = 0.42;

    ctx.clearRect(0, 0, w, h);
    // Deep ocean water base
    ctx.fillStyle = '#071526';
    ctx.fillRect(0, 0, w, h);

    // Landmass approximation
    const toScreen = (wx: number, wz: number) => ({
      sx: w / 2 + (wx - this.px) * scale,
      sy: h / 2 + (wz - this.pz) * scale,
    });

    // Mainland Urban Sector + Coastline Edge
    const tl = toScreen(-310, -310);
    ctx.fillStyle = '#151e2e';
    ctx.fillRect(tl.sx, tl.sy, 405 * scale, 415 * scale);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tl.sx, tl.sy, 405 * scale, 415 * scale);
    const sh = toScreen(-310, 95);
    ctx.fillRect(sh.sx, sh.sy, 290 * scale, 125 * scale);

    // Subtle urban block rectangles on radar for AAA GPS fidelity
    ctx.fillStyle = '#1c283d';
    [
      [-23, -29, 18, 22],
      [6, -29, 20, 22],
      [-23, 6, 18, 20],
      [6, 6, 20, 20],
      [-49, -56, 18, 20],
      [-23, -58, 18, 20],
      [6, -58, 22, 20],
      [38, -28, 20, 22],
    ].forEach(([bx, bz, bw, bd]) => {
      const p = toScreen(bx, bz);
      ctx.fillRect(p.sx, p.sy, bw * scale, bd * scale);
    });

    // Island circle
    const isl = toScreen(165, 162);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(isl.sx, isl.sy, 46 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Double-layered AAA GPS Roads (dark border casing + crisp asphalt carriageway)
    const roadSegments: [number, number, number, number][] = [
      [0, -90, 0, 75],
      [-70, 0, 72, 0],
      [-70, -34, 72, -34],
      [-70, 32, 72, 32],
      [-102, -72, 72, -72],
      [-156, -55, -70, -55],
      [-70, -72, -70, -55],
      [-64, -280, -64, -68],
      [0, -285, 0, -172],
      [-260, -180, 76, -180],
      [-260, -255, 76, -255],
      [-182, -280, -182, 195],
      [-252, -280, -252, 195],
      [-260, -135, -64, -135],
      [-260, 128, -68, 128],
      [-260, 185, -68, 185],
      [-73, 68, -73, 195],
    ];
    const strokeRoadPass = (color: string, width: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      for (const [x1, z1, x2, z2] of roadSegments) {
        const a = toScreen(x1, z1);
        const b = toScreen(x2, z2);
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }
    };
    strokeRoadPass('#0f172a', 5.2);
    strokeRoadPass('#64748b', 3.4);

    // Location Blips
    for (const loc of WORLD_LOCATIONS) {
      const p = toScreen(loc.x, loc.z);
      ctx.fillStyle = loc.color;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 3.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Police Zones (HQ Precinct, Military Base, Active Patrol Perimeters)
    const drawZoneCircle = (wx: number, wz: number, radius: number, active: boolean) => {
      const p = toScreen(wx, wz);
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, radius * scale, 0, Math.PI * 2);
      ctx.fillStyle = active
        ? 'rgba(239, 68, 68, 0.14)'
        : this.pursuitStatus === 'cooldown'
          ? 'rgba(34, 211, 238, 0.10)'
          : 'rgba(56, 189, 248, 0.10)';
      ctx.fill();
      ctx.strokeStyle = active
        ? 'rgba(248, 113, 113, 0.65)'
        : this.pursuitStatus === 'cooldown'
          ? 'rgba(34, 211, 238, 0.5)'
          : 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.restore();
    };
    drawZoneCircle(-16, -48, 26, this.wantedStars > 0);
    drawZoneCircle(-115, -108, 44, this.wantedStars > 0);

    // Rival Gang Turf Territories
    for (const turf of RIVAL_TURFS) {
      const p = toScreen(turf.x, turf.z);
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, turf.radius * scale, 0, Math.PI * 2);
      ctx.fillStyle = turf.hostileOnSight
        ? 'rgba(239, 68, 68, 0.13)'
        : 'rgba(245, 158, 11, 0.10)';
      ctx.fill();
      ctx.strokeStyle = turf.hostileOnSight
        ? 'rgba(239, 68, 68, 0.5)'
        : 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.stroke();
      ctx.restore();
    }

    // Police, Mafia, Ally Squad, Partner Protagonist & Friendly Contact Dots
    for (const npc of this.npcs) {
      if (npc.role === 'partner') {
        const p = toScreen(npc.x, npc.z);
        ctx.fillStyle = npc.partnerId === 'rugved' ? '#ef4444' : '#10b981';
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 6px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(npc.partnerId === 'rugved' ? 'R' : 'V', p.sx, p.sy + 0.3);
        continue;
      }
      if (npc.role === 'ally') {
        if (npc.boardedVehicleId) continue;
        const p = toScreen(npc.x, npc.z);
        ctx.fillStyle = npc.isRecruit ? '#22c55e' : '#a855f7';
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1;
        ctx.stroke();
        continue;
      }
      if (npc.role === 'contact' || npc.role === 'spouse') {
        const p = toScreen(npc.x, npc.z);
        ctx.fillStyle = npc.role === 'spouse' ? '#ec4899' : '#10b981';
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 2.3, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      if (npc.role !== 'police' && npc.role !== 'mafia') continue;
      if (npc.role === 'police') {
        drawZoneCircle(npc.x, npc.z, 30, this.wantedStars > 0 || npc.aiState === 'engage');
      }
      const p = toScreen(npc.x, npc.z);
      ctx.fillStyle = npc.role === 'police' ? '#38bdf8' : '#ef4444';
      ctx.fillRect(p.sx - 2, p.sy - 2, 4, 4);
    }

    // Live Express Train on railway corridor
    const tr = toScreen(this.trainX, 86);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(tr.sx - 6, tr.sy - 2.5, 12, 5);

    // Active Taxi Fare Pickup/Dropoff Beacon
    if (this.taxiBeacon && this.taxiBeacon.visible) {
      const tb = toScreen(this.taxiBeacon.position.x, this.taxiBeacon.position.z);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tb.sx, tb.sy, 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Active driving test checkpoint
    if (this.checkpointRing.visible) {
      const cp = toScreen(this.checkpointRing.position.x, this.checkpointRing.position.z);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cp.sx, cp.sy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Street Race Host pins + Active Race Route, Checkpoint & Rival Dots
    for (const race of STREET_RACES) {
      const [hx, hz] = race.hostPos;
      const hp = toScreen(hx, hz);
      ctx.fillStyle = race.accentColor;
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(hp.sx, hp.sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (this.activeRace) {
      const cps = this.activeRace.spec.checkpoints;
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let i = this.activeRace.playerCpIdx; i < cps.length; i++) {
        const pt = toScreen(cps[i][0], cps[i][1]);
        if (i === this.activeRace.playerCpIdx) ctx.moveTo(pt.sx, pt.sy);
        else ctx.lineTo(pt.sx, pt.sy);
      }
      ctx.stroke();
      ctx.restore();

      const nextCp = cps[Math.min(cps.length - 1, this.activeRace.playerCpIdx)];
      const cpPt = toScreen(nextCp[0], nextCp[1]);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cpPt.sx, cpPt.sy, 6.2, 0, Math.PI * 2);
      ctx.stroke();

      for (const rival of this.raceRivals) {
        const rp = toScreen(rival.veh.x, rival.veh.z);
        ctx.fillStyle = rival.spec.accentColor;
        ctx.beginPath();
        ctx.arc(rp.sx, rp.sy, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle Radar Range Circle + Directional Sight Cone & Crisp Player Arrow
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.28, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-this.pyaw + Math.PI);

    // Forward FOV Sight Cone
    const coneGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
    coneGrad.addColorStop(0, 'rgba(250, 204, 21, 0.28)');
    coneGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 34, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5, 5.5);
    ctx.lineTo(0, 2.8);
    ctx.lineTo(-5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Subtle North Cardinal Pill at Top Edge
    ctx.fillStyle = 'rgba(9, 13, 20, 0.85)';
    ctx.fillRect(w / 2 - 7, 2, 14, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', w / 2, 7.5);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    gameAudio.setOnTrackChange(null);
    gameAudio.updateMusic(0, true);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);

    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('mousedown', this.onMouseDown);
      dom.removeEventListener('touchstart', this.onTouchStart);
      dom.removeEventListener('touchmove', this.onTouchMove);
      dom.removeEventListener('touchend', this.onTouchEnd);
      dom.removeEventListener('touchcancel', this.onTouchEnd);
      dom.removeEventListener('wheel', this.onWheel);
    }

    for (const ex of this.explosions) {
      this.scene.remove(ex.coreMesh, ex.outerMesh, ex.ringMesh);
      ex.coreMat.dispose();
      ex.outerMat.dispose();
      ex.ringMat.dispose();
    }
    this.explosions = [];

    this.rainPoints?.geometry.dispose();
    this.rainMat?.dispose();
    this.rainSplashPoints?.geometry.dispose();
    this.rainSplashMat?.dispose();
    this.fogWispPoints?.geometry.dispose();
    this.fogWispMat?.dispose();
    this.fogWispTexture?.dispose();

    this.scene.environment?.dispose();
    this.scene.environment = null;
    this.disposeObject3D(this.scene);
    this.playerBulletGeo.dispose();
    this.driveByBulletGeo.dispose();
    this.npcBulletGeo.dispose();
    this.sparkGeo.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

function sceneAdd(scene: THREE.Scene, obj: THREE.Object3D) {
  scene.add(obj);
}
