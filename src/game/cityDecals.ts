import * as THREE from 'three';
import {
  type BuildingRect,
  isInsideBuilding,
  isOnBridge,
  isOnRoad,
  PARKING_LOTS,
  ROADS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../shared/indramayuMap';

const SCALE = 0.08;
const wx = (x: number) => (x - WORLD_WIDTH / 2) * SCALE;
const wz = (y: number) => (y - WORLD_HEIGHT / 2) * SCALE;

function seeded(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function makeTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createOilStainTexture(): THREE.CanvasTexture {
  return makeTex(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 6, w * 0.5, h * 0.5, w * 0.45);
    g.addColorStop(0.0, 'rgba(12, 14, 18, 0.72)');
    g.addColorStop(0.45, 'rgba(20, 26, 36, 0.46)');
    g.addColorStop(0.75, 'rgba(38, 32, 48, 0.16)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.5, 48, 34, 0.35, 0, Math.PI * 2);
    ctx.fill();
    // Subtle iridescent rainbow oil sheen
    const s = ctx.createRadialGradient(w * 0.45, h * 0.44, 2, w * 0.48, h * 0.48, 28);
    s.addColorStop(0.0, 'rgba(56, 189, 248, 0.18)');
    s.addColorStop(0.5, 'rgba(168, 85, 247, 0.14)');
    s.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = s;
    ctx.fillRect(0, 0, w, h);
  });
}

function createAsphaltCrackTexture(): THREE.CanvasTexture {
  return makeTex(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(12, 14, 18, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(14, 24);
    ctx.lineTo(42, 54);
    ctx.lineTo(68, 48);
    ctx.lineTo(94, 78);
    ctx.lineTo(114, 102);
    ctx.stroke();

    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(18, 20, 26, 0.58)';
    ctx.beginPath();
    ctx.moveTo(42, 54);
    ctx.lineTo(30, 86);
    ctx.moveTo(68, 48);
    ctx.lineTo(84, 22);
    ctx.moveTo(94, 78);
    ctx.lineTo(74, 106);
    ctx.stroke();
  });
}

function createTireMarkTexture(): THREE.CanvasTexture {
  return makeTex(256, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const drawTrack = (cy: number) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0.0, 'rgba(12,14,16,0)');
      g.addColorStop(0.2, 'rgba(12,14,16,0.48)');
      g.addColorStop(0.75, 'rgba(12,14,16,0.52)');
      g.addColorStop(1.0, 'rgba(12,14,16,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, cy - 8, w, 16);
      ctx.fillStyle = 'rgba(28,30,36,0.22)';
      for (let x = 10; x < w; x += 12) ctx.fillRect(x, cy - 6, 4, 12);
    };
    drawTrack(34);
    drawTrack(94);
  });
}

function createDrainGrateTexture(): THREE.CanvasTexture {
  return makeTex(128, 64, (ctx, w, h) => {
    // Damp darkened gutter surround
    const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 66);
    g.addColorStop(0, 'rgba(28, 30, 26, 0.72)');
    g.addColorStop(0.65, 'rgba(42, 40, 32, 0.36)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Iron storm grate slats
    ctx.fillStyle = '#252930';
    ctx.fillRect(26, 14, 76, 36);
    ctx.fillStyle = '#0d1014';
    for (let x = 32; x < 98; x += 9) ctx.fillRect(x, 18, 5, 28);
    ctx.strokeStyle = '#525864';
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 14, 76, 36);
  });
}

