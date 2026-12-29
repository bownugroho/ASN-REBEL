import * as THREE from 'three';
import { VEHICLE_SPECS, type VehicleKind } from '../shared/types';

const SCALE = 0.08;

export interface BuiltVehicle {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  beaconLeft?: THREE.Mesh;
  beaconRight?: THREE.Mesh;
  brakeMat?: THREE.MeshStandardMaterial;
}

/**
 * Generates seamless paired textures for metallic-flake automotive paint,
 * pebbled stitched leather, treaded rubber tires, and Indramayu license plates.
 */
function createMetallicFlakeMaps(): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 128;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    // Subtle random sparkle tilt for metallic clearcoat flakes
    const h1 = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    const h2 = Math.sin(i * 93.9898 + 19.123) * 24634.6345;
    const f1 = h1 - Math.floor(h1);
    const f2 = h2 - Math.floor(h2);
    const sparkle = f1 > 0.86 ? 1 : 0;

    nImg.data[p] = 128 + Math.round((f1 - 0.5) * (sparkle ? 26 : 6));
    nImg.data[p + 1] = 128 + Math.round((f2 - 0.5) * (sparkle ? 26 : 6));
    nImg.data[p + 2] = 250;
    nImg.data[p + 3] = 255;

    const rVal = Math.round((sparkle ? 0.14 : 0.24 + (f2 - 0.5) * 0.05) * 255);
    rImg.data[p] = rVal;
    rImg.data[p + 1] = rVal;
    rImg.data[p + 2] = rVal;
    rImg.data[p + 3] = 255;
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(5, 5);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(5, 5);

  return { normalMap, roughnessMap };
}

function createLeatherMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 128;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  aCtx.fillStyle = '#26211e';
  aCtx.fillRect(0, 0, size, size);

  const hField = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Pebbled grain cells + gentle diamond pleating
      const cell = Math.sin(x * 0.9) * Math.cos(y * 0.85) * 0.22 +
        Math.sin((x * 1.7 + y * 1.1) * 0.7) * 0.14;
      const hash = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      const n = (hash - Math.floor(hash) - 0.5) * 0.18;
      // Subtle stitched horizontal pleat grooves
      const seamDist = Math.abs((y % 32) - 16);
      const seamDip = seamDist < 1.5 ? -0.35 : 0;
      const val = THREE.MathUtils.clamp(0.5 + cell + n + seamDip, 0, 1);
      hField[y * size + x] = val;

      const cBase = Math.round(30 + val * 18);
      aCtx.fillStyle = `rgb(${cBase + 4},${cBase},${cBase - 2})`;
      aCtx.fillRect(x, y, 1, 1);
    }
  }
  // Double-row saddle stitching along pleats
  aCtx.fillStyle = 'rgba(180, 152, 118, 0.55)';
  for (let y = 16; y < size; y += 32) {
    for (let x = 2; x < size; x += 8) {
      aCtx.fillRect(x, y - 2, 4, 1);
    }
  }

  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const l = hField[y * size + ((x - 1 + size) % size)];
      const r = hField[y * size + ((x + 1) % size)];
      const t = hField[((y - 1 + size) % size) * size + x];
      const b = hField[((y + 1) % size) * size + x];
      const dx = (r - l) * 2.2;
      const dy = (b - t) * 2.2;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const p = (y * size + x) * 4;
      nImg.data[p] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[p + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nImg.data[p + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nImg.data[p + 3] = 255;

      const rv = Math.round((0.52 + (1 - hField[y * size + x]) * 0.28) * 255);
      rImg.data[p] = rv;
      rImg.data[p + 1] = rv;
      rImg.data[p + 2] = rv;
      rImg.data[p + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const cfg = (c: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    return t;
  };
  return {
    map: cfg(aCanvas, true),
    normalMap: cfg(nCanvas, false),
    roughnessMap: cfg(rCanvas, false),
  };
}

function createTireTreadMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 128;
  const h = 128;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const aCtx = aCanvas.getContext('2d')!;
  aCtx.fillStyle = '#1c1f24';
  aCtx.fillRect(0, 0, w, h);

  // Circumferential rain grooves + diagonal sipes
  const hCanvas = document.createElement('canvas');
  hCanvas.width = w;
  hCanvas.height = h;
  const hCtx = hCanvas.getContext('2d')!;
  hCtx.fillStyle = '#dcdcdc';
  hCtx.fillRect(0, 0, w, h);

  hCtx.fillStyle = '#242424';
  aCtx.fillStyle = '#0d0f12';
  for (const gx of [30, 56, 72, 98]) {
    hCtx.fillRect(gx - 3, 0, 6, h);
    aCtx.fillRect(gx - 3, 0, 6, h);
  }
  // Chevron tread blocks
  hCtx.strokeStyle = '#1e1e1e';
  hCtx.lineWidth = 4;
  aCtx.strokeStyle = '#0c0e11';
  aCtx.lineWidth = 4;
  for (let y = -16; y < h + 16; y += 16) {
    hCtx.beginPath();
    hCtx.moveTo(0, y + 6);
    hCtx.lineTo(w / 2, y);
    hCtx.lineTo(w, y + 6);
    hCtx.stroke();

    aCtx.beginPath();
    aCtx.moveTo(0, y + 6);
    aCtx.lineTo(w / 2, y);
    aCtx.lineTo(w, y + 6);
    aCtx.stroke();
  }

  // Rubber micro-grain
  const hData = hCtx.getImageData(0, 0, w, h).data;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = w;
  nCanvas.height = h;
  const nCtx = nCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(w, h);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(w, h);

  const samp = (x: number, y: number) =>
    hData[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (samp(x + 1, y) - samp(x - 1, y)) * 2.8;
      const dy = (samp(x, y + 1) - samp(x, y - 1)) * 2.8;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const p = (y * w + x) * 4;
      nImg.data[p] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[p + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nImg.data[p + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nImg.data[p + 3] = 255;

      const treadVal = samp(x, y);
      const rv = Math.round((0.84 + (1 - treadVal) * 0.14) * 255);
      rImg.data[p] = rv;
      rImg.data[p + 1] = rv;
      rImg.data[p + 2] = rv;
      rImg.data[p + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const cfg = (c: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 3);
    return t;
  };
  return {
    map: cfg(aCanvas, true),
    normalMap: cfg(nCanvas, false),
    roughnessMap: cfg(rCanvas, false),
  };
}

function createLicensePlateTexture(isOfficial: boolean, isPolice: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isPolice ? '#1e3a8a' : isOfficial ? '#b91c1c' : '#111827';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, c.width - 6, c.height - 6);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isPolice ? 'POLISI IMY' : isOfficial ? 'E 1042 IMY' : 'E 2408 P', c.width / 2, c.height / 2 + 1);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createWheelContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(6, 9, 14, 0.85)');
  g.addColorStop(0.5, 'rgba(6, 9, 14, 0.45)');
  g.addColorStop(1.0, 'rgba(6, 9, 14, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createDashboardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(10, 16, 48, 30);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(68, 22, 16, 18);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(92, 18, 22, 26);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Shared cached PBR texture & material library for all cars and motorcycles.
 * Dispose cleanly inside `World3D.dispose()`.
 */
export class VehicleAssetLibrary {
  readonly paintFlakeNormal: THREE.CanvasTexture;
  readonly paintFlakeRough: THREE.CanvasTexture;
  readonly leatherMaps: { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  readonly tireMaps: { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  readonly plateCivilTex: THREE.CanvasTexture;
  readonly plateOfficialTex: THREE.CanvasTexture;
  readonly platePoliceTex: THREE.CanvasTexture;
  readonly wheelShadowTex: THREE.CanvasTexture;
  readonly dashTex: THREE.CanvasTexture;

  readonly rubberMat: THREE.MeshStandardMaterial;
  readonly leatherMat: THREE.MeshStandardMaterial;
  readonly darkTrimMat: THREE.MeshStandardMaterial;
  readonly chromeMat: THREE.MeshStandardMaterial;
  readonly brushedMetalMat: THREE.MeshStandardMaterial;
  readonly alloySilverMat: THREE.MeshStandardMaterial;
  readonly alloyDarkMat: THREE.MeshStandardMaterial;
  readonly discBrakeMat: THREE.MeshStandardMaterial;
  readonly glassTintMat: THREE.MeshPhysicalMaterial;
  readonly mirrorGlassMat: THREE.MeshPhysicalMaterial;
  readonly wheelShadowMat: THREE.MeshBasicMaterial;
  readonly bodyAoShadowMat: THREE.MeshBasicMaterial;
  readonly headlightMat: THREE.MeshStandardMaterial;
  readonly amberMat: THREE.MeshStandardMaterial;
  readonly dashMat: THREE.MeshStandardMaterial;
  readonly plateCivilMat: THREE.MeshStandardMaterial;
  readonly plateOfficialMat: THREE.MeshStandardMaterial;
  readonly platePoliceMat: THREE.MeshStandardMaterial;
  readonly shadowPlaneGeo: THREE.PlaneGeometry;

  private paintCache = new Map<string, THREE.MeshPhysicalMaterial>();
  private caliperCache = new Map<string, THREE.MeshStandardMaterial>();
  private ownedMaterials: THREE.Material[] = [];

  constructor(maxAnisotropy: number) {
    const aniso = Math.min(4, maxAnisotropy);
    const flake = createMetallicFlakeMaps();
    this.paintFlakeNormal = flake.normalMap;
    this.paintFlakeRough = flake.roughnessMap;
    this.paintFlakeNormal.anisotropy = aniso;
    this.paintFlakeRough.anisotropy = aniso;

    this.leatherMaps = createLeatherMaps();
    this.leatherMaps.map.anisotropy = aniso;
    this.leatherMaps.normalMap.anisotropy = aniso;

    this.tireMaps = createTireTreadMaps();
    this.tireMaps.map.anisotropy = aniso;
    this.tireMaps.normalMap.anisotropy = aniso;

    this.plateCivilTex = createLicensePlateTexture(false, false);
    this.plateOfficialTex = createLicensePlateTexture(true, false);
    this.platePoliceTex = createLicensePlateTexture(true, true);
    this.wheelShadowTex = createWheelContactShadowTexture();
    this.dashTex = createDashboardTexture();

    // Shared PBR rubber (treaded dark matte rubber)
    this.rubberMat = new THREE.MeshStandardMaterial({
      color: '#25282e',
      map: this.tireMaps.map,
      normalMap: this.tireMaps.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: this.tireMaps.roughnessMap,
      roughness: 0.96,
      metalness: 0.04,
      envMapIntensity: 0.55,
    });

    // Shared PBR stitched pebbled leather (seats, grips, interior trim)
    this.leatherMat = new THREE.MeshStandardMaterial({
      color: '#342c28',
      map: this.leatherMaps.map,
      normalMap: this.leatherMaps.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.leatherMaps.roughnessMap,
      roughness: 0.92,
      metalness: 0.03,
      envMapIntensity: 0.72,
    });

    this.darkTrimMat = new THREE.MeshStandardMaterial({
      color: '#1b2028',
      roughness: 0.72,
      metalness: 0.14,
      envMapIntensity: 0.85,
    });

    this.chromeMat = new THREE.MeshStandardMaterial({
      color: '#e5e9f0',
      metalness: 0.96,
      roughness: 0.1,
      envMapIntensity: 1.8,
    });

    this.brushedMetalMat = new THREE.MeshStandardMaterial({
      color: '#8f98a6',
      metalness: 0.84,
      roughness: 0.34,
      envMapIntensity: 1.35,
    });

    this.alloySilverMat = new THREE.MeshStandardMaterial({
      color: '#d4dbe4',
      metalness: 0.88,
      roughness: 0.22,
      envMapIntensity: 1.6,
    });

    this.alloyDarkMat = new THREE.MeshStandardMaterial({
      color: '#2c333f',
      metalness: 0.8,
      roughness: 0.28,
      envMapIntensity: 1.4,
    });

    this.discBrakeMat = new THREE.MeshStandardMaterial({
      color: '#b4bcc8',
      metalness: 0.92,
      roughness: 0.36,
      envMapIntensity: 1.2,
    });

    // Tinted laminated clearcoat auto glass revealing subtle interior leather silhouette
    this.glassTintMat = new THREE.MeshPhysicalMaterial({
      color: '#0e1e30',
      roughness: 0.04,
      metalness: 0.12,
      transmission: 0.0,
      transparent: true,
      opacity: 0.76,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 1.0,
      ior: 1.52,
      envMapIntensity: 2.1,
    });

    this.mirrorGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#dce8f5',
      metalness: 0.95,
      roughness: 0.05,
      envMapIntensity: 2.0,
    });

    this.wheelShadowMat = new THREE.MeshBasicMaterial({
      map: this.wheelShadowTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });

    this.bodyAoShadowMat = new THREE.MeshBasicMaterial({
      map: this.wheelShadowTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });

    this.headlightMat = new THREE.MeshStandardMaterial({
      color: '#fffef0',
      emissive: '#fef3c7',
      emissiveIntensity: 2.1, // triggers selective HDR bloom
      roughness: 0.12,
      metalness: 0.05,
    });

    this.amberMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 1.15,
      roughness: 0.25,
    });

    this.dashMat = new THREE.MeshStandardMaterial({
      map: this.dashTex,
      emissiveMap: this.dashTex,
      emissive: '#7dd3fc',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });

    this.plateCivilMat = new THREE.MeshStandardMaterial({
      map: this.plateCivilTex,
      roughness: 0.35,
      metalness: 0.2,
    });
    this.plateOfficialMat = new THREE.MeshStandardMaterial({
      map: this.plateOfficialTex,
      roughness: 0.32,
      metalness: 0.2,
    });
    this.platePoliceMat = new THREE.MeshStandardMaterial({
      map: this.platePoliceTex,
      roughness: 0.32,
      metalness: 0.2,
    });

    this.shadowPlaneGeo = new THREE.PlaneGeometry(1, 1);
    this.shadowPlaneGeo.rotateX(-Math.PI / 2);

    this.ownedMaterials.push(
      this.rubberMat,
      this.leatherMat,
      this.darkTrimMat,
      this.chromeMat,
      this.brushedMetalMat,
      this.alloySilverMat,
      this.alloyDarkMat,
      this.discBrakeMat,
      this.glassTintMat,
      this.mirrorGlassMat,
      this.wheelShadowMat,
      this.bodyAoShadowMat,
      this.headlightMat,
      this.amberMat,
      this.dashMat,
      this.plateCivilMat,
      this.plateOfficialMat,
      this.platePoliceMat
    );
  }

  getPaintMaterial(color: string, isUtility: boolean): THREE.MeshPhysicalMaterial {
    const key = `${color}_${isUtility ? 'u' : 'g'}`;
    let mat = this.paintCache.get(key);
    if (!mat) {
      mat = new THREE.MeshPhysicalMaterial({
        color,
        normalMap: this.paintFlakeNormal,
        normalScale: new THREE.Vector2(isUtility ? 0.04 : 0.14, isUtility ? 0.04 : 0.14),
        roughnessMap: this.paintFlakeRough,
        roughness: isUtility ? 0.56 : 0.36,
        metalness: isUtility ? 0.22 : 0.62,
        clearcoat: isUtility ? 0.6 : 1.0,
        clearcoatRoughness: isUtility ? 0.22 : 0.06,
        reflectivity: 1.0,
        envMapIntensity: isUtility ? 1.15 : 1.65,
      });
      this.paintCache.set(key, mat);
      this.ownedMaterials.push(mat);
    }
    return mat;
  }

  getCaliperMaterial(hex: string): THREE.MeshStandardMaterial {
    let mat = this.caliperCache.get(hex);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.32,
        metalness: 0.45,
      });
      this.caliperCache.set(hex, mat);
      this.ownedMaterials.push(mat);
    }
    return mat;
  }

  dispose(): void {
    this.paintFlakeNormal.dispose();
    this.paintFlakeRough.dispose();
    this.leatherMaps.map.dispose();
    this.leatherMaps.normalMap.dispose();
    this.leatherMaps.roughnessMap.dispose();
    this.tireMaps.map.dispose();
    this.tireMaps.normalMap.dispose();
    this.tireMaps.roughnessMap.dispose();
    this.plateCivilTex.dispose();
    this.plateOfficialTex.dispose();
    this.platePoliceTex.dispose();
    this.wheelShadowTex.dispose();
    this.dashTex.dispose();
    this.shadowPlaneGeo.dispose();
    this.ownedMaterials.forEach((m) => m.dispose());
    this.ownedMaterials = [];
    this.paintCache.clear();
    this.caliperCache.clear();
  }
}

