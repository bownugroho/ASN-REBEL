import * as THREE from 'three';
import { resolveAppearance, type UniformStyle } from '../shared/types';
import { createCharacterLabelSprite, createLowPolyCharacterRig, type LowPolyCharacterRig } from './characterRig3d';
import { createEscalatorPair } from './escalatorBuilder';

export type MallBoothId = 'fashion' | 'elektronik' | 'foodcourt' | 'minimarket';

export interface MallVendorDef {
  id: MallBoothId;
  name: string;
  vendorName: string;
  subtitle: string;
  accentColor: string;
  promptLabel: string;
  x: number; // local X inside mall interior
  z: number; // local Z inside mall interior
  counterX: number; // center of stall counter for collision
  counterZ: number;
  counterHalfW: number;
  counterHalfD: number;
  faceAngle: number; // radians, world Y rotation direction toward atrium center
  gender: 'male' | 'female';
  hijab: boolean;
  uniformStyle: UniformStyle;
  shirtColor: string;
  pantsColor: string;
  itemIds: string[];
}

export const MALL_INTERIOR_ORIGIN = new THREE.Vector3(0, -64, 0);
export const MALL_HALF_W = 14.5;
export const MALL_HALF_D = 11.0;
export const MALL_EXIT_POS = { x: 0, z: 9.8 };
export const MALL_ESCALATOR_UP_POS = { x: 0, z: -8.6 };
export const MALL_SPAWN_POS = { x: 0, z: 5.5, angle: -Math.PI / 2 }; // faces -Z (into atrium)

export const MALL_VENDORS: MallVendorDef[] = [
  {
    id: 'fashion',
    name: 'Butik Fashion & Batik',
    vendorName: 'Mba Rani',
    subtitle: 'Kemeja, jaket, batik sutra & jas pejabat',
    accentColor: '#ec4899',
    promptLabel: '[F] Lihat Barang · Fashion & Batik',
    x: -10.8,
    z: -3.8,
    counterX: -9.6,
    counterZ: -3.8,
    counterHalfW: 1.8,
    counterHalfD: 3.1,
    faceAngle: 0, // +X facing atrium
    gender: 'female',
    hijab: true,
    uniformStyle: 'batik',
    shirtColor: '#be185d',
    pantsColor: '#1e293b',
    itemIds: ['mall_kasual', 'mall_rebel', 'mall_batik_vip', 'mall_jas', 'mall_parfum'],
  },
  {
    id: 'elektronik',
    name: 'Indramayu Gadget Hub',
    vendorName: 'Mas Dimas',
    subtitle: 'TWS, powerbank, smartwatch & aksesori',
    accentColor: '#38bdf8',
    promptLabel: '[F] Lihat Barang · Gadget & Elektronik',
    x: -10.8,
    z: 3.4,
    counterX: -9.6,
    counterZ: 3.4,
    counterHalfW: 1.8,
    counterHalfD: 3.0,
    faceAngle: 0,
    gender: 'male',
    hijab: false,
    uniformStyle: 'kasual_mall',
    shirtColor: '#0284c7',
    pantsColor: '#0f172a',
    itemIds: ['mall_tws', 'mall_powerbank', 'mall_smartwatch', 'alfa_topup'],
  },
  {
    id: 'foodcourt',
    name: 'Food Court Dermayu',
    vendorName: 'Teh Sari',
    subtitle: 'Nasi lengko, kopi susu & pindang gombyang',
    accentColor: '#f59e0b',
    promptLabel: '[F] Bicara / Beli · Food Court',
    x: 10.8,
    z: -3.8,
    counterX: 9.6,
    counterZ: -3.8,
    counterHalfW: 1.8,
    counterHalfD: 3.1,
    faceAngle: Math.PI, // -X facing atrium
    gender: 'female',
    hijab: true,
    uniformStyle: 'kasual_mall',
    shirtColor: '#d97706',
    pantsColor: '#334155',
    itemIds: ['cafe_lengko', 'cafe_kopi', 'cafe_pindang', 'cafe_paket_rapat'],
  },
  {
    id: 'minimarket',
    name: 'Express Minimarket',
    vendorName: 'Kang Bima',
    subtitle: 'Minuman dingin, roti, vitamin & kebutuhan',
    accentColor: '#10b981',
    promptLabel: '[F] Lihat Barang · Minimarket',
    x: 10.8,
    z: 3.4,
    counterX: 9.6,
    counterZ: 3.4,
    counterHalfW: 1.8,
    counterHalfD: 3.0,
    faceAngle: Math.PI,
    gender: 'male',
    hijab: false,
    uniformStyle: 'putih_hitam',
    shirtColor: '#059669',
    pantsColor: '#1e293b',
    itemIds: ['alfa_kopi', 'alfa_onigiri', 'indo_point', 'indo_air', 'van_mangga', 'surya_vitamin'],
  },
];

