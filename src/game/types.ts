export type CharacterId = 'rugved' | 'vinod';

export type VehicleType =
  | 'supercar'
  | 'sedan'
  | 'suv'
  | 'muscle'
  | 'taxi'
  | 'autorickshaw'
  | 'bus'
  | 'bike'
  | 'police'
  | 'helicopter'
  | 'airplane'
  | 'horse'
  | 'submarine';

export type WeaponId = 'fists' | 'pistol' | 'rifle' | 'sniper';

export type WeaponUpgradeStat = 'mag' | 'reload' | 'damage';

export interface WeaponUpgradeLevels {
  magLevel: number;
  reloadLevel: number;
  damageLevel: number;
}

export type HairStyleId = 'pompadour' | 'undercut' | 'buzz' | 'long_waves' | 'spiky';
export type BeardStyleId = 'clean' | 'stubble' | 'full_beard' | 'goatee';

export type WeatherType = 'sunny' | 'sunset' | 'night' | 'monsoon' | 'mist';

export type CameraViewMode = 'chase' | 'close' | 'wide' | 'hood';

export type PursuitStatus = 'clear' | 'alert' | 'active' | 'cooldown';

export type PedestrianArchetype =
  | 'executive'
  | 'hawker'
  | 'beachgoer'
  | 'commuter'
  | 'villager'
  | 'engineer';

export type DistrictId =
  | 'downtown'
  | 'beach'
  | 'village'
  | 'airport'
  | 'railway'
  | 'military'
  | 'island'
  | 'deepsea'
  | 'neon_city'
  | 'cyber_city'
  | 'west_end'
  | 'south_harbor';

export type InteractKind =
  | 'vehicle'
  | 'heist_bank'
  | 'heist_museum'
  | 'heist_mall'
  | 'heist_island'
  | 'heist_sub'
  | 'heist_cyber'
  | 'gun_shop'
  | 'dress_shop'
  | 'barbershop'
  | 'car_garage'
  | 'home_rugved'
  | 'home_vinod'
  | 'driving_school'
  | 'gym_club'
  | 'sports_ground'
  | 'hospital'
  | 'railway_station'
  | 'airport_terminal'
  | 'taxi_stand'
  | 'theater'
  | 'neon_city'
  | 'cyber_plaza'
  | 'film_city'
  | 'harbor_docks'
  | 'street_race'
  | 'rugved_tower'
  | 'gang_base'
  | 'meet';

export type ModalType =
  | null
  | 'phone'
  | 'laptop'
  | 'build'
  | 'map'
  | 'gun_shop'
  | 'dress_shop'
  | 'barbershop'
  | 'car_garage'
  | 'home'
  | 'driving_school'
  | 'gym_club'
  | 'sports_ground'
  | 'railway_station'
  | 'airport_terminal'
  | 'taxi_stand'
  | 'controls'
  | 'pause';

export interface CharacterControllerStats {
  moveSpeedMult: number;
  sprintSpeedMult: number;
  jumpForceMult: number;
  reloadSpeedMult: number;
  aimLockCosBonus: number;
  meleeDamageMult: number;
  vehicleAccelMult: number;
  vehicleTurnMult: number;
}

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  role: string;
  traitLabel: string;
  traitSummary: string;
  controllerStats: CharacterControllerStats;
  wifeName: string;
  wifeTrait: string;
  homeName: string;
  homePos: [number, number];
  defaultColor: number;
  accentColor: number;
  pantsColor: number;
  skinColor: number;
}

export interface OutfitOption {
  id: string;
  label: string;
  jacketColor: number;
  pantsColor: number;
  price: number;
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  damage: number;
  fireRate: number;
  range: number;
  magSize: number;
  reloadTime: number;
  price: number;
  color: string;
}

export interface BusinessSpec {
  id: string;
  name: string;
  category: string;
  cost: number;
  incomePerTick: number;
  district: string;
  description: string;
}

export interface HeistSpec {
  id: string;
  title: string;
  target: string;
  loot: string;
  reward: number;
  wantedGain: number;
  pos: [number, number];
  kind: InteractKind;
  briefing: string;
}

