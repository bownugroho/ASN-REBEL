import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ACTIVITY_SPOTS,
  BEACH_ZONE,
  BRIDGES,
  BUILDINGS,
  BUNDERAN_MANGGA,
  canMoveTo,
  CITY_NPCS,
  computeRoadRoute,
  getDistrictName,
  HIDING_SPOTS,
  INTERACTIVE_PLACES,
  LANDMARK_LABELS,
  PARKS,
  PIER_RECT,
  RAILWAY_Y,
  RIOT_NPCS,
  RIVER_CENTER_X,
  RIVER_HALF_WIDTH,
  ROAD_SIGNS,
  ROADS,
  SEA_SHORE_X,
  TRAFFIC_LIGHTS,
  TREES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type ActivitySpot,
  type BuildingRect,
  type HidingSpot,
  type NpcSpawn,
} from '../shared/indramayuMap';
import {
  AGENCY_MAP,
  type CharacterProfile,
  type CrimeMissionDef,
  ESELON_IV_MIN_LEVEL,
  getRankByXp,
  HOUSING_OPTIONS,
  type MissionDef,
  type NetPlayer,
  type NetVehicle,
  type ShopId,
  SIDE_QUESTS,
  type SideQuestDef,
  UNIFORM_MAP,
  type UniformStyle,
  VEHICLE_SPECS,
  type VehicleKind,
  type WorldEventState,
} from '../shared/types';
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

export type CameraMode = 'gta' | 'taktis' | 'atas';

export interface InteractionHint {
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
    | 'npc';
  label: string;
  vehicleId?: string;
  shopId?: ShopId;
  housingId?: string;
  npcId?: string;
  hideSpotId?: string;
  activitySpotId?: string;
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
  axis: 'h' | 'v';
  dir: 1 | -1;
  minPos: number;
  maxPos: number;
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
  onDistrictChange: (district: string) => void;
  onInteractionChange: (hint: InteractionHint | null) => void;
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
  private currentVehicleId: string | null = null;
  private playerRig: CharacterRig;
  private playerAppearanceKey = '';

  // Camera state
  private cameraMode: CameraMode = 'gta';
  private orbitYawOffset = 0;
  private isDraggingCamera = false;
  private lastPointerX = 0;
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
  private rainLines: THREE.Points | null = null;
  private festivalRing: THREE.Mesh;
  private riotBeaconLight: THREE.PointLight;
  private raziaGroup = new THREE.Group();
  private waterMesh: THREE.Mesh | null = null;
  private flags: THREE.Mesh[] = [];
  private shopMarkers: Array<{ shopId: ShopId; ring: THREE.Mesh; x: number; y: number }> = [];
  private trafficSignalUnits: Array<{
    phaseOffset: number;
    ewMats: { r: THREE.MeshBasicMaterial; y: THREE.MeshBasicMaterial; g: THREE.MeshBasicMaterial };
    nsMats: { r: THREE.MeshBasicMaterial; y: THREE.MeshBasicMaterial; g: THREE.MeshBasicMaterial };
  }> = [];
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
  private handleContextLostRef: (e: Event) => void;

  constructor(
    container: HTMLElement,
    profile: CharacterProfile,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.profile = profile;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#d8e8f5');
    this.fog = new THREE.FogExp2('#d8e8f5', 0.0046);
    this.scene.fog = this.fog;

    // Studio environment map for soft natural PBR bounce reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      54,
      window.innerWidth / window.innerHeight,
      0.5,
      480
    );

    // Cozy warm afternoon isometric lighting rig
    this.hemiLight = new THREE.HemisphereLight('#d8ecff', '#8b7355', 0.7);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff1d6', 1.6);
    this.sunLight.position.set(48, 58, 34);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    const sd = 62;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.035;
    this.sunLight.shadow.radius = 2.5;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build static Indramayu 3D world
    this.buildWorld();
    this.buildNpcsAndTraffic();
    this.buildEventEffects();

    // Agency spawn marker
    const ag = AGENCY_MAP[profile.agency];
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

