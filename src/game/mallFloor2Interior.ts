import * as THREE from 'three';
import { resolveAppearance } from '../shared/types';
import { createLowPolyCharacterRig, type LowPolyCharacterRig } from './characterRig3d';
import { createEscalatorPair } from './escalatorBuilder';

export type MallF2ZoneId = 'cinema_xxi' | 'gramedia' | 'matahari' | 'foodcourt_f2';

export interface MallF2ZoneDef {
  id: MallF2ZoneId;
  name: string;
  subtitle: string;
  accentColor: string;
  promptLabel: string;
  interactX: number;
  interactZ: number;
  interactRadius: number;
  labelX: number;
  labelY: number;
  labelZ: number;
}

export interface ProjectedLabelAnchor {
  id: string;
  text: string;
  accent: string;
  x: number; // world X
  y: number; // world Y
  z: number; // world Z
}

export const MALL_F2_ORIGIN = new THREE.Vector3(440, -64, 0);
export const MALL_F2_HALF_W = 16.5;
export const MALL_F2_HALF_D = 12.5;
export const MALL_F2_WALL_H = 7.4;

export const MALL_F2_SPAWN_POS = { x: 0, z: 6.4, angle: -Math.PI / 2 }; // faces -Z toward Cinema XXI
export const MALL_F2_ESCALATOR_POS = { x: 0, z: 10.2 };

export const MALL_F2_ZONES: MallF2ZoneDef[] = [
  {
    id: 'cinema_xxi',
    name: 'Cinema XXI',
    subtitle: 'Bioskop, Concessions Popcorn & Box Office',
    accentColor: '#eab308',
    promptLabel: 'Cinema XXI · Tiket, Popcorn & Nonton',
    interactX: -0.5,
    interactZ: -7.2,
    interactRadius: 4.8,
    labelX: -0.5,
    labelY: 3.15,
    labelZ: -9.8,
  },
  {
    id: 'gramedia',
    name: 'Gramedia',
    subtitle: 'Toko Buku, Novel, Komik & Literatur ASN',
    accentColor: '#38bdf8',
    promptLabel: 'Gramedia · Beli & Baca Buku (+XP)',
    interactX: -11.0,
    interactZ: -1.4,
    interactRadius: 4.4,
    labelX: -13.6,
    labelY: 3.25,
    labelZ: -1.4,
  },
  {
    id: 'matahari',
    name: 'Matahari',
    subtitle: 'Department Store · Fashion, Women & Shoes',
    accentColor: '#ef4444',
    promptLabel: 'Matahari · Fashion, Batik & Sepatu',
    interactX: 11.0,
    interactZ: -1.8,
    interactRadius: 4.6,
    labelX: 13.6,
    labelY: 3.25,
    labelZ: -1.8,
  },
  {
    id: 'foodcourt_f2',
    name: 'Foodcourt Dermayu',
    subtitle: 'Bakso, Mie Ayam, Kopi Susu & Nasi Goreng',
    accentColor: '#f59e0b',
    promptLabel: 'Foodcourt · Beli Makan & Minum',
    interactX: -9.6,
    interactZ: 7.4,
    interactRadius: 4.4,
    labelX: -11.8,
    labelY: 3.05,
    labelZ: 7.8,
  },
];

export interface MallFloor2InteriorSystem {
  group: THREE.Group;
  update: (dt: number, playerLocalX: number, playerLocalZ: number) => void;
  canWalkTo: (x: number, z: number, radius?: number) => boolean;
  findNearestZone: (x: number, z: number) => MallF2ZoneDef | null;
  isNearEscalator: (x: number, z: number, maxDist?: number) => boolean;
  getLabelAnchors: () => ProjectedLabelAnchor[];
  dispose: () => void;
}

function makeGlossyFloorTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5e2db';
  ctx.fillRect(0, 0, 512, 512);
  const s = 128;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#edeae3' : '#e0ddd5';
      ctx.fillRect(col * s + 2, r * s + 2, s - 4, s - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(col * s + 10, r * s + 14, s * 0.6, 8);
    }
  }
  ctx.strokeStyle = '#c5bfb4';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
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
  tex.repeat.set(8, 6);
  tex.anisotropy = 4;
  return tex;
}

function makeCinemaHeaderTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  // Dark slate-charcoal ACP facade matching IMG_2801
  ctx.fillStyle = '#242931';
  ctx.fillRect(0, 0, c.width, c.height);
  // Subtle ACP panel seams
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  for (let x = 128; x < c.width; x += 170) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, c.height);
    ctx.stroke();
  }
  // Golden Cinema XXI typography with soft warm shadow
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(250,204,21,0.55)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#facc15';
  ctx.font = 'italic bold 92px Georgia, serif';
  ctx.fillText('Cinema', 376, 100);
  ctx.font = 'bold 98px Georgia, serif';
  ctx.fillText('XXI', 694, 100);
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeConcessionsMenuTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  // Warm cream wall backdrop
  ctx.fillStyle = '#d6b488';
  ctx.fillRect(0, 0, c.width, c.height);

  // Glowing blue & yellow menu board screens matching IMG_2801
  const boards: Array<[number, number, string, string]> = [
    [24, 160, '#1d4ed8', 'JUICE & SMOOTHIES'],
    [200, 152, '#facc15', 'COMBO SERBU'],
    [368, 160, '#1e40af', 'POPCORN · HOT DOG'],
    [544, 198, '#0284c7', 'FRITTER · HOT DRINK'],
  ];
  for (const [bx, bw, col, label] of boards) {
    ctx.fillStyle = col;
    ctx.fillRect(bx, 32, bw, 86);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(bx, 32, bw, 86);
    ctx.fillStyle = col === '#facc15' ? '#7f1d1d' : '#f8fafc';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, bx + bw / 2, 62);
    ctx.fillStyle = col === '#facc15' ? '#92400e' : '#bae6fd';
    ctx.fillRect(bx + 16, 78, bw - 32, 6);
    ctx.fillRect(bx + 16, 92, bw - 48, 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeSimpleSignTex(
  title: string,
  bg: string,
  fg: string,
  font = 'bold 92px sans-serif',
  sub?: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font;
  ctx.fillText(title, c.width / 2, sub ? 76 : 96);
  if (sub) {
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(sub, c.width / 2, 146);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeMatahariStandeeTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, c.width - 6, c.height - 6);

  // Header branding matching IMG_2803
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('matahari', 96, 60);
  ctx.fillStyle = '#7f1d1d';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('KINI', 96, 108);
  ctx.fillText('HADIR', 96, 144);
  ctx.font = '600 17px sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('di Indramayu', 96, 174);

  // Iconic bold red G-arc graphic motif
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(96, 300, 56, Math.PI * 0.6, Math.PI * 1.9);
  ctx.stroke();
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(96, 290, 56, 24);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(24, 412, 144, 68);
  ctx.fillStyle = '#fef2f2';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('PROMO SPESIAL', 96, 452);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeMoviePosterTex(title: string, colorA: string, colorB: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 240;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, colorA);
  g.addColorStop(1, colorB);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.arc(80, 96, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 80, 186);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('NOW SHOWING', 80, 212);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Enterable 2nd Floor of Mall Indramayu at MALL_F2_ORIGIN:
 * Cinema XXI (North), Gramedia (West), Matahari (East), Foodcourt (South-West),
 * and Escalator down to Ground Floor (South Center).
 * Follows balanced indoor lighting rules: emissive strips/fixtures, zero extra PointLights.
 */
export function createMallFloor2Interior(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): MallFloor2InteriorSystem {
  const group = new THREE.Group();
  group.position.copy(MALL_F2_ORIGIN);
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

  // Shared materials (crisp PBR-style values, zero whiteout bloom)
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(makeGlossyFloorTex()),
      roughness: 0.24,
      metalness: 0.06,
      envMapIntensity: 0.55,
      side: THREE.DoubleSide,
    })
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#e5e2dc', roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide })
  );
  const ceilMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#ebe9e4', roughness: 0.92, metalness: 0.01, side: THREE.DoubleSide })
  );
  const darkSlateMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#242931', roughness: 0.45, metalness: 0.22 })
  );
  const lightGrayMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#c4c2bd', roughness: 0.65, metalness: 0.05 })
  );
  const whiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#f4f4f1', roughness: 0.55, metalness: 0.04 })
  );
  const oakWoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#b78d5f', roughness: 0.72, metalness: 0.03 })
  );
  const warmCounterLitMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#fef08a' })
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.22, metalness: 0.85 })
  );
  const redMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42, metalness: 0.14 })
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const ledStripMat = trackMat(new THREE.MeshBasicMaterial({ color: '#fffbf0' }));

  const roomW = MALL_F2_HALF_W * 2 + 1.2;
  const roomD = MALL_F2_HALF_D * 2 + 1.2;

  // Floor & Ceiling shell
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW, roomD)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW, roomD)), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = MALL_F2_WALL_H;
  group.add(ceiling);

  // Subtle recessed LED strip rows in ceiling
  const ceilStripGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.06, 16.0));
  for (const sx of [-9.5, -3.5, 3.5, 9.5]) {
    const strip = new THREE.Mesh(ceilStripGeo, ledStripMat);
    strip.position.set(sx, MALL_F2_WALL_H - 0.06, 0.4);
    group.add(strip);
  }

  // Outer perimeter walls
  const northWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW, MALL_F2_WALL_H, 0.6)), wallMat);
  northWall.position.set(0, MALL_F2_WALL_H / 2, -MALL_F2_HALF_D - 0.3);
  const southWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW, MALL_F2_WALL_H, 0.6)), wallMat);
  southWall.position.set(0, MALL_F2_WALL_H / 2, MALL_F2_HALF_D + 0.3);
  const westWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, MALL_F2_WALL_H, roomD)), wallMat);
  westWall.position.set(-MALL_F2_HALF_W - 0.3, MALL_F2_WALL_H / 2, 0);
  const eastWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, MALL_F2_WALL_H, roomD)), wallMat);
  eastWall.position.set(MALL_F2_HALF_W + 0.3, MALL_F2_WALL_H / 2, 0);
  group.add(northWall, southWall, westWall, eastWall);

  // Subtle floor directory runner stripe down central corridor
  const runner = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.2, 16.8)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#d4c9b8', roughness: 0.72, side: THREE.DoubleSide }))
  );
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.015, 0.8);
  group.add(runner);

  // =========================================================================
  // 1. CINEMA XXI (North Wall, matching IMG_2801_2ad78d5e.webp)
  // =========================================================================
  const cinW = 14.4;
  const cinHeaderTex = trackTex(makeCinemaHeaderTex());
  const cinHeader = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(cinW, 2.2, 0.36)),
    trackMat(new THREE.MeshBasicMaterial({ map: cinHeaderTex }))
  );
  cinHeader.position.set(-0.5, 5.4, -MALL_F2_HALF_D + 3.2);
  group.add(cinHeader);

  // Warm recessed ceiling inside cinema lobby
  const cinSoffit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(cinW, 0.25, 3.4)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#8f6236', roughness: 0.78 }))
  );
  cinSoffit.position.set(-0.5, 4.32, -MALL_F2_HALF_D + 1.65);
  group.add(cinSoffit);

  // Glass storefront flanking the wide open double entrance
  const cinGlassGeo = trackGeo(new THREE.BoxGeometry(4.2, 4.15, 0.08));
  const cinGlassL = new THREE.Mesh(cinGlassGeo, glassMat);
  cinGlassL.position.set(-5.4, 2.08, -MALL_F2_HALF_D + 3.2);
  const cinGlassR = new THREE.Mesh(cinGlassGeo, glassMat);
  cinGlassR.position.set(4.4, 2.08, -MALL_F2_HALF_D + 3.2);
  group.add(cinGlassL, cinGlassR);
  // Chrome door handles framing entry
  for (const hx of [-2.4, -1.9, 0.9, 1.4]) {
    const hdl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 8)), chromeMat);
    hdl.position.set(hx, 1.55, -MALL_F2_HALF_D + 3.28);
    group.add(hdl);
  }
  // Structural lobby pillar on right side of Cinema XXI entrance
  const cinPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 4.3, 0.75)), lightGrayMat);
  cinPillar.position.set(2.8, 2.15, -MALL_F2_HALF_D + 2.8);
  group.add(cinPillar);

  // CONCESSIONS sign + glowing blue menu boards behind counter
  const concSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.4, 0.65)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(makeSimpleSignTex('CONCESSIONS', '#5c3c24', '#facc15', 'bold 64px sans-serif')) }))
  );
  concSign.position.set(-2.3, 3.62, -MALL_F2_HALF_D + 0.35);
  group.add(concSign);

  const menuBoard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(7.2, 1.35)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(makeConcessionsMenuTex()) }))
  );
  menuBoard.position.set(-2.3, 2.55, -MALL_F2_HALF_D + 0.14);
  group.add(menuBoard);

  // Warm underlit white/gold Concessions counter + popcorn machines
  const concCounter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.4, 0.96, 0.86)), whiteMat);
  concCounter.position.set(-2.3, 0.48, -MALL_F2_HALF_D + 1.55);
  const concGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.24, 0.08)), warmCounterLitMat);
  concGlow.position.set(-2.3, 0.24, -MALL_F2_HALF_D + 2.0);
  group.add(concCounter, concGlow);

  // Red & silver popcorn machines on counter
  for (const px of [-3.4, -1.7]) {
    const pmBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.62, 0.48)), redMat);
    pmBase.position.set(px, 1.27, -MALL_F2_HALF_D + 1.5);
    const pmGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.38, 0.44)), warmCounterLitMat);
    pmGlass.position.set(px, 1.32, -MALL_F2_HALF_D + 1.52);
    group.add(pmBase, pmGlass);
  }

  // Right-side Box Office counter + framed movie posters
  const boxSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.6, 0.62)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(makeSimpleSignTex('BOX OFFICE', '#3d2817', '#facc15', 'bold 68px sans-serif')) }))
  );
  boxSign.position.set(5.1, 3.65, -MALL_F2_HALF_D + 0.45);
  group.add(boxSign);

  const boxCounter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.96, 0.82)), whiteMat);
  boxCounter.position.set(5.1, 0.48, -MALL_F2_HALF_D + 1.55);
  const boxGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.22, 0.08)), warmCounterLitMat);
  boxGlow.position.set(5.1, 0.22, -MALL_F2_HALF_D + 1.98);
  group.add(boxCounter, boxGlow);

  const posterDefs: Array<[number, string, string, string]> = [
    [3.8, 'MANGGA', '#0f172a', '#d97706'],
    [5.1, 'DERMAYU', '#312e81', '#0ea5e9'],
    [6.4, 'REBEL ASN', '#7f1d1d', '#f59e0b'],
  ];
  for (const [px, title, ca, cb] of posterDefs) {
    const p = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.95, 1.42)),
      trackMat(new THREE.MeshBasicMaterial({ map: trackTex(makeMoviePosterTex(title, ca, cb)) }))
    );
    p.position.set(px, 2.25, -MALL_F2_HALF_D + 0.14);
    group.add(p);
  }

  // Interaction floor ring for Cinema XXI
  const cinRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.25, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#eab308', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }))
  );
  cinRing.rotation.x = -Math.PI / 2;
  cinRing.position.set(-0.5, 0.03, -7.2);
  group.add(cinRing);

  // =========================================================================
  // 2. GRAMEDIA BOOKSTORE (West Wall, matching IMG_2802_83c1f3a8.jpeg)
  // =========================================================================
  const gramWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 2.9, 9.6)), lightGrayMat);
  gramWall.position.set(-MALL_F2_HALF_W + 3.4, 5.5, -1.4);
  group.add(gramWall);

  const gramSignTex = trackTex(makeSimpleSignTex('Gramedia', '#1e293b', '#ffffff', 'bold 116px sans-serif'));
  const gramSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(7.2, 1.75)),
    trackMat(new THREE.MeshBasicMaterial({ map: gramSignTex }))
  );
  gramSign.rotation.y = Math.PI / 2;
  gramSign.position.set(-MALL_F2_HALF_W + 3.68, 4.95, -1.4);
  group.add(gramSign);

  // White ceiling recessed lights inside Gramedia bay
  const dotGeo = trackGeo(new THREE.CircleGeometry(0.14, 10));
  for (let gx = -15.2; gx <= -12.6; gx += 1.3) {
    for (let gz = -4.6; gz <= 2.2; gz += 1.7) {
      const dot = new THREE.Mesh(dotGeo, ledStripMat);
      dot.rotation.x = Math.PI / 2;
      dot.position.set(gx, 4.02, gz);
      group.add(dot);
    }
  }

  // White wall bookshelves filled with colorful book blocks (batched/reused geos)
  const bookColors = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#0ea5e9', '#ec4899'];
  const bookMats = bookColors.map((col) =>
    trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.65, metalness: 0.02 }))
  );
  const shelfGeo = trackGeo(new THREE.BoxGeometry(0.55, 2.75, 2.6));
  const bookBlockGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.56));
  for (const sz of [-4.4, -1.4, 1.6]) {
    const sh = new THREE.Mesh(shelfGeo, whiteMat);
    sh.position.set(-MALL_F2_HALF_W + 0.55, 1.38, sz);
    group.add(sh);
    for (let row = 0; row < 4; row++) {
      for (let bi = -1; bi <= 1; bi++) {
        const bk = new THREE.Mesh(bookBlockGeo, bookMats[(row * 3 + bi + 10) % bookMats.length]);
        bk.position.set(-MALL_F2_HALF_W + 0.85, 0.65 + row * 0.55, sz + bi * 0.72);
        group.add(bk);
      }
    }
  }

  // Waist-high white book display tables
  const tblGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.72, 2.1));
  for (const [tx, tz] of [[-13.8, -3.4], [-13.8, 0.6]]) {
    const tbl = new THREE.Mesh(tblGeo, whiteMat);
    tbl.position.set(tx, 0.36, tz);
    group.add(tbl);
    for (let bi = -1; bi <= 1; bi++) {
      const stk = new THREE.Mesh(bookBlockGeo, bookMats[(bi + 4 + Math.abs(Math.round(tz))) % bookMats.length]);
      stk.position.set(tx, 0.88, tz + bi * 0.62);
      stk.rotation.y = bi * 0.14;
      group.add(stk);
    }
  }

  const gramRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.25, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }))
  );
  gramRing.rotation.x = -Math.PI / 2;
  gramRing.position.set(-11.0, 0.03, -1.4);
  group.add(gramRing);

  // =========================================================================
  // 3. MATAHARI DEPARTMENT STORE (East Wall, matching IMG_2803_bc94f37b.jpeg)
  // =========================================================================
  // Suspended white lowercase "matahari" signage hanging from ceiling rods
  const matSignTex = trackTex(makeSimpleSignTex('matahari', '#f8fafc', '#1f2937', 'bold 124px sans-serif'));
  const matSign = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.2, 1.6, 6.8)),
    trackMat(new THREE.MeshBasicMaterial({ map: matSignTex }))
  );
  matSign.position.set(MALL_F2_HALF_W - 3.6, 5.05, -1.8);
  group.add(matSign);
  for (const rz of [-4.2, -1.8, 0.6]) {
    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 2.0, 6)), chromeMat);
    rod.position.set(MALL_F2_HALF_W - 3.6, 6.45, rz);
    group.add(rod);
  }

  // Hanging "WOMEN" and "SHOES" aisle signs
  for (const [label, hz] of [['WOMEN', -4.2], ['SHOES', 0.8]] as Array<[string, number]>) {
    const subSign = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.12, 0.56, 2.1)),
      trackMat(new THREE.MeshBasicMaterial({ map: trackTex(makeSimpleSignTex(label, '#1e293b', '#ffffff', 'bold 92px sans-serif')) }))
    );
    subSign.position.set(MALL_F2_HALF_W - 2.3, 3.85, hz);
    group.add(subSign);
  }

  // Wooden shoe display shelves & clothing racks
  const shoeShelfGeo = trackGeo(new THREE.BoxGeometry(0.65, 2.65, 2.4));
  for (const sz of [-4.6, -1.8, 1.0]) {
    const sh = new THREE.Mesh(shoeShelfGeo, oakWoodMat);
    sh.position.set(MALL_F2_HALF_W - 0.6, 1.33, sz);
    group.add(sh);
    for (let row = 0; row < 3; row++) {
      const box = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.16, 1.9)),
        row % 2 === 0 ? whiteMat : darkSlateMat
      );
      box.position.set(MALL_F2_HALF_W - 0.88, 0.72 + row * 0.66, sz);
      group.add(box);
    }
  }

  // Chrome clothing rack with hanging colorful garments
  const rackRail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 6)), chromeMat);
  rackRail.rotation.x = Math.PI / 2;
  rackRail.position.set(13.8, 1.48, -4.0);
  const rackPostA = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.48, 6)), chromeMat);
  rackPostA.position.set(13.8, 0.74, -5.2);
  const rackPostB = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.48, 6)), chromeMat);
  rackPostB.position.set(13.8, 0.74, -2.8);
  group.add(rackRail, rackPostA, rackPostB);
  const garmentGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.72, 0.16));
  const gColors = ['#f8fafc', '#1e293b', '#be123c', '#d97706', '#0f766e', '#e2e8f0'];
  for (let i = 0; i < 8; i++) {
    const gm = new THREE.Mesh(
      garmentGeo,
      trackMat(new THREE.MeshStandardMaterial({ color: gColors[i % gColors.length], roughness: 0.75 }))
    );
    gm.position.set(13.8, 1.08, -4.95 + i * 0.28);
    group.add(gm);
  }

  // Sleek vertical white-and-red promotional standee banners ("KINI HADIR di Indramayu")
  const standeeTex = trackTex(makeMatahariStandeeTex());
  const standeeMat = trackMat(new THREE.MeshBasicMaterial({ map: standeeTex, side: THREE.DoubleSide }));
  const standeeGeo = trackGeo(new THREE.BoxGeometry(0.62, 1.78, 0.14));
  for (const [sx, sz, rotY] of [
    [12.3, -5.4, Math.PI / 2],
    [12.3, 1.6, Math.PI / 2],
    [13.8, -0.4, Math.PI / 2],
  ] as Array<[number, number, number]>) {
    const st = new THREE.Mesh(standeeGeo, standeeMat);
    st.position.set(sx, 0.89, sz);
    st.rotation.y = rotY;
    group.add(st);
  }

  // Two minimalist white mannequins on a low display podium
  const podium = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.2, 2.2)), whiteMat);
  podium.position.set(14.0, 0.1, 2.2);
  group.add(podium);
  for (const mz of [1.65, 2.75]) {
    const mBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 1.15, 8)), whiteMat);
    mBody.position.set(14.0, 0.92, mz);
    const mHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.13, 8, 8)), whiteMat);
    mHead.position.set(14.0, 1.66, mz);
    group.add(mBody, mHead);
  }

  const matRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.25, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }))
  );
  matRing.rotation.x = -Math.PI / 2;
  matRing.position.set(11.0, 0.03, -1.8);
  group.add(matRing);

  // =========================================================================
  // 4. FOODCOURT (South-West Dining Zone)
  // =========================================================================
  const fcSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(6.8, 1.15)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(makeSimpleSignTex('FOOD COURT', '#9a3412', '#fef08a', 'bold 84px sans-serif', 'BAKSO · MIE · KOPI · NASI GORENG')) }))
  );
  fcSign.rotation.y = Math.PI / 2;
  fcSign.position.set(-MALL_F2_HALF_W + 0.18, 4.15, 7.6);
  group.add(fcSign);

  // 3 colorful food stall counters
  const stallColors = ['#ea580c', '#0d9488', '#ca8a04'];
  for (let i = 0; i < 3; i++) {
    const sz = 5.2 + i * 2.4;
    const stallMat = trackMat(new THREE.MeshStandardMaterial({ color: stallColors[i], roughness: 0.48 }));
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.05, 2.0)), stallMat);
    body.position.set(-MALL_F2_HALF_W + 1.85, 0.525, sz);
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.26, 0.1, 2.1)), whiteMat);
    top.position.set(-MALL_F2_HALF_W + 1.85, 1.08, sz);
    const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.32, 2.2)), stallMat);
    awning.position.set(-MALL_F2_HALF_W + 1.65, 2.75, sz);
    group.add(body, top, awning);
  }

  // Dining tables & chairs + warm pendant lights
  const dTableTopGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.08, 1.15));
  const dTableLegGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.72, 6));
  const dChairGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.44, 0.42));
  const pendantGeo = trackGeo(new THREE.ConeGeometry(0.24, 0.24, 8));
  const tableCoords: Array<[number, number]> = [
    [-9.5, 5.4],
    [-6.2, 5.4],
    [-9.5, 9.2],
    [-6.2, 9.2],
  ];
  for (const [tx, tz] of tableCoords) {
    const top = new THREE.Mesh(dTableTopGeo, oakWoodMat);
    top.position.set(tx, 0.74, tz);
    const leg = new THREE.Mesh(dTableLegGeo, darkSlateMat);
    leg.position.set(tx, 0.36, tz);
    const ch1 = new THREE.Mesh(dChairGeo, redMat);
    ch1.position.set(tx - 0.85, 0.22, tz);
    const ch2 = new THREE.Mesh(dChairGeo, redMat);
    ch2.position.set(tx + 0.85, 0.22, tz);
    const pendant = new THREE.Mesh(pendantGeo, warmCounterLitMat);
    pendant.position.set(tx, 3.65, tz);
    group.add(top, leg, ch1, ch2, pendant);
  }

  const fcRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.25, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }))
  );
  fcRing.rotation.x = -Math.PI / 2;
  fcRing.position.set(-9.6, 0.03, 7.4);
  group.add(fcRing);

  // =========================================================================
  // 5. SIDE-BY-SIDE ESCALATOR PAIR (South Center: Left UP ▲ / Right DOWN ▼)
  // =========================================================================
  const escalatorPair = createEscalatorPair({
    x: MALL_F2_ESCALATOR_POS.x,
    z: MALL_F2_ESCALATOR_POS.z - 1.8,
    mode: 'from_top',
    slopeLength: 4.8,
    slopeAngleRad: 0.5,
  });
  group.add(escalatorPair.group);

  const escMat = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.8, 1.25)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.24, depthWrite: false }))
  );
  escMat.rotation.x = -Math.PI / 2;
  escMat.position.set(MALL_F2_ESCALATOR_POS.x, 0.035, MALL_F2_ESCALATOR_POS.z - 2.65);
  const escSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(5.6, 1.0)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(makeSimpleSignTex('ESKALATOR LANTAI 1', '#065f46', '#ffffff', 'bold 58px sans-serif', '▲ NAIK  |  ▼ TURUN  ·  TEKAN [E]')) }))
  );
  escSign.rotation.y = Math.PI;
  escSign.position.set(MALL_F2_ESCALATOR_POS.x, 3.3, MALL_F2_HALF_D - 0.16);
  group.add(escMat, escSign);

  // =========================================================================
  // Live Animated NPCs (Staff + Foodcourt Diners)
  // =========================================================================
  const npcs: Array<{ rig: LowPolyCharacterRig; x: number; z: number; yaw: number }> = [];
  const spawnNpc = (
    name: string,
    x: number,
    z: number,
    yaw: number,
    gender: 'male' | 'female',
    hijab: boolean,
    shirt: string,
    pants: string
  ) => {
    const rig = createLowPolyCharacterRig(
      resolveAppearance({
        gender,
        agency: 'pemda',
        uniformStyle: 'kasual_mall',
        hijab,
        shirtColor: shirt,
        pantsColor: pants,
      }),
      { label: name, isSoftwareGl, includeShadowDisc: true, isOfficialAsn: false }
    );
    // Hide 3D sprite labels inside Mall F2 so we use crisp fixed-size HTML/CSS projected overlays instead
    if (rig.labelSprite) rig.labelSprite.visible = false;
    rig.group.position.set(x, 0, z);
    rig.group.rotation.y = yaw;
    group.add(rig.group);
    npcs.push({ rig, x, z, yaw });
  };

  spawnNpc('Staff XXI', -2.3, -MALL_F2_HALF_D + 0.72, -Math.PI / 2, 'male', false, '#1e293b', '#0f172a');
  spawnNpc('Staff Gramedia', -14.8, -1.4, 0, 'female', true, '#0284c7', '#1e293b');
  spawnNpc('Staff Matahari', 14.5, -1.8, Math.PI, 'female', false, '#dc2626', '#0f172a');
  spawnNpc('Pengunjung', -10.3, 5.4, 0, 'male', false, '#334155', '#1e293b');
  spawnNpc('Pengunjung', -5.4, 9.2, Math.PI, 'female', true, '#f59e0b', '#334155');

  scene.add(group);

  const canWalkTo = (x: number, z: number, radius = 0.55): boolean => {
    if (x < -MALL_F2_HALF_W + 2.3 + radius || x > MALL_F2_HALF_W - 2.3 - radius) return false;
    if (z < -MALL_F2_HALF_D + 2.1 + radius || z > MALL_F2_HALF_D - 1.2 - radius) return false;
    // Cinema lobby pillar
    if (Math.abs(x - 2.8) < 0.45 + radius && Math.abs(z - (-MALL_F2_HALF_D + 2.8)) < 0.45 + radius) return false;
    // Book display tables
    if (Math.abs(x - -13.8) < 0.65 + radius && (Math.abs(z - -3.4) < 1.15 + radius || Math.abs(z - 0.6) < 1.15 + radius)) {
      return false;
    }
    return true;
  };

  const findNearestZone = (x: number, z: number): MallF2ZoneDef | null => {
    let best: MallF2ZoneDef | null = null;
    let bestD = Infinity;
    for (const zdef of MALL_F2_ZONES) {
      const d = Math.hypot(x - zdef.interactX, z - zdef.interactZ);
      if (d <= zdef.interactRadius && d < bestD) {
        bestD = d;
        best = zdef;
      }
    }
    return best;
  };

  const isNearEscalator = (x: number, z: number, maxDist = 3.6): boolean => {
    return Math.hypot(x - MALL_F2_ESCALATOR_POS.x, z - (MALL_F2_ESCALATOR_POS.z - 2.3)) < maxDist;
  };

  const labelAnchors: ProjectedLabelAnchor[] = [
    ...MALL_F2_ZONES.map((zdef) => ({
      id: zdef.id,
      text: `[F] ${zdef.name}`,
      accent: zdef.accentColor,
      x: MALL_F2_ORIGIN.x + zdef.labelX,
      y: MALL_F2_ORIGIN.y + zdef.labelY,
      z: MALL_F2_ORIGIN.z + zdef.labelZ,
    })),
    {
      id: 'escalator_down',
      text: '[E] Lantai 1 (Turun ▼)',
      accent: '#ef4444',
      x: MALL_F2_ORIGIN.x + MALL_F2_ESCALATOR_POS.x,
      y: MALL_F2_ORIGIN.y + 2.15,
      z: MALL_F2_ORIGIN.z + MALL_F2_ESCALATOR_POS.z - 2.2,
    },
  ];

  return {
    group,
    update: (dt: number, playerLocalX: number, playerLocalZ: number) => {
      escalatorPair.update(dt);
      for (const n of npcs) {
        n.rig.animator?.updateLocomotion(dt, 0, 0, false);
        // Subtle friendly look-at when player walks close
        const d = Math.hypot(playerLocalX - n.x, playerLocalZ - n.z);
        if (d < 5.5) {
          const targetYaw = -Math.atan2(playerLocalZ - n.z, playerLocalX - n.x);
          const diff = ((targetYaw - n.rig.group.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          n.rig.group.rotation.y += diff * Math.min(1, dt * 4);
        }
      }
    },
    canWalkTo,
    findNearestZone,
    isNearEscalator,
    getLabelAnchors: () => labelAnchors,
    dispose: () => {
      escalatorPair.dispose();
      for (const n of npcs) n.rig.animator?.dispose();
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTexs) t.dispose();
      scene.remove(group);
    },
  };
}