export interface WorldLocation {
  id: string;
  label: string;
  kind: InteractKind;
  district: DistrictId;
  x: number;
  z: number;
  radius: number;
  color: string;
}

export interface StreetRaceRivalSpec {
  id: string;
  name: string;
  vehicle: VehicleType;
  color: number;
  baseSpeed: number;
  accentColor: string;
}

export interface StreetRaceSpec {
  id: string;
  title: string;
  district: DistrictId;
  districtLabel: string;
  hostName: string;
  hostTitle: string;
  hostPos: [number, number];
  checkpoints: [number, number][];
  timeLimitSec: number;
  rewards: [number, number, number];
  accentColor: string;
  rivals: StreetRaceRivalSpec[];
}

export interface RaceLeaderboardEntry {
  id: string;
  name: string;
  vehicleLabel: string;
  isPlayer: boolean;
  position: number;
  checkpointIndex: number;
  totalCheckpoints: number;
  distToNext: number;
  finished: boolean;
  finishTimeSec: number | null;
  gapSec: number;
  accentColor: string;
}

export interface ActiveRaceState {
  raceId: string;
  title: string;
  districtLabel: string;
  reward: number;
  phase: 'countdown' | 'racing';
  countdownSec: number;
  goFlashSec: number;
  elapsedSec: number;
  timeRemainingSec: number;
  playerCheckpoint: number;
  totalCheckpoints: number;
  nextCheckpointDist: number;
  playerPosition: number;
  leaderboard: RaceLeaderboardEntry[];
}

export interface RaceResultsSummary {
  raceId: string;
  title: string;
  won: boolean;
  position: number;
  finishTimeSec: number | null;
  reward: number;
  leaderboard: RaceLeaderboardEntry[];
}

export interface ActiveMissionState {
  id: string;
  title: string;
  subtitle: string;
  progress: number;
  goal: number;
  timerSec: number;
  reward: number;
  type: 'heist' | 'driving_test' | 'sports' | 'bounty' | 'taxi' | 'street_race';
}

export type DailyMissionCategory =
  | 'hijack_luxury'
  | 'escape_pursuit'
  | 'neutralize_rivals'
  | 'complete_race'
  | 'taxi_fares'
  | 'meet_citizens';

export interface DailyMissionItem {
  id: string;
  category: DailyMissionCategory;
  title: string;
  description: string;
  progress: number;
  goal: number;
  rewardCash: number;
  rewardLoyaltyXp: number;
  completed: boolean;
}

export interface DailyMissionsState {
  cycleNumber: number;
  generatedAtMs: number;
  expiresAtMs: number;
  missions: DailyMissionItem[];
  sweepBonusCash: number;
  sweepBonusLoyaltyXp: number;
  sweepBonusAwarded: boolean;
}

export interface DailyMissionCompleteSummary {
  missionId: string;
  title: string;
  category: DailyMissionCategory;
  cashGranted: number;
  loyaltyXpGranted: number;
  loyaltyRecipients: number;
  sweepTriggered: boolean;
  sweepCashGranted: number;
  sweepLoyaltyXpGranted: number;
  completedCount: number;
  totalCount: number;
  cycleNumber: number;
}

export interface GangRecruitSummary {
  id: string;
  name: string;
  level: number;
  rankTitle: string;
  xp: number;
  progressPct: number;
  hp: number;
  maxHp: number;
  accuracyPct: number;
  survivalSec: number;
  kills: number;
  isCrew: boolean;
}

export interface GangLoyaltyHudState {
  activeAllies: number;
  avgLevel: number;
  maxLevel: number;
  rankTitle: string;
  progressPct: number;
  avgAccuracyPct: number;
  avgMaxHp: number;
  totalSurvivalSec: number;
  levelUpSeq: number;
  roster: GangRecruitSummary[];
}

export interface NearbyPrompt {
  label: string;
  actionHint: string;
  kind: InteractKind | 'vehicle';
  targetId?: string;
  canRecruit?: boolean;
}