function addShadowPatch(
  parent: THREE.Object3D,
  lib: VehicleAssetLibrary,
  x: number,
  z: number,
  sx: number,
  sz: number,
  y: number,
  isWheel: boolean
): void {
  const m = new THREE.Mesh(
    lib.shadowPlaneGeo,
    isWheel ? lib.wheelShadowMat : lib.bodyAoShadowMat
  );
  m.position.set(x, y, z);
  m.scale.set(sx, 1, sz);
  parent.add(m);
}

/**
 * Builds a realistic multi-part car wheel (treaded rubber tire, curved sidewall bevel,
 * alloy rim barrel, multi-spokes, hub cap, brake disc & caliper).
 */
function createDetailedWheel(
  radius: number,
  width: number,
  spokes: number,
  lib: VehicleAssetLibrary,
  rimMat: THREE.Material,
  caliperHex: string,
  castShadow: boolean
): { wheelPivot: THREE.Mesh; caliper: THREE.Mesh } {
  // Tire barrel rotated along Z axis (rolling along X forward)
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24, 1);
  tireGeo.rotateX(Math.PI / 2);
  const wheelMesh = new THREE.Mesh(tireGeo, lib.rubberMat);
  wheelMesh.castShadow = castShadow;

  // Rounded tire shoulder rings for realistic bulge
  const shoulderGeo = new THREE.TorusGeometry(radius * 0.84, width * 0.14, 8, 22);
  const shOut = new THREE.Mesh(shoulderGeo, lib.rubberMat);
  shOut.position.z = width * 0.36;
  const shIn = shOut.clone();
  shIn.position.z = -width * 0.36;
  wheelMesh.add(shOut, shIn);

  // Outer metallic rim dish + inner dark barrel
  const rimR = radius * 0.64;
  const dishGeo = new THREE.CylinderGeometry(rimR, rimR, width * 0.86, 20, 1, true);
  dishGeo.rotateX(Math.PI / 2);
  wheelMesh.add(new THREE.Mesh(dishGeo, rimMat));

  const barrelBack = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.94, rimR * 0.94, width * 0.62, 16).rotateX(Math.PI / 2),
    lib.darkTrimMat
  );
  wheelMesh.add(barrelBack);

  // Alloy lip ring on both faces
  const lipGeo = new THREE.TorusGeometry(rimR * 0.95, 0.022, 6, 20);
  const lipA = new THREE.Mesh(lipGeo, rimMat);
  lipA.position.z = width * 0.44;
  const lipB = lipA.clone();
  lipB.position.z = -width * 0.44;
  wheelMesh.add(lipA, lipB);

  // Radial alloy spokes
  const spokeGeo = new THREE.BoxGeometry(0.042, rimR * 0.88, 0.045);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const spOut = new THREE.Mesh(spokeGeo, rimMat);
    spOut.position.set(Math.cos(a) * rimR * 0.46, Math.sin(a) * rimR * 0.46, width * 0.41);
    spOut.rotation.z = a + Math.PI / 2;
    const spIn = spOut.clone();
    spIn.position.z = -width * 0.41;
    wheelMesh.add(spOut, spIn);
  }

  // Center lug hub cap
  const hubGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.19, width * 0.94, 12);
  hubGeo.rotateX(Math.PI / 2);
  wheelMesh.add(new THREE.Mesh(hubGeo, lib.chromeMat));

  // Ventilated brake rotor disc mounted inside
  const rotorGeo = new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, 0.032, 18);
  rotorGeo.rotateX(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, lib.discBrakeMat);
  rotor.position.z = 0;
  wheelMesh.add(rotor);

  // Stationary caliper returned separately so it doesn't spin with the wheel!
  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 0.28, radius * 0.2, width * 0.34),
    lib.getCaliperMaterial(caliperHex)
  );

  return { wheelPivot: wheelMesh, caliper };
}

