import * as THREE from 'three';
import { resolveAppearance } from '../shared/types';
import { createCharacterLabelSprite, createLowPolyCharacterRig, type LowPolyCharacterRig } from './characterRig3d';

export type MinimarketBrandId = 'alfamart' | 'indomaret' | 'vantiara';

export const MINIMARKET_INTERIOR_ORIGIN = new THREE.Vector3(228, -64, 0);
export const MINIMARKET_HALF_W = 8.4;
export const MINIMARKET_HALF_D = 7.2;
export const MINIMARKET_WALL_H = 4.2;
export const MINIMARKET_SPAWN_POS = { x: -0.8, z: 2.1, angle: -Math.PI / 2 };
export const MINIMARKET_EXIT_POS = { x: 0, z: 6.3 };
export const MINIMARKET_CASHIER_STAND = { x: -4.6, z: 1.6 };

interface BrandTheme {
  label: string;
  primary: string;
  secondary: string;
  trim: string;
  cashierName: string;
  shirt: string;
}

const BRAND_THEMES: Record<MinimarketBrandId, BrandTheme> = {
  alfamart: {
    label: 'ALFAMART',
    primary: '#dc2626',
    secondary: '#facc15',
    trim: '#1d4ed8',
    cashierName: 'Mba Wulan (Kasir)',
    shirt: '#dc2626',
  },
  indomaret: {
    label: 'INDOMARET',
    primary: '#1d4ed8',
    secondary: '#facc15',
    trim: '#dc2626',
    cashierName: 'Mas Bagus (Kasir)',
    shirt: '#1d4ed8',
  },
  vantiara: {
    label: 'VANTIARA MART',
    primary: '#0f766e',
    secondary: '#5eead4',
    trim: '#f59e0b',
    cashierName: 'Teh Maya (Kasir)',
    shirt: '#0f766e',
  },
};

export interface MinimarketInteriorSystem {
  group: THREE.Group;
  setBrand: (brand: MinimarketBrandId, displayName?: string) => void;
  setVisible: (visible: boolean) => void;
  canWalkTo: (localX: number, localZ: number, radius?: number) => boolean;
  isNearExit: (localX: number, localZ: number) => boolean;
  isNearCashier: (localX: number, localZ: number) => boolean;
  update: (dt: number) => void;
  dispose: () => void;
}

function createTileFloorTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBannerTex(title: string, primary: string, secondary: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 126, c.width, 18);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, c.width - 20, c.height - 20);

  let fontSize = 66;
  ctx.font = `bold ${fontSize}px sans-serif`;
  while (fontSize > 34 && ctx.measureText(title).width > c.width - 120) {
    fontSize -= 2;
    ctx.font = `bold ${fontSize}px sans-serif`;
  }
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, c.width / 2, 68, c.width - 110);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Lightweight Indonesian Minimarket (Alfamart / Indomaret / Vantiara) interior.
 * Reuses unit geometries & shared materials for 60 FPS with DoubleSide walls/floor/ceiling.
 */