function createSidewalkWearTexture(): THREE.CanvasTexture {
  return makeTex(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
    g.addColorStop(0, 'rgba(64, 56, 44, 0.34)');
    g.addColorStop(1, 'rgba(64, 56, 44, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Tiny fallen dry mango leaf specks / grit
    for (let i = 0; i < 18; i++) {
      const px = 20 + seeded(i * 3) * 88;
      const py = 20 + seeded(i * 5 + 1) * 88;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(130, 102, 52, 0.65)' : 'rgba(55, 48, 40, 0.48)';
      ctx.beginPath();
      ctx.ellipse(px, py, 3.2, 1.6, i * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function createPosterWallTexture(variant: number): THREE.CanvasTexture {
  return makeTex(128, 96, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    if (variant % 2 === 0) {
      // Torn Indonesian street promotional poster cluster
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(10, 10, 50, 72);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(10, 10, 50, 18);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText('PROMO', 16, 23);
      ctx.fillStyle = '#334155';
      ctx.fillRect(15, 36, 40, 5);
      ctx.fillRect(15, 46, 30, 5);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(66, 20, 50, 60);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 8px sans-serif';
      ctx.fillText('INDRAMAYU', 70, 38);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(72, 46, 38, 18);
    } else {
      // Subtle colorful coastal mural / street tag
      ctx.font = 'italic bold 28px sans-serif';
      ctx.strokeStyle = 'rgba(15,23,42,0.72)';
      ctx.lineWidth = 6;
      ctx.strokeText('IMY', 24, 58);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.85)';
      ctx.fillText('IMY', 24, 58);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.fillRect(22, 66, 82, 6);
    }
  });
}

function createAsphaltPatchTexture(): THREE.CanvasTexture {
  return makeTex(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(20, 22, 27, 0.64)';
    ctx.beginPath();
    ctx.moveTo(18, 30);
    ctx.lineTo(96, 16);
    ctx.lineTo(114, 58);
    ctx.lineTo(100, 108);
    ctx.lineTo(28, 100);
    ctx.lineTo(12, 64);
    ctx.closePath();
    ctx.fill();
    // Subtle tar seam outline
    ctx.strokeStyle = 'rgba(10, 11, 14, 0.78)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Coarse gravel highlight speckles
    for (let i = 0; i < 60; i++) {
      const px = 22 + seeded(i * 11 + 3) * 84;
      const py = 24 + seeded(i * 17 + 7) * 76;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(92,98,108,0.22)' : 'rgba(14,16,20,0.28)';
      ctx.fillRect(px, py, 3, 2);
    }
  });
}

function createCrosswalkTexture(): THREE.CanvasTexture {
  return makeTex(256, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const sy = 8 + i * 20;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(236, 232, 222, 0.62)' : 'rgba(224, 220, 208, 0.54)';
      ctx.fillRect(10, sy, w - 20, 11);
      // Tire wear scuffs eroding the faded paint naturally
      ctx.fillStyle = 'rgba(38, 42, 48, 0.32)';
      ctx.fillRect(58, sy, 28, 11);
      ctx.fillRect(162, sy, 34, 11);
      for (let j = 0; j < 7; j++) {
        const px = 16 + seeded(i * 19 + j * 7) * (w - 38);
        ctx.fillRect(px, sy + seeded(i * 13 + j) * 4, 8 + (j % 6), 5);
      }
    }
  });
}

