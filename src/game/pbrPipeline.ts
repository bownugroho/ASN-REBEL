import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * Bundled photorealistic Indramayu street & sky assets generated for this project.
 * Using `new URL(..., import.meta.url).href` keeps assets bundled in both Vite dev & build.
 */
export const INDRAMAYU_PBR_URLS = {
  skyEquirect: new URL('../assets/images/indramayu_sky_hdri_1798428394945.jpg', import.meta.url).href,
  asphaltAlbedo: new URL('../assets/images/indramayu_asphalt_photo_1798428395318.jpg', import.meta.url).href,
  sidewalkAlbedo: new URL('../assets/images/indramayu_sidewalk_photo_1798428393789.jpg', import.meta.url).href,
  rukoFacadeAlbedo: new URL('../assets/images/indramayu_ruko_facade_1798428394664.jpg', import.meta.url).href,
} as const;

/**
 * Drop-in reference guide if you want to swap in your own scanned photos or .hdr/.exr skybox.
 * Place custom files in `public/assets/pbr/` and point `INDRAMAYU_PBR_URLS` to them.
 * (No automatic fetch is issued for these paths at runtime, avoiding 404 console errors.)
 */
export const CUSTOM_PBR_DROP_IN_GUIDE = {
  directory: 'public/assets/pbr/',
  files: [
    'indramayu_sky.hdr (or .jpg equirectangular 2:1)',
    'asphalt_albedo.jpg / asphalt_normal.jpg / asphalt_roughness.jpg / asphalt_ao.jpg',
    'sidewalk_albedo.jpg / sidewalk_normal.jpg / sidewalk_roughness.jpg / sidewalk_ao.jpg',
    'ruko_facade_albedo.jpg / ruko_facade_normal.jpg / ruko_facade_roughness.jpg / ruko_facade_ao.jpg',
  ],
} as const;

export interface PbrMapSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
  dispose: () => void;
}

interface DeriveOptions {
  size?: number;
  normalStrength?: number;
  minRoughness?: number;
  maxRoughness?: number;
  aoStrength?: number;
  /** Optional dark-moisture mask boost for damp asphalt puddles */
  dampPuddleBoost?: boolean;
  /** Optional tint multiply color in RGB hex */
  tintHex?: string;
  /** Tile repeat */
  repeatX?: number;
  repeatY?: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Generates seamless Sobel Normal, calibrated Roughness, and micro-AO textures
 * directly from a source albedo canvas so every PBR channel aligns pixel-for-pixel.
 */
export function derivePbrMapsFromCanvas(
  albedoCanvas: HTMLCanvasElement,
  anisotropy: number,
  opts: DeriveOptions = {}
): PbrMapSet {
  const w = albedoCanvas.width;
  const h = albedoCanvas.height;
  const normalStrength = opts.normalStrength ?? 2.6;
  const minR = opts.minRoughness ?? 0.45;
  const maxR = opts.maxRoughness ?? 0.92;
  const aoStrength = opts.aoStrength ?? 0.65;
  const dampBoost = opts.dampPuddleBoost ?? false;
  const repX = opts.repeatX ?? 1;
  const repY = opts.repeatY ?? 1;

  const srcCtx = albedoCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h);
  const src = srcData.data;

