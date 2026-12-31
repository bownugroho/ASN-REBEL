import * as THREE from 'three';
import type {
  KaraokeDrinkId,
  KaraokeRoomId,
  ResolvedAppearance,
} from '../shared/types';
import {
  createCharacterLabelSprite,
  createLowPolyCharacterRig,
  type LowPolyCharacterRig,
} from './characterRig3d';

export const KARAOKE_INTERIOR_ORIGIN = new THREE.Vector3(368, -64, 0);
export const KARAOKE_HALF_W = 14.0;
export const KARAOKE_HALF_D = 11.5;
export const KARAOKE_WALL_H = 4.6;
export const KARAOKE_SPAWN_POS = { x: 0, z: 8.4, angle: -Math.PI / 2 };
export const KARAOKE_EXIT_POS = { x: 0, z: 10.4 };
export const KARAOKE_RECEPTION_POS = { x: 0, z: 4.8 };

export interface KaraokeRoomBookingState {
  roomId: KaraokeRoomId;
  drinks: KaraokeDrinkId[];
  withLc: boolean;
}

export interface KaraokeInteriorSystem {
  group: THREE.Group;
  setVenue: (venueId: string, venueName: string) => void;
  setVisible: (visible: boolean) => void;
  applyBooking: (booking: KaraokeRoomBookingState) => void;
  clearBooking: () => void;
  getBooking: () => KaraokeRoomBookingState | null;
  getRoomSingSpot: (roomId: KaraokeRoomId) => { x: number; z: number; angle: number };
  triggerSingPulse: () => void;
  canWalkTo: (localX: number, localZ: number, radius?: number) => boolean;
  isNearExit: (localX: number, localZ: number) => boolean;
  isNearReception: (localX: number, localZ: number) => boolean;
  getNearRoomId: (localX: number, localZ: number) => KaraokeRoomId | null;
  update: (dt: number) => void;
  dispose: () => void;
}

interface WallBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface RoomVisualHandle {
  id: KaraokeRoomId;
  centerX: number;
  centerZ: number;
  singSpot: { x: number; z: number; angle: number };
  bounds: WallBox;
  ledMats: THREE.MeshBasicMaterial[];
  doorSignMat: THREE.MeshBasicMaterial;
  drinkGroups: Record<KaraokeDrinkId, THREE.Group>;
  lcRig: LowPolyCharacterRig;
  lcBaseY: number;
  baseAccentHex: string;
}

const LC_PROFILES: Record<KaraokeRoomId, { name: string; shirt: string; hair: string; skirt: string; skin: string }> = {
  reguler: { name: 'LC · Bella', shirt: '#ec4899', hair: '#2a1a14', skirt: '#1e1b4b', skin: '#f1c7b0' },
  medium: { name: 'LC · Nadia', shirt: '#f59e0b', hair: '#1f1612', skirt: '#0f172a', skin: '#e8b99e' },
  vip: { name: 'LC · Clara', shirt: '#a855f7', hair: '#3b2016', skirt: '#111827', skin: '#f5d0bc' },
};

