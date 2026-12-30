import * as THREE from 'three';
import { resolveAppearance, type UniformStyle } from '../shared/types';
import {
  createCharacterLabelSprite,
  createLowPolyCharacterRig,
  type LowPolyCharacterRig,
} from './characterRig3d';

export type MppServiceId = 'ktp' | 'sim' | 'npwp';

export interface MppCounterDef {
  id: MppServiceId;
  name: string;
  officerName: string;
  agencyLabel: string;
  subtitle: string;
  accentColor: string;
  promptLabel: string;
  x: number;
  z: number;
  counterX: number;
  counterZ: number;
  counterHalfW: number;
  counterHalfD: number;
  gender: 'male' | 'female';
  hijab: boolean;
  uniformStyle: UniformStyle;
  shirtColor: string;
  fee: number;
  docTitle: string;
  description: string;
}

export const MPP_INTERIOR_ORIGIN = new THREE.Vector3(68, -64, 0);
export const MPP_HALF_W = 12.5;
export const MPP_HALF_D = 9.0;
export const MPP_EXIT_POS = { x: 0, z: 7.8 };
export const MPP_SPAWN_POS = { x: 0, z: 3.5, angle: -Math.PI / 2 };

export const MPP_COUNTERS: MppCounterDef[] = [
  {
    id: 'ktp',
    name: 'Loket 1 · KTP Elektronik',
    officerName: 'Bu Dewi (Dukcapil)',
    agencyLabel: 'Disdukcapil Indramayu',
    subtitle: 'Cetak KTP-el, KK & Akta',
    accentColor: '#0284c7',
    promptLabel: '[F] Layanan KTP / KK (Dukcapil)',
    x: -7.2,
    z: -4.2,
    counterX: -7.2,
    counterZ: -2.8,
    counterHalfW: 2.3,
    counterHalfD: 1.0,
    gender: 'female',
    hijab: true,
    uniformStyle: 'khaki',
    shirtColor: '#c7aa76',
    fee: 0,
    docTitle: 'Surat Pengantar KTP-el & KK Digital',
    description: 'Layanan perekaman & pembaruan data kependudukan Kabupaten Indramayu — Gratis tanpa pungli!',
  },
  {
    id: 'sim',
    name: 'Loket 2 · Perpanjangan SIM',
    officerName: 'Aiptu Hendra (Satlantas)',
    agencyLabel: 'Satlantas Polres Indramayu',
    subtitle: 'SIM A & SIM C Keliling 1 Pintu',
    accentColor: '#16a34a',
    promptLabel: '[F] Layanan SIM (Satlantas)',
    x: 0,
    z: -4.2,
    counterX: 0,
    counterZ: -2.8,
    counterHalfW: 2.3,
    counterHalfD: 1.0,
    gender: 'male',
    hijab: false,
    uniformStyle: 'putih_hitam',
    shirtColor: '#3f3f46',
    fee: 75000,
    docTitle: 'Resi Perpanjangan SIM C / A Resmi',
    description: 'Perpanjangan masa berlaku SIM resmi satu pintu dengan tarif PNBP transparan.',
  },
  {
    id: 'npwp',
    name: 'Loket 3 · NPWP & Perizinan',
    officerName: 'Pak Rizal (DPMPTSP)',
    agencyLabel: 'DPMPTSP & KPP Pratama',
    subtitle: 'NIB Usaha, NPWP & Legalisir',
    accentColor: '#f59e0b',
    promptLabel: '[F] Layanan NPWP / Perizinan',
    x: 7.2,
    z: -4.2,
    counterX: 7.2,
    counterZ: -2.8,
    counterHalfW: 2.3,
    counterHalfD: 1.0,
    gender: 'male',
    hijab: false,
    uniformStyle: 'korpri',
    shirtColor: '#1d4ed8',
    fee: 0,
    docTitle: 'Validasi NPWP & NIB Usaha Mikro',
    description: 'Pendaftaran NPWP elektronik, NIB UMKM, dan konsultasi perizinan daerah terpadu.',
  },
];

export interface MppInteriorSystem {
  group: THREE.Group;
  update: (dt: number, playerLocalX: number, playerLocalZ: number) => void;
  canWalkTo: (x: number, z: number, radius?: number) => boolean;
  findNearestCounter: (x: number, z: number, maxDist?: number) => MppCounterDef | null;
  isNearExit: (x: number, z: number, maxDist?: number) => boolean;
  dispose: () => void;
}