export interface MallInteriorSystem {
  group: THREE.Group;
  update: (dt: number, playerLocalX: number, playerLocalZ: number) => void;
  canWalkTo: (x: number, z: number, radius?: number) => boolean;
  findNearestVendor: (x: number, z: number, maxDist?: number) => MallVendorDef | null;
  isNearExit: (x: number, z: number, maxDist?: number) => boolean;
  isNearEscalatorUp: (x: number, z: number, maxDist?: number) => boolean;
  dispose: () => void;
}

function createTiledFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ece8df';
  ctx.fillRect(0, 0, 512, 512);

  const cells = 4;
  const s = 512 / cells;
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#f4f0e7' : '#e5dfd2';
      ctx.fillRect(col * s + 3, r * s + 3, s - 6, s - 6);
      // subtle marble sheen streak
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(col * s + 12, r * s + 18, s * 0.55, 10);
    }
  }
  ctx.strokeStyle = '#c8c0b0';
  ctx.lineWidth = 4;
  for (let i = 0; i <= cells; i++) {
    ctx.beginPath();
    ctx.moveTo(i * s, 0);
    ctx.lineTo(i * s, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * s);
    ctx.lineTo(512, i * s);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 5);
  tex.anisotropy = 4;
  return tex;
}

function createSignTexture(title: string, sub: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 16, 128);
  ctx.fillRect(496, 0, 16, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 120);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 256, 48);

  ctx.fillStyle = accent;
  ctx.font = '600 18px sans-serif';
  ctx.fillText(sub, 256, 88);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

/**
 * Lightweight Indonesian Shopping Mall interior hidden cleanly beneath the map.
 * Uses cached materials, emissive ceiling light strips (no extra PointLights),
 * and simple AABB collision so frame rate stays locked at 60 FPS.
 */
