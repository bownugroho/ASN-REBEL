import * as THREE from 'three';
import { createCharacterLabelSprite } from './characterRig3d';

export const MASJID_INTERIOR_ORIGIN = new THREE.Vector3(308, -64, 0);
export const MASJID_HALF_W = 11.5;
export const MASJID_HALF_D = 9.5;
export const MASJID_WALL_H = 5.6;
export const MASJID_SPAWN_POS = { x: 0.4, z: 4.0, angle: -Math.PI / 2 };
export const MASJID_EXIT_POS = { x: 0, z: 8.2 };
export const MASJID_WUDHU_POS = { x: -7.8, z: 4.5 };
export const MASJID_PRAYER_POS = { x: 0, z: -2.2 };

export interface MasjidInteriorSystem {
  group: THREE.Group;
  setTitle: (title: string) => void;
  setVisible: (visible: boolean) => void;
  canWalkTo: (localX: number, localZ: number, radius?: number) => boolean;
  isNearExit: (localX: number, localZ: number) => boolean;
  isNearWudhu: (localX: number, localZ: number) => boolean;
  isNearPrayerHall: (localX: number, localZ: number) => boolean;
  triggerWudhuRipple: () => void;
  update: (dt: number) => void;
  dispose: () => void;
}

function createCarpetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle emerald weave stripes
  ctx.fillStyle = '#047857';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(0, y, 512, 32);
  }
  // Golden shaf prayer row divider lines
  ctx.fillStyle = '#eab308';
  for (let y = 16; y < 512; y += 128) {
    ctx.fillRect(0, y, 512, 6);
    ctx.fillStyle = '#fde047';
    for (let x = 24; x < 512; x += 64) {
      ctx.beginPath();
      ctx.arc(x, y + 36, 12, Math.PI, 0);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.fillStyle = '#eab308';
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTileTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#7dd3fc';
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
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCalligraphyBanner(title: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 96);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 34px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 256, 44);
  ctx.fillStyle = '#d1fae5';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('RUANG SHOLAT & TEMPAT WUDHU', 256, 80);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Serene, lightweight Masjid interior with shaf-lined prayer carpet, arched mihrab,
 * warm chandelier lighting, and dedicated Tempat Wudhu with animated water ripples.
 */
export function createMasjidInterior(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): MasjidInteriorSystem {
  const group = new THREE.Group();
  group.position.copy(MASJID_INTERIOR_ORIGIN);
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
  const cyl12 = trackGeo(new THREE.CylinderGeometry(0.45, 0.5, 1, 12));

  // Marble Floor + Prayer Carpet with Shaf Lines
  const marbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#eee9df',
      roughness: 0.38,
      metalness: 0.05,
      side: THREE.DoubleSide,
    })
  );
  const floor = new THREE.Mesh(unitPlane, marbleMat);
  floor.rotation.x = -Math.PI / 2;
  floor.scale.set(MASJID_HALF_W * 2, MASJID_HALF_D * 2, 1);
  floor.receiveShadow = !isSoftwareGl;
  group.add(floor);

  const carpetTex = trackTex(createCarpetTexture());
  const carpetMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: carpetTex,
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );
  const carpet = new THREE.Mesh(unitPlane, carpetMat);
  carpet.rotation.x = -Math.PI / 2;
  carpet.scale.set(14.5, 13.0, 1);
  carpet.position.set(1.6, 0.025, -1.6);
  group.add(carpet);

  // Cream-ivory walls & ceiling (all DoubleSide)
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#efe9dc',
      roughness: 0.88,
      side: THREE.DoubleSide,
    })
  );
  const ceilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f2ece0',
      roughness: 0.92,
      side: THREE.DoubleSide,
    })
  );
  const greenMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#065f46', roughness: 0.55, side: THREE.DoubleSide })
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.32, metalness: 0.65 })
  );

  const wallN = new THREE.Mesh(unitPlane, wallMat);
  wallN.scale.set(MASJID_HALF_W * 2, MASJID_WALL_H, 1);
  wallN.position.set(0, MASJID_WALL_H / 2, -MASJID_HALF_D);

  const wallS = new THREE.Mesh(unitPlane, wallMat);
  wallS.rotation.y = Math.PI;
  wallS.scale.set(MASJID_HALF_W * 2, MASJID_WALL_H, 1);
  wallS.position.set(0, MASJID_WALL_H / 2, MASJID_HALF_D);

  const wallW = new THREE.Mesh(unitPlane, wallMat);
  wallW.rotation.y = Math.PI / 2;
  wallW.scale.set(MASJID_HALF_D * 2, MASJID_WALL_H, 1);
  wallW.position.set(-MASJID_HALF_W, MASJID_WALL_H / 2, 0);

  const wallE = new THREE.Mesh(unitPlane, wallMat);
  wallE.rotation.y = -Math.PI / 2;
  wallE.scale.set(MASJID_HALF_D * 2, MASJID_WALL_H, 1);
  wallE.position.set(MASJID_HALF_W, MASJID_WALL_H / 2, 0);

  const ceiling = new THREE.Mesh(unitPlane, ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.scale.set(MASJID_HALF_W * 2, MASJID_HALF_D * 2, 1);
  ceiling.position.set(0, MASJID_WALL_H, 0);

  group.add(wallN, wallS, wallW, wallE, ceiling);

  // Ornamental Green & Gold Wainscoting Band
  const dadoN = new THREE.Mesh(unitBox, greenMat);
  dadoN.scale.set(MASJID_HALF_W * 2 - 0.1, 1.35, 0.08);
  dadoN.position.set(0, 0.675, -MASJID_HALF_D + 0.06);
  const dadoTrim = new THREE.Mesh(unitBox, goldMat);
  dadoTrim.scale.set(MASJID_HALF_W * 2 - 0.1, 0.1, 0.1);
  dadoTrim.position.set(0, 1.38, -MASJID_HALF_D + 0.07);
  group.add(dadoN, dadoTrim);

  // Mihrab (Qibla niche on North wall) + Mimbar platform
  const mihrabBack = new THREE.Mesh(unitBox, greenMat);
  mihrabBack.scale.set(4.2, 4.4, 0.45);
  mihrabBack.position.set(1.6, 2.2, -MASJID_HALF_D + 0.28);
  const mihrabArch = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.75, 0.18, 8, 20, Math.PI)),
    goldMat
  );
  mihrabArch.position.set(1.6, 2.75, -MASJID_HALF_D + 0.56);
  const mihrabL = new THREE.Mesh(unitBox, goldMat);
  mihrabL.scale.set(0.28, 2.8, 0.35);
  mihrabL.position.set(-0.15, 1.4, -MASJID_HALF_D + 0.5);
  const mihrabR = new THREE.Mesh(unitBox, goldMat);
  mihrabR.scale.set(0.28, 2.8, 0.35);
  mihrabR.position.set(3.35, 1.4, -MASJID_HALF_D + 0.5);
  group.add(mihrabBack, mihrabArch, mihrabL, mihrabR);

  // Mimbar wooden pulpit step
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.65 }));
  const mimbar = new THREE.Mesh(unitBox, woodMat);
  mimbar.scale.set(1.6, 0.65, 1.15);
  mimbar.position.set(4.6, 0.325, -MASJID_HALF_D + 1.2);
  group.add(mimbar);

  // Dynamic Mosque Banner above Mihrab
  const bannerMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: trackTex(createCalligraphyBanner('MASJID AGUNG INDRAMAYU')),
      side: THREE.DoubleSide,
    })
  );
  const banner = new THREE.Mesh(unitPlane, bannerMat);
  banner.scale.set(7.4, 1.45, 1);
  banner.position.set(1.6, 4.75, -MASJID_HALF_D + 0.3);
  group.add(banner);

  // 4 Marble Columns with gold bases
  const pillarCoords = [
    { x: -3.2, z: -2.6 },
    { x: 6.4, z: -2.6 },
    { x: -3.2, z: 3.2 },
    { x: 6.4, z: 3.2 },
  ];
  const obstacles: Array<{ x: number; z: number; hw: number; hd: number }> = [
    { x: 4.6, z: -MASJID_HALF_D + 1.2, hw: 0.95, hd: 0.75 }, // mimbar
    { x: -9.5, z: 3.8, hw: 1.5, hd: 3.6 }, // wudhu basin wall
  ];
  pillarCoords.forEach((p) => {
    obstacles.push({ x: p.x, z: p.z, hw: 0.65, hd: 0.65 });
    const col = new THREE.Mesh(cyl12, marbleMat);
    col.scale.set(0.8, MASJID_WALL_H, 0.8);
    col.position.set(p.x, MASJID_WALL_H / 2, p.z);
    const ring = new THREE.Mesh(cyl12, goldMat);
    ring.scale.set(0.96, 0.25, 0.96);
    ring.position.set(p.x, 0.125, p.z);
    group.add(col, ring);
  });

  // Warm Hanging Chandelier (emissive halo rings — zero extra expensive PointLights!)
  const warmGlowMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#fef08a', side: THREE.DoubleSide })
  );
  const chandeStem = new THREE.Mesh(cyl12, goldMat);
  chandeStem.scale.set(0.14, 1.5, 0.14);
  chandeStem.position.set(1.6, MASJID_WALL_H - 0.75, -1.6);
  const chandeRing1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.5, 0.08, 8, 24)), goldMat);
  chandeRing1.rotation.x = Math.PI / 2;
  chandeRing1.position.set(1.6, 4.15, -1.6);
  const chandeGlow = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.15, 20)), warmGlowMat);
  chandeGlow.rotation.x = Math.PI / 2;
  chandeGlow.position.set(1.6, 4.1, -1.6);
  group.add(chandeStem, chandeRing1, chandeGlow);

  // Dedicated TEMPAT WUDHU Alcove (West Side)
  const wudhuTileTex = trackTex(createTileTex());
  const wudhuFloor = new THREE.Mesh(
    unitPlane,
    trackMat(new THREE.MeshStandardMaterial({ map: wudhuTileTex, roughness: 0.22, side: THREE.DoubleSide }))
  );
  wudhuFloor.rotation.x = -Math.PI / 2;
  wudhuFloor.scale.set(5.4, 9.0, 1);
  wudhuFloor.position.set(-8.6, 0.03, 3.8);
  group.add(wudhuFloor);

  // Tiled trough basin + 4 chrome faucets
  const basinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.28, metalness: 0.15 })
  );
  const waterMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.82, side: THREE.DoubleSide })
  );
  const faucetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.2, metalness: 0.85 })
  );
  const basin = new THREE.Mesh(unitBox, marbleMat);
  basin.scale.set(1.35, 0.72, 6.2);
  basin.position.set(-9.8, 0.36, 3.8);
  const waterSurface = new THREE.Mesh(unitPlane, waterMat);
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.scale.set(0.95, 5.8, 1);
  waterSurface.position.set(-9.75, 0.74, 3.8);
  group.add(basin, waterSurface);

  // Low partition wall separating Wudhu from prayer hall slightly
  const divider = new THREE.Mesh(unitBox, greenMat);
  divider.scale.set(0.24, 1.9, 5.6);
  divider.position.set(-5.7, 0.95, 4.4);
  group.add(divider);
  obstacles.push({ x: -5.7, z: 4.4, hw: 0.32, hd: 2.95 });

  for (let i = 0; i < 4; i++) {
    const fz = 1.6 + i * 1.45;
    const pipe = new THREE.Mesh(unitBox, faucetMat);
    pipe.scale.set(0.45, 0.1, 0.1);
    pipe.position.set(-10.25, 1.05, fz);
    const drop = new THREE.Mesh(cyl12, basinMat);
    drop.scale.set(0.06, 0.32, 0.06);
    drop.position.set(-10.05, 0.9, fz);
    group.add(pipe, drop);
  }

  // Animated water ripple ring triggered during Wudhu
  const rippleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const rippleRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.18, 0.34, 24)), rippleMat);
  rippleRing.rotation.x = -Math.PI / 2;
  rippleRing.position.set(-9.65, 0.76, 4.5);
  group.add(rippleRing);

  // Interaction floor rings: Wudhu (cyan) & Sholat (emerald/gold)
  const wudhuRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.22, 24)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  wudhuRing.rotation.x = -Math.PI / 2;
  wudhuRing.position.set(MASJID_WUDHU_POS.x, 0.045, MASJID_WUDHU_POS.z);
  group.add(wudhuRing);

  const prayerRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(1.15, 1.48, 28)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  prayerRing.rotation.x = -Math.PI / 2;
  prayerRing.position.set(MASJID_PRAYER_POS.x + 1.6, 0.045, MASJID_PRAYER_POS.z);
  group.add(prayerRing);

  // Overhead labels
  const wudhuLabel = createCharacterLabelSprite('TEMPAT WUDHU [F]', '#0284c7');
  wudhuLabel.position.set(MASJID_WUDHU_POS.x, 2.55, MASJID_WUDHU_POS.z);
  wudhuLabel.scale.set(2.0, 0.44, 1);
  const sholatLabel = createCharacterLabelSprite('SHOLAT [F]', '#16a34a');
  sholatLabel.position.set(MASJID_PRAYER_POS.x + 1.6, 2.55, MASJID_PRAYER_POS.z);
  sholatLabel.scale.set(1.65, 0.36, 1);
  group.add(wudhuLabel, sholatLabel);

  // Arched Exit Door (South)
  const door = new THREE.Mesh(unitBox, woodMat);
  door.scale.set(3.2, 3.2, 0.16);
  door.position.set(0, 1.6, MASJID_HALF_D - 0.1);
  const exitBannerTex = trackTex(createCalligraphyBanner('KELUAR [E]'));
  const exitSign = new THREE.Mesh(
    unitPlane,
    trackMat(new THREE.MeshBasicMaterial({ map: exitBannerTex, side: THREE.DoubleSide }))
  );
  exitSign.scale.set(3.1, 0.65, 1);
  exitSign.rotation.y = Math.PI;
  exitSign.position.set(0, 3.7, MASJID_HALF_D - 0.16);
  group.add(door, exitSign);

  // CRITICAL: attach interior room to scene graph so toggling group.visible actually renders it!
  scene.add(group);

  let elapsed = 0;
  let rippleTimer = 0;

  return {
    group,
    setTitle(title) {
      const next = trackTex(createCalligraphyBanner(title));
      if (bannerMat.map) bannerMat.map.dispose();
      bannerMat.map = next;
      bannerMat.needsUpdate = true;
    },
    setVisible(visible) {
      group.visible = visible;
    },
    canWalkTo(localX, localZ, radius = 0.48) {
      if (Math.abs(localX) > MASJID_HALF_W - 0.6 - radius) return false;
      if (Math.abs(localZ) > MASJID_HALF_D - 0.6 - radius) return false;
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
      return Math.hypot(localX - MASJID_EXIT_POS.x, localZ - MASJID_EXIT_POS.z) < 2.3;
    },
    isNearWudhu(localX, localZ) {
      return Math.hypot(localX - MASJID_WUDHU_POS.x, localZ - MASJID_WUDHU_POS.z) < 2.4;
    },
    isNearPrayerHall(localX, localZ) {
      return (
        Math.hypot(localX - (MASJID_PRAYER_POS.x + 1.6), localZ - MASJID_PRAYER_POS.z) < 3.6
      );
    },
    triggerWudhuRipple() {
      rippleTimer = 2.6;
    },
    update(dt) {
      if (!group.visible) return;
      elapsed += dt;
      wudhuRing.scale.setScalar(1 + Math.sin(elapsed * 3.0) * 0.06);
      prayerRing.scale.setScalar(1 + Math.sin(elapsed * 2.4) * 0.05);
      if (rippleTimer > 0) {
        rippleTimer = Math.max(0, rippleTimer - dt);
        const phase = ((2.6 - rippleTimer) * 1.4) % 1;
        rippleRing.scale.setScalar(0.8 + phase * 3.2);
        rippleMat.opacity = (1 - phase) * 0.85;
      } else {
        rippleMat.opacity = 0;
      }
    },
    dispose() {
      scene.remove(group);
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      ownedTexs.forEach((t) => t.dispose());
      wudhuLabel.material.dispose();
      sholatLabel.material.dispose();
    },
  };
}