export interface BuiltStructureSummary {
  id: string;
  defId: string;
  label: string;
  hp: number;
  maxHealth: number;
  buildProgress: number;
  completed: boolean;
}

export interface DialogueAudioSample {
  characterId: CharacterId;
  speechText: string;
  slangTag: string;
  voicePitch: number;
  voiceRate: number;
  stingPattern: 'tactical_brass' | 'tapori_dhol' | 'whistle_hype' | 'heat_siren_tap';
}

export interface DialogueCardState {
  npcId?: string;
  name: string;
  role: string;
  scheduleTag?: string;
  slangTag?: string;
  speakerCue?: string;
  text: string;
  bonus?: string;
  canContinue?: boolean;
  audioSample?: DialogueAudioSample;
}

export interface GameIdProfile {
  gameId: string;
  playerName: string;
  createdAtMs: number;
  lastPlayedAtMs: number;
}

export interface GameHudState {
  phase: 'title' | 'playing';
  gameId: string | null;
  playerName: string | null;
  savedProfiles: GameIdProfile[];
  characterId: CharacterId;
  cash: number;
  bankIncomeRate: number;
  health: number;
  maxHealth: number;
  isRegeneratingHealth: boolean;
  armor: number;
  staminaLevel: number;
  wantedStars: number;
  pursuitIntensity: number; // 0..100
  pursuitStatus: PursuitStatus;
  inPoliceZone: boolean;
  policeZoneLabel: string | null;
  cooldownRemainingSec: number;
  cooldownTotalSec: number;
  weaponId: WeaponId;
  ownedWeapons: WeaponId[];
  weaponUpgrades: Record<WeaponId, WeaponUpgradeLevels>;
  ammoInMag: number;
  magCapacity: number;
  isReloading: boolean;
  reloadProgress: number;
  aiming: boolean;
  aimTargetLocked: boolean;
  cameraMode: CameraViewMode;
  lastGestureFeedback: string | null;
  weather: WeatherType;
  timeOfDay: number; // 0..24
  districtLabel: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  inVehicle: VehicleType | null;
  vehicleSpeedKmh: number;
  vehicleDepth: number;
  vehicleColor: number;
  driveMode: 'manual' | 'cruise';
  nearestCarLabel: string | null;
  carDoorOpen: boolean;
  ridingTrain: boolean;
  taxiJobState: 'idle' | 'pickup' | 'dropoff';
  taxiMeterFare: number;
  taxiDestinationLabel: string | null;
  hasDrivingLicense: boolean;
  relationshipRugved: number;
  relationshipVinod: number;
  ownedBusinesses: string[];
  builtBuildings: BuiltStructureSummary[];
  ownedOutfits: string[];
  equippedOutfitRugved: string;
  equippedOutfitVinod: string;
  hairStyle: HairStyleId;
  hairColor: number;
  beardStyle: BeardStyleId;
  completedHeists: string[];
  crewActive: boolean;
  gangCount: number;
  gangMax: number;
  gangBoardedCount: number;
  gangLoyalty: GangLoyaltyHudState;
  nearbyPrompt: NearbyPrompt | null;
  activeMission: ActiveMissionState | null;
  activeRace: ActiveRaceState | null;
  raceResultsCard: RaceResultsSummary | null;
  toastMessage: string | null;
  dialogueCard: DialogueCardState | null;
  peopleMetCount: number;
  partnerDistrict: string;
  partnerHealth: number;
  activeTurfLabel: string | null;
  dailyMissions: DailyMissionsState;
  dailyTimeRemainingLabel: string;
  pendingLoyaltyXp: number;
  missionCompleteCard: DailyMissionCompleteSummary | null;
  musicEnabled: boolean;
  muted: boolean;
  currentTrackTitle: string;
  currentTrackArtist: string;
  currentTrackIndex: number;
  radioStationId: string;
  radioStationFreq: string;
  radioStationName: string;
  radioHostName: string;
  radioSegmentTitle: string | null;
  radioSegmentText: string | null;
}