    // Local player 3D rig
    this.playerRig = this.createCharacterRig(
      profile.gender,
      profile.agency,
      profile.uniformStyle,
      profile.hijab,
      `${AGENCY_MAP[profile.agency].shortName} · ${profile.name}`,
      true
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
      this.renderer.compile(this.scene, this.camera);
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
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostRef);
  }

  private makeAppearanceKey(p: Pick<CharacterProfile, 'name' | 'gender' | 'agency' | 'uniformStyle' | 'hijab'>): string {
    return `${p.name}|${p.gender}|${p.agency}|${p.uniformStyle}|${p.hijab}`;
  }

  private createLabelSprite(text: string, borderColor = '#f59e0b'): THREE.Sprite {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    canvas.width = 256;
    canvas.height = 56;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
    const tw = Math.min(244, Math.max(88, ctx.measureText(text).width + 28));
    const x = (canvas.width - tw) / 2;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, 8, tw, 38, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, 28, 224);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(5.4, 1.2, 1);
    return sprite;
  }

  private createCharacterRig(
    gender: CharacterProfile['gender'],
    agency: CharacterProfile['agency'],
    uniformStyle: UniformStyle,
    hijab: boolean,
    label?: string,
    isSelf = false
  ): CharacterRig {
    const group = new THREE.Group();
    const uniform = UNIFORM_MAP[uniformStyle] || UNIFORM_MAP.khaki;
    const agColor = AGENCY_MAP[agency]?.color || '#d97706';

    const skinMat = new THREE.MeshStandardMaterial({ color: '#e5b892', roughness: 0.78, metalness: 0.05 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: uniform.shirt, roughness: 0.84, metalness: 0.05 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: uniform.pants, roughness: 0.86, metalness: 0.05 });
    const trimMat = new THREE.MeshStandardMaterial({ color: uniform.trim, roughness: 0.8, metalness: 0.05 });

    // Contact grounding shadow (opacity 0.25, depthWrite: false)
    group.add(this.createContactShadow(0.66, 0.56, 0.05));

    // Legs
    const legGeo = new THREE.BoxGeometry(0.24, 0.78, 0.24);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(0, 0.4, -0.17);
    leftLeg.castShadow = !this.isSoftwareGl;
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0, 0.4, 0.17);
    rightLeg.castShadow = !this.isSoftwareGl;
    group.add(leftLeg, rightLeg);

    // Torso (faces +X)
    const torsoW = gender === 'male' ? 0.42 : 0.36;
    const torsoD = gender === 'male' ? 0.64 : 0.56;
    const body = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.78, torsoD), shirtMat);
    body.position.set(0, 1.16, 0);
    body.castShadow = !this.isSoftwareGl;
    group.add(body);

    // Agency lanyard / tie accent
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.42, 0.12),
      new THREE.MeshStandardMaterial({ color: agColor, roughness: 0.45 })
    );
    badge.position.set(0.02, 1.24, 0);
    group.add(badge);

    // Arms
    const armGeo = new THREE.BoxGeometry(0.2, 0.66, 0.2);
    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(0, 1.15, -(torsoD / 2 + 0.12));
    leftArm.castShadow = !this.isSoftwareGl;
    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0, 1.15, torsoD / 2 + 0.12);
    rightArm.castShadow = !this.isSoftwareGl;
    group.add(leftArm, rightArm);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), skinMat);
    head.position.set(0, 1.82, 0);
    head.castShadow = !this.isSoftwareGl;
    group.add(head);

    // Hair
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: gender === 'female' ? '#2c1e18' : '#18181b', roughness: 0.88 })
    );
    hair.position.set(-0.04, 1.86, 0);
    hair.visible = !(gender === 'female' && hijab);
    group.add(hair);

    // Hijab wrap
    const hijabMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 12, 10),
      trimMat
    );
    hijabMesh.position.set(-0.05, 1.82, 0);
    hijabMesh.scale.set(1.02, 1.08, 1.06);
    hijabMesh.visible = gender === 'female' && hijab;
    group.add(hijabMesh);

    // Small sunglasses/eyes facing +X
    const eyes = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.34),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2, metalness: 0.7 })
    );
    eyes.position.set(0.26, 1.84, 0);
    group.add(eyes);

    let labelSprite: THREE.Sprite | undefined;
    if (label) {
      labelSprite = this.createLabelSprite(label, isSelf ? '#f59e0b' : agColor);
      labelSprite.position.set(0, 2.75, 0);
      group.add(labelSprite);
    }

    return { group, body, leftArm, rightArm, leftLeg, rightLeg, head, hair, hijabMesh, labelSprite, labelKey: label };
  }

  private createVehicleMesh(kind: VehicleKind, color: string, isOfficial: boolean): {
    group: THREE.Group;
    wheels: THREE.Mesh[];
    beaconLeft?: THREE.Mesh;
    beaconRight?: THREE.Mesh;
    brakeMat?: THREE.MeshStandardMaterial;
  } {
    const group = new THREE.Group();
    const spec = VEHICLE_SPECS[kind];
    const L = spec.length * SCALE;
    const W = spec.width * SCALE;
    const wheels: THREE.Mesh[] = [];

    const isUtility = kind === 'operasional' || kind === 'angkot' || kind === 'pickup';
    const bodyMat = new THREE.MeshStandardMaterial({
      color,
      roughness: isUtility ? 0.76 : 0.68,
      metalness: 0.05,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#1e3a5f',
      roughness: 0.16,
      metalness: 0.55,
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#1b1f27', roughness: 0.9, metalness: 0.05 });
    const bumperMat = new THREE.MeshStandardMaterial({ color: '#272e3a', roughness: 0.84, metalness: 0.05 });
    const brakeMat = new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      emissive: '#3f0000',
      roughness: 0.5,
      metalness: 0.05,
    });

    if (kind === 'motor_dinas' || kind === 'motor_sport') {
      // Ground contact shadow beneath tires
      group.add(this.createContactShadow(L * 0.56, W * 0.66, 0.045));

      const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12);
      wheelGeo.rotateX(Math.PI / 2);
      const wFront = new THREE.Mesh(wheelGeo, wheelMat);
      wFront.position.set(L * 0.34, 0.32, 0);
      wFront.castShadow = !this.isSoftwareGl;
      const wRear = new THREE.Mesh(wheelGeo, wheelMat);
      wRear.position.set(-L * 0.34, 0.32, 0);
      wRear.castShadow = !this.isSoftwareGl;
      wheels.push(wFront, wRear);
      group.add(wFront, wRear);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(L * 0.86, 0.48, W * 0.48), bodyMat);
      frame.position.set(0, 0.62, 0);
      frame.castShadow = !this.isSoftwareGl;
      frame.receiveShadow = !this.isSoftwareGl;
      group.add(frame);

      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(L * 0.44, 0.18, W * 0.46),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.88, metalness: 0.05 })
      );
      seat.position.set(-L * 0.12, 0.9, 0);
      group.add(seat);

      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, W * 0.85, 8),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.6, roughness: 0.35 })
      );
      bar.rotation.x = Math.PI / 2;
      bar.position.set(L * 0.24, 1.04, 0);
      group.add(bar);

      if (kind === 'motor_sport') {
        const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, W * 0.56), bodyMat);
        fairing.position.set(L * 0.28, 0.85, 0);
        group.add(fairing);
      }

      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.16, 0.26),
        new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 0.65, roughness: 0.3 })
      );
      hl.position.set(L * 0.43, 0.72, 0);
      group.add(hl);

      return { group, wheels, brakeMat };
    }

    // Contact shadow beneath all 4 wheels & chassis
    group.add(this.createContactShadow(L * 0.58, W * 0.68, 0.048));

    // 4-wheel cars with distinct real-world Indonesian vehicle silhouettes
    const isPolisi = kind === 'polisi';
    const isByd = kind === 'byd';
    const isAgya = kind === 'agya';
    const isJazz = kind === 'jazz';
    const isAvanza = kind === 'avanza' || kind === 'mpv';
    const isFortuner = kind === 'fortuner' || kind === 'suv_pejabat';
    const isOperasional = kind === 'operasional';
    const isTall = isFortuner || isAvanza || kind === 'angkot' || isOperasional;

    const chassisH = isFortuner ? 0.82 : isByd ? 0.46 : isOperasional ? 0.72 : isTall ? 0.70 : isAgya ? 0.56 : 0.54;
    const cabinH = isFortuner ? 0.78 : isByd ? 0.46 : isOperasional ? 0.88 : isTall ? 0.72 : isAgya ? 0.62 : 0.54;
    const wheelR = isFortuner ? 0.44 : isAgya ? 0.31 : isByd ? 0.35 : isOperasional ? 0.38 : 0.35;

    const rimMat = new THREE.MeshStandardMaterial({
      color: isByd || isJazz || isFortuner ? '#cbd5e1' : '#b4bdc9',
      metalness: 0.55,
      roughness: 0.38,
    });
    const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.28, 16);
    wheelGeo.rotateX(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(wheelR * 0.56, wheelR * 0.56, 0.3, 10);
    rimGeo.rotateX(Math.PI / 2);

    [
      [L * 0.31, wheelR, W / 2 - 0.04],
      [L * 0.31, wheelR, -W / 2 + 0.04],
      [-L * 0.31, wheelR, W / 2 - 0.04],
      [-L * 0.31, wheelR, -W / 2 + 0.04],
    ].forEach(([x, y, z]) => {
      const wm = new THREE.Mesh(wheelGeo, wheelMat);
      wm.position.set(x, y, z);
      wm.castShadow = !this.isSoftwareGl;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wm.add(rim);
      wheels.push(wm);
      group.add(wm);
    });

    // Lower body chassis (matte cozy diorama paint)
    const actualBodyMat = isPolisi
      ? new THREE.MeshStandardMaterial({ color: '#f3f4f6', roughness: 0.75, metalness: 0.05 })
      : bodyMat;
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(L, chassisH, W), actualBodyMat);
    chassis.position.set(0, wheelR + chassisH / 2 - 0.04, 0);
    chassis.castShadow = !this.isSoftwareGl;
    chassis.receiveShadow = !this.isSoftwareGl;
    group.add(chassis);

    // Front & rear matte dark bumpers for all 4-wheel vehicles
    const bumperFront = new THREE.Mesh(new THREE.BoxGeometry(0.18, chassisH * 0.36, W + 0.08), bumperMat);
    bumperFront.position.set(L / 2 + 0.05, wheelR + chassisH * 0.24, 0);
    const bumperRear = bumperFront.clone();
    bumperRear.position.x = -L / 2 - 0.05;
    group.add(bumperFront, bumperRear);

    // Police navy stripe & side livery
    if (isPolisi) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(L + 0.04, 0.22, W + 0.05),
        new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.78, metalness: 0.05 })
      );
      stripe.position.set(0, wheelR + chassisH * 0.58, 0);
      group.add(stripe);
    }

    if (kind === 'pickup') {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(L * 0.42, cabinH, W * 0.9), bodyMat);
      cabin.position.set(L * 0.16, wheelR + chassisH + cabinH / 2 - 0.04, 0);
      cabin.castShadow = !this.isSoftwareGl;
      cabin.receiveShadow = !this.isSoftwareGl;
      group.add(cabin);
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(L * 0.44, 0.25, W * 0.82),
        new THREE.MeshStandardMaterial({ color: '#272e3a', roughness: 0.88, metalness: 0.05 })
      );
      bed.position.set(-L * 0.24, wheelR + chassisH + 0.04, 0);
      group.add(bed);
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.55, 1.0),
        new THREE.MeshStandardMaterial({ color: '#c48335', roughness: 0.86, metalness: 0.05 })
      );
      crate.position.set(-L * 0.22, wheelR + chassisH + 0.36, 0);
      crate.castShadow = !this.isSoftwareGl;
      group.add(crate);
    } else if (isOperasional) {
      // Upgraded Mobil Logistik / Operasional (van box, sloped front windshield, side windows, livery, cargo doors, roof rack)
      const cabLen = L * 0.84;
      const cabX = -L * 0.06;
      const roofY = wheelR + chassisH + cabinH - 0.06;
      const vanMat = new THREE.MeshStandardMaterial({
        color: '#f8f5ee',
        roughness: 0.8,
        metalness: 0.05,
      });

      const cargoBody = new THREE.Mesh(new THREE.BoxGeometry(cabLen, cabinH, W * 0.94), vanMat);
      cargoBody.position.set(cabX, wheelR + chassisH + cabinH / 2 - 0.06, 0);
      cargoBody.castShadow = !this.isSoftwareGl;
      cargoBody.receiveShadow = !this.isSoftwareGl;
      group.add(cargoBody);

      // Horizontal body stripe wrapping the logistics van
      const liveryStripe = new THREE.Mesh(
        new THREE.BoxGeometry(cabLen + 0.05, 0.16, W * 0.97),
        new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.05 })
      );
      liveryStripe.position.set(cabX, wheelR + chassisH + 0.14, 0);
      group.add(liveryStripe);

      // Crisp sloped front windshield with wiper strip
      const ws = new THREE.Mesh(new THREE.BoxGeometry(0.14, cabinH * 0.62, W * 0.82), glassMat);
      ws.position.set(cabX + cabLen / 2 + 0.05, wheelR + chassisH + cabinH * 0.44 - 0.04, 0);
      ws.rotation.z = 0.24;
      group.add(ws);

      // Front door side windows
      const sideWinGeo = new THREE.BoxGeometry(L * 0.26, cabinH * 0.5, 0.08);
      const swL = new THREE.Mesh(sideWinGeo, glassMat);
      swL.position.set(L * 0.19, wheelR + chassisH + cabinH * 0.48 - 0.04, W * 0.46);
      const swR = swL.clone();
      swR.position.z = -W * 0.46;
      group.add(swL, swR);

      // Front radiator grille & license plate
      const grille = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, chassisH * 0.34, W * 0.52),
        bumperMat
      );
      grille.position.set(L / 2 + 0.03, wheelR + chassisH * 0.54, 0);
      group.add(grille);

      // Rear cargo double-door seam & handle details
      const seamMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85, metalness: 0.05 });
      const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.05, cabinH * 0.88, 0.06), seamMat);
      doorSeam.position.set(cabX - cabLen / 2 - 0.02, wheelR + chassisH + cabinH * 0.42 - 0.05, 0);
      const handleL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.07), bumperMat);
      handleL.position.set(cabX - cabLen / 2 - 0.03, wheelR + chassisH + 0.2, 0.18);
      const handleR = handleL.clone();
      handleR.position.z = -0.18;
      group.add(doorSeam, handleL, handleR);

      // Roof rack bars
      const rackMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.72, metalness: 0.15 });
      const rackL = new THREE.Mesh(new THREE.BoxGeometry(cabLen * 0.72, 0.08, 0.09), rackMat);
      rackL.position.set(cabX - 0.12, roofY + 0.06, W * 0.34);
      const rackR = rackL.clone();
      rackR.position.z = -W * 0.34;
      group.add(rackL, rackR);
      const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, W * 0.72), rackMat);
      cross1.position.set(cabX - 0.9, roofY + 0.06, 0);
      const cross2 = cross1.clone();
      cross2.position.x = cabX + 0.6;
      group.add(cross1, cross2);

      // Amber front turn-signal corners
      const indMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#d97706', emissiveIntensity: 0.3, roughness: 0.45 });
      const indL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.18), indMat);
      indL.position.set(L / 2 + 0.02, wheelR + chassisH * 0.56, W / 2 - 0.16);
      const indR = indL.clone();
      indR.position.z = -W / 2 + 0.16;
      group.add(indL, indR);
    } else {
      const cabLen = isAvanza ? L * 0.76 : isFortuner ? L * 0.68 : isAgya ? L * 0.66 : isJazz ? L * 0.62 : isByd ? L * 0.58 : isTall ? L * 0.72 : L * 0.52;
      const cabX = isAgya || isJazz ? -L * 0.1 : isAvanza ? -L * 0.06 : isFortuner ? -L * 0.08 : -L * 0.05;
      const cabMat =
        kind === 'angkot'
          ? new THREE.MeshStandardMaterial({ color: '#f5ead2', roughness: 0.82, metalness: 0.05 })
          : isByd || isJazz
            ? new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.18 })
            : actualBodyMat;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(cabLen, cabinH, W * 0.88), cabMat);
      cabin.position.set(cabX, wheelR + chassisH + cabinH / 2 - 0.06, 0);
      cabin.castShadow = !this.isSoftwareGl;
      cabin.receiveShadow = !this.isSoftwareGl;
      group.add(cabin);

      // Wrap-around dark tinted windows
      const glassBand = new THREE.Mesh(
        new THREE.BoxGeometry(cabLen + 0.06, cabinH * 0.62, W * 0.91),
        glassMat
      );
      glassBand.position.set(cabX, wheelR + chassisH + cabinH * 0.44 - 0.04, 0);
      group.add(glassBand);

      // Honda Jazz RS sporty rear black roof spoiler!
      if (isJazz) {
        const spoiler = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.1, W * 0.84),
          bumperMat
        );
        spoiler.position.set(cabX - cabLen / 2 - 0.06, wheelR + chassisH + cabinH - 0.02, 0);
        group.add(spoiler);
      }

      // Toyota Fortuner & Avanza roof rails + grille
      if (isFortuner || isAvanza) {
        const railMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.4, roughness: 0.45 });
        const railL = new THREE.Mesh(new THREE.BoxGeometry(cabLen * 0.78, 0.08, 0.09), railMat);
        railL.position.set(cabX, wheelR + chassisH + cabinH + 0.02, W * 0.36);
        const railR = railL.clone();
        railR.position.z = -W * 0.36;
        group.add(railL, railR);

        const grille = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, chassisH * 0.46, W * 0.56),
          new THREE.MeshStandardMaterial({ color: isFortuner ? '#111827' : '#cbd5e1', metalness: 0.35, roughness: 0.5 })
        );
        grille.position.set(L / 2 + 0.02, wheelR + chassisH * 0.48, 0);
        group.add(grille);
      }

      // BYD Seal sleek full-width EV cyan/white LED light bar!
      if (isByd) {
        const evFront = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.11, W * 0.86),
          new THREE.MeshBasicMaterial({ color: '#e0f2fe' })
        );
        evFront.position.set(L / 2 + 0.02, wheelR + chassisH * 0.62, 0);
        const evRear = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.1, W * 0.86),
          new THREE.MeshBasicMaterial({ color: '#ff2a2a' })
        );
        evRear.position.set(-L / 2 - 0.02, wheelR + chassisH * 0.62, 0);
        group.add(evFront, evRear);
      }
    }

    // Stalked side mirrors on arms
    const armGeo = new THREE.BoxGeometry(0.06, 0.06, 0.16);
    const mirrorGeo = new THREE.BoxGeometry(0.16, 0.14, 0.2);
    const mlArm = new THREE.Mesh(armGeo, bumperMat);
    mlArm.position.set(L * 0.19, wheelR + chassisH + 0.16, W * 0.48);
    const ml = new THREE.Mesh(mirrorGeo, isOperasional ? bumperMat : actualBodyMat);
    ml.position.set(L * 0.19, wheelR + chassisH + 0.18, W * 0.56);
    const mrArm = mlArm.clone();
    mrArm.position.z = -W * 0.48;
    const mr = ml.clone();
    mr.position.z = -W * 0.56;
    group.add(mlArm, ml, mrArm, mr);

    // Headlights (warm cream lenses when not BYD)
    if (!isByd) {
      const hlMat = new THREE.MeshStandardMaterial({
        color: '#fef9c3',
        emissive: '#fde68a',
        emissiveIntensity: 0.55,
        roughness: 0.35,
      });
      const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.44), hlMat);
      hl1.position.set(L / 2 + 0.02, wheelR + chassisH * 0.52, W / 2 - 0.36);
      const hl2 = hl1.clone();
      hl2.position.z = -W / 2 + 0.36;
      group.add(hl1, hl2);
    }

    // Brake / taillights
    const bl1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.44), brakeMat);
    bl1.position.set(-L / 2 - 0.02, wheelR + chassisH * 0.52, W / 2 - 0.36);
    const bl2 = bl1.clone();
    bl2.position.z = -W / 2 + 0.36;
    group.add(bl1, bl2);

    // Official red plate OR flashing Police red/blue lightbar
    let beaconLeft: THREE.Mesh | undefined;
    let beaconRight: THREE.Mesh | undefined;
    if (isOfficial || isPolisi) {
      if (isOfficial && !isPolisi) {
        const plateMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.7, metalness: 0.05 });
        const pf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.58), plateMat);
        pf.position.set(L / 2 + 0.06, wheelR + 0.14, 0);
        const pr = pf.clone();
        pr.position.x = -L / 2 - 0.06;
        group.add(pf, pr);
      }

      const roofY = wheelR + chassisH + cabinH + (isOperasional ? 0.1 : 0.06);
      beaconLeft = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.18, 0.52),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' })
      );
      beaconLeft.position.set(isOperasional ? 0.45 : 0.08, roofY, -0.3);
      beaconRight = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.18, 0.52),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      beaconRight.position.set(isOperasional ? 0.45 : 0.08, roofY, 0.3);
      group.add(beaconLeft, beaconRight);
    }

    return { group, wheels, beaconLeft, beaconRight, brakeMat };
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
    ctx.fillStyle = '#587849';
    ctx.fillRect(0, 0, 256, 256);

    // Soft organic meadow patches
    for (let i = 0; i < 65; i++) {
      const px = (i * 97) % 256;
      const py = (i * 53) % 256;
      const r = 10 + (i % 16);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(116, 152, 82, 0.22)' : 'rgba(62, 92, 50, 0.22)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine grass grain speckles
    for (let i = 0; i < 480; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(204, 224, 150, 0.14)' : 'rgba(38, 56, 32, 0.16)';
      ctx.fillRect((i * 41) % 256, (i * 79) % 256, 2, 3);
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
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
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
    // Rectangular planters flanking key civic/commercial sidewalks
    const planterSpots: Array<[number, number, number, number]> = [
      // Gedung KPU entrance & courtyard sides
      [995, 2036, 0, 2.7],
      [1099, 2036, 0, 2.7],
      [930, 1980, Math.PI / 2, 2.6],
      [1164, 1980, Math.PI / 2, 2.6],
      // Pemda / Alun-Alun frontage
      [1390, 995, 0, 2.8],
      [1520, 995, 0, 2.8],
      // Mall Indramayu & Commercial strip
      [1640, 1110, 0, 2.6],
      [1745, 1110, 0, 2.6],
      // Yogya & Surya
      [620, 1110, 0, 2.4],
      [1940, 1455, 0, 2.4],
      // Pengadilan & Kejari
      [1290, 1445, 0, 2.5],
      [810, 1445, 0, 2.5],
    ];
    for (const [px, py, rot, len] of planterSpots) {
      const p = this.buildPlanterBox(len, 0.88);
      p.position.set(wx(px), 0.08, wz(py));
      p.rotation.y = rot;
      this.scene.add(p);
    }

    // Orange traffic cones along driveways & busy corners
    const coneSpots: Array<[number, number]> = [
      [964, 2056], [982, 2056], [1114, 2056], [1132, 2056], // KPU parking bay
      [1086, 1205], [1102, 1205], // Polres front
      [1595, 1142], [1612, 1142], // Near Mall entry
      [735, 1142], [750, 1142],   // Near Pasar / Swalayan
    ];
    for (const [cx, cy] of coneSpots) {
      const cone = this.buildTrafficCone();
      cone.position.set(wx(cx), 0.08, wz(cy));
      this.scene.add(cone);
    }
  }

  private buildWorld(): void {
    // Generate shared procedural CanvasTextures (no flat solid surfaces!)
    this.grassTex = this.createGrassTexture();
    this.grassTex.repeat.set(34, 34);
    this.pavingTex = this.createPavingTexture(4, 3);
    this.stuccoCreamTex = this.createWallStuccoTexture('#f4ede0');
    this.roofMaroonTex = this.createRoofTileTexture('#7f1d1d');

    // Extended textured meadow terrain beyond playable zone (no flat plastic void)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(860, 860),
      new THREE.MeshStandardMaterial({ map: this.grassTex, roughness: 0.9, metalness: 0.05 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = !this.isSoftwareGl;
    this.scene.add(ground);

    // Java Sea horizon band north of Indramayu
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(920, 260),
      new THREE.MeshStandardMaterial({ color: '#1d7593', roughness: 0.28, metalness: 0.22 })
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
        new THREE.BoxGeometry(p.w * SCALE, 0.12, p.h * SCALE),
        new THREE.MeshStandardMaterial({
          map: parkGrassTex,
          color: p.color || '#7ca368',
          roughness: 0.9,
          metalness: 0.05,
        })
      );
      pm.position.set(wx(p.x + p.w / 2), 0.02, wz(p.y + p.h / 2));
      pm.receiveShadow = !this.isSoftwareGl;
      this.scene.add(pm);

      if (p.hasFountain) {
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
      new THREE.MeshStandardMaterial({ color: '#24718f', roughness: 0.26, metalness: 0.28 })
    );
    this.waterMesh.position.y = 0.03;
    this.scene.add(this.waterMesh);

    // Procedural asphalt road textures (#2d3138 noise + white dashed lines)
    const roadTexH = this.createRoadTexture('h');
    const roadTexV = this.createRoadTexture('v');

    for (const r of ROADS) {
      const rw = r.w * SCALE;
      const rd = r.h * SCALE;
      const rcx = wx(r.x + r.w / 2);
      const rcz = wz(r.y + r.h / 2);

      // Paved cream/beige sidewalk apron
      const swTex = this.createPavingTexture(
        Math.max(2, Math.round((rw + 1.6) / 3.2)),
        Math.max(2, Math.round((rd + 1.6) / 3.2))
      );
      const sw = new THREE.Mesh(
        new THREE.BoxGeometry(rw + 1.6, 0.16, rd + 1.6),
        new THREE.MeshStandardMaterial({
          map: swTex,
          color: '#dfd5c3',
          roughness: 0.88,
          metalness: 0.05,
        })
      );
      sw.position.set(rcx, 0.02, rcz);
      sw.receiveShadow = !this.isSoftwareGl;
      this.scene.add(sw);

      // Classic black-and-white striped curb trim along both sides of road
      const edgeLen = r.orientation === 'h' ? rw : rd;
      const curbTexLocal = this.createCurbTexture(Math.max(4, Math.round(edgeLen / 2.2)), 1);
      const curbMat = new THREE.MeshStandardMaterial({
        map: curbTexLocal,
        roughness: 0.85,
        metalness: 0.05,
      });
      if (r.orientation === 'h') {
        const c1 = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.19, 0.24), curbMat);
        c1.position.set(rcx, 0.04, rcz - rd / 2 - 0.12);
        c1.receiveShadow = !this.isSoftwareGl;
        const c2 = c1.clone();
        c2.position.z = rcz + rd / 2 + 0.12;
        this.scene.add(c1, c2);
      } else {
        const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.19, rd), curbMat);
        c1.position.set(rcx - rw / 2 - 0.12, 0.04, rcz);
        c1.receiveShadow = !this.isSoftwareGl;
        const c2 = c1.clone();
        c2.position.x = rcx + rw / 2 + 0.12;
        this.scene.add(c1, c2);
      }

      // Asphalt surface with tiled dashed white lines
      const roadTexLocal = r.orientation === 'h' ? roadTexH.clone() : roadTexV.clone();
      roadTexLocal.needsUpdate = true;
      if (r.orientation === 'h') roadTexLocal.repeat.set(Math.max(2, Math.round(rw / 8.5)), 1);
      else roadTexLocal.repeat.set(1, Math.max(2, Math.round(rd / 8.5)));
      this.trackTex(roadTexLocal);

      const mat = new THREE.MeshStandardMaterial({
        map: roadTexLocal,
        roughness: 0.88,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.08, rd), mat);
      roadMesh.position.set(rcx, 0.08, rcz);
      roadMesh.receiveShadow = !this.isSoftwareGl;
      this.scene.add(roadMesh);
    }

    // Bridges over Sungai Cimanuk
    for (const b of BRIDGES) {
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * SCALE, 0.55, b.h * SCALE),
        new THREE.MeshStandardMaterial({ color: '#39404b', roughness: 0.86, metalness: 0.05 })
      );
      deck.position.set(wx(b.x + b.w / 2), 0.25, wz(b.y + b.h / 2));
      deck.receiveShadow = !this.isSoftwareGl;
      this.scene.add(deck);

      const railMat = new THREE.MeshStandardMaterial({ color: '#dad6ce', metalness: 0.12, roughness: 0.78 });
      const rail1 = new THREE.Mesh(new THREE.BoxGeometry(b.w * SCALE, 1.3, 0.45), railMat);
      rail1.position.set(wx(b.x + b.w / 2), 1.0, wz(b.y + 6));
      rail1.castShadow = !this.isSoftwareGl;
      const rail2 = rail1.clone();
      rail2.position.z = wz(b.y + b.h - 6);
      this.scene.add(rail1, rail2);
    }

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

    // Cozy mango trees with contact shadows & matte diorama foliage
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#614636', roughness: 0.9, metalness: 0.05 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: '#275933', roughness: 0.88, metalness: 0.05 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: '#3b7d42', roughness: 0.86, metalness: 0.05 });
    const leafMat3 = new THREE.MeshStandardMaterial({ color: '#589c52', roughness: 0.84, metalness: 0.05 });
    const mangoMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.65, metalness: 0.05 });

    for (const t of TREES) {
      const g = new THREE.Group();
      const rad = t.r * SCALE;
      g.add(this.createContactShadow(rad * 1.18, rad * 1.12, 0.045));

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.6, 8), trunkMat);
      trunk.position.y = 1.3;
      trunk.castShadow = !this.isSoftwareGl;
      trunk.receiveShadow = !this.isSoftwareGl;
      g.add(trunk);

      const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(rad * 1.12, 1), leafMat1);
      c1.position.y = 3.2;
      c1.castShadow = !this.isSoftwareGl;
      c1.receiveShadow = !this.isSoftwareGl;
      g.add(c1);

      const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(rad * 0.78, 1), leafMat2);
      c2.position.set(0.5, 4.1, 0.3);
      c2.castShadow = !this.isSoftwareGl;
      g.add(c2);

      const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(rad * 0.48, 0), leafMat3);
      c3.position.set(-0.35, 4.35, -0.2);
      g.add(c3);

      if (t.hasMangoes) {
        const m1 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), mangoMat);
        m1.position.set(rad * 0.65, 2.7, 0.4);
        const m2 = m1.clone();
        m2.position.set(-rad * 0.55, 2.9, -0.4);
        g.add(m1, m2);
      }

      g.position.set(wx(t.x), 0, wz(t.y));
      this.scene.add(g);
    }

    // Upgraded streetlamp poles (base plinth, arm bracket, shade hood, warm bulb, contact shadow & night halo)
    const poleMat = new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.76, metalness: 0.12 });
    const lampSpots: Array<[number, number]> = [
      [540, 780], [920, 780], [1340, 780], [1780, 780], [2060, 780],
      [540, 1142], [920, 1142], [1340, 1142], [1640, 1142], [1940, 1142],
      [540, 1482], [1040, 1482], [1480, 1482], [1940, 1482],
      [620, 1712], [1040, 1712], [1400, 1712], [1860, 1712],
      [600, 2070], [1040, 2070], [1480, 2070], [1960, 2070],
    ];
    for (const [lx, ly] of lampSpots) {
      const lg = new THREE.Group();
      lg.add(this.createContactShadow(0.65, 0.65, 0.045));

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.45, 8), poleMat);
      plinth.position.y = 0.22;
      plinth.castShadow = !this.isSoftwareGl;
      lg.add(plinth);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 4.35, 8), poleMat);
      pole.position.y = 2.35;
      pole.castShadow = !this.isSoftwareGl;
      lg.add(pole);

      // Horizontal lamp bracket arm leaning slightly over the roadway
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.05), poleMat);
      arm.position.set(0, 4.48, 0.46);
      arm.castShadow = !this.isSoftwareGl;
      lg.add(arm);

      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.22, 8), poleMat);
      hood.position.set(0, 4.42, 0.92);
      lg.add(hood);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), this.streetLampBulbMat);
      bulb.position.set(0, 4.24, 0.92);
      lg.add(bulb);

      const halo = new THREE.Mesh(new THREE.CircleGeometry(3.4, 16), this.streetLampHaloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(0, 0.14, 0.92);
      lg.add(halo);

      lg.position.set(wx(lx), 0, wz(ly));
      this.scene.add(lg);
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

    // Coastal palms & colorful beach umbrellas
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: '#7a5a42', roughness: 0.9 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: '#2f7d32', roughness: 0.86 });
    const palmCoords: Array<[number, number]> = [
      [3520, 820], [3640, 870], [3690, 1020], [3695, 1340], [3580, 1480], [3670, 1620], [3550, 1740],
    ];
    for (const [tx, ty] of palmCoords) {
      const palm = new THREE.Group();
      palm.add(this.createContactShadow(1.6, 1.5, 0.08));
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 5.2, 8), palmTrunkMat);
      trunk.position.y = 2.6;
      trunk.rotation.z = 0.08;
      trunk.castShadow = !this.isSoftwareGl;
      palm.add(trunk);
      for (let i = 0; i < 5; i++) {
        const frond = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.65), palmLeafMat);
        const a = (Math.PI * 2 * i) / 5;
        frond.position.set(Math.cos(a) * 1.1 + 0.2, 5.1, Math.sin(a) * 1.1);
        frond.rotation.y = -a;
        frond.rotation.z = -0.35;
        palm.add(frond);
      }
      palm.position.set(wx(tx), 0, wz(ty));
      this.scene.add(palm);
    }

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
    // Dark asphalt base (#2d3138)
    ctx.fillStyle = '#2d3138';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle aggregate grit speckles (coarse matte asphalt feel)
    for (let i = 0; i < 900; i++) {
      const rx = (i * 53 + 17) % 256;
      const ry = (i * 97 + 31) % 256;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.06)' : i % 3 === 1 ? 'rgba(0,0,0,0.14)' : 'rgba(148,163,184,0.05)';
      ctx.fillRect(rx, ry, 2, 2);
    }

    // Subtle darker tire-track bands
    ctx.fillStyle = 'rgba(12,15,20,0.16)';
    if (orient === 'h') {
      ctx.fillRect(0, 52, 256, 36);
      ctx.fillRect(0, 168, 256, 36);
    } else {
      ctx.fillRect(52, 0, 36, 256);
      ctx.fillRect(168, 0, 36, 256);
    }

    // Subtle solid outer white lane edge lines
    ctx.fillStyle = 'rgba(226, 232, 240, 0.52)';
    if (orient === 'h') {
      ctx.fillRect(0, 14, 256, 4);
      ctx.fillRect(0, 238, 256, 4);
    } else {
      ctx.fillRect(14, 0, 4, 256);
      ctx.fillRect(238, 0, 4, 256);
    }

    // Crisp white dashed centerline
    ctx.fillStyle = '#f1f5f9';
    if (orient === 'h') {
      ctx.fillRect(16, 123, 88, 9);
      ctx.fillRect(144, 123, 88, 9);
    } else {
      ctx.fillRect(123, 16, 9, 88);
      ctx.fillRect(123, 144, 9, 88);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return this.trackTex(tex);
  }

  private buildBunderanMangga(): void {
    const cx = wx(BUNDERAN_MANGGA.x);
    const cz = wz(BUNDERAN_MANGGA.y);

    const asphaltRing = new THREE.Mesh(
      new THREE.RingGeometry(BUNDERAN_MANGGA.innerR * SCALE, BUNDERAN_MANGGA.outerR * SCALE, 40),
      new THREE.MeshStandardMaterial({ color: '#2d3138', roughness: 0.88, metalness: 0.05 })
    );
    asphaltRing.rotation.x = -Math.PI / 2;
    asphaltRing.position.set(cx, 0.11, cz);
    asphaltRing.receiveShadow = !this.isSoftwareGl;
    this.scene.add(asphaltRing);

    // Black-and-white striped roundabout curb ring
    const curbRingTex = this.createCurbTexture(16, 1);
    const curbRing = new THREE.Mesh(
      new THREE.CylinderGeometry(BUNDERAN_MANGGA.innerR * SCALE + 0.35, BUNDERAN_MANGGA.innerR * SCALE + 0.38, 0.42, 32),
      new THREE.MeshStandardMaterial({ map: curbRingTex, roughness: 0.86, metalness: 0.05 })
    );
    curbRing.position.set(cx, 0.21, cz);
    curbRing.receiveShadow = !this.isSoftwareGl;
    this.scene.add(curbRing);

    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(BUNDERAN_MANGGA.innerR * SCALE, BUNDERAN_MANGGA.innerR * SCALE + 0.1, 0.52, 28),
      new THREE.MeshStandardMaterial({ map: this.grassTex, color: '#82ab6d', roughness: 0.9, metalness: 0.05 })
    );
    island.position.set(cx, 0.26, cz);
    island.receiveShadow = !this.isSoftwareGl;
    this.scene.add(island);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 2.0, 2.4, 14),
      new THREE.MeshStandardMaterial({ color: '#e6dfd3', roughness: 0.84, metalness: 0.05 })
    );
    pedestal.position.set(cx, 1.5, cz);
    pedestal.castShadow = !this.isSoftwareGl;
    pedestal.receiveShadow = !this.isSoftwareGl;
    this.scene.add(pedestal);

    // Golden Indramayu Mango sculpture (warm satin monument finish)
    const mango = new THREE.Mesh(
      new THREE.SphereGeometry(1.65, 18, 16),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.42, metalness: 0.28 })
    );
    mango.scale.set(0.88, 1.25, 0.85);
    mango.rotation.z = -0.22;
    mango.position.set(cx, 4.3, cz);
    mango.castShadow = !this.isSoftwareGl;
    this.scene.add(mango);

    const leaf = new THREE.Mesh(
      new THREE.ConeGeometry(0.6, 1.6, 8),
      new THREE.MeshStandardMaterial({ color: '#2b6f38', roughness: 0.84, metalness: 0.05 })
    );
    leaf.position.set(cx + 0.7, 5.9, cz);
    leaf.rotation.z = -0.7;
    leaf.castShadow = !this.isSoftwareGl;
    this.scene.add(leaf);

    const label = this.createLabelSprite('BUNDERAN MANGGA', '#f59e0b');
    label.position.set(cx, 8.2, cz);
    label.scale.set(8.5, 1.85, 1);
    this.scene.add(label);
  }

  private buildBuilding3D(b: BuildingRect): void {
    const bw = b.w * SCALE;
    const bd = b.h * SCALE;
    const bh = b.height * SCALE;
    const cx = wx(b.x + b.w / 2);
    const cz = wz(b.y + b.h / 2);

    const group = new THREE.Group();
    group.position.set(cx, 0, cz);

    // Heritage Train Station (Stasiun Jatibarang)
    if (b.kind === 'station') {
      const platform = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 2.4, 0.68, bd + 2.4),
        new THREE.MeshStandardMaterial({ map: this.pavingTex, color: '#e2dcd0', roughness: 0.88 })
      );
      platform.position.y = 0.34;
      platform.receiveShadow = !this.isSoftwareGl;
      group.add(platform);

      const hall = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.72, bh * 0.62, bd * 0.68),
        new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.86 })
      );
      hall.position.y = bh * 0.31 + 0.5;
      hall.castShadow = !this.isSoftwareGl;
      group.add(hall);

      // Orange KAI-inspired overhanging canopy roof
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.96, 0.7, bd * 0.92),
        new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.68, metalness: 0.14 })
      );
      canopy.position.y = bh * 0.68 + 0.4;
      canopy.castShadow = !this.isSoftwareGl;
      group.add(canopy);

      // White accent fascia & pillars
      const fascia = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.98, 0.42, bd * 0.94),
        new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.55 })
      );
      fascia.position.y = bh * 0.62 + 0.35;
      group.add(fascia);

      for (let i = -3; i <= 3; i++) {
        const px = i * (bw * 0.14);
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.22, bh * 0.62, 8),
          new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 })
        );
        pillar.position.set(px, bh * 0.31 + 0.5, bd * 0.42);
        group.add(pillar);
      }

      if (b.shortLabel) {
        const lbl = this.createLabelSprite(b.shortLabel, '#ea580c');
        lbl.position.y = bh + 3.0;
        lbl.scale.set(11.2, 2.2, 1);
        group.add(lbl);
      }
      this.scene.add(group);
      return;
    }

    // Open-air Sport Center Indramayu (GOR, running track, soccer pitch, bleachers & floodlights)
    if (b.kind === 'sport_center') {
      const concrete = new THREE.Mesh(
        new THREE.BoxGeometry(bw, 0.16, bd),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.9 })
      );
      concrete.position.y = 0.08;
      group.add(concrete);

      const track = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.92, 0.2, bd * 0.78),
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.85 })
      );
      track.position.set(0, 0.12, bd * 0.06);
      group.add(track);

      const pitch = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.76, 0.24, bd * 0.56),
        new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.88 })
      );
      pitch.position.set(0, 0.14, bd * 0.06);
      group.add(pitch);

      // Center line & circle
      const lineMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
      const midLine = new THREE.Mesh(new THREE.PlaneGeometry(0.18, bd * 0.54), lineMat);
      midLine.rotation.x = -Math.PI / 2;
      midLine.position.set(0, 0.29, bd * 0.06);
      const midRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.32, 20), lineMat);
      midRing.rotation.x = -Math.PI / 2;
      midRing.position.set(0, 0.29, bd * 0.06);
      group.add(midLine, midRing);

      // Goal posts
      const goalMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.4, roughness: 0.35 });
      [-1, 1].forEach((side) => {
        const gFrame = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.35, 2.2), goalMat);
        gFrame.position.set(side * (bw * 0.36), 0.78, bd * 0.06);
        group.add(gFrame);
      });

      // Covered North Grandstand (Tribun Utama GOR)
      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.72, 2.2, bd * 0.18),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 })
      );
      stand.position.set(0, 1.1, -bd * 0.4);
      const standRoof = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.78, 0.45, bd * 0.24),
        new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35, metalness: 0.4 })
      );
      standRoof.position.set(0, 2.75, -bd * 0.38);
      group.add(stand, standRoof);

      // 4 Stadium Floodlight Towers
      const towerMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.6, roughness: 0.4 });
      const lampMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
      [
        [-bw * 0.46, -bd * 0.42],
        [bw * 0.46, -bd * 0.42],
        [-bw * 0.46, bd * 0.44],
        [bw * 0.46, bd * 0.44],
      ].forEach(([tx, tz]) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 7.6, 6), towerMat);
        pole.position.set(tx, 3.8, tz);
        const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 0.5), lampMat);
        head.position.set(tx, 7.7, tz);
        group.add(pole, head);
      });

      if (b.shortLabel) {
        const lbl = this.createLabelSprite(b.shortLabel, '#0284c7');
        lbl.position.set(0, 6.2, -bd * 0.38);
        lbl.scale.set(9.5, 2.0, 1);
        group.add(lbl);
      }

      this.scene.add(group);
      return;
    }

    // Beige paving courtyard apron for agencies & commercial hubs
    if (b.kind === 'agency' || b.kind === 'pendopo' || b.kind === 'mall' || b.kind === 'swalayan') {
      const apronW = bw + 4.0;
      const apronD = bd + (b.id === 'b_kpu' ? 4.4 : 3.2);
      const apronZ = b.id === 'b_kpu' ? 1.0 : 0.7;
      const apronTex = this.createPavingTexture(Math.max(2, Math.round(apronW / 2.8)), Math.max(2, Math.round(apronD / 2.8)));
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(apronW, 0.14, apronD),
        new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.88, metalness: 0.05 })
      );
      apron.position.set(0, 0.04, apronZ);
      apron.receiveShadow = !this.isSoftwareGl;
      group.add(apron);

      if (b.id === 'b_kpu') {
        const curbM = new THREE.MeshStandardMaterial({
          map: this.createCurbTexture(Math.round(apronW / 2.1), 1),
          roughness: 0.85,
          metalness: 0.05,
        });
        const curbF = new THREE.Mesh(new THREE.BoxGeometry(apronW + 0.25, 0.22, 0.24), curbM);
        curbF.position.set(0, 0.08, apronZ + apronD / 2 + 0.06);
        const curbB = curbF.clone();
        curbB.position.z = apronZ - apronD / 2 - 0.06;
        const curbSideMat = new THREE.MeshStandardMaterial({
          map: this.createCurbTexture(Math.round(apronD / 2.1), 1),
          roughness: 0.85,
          metalness: 0.05,
        });
        const curbL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, apronD + 0.25), curbSideMat);
        curbL.position.set(-apronW / 2 - 0.06, 0.08, apronZ);
        const curbR = curbL.clone();
        curbR.position.x = apronW / 2 + 0.06;
        group.add(curbF, curbB, curbL, curbR);
      }
    }

    // Hero building: Gedung KPU Kabupaten Indramayu (cozy detailed diorama landmark!)
    if (b.id === 'b_kpu') {
      const kpuWallMat = new THREE.MeshStandardMaterial({
        map: this.stuccoCreamTex,
        color: '#faf6ee',
        roughness: 0.86,
        metalness: 0.05,
      });
      const kpuMaroonMat = new THREE.MeshStandardMaterial({
        color: '#7f1d1d',
        roughness: 0.8,
        metalness: 0.05,
      });
      const kpuRoofMat = new THREE.MeshStandardMaterial({
        map: this.roofMaroonTex,
        roughness: 0.86,
        metalness: 0.05,
      });
      const trimWhiteMat = new THREE.MeshStandardMaterial({
        color: '#f5f1e8',
        roughness: 0.82,
        metalness: 0.05,
      });
      const glassPaneMat = new THREE.MeshStandardMaterial({
        color: '#2b4c6e',
        roughness: 0.18,
        metalness: 0.45,
      });
      const woodDoorMat = new THREE.MeshStandardMaterial({
        color: '#5c3b28',
        roughness: 0.82,
        metalness: 0.05,
      });

      // Main cream stucco body
      const mainBody = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), kpuWallMat);
      mainBody.position.y = bh / 2;
      mainBody.castShadow = !this.isSoftwareGl;
      mainBody.receiveShadow = !this.isSoftwareGl;
      group.add(mainBody);

      // Maroon architectural plinth base & mid-floor band & upper cornice
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.25, 0.9, bd + 0.25), kpuMaroonMat);
      plinth.position.y = 0.45;
      plinth.receiveShadow = !this.isSoftwareGl;
      const midBand = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.28, 0.34, bd + 0.28), trimWhiteMat);
      midBand.position.y = bh * 0.48;
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.65, 0.55, bd + 0.65), trimWhiteMat);
      cornice.position.y = bh - 0.15;
      cornice.castShadow = !this.isSoftwareGl;
      group.add(plinth, midBand, cornice);

      // Tiered Javanese hipped maroon tile roof
      const lowerRoof = new THREE.Mesh(new THREE.BoxGeometry(bw + 1.4, 0.48, bd + 1.4), kpuRoofMat);
      lowerRoof.position.y = bh + 0.26;
      lowerRoof.castShadow = !this.isSoftwareGl;
      const hipRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bd) * 0.72, 3.2, 4), kpuRoofMat);
      hipRoof.rotation.y = Math.PI / 4;
      hipRoof.scale.set(1.06, 1, bd / bw + 0.12);
      hipRoof.position.y = bh + 2.0;
      hipRoof.castShadow = !this.isSoftwareGl;
      const ridgeGold = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.34, 0.22, 0.24),
        new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.55, metalness: 0.2 })
      );
      ridgeGold.position.y = bh + 3.5;
      group.add(lowerRoof, hipRoof, ridgeGold);

      // Framed multi-pane glass windows along front, back & side walls
      const addWindow = (wxPos: number, wyPos: number, wzPos: number, rotY: number) => {
        const wg = new THREE.Group();
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.85, 0.16), trimWhiteMat);
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.54), glassPaneMat);
        glass.position.z = 0.085;
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.52), this.nightWindowMat);
        glow.position.z = 0.092;
        const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.58, 0.18), trimWhiteMat);
        const mullH = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.08, 0.18), trimWhiteMat);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 0.32), trimWhiteMat);
        sill.position.set(0, -0.94, 0.08);
        wg.add(frame, glass, glow, mullV, mullH, sill);
        wg.position.set(wxPos, wyPos, wzPos);
        wg.rotation.y = rotY;
        group.add(wg);
      };

      [-5.6, -2.9, 2.9, 5.6].forEach((ox) => {
        addWindow(ox, 2.25, bd / 2 + 0.05, 0);
        addWindow(ox, 5.45, bd / 2 + 0.05, 0);
        addWindow(ox, 2.25, -bd / 2 - 0.05, Math.PI);
        addWindow(ox, 5.45, -bd / 2 - 0.05, Math.PI);
      });
      addWindow(0, 5.45, bd / 2 + 0.05, 0);
      addWindow(0, 5.45, -bd / 2 - 0.05, Math.PI);
      [-3.1, 0, 3.1].forEach((oz) => {
        addWindow(bw / 2 + 0.05, 2.25, oz, Math.PI / 2);
        addWindow(bw / 2 + 0.05, 5.45, oz, Math.PI / 2);
        addWindow(-bw / 2 - 0.05, 2.25, oz, -Math.PI / 2);
        addWindow(-bw / 2 - 0.05, 5.45, oz, -Math.PI / 2);
      });

      // Wide front entrance steps + canopy awning + 2 pillars
      const step1 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.24, 2.6), trimWhiteMat);
      step1.position.set(0, 0.18, bd / 2 + 1.25);
      step1.receiveShadow = !this.isSoftwareGl;
      const step2 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 1.9), trimWhiteMat);
      step2.position.set(0, 0.36, bd / 2 + 0.9);
      step2.receiveShadow = !this.isSoftwareGl;
      group.add(step1, step2);

      // Recessed entrance double doors with wood frame & warm welcome doormat (keset)
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.75, 0.22), trimWhiteMat);
      doorFrame.position.set(0, 1.82, bd / 2 + 0.04);
      const doorLeft = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.48, 0.12), woodDoorMat);
      doorLeft.position.set(-0.58, 1.72, bd / 2 + 0.1);
      const doorRight = doorLeft.clone();
      doorRight.position.x = 0.58;
      const doorGlassL = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.15), glassPaneMat);
      doorGlassL.position.set(-0.58, 2.1, bd / 2 + 0.17);
      const doorGlassR = doorGlassL.clone();
      doorGlassR.position.x = 0.58;
      const doorknobMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.4, metalness: 0.45 });
      const knobL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.08), doorknobMat);
      knobL.position.set(-0.14, 1.55, bd / 2 + 0.19);
      const knobR = knobL.clone();
      knobR.position.x = 0.14;
      group.add(doorFrame, doorLeft, doorRight, doorGlassL, doorGlassR, knobL, knobR);

      // Welcome doormat (keset) right outside the front door
      const doormat = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.06, 1.05),
        new THREE.MeshStandardMaterial({ color: '#8b5e34', roughness: 0.94, metalness: 0.05 })
      );
      doormat.position.set(0, 0.49, bd / 2 + 0.85);
      doormat.receiveShadow = !this.isSoftwareGl;
      group.add(doormat);

      // Protruding canopy awning withmaroon trim & crisp KPU signboard fascia
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.34, 3.0), trimWhiteMat);
      canopy.position.set(0, 3.55, bd / 2 + 1.5);
      canopy.castShadow = !this.isSoftwareGl;
      canopy.receiveShadow = !this.isSoftwareGl;
      const canopyTop = new THREE.Mesh(new THREE.BoxGeometry(5.85, 0.28, 3.2), kpuMaroonMat);
      canopyTop.position.set(0, 3.82, bd / 2 + 1.5);
      canopyTop.castShadow = !this.isSoftwareGl;
      group.add(canopy, canopyTop);

      // 2 white canopy support columns
      [-2.25, 2.25].forEach((px) => {
        const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.55, 0.56), kpuMaroonMat);
        colBase.position.set(px, 0.62, bd / 2 + 2.55);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 2.7, 12), trimWhiteMat);
        col.position.set(px, 2.15, bd / 2 + 2.55);
        col.castShadow = !this.isSoftwareGl;
        group.add(colBase, col);
      });

      // Crisp Papan Nama mounted on canopy front fascia
      const kpuSignTex = this.createKpuSignTexture();
      const signMat = new THREE.MeshStandardMaterial({ map: kpuSignTex, roughness: 0.72, metalness: 0.05 });
      const fasciaSign = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.15, 0.14), signMat);
      fasciaSign.position.set(0, 4.5, bd / 2 + 2.95);
      fasciaSign.castShadow = !this.isSoftwareGl;
      group.add(fasciaSign);

      // Standing outdoor monument signboard on front-west courtyard corner (clear of planters)
      const monBase = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.5, 0.52), kpuMaroonMat);
      monBase.position.set(-7.2, 0.35, bd / 2 + 2.55);
      monBase.castShadow = !this.isSoftwareGl;
      const monPanel = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.1, 0.18), signMat);
      monPanel.position.set(-7.2, 1.15, bd / 2 + 2.55);
      monPanel.castShadow = !this.isSoftwareGl;
      group.add(monBase, monPanel);

      // Merah Putih flagpole for KPU
      if (b.hasFlag) {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.12, 8.2, 8),
          new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.45, roughness: 0.4 })
        );
        pole.position.set(bw / 2 - 1.0, 4.1, bd / 2 + 2.2);
        pole.castShadow = !this.isSoftwareGl;
        group.add(pole);
        const flagRed = new THREE.Mesh(
          new THREE.PlaneGeometry(2.2, 0.6),
          new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide })
        );
        flagRed.position.set(bw / 2 + 0.1, 7.65, bd / 2 + 2.2);
        const flagWhite = new THREE.Mesh(
          new THREE.PlaneGeometry(2.2, 0.6),
          new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide })
        );
        flagWhite.position.set(bw / 2 + 0.1, 7.05, bd / 2 + 2.2);
        this.flags.push(flagRed, flagWhite);
        group.add(flagRed, flagWhite);
      }

      this.scene.add(group);
      return;
    }

    const wallMat = new THREE.MeshStandardMaterial({
      color: b.wallColor,
      roughness: b.kind === 'mall' || b.kind === 'showroom' ? 0.62 : 0.84,
      metalness: 0.05,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: b.roofColor,
      roughness: 0.85,
      metalness: 0.05,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), wallMat);
    base.position.y = bh / 2;
    base.castShadow = !this.isSoftwareGl;
    base.receiveShadow = !this.isSoftwareGl;
    group.add(base);

    // Real-world photographic facade panel on front face (+Z facing main road) & side accent
    if (b.facadeImage) {
      const tex = this.texLoader.load(b.facadeImage);
      tex.colorSpace = THREE.SRGBColorSpace;
      const facadeMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.78,
        metalness: 0.05,
      });
      const frontPanel = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.99, bh * 0.98), facadeMat);
      frontPanel.position.set(0, bh / 2, bd / 2 + 0.08);
      group.add(frontPanel);

      const backPanel = frontPanel.clone();
      backPanel.rotation.y = Math.PI;
      backPanel.position.z = -bd / 2 - 0.08;
      group.add(backPanel);
    }

    if (b.kind === 'pendopo') {
      // White Indis colonial columns along front veranda
      const colMat = new THREE.MeshStandardMaterial({ color: '#f3eee4', roughness: 0.82, metalness: 0.05 });
      const pillarCount = 5;
      for (let i = 0; i < pillarCount; i++) {
        const px = -bw * 0.42 + (i / (pillarCount - 1)) * (bw * 0.84);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, bh * 0.85, 10), colMat);
        col.position.set(px, bh * 0.425, bd / 2 + 0.55);
        col.castShadow = !this.isSoftwareGl;
        group.add(col);
      }
      // Tiered Javanese Limasan terracotta-brown Pendopo roof
      const r1 = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bd) * 0.68, 3.8, 4), roofMat);
      r1.rotation.y = Math.PI / 4;
      r1.position.y = bh + 1.9;
      r1.castShadow = !this.isSoftwareGl;
      group.add(r1);
      const r2 = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(bw, bd) * 0.36, 2.9, 4),
        new THREE.MeshStandardMaterial({ color: '#a6511c', roughness: 0.84, metalness: 0.05 })
      );
      r2.rotation.y = Math.PI / 4;
      r2.position.y = bh + 4.5;
      r2.castShadow = !this.isSoftwareGl;
      group.add(r2);
    } else if (b.kind === 'mosque') {
      // Large emerald-green dome + 2 flanking domes (Islamic Centre Indramayu)
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(Math.min(bw, bd) * 0.34, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        roofMat
      );
      dome.position.y = bh;
      dome.castShadow = !this.isSoftwareGl;
      group.add(dome);

      if (b.id === 'b_islamic_centre') {
        const sideDomeGeo = new THREE.SphereGeometry(Math.min(bw, bd) * 0.2, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
        const sdL = new THREE.Mesh(sideDomeGeo, roofMat);
        sdL.position.set(-bw * 0.3, bh, 0);
        const sdR = sdL.clone();
        sdR.position.x = bw * 0.3;
        group.add(sdL, sdR);
      }

      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.25, 2.4, 8),
        new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.4, roughness: 0.42 })
      );
      spire.position.y = bh + Math.min(bw, bd) * 0.34 + 1.1;
      group.add(spire);

      // 4 tall slender minarets
      const mMat = new THREE.MeshStandardMaterial({ color: '#f3eee4', roughness: 0.82, metalness: 0.05 });
      [
        [bw / 2 - 1, bd / 2 - 1],
        [-bw / 2 + 1, bd / 2 - 1],
        [bw / 2 - 1, -bd / 2 + 1],
        [-bw / 2 + 1, -bd / 2 + 1],
      ].forEach(([mx, mz]) => {
        const min = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.78, bh + 7.2, 8), mMat);
        min.position.set(mx, (bh + 7.2) / 2, mz);
        min.castShadow = !this.isSoftwareGl;
        group.add(min);
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(0.75, 2.4, 8),
          new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.4, roughness: 0.42 })
        );
        cap.position.set(mx, bh + 8.3, mz);
        group.add(cap);
      });
    } else if (b.kind === 'mall') {
      // Matte bronze/terracotta upper crown & entrance canopy
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(bw * 0.44, bw * 0.48, 2.6, 16),
        new THREE.MeshStandardMaterial({ color: '#b0642c', roughness: 0.76, metalness: 0.05 })
      );
      crown.scale.set(1, 1, 0.65);
      crown.position.y = bh + 1.25;
      crown.castShadow = !this.isSoftwareGl;
      group.add(crown);
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.88, 0.75, 2.0),
        new THREE.MeshStandardMaterial({ color: '#27303f', roughness: 0.78, metalness: 0.05 })
      );
      awning.position.set(0, 2.9, bd / 2 + 0.9);
      awning.castShadow = !this.isSoftwareGl;
      group.add(awning);
    } else if (b.kind === 'swalayan') {
      const bandColor = b.shopId === 'yogya' ? '#1e6e3e' : '#d95d1e';
      const fascia = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.4, 1.4, bd + 0.4),
        new THREE.MeshStandardMaterial({ color: bandColor, roughness: 0.8, metalness: 0.05 })
      );
      fascia.position.y = bh + 0.7;
      fascia.castShadow = !this.isSoftwareGl;
      group.add(fascia);
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.9, 0.5, 1.6),
        new THREE.MeshStandardMaterial({ color: b.shopId === 'yogya' ? '#c83434' : '#e5b93a', roughness: 0.8, metalness: 0.05 })
      );
      canopy.position.set(0, 2.7, bd / 2 + 0.75);
      canopy.castShadow = !this.isSoftwareGl;
      group.add(canopy);
    } else if (b.kind === 'minimarket') {
      // Iconic Indonesian minimarket triple-stripe fascia (matte diorama materials!)
      const c1 = b.shopId === 'alfamart' ? '#d43636' : b.shopId === 'indomaret' ? '#2452b8' : '#19756d';
      const c2 = b.shopId === 'alfamart' ? '#ecc033' : b.shopId === 'indomaret' ? '#ecc033' : '#e09b28';
      const c3 = b.shopId === 'alfamart' ? '#2452b8' : b.shopId === 'indomaret' ? '#d43636' : '#249f94';
      const s1 = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.3, 0.45, bd + 0.3),
        new THREE.MeshStandardMaterial({ color: c1, roughness: 0.8, metalness: 0.05 })
      );
      s1.position.y = bh + 0.22;
      const s2 = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.34, 0.3, bd + 0.34),
        new THREE.MeshStandardMaterial({ color: c2, roughness: 0.8, metalness: 0.05 })
      );
      s2.position.y = bh + 0.6;
      const s3 = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.3, 0.36, bd + 0.3),
        new THREE.MeshStandardMaterial({ color: c3, roughness: 0.8, metalness: 0.05 })
      );
      s3.position.y = bh + 0.93;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.72, bh * 0.55), this.nightWindowMat);
      glass.position.set(0, bh * 0.32, bd / 2 + 0.08);
      const glassSide = new THREE.Mesh(new THREE.PlaneGeometry(bd * 0.62, bh * 0.55), this.nightWindowMat);
      glassSide.rotation.y = Math.PI / 2;
      glassSide.position.set(bw / 2 + 0.08, bh * 0.32, 0);
      group.add(s1, s2, s3, glass, glassSide);
    } else if (b.kind === 'showroom') {
      const signBand = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.2, 1.5, bd + 0.2),
        new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.76, metalness: 0.08 })
      );
      signBand.position.y = bh + 0.7;
      group.add(signBand);
      const neon = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.9, 0.35, 0.3),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' })
      );
      neon.position.set(0, bh + 0.7, -bd / 2 - 0.15);
      group.add(neon);
    } else if (b.id === 'b_pengadilan') {
      // Neoclassical Doric porch pillars + pediment
      const pMat = new THREE.MeshStandardMaterial({ color: '#f3eee4', roughness: 0.82, metalness: 0.05 });
      for (let i = 0; i < 4; i++) {
        const px = -bw * 0.28 + (i / 3) * (bw * 0.56);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, bh * 0.88, 10), pMat);
        col.position.set(px, bh * 0.44, bd / 2 + 0.7);
        col.castShadow = !this.isSoftwareGl;
        group.add(col);
      }
      const ped = new THREE.Mesh(new THREE.ConeGeometry(bw * 0.54, 3.0, 4), roofMat);
      ped.rotation.y = Math.PI / 4;
      ped.position.y = bh + 1.5;
      ped.castShadow = !this.isSoftwareGl;
      group.add(ped);
    } else if (b.kind === 'house') {
      // Pitched residential roof + cozy terrace awning + glowing windows at night
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(bw, bd) * 0.72, 2.8, 4),
        roofMat
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = bh + 1.4;
      roof.castShadow = !this.isSoftwareGl;
      group.add(roof);

      const porch = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.72, 0.25, 1.3),
        new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.85, metalness: 0.05 })
      );
      porch.position.set(0, 2.2, bd / 2 + 0.65);
      porch.castShadow = !this.isSoftwareGl;
      group.add(porch);

      const winW = Math.min(1.5, bw * 0.22);
      const winL = new THREE.Mesh(new THREE.PlaneGeometry(winW, 1.15), this.nightWindowMat);
      winL.position.set(-bw * 0.24, bh * 0.45, bd / 2 + 0.08);
      const winR = winL.clone();
      winR.position.x = bw * 0.24;
      group.add(winL, winR);

      if (b.housingId) {
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(bw + 0.4, 0.42, bd + 0.4),
          new THREE.MeshStandardMaterial({
            color: b.housingId === 'rumah_indramayu' ? '#0ea5e9' : b.housingId === 'kost_vip' ? '#8b5cf6' : b.housingId === 'kost_ac' ? '#f59e0b' : '#10b981',
            roughness: 0.78,
            metalness: 0.05,
          })
        );
        trim.position.y = bh + 0.12;
        group.add(trim);
      }
    } else {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 1.2, bd + 0.5), roofMat);
      roof.position.y = bh + 0.6;
      roof.castShadow = !this.isSoftwareGl;
      group.add(roof);
    }

    // Merah Putih flagpole for agencies
    if (b.hasFlag) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.12, 8, 8),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.4, roughness: 0.42 })
      );
      pole.position.set(bw / 2 - 1.2, 4, bd / 2 + 1.1);
      pole.castShadow = !this.isSoftwareGl;
      group.add(pole);

      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 1.1),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide })
      );
      flag.position.set(bw / 2 - 0.1, 7.2, bd / 2 + 1.1);
      this.flags.push(flag);
      group.add(flag);
    }

    if (b.shortLabel) {
      const col = b.agencyId
        ? AGENCY_MAP[b.agencyId].color
        : b.shopId
          ? '#38bdf8'
          : '#f59e0b';
      const spr = this.createLabelSprite(b.shortLabel, col);
      spr.position.y = bh + (b.kind === 'mosque' ? 11 : b.kind === 'pendopo' ? 7.8 : 4.2);
      spr.scale.set(9.4, 2.05, 1);
      group.add(spr);
    }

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
        def.role === 'warga' ? undefined : def.name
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
      const rig = this.createCharacterRig('male', 'pemda', 'jaket_rebel', false);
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
      { x: 795, y: 600, angle: Math.PI / 2, speed: 78, color: '#0f172a', axis: 'v', dir: 1, min: 320, max: 1700, kind: 'fortuner' },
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
        axis: s.axis,
        dir: s.dir,
        minPos: s.min,
        maxPos: s.max,
      });
    }
  }

  private buildEventEffects(): void {
    // Lightweight rain particles for banjir_rob event
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 1] = Math.random() * 34;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: '#bae6fd', size: 0.35, transparent: true, opacity: 0.65 });
    this.rainLines = new THREE.Points(geo, mat);
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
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

  public setWorldEvent(ev: WorldEventState): void {
    this.worldEvent = ev;
    this.riotGroup.visible = ev.kind === 'kerusuhan';
    this.festivalRing.visible = ev.kind === 'festival_mangga';
    this.raziaGroup.visible = ev.kind === 'razia';
    if (this.rainLines) this.rainLines.visible = ev.kind === 'banjir_rob';
    this.applyLighting();
  }

  public setTimeOfDay(hourFloat: number): void {
    this.currentHourFloat = ((hourFloat % 24) + 24) % 24;
    this.applyLighting();
  }

  public setAttendanceMode(mode: 'none' | 'in' | 'out'): void {
    this.attendanceMode = mode;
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
    const zebraMat = new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      roughness: 0.86,
      metalness: 0.05,
      transparent: true,
      opacity: 0.92,
    });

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

      // 2 corner traffic light poles per intersection (diagonal for clean FPS)
      [
        { dx: tl.roadHalfW + 8, dy: tl.roadHalfH + 8, mats: ewMats, rot: Math.PI / 2 },
        { dx: -tl.roadHalfW - 8, dy: -tl.roadHalfH - 8, mats: nsMats, rot: 0 },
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
        g.position.set(wx(tl.x + dx), 0, wz(tl.y + dy));
        g.rotation.y = rot;
        this.scene.add(g);
      });

      // Zebra crossings on E-W & N-S approaches (matte painted stripes)
      for (let i = -3; i <= 3; i++) {
        const stripeEW = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.46), zebraMat);
        stripeEW.rotation.x = -Math.PI / 2;
        stripeEW.position.set(wx(tl.x + tl.roadHalfW + 10), 0.145, wz(tl.y + i * 11));
        stripeEW.receiveShadow = !this.isSoftwareGl;
        this.scene.add(stripeEW);

        const stripeNS = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1.65), zebraMat);
        stripeNS.rotation.x = -Math.PI / 2;
        stripeNS.position.set(wx(tl.x + i * 11), 0.145, wz(tl.y + tl.roadHalfH + 10));
        stripeNS.receiveShadow = !this.isSoftwareGl;
        this.scene.add(stripeNS);
      }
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
      g.rotation.y = rs.angle;
      this.scene.add(g);
    }
  }

  private buildWaypointVisuals(): void {
    // Tall glowing cyan GPS pillar & pulsing ground ring
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.6, 28, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 14;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.75, 24),
      new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.22;
    this.waypointBeaconGroup.add(beam, ring);
    this.waypointBeaconGroup.visible = false;
    this.scene.add(this.waypointBeaconGroup);

    // Floating directional GPS arrow ahead of player
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 1.65, 4),
      new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.95 })
    );
    cone.rotation.x = Math.PI / 2;
    cone.rotation.z = Math.PI / 4;
    this.waypointArrow.add(cone);
    this.waypointArrow.visible = false;
    this.scene.add(this.waypointArrow);
  }

  private applyLighting(): void {
    const h = this.currentHourFloat;
    // Cozy stylized warm afternoon diorama baseline + smooth Pagi -> Siang -> Sore -> Malam
    let sky = new THREE.Color('#d8e8f5');
    let sunCol = new THREE.Color('#fff1d6');
    let hemiSky = new THREE.Color('#d8ecff');
    let hemiGround = new THREE.Color('#8b7355');
    let sunInt = 1.6;
    let hemiInt = 0.7;
    let fogDens = 0.0046;
    let nightFactor = 0;

    if (h >= 5 && h < 7) {
      // Subuh -> Pagi (Sunrise warm rose)
      const t = (h - 5) / 2;
      sky = new THREE.Color('#1e293b').lerp(new THREE.Color('#f2cda5'), t);
      sunCol = new THREE.Color('#fb923c').lerp(new THREE.Color('#fff1d6'), t);
      hemiSky = new THREE.Color('#475569').lerp(new THREE.Color('#d8ecff'), t);
      hemiGround = new THREE.Color('#3b3228').lerp(new THREE.Color('#8b7355'), t);
      sunInt = THREE.MathUtils.lerp(0.35, 1.42, t);
      hemiInt = THREE.MathUtils.lerp(0.28, 0.65, t);
      fogDens = THREE.MathUtils.lerp(0.0082, 0.0052, t);
      nightFactor = 1 - t;
    } else if (h >= 7 && h < 11) {
      // Pagi cerah hangat (cozy diorama morning)
      const t = (h - 7) / 4;
      sky = new THREE.Color('#ebd8c2').lerp(new THREE.Color('#d8e8f5'), t);
      sunCol = new THREE.Color('#fff1d6');
      sunInt = THREE.MathUtils.lerp(1.45, 1.62, t);
      hemiInt = THREE.MathUtils.lerp(0.66, 0.72, t);
      fogDens = 0.0046;
    } else if (h >= 11 && h < 15.5) {
      // Siang hangat & hidup
      sky = new THREE.Color('#cfe4f5');
      sunCol = new THREE.Color('#fff3dc');
      sunInt = 1.68;
      hemiInt = 0.74;
      fogDens = 0.0044;
    } else if (h >= 15.5 && h < 18.5) {
      // Sore hangat -> Senja keemasan (Golden afternoon!)
      const t = (h - 15.5) / 3;
      sky = new THREE.Color('#d8e8f5').lerp(new THREE.Color('#e39c6f'), t);
      sunCol = new THREE.Color('#fff1d6').lerp(new THREE.Color('#f59e0b'), t * 0.75);
      hemiSky = new THREE.Color('#d8ecff').lerp(new THREE.Color('#f2c29b'), t * 0.5);
      sunInt = THREE.MathUtils.lerp(1.6, 0.92, t);
      hemiInt = THREE.MathUtils.lerp(0.7, 0.52, t);
      fogDens = THREE.MathUtils.lerp(0.0046, 0.0064, t);
      nightFactor = Math.max(0, (t - 0.55) / 0.45) * 0.7;
    } else if (h >= 18.5 && h < 20) {
      // Magrib -> Malam
      const t = (h - 18.5) / 1.5;
      sky = new THREE.Color('#c97a5b').lerp(new THREE.Color('#0c172a'), t);
      sunCol = new THREE.Color('#ea580c').lerp(new THREE.Color('#93c5fd'), t);
      hemiSky = new THREE.Color('#c27d60').lerp(new THREE.Color('#273a5e'), t);
      hemiGround = new THREE.Color('#5f4938').lerp(new THREE.Color('#211d1a'), t);
      sunInt = THREE.MathUtils.lerp(0.78, 0.34, t);
      hemiInt = THREE.MathUtils.lerp(0.48, 0.28, t);
      fogDens = THREE.MathUtils.lerp(0.0064, 0.009, t);
      nightFactor = THREE.MathUtils.lerp(0.7, 1, t);
    } else {
      // Malam Indramayu (deep blue moonlight + streetlights)
      sky = new THREE.Color('#0c172a');
      sunCol = new THREE.Color('#93c5fd');
      hemiSky = new THREE.Color('#273a5e');
      hemiGround = new THREE.Color('#211d1a');
      sunInt = 0.34;
      hemiInt = 0.28;
      fogDens = 0.009;
      nightFactor = 1;
    }

    // Weather event modifiers layered cleanly on top of time-of-day
    if (this.worldEvent.kind === 'banjir_rob') {
      sky.lerp(new THREE.Color('#475569'), 0.55);
      sunInt *= 0.6;
      fogDens = Math.max(fogDens, 0.0094);
    } else if (this.worldEvent.kind === 'kerusuhan') {
      sky.lerp(new THREE.Color('#b48870'), 0.28);
    }

    this.scene.background = sky;
    this.fog.color.copy(sky);
    this.fog.density = fogDens;
    this.sunLight.color.copy(sunCol);
    this.sunLight.intensity = sunInt;
    this.hemiLight.color.copy(hemiSky);
    this.hemiLight.groundColor.copy(hemiGround);
    this.hemiLight.intensity = hemiInt;

    // Angled side-top sun arc for soft, long diorama shadows
    const sunAngle = ((h - 6) / 12) * Math.PI;
    this.sunOffsetX = Math.cos(sunAngle) * 50 + 24;
    this.sunOffsetY = Math.max(28, Math.sin(sunAngle) * 60);
    this.sunOffsetZ = 34;

    // Streetlight glow & warm night windows
    this.streetLampHaloMat.opacity = nightFactor * 0.28;
    this.streetLampBulbMat.color.set(nightFactor > 0.2 ? '#fef08a' : '#e2e8f0');
    this.streetLampBulbMat.emissiveIntensity = nightFactor > 0.2 ? 0.95 : 0.2;
    this.nightWindowMat.opacity = nightFactor * 0.78;
  }

  public updateProfile(profile: CharacterProfile, teleportToSpawn = false): void {
    const nextKey = this.makeAppearanceKey(profile);
    this.profile = profile;
    if (nextKey !== this.playerAppearanceKey) {
      this.playerAppearanceKey = nextKey;
      const oldPos = this.playerRig.group.position.clone();
      const oldRot = this.playerRig.group.rotation.y;
      this.scene.remove(this.playerRig.group);
      this.playerRig = this.createCharacterRig(
        profile.gender,
        profile.agency,
        profile.uniformStyle,
        profile.hijab,
        `${AGENCY_MAP[profile.agency].shortName} · ${profile.name}`,
        true
      );
      this.playerRig.group.position.copy(oldPos);
      this.playerRig.group.rotation.y = oldRot;
      this.playerRig.group.visible = !this.currentVehicleId;
      this.scene.add(this.playerRig.group);
    }

    const ag = AGENCY_MAP[profile.agency];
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
    this.bustedCooldown = 2.0; // short grace period when chase begins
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
        const rig = this.createCharacterRig('male', 'pemda', 'korpri', false, 'POLISI', false);
        // Dark navy police uniform override
        const policeNavy = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.78 });
        const policeDark = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.85 });
        rig.body.material = policeNavy;
        rig.leftArm.material = policeNavy;
        rig.rightArm.material = policeNavy;
        rig.leftLeg.material = policeDark;
        rig.rightLeg.material = policeDark;

        // Police peaked cap + flashing tiny beacon
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.34, 0.18, 10),
          new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 })
        );
        cap.position.set(0, 2.08, 0);
        const beaconL = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#ef4444' })
        );
        beaconL.position.set(0, 2.26, -0.14);
        const beaconR = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#38bdf8' })
        );
        beaconR.position.set(0, 2.26, 0.14);
        rig.group.add(cap, beaconL, beaconR);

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
        const rider = this.createCharacterRig('male', 'pemda', 'korpri', false);
        const policeNavy = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.78 });
        rider.body.material = policeNavy;
        rider.leftArm.material = policeNavy;
        rider.rightArm.material = policeNavy;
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
  }

  public clearPolice(): void {
    this.wantedLevel = 0;
    for (const p of this.policeUnits) {
      this.scene.remove(p.group);
    }
    this.policeUnits = [];
  }

  public respawnAtPoliceStation(): void {
    this.clearPolice();
    this.activeCrime = null;
    this.crimeBeaconGroup.visible = false;
    this.currentVehicleId = null;
    this.localSpeed = 0;
    this.playerRig.group.visible = true;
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
    const existing = this.remoteRigs.get(p.clientId);
    if (existing) {
      existing.data = p;
      return;
    }
    const rig = this.createCharacterRig(
      p.gender,
      p.agency,
      p.uniformStyle,
      p.hijab,
      `${AGENCY_MAP[p.agency].shortName} · ${p.name}`
    );
    rig.group.position.set(wx(p.x), 0, wz(p.y));
    rig.group.rotation.y = -p.angle;
    this.scene.add(rig.group);
    this.remoteRigs.set(p.clientId, { rig, data: p, rx: p.x, ry: p.y, ra: p.angle });
  }

  public removeRemotePlayer(clientId: string): void {
    const r = this.remoteRigs.get(clientId);
    if (r) {
      this.scene.remove(r.rig.group);
      this.remoteRigs.delete(clientId);
    }
  }

  public upsertVehicle(v: NetVehicle): void {
    if (v.driverClientId === this.myClientId && this.currentVehicleId !== v.id) {
      this.currentVehicleId = v.id;
      this.localX = v.x;
      this.localY = v.y;
      this.localAngle = v.angle;
      this.localSpeed = 0;
      this.playerRig.group.visible = false;
      gameAudio.playEnterVehicle();
    } else if (this.currentVehicleId === v.id && v.driverClientId !== this.myClientId) {
      this.currentVehicleId = null;
      this.playerRig.group.visible = true;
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

  public setLocalChatBubble(_text: string): void {
    // Handled visibly in chat panel to keep 3D viewport crisp
  }

  public addHornRing(_x: number, _y: number): void {
    gameAudio.playHorn();
  }

  public triggerInteract(): void {
    if (this.inputLocked) return;

    // 1. Mission, Crime, or Side Quest completion check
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
    if (this.activeCrime) {
      const dist = Math.hypot(this.localX - this.activeCrime.targetX, this.localY - this.activeCrime.targetY);
      if (dist < 110) {
        const done = this.activeCrime;
        this.activeCrime = null;
        this.crimeBeaconGroup.visible = false;
        this.clearPolice();
        this.callbacks.onCrimeComplete?.(done);
        return;
      }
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

    // 2. Exit current vehicle
    if (this.currentVehicleId) {
      const vid = this.currentVehicleId;
      const vr = this.vehicleRigs.get(vid);
      this.currentVehicleId = null;
      this.localSpeed = 0;
      this.playerRig.group.visible = true;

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

    // 3. Commercial places (Mall, Yogya, Surya, Cafe, Showroom)
    const place = this.findNearestPlace(86);
    if (place) {
      this.callbacks.onOpenShop(place.shopId);
      return;
    }

    // 3b. Rumah Pribadi / Tempat Kost markers
    const housing = this.findNearestHousing(78);
    if (housing) {
      this.callbacks.onOpenHousing?.(housing.id);
      return;
    }

    // 3c. Residential hiding spots (Pos Ronda / Gang Warga)
    const hideSpot = this.findNearestHidingSpot(82);
    if (hideSpot) {
      this.clearPolice();
      this.callbacks.onHideFromPolice?.(hideSpot);
      return;
    }

    // 3d. Activities (Memancing & Berolahraga)
    const actSpot = this.findNearestActivitySpot(84);
    if (actSpot) {
      this.callbacks.onOpenActivity?.(actSpot);
      return;
    }

    // 4. Empty vehicle enter (Eselon IV & cross-agency theft check!)
    const nearestVeh = this.findNearestVehicle(72);
    if (nearestVeh && !nearestVeh.data.driverClientId) {
      const v = nearestVeh.data;
      if (v.isOfficial && v.agency && v.agency !== this.profile.agency) {
        this.callbacks.onAttemptStealVehicle?.(v, 'other_agency');
        return;
      }
      if (v.isOfficial && getRankByXp(this.profile.xp).level < ESELON_IV_MIN_LEVEL) {
        this.callbacks.onAttemptStealVehicle?.(v, 'below_eselon4');
        return;
      }
      this.callbacks.onRequestEnterVehicle(v.id);
      return;
    }

    // 5. Interact with NPC (pedagang, pengamen, supir angkot)
    const npc = this.findNearestNpc(62);
    if (npc) {
      this.callbacks.onNpcInteract(npc.def);
      return;
    }

    // 6. Agency attendance check-in/out OR mission board
    const ag = AGENCY_MAP[this.profile.agency];
    if (Math.hypot(this.localX - ag.spawnX, this.localY - ag.spawnY) < 92) {
      if (this.attendanceMode !== 'none') {
        this.callbacks.onAttendance?.(this.attendanceMode);
      } else {
        this.callbacks.onOpenMissionBoard();
      }
    }
  }

  public triggerHorn(): void {
    if (!this.currentVehicleId || this.inputLocked) return;
    gameAudio.playHorn();
    this.callbacks.onHorn(this.currentVehicleId);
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

  private onPointerDown(e: PointerEvent): void {
    if (this.inputLocked) return;
    this.isDraggingCamera = true;
    this.lastPointerX = e.clientX;
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.isDraggingCamera || this.inputLocked) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.orbitYawOffset -= dx * 0.006;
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
      this.triggerInteract();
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
      this.renderer.render(this.scene, this.camera);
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
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostRef);
    this.ownedTextures.forEach((t) => t.dispose());
    this.ownedTextures = [];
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
          vr.brakeMat.emissive.set(input.brake ? '#ff2a2a' : '#3f0000');
        }
        moving = Math.abs(this.localSpeed) > 10;
      }
    } else {
      // In GTA 3D mode, forward moves along camera forward direction for intuitive control!
      const mag = Math.hypot(input.x, input.y);
      const speed = (input.boost ? 225 : 155) * (this.profile.energy < 20 ? 0.78 : 1);
      if (mag > 0.05) {
        moving = true;
        let moveX = input.x;
        let moveY = input.y;
        if (this.cameraMode === 'gta') {
          const forwardAng = this.localAngle;
          const steerTurn = input.x * 2.5 * dt;
          if (Math.abs(input.x) > 0.08 && Math.abs(input.y) < 0.25) {
            this.localAngle += steerTurn;
          } else {
            const camAng = -Math.atan2(this.camLookCurrent.x - this.camPosCurrent.x, this.camLookCurrent.z - this.camPosCurrent.z) + Math.PI / 2;
            const fwdX = Math.cos(camAng);
            const fwdY = Math.sin(camAng);
            const rgtX = -fwdY;
            const rgtY = fwdX;
            moveX = fwdX * -input.y + rgtX * input.x;
            moveY = fwdY * -input.y + rgtY * input.x;
            const ml = Math.hypot(moveX, moveY) || 1;
            moveX /= ml;
            moveY /= ml;
            this.localAngle = Math.atan2(moveY, moveX);
          }
          if (Math.abs(input.y) <= 0.05) {
            moveX = Math.cos(forwardAng) * 0.25;
            moveY = Math.sin(forwardAng) * 0.25;
          }
        } else {
          this.localAngle = Math.atan2(input.y, input.x);
        }

        const nx = this.localX + moveX * speed * dt;
        const ny = this.localY + moveY * speed * dt;
        if (canMoveTo(nx, this.localY, 13)) this.localX = nx;
        if (canMoveTo(this.localX, ny, 13)) this.localY = ny;

        this.localSpeed = speed * mag;
        this.localWalkPhase += dt * (input.boost ? 14 : 10);
      } else {
        this.localSpeed = 0;
      }

      this.playerRig.group.position.set(wx(this.localX), 0, wz(this.localY));
      this.playerRig.group.rotation.y = -this.localAngle;
      const swing = moving ? Math.sin(this.localWalkPhase) * 0.52 : 0;
      this.playerRig.leftArm.rotation.z = swing;
      this.playerRig.rightArm.rotation.z = -swing;
      this.playerRig.leftLeg.rotation.z = -swing;
      this.playerRig.rightLeg.rotation.z = swing;
    }

    // Update shadow camera to follow player tightly along current sun arc
    const px = wx(this.localX);
    const pz = wz(this.localY);
    this.sunLight.position.set(px + this.sunOffsetX, this.sunOffsetY, pz + this.sunOffsetZ);
    this.sunLight.target.position.set(px, 0, pz);

    // Smooth GTA 4-style camera damping
    this.updateCamera(dt, px, pz);

    // Interpolate remote players & vehicles
    const netLerp = 1 - Math.exp(-12 * dt);
    this.remoteRigs.forEach((rp) => {
      rp.rx += (rp.data.x - rp.rx) * netLerp;
      rp.ry += (rp.data.y - rp.ry) * netLerp;
      rp.ra = lerpAngle(rp.ra, rp.data.angle, netLerp);
      rp.rig.group.visible = !rp.data.vehicleId;
      rp.rig.group.position.set(wx(rp.rx), 0, wz(rp.ry));
      rp.rig.group.rotation.y = -rp.ra;
      const sw = rp.data.moving ? Math.sin(this.elapsed * 10) * 0.45 : 0;
      rp.rig.leftArm.rotation.z = sw;
      rp.rig.rightArm.rotation.z = -sw;
      rp.rig.leftLeg.rotation.z = -sw;
      rp.rig.rightLeg.rotation.z = sw;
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

    // Animate living NPCs
    for (const n of this.cityNpcs) {
      if (n.def.patrolDist) {
        const off = Math.sin(this.elapsed * 0.8 + n.phase) * n.def.patrolDist;
        n.x = n.baseX + off;
        n.rig.group.position.set(wx(n.x), 0, wz(n.y));
        const dir = Math.cos(this.elapsed * 0.8 + n.phase) >= 0 ? 0 : Math.PI;
        n.rig.group.rotation.y = -dir;
        const sw = Math.sin(this.elapsed * 7 + n.phase) * 0.35;
        n.rig.leftLeg.rotation.z = sw;
        n.rig.rightLeg.rotation.z = -sw;
      }
      if (n.noteMesh) {
        n.noteMesh.position.y = 2.35 + Math.sin(this.elapsed * 4 + n.phase) * 0.25;
        n.noteMesh.rotation.y += dt * 2.5;
      }
    }

    // Animate ambient traffic
    for (const c of this.trafficCars) {
      if (c.axis === 'h') {
        c.x += c.dir * c.speed * dt;
        if (c.dir === 1 && c.x > c.maxPos) c.x = c.minPos;
        if (c.dir === -1 && c.x < c.minPos) c.x = c.maxPos;
      } else {
        c.y += c.dir * c.speed * dt;
        if (c.dir === 1 && c.y > c.maxPos) c.y = c.minPos;
        if (c.dir === -1 && c.y < c.minPos) c.y = c.maxPos;
      }
      c.mesh.position.set(wx(c.x), 0, wz(c.y));
    }

    // Animate waving flags
    this.flags.forEach((f, idx) => {
      f.rotation.y = Math.sin(this.elapsed * 5 + idx) * 0.22;
    });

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
      for (let i = 0; i < attr.count; i++) {
        let ry = attr.getY(i) - dt * 32;
        if (ry < 0) ry = 32;
        attr.setY(i, ry);
      }
      attr.needsUpdate = true;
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
        const wpPulse = 0.9 + Math.sin(this.elapsed * 5) * 0.14;
        this.waypointBeaconGroup.scale.set(wpPulse, 1, wpPulse);

        const nextNode = this.waypointRoute[1] || this.waypoint;
        const dirAngle = Math.atan2(nextNode.y - this.localY, nextNode.x - this.localX);
        const arrowDist = this.currentVehicleId ? 68 : 42;
        this.waypointArrow.position.set(
          wx(this.localX + Math.cos(dirAngle) * arrowDist),
          3.4 + Math.sin(this.elapsed * 5) * 0.28,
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

    // Active 3D Police Chase AI (4-tier: foot / 2x foot / motor / car)
    if (this.bustedCooldown > 0) this.bustedCooldown = Math.max(0, this.bustedCooldown - dt);
    if (this.wantedLevel > 0 && this.policeUnits.length > 0 && !this.inputLocked) {
      for (const pu of this.policeUnits) {
        const policeSpd =
          pu.mode === 'foot'
            ? this.wantedLevel === 1
              ? 148
              : 162
            : pu.mode === 'motor'
              ? 215
              : 252;
        const dx = this.localX - pu.x;
        const dy = this.localY - pu.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const desiredAng = Math.atan2(dy, dx);
          pu.angle = lerpAngle(pu.angle, desiredAng, Math.min(1, dt * (pu.mode === 'foot' ? 5.2 : 3.4)));
          pu.x += Math.cos(pu.angle) * policeSpd * dt;
          pu.y += Math.sin(pu.angle) * policeSpd * dt;
          pu.group.position.set(wx(pu.x), 0, wz(pu.y));
          pu.group.rotation.y = -pu.angle;
          if (pu.mode === 'foot' && pu.rig) {
            pu.phase += dt * 11.5;
            const swing = Math.sin(pu.phase) * 0.65;
            pu.rig.leftLeg.rotation.z = swing;
            pu.rig.rightLeg.rotation.z = -swing;
            pu.rig.leftArm.rotation.z = -swing * 0.85;
            pu.rig.rightArm.rotation.z = swing * 0.85;
          } else {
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
        // Arrest player if police close in!
        const catchDist = pu.mode === 'foot' ? 38 : pu.mode === 'motor' ? 44 : 50;
        if (dist < catchDist && this.bustedCooldown <= 0) {
          const caughtCrime = this.activeCrime;
          this.clearPolice();
          this.activeCrime = null;
          this.crimeBeaconGroup.visible = false;
          this.callbacks.onBusted?.(caughtCrime);
          break;
        }
      }
    }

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

    const hint = this.computeInteractionHint();
    const hintKey = hint ? `${hint.kind}:${hint.label}` : '';
    if (hintKey !== this.lastHintKey) {
      this.lastHintKey = hintKey;
      this.callbacks.onInteractionChange(hint);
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
      const dist = isDriving ? 15.5 : 10.5;
      const height = isDriving ? 6.2 : 4.8;
      const yaw = isDriving ? this.localAngle + this.orbitYawOffset : this.orbitYawOffset - Math.PI / 2;
      _desiredCam.set(
        px - Math.cos(yaw) * dist,
        height,
        pz - Math.sin(yaw) * dist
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

    const lam = isDriving ? 5.5 : 6.5;
    _camTargetPos.set(
      THREE.MathUtils.damp(this.camPosCurrent.x, _desiredCam.x, lam, dt),
      THREE.MathUtils.damp(this.camPosCurrent.y, _desiredCam.y, lam, dt),
      THREE.MathUtils.damp(this.camPosCurrent.z, _desiredCam.z, lam, dt)
    );
    this.camPosCurrent.copy(_camTargetPos);

    this.camLookCurrent.set(
      THREE.MathUtils.damp(this.camLookCurrent.x, _camLookAt.x, 8, dt),
      THREE.MathUtils.damp(this.camLookCurrent.y, _camLookAt.y, 8, dt),
      THREE.MathUtils.damp(this.camLookCurrent.z, _camLookAt.z, 8, dt)
    );

    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
  }

  private computeInteractionHint(): InteractionHint | null {
    if (this.activeCrime) {
      const d = Math.hypot(this.localX - this.activeCrime.targetX, this.localY - this.activeCrime.targetY);
      if (d < 110) {
        return { kind: 'crime_complete', label: `Selesaikan · ${this.activeCrime.targetName}` };
      }
    }
    if (this.activeSideQuest) {
      const d = Math.hypot(this.localX - this.activeSideQuest.targetX, this.localY - this.activeSideQuest.targetY);
      if (d < 105) {
        return { kind: 'sidequest_complete', label: `Antar · ${this.activeSideQuest.targetName}` };
      }
    }
    if (this.activeMission) {
      const d = Math.hypot(this.localX - this.activeMission.targetX, this.localY - this.activeMission.targetY);
      if (d < 105) {
        return { kind: 'mission_complete', label: `Selesaikan · ${this.activeMission.targetName}` };
      }
    }

    if (this.currentVehicleId) {
      return { kind: 'vehicle', label: 'Keluar · H Klakson', vehicleId: this.currentVehicleId };
    }

    const place = this.findNearestPlace(86);
    if (place) {
      return { kind: 'shop', label: `Masuk ${place.name}`, shopId: place.shopId };
    }

    const housing = this.findNearestHousing(78);
    if (housing) {
      return {
        kind: 'housing',
        label: housing.kind === 'rumah' ? 'Istirahat · Rumah Pribadi' : `Masuk ${housing.name}`,
        housingId: housing.id,
      };
    }

    const hideSpot = this.findNearestHidingSpot(82);
    if (hideSpot) {
      return {
        kind: 'hide',
        label:
          this.wantedLevel > 0
            ? `Sembunyi · ${hideSpot.name}`
            : `Pos Ronda · ${hideSpot.district}`,
        hideSpotId: hideSpot.id,
      };
    }

    const actSpot = this.findNearestActivitySpot(84);
    if (actSpot) {
      return {
        kind: 'activity',
        label: actSpot.kind === 'fishing' ? `Memancing · ${actSpot.name}` : `Olahraga · ${actSpot.name}`,
        activitySpotId: actSpot.id,
      };
    }

    const nearestVeh = this.findNearestVehicle(72);
    if (nearestVeh && !nearestVeh.data.driverClientId) {
      const v = nearestVeh.data;
      if (v.isOfficial && v.agency && v.agency !== this.profile.agency) {
        return {
          kind: 'vehicle_steal',
          label: `Curi ${v.label} (Instansi Lain!)`,
          vehicleId: v.id,
        };
      }
      if (v.isOfficial && getRankByXp(this.profile.xp).level < ESELON_IV_MIN_LEVEL) {
        return {
          kind: 'vehicle_steal',
          label: `Curi ${v.label} (Eselon IV)`,
          vehicleId: v.id,
        };
      }
      return { kind: 'vehicle', label: `Kendarai ${v.label}`, vehicleId: v.id };
    }

    const npc = this.findNearestNpc(62);
    if (npc) {
      return { kind: 'npc', label: `Sapa ${npc.def.name}`, npcId: npc.def.id };
    }

    const ag = AGENCY_MAP[this.profile.agency];
    if (Math.hypot(this.localX - ag.spawnX, this.localY - ag.spawnY) < 92) {
      if (this.attendanceMode === 'in') {
        return { kind: 'attendance', label: `Absen Datang Pagi · ${ag.shortName}` };
      }
      if (this.attendanceMode === 'out') {
        return { kind: 'attendance', label: `Absen Pulang Sore · ${ag.shortName}` };
      }
      return { kind: 'mission_board', label: `Misi ${ag.shortName}` };
    }

    return null;
  }

  private renderMinimap(): void {
    const mc = this.minimapCanvas;
    if (!mc) return;
    const ctx = mc.getContext('2d');
    if (!ctx) return;

    const w = mc.width;
    const h = mc.height;
    const sx = w / WORLD_WIDTH;
    const sy = h / WORLD_HEIGHT;

    ctx.fillStyle = '#1b2b20';
    ctx.fillRect(0, 0, w, h);

    // Sandy Beach & Java Sea (Pantai Karangsong)
    ctx.fillStyle = '#c8ab6f';
    ctx.fillRect(BEACH_ZONE.x * sx, 0, BEACH_ZONE.w * sx, h);
    ctx.fillStyle = '#1b7a9e';
    ctx.fillRect(SEA_SHORE_X * sx, 0, (WORLD_WIDTH - SEA_SHORE_X) * sx, h);

    // Railway track line (Stasiun Jatibarang)
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(0, RAILWAY_Y * sy);
    ctx.lineTo(SEA_SHORE_X * sx, RAILWAY_Y * sy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pier
    ctx.fillStyle = '#9a6b39';
    ctx.fillRect(PIER_RECT.x * sx, PIER_RECT.y * sy, Math.max(8, PIER_RECT.w * sx), Math.max(4, PIER_RECT.h * sy));

    // River
    ctx.strokeStyle = '#1d7593';
    ctx.lineWidth = Math.max(5, RIVER_HALF_WIDTH * 2 * sx);
    ctx.beginPath();
    for (let y = 0; y <= WORLD_HEIGHT; y += 80) {
      const rx = RIVER_CENTER_X(y) * sx;
      if (y === 0) ctx.moveTo(rx, y * sy);
      else ctx.lineTo(rx, y * sy);
    }
    ctx.stroke();

    // Roads
    ctx.fillStyle = '#3f4756';
    for (const r of ROADS) {
      ctx.fillRect(r.x * sx, r.y * sy, Math.max(2, r.w * sx), Math.max(2, r.h * sy));
    }

    // Shops, Agencies, & Residential houses/kost
    for (const b of BUILDINGS) {
      if (b.agencyId) {
        ctx.fillStyle = AGENCY_MAP[b.agencyId].color;
        ctx.fillRect(b.x * sx, b.y * sy, Math.max(4, b.w * sx), Math.max(4, b.h * sy));
      } else if (b.kind === 'sport_center') {
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(b.x * sx, b.y * sy, Math.max(8, b.w * sx), Math.max(6, b.h * sy));
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(b.x * sx, b.y * sy, Math.max(8, b.w * sx), Math.max(6, b.h * sy));
      } else if (b.kind === 'minimarket') {
        ctx.fillStyle =
          b.shopId === 'alfamart' ? '#ef4444' : b.shopId === 'indomaret' ? '#2563eb' : '#14b8a6';
        ctx.fillRect(b.x * sx, b.y * sy, Math.max(4, b.w * sx), Math.max(4, b.h * sy));
      } else if (b.shopId) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(b.x * sx, b.y * sy, Math.max(4, b.w * sx), Math.max(4, b.h * sy));
      } else if (b.housingId) {
        ctx.fillStyle = b.housingId === this.profile.housingId ? '#a855f7' : '#64748b';
        ctx.fillRect(b.x * sx, b.y * sy, Math.max(3, b.w * sx), Math.max(3, b.h * sy));
      } else if (b.kind === 'station') {
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(b.x * sx, b.y * sy, Math.max(10, b.w * sx), Math.max(5, b.h * sy));
      } else if (b.kind === 'house') {
        ctx.fillStyle = '#475569';
        ctx.fillRect(b.x * sx, b.y * sy, Math.max(2, b.w * sx), Math.max(2, b.h * sy));
      }
    }

    // Hiding spot pins (purple) & Activity spot pins (cyan fishing / green sport)
    for (const hs of HIDING_SPOTS) {
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(hs.x * sx - 2, hs.y * sy - 2, 4, 4);
    }
    for (const act of ACTIVITY_SPOTS) {
      ctx.fillStyle = act.kind === 'fishing' ? '#06b6d4' : '#22c55e';
      ctx.beginPath();
      ctx.arc(act.x * sx, act.y * sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Traffic light dots on minimap
    for (const tl of TRAFFIC_LIGHTS) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(tl.x * sx - 1, tl.y * sy - 1, 2, 2);
    }

    // Landmark mango dot
    for (const lm of LANDMARK_LABELS) {
      if (lm.name === 'Bunderan Mangga') {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(lm.x * sx, lm.y * sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Event marker
    if (this.worldEvent.x && this.worldEvent.y) {
      ctx.strokeStyle = this.worldEvent.kind === 'kerusuhan' ? '#ef4444' : '#f59e0b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(this.worldEvent.x * sx, this.worldEvent.y * sy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Remote players
    this.remoteRigs.forEach((rp) => {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(rp.rx * sx, rp.ry * sy, 2.8, 0, Math.PI * 2);
      ctx.fill();
    });

    // Mission, Crime, Side Quest & Police dots on minimap
    if (this.activeMission) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(this.activeMission.targetX * sx, this.activeMission.targetY * sy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.activeCrime) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(this.activeCrime.targetX * sx, this.activeCrime.targetY * sy, 4.0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.activeSideQuest) {
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(this.activeSideQuest.targetX * sx, this.activeSideQuest.targetY * sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const pu of this.policeUnits) {
      ctx.fillStyle = Math.sin(this.elapsed * 14) > 0 ? '#ef4444' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(pu.x * sx, pu.y * sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active GPS Waypoint Route Line & Pulsing Target Pin
    if (this.waypoint && this.waypointRoute.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      this.waypointRoute.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x * sx, pt.y * sy);
        else ctx.lineTo(pt.x * sx, pt.y * sy);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(this.waypoint.x * sx, this.waypoint.y * sy, 3.8 + Math.sin(this.elapsed * 6) * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Local player arrow
    ctx.save();
    ctx.translate(this.localX * sx, this.localY * sy);
    ctx.rotate(this.localAngle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(5.5, 0);
    ctx.lineTo(-3.5, -3.5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-3.5, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  const diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}
