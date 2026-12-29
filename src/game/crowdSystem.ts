import * as THREE from 'three';
import {
  BUILDINGS,
  isInsideBuilding,
  isOnRoad,
  ROADS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../shared/indramayuMap';
import {
  type BodySize,
  type HairStyle,
  resolveAppearance,
  type UniformStyle,
} from '../shared/types';
import { createLowPolyCharacterRig, type LowPolyCharacterRig } from './characterRig3d';

const SCALE = 0.08;
const wx = (x: number) => (x - WORLD_WIDTH / 2) * SCALE;
const wz = (y: number) => (y - WORLD_HEIGHT / 2) * SCALE;

interface CrowdAgent {
  rig: LowPolyCharacterRig;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  axis: 'h' | 'v';
  dir: 1 | -1;
  minPos: number;
  maxPos: number;
  pauseTimer: number;
  stopCooldown: number;
}

export interface CrowdSimulationSystem {
  group: THREE.Group;
  update: (dt: number, playerX: number, playerY: number) => void;
  dispose: () => void;
}

const SKIN_TONES = ['#f5cfa6', '#e8b88a', '#d7a173', '#c48a5b', '#b57849', '#9c6238'];
const SHIRT_PALETTE = ['#e2e8f0', '#0284c7', '#10b981', '#f59e0b', '#e11d48', '#6366f1', '#14b8a6', '#475569'];
const PANTS_PALETTE = ['#1e293b', '#334155', '#4b5563', '#3b2f2f', '#1f2937'];
const HAIR_PALETTE = ['#111827', '#1e1b18', '#3b2820', '#4a3228'];
const HAIR_STYLES_M: HairStyle[] = ['rapi', 'pendek', 'belah_tengah', 'keriting'];
const HAIR_STYLES_F: HairStyle[] = ['bob', 'kuncir', 'panjang', 'poni'];
const BODY_SIZES: BodySize[] = ['slim', 'normal', 'normal', 'stocky', 'muscular'];
const OUTFITS: UniformStyle[] = ['kasual_mall', 'batik', 'putih_hitam', 'kasual_mall'];

function rand(seed: number): number {
  const s = Math.sin(seed * 91.7 + 13.3) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Lightweight sidewalk crowd simulation populating Indramayu streets outside
 * malls, minimarkets, cafés, and government offices with obstacle/player avoidance,
 * entrance pauses, and smooth mocap-style idle/walk blending.
 */
export function createCrowdSimulation(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): CrowdSimulationSystem {
  const group = new THREE.Group();
  const agents: CrowdAgent[] = [];
  const targetCount = isSoftwareGl ? 8 : 16;

  // Collect valid sidewalk patrol corridors along road edges (strictly clear of asphalt & buildings)
  interface Corridor {
    axis: 'h' | 'v';
    fixed: number;
    minPos: number;
    maxPos: number;
  }
  const corridors: Corridor[] = [];
  for (const r of ROADS) {
    if (r.orientation === 'h' && r.w > 460) {
      for (const side of [-1, 1] as const) {
        const sy = side < 0 ? r.y - 12 : r.y + r.h + 12;
        corridors.push({ axis: 'h', fixed: sy, minPos: r.x + 120, maxPos: r.x + r.w - 120 });
      }
    } else if (r.orientation === 'v' && r.h > 460) {
      for (const side of [-1, 1] as const) {
        const sx = side < 0 ? r.x - 12 : r.x + r.w + 12;
        corridors.push({ axis: 'v', fixed: sx, minPos: r.y + 120, maxPos: r.y + r.h - 120 });
      }
    }
  }

  // Highlighted destination spots where pedestrians occasionally pause briefly (mall, minimarket, cafe, office)
  const pauseSpots = BUILDINGS.filter(
    (b) => b.kind === 'mall' || b.kind === 'minimarket' || b.kind === 'cafe' || b.kind === 'agency'
  ).map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 }));

  for (let i = 0; i < targetCount; i++) {
    const cor = corridors[(i * 3) % corridors.length];
    if (!cor) continue;
    const isFemale = i % 2 === 1;
    const t = 0.12 + rand(i * 11) * 0.76;
    const px = cor.axis === 'h' ? cor.minPos + (cor.maxPos - cor.minPos) * t : cor.fixed;
    const py = cor.axis === 'h' ? cor.fixed : cor.minPos + (cor.maxPos - cor.minPos) * t;
    if (isOnRoad(px, py, 2) || isInsideBuilding(px, py, 5)) continue;

    const appearance = resolveAppearance({
      gender: isFemale ? 'female' : 'male',
      agency: 'pemda',
      uniformStyle: OUTFITS[i % OUTFITS.length],
      hijab: isFemale && i % 3 === 0,
      bodySize: BODY_SIZES[i % BODY_SIZES.length],
      skinTone: SKIN_TONES[i % SKIN_TONES.length],
      hairStyle: isFemale ? HAIR_STYLES_F[i % HAIR_STYLES_F.length] : HAIR_STYLES_M[i % HAIR_STYLES_M.length],
      hairColor: HAIR_PALETTE[i % HAIR_PALETTE.length],
      shirtColor: SHIRT_PALETTE[i % SHIRT_PALETTE.length],
      pantsColor: PANTS_PALETTE[i % PANTS_PALETTE.length],
    });

    const rig = createLowPolyCharacterRig(appearance, {
      isSoftwareGl,
      includeShadowDisc: true,
      isOfficialAsn: false,
    });
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const angle = cor.axis === 'h' ? (dir === 1 ? 0 : Math.PI) : (dir === 1 ? Math.PI / 2 : -Math.PI / 2);
    rig.group.position.set(wx(px), 0.22, wz(py));
    rig.group.rotation.y = -angle;
    group.add(rig.group);

    agents.push({
      rig,
      x: px,
      y: py,
      vx: 0,
      vy: 0,
      angle,
      speed: 24 + rand(i * 19) * 18,
      axis: cor.axis,
      dir,
      minPos: cor.minPos,
      maxPos: cor.maxPos,
      pauseTimer: rand(i * 7) > 0.78 ? 1.5 + rand(i * 13) * 3.0 : 0,
      stopCooldown: 4 + rand(i * 23) * 8,
    });
  }

  scene.add(group);

  return {
    group,
    update: (dt: number, playerX: number, playerY: number) => {
      for (let i = 0; i < agents.length; i++) {
        const a = agents[i];

        // Distance culling & dynamic radius recycling so ~16 NPCs stay lively around the player
        const dPlayer = Math.hypot(a.x - playerX, a.y - playerY);
        if (dPlayer > 1150) {
          a.rig.group.visible = false;
          // Recycle agent silently onto a corridor closer to the player
          const cor = corridors[(i * 3 + Math.floor(playerX * 0.05 + playerY * 0.03)) % corridors.length];
          if (cor) {
            const clampedCoord = Math.max(
              cor.minPos,
              Math.min(cor.maxPos, cor.axis === 'h' ? playerX + (rand(i * 17) - 0.5) * 900 : playerY + (rand(i * 29) - 0.5) * 900)
            );
            const nx = cor.axis === 'h' ? clampedCoord : cor.fixed;
            const ny = cor.axis === 'h' ? cor.fixed : clampedCoord;
            if (Math.hypot(nx - playerX, ny - playerY) < 950 && !isOnRoad(nx, ny, 2) && !isInsideBuilding(nx, ny, 5)) {
              a.axis = cor.axis;
              a.minPos = cor.minPos;
              a.maxPos = cor.maxPos;
              a.x = nx;
              a.y = ny;
              a.rig.group.position.set(wx(nx), 0.22, wz(ny));
              a.rig.group.visible = true;
            }
          }
          continue;
        }
        a.rig.group.visible = true;

        if (a.pauseTimer > 0) {
          a.pauseTimer -= dt;
          if (dPlayer < 520) a.rig.animator?.updateLocomotion(dt, 0, 0, false);
          continue;
        }

        // Occasional brief natural stop outside mall, minimarket, café, or government office
        a.stopCooldown -= dt;
        if (a.stopCooldown <= 0) {
          const nearPoi = pauseSpots.some((p) => Math.hypot(p.x - a.x, p.y - a.y) < 165);
          if (nearPoi && Math.random() < 0.45) {
            a.pauseTimer = 2.0 + Math.random() * 3.5;
            a.stopCooldown = 9 + Math.random() * 10;
            a.rig.animator?.updateLocomotion(dt, 0, 0, false);
            continue;
          }
          a.stopCooldown = 4 + Math.random() * 5;
        }

        // Base desired velocity along sidewalk corridor
        let tx = a.axis === 'h' ? a.dir * a.speed : 0;
        let ty = a.axis === 'v' ? a.dir * a.speed : 0;

        // Lightweight separation steering against nearby pedestrians
        for (let j = 0; j < agents.length; j++) {
          if (i === j) continue;
          const b = agents[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.1 && distSq < 260) {
            const dist = Math.sqrt(distSq);
            const push = (16 - dist) * 2.1;
            tx += (dx / dist) * push;
            ty += (dy / dist) * push;
          }
        }

        // Polite player avoidance so crowd never walks straight through the player
        if (dPlayer > 0.1 && dPlayer < 38) {
          const push = (38 - dPlayer) * 1.4;
          tx += ((a.x - playerX) / dPlayer) * push;
          ty += ((a.y - playerY) / dPlayer) * push;
        }

        const mag = Math.hypot(tx, ty);
        const clampedSpeed = Math.min(a.speed * 1.15, mag);
        if (mag > 0.5) {
          a.vx = (tx / mag) * clampedSpeed;
          a.vy = (ty / mag) * clampedSpeed;
        } else {
          a.vx = 0;
          a.vy = 0;
        }

        const nx = a.x + a.vx * dt;
        const ny = a.y + a.vy * dt;

        // Keep pedestrians safely on sidewalks (outside asphalt & building footprints)
        if (!isOnRoad(nx, ny, 1.5) && !isInsideBuilding(nx, ny, 3.5)) {
          a.x = nx;
          a.y = ny;
        } else {
          a.dir = a.dir === 1 ? -1 : 1;
        }

        // Flip direction smoothly at corridor endpoints
        const pos = a.axis === 'h' ? a.x : a.y;
        if (pos > a.maxPos) {
          a.dir = -1;
          a.pauseTimer = 1.2;
        } else if (pos < a.minPos) {
          a.dir = 1;
          a.pauseTimer = 1.2;
        }

        const desiredAng = Math.atan2(a.vy, a.vx);
        const diff = ((desiredAng - a.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        a.angle += diff * Math.min(1, dt * 8);

        a.rig.group.position.set(wx(a.x), 0.22, wz(a.y));
        a.rig.group.rotation.y = -a.angle;

        // Update skeletal animation only when reasonably close (~42m)
        if (dPlayer < 520) {
          a.rig.animator?.updateLocomotion(dt, clampedSpeed * 1.85, diff * 2, false);
        }
      }
    },
    dispose: () => {
      for (const a of agents) {
        a.rig.animator?.dispose();
      }
      scene.remove(group);
    },
  };
}