  // Luminance height field
  const luma = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    luma[i] = (0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2]) / 255;
  }

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(w, h);
  const nOut = nImg.data;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(w, h);
  const rOut = rImg.data;

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = w;
  aoCanvas.height = h;
  const aCtx = aoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(w, h);
  const aOut = aImg.data;

  const sampleH = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return luma[wy * w + wx];
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      const lum = luma[idx];

      // 3x3 Sobel normal gradient (seamless wrap)
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * normalStrength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * normalStrength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      nOut[p] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      nOut[p + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      nOut[p + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      nOut[p + 3] = 255;

      // Roughness: dark damp spots get glossier when dampPuddleBoost is enabled
      const localAvg = (tl + t + tr + l + lum + r + bl + b + br) / 9;
      let rough = THREE.MathUtils.lerp(minR, maxR, clamp01(0.32 + lum * 0.72));
      if (dampBoost) {
        // Organic darker asphalt moisture patches become satin/glossy to catch sunlight & sky
        const wetness = clamp01((0.26 - localAvg) / 0.14);
        rough = THREE.MathUtils.lerp(rough, 0.14, wetness * 0.85);
      }
      const rByte = Math.round(clamp01(rough) * 255);
      rOut[p] = rByte;
      rOut[p + 1] = rByte;
      rOut[p + 2] = rByte;
      rOut[p + 3] = 255;

      // Micro-AO: crevices darker than neighborhood get contact shading
      const cavity = clamp01((localAvg - lum) * 3.4);
      const aoVal = clamp01(1.0 - (cavity * 0.7 + (1.0 - localAvg) * 0.3) * aoStrength);
      const aByte = Math.round(aoVal * 255);
      aOut[p] = aByte;
      aOut[p + 1] = aByte;
      aOut[p + 2] = aByte;
      aOut[p + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  const configureTex = (canvas: HTMLCanvasElement, isSrgb: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.anisotropy = Math.min(4, anisotropy);
    tex.channel = 0; // Works directly with default UVs across all Three.js geometries
    tex.needsUpdate = true;
    return tex;
  };

  const map = configureTex(albedoCanvas, true);
  const normalMap = configureTex(normalCanvas, false);
  const roughnessMap = configureTex(roughCanvas, false);
  const aoMap = configureTex(aoCanvas, false);

  return {
    map,
    normalMap,
    roughnessMap,
    aoMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
      aoMap.dispose();
    },
  };
}

/**
 * Helper to load a photo URL and copy its derived PBR maps into an existing PbrMapSet in-place
 * so materials upgrade instantaneously from procedural fallback to real photography with zero pop.
 */
export function upgradePbrSetFromImage(
  url: string,
  target: PbrMapSet,
  anisotropy: number,
  opts: DeriveOptions = {},
  postDraw?: (ctx: CanvasRenderingContext2D, size: number) => void
): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const size = Math.min(512, opts.size ?? 512);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, size, size);

    if (opts.tintHex) {
      const [tr, tg, tb] = hexToRgb(opts.tintHex);
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgb(${tr},${tg},${tb})`;
      ctx.fillRect(0, 0, size, size);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (postDraw) {
      postDraw(ctx, size);
    }

    const derived = derivePbrMapsFromCanvas(c, anisotropy, opts);
    target.map.image = derived.map.image;
    target.normalMap.image = derived.normalMap.image;
    target.roughnessMap.image = derived.roughnessMap.image;
    target.aoMap.image = derived.aoMap.image;
    target.map.needsUpdate = true;
    target.normalMap.needsUpdate = true;
    target.roughnessMap.needsUpdate = true;
    target.aoMap.needsUpdate = true;
    derived.dispose();
  };
  img.src = url;
}

/**
 * Draws weathered Indonesian Indramayu lane markings (faded yellow edge / white dashes & tire dust)
 * onto an asphalt canvas.
 */
export function paintIndramayuRoadMarkings(
  ctx: CanvasRenderingContext2D,
  size: number,
  orient: 'h' | 'v' | 'junction'
): void {
  // Subtle dark rubber tire wear tracks along both wheels of each lane
  ctx.save();
  if (orient === 'h') {
    for (const cy of [0.21, 0.34, 0.66, 0.79]) {
      ctx.fillStyle = 'rgba(14, 16, 22, 0.16)';
      ctx.fillRect(0, size * (cy - 0.03), size, size * 0.06);
    }
  } else if (orient === 'v') {
    for (const cx of [0.21, 0.34, 0.66, 0.79]) {
      ctx.fillStyle = 'rgba(14, 16, 22, 0.16)';
      ctx.fillRect(size * (cx - 0.03), 0, size * 0.06, size);
    }
  }

  // Subtle dusty & damp tropical gutter shading along BOTH road edges
  if (orient === 'h') {
    const gTop = ctx.createLinearGradient(0, 0, 0, size * 0.16);
    gTop.addColorStop(0, 'rgba(122, 108, 86, 0.34)');
    gTop.addColorStop(0.55, 'rgba(34, 36, 32, 0.14)');
    gTop.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gTop;
    ctx.fillRect(0, 0, size, size * 0.16);

    const gBot = ctx.createLinearGradient(0, size, 0, size * 0.84);
    gBot.addColorStop(0, 'rgba(122, 108, 86, 0.32)');
    gBot.addColorStop(0.55, 'rgba(34, 36, 32, 0.14)');
    gBot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gBot;
    ctx.fillRect(0, size * 0.84, size, size * 0.16);
  } else if (orient === 'v') {
    const gLeft = ctx.createLinearGradient(0, 0, size * 0.16, 0);
    gLeft.addColorStop(0, 'rgba(122, 108, 86, 0.34)');
    gLeft.addColorStop(0.55, 'rgba(34, 36, 32, 0.14)');
    gLeft.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gLeft;
    ctx.fillRect(0, 0, size * 0.16, size);

    const gRight = ctx.createLinearGradient(size, 0, size * 0.84, 0);
    gRight.addColorStop(0, 'rgba(122, 108, 86, 0.32)');
    gRight.addColorStop(0.55, 'rgba(34, 36, 32, 0.14)');
    gRight.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gRight;
    ctx.fillRect(size * 0.84, 0, size * 0.16, size);
  }

  if (orient !== 'junction') {
    // Faded white shoulder lines
    ctx.fillStyle = 'rgba(232, 229, 220, 0.72)';
    const edgeOff = Math.round(size * 0.048);
    const edgeW = Math.max(4, Math.round(size * 0.018));
    if (orient === 'h') {
      ctx.fillRect(0, edgeOff, size, edgeW);
      ctx.fillRect(0, size - edgeOff - edgeW, size, edgeW);
    } else {
      ctx.fillRect(edgeOff, 0, edgeW, size);
      ctx.fillRect(size - edgeOff - edgeW, 0, edgeW, size);
    }

    // Faded Indramayu yellow-white dashed centerline
    const dashW = Math.max(8, Math.round(size * 0.042));
    const dashOff = Math.round((size - dashW) / 2);
    ctx.fillStyle = 'rgba(235, 198, 72, 0.80)';
    if (orient === 'h') {
      ctx.fillRect(size * 0.07, dashOff, size * 0.32, dashW);
      ctx.fillRect(size * 0.57, dashOff, size * 0.32, dashW);
    } else {
      ctx.fillRect(dashOff, size * 0.07, dashW, size * 0.32);
      ctx.fillRect(dashOff, size * 0.57, dashW, size * 0.32);
    }

    // Subtle paint wear scuffs breaking up lane markings naturally
    ctx.fillStyle = 'rgba(42, 44, 48, 0.36)';
    for (let i = 0; i < 65; i++) {
      const rx = (i * 79 + 13) % size;
      const ry = (i * 53 + 29) % size;
      ctx.fillRect(rx, ry, 4 + (i % 7), 3 + (i % 5));
    }
  }
  ctx.restore();
}

export function createProceduralAsphaltCanvas(size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, size, size);

  // Coarse aggregate noise
  for (let i = 0; i < 2400; i++) {
    const px = (i * 73 + 17) % size;
    const py = (i * 131 + 41) % size;
    const shade = 34 + (i % 34);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
    ctx.fillRect(px, py, 2, 2);
  }
  // Darker damp patches
  for (let i = 0; i < 8; i++) {
    const px = (i * 97 + 40) % size;
    const py = (i * 61 + 20) % size;
    const rad = 18 + (i % 24);
    const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
    g.addColorStop(0, 'rgba(18,20,24,0.52)');
    g.addColorStop(1, 'rgba(18,20,24,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

export function createProceduralSidewalkCanvas(size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#756b5d';
  ctx.fillRect(0, 0, size, size);
  const step = size / 2;
  const tones = ['#c8bfb0', '#beb4a4', '#cdc4b5', '#b8ae9e'];
  for (let r = 0; r < 2; r++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = tones[(r * 2 + col) % tones.length];
      ctx.fillRect(col * step + 4, r * step + 4, step - 8, step - 8);
    }
  }
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(72,62,48,0.14)' : 'rgba(245,238,225,0.14)';
    ctx.fillRect((i * 59) % size, (i * 97) % size, 2, 2);
  }
  return c;
}

export function createProceduralStuccoCanvas(baseHex = '#ede2cf', size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(110,92,70,0.07)' : 'rgba(255,250,240,0.08)';
    ctx.fillRect((i * 43) % size, (i * 71) % size, 3, 2);
  }
  // Subtle damp rain weathering near bottom
  const g = ctx.createLinearGradient(0, size * 0.62, 0, size);
  g.addColorStop(0, 'rgba(68,62,50,0)');
  g.addColorStop(1, 'rgba(68,62,50,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, size * 0.62, size, size * 0.38);
  return c;
}

export function createProceduralRoofCanvas(baseHex = '#7f241c', size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  const rows = 8;
  const rh = size / rows;
  const cw = size / 8;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    const g = ctx.createLinearGradient(0, y, 0, y + rh);
    g.addColorStop(0, 'rgba(255,220,190,0.12)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.05)');
    g.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, size, rh);
    for (let col = 0; col < 8; col++) {
      const x = col * cw + (r % 2 === 0 ? 0 : cw * 0.5);
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(x % size, y, 3, rh);
    }
  }
  return c;
}

export function createProceduralGrassCanvas(size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4e7c44';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 60; i++) {
    const px = (i * 83) % size;
    const py = (i * 59) % size;
    const rad = 14 + (i % 20);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(116,148,74,0.35)' : i % 3 === 1 ? 'rgba(54,96,46,0.32)' : 'rgba(104,88,62,0.18)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(155,190,98,0.26)' : 'rgba(32,62,28,0.28)';
    ctx.fillRect((i * 41) % size, (i * 79) % size, 2, 5);
  }
  return c;
}

export function createProceduralPavingCanvas(size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#736552';
  ctx.fillRect(0, 0, size, size);
  const rows = 8;
  const cols = 4;
  const bh = size / rows;
  const bw = size / cols;
  const tones = ['#c8ba9f', '#beaf93', '#d0c2a7', '#b6a78b', '#c4b69a'];
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? bw / 2 : 0;
    for (let col = -1; col <= cols; col++) {
      const x = col * bw + offset;
      const y = r * bh;
      ctx.fillStyle = tones[(r * 7 + col * 3 + 10) % tones.length];
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      ctx.fillStyle = 'rgba(255,248,232,0.22)';
      ctx.fillRect(x + 2, y + 2, bw - 4, 2);
    }
  }
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(70,58,42,0.12)' : 'rgba(245,236,220,0.1)';
    ctx.fillRect((i * 59) % size, (i * 83) % size, 2, 2);
  }
  return c;
}

/**
 * Generates an equirectangular procedural sky canvas used immediately before the photo sky loads
 * and baked via PMREMGenerator for authentic tropical lighting & reflections.
 */
function createFallbackSkyEquirect(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#16589e');
  g.addColorStop(0.32, '#4f9fd6');
  g.addColorStop(0.50, '#f3c388');
  g.addColorStop(0.58, '#c9b396');
  g.addColorStop(1.0, '#4a554c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  return c;
}

/**
 * Generates crisp procedural alpha-cutout pinnate coconut-palm frond textures
 * (`map` in sRGB, `alphaMap` linear) so palm leaves render as feathered blades, not boxes.
 */
export function createPalmFrondTextures(): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
  barkBumpMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const w = 256;
  const h = 512;
  const cMap = document.createElement('canvas');
  cMap.width = w;
  cMap.height = h;
  const mCtx = cMap.getContext('2d')!;
  mCtx.fillStyle = '#2d6328';
  mCtx.fillRect(0, 0, w, h);

  const cAlpha = document.createElement('canvas');
  cAlpha.width = w;
  cAlpha.height = h;
  const aCtx = cAlpha.getContext('2d')!;
  aCtx.fillStyle = '#000000';
  aCtx.fillRect(0, 0, w, h);

  // Central rachis / midrib spine
  const cx = w * 0.5;
  const spineGrad = mCtx.createLinearGradient(cx, h, cx, 0);
  spineGrad.addColorStop(0, '#5a6e34');
  spineGrad.addColorStop(0.5, '#467a2f');
  spineGrad.addColorStop(1, '#689e3c');
  mCtx.strokeStyle = spineGrad;
  mCtx.lineWidth = 8;
  mCtx.beginPath();
  mCtx.moveTo(cx, h);
  mCtx.lineTo(cx, 12);
  mCtx.stroke();

  aCtx.strokeStyle = '#ffffff';
  aCtx.lineWidth = 9;
  aCtx.beginPath();
  aCtx.moveTo(cx, h);
  aCtx.lineTo(cx, 12);
  aCtx.stroke();

  // 24 pairs of tapering curved pinnate leaflets on both sides
  const pairs = 24;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1); // 0 = base near trunk, 1 = frond tip
    const yBase = h * (0.94 - t * 0.88);
    const envelope = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const bladeLen = (w * 0.48) * (0.38 + 0.62 * envelope);
    const bladeW = 10.5 - t * 4.5;
    const sweepUp = (0.32 + t * 0.52) * bladeLen;

    for (const side of [-1, 1] as const) {
      const tipX = cx + side * bladeLen;
      const tipY = Math.max(4, yBase - sweepUp * 0.55);
      const ctrlX = cx + side * bladeLen * 0.55;
      const ctrlY = yBase - sweepUp * 0.32;

      // Color gradient: rich dark base -> sunlit yellow-green tip
      const lg = mCtx.createLinearGradient(cx, yBase, tipX, tipY);
      const hueJitter = (i % 3) * 5;
      lg.addColorStop(0, `rgb(${40 + hueJitter},${96 + hueJitter},${34})`);
      lg.addColorStop(0.55, `rgb(${64 + hueJitter},${136 + hueJitter},${42})`);
      lg.addColorStop(1, `rgb(${112 + hueJitter},${164 + hueJitter},${52})`);

      mCtx.fillStyle = lg;
      mCtx.beginPath();
      mCtx.moveTo(cx, yBase - bladeW * 0.55);
      mCtx.quadraticCurveTo(ctrlX, ctrlY - bladeW * 0.48, tipX, tipY);
      mCtx.quadraticCurveTo(ctrlX, ctrlY + bladeW * 0.52, cx, yBase + bladeW * 0.55);
      mCtx.closePath();
      mCtx.fill();

      // Central leaflet vein highlight
      mCtx.strokeStyle = 'rgba(155, 198, 78, 0.42)';
      mCtx.lineWidth = 1.2;
      mCtx.beginPath();
      mCtx.moveTo(cx, yBase);
      mCtx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      mCtx.stroke();

      // Solid white leaflet mask in alphaMap
      aCtx.fillStyle = '#ffffff';
      aCtx.beginPath();
      aCtx.moveTo(cx, yBase - bladeW * 0.52);
      aCtx.quadraticCurveTo(ctrlX, ctrlY - bladeW * 0.46, tipX, tipY);
      aCtx.quadraticCurveTo(ctrlX, ctrlY + bladeW * 0.50, cx, yBase + bladeW * 0.52);
      aCtx.closePath();
      aCtx.fill();
    }
  }

  // Ringed coconut-palm trunk bark bump map
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 128;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 16) {
    const g = bCtx.createLinearGradient(0, y, 0, y + 16);
    g.addColorStop(0, '#383838');
    g.addColorStop(0.25, '#c8c8c8');
    g.addColorStop(0.8, '#858585');
    g.addColorStop(1, '#303030');
    bCtx.fillStyle = g;
    bCtx.fillRect(0, y, 128, 16);
  }
  for (let i = 0; i < 420; i++) {
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.18)';
    bCtx.fillRect((i * 37) % 128, (i * 53) % 256, 3, 2);
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  const alphaMap = new THREE.CanvasTexture(cAlpha);
  alphaMap.colorSpace = THREE.NoColorSpace;
  const barkBumpMap = new THREE.CanvasTexture(bCanvas);
  barkBumpMap.colorSpace = THREE.NoColorSpace;
  barkBumpMap.wrapS = THREE.RepeatWrapping;
  barkBumpMap.wrapT = THREE.RepeatWrapping;
  barkBumpMap.repeat.set(1, 2);

  return {
    map,
    alphaMap,
    barkBumpMap,
    dispose: () => {
      map.dispose();
      alphaMap.dispose();
      barkBumpMap.dispose();
    },
  };
}

export interface TropicalSkySystem {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uPhotoMix: { value: number };
    uNightFactor: { value: number };
    uOvercast: { value: number };
    uPhotoTex: { value: THREE.Texture };
  };
  bakeEnv: () => void;
  updateWeatherEnv: (
    skyColor: THREE.Color,
    sunColor: THREE.Color,
    hemiSky: THREE.Color,
    overcast: number,
    nightFactor: number,
    isRain: boolean
  ) => void;
  dispose: () => void;
}

export function createTropicalSkySystem(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): TropicalSkySystem {
  const fallbackTex = new THREE.CanvasTexture(createFallbackSkyEquirect());
  fallbackTex.colorSpace = THREE.SRGBColorSpace;
  fallbackTex.mapping = THREE.EquirectangularReflectionMapping;

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.62, 0.45, 0.42).normalize() },
    uZenith: { value: new THREE.Color('#2572b8') },
    uHorizon: { value: new THREE.Color('#f4c794') },
    uSunColor: { value: new THREE.Color('#fff2d1') },
    uPhotoMix: { value: 0.72 },
    uNightFactor: { value: 0.0 },
    uOvercast: { value: 0.0 },
    uPhotoTex: { value: fallbackTex as THREE.Texture },
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform float uPhotoMix;
      uniform float uNightFactor;
      uniform float uOvercast;
      uniform sampler2D uPhotoTex;
      varying vec3 vWorldDir;

      const float PI = 3.14159265359;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = clamp(dir.y, -0.25, 1.0);
        float up = clamp(dir.y, 0.0, 1.0);

        // Equirectangular photo lookup (subtle gentle drift along azimuth)
        float u = atan(dir.z, dir.x) / (2.0 * PI) + 0.5 + uTime * 0.00055;
        float v = clamp(0.5 + dir.y * 0.52, 0.02, 0.98);
        vec3 photoCol = texture2D(uPhotoTex, vec2(fract(u), v)).rgb;

        // Rayleigh-style gradient for seamless day/sunset/night shifts
        vec3 gradCol = mix(uHorizon, uZenith, pow(up, 0.55));
        if (dir.y < 0.0) {
          gradCol = mix(uHorizon * 0.72, vec3(0.24, 0.27, 0.25), clamp(-dir.y * 3.0, 0.0, 1.0));
        }

        // Blend photographic sky with dynamic time-of-day sky
        float mixAmt = uPhotoMix * (1.0 - uNightFactor * 0.85) * (1.0 - uOvercast * 0.55);
        vec3 col = mix(gradCol, photoCol * mix(vec3(1.0), uSunColor * 1.15, 0.32), mixAmt);

        // Overcast coastal storm / banjir rob desaturation
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col, vec3(luma * 0.78, luma * 0.84, luma * 0.94), uOvercast * 0.65);

        // Atmospheric Mie solar aureole & crisp sun disc
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        float halo = pow(sunAmt, 10.0) * 0.38 * (1.0 - uNightFactor * 0.9) * (1.0 - uOvercast * 0.7);
        float disc = smoothstep(0.9982, 0.9994, sunAmt) * 2.4 * (1.0 - uNightFactor) * (1.0 - uOvercast * 0.85);
        col += uSunColor * (halo + disc);

        // Delicate twinkling stars at night
        if (uNightFactor > 0.15 && dir.y > 0.08) {
          vec2 sg = floor(dir.xz / (dir.y + 0.35) * 95.0);
          float st = hash(sg);
          if (st > 0.992) {
            float tw = 0.65 + 0.35 * sin(uTime * 2.5 + st * 40.0);
            col += vec3(0.85, 0.92, 1.0) * tw * uNightFactor * smoothstep(0.08, 0.38, dir.y) * 0.9;
          }
        }

        // Warm tropical coastal horizon haze
        float haze = exp(-abs(elev) * 8.5);
        col = mix(col, uHorizon, haze * 0.28);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(390, 40, 24), skyMat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  scene.add(mesh);

  let pmrem: THREE.PMREMGenerator | null = null;
  try {
    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
  } catch (err) {
    console.warn('PMREM unavailable, falling back to direct sky lighting:', err);
    pmrem = null;
  }
  let currentEnvRT: THREE.WebGLRenderTarget | null = null;

  let lastEnvBucket = '';
  const bakeEnv = () => {
    const tex = uniforms.uPhotoTex.value;
    if (!tex || !pmrem) return;
    try {
      const prev = currentEnvRT;
      currentEnvRT = pmrem.fromEquirectangular(tex);
      scene.environment = currentEnvRT.texture;
      if (prev) prev.dispose();
    } catch {
      // Keep scene without baked env map on unsupported GPUs
    }
  };

  // Weather-tinted procedural PMREM scene baked ONLY when weather/time bucket changes (zero frame hitch!)
  const envCanvas = document.createElement('canvas');
  envCanvas.width = 256;
  envCanvas.height = 128;
  const envCtx = envCanvas.getContext('2d')!;
  const weatherEnvTex = new THREE.CanvasTexture(envCanvas);
  weatherEnvTex.colorSpace = THREE.SRGBColorSpace;
  weatherEnvTex.mapping = THREE.EquirectangularReflectionMapping;

  const updateWeatherEnv = (
    skyColor: THREE.Color,
    sunColor: THREE.Color,
    hemiSky: THREE.Color,
    overcast: number,
    nightFactor: number,
    isRain: boolean
  ) => {
    const bucket = `${isRain ? 'R' : 'D'}_${Math.round(overcast * 4)}_${Math.round(nightFactor * 4)}_${skyColor.getHexString()}`;
    if (bucket === lastEnvBucket) return;
    lastEnvBucket = bucket;

    // Blend Indramayu sky photo (when loaded) with live weather gradient for authentic car-paint IBL
    const srcImg = uniforms.uPhotoTex.value?.image as HTMLImageElement | HTMLCanvasElement | undefined;
    const g = envCtx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0.0, `#${hemiSky.getHexString()}`);
    g.addColorStop(0.42, `#${skyColor.getHexString()}`);
    g.addColorStop(0.56, isRain ? '#4a5568' : `#${sunColor.getHexString()}`);
    g.addColorStop(0.66, isRain ? '#2d3748' : '#736552');
    g.addColorStop(1.0, '#1e242b');
    envCtx.globalAlpha = 1.0;
    envCtx.fillStyle = g;
    envCtx.fillRect(0, 0, 256, 128);

    if (srcImg && uniforms.uPhotoTex.value !== fallbackTex) {
      envCtx.globalAlpha = THREE.MathUtils.clamp((1 - nightFactor * 0.78) * (1 - overcast * 0.62), 0.14, 0.72);
      try {
        envCtx.drawImage(srcImg, 0, 0, 256, 128);
      } catch {
        // Ignore cross-origin draw failures safely
      }
      envCtx.globalAlpha = 1.0;
    }

    // Bright softbox sun lobe for crisp specular clearcoat sweep along cars & motorcycles
    if (nightFactor < 0.75 && overcast < 0.7) {
      const sg = envCtx.createRadialGradient(178, 42, 2, 178, 42, 28);
      sg.addColorStop(0, `rgba(255, 250, 232, ${(1 - overcast) * 0.95})`);
      sg.addColorStop(1, 'rgba(255, 240, 200, 0)');
      envCtx.fillStyle = sg;
      envCtx.fillRect(140, 10, 76, 70);
    }

    weatherEnvTex.needsUpdate = true;
    if (pmrem) {
      try {
        const prev = currentEnvRT;
        currentEnvRT = pmrem.fromEquirectangular(weatherEnvTex);
        scene.environment = currentEnvRT.texture;
        if (prev) prev.dispose();
      } catch {
        // Ignore PMREM runtime errors on restricted WebGL drivers
      }
    }

    // Modulate overall IBL reflection strength dynamically per Indramayu weather
    scene.environmentIntensity = isRain
      ? 0.92
      : THREE.MathUtils.lerp(1.18, 0.42, nightFactor) * (1 - overcast * 0.25);
  };

  bakeEnv();

  // Upgrade with high-resolution Indramayu tropical late-afternoon sky panorama
  const loader = new THREE.TextureLoader();
  loader.load(INDRAMAYU_PBR_URLS.skyEquirect, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    uniforms.uPhotoTex.value = tex;
    lastEnvBucket = ''; // force one refresh mixing the loaded sky photo
    bakeEnv();
  });

  return {
    mesh,
    uniforms,
    bakeEnv,
    updateWeatherEnv,
    dispose: () => {
      if (uniforms.uPhotoTex.value && uniforms.uPhotoTex.value !== fallbackTex) {
        uniforms.uPhotoTex.value.dispose();
      }
      fallbackTex.dispose();
      weatherEnvTex.dispose();
      if (currentEnvRT) currentEnvRT.dispose();
      pmrem?.dispose();
      mesh.geometry.dispose();
      skyMat.dispose();
      scene.remove(mesh);
    },
  };
}