export function createMinimarketInterior(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): MinimarketInteriorSystem {
  const group = new THREE.Group();
  group.position.copy(MINIMARKET_INTERIOR_ORIGIN);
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

  const unitBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const unitPlane = trackGeo(new THREE.PlaneGeometry(1, 1));

  // Floor, Walls, Ceiling (all DoubleSide so nothing ever culls away)
  const floorTex = trackTex(createTileFloorTex());
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.34,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const floor = new THREE.Mesh(unitPlane, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.scale.set(MINIMARKET_HALF_W * 2, MINIMARKET_HALF_D * 2, 1);
  floor.receiveShadow = !isSoftwareGl;
  group.add(floor);

  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#eceff3',
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const ceilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e2e6ec',
      roughness: 0.92,
      side: THREE.DoubleSide,
    })
  );

  // 4 Walls
  const wallN = new THREE.Mesh(unitPlane, wallMat);
  wallN.scale.set(MINIMARKET_HALF_W * 2, MINIMARKET_WALL_H, 1);
  wallN.position.set(0, MINIMARKET_WALL_H / 2, -MINIMARKET_HALF_D);

  const wallS = new THREE.Mesh(unitPlane, wallMat);
  wallS.rotation.y = Math.PI;
  wallS.scale.set(MINIMARKET_HALF_W * 2, MINIMARKET_WALL_H, 1);
  wallS.position.set(0, MINIMARKET_WALL_H / 2, MINIMARKET_HALF_D);

  const wallW = new THREE.Mesh(unitPlane, wallMat);
  wallW.rotation.y = Math.PI / 2;
  wallW.scale.set(MINIMARKET_HALF_D * 2, MINIMARKET_WALL_H, 1);
  wallW.position.set(-MINIMARKET_HALF_W, MINIMARKET_WALL_H / 2, 0);

  const wallE = new THREE.Mesh(unitPlane, wallMat);
  wallE.rotation.y = -Math.PI / 2;
  wallE.scale.set(MINIMARKET_HALF_D * 2, MINIMARKET_WALL_H, 1);
  wallE.position.set(MINIMARKET_HALF_W, MINIMARKET_WALL_H / 2, 0);

  const ceiling = new THREE.Mesh(unitPlane, ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.scale.set(MINIMARKET_HALF_W * 2, MINIMARKET_HALF_D * 2, 1);
  ceiling.position.set(0, MINIMARKET_WALL_H, 0);

  group.add(wallN, wallS, wallW, wallE, ceiling);

  // Dynamic Brand Accent Stripe + Back Header Banner
  const primaryMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45, side: THREE.DoubleSide })
  );
  const secondaryMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4, side: THREE.DoubleSide })
  );

  const stripeN = new THREE.Mesh(unitBox, primaryMat);
  stripeN.scale.set(MINIMARKET_HALF_W * 2 - 0.1, 0.36, 0.08);
  stripeN.position.set(0, MINIMARKET_WALL_H - 0.42, -MINIMARKET_HALF_D + 0.05);
  const stripeW = new THREE.Mesh(unitBox, primaryMat);
  stripeW.scale.set(0.08, 0.36, MINIMARKET_HALF_D * 2 - 0.1);
  stripeW.position.set(-MINIMARKET_HALF_W + 0.05, MINIMARKET_WALL_H - 0.42, 0);
  const stripeE = new THREE.Mesh(unitBox, primaryMat);
  stripeE.scale.set(0.08, 0.36, MINIMARKET_HALF_D * 2 - 0.1);
  stripeE.position.set(MINIMARKET_HALF_W - 0.05, MINIMARKET_WALL_H - 0.42, 0);
  group.add(stripeN, stripeW, stripeE);

  const bannerMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: trackTex(createBannerTex('ALFAMART', '#dc2626', '#facc15')),
      side: THREE.DoubleSide,
    })
  );
  const bannerMesh = new THREE.Mesh(unitPlane, bannerMat);
  bannerMesh.scale.set(9.2, 1.44, 1);
  bannerMesh.position.set(0, 3.08, -MINIMARKET_HALF_D + 0.12);
  group.add(bannerMesh);

  // Bright LED Ceiling Strips (no extra PointLights needed!)
  const ledMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })
  );
  for (const lz of [-3.6, 0, 3.6]) {
    const strip = new THREE.Mesh(unitBox, ledMat);
    strip.scale.set(10.5, 0.08, 0.32);
    strip.position.set(0, MINIMARKET_WALL_H - 0.05, lz);
    group.add(strip);
  }

  // Exit Glass Door + Welcome Mat
  const doorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
    })
  );
  const frameMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.4 })
  );
  const door = new THREE.Mesh(unitBox, doorMat);
  door.scale.set(2.8, 2.75, 0.12);
  door.position.set(0, 1.375, MINIMARKET_HALF_D - 0.08);
  const doorTop = new THREE.Mesh(unitBox, frameMat);
  doorTop.scale.set(3.1, 0.18, 0.18);
  doorTop.position.set(0, 2.8, MINIMARKET_HALF_D - 0.08);
  const matMesh = new THREE.Mesh(unitBox, secondaryMat);
  matMesh.scale.set(2.6, 0.04, 1.1);
  matMesh.position.set(0, 0.02, MINIMARKET_HALF_D - 0.85);
  group.add(door, doorTop, matMesh);

  const exitSignTex = trackTex(createBannerTex('KELUAR [E]', '#0f172a', '#22c55e'));
  const exitSign = new THREE.Mesh(
    unitPlane,
    trackMat(new THREE.MeshBasicMaterial({ map: exitSignTex, side: THREE.DoubleSide }))
  );
  exitSign.scale.set(2.6, 0.55, 1);
  exitSign.rotation.y = Math.PI;
  exitSign.position.set(0, 3.25, MINIMARKET_HALF_D - 0.15);
  group.add(exitSign);

  // Back Wall Glowing Beverage Cooler (Kulkas Minuman)
  const coolerFrameMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.5 })
  );
  const coolerGlowMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#e0f2fe', side: THREE.DoubleSide })
  );
  const bottleColors = ['#38bdf8', '#22c55e', '#ef4444', '#f59e0b', '#a855f7'];
  const bottleMats = bottleColors.map((col) =>
    trackMat(new THREE.MeshBasicMaterial({ color: col }))
  );

  const coolerX = 2.6;
  const coolerBody = new THREE.Mesh(unitBox, coolerFrameMat);
  coolerBody.scale.set(7.6, 2.45, 0.85);
  coolerBody.position.set(coolerX, 1.225, -MINIMARKET_HALF_D + 0.45);
  group.add(coolerBody);

  // 4 glowing glass door bays stocked with colored drink rows
  for (let bay = 0; bay < 4; bay++) {
    const bx = coolerX - 2.7 + bay * 1.8;
    const panel = new THREE.Mesh(unitPlane, coolerGlowMat);
    panel.scale.set(1.58, 2.05, 1);
    panel.position.set(bx, 1.22, -MINIMARKET_HALF_D + 0.89);
    group.add(panel);

    // 3 shelves of bright drink cans/bottles inside each cooler bay
    for (let row = 0; row < 3; row++) {
      const ry = 0.62 + row * 0.62;
      for (let c = 0; c < 4; c++) {
        const bottle = new THREE.Mesh(unitBox, bottleMats[(bay + row + c) % bottleMats.length]);
        bottle.scale.set(0.24, 0.36, 0.08);
        bottle.position.set(bx - 0.5 + c * 0.33, ry, -MINIMARKET_HALF_D + 0.91);
        group.add(bottle);
      }
    }
  }

  // Freezer chest (Es Krim) beside cooler on left-back corner
  const freezerBody = new THREE.Mesh(unitBox, trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.3 })));
  freezerBody.scale.set(2.4, 0.95, 1.1);
  freezerBody.position.set(-3.2, 0.475, -MINIMARKET_HALF_D + 0.65);
  const freezerLid = new THREE.Mesh(unitBox, doorMat);
  freezerLid.scale.set(2.25, 0.08, 0.95);
  freezerLid.position.set(-3.2, 0.96, -MINIMARKET_HALF_D + 0.65);
  group.add(freezerBody, freezerLid);

  // Stocked Retail Gondola Aisles (Rak Jualan)
  const rackFrameMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.55, metalness: 0.25 })
  );
  const goodsMats = [
    trackMat(new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.6 })),
    trackMat(new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.6 })),
    trackMat(new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.6 })),
    trackMat(new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.6 })),
    trackMat(new THREE.MeshStandardMaterial({ color: '#ec4899', roughness: 0.6 })),
    trackMat(new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.6 })),
  ];

  const rackPositions = [
    { x: 0.8, z: -1.8, w: 0.95, d: 4.2 },
    { x: 4.1, z: -1.8, w: 0.95, d: 4.2 },
    { x: 4.1, z: 3.1, w: 0.95, d: 2.6 },
  ];
  const obstacles: Array<{ x: number; z: number; hw: number; hd: number }> = [
    { x: coolerX, z: -MINIMARKET_HALF_D + 0.45, hw: 3.9, hd: 0.65 },
    { x: -3.2, z: -MINIMARKET_HALF_D + 0.65, hw: 1.3, hd: 0.7 },
    { x: -5.2, z: 1.6, hw: 1.3, hd: 2.1 }, // cashier counter
  ];

  rackPositions.forEach((rp, rIdx) => {
    obstacles.push({ x: rp.x, z: rp.z, hw: rp.w / 2 + 0.25, hd: rp.d / 2 + 0.25 });
    const spine = new THREE.Mesh(unitBox, rackFrameMat);
    spine.scale.set(0.14, 1.85, rp.d);
    spine.position.set(rp.x, 0.925, rp.z);
    group.add(spine);

    for (let s = 0; s < 3; s++) {
      const sy = 0.48 + s * 0.56;
      const shelf = new THREE.Mesh(unitBox, rackFrameMat);
      shelf.scale.set(rp.w, 0.06, rp.d);
      shelf.position.set(rp.x, sy, rp.z);
      group.add(shelf);

      const slots = Math.max(3, Math.floor(rp.d / 0.68));
      for (let i = 0; i < slots; i++) {
        const gz = rp.z - rp.d / 2 + 0.36 + i * ((rp.d - 0.72) / Math.max(1, slots - 1));
        for (const side of [-1, 1]) {
          const item = new THREE.Mesh(unitBox, goodsMats[(rIdx * 5 + s * 3 + i + (side > 0 ? 1 : 0)) % goodsMats.length]);
          item.scale.set(0.28, 0.34, 0.42);
          item.position.set(rp.x + side * 0.26, sy + 0.2, gz);
          group.add(item);
        }
      }
    }
  });

  // Cashier Counter (Meja Kasir) on the West Side
  const counterBase = new THREE.Mesh(unitBox, primaryMat);
  counterBase.scale.set(1.35, 1.02, 3.6);
  counterBase.position.set(-5.2, 0.51, 1.6);
  const counterTop = new THREE.Mesh(unitBox, trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 })));
  counterTop.scale.set(1.5, 0.09, 3.76);
  counterTop.position.set(-5.2, 1.04, 1.6);
  // POS Monitor
  const posMon = new THREE.Mesh(unitBox, coolerFrameMat);
  posMon.scale.set(0.12, 0.38, 0.52);
  posMon.position.set(-5.2, 1.32, 1.2);
  group.add(counterBase, counterTop, posMon);

  // Subtle floor ring in front of cashier
  const cashierRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.75, 1.02, 24)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: '#22c55e',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  cashierRing.rotation.x = -Math.PI / 2;
  cashierRing.position.set(-3.4, 0.03, 1.6);
  group.add(cashierRing);

  // Uniformed Cashier NPC behind the counter
  let cashierRig: LowPolyCharacterRig | null = null;
  let cashierLabel: THREE.Sprite | null = null;

  const rebuildCashier = (theme: BrandTheme) => {
    if (cashierRig) {
      cashierRig.animator?.dispose();
      group.remove(cashierRig.group);
    }
    if (cashierLabel) {
      group.remove(cashierLabel);
      cashierLabel.material.dispose();
    }
    const app = resolveAppearance({
      gender: theme.cashierName.startsWith('Mas') ? 'male' : 'female',
      agency: 'pemda',
      uniformStyle: 'kasual_mall',
      hijab: theme.cashierName.startsWith('Teh'),
      shirtColor: theme.shirt,
      pantsColor: '#1e293b',
    });
    cashierRig = createLowPolyCharacterRig(app, {
      label: theme.cashierName,
      isSoftwareGl,
      includeShadowDisc: true,
      isOfficialAsn: false,
    });
    cashierRig.group.position.set(-6.35, 0, 1.6);
    cashierRig.group.rotation.y = 0; // face +X toward aisle
    group.add(cashierRig.group);

    cashierLabel = createCharacterLabelSprite('MEJA KASIR [F]', theme.primary);
    cashierLabel.position.set(-5.2, 2.55, 1.6);
    cashierLabel.scale.set(1.75, 0.38, 1);
    group.add(cashierLabel);
  };

  let currentBrand: MinimarketBrandId = 'alfamart';
  rebuildCashier(BRAND_THEMES.alfamart);

  // CRITICAL: attach interior room to scene graph so toggling group.visible actually renders it!
  scene.add(group);

  let elapsed = 0;

  return {
    group,
    setBrand(brand, displayName) {
      if (currentBrand === brand && !displayName) return;
      currentBrand = brand;
      const t = BRAND_THEMES[brand];
      primaryMat.color.set(t.primary);
      secondaryMat.color.set(t.secondary);
      const nextTex = trackTex(createBannerTex((displayName || t.label).toUpperCase(), t.primary, t.secondary));
      if (bannerMat.map) bannerMat.map.dispose();
      bannerMat.map = nextTex;
      bannerMat.needsUpdate = true;
      rebuildCashier(t);
    },
    setVisible(visible) {
      group.visible = visible;
    },
    canWalkTo(localX, localZ, radius = 0.45) {
      if (Math.abs(localX) > MINIMARKET_HALF_W - 0.55 - radius) return false;
      if (Math.abs(localZ) > MINIMARKET_HALF_D - 0.55 - radius) return false;
      for (const o of obstacles) {
        if (
          Math.abs(localX - o.x) < o.hw + radius &&
          Math.abs(localZ - o.z) < o.hd + radius
        ) {
          return false;
        }
      }
      return true;
    },
    isNearExit(localX, localZ) {
      return Math.hypot(localX - MINIMARKET_EXIT_POS.x, localZ - MINIMARKET_EXIT_POS.z) < 2.2;
    },
    isNearCashier(localX, localZ) {
      return Math.hypot(localX - (-3.4), localZ - 1.6) < 2.4;
    },
    update(dt) {
      if (!group.visible) return;
      elapsed += dt;
      cashierRing.scale.setScalar(1 + Math.sin(elapsed * 3.2) * 0.06);
      if (cashierRig) {
        cashierRig.animator?.updateLocomotion(dt, 0, 0, false);
      }
    },
    dispose() {
      cashierRig?.animator?.dispose();
      scene.remove(group);
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      ownedTexs.forEach((t) => t.dispose());
      if (cashierLabel) cashierLabel.material.dispose();
    },
  };
}