export function createMallInterior(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): MallInteriorSystem {
  const group = new THREE.Group();
  group.position.copy(MALL_INTERIOR_ORIGIN);
  group.visible = false;

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTexs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    ownedTexs.push(t);
    return t;
  };

  // Shared materials
  const floorTex = trackTex(createTiledFloorTexture());
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.28,
      metalness: 0.05,
      envMapIntensity: 0.7,
      side: THREE.DoubleSide,
    })
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#eae6de',
      roughness: 0.86,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e5e1d8',
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const pillarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#faf8f2',
      roughness: 0.45,
      metalness: 0.05,
    })
  );
  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d4a648',
      roughness: 0.3,
      metalness: 0.72,
    })
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.22,
      metalness: 0.82,
    })
  );
  const glassRailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    })
  );
  const lightStripMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fff9e8',
    })
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9a6b3d',
      roughness: 0.72,
      metalness: 0.03,
    })
  );
  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2d7a42',
      roughness: 0.68,
      metalness: 0.02,
    })
  );
  const planterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d6d0c4',
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  // Atrium shell: floor, ceiling, 4 walls
  const roomW = MALL_HALF_W * 2 + 1.2;
  const roomD = MALL_HALF_D * 2 + 1.2;
  const wallH = 8.4;

  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW, roomD)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = false;
  group.add(floor);

  const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW, roomD)), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = wallH;
  group.add(ceiling);

  // Skylight central ceiling feature & warm emissive LED strip rows
  const skyPanel = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(11.5, 14.5)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#e6f3ff', side: THREE.DoubleSide }))
  );
  skyPanel.rotation.x = Math.PI / 2;
  skyPanel.position.y = wallH - 0.05;
  group.add(skyPanel);

  const stripGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.08, roomD - 3.5));
  for (const sx of [-9.0, -5.2, 5.2, 9.0]) {
    const strip = new THREE.Mesh(stripGeo, lightStripMat);
    strip.position.set(sx, wallH - 0.08, 0);
    group.add(strip);
  }

  // Perimeter walls
  const northWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW, wallH, 0.6)), wallMat);
  northWall.position.set(0, wallH / 2, -MALL_HALF_D - 0.3);
  const southWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW, wallH, 0.6)), wallMat);
  southWall.position.set(0, wallH / 2, MALL_HALF_D + 0.3);
  const westWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, wallH, roomD)), wallMat);
  westWall.position.set(-MALL_HALF_W - 0.3, wallH / 2, 0);
  const eastWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, wallH, roomD)), wallMat);
  eastWall.position.set(MALL_HALF_W + 0.3, wallH / 2, 0);
  group.add(northWall, southWall, westWall, eastWall);

  // Decorative "MALL INDRAMAYU" atrium banner on the back (north) wall
  const atriumTex = trackTex(
    createSignTexture('Mall Indramayu Plaza', 'Pusat Belanja, Fashion, Kuliner & Gadget', '#f59e0b')
  );
  const atriumSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(10.5, 2.5)),
    trackMat(new THREE.MeshBasicMaterial({ map: atriumTex, side: THREE.DoubleSide }))
  );
  atriumSign.position.set(0, 5.4, -MALL_HALF_D + 0.08);
  group.add(atriumSign);

  // Upper mezzanine glass balcony railing ring for realistic Indonesian mall atrium feel
  const mezY = 4.35;
  const deckMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e2ddd2', roughness: 0.55, metalness: 0.05 }));
  const mezBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW, 0.28, 2.4)), deckMat);
  mezBack.position.set(0, mezY, -MALL_HALF_D + 1.1);
  const railGlassBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW - 1.2, 1.0, 0.08)), glassRailMat);
  railGlassBack.position.set(0, mezY + 0.64, -MALL_HALF_D + 2.25);
  const railTopBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW - 1.2, 0.09, 0.14)), chromeMat);
  railTopBack.position.set(0, mezY + 1.16, -MALL_HALF_D + 2.25);
  group.add(mezBack, railGlassBack, railTopBack);

  // Tall atrium columns with gold base/collar trim
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.46, wallH, 10));
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.58, 0.48, 10));
  const colCoords: Array<[number, number]> = [
    [-5.6, -7.2],
    [5.6, -7.2],
    [-5.6, 0.2],
    [5.6, 0.2],
    [-5.6, 7.2],
    [5.6, 7.2],
  ];
  for (const [cx, cz] of colCoords) {
    const col = new THREE.Mesh(colGeo, pillarMat);
    col.position.set(cx, wallH / 2, cz);
    const base = new THREE.Mesh(collarGeo, goldTrimMat);
    base.position.set(cx, 0.24, cz);
    const top = new THREE.Mesh(collarGeo, goldTrimMat);
    top.position.set(cx, 4.35, cz);
    group.add(col, base, top);
  }

  // Central atrium carpet runner + island seating bench + potted indoor plants
  const carpet = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.8, 16.5)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide }))
  );
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0.02, 1.0);
  group.add(carpet);

  const buildIndoorPlant = (px: number, pz: number, sc = 1) => {
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46 * sc, 0.36 * sc, 0.72 * sc, 8)), planterMat);
    pot.position.set(px, 0.36 * sc, pz);
    const soil = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.4 * sc, 0.4 * sc, 0.08 * sc, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.95 }))
    );
    soil.position.set(px, 0.72 * sc, pz);
    const crown = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.68 * sc, 0)), leafMat);
    crown.position.set(px, 1.38 * sc, pz);
    crown.scale.set(1, 1.15, 1);
    group.add(pot, soil, crown);
  };

  // Central bench planter island
  const benchBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.48, 1.5)), woodMat);
  benchBase.position.set(0, 0.24, -1.5);
  const benchBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.55, 1.1)), planterMat);
  benchBack.position.set(0, 0.52, -1.5);
  group.add(benchBase, benchBack);
  buildIndoorPlant(0, -1.5, 0.92);
  buildIndoorPlant(-3.8, -8.8, 1.0);
  buildIndoorPlant(3.8, -8.8, 1.0);
  buildIndoorPlant(-3.8, 8.8, 0.95);
  buildIndoorPlant(3.8, 8.8, 0.95);

  // Side wooden benches
  const sideBenchGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.44, 2.4));
  const b1 = new THREE.Mesh(sideBenchGeo, woodMat);
  b1.position.set(-4.3, 0.22, -3.5);
  const b2 = new THREE.Mesh(sideBenchGeo, woodMat);
  b2.position.set(4.3, 0.22, 3.2);
  group.add(b1, b2);

  // Grand Exit Door (South wall)
  const exitFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: '#059669', roughness: 0.4, metalness: 0.2 }));
  const exitDoorFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 3.6, 0.35)), exitFrameMat);
  exitDoorFrame.position.set(MALL_EXIT_POS.x, 1.8, MALL_HALF_D - 0.1);
  const exitGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.6, 3.1, 0.15)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#bbf7d0', transparent: true, opacity: 0.55 }))
  );
  exitGlass.position.set(MALL_EXIT_POS.x, 1.55, MALL_HALF_D - 0.08);
  const exitSignTex = trackTex(createSignTexture('KELUAR KE KOTA', 'Tekan [E] untuk kembali ke luar', '#10b981'));
  const exitSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.6, 1.15)),
    trackMat(new THREE.MeshBasicMaterial({ map: exitSignTex }))
  );
  exitSign.rotation.y = Math.PI;
  exitSign.position.set(MALL_EXIT_POS.x, 4.3, MALL_HALF_D - 0.12);
  const exitMat = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.6, 1.4)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.32, depthWrite: false }))
  );
  exitMat.rotation.x = -Math.PI / 2;
  exitMat.position.set(MALL_EXIT_POS.x, 0.04, MALL_EXIT_POS.z - 0.2);
  group.add(exitDoorFrame, exitGlass, exitSign, exitMat);

  // Side-by-side Escalator Pair up to 2nd Floor (Left = GREEN UP ▲, Right = RED DOWN ▼)
  const escalatorPair = createEscalatorPair({
    x: MALL_ESCALATOR_UP_POS.x,
    z: MALL_ESCALATOR_UP_POS.z + 1.4,
    mode: 'from_bottom',
    slopeLength: 5.2,
    slopeAngleRad: 0.5,
  });
  group.add(escalatorPair.group);

  const escMat = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.8, 1.35)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.24, depthWrite: false }))
  );
  escMat.rotation.x = -Math.PI / 2;
  escMat.position.set(MALL_ESCALATOR_UP_POS.x, 0.04, MALL_ESCALATOR_UP_POS.z + 2.45);
  const escSignTex = trackTex(createSignTexture('ESKALATOR LANTAI 2', 'Kiri ▲ NAIK  |  Kanan ▼ TURUN  ·  Tekan [E]', '#22c55e'));
  const escSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(6.6, 1.15)),
    trackMat(new THREE.MeshBasicMaterial({ map: escSignTex }))
  );
  escSign.position.set(MALL_ESCALATOR_UP_POS.x, 3.65, MALL_ESCALATOR_UP_POS.z - 2.3);
  group.add(escMat, escSign);

  // Build 4 Tenant Booths + Live Animated Vendor NPCs
  const vendorRigs: Array<{ def: MallVendorDef; rig: LowPolyCharacterRig; phase: number; lastWaveAt: number }> = [];
  const shelfGeo = trackGeo(new THREE.BoxGeometry(0.6, 2.2, 5.2));
  const counterGeo = trackGeo(new THREE.BoxGeometry(1.0, 1.05, 5.4));
  const counterTopGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.12, 5.56));
  const canopyGeo = trackGeo(new THREE.BoxGeometry(4.2, 0.32, 6.2));
  const displayBoxGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.56));

  MALL_VENDORS.forEach((v, idx) => {
    const isLeft = v.x < 0;
    const dir = isLeft ? 1 : -1;
    const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: v.accentColor, roughness: 0.42, metalness: 0.12 }));
    const boothBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, metalness: 0.05 }));

    // Booth canopy & backlit fascia sign
    const canopy = new THREE.Mesh(canopyGeo, accentMat);
    canopy.position.set(v.x + dir * 0.9, 3.65, v.z);
    group.add(canopy);

    const signTex = trackTex(createSignTexture(v.name, v.subtitle, v.accentColor));
    const signMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(5.6, 1.25)),
      trackMat(new THREE.MeshBasicMaterial({ map: signTex }))
    );
    signMesh.position.set(v.x + dir * 3.05, 4.18, v.z);
    signMesh.rotation.y = isLeft ? Math.PI / 2 : -Math.PI / 2;
    group.add(signMesh);

    // Back display shelf & colorful merchandise blocks
    const shelf = new THREE.Mesh(shelfGeo, boothBodyMat);
    shelf.position.set(v.x - dir * 2.1, 1.1, v.z);
    group.add(shelf);
    for (let s = -2; s <= 2; s++) {
      const box = new THREE.Mesh(displayBoxGeo, s % 2 === 0 ? accentMat : goldTrimMat);
      box.position.set(v.x - dir * 1.65, 1.1 + (s % 2 === 0 ? 0.55 : 0.15), v.z + s * 0.9);
      group.add(box);
    }

    // Front counter desk
    const counter = new THREE.Mesh(counterGeo, boothBodyMat);
    counter.position.set(v.x + dir * 1.35, 0.525, v.z);
    const counterTop = new THREE.Mesh(counterTopGeo, accentMat);
    counterTop.position.set(v.x + dir * 1.35, 1.08, v.z);
    group.add(counter, counterTop);

    // Subtle glowing floor interaction ring in front of the counter
    const ring = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.95, 1.25, 24)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: v.accentColor,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(v.x + dir * 3.1, 0.04, v.z);
    group.add(ring);

    // Live animated Vendor NPC standing behind the counter
    const appearance = resolveAppearance({
      gender: v.gender,
      agency: 'pemda',
      uniformStyle: v.uniformStyle,
      hijab: v.hijab,
      shirtColor: v.shirtColor,
      pantsColor: v.pantsColor,
    });
    const rig = createLowPolyCharacterRig(appearance, {
      label: v.vendorName,
      isSoftwareGl,
      includeShadowDisc: true,
      isOfficialAsn: false,
    });
    rig.group.position.set(v.x + dir * 0.25, 0, v.z);
    rig.group.rotation.y = -v.faceAngle;
    group.add(rig.group);

    // Vendor floating name hint above booth
    const sprite = createCharacterLabelSprite(v.name, v.accentColor);
    sprite.position.set(v.x + dir * 0.8, 3.0, v.z);
    sprite.scale.set(2.1, 0.44, 1);
    group.add(sprite);

    vendorRigs.push({ def: v, rig, phase: idx * 1.6, lastWaveAt: -10 });
  });

  scene.add(group);

  // Interior collision helper (keeps player cleanly inside walls & out of booths/bench)
  const canWalkTo = (x: number, z: number, radius = 0.6): boolean => {
    if (x < -MALL_HALF_W + radius || x > MALL_HALF_W - radius) return false;
    if (z < -MALL_HALF_D + radius || z > MALL_HALF_D - radius) return false;
    // Central bench/planter island
    if (Math.abs(x) < 1.65 + radius && Math.abs(z - -1.5) < 0.95 + radius) return false;
    // Tenant booths
    for (const v of MALL_VENDORS) {
      if (
        Math.abs(x - v.counterX) < v.counterHalfW + radius &&
        Math.abs(z - v.counterZ) < v.counterHalfD + radius
      ) {
        return false;
      }
    }
    return true;
  };

  const findNearestVendor = (x: number, z: number, maxDist = 4.4): MallVendorDef | null => {
    let best: MallVendorDef | null = null;
    let bestD = maxDist;
    for (const v of MALL_VENDORS) {
      const dir = v.x < 0 ? 1 : -1;
      const d = Math.hypot(x - (v.x + dir * 2.8), z - v.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  };

  const isNearExit = (x: number, z: number, maxDist = 3.2): boolean => {
    return Math.hypot(x - MALL_EXIT_POS.x, z - MALL_EXIT_POS.z) < maxDist;
  };

  const isNearEscalatorUp = (x: number, z: number, maxDist = 3.8): boolean => {
    return Math.hypot(x - MALL_ESCALATOR_UP_POS.x, z - (MALL_ESCALATOR_UP_POS.z + 2.3)) < maxDist;
  };

  let acc = 0;

  return {
    group,
    update: (dt: number, playerLocalX: number, playerLocalZ: number) => {
      acc += dt;
      escalatorPair.update(dt);
      for (const vr of vendorRigs) {
        vr.rig.animator?.updateLocomotion(dt, 0, 0, false);
        // Subtle friendly look-at when player walks close to booth
        const d = Math.hypot(playerLocalX - vr.def.x, playerLocalZ - vr.def.z);
        const targetYaw =
          d < 6.8
            ? -Math.atan2(playerLocalZ - vr.def.z, playerLocalX - vr.def.x)
            : -vr.def.faceAngle;
        const diff = ((targetYaw - vr.rig.group.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        vr.rig.group.rotation.y += diff * Math.min(1, dt * 5);

        // Occasional cheerful wave gesture when player is nearby (with cooldown)
        if (d < 5.6 && acc - vr.lastWaveAt > 4.2 && Math.sin(acc * 0.9 + vr.phase) > 0.85) {
          vr.lastWaveAt = acc;
          vr.rig.animator?.playOneShot('interact', 0.14);
        }
      }
    },
    canWalkTo,
    findNearestVendor,
    isNearExit,
    isNearEscalatorUp,
    dispose: () => {
      escalatorPair.dispose();
      for (const vr of vendorRigs) {
        vr.rig.animator?.dispose();
      }
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTexs) t.dispose();
      scene.remove(group);
    },
  };
}