/**
 * Adds warm backlit subsurface-scattering translucency to thin organic materials
 * (mango tree leaves, canopies, fabric awnings/banners) without replacing Three.js PBR lighting.
 */
export function applyFoliageTranslucency(
  mat: THREE.MeshStandardMaterial,
  sunDirUniform: { value: THREE.Vector3 },
  scatterColor = '#a8e05a',
  strength = 0.55
): void {
  const sCol = new THREE.Color(scatterColor);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTransSunDir = sunDirUniform;
    shader.uniforms.uTransColor = { value: sCol };
    shader.uniforms.uTransStrength = { value: strength };
    shader.fragmentShader =
      `
      uniform vec3 uTransSunDir;
      uniform vec3 uTransColor;
      uniform float uTransStrength;
      ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      /* glsl */ `
      vec3 tViewDir = normalize(vViewPosition);
      vec3 tSunView = normalize((viewMatrix * vec4(uTransSunDir, 0.0)).xyz);
      float tBack = pow(clamp(dot(tViewDir, -tSunView), 0.0, 1.0), 2.8);
      float tRim = pow(1.0 - max(dot(normalize(vNormal), tViewDir), 0.0), 2.0);
      gl_FragColor.rgb += uTransColor * (tBack * 0.85 + tRim * 0.25) * uTransStrength * diffuseColor.rgb;
      #include <dithering_fragment>
      `
    );
  };
  mat.customProgramCacheKey = () => `translucency_${scatterColor}_${strength}`;
}

export interface RoadPuddleSystem {
  group: THREE.Group;
  uniforms: {
    uTime: { value: number };
    uRainIntensity: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uSkyColor: { value: THREE.Color };
  };
  dispose: () => void;
}

/**
 * Adds wet road puddles with lightweight Fresnel sky/sun reflections & subtle ripple shimmer.
 * (Replaces real-time planar Reflector mirror pass to avoid rendering the full scene twice per frame.)
 */
export function createRoadPuddleSystem(
  scene: THREE.Scene,
  _isSoftwareGl: boolean,
  spots: Array<{ x: number; z: number; rx: number; rz: number; rot?: number }>,
  _heroReflectorSpot?: { x: number; z: number; w: number; d: number }
): RoadPuddleSystem {
  const group = new THREE.Group();
  const uniforms = {
    uTime: { value: 0 },
    uRainIntensity: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.62, 0.45, 0.42).normalize() },
    uSkyColor: { value: new THREE.Color('#d7ebff') },
  };

  // Glossy translucent ripple-puddle shader simulating SSR wet asphalt sheen & sun glint
  const puddleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRainIntensity;
      uniform vec3 uSunDir;
      uniform vec3 uSkyColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float noise2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        // Organic puddle edge wobble
        float ang = atan(c.y, c.x);
        float wobble = 0.08 * sin(ang * 3.0 + 1.2) + 0.05 * cos(ang * 5.0 - 0.7);
        float mask = 1.0 - smoothstep(0.55 + wobble, 0.96 + wobble, r);
        if (mask < 0.02) discard;

        // Subtle animated breeze/rain ripples on normal
        vec2 rp = vWorldPos.xz * 2.2;
        float waveX = sin(rp.x * 2.4 + uTime * 2.2) * cos(rp.y * 1.9 - uTime * 1.7);
        float waveZ = cos(rp.x * 1.8 - uTime * 1.9) * sin(rp.y * 2.6 + uTime * 2.4);
        float amp = 0.015 + uRainIntensity * 0.055;
        vec3 n = normalize(vec3(waveX * amp, 1.0, waveZ * amp));

        vec3 vDir = normalize(cameraPosition - vWorldPos);
        float ndotv = max(dot(n, vDir), 0.0);
        float fresnel = pow(1.0 - ndotv, 3.2) * 0.85 + 0.12;

        // Crisp sun specular highlight mirrored off the wet patch
        vec3 hVec = normalize(normalize(uSunDir) + vDir);
        float spec = pow(max(dot(n, hVec), 0.0), 92.0) * 1.35;

        // Reflected sky tint mixed with wet dark asphalt tint
        vec3 reflCol = mix(vec3(0.08, 0.10, 0.13), uSkyColor * 0.95, fresnel);
        reflCol += vec3(1.0, 0.94, 0.80) * spec;

        float rainBoost = mix(0.58, 0.88, uRainIntensity);
        gl_FragColor = vec4(reflCol, mask * fresnel * rainBoost);
      }
    `,
  });

  const puddleGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
  puddleGeo.rotateX(-Math.PI / 2);
  for (const s of spots) {
    const m = new THREE.Mesh(puddleGeo, puddleMat);
    m.position.set(s.x, 0.106, s.z);
    m.scale.set(s.rx, 1, s.rz);
    if (s.rot) m.rotation.y = s.rot;
    group.add(m);
  }

  scene.add(group);

  return {
    group,
    uniforms,
    dispose: () => {
      puddleGeo.dispose();
      puddleMat.dispose();
      scene.remove(group);
    },
  };
}

