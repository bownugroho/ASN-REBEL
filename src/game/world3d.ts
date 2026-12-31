import * as THREE from 'three';
import {
  applyFoliageTranslucency,
  type AtmosphericParticles,
  createAtmosphericParticles,
  createPalmFrondTextures,
  createPostProcessPipeline,
  createProceduralAsphaltCanvas,
  createProceduralGrassCanvas,
  createProceduralPavingCanvas,
  createProceduralRoofCanvas,
  createProceduralSidewalkCanvas,
  createProceduralStuccoCanvas,
  createRoadPuddleSystem,
  createTropicalSkySystem,
  derivePbrMapsFromCanvas,
  INDRAMAYU_PBR_URLS,
  paintIndramayuRoadMarkings,
  type PbrMapSet,
  type PostProcessPipeline,
  type RoadPuddleSystem,
  type TropicalSkySystem,
  upgradePbrSetFromImage,
} from './pbrPipeline';
import { BuildingAssetLibrary, buildRealisticBuilding } from './buildingGenerators';
import { buildRealisticVehicle, VehicleAssetLibrary } from './vehicleBuilder';
import { createCityDecalSystem, type CityDecalSystem } from './cityDecals';
import { createCrowdSimulation, type CrowdSimulationSystem } from './crowdSystem';
import type { CharacterAnimator } from './characterAnimator';
import {
  createMallInterior,
  MALL_ESCALATOR_UP_POS,
  MALL_HALF_D,
  MALL_HALF_W,
  MALL_INTERIOR_ORIGIN,
  MALL_SPAWN_POS,
  MALL_VENDORS,
  type MallInteriorSystem,
  type MallVendorDef,
} from './mallInterior';
import {
  createMallFloor2Interior,
  MALL_F2_HALF_D,
  MALL_F2_HALF_W,
  MALL_F2_ORIGIN,
  MALL_F2_SPAWN_POS,
  MALL_F2_WALL_H,
  type MallF2ZoneDef,
  type MallFloor2InteriorSystem,
} from './mallFloor2Interior';
import {
  createMppInterior,
  MPP_COUNTERS,
  MPP_HALF_D,
  MPP_HALF_W,
  MPP_INTERIOR_ORIGIN,
  MPP_SPAWN_POS,
  type MppCounterDef,
  type MppInteriorSystem,
} from './mppInterior';
import {
  createOfficeInterior,
  OFFICE_HALF_D,
  OFFICE_HALF_W,
  OFFICE_INTERIOR_ORIGIN,
  OFFICE_SPAWN_POS,
  type OfficeCoworkerDef,
  type OfficeInteriorSystem,
  type WorkplaceInteriorId,
} from './officeInterior';
import {
  createMinimarketInterior,
  MINIMARKET_HALF_D,
  MINIMARKET_HALF_W,
  MINIMARKET_INTERIOR_ORIGIN,
  MINIMARKET_SPAWN_POS,
  MINIMARKET_WALL_H,
  type MinimarketBrandId,
  type MinimarketInteriorSystem,
} from './minimarketInterior';
import {
  createMasjidInterior,
  MASJID_HALF_D,
  MASJID_HALF_W,
  MASJID_INTERIOR_ORIGIN,
  MASJID_SPAWN_POS,
  MASJID_WALL_H,
  type MasjidInteriorSystem,
} from './masjidInterior';
import {
  createKaraokeInterior,
  KARAOKE_HALF_D,
  KARAOKE_HALF_W,
  KARAOKE_INTERIOR_ORIGIN,
  KARAOKE_SPAWN_POS,
  KARAOKE_WALL_H,
  type KaraokeInteriorSystem,
  type KaraokeRoomBookingState,
} from './karaokeInterior';
import {
  ACTIVITY_SPOTS,
  BEACH_ZONE,
  BRIDGES,
  BUILDINGS,
  BUNDERAN_MANGGA,
  canMoveTo,
  CITY_NPCS,
  computeBuildingDriveways,
  computeRoadRoute,
  getDistrictName,
  HIDING_SPOTS,
  INTERACTIVE_PLACES,
  isClearOfRoadsAndBuildings,
  isInsideBuilding,
  isOnBridge,
  isOnRoad,
  LANDMARK_LABELS,
  PARKING_LOTS,
  PARKS,
  WORKPLACE_ENTRANCES,
  getBuildingFrontRotation,
  PIER_RECT,
  RAILWAY_Y,
  RIOT_NPCS,
  RIVER_CENTER_X,
  RIVER_HALF_WIDTH,
  ROAD_CORRIDOR_MARGIN,
  ROAD_SIGNS,
  ROADS,
  SEA_SHORE_X,
  TRAFFIC_LIGHTS,
  TREES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  GYM_SPOTS,
  HIDDEN_SPA_SPOT,
  HOSPITAL_SPOTS,
  KARAOKE_SPOTS,
  MASJID_ENTRANCES,
  MINIMARKET_ENTRANCES,
  type ActivitySpot,
  type BuildingRect,
  type HidingSpot,
  type LandmarkEntranceSpot,
  type MinimarketEntranceDef,
  type NpcSpawn,
} from '../shared/indramayuMap';
import {
  AGENCY_MAP,
  type CharacterProfile,
  type CrimeMissionDef,
  ENERGY_DRAIN_RATES,
  ESELON_IV_MIN_LEVEL,
  EXHAUSTED_ENERGY_THRESHOLD,
  getRankByXp,
  HOUSING_OPTIONS,
  isMotorcycleKind,
  LOW_ENERGY_THRESHOLD,
  type MissionDef,
  type NetPlayer,
  type NetVehicle,
  resolveAppearance,
  type ShopId,
  SIDE_QUESTS,
  type SideQuestDef,
  UNIFORM_MAP,
  type UniformStyle,
  VEHICLE_SPECS,
  type VehicleKind,
  type WorldEventState,
  formatRupiah,
  type OwnedPropertyRecord,
  PROPERTY_LISTINGS,
  type PropertyDef,
} from '../shared/types';
import { createCharacterLabelSprite, createLowPolyCharacterRig } from './characterRig3d';
import { gameAudio } from '../lib/audio';

const SCALE = 0.08; // 100 world units = 8m in 3D

function wx(x: number): number {
  return (x - WORLD_WIDTH / 2) * SCALE;
}
function wz(y: number): number {
  return (y - WORLD_HEIGHT / 2) * SCALE;
}

// Reusable scratch math objects (zero GC in render loop)
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _desiredCam = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _bubbleProj = new THREE.Vector3();

export type CameraMode = 'gta' | 'taktis' | 'atas';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type ActionKey = 'E' | 'F' | 'R';

export interface InteractionHint {
  key: ActionKey;
  kind:
    | 'vehicle'
    | 'vehicle_steal'
    | 'mission_complete'
    | 'crime_complete'
    | 'sidequest_complete'
    | 'mission_board'
    | 'attendance'
    | 'shop'
    | 'housing'
    | 'hide'
    | 'activity'
    | 'npc'
    | 'mall_exit'
    | 'mall_escalator_up'
    | 'mall_f2_down'
    | 'mall_f2_zone'
    | 'mall_vendor'
    | 'mpp_enter'
    | 'mpp_exit'
    | 'mpp_counter'
    | 'bank_bri'
    | 'fish_buyer'
    | 'office_enter'
    | 'office_exit'
    | 'office_coworker'
    | 'office_attendance'
    | 'remote_player'
    | 'street_thief'
    | 'minimarket_enter'
    | 'minimarket_exit'
    | 'minimarket_cashier'
    | 'masjid_enter'
    | 'masjid_exit'
    | 'masjid_wudhu'
    | 'masjid_sholat'
    | 'property'
    | 'hospital'
    | 'gym'
    | 'karaoke'
    | 'karaoke_enter'
    | 'karaoke_exit'
    | 'karaoke_reception'
    | 'karaoke_sing'
    | 'hidden_spa';
  label: string;
  vehicleId?: string;
  shopId?: ShopId;
  housingId?: string;
  npcId?: string;
  hideSpotId?: string;
  activitySpotId?: string;
  vendorId?: string;
  counterId?: string;
  workplaceId?: WorkplaceInteriorId | 'mpp';
  coworkerId?: string;
  remoteClientId?: string;
  propertyId?: string;
  venueId?: string;
}

export interface StreetEventSnapshot {
  active: boolean;
  thiefX: number;
  thiefY: number;
  label: string;
}

interface SpeechBubbleEntry {
  key: string;
  targetType:
    | 'local'
    | 'remote'
    | 'npc'
    | 'mall_vendor'
    | 'mpp_officer'
    | 'office_coworker'
    | 'police'
    | 'street_thief'
    | 'street_police';
  targetId?: string;
  text: string;
  bornAt: number;
  durationMs: number;
}

interface CharacterRig {
  group: THREE.Group;
  body: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  head: THREE.Mesh;
  hair: THREE.Mesh;
  hijabMesh: THREE.Mesh;
  labelSprite?: THREE.Sprite;
  labelKey?: string;
  animator?: CharacterAnimator;
}

interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  beaconLeft?: THREE.Mesh;
  beaconRight?: THREE.Mesh;
  brakeMat?: THREE.MeshStandardMaterial;
  headlight?: THREE.SpotLight;
  rx: number;
  ry: number;
  ra: number;
  data: NetVehicle;
}

interface NpcEntity {
  def: NpcSpawn;
  rig: CharacterRig;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  phase: number;
  umbrella?: THREE.Group;
  noteMesh?: THREE.Mesh;
}

interface NpcCar {
  mesh: THREE.Group;
  x: number;
  y: number;
  angle: number;
  speed: number;
  baseSpeed: number;
  axis: 'h' | 'v';
  dir: 1 | -1;
  minPos: number;
  maxPos: number;
  mode?: 'straight' | 'roundabout';
  laneR?: number;
  theta?: number;
  rbState?: 'approach' | 'enter' | 'ring' | 'exit' | 'depart';
  rbEntryArm?: number; // 0=E, 1=S, 2=W, 3=N
  rbExitArm?: number;
  rbDist?: number;
  rbT?: number;
  rbRemaining?: number;
  rbMaxD?: number;
  rbCurve?: {
    p0x: number;
    p0y: number;
    p1x: number;
    p1y: number;
    p2x: number;
    p2y: number;
    len: number;
  };
}

export interface EngineCallbacks {
  onMoveSync: (payload: {
    x: number;
    y: number;
    angle: number;
    speed: number;
    moving: boolean;
    vehicleId: string | null;
  }) => void;
  onRequestEnterVehicle: (vehicleId: string) => void;
  onExitVehicle: (vehicleId: string, x: number, y: number, angle: number) => void;
  onHorn: (vehicleId: string) => void;
  onMissionComplete: (mission: MissionDef) => void;
  onCrimeComplete?: (crime: CrimeMissionDef) => void;
  onSideQuestComplete?: (quest: SideQuestDef) => void;
  onBusted?: (crime: CrimeMissionDef | null) => void;
  onEscapePolice?: () => void;
  onDistrictChange: (district: string) => void;
  onInteractionChange: (hint: InteractionHint | null) => void;
  onInteractionsChange?: (hints: InteractionHint[]) => void;
  onSpeedChange: (kmh: number, vehicleLabel: string | null) => void;
  onOpenMissionBoard: () => void;
  onOpenShop: (shopId: ShopId) => void;
  onOpenHousing?: (housingId: string) => void;
  onAttendance?: (mode: 'in' | 'out') => void;
  onAttemptStealVehicle?: (vehicle: NetVehicle, reason: 'other_agency' | 'below_eselon4') => void;
  onWaypointArrived?: (label: string) => void;
  onHideFromPolice?: (spot: HidingSpot) => void;
  onOpenActivity?: (spot: ActivitySpot) => void;
  onNpcInteract: (npc: NpcSpawn) => void;
  onOpenMallVendor?: (vendor: MallVendorDef) => void;
  onMallTransition?: (entering: boolean) => void;
  onMallFloorTransition?: (toFloor: 1 | 2) => void;
  onOpenMallF2Zone?: (zone: MallF2ZoneDef) => void;
  onOpenMppCounter?: (counter: MppCounterDef) => void;
  onMppTransition?: (entering: boolean) => void;
  onOfficeTransition?: (entering: boolean, workplaceId?: WorkplaceInteriorId) => void;
  onOpenCoworker?: (coworker: OfficeCoworkerDef) => void;
  onOpenAttendanceStation?: (workplaceId: WorkplaceInteriorId) => void;
  onOpenPlayerInteract?: (player: NetPlayer) => void;
  onOpenBankBri?: () => void;
  onOpenFishMarket?: () => void;
  onPoliceEscapeProgress?: (secLeft: number | null) => void;
  onCatchThief?: (rewardCash: number, rewardXp: number, rewardRebel: number) => void;
  onStreetEventChange?: (ev: StreetEventSnapshot | null) => void;
  onMinimarketTransition?: (entering: boolean, brand?: MinimarketBrandId, name?: string) => void;
  onMasjidTransition?: (entering: boolean, name?: string) => void;
  onMasjidWudhu?: () => void;
  onMasjidSholat?: () => void;
  onOpenProperty?: (propertyId: string) => void;
  onOpenHospital?: (hospitalId: string) => void;
  onOpenKaraoke?: (karaokeId: string) => void;
  onKaraokeTransition?: (entering: boolean, karaokeId?: string, name?: string) => void;
  onKaraokeSing?: (roomId: string) => void;
  onOpenHiddenVenue?: () => void;
  onEnergyChange?: (energy: number) => void;
}

export class Indramayu3DEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private interiorAmbient: THREE.AmbientLight;
  private interiorLight: THREE.PointLight;
  private interiorFillLightA: THREE.PointLight;
  private interiorFillLightB: THREE.PointLight;
  private fog: THREE.FogExp2;

  private frameId = 0;
  private lastTs = 0;
  private elapsed = 0;
  private lastSyncTs = 0;
  private lastDistrict = '';
  private lastHintKey = '';
  private lastKmh = -1;
  private disposed = false;

  // Player state
  private profile: CharacterProfile;
  private localX: number;
  private localY: number;
  private localAngle = 0;
  private localSpeed = 0;
  private localWalkPhase = 0;
  private lastPlayerAngle = 0;
  private playerJumpY = 0;
  private playerJumpVel = 0;
  private playerLandingBurst = false;
  private currentVehicleId: string | null = null;
  private playerRig: CharacterRig;
  private playerAppearanceKey = '';
  private liveEnergy = 100;
  private lastEmittedEnergy = -1;
  private lastSyncedProfileEnergy = -1;
  private isExhausted = false;

  // Explorable Mall Interior (hidden cleanly beneath map at MALL_INTERIOR_ORIGIN)
  private mallInterior: MallInteriorSystem | null = null;
  private insideMall = false;
  private mallX = MALL_SPAWN_POS.x;
  private mallZ = MALL_SPAWN_POS.z;
  private mallAngle = MALL_SPAWN_POS.angle;
  private savedOutdoorPos = { x: 1945, y: 1118, angle: 0 };

  // Explorable Mall Indramayu 2nd Floor (Cinema XXI, Gramedia, Matahari, Foodcourt)
  private mallFloor2Interior: MallFloor2InteriorSystem | null = null;
  private insideMallF2 = false;
  private mallF2X = MALL_F2_SPAWN_POS.x;
  private mallF2Z = MALL_F2_SPAWN_POS.z;
  private mallF2Angle = MALL_F2_SPAWN_POS.angle;
  private mallF2LabelPool: HTMLDivElement[] = [];

  // Explorable Mall Pelayanan Publik Interior (hidden at MPP_INTERIOR_ORIGIN)
  private mppInterior: MppInteriorSystem | null = null;
  private insideMpp = false;
  private mppX = MPP_SPAWN_POS.x;
  private mppZ = MPP_SPAWN_POS.z;
  private mppAngle = MPP_SPAWN_POS.angle;
  private savedMppOutdoorPos = { x: 1026, y: 236, angle: 0 };

  // Shared Reusable Workplace / Office Interior (all 7 ASN offices + Bank BRI)
  private officeInterior: OfficeInteriorSystem | null = null;
  private insideOffice = false;
  private activeOfficeId: WorkplaceInteriorId | null = null;
  private officeX = OFFICE_SPAWN_POS.x;
  private officeZ = OFFICE_SPAWN_POS.z;
  private officeAngle = OFFICE_SPAWN_POS.angle;
  private savedOfficeOutdoorPos = { x: 1470, y: 1125, angle: 0 };

  // Enterable Minimarket Interior (Alfamart / Indomaret / Vantiara)
  private minimarketInterior: MinimarketInteriorSystem | null = null;
  private insideMinimarket = false;
  private activeMinimarketBrand: MinimarketBrandId = 'alfamart';
  private activeMinimarketName = 'Alfamart';
  private miniX = MINIMARKET_SPAWN_POS.x;
  private miniZ = MINIMARKET_SPAWN_POS.z;
  private miniAngle = MINIMARKET_SPAWN_POS.angle;
  private savedMiniOutdoorPos = { x: 330, y: 1094, angle: 0 };

  // Enterable Masjid Interior (Masjid Agung & Islamic Centre)
  private masjidInterior: MasjidInteriorSystem | null = null;
  private insideMasjid = false;
  private activeMasjidName = 'Masjid Agung Indramayu';
  private masjidX = MASJID_SPAWN_POS.x;
  private masjidZ = MASJID_SPAWN_POS.z;
  private masjidAngle = MASJID_SPAWN_POS.angle;
  private savedMasjidOutdoorPos = { x: 1126, y: 1370, angle: 0 };
  private prayerAnimTimer = 0;

  // Enterable Karaoke Interior (Achils, MM Karaoke, Ratu Karaoke)
  private karaokeInterior: KaraokeInteriorSystem | null = null;
  private insideKaraoke = false;
  private activeKaraokeId = 'b_kar_achils';
  private activeKaraokeName = 'Achils Karaoke';
  private karaokeX = KARAOKE_SPAWN_POS.x;
  private karaokeZ = KARAOKE_SPAWN_POS.z;
  private karaokeAngle = KARAOKE_SPAWN_POS.angle;
  private savedKaraokeOutdoorPos = { x: 1873, y: 214, angle: 0 };
  private karaokeSingTimer = 0;

  // Real Estate Plots (Tanah Kavling & Rumah Jadi) with dynamic DIJUAL/owner signboards
  private propertySignMats = new Map<string, THREE.MeshBasicMaterial>();
  private propertyOwners: Record<string, OwnedPropertyRecord> = {};

  private lastEscapeEmitAt = 0;
  private lastEscapeSec: number | null = null;

  // Camera & graphics quality state
  private cameraMode: CameraMode = 'gta';
  private graphicsQuality: GraphicsQuality = 'medium';
  private orbitYawOffset = 0;
  private orbitPitch = 0.34;
  private isDraggingCamera = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private camPosCurrent = new THREE.Vector3();
  private camLookCurrent = new THREE.Vector3();

  // Input state
  private keys = new Set<string>();
  private touchVec = { x: 0, y: 0 };
  private touchBoost = false;
  private touchBrake = false;
  private inputLocked = false;

  // Multiplayer
  private myClientId: string | null = null;
  private remoteRigs = new Map<string, { rig: CharacterRig; data: NetPlayer; rx: number; ry: number; ra: number }>();
  private vehicleRigs = new Map<string, VehicleRig>();

  // NPCs, Traffic & Police Chase
  private cityNpcs: NpcEntity[] = [];
  private riotGroup = new THREE.Group();
  private trafficCars: NpcCar[] = [];
  private policeUnits: Array<{
    group: THREE.Group;
    mode: 'foot' | 'motor' | 'car';
    rig?: CharacterRig;
    beaconL?: THREE.Mesh;
    beaconR?: THREE.Mesh;
    wheels: THREE.Mesh[];
    x: number;
    y: number;
    angle: number;
    phase: number;
  }> = [];
  private activityRings: Array<{ spot: ActivitySpot; ring: THREE.Mesh }> = [];
  private hideRings: Array<{ spot: HidingSpot; ring: THREE.Mesh }> = [];
  private wantedLevel = 0;
  private activeCrime: CrimeMissionDef | null = null;
  private activeSideQuest: SideQuestDef | null = null;
  private bustedCooldown = 0;
  private policeReactionTimer = 0;
  private policeEscapeTimer = 0;
  private minimapZoom: 1 | 2 = 1;
  private streetEvent: {
    thief: {
      rig: CharacterRig;
      x: number;
      y: number;
      angle: number;
      speed: number;
    };
    officers: Array<{
      rig: CharacterRig;
      beaconL: THREE.Mesh;
      beaconR: THREE.Mesh;
      x: number;
      y: number;
      angle: number;
      speed: number;
      offsetLag: number;
      phase: number;
    }>;
    axis: 'h' | 'v';
    dir: 1 | -1;
    startedAt: number;
    maxDurationMs: number;
    lastBubbleAt: number;
    bubbleStep: number;
    lastSnapAt: number;
  } | null = null;
  private nextStreetEventAt = 0;
  private bubbleOverlayEl: HTMLDivElement | null = null;
  private bubblePool: HTMLDivElement[] = [];
  private speechBubbles: SpeechBubbleEntry[] = [];
  private remoteBubbleSeen = new Map<string, string>();
  private texLoader = new THREE.TextureLoader();
  private attendanceMode: 'none' | 'in' | 'out' = 'none';
  private currentHourFloat = 7;
  private streetLampBulbMat = new THREE.MeshStandardMaterial({
    color: '#fde68a',
    emissive: '#fbbf24',
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.05,
  });
  private streetLampHaloMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  private nightWindowMat = new THREE.MeshBasicMaterial({
    color: '#fcd34d',
    transparent: true,
    opacity: 0.0,
  });
  private sunOffsetX = 48;
  private sunOffsetY = 58;
  private sunOffsetZ = 34;

  // Shared diorama contact shadow & procedural textures
  private contactShadowGeo = new THREE.CircleGeometry(1, 20);
  private contactShadowMat = new THREE.MeshBasicMaterial({
    color: '#000000',
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  private ownedTextures: THREE.Texture[] = [];
  private pavingTex: THREE.CanvasTexture | null = null;
  private grassTex: THREE.CanvasTexture | null = null;
  private stuccoCreamTex: THREE.CanvasTexture | null = null;
  private roofMaroonTex: THREE.CanvasTexture | null = null;

  // Photorealistic PBR, HDRI sky, reflections, particles & post-processing
  private pbrSets: PbrMapSet[] = [];
  private grassPbr: PbrMapSet | null = null;
  private pavingPbr: PbrMapSet | null = null;
  private sidewalkPbr: PbrMapSet | null = null;
  private stuccoPbr: PbrMapSet | null = null;
  private roofPbr: PbrMapSet | null = null;
  private roadPbrH: PbrMapSet | null = null;
  private roadPbrV: PbrMapSet | null = null;
  private junctionPbr: PbrMapSet | null = null;
  private skySystem: TropicalSkySystem | null = null;
  private puddleSystem: RoadPuddleSystem | null = null;
  private particles: AtmosphericParticles | null = null;
  private postProcess: PostProcessPipeline | null = null;
  private buildingLib: BuildingAssetLibrary | null = null;
  private vehicleLib: VehicleAssetLibrary | null = null;
  private palmFrondTexs: ReturnType<typeof createPalmFrondTextures> | null = null;
  private cityDecals: CityDecalSystem | null = null;
  private crowdSystem: CrowdSimulationSystem | null = null;
  private rainRipples: { mesh: THREE.InstancedMesh; uniforms: { uTime: { value: number } } } | null = null;
  private puddleWorldSpots: Array<{ x: number; z: number; rx: number; rz: number }> = [];
  private sunDirUniform = { value: new THREE.Vector3(0.62, 0.45, 0.42).normalize() };

  // Events & FX
  private worldEvent: WorldEventState = {
    kind: 'normal',
    title: 'Kota Indramayu Kondusif',
    description: 'Aktivitas warga berjalan normal.',
    endsAt: Date.now() + 60000,
  };
  private missionBeaconGroup = new THREE.Group();
  private crimeBeaconGroup = new THREE.Group();
  private sideQuestBeaconGroup = new THREE.Group();
  private activeMission: MissionDef | null = null;
  private agencyMarker: THREE.Mesh;
  private rainLines: THREE.LineSegments | null = null;
  private festivalRing: THREE.Mesh;
  private riotBeaconLight: THREE.PointLight;
  private raziaGroup = new THREE.Group();
  private waterMesh: THREE.Mesh | null = null;
  private flags: THREE.Mesh[] = [];
  private clouds: Array<{ group: THREE.Group; speed: number }> = [];
  private shopMarkers: Array<{ shopId: ShopId; ring: THREE.Mesh; x: number; y: number }> = [];
  private trafficSignalUnits: Array<{
    phaseOffset: number;
    ewMats: { r: THREE.MeshBasicMaterial; y: THREE.MeshBasicMaterial; g: THREE.MeshBasicMaterial };
    nsMats: { r: THREE.MeshBasicMaterial; y: THREE.MeshBasicMaterial; g: THREE.MeshBasicMaterial };
  }> = [];
  private autoLampSpots: Array<{ x: number; y: number; rotY: number }> = [];
  private waypoint: { x: number; y: number; label: string } | null = null;
  private waypointRoute: Array<{ x: number; y: number }> = [];
  private waypointBeaconGroup = new THREE.Group();
  private waypointArrow = new THREE.Group();
  private lastRouteCalcTs = 0;

  // Event handlers
  private handleKeyDownRef: (e: KeyboardEvent) => void;
  private handleKeyUpRef: (e: KeyboardEvent) => void;
  private handleResizeRef: () => void;
  private handleBlurRef: () => void;
  private handlePointerDownRef: (e: PointerEvent) => void;
  private handlePointerMoveRef: (e: PointerEvent) => void;
  private handlePointerUpRef: () => void;
  private handleContextMenuRef: (e: MouseEvent) => void;
  private handleContextLostRef: (e: Event) => void;

  constructor(
    container: HTMLElement,
    profile: CharacterProfile,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.profile = profile;
    this.callbacks = callbacks;
    this.liveEnergy = Math.max(0, Math.min(100, Number(profile.energy ?? 100)));
    this.lastEmittedEnergy = Math.round(this.liveEnergy);
    this.lastSyncedProfileEnergy = profile.energy;
    this.isExhausted = this.liveEnergy <= EXHAUSTED_ENERGY_THRESHOLD;

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.isSoftwareGl = (() => {
      try {
        const gl = this.renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.25)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    // Lightweight pooled 3D-to-2D DOM overlay for overhead speech bubbles (zero React re-renders)
    const overlay = document.createElement('div');
    overlay.style.cssText =
      'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:12;user-select:none;';
    this.container.appendChild(overlay);
    this.bubbleOverlayEl = overlay;
    for (let i = 0; i < 12; i++) {
      const el = document.createElement('div');
      el.style.cssText =
        'position:absolute;left:0;top:0;display:none;max-width:210px;padding:4px 10px;' +
        'border-radius:12px;background:rgba(15,23,42,0.92);color:#f8fafc;' +
        'border:1px solid rgba(251,191,36,0.45);font-size:11px;font-weight:600;line-height:1.25;' +
        'text-align:center;box-shadow:0 4px 14px rgba(0,0,0,0.38);white-space:normal;' +
        'word-break:break-word;transform:translate3d(-9999px,-9999px,0);will-change:transform,opacity;';
      overlay.appendChild(el);
      this.bubblePool.push(el);
    }
    // Fixed-size HTML/CSS projected label badges for Mall 2nd Floor zones (never blow up near camera)
    for (let i = 0; i < 6; i++) {
      const lbl = document.createElement('div');
      lbl.style.cssText =
        'position:absolute;left:0;top:0;display:none;padding:2px 8px;border-radius:9999px;' +
        'background:rgba(15,23,42,0.88);color:#f8fafc;border:1px solid rgba(255,255,255,0.28);' +
        'font-size:11px;font-weight:700;line-height:1.2;white-space:nowrap;' +
        'box-shadow:0 2px 8px rgba(0,0,0,0.4);transform:translate3d(-9999px,-9999px,0);' +
        'will-change:transform;';
      overlay.appendChild(lbl);
      this.mallF2LabelPool.push(lbl);
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7caad6');
    this.fog = new THREE.FogExp2('#d6c8b2', 0.0034);
    this.scene.fog = this.fog;

    // Photorealistic tropical late-afternoon HDRI sky dome + PMREM environment lighting (guarded for limited GPUs)
    try {
      this.skySystem = createTropicalSkySystem(this.renderer, this.scene);
    } catch (err) {
      console.warn('Sky/IBL setup skipped on this GPU:', err);
      this.skySystem = null;
    }

    // Camera (tighter far plane paired with horizon fog for faster culling)
    this.camera = new THREE.PerspectiveCamera(
      54,
      window.innerWidth / window.innerHeight,
      0.5,
      340
    );

    // Cinematic warm Indramayu sunlight + cool sky hemisphere fill
    this.hemiLight = new THREE.HemisphereLight('#c8e2ff', '#7d684f', 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffe8c4', 2.25);
    this.sunLight.position.set(48, 52, 34);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 165;
    const sd = 42;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.024;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Reusable balanced indoor lighting rig (switched ON only inside interiors; zero outdoor cost)
    this.interiorAmbient = new THREE.AmbientLight(0xffffff, 0);
    this.interiorAmbient.visible = false;
    this.scene.add(this.interiorAmbient);

    this.interiorLight = new THREE.PointLight(0xfffaf0, 0, 18, 1.2);
    this.interiorLight.visible = false;
    this.scene.add(this.interiorLight);

    this.interiorFillLightA = new THREE.PointLight(0xfffaf0, 0, 18, 1.2);
    this.interiorFillLightA.visible = false;
    this.scene.add(this.interiorFillLightA);

    this.interiorFillLightB = new THREE.PointLight(0xfffaf0, 0, 18, 1.2);
    this.interiorFillLightB.visible = false;
    this.scene.add(this.interiorFillLightB);

    // Build static Indramayu 3D world
    this.buildWorld();
    this.buildClouds();
    this.buildNpcsAndTraffic();
    this.buildEventEffects();
    this.applyPhotorealPbrPass();

    // Projected street, sidewalk, parking stall, curb & wall decals
    this.cityDecals = createCityDecalSystem(this.scene, BUILDINGS);

    // Ambient sidewalk NPC crowd simulation (waypoint patrol + separation steering)
    this.crowdSystem = createCrowdSimulation(this.scene, this.isSoftwareGl);

    // Ambient sunlit dust motes, drifting tropical leaves & road debris puffs
    this.particles = createAtmosphericParticles(this.scene, this.isSoftwareGl);

    // Explorable lightweight Indonesian Mall, MPP, Office, Minimarket & Masjid interiors hidden beneath the map
    this.mallInterior = createMallInterior(this.scene, this.isSoftwareGl);
    this.mallFloor2Interior = createMallFloor2Interior(this.scene, this.isSoftwareGl);
    this.mppInterior = createMppInterior(this.scene, this.isSoftwareGl);
    this.officeInterior = createOfficeInterior(this.scene, this.isSoftwareGl);
    this.minimarketInterior = createMinimarketInterior(this.scene, this.isSoftwareGl);
    this.masjidInterior = createMasjidInterior(this.scene, this.isSoftwareGl);
    this.karaokeInterior = createKaraokeInterior(this.scene, this.isSoftwareGl);
    this.buildPropertyPlots();

    // Post-processing composer (GPU only): Selective Bloom + ACES OutputPass (fallback to direct render if unsupported)
    if (!this.isSoftwareGl) {
      try {
        this.postProcess = createPostProcessPipeline(this.renderer, this.scene, this.camera);
      } catch (err) {
        console.warn('Post-processing disabled, falling back to direct render:', err);
        this.postProcess = null;
      }
    }

    // Agency spawn marker
    const ag = AGENCY_MAP[profile.agency] || AGENCY_MAP.pemda;
    this.localX = ag.spawnX;
    this.localY = ag.spawnY;

    this.agencyMarker = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.2, 24),
      new THREE.MeshBasicMaterial({
        color: ag.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    this.agencyMarker.rotation.x = -Math.PI / 2;
    this.agencyMarker.position.set(wx(ag.spawnX), 0.14, wz(ag.spawnY));
    this.scene.add(this.agencyMarker);

    // Mission beacon
    const mRing = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 3.2, 32),
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    mRing.rotation.x = -Math.PI / 2;
    const mCol = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.4, 18, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    mCol.position.y = 9;
    this.missionBeaconGroup.add(mRing, mCol);
    this.missionBeaconGroup.visible = false;
    this.scene.add(this.missionBeaconGroup);

    // Local player 3D rig (uses full customizable low-poly cartoon appearance)
    this.playerRig = this.createCharacterRig(
      profile.gender,
      profile.agency,
      profile.uniformStyle,
      profile.hijab,
      `${(AGENCY_MAP[profile.agency] || AGENCY_MAP.pemda).shortName} · ${profile.name}`,
      true,
      profile
    );
    this.playerAppearanceKey = this.makeAppearanceKey(profile);
    this.playerRig.group.position.set(wx(this.localX), 0, wz(this.localY));
    this.scene.add(this.playerRig.group);

    // Initialize camera behind player
    this.camPosCurrent.set(wx(this.localX) - 10, 8, wz(this.localY) + 10);
    this.camLookCurrent.set(wx(this.localX), 1.4, wz(this.localY));

    // Riot beacon light (active during kerusuhan)
    this.riotBeaconLight = new THREE.PointLight('#ef4444', 0, 42);
    this.riotBeaconLight.position.set(wx(1470), 6, wz(1140));
    this.scene.add(this.riotBeaconLight);

    // Festival ring around Bunderan Mangga
    this.festivalRing = new THREE.Mesh(
      new THREE.RingGeometry(BUNDERAN_MANGGA.outerR * SCALE * 0.9, BUNDERAN_MANGGA.outerR * SCALE * 1.15, 40),
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    this.festivalRing.rotation.x = -Math.PI / 2;
    this.festivalRing.position.set(wx(BUNDERAN_MANGGA.x), 0.16, wz(BUNDERAN_MANGGA.y));
    this.festivalRing.visible = false;
    this.scene.add(this.festivalRing);

    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Non-fatal; shaders will compile lazily on draw
      }
    }

    // Bind events
    this.handleKeyDownRef = this.onKeyDown.bind(this);
    this.handleKeyUpRef = this.onKeyUp.bind(this);
    this.handleResizeRef = this.onResize.bind(this);
    this.handleBlurRef = () => this.keys.clear();
    this.handlePointerDownRef = this.onPointerDown.bind(this);
    this.handlePointerMoveRef = this.onPointerMove.bind(this);
    this.handlePointerUpRef = () => {
      this.isDraggingCamera = false;
    };
    this.handleContextMenuRef = (e: MouseEvent) => {
      e.preventDefault();
    };
    this.handleContextLostRef = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', this.handleKeyDownRef);
    window.addEventListener('keyup', this.handleKeyUpRef);
    window.addEventListener('blur', this.handleBlurRef);
    window.addEventListener('resize', this.handleResizeRef);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDownRef);
    window.addEventListener('pointermove', this.handlePointerMoveRef);
    window.addEventListener('pointerup', this.handlePointerUpRef);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenuRef);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostRef);
  }

  private makeAppearanceKey(
    p: Pick<
      CharacterProfile,
      | 'name'
      | 'gender'
      | 'agency'
      | 'uniformStyle'
      | 'hijab'
      | 'bodySize'
      | 'skinTone'
      | 'faceShape'
      | 'hairStyle'
      | 'hairColor'
      | 'shirtColor'
      | 'pantsColor'
    >
  ): string {
    return [
      p.name,
      p.gender,
      p.agency,
      p.uniformStyle,
      p.hijab,
      p.bodySize || 'normal',
      p.skinTone || '',
      p.faceShape || 'oval',
      p.hairStyle || '',
      p.hairColor || '',
      p.shirtColor || '',
      p.pantsColor || '',
    ].join('|');
  }

  private createLabelSprite(text: string, borderColor = '#f59e0b'): THREE.Sprite {
    return createCharacterLabelSprite(text, borderColor);
  }

  private createCharacterRig(
    gender: CharacterProfile['gender'],
    agency: CharacterProfile['agency'],
    uniformStyle: UniformStyle,
    hijab: boolean,
    label?: string,
    isSelf = false,
    extra?: Partial<CharacterProfile>,
    rigFlags?: { isOfficialAsn?: boolean; isPolice?: boolean }
  ): CharacterRig {
    const resolved = resolveAppearance({
      gender,
      agency,
      uniformStyle,
      hijab,
      bodySize: extra?.bodySize,
      skinTone: extra?.skinTone,
      faceShape: extra?.faceShape,
      hairStyle: extra?.hairStyle,
      hairColor: extra?.hairColor,
      shirtColor: extra?.shirtColor,
      pantsColor: extra?.pantsColor,
    });
    return createLowPolyCharacterRig(resolved, {
      label,
      isSelf,
      isSoftwareGl: this.isSoftwareGl,
      includeShadowDisc: true,
      isOfficialAsn: rigFlags?.isOfficialAsn ?? true,
      isPolice: rigFlags?.isPolice ?? false,
      uniformNameText: extra?.name,
    });
  }

  private buildClouds(): void {
    // Subtle translucent high-altitude cloud wisps complementing the HDRI sky dome
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#f8efe2',
      transparent: true,
      opacity: 0.28,
      roughness: 0.96,
      metalness: 0.0,
      depthWrite: false,
    });
    const puffGeo = new THREE.DodecahedronGeometry(3.2, 0);
    for (let i = 0; i < 16; i++) {
      const g = new THREE.Group();
      const s = 0.8 + (i % 4) * 0.35;
      const p1 = new THREE.Mesh(puffGeo, cloudMat);
      const p2 = new THREE.Mesh(puffGeo, cloudMat);
      p2.position.set(-3.1, -0.5, 0.4);
      p2.scale.setScalar(0.76);
      const p3 = new THREE.Mesh(puffGeo, cloudMat);
      p3.position.set(3.2, -0.4, -0.3);
      p3.scale.setScalar(0.8);
      const p4 = new THREE.Mesh(puffGeo, cloudMat);
      p4.position.set(0.4, 1.3, 0.2);
      p4.scale.setScalar(0.7);
      g.add(p1, p2, p3, p4);
      g.scale.setScalar(s);
      g.position.set(
        -190 + ((i * 57) % 380),
        34 + (i % 5) * 4.5,
        -170 + ((i * 73) % 340)
      );
      this.scene.add(g);
      this.clouds.push({ group: g, speed: 1.4 + (i % 4) * 0.55 });
    }
  }

  private applyPhotorealPbrPass(): void {
    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const seen = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m || seen.has(m)) continue;
        seen.add(m);
        if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const std = m as THREE.MeshStandardMaterial;
          if (std.flatShading) {
            std.flatShading = false;
            std.needsUpdate = true;
          }
          if (std.envMapIntensity === 1) {
            std.envMapIntensity = std.roughness < 0.35 ? 1.45 : 0.78;
          }
          if (std.map) std.map.anisotropy = Math.min(maxAniso, Math.max(std.map.anisotropy, 2));
          if (std.normalMap) std.normalMap.anisotropy = Math.min(maxAniso, Math.max(std.normalMap.anisotropy, 2));
        }
      }
    });
  }

  private createVehicleMesh(kind: VehicleKind, color: string, isOfficial: boolean): {
    group: THREE.Group;
    wheels: THREE.Mesh[];
    beaconLeft?: THREE.Mesh;
    beaconRight?: THREE.Mesh;
    brakeMat?: THREE.MeshStandardMaterial;
  } {
    if (!this.vehicleLib) {
      this.vehicleLib = new VehicleAssetLibrary(this.renderer.capabilities.getMaxAnisotropy());
    }
    return buildRealisticVehicle(kind, color, isOfficial, this.vehicleLib, !this.isSoftwareGl);
  }

  private trackTex<T extends THREE.Texture>(tex: T): T {
    this.ownedTextures.push(tex);
    return tex;
  }

  private createContactShadow(rx: number, rz: number, yOffset = 0.045): THREE.Mesh {
    const m = new THREE.Mesh(this.contactShadowGeo, this.contactShadowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = yOffset;
    m.scale.set(rx, rz, 1);
    m.renderOrder = 1;
    return m;
  }

  private createGrassTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#5fd36f';
    ctx.fillRect(0, 0, 256, 256);

    // Cheerful low-poly cartoon meadow patches
    for (let i = 0; i < 42; i++) {
      const px = (i * 97) % 256;
      const py = (i * 53) % 256;
      const r = 14 + (i % 18);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(134, 239, 172, 0.34)' : 'rgba(52, 179, 87, 0.26)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp bright grass tuft accents
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(220, 252, 231, 0.28)' : 'rgba(22, 163, 74, 0.22)';
      ctx.fillRect((i * 41) % 256, (i * 79) % 256, 3, 4);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return this.trackTex(tex);
  }

  private createPavingTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    // Darker grout lines base
    ctx.fillStyle = '#a89477';
    ctx.fillRect(0, 0, 256, 256);

    const rows = 8;
    const cols = 4;
    const bh = 256 / rows;
    const bw = 256 / cols;
    const tones = ['#e6d5b8', '#dfcca9', '#ecdec4', '#dac7a5', '#e3d1b2'];

    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 1 ? bw / 2 : 0;
      for (let col = -1; col <= cols; col++) {
        const x = col * bw + offset;
        const y = r * bh;
        ctx.fillStyle = tones[(r * 7 + col * 3 + 10) % tones.length];
        ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        // Subtle top warm highlight on bevel edge
        ctx.fillStyle = 'rgba(255,250,240,0.28)';
        ctx.fillRect(x + 2, y + 2, bw - 4, 2);
      }
    }
    // Fine gritty sand noise across paving blocks
    for (let i = 0; i < 360; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(92,76,54,0.12)' : 'rgba(255,248,235,0.12)';
      ctx.fillRect((i * 59) % 256, (i * 83) % 256, 2, 2);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return this.trackTex(tex);
  }

  private createCurbTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    // Classic Indonesian black-and-white painted curb stripes
    ctx.fillStyle = '#ece7dc';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#1f242c';
    ctx.fillRect(64, 0, 64, 64);
    // Subtle weathering & mortar seams
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 0, 2, 64);
    ctx.fillRect(63, 0, 2, 64);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect((i * 29) % 128, (i * 19) % 64, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return this.trackTex(tex);
  }

  private createWallStuccoTexture(baseHex: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(120,100,76,0.055)' : 'rgba(255,255,255,0.07)';
      ctx.fillRect((i * 37) % 128, (i * 71) % 128, 3, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    return this.trackTex(tex);
  }

  private createRoofTileTexture(baseHex: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, y + 13, 128, 3);
      ctx.fillStyle = 'rgba(255,220,200,0.08)';
      ctx.fillRect(0, y + 2, 128, 2);
      for (let x = (y / 16) % 2 === 0 ? 0 : 8; x < 128; x += 16) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(x, y, 2, 16);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    return this.trackTex(tex);
  }

  private createKpuSignTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    // Deep maroon KPU fascia sign with crisp gold frame
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);

    // Stylized KPU emblem medallion
    ctx.fillStyle = '#faf7f2';
    ctx.beginPath();
    ctx.arc(62, 64, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#7f1d1d';
    ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KPU', 62, 65);

    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('KOMISI PEMILIHAN UMUM', 114, 48);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('KABUPATEN INDRAMAYU', 114, 84);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    return this.trackTex(tex);
  }

  private buildPlanterBox(length = 2.6, depth = 0.88): THREE.Group {
    const g = new THREE.Group();
    g.add(this.createContactShadow(length * 0.56, depth * 0.72, 0.04));

    const boxMat = new THREE.MeshStandardMaterial({ color: '#d8cbb4', roughness: 0.86, metalness: 0.05 });
    const lipMat = new THREE.MeshStandardMaterial({ color: '#b7a58c', roughness: 0.84, metalness: 0.05 });
    const soilMat = new THREE.MeshStandardMaterial({ color: '#4d3a2c', roughness: 0.92, metalness: 0.05 });
    const bushDark = new THREE.MeshStandardMaterial({ color: '#245831', roughness: 0.88, metalness: 0.05 });
    const bushMid = new THREE.MeshStandardMaterial({ color: '#367841', roughness: 0.86, metalness: 0.05 });
    const bushLight = new THREE.MeshStandardMaterial({ color: '#569b54', roughness: 0.84, metalness: 0.05 });

    const pot = new THREE.Mesh(new THREE.BoxGeometry(length, 0.52, depth), boxMat);
    pot.position.y = 0.26;
    pot.castShadow = !this.isSoftwareGl;
    pot.receiveShadow = !this.isSoftwareGl;
    g.add(pot);

    const rim = new THREE.Mesh(new THREE.BoxGeometry(length + 0.12, 0.1, depth + 0.12), lipMat);
    rim.position.y = 0.54;
    rim.castShadow = !this.isSoftwareGl;
    g.add(rim);

    const soil = new THREE.Mesh(new THREE.BoxGeometry(length - 0.14, 0.08, depth - 0.14), soilMat);
    soil.position.y = 0.55;
    g.add(soil);

    // Gradient green shrubs layered along the planter
    const shrubCount = Math.max(3, Math.round(length / 0.72));
    for (let i = 0; i < shrubCount; i++) {
      const sx = -length * 0.36 + (shrubCount === 1 ? 0 : (i / (shrubCount - 1)) * (length * 0.72));
      const mat = i % 3 === 0 ? bushDark : i % 3 === 1 ? bushMid : bushLight;
      const r = 0.34 + (i % 2) * 0.07;
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
      bush.position.set(sx, 0.78, (i % 2 === 0 ? 1 : -1) * 0.06);
      bush.scale.set(1.08, 0.88, 0.94);
      bush.castShadow = !this.isSoftwareGl;
      g.add(bush);
    }

    // Tiny cozy blossoms
    const flowerColors = ['#f59e0b', '#fb7185', '#fef3c7'];
    for (let i = 0; i < shrubCount; i++) {
      const sx = -length * 0.32 + (shrubCount === 1 ? 0 : (i / (shrubCount - 1)) * (length * 0.64));
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 6, 6),
        new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: 0.78, metalness: 0.05 })
      );
      fl.position.set(sx + 0.08, 1.03, (i % 2 === 0 ? 0.16 : -0.14));
      g.add(fl);
    }

    return g;
  }

  private buildTrafficCone(): THREE.Group {
    const g = new THREE.Group();
    g.add(this.createContactShadow(0.46, 0.46, 0.035));

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.09, 0.56),
      new THREE.MeshStandardMaterial({ color: '#1f242c', roughness: 0.88, metalness: 0.05 })
    );
    base.position.y = 0.045;
    base.castShadow = !this.isSoftwareGl;
    g.add(base);

    const coneMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.78, metalness: 0.05 });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.82, 10), coneMat);
    cone.position.y = 0.48;
    cone.castShadow = !this.isSoftwareGl;
    g.add(cone);

    // Crisp white reflective collar stripe
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.155, 0.18, 10),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.62, metalness: 0.05 })
    );
    collar.position.y = 0.5;
    g.add(collar);

    return g;
  }

  private buildEnvironmentProps(): void {
    // Rectangular planters flanking key civic/commercial courtyards (strictly clear of roads & buildings)
    const planterSpots: Array<[number, number, number, number]> = [
      // Gedung KPU entrance & courtyard sides
      [940, 2022, 0, 2.5],
      [1045, 2022, 0, 2.5],
      // Pemda / Pendopo frontage
      [1390, 1068, 0, 2.6],
      [1540, 1068, 0, 2.6],
      // Mall Indramayu & Commercial strip
      [1840, 1084, 0, 2.4],
      [1955, 1084, 0, 2.4],
      // Yogya & Pengadilan
      [540, 1068, 0, 2.2],
      [1895, 1468, 0, 2.2],
    ];
    for (const [px, py, rot, len] of planterSpots) {
      if (isOnRoad(px, py, 6) || isInsideBuilding(px, py, 4)) continue;
      const p = this.buildPlanterBox(len, 0.84);
      p.position.set(wx(px), 0.08, wz(py));
      p.rotation.y = rot;
      this.scene.add(p);
    }

    // Orange traffic cones along parking lot entrances only (NEVER on road asphalt!)
    const coneSpots: Array<[number, number]> = [
      [1092, 1858], [1152, 1858], // KPU parking bay entrance
      [1326, 1118], [1608, 1118], // Pemda parking bay corners
      [914, 1118], [1132, 1118],  // Kejari parking bay corners
      [476, 1118], [724, 1118],   // Yogya parking bay corners
      [478, 2222], [712, 2222],   // Showroom parking entrance
    ];
    for (const [cx, cy] of coneSpots) {
      if (isOnRoad(cx, cy, 4) || isInsideBuilding(cx, cy, 2)) continue;
      const cone = this.buildTrafficCone();
      cone.position.set(wx(cx), 0.08, wz(cy));
      this.scene.add(cone);
    }
  }

  private buildWorld(): void {
    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    // Generate paired PBR map sets (Albedo + Sobel Normal + calibrated Roughness + micro-AO)
    this.grassPbr = derivePbrMapsFromCanvas(createProceduralGrassCanvas(256), maxAniso, {
      normalStrength: 1.9,
      minRoughness: 0.82,
      maxRoughness: 0.96,
      aoStrength: 0.55,
      repeatX: 34,
      repeatY: 34,
    });
    this.pavingPbr = derivePbrMapsFromCanvas(createProceduralPavingCanvas(256), maxAniso, {
      normalStrength: 2.8,
      minRoughness: 0.68,
      maxRoughness: 0.92,
      aoStrength: 0.72,
      repeatX: 4,
      repeatY: 3,
    });
    this.sidewalkPbr = derivePbrMapsFromCanvas(createProceduralSidewalkCanvas(256), maxAniso, {
      normalStrength: 3.1,
      minRoughness: 0.76,
      maxRoughness: 0.96,
      aoStrength: 0.78,
      repeatX: 6,
      repeatY: 2,
    });
    this.stuccoPbr = derivePbrMapsFromCanvas(createProceduralStuccoCanvas('#efe4d2', 256), maxAniso, {
      normalStrength: 2.4,
      minRoughness: 0.78,
      maxRoughness: 0.95,
      aoStrength: 0.65,
      repeatX: 2,
      repeatY: 1,
    });
    this.roofPbr = derivePbrMapsFromCanvas(createProceduralRoofCanvas('#7f241c', 256), maxAniso, {
      normalStrength: 3.4,
      minRoughness: 0.58,
      maxRoughness: 0.86,
      aoStrength: 0.72,
      repeatX: 3,
      repeatY: 2,
    });
    this.pbrSets.push(this.grassPbr, this.pavingPbr, this.sidewalkPbr, this.stuccoPbr, this.roofPbr);

    // Non-blocking in-place upgrade to generated Indramayu photo textures (zero 404s, zero black flash)
    upgradePbrSetFromImage(INDRAMAYU_PBR_URLS.sidewalkAlbedo, this.sidewalkPbr, maxAniso, {
      size: 512,
      normalStrength: 3.3,
      minRoughness: 0.76,
      maxRoughness: 0.96,
      aoStrength: 0.82,
      repeatX: 6,
      repeatY: 2,
    });
    upgradePbrSetFromImage(INDRAMAYU_PBR_URLS.rukoFacadeAlbedo, this.stuccoPbr, maxAniso, {
      size: 512,
      normalStrength: 2.6,
      minRoughness: 0.76,
      maxRoughness: 0.95,
      aoStrength: 0.72,
      repeatX: 2,
      repeatY: 1,
    });

    // Keep legacy references populated for downstream building helpers
    this.grassTex = this.grassPbr.map;
    this.pavingTex = this.pavingPbr.map;
    this.stuccoCreamTex = this.stuccoPbr.map;
    this.roofMaroonTex = this.roofPbr.map;

    // Extended photorealistic tropical terrain beyond playable zone
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(860, 860),
      new THREE.MeshStandardMaterial({
        map: this.grassPbr.map,
        normalMap: this.grassPbr.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: this.grassPbr.roughnessMap,
        aoMap: this.grassPbr.aoMap,
        aoMapIntensity: 0.6,
        roughness: 1.0,
        metalness: 0.02,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = !this.isSoftwareGl;
    this.scene.add(ground);

    // Java Sea horizon band north of Indramayu (glossy reflective coastal water)
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(920, 260),
      new THREE.MeshPhysicalMaterial({
        color: '#177e9f',
        roughness: 0.14,
        metalness: 0.12,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.65,
      })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -0.02, wz(-1400));
    this.scene.add(sea);

    // Parks with textured grass lawn
    const parkGrassTex = this.grassTex.clone();
    parkGrassTex.needsUpdate = true;
    parkGrassTex.repeat.set(4, 4);
    this.trackTex(parkGrassTex);
    for (const p of PARKS) {
      const pm = new THREE.Mesh(
        new THREE.BoxGeometry(p.w * SCALE, 0.08, p.h * SCALE),
        new THREE.MeshStandardMaterial({
          map: parkGrassTex,
          color: p.color || '#7ca368',
          roughness: 0.9,
          metalness: 0.05,
        })
      );
      pm.position.set(wx(p.x + p.w / 2), 0.015, wz(p.y + p.h / 2));
      pm.receiveShadow = !this.isSoftwareGl;
      this.scene.add(pm);

      if (p.label === 'Alun-Alun Indramayu') {
        const acx = wx(p.x + p.w / 2);
        const acz = wz(p.y + p.h / 2);
        const monGroup = new THREE.Group();
        monGroup.position.set(acx, 0.05, acz);

        // Paved octagonal civic plaza apron
        const plaza = new THREE.Mesh(
          new THREE.CylinderGeometry(5.6, 5.9, 0.14, 8),
          new THREE.MeshStandardMaterial({ map: this.pavingTex, color: '#e2ded5', roughness: 0.88, metalness: 0.04 })
        );
        plaza.position.y = 0.07;
        plaza.receiveShadow = !this.isSoftwareGl;
        monGroup.add(plaza);

        // Stepped concrete pedestal base
        const stepMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.82, metalness: 0.05 });
        const darkTrimMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.65, metalness: 0.15 });
        const step1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.42, 4.4), stepMat);
        step1.position.y = 0.34;
        step1.castShadow = !this.isSoftwareGl;
        step1.receiveShadow = !this.isSoftwareGl;
        const step2 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.48, 3.0), darkTrimMat);
        step2.position.y = 0.78;
        step2.castShadow = !this.isSoftwareGl;
        step2.receiveShadow = !this.isSoftwareGl;
        const step3 = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.38, 0.72, 6), stepMat);
        step3.position.y = 1.36;
        step3.castShadow = !this.isSoftwareGl;
        monGroup.add(step1, step2, step3);

        // 3 tapered sharpened Bambu Runcing spear columns with red-white patriotic bands
        const spearMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.48, metalness: 0.22 });
        const bandRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.52, metalness: 0.15 });
        const tipMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.38, metalness: 0.55 });
        const spears: Array<{ ox: number; oz: number; h: number; r: number; rx: number; rz: number }> = [
          { ox: 0, oz: 0, h: 6.2, r: 0.26, rx: 0, rz: 0 },
          { ox: -0.68, oz: 0.32, h: 4.8, r: 0.22, rx: 0.08, rz: 0.14 },
          { ox: 0.68, oz: -0.24, h: 5.2, r: 0.22, rx: -0.07, rz: -0.13 },
        ];
        for (const sp of spears) {
          const sUnit = new THREE.Group();
          sUnit.position.set(sp.ox, 1.55, sp.oz);
          sUnit.rotation.set(sp.rx, 0, sp.rz);
          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(sp.r * 0.78, sp.r, sp.h, 10), spearMat);
          shaft.position.y = sp.h * 0.5;
          shaft.castShadow = !this.isSoftwareGl;
          const band = new THREE.Mesh(new THREE.CylinderGeometry(sp.r * 0.85, sp.r * 0.87, 0.55, 10), bandRedMat);
          band.position.y = sp.h * 0.68;
          const tip = new THREE.Mesh(new THREE.ConeGeometry(sp.r * 0.78, 1.35, 10), tipMat);
          tip.position.y = sp.h + 0.64;
          tip.castShadow = !this.isSoftwareGl;
          sUnit.add(shaft, band, tip);
          monGroup.add(sUnit);
        }

        // 4 corner plaza bollards
        const bollardGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.75, 8);
        for (const [bx, bz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) {
          const bollard = new THREE.Mesh(bollardGeo, darkTrimMat);
          bollard.position.set(bx, 0.5, bz);
          monGroup.add(bollard);
        }

        // Crisp floating landmark label above Bambu Runcing
        const alunLabel = this.createLabelSprite('ALUN-ALUN & BAMBU RUNCING', '#ef4444');
        alunLabel.position.set(0, 9.6, 0);
        alunLabel.scale.set(6.8, 1.4, 1);
        monGroup.add(alunLabel);

        this.scene.add(monGroup);
      } else if (p.hasFountain) {
        const apron = new THREE.Mesh(
          new THREE.CylinderGeometry(5.2, 5.4, 0.14, 24),
          new THREE.MeshStandardMaterial({ map: this.pavingTex, roughness: 0.86, metalness: 0.05 })
        );
        apron.position.set(wx(p.x + p.w / 2), 0.09, wz(p.y + p.h / 2));
        apron.receiveShadow = !this.isSoftwareGl;
        this.scene.add(apron);

        const rim = new THREE.Mesh(
          new THREE.CylinderGeometry(3.2, 3.5, 0.55, 20),
          new THREE.MeshStandardMaterial({ color: '#d8cfc0', roughness: 0.82, metalness: 0.05 })
        );
        rim.position.set(wx(p.x + p.w / 2), 0.28, wz(p.y + p.h / 2));
        rim.castShadow = !this.isSoftwareGl;
        rim.receiveShadow = !this.isSoftwareGl;
        this.scene.add(rim);

        const pool = new THREE.Mesh(
          new THREE.CylinderGeometry(2.6, 2.6, 0.6, 20),
          new THREE.MeshStandardMaterial({ color: '#3896bd', roughness: 0.22, metalness: 0.3 })
        );
        pool.position.set(wx(p.x + p.w / 2), 0.28, wz(p.y + p.h / 2));
        this.scene.add(pool);
      }
    }

    // Sungai Cimanuk river ribbon
    const riverShape = new THREE.Shape();
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const y = (WORLD_HEIGHT / steps) * i;
      const x = RIVER_CENTER_X(y) - RIVER_HALF_WIDTH;
      if (i === 0) riverShape.moveTo(wx(x), -wz(y));
      else riverShape.lineTo(wx(x), -wz(y));
    }
    for (let i = steps; i >= 0; i--) {
      const y = (WORLD_HEIGHT / steps) * i;
      const x = RIVER_CENTER_X(y) + RIVER_HALF_WIDTH;
      riverShape.lineTo(wx(x), -wz(y));
    }
    riverShape.closePath();
    const riverGeo = new THREE.ShapeGeometry(riverShape);
    riverGeo.rotateX(-Math.PI / 2);
    this.waterMesh = new THREE.Mesh(
      riverGeo,
      new THREE.MeshStandardMaterial({ color: '#22b8e8', roughness: 0.2, metalness: 0.1 })
    );
    this.waterMesh.position.y = 0.03;
    this.scene.add(this.waterMesh);

    // === GLITCH-FREE ROAD & INTERSECTION BUILDER ===
    // Separates sidewalks, split curbs, non-overlapping asphalt spans, junction patches,
    // and crisp edge crosswalks so zero coplanar z-fighting or crossed lines ever occur.
    const hRoads = ROADS.filter((r) => r.orientation === 'h');
    const vRoads = ROADS.filter((r) => r.orientation === 'v');

    interface Interval { a: number; b: number; }
    interface JunctionRect { x: number; y: number; w: number; h: number; }

    const subtractIntervals = (start: number, end: number, holes: Interval[]): Interval[] => {
      const sorted = holes
        .map((h) => ({ a: Math.max(start, h.a), b: Math.min(end, h.b) }))
        .filter((h) => h.b > h.a + 0.5)
        .sort((p, q) => p.a - q.a);
      const out: Interval[] = [];
      let cur = start;
      for (const h of sorted) {
        if (h.a > cur + 0.5) out.push({ a: cur, b: h.a });
        cur = Math.max(cur, h.b);
      }
      if (end > cur + 0.5) out.push({ a: cur, b: end });
      return out;
    };

    // Detect all horizontal × vertical intersections accurately
    const junctions: JunctionRect[] = [];
    for (const hr of hRoads) {
      for (const vr of vRoads) {
        const ix0 = Math.max(hr.x, vr.x);
        const iy0 = Math.max(hr.y, vr.y);
        const ix1 = Math.min(hr.x + hr.w, vr.x + vr.w);
        const iy1 = Math.min(hr.y + hr.h, vr.y + vr.h);
        if (ix1 - ix0 > 20 && iy1 - iy0 > 20) {
          junctions.push({ x: ix0, y: iy0, w: ix1 - ix0, h: iy1 - iy0 });
        }
      }
    }

    // Paired PBR Indramayu asphalt maps (photo albedo + faded yellow/white markings + normal + damp puddle roughness + AO)
    const asphaltHCanvas = createProceduralAsphaltCanvas(256);
    paintIndramayuRoadMarkings(asphaltHCanvas.getContext('2d')!, 256, 'h');
    this.roadPbrH = derivePbrMapsFromCanvas(asphaltHCanvas, maxAniso, {
      normalStrength: 3.1,
      minRoughness: 0.56,
      maxRoughness: 0.88,
      aoStrength: 0.72,
      dampPuddleBoost: true,
    });

    const asphaltVCanvas = createProceduralAsphaltCanvas(256);
    paintIndramayuRoadMarkings(asphaltVCanvas.getContext('2d')!, 256, 'v');
    this.roadPbrV = derivePbrMapsFromCanvas(asphaltVCanvas, maxAniso, {
      normalStrength: 3.1,
      minRoughness: 0.56,
      maxRoughness: 0.88,
      aoStrength: 0.72,
      dampPuddleBoost: true,
    });

    const junctionCanvas = createProceduralAsphaltCanvas(256);
    paintIndramayuRoadMarkings(junctionCanvas.getContext('2d')!, 256, 'junction');
    this.junctionPbr = derivePbrMapsFromCanvas(junctionCanvas, maxAniso, {
      normalStrength: 3.0,
      minRoughness: 0.54,
      maxRoughness: 0.86,
      aoStrength: 0.74,
      dampPuddleBoost: true,
    });
    this.pbrSets.push(this.roadPbrH, this.roadPbrV, this.junctionPbr);

    // Upgrade H, V, and junction asphalt sets seamlessly from Indramayu asphalt photo with stronger rough micro-relief
    upgradePbrSetFromImage(
      INDRAMAYU_PBR_URLS.asphaltAlbedo,
      this.roadPbrH,
      maxAniso,
      { size: 512, normalStrength: 4.2, minRoughness: 0.48, maxRoughness: 0.92, aoStrength: 0.82, dampPuddleBoost: true },
      (ctx, s) => paintIndramayuRoadMarkings(ctx, s, 'h')
    );
    upgradePbrSetFromImage(
      INDRAMAYU_PBR_URLS.asphaltAlbedo,
      this.roadPbrV,
      maxAniso,
      { size: 512, normalStrength: 4.2, minRoughness: 0.48, maxRoughness: 0.92, aoStrength: 0.82, dampPuddleBoost: true },
      (ctx, s) => paintIndramayuRoadMarkings(ctx, s, 'v')
    );
    upgradePbrSetFromImage(
      INDRAMAYU_PBR_URLS.asphaltAlbedo,
      this.junctionPbr,
      maxAniso,
      { size: 512, normalStrength: 3.9, minRoughness: 0.46, maxRoughness: 0.90, aoStrength: 0.84, dampPuddleBoost: true },
      (ctx, s) => paintIndramayuRoadMarkings(ctx, s, 'junction')
    );

    const shareTex = (base: THREE.CanvasTexture, repX: number, repY: number): THREE.CanvasTexture => {
      const t = base.clone();
      t.source = base.source;
      t.repeat.set(repX, repY);
      t.needsUpdate = true;
      return this.trackTex(t);
    };

    // Unified flat elevation constants (zero steps, zero overlap, zero z-fighting!)
    const ROAD_TOP_Y = 0.10;
    const SIDEWALK_TOP_Y = 0.22;
    const SIDEWALK_W = 1.62; // ~20.25 world units (fits cleanly inside ROAD_CORRIDOR_MARGIN = 22)
    const CURB_W = 0.20;
    const CURB_TOP_Y = 0.24;
    const MARKING_Y = ROAD_TOP_Y + 0.008;
    const MEDIAN_W = 0.44;
    const MEDIAN_TOP_Y = 0.26;

    const junctionMat = new THREE.MeshStandardMaterial({
      map: this.junctionPbr.map,
      normalMap: this.junctionPbr.normalMap,
      normalScale: new THREE.Vector2(1.38, 1.38),
      roughnessMap: this.junctionPbr.roughnessMap,
      aoMap: this.junctionPbr.aoMap,
      aoMapIntensity: 0.78,
      roughness: 1.0,
      metalness: 0.05,
      envMapIntensity: 1.25,
    });
    const swSolidMat = new THREE.MeshStandardMaterial({
      map: this.sidewalkPbr.map,
      normalMap: this.sidewalkPbr.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: this.sidewalkPbr.roughnessMap,
      aoMap: this.sidewalkPbr.aoMap,
      aoMapIntensity: 0.75,
      roughness: 1.0,
      metalness: 0.02,
      envMapIntensity: 0.65,
    });
    const zebraBarMat = new THREE.MeshStandardMaterial({
      color: '#e5e2d8',
      roughness: 0.76,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const medianTopMat = new THREE.MeshStandardMaterial({
      color: '#6b7280',
      roughness: 0.86,
      metalness: 0.04,
    });
    const medianTrimMat = new THREE.MeshStandardMaterial({
      map: this.createCurbTexture(8, 1),
      roughness: 0.82,
      metalness: 0.04,
    });
    const yellowLineMat = new THREE.MeshStandardMaterial({
      color: '#e2b93b',
      roughness: 0.72,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const lampSpotsAuto: Array<{ x: number; y: number; rotY: number }> = [];

    // Seamless non-overlapping road segments, raised dual sidewalks, curbs, road dividers & median strips
    for (const r of ROADS) {
      const rw = r.w * SCALE;
      const rd = r.h * SCALE;
      const rcx = wx(r.x + r.w / 2);
      const rcz = wz(r.y + r.h / 2);

      // Exact junction cutoff with ZERO gap and ZERO overlap
      if (r.orientation === 'h') {
        const holes = junctions
          .filter((j) => j.y < r.y + r.h && j.y + j.h > r.y && j.x < r.x + r.w && j.x + j.w > r.x)
          .map((j) => ({ a: j.x, b: j.x + j.w }));
        const segs = subtractIntervals(r.x, r.x + r.w, holes);

        for (const seg of segs) {
          const swLen = (seg.b - seg.a) * SCALE;
          const scx = wx((seg.a + seg.b) / 2);

          // Completely flat asphalt slab (top EXACTLY at ROAD_TOP_Y)
          const repX = Math.max(1, Math.round(swLen / 8.5));
          const mat = new THREE.MeshStandardMaterial({
            map: shareTex(this.roadPbrH.map, repX, 1),
            normalMap: shareTex(this.roadPbrH.normalMap, repX, 1),
            normalScale: new THREE.Vector2(1.48, 1.48),
            roughnessMap: shareTex(this.roadPbrH.roughnessMap, repX, 1),
            aoMap: shareTex(this.roadPbrH.aoMap, repX, 1),
            aoMapIntensity: 0.80,
            roughness: 1.0,
            metalness: 0.05,
            envMapIntensity: 1.32,
          });
          const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(swLen, ROAD_TOP_Y, rd), mat);
          roadMesh.position.set(scx, ROAD_TOP_Y / 2, rcz);
          roadMesh.receiveShadow = !this.isSoftwareGl;
          this.scene.add(roadMesh);

          // Raised concrete sidewalks flanking BOTH edges of this road segment (skip across bridges)
          const segMidX = (seg.a + seg.b) / 2;
          const segMidY = r.y + r.h / 2;
          const overlapsBridge = BRIDGES.some(
            (br) => seg.a < br.x + br.w && seg.b > br.x && r.y < br.y + br.h && r.y + r.h > br.y
          );
          if (!overlapsBridge && swLen > 1.2) {
            const curbTexLocal = this.createCurbTexture(Math.max(2, Math.round(swLen / 2.2)), 1);
            const curbMat = new THREE.MeshStandardMaterial({ map: curbTexLocal, roughness: 0.85, metalness: 0.02 });
            for (const side of [-1, 1] as const) {
              const swZ = rcz + side * (rd / 2 + CURB_W + SIDEWALK_W / 2);
              const curbZ = rcz + side * (rd / 2 + CURB_W / 2);
              const swMesh = new THREE.Mesh(new THREE.BoxGeometry(swLen, SIDEWALK_TOP_Y, SIDEWALK_W), swSolidMat);
              swMesh.position.set(scx, SIDEWALK_TOP_Y / 2, swZ);
              swMesh.receiveShadow = !this.isSoftwareGl;
              const curbMesh = new THREE.Mesh(new THREE.BoxGeometry(swLen, CURB_TOP_Y, CURB_W), curbMat);
              curbMesh.position.set(scx, CURB_TOP_Y / 2, curbZ);
              this.scene.add(swMesh, curbMesh);
            }

            // Auto-place streetlamps strictly centered on outer raised sidewalks (zero road/building overlaps!)
            if (seg.b - seg.a > 240) {
              for (let lx = seg.a + 120; lx <= seg.b - 120; lx += 300) {
                const lyNorth = r.y - 11;
                if (!isOnRoad(lx, lyNorth, 4) && !isInsideBuilding(lx, lyNorth, 8) && !isOnBridge(lx, lyNorth, 18)) {
                  lampSpotsAuto.push({ x: lx, y: lyNorth, rotY: 0 });
                }
              }
            }
          }

          // Continuous raised concrete road median divider on main arterial roads (stops cleanly before crosswalks!)
          if (swLen > 5.2 && !overlapsBridge && !isOnBridge(segMidX, segMidY, 16)) {
            const divLen = swLen - 3.6;
            if (r.isArterial) {
              const medBody = new THREE.Mesh(new THREE.BoxGeometry(divLen, MEDIAN_TOP_Y, MEDIAN_W), medianTrimMat);
              medBody.position.set(scx, MEDIAN_TOP_Y / 2, rcz);
              const medCap = new THREE.Mesh(new THREE.BoxGeometry(divLen - 0.12, 0.05, MEDIAN_W * 0.72), medianTopMat);
              medCap.position.set(scx, MEDIAN_TOP_Y + 0.025, rcz);
              this.scene.add(medBody, medCap);
            } else {
              // Continuous solid double-yellow centerline divider on secondary roads
              const l1 = new THREE.Mesh(new THREE.PlaneGeometry(divLen, 0.10), yellowLineMat);
              l1.rotation.x = -Math.PI / 2;
              l1.position.set(scx, MARKING_Y, rcz - 0.12);
              const l2 = l1.clone();
              l2.position.z = rcz + 0.12;
              this.scene.add(l1, l2);
            }
          }
        }
      } else {
        const holes = junctions
          .filter((j) => j.x < r.x + r.w && j.x + j.w > r.x && j.y < r.y + r.h && j.y + j.h > r.y)
          .map((j) => ({ a: j.y, b: j.y + j.h }));
        const segs = subtractIntervals(r.y, r.y + r.h, holes);

        for (const seg of segs) {
          const sdLen = (seg.b - seg.a) * SCALE;
          const scz = wz((seg.a + seg.b) / 2);

          // Completely flat asphalt slab (top EXACTLY at ROAD_TOP_Y)
          const repY = Math.max(1, Math.round(sdLen / 8.5));
          const mat = new THREE.MeshStandardMaterial({
            map: shareTex(this.roadPbrV.map, 1, repY),
            normalMap: shareTex(this.roadPbrV.normalMap, 1, repY),
            normalScale: new THREE.Vector2(1.48, 1.48),
            roughnessMap: shareTex(this.roadPbrV.roughnessMap, 1, repY),
            aoMap: shareTex(this.roadPbrV.aoMap, 1, repY),
            aoMapIntensity: 0.80,
            roughness: 1.0,
            metalness: 0.05,
            envMapIntensity: 1.32,
          });
          const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(rw, ROAD_TOP_Y, sdLen), mat);
          roadMesh.position.set(rcx, ROAD_TOP_Y / 2, scz);
          roadMesh.receiveShadow = !this.isSoftwareGl;
          this.scene.add(roadMesh);

          // Raised concrete sidewalks flanking BOTH edges of this vertical road segment
          if (sdLen > 1.2) {
            const curbTexLocal = this.createCurbTexture(Math.max(2, Math.round(sdLen / 2.2)), 1);
            const curbMat = new THREE.MeshStandardMaterial({ map: curbTexLocal, roughness: 0.85, metalness: 0.02 });
            for (const side of [-1, 1] as const) {
              const swX = rcx + side * (rw / 2 + CURB_W + SIDEWALK_W / 2);
              const curbX = rcx + side * (rw / 2 + CURB_W / 2);
              const swMesh = new THREE.Mesh(new THREE.BoxGeometry(SIDEWALK_W, SIDEWALK_TOP_Y, sdLen), swSolidMat);
              swMesh.position.set(swX, SIDEWALK_TOP_Y / 2, scz);
              swMesh.receiveShadow = !this.isSoftwareGl;
              const curbMesh = new THREE.Mesh(new THREE.BoxGeometry(CURB_W, CURB_TOP_Y, sdLen), curbMat);
              curbMesh.position.set(curbX, CURB_TOP_Y / 2, scz);
              this.scene.add(swMesh, curbMesh);
            }

            if (seg.b - seg.a > 240) {
              for (let ly = seg.a + 120; ly <= seg.b - 120; ly += 320) {
                const lxWest = r.x - 11;
                if (!isOnRoad(lxWest, ly, 4) && !isInsideBuilding(lxWest, ly, 8)) {
                  lampSpotsAuto.push({ x: lxWest, y: ly, rotY: Math.PI / 2 });
                }
              }
            }
          }

          // Continuous raised concrete road median divider on main arterial vertical roads
          if (sdLen > 5.2) {
            const divLen = sdLen - 3.6;
            const segMidY = (seg.a + seg.b) / 2;
            const nearRoundabout = Math.hypot(r.x + r.w / 2 - BUNDERAN_MANGGA.x, segMidY - BUNDERAN_MANGGA.y) < BUNDERAN_MANGGA.outerR + 30;
            if (r.isArterial && !nearRoundabout) {
              const medBody = new THREE.Mesh(new THREE.BoxGeometry(MEDIAN_W, MEDIAN_TOP_Y, divLen), medianTrimMat);
              medBody.position.set(rcx, MEDIAN_TOP_Y / 2, scz);
              const medCap = new THREE.Mesh(new THREE.BoxGeometry(MEDIAN_W * 0.72, 0.05, divLen - 0.12), medianTopMat);
              medCap.position.set(rcx, MEDIAN_TOP_Y + 0.025, scz);
              this.scene.add(medBody, medCap);
            } else if (!nearRoundabout) {
              const l1 = new THREE.Mesh(new THREE.PlaneGeometry(0.10, divLen), yellowLineMat);
              l1.rotation.x = -Math.PI / 2;
              l1.position.set(rcx - 0.12, MARKING_Y, scz);
              const l2 = l1.clone();
              l2.position.x = rcx + 0.12;
              this.scene.add(l1, l2);
            }
          }
        }
      }
    }

    // Wet road puddles & Fresnel SSR-style reflections + real-time Reflector mirror strip on central boulevard
    const puddleSpots = [
      { x: wx(880), z: wz(1204), rx: 9.5, rz: 4.2, rot: 0.08 },
      { x: wx(1360), z: wz(1214), rx: 11.0, rz: 4.6, rot: -0.05 },
      { x: wx(1790), z: wz(1196), rx: 8.5, rz: 3.8, rot: 0.12 },
      { x: wx(2520), z: wz(1204), rx: 10.5, rz: 4.4, rot: -0.06 },
      { x: wx(1180), z: wz(840), rx: 9.0, rz: 4.0, rot: 0.05 },
      { x: wx(1660), z: wz(846), rx: 8.2, rz: 3.6, rot: -0.09 },
      { x: wx(1020), z: wz(1538), rx: 8.8, rz: 3.9, rot: 0.04 },
      { x: wx(1580), z: wz(1768), rx: 9.2, rz: 4.1, rot: -0.07 },
      { x: wx(1320), z: wz(2135), rx: 10.0, rz: 4.5, rot: 0.06 },
    ];
    this.puddleWorldSpots = puddleSpots.map((p) => ({ x: p.x, z: p.z, rx: p.rx, rz: p.rz }));
    this.puddleSystem = createRoadPuddleSystem(
      this.scene,
      this.isSoftwareGl,
      puddleSpots,
      { x: wx(1460), z: wz(1182), w: 20, d: 3.2 }
    );

    // Draw exact flat Junction Squares, seamless Corner Sidewalk Caps & Instanced Zebra Crosswalks
    const cornerCapSize = SIDEWALK_W + CURB_W;
    const zebraMatrices: THREE.Matrix4[] = [];
    const _mDummy = new THREE.Object3D();
    for (const j of junctions) {
      const jw = j.w * SCALE;
      const jd = j.h * SCALE;
      const jcx = wx(j.x + j.w / 2);
      const jcz = wz(j.y + j.h / 2);

      // Exact flush junction asphalt (top EXACTLY at ROAD_TOP_Y — zero step, zero z-fight!)
      const jMesh = new THREE.Mesh(new THREE.BoxGeometry(jw, ROAD_TOP_Y, jd), junctionMat);
      jMesh.position.set(jcx, ROAD_TOP_Y / 2, jcz);
      jMesh.receiveShadow = !this.isSoftwareGl;
      this.scene.add(jMesh);

      // 4 seamless outer corner sidewalk caps connecting H & V sidewalks cleanly
      for (const sx of [-1, 1] as const) {
        for (const sz of [-1, 1] as const) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(cornerCapSize, SIDEWALK_TOP_Y, cornerCapSize), swSolidMat);
          cap.position.set(
            jcx + sx * (jw / 2 + cornerCapSize / 2),
            SIDEWALK_TOP_Y / 2,
            jcz + sz * (jd / 2 + cornerCapSize / 2)
          );
          this.scene.add(cap);
        }
      }

      // Collect instanced zebra crosswalk bar matrices
      const hasLeft = hRoads.some((hr) => hr.y <= j.y + 4 && hr.y + hr.h >= j.y + j.h - 4 && hr.x < j.x - 16);
      const hasRight = hRoads.some((hr) => hr.y <= j.y + 4 && hr.y + hr.h >= j.y + j.h - 4 && hr.x + hr.w > j.x + j.w + 16);
      const hasUp = vRoads.some((vr) => vr.x <= j.x + 4 && vr.x + vr.w >= j.x + j.w - 4 && vr.y < j.y - 16);
      const hasDown = vRoads.some((vr) => vr.x <= j.x + 4 && vr.x + vr.w >= j.x + j.w - 4 && vr.y + vr.h > j.y + j.h + 16);

      const stripeCount = 5;
      if (hasLeft) {
        for (let s = 0; s < stripeCount; s++) {
          const z = jcz - jd * 0.36 + (s / (stripeCount - 1)) * (jd * 0.72);
          _mDummy.position.set(jcx - jw / 2 - 0.85, MARKING_Y, z);
          _mDummy.rotation.set(-Math.PI / 2, 0, 0);
          _mDummy.scale.set(1.15, 0.42, 1);
          _mDummy.updateMatrix();
          zebraMatrices.push(_mDummy.matrix.clone());
        }
      }
      if (hasRight) {
        for (let s = 0; s < stripeCount; s++) {
          const z = jcz - jd * 0.36 + (s / (stripeCount - 1)) * (jd * 0.72);
          _mDummy.position.set(jcx + jw / 2 + 0.85, MARKING_Y, z);
          _mDummy.rotation.set(-Math.PI / 2, 0, 0);
          _mDummy.scale.set(1.15, 0.42, 1);
          _mDummy.updateMatrix();
          zebraMatrices.push(_mDummy.matrix.clone());
        }
      }
      if (hasUp) {
        for (let s = 0; s < stripeCount; s++) {
          const x = jcx - jw * 0.36 + (s / (stripeCount - 1)) * (jw * 0.72);
          _mDummy.position.set(x, MARKING_Y, jcz - jd / 2 - 0.85);
          _mDummy.rotation.set(-Math.PI / 2, 0, 0);
          _mDummy.scale.set(0.42, 1.15, 1);
          _mDummy.updateMatrix();
          zebraMatrices.push(_mDummy.matrix.clone());
        }
      }
      if (hasDown) {
        for (let s = 0; s < stripeCount; s++) {
          const x = jcx - jw * 0.36 + (s / (stripeCount - 1)) * (jw * 0.72);
          _mDummy.position.set(x, MARKING_Y, jcz + jd / 2 + 0.85);
          _mDummy.rotation.set(-Math.PI / 2, 0, 0);
          _mDummy.scale.set(0.42, 1.15, 1);
          _mDummy.updateMatrix();
          zebraMatrices.push(_mDummy.matrix.clone());
        }
      }
    }
    if (zebraMatrices.length > 0) {
      const zGeo = new THREE.PlaneGeometry(1, 1);
      const zInst = new THREE.InstancedMesh(zGeo, zebraBarMat, zebraMatrices.length);
      zebraMatrices.forEach((m, idx) => zInst.setMatrixAt(idx, m));
      zInst.instanceMatrix.needsUpdate = true;
      zInst.computeBoundingSphere();
      this.scene.add(zInst);
    }

    // Dedicated paved Parking Lots with INSTANCED painted white stalls & yellow wheel stops
    const lotAsphaltMat = new THREE.MeshStandardMaterial({
      color: '#323740',
      roughness: 0.82,
      metalness: 0.04,
      envMapIntensity: 0.7,
    });
    const stallLineMat = new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      roughness: 0.7,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const wheelStopMat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      roughness: 0.65,
      metalness: 0.05,
    });
    const lineMatrices: THREE.Matrix4[] = [];
    const stopMatrices: THREE.Matrix4[] = [];
    const pPoleMatrices: THREE.Matrix4[] = [];
    const pSignMatrices: THREE.Matrix4[] = [];
    const _qTemp = new THREE.Quaternion();
    const _yAxis = new THREE.Vector3(0, 1, 0);

    for (const pk of PARKING_LOTS) {
      const bld = BUILDINGS.find((x) => x.id === pk.buildingId);
      const faceRotY = bld ? getBuildingFrontRotation(bld) : 0;
      const fwdX = Math.sin(faceRotY);
      const fwdZ = Math.cos(faceRotY);

      const pw = pk.w * SCALE;
      const pd = pk.h * SCALE;
      const pcx = wx(pk.x + pk.w / 2);
      const pcz = wz(pk.y + pk.h / 2);

      // Parking pad surface
      const pad = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.09, pd), lotAsphaltMat);
      pad.position.set(pcx, 0.045, pcz);
      pad.receiveShadow = !this.isSoftwareGl;
      this.scene.add(pad);

      // Outer white borders collected into single instanced draw call
      const lineY = 0.096;
      const pushLine = (lx: number, lz: number, sx: number, sy: number) => {
        _mDummy.position.set(lx, lineY, lz);
        _mDummy.rotation.set(-Math.PI / 2, 0, 0);
        _mDummy.scale.set(sx, sy, 1);
        _mDummy.updateMatrix();
        lineMatrices.push(_mDummy.matrix.clone());
      };
      pushLine(pcx, pcz - pd / 2 + 0.08, pw, 0.12);
      pushLine(pcx, pcz + pd / 2 - 0.08, pw, 0.12);
      pushLine(pcx - pw / 2 + 0.08, pcz, 0.12, pd);
      pushLine(pcx + pw / 2 - 0.08, pcz, 0.12, pd);

      // Painted stall dividers & properly oriented yellow concrete tire stops (skip stops for narrow parallel strips)
      const isParallelStrip = pk.h < 34;
      if (pk.stallAxis === 'x' && pk.slots.length > 0) {
        const stallW = pw / pk.slots.length;
        for (let i = 1; i < pk.slots.length; i++) {
          pushLine(pcx - pw / 2 + i * stallW, pcz, 0.11, pd - 0.24);
        }
        if (!isParallelStrip) {
          for (const sl of pk.slots) {
            const backX = -Math.cos(sl.angle);
            const backZ = -Math.sin(sl.angle);
            _mDummy.position.set(wx(sl.x) + backX * 1.25, 0.14, wz(sl.y) + backZ * 1.25);
            _qTemp.setFromAxisAngle(_yAxis, -sl.angle + Math.PI / 2);
            _mDummy.quaternion.copy(_qTemp);
            _mDummy.scale.set(1.45, 0.12, 0.16);
            _mDummy.updateMatrix();
            stopMatrices.push(_mDummy.matrix.clone());
          }
        }
      } else if (pk.stallAxis === 'y' && pk.slots.length > 0) {
        const stallD = pd / pk.slots.length;
        for (let i = 1; i < pk.slots.length; i++) {
          pushLine(pcx, pcz - pd / 2 + i * stallD, pw - 0.24, 0.11);
        }
        if (!isParallelStrip) {
          for (const sl of pk.slots) {
            const backX = -Math.cos(sl.angle);
            const backZ = -Math.sin(sl.angle);
            _mDummy.position.set(wx(sl.x) + backX * 1.25, 0.14, wz(sl.y) + backZ * 1.25);
            _qTemp.setFromAxisAngle(_yAxis, -sl.angle + Math.PI / 2);
            _mDummy.quaternion.copy(_qTemp);
            _mDummy.scale.set(1.45, 0.12, 0.16);
            _mDummy.updateMatrix();
            stopMatrices.push(_mDummy.matrix.clone());
          }
        }
      }

      // Small blue "P" parking sign placed neatly at the front outer corner (never blocking entrance walkway!)
      const signX = pcx + pw * 0.5 - 0.48;
      const signZ = pcz + fwdZ * (pd * 0.5 - 0.35) + fwdX * 0;
      _mDummy.position.set(signX, 1.05, signZ);
      _mDummy.rotation.set(0, faceRotY, 0);
      _mDummy.scale.set(1, 1, 1);
      _mDummy.updateMatrix();
      pPoleMatrices.push(_mDummy.matrix.clone());

      _mDummy.position.set(signX, 2.02, signZ);
      _mDummy.rotation.set(0, faceRotY, 0);
      _mDummy.scale.set(1, 1, 1);
      _mDummy.updateMatrix();
      pSignMatrices.push(_mDummy.matrix.clone());
    }
    if (lineMatrices.length > 0) {
      const lInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), stallLineMat, lineMatrices.length);
      lineMatrices.forEach((m, idx) => lInst.setMatrixAt(idx, m));
      lInst.instanceMatrix.needsUpdate = true;
      lInst.computeBoundingSphere();
      this.scene.add(lInst);
    }
    if (stopMatrices.length > 0) {
      const sInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wheelStopMat, stopMatrices.length);
      stopMatrices.forEach((m, idx) => sInst.setMatrixAt(idx, m));
      sInst.instanceMatrix.needsUpdate = true;
      sInst.computeBoundingSphere();
      this.scene.add(sInst);
    }
    if (pPoleMatrices.length > 0) {
      const pPoleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.45, metalness: 0.65 });
      const pPoleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.055, 2.1, 8), pPoleMat, pPoleMatrices.length);
      pPoleMatrices.forEach((m, idx) => pPoleInst.setMatrixAt(idx, m));
      pPoleInst.instanceMatrix.needsUpdate = true;
      pPoleInst.computeBoundingSphere();
      this.scene.add(pPoleInst);

      const pCv = document.createElement('canvas');
      pCv.width = 128;
      pCv.height = 128;
      const pc = pCv.getContext('2d')!;
      pc.fillStyle = '#1d4ed8';
      pc.fillRect(0, 0, 128, 128);
      pc.strokeStyle = '#f8fafc';
      pc.lineWidth = 10;
      pc.strokeRect(8, 8, 112, 112);
      pc.fillStyle = '#ffffff';
      pc.font = 'bold 84px "Plus Jakarta Sans", sans-serif';
      pc.textAlign = 'center';
      pc.textBaseline = 'middle';
      pc.fillText('P', 64, 68);
      const pTex = this.trackTex(new THREE.CanvasTexture(pCv));
      pTex.colorSpace = THREE.SRGBColorSpace;
      const pSignMat = new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.42, metalness: 0.12 });
      const pSignInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.62, 0.07), pSignMat, pSignMatrices.length);
      pSignMatrices.forEach((m, idx) => pSignInst.setMatrixAt(idx, m));
      pSignInst.instanceMatrix.needsUpdate = true;
      pSignInst.computeBoundingSphere();
      this.scene.add(pSignInst);
    }

    // Paved driveway / walkway aprons linking every parking lot & building straight to its nearest road
    const driveways = computeBuildingDriveways();
    if (driveways.length > 0) {
      const apronMat = new THREE.MeshStandardMaterial({
        color: '#475569',
        roughness: 0.9,
        metalness: 0.02,
      });
      const apronInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.06, 1), apronMat, driveways.length);
      apronInst.receiveShadow = !this.isSoftwareGl;
      driveways.forEach((dv, idx) => {
        _mDummy.position.set(wx(dv.x + dv.w / 2), 0.03, wz(dv.y + dv.h / 2));
        _mDummy.rotation.set(0, 0, 0);
        _mDummy.scale.set(dv.w * SCALE, 1, dv.h * SCALE);
        _mDummy.updateMatrix();
        apronInst.setMatrixAt(idx, _mDummy.matrix);
      });
      apronInst.instanceMatrix.needsUpdate = true;
      apronInst.computeBoundingSphere();
      this.scene.add(apronInst);
    }

    // Bridges over Sungai Cimanuk (flush with ROAD_TOP_Y — ZERO vertical cliff!)
    for (const b of BRIDGES) {
      const deckH = 0.45;
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * SCALE, deckH, b.h * SCALE),
        junctionMat
      );
      deck.position.set(wx(b.x + b.w / 2), ROAD_TOP_Y - deckH / 2, wz(b.y + b.h / 2));
      deck.receiveShadow = !this.isSoftwareGl;
      this.scene.add(deck);

      const railMat = new THREE.MeshStandardMaterial({ color: '#dad6ce', metalness: 0.12, roughness: 0.78 });
      const rail1 = new THREE.Mesh(new THREE.BoxGeometry(b.w * SCALE, 1.15, 0.42), railMat);
      rail1.position.set(wx(b.x + b.w / 2), ROAD_TOP_Y + 0.58, wz(b.y + 4));
      rail1.castShadow = !this.isSoftwareGl;
      const rail2 = rail1.clone();
      rail2.position.z = wz(b.y + b.h - 4);
      this.scene.add(rail1, rail2);
    }

    // Auto-placed streetlamps along raised outer sidewalks (stored for loop below)
    this.autoLampSpots = lampSpotsAuto;

    // Bunderan Mangga (iconic roundabout + sculpted 3D golden mango monument)
    this.buildBunderanMangga();

    // Buildings (7 agencies + Mall + Yogya + Surya + Cafe + Showroom + Mosques + City blocks)
    for (const b of BUILDINGS) {
      this.buildBuilding3D(b);
    }

    // Interactive commercial place rings
    for (const ip of INTERACTIVE_PLACES) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 2.05, 24),
        new THREE.MeshBasicMaterial({
          color: ip.color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.82,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(wx(ip.x), 0.16, wz(ip.y));
      this.scene.add(ring);
      this.shopMarkers.push({ shopId: ip.shopId, ring, x: ip.x, y: ip.y });
    }

    // Animated Traffic Lights, Zebra Crossings & Road Signs + GPS Waypoint Beacon/Arrow
    this.buildTrafficAndSigns();
    this.buildWaypointVisuals();
    this.buildEnvironmentProps();

    // Instanced Tropical Mango Trees (cuts hundreds of draw calls down to 6 total!)
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4730', roughness: 0.94, metalness: 0.02 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: '#2e6b2d', roughness: 0.72, metalness: 0.02 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: '#3f8a36', roughness: 0.68, metalness: 0.02 });
    const leafMat3 = new THREE.MeshStandardMaterial({ color: '#58a840', roughness: 0.64, metalness: 0.02 });
    applyFoliageTranslucency(leafMat1, this.sunDirUniform, '#9be05a', 0.42);
    applyFoliageTranslucency(leafMat2, this.sunDirUniform, '#b4ea68', 0.52);
    const mangoMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.42, metalness: 0.04 });

    const validTrees = TREES.filter((t) => isClearOfRoadsAndBuildings(t.x, t.y, ROAD_CORRIDOR_MARGIN, 12));
    if (validTrees.length > 0) {
      const trCount = validTrees.length;
      const tShadowInst = new THREE.InstancedMesh(this.contactShadowGeo, this.contactShadowMat, trCount);
      const tTrunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.36, 2.6, 6), trunkMat, trCount);
      const tLeaf1Inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.12, 0), leafMat1, trCount);
      const tLeaf2Inst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.78, 0), leafMat2, trCount);
      const tLeaf3Inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 0), leafMat3, trCount);
      const mangoMatrices: THREE.Matrix4[] = [];

      validTrees.forEach((t, i) => {
        const tx = wx(t.x);
        const tz = wz(t.y);
        const rad = t.r * SCALE;
        const seed = (i * 1.37 + t.x * 0.013 + t.y * 0.017) % 1;
        const hScale = 0.84 + Math.abs(Math.sin(i * 4.73)) * 0.44;
        const tiltX = Math.sin(i * 2.91) * 0.075;
        const tiltZ = Math.cos(i * 3.47) * 0.075;
        const yaw = ((i * 2.39996) % (Math.PI * 2));
        const crownWobble = 0.88 + Math.abs(Math.cos(i * 5.13)) * 0.28;

        _mDummy.position.set(tx, 0.045, tz);
        _mDummy.rotation.set(-Math.PI / 2, 0, yaw);
        _mDummy.scale.set(rad * (1.08 + seed * 0.2), rad * (1.02 + seed * 0.22), 1);
        _mDummy.updateMatrix();
        tShadowInst.setMatrixAt(i, _mDummy.matrix);

        _mDummy.position.set(tx, 1.3 * hScale, tz);
        _mDummy.rotation.set(tiltX, yaw, tiltZ);
        _mDummy.scale.set(0.92 + seed * 0.2, hScale, 0.92 + seed * 0.2);
        _mDummy.updateMatrix();
        tTrunkInst.setMatrixAt(i, _mDummy.matrix);

        const swayX = tiltZ * 2.6 * hScale;
        const swayZ = -tiltX * 2.6 * hScale;
        _mDummy.position.set(tx + swayX, 3.1 * hScale, tz + swayZ);
        _mDummy.rotation.set(tiltX * 0.6, yaw, tiltZ * 0.6);
        _mDummy.scale.set(rad * crownWobble, rad * (0.9 + seed * 0.25), rad * (1.05 - seed * 0.14));
        _mDummy.updateMatrix();
        tLeaf1Inst.setMatrixAt(i, _mDummy.matrix);

        _mDummy.position.set(tx + swayX + Math.cos(yaw) * 0.55, 4.05 * hScale, tz + swayZ + Math.sin(yaw) * 0.45);
        _mDummy.rotation.set(0, yaw * 1.3, 0);
        _mDummy.scale.set(rad * (0.85 + seed * 0.26), rad * 0.95, rad * (0.9 + (1 - seed) * 0.2));
        _mDummy.updateMatrix();
        tLeaf2Inst.setMatrixAt(i, _mDummy.matrix);

        _mDummy.position.set(tx + swayX - Math.sin(yaw) * 0.42, 4.35 * hScale, tz + swayZ + Math.cos(yaw) * 0.35);
        _mDummy.rotation.set(0, -yaw, 0);
        _mDummy.scale.set(rad * (0.82 + (1 - seed) * 0.3), rad * 0.88, rad * crownWobble);
        _mDummy.updateMatrix();
        tLeaf3Inst.setMatrixAt(i, _mDummy.matrix);

        if (t.hasMangoes) {
          _mDummy.position.set(tx + swayX + rad * 0.62, 2.65 * hScale, tz + swayZ + 0.36);
          _mDummy.rotation.set(0, yaw, 0);
          _mDummy.scale.set(1, 1, 1);
          _mDummy.updateMatrix();
          mangoMatrices.push(_mDummy.matrix.clone());
          _mDummy.position.set(tx + swayX - rad * 0.52, 2.85 * hScale, tz + swayZ - 0.38);
          _mDummy.updateMatrix();
          mangoMatrices.push(_mDummy.matrix.clone());
        }
      });

      for (const inst of [tShadowInst, tTrunkInst, tLeaf1Inst, tLeaf2Inst, tLeaf3Inst]) {
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        this.scene.add(inst);
      }
      if (mangoMatrices.length > 0) {
        const mInst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.24, 0), mangoMat, mangoMatrices.length);
        mangoMatrices.forEach((m, idx) => mInst.setMatrixAt(idx, m));
        mInst.instanceMatrix.needsUpdate = true;
        mInst.computeBoundingSphere();
        this.scene.add(mInst);
      }
    }

    // Instanced Streetlamps (cuts hundreds of pole/arm/hood/bulb/halo draw calls down to 7 total!)
    const poleMat = new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.76, metalness: 0.12 });
    if (this.autoLampSpots.length > 0) {
      const lpCount = this.autoLampSpots.length;
      const lpShad = new THREE.InstancedMesh(this.contactShadowGeo, this.contactShadowMat, lpCount);
      const lpPlinth = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.28, 0.45, 6), poleMat, lpCount);
      const lpPole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.14, 4.35, 6), poleMat, lpCount);
      const lpArm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.12, 1.05), poleMat, lpCount);
      const lpHood = new THREE.InstancedMesh(new THREE.ConeGeometry(0.38, 0.22, 6), poleMat, lpCount);
      const lpBulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), this.streetLampBulbMat, lpCount);
      const lpHalo = new THREE.InstancedMesh(new THREE.CircleGeometry(3.4, 12), this.streetLampHaloMat, lpCount);

      const parentDummy = new THREE.Object3D();
      const childMat = new THREE.Matrix4();
      const setPart = (inst: THREE.InstancedMesh, i: number, lx: number, ly: number, lz: number, rx = 0, sx = 1, sy = 1, sz = 1) => {
        _mDummy.position.set(lx, ly, lz);
        _mDummy.rotation.set(rx, 0, 0);
        _mDummy.scale.set(sx, sy, sz);
        _mDummy.updateMatrix();
        childMat.multiplyMatrices(parentDummy.matrix, _mDummy.matrix);
        inst.setMatrixAt(i, childMat);
      };

      this.autoLampSpots.forEach((lp, i) => {
        const sH = 0.94 + Math.abs(Math.sin(i * 3.17)) * 0.12;
        const yawJit = Math.sin(i * 5.91) * 0.04;
        const tilt = Math.cos(i * 4.13) * 0.018;
        parentDummy.position.set(wx(lp.x), 0.22, wz(lp.y));
        parentDummy.rotation.set(tilt, lp.rotY + yawJit, tilt * 0.5);
        parentDummy.scale.set(1, sH, 1);
        parentDummy.updateMatrix();
        setPart(lpShad, i, 0, 0.045, 0, -Math.PI / 2, 0.65, 0.65, 1);
        setPart(lpPlinth, i, 0, 0.22, 0);
        setPart(lpPole, i, 0, 2.35, 0);
        setPart(lpArm, i, 0, 4.48, 0.46);
        setPart(lpHood, i, 0, 4.42, 0.92);
        setPart(lpBulb, i, 0, 4.24, 0.92);
        setPart(lpHalo, i, 0, 0.14, 0.92, -Math.PI / 2);
      });

      for (const inst of [lpShad, lpPlinth, lpPole, lpArm, lpHood, lpBulb, lpHalo]) {
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        this.scene.add(inst);
      }
    }

    // Rumah Pribadi & Tempat Kost interactive markers
    for (const h of HOUSING_OPTIONS) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 2.0, 24),
        new THREE.MeshBasicMaterial({
          color: h.color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(wx(h.x), 0.15, wz(h.y));
      this.scene.add(ring);

      const tag = this.createLabelSprite(h.kind === 'rumah' ? 'RUMAH PRIBADI' : h.name.toUpperCase(), h.color);
      tag.position.set(wx(h.x), 4.8, wz(h.y));
      tag.scale.set(6.4, 1.35, 1);
      this.scene.add(tag);
    }

    // Expanded Landmarks & Activities
    this.buildKarangsongBeach();
    this.buildRailwayAndTrain();
    this.buildHidingSpots();
    this.buildActivitySpots();
    this.buildNaturalStreetProps(validTrees);
  }

  /**
   * Instanced organic street details: sidewalk crack weeds/grass tufts, fallen dry leaves,
   * municipal trash bins, and concrete utility poles connected by gently sagging overhead wires.
   * Uses THREE.InstancedMesh + 1 merged LineSegments so draw calls stay ultra-low (60 FPS).
   */
  private buildNaturalStreetProps(validTrees: Array<{ x: number; y: number; r: number }>): void {
    const hash = (n: number) => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const _mDummy = new THREE.Object3D();

    const weedMats: THREE.Matrix4[] = [];
    const weedCols: THREE.Color[] = [];
    const leafMats: THREE.Matrix4[] = [];
    const leafCols: THREE.Color[] = [];
    const binMats: THREE.Matrix4[] = [];
    const binCols: THREE.Color[] = [];
    const poleMats: THREE.Matrix4[] = [];
    const armMats: THREE.Matrix4[] = [];
    const wireVerts: number[] = [];

    const weedPalette = ['#4d7c3f', '#5d8a42', '#3f6b36', '#6b8e3e'];
    const leafPalette = ['#9a6b32', '#b07d3a', '#7c5328', '#c48f3d'];
    const binPalette = ['#15803d', '#0369a1', '#475569'];

    // 1) Fallen dry leaves scattered naturally around tree canopies & curbs
    for (let i = 0; i < validTrees.length; i++) {
      const t = validTrees[i];
      const count = 4 + Math.floor(hash(i * 19) * 4);
      for (let j = 0; j < count; j++) {
        const ang = hash(i * 31 + j * 7) * Math.PI * 2;
        const dist = (t.r * 0.45 + hash(i * 13 + j * 11) * t.r * 1.15) * SCALE;
        _mDummy.position.set(wx(t.x) + Math.cos(ang) * dist, 0.04, wz(t.y) + Math.sin(ang) * dist);
        _mDummy.rotation.set(-Math.PI / 2, 0, hash(i * 7 + j * 23) * Math.PI * 2);
        const sc = 0.75 + hash(i * 29 + j) * 0.8;
        _mDummy.scale.set(sc * 1.4, sc, 1);
        _mDummy.updateMatrix();
        leafMats.push(_mDummy.matrix.clone());
        leafCols.push(new THREE.Color(leafPalette[(i + j) % leafPalette.length]));
      }
    }

    // 2) Sidewalk crack weeds, roadside trash bins & utility poles with sagging overhead wires
    const POLE_H = 6.2;
    const poleSpanMin = 420;
    for (let rIdx = 0; rIdx < ROADS.length; rIdx++) {
      const r = ROADS[rIdx];
      const isH = r.orientation === 'h';
      const len = isH ? r.w : r.h;

      // Sidewalk crack grass tufts / weeds + occasional roadside trash bins
      const weedSteps = Math.max(2, Math.floor(len / 190));
      for (let s = 0; s < weedSteps; s++) {
        const t = (s + 0.25 + hash(rIdx * 17 + s * 3) * 0.5) / weedSteps;
        const side = hash(rIdx * 43 + s * 11) > 0.5 ? 1 : -1;
        const wxCoord = isH ? r.x + r.w * t : r.x + (side > 0 ? r.w + 9 + hash(s) * 4 : -9 - hash(s) * 4);
        const wyCoord = isH ? r.y + (side > 0 ? r.h + 9 + hash(s) * 4 : -9 - hash(s) * 4) : r.y + r.h * t;
        if (isOnBridge(wxCoord, wyCoord, 16) || isOnRoad(wxCoord, wyCoord, 2) || isInsideBuilding(wxCoord, wyCoord, 6)) {
          continue;
        }
        const px = wx(wxCoord);
        const pz = wz(wyCoord);

        // Two crossed grass blades per tuft via instanced transform
        const tuftH = 0.22 + hash(rIdx * 7 + s * 19) * 0.24;
        const baseYaw = hash(rIdx * 5 + s * 29) * Math.PI * 2;
        const col = new THREE.Color(weedPalette[(rIdx + s) % weedPalette.length]);
        for (let b = 0; b < 2; b++) {
          _mDummy.position.set(px, 0.22 + tuftH * 0.36, pz);
          _mDummy.rotation.set(hash(s + b) * 0.16 - 0.08, baseYaw + b * (Math.PI / 2), hash(rIdx + b) * 0.18 - 0.09);
          _mDummy.scale.set(0.32 + hash(s * 13) * 0.2, tuftH, 1);
          _mDummy.updateMatrix();
          weedMats.push(_mDummy.matrix.clone());
          weedCols.push(col);
        }

        // Occasional municipal trash bin along sidewalks
        if (s % 4 === 2 && hash(rIdx * 37 + s) > 0.42) {
          const bx = isH ? wxCoord : r.x + (side > 0 ? r.w + 15 : -15);
          const by = isH ? r.y + (side > 0 ? r.h + 15 : -15) : wyCoord;
          if (!isOnRoad(bx, by, 4) && !isInsideBuilding(bx, by, 8)) {
            _mDummy.position.set(wx(bx), 0.22 + 0.42, wz(by));
            _mDummy.rotation.set(0, hash(rIdx + s) * Math.PI * 2, 0);
            _mDummy.scale.set(1, 0.92 + hash(s * 3) * 0.18, 1);
            _mDummy.updateMatrix();
            binMats.push(_mDummy.matrix.clone());
            binCols.push(new THREE.Color(binPalette[(rIdx + s) % binPalette.length]));
          }
        }
      }

      // Utility poles & gentle sagging overhead wires along major straight road segments
      if (len >= poleSpanMin) {
        const poleCount = Math.min(7, Math.max(2, Math.floor(len / 460)));
        const side = rIdx % 2 === 0 ? 1 : -1;
        const pts: Array<{ x: number; z: number }> = [];
        for (let p = 0; p < poleCount; p++) {
          const t = (p + 0.3) / (poleCount - 0.4);
          const cx = isH ? r.x + r.w * Math.min(0.95, t) : r.x + (side > 0 ? r.w + 14 : -14);
          const cy = isH ? r.y + (side > 0 ? r.h + 14 : -14) : r.y + r.h * Math.min(0.95, t);
          const inParking = PARKING_LOTS.some(
            (pk) => cx >= pk.x - 10 && cx <= pk.x + pk.w + 10 && cy >= pk.y - 10 && cy <= pk.y + pk.h + 10
          );
          if (isOnBridge(cx, cy, 24) || isOnRoad(cx, cy, 3) || isInsideBuilding(cx, cy, 24) || inParking) {
            continue;
          }
          const px = wx(cx);
          const pz = wz(cy);
          const tilt = (hash(rIdx * 19 + p * 7) - 0.5) * 0.035;
          _mDummy.position.set(px, 0.22 + POLE_H / 2, pz);
          _mDummy.rotation.set(tilt, isH ? 0 : Math.PI / 2, tilt * 0.6);
          _mDummy.scale.set(1, 1, 1);
          _mDummy.updateMatrix();
          poleMats.push(_mDummy.matrix.clone());

          _mDummy.position.set(px, 0.22 + POLE_H - 0.45, pz);
          _mDummy.rotation.set(0, isH ? 0 : Math.PI / 2, 0);
          _mDummy.scale.set(1, 1, 1);
          _mDummy.updateMatrix();
          armMats.push(_mDummy.matrix.clone());

          pts.push({ x: px, z: pz });
        }

        // Connect adjacent poles with 2 gently sagging catenary wire lines (1 merged LineSegments draw call)
        const wireSegs = 6;
        const wireY = 0.22 + POLE_H - 0.4;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const span = Math.hypot(b.x - a.x, b.z - a.z);
          if (span < 6 || span > 56) continue;
          const sag = Math.min(1.45, span * 0.028);
          for (const wOff of [-0.55, 0.55]) {
            const ox = isH ? 0 : wOff;
            const oz = isH ? wOff : 0;
            for (let k = 0; k < wireSegs; k++) {
              const t0 = k / wireSegs;
              const t1 = (k + 1) / wireSegs;
              const s0 = 4 * t0 * (1 - t0) * sag;
              const s1 = 4 * t1 * (1 - t1) * sag;
              wireVerts.push(
                THREE.MathUtils.lerp(a.x, b.x, t0) + ox, wireY - s0, THREE.MathUtils.lerp(a.z, b.z, t0) + oz,
                THREE.MathUtils.lerp(a.x, b.x, t1) + ox, wireY - s1, THREE.MathUtils.lerp(a.z, b.z, t1) + oz
              );
            }
          }
        }
      }
    }

    if (leafMats.length > 0) {
      const leafGeo = new THREE.PlaneGeometry(0.24, 0.14);
      const leafMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
      const im = new THREE.InstancedMesh(leafGeo, leafMat, leafMats.length);
      leafMats.forEach((m, i) => {
        im.setMatrixAt(i, m);
        im.setColorAt(i, leafCols[i]);
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      this.scene.add(im);
    }

    if (weedMats.length > 0) {
      const weedGeo = new THREE.ConeGeometry(0.32, 0.85, 3);
      const weedMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.9,
        metalness: 0.0,
        side: THREE.DoubleSide,
      });
      const im = new THREE.InstancedMesh(weedGeo, weedMat, weedMats.length);
      weedMats.forEach((m, i) => {
        im.setMatrixAt(i, m);
        im.setColorAt(i, weedCols[i]);
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      this.scene.add(im);
    }

    if (binMats.length > 0) {
      const binGeo = new THREE.CylinderGeometry(0.28, 0.23, 0.84, 8);
      const binMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.68, metalness: 0.1 });
      const im = new THREE.InstancedMesh(binGeo, binMat, binMats.length);
      binMats.forEach((m, i) => {
        im.setMatrixAt(i, m);
        im.setColorAt(i, binCols[i]);
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      this.scene.add(im);
    }

    if (poleMats.length > 0) {
      const concMat = new THREE.MeshStandardMaterial({ color: '#7b8088', roughness: 0.92, metalness: 0.05 });
      const poleInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.11, 0.16, POLE_H, 6),
        concMat,
        poleMats.length
      );
      const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 1.55), concMat, armMats.length);
      poleMats.forEach((m, i) => poleInst.setMatrixAt(i, m));
      armMats.forEach((m, i) => armInst.setMatrixAt(i, m));
      poleInst.instanceMatrix.needsUpdate = true;
      armInst.instanceMatrix.needsUpdate = true;
      poleInst.computeBoundingSphere();
      armInst.computeBoundingSphere();
      this.scene.add(poleInst, armInst);
    }

    if (wireVerts.length > 0) {
      const wireGeo = new THREE.BufferGeometry();
      wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireVerts, 3));
      const wireMat = new THREE.LineBasicMaterial({
        color: '#1e242b',
        transparent: true,
        opacity: 0.72,
      });
      const wires = new THREE.LineSegments(wireGeo, wireMat);
      wires.frustumCulled = false;
      this.scene.add(wires);
    }
  }

  private buildKarangsongBeach(): void {
    // Golden sandy shoreline strip
    const sandW = BEACH_ZONE.w * SCALE;
    const sandH = (WORLD_HEIGHT + 240) * SCALE;
    const sand = new THREE.Mesh(
      new THREE.BoxGeometry(sandW, 0.14, sandH),
      new THREE.MeshStandardMaterial({ color: '#e6c98e', roughness: 0.94, metalness: 0.02 })
    );
    sand.position.set(wx(BEACH_ZONE.x + BEACH_ZONE.w / 2), -0.01, wz(WORLD_HEIGHT / 2));
    sand.receiveShadow = !this.isSoftwareGl;
    this.scene.add(sand);

    // Eastern Java Sea water plane
    const eastSeaW = 240;
    const eastSea = new THREE.Mesh(
      new THREE.PlaneGeometry(eastSeaW, sandH + 140),
      new THREE.MeshStandardMaterial({ color: '#1b7a9e', roughness: 0.24, metalness: 0.25 })
    );
    eastSea.rotation.x = -Math.PI / 2;
    eastSea.position.set(wx(SEA_SHORE_X) + eastSeaW / 2, 0.02, wz(WORLD_HEIGHT / 2));
    this.scene.add(eastSea);

    // White seafoam band along shoreline
    const foam = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, sandH),
      new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.65, depthWrite: false })
    );
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(wx(SEA_SHORE_X), 0.04, wz(WORLD_HEIGHT / 2));
    this.scene.add(foam);

    // Wooden Fishing Pier (Dermaga Pancing Karangsong)
    const pw = PIER_RECT.w * SCALE;
    const pd = PIER_RECT.h * SCALE;
    const woodMat = new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.88, metalness: 0.04 });
    const postMat = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.92, metalness: 0.04 });

    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.48, pd), woodMat);
    pierDeck.position.set(wx(PIER_RECT.x + PIER_RECT.w / 2), 0.34, wz(PIER_RECT.y + PIER_RECT.h / 2));
    pierDeck.receiveShadow = !this.isSoftwareGl;
    pierDeck.castShadow = !this.isSoftwareGl;
    this.scene.add(pierDeck);

    // Wooden pier pilings & rope railings
    for (let i = 0; i <= 5; i++) {
      const px = wx(PIER_RECT.x + (PIER_RECT.w / 5) * i);
      [-pd / 2 + 0.35, pd / 2 - 0.35].forEach((oz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.2, 8), postMat);
        post.position.set(px, 0.4, wz(PIER_RECT.y + PIER_RECT.h / 2) + oz);
        post.castShadow = !this.isSoftwareGl;
        this.scene.add(post);
      });
    }

    // Coastal palms with curved ringed trunks, coconut clusters & alpha-cutout feathered pinnate fronds
    if (!this.palmFrondTexs) {
      this.palmFrondTexs = createPalmFrondTextures();
    }
    const palmTrunkMat = new THREE.MeshStandardMaterial({
      color: '#7c6248',
      bumpMap: this.palmFrondTexs.barkBumpMap,
      bumpScale: 0.14,
      roughness: 0.92,
      metalness: 0.02,
    });
    const palmLeafMat = new THREE.MeshStandardMaterial({
      map: this.palmFrondTexs.map,
      alphaMap: this.palmFrondTexs.alphaMap,
      alphaTest: 0.44,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.02,
    });
    applyFoliageTranslucency(palmLeafMat, this.sunDirUniform, '#a4e355', 0.68);
    const coconutMat = new THREE.MeshStandardMaterial({ color: '#5c4020', roughness: 0.85 });

    // Pre-build a single curved arched palm-frond geometry shared by all coastal palms
    const frondGeo = new THREE.PlaneGeometry(1.65, 3.65, 3, 9);
    frondGeo.translate(0, 1.82, 0); // pivot at trunk crown
    const fPos = frondGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < fPos.count; i++) {
      const fx = fPos.getX(i);
      const fy = fPos.getY(i);
      const t = fy / 3.65;
      // Graceful outward arch + natural V-fold along midrib
      const outZ = t * 2.55;
      const archY = Math.sin(t * Math.PI * 0.82) * 1.42 - t * t * 0.95 - Math.abs(fx) * 0.16;
      fPos.setXYZ(i, fx, archY, outZ);
    }
    frondGeo.computeVertexNormals();

    const palmCoords: Array<[number, number]> = [
      [3520, 820], [3640, 870], [3690, 1020], [3695, 1340], [3580, 1480], [3670, 1620], [3550, 1740],
    ];
    palmCoords.forEach(([tx, ty], pIdx) => {
      const palm = new THREE.Group();
      palm.add(this.createContactShadow(1.85, 1.75, 0.08));

      // Gently curved segmented coconut-palm trunk
      const leanDir = (pIdx % 2 === 0 ? 1 : -1) * (0.28 + (pIdx % 3) * 0.18);
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(leanDir * 0.55, 2.2, 0.18),
        new THREE.Vector3(leanDir * 1.15, 4.3, 0.35),
        new THREE.Vector3(leanDir * 1.45, 5.75, 0.42),
      ]);
      const trunk = new THREE.Mesh(
        new THREE.TubeGeometry(trunkCurve, 10, 0.24, 8, false),
        palmTrunkMat
      );
      trunk.castShadow = !this.isSoftwareGl;
      trunk.receiveShadow = !this.isSoftwareGl;
      palm.add(trunk);

      const crown = new THREE.Group();
      crown.position.set(leanDir * 1.45, 5.72, 0.42);
      // Coconut cluster under the fronds
      for (let c = 0; c < 4; c++) {
        const ca = (c / 4) * Math.PI * 2;
        const nut = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), coconutMat);
        nut.position.set(Math.cos(ca) * 0.24, -0.18, Math.sin(ca) * 0.24);
        crown.add(nut);
      }

      // 9 layered feathered alpha-cutout palm fronds (upper sunlit crown + drooping lower skirt)
      const frondCount = 9;
      for (let i = 0; i < frondCount; i++) {
        const frond = new THREE.Mesh(frondGeo, palmLeafMat);
        const a = (Math.PI * 2 * i) / frondCount + pIdx * 0.4;
        frond.rotation.y = a;
        frond.rotation.x = i < 4 ? -0.32 : 0.24;
        const s = 0.88 + (i % 3) * 0.1;
        frond.scale.set(s, s, s);
        frond.castShadow = !this.isSoftwareGl;
        crown.add(frond);
      }
      palm.add(crown);
      palm.position.set(wx(tx), 0, wz(ty));
      this.scene.add(palm);
    });

    // Beach umbrellas
    const umbColors = ['#ef4444', '#0284c7', '#eab308', '#14b8a6'];
    const umbCoords: Array<[number, number]> = [
      [3660, 1080], [3660, 1280], [3660, 1420], [3580, 1590],
    ];
    umbCoords.forEach(([ux, uy], i) => {
      const ug = new THREE.Group();
      ug.add(this.createContactShadow(1.5, 1.5, 0.08));
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 2.3, 6),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.5 })
      );
      pole.position.y = 1.15;
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(1.75, 0.72, 8),
        new THREE.MeshStandardMaterial({ color: umbColors[i % umbColors.length], roughness: 0.75 })
      );
      cap.position.y = 2.4;
      cap.castShadow = !this.isSoftwareGl;
      ug.add(pole, cap);
      ug.position.set(wx(ux), 0, wz(uy));
      this.scene.add(ug);
    });

    // Moored traditional fishing boats (Perahu Nelayan Karangsong)
    const boatColors = ['#f8fafc', '#38bdf8', '#f59e0b'];
    const boatCoords: Array<[number, number, number]> = [
      [3885, 980, 0.15],
      [3965, 1345, -0.25],
      [4025, 1050, 0.05],
    ];
    boatCoords.forEach(([bx, by, rot], i) => {
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 0.9, 1.8),
        new THREE.MeshStandardMaterial({ color: boatColors[i % boatColors.length], roughness: 0.65 })
      );
      hull.position.y = 0.42;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(5.7, 0.25, 1.86),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.7 })
      );
      stripe.position.y = 0.62;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 1.1, 1.3),
        new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.6 })
      );
      cabin.position.set(-0.8, 1.25, 0);
      boat.add(hull, stripe, cabin);
      boat.position.set(wx(bx), 0.04, wz(by));
      boat.rotation.y = rot;
      this.scene.add(boat);
    });
  }

  private buildRailwayAndTrain(): void {
    const railZ = wz(RAILWAY_Y);
    const gravelW = 240;
    const ballast = new THREE.Mesh(
      new THREE.BoxGeometry(gravelW, 0.16, 4.2),
      new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.95, metalness: 0.04 })
    );
    ballast.position.set(wx(1600), 0.05, railZ);
    ballast.receiveShadow = !this.isSoftwareGl;
    this.scene.add(ballast);

    // Steel dual rails
    const railMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.42, metalness: 0.75 });
    [-0.78, 0.78].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(gravelW, 0.18, 0.18), railMat);
      rail.position.set(wx(1600), 0.2, railZ + rz);
      this.scene.add(rail);
    });

    // Wooden sleepers
    const sleeperMat = new THREE.MeshStandardMaterial({ color: '#4a3525', roughness: 0.92 });
    for (let sx = 400; sx <= 2800; sx += 38) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 2.5), sleeperMat);
      tie.position.set(wx(sx), 0.14, railZ);
      this.scene.add(tie);
    }

    // Parked Kereta Api Pantura (Locomotive + 3 passenger carriages)
    const train = new THREE.Group();
    const locoBody = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 3.0, 2.7),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.48, metalness: 0.15 })
    );
    locoBody.position.set(16, 1.85, 0);
    locoBody.castShadow = !this.isSoftwareGl;
    const locoStripe = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 0.85, 2.78),
      new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.55 })
    );
    locoStripe.position.set(16, 1.15, 0);
    const locoNose = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.9, 2.5),
      new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5 })
    );
    locoNose.position.set(22.2, 1.4, 0);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    lamp.position.set(23.0, 2.0, 0);
    train.add(locoBody, locoStripe, locoNose, lamp);

    // 3 passenger cars
    for (let i = 0; i < 3; i++) {
      const cx = 3.2 - i * 12.6;
      const car = new THREE.Mesh(
        new THREE.BoxGeometry(11.8, 2.85, 2.65),
        new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.52, metalness: 0.12 })
      );
      car.position.set(cx, 1.8, 0);
      car.castShadow = !this.isSoftwareGl;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(11.9, 0.65, 2.72),
        new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.55 })
      );
      stripe.position.set(cx, 1.05, 0);
      const winBand = new THREE.Mesh(
        new THREE.BoxGeometry(10.8, 0.72, 2.74),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.25, metalness: 0.6 })
      );
      winBand.position.set(cx, 2.15, 0);
      train.add(car, stripe, winBand);
    }
    train.position.set(wx(1600), 0.1, railZ);
    this.scene.add(train);
  }

  private buildHidingSpots(): void {
    const woodMat = new THREE.MeshStandardMaterial({ color: '#6d4c32', roughness: 0.88, metalness: 0.04 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.84, metalness: 0.06 });
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    for (const hs of HIDING_SPOTS) {
      const g = new THREE.Group();
      g.add(this.createContactShadow(2.2, 2.2, 0.05));

      // Cozy wooden Pos Ronda shelter posts + sloped roof
      const postGeo = new THREE.BoxGeometry(0.22, 2.3, 0.22);
      [[-1.0, -1.0], [1.0, -1.0], [-1.0, 1.0], [1.0, 1.0]].forEach(([px, pz]) => {
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(px, 1.15, pz);
        post.castShadow = !this.isSoftwareGl;
        g.add(post);
      });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.28, 2.3), woodMat);
      deck.position.y = 0.28;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 1.05, 4), roofMat);
      roof.position.y = 2.75;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = !this.isSoftwareGl;
      g.add(deck, roof);

      const ring = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.4, 24), ringMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.14;
      g.add(ring);
      this.hideRings.push({ spot: hs, ring });

      const tag = this.createLabelSprite('SEMBUNYI · POS RONDA', '#a855f7');
      tag.position.set(0, 4.1, 0);
      tag.scale.set(6.2, 1.25, 1);
      g.add(tag);

      g.position.set(wx(hs.x), 0, wz(hs.y));
      this.scene.add(g);
    }
  }

  private buildActivitySpots(): void {
    for (const act of ACTIVITY_SPOTS) {
      const col = act.kind === 'fishing' ? '#06b6d4' : '#22c55e';
      const g = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.6, 2.15, 24),
        new THREE.MeshBasicMaterial({
          color: col,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = act.kind === 'fishing' && act.x > SEA_SHORE_X - 50 ? 0.62 : 0.17;
      g.add(ring);
      this.activityRings.push({ spot: act, ring });

      if (act.kind === 'fishing') {
        // Simple wooden bucket + fishing pole prop
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.07, 3.2, 6),
          new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.6 })
        );
        pole.position.set(0.8, 1.5, 0);
        pole.rotation.z = -0.58;
        const bucket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.28, 0.52, 10),
          new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.7 })
        );
        bucket.position.set(-0.5, 0.48, 0.3);
        g.add(pole, bucket);
      } else {
        // Sport cones + mini banner
        const coneMat = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.75 });
        [[-0.8, -0.6], [0.8, -0.6], [0, 0.8]].forEach(([cx, cz]) => {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 8), coneMat);
          cone.position.set(cx, 0.34, cz);
          g.add(cone);
        });
      }

      const tag = this.createLabelSprite(
        act.kind === 'fishing' ? '🎣 MEMANCING' : '⚽ BEROLAHRAGA',
        col
      );
      tag.position.set(0, 3.4, 0);
      tag.scale.set(5.4, 1.2, 1);
      g.add(tag);

      g.position.set(wx(act.x), 0, wz(act.y));
      this.scene.add(g);
    }
  }

  private createRoadTexture(orient: 'h' | 'v'): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    // Clean bright cartoon blue-slate asphalt base (#4c5c6b)
    ctx.fillStyle = '#4c5c6b';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle soft cartoon pebble speckles
    for (let i = 0; i < 420; i++) {
      const rx = (i * 53 + 17) % 256;
      const ry = (i * 97 + 31) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
      ctx.fillRect(rx, ry, 2, 2);
    }

    // Crisp solid outer white lane edge lines
    ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
    if (orient === 'h') {
      ctx.fillRect(0, 12, 256, 5);
      ctx.fillRect(0, 239, 256, 5);
    } else {
      ctx.fillRect(12, 0, 5, 256);
      ctx.fillRect(239, 0, 5, 256);
    }

    // Crisp white dashed centerline
    ctx.fillStyle = '#f8fafc';
    if (orient === 'h') {
      ctx.fillRect(18, 122, 84, 12);
      ctx.fillRect(146, 122, 84, 12);
    } else {
      ctx.fillRect(122, 18, 12, 84);
      ctx.fillRect(122, 146, 12, 84);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    return this.trackTex(tex);
  }

  private buildBunderanMangga(): void {
    const cx = wx(BUNDERAN_MANGGA.x);
    const cz = wz(BUNDERAN_MANGGA.y);
    const innerR = BUNDERAN_MANGGA.innerR * SCALE;
    const outerR = BUNDERAN_MANGGA.outerR * SCALE;
    const midR = (innerR + outerR) * 0.5;

    // 1) Crisp circular asphalt ring texture with dashed mid-lane divider & shoulder lines
    const size = 512;
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext('2d')!;
    const half = size * 0.5;
    const pxPerUnit = half / BUNDERAN_MANGGA.outerR;

    ctx.fillStyle = '#3f4b59';
    ctx.fillRect(0, 0, size, size);

    // Subtle aggregate asphalt speckle
    for (let i = 0; i < 2400; i++) {
      const rx = (i * 197.3) % size;
      const ry = (i * 313.7) % size;
      const v = i % 2 === 0 ? 78 : 54;
      ctx.fillStyle = `rgba(${v},${v + 6},${v + 12},0.35)`;
      ctx.fillRect(rx, ry, 2, 2);
    }

    // Subtle inner & outer shoulder rings
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(half, half, (BUNDERAN_MANGGA.innerR + 3.5) * pxPerUnit, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(half, half, (BUNDERAN_MANGGA.outerR - 3.5) * pxPerUnit, 0, Math.PI * 2);
    ctx.stroke();

    // Dashed curved white lane divider separating inner & outer counterclockwise lanes
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 16]);
    ctx.beginPath();
    ctx.arc(half, half, ((BUNDERAN_MANGGA.innerR + BUNDERAN_MANGGA.outerR) * 0.5) * pxPerUnit, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const ringTex = this.trackTex(new THREE.CanvasTexture(cv));
    ringTex.colorSpace = THREE.SRGBColorSpace;
    ringTex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    const asphaltRing = new THREE.Mesh(
      new THREE.RingGeometry(innerR, outerR, 64),
      new THREE.MeshStandardMaterial({
        map: ringTex,
        roughness: 0.88,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );
    asphaltRing.rotation.x = -Math.PI / 2;
    asphaltRing.position.set(cx, 0.106, cz);
    asphaltRing.receiveShadow = !this.isSoftwareGl;
    this.scene.add(asphaltRing);

    // 2) Raised outer concrete sidewalk curb arcs (all 4 diagonal quadrants, leaving E/S/W/N arms wide open)
    const curbMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.84, metalness: 0.04 });
    const curbArcRanges: Array<[number, number]> = [
      [0.48, 1.09],   // South-East arc
      [2.05, 2.66],   // South-West arc
      [-2.66, -2.05], // North-West arc
      [-1.09, -0.48], // North-East arc
    ];
    const segLen = 0.72;
    const curbSegGeo = new THREE.BoxGeometry(0.42, 0.24, segLen);
    for (const [startA, endA] of curbArcRanges) {
      const steps = Math.max(4, Math.ceil(((endA - startA) * outerR) / (segLen * 0.92)));
      for (let i = 0; i <= steps; i++) {
        const th = startA + ((endA - startA) * i) / steps;
        const curb = new THREE.Mesh(curbSegGeo, curbMat);
        curb.position.set(cx + Math.cos(th) * (outerR + 0.2), 0.12, cz + Math.sin(th) * (outerR + 0.2));
        curb.rotation.y = -th;
        curb.receiveShadow = !this.isSoftwareGl;
        this.scene.add(curb);
      }
    }

    // 3) Symmetric zebra crosswalks at all 4 connecting exits (E, S, W, N) centered on BUNDERAN_MANGGA (822, 1850)
    const zebraGeo = new THREE.BoxGeometry(0.55, 0.025, 1.6);
    const zebraMat = new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      roughness: 0.72,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const addZebraRow = (wxPos: number, wyPos: number, horizontal: boolean, count = 6) => {
      const spacing = 1.05;
      const offset0 = -((count - 1) * spacing) / 2;
      for (let i = 0; i < count; i++) {
        const bar = new THREE.Mesh(zebraGeo, zebraMat);
        if (horizontal) {
          bar.position.set(wx(wxPos) + offset0 + i * spacing, 0.118, wz(wyPos));
        } else {
          bar.position.set(wx(wxPos), 0.118, wz(wyPos) + offset0 + i * spacing);
          bar.rotation.y = Math.PI / 2;
        }
        this.scene.add(bar);
      }
    };
    addZebraRow(BUNDERAN_MANGGA.x, BUNDERAN_MANGGA.y + BUNDERAN_MANGGA.outerR + 10, true, 6); // South Jl. RA Kartini (1980)
    addZebraRow(BUNDERAN_MANGGA.x, BUNDERAN_MANGGA.y - BUNDERAN_MANGGA.outerR - 10, true, 6); // North Jl. RA Kartini (1720)
    addZebraRow(BUNDERAN_MANGGA.x + BUNDERAN_MANGGA.outerR + 10, BUNDERAN_MANGGA.y, false, 6); // East Jl. Soekarno-Hatta (952)
    addZebraRow(BUNDERAN_MANGGA.x - BUNDERAN_MANGGA.outerR - 10, BUNDERAN_MANGGA.y, false, 6); // West Jl. Soekarno-Hatta (692)

    // 4) Inner black-and-white striped island curb ring (matching real Tugu Mangga)
    const curbRingTex = this.createCurbTexture(28, 1);
    const curbRing = new THREE.Mesh(
      new THREE.CylinderGeometry(innerR + 0.36, innerR + 0.42, 0.44, 48),
      new THREE.MeshStandardMaterial({ map: curbRingTex, roughness: 0.85, metalness: 0.05 })
    );
    curbRing.position.set(cx, 0.22, cz);
    curbRing.receiveShadow = !this.isSoftwareGl;
    this.scene.add(curbRing);

    // 5) Central landscaped island: low trimmed green hedge ring + subtle flower accents + shallow circular water pool
    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(innerR, innerR + 0.06, 0.48, 44),
      new THREE.MeshStandardMaterial({ map: this.grassTex, color: '#5c8f4a', roughness: 0.9, metalness: 0.03 })
    );
    island.position.set(cx, 0.24, cz);
    island.receiveShadow = !this.isSoftwareGl;
    this.scene.add(island);

    // Low perimeter hedge ring with warm orange/red accent shrubs
    const hedgeRing = new THREE.Mesh(
      new THREE.TorusGeometry(innerR * 0.86, 0.26, 8, 40),
      new THREE.MeshStandardMaterial({ color: '#3f7a38', roughness: 0.9, metalness: 0.02 })
    );
    hedgeRing.rotation.x = Math.PI / 2;
    hedgeRing.position.set(cx, 0.62, cz);
    hedgeRing.scale.set(1, 1, 0.85);
    hedgeRing.castShadow = !this.isSoftwareGl;
    this.scene.add(hedgeRing);

    const flowerGeo = new THREE.DodecahedronGeometry(0.22, 0);
    const flowerMats = [
      new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: '#65a30d', roughness: 0.85 }),
    ];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const fr = innerR * 0.84;
      const fl = new THREE.Mesh(flowerGeo, flowerMats[i % flowerMats.length]);
      fl.position.set(cx + Math.cos(a) * fr, 0.72, cz + Math.sin(a) * fr);
      fl.scale.set(1.3, 0.65, 1.3);
      this.scene.add(fl);
    }

    // Crisp white inner fountain rim + shallow turquoise water basin
    const basinRim = new THREE.Mesh(
      new THREE.TorusGeometry(innerR * 0.7, 0.18, 8, 36),
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.68, metalness: 0.08 })
    );
    basinRim.rotation.x = Math.PI / 2;
    basinRim.position.set(cx, 0.56, cz);
    this.scene.add(basinRim);

    const waterPool = new THREE.Mesh(
      new THREE.CircleGeometry(innerR * 0.69, 36),
      new THREE.MeshStandardMaterial({ color: '#3896bd', roughness: 0.18, metalness: 0.35 })
    );
    waterPool.rotation.x = -Math.PI / 2;
    waterPool.position.set(cx, 0.52, cz);
    this.scene.add(waterPool);

    // 6) Real-world Tugu Mangga Indramayu Monument
    const mon = new THREE.Group();
    mon.position.set(cx, 0.5, cz);

    const whiteMonMat = new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.48, metalness: 0.08 });
    const trimSilverMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.38, metalness: 0.32 });
    const darkFrameMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.42, metalness: 0.45 });

    // Stepped octagonal base plinth
    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.05, 0.85, 8), whiteMonMat);
    basePlinth.position.y = 0.42;
    basePlinth.castShadow = !this.isSoftwareGl;
    basePlinth.receiveShadow = !this.isSoftwareGl;
    mon.add(basePlinth);

    const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.72, 0.32, 8), trimSilverMat);
    baseCollar.position.y = 0.96;
    mon.add(baseCollar);

    // Subtle front blue/white sponsor-style heritage plaque on base
    const plaqueCv = document.createElement('canvas');
    plaqueCv.width = 256;
    plaqueCv.height = 96;
    const pCtx = plaqueCv.getContext('2d')!;
    pCtx.fillStyle = '#f8fafc';
    pCtx.fillRect(0, 0, 256, 96);
    pCtx.fillStyle = '#0369a1';
    pCtx.fillRect(0, 0, 256, 12);
    pCtx.fillRect(0, 84, 256, 12);
    pCtx.fillStyle = '#0c4a6e';
    pCtx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
    pCtx.textAlign = 'center';
    pCtx.textBaseline = 'middle';
    pCtx.fillText('INDRAMAYU', 128, 38);
    pCtx.fillStyle = '#d97706';
    pCtx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
    pCtx.fillText('GEDONG GINCU', 128, 66);
    const plaqueTex = this.trackTex(new THREE.CanvasTexture(plaqueCv));
    plaqueTex.colorSpace = THREE.SRGBColorSpace;
    const plaqueMat = new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.45, metalness: 0.1 });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const pq = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.54), plaqueMat);
      pq.position.set(Math.sin(a) * 1.78, 0.48, Math.cos(a) * 1.78);
      pq.rotation.y = a;
      mon.add(pq);
    }

    // 4 sweeping white curved lotus-boat petals flaring outward around the base
    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.quadraticCurveTo(1.85, 0.15, 2.85, 1.45);
    petalShape.lineTo(2.42, 1.68);
    petalShape.quadraticCurveTo(1.35, 1.05, 0, 1.15);
    petalShape.closePath();
    const petalGeo = new THREE.ExtrudeGeometry(petalShape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    petalGeo.translate(0, 0, -0.18);
    for (let i = 0; i < 4; i++) {
      const pg = new THREE.Group();
      pg.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
      const petal = new THREE.Mesh(petalGeo, whiteMonMat);
      petal.position.set(0.32, 0.65, 0);
      petal.castShadow = !this.isSoftwareGl;
      petal.receiveShadow = !this.isSoftwareGl;
      pg.add(petal);
      mon.add(pg);
    }

    // Perforated white geometric lattice canvas texture for the 4 towering vertical curved fins
    const latCv = document.createElement('canvas');
    latCv.width = 256;
    latCv.height = 512;
    const lCtx = latCv.getContext('2d')!;
    lCtx.fillStyle = '#f1f5f9';
    lCtx.fillRect(0, 0, 256, 512);
    // Border frame
    lCtx.strokeStyle = '#94a3b8';
    lCtx.lineWidth = 14;
    lCtx.strokeRect(7, 7, 242, 498);
    // Cutout diamond / geometric lattice pattern (dark recessed gray for clean solid rendering without alpha flicker)
    lCtx.fillStyle = '#b6c2cf';
    const stepX = 32;
    const stepY = 32;
    for (let y = 24; y < 488; y += stepY) {
      for (let x = 24; x < 232; x += stepX) {
        const off = ((y / stepY) % 2) * (stepX * 0.5);
        lCtx.beginPath();
        lCtx.moveTo(x + off, y - 9);
        lCtx.lineTo(x + off + 9, y);
        lCtx.lineTo(x + off, y + 9);
        lCtx.lineTo(x + off - 9, y);
        lCtx.closePath();
        lCtx.fill();
      }
    }
    const latticeTex = this.trackTex(new THREE.CanvasTexture(latCv));
    latticeTex.colorSpace = THREE.SRGBColorSpace;
    latticeTex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const finMat = new THREE.MeshStandardMaterial({
      map: latticeTex,
      roughness: 0.45,
      metalness: 0.18,
    });

    // 4 tall angled white lattice fins flaring upward & outward symmetrically
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(1.25, 0);
    finShape.lineTo(2.45, 5.25);
    finShape.lineTo(0.82, 6.25);
    finShape.lineTo(0, 5.15);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 1,
    });
    finGeo.translate(0, 0, -0.09);

    for (let i = 0; i < 4; i++) {
      const fg = new THREE.Group();
      fg.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
      const fin = new THREE.Mesh(finGeo, finMat);
      fin.position.set(0.32, 1.35, 0);
      fin.rotation.z = -0.14;
      fin.castShadow = !this.isSoftwareGl;
      fg.add(fin);

      // Outer metallic edge rib along each fin for sharp silhouette
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.8, 0.24), trimSilverMat);
      rib.position.set(2.15, 4.1, 0);
      rib.rotation.z = -0.22;
      fg.add(rib);

      mon.add(fg);
    }

    // Slender central white support pillar rising to the globe cage
    const centerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 7.6, 12), whiteMonMat);
    centerPole.position.y = 4.6;
    centerPole.castShadow = !this.isSoftwareGl;
    mon.add(centerPole);

    // Spherical steel wireframe globe cage crowning the monument
    const globeY = 7.75;
    const globeR = 1.92;
    const globeGroup = new THREE.Group();
    globeGroup.position.y = globeY;
    const ringGeo = new THREE.TorusGeometry(globeR, 0.055, 8, 32);
    for (let i = 0; i < 4; i++) {
      const mer = new THREE.Mesh(ringGeo, darkFrameMat);
      mer.rotation.y = (i * Math.PI) / 4;
      globeGroup.add(mer);
    }
    for (const latOff of [-0.72, 0, 0.72]) {
      const lr = Math.sqrt(Math.max(0.2, globeR * globeR - latOff * latOff));
      const latRing = new THREE.Mesh(new THREE.TorusGeometry(lr, 0.048, 8, 28), darkFrameMat);
      latRing.rotation.x = Math.PI / 2;
      latRing.position.y = latOff;
      globeGroup.add(latRing);
    }

    // Gedong Gincu mango gradient texture (warm orange-red shoulder blending to green-yellow base)
    const mgCv = document.createElement('canvas');
    mgCv.width = 128;
    mgCv.height = 128;
    const mgCtx = mgCv.getContext('2d')!;
    const grad = mgCtx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, '#ea580c');
    grad.addColorStop(0.32, '#f97316');
    grad.addColorStop(0.62, '#eab308');
    grad.addColorStop(1.0, '#228b3b');
    mgCtx.fillStyle = grad;
    mgCtx.fillRect(0, 0, 128, 128);
    const mangoTex = this.trackTex(new THREE.CanvasTexture(mgCv));
    mangoTex.colorSpace = THREE.SRGBColorSpace;
    const mangoMat = new THREE.MeshStandardMaterial({ map: mangoTex, roughness: 0.36, metalness: 0.12 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.72, metalness: 0.05 });

    // Cluster of 5 ripe Gedong Gincu mangoes hanging inside the wireframe globe with drooping dark-green leaves
    const mangoSpots: Array<{ x: number; y: number; z: number; s: number; rz: number }> = [
      { x: 0, y: 0.15, z: 0.92, s: 1.0, rz: 0.12 },
      { x: 0.92, y: 0.05, z: 0.12, s: 0.92, rz: -0.14 },
      { x: -0.92, y: 0.08, z: 0.12, s: 0.94, rz: 0.18 },
      { x: 0.18, y: -0.05, z: -0.88, s: 0.9, rz: -0.1 },
      { x: -0.35, y: -0.62, z: 0.38, s: 0.78, rz: 0.22 },
    ];
    const mSphereGeo = new THREE.SphereGeometry(0.56, 16, 14);
    const mLeafGeo = new THREE.ConeGeometry(0.18, 0.78, 6);
    for (const ms of mangoSpots) {
      const mg = new THREE.Group();
      mg.position.set(ms.x, ms.y, ms.z);
      mg.rotation.z = ms.rz;
      const body = new THREE.Mesh(mSphereGeo, mangoMat);
      body.scale.set(0.86 * ms.s, 1.18 * ms.s, 0.82 * ms.s);
      body.castShadow = !this.isSoftwareGl;
      mg.add(body);
      const lf1 = new THREE.Mesh(mLeafGeo, leafMat);
      lf1.position.set(0.24 * ms.s, 0.62 * ms.s, 0.08 * ms.s);
      lf1.rotation.set(0.22, 0.15, -1.05);
      const lf2 = new THREE.Mesh(mLeafGeo, leafMat);
      lf2.position.set(-0.22 * ms.s, 0.58 * ms.s, -0.08 * ms.s);
      lf2.rotation.set(-0.18, -0.25, 0.98);
      mg.add(lf1, lf2);
      globeGroup.add(mg);
    }

    mon.add(globeGroup);
    this.scene.add(mon);

    const label = this.createLabelSprite('BUNDERAN MANGGA', '#f59e0b');
    label.position.set(cx, 12.2, cz);
    label.scale.set(8.6, 1.75, 1);
    this.scene.add(label);

    // Reference midR avoids unused var lint warnings
    void midR;
  }

  private buildBuilding3D(b: BuildingRect): void {
    if (!this.buildingLib) {
      this.buildingLib = new BuildingAssetLibrary(this.renderer.capabilities.getMaxAnisotropy());
    }
    const group = buildRealisticBuilding(b, this.buildingLib, {
      scale: SCALE,
      isSoftwareGl: this.isSoftwareGl,
      maxAnisotropy: this.renderer.capabilities.getMaxAnisotropy(),
      nightWindowMat: this.nightWindowMat,
      flags: this.flags,
      texLoader: this.texLoader,
      stuccoPbr: this.stuccoPbr,
      roofPbr: this.roofPbr,
      pavingPbr: this.pavingPbr,
      createLabelSprite: (text, borderColor) => this.createLabelSprite(text, borderColor),
      createCurbTexture: (repeatX, repeatY) => this.createCurbTexture(repeatX, repeatY),
    });
    group.position.set(wx(b.x + b.w / 2), 0, wz(b.y + b.h / 2));
    group.rotation.y = getBuildingFrontRotation(b);
    this.scene.add(group);
  }

  private buildNpcsAndTraffic(): void {
    // Living Indramayu NPCs (pedagang, pengamen, supir angkot, warga)
    for (const def of CITY_NPCS) {
      const rig = this.createCharacterRig(
        def.name.includes('Bi ') || def.name.includes('Teh ') || def.name.includes('Dina') ? 'female' : 'male',
        'pemda',
        def.role === 'pedagang' ? 'batik' : def.role === 'supir_angkot' ? 'khaki' : 'kasual_mall',
        def.name.includes('Bi ') || def.name.includes('Teh '),
        def.role === 'warga' ? undefined : def.name,
        false,
        undefined,
        { isOfficialAsn: false }
      );
      rig.group.position.set(wx(def.x), 0, wz(def.y));
      rig.group.rotation.y = -def.angle;

      let umbrella: THREE.Group | undefined;
      if (def.role === 'pedagang') {
        // Vendor umbrella cart with contact shadow & matte diorama colors
        umbrella = new THREE.Group();
        const cartShadow = this.createContactShadow(0.95, 0.72, 0.045);
        cartShadow.position.x = 1.2;
        const cart = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.9, 1.0),
          new THREE.MeshStandardMaterial({ color: '#8f4f22', roughness: 0.86, metalness: 0.05 })
        );
        cart.position.set(1.2, 0.45, 0);
        cart.castShadow = !this.isSoftwareGl;
        cart.receiveShadow = !this.isSoftwareGl;
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6),
          new THREE.MeshStandardMaterial({ color: '#d8d4cc', roughness: 0.76, metalness: 0.05 })
        );
        pole.position.set(1.2, 1.6, 0);
        const canopy = new THREE.Mesh(
          new THREE.ConeGeometry(1.5, 0.75, 8),
          new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.82, metalness: 0.05 })
        );
        canopy.position.set(1.2, 2.9, 0);
        canopy.castShadow = !this.isSoftwareGl;
        umbrella.add(cartShadow, cart, pole, canopy);
        rig.group.add(umbrella);
      }

      let noteMesh: THREE.Mesh | undefined;
      const hasSideQuest = SIDE_QUESTS.some((q) => q.npcId === def.id);
      if (hasSideQuest) {
        noteMesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.32, 0),
          new THREE.MeshBasicMaterial({ color: '#facc15' })
        );
        noteMesh.position.set(0, 3.55, 0);
        rig.group.add(noteMesh);
      } else if (def.role === 'pengamen') {
        noteMesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.28, 0),
          new THREE.MeshBasicMaterial({ color: '#38bdf8' })
        );
        noteMesh.position.set(0.5, 2.35, 0);
        rig.group.add(noteMesh);
      }

      this.scene.add(rig.group);
      this.cityNpcs.push({
        def,
        rig,
        x: def.x,
        y: def.y,
        baseX: def.x,
        baseY: def.y,
        phase: Math.random() * Math.PI * 2,
        umbrella,
        noteMesh,
      });
    }

    // Riot protest crowd (visible only during kerusuhan event)
    for (const def of RIOT_NPCS) {
      const rig = this.createCharacterRig('male', 'pemda', 'jaket_rebel', false, undefined, false, undefined, {
        isOfficialAsn: false,
      });
      rig.group.position.set(wx(def.x), 0, wz(def.y));
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.88, metalness: 0.05 })
      );
      stick.position.set(0.3, 2.0, 0.35);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.85, 1.8),
        new THREE.MeshStandardMaterial({ color: '#f5e6c8', roughness: 0.86, metalness: 0.05 })
      );
      board.position.set(0.3, 3.0, 0.35);
      rig.group.add(stick, board);
      this.riotGroup.add(rig.group);
    }
    this.riotGroup.visible = false;
    this.scene.add(this.riotGroup);

    // Razia traffic cones on Jl. Sudirman (with white reflective collar & contact shadows)
    for (let i = 0; i < 4; i++) {
      const cone = this.buildTrafficCone();
      cone.position.set(wx(1020 + i * 42), 0.08, wz(1185 + (i % 2) * 38));
      this.raziaGroup.add(cone);
    }
    this.raziaGroup.visible = false;
    this.scene.add(this.raziaGroup);

    // Crime (crimson) & Side Quest (emerald) 3D target beacons
    const crimeRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.6, 28),
      new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })
    );
    crimeRing.rotation.x = -Math.PI / 2;
    const crimeCol = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 18, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })
    );
    crimeCol.position.y = 9;
    this.crimeBeaconGroup.add(crimeRing, crimeCol);
    this.crimeBeaconGroup.visible = false;
    this.scene.add(this.crimeBeaconGroup);

    const sqRing = new THREE.Mesh(
      new THREE.RingGeometry(2.3, 3.2, 28),
      new THREE.MeshBasicMaterial({ color: '#10b981', side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })
    );
    sqRing.rotation.x = -Math.PI / 2;
    const sqCol = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 16, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
    );
    sqCol.position.y = 8;
    this.sideQuestBeaconGroup.add(sqRing, sqCol);
    this.sideQuestBeaconGroup.visible = false;
    this.scene.add(this.sideQuestBeaconGroup);

    // Ambient moving Angkot & real Indonesian traffic (Agya, Jazz, Avanza, BYD!)
    const specs: Array<{ x: number; y: number; angle: number; speed: number; color: string; axis: 'h' | 'v'; dir: 1 | -1; min: number; max: number; kind: VehicleKind }> = [
      { x: 520, y: 815, angle: 0, speed: 84, color: '#f59e0b', axis: 'h', dir: 1, min: 260, max: 2260, kind: 'angkot' },
      { x: 1960, y: 865, angle: Math.PI, speed: 94, color: '#64748b', axis: 'h', dir: -1, min: 260, max: 2260, kind: 'byd' },
      { x: 640, y: 1175, angle: 0, speed: 92, color: '#eab308', axis: 'h', dir: 1, min: 260, max: 2240, kind: 'agya' },
      { x: 1700, y: 1232, angle: Math.PI, speed: 82, color: '#cbd5e1', axis: 'h', dir: -1, min: 260, max: 2240, kind: 'avanza' },
      { x: 1320, y: 2106, angle: 0, speed: 102, color: '#dc2626', axis: 'h', dir: 1, min: 320, max: 2200, kind: 'jazz' },
      // Keep Jl. RA Kartini straight car on East LHD southbound lane north of Jl. Gatot Subroto
      { x: 844, y: 600, angle: Math.PI / 2, speed: 78, color: '#0f172a', axis: 'v', dir: 1, min: 320, max: 1420, kind: 'fortuner' },
    ];
    for (const s of specs) {
      const m = this.createVehicleMesh(s.kind, s.color, false);
      m.group.position.set(wx(s.x), 0, wz(s.y));
      m.group.rotation.y = -s.angle;
      this.scene.add(m.group);
      this.trafficCars.push({
        mesh: m.group,
        x: s.x,
        y: s.y,
        angle: s.angle,
        speed: s.speed,
        baseSpeed: s.speed,
        axis: s.axis,
        dir: s.dir,
        minPos: s.min,
        maxPos: s.max,
        mode: 'straight',
      });
    }

    // 5-stage Bundaran Mangga Entry/Exit Traffic AI (approach -> enter curve -> CCW ring -> exit curve -> depart -> recycle)
    // Arms: 0=East (Jl. Soekarno-Hatta), 1=South (Jl. RA Kartini), 2=West (Jl. Soekarno-Hatta), 3=North (Jl. RA Kartini)
    const armMaxDist = [430, 420, 420, 460];
    const laneOffset = 22;
    const entryOuterD = BUNDERAN_MANGGA.outerR + 40;
    const armPt = (arm: number, dist: number, leftOff: number) => {
      const a = arm * Math.PI * 0.5;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const lx = Math.sin(a);
      const ly = -Math.cos(a);
      return {
        x: BUNDERAN_MANGGA.x + ux * dist + lx * leftOff,
        y: BUNDERAN_MANGGA.y + uy * dist + ly * leftOff,
      };
    };

    const roundaboutSpecs: Array<{
      entryArm: number;
      exitArm: number;
      laneR: number;
      startState: 'approach' | 'ring';
      startDist?: number;
      startTheta?: number;
      speed: number;
      color: string;
      kind: VehicleKind;
    }> = [
      // Balanced, relaxed traffic: 3 well-spaced vehicles across different arms & lanes (never crowded)
      { entryArm: 0, exitArm: 2, laneR: 80, startState: 'approach', startDist: 400, speed: 52, color: '#eab308', kind: 'agya' },
      { entryArm: 2, exitArm: 3, laneR: 94, startState: 'approach', startDist: 360, speed: 48, color: '#f59e0b', kind: 'angkot' },
      { entryArm: 1, exitArm: 0, laneR: 86, startState: 'ring', startTheta: 1.15, speed: 50, color: '#cbd5e1', kind: 'avanza' },
    ];
    for (const rs of roundaboutSpecs) {
      const m = this.createVehicleMesh(rs.kind, rs.color, false);
      let sx = BUNDERAN_MANGGA.x;
      let sy = BUNDERAN_MANGGA.y;
      let ang = 0;
      let startRemaining = 0;
      if (rs.startState === 'approach') {
        const d0 = rs.startDist ?? armMaxDist[rs.entryArm];
        const pt = armPt(rs.entryArm, d0, -laneOffset);
        sx = pt.x;
        sy = pt.y;
        ang = rs.entryArm * Math.PI * 0.5 + Math.PI; // heading inward toward roundabout
      } else {
        const th = rs.startTheta ?? 0;
        sx = BUNDERAN_MANGGA.x + Math.cos(th) * rs.laneR;
        sy = BUNDERAN_MANGGA.y + Math.sin(th) * rs.laneR;
        ang = th - Math.PI * 0.5;
        const exitTh = rs.exitArm * Math.PI * 0.5 - 0.24;
        let rem = th - exitTh;
        while (rem <= 0.45) rem += Math.PI * 2;
        startRemaining = rem;
      }
      m.group.position.set(wx(sx), 0, wz(sy));
      m.group.rotation.y = -ang;
      this.scene.add(m.group);
      this.trafficCars.push({
        mesh: m.group,
        x: sx,
        y: sy,
        angle: ang,
        speed: rs.speed,
        baseSpeed: rs.speed,
        axis: 'h',
        dir: 1,
        minPos: 0,
        maxPos: 0,
        mode: 'roundabout',
        laneR: rs.laneR,
        theta: rs.startTheta ?? 0,
        rbState: rs.startState,
        rbEntryArm: rs.entryArm,
        rbExitArm: rs.exitArm,
        rbDist: rs.startDist ?? entryOuterD,
        rbT: 0,
        rbRemaining: startRemaining,
        rbMaxD: armMaxDist[rs.entryArm],
      });
    }
  }

  private buildEventEffects(): void {
    // Angled falling rain streaks (reduced ~65% for 60 FPS)
    const count = this.isSoftwareGl ? 80 : 180;
    const pos = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 76;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 76;
      const len = 1.1 + Math.random() * 0.9;
      pos[i * 6] = rx;
      pos[i * 6 + 1] = ry;
      pos[i * 6 + 2] = rz;
      pos[i * 6 + 3] = rx - 0.14;
      pos[i * 6 + 4] = ry + len;
      pos[i * 6 + 5] = rz + 0.08;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#cfe8ff',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // GPU-animated expanding ground rain ripple rings (reduced ~67%)
    const rippleCount = this.isSoftwareGl ? 12 : 28;
    const rGeo = new THREE.PlaneGeometry(1.15, 1.15);
    rGeo.rotateX(-Math.PI / 2);
    const phases = new Float32Array(rippleCount);
    for (let i = 0; i < rippleCount; i++) {
      phases[i] = Math.random();
    }
    rGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
    const rippleUniforms = { uTime: { value: 0 } };
    const rMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      uniforms: rippleUniforms,
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime;
        varying vec2 vUv;
        varying float vLife;
        void main() {
          vUv = uv;
          float t = fract(uTime * 1.15 + aPhase);
          vLife = t;
          float sc = mix(0.18, 1.0, t);
          vec3 scaled = position * sc;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(scaled, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying float vLife;
        void main() {
          float r = length(vUv - 0.5) * 2.0;
          float ring = smoothstep(0.56, 0.72, r) * (1.0 - smoothstep(0.76, 0.94, r));
          float alpha = ring * (1.0 - vLife) * 0.52;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(0.84, 0.93, 1.0, alpha);
        }
      `,
    });
    const rMesh = new THREE.InstancedMesh(rGeo, rMat, rippleCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < rippleCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 1.2 + Math.random() * 24;
      dummy.position.set(Math.cos(ang) * dist, 0.118, Math.sin(ang) * dist);
      const s = 0.65 + Math.random() * 0.7;
      dummy.scale.set(s, 1, s);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dummy.updateMatrix();
      rMesh.setMatrixAt(i, dummy.matrix);
    }
    rMesh.instanceMatrix.needsUpdate = true;
    rMesh.visible = false;
    rMesh.frustumCulled = false;
    this.scene.add(rMesh);
    this.rainRipples = { mesh: rMesh, uniforms: rippleUniforms };
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  public setInputLocked(locked: boolean): void {
    this.inputLocked = locked;
    if (locked) {
      this.keys.clear();
      this.touchVec = { x: 0, y: 0 };
    }
  }

  public setTouchVector(x: number, y: number): void {
    this.touchVec = { x, y };
  }

  public setTouchPedals(boost: boolean, brake: boolean): void {
    this.touchBoost = boost;
    this.touchBrake = brake;
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['gta', 'taktis', 'atas'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.orbitYawOffset = 0;
    return this.cameraMode;
  }

  public getCameraMode(): CameraMode {
    return this.cameraMode;
  }

  public getGraphicsQuality(): GraphicsQuality {
    return this.graphicsQuality;
  }

  public setGraphicsQuality(q: GraphicsQuality): void {
    this.graphicsQuality = q;
    const dprCap = q === 'high' ? 1.5 : q === 'medium' ? 1.25 : 1.0;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, dprCap));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.postProcess?.resize(window.innerWidth, window.innerHeight);

    const inInterior = this.isInsideAnyInterior();
    const shadowsOn = !this.isSoftwareGl && q !== 'low' && !inInterior;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;
    if (!this.isSoftwareGl && q !== 'low') {
      const sz = q === 'high' ? 1024 : 512;
      if (this.sunLight.shadow.mapSize.x !== sz) {
        this.sunLight.shadow.mapSize.set(sz, sz);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    if (this.postProcess) {
      this.postProcess.bloomPass.enabled = q !== 'low' && !inInterior;
    }
    if (this.rainLines && this.worldEvent.kind === 'banjir_rob') {
      this.rainLines.visible = q !== 'low' && !inInterior;
    }
    if (this.rainRipples && this.worldEvent.kind === 'banjir_rob') {
      this.rainRipples.mesh.visible = q !== 'low' && !inInterior;
    }
  }

  public cycleGraphicsQuality(): GraphicsQuality {
    const order: GraphicsQuality[] = ['low', 'medium', 'high'];
    const next = order[(order.indexOf(this.graphicsQuality) + 1) % order.length];
    this.setGraphicsQuality(next);
    return next;
  }

  public setWorldEvent(ev: WorldEventState): void {
    this.worldEvent = ev;
    this.riotGroup.visible = ev.kind === 'kerusuhan';
    this.festivalRing.visible = ev.kind === 'festival_mangga';
    this.raziaGroup.visible = ev.kind === 'razia';
    const indoors = this.isInsideAnyInterior();
    if (this.rainLines) {
      this.rainLines.visible = ev.kind === 'banjir_rob' && this.graphicsQuality !== 'low' && !indoors;
    }
    if (this.rainRipples) {
      this.rainRipples.mesh.visible = ev.kind === 'banjir_rob' && this.graphicsQuality !== 'low' && !indoors;
    }
    this.applyLighting();
  }

  public setTimeOfDay(hourFloat: number): void {
    this.currentHourFloat = ((hourFloat % 24) + 24) % 24;
    this.applyLighting();
  }

  public setAttendanceMode(mode: 'none' | 'in' | 'out'): void {
    this.attendanceMode = mode;
  }

  public setMinimapZoom(zoom: 1 | 2): void {
    this.minimapZoom = zoom;
  }

  public setWaypoint(wp: { x: number; y: number; label: string } | null): void {
    this.waypoint = wp;
    if (!wp) {
      this.waypointRoute = [];
      this.waypointBeaconGroup.visible = false;
      this.waypointArrow.visible = false;
      return;
    }
    this.waypointRoute = computeRoadRoute(this.localX, this.localY, wp.x, wp.y);
    this.lastRouteCalcTs = performance.now();
    this.waypointBeaconGroup.position.set(wx(wp.x), 0, wz(wp.y));
    this.waypointBeaconGroup.visible = true;
    this.waypointArrow.visible = true;
  }

  private buildTrafficAndSigns(): void {
    const poleMat = new THREE.MeshStandardMaterial({ color: '#374151', metalness: 0.14, roughness: 0.78 });
    const housingMat = new THREE.MeshStandardMaterial({ color: '#18202c', roughness: 0.82, metalness: 0.05 });

    for (const tl of TRAFFIC_LIGHTS) {
      const ewMats = {
        r: new THREE.MeshBasicMaterial({ color: '#ef4444' }),
        y: new THREE.MeshBasicMaterial({ color: '#3f3f46' }),
        g: new THREE.MeshBasicMaterial({ color: '#3f3f46' }),
      };
      const nsMats = {
        r: new THREE.MeshBasicMaterial({ color: '#3f3f46' }),
        y: new THREE.MeshBasicMaterial({ color: '#3f3f46' }),
        g: new THREE.MeshBasicMaterial({ color: '#22c55e' }),
      };
      this.trafficSignalUnits.push({ phaseOffset: tl.phaseOffset, ewMats, nsMats });

      // 2 corner traffic light poles mounted squarely on outer raised sidewalk corner caps
      [
        { dx: tl.roadHalfW + 10, dy: tl.roadHalfH + 10, mats: ewMats, rot: Math.PI / 2 },
        { dx: -tl.roadHalfW - 10, dy: -tl.roadHalfH - 10, mats: nsMats, rot: 0 },
      ].forEach(({ dx, dy, mats, rot }) => {
        const g = new THREE.Group();
        g.add(this.createContactShadow(0.62, 0.62, 0.045));
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.6, 8), poleMat);
        pole.position.y = 2.3;
        pole.castShadow = !this.isSoftwareGl;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 1.9), poleMat);
        arm.position.set(0, 4.5, -0.85);
        arm.castShadow = !this.isSoftwareGl;
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.55, 0.45), housingMat);
        box.position.set(0, 4.15, -1.75);
        box.castShadow = !this.isSoftwareGl;
        const rBulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), mats.r);
        rBulb.position.set(0, 4.6, -1.5);
        const yBulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), mats.y);
        yBulb.position.set(0, 4.15, -1.5);
        const gBulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), mats.g);
        gBulb.position.set(0, 3.7, -1.5);
        const rBulb2 = rBulb.clone(); rBulb2.position.z = -2.0;
        const yBulb2 = yBulb.clone(); yBulb2.position.z = -2.0;
        const gBulb2 = gBulb.clone(); gBulb2.position.z = -2.0;
        g.add(pole, arm, box, rBulb, yBulb, gBulb, rBulb2, yBulb2, gBulb2);
        g.position.set(wx(tl.x + dx), 0.22, wz(tl.y + dy));
        g.rotation.y = rot;
        this.scene.add(g);
      });
    }

    // Indonesian Road Signs (STOP, Speed 40/60, Warning, Blue Directional Signs)
    for (const rs of ROAD_SIGNS) {
      const g = new THREE.Group();
      g.add(this.createContactShadow(0.48, 0.48, 0.045));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 6), poleMat);
      pole.position.y = 1.4;
      pole.castShadow = !this.isSoftwareGl;
      g.add(pole);

      if (rs.kind === 'stop') {
        const plate = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.55, 0.1, 8),
          new THREE.MeshBasicMaterial({ color: '#dc2626' })
        );
        plate.rotation.x = Math.PI / 2;
        plate.position.y = 2.95;
        g.add(plate);
      } else if (rs.kind === 'speed40' || rs.kind === 'speed60') {
        const rim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.52, 0.52, 0.1, 14),
          new THREE.MeshBasicMaterial({ color: '#dc2626' })
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 2.95;
        const inner = new THREE.Mesh(
          new THREE.CylinderGeometry(0.38, 0.38, 0.12, 14),
          new THREE.MeshBasicMaterial({ color: '#f8fafc' })
        );
        inner.rotation.x = Math.PI / 2;
        inner.position.y = 2.95;
        g.add(rim, inner);
      } else if (rs.kind === 'warning') {
        const dia = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 0.75, 0.1),
          new THREE.MeshBasicMaterial({ color: '#facc15' })
        );
        dia.rotation.z = Math.PI / 4;
        dia.position.y = 2.95;
        g.add(dia);
      } else if (rs.kind === 'direction' && rs.label) {
        const spr = this.createLabelSprite(rs.label, '#2563eb');
        spr.position.y = 3.2;
        spr.scale.set(4.8, 1.2, 1);
        g.add(spr);
      }

      g.position.set(wx(rs.x), 0, wz(rs.y));
      g.rotation.y = rs.angle + Math.sin(rs.x * 0.13 + rs.y * 0.09) * 0.045;
      const signScale = 0.94 + Math.abs(Math.cos(rs.x * 0.07)) * 0.1;
      g.scale.set(signScale, signScale, signScale);
      this.scene.add(g);
    }
  }

  private buildWaypointVisuals(): void {
    // Minimalist subtle destination ground ring & slim fade pillar
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.45, 7.5, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 3.75;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.35, 1.72, 24),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.2;
    this.waypointBeaconGroup.add(beam, ring);
    this.waypointBeaconGroup.visible = false;
    this.scene.add(this.waypointBeaconGroup);

    // Minimalist compact floating V-chevron arrow pointing forward (+Z in local group space)
    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, 0.56);
    chevShape.lineTo(0.46, -0.26);
    chevShape.lineTo(0.24, -0.38);
    chevShape.lineTo(0, 0.08);
    chevShape.lineTo(-0.24, -0.38);
    chevShape.lineTo(-0.46, -0.26);
    chevShape.closePath();

    const chevGeo = new THREE.ExtrudeGeometry(chevShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    chevGeo.center();
    const chevMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.2,
      transparent: true,
      opacity: 0.88,
    });
    const chevMesh = new THREE.Mesh(chevGeo, chevMat);
    chevMesh.rotation.x = -Math.PI / 2;
    chevMesh.position.y = 0;
    this.waypointArrow.add(chevMesh);
    this.waypointArrow.visible = false;
    this.scene.add(this.waypointArrow);
  }

  private applyLighting(): void {
    const interior = this.getActiveInteriorBounds();
    if (interior) {
      this.applyInteriorLighting(interior.origin, interior.wallH, interior.halfW);
      return;
    }
    this.scene.fog = this.fog;
    this.renderer.toneMappingExposure = 1.02;
    this.interiorAmbient.visible = false;
    this.interiorAmbient.intensity = 0;
    this.interiorLight.visible = false;
    this.interiorLight.intensity = 0;
    this.interiorFillLightA.visible = false;
    this.interiorFillLightA.intensity = 0;
    this.interiorFillLightB.visible = false;
    this.interiorFillLightB.intensity = 0;
    const h = this.currentHourFloat;
    // Bright cheerful low-poly cartoon lighting + smooth Pagi -> Siang -> Sore -> Malam
    let sky = new THREE.Color('#6ec6ff');
    let sunCol = new THREE.Color('#fffbe8');
    let hemiSky = new THREE.Color('#c5ecff');
    let hemiGround = new THREE.Color('#8be06c');
    let sunInt = 1.85;
    let hemiInt = 1.05;
    let fogDens = 0.0029;
    let nightFactor = 0;

    if (h >= 5 && h < 7) {
      // Subuh -> Pagi cerah pastel
      const t = (h - 5) / 2;
      sky = new THREE.Color('#3b5998').lerp(new THREE.Color('#ffd9b3'), t);
      sunCol = new THREE.Color('#ffbe76').lerp(new THREE.Color('#fffbe8'), t);
      hemiSky = new THREE.Color('#6c8ebf').lerp(new THREE.Color('#c5ecff'), t);
      hemiGround = new THREE.Color('#4a7c59').lerp(new THREE.Color('#8be06c'), t);
      sunInt = THREE.MathUtils.lerp(0.65, 1.65, t);
      hemiInt = THREE.MathUtils.lerp(0.48, 0.95, t);
      fogDens = THREE.MathUtils.lerp(0.0052, 0.0032, t);
      nightFactor = 1 - t;
    } else if (h >= 7 && h < 11) {
      // Pagi cerah kartun biru langit
      const t = (h - 7) / 4;
      sky = new THREE.Color('#8fd3ff').lerp(new THREE.Color('#6ec6ff'), t);
      sunCol = new THREE.Color('#fffbe8');
      sunInt = THREE.MathUtils.lerp(1.7, 1.88, t);
      hemiInt = THREE.MathUtils.lerp(0.98, 1.08, t);
      fogDens = 0.0029;
    } else if (h >= 11 && h < 15.5) {
      // Siang ceria maksimal
      sky = new THREE.Color('#5cb8ff');
      sunCol = new THREE.Color('#ffffff');
      sunInt = 1.92;
      hemiInt = 1.12;
      fogDens = 0.0026;
    } else if (h >= 15.5 && h < 18.5) {
      // Sore kartun keemasan hangat
      const t = (h - 15.5) / 3;
      sky = new THREE.Color('#6ec6ff').lerp(new THREE.Color('#ffb36b'), t);
      sunCol = new THREE.Color('#fffbe8').lerp(new THREE.Color('#ffa94d'), t * 0.72);
      hemiSky = new THREE.Color('#c5ecff').lerp(new THREE.Color('#ffd8a8'), t * 0.5);
      sunInt = THREE.MathUtils.lerp(1.85, 1.15, t);
      hemiInt = THREE.MathUtils.lerp(1.05, 0.76, t);
      fogDens = THREE.MathUtils.lerp(0.0029, 0.0042, t);
      nightFactor = Math.max(0, (t - 0.55) / 0.45) * 0.7;
    } else if (h >= 18.5 && h < 20) {
      // Magrib -> Malam biru dongker ceria
      const t = (h - 18.5) / 1.5;
      sky = new THREE.Color('#f08a5d').lerp(new THREE.Color('#1d3557'), t);
      sunCol = new THREE.Color('#ff9f43').lerp(new THREE.Color('#a8dadc'), t);
      hemiSky = new THREE.Color('#c77d63').lerp(new THREE.Color('#457b9d'), t);
      hemiGround = new THREE.Color('#4d6b53').lerp(new THREE.Color('#283645'), t);
      sunInt = THREE.MathUtils.lerp(1.0, 0.58, t);
      hemiInt = THREE.MathUtils.lerp(0.7, 0.48, t);
      fogDens = THREE.MathUtils.lerp(0.0042, 0.0058, t);
      nightFactor = THREE.MathUtils.lerp(0.7, 1, t);
    } else {
      // Malam Indramayu (cerah berbintang & lampu jalan hangat, tetap mudah dilihat)
      sky = new THREE.Color('#1d3557');
      sunCol = new THREE.Color('#a8dadc');
      hemiSky = new THREE.Color('#457b9d');
      hemiGround = new THREE.Color('#283645');
      sunInt = 0.58;
      hemiInt = 0.48;
      fogDens = 0.0058;
      nightFactor = 1;
    }

    // Weather event modifiers layered cleanly on top of time-of-day
    let overcast = 0;
    if (this.worldEvent.kind === 'banjir_rob') {
      sky.lerp(new THREE.Color('#64748b'), 0.52);
      sunInt *= 0.62;
      fogDens = Math.max(fogDens, 0.0052);
      overcast = 0.85;
    } else if (this.worldEvent.kind === 'kerusuhan') {
      sky.lerp(new THREE.Color('#c8765c'), 0.28);
      overcast = 0.28;
    }

    this.scene.background = sky;
    this.fog.color.copy(sky);
    this.fog.density = Math.min(fogDens, 0.0046);
    this.sunLight.color.copy(sunCol);
    this.sunLight.intensity = sunInt * 1.15;
    this.hemiLight.color.copy(hemiSky);
    this.hemiLight.groundColor.copy(hemiGround);
    this.hemiLight.intensity = hemiInt * 0.88;

    // Angled side-top sun arc for long natural Indramayu shadows
    const sunAngle = ((h - 6) / 12) * Math.PI;
    this.sunOffsetX = Math.cos(sunAngle) * 52 + 24;
    this.sunOffsetY = Math.max(24, Math.sin(sunAngle) * 58);
    this.sunOffsetZ = 34;
    this.sunDirUniform.value.set(this.sunOffsetX, this.sunOffsetY, this.sunOffsetZ).normalize();

    // Update HDRI sky dome uniforms & live weather-reactive Indramayu IBL reflections
    if (this.skySystem) {
      const su = this.skySystem.uniforms;
      su.uSunDir.value.copy(this.sunDirUniform.value);
      su.uHorizon.value.copy(sky).lerp(sunCol, 0.35);
      su.uZenith.value.copy(hemiSky).multiplyScalar(0.72);
      su.uSunColor.value.copy(sunCol);
      su.uNightFactor.value = nightFactor;
      su.uOvercast.value = overcast;
      this.skySystem.updateWeatherEnv(
        sky,
        sunCol,
        hemiSky,
        overcast,
        nightFactor,
        this.worldEvent.kind === 'banjir_rob'
      );
    }

    // Update wet puddle reflection tint & rain ripples
    if (this.puddleSystem) {
      this.puddleSystem.uniforms.uSunDir.value.copy(this.sunDirUniform.value);
      this.puddleSystem.uniforms.uSkyColor.value.copy(sky);
      this.puddleSystem.uniforms.uRainIntensity.value = this.worldEvent.kind === 'banjir_rob' ? 1.0 : 0.0;
    }

    // Update subtle selective bloom dynamically per time-of-day (ACESFilmic tone mapping handles color grading)
    if (this.postProcess) {
      this.postProcess.bloomPass.strength = THREE.MathUtils.lerp(0.18, 0.34, nightFactor);
    }

    // Streetlight selective-bloom emissive glow & warm night windows
    this.streetLampHaloMat.opacity = nightFactor * 0.32;
    this.streetLampBulbMat.color.set(nightFactor > 0.2 ? '#fef08a' : '#f8fafc');
    this.streetLampBulbMat.emissiveIntensity = nightFactor > 0.2 ? 2.6 : 0.2;
    this.nightWindowMat.opacity = nightFactor * 0.78;
  }

  public syncEnergy(energy: number): void {
    const clamped = Math.max(0, Math.min(100, energy));
    this.liveEnergy = clamped;
    this.isExhausted = clamped <= EXHAUSTED_ENERGY_THRESHOLD;
    const rounded = Math.round(clamped);
    this.lastEmittedEnergy = rounded;
    this.profile = { ...this.profile, energy: rounded };
  }

  private emitEnergyIfChanged(): void {
    const rounded = Math.max(0, Math.min(100, Math.round(this.liveEnergy)));
    if (rounded !== this.lastEmittedEnergy) {
      this.lastEmittedEnergy = rounded;
      this.profile = { ...this.profile, energy: rounded };
      this.callbacks.onEnergyChange?.(rounded);
    }
  }

  private spendEnergy(amount: number): void {
    if (amount <= 0) return;
    this.liveEnergy = Math.max(0, this.liveEnergy - amount);
    if (this.liveEnergy <= EXHAUSTED_ENERGY_THRESHOLD) {
      this.isExhausted = true;
    }
    this.emitEnergyIfChanged();
  }

  private applyActivityEnergy(dt: number, activity: 'idle' | 'walk' | 'sprint' | 'drive'): void {
    if (this.inputLocked || dt <= 0) return;
    const rate = ENERGY_DRAIN_RATES[activity];
    if (rate < 0) {
      // Slow passive recovery when standing idle (only gently lifts up to 85% so food/rest stays meaningful)
      if (this.liveEnergy < 85) {
        this.liveEnergy = Math.min(85, this.liveEnergy - rate * dt);
      }
    } else {
      this.liveEnergy = Math.max(0, this.liveEnergy - rate * dt);
    }
    if (this.liveEnergy <= EXHAUSTED_ENERGY_THRESHOLD) {
      this.isExhausted = true;
    } else if (this.isExhausted && this.liveEnergy >= 1) {
      this.isExhausted = false;
    }
    this.emitEnergyIfChanged();
  }

  private getEnergySpeedFactor(): number {
    if (this.isExhausted || this.liveEnergy <= EXHAUSTED_ENERGY_THRESHOLD) return 0.52;
    if (this.liveEnergy < LOW_ENERGY_THRESHOLD) return 0.78;
    return 1;
  }

  public updateProfile(profile: CharacterProfile, teleportToSpawn = false): void {
    const nextKey = this.makeAppearanceKey(profile);
    const externalEnergyChange =
      profile.energy !== this.lastEmittedEnergy && profile.energy !== this.lastSyncedProfileEnergy;
    this.lastSyncedProfileEnergy = profile.energy;
    this.profile = externalEnergyChange ? profile : { ...profile, energy: Math.round(this.liveEnergy) };
    if (externalEnergyChange) {
      this.liveEnergy = Math.max(0, Math.min(100, profile.energy));
      this.lastEmittedEnergy = Math.round(this.liveEnergy);
      this.isExhausted = this.liveEnergy <= EXHAUSTED_ENERGY_THRESHOLD;
    }
    if (nextKey !== this.playerAppearanceKey) {
      this.playerAppearanceKey = nextKey;
      const oldPos = this.playerRig.group.position.clone();
      const oldRot = this.playerRig.group.rotation.y;
      this.playerRig.animator?.dispose();
      this.scene.remove(this.playerRig.group);
      this.playerRig = this.createCharacterRig(
        profile.gender,
        profile.agency,
        profile.uniformStyle,
        profile.hijab,
        `${(AGENCY_MAP[profile.agency] || AGENCY_MAP.pemda).shortName} · ${profile.name}`,
        true,
        profile
      );
      this.playerRig.group.position.copy(oldPos);
      this.playerRig.group.rotation.y = oldRot;
      const onBike = this.isRidingMotorcycle(this.currentVehicleId);
      this.playerRig.group.visible = !this.currentVehicleId || onBike;
      this.playerRig.group.scale.set(onBike ? 0.9 : 1, onBike ? 0.9 : 1, onBike ? 0.9 : 1);
      if (this.playerRig.labelSprite) {
        this.playerRig.labelSprite.visible = !this.isInsideAnyInterior();
      }
      this.scene.add(this.playerRig.group);
    }

    const ag = AGENCY_MAP[profile.agency] || AGENCY_MAP.pemda;
    this.agencyMarker.position.set(wx(ag.spawnX), 0.14, wz(ag.spawnY));
    (this.agencyMarker.material as THREE.MeshBasicMaterial).color.set(ag.color);

    if (teleportToSpawn && !this.currentVehicleId) {
      this.localX = ag.spawnX;
      this.localY = ag.spawnY;
    }
  }

  public setActiveMission(mission: MissionDef | null): void {
    this.activeMission = mission;
    if (mission) {
      this.missionBeaconGroup.position.set(wx(mission.targetX), 0.18, wz(mission.targetY));
      this.missionBeaconGroup.visible = true;
    } else {
      this.missionBeaconGroup.visible = false;
    }
  }

  public setActiveCrime(crime: CrimeMissionDef | null): void {
    this.activeCrime = crime;
    if (crime) {
      this.crimeBeaconGroup.position.set(wx(crime.targetX), 0.18, wz(crime.targetY));
      this.crimeBeaconGroup.visible = true;
      this.spawnPoliceChase(crime.wantedLevel);
    } else {
      this.crimeBeaconGroup.visible = false;
      this.clearPolice();
    }
  }

  public setActiveSideQuest(quest: SideQuestDef | null): void {
    this.activeSideQuest = quest;
    if (quest) {
      this.sideQuestBeaconGroup.position.set(wx(quest.targetX), 0.18, wz(quest.targetY));
      this.sideQuestBeaconGroup.visible = true;
    } else {
      this.sideQuestBeaconGroup.visible = false;
    }
  }

  public spawnPoliceChase(wantedLevel: number): void {
    this.clearPolice();
    this.wantedLevel = Math.max(0, Math.min(4, wantedLevel));
    this.bustedCooldown = 3.5; // fair grace period when chase begins
    this.policeReactionTimer = 2.6; // 2.6s reaction cooldown before active pursuit
    this.policeEscapeTimer = 0;
    this.emitPoliceEscape(null);
    if (this.wantedLevel === 0) return;

    // 4-Tier Escalation:
    // ★1: 1 Polisi berlari
    // ★2: 2 Polisi berlari
    // ★3: 2 Polisi bermotor
    // ★4: 2 Mobil patroli polisi
    const mode: 'foot' | 'motor' | 'car' =
      this.wantedLevel <= 2 ? 'foot' : this.wantedLevel === 3 ? 'motor' : 'car';
    const count = this.wantedLevel === 1 ? 1 : 2;

    for (let i = 0; i < count; i++) {
      const ang = i === 0 ? Math.PI : 0;
      const distOff = mode === 'foot' ? 230 : mode === 'motor' ? 300 : 370;
      const sx = Math.max(200, Math.min(WORLD_WIDTH - 240, this.localX + (i === 0 ? -distOff : distOff)));
      const sy = Math.max(220, Math.min(WORLD_HEIGHT - 220, this.localY + (i === 0 ? -150 : 150)));

      if (mode === 'foot') {
        const rig = this.createCharacterRig('male', 'pemda', 'korpri', false, 'POLISI', false, undefined, {
          isOfficialAsn: false,
          isPolice: true,
        });

        // Flashing tiny red/blue beacon above peaked police cap
        const beaconL = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#ef4444' })
        );
        beaconL.position.set(0, 2.32, -0.14);
        const beaconR = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#38bdf8' })
        );
        beaconR.position.set(0, 2.32, 0.14);
        rig.group.add(beaconL, beaconR);

        rig.group.position.set(wx(sx), 0, wz(sy));
        rig.group.rotation.y = -ang;
        this.scene.add(rig.group);
        this.policeUnits.push({
          group: rig.group,
          mode: 'foot',
          rig,
          beaconL,
          beaconR,
          wheels: [],
          x: sx,
          y: sy,
          angle: ang,
          phase: i * Math.PI,
        });
      } else if (mode === 'motor') {
        const bike = this.createVehicleMesh('motor_sport', '#1e3a8a', true);
        // Add police officer rider & flashing red/blue beacon
        const rider = this.createCharacterRig('male', 'pemda', 'korpri', false, undefined, false, undefined, {
          isOfficialAsn: false,
          isPolice: true,
        });
        rider.group.position.set(-0.2, 0.55, 0);
        rider.group.scale.set(0.88, 0.88, 0.88);
        bike.group.add(rider.group);

        const beaconL = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#ef4444' })
        );
        beaconL.position.set(-0.85, 1.85, -0.32);
        const beaconR = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#38bdf8' })
        );
        beaconR.position.set(-0.85, 1.85, 0.32);
        bike.group.add(beaconL, beaconR);

        bike.group.position.set(wx(sx), 0, wz(sy));
        bike.group.rotation.y = -ang;
        this.scene.add(bike.group);
        this.policeUnits.push({
          group: bike.group,
          mode: 'motor',
          beaconL,
          beaconR,
          wheels: bike.wheels,
          x: sx,
          y: sy,
          angle: ang,
          phase: i * Math.PI,
        });
      } else {
        const built = this.createVehicleMesh('polisi', '#f8fafc', true);
        built.group.position.set(wx(sx), 0, wz(sy));
        built.group.rotation.y = -ang;
        this.scene.add(built.group);
        this.policeUnits.push({
          group: built.group,
          mode: 'car',
          beaconL: built.beaconLeft,
          beaconR: built.beaconRight,
          wheels: built.wheels,
          x: sx,
          y: sy,
          angle: ang,
          phase: i * Math.PI,
        });
      }
    }
    if (this.policeUnits.length > 0) {
      this.pushSpeechBubble({
        key: 'police:0',
        targetType: 'police',
        targetId: '0',
        text: 'Berhenti! Patroli Indramayu!',
        durationMs: 2800,
      });
    }
  }

  public clearPolice(): void {
    this.wantedLevel = 0;
    this.policeReactionTimer = 0;
    this.policeEscapeTimer = 0;
    this.emitPoliceEscape(null);
    for (const p of this.policeUnits) {
      this.scene.remove(p.group);
    }
    this.policeUnits = [];
    this.speechBubbles = this.speechBubbles.filter((b) => b.targetType !== 'police');
  }

  private emitPoliceEscape(secLeft: number | null): void {
    if (this.lastEscapeSec === secLeft) return;
    this.lastEscapeSec = secLeft;
    this.callbacks.onPoliceEscapeProgress?.(secLeft);
  }

  private clearStreetEvent(scheduleNext = true): void {
    if (this.streetEvent) {
      this.scene.remove(this.streetEvent.thief.rig.group);
      this.streetEvent.thief.rig.animator?.dispose();
      for (const off of this.streetEvent.officers) {
        this.scene.remove(off.rig.group);
        off.rig.animator?.dispose();
      }
      this.streetEvent = null;
      this.speechBubbles = this.speechBubbles.filter(
        (b) => b.targetType !== 'street_thief' && b.targetType !== 'street_police'
      );
      this.callbacks.onStreetEventChange?.(null);
    }
    if (scheduleNext) {
      this.nextStreetEventAt = performance.now() + 45000 + Math.random() * 45000;
    }
  }

  private spawnStreetEvent(nowMs: number): void {
    if (this.streetEvent || this.isInsideAnyInterior() || this.wantedLevel > 0) {
      return;
    }
    // Choose a nearby road corridor so the chase stays cleanly visible & navigable
    let bestRoad: (typeof ROADS)[number] | null = null;
    let bestScore = Infinity;
    for (const r of ROADS) {
      const horiz = r.w > r.h;
      const clampedX = horiz ? Math.max(r.x + 180, Math.min(r.x + r.w - 180, this.localX)) : r.x + r.w / 2;
      const clampedY = horiz ? r.y + r.h / 2 : Math.max(r.y + 180, Math.min(r.y + r.h - 180, this.localY));
      const d = Math.hypot(clampedX - this.localX, clampedY - this.localY);
      if (d < 900 && d < bestScore) {
        bestScore = d;
        bestRoad = r;
      }
    }
    if (!bestRoad) {
      this.nextStreetEventAt = nowMs + 25000;
      return;
    }

    const axis: 'h' | 'v' = bestRoad.w > bestRoad.h ? 'h' : 'v';
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const laneOffset = dir === 1 ? 26 : -26;
    const startX =
      axis === 'h'
        ? Math.max(bestRoad.x + 140, Math.min(bestRoad.x + bestRoad.w - 140, this.localX - dir * 180))
        : bestRoad.x + bestRoad.w / 2 + laneOffset;
    const startY =
      axis === 'v'
        ? Math.max(bestRoad.y + 140, Math.min(bestRoad.y + bestRoad.h - 140, this.localY - dir * 180))
        : bestRoad.y + bestRoad.h / 2 + laneOffset;
    const angle = axis === 'h' ? (dir === 1 ? 0 : Math.PI) : dir === 1 ? Math.PI / 2 : -Math.PI / 2;

    // 1) Copet / Maling NPC reusing character rig
    const thiefRig = this.createCharacterRig('male', 'pemda', 'kasual_mall', false, 'COPET', false, {
      hairStyle: 'belah_tengah',
      hairColor: '#1a1d24',
      shirtColor: '#1f2937',
      pantsColor: '#111827',
    }, { isOfficialAsn: false });

    // Small snatched bag prop attached to right hand area
    const bagMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.22, 0.16),
      new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.72, metalness: 0.05 })
    );
    bagMesh.position.set(0.28, 0.96, 0.22);
    thiefRig.group.add(bagMesh);
    thiefRig.group.position.set(wx(startX), 0, wz(startY));
    thiefRig.group.rotation.y = -angle;
    this.scene.add(thiefRig.group);

    // 2) Spawn 1-2 chasing Police NPCs reusing existing police rig & tiny blinking sirens
    const numPolice = Math.random() < 0.55 ? 2 : 1;
    const officers: Array<{
      rig: CharacterRig;
      beaconL: THREE.Mesh;
      beaconR: THREE.Mesh;
      x: number;
      y: number;
      angle: number;
      speed: number;
      offsetLag: number;
      phase: number;
    }> = [];
    for (let i = 0; i < numPolice; i++) {
      const lag = 85 + i * 52;
      const ox = startX - Math.cos(angle) * lag + (i === 1 ? -Math.sin(angle) * 20 : 0);
      const oy = startY - Math.sin(angle) * lag + (i === 1 ? Math.cos(angle) * 20 : 0);
      const rig = this.createCharacterRig('male', 'pemda', 'korpri', false, 'POLISI', false, undefined, {
        isOfficialAsn: false,
        isPolice: true,
      });
      const beaconL = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 6, 6),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      beaconL.position.set(0, 2.32, -0.14);
      const beaconR = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 6, 6),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' })
      );
      beaconR.position.set(0, 2.32, 0.14);
      rig.group.add(beaconL, beaconR);
      rig.group.position.set(wx(ox), 0, wz(oy));
      rig.group.rotation.y = -angle;
      this.scene.add(rig.group);
      officers.push({
        rig,
        beaconL,
        beaconR,
        x: ox,
        y: oy,
        angle,
        speed: 138 - i * 4,
        offsetLag: lag,
        phase: i * Math.PI,
      });
    }

    this.streetEvent = {
      thief: { rig: thiefRig, x: startX, y: startY, angle, speed: 146 },
      officers,
      axis,
      dir,
      startedAt: nowMs,
      maxDurationMs: 28000 + Math.random() * 8000,
      lastBubbleAt: nowMs,
      bubbleStep: 0,
      lastSnapAt: nowMs,
    };

    this.pushSpeechBubble({
      key: 'street_thief:0',
      targetType: 'street_thief',
      text: 'Copet! Copet!',
      durationMs: 3600,
    });
    this.pushSpeechBubble({
      key: 'street_police:0',
      targetType: 'street_police',
      targetId: '0',
      text: 'Tangkap malingnya!',
      durationMs: 3600,
    });
    this.callbacks.onStreetEventChange?.({
      active: true,
      thiefX: startX,
      thiefY: startY,
      label: 'Copet Dikejar Polisi',
    });
  }

  private updateStreetEvent(dt: number, nowMs: number): void {
    if (this.isInsideAnyInterior() || this.wantedLevel > 0) {
      if (this.streetEvent) this.clearStreetEvent(true);
      return;
    }

    if (!this.streetEvent) {
      if (this.nextStreetEventAt === 0) {
        this.nextStreetEventAt = nowMs + 22000;
      } else if (nowMs >= this.nextStreetEventAt) {
        this.spawnStreetEvent(nowMs);
      }
      return;
    }

    const ev = this.streetEvent;
    const t = ev.thief;
    const step = t.speed * dt;
    const nx = t.x + Math.cos(t.angle) * step;
    const ny = t.y + Math.sin(t.angle) * step;

    if (canMoveTo(nx, ny, 14) && nx > 150 && nx < SEA_SHORE_X - 90 && ny > 140 && ny < WORLD_HEIGHT - 140) {
      t.x = nx;
      t.y = ny;
    } else {
      // Turn around cleanly when reaching road boundary or obstacle
      t.angle += Math.PI;
    }
    t.rig.group.position.set(wx(t.x), 0, wz(t.y));
    t.rig.group.rotation.y = -t.angle;
    t.rig.animator?.updateLocomotion(dt, t.speed, 0, false);

    // Chasing police officers with blinking sirens & running animation
    for (let i = 0; i < ev.officers.length; i++) {
      const off = ev.officers[i];
      const dx = t.x - off.x;
      const dy = t.y - off.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        const targetAng = Math.atan2(dy, dx);
        off.angle = lerpAngle(off.angle, targetAng, Math.min(1, dt * 6));
        const ox = off.x + Math.cos(off.angle) * off.speed * dt;
        const oy = off.y + Math.sin(off.angle) * off.speed * dt;
        if (canMoveTo(ox, off.y, 13)) off.x = ox;
        if (canMoveTo(off.x, oy, 13)) off.y = oy;
      }
      off.rig.group.position.set(wx(off.x), 0, wz(off.y));
      off.rig.group.rotation.y = -off.angle;
      off.rig.animator?.updateLocomotion(dt, off.speed, 0, false);
      const blink = Math.sin(this.elapsed * 16 + off.phase) > 0;
      off.beaconL.visible = blink;
      off.beaconR.visible = !blink;
    }

    // Periodic dramatic speech bubbles while near player
    const distPlayer = Math.hypot(t.x - this.localX, t.y - this.localY);
    if (distPlayer < 650 && nowMs - ev.lastBubbleAt > 5600) {
      ev.lastBubbleAt = nowMs;
      ev.bubbleStep += 1;
      const thiefLines = ['Copet! Copet!', 'Jangan kejar woi!', 'Minggir!'];
      const policeLines = ['Tangkap malingnya!', 'Berhenti! Polisi!', 'Warga, tolong hadang!'];
      this.pushSpeechBubble({
        key: 'street_thief:0',
        targetType: 'street_thief',
        text: thiefLines[ev.bubbleStep % thiefLines.length],
        durationMs: 3200,
      });
      this.pushSpeechBubble({
        key: 'street_police:0',
        targetType: 'street_police',
        targetId: '0',
        text: policeLines[ev.bubbleStep % policeLines.length],
        durationMs: 3200,
      });
    }

    if (nowMs - ev.lastSnapAt > 600) {
      ev.lastSnapAt = nowMs;
      this.callbacks.onStreetEventChange?.({
        active: true,
        thiefX: t.x,
        thiefY: t.y,
        label: 'Copet Dikejar Polisi',
      });
    }

    // Despawn cleanly if timeout reached or thief moved far out of player range
    if (nowMs - ev.startedAt >= ev.maxDurationMs || distPlayer > 1100) {
      this.clearStreetEvent(true);
    }
  }

  private tryCatchStreetThief(): boolean {
    if (!this.streetEvent || this.isInsideAnyInterior()) {
      return false;
    }
    const d = Math.hypot(this.streetEvent.thief.x - this.localX, this.streetEvent.thief.y - this.localY);
    if (d > 82) return false;
    if (!this.currentVehicleId) {
      this.playerRig.animator?.playOneShot('interact', 0.1);
    }
    this.clearStreetEvent(true);
    this.setLocalChatBubble('Dapat! Copet berhasil diamankan!');
    this.callbacks.onCatchThief?.(75000, 90, 60);
    return true;
  }

  private hasLineOfSight(ax: number, ay: number, bx: number, by: number): boolean {
    const steps = 8;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = ax + (bx - ax) * t;
      const sy = ay + (by - ay) * t;
      if (isInsideBuilding(sx, sy, 4)) return false;
    }
    return true;
  }

  private isRidingMotorcycle(vehicleId: string | null): boolean {
    if (!vehicleId) return false;
    const vr = this.vehicleRigs.get(vehicleId);
    return Boolean(vr && isMotorcycleKind(vr.data.kind));
  }

  public respawnAtPoliceStation(): void {
    this.clearPolice();
    this.activeCrime = null;
    this.crimeBeaconGroup.visible = false;
    this.currentVehicleId = null;
    this.localSpeed = 0;
    this.playerRig.group.visible = true;
    this.playerRig.group.scale.set(1, 1, 1);
    this.localX = 1140;
    this.localY = 1200;
  }

  public getPosition(): { x: number; y: number; angle: number } {
    return { x: this.localX, y: this.localY, angle: this.localAngle };
  }

  public syncWorldInit(clientId: string, players: NetPlayer[], vehicles: NetVehicle[]): void {
    this.myClientId = clientId;
    this.remoteRigs.forEach((r) => this.scene.remove(r.rig.group));
    this.remoteRigs.clear();
    for (const p of players) {
      if (p.clientId !== clientId) this.upsertRemotePlayer(p);
    }
    this.vehicleRigs.forEach((vr) => this.scene.remove(vr.group));
    this.vehicleRigs.clear();
    for (const v of vehicles) {
      this.upsertVehicle(v);
    }
  }

  public upsertRemotePlayer(p: NetPlayer): void {
    if (p.clientId === this.myClientId) return;
    const nextKey = this.makeAppearanceKey(p);
    const existing = this.remoteRigs.get(p.clientId);
    if (existing) {
      const prevKey = this.makeAppearanceKey(existing.data);
      existing.data = p;
      if (prevKey !== nextKey) {
        const pos = existing.rig.group.position.clone();
        const rot = existing.rig.group.rotation.y;
        this.scene.remove(existing.rig.group);
        const rebuilt = this.createCharacterRig(
          p.gender,
          p.agency,
          p.uniformStyle,
          p.hijab,
          `${(AGENCY_MAP[p.agency] || AGENCY_MAP.pemda).shortName} · ${p.name}`,
          false,
          p
        );
        rebuilt.group.position.copy(pos);
        rebuilt.group.rotation.y = rot;
        this.scene.add(rebuilt.group);
        existing.rig = rebuilt;
      }
      const until = p.chatBubbleUntil;
      if (p.chatBubble && typeof until === 'number' && until > Date.now()) {
        const sig = `${until}:${p.chatBubble}`;
        if (this.remoteBubbleSeen.get(p.clientId) !== sig) {
          this.remoteBubbleSeen.set(p.clientId, sig);
          this.pushSpeechBubble({
            key: `remote:${p.clientId}`,
            targetType: 'remote',
            targetId: p.clientId,
            text: p.chatBubble,
            durationMs: Math.max(1800, Math.min(4800, until - Date.now())),
          });
        }
      }
      return;
    }
    const rig = this.createCharacterRig(
      p.gender,
      p.agency,
      p.uniformStyle,
      p.hijab,
      `${(AGENCY_MAP[p.agency] || AGENCY_MAP.pemda).shortName} · ${p.name}`,
      false,
      p
    );
    rig.group.position.set(wx(p.x), 0, wz(p.y));
    rig.group.rotation.y = -p.angle;
    this.scene.add(rig.group);
    this.remoteRigs.set(p.clientId, { rig, data: p, rx: p.x, ry: p.y, ra: p.angle });
    const joinUntil = p.chatBubbleUntil;
    if (p.chatBubble && typeof joinUntil === 'number' && joinUntil > Date.now()) {
      this.remoteBubbleSeen.set(p.clientId, `${joinUntil}:${p.chatBubble}`);
      this.pushSpeechBubble({
        key: `remote:${p.clientId}`,
        targetType: 'remote',
        targetId: p.clientId,
        text: p.chatBubble,
        durationMs: Math.max(1800, Math.min(4800, joinUntil - Date.now())),
      });
    }
  }

  public removeRemotePlayer(clientId: string): void {
    const r = this.remoteRigs.get(clientId);
    if (r) {
      this.scene.remove(r.rig.group);
      this.remoteRigs.delete(clientId);
      this.remoteBubbleSeen.delete(clientId);
      this.speechBubbles = this.speechBubbles.filter((b) => b.key !== `remote:${clientId}`);
    }
  }

  public upsertVehicle(v: NetVehicle): void {
    if (v.driverClientId === this.myClientId && this.currentVehicleId !== v.id) {
      this.currentVehicleId = v.id;
      this.localX = v.x;
      this.localY = v.y;
      this.localAngle = v.angle;
      this.localSpeed = 0;
      const onBike = isMotorcycleKind(v.kind);
      // Keep player rig visible & seated when riding open motorcycles; hide only inside enclosed cars
      this.playerRig.group.visible = onBike;
      this.playerRig.group.scale.set(onBike ? 0.9 : 1, onBike ? 0.9 : 1, onBike ? 0.9 : 1);
      gameAudio.playEnterVehicle();
    } else if (this.currentVehicleId === v.id && v.driverClientId !== this.myClientId) {
      this.currentVehicleId = null;
      this.playerRig.group.visible = true;
      this.playerRig.group.scale.set(1, 1, 1);
    }

    const existing = this.vehicleRigs.get(v.id);
    if (existing) {
      existing.data = v;
      if (v.id === this.currentVehicleId) {
        existing.rx = this.localX;
        existing.ry = this.localY;
        existing.ra = this.localAngle;
      }
      return;
    }

    const built = this.createVehicleMesh(v.kind, v.color, v.isOfficial);
    built.group.position.set(wx(v.x), 0, wz(v.y));
    built.group.rotation.y = -v.angle;
    this.scene.add(built.group);
    this.vehicleRigs.set(v.id, {
      ...built,
      rx: v.x,
      ry: v.y,
      ra: v.angle,
      data: v,
    });
  }

  private pushSpeechBubble(entry: Omit<SpeechBubbleEntry, 'bornAt'>): void {
    const clean = entry.text.trim().slice(0, 96);
    if (!clean) return;
    const bornAt = performance.now();
    const idx = this.speechBubbles.findIndex((b) => b.key === entry.key);
    const next: SpeechBubbleEntry = { ...entry, text: clean, bornAt };
    if (idx >= 0) {
      this.speechBubbles[idx] = next;
    } else {
      this.speechBubbles.push(next);
      if (this.speechBubbles.length > this.bubblePool.length) {
        this.speechBubbles.shift();
      }
    }
  }

  public setLocalChatBubble(text: string): void {
    this.pushSpeechBubble({
      key: 'local',
      targetType: 'local',
      text,
      durationMs: 4200,
    });
  }

  public showNpcBubble(npcId: string, text: string): void {
    this.pushSpeechBubble({
      key: `npc:${npcId}`,
      targetType: 'npc',
      targetId: npcId,
      text,
      durationMs: 4200,
    });
  }

  public showMallVendorBubble(vendorId: string, text: string): void {
    this.pushSpeechBubble({
      key: `mall_vendor:${vendorId}`,
      targetType: 'mall_vendor',
      targetId: vendorId,
      text,
      durationMs: 4200,
    });
  }

  private updateSpeechBubbles(nowMs: number): void {
    if (!this.bubbleOverlayEl || this.bubblePool.length === 0) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.updateMatrixWorld();

    const active: SpeechBubbleEntry[] = [];
    for (const b of this.speechBubbles) {
      if (nowMs - b.bornAt < b.durationMs) active.push(b);
    }
    this.speechBubbles = active;

    const placed: Array<{ sx: number; sy: number }> = [];
    let used = 0;

    for (let i = 0; i < active.length && used < this.bubblePool.length; i++) {
      const b = active[i];
      let valid = false;
      if (b.targetType === 'local') {
        if (this.insideMallF2) {
          _bubbleProj.set(
            MALL_F2_ORIGIN.x + this.mallF2X,
            MALL_F2_ORIGIN.y + 2.55,
            MALL_F2_ORIGIN.z + this.mallF2Z
          );
          valid = true;
        } else if (this.insideMall) {
          _bubbleProj.set(
            MALL_INTERIOR_ORIGIN.x + this.mallX,
            MALL_INTERIOR_ORIGIN.y + 2.55,
            MALL_INTERIOR_ORIGIN.z + this.mallZ
          );
          valid = true;
        } else if (this.insideMpp) {
          _bubbleProj.set(
            MPP_INTERIOR_ORIGIN.x + this.mppX,
            MPP_INTERIOR_ORIGIN.y + 2.55,
            MPP_INTERIOR_ORIGIN.z + this.mppZ
          );
          valid = true;
        } else if (this.insideOffice) {
          _bubbleProj.set(
            OFFICE_INTERIOR_ORIGIN.x + this.officeX,
            OFFICE_INTERIOR_ORIGIN.y + 2.55,
            OFFICE_INTERIOR_ORIGIN.z + this.officeZ
          );
          valid = true;
        } else {
          _bubbleProj.set(
            wx(this.localX),
            this.currentVehicleId ? 2.95 : this.playerJumpY + 2.6,
            wz(this.localY)
          );
          valid = true;
        }
      } else if (b.targetType === 'remote' && b.targetId && !this.insideMall && !this.insideMpp && !this.insideOffice) {
        const rp = this.remoteRigs.get(b.targetId);
        if (rp) {
          _bubbleProj.set(wx(rp.rx), rp.data.vehicleId ? 2.95 : 2.6, wz(rp.ry));
          valid = true;
        }
      } else if (b.targetType === 'npc' && b.targetId && !this.insideMall && !this.insideMpp && !this.insideOffice) {
        const npc = this.cityNpcs.find((n) => n.def.id === b.targetId);
        if (npc) {
          _bubbleProj.set(wx(npc.x), 2.55, wz(npc.y));
          valid = true;
        }
      } else if (b.targetType === 'mall_vendor' && b.targetId && this.insideMall) {
        const mv = MALL_VENDORS.find((v) => v.id === b.targetId);
        if (mv) {
          _bubbleProj.set(
            MALL_INTERIOR_ORIGIN.x + mv.x,
            MALL_INTERIOR_ORIGIN.y + 2.55,
            MALL_INTERIOR_ORIGIN.z + mv.z
          );
          valid = true;
        }
      } else if (b.targetType === 'mpp_officer' && b.targetId && this.insideMpp) {
        const mc = MPP_COUNTERS.find((c) => c.id === b.targetId);
        if (mc) {
          _bubbleProj.set(
            MPP_INTERIOR_ORIGIN.x + mc.x,
            MPP_INTERIOR_ORIGIN.y + 2.55,
            MPP_INTERIOR_ORIGIN.z + mc.z
          );
          valid = true;
        }
      } else if (b.targetType === 'office_coworker' && b.targetId && this.insideOffice && this.officeInterior) {
        const cw = this.officeInterior.getCoworkerById(b.targetId);
        if (cw) {
          _bubbleProj.set(
            OFFICE_INTERIOR_ORIGIN.x + cw.x,
            OFFICE_INTERIOR_ORIGIN.y + 2.55,
            OFFICE_INTERIOR_ORIGIN.z + cw.z
          );
          valid = true;
        }
      } else if (b.targetType === 'police' && !this.insideMall && !this.insideMpp && !this.insideOffice) {
        const idx = Number(b.targetId || 0);
        const pu = this.policeUnits[idx];
        if (pu) {
          _bubbleProj.set(wx(pu.x), pu.mode === 'foot' ? 2.75 : 2.95, wz(pu.y));
          valid = true;
        }
      } else if (b.targetType === 'street_thief' && this.streetEvent && !this.insideMall && !this.insideMpp && !this.insideOffice) {
        _bubbleProj.set(wx(this.streetEvent.thief.x), 2.65, wz(this.streetEvent.thief.y));
        valid = true;
      } else if (b.targetType === 'street_police' && this.streetEvent && !this.insideMall && !this.insideMpp && !this.insideOffice) {
        const idx = Number(b.targetId || 0);
        const off = this.streetEvent.officers[idx];
        if (off) {
          _bubbleProj.set(wx(off.x), 2.75, wz(off.y));
          valid = true;
        }
      }

      if (!valid) continue;
      _bubbleProj.project(this.camera);
      if (_bubbleProj.z < -1 || _bubbleProj.z > 1) continue;

      const sx = (_bubbleProj.x * 0.5 + 0.5) * w;
      let sy = (-_bubbleProj.y * 0.5 + 0.5) * h - 22;
      if (sx < -60 || sx > w + 60 || sy < -40 || sy > h + 20) continue;

      // Clean vertical stack to prevent clipping when speakers stand close together
      for (const p of placed) {
        if (Math.abs(sx - p.sx) < 120 && Math.abs(sy - p.sy) < 34) {
          sy = p.sy - 34;
        }
      }
      placed.push({ sx, sy });

      const age = nowMs - b.bornAt;
      const remain = b.durationMs - age;
      const opacity = remain < 1000 ? Math.max(0, remain / 1000) : Math.min(1, age / 180);

      const el = this.bubblePool[used++];
      el.style.display = 'block';
      el.textContent = b.text;
      el.style.opacity = opacity.toFixed(2);
      el.style.borderColor =
        b.targetType === 'police' || b.targetType === 'street_police'
          ? 'rgba(248,113,113,0.85)'
          : b.targetType === 'street_thief'
            ? 'rgba(251,146,60,0.92)'
            : b.targetType === 'npc' || b.targetType === 'mall_vendor'
              ? 'rgba(52,211,153,0.75)'
              : b.targetType === 'local'
                ? 'rgba(251,191,36,0.85)'
                : 'rgba(148,163,184,0.65)';
      el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) translate(-50%,-100%)`;
    }

    for (let i = used; i < this.bubblePool.length; i++) {
      const el = this.bubblePool[i];
      if (el.style.display !== 'none') el.style.display = 'none';
    }
  }

  public addHornRing(_x: number, _y: number): void {
    gameAudio.playHorn();
  }

  private getActiveInteriorBounds(): {
    origin: THREE.Vector3;
    halfW: number;
    halfD: number;
    wallH: number;
  } | null {
    if (this.insideMall) {
      return { origin: MALL_INTERIOR_ORIGIN, halfW: MALL_HALF_W, halfD: MALL_HALF_D, wallH: 8.4 };
    }
    if (this.insideMpp) {
      return { origin: MPP_INTERIOR_ORIGIN, halfW: MPP_HALF_W, halfD: MPP_HALF_D, wallH: 6.6 };
    }
    if (this.insideOffice) {
      return { origin: OFFICE_INTERIOR_ORIGIN, halfW: OFFICE_HALF_W, halfD: OFFICE_HALF_D, wallH: 6.2 };
    }
    if (this.insideMinimarket) {
      return {
        origin: MINIMARKET_INTERIOR_ORIGIN,
        halfW: MINIMARKET_HALF_W,
        halfD: MINIMARKET_HALF_D,
        wallH: MINIMARKET_WALL_H,
      };
    }
    if (this.insideMasjid) {
      return {
        origin: MASJID_INTERIOR_ORIGIN,
        halfW: MASJID_HALF_W,
        halfD: MASJID_HALF_D,
        wallH: MASJID_WALL_H,
      };
    }
    if (this.insideMallF2) {
      return {
        origin: MALL_F2_ORIGIN,
        halfW: MALL_F2_HALF_W,
        halfD: MALL_F2_HALF_D,
        wallH: MALL_F2_WALL_H,
      };
    }
    if (this.insideKaraoke) {
      return {
        origin: KARAOKE_INTERIOR_ORIGIN,
        halfW: KARAOKE_HALF_W,
        halfD: KARAOKE_HALF_D,
        wallH: KARAOKE_WALL_H,
      };
    }
    return null;
  }

  private isInsideAnyInterior(): boolean {
    return (
      this.insideMall ||
      this.insideMallF2 ||
      this.insideMpp ||
      this.insideOffice ||
      this.insideMinimarket ||
      this.insideMasjid ||
      this.insideKaraoke
    );
  }

  private updateMallF2ProjectedLabels(): void {
    if (!this.mallF2LabelPool.length) return;
    if (!this.insideMallF2 || !this.mallFloor2Interior) {
      for (const el of this.mallF2LabelPool) {
        if (el.style.display !== 'none') el.style.display = 'none';
      }
      return;
    }
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const anchors = this.mallFloor2Interior.getLabelAnchors();
    for (let i = 0; i < this.mallF2LabelPool.length; i++) {
      const el = this.mallF2LabelPool[i];
      const a = anchors[i];
      if (!a) {
        if (el.style.display !== 'none') el.style.display = 'none';
        continue;
      }
      _bubbleProj.set(a.x, a.y, a.z).project(this.camera);
      if (_bubbleProj.z < -1 || _bubbleProj.z > 1) {
        if (el.style.display !== 'none') el.style.display = 'none';
        continue;
      }
      const sx = (_bubbleProj.x * 0.5 + 0.5) * w;
      const sy = (-_bubbleProj.y * 0.5 + 0.5) * h;
      if (sx < -60 || sx > w + 60 || sy < -30 || sy > h + 30) {
        if (el.style.display !== 'none') el.style.display = 'none';
        continue;
      }
      el.style.display = 'block';
      if (el.textContent !== a.text) el.textContent = a.text;
      el.style.borderColor = a.accent;
      el.style.color = '#f8fafc';
      el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) translate(-50%,-50%)`;
    }
  }

  private applyInteriorLighting(origin: THREE.Vector3, wallH: number, halfW = 10): void {
    // Disable outdoor fog, bloom glow, and harsh directional lighting for crisp indoor colors
    this.scene.fog = null;
    this.scene.background = new THREE.Color('#cfd8e3');
    this.scene.environmentIntensity = 0.35;
    this.renderer.toneMappingExposure = 0.96;
    if (this.postProcess) {
      this.postProcess.bloomPass.enabled = false;
    }

    // Balanced indoor ambient + soft neutral hemisphere fill (no blinding whiteout)
    this.interiorAmbient.color.setHex(0xffffff);
    this.interiorAmbient.intensity = 0.55;
    this.interiorAmbient.visible = true;

    this.sunLight.intensity = 0;
    this.sunLight.castShadow = false;

    this.hemiLight.color.setHex(0xf5f5f5);
    this.hemiLight.groundColor.setHex(0xd8d8d8);
    this.hemiLight.intensity = 0.4;

    // Two gentle overhead PointLights evenly spaced inside the room
    const lightY = origin.y + Math.max(2.6, wallH - 0.75);
    const spreadX = Math.max(2.4, Math.min(4.8, halfW * 0.36));

    this.interiorLight.color.setHex(0xfffaf0);
    this.interiorLight.distance = 18;
    this.interiorLight.decay = 1.2;
    this.interiorLight.position.set(origin.x - spreadX, lightY, origin.z - 0.4);
    this.interiorLight.intensity = 0.8;
    this.interiorLight.visible = true;

    this.interiorFillLightA.color.setHex(0xfffaf0);
    this.interiorFillLightA.distance = 18;
    this.interiorFillLightA.decay = 1.2;
    this.interiorFillLightA.position.set(origin.x + spreadX, lightY, origin.z + 0.4);
    this.interiorFillLightA.intensity = 0.8;
    this.interiorFillLightA.visible = true;

    this.interiorFillLightB.visible = false;
    this.interiorFillLightB.intensity = 0;
  }

  private hideOutdoorForInterior(): void {
    this.renderer.shadowMap.enabled = false;
    this.sunLight.castShadow = false;
    if (this.skySystem) this.skySystem.mesh.visible = false;
    if (this.puddleSystem) this.puddleSystem.group.visible = false;
    if (this.rainLines) this.rainLines.visible = false;
    if (this.rainRipples) this.rainRipples.mesh.visible = false;
    if (this.playerRig.labelSprite) this.playerRig.labelSprite.visible = false;
  }

  private restoreOutdoorView(): void {
    const shadowsOn = !this.isSoftwareGl && this.graphicsQuality !== 'low';
    this.scene.fog = this.fog;
    this.renderer.toneMappingExposure = 1.02;
    if (this.postProcess) {
      this.postProcess.bloomPass.enabled = this.graphicsQuality !== 'low';
    }
    this.interiorAmbient.visible = false;
    this.interiorAmbient.intensity = 0;
    this.interiorLight.visible = false;
    this.interiorLight.intensity = 0;
    this.interiorFillLightA.visible = false;
    this.interiorFillLightA.intensity = 0;
    this.interiorFillLightB.visible = false;
    this.interiorFillLightB.intensity = 0;
    if (this.playerRig.labelSprite) this.playerRig.labelSprite.visible = true;

    this.camera.near = 0.5;
    this.camera.fov = 54;
    this.camera.updateProjectionMatrix();

    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;
    if (this.skySystem) this.skySystem.mesh.visible = true;
    if (this.puddleSystem) this.puddleSystem.group.visible = true;
    if (this.rainLines) {
      this.rainLines.visible = this.worldEvent.kind === 'banjir_rob' && this.graphicsQuality !== 'low';
    }
    if (this.rainRipples) {
      this.rainRipples.mesh.visible = this.worldEvent.kind === 'banjir_rob' && this.graphicsQuality !== 'low';
    }

    this.applyLighting();

    const px = wx(this.localX);
    const pz = wz(this.localY);
    this.playerRig.group.visible = true;
    this.playerRig.group.scale.set(1, 1, 1);
    this.playerRig.group.position.set(px, 0, pz);
    this.playerRig.group.rotation.y = -this.localAngle;

    this.camPosCurrent.set(px, 4.8, pz + 10.5);
    this.camLookCurrent.set(px, 1.75, pz);
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
    this.camera.updateMatrixWorld();

    const dist = getDistrictName(this.localX, this.localY);
    this.lastDistrict = dist;
    this.callbacks.onDistrictChange(dist);
    this.emitInteractionHints(true);
  }

  public isInsideMall(): boolean {
    return this.insideMall || this.insideMallF2;
  }

  public enterMallF2(): void {
    if (!this.mallFloor2Interior || this.insideMallF2) return;
    if (this.insideMall && this.mallInterior) {
      this.mallInterior.group.visible = false;
      this.insideMall = false;
    } else if (this.isInsideAnyInterior() || this.currentVehicleId) {
      return;
    } else {
      this.savedOutdoorPos = { x: this.localX, y: this.localY, angle: this.localAngle };
    }
    this.insideMallF2 = true;
    this.mallF2X = MALL_F2_SPAWN_POS.x;
    this.mallF2Z = MALL_F2_SPAWN_POS.z;
    this.mallF2Angle = MALL_F2_SPAWN_POS.angle;
    this.lastPlayerAngle = this.mallF2Angle;
    this.localSpeed = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.24;

    this.mallFloor2Interior.group.visible = true;
    this.hideOutdoorForInterior();
    const bounds = {
      origin: MALL_F2_ORIGIN,
      halfW: MALL_F2_HALF_W,
      halfD: MALL_F2_HALF_D,
      wallH: MALL_F2_WALL_H,
    };
    this.applyInteriorLighting(bounds.origin, bounds.wallH, bounds.halfW);

    const wxIn = MALL_F2_ORIGIN.x + this.mallF2X;
    const wyIn = MALL_F2_ORIGIN.y;
    const wzIn = MALL_F2_ORIGIN.z + this.mallF2Z;
    this.playerRig.group.visible = true;
    this.playerRig.group.scale.set(1, 1, 1);
    this.playerRig.group.position.set(wxIn, wyIn, wzIn);
    this.playerRig.group.rotation.y = -this.mallF2Angle;
    this.snapInteriorCamera(wxIn, wyIn, wzIn, bounds);
    // Keep player's own 3D nameplate hidden inside Floor 2 to avoid close-camera overlap
    if (this.playerRig.labelSprite) this.playerRig.labelSprite.visible = false;

    this.lastDistrict = 'Mall Indramayu · Lantai 2';
    this.callbacks.onDistrictChange('Mall Indramayu · Lantai 2');
    this.emitInteractionHints(true);
    this.callbacks.onSpeedChange(0, null);
  }

  public exitMallF2ToGround(): void {
    if (!this.insideMallF2 || !this.mallFloor2Interior || !this.mallInterior) return;
    this.insideMallF2 = false;
    this.mallFloor2Interior.group.visible = false;
    this.updateMallF2ProjectedLabels();
    if (this.playerRig.labelSprite) this.playerRig.labelSprite.visible = true;

    this.insideMall = true;
    this.mallX = MALL_ESCALATOR_UP_POS.x;
    this.mallZ = MALL_ESCALATOR_UP_POS.z + 2.4;
    this.mallAngle = Math.PI / 2; // face +Z back toward atrium
    this.lastPlayerAngle = this.mallAngle;
    this.localSpeed = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.26;

    this.mallInterior.group.visible = true;
    const bounds = { origin: MALL_INTERIOR_ORIGIN, halfW: MALL_HALF_W, halfD: MALL_HALF_D, wallH: 8.4 };
    this.applyInteriorLighting(bounds.origin, bounds.wallH, bounds.halfW);

    const wxIn = MALL_INTERIOR_ORIGIN.x + this.mallX;
    const wyIn = MALL_INTERIOR_ORIGIN.y;
    const wzIn = MALL_INTERIOR_ORIGIN.z + this.mallZ;
    this.playerRig.group.position.set(wxIn, wyIn, wzIn);
    this.playerRig.group.rotation.y = -this.mallAngle;
    this.snapInteriorCamera(wxIn, wyIn, wzIn, bounds);

    this.lastDistrict = 'Mall Indramayu';
    this.callbacks.onDistrictChange('Mall Indramayu');
    this.emitInteractionHints(true);
    this.callbacks.onSpeedChange(0, null);
  }

  public enterMall(): void {
    if (this.isInsideAnyInterior() || !this.mallInterior) {
      return;
    }
    if (this.currentVehicleId) return;

    this.savedOutdoorPos = { x: this.localX, y: this.localY, angle: this.localAngle };
    this.insideMall = true;
    this.mallX = MALL_SPAWN_POS.x;
    this.mallZ = MALL_SPAWN_POS.z;
    this.mallAngle = MALL_SPAWN_POS.angle;
    this.lastPlayerAngle = this.mallAngle;
    this.localSpeed = 0;
    this.playerJumpY = 0;
    this.playerJumpVel = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.26;

    // Show interior & hide outdoor weather/sky/shadows to keep indoor frame rate crisp
    this.mallInterior.group.visible = true;
    this.hideOutdoorForInterior();
    const bounds = { origin: MALL_INTERIOR_ORIGIN, halfW: MALL_HALF_W, halfD: MALL_HALF_D, wallH: 8.4 };
    this.applyInteriorLighting(bounds.origin, bounds.wallH, bounds.halfW);

    const wxIn = MALL_INTERIOR_ORIGIN.x + this.mallX;
    const wyIn = MALL_INTERIOR_ORIGIN.y;
    const wzIn = MALL_INTERIOR_ORIGIN.z + this.mallZ;
    this.playerRig.group.visible = true;
    this.playerRig.group.scale.set(1, 1, 1);
    this.playerRig.group.position.set(wxIn, wyIn, wzIn);
    this.playerRig.group.rotation.y = -this.mallAngle;
    this.snapInteriorCamera(wxIn, wyIn, wzIn, bounds);

    this.lastDistrict = 'Mall Indramayu';
    this.callbacks.onDistrictChange('Mall Indramayu');
    this.emitInteractionHints(true);
    this.callbacks.onSpeedChange(0, null);
  }

  public exitMall(): void {
    if (!this.insideMall || !this.mallInterior) return;
    this.insideMall = false;
    this.mallInterior.group.visible = false;

    this.localX = this.savedOutdoorPos.x;
    this.localY = this.savedOutdoorPos.y;
    this.localAngle = this.savedOutdoorPos.angle;
    this.localSpeed = 0;
    this.playerJumpY = 0;
    this.playerJumpVel = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.34;
    this.restoreOutdoorView();
  }

  public isInsideMpp(): boolean {
    return this.insideMpp;
  }

  public enterMpp(): void {
    if (this.insideMpp || this.insideMall || this.insideOffice || !this.mppInterior || this.currentVehicleId) return;
    this.savedMppOutdoorPos = { x: this.localX, y: this.localY, angle: this.localAngle };
    this.insideMpp = true;
    this.mppX = MPP_SPAWN_POS.x;
    this.mppZ = MPP_SPAWN_POS.z;
    this.mppAngle = MPP_SPAWN_POS.angle;
    this.lastPlayerAngle = this.mppAngle;
    this.localSpeed = 0;
    this.playerJumpY = 0;
    this.playerJumpVel = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.26;

    this.mppInterior.group.visible = true;
    this.hideOutdoorForInterior();
    const bounds = { origin: MPP_INTERIOR_ORIGIN, halfW: MPP_HALF_W, halfD: MPP_HALF_D, wallH: 6.6 };
    this.applyInteriorLighting(bounds.origin, bounds.wallH, bounds.halfW);

    const wxIn = MPP_INTERIOR_ORIGIN.x + this.mppX;
    const wyIn = MPP_INTERIOR_ORIGIN.y;
    const wzIn = MPP_INTERIOR_ORIGIN.z + this.mppZ;
    this.playerRig.group.visible = true;
    this.playerRig.group.scale.set(1, 1, 1);
    this.playerRig.group.position.set(wxIn, wyIn, wzIn);
    this.playerRig.group.rotation.y = -this.mppAngle;
    this.snapInteriorCamera(wxIn, wyIn, wzIn, bounds);

    this.lastDistrict = 'Mall Pelayanan Publik';
    this.callbacks.onDistrictChange('Mall Pelayanan Publik');
    this.emitInteractionHints(true);
    this.callbacks.onSpeedChange(0, null);
  }

  public exitMpp(): void {
    if (!this.insideMpp || !this.mppInterior) return;
    this.insideMpp = false;
    this.mppInterior.group.visible = false;

    this.localX = this.savedMppOutdoorPos.x;
    this.localY = this.savedMppOutdoorPos.y;
    this.localAngle = this.savedMppOutdoorPos.angle;
    this.localSpeed = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.34;
    this.restoreOutdoorView();
  }

  public showMppOfficerBubble(counterId: string, text: string): void {
    this.pushSpeechBubble({
      key: `mpp:${counterId}`,
      targetType: 'mpp_officer',
      targetId: counterId,
      text,
      durationMs: 3600,
    });
  }

  public isInsideOffice(): boolean {
    return this.insideOffice;
  }

  public getActiveOfficeId(): WorkplaceInteriorId | null {
    return this.activeOfficeId;
  }

  public enterOffice(workplaceId: WorkplaceInteriorId): void {
    if (this.insideOffice || this.insideMall || this.insideMpp || !this.officeInterior || this.currentVehicleId) return;
    this.savedOfficeOutdoorPos = { x: this.localX, y: this.localY, angle: this.localAngle };
    this.insideOffice = true;
    this.activeOfficeId = workplaceId;
    this.officeX = OFFICE_SPAWN_POS.x;
    this.officeZ = OFFICE_SPAWN_POS.z;
    this.officeAngle = OFFICE_SPAWN_POS.angle;
    this.lastPlayerAngle = this.officeAngle;
    this.localSpeed = 0;
    this.playerJumpY = 0;
    this.playerJumpVel = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.26;

    this.officeInterior.configure(workplaceId);
    this.officeInterior.group.visible = true;
    this.hideOutdoorForInterior();
    const bounds = { origin: OFFICE_INTERIOR_ORIGIN, halfW: OFFICE_HALF_W, halfD: OFFICE_HALF_D, wallH: 6.2 };
    this.applyInteriorLighting(bounds.origin, bounds.wallH, bounds.halfW);

    const wxIn = OFFICE_INTERIOR_ORIGIN.x + this.officeX;
    const wyIn = OFFICE_INTERIOR_ORIGIN.y;
    const wzIn = OFFICE_INTERIOR_ORIGIN.z + this.officeZ;
    this.playerRig.group.visible = true;
    this.playerRig.group.scale.set(1, 1, 1);
    this.playerRig.group.position.set(wxIn, wyIn, wzIn);
    this.playerRig.group.rotation.y = -this.officeAngle;
    this.snapInteriorCamera(wxIn, wyIn, wzIn, bounds);

    const label = workplaceId === 'bank' ? 'Bank BRI Indramayu' : AGENCY_MAP[workplaceId].name;
    this.lastDistrict = label;
    this.callbacks.onDistrictChange(label);
    this.emitInteractionHints(true);
    this.callbacks.onSpeedChange(0, null);
  }

  public exitOffice(): void {
    if (!this.insideOffice || !this.officeInterior) return;
    this.insideOffice = false;
    this.activeOfficeId = null;
    this.officeInterior.group.visible = false;

    this.localX = this.savedOfficeOutdoorPos.x;
    this.localY = this.savedOfficeOutdoorPos.y;
    this.localAngle = this.savedOfficeOutdoorPos.angle;
    this.localSpeed = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.34;
    this.restoreOutdoorView();
  }

  public showOfficeCoworkerBubble(coworkerId: string, text: string): void {
    this.pushSpeechBubble({
      key: `cw:${coworkerId}`,
      targetType: 'office_coworker',
      targetId: coworkerId,
      text,
      durationMs: 3600,
    });
  }

  public enterMinimarket(brand: MinimarketBrandId, name: string): void {
    if (
      this.insideMinimarket ||
      this.insideMasjid ||
      this.insideKaraoke ||
      this.insideMall ||
      this.insideMpp ||
      this.insideOffice ||
      !this.minimarketInterior ||
      this.currentVehicleId
    ) {
      return;
    }
    this.savedMiniOutdoorPos = { x: this.localX, y: this.localY, angle: this.localAngle };
    this.insideMinimarket = true;
    this.activeMinimarketBrand = brand;
    this.activeMinimarketName = name;
    this.miniX = MINIMARKET_SPAWN_POS.x;
    this.miniZ = MINIMARKET_SPAWN_POS.z;
    this.miniAngle = MINIMARKET_SPAWN_POS.angle;
    this.lastPlayerAngle = this.miniAngle;
    this.localSpeed = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.25;

    this.minimarketInterior.setBrand(brand, name);
    this.minimarketInterior.setVisible(true);
    this.hideOutdoorForInterior();
    const bounds = {
      origin: MINIMARKET_INTERIOR_ORIGIN,
      halfW: MINIMARKET_HALF_W,
      halfD: MINIMARKET_HALF_D,
      wallH: MINIMARKET_WALL_H,
    };
    this.applyInteriorLighting(bounds.origin, bounds.wallH, bounds.halfW);

    const wxIn = bounds.origin.x + this.miniX;
    const wyIn = bounds.origin.y;
    const wzIn = bounds.origin.z + this.miniZ;
    this.playerRig.group.visible = true;
    this.playerRig.group.scale.set(1, 1, 1);
    this.playerRig.group.position.set(wxIn, wyIn, wzIn);
    this.playerRig.group.rotation.y = -this.miniAngle;
    this.snapInteriorCamera(wxIn, wyIn, wzIn, bounds);

    this.lastDistrict = name;
    this.callbacks.onDistrictChange(name);
    this.emitInteractionHints(true);
    this.callbacks.onSpeedChange(0, null);
  }

  public exitMinimarket(): void {
    if (!this.insideMinimarket || !this.minimarketInterior) return;
    this.insideMinimarket = false;
    this.minimarketInterior.setVisible(false);
    this.localX = this.savedMiniOutdoorPos.x;
    this.localY = this.savedMiniOutdoorPos.y;
    this.localAngle = this.savedMiniOutdoorPos.angle;
    this.localSpeed = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.34;
    this.restoreOutdoorView();
  }

  public enterMasjid(name: string): void {
    if (
      this.insideMasjid ||
      this.insideKaraoke ||
      this.insideMinimarket ||
      this.insideMall ||
      this.insideMpp ||
      this.insideOffice ||
      !this.masjidInterior ||
      this.currentVehicleId
    ) {
      return;
    }
    this.savedMasjidOutdoorPos = { x: this.localX, y: this.localY, angle: this.localAngle };
    this.insideMasjid = true;
    this.activeMasjidName = name;
    this.masjidX = MASJID_SPAWN_POS.x;
    this.masjidZ = MASJID_SPAWN_POS.z;
    this.masjidAngle = MASJID_SPAWN_POS.angle;
    this.lastPlayerAngle = this.masjidAngle;
    this.localSpeed = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.25;

    this.masjidInterior.setTitle(name);
    this.masjidInterior.setVisible(true);
    this.hideOutdoorForInterior();
    const bounds = {
      origin: MASJID_INTERIOR_ORIGIN,
      halfW: MASJID_HALF_W,
      halfD: MASJID_HALF_D,
      wallH: MASJID_WALL_H,
    };
    this.applyInteriorLighting(bounds.origin, bounds.wallH, bounds.halfW);

    const wxIn = bounds.origin.x + this.masjidX;
    const wyIn = bounds.origin.y;
    const wzIn = bounds.origin.z + this.masjidZ;
    this.playerRig.group.visible = true;
    this.playerRig.group.scale.set(1, 1, 1);
    this.playerRig.group.position.set(wxIn, wyIn, wzIn);
    this.playerRig.group.rotation.y = -this.masjidAngle;
    this.snapInteriorCamera(wxIn, wyIn, wzIn, bounds);

    this.lastDistrict = name;
    this.callbacks.onDistrictChange(name);
    this.emitInteractionHints(true);
    this.callbacks.onSpeedChange(0, null);
  }

  public exitMasjid(): void {
    if (!this.insideMasjid || !this.masjidInterior) return;
    this.insideMasjid = false;
    this.masjidInterior.setVisible(false);
    this.prayerAnimTimer = 0;
    this.localX = this.savedMasjidOutdoorPos.x;
    this.localY = this.savedMasjidOutdoorPos.y;
    this.localAngle = this.savedMasjidOutdoorPos.angle;
    this.localSpeed = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.34;
    this.restoreOutdoorView();
  }

  public enterKaraoke(karaokeId: string, name: string): void {
    if (
      this.insideKaraoke ||
      this.insideMasjid ||
      this.insideMinimarket ||
      this.insideMall ||
      this.insideMpp ||
      this.insideOffice ||
      !this.karaokeInterior ||
      this.currentVehicleId
    ) {
      return;
    }
    this.savedKaraokeOutdoorPos = { x: this.localX, y: this.localY, angle: this.localAngle };
    this.insideKaraoke = true;
    this.activeKaraokeId = karaokeId;
    this.activeKaraokeName = name;
    this.karaokeX = KARAOKE_SPAWN_POS.x;
    this.karaokeZ = KARAOKE_SPAWN_POS.z;
    this.karaokeAngle = KARAOKE_SPAWN_POS.angle;
    this.lastPlayerAngle = this.karaokeAngle;
    this.localSpeed = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.25;

    this.karaokeInterior.clearBooking();
    this.karaokeInterior.setVenue(karaokeId, name);
    this.karaokeInterior.setVisible(true);
    this.hideOutdoorForInterior();
    const bounds = {
      origin: KARAOKE_INTERIOR_ORIGIN,
      halfW: KARAOKE_HALF_W,
      halfD: KARAOKE_HALF_D,
      wallH: KARAOKE_WALL_H,
    };
    this.applyInteriorLighting(bounds.origin, bounds.wallH, bounds.halfW);

    const wxIn = bounds.origin.x + this.karaokeX;
    const wyIn = bounds.origin.y;
    const wzIn = bounds.origin.z + this.karaokeZ;
    this.playerRig.group.visible = true;
    this.playerRig.group.scale.set(1, 1, 1);
    this.playerRig.group.position.set(wxIn, wyIn, wzIn);
    this.playerRig.group.rotation.y = -this.karaokeAngle;
    this.snapInteriorCamera(wxIn, wyIn, wzIn, bounds);

    this.lastDistrict = name;
    this.callbacks.onDistrictChange(name);
    this.emitInteractionHints(true);
    this.callbacks.onSpeedChange(0, null);
  }

  public exitKaraoke(): void {
    if (!this.insideKaraoke || !this.karaokeInterior) return;
    this.insideKaraoke = false;
    this.karaokeSingTimer = 0;
    this.karaokeInterior.clearBooking();
    this.karaokeInterior.setVisible(false);
    this.localX = this.savedKaraokeOutdoorPos.x;
    this.localY = this.savedKaraokeOutdoorPos.y;
    this.localAngle = this.savedKaraokeOutdoorPos.angle;
    this.localSpeed = 0;
    this.orbitYawOffset = 0;
    this.orbitPitch = 0.34;
    this.restoreOutdoorView();
  }

  public applyKaraokeBooking(booking: KaraokeRoomBookingState): void {
    if (!this.karaokeInterior || !this.insideKaraoke) return;
    this.karaokeInterior.applyBooking(booking);
    const spot = this.karaokeInterior.getRoomSingSpot(booking.roomId);
    this.karaokeX = spot.x;
    this.karaokeZ = spot.z;
    this.karaokeAngle = spot.angle;
    this.karaokeSingTimer = 3.0;
    this.emitInteractionHints(true);
  }

  public triggerKaraokeSingVisual(): void {
    this.karaokeSingTimer = 3.0;
    this.karaokeInterior?.triggerSingPulse();
    this.playerRig.animator?.playOneShot('interact', 0.1);
  }

  public triggerWudhuVisual(): void {
    this.masjidInterior?.triggerWudhuRipple();
    this.playerRig.animator?.playOneShot('interact', 0.1);
  }

  public triggerPrayerVisual(): void {
    this.prayerAnimTimer = 3.2;
    this.reduceWantedTension();
  }

  public reduceWantedTension(): void {
    if (this.wantedLevel > 0) {
      this.wantedLevel = Math.max(0, this.wantedLevel - 1);
      if (this.wantedLevel === 0) {
        this.clearPolice();
      }
    }
  }

  public teleportPlayerTo(x: number, y: number): void {
    if (this.insideMallF2) {
      this.insideMallF2 = false;
      if (this.mallFloor2Interior) this.mallFloor2Interior.group.visible = false;
      this.updateMallF2ProjectedLabels();
      if (this.playerRig.labelSprite) this.playerRig.labelSprite.visible = true;
      this.restoreOutdoorView();
    }
    if (this.insideMall) this.exitMall();
    if (this.insideMpp) this.exitMpp();
    if (this.insideOffice) this.exitOffice();
    if (this.insideMinimarket) this.exitMinimarket();
    if (this.insideMasjid) this.exitMasjid();
    if (this.insideKaraoke) this.exitKaraoke();
    this.localX = x;
    this.localY = y;
    this.localSpeed = 0;
  }

  private renderPropertySignCanvas(p: PropertyDef, owner?: OwnedPropertyRecord): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    if (owner) {
      ctx.fillStyle = owner.isPlayer ? '#065f46' : '#1e293b';
      ctx.fillRect(0, 0, 512, 192);
      ctx.strokeStyle = owner.isPlayer ? '#34d399' : '#94a3b8';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, 496, 176);
      ctx.fillStyle = owner.isPlayer ? '#a7f3d0' : '#cbd5e1';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.kind === 'land' ? 'TANAH KAVLING · TERJUAL' : 'RUMAH · TERJUAL', 256, 56);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(`MILIK: ${owner.ownerName.slice(0, 18)}`, 256, 114);
      ctx.fillStyle = '#fde047';
      ctx.font = '600 20px sans-serif';
      ctx.fillText(owner.isPlayer ? '[F] Istirahat / Kelola' : p.name, 256, 158);
    } else {
      ctx.fillStyle = p.kind === 'land' ? '#b45309' : '#0284c7';
      ctx.fillRect(0, 0, 512, 192);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, 496, 176);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DIJUAL [F]', 256, 58);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(p.name, 256, 112);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(formatRupiah(p.price), 256, 156);
    }
    return c;
  }

  private buildPropertyPlots(): void {
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const unitPlane = new THREE.PlaneGeometry(1, 1);
    const postMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6 });
    const stakeMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 });
    const grassPlotMat = new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.95 });
    const doorMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.72 });
    const winMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.2, metalness: 0.3 });

    for (const p of PROPERTY_LISTINGS) {
      const grp = new THREE.Group();
      const cx = wx(p.x + p.w / 2);
      const cz = wz(p.y + p.h / 2);
      const pw = p.w * SCALE;
      const pd = p.h * SCALE;
      grp.position.set(cx, 0, cz);

      if (p.kind === 'land') {
        // Cleared flat kavling plot + low wooden boundary stakes
        const pad = new THREE.Mesh(unitBox, grassPlotMat);
        pad.scale.set(pw * 0.96, 0.08, pd * 0.96);
        pad.position.y = 0.04;
        grp.add(pad);

        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const stake = new THREE.Mesh(unitBox, stakeMat);
            stake.scale.set(0.18, 0.95, 0.18);
            stake.position.set(sx * pw * 0.44, 0.475, sz * pd * 0.44);
            grp.add(stake);
          }
        }
        // Subtle perimeter rails
        const railF = new THREE.Mesh(unitBox, stakeMat);
        railF.scale.set(pw * 0.88, 0.08, 0.08);
        railF.position.set(0, 0.72, pd * 0.44);
        const railB = railF.clone();
        railB.position.z = -pd * 0.44;
        grp.add(railF, railB);
      } else {
        // Cozy ready-made house (Rumah Jadi)
        const wallMat = new THREE.MeshStandardMaterial({ color: p.wallColor, roughness: 0.8 });
        const roofMat = new THREE.MeshStandardMaterial({ color: p.roofColor, roughness: 0.65 });
        const house = new THREE.Mesh(unitBox, wallMat);
        house.scale.set(pw * 0.78, 3.3, pd * 0.72);
        house.position.set(0, 1.65, -0.35);
        house.castShadow = !this.isSoftwareGl;
        house.receiveShadow = !this.isSoftwareGl;

        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(Math.max(pw, pd) * 0.62, 2.35, 4),
          roofMat
        );
        roof.rotation.y = Math.PI / 4;
        roof.scale.set(1.0, 1.0, pd / pw);
        roof.position.set(0, 4.45, -0.35);
        roof.castShadow = !this.isSoftwareGl;

        const door = new THREE.Mesh(unitBox, doorMat);
        door.scale.set(1.0, 2.0, 0.14);
        door.position.set(0, 1.0, pd * 0.36 - 0.3);

        const winL = new THREE.Mesh(unitBox, winMat);
        winL.scale.set(1.0, 0.95, 0.12);
        winL.position.set(-pw * 0.22, 1.75, pd * 0.36 - 0.3);
        const winR = winL.clone();
        winR.position.x = pw * 0.22;

        grp.add(house, roof, door, winL, winR);
      }

      // Signboard post at front edge facing viewer/road
      const signPost = new THREE.Mesh(unitBox, postMat);
      signPost.scale.set(0.16, 2.35, 0.16);
      signPost.position.set(pw * 0.3, 1.175, pd * 0.45);
      const tex = new THREE.CanvasTexture(this.renderPropertySignCanvas(p, this.propertyOwners[p.id]));
      tex.colorSpace = THREE.SRGBColorSpace;
      const signMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      this.propertySignMats.set(p.id, signMat);

      const board = new THREE.Mesh(unitPlane, signMat);
      board.scale.set(3.2, 1.2, 1);
      board.position.set(pw * 0.3, 2.35, pd * 0.46);
      grp.add(signPost, board);

      this.scene.add(grp);
    }
  }

  public updatePropertyOwners(owners: Record<string, OwnedPropertyRecord>): void {
    this.propertyOwners = owners;
    for (const p of PROPERTY_LISTINGS) {
      const mat = this.propertySignMats.get(p.id);
      if (!mat) continue;
      const nextTex = new THREE.CanvasTexture(this.renderPropertySignCanvas(p, owners[p.id]));
      nextTex.colorSpace = THREE.SRGBColorSpace;
      if (mat.map) mat.map.dispose();
      mat.map = nextTex;
      mat.needsUpdate = true;
    }
  }

  public triggerInteract(): void {
    const hints = this.computeInteractionHints();
    this.triggerAction(hints[0]?.key || 'E');
  }

  public triggerAction(actionKey: ActionKey): void {
    if (this.inputLocked) return;

    // 0a. Mall Indramayu 2nd Floor escalator down [E] & zones [F]
    if (this.insideMallF2 && this.mallFloor2Interior) {
      if (actionKey === 'E' && this.mallFloor2Interior.isNearEscalator(this.mallF2X, this.mallF2Z)) {
        if (this.callbacks.onMallFloorTransition) {
          this.callbacks.onMallFloorTransition(1);
        } else {
          this.exitMallF2ToGround();
        }
        return;
      }
      if (actionKey === 'F') {
        const zone = this.mallFloor2Interior.findNearestZone(this.mallF2X, this.mallF2Z);
        if (zone) {
          this.playerRig.animator?.playOneShot('interact', 0.1);
          this.callbacks.onOpenMallF2Zone?.(zone);
          return;
        }
      }
      return;
    }

    // 0. Mall Interior exit door [E], escalator up to 2nd Floor [E] & vendor booths [F]
    if (this.insideMall && this.mallInterior) {
      if (actionKey === 'E' && this.mallInterior.isNearEscalatorUp(this.mallX, this.mallZ)) {
        if (this.callbacks.onMallFloorTransition) {
          this.callbacks.onMallFloorTransition(2);
        } else {
          this.enterMallF2();
        }
        return;
      }
      if (actionKey === 'E' && this.mallInterior.isNearExit(this.mallX, this.mallZ)) {
        if (this.callbacks.onMallTransition) {
          this.callbacks.onMallTransition(false);
        } else {
          this.exitMall();
        }
        return;
      }
      if (actionKey === 'F') {
        const vendor = this.mallInterior.findNearestVendor(this.mallX, this.mallZ);
        if (vendor) {
          this.playerRig.animator?.playOneShot('interact', 0.1);
          this.showMallVendorBubble(vendor.id, `Silakan mampir ke ${vendor.name}!`);
          this.callbacks.onOpenMallVendor?.(vendor);
          return;
        }
      }
      return;
    }

    // 0b. Mall Pelayanan Publik interior exit [E] & service counters [F]
    if (this.insideMpp && this.mppInterior) {
      if (actionKey === 'E' && this.mppInterior.isNearExit(this.mppX, this.mppZ)) {
        if (this.callbacks.onMppTransition) {
          this.callbacks.onMppTransition(false);
        } else {
          this.exitMpp();
        }
        return;
      }
      if (actionKey === 'F') {
        const counter = this.mppInterior.findNearestCounter(this.mppX, this.mppZ);
        if (counter) {
          this.playerRig.animator?.playOneShot('interact', 0.1);
          this.showMppOfficerBubble(counter.id, `Selamat datang di ${counter.name}!`);
          this.callbacks.onOpenMppCounter?.(counter);
          return;
        }
      }
      return;
    }

    // 0c. Shared Workplace / Office Interior exit [E], attendance kiosk / teller / coworkers [F]
    if (this.insideOffice && this.officeInterior && this.activeOfficeId) {
      if (actionKey === 'E' && this.officeInterior.isNearExit(this.officeX, this.officeZ)) {
        if (this.callbacks.onOfficeTransition) {
          this.callbacks.onOfficeTransition(false);
        } else {
          this.exitOffice();
        }
        return;
      }
      if (actionKey === 'F') {
        if (this.officeInterior.isNearAttendance(this.officeX, this.officeZ) && this.activeOfficeId !== 'bank') {
          this.playerRig.animator?.playOneShot('interact', 0.1);
          this.callbacks.onOpenAttendanceStation?.(this.activeOfficeId);
          return;
        }
        if (this.officeInterior.isNearBankTeller(this.officeX, this.officeZ)) {
          this.playerRig.animator?.playOneShot('interact', 0.1);
          this.callbacks.onOpenBankBri?.();
          return;
        }
        const cw = this.officeInterior.findNearestCoworker(this.officeX, this.officeZ);
        if (cw) {
          this.playerRig.animator?.playOneShot('interact', 0.1);
          this.showOfficeCoworkerBubble(cw.id, cw.quote);
          this.callbacks.onOpenCoworker?.(cw);
          return;
        }
      }
      return;
    }

    // 0d. Minimarket Interior exit [E], cashier [F]
    if (this.insideMinimarket && this.minimarketInterior) {
      if (actionKey === 'E' && this.minimarketInterior.isNearExit(this.miniX, this.miniZ)) {
        if (this.callbacks.onMinimarketTransition) {
          this.callbacks.onMinimarketTransition(false);
        } else {
          this.exitMinimarket();
        }
        return;
      }
      if (actionKey === 'F' && this.minimarketInterior.isNearCashier(this.miniX, this.miniZ)) {
        this.playerRig.animator?.playOneShot('interact', 0.1);
        this.callbacks.onOpenShop(this.activeMinimarketBrand);
        return;
      }
      return;
    }

    // 0e. Masjid Interior exit [E], Wudhu & Sholat [F]
    if (this.insideMasjid && this.masjidInterior) {
      if (actionKey === 'E' && this.masjidInterior.isNearExit(this.masjidX, this.masjidZ)) {
        if (this.callbacks.onMasjidTransition) {
          this.callbacks.onMasjidTransition(false);
        } else {
          this.exitMasjid();
        }
        return;
      }
      if (actionKey === 'F') {
        if (this.masjidInterior.isNearWudhu(this.masjidX, this.masjidZ)) {
          this.triggerWudhuVisual();
          this.callbacks.onMasjidWudhu?.();
          return;
        }
        if (this.masjidInterior.isNearPrayerHall(this.masjidX, this.masjidZ)) {
          this.triggerPrayerVisual();
          this.callbacks.onMasjidSholat?.();
          return;
        }
      }
      return;
    }

    // 0f. Karaoke Interior exit [E], Reception Booking & Sing [F]
    if (this.insideKaraoke && this.karaokeInterior) {
      if (actionKey === 'E' && this.karaokeInterior.isNearExit(this.karaokeX, this.karaokeZ)) {
        if (this.callbacks.onKaraokeTransition) {
          this.callbacks.onKaraokeTransition(false);
        } else {
          this.exitKaraoke();
        }
        return;
      }
      if (actionKey === 'F') {
        if (this.karaokeInterior.isNearReception(this.karaokeX, this.karaokeZ)) {
          this.callbacks.onOpenKaraoke?.(this.activeKaraokeId);
          return;
        }
        const nearRoom = this.karaokeInterior.getNearRoomId(this.karaokeX, this.karaokeZ);
        const booking = this.karaokeInterior.getBooking();
        if (nearRoom && booking && booking.roomId === nearRoom) {
          this.triggerKaraokeSingVisual();
          this.callbacks.onKaraokeSing?.(nearRoom);
          return;
        }
        if (nearRoom) {
          this.callbacks.onOpenKaraoke?.(this.activeKaraokeId);
          return;
        }
      }
      return;
    }

    // === [R]: Risky / Illegal / Steal actions ===
    if (actionKey === 'R') {
      if (this.activeCrime) {
        const dist = Math.hypot(this.localX - this.activeCrime.targetX, this.localY - this.activeCrime.targetY);
        if (dist < 110) {
          if (!this.currentVehicleId) this.playerRig.animator?.playOneShot('interact', 0.1);
          const done = this.activeCrime;
          this.activeCrime = null;
          this.crimeBeaconGroup.visible = false;
          this.clearPolice();
          this.callbacks.onCrimeComplete?.(done);
          return;
        }
      }
      if (!this.currentVehicleId) {
        const nearestVeh = this.findNearestVehicle(72);
        if (nearestVeh && !nearestVeh.data.driverClientId) {
          const v = nearestVeh.data;
          if (v.isOfficial && v.agency && v.agency !== this.profile.agency) {
            this.playerRig.animator?.playOneShot('interact', 0.1);
            this.callbacks.onAttemptStealVehicle?.(v, 'other_agency');
            return;
          }
          if (v.isOfficial && getRankByXp(this.profile.xp).level < ESELON_IV_MIN_LEVEL) {
            this.playerRig.animator?.playOneShot('interact', 0.1);
            this.callbacks.onAttemptStealVehicle?.(v, 'below_eselon4');
            return;
          }
        }
      }
      return;
    }

    // === [E]: Enter / Exit doors, buildings, rooms, hiding spots, vehicles ===
    if (actionKey === 'E') {
      if (this.currentVehicleId) {
        const vid = this.currentVehicleId;
        const vr = this.vehicleRigs.get(vid);
        this.currentVehicleId = null;
        this.localSpeed = 0;
        this.playerRig.group.visible = true;
        this.playerRig.group.scale.set(1, 1, 1);

        let exitX = this.localX + Math.cos(this.localAngle - Math.PI / 2) * 34;
        let exitY = this.localY + Math.sin(this.localAngle - Math.PI / 2) * 34;
        if (!canMoveTo(exitX, exitY, 14)) {
          exitX = this.localX + Math.cos(this.localAngle + Math.PI / 2) * 34;
          exitY = this.localY + Math.sin(this.localAngle + Math.PI / 2) * 34;
        }
        if (!canMoveTo(exitX, exitY, 14)) {
          exitX = this.localX;
          exitY = this.localY;
        }

        if (vr) {
          vr.data.driverClientId = null;
          vr.data.x = this.localX;
          vr.data.y = this.localY;
          vr.rx = this.localX;
          vr.ry = this.localY;
          vr.ra = this.localAngle;
        }
        this.localX = exitX;
        this.localY = exitY;
        this.callbacks.onExitVehicle(vid, vr ? vr.rx : exitX, vr ? vr.ry : exitY, this.localAngle);
        return;
      }

      const miniEnt = this.findNearestMinimarketEntrance(84);
      if (miniEnt && this.minimarketInterior) {
        this.playerRig.animator?.playOneShot('interact', 0.1);
        if (this.callbacks.onMinimarketTransition) {
          this.callbacks.onMinimarketTransition(true, miniEnt.shopId, miniEnt.name);
        } else {
          this.enterMinimarket(miniEnt.shopId, miniEnt.name);
        }
        return;
      }

      const masjidEnt = this.findNearestMasjidEntrance(92);
      if (masjidEnt && this.masjidInterior) {
        this.playerRig.animator?.playOneShot('interact', 0.1);
        if (this.callbacks.onMasjidTransition) {
          this.callbacks.onMasjidTransition(true, masjidEnt.name);
        } else {
          this.enterMasjid(masjidEnt.name);
        }
        return;
      }

      const karEnt = this.findNearestKaraoke(92);
      if (karEnt && this.karaokeInterior) {
        this.playerRig.animator?.playOneShot('interact', 0.1);
        if (this.callbacks.onKaraokeTransition) {
          this.callbacks.onKaraokeTransition(true, karEnt.id, karEnt.name);
        } else {
          this.enterKaraoke(karEnt.id, karEnt.name);
        }
        return;
      }

      const place = this.findNearestPlace(86);
      if (place) {
        this.playerRig.animator?.playOneShot('interact', 0.1);
        if (place.shopId === 'mall' && this.mallInterior) {
          if (this.callbacks.onMallTransition) {
            this.callbacks.onMallTransition(true);
          } else {
            this.enterMall();
          }
          return;
        }
        this.callbacks.onOpenShop(place.shopId);
        return;
      }

      const wpEnt = this.findNearestWorkplaceEntrance(96);
      if (wpEnt) {
        this.playerRig.animator?.playOneShot('interact', 0.1);
        if (wpEnt.kind === 'mpp' && this.mppInterior) {
          if (this.callbacks.onMppTransition) {
            this.callbacks.onMppTransition(true);
          } else {
            this.enterMpp();
          }
          return;
        }
        if (wpEnt.workplaceId !== 'mpp' && this.officeInterior) {
          if (this.callbacks.onOfficeTransition) {
            this.callbacks.onOfficeTransition(true, wpEnt.workplaceId);
          } else {
            this.enterOffice(wpEnt.workplaceId);
          }
          return;
        }
      }

      const housing = this.findNearestHousing(78);
      if (housing) {
        this.playerRig.animator?.playOneShot('interact', 0.1);
        this.callbacks.onOpenHousing?.(housing.id);
        return;
      }

      const hideSpot = this.findNearestHidingSpot(82);
      if (hideSpot) {
        this.playerRig.animator?.playOneShot('interact', 0.1);
        this.clearPolice();
        this.callbacks.onHideFromPolice?.(hideSpot);
        return;
      }

      const nearestVeh = this.findNearestVehicle(72);
      if (nearestVeh && !nearestVeh.data.driverClientId) {
        const v = nearestVeh.data;
        const needsSteal =
          v.isOfficial &&
          ((v.agency && v.agency !== this.profile.agency) ||
            getRankByXp(this.profile.xp).level < ESELON_IV_MIN_LEVEL);
        if (!needsSteal) {
          this.playerRig.animator?.playOneShot('interact', 0.1);
          this.callbacks.onRequestEnterVehicle(v.id);
          return;
        }
      }
      return;
    }

    // === [F]: Interact / Talk / Buy / Activities / Missions / Attendance / Online Players / Catch Thief ===
    if (this.tryCatchStreetThief()) {
      return;
    }
    if (!this.currentVehicleId) {
      this.playerRig.animator?.playOneShot('interact', 0.1);
    }

    if (this.activeSideQuest) {
      const dist = Math.hypot(this.localX - this.activeSideQuest.targetX, this.localY - this.activeSideQuest.targetY);
      if (dist < 105) {
        const done = this.activeSideQuest;
        this.activeSideQuest = null;
        this.sideQuestBeaconGroup.visible = false;
        this.callbacks.onSideQuestComplete?.(done);
        return;
      }
    }
    if (this.activeMission) {
      const dist = Math.hypot(this.localX - this.activeMission.targetX, this.localY - this.activeMission.targetY);
      if (dist < 105) {
        const done = this.activeMission;
        this.activeMission = null;
        this.missionBeaconGroup.visible = false;
        this.callbacks.onMissionComplete(done);
        return;
      }
    }

    const actSpot = this.findNearestActivitySpot(84);
    if (actSpot) {
      this.callbacks.onOpenActivity?.(actSpot);
      return;
    }

    const remoteP = this.findNearestRemotePlayer(82);
    if (remoteP) {
      this.callbacks.onOpenPlayerInteract?.(remoteP);
      return;
    }

    if (Math.hypot(this.localX - 1126, this.localY - 2409) < 96) {
      this.callbacks.onOpenBankBri?.();
      return;
    }

    const npc = this.findNearestNpc(62);
    if (npc) {
      this.showNpcBubble(npc.def.id, npc.def.quote);
      if (npc.def.role === 'pengepul_ikan') {
        this.callbacks.onOpenFishMarket?.();
      } else {
        this.callbacks.onNpcInteract(npc.def);
      }
      return;
    }

    const prop = this.findNearestProperty(102);
    if (prop) {
      this.callbacks.onOpenProperty?.(prop.id);
      return;
    }

    const hosp = this.findNearestHospital(92);
    if (hosp) {
      this.callbacks.onOpenHospital?.(hosp.id);
      return;
    }

    const gym = this.findNearestGym(92);
    if (gym) {
      this.callbacks.onOpenActivity?.({
        id: gym.id,
        kind: 'sport',
        name: gym.name,
        subtitle: 'Latihan kebugaran & cardio untuk stamina prima',
        x: gym.x,
        y: gym.y,
      });
      return;
    }

    const kar = this.findNearestKaraoke(92);
    if (kar) {
      this.callbacks.onOpenKaraoke?.(kar.id);
      return;
    }

    if (Math.hypot(this.localX - HIDDEN_SPA_SPOT.x, this.localY - HIDDEN_SPA_SPOT.y) < 72) {
      this.callbacks.onOpenHiddenVenue?.();
      return;
    }

    const ag = AGENCY_MAP[this.profile.agency] || AGENCY_MAP.pemda;
    if (Math.hypot(this.localX - ag.spawnX, this.localY - ag.spawnY) < 96) {
      if (this.callbacks.onOpenAttendanceStation) {
        this.callbacks.onOpenAttendanceStation(this.profile.agency);
      } else if (this.attendanceMode !== 'none') {
        this.callbacks.onAttendance?.(this.attendanceMode);
      } else {
        this.callbacks.onOpenMissionBoard();
      }
    }
  }

  public triggerHorn(): void {
    if (
      this.insideMall ||
      this.insideMpp ||
      this.insideOffice ||
      this.insideMinimarket ||
      this.insideMasjid ||
      this.insideKaraoke ||
      !this.currentVehicleId ||
      this.inputLocked
    ) {
      return;
    }
    gameAudio.playHorn();
    this.callbacks.onHorn(this.currentVehicleId);
  }

  private findNearestMinimarketEntrance(maxDist: number): MinimarketEntranceDef | null {
    for (const m of MINIMARKET_ENTRANCES) {
      if (Math.hypot(m.x - this.localX, m.y - this.localY) < maxDist) return m;
    }
    return null;
  }

  private findNearestMasjidEntrance(maxDist: number): LandmarkEntranceSpot | null {
    for (const m of MASJID_ENTRANCES) {
      if (Math.hypot(m.x - this.localX, m.y - this.localY) < maxDist) return m;
    }
    return null;
  }

  private findNearestProperty(maxDist: number): PropertyDef | null {
    for (const p of PROPERTY_LISTINGS) {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      if (Math.hypot(cx - this.localX, cy - this.localY) < maxDist + Math.max(p.w, p.h) * 0.4) {
        return p;
      }
    }
    return null;
  }

  private findNearestHospital(maxDist: number): LandmarkEntranceSpot | null {
    for (const h of HOSPITAL_SPOTS) {
      if (Math.hypot(h.x - this.localX, h.y - this.localY) < maxDist) return h;
    }
    return null;
  }

  private findNearestGym(maxDist: number): LandmarkEntranceSpot | null {
    for (const g of GYM_SPOTS) {
      if (Math.hypot(g.x - this.localX, g.y - this.localY) < maxDist) return g;
    }
    return null;
  }

  private findNearestKaraoke(maxDist: number): LandmarkEntranceSpot | null {
    for (const k of KARAOKE_SPOTS) {
      if (Math.hypot(k.x - this.localX, k.y - this.localY) < maxDist) return k;
    }
    return null;
  }

  private findNearestVehicle(maxDist: number): VehicleRig | null {
    let best: VehicleRig | null = null;
    let bestDist = maxDist;
    this.vehicleRigs.forEach((vr) => {
      if (vr.data.driverClientId && vr.data.driverClientId !== this.myClientId) return;
      const d = Math.hypot(vr.rx - this.localX, vr.ry - this.localY);
      if (d < bestDist) {
        bestDist = d;
        best = vr;
      }
    });
    return best;
  }

  private findNearestPlace(maxDist: number): { shopId: ShopId; name: string } | null {
    for (const ip of INTERACTIVE_PLACES) {
      if (Math.hypot(ip.x - this.localX, ip.y - this.localY) < maxDist) {
        return { shopId: ip.shopId, name: ip.name };
      }
    }
    return null;
  }

  private findNearestHousing(maxDist: number) {
    for (const h of HOUSING_OPTIONS) {
      if (Math.hypot(h.x - this.localX, h.y - this.localY) < maxDist) {
        return h;
      }
    }
    return null;
  }

  private findNearestHidingSpot(maxDist: number): HidingSpot | null {
    for (const hs of HIDING_SPOTS) {
      if (Math.hypot(hs.x - this.localX, hs.y - this.localY) < maxDist) {
        return hs;
      }
    }
    return null;
  }

  private findNearestActivitySpot(maxDist: number): ActivitySpot | null {
    for (const act of ACTIVITY_SPOTS) {
      if (Math.hypot(act.x - this.localX, act.y - this.localY) < maxDist) {
        return act;
      }
    }
    return null;
  }

  private findNearestNpc(maxDist: number): NpcEntity | null {
    for (const n of this.cityNpcs) {
      if (n.def.role === 'warga') continue;
      if (Math.hypot(n.x - this.localX, n.y - this.localY) < maxDist) return n;
    }
    return null;
  }

  private findNearestWorkplaceEntrance(maxDist: number) {
    let best: (typeof WORKPLACE_ENTRANCES)[number] | null = null;
    let bestD = maxDist;
    for (const wp of WORKPLACE_ENTRANCES) {
      const d = Math.hypot(this.localX - wp.x, this.localY - wp.y);
      if (d < bestD) {
        bestD = d;
        best = wp;
      }
    }
    return best;
  }

  private findNearestRemotePlayer(maxDist: number): NetPlayer | null {
    let best: NetPlayer | null = null;
    let bestD = maxDist;
    this.remoteRigs.forEach((rp) => {
      const d = Math.hypot(rp.rx - this.localX, rp.ry - this.localY);
      if (d < bestD) {
        bestD = d;
        best = rp.data;
      }
    });
    return best;
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.inputLocked) return;
    // Right-click drag, middle-click drag, left-drag, or touch controls camera yaw & pitch
    if (e.button === 0 || e.button === 1 || e.button === 2 || e.pointerType === 'touch') {
      this.isDraggingCamera = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.isDraggingCamera || this.inputLocked) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.orbitYawOffset -= dx * 0.006;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.0048, 0.12, 0.96);
  }

  private onKeyDown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      e.preventDefault();
    }
    if (this.inputLocked) return;

    if (key === 'e' && !e.repeat) {
      this.triggerAction('E');
      return;
    }
    if (key === 'f' && !e.repeat) {
      this.triggerAction('F');
      return;
    }
    if (key === 'r' && !e.repeat) {
      this.triggerAction('R');
      return;
    }
    if (key === 'h' && !e.repeat) {
      this.triggerHorn();
      return;
    }
    if (key === 'c' && !e.repeat) {
      this.cycleCameraMode();
      return;
    }
    if (key === ' ' && !e.repeat && !this.isInsideAnyInterior() && !this.currentVehicleId && this.playerJumpY <= 0.02) {
      this.playerJumpVel = 7.4;
      this.spendEnergy(ENERGY_DRAIN_RATES.jump);
      this.playerRig.animator?.playOneShot('jump', 0.08);
    }
    this.keys.add(key);
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.key.toLowerCase());
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.postProcess?.resize(w, h);
  }

  public start(): void {
    if (this.frameId) return;
    this.lastTs = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.update(dt, now);
      if (this.postProcess && this.graphicsQuality !== 'low') {
        this.postProcess.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      this.renderMinimap();
      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  public destroy(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDownRef);
    window.removeEventListener('keyup', this.handleKeyUpRef);
    window.removeEventListener('blur', this.handleBlurRef);
    window.removeEventListener('resize', this.handleResizeRef);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDownRef);
    window.removeEventListener('pointermove', this.handlePointerMoveRef);
    window.removeEventListener('pointerup', this.handlePointerUpRef);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenuRef);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostRef);
    if (this.bubbleOverlayEl) {
      this.bubbleOverlayEl.remove();
      this.bubbleOverlayEl = null;
      this.bubblePool = [];
      this.mallF2LabelPool = [];
    }
    this.ownedTextures.forEach((t) => t.dispose());
    this.ownedTextures = [];
    this.pbrSets.forEach((s) => s.dispose());
    this.pbrSets = [];
    this.skySystem?.dispose();
    this.puddleSystem?.dispose();
    this.particles?.dispose();
    this.cityDecals?.dispose();
    this.cityDecals = null;
    this.crowdSystem?.dispose();
    this.crowdSystem = null;
    this.mallInterior?.dispose();
    this.mallFloor2Interior?.dispose();
    this.mppInterior?.dispose();
    this.officeInterior?.dispose();
    this.minimarketInterior?.dispose();
    this.masjidInterior?.dispose();
    this.karaokeInterior?.dispose();
    this.propertySignMats.forEach((m) => {
      if (m.map) m.map.dispose();
      m.dispose();
    });
    this.propertySignMats.clear();
    this.mallInterior = null;
    this.mallFloor2Interior = null;
    this.minimarketInterior = null;
    this.masjidInterior = null;
    this.playerRig.animator?.dispose();
    this.remoteRigs.forEach((rp) => rp.rig.animator?.dispose());
    for (const n of this.cityNpcs) n.rig.animator?.dispose();
    for (const pu of this.policeUnits) pu.rig?.animator?.dispose();
    this.clearStreetEvent(false);
    if (this.rainLines) {
      this.rainLines.geometry.dispose();
      (this.rainLines.material as THREE.Material).dispose();
      this.scene.remove(this.rainLines);
      this.rainLines = null;
    }
    if (this.rainRipples) {
      this.rainRipples.mesh.geometry.dispose();
      (this.rainRipples.mesh.material as THREE.Material).dispose();
      this.scene.remove(this.rainRipples.mesh);
      this.rainRipples = null;
    }
    this.postProcess?.dispose();
    this.buildingLib?.dispose();
    this.buildingLib = null;
    this.vehicleLib?.dispose();
    this.vehicleLib = null;
    this.palmFrondTexs?.dispose();
    this.palmFrondTexs = null;
    this.contactShadowGeo.dispose();
    this.contactShadowMat.dispose();
    this.renderer.dispose();
  }

  private getInputAxes(): { x: number; y: number; boost: boolean; brake: boolean } {
    if (this.inputLocked) return { x: 0, y: 0, boost: false, brake: false };
    let x = this.touchVec.x;
    let y = this.touchVec.y;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return {
      x,
      y,
      boost: this.keys.has('shift') || this.touchBoost,
      brake: this.keys.has(' ') || this.touchBrake,
    };
  }

  private update(dt: number, nowMs: number): void {
    this.elapsed += dt;
    const input = this.getInputAxes();

    // Dedicated Mall 2nd Floor Interior simulation (Cinema XXI, Gramedia, Matahari, Foodcourt)
    if (this.insideMallF2 && this.mallFloor2Interior) {
      const mag = Math.hypot(input.x, input.y);
      const canSprint = input.boost && !this.isExhausted;
      const speed = (canSprint ? 7.2 : 4.8) * this.getEnergySpeedFactor();
      if (mag > 0.05) {
        this.applyActivityEnergy(dt, canSprint ? 'sprint' : 'walk');
        this.camera.getWorldDirection(_camFwd);
        _camFwd.y = 0;
        if (_camFwd.lengthSq() < 1e-6) _camFwd.set(0, 0, -1);
        _camFwd.normalize();
        _camRight.crossVectors(_camFwd, _worldUp).normalize();
        const moveX = _camFwd.x * -input.y + _camRight.x * input.x;
        const moveZ = _camFwd.z * -input.y + _camRight.z * input.x;
        const ml = Math.hypot(moveX, moveZ) || 1;
        const dx = (moveX / ml) * speed * dt;
        const dz = (moveZ / ml) * speed * dt;
        if (this.mallFloor2Interior.canWalkTo(this.mallF2X + dx, this.mallF2Z, 0.55)) {
          this.mallF2X += dx;
        }
        if (this.mallFloor2Interior.canWalkTo(this.mallF2X, this.mallF2Z + dz, 0.55)) {
          this.mallF2Z += dz;
        }
        const targetAngle = Math.atan2(moveZ / ml, moveX / ml);
        this.mallF2Angle = lerpAngle(this.mallF2Angle, targetAngle, Math.min(1, dt * 12));
        this.localSpeed = speed * 32 * mag;
      } else {
        this.applyActivityEnergy(dt, 'idle');
        this.localSpeed = 0;
      }

      const rawAngDiff = ((this.mallF2Angle - this.lastPlayerAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const angVel = rawAngDiff / Math.max(dt, 0.008);
      this.lastPlayerAngle = this.mallF2Angle;

      const wxIn = MALL_F2_ORIGIN.x + this.mallF2X;
      const wyIn = MALL_F2_ORIGIN.y;
      const wzIn = MALL_F2_ORIGIN.z + this.mallF2Z;
      this.playerRig.group.position.set(wxIn, wyIn, wzIn);
      this.playerRig.group.rotation.y = -this.mallF2Angle;
      this.playerRig.animator?.updateLocomotion(dt, this.localSpeed, angVel, false);

      this.mallFloor2Interior.update(dt, this.mallF2X, this.mallF2Z);
      this.updateInteriorCamera(dt, wxIn, wyIn, wzIn, {
        origin: MALL_F2_ORIGIN,
        halfW: MALL_F2_HALF_W,
        halfD: MALL_F2_HALF_D,
        wallH: MALL_F2_WALL_H,
      });
      this.updateSpeechBubbles(nowMs);
      this.updateMallF2ProjectedLabels();

      this.emitInteractionHints(false);
      if (this.lastKmh !== 0) {
        this.lastKmh = 0;
        this.callbacks.onSpeedChange(0, null);
      }
      return;
    }

    // Dedicated Mall Interior simulation (pauses outdoor NPCs, crowd, traffic, weather & particles for 60 FPS)
    if (this.insideMall && this.mallInterior) {
      const mag = Math.hypot(input.x, input.y);
      const canSprint = input.boost && !this.isExhausted;
      const speed = (canSprint ? 7.2 : 4.8) * this.getEnergySpeedFactor();
      if (mag > 0.05) {
        this.applyActivityEnergy(dt, canSprint ? 'sprint' : 'walk');
        // Camera-relative strafing via getWorldDirection x UP (no in-place spinning on A/D)
        this.camera.getWorldDirection(_camFwd);
        _camFwd.y = 0;
        if (_camFwd.lengthSq() < 1e-6) _camFwd.set(0, 0, -1);
        _camFwd.normalize();
        _camRight.crossVectors(_camFwd, _worldUp).normalize();
        const moveX = _camFwd.x * -input.y + _camRight.x * input.x;
        const moveZ = _camFwd.z * -input.y + _camRight.z * input.x;
        const ml = Math.hypot(moveX, moveZ) || 1;
        const dx = (moveX / ml) * speed * dt;
        const dz = (moveZ / ml) * speed * dt;

        if (this.mallInterior.canWalkTo(this.mallX + dx, this.mallZ, 0.55)) {
          this.mallX += dx;
        }
        if (this.mallInterior.canWalkTo(this.mallX, this.mallZ + dz, 0.55)) {
          this.mallZ += dz;
        }
        const targetAngle = Math.atan2(moveZ / ml, moveX / ml);
        this.mallAngle = lerpAngle(this.mallAngle, targetAngle, Math.min(1, dt * 12));
        this.localSpeed = speed * 32 * mag;
      } else {
        this.applyActivityEnergy(dt, 'idle');
        this.localSpeed = 0;
      }

      const rawAngDiff = ((this.mallAngle - this.lastPlayerAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const angVel = rawAngDiff / Math.max(dt, 0.008);
      this.lastPlayerAngle = this.mallAngle;

      const wxIn = MALL_INTERIOR_ORIGIN.x + this.mallX;
      const wyIn = MALL_INTERIOR_ORIGIN.y;
      const wzIn = MALL_INTERIOR_ORIGIN.z + this.mallZ;
      this.playerRig.group.position.set(wxIn, wyIn, wzIn);
      this.playerRig.group.rotation.y = -this.mallAngle;
      this.playerRig.animator?.updateLocomotion(dt, this.localSpeed, angVel, false);

      this.mallInterior.update(dt, this.mallX, this.mallZ);
      this.updateInteriorCamera(dt, wxIn, wyIn, wzIn, {
        origin: MALL_INTERIOR_ORIGIN,
        halfW: MALL_HALF_W,
        halfD: MALL_HALF_D,
        wallH: 8.4,
      });
      this.updateSpeechBubbles(nowMs);

      this.emitInteractionHints(false);
      if (this.lastKmh !== 0) {
        this.lastKmh = 0;
        this.callbacks.onSpeedChange(0, null);
      }
      return;
    }

    // Dedicated Mall Pelayanan Publik Interior simulation
    if (this.insideMpp && this.mppInterior) {
      const mag = Math.hypot(input.x, input.y);
      const canSprint = input.boost && !this.isExhausted;
      const speed = (canSprint ? 7.2 : 4.8) * this.getEnergySpeedFactor();
      if (mag > 0.05) {
        this.applyActivityEnergy(dt, canSprint ? 'sprint' : 'walk');
        this.camera.getWorldDirection(_camFwd);
        _camFwd.y = 0;
        if (_camFwd.lengthSq() < 1e-6) _camFwd.set(0, 0, -1);
        _camFwd.normalize();
        _camRight.crossVectors(_camFwd, _worldUp).normalize();
        const moveX = _camFwd.x * -input.y + _camRight.x * input.x;
        const moveZ = _camFwd.z * -input.y + _camRight.z * input.x;
        const ml = Math.hypot(moveX, moveZ) || 1;
        const dx = (moveX / ml) * speed * dt;
        const dz = (moveZ / ml) * speed * dt;
        if (this.mppInterior.canWalkTo(this.mppX + dx, this.mppZ, 0.55)) this.mppX += dx;
        if (this.mppInterior.canWalkTo(this.mppX, this.mppZ + dz, 0.55)) this.mppZ += dz;
        const targetAngle = Math.atan2(moveZ / ml, moveX / ml);
        this.mppAngle = lerpAngle(this.mppAngle, targetAngle, Math.min(1, dt * 12));
        this.localSpeed = speed * 32 * mag;
      } else {
        this.applyActivityEnergy(dt, 'idle');
        this.localSpeed = 0;
      }

      const rawAngDiff = ((this.mppAngle - this.lastPlayerAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const angVel = rawAngDiff / Math.max(dt, 0.008);
      this.lastPlayerAngle = this.mppAngle;

      const wxIn = MPP_INTERIOR_ORIGIN.x + this.mppX;
      const wyIn = MPP_INTERIOR_ORIGIN.y;
      const wzIn = MPP_INTERIOR_ORIGIN.z + this.mppZ;
      this.playerRig.group.visible = true;
      this.playerRig.group.scale.set(1, 1, 1);
      this.playerRig.group.position.set(wxIn, wyIn, wzIn);
      this.playerRig.group.rotation.y = -this.mppAngle;
      this.playerRig.animator?.updateLocomotion(dt, this.localSpeed, angVel, false);

      this.mppInterior.update(dt, this.mppX, this.mppZ);
      this.updateInteriorCamera(dt, wxIn, wyIn, wzIn, {
        origin: MPP_INTERIOR_ORIGIN,
        halfW: MPP_HALF_W,
        halfD: MPP_HALF_D,
        wallH: 6.6,
      });
      this.updateSpeechBubbles(nowMs);
      this.emitInteractionHints(false);
      if (this.lastKmh !== 0) {
        this.lastKmh = 0;
        this.callbacks.onSpeedChange(0, null);
      }
      return;
    }

    // Shared Reusable Workplace / Office Interior simulation (pauses outdoor traffic/rain/shadows)
    if (this.insideOffice && this.officeInterior) {
      const mag = Math.hypot(input.x, input.y);
      const canSprint = input.boost && !this.isExhausted;
      const speed = (canSprint ? 7.2 : 4.8) * this.getEnergySpeedFactor();
      if (mag > 0.05) {
        this.applyActivityEnergy(dt, canSprint ? 'sprint' : 'walk');
        this.camera.getWorldDirection(_camFwd);
        _camFwd.y = 0;
        if (_camFwd.lengthSq() < 1e-6) _camFwd.set(0, 0, -1);
        _camFwd.normalize();
        _camRight.crossVectors(_camFwd, _worldUp).normalize();
        const moveX = _camFwd.x * -input.y + _camRight.x * input.x;
        const moveZ = _camFwd.z * -input.y + _camRight.z * input.x;
        const ml = Math.hypot(moveX, moveZ) || 1;
        const dx = (moveX / ml) * speed * dt;
        const dz = (moveZ / ml) * speed * dt;
        if (this.officeInterior.canWalkTo(this.officeX + dx, this.officeZ, 0.55)) this.officeX += dx;
        if (this.officeInterior.canWalkTo(this.officeX, this.officeZ + dz, 0.55)) this.officeZ += dz;
        const targetAngle = Math.atan2(moveZ / ml, moveX / ml);
        this.officeAngle = lerpAngle(this.officeAngle, targetAngle, Math.min(1, dt * 12));
        this.localSpeed = speed * 32 * mag;
      } else {
        this.applyActivityEnergy(dt, 'idle');
        this.localSpeed = 0;
      }

      const rawAngDiff = ((this.officeAngle - this.lastPlayerAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const angVel = rawAngDiff / Math.max(dt, 0.008);
      this.lastPlayerAngle = this.officeAngle;

      const wxIn = OFFICE_INTERIOR_ORIGIN.x + this.officeX;
      const wyIn = OFFICE_INTERIOR_ORIGIN.y;
      const wzIn = OFFICE_INTERIOR_ORIGIN.z + this.officeZ;
      this.playerRig.group.visible = true;
      this.playerRig.group.scale.set(1, 1, 1);
      this.playerRig.group.position.set(wxIn, wyIn, wzIn);
      this.playerRig.group.rotation.y = -this.officeAngle;
      this.playerRig.animator?.updateLocomotion(dt, this.localSpeed, angVel, false);

      this.officeInterior.update(dt, this.officeX, this.officeZ);
      this.updateInteriorCamera(dt, wxIn, wyIn, wzIn, {
        origin: OFFICE_INTERIOR_ORIGIN,
        halfW: OFFICE_HALF_W,
        halfD: OFFICE_HALF_D,
        wallH: 6.2,
      });
      this.updateSpeechBubbles(nowMs);
      this.emitInteractionHints(false);
      if (this.lastKmh !== 0) {
        this.lastKmh = 0;
        this.callbacks.onSpeedChange(0, null);
      }
      return;
    }

    // Minimarket Interior simulation (pauses outdoor traffic/rain/shadows)
    if (this.insideMinimarket && this.minimarketInterior) {
      const mag = Math.hypot(input.x, input.y);
      const canSprint = input.boost && !this.isExhausted;
      const speed = (canSprint ? 6.8 : 4.6) * this.getEnergySpeedFactor();
      if (mag > 0.05) {
        this.applyActivityEnergy(dt, canSprint ? 'sprint' : 'walk');
        this.camera.getWorldDirection(_camFwd);
        _camFwd.y = 0;
        if (_camFwd.lengthSq() < 1e-6) _camFwd.set(0, 0, -1);
        _camFwd.normalize();
        _camRight.crossVectors(_camFwd, _worldUp).normalize();
        const moveX = _camFwd.x * -input.y + _camRight.x * input.x;
        const moveZ = _camFwd.z * -input.y + _camRight.z * input.x;
        const ml = Math.hypot(moveX, moveZ) || 1;
        const dx = (moveX / ml) * speed * dt;
        const dz = (moveZ / ml) * speed * dt;
        if (this.minimarketInterior.canWalkTo(this.miniX + dx, this.miniZ, 0.45)) this.miniX += dx;
        if (this.minimarketInterior.canWalkTo(this.miniX, this.miniZ + dz, 0.45)) this.miniZ += dz;
        const targetAngle = Math.atan2(moveZ / ml, moveX / ml);
        this.miniAngle = lerpAngle(this.miniAngle, targetAngle, Math.min(1, dt * 12));
        this.localSpeed = speed * 32 * mag;
      } else {
        this.applyActivityEnergy(dt, 'idle');
        this.localSpeed = 0;
      }

      const wxIn = MINIMARKET_INTERIOR_ORIGIN.x + this.miniX;
      const wyIn = MINIMARKET_INTERIOR_ORIGIN.y;
      const wzIn = MINIMARKET_INTERIOR_ORIGIN.z + this.miniZ;
      this.playerRig.group.visible = true;
      this.playerRig.group.scale.set(1, 1, 1);
      this.playerRig.group.position.set(wxIn, wyIn, wzIn);
      this.playerRig.group.rotation.y = -this.miniAngle;
      this.playerRig.animator?.updateLocomotion(dt, this.localSpeed, 0, false);

      this.minimarketInterior.update(dt);
      this.updateInteriorCamera(dt, wxIn, wyIn, wzIn, {
        origin: MINIMARKET_INTERIOR_ORIGIN,
        halfW: MINIMARKET_HALF_W,
        halfD: MINIMARKET_HALF_D,
        wallH: MINIMARKET_WALL_H,
      });
      this.emitInteractionHints(false);
      if (this.lastKmh !== 0) {
        this.lastKmh = 0;
        this.callbacks.onSpeedChange(0, null);
      }
      return;
    }

    // Masjid Interior simulation (Wudhu & serene Sholat kneel/sujud pose)
    if (this.insideMasjid && this.masjidInterior) {
      if (this.prayerAnimTimer > 0) {
        this.prayerAnimTimer = Math.max(0, this.prayerAnimTimer - dt);
        this.applyActivityEnergy(dt, 'idle');
        this.localSpeed = 0;
      } else {
        const mag = Math.hypot(input.x, input.y);
        const speed = 4.2 * this.getEnergySpeedFactor();
        if (mag > 0.05) {
          this.applyActivityEnergy(dt, 'walk');
          this.camera.getWorldDirection(_camFwd);
          _camFwd.y = 0;
          if (_camFwd.lengthSq() < 1e-6) _camFwd.set(0, 0, -1);
          _camFwd.normalize();
          _camRight.crossVectors(_camFwd, _worldUp).normalize();
          const moveX = _camFwd.x * -input.y + _camRight.x * input.x;
          const moveZ = _camFwd.z * -input.y + _camRight.z * input.x;
          const ml = Math.hypot(moveX, moveZ) || 1;
          const dx = (moveX / ml) * speed * dt;
          const dz = (moveZ / ml) * speed * dt;
          if (this.masjidInterior.canWalkTo(this.masjidX + dx, this.masjidZ, 0.48)) this.masjidX += dx;
          if (this.masjidInterior.canWalkTo(this.masjidX, this.masjidZ + dz, 0.48)) this.masjidZ += dz;
          const targetAngle = Math.atan2(moveZ / ml, moveX / ml);
          this.masjidAngle = lerpAngle(this.masjidAngle, targetAngle, Math.min(1, dt * 11));
          this.localSpeed = speed * 30 * mag;
        } else {
          this.applyActivityEnergy(dt, 'idle');
          this.localSpeed = 0;
        }
      }

      const wxIn = MASJID_INTERIOR_ORIGIN.x + this.masjidX;
      const wyIn = MASJID_INTERIOR_ORIGIN.y - (this.prayerAnimTimer > 0 ? 0.36 * Math.sin(Math.min(1, this.prayerAnimTimer) * Math.PI * 0.5) : 0);
      const wzIn = MASJID_INTERIOR_ORIGIN.z + this.masjidZ;
      this.playerRig.group.visible = true;
      this.playerRig.group.scale.set(1, this.prayerAnimTimer > 0 ? 0.72 : 1, 1);
      this.playerRig.group.position.set(wxIn, wyIn, wzIn);
      this.playerRig.group.rotation.y = -this.masjidAngle;
      this.playerRig.animator?.updateLocomotion(dt, this.localSpeed, 0, false);

      this.masjidInterior.update(dt);
      this.updateInteriorCamera(dt, wxIn, MASJID_INTERIOR_ORIGIN.y, wzIn, {
        origin: MASJID_INTERIOR_ORIGIN,
        halfW: MASJID_HALF_W,
        halfD: MASJID_HALF_D,
        wallH: MASJID_WALL_H,
      });
      this.emitInteractionHints(false);
      if (this.lastKmh !== 0) {
        this.lastKmh = 0;
        this.callbacks.onSpeedChange(0, null);
      }
      return;
    }

    // Karaoke Interior simulation (lobby booking, 3 rooms, drinks & optional LC companion)
    if (this.insideKaraoke && this.karaokeInterior) {
      if (this.karaokeSingTimer > 0) {
        this.karaokeSingTimer = Math.max(0, this.karaokeSingTimer - dt);
        this.applyActivityEnergy(dt, 'idle');
        this.localSpeed = 0;
      } else {
        const mag = Math.hypot(input.x, input.y);
        const speed = 4.4 * this.getEnergySpeedFactor();
        if (mag > 0.05) {
          this.applyActivityEnergy(dt, 'walk');
          this.camera.getWorldDirection(_camFwd);
          _camFwd.y = 0;
          if (_camFwd.lengthSq() < 1e-6) _camFwd.set(0, 0, -1);
          _camFwd.normalize();
          _camRight.crossVectors(_camFwd, _worldUp).normalize();
          const moveX = _camFwd.x * -input.y + _camRight.x * input.x;
          const moveZ = _camFwd.z * -input.y + _camRight.z * input.x;
          const ml = Math.hypot(moveX, moveZ) || 1;
          const dx = (moveX / ml) * speed * dt;
          const dz = (moveZ / ml) * speed * dt;
          if (this.karaokeInterior.canWalkTo(this.karaokeX + dx, this.karaokeZ, 0.45)) this.karaokeX += dx;
          if (this.karaokeInterior.canWalkTo(this.karaokeX, this.karaokeZ + dz, 0.45)) this.karaokeZ += dz;
          const targetAngle = Math.atan2(moveZ / ml, moveX / ml);
          this.karaokeAngle = lerpAngle(this.karaokeAngle, targetAngle, Math.min(1, dt * 11));
          this.localSpeed = speed * 30 * mag;
        } else {
          this.applyActivityEnergy(dt, 'idle');
          this.localSpeed = 0;
        }
      }

      const wxIn = KARAOKE_INTERIOR_ORIGIN.x + this.karaokeX;
      const wyIn =
        KARAOKE_INTERIOR_ORIGIN.y +
        (this.karaokeSingTimer > 0 ? Math.abs(Math.sin(performance.now() * 0.01)) * 0.08 : 0);
      const wzIn = KARAOKE_INTERIOR_ORIGIN.z + this.karaokeZ;
      this.playerRig.group.visible = true;
      this.playerRig.group.scale.set(1, 1, 1);
      this.playerRig.group.position.set(wxIn, wyIn, wzIn);
      this.playerRig.group.rotation.y = -this.karaokeAngle;
      this.playerRig.animator?.updateLocomotion(dt, this.localSpeed, 0, false);

      this.karaokeInterior.update(dt);
      this.updateInteriorCamera(dt, wxIn, KARAOKE_INTERIOR_ORIGIN.y, wzIn, {
        origin: KARAOKE_INTERIOR_ORIGIN,
        halfW: KARAOKE_HALF_W,
        halfD: KARAOKE_HALF_D,
        wallH: KARAOKE_WALL_H,
      });
      this.emitInteractionHints(false);
      if (this.lastKmh !== 0) {
        this.lastKmh = 0;
        this.callbacks.onSpeedChange(0, null);
      }
      return;
    }

    const isRain = this.worldEvent.kind === 'banjir_rob';
    let moving = false;

    if (this.currentVehicleId) {
      const vr = this.vehicleRigs.get(this.currentVehicleId);
      if (vr) {
        const spec = VEHICLE_SPECS[vr.data.kind];
        const throttle = -input.y;
        const steer = input.x;
        const maxSpd = spec.maxSpeed * (input.boost ? 1.18 : 1);
        const friction = isRain ? 0.42 : 0.22;

        if (throttle > 0.05) {
          this.localSpeed += spec.accel * throttle * (input.boost ? 1.25 : 1) * dt;
        } else if (throttle < -0.05) {
          this.localSpeed += spec.accel * 0.8 * throttle * dt;
        } else {
          this.localSpeed *= Math.pow(friction, dt);
          if (Math.abs(this.localSpeed) < 6) this.localSpeed = 0;
        }
        if (input.brake) {
          this.localSpeed *= Math.pow(0.04, dt);
        }
        this.localSpeed = Math.max(-maxSpd * 0.45, Math.min(maxSpd, this.localSpeed));

        if (Math.abs(this.localSpeed) > 12) {
          const dirSign = this.localSpeed >= 0 ? 1 : -1;
          const speedFactor = Math.min(1, Math.abs(this.localSpeed) / 140);
          this.localAngle += steer * spec.turnRate * (isRain ? 0.82 : 1) * speedFactor * dirSign * dt;
        }

        const nx = this.localX + Math.cos(this.localAngle) * this.localSpeed * dt;
        const ny = this.localY + Math.sin(this.localAngle) * this.localSpeed * dt;
        const rad = spec.width * 0.52;
        if (canMoveTo(nx, this.localY, rad)) this.localX = nx;
        else this.localSpeed *= -0.25;
        if (canMoveTo(this.localX, ny, rad)) this.localY = ny;
        else this.localSpeed *= -0.25;

        vr.rx = this.localX;
        vr.ry = this.localY;
        vr.ra = this.localAngle;
        vr.data.x = this.localX;
        vr.data.y = this.localY;
        vr.data.angle = this.localAngle;
        vr.group.position.set(wx(this.localX), 0, wz(this.localY));
        vr.group.rotation.y = -this.localAngle;
        vr.wheels.forEach((w) => {
          w.rotation.z -= this.localSpeed * dt * 0.08;
        });
        if (vr.brakeMat) {
          vr.brakeMat.emissive.set(input.brake ? '#ff2a2a' : '#7f1d1d');
          vr.brakeMat.emissiveIntensity = input.brake ? 2.4 : 0.25;
        }
        // Keep player character VISIBLE and properly seated on motorcycle saddle with riding pose!
        if (isMotorcycleKind(vr.data.kind)) {
          this.playerRig.group.visible = true;
          const seatX = wx(this.localX) - Math.cos(this.localAngle) * 0.22;
          const seatZ = wz(this.localY) - Math.sin(this.localAngle) * 0.22;
          this.playerRig.group.position.set(seatX, 0.50, seatZ);
          this.playerRig.group.rotation.y = -this.localAngle;
          this.playerRig.group.scale.set(0.9, 0.9, 0.9);
          this.playerRig.animator?.updateRiding(dt, Math.min(1, Math.abs(this.localSpeed) / Math.max(1, spec.maxSpeed)));
        } else {
          this.playerRig.group.visible = false;
        }
        moving = Math.abs(this.localSpeed) > 10;
        this.applyActivityEnergy(dt, moving ? 'drive' : 'idle');
      }
    } else {
      // Camera-relative GTA movement: A/D strafe cleanly via camera.getWorldDirection x UP
      const mag = Math.hypot(input.x, input.y);
      const canSprint = input.boost && !this.isExhausted;
      const speed = (canSprint ? 225 : 155) * this.getEnergySpeedFactor();
      if (mag > 0.05) {
        moving = true;
        this.applyActivityEnergy(dt, canSprint ? 'sprint' : 'walk');
        let moveX = input.x;
        let moveY = input.y;
        if (this.cameraMode === 'gta' || this.cameraMode === 'taktis') {
          this.camera.getWorldDirection(_camFwd);
          _camFwd.y = 0;
          if (_camFwd.lengthSq() < 1e-6) _camFwd.set(0, 0, -1);
          _camFwd.normalize();
          _camRight.crossVectors(_camFwd, _worldUp).normalize();
          moveX = _camFwd.x * -input.y + _camRight.x * input.x;
          moveY = _camFwd.z * -input.y + _camRight.z * input.x;
          const ml = Math.hypot(moveX, moveY) || 1;
          moveX /= ml;
          moveY /= ml;
        }
        // Align character local forward (+X) smoothly toward world movement vector (moveX, moveZ=moveY)
        const targetAngle = Math.atan2(moveY, moveX);
        this.localAngle = lerpAngle(this.localAngle, targetAngle, Math.min(1, dt * 12));

        const nx = this.localX + moveX * speed * dt;
        const ny = this.localY + moveY * speed * dt;
        if (canMoveTo(nx, this.localY, 13)) this.localX = nx;
        if (canMoveTo(this.localX, ny, 13)) this.localY = ny;

        this.localSpeed = speed * mag;
        this.localWalkPhase += dt * (canSprint ? 14 : 10);
      } else {
        this.applyActivityEnergy(dt, 'idle');
        this.localSpeed = 0;
      }

      // On-foot jump ballistic arc with landing burst
      if (this.playerJumpY > 0 || this.playerJumpVel > 0) {
        this.playerJumpVel -= 20.5 * dt;
        this.playerJumpY += this.playerJumpVel * dt;
        if (this.playerJumpY <= 0) {
          this.playerJumpY = 0;
          this.playerJumpVel = 0;
          this.playerLandingBurst = true;
        }
      }

      const rawAngDiff = ((this.localAngle - this.lastPlayerAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const angVel = rawAngDiff / Math.max(dt, 0.008);
      this.lastPlayerAngle = this.localAngle;

      this.playerRig.group.visible = true;
      this.playerRig.group.scale.set(1, 1, 1);
      this.playerRig.group.position.set(wx(this.localX), this.playerJumpY, wz(this.localY));
      this.playerRig.group.rotation.y = -this.localAngle;
      this.playerRig.animator?.updateLocomotion(dt, this.localSpeed, angVel, this.playerJumpY > 0.05);
    }

    // Update shadow camera to follow player tightly along current sun arc
    const px = wx(this.localX);
    const pz = wz(this.localY);
    this.sunLight.position.set(px + this.sunOffsetX, this.sunOffsetY, pz + this.sunOffsetZ);
    this.sunLight.target.position.set(px, 0, pz);

    // Keep HDRI sky dome centered around player & animate puddles, particles, speed motion blur
    if (this.skySystem) {
      this.skySystem.mesh.position.set(px, 0, pz);
      this.skySystem.uniforms.uTime.value = this.elapsed;
    }
    if (this.puddleSystem) {
      this.puddleSystem.uniforms.uTime.value = this.elapsed;
    }
    if (this.particles) {
      let nearPuddle = false;
      for (const p of this.puddleWorldSpots) {
        const dx = (px - p.x) / (p.rx * 0.65);
        const dz = (pz - p.z) / (p.rz * 0.65);
        if (dx * dx + dz * dz <= 1.2) {
          nearPuddle = true;
          break;
        }
      }
      const curVr = this.currentVehicleId ? this.vehicleRigs.get(this.currentVehicleId) : undefined;
      const isBike = curVr?.data.kind === 'motor_dinas' || curVr?.data.kind === 'motor_sport';
      let exhaustTail: { x: number; y: number; z: number } | null = null;
      if (curVr) {
        const spec = VEHICLE_SPECS[curVr.data.kind];
        const halfL = spec.length * SCALE * 0.52;
        const fwdX = Math.cos(this.localAngle);
        const fwdZ = Math.sin(this.localAngle);
        const rgtX = -fwdZ;
        const rgtZ = fwdX;
        const lat = isBike ? 0.14 : -spec.width * SCALE * 0.28;
        exhaustTail = {
          x: px - fwdX * halfL + rgtX * lat,
          y: isBike ? 0.34 : 0.28,
          z: pz - fwdZ * halfL + rgtZ * lat,
        };
      }
      const burstNow = this.playerLandingBurst;
      this.playerLandingBurst = false;
      this.particles.update(dt, px, pz, this.localSpeed, isRain, {
        isDriving: Boolean(curVr),
        heading: this.localAngle,
        nearPuddle,
        wheelHalfSpan: curVr ? (isBike ? 0.0 : VEHICLE_SPECS[curVr.data.kind].width * SCALE * 0.42) : 0,
        jumpBurst: burstNow,
        exhaustTail,
      });
    }
    // Smooth GTA 4-style camera damping (Motion Blur removed for 60 FPS)
    this.updateCamera(dt, px, pz);

    // Interpolate remote players & vehicles with distance culling
    const netLerp = 1 - Math.exp(-12 * dt);
    this.remoteRigs.forEach((rp) => {
      rp.rx += (rp.data.x - rp.rx) * netLerp;
      rp.ry += (rp.data.y - rp.ry) * netLerp;
      rp.ra = lerpAngle(rp.ra, rp.data.angle, netLerp);
      const dRp = Math.hypot(rp.rx - this.localX, rp.ry - this.localY);
      const rVeh = rp.data.vehicleId ? this.vehicleRigs.get(rp.data.vehicleId) : undefined;
      const rOnBike = Boolean(rVeh && isMotorcycleKind(rVeh.data.kind));
      rp.rig.group.visible = (!rp.data.vehicleId || rOnBike) && dRp < 1500;
      if (!rp.rig.group.visible) return;
      if (rOnBike && rVeh) {
        const sx = wx(rVeh.rx) - Math.cos(rVeh.ra) * 0.22;
        const sz = wz(rVeh.ry) - Math.sin(rVeh.ra) * 0.22;
        rp.rig.group.position.set(sx, 0.50, sz);
        rp.rig.group.rotation.y = -rVeh.ra;
        rp.rig.group.scale.set(0.9, 0.9, 0.9);
        if (dRp < 800) {
          rp.rig.animator?.updateRiding(dt, rp.data.moving ? 0.7 : 0);
        }
      } else {
        rp.rig.group.scale.set(1, 1, 1);
        rp.rig.group.position.set(wx(rp.rx), 0, wz(rp.ry));
        rp.rig.group.rotation.y = -rp.ra;
        if (dRp < 800) {
          rp.rig.animator?.updateLocomotion(dt, rp.data.moving ? 140 : 0, 0, false);
        }
      }
    });

    this.vehicleRigs.forEach((vr) => {
      if (vr.data.id !== this.currentVehicleId) {
        vr.rx += (vr.data.x - vr.rx) * netLerp;
        vr.ry += (vr.data.y - vr.ry) * netLerp;
        vr.ra = lerpAngle(vr.ra, vr.data.angle, netLerp);
        vr.group.position.set(wx(vr.rx), 0, wz(vr.ry));
        vr.group.rotation.y = -vr.ra;
      }
      if (vr.beaconLeft && vr.beaconRight && vr.data.driverClientId) {
        const blink = Math.sin(this.elapsed * 12) > 0;
        vr.beaconLeft.visible = blink;
        vr.beaconRight.visible = !blink;
      }
    });

    // Animate living NPCs with distance culling (skip physics/anim > 75m)
    for (const n of this.cityNpcs) {
      const dNpc = Math.hypot(n.x - this.localX, n.y - this.localY);
      if (dNpc > 1150) {
        n.rig.group.visible = false;
        continue;
      }
      n.rig.group.visible = true;
      if (dNpc < 780) {
        if (n.def.patrolDist) {
          const off = Math.sin(this.elapsed * 0.8 + n.phase) * n.def.patrolDist;
          n.x = n.baseX + off;
          n.rig.group.position.set(wx(n.x), 0, wz(n.y));
          const vel = Math.cos(this.elapsed * 0.8 + n.phase) * n.def.patrolDist * 0.8;
          const dir = vel >= 0 ? 0 : Math.PI;
          n.rig.group.rotation.y = -dir;
          n.rig.animator?.updateLocomotion(dt, Math.abs(vel) * 2.4, 0, false);
        } else {
          n.rig.animator?.updateLocomotion(dt, 0, 0, false);
        }
      }
      if (n.noteMesh) {
        n.noteMesh.position.y = 2.35 + Math.sin(this.elapsed * 4 + n.phase) * 0.25;
        n.noteMesh.rotation.y += dt * 2.5;
      }
    }

    // Update sidewalk pedestrian crowd simulation
    this.crowdSystem?.update(dt, this.localX, this.localY);

    // Animate ambient traffic with distance culling (hide > 140m)
    const rbArmMax = [430, 420, 420, 460];
    const rbLaneOff = 22;
    const rbEntryOuterD = BUNDERAN_MANGGA.outerR + 40;
    const rbArmPt = (arm: number, dist: number, leftOff: number) => {
      const a = arm * Math.PI * 0.5;
      return {
        x: BUNDERAN_MANGGA.x + Math.cos(a) * dist + Math.sin(a) * leftOff,
        y: BUNDERAN_MANGGA.y + Math.sin(a) * dist - Math.cos(a) * leftOff,
      };
    };

    for (const c of this.trafficCars) {
      if (c.mode === 'roundabout' && c.laneR !== undefined && c.rbState) {
        // Lightweight spacing/yield guard against other roundabout vehicles moving in the same direction
        const hx = Math.cos(c.angle);
        const hy = Math.sin(c.angle);
        let speedScale = 1;
        for (const other of this.trafficCars) {
          if (other === c || other.mode !== 'roundabout') continue;
          const dx = other.x - c.x;
          const dy = other.y - c.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.1 && dist < 105) {
            const forward = (dx * hx + dy * hy) / dist;
            const sameDir = Math.cos(other.angle) * hx + Math.sin(other.angle) * hy;
            if (forward > 0.65 && sameDir > 0.55) {
              speedScale = Math.min(speedScale, dist < 58 ? 0.05 : 0.35);
            }
          }
        }
        const effSpeed = c.baseSpeed * speedScale;
        const entryArm = c.rbEntryArm ?? 0;
        const exitArm = c.rbExitArm ?? ((entryArm + 2) % 4);
        const laneR = c.laneR;

        if (c.rbState === 'approach') {
          c.rbDist = (c.rbDist ?? rbArmMax[entryArm]) - effSpeed * dt;
          if (c.rbDist <= rbEntryOuterD) {
            // Smooth quadratic Bezier entry onto CCW ring (zero monument clipping)
            const p0 = rbArmPt(entryArm, rbEntryOuterD, -rbLaneOff);
            const p1 = rbArmPt(entryArm, BUNDERAN_MANGGA.outerR - 4, -rbLaneOff * 0.65);
            const enterTh = entryArm * Math.PI * 0.5 + 0.24;
            const p2x = BUNDERAN_MANGGA.x + Math.cos(enterTh) * laneR;
            const p2y = BUNDERAN_MANGGA.y + Math.sin(enterTh) * laneR;
            const estLen = Math.hypot(p1.x - p0.x, p1.y - p0.y) + Math.hypot(p2x - p1.x, p2y - p1.y);
            c.rbCurve = { p0x: p0.x, p0y: p0.y, p1x: p1.x, p1y: p1.y, p2x, p2y, len: Math.max(40, estLen) };
            c.rbT = 0;
            c.theta = enterTh;
            c.rbState = 'enter';
          } else {
            const pt = rbArmPt(entryArm, c.rbDist, -rbLaneOff);
            c.x = pt.x;
            c.y = pt.y;
            c.angle = entryArm * Math.PI * 0.5 + Math.PI;
          }
        } else if (c.rbState === 'enter' && c.rbCurve) {
          c.rbT = (c.rbT ?? 0) + (effSpeed * dt) / c.rbCurve.len;
          const t = Math.min(1, c.rbT);
          const u = 1 - t;
          const cv = c.rbCurve;
          c.x = u * u * cv.p0x + 2 * u * t * cv.p1x + t * t * cv.p2x;
          c.y = u * u * cv.p0y + 2 * u * t * cv.p1y + t * t * cv.p2y;
          const tx = 2 * u * (cv.p1x - cv.p0x) + 2 * t * (cv.p2x - cv.p1x);
          const ty = 2 * u * (cv.p1y - cv.p0y) + 2 * t * (cv.p2y - cv.p1y);
          c.angle = Math.atan2(ty, tx);
          if (c.rbT >= 1) {
            const enterTh = entryArm * Math.PI * 0.5 + 0.24;
            const exitTh = exitArm * Math.PI * 0.5 - 0.24;
            let rem = enterTh - exitTh;
            while (rem <= 0.5) rem += Math.PI * 2;
            c.theta = enterTh;
            c.rbRemaining = rem;
            c.rbState = 'ring';
          }
        } else if (c.rbState === 'ring') {
          // Strictly COUNTERCLOCKWISE on top-down map (+x East, +y South) => decreasing theta
          const dTheta = (effSpeed / laneR) * dt;
          c.theta = (c.theta ?? 0) - dTheta;
          c.rbRemaining = (c.rbRemaining ?? 0) - dTheta;
          c.x = BUNDERAN_MANGGA.x + Math.cos(c.theta) * laneR;
          c.y = BUNDERAN_MANGGA.y + Math.sin(c.theta) * laneR;
          c.angle = c.theta - Math.PI * 0.5;
          if (c.rbRemaining <= 0) {
            // Smooth quadratic Bezier exit off CCW ring onto outbound LHD lane
            const exitTh = exitArm * Math.PI * 0.5 - 0.24;
            const p0x = BUNDERAN_MANGGA.x + Math.cos(exitTh) * laneR;
            const p0y = BUNDERAN_MANGGA.y + Math.sin(exitTh) * laneR;
            const p1 = rbArmPt(exitArm, BUNDERAN_MANGGA.outerR - 4, rbLaneOff * 0.65);
            const p2 = rbArmPt(exitArm, rbEntryOuterD, rbLaneOff);
            const estLen = Math.hypot(p1.x - p0x, p1.y - p0y) + Math.hypot(p2.x - p1.x, p2.y - p1.y);
            c.rbCurve = { p0x, p0y, p1x: p1.x, p1y: p1.y, p2x: p2.x, p2y: p2.y, len: Math.max(40, estLen) };
            c.rbT = 0;
            c.rbState = 'exit';
          }
        } else if (c.rbState === 'exit' && c.rbCurve) {
          c.rbT = (c.rbT ?? 0) + (effSpeed * dt) / c.rbCurve.len;
          const t = Math.min(1, c.rbT);
          const u = 1 - t;
          const cv = c.rbCurve;
          c.x = u * u * cv.p0x + 2 * u * t * cv.p1x + t * t * cv.p2x;
          c.y = u * u * cv.p0y + 2 * u * t * cv.p1y + t * t * cv.p2y;
          const tx = 2 * u * (cv.p1x - cv.p0x) + 2 * t * (cv.p2x - cv.p1x);
          const ty = 2 * u * (cv.p1y - cv.p0y) + 2 * t * (cv.p2y - cv.p1y);
          c.angle = Math.atan2(ty, tx);
          if (c.rbT >= 1) {
            c.rbDist = rbEntryOuterD;
            c.rbMaxD = rbArmMax[exitArm];
            c.rbState = 'depart';
          }
        } else if (c.rbState === 'depart') {
          c.rbDist = (c.rbDist ?? rbEntryOuterD) + effSpeed * dt;
          if (c.rbDist >= (c.rbMaxD ?? rbArmMax[exitArm])) {
            // Recycle cleanly onto the next arm with a guaranteed different exit arm (1, 2, or 3 quarter turns CCW)
            const nextEntry = (exitArm + 1) % 4;
            const turnSteps = 1 + ((Math.floor(this.elapsed * 3.7) + nextEntry) % 3);
            const nextExit = (nextEntry + turnSteps) % 4;
            c.rbEntryArm = nextEntry;
            c.rbExitArm = nextExit;
            c.rbDist = rbArmMax[nextEntry];
            c.rbMaxD = rbArmMax[nextEntry];
            c.rbState = 'approach';
            const pt = rbArmPt(nextEntry, c.rbDist, -rbLaneOff);
            c.x = pt.x;
            c.y = pt.y;
            c.angle = nextEntry * Math.PI * 0.5 + Math.PI;
          } else {
            const pt = rbArmPt(exitArm, c.rbDist, rbLaneOff);
            c.x = pt.x;
            c.y = pt.y;
            c.angle = exitArm * Math.PI * 0.5;
          }
        }

        const nearCar = Math.hypot(c.x - this.localX, c.y - this.localY) < 1750;
        c.mesh.visible = nearCar;
        if (nearCar) {
          c.mesh.position.set(wx(c.x), 0, wz(c.y));
          c.mesh.rotation.y = -c.angle;
        }
        continue;
      }
      if (c.axis === 'h') {
        c.x += c.dir * c.speed * dt;
        if (c.dir === 1 && c.x > c.maxPos) c.x = c.minPos;
        if (c.dir === -1 && c.x < c.minPos) c.x = c.maxPos;
      } else {
        c.y += c.dir * c.speed * dt;
        if (c.dir === 1 && c.y > c.maxPos) c.y = c.minPos;
        if (c.dir === -1 && c.y < c.minPos) c.y = c.maxPos;
      }
      const nearCar = Math.hypot(c.x - this.localX, c.y - this.localY) < 1750;
      c.mesh.visible = nearCar;
      if (nearCar) c.mesh.position.set(wx(c.x), 0, wz(c.y));
    }

    // Animate waving flags
    this.flags.forEach((f, idx) => {
      f.rotation.y = Math.sin(this.elapsed * 5 + idx) * 0.22;
    });

    // Drift fluffy low-poly clouds gently across the sky
    for (const c of this.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 210) c.group.position.x = -210;
    }

    // Event visuals
    if (this.worldEvent.kind === 'kerusuhan') {
      this.riotBeaconLight.intensity = Math.sin(this.elapsed * 10) > 0 ? 18 : 2;
      this.riotGroup.children.forEach((c, idx) => {
        c.position.y = Math.abs(Math.sin(this.elapsed * 6 + idx)) * 0.25;
      });
    } else {
      this.riotBeaconLight.intensity = 0;
    }

    if (this.worldEvent.kind === 'festival_mangga') {
      this.festivalRing.rotation.z += dt * 1.4;
      const s = 1 + Math.sin(this.elapsed * 4) * 0.08;
      this.festivalRing.scale.set(s, s, 1);
    }

    if (this.rainLines && this.rainLines.visible) {
      this.rainLines.position.set(px, 0, pz);
      const attr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i += 2) {
        let ry0 = attr.getY(i) - dt * 36;
        let ry1 = attr.getY(i + 1) - dt * 36;
        if (ry1 < 0) {
          const dropLen = ry1 - ry0;
          ry0 = 28 + Math.random() * 6;
          ry1 = ry0 + dropLen;
        }
        attr.setY(i, ry0);
        attr.setY(i + 1, ry1);
      }
      attr.needsUpdate = true;
    }
    if (this.rainRipples && this.rainRipples.mesh.visible) {
      this.rainRipples.mesh.position.set(px, 0, pz);
      this.rainRipples.uniforms.uTime.value = this.elapsed;
    }

    // Pulse shop markers & beacons
    const pulse = 0.92 + Math.sin(this.elapsed * 4) * 0.1;
    this.shopMarkers.forEach((m) => m.ring.scale.set(pulse, pulse, 1));
    if (this.missionBeaconGroup.visible) {
      this.missionBeaconGroup.rotation.y += dt * 0.9;
    }
    if (this.crimeBeaconGroup.visible) {
      this.crimeBeaconGroup.rotation.y -= dt * 1.4;
    }
    if (this.sideQuestBeaconGroup.visible) {
      this.sideQuestBeaconGroup.rotation.y += dt * 1.1;
    }

    // Cycle Traffic Lights smoothly (Red -> Green -> Yellow alternating E-W vs N-S)
    for (const u of this.trafficSignalUnits) {
      const cycle = ((this.elapsed + u.phaseOffset) % 12 + 12) % 12;
      const ewGreen = cycle < 4.5;
      const ewYellow = cycle >= 4.5 && cycle < 6.0;
      const nsGreen = cycle >= 6.0 && cycle < 10.5;
      const nsYellow = cycle >= 10.5;
      u.ewMats.r.color.setHex(ewGreen || ewYellow ? 0x3f3f46 : 0xef4444);
      u.ewMats.y.color.setHex(ewYellow ? 0xfacc15 : 0x3f3f46);
      u.ewMats.g.color.setHex(ewGreen ? 0x22c55e : 0x3f3f46);
      u.nsMats.r.color.setHex(nsGreen || nsYellow ? 0x3f3f46 : 0xef4444);
      u.nsMats.y.color.setHex(nsYellow ? 0xfacc15 : 0x3f3f46);
      u.nsMats.g.color.setHex(nsGreen ? 0x22c55e : 0x3f3f46);
    }

    // Update GPS Waypoint Beacon, Route Line & Floating Directional Arrow
    if (this.waypoint) {
      const dist = Math.hypot(this.waypoint.x - this.localX, this.waypoint.y - this.localY);
      if (dist < 78) {
        const arrivedLabel = this.waypoint.label;
        this.setWaypoint(null);
        this.callbacks.onWaypointArrived?.(arrivedLabel);
      } else {
        if (nowMs - this.lastRouteCalcTs > 450) {
          this.waypointRoute = computeRoadRoute(this.localX, this.localY, this.waypoint.x, this.waypoint.y);
          this.lastRouteCalcTs = nowMs;
        }
        const wpPulse = 0.94 + Math.sin(this.elapsed * 3.8) * 0.08;
        this.waypointBeaconGroup.scale.set(wpPulse, 1, wpPulse);

        const nextNode = this.waypointRoute[1] || this.waypoint;
        const dirAngle = Math.atan2(nextNode.y - this.localY, nextNode.x - this.localX);
        const arrowDist = this.currentVehicleId ? 54 : 34;
        this.waypointArrow.position.set(
          wx(this.localX + Math.cos(dirAngle) * arrowDist),
          2.65 + Math.sin(this.elapsed * 4.2) * 0.16,
          wz(this.localY + Math.sin(dirAngle) * arrowDist)
        );
        this.waypointArrow.rotation.y = -dirAngle + Math.PI / 2;
      }
    }

    // Pulse hiding & activity rings gently
    const ringPulse = 0.94 + Math.sin(this.elapsed * 3.8) * 0.08;
    for (const hr of this.hideRings) {
      hr.ring.scale.set(ringPulse, ringPulse, 1);
    }
    for (const ar of this.activityRings) {
      ar.ring.scale.set(ringPulse, ringPulse, 1);
    }

    // Active 3D Police Chase AI (~54-68% of player sprint speed 225, 2.6s reaction cooldown, 12s LOS escape)
    if (this.bustedCooldown > 0) this.bustedCooldown = Math.max(0, this.bustedCooldown - dt);
    if (this.policeReactionTimer > 0) {
      this.policeReactionTimer = Math.max(0, this.policeReactionTimer - dt);
    }
    if (this.wantedLevel > 0 && this.policeUnits.length > 0 && !this.inputLocked) {
      let anySpotted = false;
      let busted = false;
      const reacting = this.policeReactionTimer > 0;
      for (const pu of this.policeUnits) {
        const policeSpd =
          pu.mode === 'foot'
            ? this.wantedLevel === 1
              ? 122
              : 142
            : pu.mode === 'motor'
              ? 152
              : 168;
        const dx = this.localX - pu.x;
        const dy = this.localY - pu.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 520 && this.hasLineOfSight(pu.x, pu.y, this.localX, this.localY)) {
          anySpotted = true;
        }

        if (dist > 4) {
          const desiredAng = Math.atan2(dy, dx);
          pu.angle = lerpAngle(pu.angle, desiredAng, Math.min(1, dt * (pu.mode === 'foot' ? 3.8 : 2.5)));
          if (!reacting) {
            const rad = pu.mode === 'foot' ? 13 : pu.mode === 'motor' ? 16 : 22;
            const nx = pu.x + Math.cos(pu.angle) * policeSpd * dt;
            const ny = pu.y + Math.sin(pu.angle) * policeSpd * dt;
            if (canMoveTo(nx, pu.y, rad)) pu.x = nx;
            if (canMoveTo(pu.x, ny, rad)) pu.y = ny;
          }
          pu.group.position.set(wx(pu.x), 0, wz(pu.y));
          pu.group.rotation.y = -pu.angle;
          if (pu.mode === 'foot' && pu.rig) {
            pu.rig.animator?.updateLocomotion(dt, reacting ? 0 : policeSpd, 0, false);
          } else if (!reacting) {
            pu.wheels.forEach((w) => {
              w.rotation.z -= policeSpd * dt * 0.08;
            });
          }
        }
        if (pu.beaconL && pu.beaconR) {
          const blink = Math.sin(this.elapsed * 16 + pu.phase) > 0;
          pu.beaconL.visible = blink;
          pu.beaconR.visible = !blink;
        }
        // Arrest player only after reaction delay & grace period if police close in
        const catchDist = pu.mode === 'foot' ? 30 : pu.mode === 'motor' ? 36 : 42;
        if (!reacting && dist < catchDist && this.bustedCooldown <= 0) {
          const caughtCrime = this.activeCrime;
          this.clearPolice();
          this.activeCrime = null;
          this.crimeBeaconGroup.visible = false;
          this.callbacks.onBusted?.(caughtCrime);
          busted = true;
          break;
        }
      }

      // 12-second escape cooldown when player breaks line-of-sight behind buildings or leaves police radius
      if (!busted && this.policeUnits.length > 0) {
        if (!anySpotted) {
          this.policeEscapeTimer += dt;
          const secLeft = Math.max(0, Math.ceil(12.0 - this.policeEscapeTimer));
          if (nowMs - this.lastEscapeEmitAt > 240) {
            this.lastEscapeEmitAt = nowMs;
            this.emitPoliceEscape(secLeft);
          }
          if (this.policeEscapeTimer >= 12.0) {
            this.clearPolice();
            this.setLocalChatBubble('Aman! Berhasil lolos dari polisi.');
            this.callbacks.onEscapePolice?.();
          }
        } else {
          this.policeEscapeTimer = Math.max(0, this.policeEscapeTimer - dt * 2.5);
          this.emitPoliceEscape(null);
        }
      }
    } else if (this.lastEscapeSec !== null) {
      this.emitPoliceEscape(null);
    }

    // Autonomous real-life street event (Copet / Maling + Police Chase)
    this.updateStreetEvent(dt, nowMs);

    // Throttled network sync (~15 Hz)
    if (nowMs - this.lastSyncTs > 66) {
      this.lastSyncTs = nowMs;
      this.callbacks.onMoveSync({
        x: Math.round(this.localX * 10) / 10,
        y: Math.round(this.localY * 10) / 10,
        angle: Math.round(this.localAngle * 1000) / 1000,
        speed: Math.round(this.localSpeed),
        moving,
        vehicleId: this.currentVehicleId,
      });
    }

    // HUD callbacks only on change
    const dist = getDistrictName(this.localX, this.localY);
    if (dist !== this.lastDistrict) {
      this.lastDistrict = dist;
      this.callbacks.onDistrictChange(dist);
    }

    const kmh = Math.round(Math.abs(this.localSpeed) * 0.28);
    const vLabel = this.currentVehicleId ? this.vehicleRigs.get(this.currentVehicleId)?.data.label || null : null;
    if (kmh !== this.lastKmh) {
      this.lastKmh = kmh;
      this.callbacks.onSpeedChange(kmh, vLabel);
    }

    this.updateSpeechBubbles(nowMs);
    this.emitInteractionHints(false);
  }

  private emitInteractionHints(force: boolean): void {
    const hints = this.computeInteractionHints();
    const key = hints.map((h) => `${h.key}:${h.kind}:${h.label}`).join('|');
    if (force || key !== this.lastHintKey) {
      this.lastHintKey = key;
      this.callbacks.onInteractionChange(hints[0] || null);
      this.callbacks.onInteractionsChange?.(hints);
    }
  }

  private updateCamera(dt: number, px: number, pz: number): void {
    const isDriving = Boolean(this.currentVehicleId);
    const targetFov = isDriving ? 56 + Math.min(10, Math.abs(this.localSpeed) * 0.022) : 54;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.cameraMode === 'gta') {
      const dist = isDriving ? 15.8 : 10.6;
      const pitch = this.orbitPitch;
      const horiz = dist * Math.cos(pitch);
      const height = Math.max(2.0, dist * Math.sin(pitch) + (isDriving ? 1.55 : 1.75));
      const yaw = isDriving ? this.localAngle + this.orbitYawOffset : this.orbitYawOffset - Math.PI / 2;
      _desiredCam.set(
        px - Math.cos(yaw) * horiz,
        height,
        pz - Math.sin(yaw) * horiz
      );
      _camLookAt.set(
        px + (isDriving ? Math.cos(this.localAngle) * 3.5 : 0),
        isDriving ? 1.4 : 1.75,
        pz + (isDriving ? Math.sin(this.localAngle) * 3.5 : 0)
      );
    } else if (this.cameraMode === 'taktis') {
      const dist = isDriving ? 22 : 16;
      const yaw = this.orbitYawOffset + Math.PI / 2;
      _desiredCam.set(px + Math.cos(yaw) * dist, 18, pz + Math.sin(yaw) * dist);
      _camLookAt.set(px, 0.8, pz);
    } else {
      _desiredCam.set(px, 38, pz + 4.5);
      _camLookAt.set(px, 0, pz);
    }

    const lam = isDriving ? 5.5 : 7.5;
    _camTargetPos.set(
      THREE.MathUtils.damp(this.camPosCurrent.x, _desiredCam.x, lam, dt),
      THREE.MathUtils.damp(this.camPosCurrent.y, _desiredCam.y, lam, dt),
      THREE.MathUtils.damp(this.camPosCurrent.z, _desiredCam.z, lam, dt)
    );
    this.camPosCurrent.copy(_camTargetPos);

    this.camLookCurrent.set(
      THREE.MathUtils.damp(this.camLookCurrent.x, _camLookAt.x, 9, dt),
      THREE.MathUtils.damp(this.camLookCurrent.y, _camLookAt.y, 9, dt),
      THREE.MathUtils.damp(this.camLookCurrent.z, _camLookAt.z, 9, dt)
    );

    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
  }

  private computeInteriorCameraTarget(
    px: number,
    py: number,
    pz: number,
    bounds: { origin: THREE.Vector3; halfW: number; halfD: number; wallH: number },
    outPos: THREE.Vector3,
    outLook: THREE.Vector3
  ): void {
    const yaw = this.orbitYawOffset;
    const pitch = THREE.MathUtils.clamp(this.orbitPitch, 0.14, 0.52);
    // Comfortable third-person indoor framing (4.9m back, ~2.2–2.5m elevated) looking ahead into the room
    const desiredDist = 4.9;
    const horiz = desiredDist * Math.cos(pitch);
    const margin = 0.55;
    const cx = THREE.MathUtils.clamp(
      px - Math.sin(yaw) * horiz,
      bounds.origin.x - bounds.halfW + margin,
      bounds.origin.x + bounds.halfW - margin
    );
    const cz = THREE.MathUtils.clamp(
      pz + Math.cos(yaw) * horiz,
      bounds.origin.z - bounds.halfD + margin,
      bounds.origin.z + bounds.halfD - margin
    );
    const cy = THREE.MathUtils.clamp(
      py + THREE.MathUtils.clamp(desiredDist * Math.sin(pitch) + 1.1, 2.05, 2.55),
      bounds.origin.y + 1.5,
      bounds.origin.y + bounds.wallH - 0.55
    );
    outPos.set(cx, cy, cz);

    // Aim slightly ahead of the character toward the room center so camera never stares into the back of their head
    const lookAhead = 2.4;
    const lx = THREE.MathUtils.clamp(
      px + Math.sin(yaw) * lookAhead,
      bounds.origin.x - bounds.halfW + 0.8,
      bounds.origin.x + bounds.halfW - 0.8
    );
    const lz = THREE.MathUtils.clamp(
      pz - Math.cos(yaw) * lookAhead,
      bounds.origin.z - bounds.halfD + 0.8,
      bounds.origin.z + bounds.halfD - 0.8
    );
    outLook.set(lx, py + 1.55, lz);
  }

  private snapInteriorCamera(
    px: number,
    py: number,
    pz: number,
    bounds: { origin: THREE.Vector3; halfW: number; halfD: number; wallH: number }
  ): void {
    this.camera.near = 0.15;
    this.camera.fov = 56;
    this.camera.updateProjectionMatrix();
    this.computeInteriorCameraTarget(px, py, pz, bounds, this.camPosCurrent, this.camLookCurrent);
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
    this.camera.updateMatrixWorld();
  }

  private updateInteriorCamera(
    dt: number,
    px: number,
    py: number,
    pz: number,
    bounds: { origin: THREE.Vector3; halfW: number; halfD: number; wallH: number }
  ): void {
    this.computeInteriorCameraTarget(px, py, pz, bounds, _desiredCam, _camLookAt);
    const margin = 0.55;
    this.camPosCurrent.set(
      THREE.MathUtils.clamp(
        THREE.MathUtils.damp(this.camPosCurrent.x, _desiredCam.x, 10, dt),
        bounds.origin.x - bounds.halfW + margin,
        bounds.origin.x + bounds.halfW - margin
      ),
      THREE.MathUtils.clamp(
        THREE.MathUtils.damp(this.camPosCurrent.y, _desiredCam.y, 10, dt),
        bounds.origin.y + 1.5,
        bounds.origin.y + bounds.wallH - 0.55
      ),
      THREE.MathUtils.clamp(
        THREE.MathUtils.damp(this.camPosCurrent.z, _desiredCam.z, 10, dt),
        bounds.origin.z - bounds.halfD + margin,
        bounds.origin.z + bounds.halfD - margin
      )
    );
    this.camLookCurrent.set(
      THREE.MathUtils.damp(this.camLookCurrent.x, _camLookAt.x, 11, dt),
      THREE.MathUtils.damp(this.camLookCurrent.y, _camLookAt.y, 11, dt),
      THREE.MathUtils.damp(this.camLookCurrent.z, _camLookAt.z, 11, dt)
    );
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
  }

  private computeInteractionHints(): InteractionHint[] {
    const hints: InteractionHint[] = [];
    if (this.insideMallF2 && this.mallFloor2Interior) {
      if (this.mallFloor2Interior.isNearEscalator(this.mallF2X, this.mallF2Z)) {
        hints.push({ key: 'E', kind: 'mall_f2_down', label: 'Turun ke Lantai 1' });
      }
      const zone = this.mallFloor2Interior.findNearestZone(this.mallF2X, this.mallF2Z);
      if (zone) {
        hints.push({ key: 'F', kind: 'mall_f2_zone', label: zone.promptLabel });
      }
      return hints;
    }

    if (this.insideMall && this.mallInterior) {
      if (this.mallInterior.isNearEscalatorUp(this.mallX, this.mallZ)) {
        hints.push({ key: 'E', kind: 'mall_escalator_up', label: 'Naik Eskalator · Lantai 2' });
      }
      if (this.mallInterior.isNearExit(this.mallX, this.mallZ)) {
        hints.push({ key: 'E', kind: 'mall_exit', label: 'Keluar Mall' });
      }
      const vendor = this.mallInterior.findNearestVendor(this.mallX, this.mallZ);
      if (vendor) {
        hints.push({
          key: 'F',
          kind: 'mall_vendor',
          label: vendor.promptLabel.replace(/^\[[EFR]\]\s*/, ''),
          vendorId: vendor.id,
        });
      }
      return hints;
    }

    if (this.insideMpp && this.mppInterior) {
      if (this.mppInterior.isNearExit(this.mppX, this.mppZ)) {
        hints.push({ key: 'E', kind: 'mpp_exit', label: 'Keluar MPP' });
      }
      const counter = this.mppInterior.findNearestCounter(this.mppX, this.mppZ);
      if (counter) {
        hints.push({
          key: 'F',
          kind: 'mpp_counter',
          label: counter.promptLabel.replace(/^\[[EFR]\]\s*/, ''),
          counterId: counter.id,
        });
      }
      return hints;
    }

    if (this.insideOffice && this.officeInterior && this.activeOfficeId) {
      if (this.officeInterior.isNearExit(this.officeX, this.officeZ)) {
        hints.push({ key: 'E', kind: 'office_exit', label: 'Keluar Gedung' });
      }
      if (this.officeInterior.isNearAttendance(this.officeX, this.officeZ) && this.activeOfficeId !== 'bank') {
        hints.push({
          key: 'F',
          kind: 'office_attendance',
          label: 'Mesin Absensi · Masuk / Pulang',
          workplaceId: this.activeOfficeId,
        });
      } else if (this.officeInterior.isNearBankTeller(this.officeX, this.officeZ)) {
        hints.push({
          key: 'F',
          kind: 'bank_bri',
          label: 'Teller BRI · Saldo / Setor / Tarik',
        });
      } else {
        const cw = this.officeInterior.findNearestCoworker(this.officeX, this.officeZ);
        if (cw) {
          hints.push({
            key: 'F',
            kind: 'office_coworker',
            label: `Bicara · ${cw.name} (${cw.role})`,
            coworkerId: cw.id,
          });
        }
      }
      return hints;
    }

    if (this.insideMinimarket && this.minimarketInterior) {
      if (this.minimarketInterior.isNearExit(this.miniX, this.miniZ)) {
        hints.push({ key: 'E', kind: 'minimarket_exit', label: 'Keluar Minimarket' });
      }
      if (this.minimarketInterior.isNearCashier(this.miniX, this.miniZ)) {
        hints.push({
          key: 'F',
          kind: 'minimarket_cashier',
          label: `Bayar / Belanja · ${this.activeMinimarketName}`,
          shopId: this.activeMinimarketBrand,
        });
      }
      return hints;
    }

    if (this.insideMasjid && this.masjidInterior) {
      if (this.masjidInterior.isNearExit(this.masjidX, this.masjidZ)) {
        hints.push({ key: 'E', kind: 'masjid_exit', label: 'Keluar Masjid' });
      }
      if (this.masjidInterior.isNearWudhu(this.masjidX, this.masjidZ)) {
        hints.push({ key: 'F', kind: 'masjid_wudhu', label: 'Wudhu · Bersihkan Diri' });
      } else if (this.masjidInterior.isNearPrayerHall(this.masjidX, this.masjidZ)) {
        hints.push({ key: 'F', kind: 'masjid_sholat', label: 'Sholat · Pulihkan Stamina & Tenang' });
      }
      return hints;
    }

    if (this.insideKaraoke && this.karaokeInterior) {
      if (this.karaokeInterior.isNearExit(this.karaokeX, this.karaokeZ)) {
        hints.push({ key: 'E', kind: 'karaoke_exit', label: `Keluar ${this.activeKaraokeName}` });
      }
      if (this.karaokeInterior.isNearReception(this.karaokeX, this.karaokeZ)) {
        hints.push({ key: 'F', kind: 'karaoke_reception', label: 'Pesan Room, Minuman & LC' });
      } else {
        const nearRoom = this.karaokeInterior.getNearRoomId(this.karaokeX, this.karaokeZ);
        const booking = this.karaokeInterior.getBooking();
        if (nearRoom && booking && booking.roomId === nearRoom) {
          hints.push({
            key: 'F',
            kind: 'karaoke_sing',
            label: booking.withLc ? 'Nyanyi & Seru-seruan Bareng LC!' : 'Nyanyi & Seru-seruan!',
          });
        } else if (nearRoom) {
          hints.push({
            key: 'F',
            kind: 'karaoke_reception',
            label: 'Pesan Room Ini di Resepsionis',
          });
        }
      }
      return hints;
    }

    // [E] Enter / Exit doors, buildings, hiding spots, vehicles
    if (this.currentVehicleId) {
      hints.push({ key: 'E', kind: 'vehicle', label: 'Keluar Kendaraan · H Klakson', vehicleId: this.currentVehicleId });
    } else {
      const miniEnt = this.findNearestMinimarketEntrance(84);
      const masjidEnt = !miniEnt ? this.findNearestMasjidEntrance(92) : null;
      const karEnt = !miniEnt && !masjidEnt ? this.findNearestKaraoke(92) : null;
      const place = !miniEnt && !masjidEnt && !karEnt ? this.findNearestPlace(86) : null;
      const wpEnt = !miniEnt && !masjidEnt && !karEnt && !place ? this.findNearestWorkplaceEntrance(96) : null;
      if (miniEnt) {
        hints.push({
          key: 'E',
          kind: 'minimarket_enter',
          label: `Masuk ${miniEnt.name}`,
          shopId: miniEnt.shopId,
        });
      } else if (masjidEnt) {
        hints.push({
          key: 'E',
          kind: 'masjid_enter',
          label: `Masuk ${masjidEnt.name}`,
          venueId: masjidEnt.id,
        });
      } else if (karEnt) {
        hints.push({
          key: 'E',
          kind: 'karaoke_enter',
          label: `Masuk ${karEnt.name}`,
          venueId: karEnt.id,
        });
      } else if (place) {
        hints.push({ key: 'E', kind: 'shop', label: `Masuk ${place.name}`, shopId: place.shopId });
      } else if (wpEnt) {
        hints.push({
          key: 'E',
          kind: wpEnt.kind === 'mpp' ? 'mpp_enter' : 'office_enter',
          label: `Masuk ${wpEnt.name}`,
          workplaceId: wpEnt.workplaceId,
        });
      } else {
        const housing = this.findNearestHousing(78);
        if (housing) {
          hints.push({
            key: 'E',
            kind: 'housing',
            label: housing.kind === 'rumah' ? 'Masuk Rumah Pribadi' : `Masuk ${housing.name}`,
            housingId: housing.id,
          });
        } else {
          const hideSpot = this.findNearestHidingSpot(82);
          if (hideSpot) {
            hints.push({
              key: 'E',
              kind: 'hide',
              label:
                this.wantedLevel > 0
                  ? `Sembunyi · ${hideSpot.name}`
                  : `Pos Ronda · ${hideSpot.district}`,
              hideSpotId: hideSpot.id,
            });
          } else {
            const nearestVeh = this.findNearestVehicle(72);
            if (nearestVeh && !nearestVeh.data.driverClientId) {
              const v = nearestVeh.data;
              const needsSteal =
                v.isOfficial &&
                ((v.agency && v.agency !== this.profile.agency) ||
                  getRankByXp(this.profile.xp).level < ESELON_IV_MIN_LEVEL);
              if (!needsSteal) {
                hints.push({ key: 'E', kind: 'vehicle', label: `Masuk ${v.label}`, vehicleId: v.id });
              }
            }
          }
        }
      }
    }

    // [F] Interact / Talk / Buy / Activities / Missions / Attendance / Online Players / Catch Thief
    let addedF = false;
    if (this.streetEvent) {
      const td = Math.hypot(this.streetEvent.thief.x - this.localX, this.streetEvent.thief.y - this.localY);
      if (td < 82) {
        hints.push({ key: 'F', kind: 'street_thief', label: 'Tangkap Copet! (+Hadiah)' });
        addedF = true;
      }
    }
    if (!addedF && this.activeSideQuest) {
      const d = Math.hypot(this.localX - this.activeSideQuest.targetX, this.localY - this.activeSideQuest.targetY);
      if (d < 105) {
        hints.push({ key: 'F', kind: 'sidequest_complete', label: `Antar · ${this.activeSideQuest.targetName}` });
        addedF = true;
      }
    }
    if (!addedF && this.activeMission) {
      const d = Math.hypot(this.localX - this.activeMission.targetX, this.localY - this.activeMission.targetY);
      if (d < 105) {
        hints.push({ key: 'F', kind: 'mission_complete', label: `Selesaikan · ${this.activeMission.targetName}` });
        addedF = true;
      }
    }
    if (!addedF && !this.currentVehicleId) {
      const actSpot = this.findNearestActivitySpot(84);
      if (actSpot) {
        hints.push({
          key: 'F',
          kind: 'activity',
          label: actSpot.kind === 'fishing' ? `Memancing · ${actSpot.name}` : `Olahraga · ${actSpot.name}`,
          activitySpotId: actSpot.id,
        });
        addedF = true;
      }
    }
    if (!addedF && !this.currentVehicleId) {
      const remoteP = this.findNearestRemotePlayer(82);
      if (remoteP) {
        hints.push({
          key: 'F',
          kind: 'remote_player',
          label: `Interaksi · ${remoteP.name} (Uang / Tukar)`,
          remoteClientId: remoteP.clientId,
        });
        addedF = true;
      }
    }
    if (!addedF && !this.currentVehicleId) {
      if (Math.hypot(this.localX - 1126, this.localY - 2409) < 96) {
        hints.push({ key: 'F', kind: 'bank_bri', label: 'Bank BRI · Saldo / Setor / Tarik' });
        addedF = true;
      }
    }
    if (!addedF && !this.currentVehicleId) {
      const npc = this.findNearestNpc(62);
      if (npc) {
        if (npc.def.role === 'pengepul_ikan') {
          hints.push({ key: 'F', kind: 'fish_buyer', label: 'Jual Ikan · Bu Karsini', npcId: npc.def.id });
        } else {
          hints.push({ key: 'F', kind: 'npc', label: `Bicara · ${npc.def.name}`, npcId: npc.def.id });
        }
        addedF = true;
      }
    }
    if (!addedF && !this.currentVehicleId) {
      const prop = this.findNearestProperty(102);
      if (prop) {
        const own = this.propertyOwners[prop.id];
        hints.push({
          key: 'F',
          kind: 'property',
          label: own
            ? own.isPlayer
              ? `Rumahku · ${prop.name}`
              : `Milik ${own.ownerName}`
            : `Beli ${prop.kind === 'land' ? 'Tanah' : 'Rumah'} · ${formatRupiah(prop.price)}`,
          propertyId: prop.id,
        });
        addedF = true;
      }
    }
    if (!addedF && !this.currentVehicleId) {
      const hosp = this.findNearestHospital(92);
      if (hosp) {
        hints.push({ key: 'F', kind: 'hospital', label: `Berobat · ${hosp.shortLabel}`, venueId: hosp.id });
        addedF = true;
      }
    }
    if (!addedF && !this.currentVehicleId) {
      const gym = this.findNearestGym(92);
      if (gym) {
        hints.push({ key: 'F', kind: 'gym', label: `Latihan · ${gym.name}`, venueId: gym.id });
        addedF = true;
      }
    }
    if (!addedF && !this.currentVehicleId) {
      const kar = this.findNearestKaraoke(92);
      if (kar) {
        hints.push({ key: 'F', kind: 'karaoke', label: `Karaoke · ${kar.name}`, venueId: kar.id });
        addedF = true;
      }
    }
    if (!addedF && !this.currentVehicleId) {
      if (Math.hypot(this.localX - HIDDEN_SPA_SPOT.x, this.localY - HIDDEN_SPA_SPOT.y) < 72) {
        hints.push({ key: 'F', kind: 'hidden_spa', label: 'Masuk Gang Sepi · ???' });
        addedF = true;
      }
    }
    if (!addedF && !this.currentVehicleId) {
      const ag = AGENCY_MAP[this.profile.agency] || AGENCY_MAP.pemda;
      if (Math.hypot(this.localX - ag.spawnX, this.localY - ag.spawnY) < 96) {
        hints.push({
          key: 'F',
          kind: 'attendance',
          label:
            this.attendanceMode === 'in'
              ? `Absensi & Misi · ${ag.shortName}`
              : this.attendanceMode === 'out'
                ? `Absen Pulang · ${ag.shortName}`
                : `Kantor ${ag.shortName} · Absensi / Misi`,
        });
      }
    }

    // [R] Steal / Risky / Illegal actions
    if (this.activeCrime) {
      const d = Math.hypot(this.localX - this.activeCrime.targetX, this.localY - this.activeCrime.targetY);
      if (d < 110) {
        hints.push({ key: 'R', kind: 'crime_complete', label: `Aksi · ${this.activeCrime.targetName}` });
      }
    } else if (!this.currentVehicleId) {
      const nearestVeh = this.findNearestVehicle(72);
      if (nearestVeh && !nearestVeh.data.driverClientId) {
        const v = nearestVeh.data;
        if (v.isOfficial && v.agency && v.agency !== this.profile.agency) {
          hints.push({
            key: 'R',
            kind: 'vehicle_steal',
            label: `Mencuri ${v.label}`,
            vehicleId: v.id,
          });
        } else if (v.isOfficial && getRankByXp(this.profile.xp).level < ESELON_IV_MIN_LEVEL) {
          hints.push({
            key: 'R',
            kind: 'vehicle_steal',
            label: `Mencuri ${v.label} (Eselon IV)`,
            vehicleId: v.id,
          });
        }
      }
    }

    return hints;
  }

  private renderMinimap(): void {
    const mc = this.minimapCanvas;
    if (!mc) return;
    const ctx = mc.getContext('2d');
    if (!ctx) return;

    const w = mc.width;
    const h = mc.height;
    const cx = w / 2;
    const cy = h / 2;

    const pAngle = this.insideMallF2
      ? this.mallF2Angle
      : this.insideMall
        ? this.mallAngle
        : this.insideMpp
          ? this.mppAngle
          : this.insideOffice
            ? this.officeAngle
            : this.insideMinimarket
              ? this.miniAngle
              : this.insideMasjid
                ? this.masjidAngle
                : this.insideKaraoke
                  ? this.karaokeAngle
                  : this.localAngle;
    const pX = this.insideMall || this.insideMallF2
      ? this.savedOutdoorPos.x
      : this.insideMpp
        ? this.savedMppOutdoorPos.x
        : this.insideOffice
          ? this.savedOfficeOutdoorPos.x
          : this.insideMinimarket
            ? this.savedMiniOutdoorPos.x
            : this.insideMasjid
              ? this.savedMasjidOutdoorPos.x
              : this.insideKaraoke
                ? this.savedKaraokeOutdoorPos.x
                : this.localX;
    const pY = this.insideMall || this.insideMallF2
      ? this.savedOutdoorPos.y
      : this.insideMpp
        ? this.savedMppOutdoorPos.y
        : this.insideOffice
          ? this.savedOfficeOutdoorPos.y
          : this.insideMinimarket
            ? this.savedMiniOutdoorPos.y
            : this.insideMasjid
              ? this.savedMasjidOutdoorPos.y
              : this.insideKaraoke
                ? this.savedKaraokeOutdoorPos.y
                : this.localY;

    // 1:1 uniform player-centered radar scale (toggleable zoom 1x / 2x)
    const s = (this.minimapZoom === 2 ? 0.24 : 0.13) * (w / 200);
    const mx = (x: number) => cx + (x - pX) * s;
    const my = (y: number) => cy + (y - pY) * s;

    // Clean solid high-contrast background
    ctx.fillStyle = '#0f1722';
    ctx.fillRect(0, 0, w, h);

    // City terrain landmass
    ctx.fillStyle = '#1b2634';
    ctx.fillRect(mx(0), my(0), WORLD_WIDTH * s, WORLD_HEIGHT * s);

    // Parks / green areas
    ctx.fillStyle = '#22543d';
    for (const pk of PARKS) {
      ctx.fillRect(mx(pk.x), my(pk.y), pk.w * s, pk.h * s);
    }

    // Beach & Java Sea (Pantai Karangsong)
    ctx.fillStyle = '#bda16a';
    ctx.fillRect(mx(BEACH_ZONE.x), my(0), BEACH_ZONE.w * s, WORLD_HEIGHT * s);
    ctx.fillStyle = '#14668a';
    ctx.fillRect(mx(SEA_SHORE_X), my(0), (WORLD_WIDTH - SEA_SHORE_X) * s, WORLD_HEIGHT * s);

    // River (Sungai Cimanuk)
    ctx.strokeStyle = '#14668a';
    ctx.lineWidth = Math.max(4, RIVER_HALF_WIDTH * 2 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let y = 0; y <= WORLD_HEIGHT; y += 80) {
      const rx = mx(RIVER_CENTER_X(y));
      if (y === 0) ctx.moveTo(rx, my(y));
      else ctx.lineTo(rx, my(y));
    }
    ctx.stroke();

    // Pier
    ctx.fillStyle = '#9a6b39';
    ctx.fillRect(mx(PIER_RECT.x), my(PIER_RECT.y), Math.max(6, PIER_RECT.w * s), Math.max(3, PIER_RECT.h * s));

    // High-contrast Roads: subtle white edge border underneath dark gray asphalt
    ctx.fillStyle = 'rgba(226, 232, 240, 0.5)';
    for (const r of ROADS) {
      ctx.fillRect(mx(r.x) - 1, my(r.y) - 1, r.w * s + 2, r.h * s + 2);
    }
    ctx.fillStyle = '#2f3947';
    for (const r of ROADS) {
      ctx.fillRect(mx(r.x), my(r.y), r.w * s, r.h * s);
    }
    // Subtle center dashed lane hints at closer zoom
    if (this.minimapZoom === 2) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 0.8;
      ctx.setLineDash([4, 5]);
      for (const r of ROADS) {
        ctx.beginPath();
        if (r.w > r.h) {
          ctx.moveTo(mx(r.x), my(r.y + r.h / 2));
          ctx.lineTo(mx(r.x + r.w), my(r.y + r.h / 2));
        } else {
          ctx.moveTo(mx(r.x + r.w / 2), my(r.y));
          ctx.lineTo(mx(r.x + r.w / 2), my(r.y + r.h));
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Bridges & parking lots
    ctx.fillStyle = '#475569';
    for (const br of BRIDGES) {
      ctx.fillRect(mx(br.x), my(br.y), Math.max(3, br.w * s), Math.max(2, br.h * s));
    }
    ctx.fillStyle = '#253041';
    for (const pk of PARKING_LOTS) {
      ctx.fillRect(mx(pk.x), my(pk.y), pk.w * s, pk.h * s);
    }

    // Bunderan Mangga (1:1 hollow circular asphalt ring + dashed divider + curb + green island + golden Mangga)
    {
      const bx = mx(BUNDERAN_MANGGA.x);
      const by = my(BUNDERAN_MANGGA.y);
      const boR = BUNDERAN_MANGGA.outerR * s;
      const biR = BUNDERAN_MANGGA.innerR * s;
      const bmR = (boR + biR) * 0.5;

      // Asphalt ring
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(bx, by, boR, 0, Math.PI * 2);
      ctx.fill();

      // Dashed white mid-lane divider
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = Math.max(0.7, s * 3.5);
      ctx.setLineDash([Math.max(2, s * 14), Math.max(2, s * 12)]);
      ctx.beginPath();
      ctx.arc(bx, by, bmR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Outer curb arc borders (all 4 diagonal quadrants)
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
      ctx.lineWidth = 1.25;
      const curbArcs: Array<[number, number]> = [
        [0.48, 1.09],
        [2.05, 2.66],
        [-2.66, -2.05],
        [-1.09, -0.48],
      ];
      for (const [a0, a1] of curbArcs) {
        ctx.beginPath();
        ctx.arc(bx, by, boR, a0, a1);
        ctx.stroke();
      }

      // Symmetric crosswalk ticks (S, N, E, W)
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.8)';
      ctx.lineWidth = Math.max(0.8, s * 3);
      const zLen = Math.max(1.8, s * 8);
      ctx.beginPath();
      ctx.moveTo(bx - zLen, my(BUNDERAN_MANGGA.y + BUNDERAN_MANGGA.outerR + 10));
      ctx.lineTo(bx + zLen, my(BUNDERAN_MANGGA.y + BUNDERAN_MANGGA.outerR + 10));
      ctx.moveTo(bx - zLen, my(BUNDERAN_MANGGA.y - BUNDERAN_MANGGA.outerR - 10));
      ctx.lineTo(bx + zLen, my(BUNDERAN_MANGGA.y - BUNDERAN_MANGGA.outerR - 10));
      ctx.moveTo(mx(BUNDERAN_MANGGA.x + BUNDERAN_MANGGA.outerR + 10), by - zLen);
      ctx.lineTo(mx(BUNDERAN_MANGGA.x + BUNDERAN_MANGGA.outerR + 10), by + zLen);
      ctx.moveTo(mx(BUNDERAN_MANGGA.x - BUNDERAN_MANGGA.outerR - 10), by - zLen);
      ctx.lineTo(mx(BUNDERAN_MANGGA.x - BUNDERAN_MANGGA.outerR - 10), by + zLen);
      ctx.stroke();

      // Central landscaped green island with crisp white curb
      ctx.fillStyle = '#2d6a4f';
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(3, biR), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Golden Mangga monument center
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(2.1, biR * 0.42), 0, Math.PI * 2);
      ctx.fill();
    }

    // Alun-Alun Monumen Bambu Runcing mini marker
    {
      const ax = mx(1468);
      const ay = my(1374);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(ax, ay, Math.max(2.2, 18 * s), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(ax, ay - Math.max(2.8, 22 * s));
      ctx.lineTo(ax - Math.max(1.8, 12 * s), ay + Math.max(1.6, 10 * s));
      ctx.lineTo(ax + Math.max(1.8, 12 * s), ay + Math.max(1.6, 10 * s));
      ctx.closePath();
      ctx.fill();
    }

    // Railway line
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(mx(0), my(RAILWAY_Y));
    ctx.lineTo(mx(SEA_SHORE_X), my(RAILWAY_Y));
    ctx.stroke();
    ctx.setLineDash([]);

    // Distinct filled building footprints with crisp outlines
    for (const b of BUILDINGS) {
      const bx = mx(b.x);
      const by = my(b.y);
      const bw = Math.max(2, b.w * s);
      const bh = Math.max(2, b.h * s);
      if (bx + bw < -8 || bx > w + 8 || by + bh < -8 || by > h + 8) continue;

      if (b.agencyId) {
        ctx.fillStyle = AGENCY_MAP[b.agencyId].color;
      } else if (b.kind === 'mpp') {
        ctx.fillStyle = '#0284c7';
      } else if (b.kind === 'bank') {
        ctx.fillStyle = '#1d4ed8';
      } else if (b.kind === 'fish_market') {
        ctx.fillStyle = '#06b6d4';
      } else if (b.kind === 'mall') {
        ctx.fillStyle = '#ec4899';
      } else if (b.kind === 'swalayan') {
        ctx.fillStyle = '#38bdf8';
      } else if (b.kind === 'cafe' || b.kind === 'showroom') {
        ctx.fillStyle = '#f59e0b';
      } else if (b.kind === 'mosque') {
        ctx.fillStyle = '#10b981';
      } else if (b.kind === 'sport_center') {
        ctx.fillStyle = '#16a34a';
      } else if (b.kind === 'minimarket') {
        ctx.fillStyle =
          b.shopId === 'alfamart' ? '#ef4444' : b.shopId === 'indomaret' ? '#2563eb' : '#14b8a6';
      } else if (b.housingId) {
        ctx.fillStyle = b.housingId === this.profile.housingId ? '#a855f7' : '#7c3aed';
      } else if (b.kind === 'station') {
        ctx.fillStyle = '#ea580c';
      } else if (b.kind === 'hospital') {
        ctx.fillStyle = '#0d9488';
      } else if (b.kind === 'gym') {
        ctx.fillStyle = '#84cc16';
      } else if (b.kind === 'karaoke') {
        ctx.fillStyle = '#c026d3';
      } else if (b.kind === 'hidden_spa') {
        // Deliberately blended in as a plain muted block — NO map icon or highlight!
        ctx.fillStyle = '#3d4c61';
      } else if (b.kind === 'house') {
        ctx.fillStyle = '#3d4c61';
      } else {
        ctx.fillStyle = '#4f5f76';
      }
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = b.kind === 'bank' ? '#f97316' : 'rgba(15,23,42,0.75)';
      ctx.lineWidth = b.kind === 'bank' ? 1.3 : 0.7;
      ctx.strokeRect(bx, by, bw, bh);
    }

    // Crisp color-coded landmark badges with readable labels (b_hidden_spa intentionally omitted!)
    const badges: Array<{ txt: string; x: number; y: number; bg: string; fg: string }> = [
      { txt: 'KPU', x: 1060, y: 1980, bg: '#dc2626', fg: '#ffffff' },
      { txt: 'BRI', x: 1002, y: 2410, bg: '#00529c', fg: '#fed7aa' },
      { txt: 'Mall', x: 1945, y: 1000, bg: '#db2777', fg: '#ffffff' },
      { txt: 'MPP', x: 1026, y: 142, bg: '#0284c7', fg: '#ffffff' },
      { txt: 'Ikan', x: 3594, y: 1585, bg: '#0891b2', fg: '#ffffff' },
      { txt: 'Mini', x: 248, y: 1026, bg: '#ef4444', fg: '#ffffff' },
      { txt: 'Mini', x: 2010, y: 564, bg: '#2563eb', fg: '#ffffff' },
      { txt: 'Sport', x: 1468, y: 268, bg: '#16a34a', fg: '#ffffff' },
      { txt: 'Sport', x: 1470, y: 1425, bg: '#16a34a', fg: '#ffffff' },
      { txt: 'Masjid', x: 1008, y: 1370, bg: '#059669', fg: '#ffffff' },
    ];
    for (const hs of HOSPITAL_SPOTS) {
      badges.push({ txt: 'RS', x: hs.x, y: hs.y, bg: '#0d9488', fg: '#ffffff' });
    }
    for (const gs of GYM_SPOTS) {
      badges.push({ txt: 'Gym', x: gs.x, y: gs.y, bg: '#65a30d', fg: '#ffffff' });
    }
    for (const ks of KARAOKE_SPOTS) {
      badges.push({ txt: 'K', x: ks.x, y: ks.y, bg: '#a21caf', fg: '#fef08a' });
    }
    for (const p of PROPERTY_LISTINGS) {
      const own = this.propertyOwners[p.id];
      badges.push({
        txt: own ? (own.isPlayer ? 'Milik' : 'Terjual') : p.kind === 'land' ? 'Tanah' : 'Rumah',
        x: p.x + p.w / 2,
        y: p.y + p.h / 2,
        bg: own ? (own.isPlayer ? '#10b981' : '#475569') : '#d97706',
        fg: '#ffffff',
      });
    }
    for (const hOpt of HOUSING_OPTIONS) {
      badges.push({
        txt: hOpt.id === this.profile.housingId ? 'Kost*' : 'Kost',
        x: hOpt.x,
        y: hOpt.y,
        bg: '#7c3aed',
        fg: '#ffffff',
      });
    }

    ctx.font = 'bold 8.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const b of badges) {
      const bx = mx(b.x);
      const by = my(b.y);
      if (bx < 12 || bx > w - 12 || by < 10 || by > h - 10) continue;
      const tw = ctx.measureText(b.txt).width + 6;
      ctx.fillStyle = b.bg;
      ctx.fillRect(bx - tw / 2, by - 5.5, tw, 11);
      ctx.strokeStyle = 'rgba(15,23,42,0.85)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(bx - tw / 2, by - 5.5, tw, 11);
      ctx.fillStyle = b.fg;
      ctx.fillText(b.txt, bx, by + 0.3);
    }

    // Hiding & activity pins
    for (const hs of HIDING_SPOTS) {
      const hx = mx(hs.x);
      const hy = my(hs.y);
      if (hx < -4 || hx > w + 4 || hy < -4 || hy > h + 4) continue;
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(hx - 2, hy - 2, 4, 4);
    }

    // Mission / Crime / SideQuest / Remote players
    if (this.activeMission) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(mx(this.activeMission.targetX), my(this.activeMission.targetY), 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    if (this.activeCrime) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(mx(this.activeCrime.targetX), my(this.activeCrime.targetY), 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.activeSideQuest) {
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(mx(this.activeSideQuest.targetX), my(this.activeSideQuest.targetY), 4.0, 0, Math.PI * 2);
      ctx.fill();
    }
    this.remoteRigs.forEach((rp) => {
      const rx = mx(rp.rx);
      const ry = my(rp.ry);
      if (rx < -4 || rx > w + 4 || ry < -4 || ry > h + 4) return;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Live Autonomous Street Event (Thief + Police blips)
    if (this.streetEvent) {
      const tx = mx(this.streetEvent.thief.x);
      const ty = my(this.streetEvent.thief.y);
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(tx, ty, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const off of this.streetEvent.officers) {
        ctx.fillStyle = Math.sin(this.elapsed * 16 + off.phase) > 0 ? '#ef4444' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(mx(off.x), my(off.y), 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Active police chase dots
    for (const pu of this.policeUnits) {
      ctx.fillStyle = Math.sin(this.elapsed * 14) > 0 ? '#ef4444' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(mx(pu.x), my(pu.y), 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active GPS Waypoint Route Line & Target Pin
    if (this.waypoint && this.waypointRoute.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([4.5, 3]);
      ctx.beginPath();
      this.waypointRoute.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(mx(pt.x), my(pt.y));
        else ctx.lineTo(mx(pt.x), my(pt.y));
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(mx(this.waypoint.x), my(this.waypoint.y), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Crisp North compass mark (top-center)
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(241,245,249,0.85)';
    ctx.fillText('U', cx, 3);

    // Sharp unmistakable Player Directional Arrow dead-center (1:1 rotation)
    ctx.save();
    ctx.translate(cx, cy);
    if (this.isInsideAnyInterior()) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.rotate(pAngle);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(8.5, 0);
    ctx.lineTo(-5.5, -5.2);
    ctx.lineTo(-2.8, 0);
    ctx.lineTo(-5.5, 5.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  const diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}