/**
 * Generates an extruded beveled car side-profile body centered in Z (depth = W).
 */
function buildCarBodyGeometry(
  profilePts: Array<[number, number]>,
  width: number,
  bevelSize = 0.08
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  profilePts.forEach(([x, y], idx) => {
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.1, width - bevelSize * 2),
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize: bevelSize * 0.85,
    bevelSegments: 3,
    curveSegments: 6,
  });
  // Center extrusion around Z = 0
  geo.translate(0, 0, -(width - bevelSize * 2) / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a high-detail photorealistic Indonesian motorcycle (sport or dinas commuter).
 */
function buildMotorcycle(
  kind: VehicleKind,
  color: string,
  isOfficial: boolean,
  lib: VehicleAssetLibrary,
  castShadow: boolean
): BuiltVehicle {
  const group = new THREE.Group();
  const spec = VEHICLE_SPECS[kind];
  const L = spec.length * SCALE;
  const W = spec.width * SCALE;
  const halfL = L * 0.5;
  const isSport = kind === 'motor_sport';
  const bodyMat = lib.getPaintMaterial(color, false);
  const wheelR = isSport ? 0.34 : 0.31;
  const tireW = isSport ? 0.19 : 0.14;
  const caliperHex = isSport ? '#dc2626' : '#64748b';
  const rimMat = isSport ? lib.alloyDarkMat : lib.alloySilverMat;

  const brakeMat = new THREE.MeshStandardMaterial({
    color: '#991b1b',
    emissive: '#ef4444',
    emissiveIntensity: 0.35,
    roughness: 0.22,
  });

  // Grounded weighty shadows under both tires & frame
  const fWheelX = L * 0.36;
  const rWheelX = -L * 0.36;
  addShadowPatch(group, lib, 0, 0, L * 0.96, W * 0.88, 0.108, false);
  addShadowPatch(group, lib, fWheelX, 0, wheelR * 2.2, tireW * 2.4, 0.111, true);
  addShadowPatch(group, lib, rWheelX, 0, wheelR * 2.3, tireW * 2.5, 0.111, true);

  const wheels: THREE.Mesh[] = [];
  for (const wxPos of [fWheelX, rWheelX]) {
    const { wheelPivot, caliper } = createDetailedWheel(
      wheelR,
      wxPos === rWheelX && isSport ? tireW * 1.18 : tireW,
      isSport ? 6 : 8,
      lib,
      rimMat,
      caliperHex,
      castShadow
    );
    wheelPivot.position.set(wxPos, wheelR, 0);
    caliper.position.set(wxPos - wheelR * 0.34, wheelR + 0.08, 0.08);
    group.add(wheelPivot, caliper);
    wheels.push(wheelPivot);
  }

  // Inverted USD front forks & triple clamp
  const forkMat = isSport ? new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.24 }) : lib.chromeMat;
  for (const side of [-1, 1] as const) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.76, 10), forkMat);
    fork.position.set(fWheelX - 0.12, wheelR + 0.34, side * 0.115);
    fork.rotation.z = 0.36;
    fork.castShadow = castShadow;
    group.add(fork);
  }
  const tripleClamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.28), lib.darkTrimMat);
  tripleClamp.position.set(fWheelX - 0.24, wheelR + 0.64, 0);
  group.add(tripleClamp);

  // Curved front fender hugging tire
  const fFender = new THREE.Mesh(
    new THREE.TorusGeometry(wheelR + 0.035, 0.052, 6, 14, Math.PI * 0.58),
    bodyMat
  );
  fFender.position.set(fWheelX, wheelR, 0);
  fFender.rotation.z = Math.PI * 0.28;
  group.add(fFender);

  // Rear swingarm connecting frame to rear axle
  for (const side of [-1, 1] as const) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(L * 0.36, 0.06, 0.04), lib.brushedMetalMat);
    arm.position.set(rWheelX * 0.55, wheelR + 0.02, side * 0.115);
    group.add(arm);
  }

  // Rear coil shock absorber (visible red/silver spring)
  const shock = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.34, 8),
    lib.getCaliperMaterial(isSport ? '#ef4444' : '#cbd5e1')
  );
  shock.position.set(-L * 0.14, wheelR + 0.26, 0);
  shock.rotation.z = 0.52;
  group.add(shock);

  // Exposed engine block + crankcase + cooling fins
  const engine = new THREE.Mesh(new THREE.BoxGeometry(L * 0.22, 0.34, 0.26), lib.darkTrimMat);
  engine.position.set(L * 0.02, 0.44, 0);
  engine.castShadow = castShadow;
  group.add(engine);
  const crank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.30, 12).rotateX(Math.PI / 2),
    lib.brushedMetalMat
  );
  crank.position.set(-L * 0.02, 0.38, 0);
  group.add(crank);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(L * 0.11, 0.016, 0.29), lib.brushedMetalMat);
    fin.position.set(L * 0.06, 0.48 + i * 0.042, 0);
    fin.rotation.z = -0.3;
    group.add(fin);
  }

  // Sculpted fuel tank & side shrouds (beveled contour proportional to L)
  const tankPts: Array<[number, number]> = isSport
    ? [[-halfL * 0.26, 0.72], [0.02, 0.94], [halfL * 0.32, 0.92], [halfL * 0.42, 0.74], [halfL * 0.18, 0.64], [-halfL * 0.24, 0.62]]
    : [[-halfL * 0.24, 0.68], [0.02, 0.88], [halfL * 0.28, 0.86], [halfL * 0.36, 0.70], [-halfL * 0.22, 0.60]];
  const tank = new THREE.Mesh(buildCarBodyGeometry(tankPts, W * 0.54, 0.05), bodyMat);
  tank.position.set(L * 0.05, 0, 0);
  tank.castShadow = castShadow;
  group.add(tank);

  // Sport full aerodynamic fairing & smoked windscreen
  if (isSport) {
    const fairingPts: Array<[number, number]> = [
      [halfL * 0.14, 0.40], [halfL * 0.64, 0.48], [halfL * 0.76, 0.82],
      [halfL * 0.52, 0.98], [halfL * 0.28, 0.84], [halfL * 0.16, 0.60],
    ];
    const fairing = new THREE.Mesh(buildCarBodyGeometry(fairingPts, W * 0.58, 0.042), bodyMat);
    fairing.castShadow = castShadow;
    group.add(fairing);

    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.22, W * 0.44),
      lib.glassTintMat
    );
    shield.position.set(halfL * 0.56, 0.98, 0);
    shield.rotation.z = 0.68;
    group.add(shield);
  }

  // Contoured STITCHED LEATHER saddle + passenger pillion
  const seatPts: Array<[number, number]> = [
    [-halfL * 0.68, 0.80], [-halfL * 0.26, 0.77], [-halfL * 0.06, 0.69], [halfL * 0.08, 0.72],
    [-halfL * 0.10, 0.63], [-halfL * 0.64, 0.68],
  ];
  const seat = new THREE.Mesh(buildCarBodyGeometry(seatPts, W * 0.44, 0.032), lib.leatherMat);
  seat.castShadow = castShadow;
  group.add(seat);

  // Sleek upswept tail section & rear mudguard
  const tailPts: Array<[number, number]> = [
    [-halfL * 0.88, 0.88], [-halfL * 0.42, 0.72], [-halfL * 0.40, 0.63], [-halfL * 0.84, 0.78],
  ];
  const tail = new THREE.Mesh(buildCarBodyGeometry(tailPts, W * 0.36, 0.028), bodyMat);
  tail.castShadow = castShadow;
  group.add(tail);

  const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.16), lib.darkTrimMat);
  rearFender.position.set(-halfL * 0.84, 0.66, 0);
  rearFender.rotation.z = 0.72;
  group.add(rearFender);

  // Swept chrome/titanium exhaust header & muffler
  const pipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, L * 0.28, 8),
    lib.chromeMat
  );
  pipe.rotation.z = Math.PI / 2 - 0.12;
  pipe.position.set(-halfL * 0.14, 0.34, W * 0.24);
  const muffler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.044, L * 0.24, 12),
    isSport ? lib.brushedMetalMat : lib.chromeMat
  );
  muffler.rotation.z = Math.PI / 2 - 0.24;
  muffler.position.set(-halfL * 0.62, 0.44, W * 0.26);
  muffler.castShadow = castShadow;
  const tip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.04, 10),
    lib.darkTrimMat
  );
  tip.rotation.z = Math.PI / 2 - 0.24;
  tip.position.set(-halfL * 0.86, 0.50, W * 0.26);
  group.add(pipe, muffler, tip);

  // Handlebars, rubber/leather grips, digital dash & stalked mirrors
  const barY = isSport ? 0.94 : 1.04;
  const barX = fWheelX - 0.30;
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, W * 0.88, 10).rotateX(Math.PI / 2),
    lib.chromeMat
  );
  bar.position.set(barX, barY, 0);
  group.add(bar);
  for (const side of [-1, 1] as const) {
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.15, 8).rotateX(Math.PI / 2),
      lib.leatherMat
    );
    grip.position.set(barX - 0.01, barY, side * (W * 0.38));
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), lib.darkTrimMat);
    stalk.position.set(barX + 0.02, barY + 0.11, side * (W * 0.34));
    stalk.rotation.x = side * 0.26;
    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.15), lib.darkTrimMat);
    mirrorHousing.position.set(barX + 0.03, barY + 0.21, side * (W * 0.40));
    const mirrorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.07), lib.mirrorGlassMat);
    mirrorFace.position.set(barX - 0.002, barY + 0.21, side * (W * 0.40));
    mirrorFace.rotation.y = -Math.PI / 2;
    group.add(grip, stalk, mirrorHousing, mirrorFace);
  }

  // Digital LCD dash screen
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.18), lib.dashMat);
  dash.position.set(barX + 0.10, barY + 0.02, 0);
  dash.rotation.z = -0.5;
  group.add(dash);

  // LED headlight lens + rear brake light + amber turn signals
  const hlX = fWheelX - 0.04;
  const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.26), lib.darkTrimMat);
  hlHousing.position.set(hlX, isSport ? 0.78 : 0.84, 0);
  const hlLens = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.22), lib.headlightMat);
  hlLens.position.set(hlX + 0.06, isSport ? 0.78 : 0.84, 0);
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.20), brakeMat);
  tailLight.position.set(-halfL * 0.88, 0.81, 0);
  group.add(hlHousing, hlLens, tailLight);

  for (const side of [-1, 1] as const) {
    const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.07), lib.amberMat);
    blinker.position.set(hlX - 0.05, 0.72, side * 0.18);
    group.add(blinker);
  }

  // Rear license plate
  const plateMat = isOfficial ? lib.plateOfficialMat : lib.plateCivilMat;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.24), plateMat);
  plate.position.set(-halfL * 0.96, 0.58, 0);
  plate.rotation.z = 0.5;
  group.add(plate);

  // Official patrol bike flashing rear beacons
  let beaconLeft: THREE.Mesh | undefined;
  let beaconRight: THREE.Mesh | undefined;
  if (isOfficial) {
    beaconLeft = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 10, 8),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    beaconLeft.position.set(-halfL * 0.78, 0.94, -0.18);
    beaconRight = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 10, 8),
      new THREE.MeshBasicMaterial({ color: '#ef4444' })
    );
    beaconRight.position.set(-halfL * 0.78, 0.94, 0.18);
    group.add(beaconLeft, beaconRight);
  }

  return { group, wheels, beaconLeft, beaconRight, brakeMat };
}