function createSignTex(
  title: string,
  subtitle: string,
  bg: string,
  border: string,
  textCol: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 100);
  ctx.fillStyle = textCol;
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 256, 44);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 18px sans-serif';
  ctx.fillText(subtitle, 256, 80);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTvScreenTex(roomLabel: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.5, '#1e1b4b');
  grad.addColorStop(1, '#111827');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle equalizer bars
  const barColors = [accent, '#38bdf8', '#f472b6', '#fbbf24'];
  for (let i = 0; i < 20; i++) {
    const bh = 28 + Math.round(Math.abs(Math.sin(i * 0.7)) * 88);
    ctx.fillStyle = barColors[i % barColors.length];
    ctx.globalAlpha = 0.72;
    ctx.fillRect(36 + i * 22, 180 - bh, 14, bh);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('♪ KARAOKE INDRAMAYU ♪', 256, 46);
  ctx.fillStyle = accent;
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(roomLabel, 256, 214);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 15px sans-serif';
  ctx.fillText('Pesan minuman & nyanyi bareng teman!', 256, 238);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCarpetTileTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2b2442';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#3b3159';
  ctx.lineWidth = 2;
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
  // Subtle geometric diamond accents
  ctx.fillStyle = '#4c3f70';
  for (let y = 32; y < 256; y += 64) {
    for (let x = 32; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 6, y);
      ctx.lineTo(x, y + 6);
      ctx.lineTo(x - 6, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLobbyMarbleTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 256, 256);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Vibrant, balanced-lit Karaoke venue interior shared by Achils, MM Karaoke & Ratu Karaoke.
 * Includes reception lobby, 3 separated rooms (Reguler, Medium, VIP) with curved sofas,
 * glass coffee tables, wall-mounted TVs, mic stands, emissive LED strips (no extra PointLights),
 * dynamic ordered drink/snack props, and optional animated LC companion NPCs.
 */
export function createKaraokeInterior(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): KaraokeInteriorSystem {
  const group = new THREE.Group();
  group.position.copy(KARAOKE_INTERIOR_ORIGIN);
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

  // Shared reusable primitives (high FPS, minimal draw overhead)
  const unitBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const unitCyl = trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1, 12));
  const unitSphere = trackGeo(new THREE.SphereGeometry(0.5, 10, 8));
  const unitPlane = trackGeo(new THREE.PlaneGeometry(1, 1));

  // Shared materials (crisp indoor tones, zero whiteout bloom)
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#3b3554', roughness: 0.78, metalness: 0.04, side: THREE.DoubleSide })
  );
  const lobbyWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#474066', roughness: 0.72, metalness: 0.05, side: THREE.DoubleSide })
  );
  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#27233a', roughness: 0.9, side: THREE.DoubleSide })
  );
  const carpetTex = trackTex(createCarpetTileTex());
  const carpetMat = trackMat(
    new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.92, side: THREE.DoubleSide })
  );
  const marbleTex = trackTex(createLobbyMarbleTex());
  const lobbyFloorMat = trackMat(
    new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.36, metalness: 0.06, side: THREE.DoubleSide })
  );
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1e1b2e', roughness: 0.55, metalness: 0.2 })
  );
  const leatherDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#3b1d36', roughness: 0.45, metalness: 0.08 })
  );
  const leatherVipMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#4a1c40', roughness: 0.4, metalness: 0.12 })
  );
  const cushionMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#9d174d', roughness: 0.65 })
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.8 })
  );
  const glassTopMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#a5f3fc',
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    })
  );
  const deskWoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#2e213d', roughness: 0.42, metalness: 0.12 })
  );
  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3, metalness: 0.72 })
  );
  const teaGlassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#d97706', transparent: true, opacity: 0.84, roughness: 0.18 })
  );
  const waterBottleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#bae6fd', transparent: true, opacity: 0.76, roughness: 0.15 })
  );
  const mocktailPinkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#f43f5e', transparent: true, opacity: 0.85, roughness: 0.16 })
  );
  const mocktailCyanMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#06b6d4', transparent: true, opacity: 0.85, roughness: 0.16 })
  );
  const plateMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32, metalness: 0.04 })
  );
  const snackGoldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.65 })
  );
  const snackRedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.55 })
  );

  // Track collision boxes (walls, desk, furniture)
  const solidBoxes: WallBox[] = [];
  const addBox = (
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    collide = false
  ): THREE.Mesh => {
    const m = new THREE.Mesh(unitBox, mat);
    m.position.set(cx, cy, cz);
    m.scale.set(sx, sy, sz);
    m.receiveShadow = !isSoftwareGl;
    group.add(m);
    if (collide) {
      solidBoxes.push({
        minX: cx - sx / 2,
        maxX: cx + sx / 2,
        minZ: cz - sz / 2,
        maxZ: cz + sz / 2,
      });
    }
    return m;
  };

  // Floor: North room zone carpet + South lobby tiled marble
  const northFloor = new THREE.Mesh(unitPlane, carpetMat);
  northFloor.rotation.x = -Math.PI / 2;
  northFloor.position.set(0, 0, -4.4);
  northFloor.scale.set(KARAOKE_HALF_W * 2, 14.2, 1);
  northFloor.receiveShadow = !isSoftwareGl;
  group.add(northFloor);

  const southFloor = new THREE.Mesh(unitPlane, lobbyFloorMat);
  southFloor.rotation.x = -Math.PI / 2;
  southFloor.position.set(0, 0.005, 7.1);
  southFloor.scale.set(KARAOKE_HALF_W * 2, 8.8, 1);
  southFloor.receiveShadow = !isSoftwareGl;
  group.add(southFloor);

  // Ceiling + recessed clean accent panels (non-blooming bright indoor strips)
  const ceiling = new THREE.Mesh(unitPlane, ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, KARAOKE_WALL_H, 0);
  ceiling.scale.set(KARAOKE_HALF_W * 2, KARAOKE_HALF_D * 2, 1);
  group.add(ceiling);

  const ceilStripMat = trackMat(new THREE.MeshBasicMaterial({ color: '#e2e8f0' }));
  [-8.8, 0, 8.8].forEach((sx) => {
    const strip = new THREE.Mesh(unitBox, ceilStripMat);
    strip.position.set(sx, KARAOKE_WALL_H - 0.06, 6.8);
    strip.scale.set(2.4, 0.06, 0.25);
    group.add(strip);
  });

  // Outer perimeter walls (thickness 0.35)
  const t = 0.35;
  addBox(0, KARAOKE_WALL_H / 2, -KARAOKE_HALF_D, KARAOKE_HALF_W * 2, KARAOKE_WALL_H, t, wallMat);
  addBox(0, KARAOKE_WALL_H / 2, KARAOKE_HALF_D, KARAOKE_HALF_W * 2, KARAOKE_WALL_H, t, lobbyWallMat);
  addBox(-KARAOKE_HALF_W, KARAOKE_WALL_H / 2, 0, t, KARAOKE_WALL_H, KARAOKE_HALF_D * 2, wallMat);
  addBox(KARAOKE_HALF_W, KARAOKE_WALL_H / 2, 0, t, KARAOKE_WALL_H, KARAOKE_HALF_D * 2, wallMat);

  // Exit door frame on South wall
  addBox(0, 1.3, KARAOKE_HALF_D - 0.22, 2.5, 2.6, 0.16, trimMat);
  const exitMat = trackMat(new THREE.MeshBasicMaterial({ color: '#10b981' }));
  const exitGlow = new THREE.Mesh(unitBox, exitMat);
  exitGlow.position.set(0, 2.75, KARAOKE_HALF_D - 0.26);
  exitGlow.scale.set(2.1, 0.14, 0.08);
  group.add(exitGlow);
  const exitSignTex = trackTex(createSignTex('KELUAR [E]', 'KEMBALI KE KOTA', '#064e3b', '#34d399', '#ecfdf5'));
  const exitSign = new THREE.Mesh(unitPlane, trackMat(new THREE.MeshBasicMaterial({ map: exitSignTex })));
  exitSign.position.set(0, 3.25, KARAOKE_HALF_D - 0.25);
  exitSign.rotation.y = Math.PI;
  exitSign.scale.set(2.6, 0.56, 1);
  group.add(exitSign);

  // Reception Lobby Counter at (0, 4.8)
  addBox(0, 0.55, 4.8, 4.8, 1.1, 1.15, deskWoodMat, true);
  addBox(0, 1.14, 4.8, 5.05, 0.08, 1.32, goldTrimMat);
  const recStripMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f472b6' }));
  addBox(0, 0.22, 5.4, 4.5, 0.08, 0.05, recStripMat);

  // Main Venue Banner above reception counter
  const bannerTexRef = { tex: trackTex(createSignTex('ACHILS KARAOKE', 'LOBBY & BOOKING ROOM [F]', '#1e1b4b', '#e879f9', '#fae8ff')) };
  const bannerMat = trackMat(new THREE.MeshBasicMaterial({ map: bannerTexRef.tex }));
  const lobbyBanner = new THREE.Mesh(unitPlane, bannerMat);
  lobbyBanner.position.set(0, 3.65, 2.95);
  lobbyBanner.scale.set(6.2, 1.28, 1);
  group.add(lobbyBanner);

  // Subtle decorative plants framing lobby corners
  const potMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.7 }));
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.75 }));
  [
    [-12.2, 9.6],
    [12.2, 9.6],
  ].forEach(([px, pz]) => {
    const pot = new THREE.Mesh(unitCyl, potMat);
    pot.position.set(px, 0.35, pz);
    pot.scale.set(0.65, 0.7, 0.65);
    const leaf = new THREE.Mesh(unitSphere, leafMat);
    leaf.position.set(px, 1.05, pz);
    leaf.scale.set(1.05, 1.15, 1.05);
    group.add(pot, leaf);
    solidBoxes.push({ minX: px - 0.55, maxX: px + 0.55, minZ: pz - 0.55, maxZ: pz + 0.55 });
  });

  // Receptionist NPC behind counter
  const receptionistAppearance: ResolvedAppearance = {
    gender: 'female',
    agency: 'pemda',
    uniformStyle: 'kasual_mall',
    hijab: false,
    bodySize: 'slim',
    skinTone: '#f1c7b0',
    faceShape: 'oval',
    hairStyle: 'kuncir',
    hairColor: '#231712',
    shirtColor: '#be185d',
    pantsColor: '#1e1b4b',
  };
  const receptionistRig = createLowPolyCharacterRig(receptionistAppearance, {
    isOfficialAsn: false,
    isSoftwareGl: true,
    includeShadowDisc: false,
  });
  receptionistRig.group.position.set(0, 0, 3.65);
  receptionistRig.group.rotation.y = -Math.PI / 2; // faces +Z lobby
  if (receptionistRig.labelSprite) receptionistRig.group.remove(receptionistRig.labelSprite);
  const recLabel = createCharacterLabelSprite('RESEPSIONIS · BOOKING [F]', '#f472b6');
  recLabel.position.set(0, 2.32, 0);
  receptionistRig.group.add(recLabel);
  group.add(receptionistRig.group);

  // Partition walls separating the 3 rooms cleanly with wide open doorways:
  // West (Reguler):  x = -14 .. -4.8, z = -11.5 .. 2.4 (door at x = -10.8 .. -8.0, z = 2.4)
  // Center (Medium): x = -4.6 .. +4.6, z = -11.5 .. -1.4 (door at x = -1.4 .. +1.4, z = -1.4)
  // East (VIP):      x = +4.8 .. +14, z = -11.5 .. 2.4 (door at x = +8.0 .. +10.8, z = 2.4)
  addBox(-4.7, KARAOKE_WALL_H / 2, -4.55, 0.34, KARAOKE_WALL_H, 13.9, wallMat, true);
  addBox(4.7, KARAOKE_WALL_H / 2, -4.55, 0.34, KARAOKE_WALL_H, 13.9, wallMat, true);

  // Front wall segments with wide 2.8m open doorways
  // Reguler front wall (z = 2.4)
  addBox(-12.4, KARAOKE_WALL_H / 2, 2.4, 3.2, KARAOKE_WALL_H, 0.34, wallMat, true);
  addBox(-6.4, KARAOKE_WALL_H / 2, 2.4, 3.2, KARAOKE_WALL_H, 0.34, wallMat, true);
  addBox(-9.4, 3.65, 2.4, 3.0, 1.9, 0.34, wallMat);
  // Medium front wall (z = -1.4)
  addBox(-3.0, KARAOKE_WALL_H / 2, -1.4, 3.2, KARAOKE_WALL_H, 0.34, wallMat, true);
  addBox(3.0, KARAOKE_WALL_H / 2, -1.4, 3.2, KARAOKE_WALL_H, 0.34, wallMat, true);
  addBox(0, 3.65, -1.4, 3.0, 1.9, 0.34, wallMat);
  // VIP front wall (z = 2.4)
  addBox(6.4, KARAOKE_WALL_H / 2, 2.4, 3.2, KARAOKE_WALL_H, 0.34, wallMat, true);
  addBox(12.4, KARAOKE_WALL_H / 2, 2.4, 3.2, KARAOKE_WALL_H, 0.34, wallMat, true);
  addBox(9.4, 3.65, 2.4, 3.0, 1.9, 0.34, wallMat);

  // Helper to construct each room's curved sofa, glass table, TV, mic stand, LED strips, drinks & LC NPC
  const buildRoom = (
    id: KaraokeRoomId,
    label: string,
    priceLabel: string,
    accentHex: string,
    cx: number,
    cz: number,
    doorZ: number,
    width: number,
    depth: number,
    isVip: boolean
  ): RoomVisualHandle => {
    const ledMat = trackMat(new THREE.MeshBasicMaterial({ color: accentHex }));
    const ledMats: THREE.MeshBasicMaterial[] = [ledMat];

    // Doorframe LED trim + overhead room sign
    addBox(cx - 1.45, 1.35, doorZ, 0.14, 2.7, 0.42, trimMat);
    addBox(cx + 1.45, 1.35, doorZ, 0.14, 2.7, 0.42, trimMat);
    addBox(cx, 2.72, doorZ, 3.0, 0.14, 0.44, ledMat);

    const doorTex = trackTex(createSignTex(label, priceLabel, '#1e1b33', accentHex, '#f8fafc'));
    const doorSignMat = trackMat(new THREE.MeshBasicMaterial({ map: doorTex }));
    const doorSign = new THREE.Mesh(unitPlane, doorSignMat);
    doorSign.position.set(cx, 3.45, doorZ + 0.22);
    doorSign.scale.set(2.9, 0.65, 1);
    group.add(doorSign);

    // Subtle colored LED accent strips inside room (baseboard + ceiling cove — NO extra PointLights)
    addBox(cx, 0.12, -KARAOKE_HALF_D + 0.24, width - 1.2, 0.08, 0.06, ledMat);
    addBox(cx, KARAOKE_WALL_H - 0.18, -KARAOKE_HALF_D + 0.26, width - 1.4, 0.08, 0.08, ledMat);
    addBox(cx - width / 2 + 0.26, KARAOKE_WALL_H - 0.18, cz, 0.08, 0.08, depth - 1.8, ledMat);
    addBox(cx + width / 2 - 0.26, KARAOKE_WALL_H - 0.18, cz, 0.08, 0.08, depth - 1.8, ledMat);

    // Wall-mounted flat TV screen on north wall
    const tvZ = -KARAOKE_HALF_D + 0.34;
    const tvY = 2.08;
    const tvW = isVip ? 4.4 : 3.4;
    const tvH = isVip ? 2.25 : 1.85;
    addBox(cx, tvY, tvZ, tvW + 0.26, tvH + 0.26, 0.14, trimMat);
    addBox(cx, tvY, tvZ - 0.06, tvW + 0.48, tvH + 0.44, 0.04, ledMat);
    const tvTex = trackTex(createTvScreenTex(label.toUpperCase(), accentHex));
    const tvScreen = new THREE.Mesh(unitPlane, trackMat(new THREE.MeshBasicMaterial({ map: tvTex })));
    tvScreen.position.set(cx, tvY, tvZ + 0.09);
    tvScreen.scale.set(tvW, tvH, 1);
    group.add(tvScreen);

    // Standing Microphone + weighted base in front of TV
    const micX = cx - (isVip ? 1.15 : 0.85);
    const micZ = tvZ + 2.0;
    const micBase = new THREE.Mesh(unitCyl, trimMat);
    micBase.position.set(micX, 0.05, micZ);
    micBase.scale.set(0.45, 0.1, 0.45);
    const micPole = new THREE.Mesh(unitCyl, chromeMat);
    micPole.position.set(micX, 0.78, micZ);
    micPole.scale.set(0.05, 1.45, 0.05);
    const micHead = new THREE.Mesh(unitSphere, chromeMat);
    micHead.position.set(micX, 1.54, micZ - 0.05);
    micHead.scale.set(0.11, 0.15, 0.11);
    group.add(micBase, micPole, micHead);

    // Curved / wraparound plush sofa facing the TV (-Z)
    const sofaZ = cz + (isVip ? 1.8 : 1.0);
    const sofaMat = isVip ? leatherVipMat : leatherDarkMat;
    const sofaSpan = isVip ? 5.2 : 4.2;

    // Back seat segment
    addBox(cx, 0.28, sofaZ, sofaSpan * 0.76, 0.56, 1.15, sofaMat, true);
    addBox(cx, 0.72, sofaZ + 0.48, sofaSpan * 0.76, 0.72, 0.28, sofaMat);
    // Angled curved wings (left & right)
    [-1, 1].forEach((side) => {
      const wing = new THREE.Group();
      wing.position.set(cx + side * (sofaSpan * 0.42), 0, sofaZ - 0.78);
      wing.rotation.y = side * -0.45;
      const wSeat = new THREE.Mesh(unitBox, sofaMat);
      wSeat.position.set(0, 0.28, 0);
      wSeat.scale.set(1.12, 0.56, 1.9);
      const wBack = new THREE.Mesh(unitBox, sofaMat);
      wBack.position.set(side * 0.45, 0.72, 0);
      wBack.scale.set(0.26, 0.72, 1.9);
      wing.add(wSeat, wBack);
      group.add(wing);

      // Decorative throw pillow
      const pillow = new THREE.Mesh(unitBox, cushionMat);
      pillow.position.set(cx + side * (sofaSpan * 0.26), 0.74, sofaZ + 0.22);
      pillow.scale.set(0.55, 0.42, 0.18);
      pillow.rotation.z = side * 0.14;
      group.add(pillow);
    });
    solidBoxes.push({
      minX: cx - sofaSpan * 0.52,
      maxX: cx + sofaSpan * 0.52,
      minZ: sofaZ - 1.55,
      maxZ: sofaZ + 0.65,
    });

    // Glass Coffee Table centered in front of the curved sofa
    const tblZ = sofaZ - 1.55;
    const tblW = isVip ? 2.8 : 2.2;
    const tblD = 1.15;
    const tblTop = new THREE.Mesh(unitBox, glassTopMat);
    tblTop.position.set(cx, 0.56, tblZ);
    tblTop.scale.set(tblW, 0.06, tblD);
    group.add(tblTop);
    addBox(cx, 0.52, tblZ, tblW - 0.16, 0.05, tblD - 0.16, chromeMat);
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(unitCyl, chromeMat);
      leg.position.set(cx + lx * (tblW * 0.42), 0.26, tblZ + lz * (tblD * 0.36));
      leg.scale.set(0.08, 0.52, 0.08);
      group.add(leg);
    });
    solidBoxes.push({
      minX: cx - tblW / 2 - 0.1,
      maxX: cx + tblW / 2 + 0.1,
      minZ: tblZ - tblD / 2 - 0.1,
      maxZ: tblZ + tblD / 2 + 0.1,
    });

    // Dynamic Drink & Snack Prop Pools sitting right on top of the glass coffee table (y = 0.59)
    const tableY = 0.59;
    const waterTeaGroup = new THREE.Group();
    [-0.62, -0.34].forEach((ox) => {
      const glass = new THREE.Mesh(unitCyl, teaGlassMat);
      glass.position.set(cx + ox, tableY + 0.14, tblZ + 0.1);
      glass.scale.set(0.14, 0.28, 0.14);
      waterTeaGroup.add(glass);
    });
    const bottle = new THREE.Mesh(unitCyl, waterBottleMat);
    bottle.position.set(cx - 0.48, tableY + 0.22, tblZ - 0.18);
    bottle.scale.set(0.13, 0.44, 0.13);
    waterTeaGroup.add(bottle);
    waterTeaGroup.visible = false;
    group.add(waterTeaGroup);

    const mocktailGroup = new THREE.Group();
    [
      { ox: 0.36, oz: 0.16, mat: mocktailPinkMat },
      { ox: 0.68, oz: -0.08, mat: mocktailCyanMat },
    ].forEach(({ ox, oz, mat }) => {
      const stem = new THREE.Mesh(unitCyl, chromeMat);
      stem.position.set(cx + ox, tableY + 0.08, tblZ + oz);
      stem.scale.set(0.05, 0.16, 0.05);
      const cup = new THREE.Mesh(unitCyl, mat);
      cup.position.set(cx + ox, tableY + 0.24, tblZ + oz);
      cup.scale.set(0.19, 0.22, 0.19);
      mocktailGroup.add(stem, cup);
    });
    mocktailGroup.visible = false;
    group.add(mocktailGroup);

    const snackGroup = new THREE.Group();
    const plate = new THREE.Mesh(unitCyl, plateMat);
    plate.position.set(cx, tableY + 0.03, tblZ);
    plate.scale.set(0.72, 0.06, 0.72);
    snackGroup.add(plate);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const bite = new THREE.Mesh(unitBox, i % 2 === 0 ? snackGoldMat : snackRedMat);
      bite.position.set(cx + Math.cos(ang) * 0.19, tableY + 0.09, tblZ + Math.sin(ang) * 0.19);
      bite.scale.set(0.14, 0.1, 0.18);
      bite.rotation.y = ang;
      snackGroup.add(bite);
    }
    snackGroup.visible = false;
    group.add(snackGroup);

    // Optional animated LC (Lady Companion) NPC seated on the room sofa (hidden until booked with LC!)
    const lcMeta = LC_PROFILES[id];
    const lcAppearance: ResolvedAppearance = {
      gender: 'female',
      agency: 'pemda',
      uniformStyle: 'kasual_mall',
      hijab: false,
      bodySize: 'slim',
      skinTone: lcMeta.skin,
      faceShape: 'oval',
      hairStyle: 'kuncir',
      hairColor: lcMeta.hair,
      shirtColor: lcMeta.shirt,
      pantsColor: lcMeta.skirt,
    };
    const lcRig = createLowPolyCharacterRig(lcAppearance, {
      isOfficialAsn: false,
      isSoftwareGl: true,
      includeShadowDisc: false,
    });
    const lcBaseY = 0.08;
    lcRig.group.position.set(cx + (isVip ? 1.1 : 0.85), lcBaseY, sofaZ - 0.18);
    lcRig.group.rotation.y = Math.PI / 2; // faces -Z toward TV & player!
    if (lcRig.labelSprite) lcRig.group.remove(lcRig.labelSprite);
    const lcLabel = createCharacterLabelSprite(lcMeta.name, accentHex);
    lcLabel.position.set(0, 2.15, 0);
    lcRig.group.add(lcLabel);
    // Seated sofa posture
    if (lcRig.skeleton) {
      lcRig.skeleton.leftThigh.rotation.z = Math.PI * 0.44;
      lcRig.skeleton.rightThigh.rotation.z = Math.PI * 0.44;
      lcRig.skeleton.leftShin.rotation.z = -Math.PI * 0.42;
      lcRig.skeleton.rightShin.rotation.z = -Math.PI * 0.42;
    }
    lcRig.group.visible = false;
    group.add(lcRig.group);

    return {
      id,
      centerX: cx,
      centerZ: cz,
      singSpot: { x: micX + 0.55, z: micZ + 0.55, angle: Math.PI / 2 },
      bounds: {
        minX: cx - width / 2 + 0.25,
        maxX: cx + width / 2 - 0.25,
        minZ: -KARAOKE_HALF_D + 0.25,
        maxZ: doorZ - 0.2,
      },
      ledMats,
      doorSignMat,
      drinkGroups: {
        water_tea: waterTeaGroup,
        mocktail: mocktailGroup,
        snack_platter: snackGroup,
      },
      lcRig,
      lcBaseY,
      baseAccentHex: accentHex,
    };
  };

  const rooms: Record<KaraokeRoomId, RoomVisualHandle> = {
    reguler: buildRoom('reguler', 'ROOM REGULER', 'RP 30.000', '#38bdf8', -9.4, -4.5, 2.4, 9.2, 13.8, false),
    medium: buildRoom('medium', 'ROOM MEDIUM', 'RP 45.000', '#f59e0b', 0, -6.4, -1.4, 9.2, 10.0, false),
    vip: buildRoom('vip', 'ROOM VIP LOUNGE', 'RP 60.000', '#e879f9', 9.4, -4.5, 2.4, 9.2, 13.8, true),
  };

  scene.add(group);

  let activeBooking: KaraokeRoomBookingState | null = null;
  let elapsed = 0;
  let pulseTimer = 0;

  const setVenue = (_venueId: string, venueName: string) => {
    bannerTexRef.tex.dispose();
    const nextTex = createSignTex(venueName, 'LOBBY & BOOKING ROOM [F]', '#1e1b4b', '#e879f9', '#fae8ff');
    bannerTexRef.tex = nextTex;
    bannerMat.map = nextTex;
    bannerMat.needsUpdate = true;
  };

  const clearBooking = () => {
    activeBooking = null;
    (Object.keys(rooms) as KaraokeRoomId[]).forEach((rid) => {
      const r = rooms[rid];
      r.drinkGroups.water_tea.visible = false;
      r.drinkGroups.mocktail.visible = false;
      r.drinkGroups.snack_platter.visible = false;
      r.lcRig.group.visible = false;
    });
  };

  const applyBooking = (booking: KaraokeRoomBookingState) => {
    clearBooking();
    activeBooking = { ...booking, drinks: [...booking.drinks] };
    const r = rooms[booking.roomId];
    if (!r) return;
    booking.drinks.forEach((dId) => {
      if (r.drinkGroups[dId]) r.drinkGroups[dId].visible = true;
    });
    r.lcRig.group.visible = booking.withLc;
    pulseTimer = 2.6;
  };

  const canWalkTo = (localX: number, localZ: number, radius = 0.45): boolean => {
    if (
      localX - radius < -KARAOKE_HALF_W + 0.35 ||
      localX + radius > KARAOKE_HALF_W - 0.35 ||
      localZ - radius < -KARAOKE_HALF_D + 0.35 ||
      localZ + radius > KARAOKE_HALF_D - 0.35
    ) {
      return false;
    }
    for (const b of solidBoxes) {
      if (
        localX + radius > b.minX &&
        localX - radius < b.maxX &&
        localZ + radius > b.minZ &&
        localZ - radius < b.maxZ
      ) {
        return false;
      }
    }
    return true;
  };

  const update = (dt: number) => {
    if (!group.visible) return;
    elapsed += dt;
    if (pulseTimer > 0) pulseTimer = Math.max(0, pulseTimer - dt);

    // Gentle receptionist idle breathing
    receptionistRig.animator?.updateLocomotion(dt, 0, 0, false);

    // Animate active booked room's LC companion (clapping & cheering smoothly!) & LED mood pulse
    if (activeBooking) {
      const r = rooms[activeBooking.roomId];
      if (r) {
        const beat = Math.sin(elapsed * 6.5);
        const cheer = pulseTimer > 0 ? Math.abs(Math.sin(elapsed * 10)) * 0.45 : 0;
        const sk = r.lcRig.skeleton;
        if (activeBooking.withLc && r.lcRig.group.visible && sk) {
          r.lcRig.group.position.y = r.lcBaseY + Math.abs(beat) * 0.04;
          sk.spine.rotation.z = Math.sin(elapsed * 3.2) * 0.08;
          // Cheerful clapping/swaying arms toward front
          sk.leftUpperArm.rotation.z = 0.65 + cheer;
          sk.rightUpperArm.rotation.z = 0.65 + cheer;
          sk.leftForearm.rotation.x = 0.38 + Math.abs(beat) * 0.25;
          sk.rightForearm.rotation.x = -0.38 - Math.abs(beat) * 0.25;
          sk.head.rotation.z = Math.sin(elapsed * 4.5) * 0.1;
          sk.leftThigh.rotation.z = Math.PI * 0.44;
          sk.rightThigh.rotation.z = Math.PI * 0.44;
          sk.leftShin.rotation.z = -Math.PI * 0.42;
          sk.rightShin.rotation.z = -Math.PI * 0.42;
        }
        // Subtle rhythmic LED brightness shift (stays well under bloom threshold)
        const base = new THREE.Color(r.baseAccentHex);
        const pulseScale = pulseTimer > 0 ? 0.92 + Math.sin(elapsed * 8) * 0.12 : 0.88 + Math.sin(elapsed * 2.5) * 0.06;
        base.multiplyScalar(pulseScale);
        r.ledMats.forEach((m) => m.color.copy(base));
      }
    }
  };

  return {
    group,
    setVenue,
    setVisible: (visible: boolean) => {
      group.visible = visible;
    },
    applyBooking,
    clearBooking,
    getBooking: () => activeBooking,
    getRoomSingSpot: (roomId: KaraokeRoomId) => rooms[roomId].singSpot,
    triggerSingPulse: () => {
      pulseTimer = 3.2;
    },
    canWalkTo,
    isNearExit: (lx, lz) => Math.hypot(lx - KARAOKE_EXIT_POS.x, lz - KARAOKE_EXIT_POS.z) < 2.2,
    isNearReception: (lx, lz) => Math.hypot(lx - KARAOKE_RECEPTION_POS.x, lz - KARAOKE_RECEPTION_POS.z) < 2.8,
    getNearRoomId: (lx, lz) => {
      for (const rid of Object.keys(rooms) as KaraokeRoomId[]) {
        const b = rooms[rid].bounds;
        if (lx >= b.minX && lx <= b.maxX && lz >= b.minZ && lz <= b.maxZ) {
          return rid;
        }
      }
      return null;
    },
    update,
    dispose: () => {
      scene.remove(group);
      bannerTexRef.tex.dispose();
      receptionistRig.animator?.dispose();
      (Object.keys(rooms) as KaraokeRoomId[]).forEach((rid) => rooms[rid].lcRig.animator?.dispose());
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      ownedTexs.forEach((t) => t.dispose());
    },
  };
}
