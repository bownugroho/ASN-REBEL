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

function createGrilleMeshTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0a0d12';
  ctx.fillRect(0, 0, w, h);

  // Crisp automotive honeycomb/trapezoid mesh pattern
  ctx.strokeStyle = '#333c4a';
  ctx.lineWidth = 2;
  const stepX = 12;
  const stepY = 10;
  for (let row = -1; row <= h / stepY + 1; row++) {
    const oy = row * stepY;
    const xShift = row % 2 === 0 ? 0 : stepX * 0.5;
    for (let col = -1; col <= w / stepX + 1; col++) {
      const ox = col * stepX + xShift;
      ctx.beginPath();
      ctx.moveTo(ox + stepX * 0.25, oy);
      ctx.lineTo(ox + stepX * 0.75, oy);
      ctx.lineTo(ox + stepX, oy + stepY * 0.5);
      ctx.lineTo(ox + stepX * 0.75, oy + stepY);
      ctx.lineTo(ox + stepX * 0.25, oy + stepY);
      ctx.lineTo(ox, oy + stepY * 0.5);
      ctx.closePath();
      ctx.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1.5);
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
  readonly grilleTex: THREE.CanvasTexture;

  readonly rubberMat: THREE.MeshStandardMaterial;
  readonly leatherMat: THREE.MeshStandardMaterial;
  readonly darkTrimMat: THREE.MeshStandardMaterial;
  readonly glossBlackMat: THREE.MeshPhysicalMaterial;
  readonly wheelWellMat: THREE.MeshStandardMaterial;
  readonly grilleMeshMat: THREE.MeshStandardMaterial;
  readonly skidSilverMat: THREE.MeshStandardMaterial;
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
  readonly drlWhiteMat: THREE.MeshStandardMaterial;
  readonly tailHousingMat: THREE.MeshStandardMaterial;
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
    this.grilleTex = createGrilleMeshTexture();
    this.grilleTex.anisotropy = aniso;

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

    this.glossBlackMat = new THREE.MeshPhysicalMaterial({
      color: '#0d1118',
      roughness: 0.18,
      metalness: 0.32,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.5,
    });

    this.wheelWellMat = new THREE.MeshStandardMaterial({
      color: '#0c0f14',
      roughness: 0.96,
      metalness: 0.02,
      envMapIntensity: 0.25,
      side: THREE.DoubleSide,
    });

    this.grilleMeshMat = new THREE.MeshStandardMaterial({
      map: this.grilleTex,
      color: '#28303c',
      roughness: 0.58,
      metalness: 0.36,
      envMapIntensity: 0.95,
    });

    this.skidSilverMat = new THREE.MeshStandardMaterial({
      color: '#c8d0da',
      metalness: 0.78,
      roughness: 0.34,
      envMapIntensity: 1.4,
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

    this.drlWhiteMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#e0f2fe',
      emissiveIntensity: 1.75,
      roughness: 0.1,
      metalness: 0.08,
    });

    this.tailHousingMat = new THREE.MeshStandardMaterial({
      color: '#3b090c',
      roughness: 0.14,
      metalness: 0.18,
      envMapIntensity: 1.2,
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
      this.glossBlackMat,
      this.wheelWellMat,
      this.grilleMeshMat,
      this.skidSilverMat,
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
      this.drlWhiteMat,
      this.tailHousingMat,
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
    this.grilleTex.dispose();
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
 * dark barrel, two-tone machined alloy spokes, center cap, brake disc & stationary caliper).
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
  const shoulderGeo = new THREE.TorusGeometry(radius * 0.85, width * 0.145, 8, 24);
  const shOut = new THREE.Mesh(shoulderGeo, lib.rubberMat);
  shOut.position.z = width * 0.36;
  const shIn = shOut.clone();
  shIn.position.z = -width * 0.36;
  wheelMesh.add(shOut, shIn);

  // Outer metallic rim dish + inner dark barrel
  const rimR = radius * 0.66;
  const dishGeo = new THREE.CylinderGeometry(rimR, rimR, width * 0.86, 20, 1, true);
  dishGeo.rotateX(Math.PI / 2);
  wheelMesh.add(new THREE.Mesh(dishGeo, lib.alloyDarkMat));

  const barrelBack = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.94, rimR * 0.94, width * 0.62, 16).rotateX(Math.PI / 2),
    lib.darkTrimMat
  );
  wheelMesh.add(barrelBack);

  // Machined silver outer alloy lip ring on both faces
  const lipGeo = new THREE.TorusGeometry(rimR * 0.96, 0.022, 6, 22);
  const lipA = new THREE.Mesh(lipGeo, rimMat);
  lipA.position.z = width * 0.445;
  const lipB = lipA.clone();
  lipB.position.z = -width * 0.445;
  wheelMesh.add(lipA, lipB);

  // Two-tone twin-blade machined alloy spokes (signature Toyota Avanza/Veloz/Zenix/Fortuner look)
  const darkPocketGeo = new THREE.BoxGeometry(0.056, rimR * 0.9, 0.036);
  const machinedBladeGeo = new THREE.BoxGeometry(0.032, rimR * 0.88, 0.048);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const spDark = new THREE.Mesh(darkPocketGeo, lib.alloyDarkMat);
    spDark.position.set(Math.cos(a) * rimR * 0.47, Math.sin(a) * rimR * 0.47, width * 0.395);
    spDark.rotation.z = a + Math.PI / 2;

    const spFace = new THREE.Mesh(machinedBladeGeo, lib.alloySilverMat);
    spFace.position.set(Math.cos(a + 0.06) * rimR * 0.47, Math.sin(a + 0.06) * rimR * 0.47, width * 0.415);
    spFace.rotation.z = a + Math.PI / 2 + 0.08;

    const spDarkIn = spDark.clone();
    spDarkIn.position.z = -width * 0.395;
    const spFaceIn = spFace.clone();
    spFaceIn.position.z = -width * 0.415;
    wheelMesh.add(spDark, spFace, spDarkIn, spFaceIn);
  }

  // Center chrome lug hub cap
  const hubGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.19, width * 0.95, 12);
  hubGeo.rotateX(Math.PI / 2);
  wheelMesh.add(new THREE.Mesh(hubGeo, lib.chromeMat));

  // Ventilated brake rotor disc mounted inside
  const rotorGeo = new THREE.CylinderGeometry(radius * 0.49, radius * 0.49, 0.032, 18);
  rotorGeo.rotateX(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, lib.discBrakeMat);
  rotor.position.z = 0;
  wheelMesh.add(rotor);

  // Stationary caliper returned separately so it doesn't spin with the wheel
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
 * Builds a realistic multi-part 4-wheel car modeled after the Indonesian Toyota lineup:
 * - True rounded wheel-well cutouts + dark recessed inner arch liners
 * - Separate tapered upper greenhouse cabin with A/B/C/D pillars & floating-roof D-pillar trim
 * - Brand-signature honeycomb trapezoidal grilles, chrome wing crossbars, LED DRL blades & skid plates
 * - Two-tone machined alloy wheels, brake calipers, mirrors, roof rails, spoilers, and Indramayu plates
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

  // Map existing VehicleKind entries to crisp Indonesian Toyota reference silhouettes
  const isPolisi = kind === 'polisi';
  const isSportCoupe = kind === 'byd'; // GR Supra / GR 86 / Seal EV low-slung sleek stance
  const isAgya = kind === 'agya'; // Toyota Agya GR compact sporty hatchback
  const isJazz = kind === 'jazz' || kind === 'hatchback'; // Toyota Yaris / Yaris Cross wedge hatch
  const isAvanza = kind === 'avanza' || kind === 'mpv' || kind === 'mobil_dinas'; // Avanza / Veloz / Innova Zenix MPV
  const isFortuner = kind === 'fortuner' || kind === 'suv_pejabat'; // Fortuner GR / Land Cruiser SUV
  const isVan = kind === 'operasional' || kind === 'angkot'; // Hiace modern van
  const isPickup = kind === 'pickup'; // Hilux / Hilux Rangga pickup
  const isSedan = kind === 'sedan' || isPolisi; // Vios / Corolla Altis / Camry 3-box sedan
  const isUtility = isVan || isPickup;

  const paintColor = isPolisi ? '#f1f5f9' : isVan && kind === 'operasional' ? '#f8f5ee' : color;
  const bodyMat = lib.getPaintMaterial(paintColor, isUtility);
  const wheelR = isFortuner ? 0.46 : isPickup ? 0.43 : isVan ? 0.39 : isAgya ? 0.32 : isSportCoupe ? 0.35 : 0.36;
  const tireW = isFortuner ? 0.32 : isPickup ? 0.29 : isSportCoupe ? 0.28 : 0.25;
  const halfL = L / 2;
  const halfW = W / 2;
  const wheelX = isVan ? L * 0.335 : isAgya ? L * 0.315 : L * 0.305;
  const wheelZ = halfW - (isFortuner || isPickup ? 0.09 : 0.11);

  const rimMat = isSportCoupe || isFortuner || kind === 'jazz' ? lib.alloyDarkMat : lib.alloySilverMat;
  const caliperHex = isSportCoupe || kind === 'jazz' || isAgya || isFortuner ? '#dc2626' : '#64748b';
  const brakeMat = new THREE.MeshStandardMaterial({
    color: '#991b1b',
    emissive: '#ef4444',
    emissiveIntensity: 0.36,
    roughness: 0.2,
  });

  // Weighty AO underbody shadow + 4 individual tire contact shadows
  addShadowPatch(group, lib, 0, 0, L * 1.12, W * 1.24, 0.108, false);
  for (const sx of [wheelX, -wheelX]) {
    for (const sz of [wheelZ, -wheelZ]) {
      addShadowPatch(group, lib, sx, sz, wheelR * 2.25, tireW * 2.45, 0.112, true);
    }
  }

  // 4 rotating two-tone alloy wheels + stationary calipers + dark recessed inner wheel-well liners + arches
  const archR = wheelR + 0.075;
  const wellGeo = new THREE.CylinderGeometry(archR + 0.02, archR + 0.02, tireW + 0.14, 16, 1, true, 0, Math.PI);
  wellGeo.rotateX(Math.PI / 2);
  wellGeo.rotateZ(Math.PI / 2);
  const archLipGeo = new THREE.TorusGeometry(archR + 0.015, isFortuner || isPickup ? 0.068 : 0.044, 6, 18, Math.PI * 1.02);

  for (const sx of [wheelX, -wheelX]) {
    for (const side of [1, -1] as const) {
      const { wheelPivot, caliper } = createDetailedWheel(
        wheelR,
        tireW,
        isSportCoupe || isAgya ? 5 : isFortuner || isPickup ? 6 : 7,
        lib,
        rimMat,
        caliperHex,
        castShadow
      );
      wheelPivot.position.set(sx, wheelR, side * wheelZ);
      caliper.position.set(sx - wheelR * 0.28, wheelR + 0.05, side * (wheelZ - 0.02));
      group.add(wheelPivot, caliper);
      wheels.push(wheelPivot);

      // Dark inner wheel-well backing cylinder (stops daylight shining through arches)
      const well = new THREE.Mesh(wellGeo, lib.wheelWellMat);
      well.position.set(sx, wheelR + 0.015, side * (halfW - tireW * 0.72));
      group.add(well);

      // Molded fender arch flare cladding (matte black on Fortuner/Hilux/Yaris Cross, body-color on others)
      const useBlackCladding = isFortuner || isPickup || kind === 'jazz';
      const arch = new THREE.Mesh(archLipGeo, useBlackCladding ? lib.darkTrimMat : bodyMat);
      arch.position.set(sx, wheelR + 0.02, side * (halfW - 0.025));
      arch.rotation.z = -0.01;
      group.add(arch);
    }
  }

  // Sill / ground clearance & archetype geometry parameters
  const sillY = wheelR * (isFortuner || isPickup ? 0.68 : isSportCoupe ? 0.44 : 0.54);
  const archCy = Math.max(wheelR * 0.96, sillY + 0.02);

  // Dimensions controlling lower body beltline and upper tapered cabin greenhouse
  let beltY = sillY + 0.58;
  let hoodTipY = sillY + 0.46;
  let hoodBackX = halfL * 0.44;
  let cowlY = beltY;
  let rearTopY = beltY + 0.04;
  let rearTipY = sillY + 0.42;
  let roofTopY = beltY + 0.62;
  let cabFrontBotX = halfL * 0.44;
  let cabFrontTopX = halfL * 0.14;
  let cabRearTopX = -halfL * 0.72;
  let cabRearBotX = -halfL * 0.9;
  let hasFloatingDPillar = false;
  let hasCargoBed = false;
  let hasRoofSpoiler = false;
  let hasRoofRails = false;
  let grilleH = 0.24;
  let grilleW = W * 0.58;
  let grilleY = sillY + 0.26;
  let noseSlope = 0.06;

  if (isFortuner) {
    // Toyota Fortuner GR / Land Cruiser: commanding upright stance, tall flat hood, big grille
    beltY = sillY + 0.84;
    hoodTipY = sillY + 0.76;
    hoodBackX = halfL * 0.34;
    cowlY = beltY + 0.03;
    rearTopY = beltY + 0.06;
    rearTipY = sillY + 0.72;
    roofTopY = beltY + 0.72;
    cabFrontBotX = halfL * 0.35;
    cabFrontTopX = halfL * 0.10;
    cabRearTopX = -halfL * 0.78;
    cabRearBotX = -halfL * 0.94;
    hasFloatingDPillar = true;
    hasRoofSpoiler = true;
    hasRoofRails = true;
    grilleH = 0.42;
    grilleW = W * 0.54;
    grilleY = sillY + 0.44;
    noseSlope = 0.04;
  } else if (isPickup) {
    // Toyota Hilux / Hilux Rangga: muscular cab, tall hood, open recessed cargo bed
    beltY = sillY + 0.72;
    hoodTipY = sillY + 0.66;
    hoodBackX = halfL * 0.46;
    cowlY = beltY + 0.02;
    rearTopY = beltY - 0.02;
    rearTipY = sillY + 0.62;
    roofTopY = beltY + 0.66;
    cabFrontBotX = halfL * 0.46;
    cabFrontTopX = halfL * 0.22;
    cabRearTopX = -halfL * 0.08;
    cabRearBotX = -halfL * 0.10;
    hasCargoBed = true;
    grilleH = 0.38;
    grilleW = W * 0.56;
    grilleY = sillY + 0.40;
    noseSlope = 0.04;
  } else if (isVan) {
    // Toyota Hiace modern cab-forward van: sleek short nose, long high boxy greenhouse
    beltY = sillY + 0.72;
    hoodTipY = sillY + 0.60;
    hoodBackX = halfL * 0.76;
    cowlY = beltY + 0.02;
    rearTopY = beltY + 0.02;
    rearTipY = sillY + 0.66;
    roofTopY = beltY + 0.88;
    cabFrontBotX = halfL * 0.78;
    cabFrontTopX = halfL * 0.56;
    cabRearTopX = -halfL * 0.94;
    cabRearBotX = -halfL * 0.98;
    hasFloatingDPillar = true;
    grilleH = 0.30;
    grilleW = W * 0.62;
    grilleY = sillY + 0.34;
    noseSlope = 0.05;
  } else if (isAvanza) {
    // Toyota Avanza / Veloz / Innova Zenix: sleek modern 3-row MPV
    beltY = sillY + 0.66;
    hoodTipY = sillY + 0.56;
    hoodBackX = halfL * 0.44;
    cowlY = beltY + 0.02;
    rearTopY = beltY + 0.04;
    rearTipY = sillY + 0.58;
    roofTopY = beltY + 0.66;
    cabFrontBotX = halfL * 0.46;
    cabFrontTopX = halfL * 0.16;
    cabRearTopX = -halfL * 0.80;
    cabRearBotX = -halfL * 0.94;
    hasFloatingDPillar = true;
    hasRoofSpoiler = true;
    hasRoofRails = kind === 'avanza';
    grilleH = 0.32;
    grilleW = W * 0.62;
    grilleY = sillY + 0.30;
    noseSlope = 0.08;
  } else if (isAgya) {
    // Toyota Agya GR: compact cheeky hatchback, steep short hood, huge black lower grille
    beltY = sillY + 0.56;
    hoodTipY = sillY + 0.46;
    hoodBackX = halfL * 0.42;
    cowlY = beltY + 0.02;
    rearTopY = beltY + 0.04;
    rearTipY = sillY + 0.48;
    roofTopY = beltY + 0.54;
    cabFrontBotX = halfL * 0.44;
    cabFrontTopX = halfL * 0.12;
    cabRearTopX = -halfL * 0.72;
    cabRearBotX = -halfL * 0.92;
    hasRoofSpoiler = true;
    grilleH = 0.28;
    grilleW = W * 0.68;
    grilleY = sillY + 0.24;
    noseSlope = 0.09;
  } else if (isJazz) {
    // Toyota Yaris / Corolla Cross sporty hatchback
    beltY = sillY + 0.58;
    hoodTipY = sillY + 0.48;
    hoodBackX = halfL * 0.42;
    cowlY = beltY + 0.02;
    rearTopY = beltY + 0.06;
    rearTipY = sillY + 0.52;
    roofTopY = beltY + 0.54;
    cabFrontBotX = halfL * 0.44;
    cabFrontTopX = halfL * 0.10;
    cabRearTopX = -halfL * 0.70;
    cabRearBotX = -halfL * 0.90;
    hasFloatingDPillar = true;
    hasRoofSpoiler = true;
    grilleH = 0.28;
    grilleW = W * 0.66;
    grilleY = sillY + 0.26;
    noseSlope = 0.10;
  } else if (isSportCoupe) {
    // GR Supra / GR 86 / BYD Seal EV: wide low-slung fastback coupe silhouette
    beltY = sillY + 0.50;
    hoodTipY = sillY + 0.34;
    hoodBackX = halfL * 0.36;
    cowlY = beltY + 0.01;
    rearTopY = beltY + 0.06;
    rearTipY = sillY + 0.42;
    roofTopY = beltY + 0.48;
    cabFrontBotX = halfL * 0.36;
    cabFrontTopX = halfL * 0.02;
    cabRearTopX = -halfL * 0.44;
    cabRearBotX = -halfL * 0.86;
    grilleH = 0.20;
    grilleW = W * 0.70;
    grilleY = sillY + 0.19;
    noseSlope = 0.14;
  } else {
    // Toyota Vios / Corolla Altis / Camry / Polisi 3-box sedan
    beltY = sillY + 0.56;
    hoodTipY = sillY + 0.44;
    hoodBackX = halfL * 0.42;
    cowlY = beltY + 0.02;
    rearTopY = beltY + 0.03;
    rearTipY = sillY + 0.48;
    roofTopY = beltY + 0.52;
    cabFrontBotX = halfL * 0.42;
    cabFrontTopX = halfL * 0.10;
    cabRearTopX = -halfL * 0.36;
    cabRearBotX = -halfL * 0.68;
    grilleH = 0.26;
    grilleW = W * 0.68;
    grilleY = sillY + 0.23;
    noseSlope = 0.11;
  }

  // Dark underbody chassis pan recessed between axles (zero floating gap)
  const underPan = new THREE.Mesh(
    new THREE.BoxGeometry(L * 0.88, 0.14, W * 0.86),
    lib.darkTrimMat
  );
  underPan.position.set(0, sillY + 0.07, 0);
  group.add(underPan);

  // 1) LOWER BODY extruded from curved side profile WITH REAL SEMI-CIRCULAR WHEEL-WELL ARCH CUTOUTS
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-halfL + 0.06, sillY + 0.04);
  lowerShape.lineTo(-wheelX - archR, sillY);
  lowerShape.absarc(-wheelX, archCy, archR, Math.PI, 0, true);
  lowerShape.lineTo(wheelX - archR, sillY);
  lowerShape.absarc(wheelX, archCy, archR, Math.PI, 0, true);
  lowerShape.lineTo(halfL - 0.06, sillY);
  lowerShape.quadraticCurveTo(halfL + 0.05, sillY + 0.03, halfL + 0.04, sillY + 0.16);
  lowerShape.lineTo(halfL + 0.02, hoodTipY - 0.06);
  lowerShape.quadraticCurveTo(halfL - 0.02, hoodTipY + 0.04, halfL - noseSlope - 0.10, hoodTipY + 0.05);
  lowerShape.quadraticCurveTo((halfL + hoodBackX) * 0.5, (hoodTipY + cowlY) * 0.5 + 0.03, hoodBackX, cowlY);
  if (hasCargoBed) {
    lowerShape.lineTo(-halfL * 0.06, beltY);
    lowerShape.lineTo(-halfL * 0.10, rearTopY);
    lowerShape.lineTo(-halfL + 0.05, rearTopY);
  } else {
    lowerShape.lineTo(-halfL * 0.72, rearTopY);
    lowerShape.quadraticCurveTo(-halfL + 0.04, rearTopY - 0.02, -halfL, rearTipY);
  }
  lowerShape.lineTo(-halfL - 0.02, sillY + 0.16);
  lowerShape.quadraticCurveTo(-halfL, sillY + 0.05, -halfL + 0.06, sillY + 0.04);
  lowerShape.closePath();

  const lowerBevel = 0.085;
  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: Math.max(0.2, W - lowerBevel * 2),
    bevelEnabled: true,
    bevelThickness: lowerBevel,
    bevelSize: lowerBevel * 0.72,
    bevelSegments: 3,
    curveSegments: 10,
  });
  lowerGeo.translate(0, 0, -(W - lowerBevel * 2) / 2);
  lowerGeo.computeVertexNormals();
  const lowerBody = new THREE.Mesh(lowerGeo, bodyMat);
  lowerBody.castShadow = castShadow;
  lowerBody.receiveShadow = castShadow;
  group.add(lowerBody);

  // Subtle sculpted hood character power-lines (Toyota hood creases)
  if (!isVan) {
    const hoodLen = Math.max(0.4, halfL - hoodBackX - 0.18);
    const hoodMidX = (halfL - 0.14 + hoodBackX) * 0.5;
    const hoodMidY = (hoodTipY + cowlY) * 0.5 + 0.07;
    const hoodPitch = Math.atan2(hoodTipY - cowlY, halfL - hoodBackX - 0.14);
    for (const side of [-1, 1] as const) {
      const crease = new THREE.Mesh(
        new THREE.BoxGeometry(hoodLen, 0.035, isFortuner ? 0.18 : 0.08),
        bodyMat
      );
      crease.position.set(hoodMidX, hoodMidY, side * W * (isFortuner ? 0.25 : 0.28));
      crease.rotation.z = hoodPitch;
      group.add(crease);
    }
  }

  // Police navy stripe / Angkot amber stripe / Operasional accent wrapping along body sides
  if (isPolisi || isVan) {
    const stripeHex = isPolisi ? '#1e3a8a' : kind === 'angkot' ? '#f59e0b' : color;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(L * 0.96, isPolisi ? 0.20 : 0.15, W + 0.035),
      lib.getPaintMaterial(stripeHex, false)
    );
    stripe.position.set(0, sillY + (isPolisi ? 0.36 : 0.38), 0);
    group.add(stripe);
  }

  // 2) TAPERED UPPER CABIN GREENHOUSE (narrower than beltline for realistic automotive shoulder curve)
  const cabW = W * (isVan ? 0.90 : isFortuner ? 0.87 : isSportCoupe ? 0.80 : 0.84);
  const cabShape = new THREE.Shape();
  cabShape.moveTo(cabRearBotX, beltY - 0.04);
  cabShape.lineTo(cabFrontBotX, beltY - 0.04);
  cabShape.quadraticCurveTo(cabFrontBotX - 0.08, (beltY + roofTopY) * 0.54, cabFrontTopX, roofTopY);
  if (isSportCoupe) {
    cabShape.quadraticCurveTo((cabFrontTopX + cabRearTopX) * 0.5, roofTopY + 0.06, cabRearTopX, roofTopY - 0.02);
  } else {
    cabShape.lineTo(cabRearTopX, roofTopY);
  }
  cabShape.quadraticCurveTo((cabRearTopX + cabRearBotX) * 0.5, (beltY + roofTopY) * 0.58, cabRearBotX, beltY - 0.04);
  cabShape.closePath();

  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: Math.max(0.2, cabW - 0.12),
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.045,
    bevelSegments: 2,
    curveSegments: 8,
  });
  cabGeo.translate(0, 0, -(cabW - 0.12) / 2);
  cabGeo.computeVertexNormals();
  // Tinted glass core gives flush glossy wraparound side windows without boxy overhang
  const glassCore = new THREE.Mesh(cabGeo, lib.glassTintMat);
  glassCore.castShadow = castShadow;
  group.add(glassCore);

  // Dark stitched leather interior silhouette visible through windshield/windows
  const seatRow = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.36, cabW * 0.72),
    lib.leatherMat
  );
  seatRow.position.set(cabFrontTopX - 0.28, beltY + 0.22, 0);
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.18, cabW * 0.80),
    lib.leatherMat
  );
  dash.position.set(cabFrontBotX - 0.20, beltY + 0.12, 0);
  group.add(seatRow, dash);

  // Sculpted painted roof cap (two-tone gloss black on Yaris/Jazz RS sporty trim!)
  const roofLen = Math.max(0.5, cabFrontTopX - cabRearTopX + 0.06);
  const roofMidX = (cabFrontTopX + cabRearTopX) * 0.5;
  const roofMat = kind === 'jazz' || isSportCoupe ? lib.glossBlackMat : bodyMat;
  const roofCap = new THREE.Mesh(
    new THREE.BoxGeometry(roofLen, 0.085, cabW * 0.94),
    roofMat
  );
  roofCap.position.set(roofMidX, roofTopY + 0.025, 0);
  roofCap.castShadow = castShadow;
  group.add(roofCap);

  // Crisp A, B, C & D pillars bordering the greenhouse glass (creates authentic Toyota floating-roof profile)
  const addSlopedPillar = (
    xBot: number,
    yBot: number,
    xTop: number,
    yTop: number,
    thick: number,
    mat: THREE.Material
  ) => {
    const dx = xTop - xBot;
    const dy = yTop - yBot;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(-dx, dy);
    for (const side of [-1, 1] as const) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(thick, len, 0.05), mat);
      p.position.set((xBot + xTop) * 0.5, (yBot + yTop) * 0.5, side * (cabW * 0.495));
      p.rotation.z = angle;
      group.add(p);
    }
  };
  // A-pillar (painted or gloss black)
  addSlopedPillar(cabFrontBotX - 0.03, beltY - 0.01, cabFrontTopX + 0.01, roofTopY + 0.01, 0.075, bodyMat);
  // B-pillar (piano black blackout!)
  const bPillarX = cabFrontTopX - Math.min(0.85, roofLen * 0.42);
  addSlopedPillar(bPillarX, beltY, bPillarX - 0.04, roofTopY, 0.08, lib.glossBlackMat);
  // C-pillar (body-colored on sedan/pickup, piano-black floating look on Avanza/Fortuner/Van/Yaris)
  if (!isPickup) {
    const cMat = hasFloatingDPillar ? lib.glossBlackMat : bodyMat;
    const cBotX = hasFloatingDPillar ? (cabRearBotX + bPillarX) * 0.5 : cabRearBotX + 0.08;
    const cTopX = hasFloatingDPillar ? (cabRearTopX + bPillarX) * 0.5 - 0.06 : cabRearTopX + 0.04;
    addSlopedPillar(cBotX, beltY, cTopX, roofTopY, hasFloatingDPillar ? 0.09 : 0.14, cMat);
  }
  // Rear D-pillar trim
  if (hasFloatingDPillar) {
    addSlopedPillar(cabRearBotX + 0.04, beltY, cabRearTopX + 0.04, roofTopY, 0.11, lib.glossBlackMat);
  } else if (isPickup) {
    addSlopedPillar(cabRearBotX + 0.03, beltY, cabRearTopX + 0.03, roofTopY, 0.10, bodyMat);
  }

  // Windshield wipers resting cleanly at cowl base
  for (const wzOff of [-cabW * 0.20, cabW * 0.18]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, cabW * 0.36), lib.darkTrimMat);
    wiper.position.set(cabFrontBotX - 0.01, beltY + 0.05, wzOff);
    wiper.rotation.y = 0.12;
    group.add(wiper);
  }

  // Chrome window beltline trim (signature Camry / Vios / Veloz / Fortuner luxury read)
  if (isAvanza || isFortuner || isSedan) {
    for (const side of [-1, 1] as const) {
      const beltChrome = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.6, cabFrontBotX - cabRearBotX - 0.18), 0.026, 0.03),
        lib.chromeMat
      );
      beltChrome.position.set((cabFrontBotX + cabRearBotX) * 0.5, beltY + 0.01, side * (cabW * 0.505));
      group.add(beltChrome);
    }
  }

  // 3) BRAND-SIGNATURE TOYOTA FRONT FASCIA (honeycomb trapezoidal grille, chrome wing, LED DRL headlamps, emblem, skid plate)
  const frontX = halfL + 0.04;
  // Sculpted lower chin / bumper valance
  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.18, W * 0.99),
    isFortuner || isPickup ? lib.darkTrimMat : bodyMat
  );
  frontBumper.position.set(frontX - 0.02, sillY + 0.10, 0);
  group.add(frontBumper);

  // Main wide trapezoidal honeycomb radiator grille
  const grilleMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, grilleH, grilleW),
    lib.grilleMeshMat
  );
  grilleMesh.position.set(frontX + 0.03, grilleY, 0);
  group.add(grilleMesh);

  // Gloss black grille surround frame
  const gTopFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.032, grilleW + 0.06),
    isFortuner || isVan ? lib.chromeMat : lib.glossBlackMat
  );
  gTopFrame.position.set(frontX + 0.035, grilleY + grilleH * 0.5, 0);
  const gBotFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.026, grilleW + 0.04),
    lib.glossBlackMat
  );
  gBotFrame.position.set(frontX + 0.035, grilleY - grilleH * 0.5, 0);
  group.add(gTopFrame, gBotFrame);

  // Horizontal chrome slats (Fortuner / Hilux / Avanza / Veloz / Hiace signature)
  if (!isSportCoupe) {
    const slatCount = isFortuner || isPickup ? 2 : isVan ? 2 : isAvanza ? 2 : 1;
    for (let i = 0; i < slatCount; i++) {
      const sy = grilleY + (i === 0 ? grilleH * 0.22 : -grilleH * 0.08);
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(0.078, isFortuner || isPickup ? 0.038 : 0.024, grilleW * 0.94),
        isAgya ? lib.glossBlackMat : lib.chromeMat
      );
      slat.position.set(frontX + 0.036, sy, 0);
      group.add(slat);
    }
  }

  // Silver lower skid plate (Fortuner / Hilux / Avanza / Veloz) or sporty dark chin splitter
  if (isFortuner || isPickup || isAvanza) {
    const skid = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, grilleW * 0.84),
      lib.skidSilverMat
    );
    skid.position.set(frontX + 0.04, sillY + 0.055, 0);
    group.add(skid);
  } else {
    const splitter = new THREE.Mesh(
      new THREE.BoxGeometry(0.10, 0.04, W * 0.96),
      lib.glossBlackMat
    );
    splitter.position.set(frontX + 0.03, sillY + 0.03, 0);
    group.add(splitter);
  }

  // Metallic center emblem oval badge
  const emblemY = grilleY + grilleH * 0.34;
  const emblem = new THREE.Mesh(
    new THREE.TorusGeometry(0.052, 0.015, 6, 14).rotateY(Math.PI / 2),
    lib.chromeMat
  );
  emblem.scale.set(1, 0.72, 1.15);
  emblem.position.set(frontX + 0.078, emblemY, 0);
  group.add(emblem);

  // Sleek swept-back LED projector headlights + DRL blades + corner fog-light bezels
  const hlY = isSportCoupe ? hoodTipY - 0.02 : grilleY + grilleH * 0.44;
  if (isSportCoupe) {
    // Full-width crisp LED signature bar for BYD / futuristic EV sport feel
    const evFront = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, W * 0.88), lib.drlWhiteMat);
    evFront.position.set(frontX + 0.03, hlY + 0.02, 0);
    group.add(evFront);
    for (const side of [-1, 1] as const) {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.28), lib.glossBlackMat);
      intake.position.set(frontX + 0.04, sillY + 0.18, side * (halfW - 0.24));
      group.add(intake);
    }
  } else {
    for (const side of [-1, 1] as const) {
      const hlPod = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.44), lib.glossBlackMat);
      hlPod.position.set(frontX + 0.01, hlY, side * (halfW - 0.29));
      hlPod.rotation.y = side * -0.14;

      const hlProj = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 0.30), lib.headlightMat);
      hlProj.position.set(frontX + 0.045, hlY + 0.01, side * (halfW - 0.28));
      hlProj.rotation.y = side * -0.14;

      const drlBlade = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.024, 0.38), lib.drlWhiteMat);
      drlBlade.position.set(frontX + 0.048, hlY - 0.042, side * (halfW - 0.29));
      drlBlade.rotation.y = side * -0.14;

      // Recessed corner fog-light bezel + amber fog lamp
      const fogBezel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.20), lib.glossBlackMat);
      fogBezel.position.set(frontX + 0.035, sillY + 0.18, side * (halfW - 0.20));
      const fogLens = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.055, 0.09), lib.amberMat);
      fogLens.position.set(frontX + 0.04, sillY + 0.16, side * (halfW - 0.20));

      group.add(hlPod, hlProj, drlBlade, fogBezel, fogLens);
    }
  }

  // 4) REAR TAILGATE, SMOKED WRAPAROUND L-SHAPED TAILLIGHTS, DIFFUSER & EXHAUSTS
  const rearX = -halfL - 0.03;
  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.18, W * 0.99),
    lib.darkTrimMat
  );
  rearBumper.position.set(rearX + 0.02, sillY + 0.10, 0);
  group.add(rearBumper);

  const rearLightY = isVan ? sillY + 0.60 : isFortuner || isAvanza ? beltY - 0.08 : rearTipY - 0.04;
  if (isSportCoupe) {
    const evRear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.075, W * 0.88), brakeMat);
    evRear.position.set(rearX - 0.02, rearLightY, 0);
    group.add(evRear);
  } else {
    for (const side of [-1, 1] as const) {
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, isVan ? 0.34 : 0.13, 0.44),
        lib.tailHousingMat
      );
      housing.position.set(rearX, rearLightY, side * (halfW - 0.27));
      const ledStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.085, isVan ? 0.26 : 0.065, 0.38),
        brakeMat
      );
      ledStrip.position.set(rearX - 0.008, rearLightY + 0.015, side * (halfW - 0.27));
      group.add(housing, ledStrip);
    }
    // Chrome tailgate garnish connecting both taillights (Avanza/Veloz/Fortuner/Sedan)
    if (isAvanza || isFortuner || isSedan) {
      const rearBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.032, W * 0.56),
        lib.chromeMat
      );
      rearBar.position.set(rearX - 0.025, rearLightY + 0.02, 0);
      group.add(rearBar);
    }
  }

  // Rear diffuser / skid accent + dual or single chrome exhaust tips
  if (isFortuner || isPickup || isAvanza) {
    const rSkid = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, W * 0.62), lib.skidSilverMat);
    rSkid.position.set(rearX - 0.035, sillY + 0.055, 0);
    group.add(rSkid);
  }

  // Side lower trim cladding, running boards (Fortuner/Hilux), door handles & exhaust tips
  for (const side of [-1, 1] as const) {
    // Painted / dark side sill skirt connecting wheel wells
    const sideSkirt = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.6, wheelX * 2 - archR * 1.9), isFortuner || isPickup ? 0.09 : 0.07, 0.07),
      isFortuner || isPickup ? lib.darkTrimMat : bodyMat
    );
    sideSkirt.position.set(0, sillY + 0.05, side * (halfW + 0.01));
    group.add(sideSkirt);

    // Silver aluminum running boards / footsteps on Fortuner SUV & Hilux Pickup
    if (isFortuner || isPickup) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.6, wheelX * 2 - archR * 1.9), 0.045, 0.14),
        lib.skidSilverMat
      );
      step.position.set(0, sillY - 0.01, side * (halfW + 0.05));
      group.add(step);
    }

    // Sliding door rail crease for Hiace van / Angkot
    if (isVan) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(L * 0.34, 0.028, 0.03),
        lib.darkTrimMat
      );
      rail.position.set(-L * 0.18, beltY - 0.08, side * (halfW + 0.012));
      group.add(rail);
    }

    // Crisp side door handles
    const handleMat = isFortuner || isAvanza || isSedan ? lib.chromeMat : lib.darkTrimMat;
    const handleF = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.036, 0.035), handleMat);
    handleF.position.set(cabFrontBotX - 0.68, beltY - 0.10, side * (halfW + 0.014));
    group.add(handleF);
    if (!isPickup && !isSportCoupe) {
      const handleR = handleF.clone();
      handleR.position.x = cabFrontBotX - 1.56;
      group.add(handleR);
    }

    // Chrome exhaust tips (hidden on EV sport, dual on Fortuner/Jazz/Sedan)
    if (!isSportCoupe && (side === 1 || isFortuner || kind === 'jazz' || isSedan)) {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.18, 10).rotateZ(Math.PI / 2),
        lib.chromeMat
      );
      pipe.position.set(rearX - 0.04, sillY + 0.08, side * (halfW * 0.58));
      group.add(pipe);
    }
  }

  // 5) PICKUP CARGO BED, SPORT ROLL-BAR & FREIGHT CRATE (Toyota Hilux / Rangga)
  if (isPickup) {
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(L * 0.42, 0.18, W * 0.84),
      lib.darkTrimMat
    );
    bed.position.set(-L * 0.25, beltY - 0.06, 0);
    group.add(bed);

    // Matte-black sport roll-bar behind the cab
    for (const side of [-1, 1] as const) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.56, 8), lib.darkTrimMat);
      post.position.set(-halfL * 0.12, beltY + 0.26, side * (W * 0.38));
      const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.68, 8), lib.darkTrimMat);
      brace.position.set(-halfL * 0.30, beltY + 0.22, side * (W * 0.38));
      brace.rotation.z = 0.68;
      group.add(post, brace);
    }
    const crossBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, W * 0.78, 8).rotateX(Math.PI / 2),
      lib.darkTrimMat
    );
    crossBar.position.set(-halfL * 0.12, beltY + 0.53, 0);
    group.add(crossBar);

    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.52, 0.98),
      new THREE.MeshStandardMaterial({ color: '#c48335', roughness: 0.86 })
    );
    crate.position.set(-L * 0.28, beltY + 0.24, 0);
    crate.castShadow = castShadow;
    group.add(crate);
  }

  // 6) ROOF SPOILER, ROOF RAILS, SHARK-FIN ANTENNA & STALKED SIDE MIRRORS
  if (hasRoofSpoiler) {
    const spoiler = new THREE.Mesh(
      new THREE.BoxGeometry(kind === 'jazz' || isAgya ? 0.32 : 0.22, 0.06, cabW * 0.90),
      kind === 'jazz' || isAgya ? lib.glossBlackMat : bodyMat
    );
    spoiler.position.set(cabRearTopX - 0.08, roofTopY + 0.055, 0);
    group.add(spoiler);
  }
  if (hasRoofRails) {
    for (const side of [-1, 1] as const) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(roofLen * 0.74, 0.055, 0.06),
        lib.skidSilverMat
      );
      rail.position.set(roofMidX - 0.08, roofTopY + 0.085, side * (cabW * 0.38));
      group.add(rail);
    }
  }
  const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.14, 4), lib.glossBlackMat);
  antenna.position.set(cabRearTopX + 0.28, roofTopY + 0.10, 0);
  group.add(antenna);

  // Aerodynamic side mirrors with turn-signal strip & reflective glass
  for (const side of [-1, 1] as const) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.14), lib.darkTrimMat);
    arm.position.set(cabFrontBotX - 0.14, beltY + 0.08, side * (halfW - 0.02));
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.12, 0.20),
      isVan ? lib.darkTrimMat : isFortuner ? lib.chromeMat : bodyMat
    );
    cap.position.set(cabFrontBotX - 0.15, beltY + 0.10, side * (halfW + 0.09));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.085), lib.mirrorGlassMat);
    face.position.set(cabFrontBotX - 0.228, beltY + 0.10, side * (halfW + 0.09));
    face.rotation.y = -Math.PI / 2;
    group.add(arm, cap, face);
  }

  // Front & rear Indramayu license plates
  const plateMat = isPolisi ? lib.platePoliceMat : isOfficial ? lib.plateOfficialMat : lib.plateCivilMat;
  const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.54), plateMat);
  plateF.position.set(frontX + 0.075, sillY + 0.12, 0);
  const plateR = plateF.clone();
  plateR.position.set(rearX - 0.04, isVan ? sillY + 0.42 : sillY + 0.20, 0);
  group.add(plateF, plateR);

  // Police & official flashing roof beacon bar
  let beaconLeft: THREE.Mesh | undefined;
  let beaconRight: THREE.Mesh | undefined;
  if (isOfficial || isPolisi) {
    const bx = isVan ? 0.42 : roofMidX + 0.05;
    const barMount = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.94), lib.darkTrimMat);
    barMount.position.set(bx, roofTopY + 0.08, 0);
    beaconLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.14, 0.42),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    beaconLeft.position.set(bx, roofTopY + 0.16, -0.25);
    beaconRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.14, 0.42),
      new THREE.MeshBasicMaterial({ color: '#ef4444' })
    );
    beaconRight.position.set(bx, roofTopY + 0.16, 0.25);
    group.add(barMount, beaconLeft, beaconRight);
  }

  return { group, wheels, beaconLeft, beaconRight, brakeMat };
}