function createGutterWearTexture(): THREE.CanvasTexture {
  return makeTex(256, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0.0, 'rgba(66, 58, 42, 0.48)');
    g.addColorStop(0.45, 'rgba(54, 62, 42, 0.28)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) {
      const px = seeded(i * 23) * w;
      const py = seeded(i * 31) * 32;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(138, 108, 56, 0.45)' : 'rgba(34, 38, 30, 0.38)';
      ctx.beginPath();
      ctx.ellipse(px, py, 6 + (i % 6), 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export interface CityDecalSystem {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * High-performance instanced decal layer breaking up road, sidewalk, curb,
 * parking lot, and lower facade repetition across Kota Indramayu (~7 draw calls total!).
 */
export function createCityDecalSystem(
  scene: THREE.Scene,
  buildings: BuildingRect[]
): CityDecalSystem {
  const group = new THREE.Group();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTexs: THREE.Texture[] = [];

  const planeGeo = new THREE.PlaneGeometry(1, 1);
  planeGeo.rotateX(-Math.PI / 2);
  ownedGeos.push(planeGeo);

  const wallPlaneGeo = new THREE.PlaneGeometry(1, 1);
  ownedGeos.push(wallPlaneGeo);

  const makeDecalMat = (tex: THREE.CanvasTexture, opacity = 0.85, factor = -5) => {
    ownedTexs.push(tex);
    const m = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: factor,
      polygonOffsetUnits: factor,
    });
    ownedMats.push(m);
    return m;
  };

  const addInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    transforms: THREE.Matrix4[]
  ) => {
    if (transforms.length === 0) return;
    const im = new THREE.InstancedMesh(geo, mat, transforms.length);
    for (let i = 0; i < transforms.length; i++) {
      im.setMatrixAt(i, transforms[i]);
    }
    im.instanceMatrix.needsUpdate = true;
    im.receiveShadow = false;
    im.castShadow = false;
    group.add(im);
  };

  const dummy = new THREE.Object3D();

  // 1) Oil stains tucked naturally inside every parking stall
  const oilMats: THREE.Matrix4[] = [];
  let idx = 1;
  for (const lot of PARKING_LOTS) {
    for (const s of lot.slots) {
      if (seeded(idx++) > 0.36) {
        dummy.position.set(wx(s.x), 0.114, wz(s.y));
        dummy.rotation.set(0, s.angle + seeded(idx++) * 0.6, 0);
        dummy.scale.set(1.8 + seeded(idx++) * 1.1, 1, 1.3 + seeded(idx++) * 0.8);
        dummy.updateMatrix();
        oilMats.push(dummy.matrix.clone());
      }
    }
  }

  // 2) Asphalt cracks, weathered patches, tire tracks, faded crosswalks & gutter wear
  const crackMats: THREE.Matrix4[] = [];
  const patchMats: THREE.Matrix4[] = [];
  const crosswalkMats: THREE.Matrix4[] = [];
  const gutterMats: THREE.Matrix4[] = [];
  const tireMats: THREE.Matrix4[] = [];
  const drainMats: THREE.Matrix4[] = [];
  const wearMats: THREE.Matrix4[] = [];

  const ROAD_Y = 0.113;
  const SW_Y = 0.228;

  for (let rIdx = 0; rIdx < ROADS.length; rIdx++) {
    const r = ROADS[rIdx];
    const isH = r.orientation === 'h';
    const len = isH ? r.w : r.h;
    const steps = Math.max(2, Math.floor(len / 240));

    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const gx = isH ? r.x + r.w * t : r.x + r.w * (0.28 + seeded(rIdx * 31 + s) * 0.44);
      const gy = isH ? r.y + r.h * (0.28 + seeded(rIdx * 17 + s) * 0.44) : r.y + r.h * t;
      if (isOnBridge(gx, gy, 18)) continue;

      // Cracks scattered sparsely across worn asphalt
      if (seeded(rIdx * 13 + s * 7) > 0.35) {
        dummy.position.set(wx(gx), ROAD_Y, wz(gy));
        dummy.rotation.set(0, seeded(rIdx + s * 3) * Math.PI * 2, 0);
        const sc = 2.6 + seeded(rIdx * 5 + s) * 2.4;
        dummy.scale.set(sc, 1, sc);
        dummy.updateMatrix();
        crackMats.push(dummy.matrix.clone());
      }

      // Rubber tire skid marks aligned cleanly along driving lanes
      if (seeded(rIdx * 23 + s * 11) > 0.56) {
        const laneOff = (s % 2 === 0 ? 1 : -1) * (isH ? r.h * 0.24 : r.w * 0.24);
        const tx = isH ? gx : r.x + r.w / 2 + laneOff;
        const ty = isH ? r.y + r.h / 2 + laneOff : gy;
        dummy.position.set(wx(tx), ROAD_Y, wz(ty));
        dummy.rotation.set(0, isH ? 0 : Math.PI / 2, 0);
        dummy.scale.set(5.4 + seeded(s * 9) * 3.8, 1, 2.1);
        dummy.updateMatrix();
        tireMats.push(dummy.matrix.clone());
      }

      // Weathered asphalt patch repairs breaking up uniform blacktop
      if (seeded(rIdx * 29 + s * 13) > 0.48) {
        dummy.position.set(wx(gx + (seeded(s * 5) - 0.5) * 28), ROAD_Y + 0.001, wz(gy + (seeded(s * 7) - 0.5) * 28));
        dummy.rotation.set(0, seeded(rIdx * 7 + s * 11) * Math.PI * 2, 0);
        dummy.scale.set(2.4 + seeded(rIdx * 3 + s) * 2.2, 1, 1.8 + seeded(rIdx * 9 + s) * 1.6);
        dummy.updateMatrix();
        patchMats.push(dummy.matrix.clone());
      }

      // Faded zebra crosswalks spaced naturally near major road segments
      if (s === 1 || (s % 4 === 0 && seeded(rIdx * 11 + s) > 0.35)) {
        const cx = isH ? r.x + r.w * t : r.x + r.w / 2;
        const cy = isH ? r.y + r.h / 2 : r.y + r.h * t;
        dummy.position.set(wx(cx), ROAD_Y + 0.003, wz(cy));
        dummy.rotation.set(0, isH ? 0 : Math.PI / 2, 0);
        dummy.scale.set(3.2, 1, (isH ? r.h : r.w) * SCALE * 0.88);
        dummy.updateMatrix();
        crosswalkMats.push(dummy.matrix.clone());
      }

      // Curb storm-drain grates & dark drainage stains right against road edges
      const side = s % 2 === 0 ? 1 : -1;
      const dx = isH ? gx : r.x + (side > 0 ? r.w - 8 : 8);
      const dy = isH ? r.y + (side > 0 ? r.h - 8 : 8) : gy;
      dummy.position.set(wx(dx), ROAD_Y + 0.002, wz(dy));
      dummy.rotation.set(0, isH ? 0 : Math.PI / 2, 0);
      dummy.scale.set(1.5, 1, 0.85);
      dummy.updateMatrix();
      drainMats.push(dummy.matrix.clone());

      // Damp/dusty gutter wear strip hugging the curb edge
      const gxEdge = isH ? gx : r.x + (side > 0 ? r.w - 6 : 6);
      const gyEdge = isH ? r.y + (side > 0 ? r.h - 6 : 6) : gy;
      dummy.position.set(wx(gxEdge), ROAD_Y + 0.001, wz(gyEdge));
      dummy.rotation.set(0, isH ? (side > 0 ? Math.PI : 0) : (side > 0 ? Math.PI / 2 : -Math.PI / 2), 0);
      dummy.scale.set(8.5 + seeded(rIdx + s * 5) * 3.5, 1, 1.35);
      dummy.updateMatrix();
      gutterMats.push(dummy.matrix.clone());

      // Sidewalk dust/leaf-litter scuff decals right outside road curb
      const swX = isH ? gx : r.x + (side > 0 ? r.w + 11 : -11);
      const swY = isH ? r.y + (side > 0 ? r.h + 11 : -11) : gy;
      if (!isOnRoad(swX, swY, 3) && !isInsideBuilding(swX, swY, 5)) {
        dummy.position.set(wx(swX), SW_Y, wz(swY));
        dummy.rotation.set(0, seeded(rIdx * 41 + s) * Math.PI * 2, 0);
        const sc = 1.6 + seeded(rIdx * 19 + s) * 1.4;
        dummy.scale.set(sc, 1, sc);
        dummy.updateMatrix();
        wearMats.push(dummy.matrix.clone());
      }
    }
  }

  // 3) Subtle Indonesian posters & street graffiti on lower outer walls of ruko / shop / cafe / minimarket
  const posterMatsA: THREE.Matrix4[] = [];
  const posterMatsB: THREE.Matrix4[] = [];
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.kind !== 'shop' && b.kind !== 'cafe' && b.kind !== 'minimarket') continue;
    // Place subtly on one side wall facing away from glass storefront
    const bw = b.w * SCALE;
    const bd = b.h * SCALE;
    const cx = wx(b.x + b.w / 2);
    const cz = wz(b.y + b.h / 2);
    const side = i % 2 === 0 ? 1 : -1;
    dummy.position.set(cx + side * (bw / 2 + 0.04), 1.45, cz + (seeded(i * 17) - 0.5) * bd * 0.4);
    dummy.rotation.set(0, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
    dummy.scale.set(1.6, 1.15, 1);
    dummy.updateMatrix();
    if (i % 3 === 0) posterMatsB.push(dummy.matrix.clone());
    else posterMatsA.push(dummy.matrix.clone());
  }

  addInstanced(planeGeo, makeDecalMat(createOilStainTexture(), 0.78, -5), oilMats);
  addInstanced(planeGeo, makeDecalMat(createAsphaltCrackTexture(), 0.72, -5), crackMats);
  addInstanced(planeGeo, makeDecalMat(createAsphaltPatchTexture(), 0.74, -4), patchMats);
  addInstanced(planeGeo, makeDecalMat(createCrosswalkTexture(), 0.82, -7), crosswalkMats);
  addInstanced(planeGeo, makeDecalMat(createGutterWearTexture(), 0.72, -4), gutterMats);
  addInstanced(planeGeo, makeDecalMat(createTireMarkTexture(), 0.62, -6), tireMats);
  addInstanced(planeGeo, makeDecalMat(createDrainGrateTexture(), 0.90, -6), drainMats);
  addInstanced(planeGeo, makeDecalMat(createSidewalkWearTexture(), 0.68, -4), wearMats);
  addInstanced(wallPlaneGeo, makeDecalMat(createPosterWallTexture(0), 0.88, -3), posterMatsA);
  addInstanced(wallPlaneGeo, makeDecalMat(createPosterWallTexture(1), 0.74, -3), posterMatsB);

  scene.add(group);

  return {
    group,
    dispose: () => {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      ownedTexs.forEach((t) => t.dispose());
      scene.remove(group);
    },
  };
}