export interface ParticleUpdateOptions {
  isDriving?: boolean;
  heading?: number;
  nearPuddle?: boolean;
  wheelHalfSpan?: number;
  jumpBurst?: boolean;
  exhaustTail?: { x: number; y: number; z: number } | null;
}

export interface AtmosphericParticles {
  update: (
    dt: number,
    playerX: number,
    playerZ: number,
    speed: number,
    isRain: boolean,
    options?: ParticleUpdateOptions
  ) => void;
  dispose: () => void;
}

/**
 * Ambient atmospheric & GPU-accelerated ballistic particles:
 * sunlit floating dust motes, drifting tropical mango leaves,
 * road dust puffs, AND glistening water/dust splashes underfoot & under vehicle tires.
 */
export function createAtmosphericParticles(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): AtmosphericParticles {
  // 1) Floating sunlight dust motes (pooled, reduced ~68% for 60 FPS)
  const dustCount = isSoftwareGl ? 24 : 72;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 56;
    dustPos[i * 3 + 1] = 0.6 + Math.random() * 12;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 56;
    dustSeed[i] = Math.random() * Math.PI * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: '#fff1cc',
    size: 0.22,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPts = new THREE.Points(dustGeo, dustMat);
  dustPts.frustumCulled = false;
  scene.add(dustPts);

  // 2) Drifting tropical leaves (pooled, reduced ~65%)
  const leafCount = isSoftwareGl ? 6 : 16;
  const leafPos = new Float32Array(leafCount * 3);
  const leafVel = new Float32Array(leafCount);
  for (let i = 0; i < leafCount; i++) {
    leafPos[i * 3] = (Math.random() - 0.5) * 60;
    leafPos[i * 3 + 1] = 0.8 + Math.random() * 10;
    leafPos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    leafVel[i] = 0.8 + Math.random() * 1.4;
  }
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 32;
  leafCanvas.height = 32;
  const lCtx = leafCanvas.getContext('2d')!;
  lCtx.fillStyle = '#6da844';
  lCtx.beginPath();
  lCtx.ellipse(16, 16, 12, 6, Math.PI * 0.2, 0, Math.PI * 2);
  lCtx.fill();
  const leafTex = new THREE.CanvasTexture(leafCanvas);
  leafTex.colorSpace = THREE.SRGBColorSpace;
  const leafMat = new THREE.PointsMaterial({
    map: leafTex,
    size: 0.65,
    transparent: true,
    opacity: 0.82,
    alphaTest: 0.2,
    depthWrite: false,
  });
  const leafPts = new THREE.Points(leafGeo, leafMat);
  leafPts.frustumCulled = false;
  scene.add(leafPts);

  // 3) GPU ballistic splash / tire spray / underfoot droplet ring buffer (reduced ~66%)
  const splashCount = isSoftwareGl ? 24 : 76;
  const spOrigin = new Float32Array(splashCount * 3);
  const spVel = new Float32Array(splashCount * 3);
  const spBirth = new Float32Array(splashCount);
  const spLife = new Float32Array(splashCount);
  const spSize = new Float32Array(splashCount);
  const spIsWater = new Float32Array(splashCount);
  spBirth.fill(-100);
  spLife.fill(0.5);
  spSize.fill(10);

  const splashGeo = new THREE.BufferGeometry();
  splashGeo.setAttribute('position', new THREE.BufferAttribute(spOrigin, 3));
  splashGeo.setAttribute('aVel', new THREE.BufferAttribute(spVel, 3));
  splashGeo.setAttribute('aBirth', new THREE.BufferAttribute(spBirth, 1));
  splashGeo.setAttribute('aLife', new THREE.BufferAttribute(spLife, 1));
  splashGeo.setAttribute('aSize', new THREE.BufferAttribute(spSize, 1));
  splashGeo.setAttribute('aIsWater', new THREE.BufferAttribute(spIsWater, 1));

  const splashUniforms = {
    uTime: { value: 0 },
  };
  const splashMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: splashUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aVel;
      attribute float aBirth;
      attribute float aLife;
      attribute float aSize;
      attribute float aIsWater;
      varying float vAlpha;
      varying float vWater;

      void main() {
        float age = uTime - aBirth;
        if (age < 0.0 || age > aLife) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          vAlpha = 0.0;
          vWater = 1.0;
          return;
        }
        float t = age / aLife;
        // GPU ballistic gravity arc: p(t) = p0 + v*age + 0.5*g*age^2
        float grav = aIsWater > 0.5 ? -10.5 : -2.2;
        vec3 wp = position + aVel * age + vec3(0.0, 0.5 * grav * age * age, 0.0);
        wp.y = max(0.11, wp.y);

        vec4 mvPos = modelViewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mvPos;
        float dist = max(1.5, -mvPos.z);
        gl_PointSize = clamp((aSize * mix(0.85, aIsWater > 0.5 ? 1.45 : 2.35, t)) * (24.0 / dist), 1.5, 42.0);
        vAlpha = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.45, 1.0, t));
        vWater = aIsWater;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vWater;
      void main() {
        if (vAlpha <= 0.01) discard;
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;

        // Water droplet has crisp glossy center glint; dust puff is soft warm haze
        float soft = vWater > 0.5 ? (1.0 - smoothstep(0.12, 0.5, r)) : (1.0 - smoothstep(0.0, 0.5, r)) * 0.6;
        vec3 waterCol = mix(vec3(0.68, 0.85, 0.98), vec3(1.0, 1.0, 1.0), smoothstep(0.28, 0.0, r));
        vec3 dustCol = vec3(0.80, 0.72, 0.58);
        vec3 col = mix(dustCol, waterCol, vWater);
        float alpha = soft * vAlpha * mix(0.44, 0.85, vWater);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const splashPts = new THREE.Points(splashGeo, splashMat);
  splashPts.frustumCulled = false;
  scene.add(splashPts);

  let splashCursor = 0;
  let accTime = 0;
  let stepAccum = 0;

  const emitSplash = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    isWater: boolean
  ) => {
    const i = splashCursor;
    splashCursor = (splashCursor + 1) % splashCount;
    spOrigin[i * 3] = x;
    spOrigin[i * 3 + 1] = y;
    spOrigin[i * 3 + 2] = z;
    spVel[i * 3] = vx;
    spVel[i * 3 + 1] = vy;
    spVel[i * 3 + 2] = vz;
    spBirth[i] = accTime;
    spLife[i] = life;
    spSize[i] = size;
    spIsWater[i] = isWater ? 1.0 : 0.0;
  };

  return {
    update: (
      dt: number,
      px: number,
      pz: number,
      speed: number,
      isRain: boolean,
      options?: ParticleUpdateOptions
    ) => {
      accTime += dt;
      splashUniforms.uTime.value = accTime;

      // Center dust motes & leaves loosely around camera/player region
      dustPts.position.set(px, 0, pz);
      const dAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        let x = dAttr.getX(i) + Math.sin(accTime * 0.4 + dustSeed[i]) * dt * 0.35;
        let y = dAttr.getY(i) + Math.cos(accTime * 0.3 + dustSeed[i]) * dt * 0.14;
        let z = dAttr.getZ(i) + Math.cos(accTime * 0.35 + dustSeed[i]) * dt * 0.3;
        if (x > 31) x = -31;
        if (x < -31) x = 31;
        if (y > 15) y = 0.6;
        if (y < 0.4) y = 14;
        if (z > 31) z = -31;
        if (z < -31) z = 31;
        dAttr.setXYZ(i, x, y, z);
      }
      dAttr.needsUpdate = true;

      leafPts.position.set(px, 0, pz);
      const lAttr = leafGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < leafCount; i++) {
        const s = leafVel[i];
        let x = lAttr.getX(i) + (1.2 + Math.sin(accTime * 1.5 + i) * 0.8) * dt * s;
        let y = lAttr.getY(i) - (0.55 + Math.cos(accTime * 2.1 + i) * 0.2) * dt * s;
        let z = lAttr.getZ(i) + Math.cos(accTime * 1.3 + i) * dt * 0.9;
        if (x > 34) x = -34;
        if (y < 0.18) {
          y = 11.5;
          x = (Math.random() - 0.5) * 60;
          z = (Math.random() - 0.5) * 60;
        }
        lAttr.setXYZ(i, x, y, z);
      }
      lAttr.needsUpdate = true;

      // GPU splashes underfoot (walking/running) & twin tire spray plumes (driving)
      const isDriving = Boolean(options?.isDriving);
      const nearPuddle = Boolean(options?.nearPuddle);
      const heading = options?.heading ?? 0;
      const wet = isRain || nearPuddle;
      const absSpeed = Math.abs(speed);
      let spawned = false;

      if (isDriving && absSpeed > 45) {
        const fwdX = Math.cos(heading);
        const fwdZ = Math.sin(heading);
        const rgtX = -fwdZ;
        const rgtZ = fwdX;
        const span = options?.wheelHalfSpan ?? 0.82;
        const burst = wet ? (absSpeed > 180 ? 3 : 2) : absSpeed > 180 ? 2 : 1;

        for (let side of [-1, 1] as const) {
          if (span < 0.15 && side === 1) continue; // motorcycle single rear tire!
          for (let b = 0; b < burst; b++) {
            const wx0 = px - fwdX * 1.4 + rgtX * side * span + (Math.random() - 0.5) * 0.22;
            const wz0 = pz - fwdZ * 1.4 + rgtZ * side * span + (Math.random() - 0.5) * 0.22;
            const outSpd = 0.8 + Math.random() * 1.9;
            const backSpd = 0.5 + (absSpeed / 220) * 2.2;
            emitSplash(
              wx0,
              0.16,
              wz0,
              -fwdX * backSpd + rgtX * side * outSpd * 0.65 + (Math.random() - 0.5) * 0.8,
              wet ? 2.1 + Math.random() * 2.2 : 0.65 + Math.random() * 0.75,
              -fwdZ * backSpd + rgtZ * side * outSpd * 0.65 + (Math.random() - 0.5) * 0.8,
              wet ? 0.42 + Math.random() * 0.24 : 0.55 + Math.random() * 0.28,
              wet ? 4.8 + Math.random() * 4.2 : 10.5 + Math.random() * 6.0,
              wet
            );
            spawned = true;
          }
        }
      } else if (!isDriving && absSpeed > 18) {
        // Crisp footstep splashes right underfoot while walking/running
        stepAccum += dt * (absSpeed > 110 ? 7.5 : 4.2);
        if (stepAccum >= 1) {
          stepAccum -= 1;
          const drops = wet ? 6 : 2;
          for (let d = 0; d < drops; d++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = wet ? 1.1 + Math.random() * 1.4 : 0.4 + Math.random() * 0.6;
            emitSplash(
              px + (Math.random() - 0.5) * 0.45,
              0.14,
              pz + (Math.random() - 0.5) * 0.45,
              Math.cos(ang) * spd,
              wet ? 1.6 + Math.random() * 1.5 : 0.45 + Math.random() * 0.45,
              Math.sin(ang) * spd,
              wet ? 0.36 + Math.random() * 0.16 : 0.44 + Math.random() * 0.2,
              wet ? 3.8 + Math.random() * 2.8 : 6.2 + Math.random() * 3.8,
              wet
            );
            spawned = true;
          }
        }
      }

      // Jump landing burst (radial dust or puddle water crown)
      if (options?.jumpBurst) {
        const count = wet ? 14 : 10;
        for (let b = 0; b < count; b++) {
          const ang = (b / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
          const spd = wet ? 1.8 + Math.random() * 1.9 : 1.0 + Math.random() * 1.1;
          emitSplash(
            px + Math.cos(ang) * 0.22,
            0.16,
            pz + Math.sin(ang) * 0.22,
            Math.cos(ang) * spd,
            wet ? 2.2 + Math.random() * 2.1 : 0.75 + Math.random() * 0.65,
            Math.sin(ang) * spd,
            wet ? 0.42 + Math.random() * 0.2 : 0.5 + Math.random() * 0.22,
            wet ? 4.4 + Math.random() * 3.0 : 8.5 + Math.random() * 4.5,
            wet
          );
          spawned = true;
        }
      }

      // Vehicle exhaust / damp condensation vapor plume
      if (isDriving && options?.exhaustTail) {
        const rate = absSpeed > 90 ? 1 : 0.55;
        if (Math.random() < (isRain ? Math.min(1, rate * 1.35) : rate * 0.8)) {
          const fwdX = Math.cos(heading);
          const fwdZ = Math.sin(heading);
          const tail = options.exhaustTail;
          emitSplash(
            tail.x + (Math.random() - 0.5) * 0.08,
            tail.y,
            tail.z + (Math.random() - 0.5) * 0.08,
            -fwdX * (0.9 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.35,
            0.55 + Math.random() * 0.45,
            -fwdZ * (0.9 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.35,
            isRain ? 0.72 + Math.random() * 0.32 : 0.55 + Math.random() * 0.24,
            isRain ? 12.0 + Math.random() * 6.5 : 8.0 + Math.random() * 4.5,
            false
          );
          spawned = true;
        }
      }

      if (spawned) {
        (splashGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        (splashGeo.getAttribute('aVel') as THREE.BufferAttribute).needsUpdate = true;
        (splashGeo.getAttribute('aBirth') as THREE.BufferAttribute).needsUpdate = true;
        (splashGeo.getAttribute('aLife') as THREE.BufferAttribute).needsUpdate = true;
        (splashGeo.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;
        (splashGeo.getAttribute('aIsWater') as THREE.BufferAttribute).needsUpdate = true;
      }
    },
    dispose: () => {
      dustGeo.dispose();
      dustMat.dispose();
      leafGeo.dispose();
      leafMat.dispose();
      leafTex.dispose();
      splashGeo.dispose();
      splashMat.dispose();
      scene.remove(dustPts, leafPts, splashPts);
    },
  };
}

export interface PostProcessPipeline {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  resize: (w: number, h: number) => void;
  render: () => void;
  dispose: () => void;
}

/**
 * Lightweight GPU post-processing composer (60 FPS target):
 * RenderPass -> quarter-res selective UnrealBloomPass -> OutputPass (ACESFilmicToneMapping + sRGB).
 * Motion Blur & extra color-grade full-screen shader passes were removed to eliminate bandwidth stalls.
 */
export function createPostProcessPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera
): PostProcessPipeline {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(w / 4)), Math.max(1, Math.floor(h / 4))),
    0.20, // subtle selective bloom only on headlights, beacons & streetlamps
    0.35,
    1.05
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    composer,
    bloomPass,
    resize: (nw: number, nh: number) => {
      composer.setSize(nw, nh);
      bloomPass.resolution.set(Math.max(1, Math.floor(nw / 4)), Math.max(1, Math.floor(nh / 4)));
    },
    render: () => {
      composer.render();
    },
    dispose: () => {
      bloomPass.dispose();
      outputPass.dispose();
      composer.dispose();
    },
  };
}