/**
 * Builds a realistic multi-part 4-wheel car with extruded contoured body silhouette,
 * metallic clearcoat paint, wheel arches, multi-spoke alloys, disc brakes, interior leather
 * seats behind tinted glass, wipers, grilles, exhaust pipes, license plates, and weighty shadows.
 */
export function buildRealisticVehicle(
  kind: VehicleKind,
  color: string,
  isOfficial: boolean,
  lib: VehicleAssetLibrary,
  castShadow: boolean
): BuiltVehicle {
  if (kind === 'motor_dinas' || kind === 'motor_sport') {
    return buildMotorcycle(kind, color, isOfficial, lib, castShadow);
  }

  const group = new THREE.Group();
  const spec = VEHICLE_SPECS[kind];
  const L = spec.length * SCALE;
  const W = spec.width * SCALE;
  const wheels: THREE.Mesh[] = [];

  const isPolisi = kind === 'polisi';
  const isByd = kind === 'byd';
  const isAgya = kind === 'agya';
  const isJazz = kind === 'jazz';
  const isAvanza = kind === 'avanza' || kind === 'mpv';
  const isFortuner = kind === 'fortuner' || kind === 'suv_pejabat';
  const isOperasional = kind === 'operasional';
  const isPickup = kind === 'pickup';
  const isAngkot = kind === 'angkot';
  const isUtility = isOperasional || isAngkot || isPickup;

  const paintColor = isPolisi ? '#f1f5f9' : color;
  const bodyMat = lib.getPaintMaterial(paintColor, isUtility);
  const wheelR = isFortuner ? 0.45 : isAgya ? 0.32 : isByd ? 0.36 : isOperasional ? 0.38 : 0.35;
  const tireW = isFortuner ? 0.32 : isByd ? 0.28 : 0.26;
  const halfL = L / 2;
  const halfW = W / 2;
  const wheelX = L * 0.31;
  const wheelZ = halfW - 0.08;

  const rimMat = isByd || isJazz || isFortuner ? lib.alloyDarkMat : lib.alloySilverMat;
  const caliperHex = isByd || isJazz || isFortuner ? '#dc2626' : '#64748b';
  const brakeMat = new THREE.MeshStandardMaterial({
    color: '#991b1b',
    emissive: '#ef4444',
    emissiveIntensity: 0.32,
    roughness: 0.22,
  });

  // Weighty AO underbody shadow + 4 individual tire contact shadows
  addShadowPatch(group, lib, 0, 0, L * 1.12, W * 1.24, 0.108, false);
  for (const sx of [wheelX, -wheelX]) {
    for (const sz of [wheelZ, -wheelZ]) {
      addShadowPatch(group, lib, sx, sz, wheelR * 2.25, tireW * 2.4, 0.112, true);
    }
  }

  // 4 detailed rotating alloy wheels + stationary brake calipers + wheel-well fender arches
  const archGeo = new THREE.TorusGeometry(wheelR + 0.09, 0.075, 6, 16, Math.PI * 1.05);
  for (const sx of [wheelX, -wheelX]) {
    for (const side of [1, -1] as const) {
      const { wheelPivot, caliper } = createDetailedWheel(
        wheelR,
        tireW,
        isByd ? 5 : isFortuner ? 6 : 7,
        lib,
        rimMat,
        caliperHex,
        castShadow
      );
      wheelPivot.position.set(sx, wheelR, side * wheelZ);
      caliper.position.set(sx - wheelR * 0.28, wheelR + 0.06, side * (wheelZ - 0.02));
      group.add(wheelPivot, caliper);
      wheels.push(wheelPivot);

      // Subtle flared matte fender arch lip framing each wheel well
      const arch = new THREE.Mesh(archGeo, isFortuner || isPickup ? lib.darkTrimMat : bodyMat);
      arch.position.set(sx, wheelR + 0.02, side * (halfW - 0.03));
      arch.rotation.z = -0.025;
      group.add(arch);
    }
  }

  // Dark rocker sill skirts / underbody chassis pan (eliminates floating gaps)
  const underPan = new THREE.Mesh(
    new THREE.BoxGeometry(L * 0.88, 0.16, W * 0.92),
    lib.darkTrimMat
  );
  underPan.position.set(0, wheelR * 0.72, 0);
  group.add(underPan);

  // Archetype-specific sculpted extruded side profile!
  const bY = wheelR * 0.78;
  let bodyPts: Array<[number, number]>;
  let roofTopY: number;
  let windshieldStartX: number;
  let windshieldEndX: number;
  let rearGlassX: number;

  if (isFortuner) {
    roofTopY = bY + 1.48;
    windshieldStartX = halfL * 0.36;
    windshieldEndX = halfL * 0.12;
    rearGlassX = -halfL * 0.86;
    bodyPts = [
      [-halfL, bY + 0.14], [halfL, bY + 0.10], [halfL + 0.05, bY + 0.68],
      [halfL * 0.92, bY + 0.84], [halfL * 0.38, bY + 0.92],
      [halfL * 0.14, roofTopY], [-halfL * 0.78, roofTopY],
      [-halfL * 0.96, bY + 0.92], [-halfL, bY + 0.62],
    ];
  } else if (isByd) {
    roofTopY = bY + 1.06;
    windshieldStartX = halfL * 0.44;
    windshieldEndX = halfL * 0.10;
    rearGlassX = -halfL * 0.82;
    bodyPts = [
      [-halfL, bY + 0.10], [halfL, bY + 0.06], [halfL + 0.08, bY + 0.34],
      [halfL * 0.90, bY + 0.56], [halfL * 0.44, bY + 0.62],
      [halfL * 0.10, roofTopY], [-halfL * 0.34, roofTopY],
      [-halfL * 0.88, bY + 0.64], [-halfL, bY + 0.42],
    ];
  } else if (isOperasional || isAngkot) {
    roofTopY = bY + 1.56;
    windshieldStartX = halfL * 0.82;
    windshieldEndX = halfL * 0.62;
    rearGlassX = -halfL * 0.96;
    bodyPts = [
      [-halfL, bY + 0.10], [halfL, bY + 0.08], [halfL + 0.05, bY + 0.58],
      [halfL * 0.88, bY + 0.74], [halfL * 0.64, roofTopY],
      [-halfL * 0.94, roofTopY], [-halfL, bY + 0.70],
    ];
  } else if (isPickup) {
    roofTopY = bY + 1.28;
    windshieldStartX = halfL * 0.52;
    windshieldEndX = halfL * 0.28;
    rearGlassX = -halfL * 0.04;
    bodyPts = [
      [-halfL, bY + 0.10], [halfL, bY + 0.08], [halfL + 0.05, bY + 0.56],
      [halfL * 0.92, bY + 0.70], [halfL * 0.54, bY + 0.74],
      [halfL * 0.30, roofTopY], [-halfL * 0.02, roofTopY],
      [-halfL * 0.04, bY + 0.66], [-halfL, bY + 0.66],
    ];
  } else if (isAvanza) {
    roofTopY = bY + 1.34;
    windshieldStartX = halfL * 0.48;
    windshieldEndX = halfL * 0.20;
    rearGlassX = -halfL * 0.88;
    bodyPts = [
      [-halfL, bY + 0.10], [halfL, bY + 0.08], [halfL + 0.05, bY + 0.56],
      [halfL * 0.92, bY + 0.72], [halfL * 0.48, bY + 0.76],
      [halfL * 0.20, roofTopY], [-halfL * 0.80, roofTopY],
      [-halfL * 0.96, bY + 0.78], [-halfL, bY + 0.54],
    ];
  } else if (isAgya || isJazz) {
    roofTopY = bY + 1.14;
    windshieldStartX = halfL * 0.44;
    windshieldEndX = halfL * 0.16;
    rearGlassX = -halfL * 0.84;
    bodyPts = [
      [-halfL, bY + 0.10], [halfL, bY + 0.08], [halfL + 0.06, bY + 0.44],
      [halfL * 0.90, bY + 0.60], [halfL * 0.44, bY + 0.64],
      [halfL * 0.16, roofTopY], [-halfL * 0.72, roofTopY],
      [-halfL * 0.94, bY + 0.66], [-halfL, bY + 0.46],
    ];
  } else {
    // Classic sedan / Polisi patrol
    roofTopY = bY + 1.12;
    windshieldStartX = halfL * 0.42;
    windshieldEndX = halfL * 0.14;
    rearGlassX = -halfL * 0.62;
    bodyPts = [
      [-halfL, bY + 0.10], [halfL, bY + 0.08], [halfL + 0.06, bY + 0.42],
      [halfL * 0.90, bY + 0.58], [halfL * 0.42, bY + 0.62],
      [halfL * 0.14, roofTopY], [-halfL * 0.42, roofTopY],
      [-halfL * 0.68, bY + 0.64], [-halfL, bY + 0.52],
    ];
  }

  const bodyGeo = buildCarBodyGeometry(bodyPts, W * 0.98, 0.085);
  const bodyMesh = new THREE.Mesh(bodyGeo, isOperasional ? lib.getPaintMaterial('#f8f5ee', true) : bodyMat);
  bodyMesh.castShadow = castShadow;
  bodyMesh.receiveShadow = castShadow;
  group.add(bodyMesh);

  // Two-tone dark roof cap for BYD / Jazz RS sporty look
  if (isByd || isJazz) {
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(Math.abs(windshieldEndX - rearGlassX) * 0.78, 0.06, W * 0.80),
      lib.darkTrimMat
    );
    cap.position.set((windshieldEndX + rearGlassX) * 0.46, roofTopY + 0.015, 0);
    group.add(cap);
  }

  // Police navy stripe & logistics livery stripe wrapping cleanly along body sides
  if (isPolisi || isOperasional || isAngkot) {
    const stripeHex = isPolisi ? '#1e3a8a' : isAngkot ? '#f59e0b' : color;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(L + 0.06, isPolisi ? 0.22 : 0.18, W + 0.03),
      lib.getPaintMaterial(stripeHex, false)
    );
    stripe.position.set(0, bY + 0.44, 0);
    group.add(stripe);
  }

  // Interior dark stitched LEATHER seats & dashboard peeking through translucent windshield
  const seatRow = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.42, W * 0.70),
    lib.leatherMat
  );
  seatRow.position.set(windshieldEndX - 0.36, bY + 0.72, 0);
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.22, W * 0.78),
    lib.leatherMat
  );
  dash.position.set(windshieldStartX - 0.18, bY + 0.64, 0);
  group.add(seatRow, dash);

  // Sloped tinted laminated clearcoat windshield + rear glass + side windows
  const wsMidX = (windshieldStartX + windshieldEndX) / 2;
  const wsH = roofTopY - (bY + (isFortuner ? 0.86 : isAvanza ? 0.74 : 0.62));
  const wsDx = windshieldStartX - windshieldEndX;
  const wsLen = Math.hypot(wsDx, wsH) * 0.92;
  const wsTilt = Math.atan2(wsDx, wsH);
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, wsLen, W * 0.82),
    lib.glassTintMat
  );
  windshield.position.set(wsMidX + 0.03, roofTopY - wsH * 0.50, 0);
  windshield.rotation.z = wsTilt;
  group.add(windshield);

  // Windshield wipers resting cleanly on glass
  for (const wzOff of [-0.26, 0.24]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.46), lib.darkTrimMat);
    wiper.position.set(windshieldStartX - 0.02, bY + (isFortuner ? 0.92 : 0.70), wzOff);
    wiper.rotation.y = 0.14;
    group.add(wiper);
  }

  // Wrap-around side glass band
  const sideWinLen = Math.abs(windshieldEndX - rearGlassX) * 0.84;
  const sideWinH = wsH * 0.84;
  const sideWin = new THREE.Mesh(
    new THREE.BoxGeometry(sideWinLen, sideWinH, W + 0.01),
    lib.glassTintMat
  );
  sideWin.position.set((windshieldEndX + rearGlassX) / 2, roofTopY - sideWinH * 0.56 - 0.06, 0);
  group.add(sideWin);

  // Front & rear sculpted lower bumpers + splitter/diffuser
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, W + 0.05), lib.darkTrimMat);
  frontBumper.position.set(halfL + 0.03, bY + 0.18, 0);
  const rearBumper = frontBumper.clone();
  rearBumper.position.x = -halfL - 0.03;
  group.add(frontBumper, rearBumper);

  // Sculpted front radiator grille with horizontal chrome bars
  const grilleW = W * 0.54;
  const grilleH = isFortuner ? 0.34 : isOperasional ? 0.26 : 0.20;
  const grilleY = bY + (isFortuner ? 0.52 : isByd ? 0.28 : 0.38);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.07, grilleH, grilleW), lib.darkTrimMat);
  grille.position.set(halfL + 0.06, grilleY, 0);
  group.add(grille);
  if (!isByd) {
    for (let i = -1; i <= 1; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, grilleW * 0.94), lib.chromeMat);
      slat.position.set(halfL + 0.07, grilleY + i * (grilleH * 0.28), 0);
      group.add(slat);
    }
  }

  // Side door handles & subtle panel seam lines
  for (const side of [1, -1] as const) {
    const handleF = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), isFortuner ? lib.chromeMat : lib.darkTrimMat);
    handleF.position.set(0.08, bY + 0.58, side * (halfW + 0.01));
    group.add(handleF);
    if (!isPickup) {
      const handleR = handleF.clone();
      handleR.position.x = -0.82;
      group.add(handleR);
    }
    // Exhaust tailpipe tip (single on economy, dual chrome on sport/SUV)
    if (!isByd && (side === 1 || isFortuner || isJazz)) {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.22, 10).rotateZ(Math.PI / 2),
        lib.chromeMat
      );
      pipe.position.set(-halfL - 0.06, bY + 0.14, side * (halfW * 0.58));
      group.add(pipe);
    }
  }

  // Pickup cargo bed lining + wooden freight crate
  if (isPickup) {
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(L * 0.44, 0.22, W * 0.86),
      lib.darkTrimMat
    );
    bed.position.set(-L * 0.24, bY + 0.62, 0);
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.54, 1.04),
      new THREE.MeshStandardMaterial({ color: '#c48335', roughness: 0.86 })
    );
    crate.position.set(-L * 0.24, bY + 0.94, 0);
    crate.castShadow = castShadow;
    group.add(bed, crate);
  }

  // Sporty rear roof spoiler (Jazz RS), roof rails (Fortuner/Avanza), shark-fin antenna
  if (isJazz) {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, W * 0.84), lib.darkTrimMat);
    spoiler.position.set(-halfL * 0.78, roofTopY + 0.05, 0);
    group.add(spoiler);
  }
  if (isFortuner || isAvanza) {
    for (const side of [-1, 1] as const) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(L * 0.48, 0.07, 0.07), lib.brushedMetalMat);
      rail.position.set(-L * 0.14, roofTopY + 0.05, side * (W * 0.36));
      group.add(rail);
    }
  }
  const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), lib.darkTrimMat);
  antenna.position.set(-halfL * 0.34, roofTopY + 0.08, 0);
  group.add(antenna);

  // Stalked aerodynamic side mirrors with reflective glass
  for (const side of [1, -1] as const) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.16), lib.darkTrimMat);
    arm.position.set(windshieldStartX - 0.12, bY + 0.78, side * (halfW + 0.02));
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.21), isOperasional ? lib.darkTrimMat : bodyMat);
    cap.position.set(windshieldStartX - 0.13, bY + 0.80, side * (halfW + 0.11));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.09), lib.mirrorGlassMat);
    face.position.set(windshieldStartX - 0.215, bY + 0.80, side * (halfW + 0.11));
    face.rotation.y = -Math.PI / 2;
    group.add(arm, cap, face);
  }

  // Headlights (BYD full-width EV LED strip or crisp projector twin headlights)
  if (isByd) {
    const evFront = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.09, W * 0.86),
      lib.headlightMat
    );
    evFront.position.set(halfL + 0.06, bY + 0.44, 0);
    const evRear = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, W * 0.86), brakeMat);
    evRear.position.set(-halfL - 0.06, bY + 0.48, 0);
    group.add(evFront, evRear);
  } else {
    for (const side of [1, -1] as const) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.40), lib.headlightMat);
      hl.position.set(halfL + 0.05, grilleY + 0.06, side * (halfW - 0.30));
      const fog = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.14), lib.amberMat);
      fog.position.set(halfL + 0.07, bY + 0.18, side * (halfW - 0.28));
      group.add(hl, fog);
    }
  }

  // Tail / brake lights
  for (const side of [1, -1] as const) {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.42), brakeMat);
    bl.position.set(-halfL - 0.05, grilleY + 0.08, side * (halfW - 0.30));
    group.add(bl);
  }

  // Front & rear Indramayu license plates
  const plateMat = isPolisi ? lib.platePoliceMat : isOfficial ? lib.plateOfficialMat : lib.plateCivilMat;
  const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.56), plateMat);
  plateF.position.set(halfL + 0.09, bY + 0.16, 0);
  const plateR = plateF.clone();
  plateR.position.x = -halfL - 0.09;
  group.add(plateF, plateR);

  // Police & official roof flashing beacon bar
  let beaconLeft: THREE.Mesh | undefined;
  let beaconRight: THREE.Mesh | undefined;
  if (isOfficial || isPolisi) {
    const barMount = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.96), lib.darkTrimMat);
    barMount.position.set(isOperasional ? 0.45 : 0.0, roofTopY + 0.05, 0);
    beaconLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.15, 0.44),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    beaconLeft.position.set(isOperasional ? 0.45 : 0.0, roofTopY + 0.14, -0.26);
    beaconRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.15, 0.44),
      new THREE.MeshBasicMaterial({ color: '#ef4444' })
    );
    beaconRight.position.set(isOperasional ? 0.45 : 0.0, roofTopY + 0.14, 0.26);
    group.add(barMount, beaconLeft, beaconRight);
  }

  return { group, wheels, beaconLeft, beaconRight, brakeMat };
}