function createSignTex(title: string, sub: string, accent: string, bg = '#0f172a'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 14, 128);
  ctx.fillRect(498, 0, 14, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 31px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 48);
  ctx.fillStyle = accent;
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(sub, 256, 88);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

export function createMppInterior(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): MppInteriorSystem {
  const group = new THREE.Group();
  group.position.copy(MPP_INTERIOR_ORIGIN);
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

  // Bright civic hall materials
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e2e7ed',
      roughness: 0.34,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#eef2f6',
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const navyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5, metalness: 0.12 })
  );
  const deskMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45, metalness: 0.08 })
  );
  const benchMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55, metalness: 0.3 })
  );
  const ceilLightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f0f9ff' }));

  const roomW = MPP_HALF_W * 2 + 1;
  const roomD = MPP_HALF_D * 2 + 1;
  const wallH = 6.6;

  // Floor & ceiling
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW, roomD)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);
  const ceil = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW, roomD)), wallMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = wallH;
  group.add(ceil);

  // Emissive LED ceiling panels (zero dynamic lights!)
  const ledGeo = trackGeo(new THREE.BoxGeometry(4.2, 0.08, 1.1));
  for (const lx of [-6.5, 0, 6.5]) {
    for (const lz of [-3.5, 2.8]) {
      const led = new THREE.Mesh(ledGeo, ceilLightMat);
      led.position.set(lx, wallH - 0.08, lz);
      group.add(led);
    }
  }

  // Perimeter walls
  const nWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW, wallH, 0.5)), wallMat);
  nWall.position.set(0, wallH / 2, -MPP_HALF_D - 0.25);
  const sWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW, wallH, 0.5)), wallMat);
  sWall.position.set(0, wallH / 2, MPP_HALF_D + 0.25);
  const wWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, wallH, roomD)), wallMat);
  wWall.position.set(-MPP_HALF_W - 0.25, wallH / 2, 0);
  const eWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, wallH, roomD)), wallMat);
  eWall.position.set(MPP_HALF_W + 0.25, wallH / 2, 0);
  group.add(nWall, sWall, wWall, eWall);

  // Main header banner behind counters
  const headerTex = trackTex(
    createSignTex('MALL PELAYANAN PUBLIK', 'Layanan Terpadu 1 Pintu · Indramayu', '#facc15', '#1e3a8a')
  );
  const headerSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(13.2, 2.0)),
    trackMat(new THREE.MeshBasicMaterial({ map: headerTex, side: THREE.DoubleSide }))
  );
  headerSign.position.set(0, 4.9, -MPP_HALF_D + 0.12);
  group.add(headerSign);

  // Waiting room benches on both sides
  const benchGeo = trackGeo(new THREE.BoxGeometry(3.8, 0.52, 0.85));
  const bLeft = new THREE.Mesh(benchGeo, benchMat);
  bLeft.position.set(-6.8, 0.26, 3.2);
  const bRight = new THREE.Mesh(benchGeo, benchMat);
  bRight.position.set(6.8, 0.26, 3.2);
  group.add(bLeft, bRight);

  // Exit door (south wall)
  const exitFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.8, 3.3, 0.3)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#059669', roughness: 0.45 }))
  );
  exitFrame.position.set(MPP_EXIT_POS.x, 1.65, MPP_HALF_D - 0.08);
  const exitSignTex = trackTex(createSignTex('KELUAR MPP', 'Tekan [E] kembali ke kota', '#10b981'));
  const exitSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.2, 1.05)),
    trackMat(new THREE.MeshBasicMaterial({ map: exitSignTex, side: THREE.DoubleSide }))
  );
  exitSign.rotation.y = Math.PI;
  exitSign.position.set(MPP_EXIT_POS.x, 3.9, MPP_HALF_D - 0.14);
  const exitPad = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.2, 1.4)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.35, depthWrite: false }))
  );
  exitPad.rotation.x = -Math.PI / 2;
  exitPad.position.set(MPP_EXIT_POS.x, 0.03, MPP_EXIT_POS.z - 0.3);
  group.add(exitFrame, exitSign, exitPad);

  // 3 Unified Public Service Counters (KTP, SIM, NPWP/Perizinan) + Animated NPC Officers
  const officers: Array<{ def: MppCounterDef; rig: LowPolyCharacterRig; phase: number }> = [];
  const counterGeo = trackGeo(new THREE.BoxGeometry(4.4, 1.08, 1.05));
  const counterTopGeo = trackGeo(new THREE.BoxGeometry(4.6, 0.12, 1.25));
  const monGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.42, 0.08));
  const monMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));

  MPP_COUNTERS.forEach((c, idx) => {
    const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: c.accentColor, roughness: 0.42 }));
    const desk = new THREE.Mesh(counterGeo, deskMat);
    desk.position.set(c.counterX, 0.54, c.counterZ);
    const top = new THREE.Mesh(counterTopGeo, accentMat);
    top.position.set(c.counterX, 1.12, c.counterZ);
    const backdrop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 3.2, 0.18)), navyMat);
    backdrop.position.set(c.x, 1.6, -MPP_HALF_D + 0.15);
    const mon = new THREE.Mesh(monGeo, monMat);
    mon.position.set(c.counterX + 0.9, 1.42, c.counterZ);
    group.add(desk, top, backdrop, mon);

    const signTex = trackTex(createSignTex(c.name.toUpperCase(), c.subtitle, c.accentColor));
    const sign = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(4.4, 1.05)),
      trackMat(new THREE.MeshBasicMaterial({ map: signTex }))
    );
    sign.position.set(c.x, 3.0, -MPP_HALF_D + 0.28);
    group.add(sign);

    const ring = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.85, 1.12, 20)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: c.accentColor,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(c.counterX, 0.03, c.counterZ + 1.9);
    group.add(ring);

    const appearance = resolveAppearance({
      gender: c.gender,
      agency: 'pemda',
      uniformStyle: c.uniformStyle,
      hijab: c.hijab,
      shirtColor: c.shirtColor,
      pantsColor: '#1e293b',
    });
    const rig = createLowPolyCharacterRig(appearance, {
      label: c.officerName,
      isSoftwareGl,
      includeShadowDisc: true,
      isOfficialAsn: true,
    });
    rig.group.position.set(c.x, 0, c.z);
    rig.group.rotation.y = -Math.PI / 2; // faces +Z (toward visitors)
    group.add(rig.group);

    const label = createCharacterLabelSprite(c.name, c.accentColor);
    label.position.set(c.x, 2.55, c.z);
    label.scale.set(1.95, 0.42, 1);
    group.add(label);

    officers.push({ def: c, rig, phase: idx * 1.4 });
  });

  scene.add(group);

  const canWalkTo = (x: number, z: number, radius = 0.55): boolean => {
    if (x < -MPP_HALF_W + radius || x > MPP_HALF_W - radius) return false;
    if (z < -MPP_HALF_D + radius || z > MPP_HALF_D - radius) return false;
    // Counter zone
    for (const c of MPP_COUNTERS) {
      if (Math.abs(x - c.counterX) < c.counterHalfW + radius && Math.abs(z - c.counterZ) < c.counterHalfD + radius) {
        return false;
      }
    }
    // Waiting benches
    if (Math.abs(x - -6.8) < 2.0 + radius && Math.abs(z - 3.2) < 0.5 + radius) return false;
    if (Math.abs(x - 6.8) < 2.0 + radius && Math.abs(z - 3.2) < 0.5 + radius) return false;
    return true;
  };

  const findNearestCounter = (x: number, z: number, maxDist = 4.2): MppCounterDef | null => {
    let best: MppCounterDef | null = null;
    let bestD = maxDist;
    for (const c of MPP_COUNTERS) {
      const d = Math.hypot(x - c.counterX, z - (c.counterZ + 1.8));
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  };

  const isNearExit = (x: number, z: number, maxDist = 3.0): boolean => {
    return Math.hypot(x - MPP_EXIT_POS.x, z - MPP_EXIT_POS.z) < maxDist;
  };

  return {
    group,
    update: (dt: number, px: number, pz: number) => {
      for (const o of officers) {
        o.rig.animator?.updateLocomotion(dt, 0, 0, false);
        const d = Math.hypot(px - o.def.x, pz - o.def.z);
        const targetYaw = d < 6 ? -Math.atan2(pz - o.def.z, px - o.def.x) : -Math.PI / 2;
        const diff = ((targetYaw - o.rig.group.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        o.rig.group.rotation.y += diff * Math.min(1, dt * 5);
      }
    },
    canWalkTo,
    findNearestCounter,
    isNearExit,
    dispose: () => {
      for (const o of officers) o.rig.animator?.dispose();
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTexs) t.dispose();
      scene.remove(group);
    },
  };
}
