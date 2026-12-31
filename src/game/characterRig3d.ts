import * as THREE from 'three';
import {
  AGENCY_MAP,
  AGENCY_UNIFORMS,
  type AgencyId,
  type AgencyUniformSpec,
  type BodySize,
  type FaceShape,
  type HairStyle,
  isMallOutfit,
  type ResolvedAppearance,
  UNIFORM_MAP,
} from '../shared/types';
import { CharacterAnimator, type HumanoidSkeleton } from './characterAnimator';

// Shared 3-step toon gradient texture for crisp bright low-poly cartoon shading
let cachedToonGrad: THREE.DataTexture | null = null;
export function getCartoonGradientTexture(): THREE.DataTexture {
  if (cachedToonGrad) return cachedToonGrad;
  const data = new Uint8Array([
    162, 162, 162, 255,
    218, 218, 218, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonGrad = tex;
  return tex;
}

// Module-level texture cache so repeated rebuilds (and NPCs/players) stay light & fast
const sharedTexCache = new Map<string, THREE.CanvasTexture>();

function getOrCreateCanvasTexture(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat = false
): THREE.CanvasTexture {
  const existing = sharedTexCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  sharedTexCache.set(key, tex);
  return tex;
}

function getGuruBatikTexture(): THREE.CanvasTexture {
  return getOrCreateCanvasTexture(
    'batik_guru_royal_blue',
    256,
    256,
    (ctx, w, h) => {
      // Royal blue batik base
      ctx.fillStyle = '#1d4f91';
      ctx.fillRect(0, 0, w, h);

      // Subtle diagonal diamond lattice
      ctx.strokeStyle = 'rgba(13, 39, 77, 0.55)';
      ctx.lineWidth = 2;
      const step = 32;
      for (let i = -h; i < w + h; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(i, h);
        ctx.lineTo(i + h, 0);
        ctx.stroke();
      }

      // Cyan floral diamond swirls (Korpri-inspired)
      const centers: Array<[number, number]> = [
        [64, 64],
        [192, 64],
        [64, 192],
        [192, 192],
      ];
      for (const [cx, cy] of centers) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#60a5fa';
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          const px = cx + Math.cos(a) * 26;
          const py = cy + Math.sin(a) * 26;
          ctx.beginPath();
          ctx.ellipse(px, py, 9, 4.5, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Golden-tan Korpri/PGRI emblem medallions staggered between cyan motifs
      const emblems: Array<[number, number]> = [
        [0, 0],
        [128, 0],
        [256, 0],
        [64, 128],
        [192, 128],
        [0, 256],
        [128, 256],
        [256, 256],
      ];
      for (const [ex, ey] of emblems) {
        // Winged cradle
        ctx.fillStyle = '#d4a954';
        ctx.beginPath();
        ctx.arc(ex, ey + 6, 17, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.lineTo(ex - 9, ey + 2);
        ctx.quadraticCurveTo(ex, ey + 15, ex + 9, ey + 2);
        ctx.closePath();
        ctx.fill();

        // Stylized banyan tree crown
        ctx.beginPath();
        ctx.arc(ex, ey - 5, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1d4f91';
        ctx.fillRect(ex - 6, ey - 1, 12, 8);
        ctx.fillStyle = '#d4a954';
        ctx.fillRect(ex - 2.5, ey - 1, 5, 9);
      }

      // Fine bright white-cyan highlights
      ctx.fillStyle = 'rgba(224, 242, 254, 0.7)';
      for (let x = 32; x < w; x += 64) {
        for (let y = 32; y < h; y += 64) {
          ctx.beginPath();
          ctx.arc(x, y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    true
  );
}

function getFlagPatchTexture(arcColor?: string): THREE.CanvasTexture {
  const key = `flag_patch_${arcColor || 'none'}`;
  return getOrCreateCanvasTexture(key, 96, 84, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Flag box
    const fx = 10;
    const fy = 8;
    const fw = w - 20;
    const fh = 48;
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(fx, fy, fw, fh / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx, fy + fh / 2, fw, fh / 2);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.strokeRect(fx, fy, fw, fh);

    // Optional arc ribbon beneath Indonesian flag
    if (arcColor) {
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = arcColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(8, 60, w - 16, 17, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('INDRAMAYU', w / 2, 69);
    }
  });
}

function getArmPatchTexture(bg: string, border: string, agency: AgencyId): THREE.CanvasTexture {
  const key = `arm_patch_${agency}_${bg}_${border}`;
  return getOrCreateCanvasTexture(key, 96, 112, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const isRound = agency === 'kpu' || agency === 'pengadilan' || agency === 'guru' || agency === 'kemenag';
    if (isRound) {
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = border;
      ctx.stroke();

      // Inner emblem dot/star
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = agency === 'kpu' ? '#dc2626' : '#0f172a';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Shield patch for Pemda, Kejaksaan, BPN
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(16, 14);
      ctx.lineTo(w - 16, 14);
      ctx.lineTo(w - 18, 66);
      ctx.quadraticCurveTo(w / 2, 102, 18, 66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Center crest
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(w / 2, 48, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = border;
      ctx.fillRect(w / 2 - 4, 40, 8, 16);
    }
  });
}

function getNameTagTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const clean = (text || 'NAMA').trim().toUpperCase().slice(0, 14);
  const key = `nametag_${clean}_${bg}_${fg}`;
  return getOrCreateCanvasTexture(key, 192, 48, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = fg;
    ctx.font = 'bold 21px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(clean, w / 2, h / 2 + 1, w - 16);
  });
}

function getChestLabelTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const key = `chestlabel_${text}_${bg}_${fg}`;
  return getOrCreateCanvasTexture(key, 192, 48, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = fg;
    ctx.font = text.length > 12 ? 'bold 16px sans-serif' : 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 1, w - 12);
  });
}

function getChestEmblemTexture(bg: string, accent: string, agency: AgencyId): THREE.CanvasTexture {
  const key = `chestemblem_${agency}_${bg}_${accent}`;
  return getOrCreateCanvasTexture(key, 96, 96, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();

    if (agency === 'bpn') {
      // Globe latitude/longitude motif
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, 16, 30, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(14, h / 2);
      ctx.lineTo(w - 14, h / 2);
      ctx.stroke();
    } else if (agency === 'kpu') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 11, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 - 4, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function getUniformGoldHemTexture(): THREE.CanvasTexture {
  return getOrCreateCanvasTexture('guru_gold_trim', 128, 32, (ctx, w, h) => {
    ctx.fillStyle = '#1d4f91';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d4a954';
    ctx.fillRect(0, 0, w, 6);
    ctx.fillRect(0, h - 6, w, 6);
    for (let x = 8; x < w; x += 22) {
      ctx.beginPath();
      ctx.arc(x, h / 2, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export interface LowPolyCharacterRig {
  group: THREE.Group;
  body: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  head: THREE.Mesh;
  hair: THREE.Mesh;
  hijabMesh: THREE.Mesh;
  labelSprite?: THREE.Sprite;
  labelKey?: string;
  skeleton?: HumanoidSkeleton;
  animator?: CharacterAnimator;
}

export interface RigOptions {
  label?: string;
  isSelf?: boolean;
  isSoftwareGl?: boolean;
  includeShadowDisc?: boolean;
  faceFrontZ?: boolean; // true for studio creator preview facing camera (+Z), false for world (+X)
  isOfficialAsn?: boolean; // default true; set false for NPCs, rioters, and police
  uniformNameText?: string; // displayed on chest nametag for official uniforms
  isPolice?: boolean; // draws police patrol uniform + peaked cap
}

function getBodyDimensions(bodySize: BodySize, isFemale: boolean) {
  const baseW = isFemale ? 0.56 : 0.64; // width along Z in world space (left-right)
  const baseD = isFemale ? 0.36 : 0.42; // depth along X in world space (front-back)
  switch (bodySize) {
    case 'slim':
      return {
        torsoW: baseW * 0.86,
        torsoD: baseD * 0.84,
        torsoH: 0.78,
        limbR: 0.84,
        legH: 0.82,
        shoulderExtra: 0,
        heightScale: 1.01,
      };
    case 'muscular':
      return {
        torsoW: baseW * 1.18,
        torsoD: baseD * 1.12,
        torsoH: 0.82,
        limbR: 1.18,
        legH: 0.8,
        shoulderExtra: 0.08,
        heightScale: 1.04,
      };
    case 'stocky':
      return {
        torsoW: baseW * 1.24,
        torsoD: baseD * 1.28,
        torsoH: 0.74,
        limbR: 1.16,
        legH: 0.72,
        shoulderExtra: 0.02,
        heightScale: 0.94,
      };
    case 'normal':
    default:
      return {
        torsoW: baseW,
        torsoD: baseD,
        torsoH: 0.78,
        limbR: 1.0,
        legH: 0.78,
        shoulderExtra: 0,
        heightScale: 1.0,
      };
  }
}

function getCottonFabricTexture(baseHex: string): THREE.CanvasTexture {
  const key = `pbr_cotton_${baseHex.toLowerCase()}`;
  return getOrCreateCanvasTexture(
    key,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);

      // Subtle vertical cloth fold shading
      for (let x = 0; x < w; x += 28) {
        const g = ctx.createLinearGradient(x, 0, x + 28, 0);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.5, 'rgba(0,0,0,0.06)');
        g.addColorStop(1, 'rgba(255,255,255,0.04)');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 28, h);
      }
      // Fine cross-hatch cotton weave grain
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.035)';
      for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);

      // Crisp double-stitched hem line at bottom
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(0, h - 18);
      ctx.lineTo(w, h - 18);
      ctx.moveTo(0, h - 12);
      ctx.lineTo(w, h - 12);
      ctx.stroke();
      ctx.setLineDash([]);
    },
    true
  );
}

function getDenimTexture(baseHex: string): THREE.CanvasTexture {
  const key = `pbr_denim_${baseHex.toLowerCase()}`;
  return getOrCreateCanvasTexture(
    key,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);

      // Authentic subtle thigh fade / whiskering highlight
      const fade = ctx.createLinearGradient(0, 0, w, 0);
      fade.addColorStop(0, 'rgba(15, 25, 45, 0.18)');
      fade.addColorStop(0.28, 'rgba(255, 255, 255, 0.10)');
      fade.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
      fade.addColorStop(0.72, 'rgba(255, 255, 255, 0.08)');
      fade.addColorStop(1, 'rgba(15, 25, 45, 0.2)');
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, w, h);

      // Fine diagonal twill weave
      ctx.strokeStyle = 'rgba(255,255,255,0.065)';
      ctx.lineWidth = 1;
      for (let i = -h; i < w + h; i += 6) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 48, h);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(12,24,48,0.08)';
      for (let i = -h; i < w + h; i += 9) {
        ctx.beginPath();
        ctx.moveTo(i + 3, 0);
        ctx.lineTo(i + 51, h);
        ctx.stroke();
      }

      // Gold-ochre denim topstitching seam lines
      ctx.strokeStyle = 'rgba(218, 178, 108, 0.52)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.moveTo(w * 0.06, 0);
      ctx.lineTo(w * 0.06, h);
      ctx.moveTo(w * 0.94, 0);
      ctx.lineTo(w * 0.94, h);
      ctx.stroke();
      ctx.setLineDash([]);
    },
    true
  );
}

function getCargoTwillTexture(baseHex: string): THREE.CanvasTexture {
  const key = `pbr_twill_${baseHex.toLowerCase()}`;
  return getOrCreateCanvasTexture(
    key,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);

      // Subtle diagonal ripstop/twill texture
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let i = -h; i < w + h; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h * 0.35, h);
        ctx.stroke();
      }
      // Subtle seam folds
      for (let x = 32; x < w; x += 64) {
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.fillRect(x, 0, 12, h);
      }
      ctx.strokeStyle = 'rgba(180,188,200,0.22)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(10, h);
      ctx.moveTo(w - 10, 0);
      ctx.lineTo(w - 10, h);
      ctx.stroke();
      ctx.setLineDash([]);
    },
    true
  );
}

function getHairStrandTexture(baseHex: string): THREE.CanvasTexture {
  const key = `pbr_hair_${baseHex.toLowerCase()}`;
  return getOrCreateCanvasTexture(
    key,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);

      // Fine longitudinal hair strands with subtle glossy highlights
      for (let x = 0; x < w; x += 3) {
        const bright = (x * 13) % 17;
        ctx.fillStyle =
          bright > 11
            ? 'rgba(255,244,230,0.14)'
            : bright < 5
              ? 'rgba(0,0,0,0.18)'
              : 'rgba(255,255,255,0.04)';
        ctx.fillRect(x, 0, 2, h);
      }
      // Soft anisotropic sheen band across mid-crown
      const sheen = ctx.createLinearGradient(0, h * 0.25, 0, h * 0.6);
      sheen.addColorStop(0, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, 'rgba(255,248,240,0.18)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, h * 0.25, w, h * 0.35);
    },
    true
  );
}

function getRealisticEyeTexture(isFemale: boolean): THREE.CanvasTexture {
  const key = `pbr_eye_${isFemale ? 'f' : 'm'}`;
  return getOrCreateCanvasTexture(key, 128, 96, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Soft almond sclera
    ctx.fillStyle = '#f8f5f2';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.52, w * 0.42, h * (isFemale ? 0.32 : 0.26), 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft upper lid inner shadow
    const lidGrad = ctx.createLinearGradient(0, h * 0.18, 0, h * 0.56);
    lidGrad.addColorStop(0, 'rgba(42,26,20,0.34)');
    lidGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lidGrad;
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.52, w * 0.42, h * (isFemale ? 0.32 : 0.26), 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm dark-brown iris
    const irR = isFemale ? 25 : 22;
    const irisGrad = ctx.createRadialGradient(w / 2, h * 0.54, 4, w / 2, h * 0.52, irR);
    irisGrad.addColorStop(0.0, '#140c08');
    irisGrad.addColorStop(0.55, '#4b2d1d');
    irisGrad.addColorStop(0.88, '#2b1910');
    irisGrad.addColorStop(1.0, '#110a07');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.52, irR, 0, Math.PI * 2);
    ctx.fill();

    // Lower warm amber iris crescent reflection
    ctx.strokeStyle = 'rgba(186, 128, 84, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.54, irR - 5, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();

    // Crisp pupil
    ctx.fillStyle = '#090707';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.52, isFemale ? 10.5 : 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Bright dual studio catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w * 0.43, h * 0.41, isFemale ? 6.2 : 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w * 0.59, h * 0.62, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line (subtly thicker & winged for female)
    ctx.strokeStyle = '#181110';
    ctx.lineWidth = isFemale ? 7.5 : 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.08, h * 0.51);
    ctx.quadraticCurveTo(w / 2, h * (isFemale ? 0.14 : 0.22), w * 0.92, h * (isFemale ? 0.46 : 0.52));
    ctx.stroke();
  });
}

function createSkinPbrMat(hex: string): THREE.MeshStandardMaterial {
  const c = new THREE.Color(hex);
  return new THREE.MeshStandardMaterial({
    color: c,
    roughness: 0.56,
    metalness: 0.02,
    emissive: c.clone().multiplyScalar(0.1),
  });
}

function createToonMat(color: string, _gradientMap: THREE.DataTexture, roughness = 0.78): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.03,
  });
}

function createTexturedMat(map: THREE.Texture, _gradientMap: THREE.DataTexture, roughness = 0.8): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map,
    roughness,
    metalness: 0.03,
  });
}

export function createCharacterLabelSprite(text: string, borderColor = '#f59e0b'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  canvas.width = 512;
  canvas.height = 112;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  let fontSize = 40;
  ctx.font = `bold ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  while (fontSize > 26 && ctx.measureText(text).width > 432) {
    fontSize -= 2;
    ctx.font = `bold ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  }
  const tw = Math.min(488, Math.max(176, ctx.measureText(text).width + 54));
  const x = (canvas.width - tw) / 2;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(x, 16, tw, 78, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fef3c7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, 56, 444);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.4, 0.52, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function buildHeadGeometry(faceShape: FaceShape, isFemale = false): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.285, 20, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    // Gentle jaw taper below cheek line for an attractive natural chin
    if (y < 0) {
      const t = Math.min(1, Math.abs(y) / 0.285);
      const jawFactor = faceShape === 'square' ? 0.88 : isFemale ? 0.68 : 0.74;
      const taper = 1 - t * t * (1 - jawFactor);
      z *= taper;
      x *= 1 - t * (isFemale ? 0.14 : 0.08);
    }
    // Slight smooth forehead fullness forward
    if (x > 0 && y > 0.02) {
      x *= 1.03;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function getHeadScale(faceShape: FaceShape): [number, number, number] {
  switch (faceShape) {
    case 'round':
      return [1.0, 0.98, 1.04];
    case 'square':
      return [0.98, 1.01, 1.03];
    case 'diamond':
      return [0.96, 1.08, 0.95];
    case 'oval':
    default:
      return [0.96, 1.1, 0.94];
  }
}

function buildHairGroup(
  hairStyle: HairStyle,
  hairMat: THREE.Material,
  castShadow: boolean
): THREE.Group {
  const hg = new THREE.Group();
  const make = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geo, hairMat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.scale.set(sx, sy, sz);
    m.castShadow = castShadow;
    hg.add(m);
    return m;
  };
  const capGeo = () => new THREE.SphereGeometry(0.305, 16, 12);
  const lockGeo = (rTop = 0.06, rBot = 0.015, len = 0.34) => new THREE.CylinderGeometry(rBot, rTop, len, 7);

  switch (hairStyle) {
    case 'rapi': {
      make(capGeo(), -0.025, 0.08, 0, 0, 0, 0, 1.02, 0.92, 1.02);
      make(lockGeo(0.11, 0.04, 0.32), 0.14, 0.25, 0.05, 0.18, 0, -1.05, 1.1, 1, 1.7);
      make(lockGeo(0.08, 0.03, 0.26), 0.17, 0.22, -0.1, -0.25, 0, -1.1, 1, 1, 1.2);
      make(lockGeo(0.075, 0.03, 0.24), -0.06, 0.05, -0.26, 0.1, 0, 0.1);
      make(lockGeo(0.075, 0.03, 0.24), -0.06, 0.05, 0.26, -0.1, 0, 0.1);
      break;
    }
    case 'belah_tengah': {
      // Reference male style: medium-length slightly messy parted black hair with layered sweeping bangs
      make(capGeo(), -0.03, 0.08, 0, 0, 0, 0, 1.04, 0.95, 1.05);
      // Full layered crown volume & back nape taper
      make(new THREE.SphereGeometry(0.24, 12, 10), -0.15, 0.02, 0, 0, 0, 0, 0.88, 1.12, 1.06);
      make(lockGeo(0.13, 0.03, 0.34), -0.21, -0.08, -0.08, 0.1, 0, 0.22, 1, 1, 1.15);
      make(lockGeo(0.13, 0.03, 0.34), -0.21, -0.08, 0.08, -0.1, 0, 0.22, 1, 1, 1.15);
      // Swept parted front bangs framing forehead symmetrically (slightly messy natural offsets)
      make(lockGeo(0.09, 0.02, 0.3), 0.22, 0.17, -0.13, 0.38, 0.18, -0.52, 0.95, 1, 1.25);
      make(lockGeo(0.075, 0.018, 0.28), 0.24, 0.14, -0.05, 0.2, 0.08, -0.44);
      make(lockGeo(0.09, 0.02, 0.3), 0.22, 0.17, 0.13, -0.38, -0.18, -0.52, 0.95, 1, 1.25);
      make(lockGeo(0.07, 0.018, 0.26), 0.23, 0.13, 0.06, -0.22, -0.06, -0.42);
      // Messy side tufts framing ears/temples
      make(lockGeo(0.08, 0.02, 0.28), 0.04, 0.05, -0.275, 0.26, 0, -0.12);
      make(lockGeo(0.08, 0.02, 0.28), 0.04, 0.05, 0.275, -0.26, 0, -0.12);
      make(lockGeo(0.07, 0.02, 0.22), 0.08, 0.31, -0.08, 0.25, 0, -0.88);
      make(lockGeo(0.07, 0.02, 0.22), 0.08, 0.31, 0.08, -0.25, 0, -0.88);
      break;
    }
    case 'keriting': {
      make(capGeo(), -0.02, 0.09, 0, 0, 0, 0, 1.05, 0.96, 1.06);
      const offsets: Array<[number, number, number, number]> = [
        [0, 0.28, 0, 0.16],
        [-0.14, 0.25, -0.14, 0.14],
        [-0.14, 0.25, 0.14, 0.14],
        [0.12, 0.24, -0.13, 0.13],
        [0.12, 0.24, 0.13, 0.13],
        [-0.22, 0.12, 0, 0.15],
        [-0.19, 0.11, -0.18, 0.13],
        [-0.19, 0.11, 0.18, 0.13],
      ];
      for (const [ox, oy, oz, r] of offsets) {
        make(new THREE.SphereGeometry(r, 8, 6), ox, oy, oz);
      }
      break;
    }
    case 'poni': {
      make(capGeo(), -0.025, 0.08, 0, 0, 0, 0, 1.03, 0.94, 1.05);
      make(new THREE.SphereGeometry(0.24, 10, 8), -0.14, 0.0, 0, 0, 0, 0, 0.88, 1.18, 1.08);
      make(lockGeo(0.11, 0.03, 0.26), 0.23, 0.17, -0.09, 0.1, 0, -0.35, 0.85, 1, 1.25);
      make(lockGeo(0.11, 0.03, 0.26), 0.23, 0.17, 0.09, -0.1, 0, -0.35, 0.85, 1, 1.25);
      make(lockGeo(0.09, 0.03, 0.24), 0.25, 0.18, 0, 0, 0, -0.22);
      break;
    }
    case 'kuncir': {
      // Reference female style: high ponytail of long wavy dark brown hair + wispy front bangs & framing strands
      make(capGeo(), -0.025, 0.08, 0, 0, 0, 0, 1.02, 0.95, 1.02);
      // Wispy airy forehead bangs
      make(lockGeo(0.055, 0.015, 0.24), 0.245, 0.17, 0.0, 0.05, 0, -0.24, 0.72, 1, 1.1);
      make(lockGeo(0.055, 0.015, 0.26), 0.23, 0.15, -0.1, 0.28, 0.15, -0.35, 0.75, 1, 1.05);
      make(lockGeo(0.055, 0.015, 0.26), 0.23, 0.15, 0.1, -0.28, -0.15, -0.35, 0.75, 1, 1.05);
      // Slender cheek-framing tendrils on both sides
      make(lockGeo(0.045, 0.012, 0.36), 0.11, -0.02, -0.255, 0.16, 0, 0.08);
      make(lockGeo(0.045, 0.012, 0.36), 0.11, -0.02, 0.255, -0.16, 0, 0.08);
      // High ponytail hair tie scrunchy at top-back crown
      const tie = new THREE.Mesh(
        new THREE.TorusGeometry(0.072, 0.024, 8, 12),
        new THREE.MeshStandardMaterial({ color: '#1e242b', roughness: 0.72 })
      );
      tie.position.set(-0.27, 0.2, 0);
      tie.rotation.set(0, Math.PI / 2, 0.55);
      hg.add(tie);
      // Cascading multi-strand high ponytail curving gracefully behind the back
      make(new THREE.SphereGeometry(0.11, 10, 8), -0.34, 0.21, 0, 0, 0, 0, 1.1, 1.0, 1.0);
      make(lockGeo(0.11, 0.028, 0.62), -0.41, -0.06, 0, 0, 0, -0.28, 0.92, 1, 1.05);
      make(lockGeo(0.08, 0.02, 0.58), -0.43, -0.09, -0.065, 0.12, 0, -0.3, 0.85, 1, 0.95);
      make(lockGeo(0.08, 0.02, 0.58), -0.43, -0.09, 0.065, -0.12, 0, -0.3, 0.85, 1, 0.95);
      make(lockGeo(0.065, 0.015, 0.36), -0.48, -0.34, 0.02, -0.08, 0, -0.12);
      break;
    }
    case 'bob': {
      make(capGeo(), -0.025, 0.08, 0, 0, 0, 0, 1.04, 0.95, 1.06);
      make(new THREE.SphereGeometry(0.27, 12, 10), -0.12, -0.06, 0, 0, 0, 0, 0.9, 1.18, 1.12);
      make(lockGeo(0.09, 0.04, 0.38), 0.05, -0.04, -0.275, 0.08, 0, 0.06);
      make(lockGeo(0.09, 0.04, 0.38), 0.05, -0.04, 0.275, -0.08, 0, 0.06);
      make(lockGeo(0.09, 0.025, 0.24), 0.22, 0.17, -0.08, 0.18, 0, -0.34, 0.8, 1, 1.2);
      make(lockGeo(0.09, 0.025, 0.24), 0.22, 0.17, 0.08, -0.18, 0, -0.34, 0.8, 1, 1.2);
      break;
    }
    case 'panjang': {
      make(capGeo(), -0.025, 0.08, 0, 0, 0, 0, 1.03, 0.95, 1.04);
      make(lockGeo(0.21, 0.11, 0.72), -0.24, -0.22, 0, 0, 0, 0.08, 0.72, 1, 1.32);
      make(lockGeo(0.08, 0.025, 0.56), -0.03, -0.16, -0.27, 0.08, 0, 0.04);
      make(lockGeo(0.08, 0.025, 0.56), -0.03, -0.16, 0.27, -0.08, 0, 0.04);
      make(lockGeo(0.065, 0.02, 0.26), 0.22, 0.16, -0.1, 0.24, 0, -0.36);
      make(lockGeo(0.065, 0.02, 0.26), 0.22, 0.16, 0.1, -0.24, 0, -0.36);
      break;
    }
    case 'pendek':
    default: {
      make(capGeo(), -0.025, 0.08, 0, 0, 0, 0, 1.03, 0.93, 1.03);
      make(new THREE.SphereGeometry(0.22, 10, 8), -0.14, 0.04, 0, 0, 0, 0, 0.88, 1.02, 1.04);
      make(lockGeo(0.08, 0.02, 0.24), 0.16, 0.25, -0.06, 0.25, 0, -0.82);
      make(lockGeo(0.08, 0.02, 0.24), 0.16, 0.25, 0.08, -0.22, 0, -0.78);
      make(lockGeo(0.07, 0.02, 0.22), 0.05, 0.05, -0.265, 0.2, 0, -0.1);
      make(lockGeo(0.07, 0.02, 0.22), 0.05, 0.05, 0.265, -0.2, 0, -0.1);
      break;
    }
  }

  return hg;
}

function buildGarrisonCap(
  capColor: string,
  trimColor: string,
  gradientMap: THREE.DataTexture,
  castShadow: boolean
): THREE.Group {
  // Peci / Mut (side/garrison cap) for Pengadilan Negeri & Kejaksaan RI
  const hat = new THREE.Group();
  const baseMat = createToonMat(capColor, gradientMap);
  const trimMat = createToonMat(trimColor, gradientMap);

  // Lower band snug over crown
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.54), baseMat);
  band.position.set(0.0, 0.0, 0);
  band.castShadow = castShadow;
  hat.add(band);

  // Tapered upper ridge (front-to-back along X)
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.3), baseMat);
  ridge.position.set(-0.01, 0.13, 0);
  ridge.castShadow = castShadow;
  hat.add(ridge);

  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.16), baseMat);
  crest.position.set(-0.01, 0.24, 0);
  hat.add(crest);

  // Gold diagonal piping stripes (signature Pengadilan/Kejaksaan mut detail)
  const pipeRight = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.032, 0.04), trimMat);
  pipeRight.position.set(0.0, 0.06, 0.27);
  pipeRight.rotation.z = -0.18;
  hat.add(pipeRight);

  const pipeLeft = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.032, 0.04), trimMat);
  pipeLeft.position.set(0.0, 0.06, -0.27);
  pipeLeft.rotation.z = 0.18;
  hat.add(pipeLeft);

  const pipeFront = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.55), trimMat);
  pipeFront.position.set(0.31, 0.06, 0);
  hat.add(pipeFront);

  // Front gold circular emblem on left brow (+X, -Z)
  const emblem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.04, 10),
    trimMat
  );
  emblem.rotation.z = Math.PI / 2;
  emblem.position.set(0.33, 0.14, -0.07);
  hat.add(emblem);

  // Position squarely atop the head with slight stylish forward rake
  hat.position.set(0.01, 0.31, 0);
  hat.rotation.z = -0.06;
  return hat;
}

function buildBeret(
  beretColor: string,
  emblemColor: string,
  gradientMap: THREE.DataTexture,
  castShadow: boolean
): THREE.Group {
  // ATR/BPN Black Beret tilted slightly toward the character's right-back (+Z, -X)
  const hat = new THREE.Group();
  const baseMat = createToonMat(beretColor, gradientMap);
  const goldMat = createToonMat(emblemColor, gradientMap);

  // Snug leather headband
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.335, 0.08, 12), baseMat);
  rim.position.set(0, -0.03, 0);
  rim.castShadow = castShadow;
  hat.add(rim);

  // Tilted low-poly beret crown flopping gently to the right (+Z)
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.14, 12), baseMat);
  crown.scale.set(1.06, 1.0, 1.12);
  crown.position.set(-0.02, 0.07, 0.06);
  crown.rotation.x = 0.22;
  crown.rotation.z = 0.08;
  crown.castShadow = castShadow;
  hat.add(crown);

  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), baseMat);
  dome.scale.set(1.08, 0.34, 1.14);
  dome.position.set(-0.02, 0.13, 0.07);
  dome.rotation.x = 0.22;
  dome.castShadow = castShadow;
  hat.add(dome);

  // Gold globe emblem prominently on front-left (+X, -Z)
  const badgeBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.04, 12),
    goldMat
  );
  badgeBack.rotation.z = Math.PI / 2;
  badgeBack.position.set(0.34, 0.07, -0.08);
  hat.add(badgeBack);

  const badgeInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.046, 10),
    createToonMat('#0369a1', gradientMap)
  );
  badgeInner.rotation.z = Math.PI / 2;
  badgeInner.position.set(0.342, 0.07, -0.08);
  hat.add(badgeInner);

  hat.position.set(0.0, 0.28, 0);
  return hat;
}

function buildPoliceCap(gradientMap: THREE.DataTexture, castShadow: boolean): THREE.Group {
  const hat = new THREE.Group();
  const darkMat = createToonMat('#0f172a', gradientMap);
  const bandMat = createToonMat('#e2e8f0', gradientMap);
  const goldMat = createToonMat('#fbbf24', gradientMap);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.31, 0.18, 10), darkMat);
  crown.position.set(0, 0.09, 0);
  crown.castShadow = castShadow;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 10), bandMat);
  band.position.set(0, 0.01, 0);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.44), darkMat);
  visor.position.set(0.3, -0.01, 0);
  visor.rotation.z = 0.22;
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 8), goldMat);
  emblem.rotation.z = Math.PI / 2;
  emblem.position.set(0.34, 0.1, 0);
  hat.add(crown, band, visor, emblem);
  hat.position.set(0, 0.29, 0);
  return hat;
}

function addOfficialUniformDetails(params: {
  body: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  spec: AgencyUniformSpec;
  dim: ReturnType<typeof getBodyDimensions>;
  armW: number;
  armH: number;
  nameText: string;
  gradientMap: THREE.DataTexture;
}) {
  const { body, leftArm, rightArm, spec, dim, armW, armH, nameText, gradientMap } = params;
  const frontX = dim.torsoD * 0.5;
  const pocketZ = dim.torsoW * 0.24;

  // Shirt button placket line down center front
  const placket = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, dim.torsoH * 0.86, 0.06),
    createToonMat(spec.isBatik ? '#163d73' : spec.collar, gradientMap)
  );
  placket.position.set(frontX + 0.008, 0.0, 0);
  body.add(placket);

  // Two tiny buttons on placket
  const btnMat = createToonMat(spec.isBatik ? '#d4a954' : '#334155', gradientMap);
  [0.14, 0.0, -0.14].forEach((by) => {
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.03, 0.03), btnMat);
    btn.position.set(frontX + 0.012, by, 0);
    body.add(btn);
  });

  // Two front buttoned chest pockets (classic PDH for all agencies except Batik Guru left-only pocket)
  const pocketShadeMat = createToonMat(
    spec.agency === 'kemenag' ? '#e2e8f0' : spec.shirt,
    gradientMap
  );
  const flapShadeMat = createToonMat(
    spec.agency === 'kemenag' ? '#cbd5e1' : spec.epaulette || spec.shirt,
    gradientMap
  );

  const addPocket = (zSign: number) => {
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.16, 0.17),
      spec.isBatik ? createTexturedMat(getGuruBatikTexture(), gradientMap) : pocketShadeMat
    );
    pocket.position.set(frontX + 0.012, 0.05, zSign * pocketZ);
    body.add(pocket);

    if (!spec.isBatik) {
      const flap = new THREE.Mesh(
        new THREE.BoxGeometry(0.038, 0.055, 0.178),
        flapShadeMat
      );
      flap.position.set(frontX + 0.016, 0.115, zSign * pocketZ);
      body.add(flap);
    }
  };

  if (spec.isBatik) {
    // Guru batik has single left chest pocket (-Z)
    addPocket(-1);
  } else {
    addPocket(1); // Right chest pocket (+Z)
    addPocket(-1); // Left chest pocket (-Z)
  }

  // Shoulder epaulettes + gold rank bars (not on Guru batik)
  if (spec.epaulette) {
    const epMat = createToonMat(spec.epaulette, gradientMap);
    const barMat = createToonMat(spec.epauletteStripe || '#d4af37', gradientMap);
    [-1, 1].forEach((side) => {
      const ep = new THREE.Mesh(
        new THREE.BoxGeometry(dim.torsoD * 0.44, 0.045, 0.17),
        epMat
      );
      ep.position.set(0, dim.torsoH * 0.5 + 0.018, side * (dim.torsoW * 0.36));
      body.add(ep);

      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(dim.torsoD * 0.24, 0.052, 0.045),
        barMat
      );
      bar.position.set(0, dim.torsoH * 0.5 + 0.022, side * (dim.torsoW * 0.39));
      body.add(bar);
    });
  }

  // Optional gold batik collar & cuff trim for Guru
  if (spec.hasGoldCuff) {
    const trimMat = createTexturedMat(getUniformGoldHemTexture(), gradientMap);
    const hem = new THREE.Mesh(
      new THREE.BoxGeometry(dim.torsoD + 0.02, 0.075, dim.torsoW + 0.02),
      trimMat
    );
    hem.position.set(0, -dim.torsoH * 0.33, 0);
    body.add(hem);

    const cuffGeo = new THREE.BoxGeometry(armW + 0.02, 0.065, armW + 0.02);
    const lCuff = new THREE.Mesh(cuffGeo, trimMat);
    lCuff.position.set(0, -armH * 0.31, 0);
    leftArm.add(lCuff);
    const rCuff = new THREE.Mesh(cuffGeo, trimMat);
    rCuff.position.set(0, -armH * 0.31, 0);
    rightArm.add(rCuff);
  }

  // Gold nametag on character's RIGHT chest (+Z)
  const ntTex = getNameTagTexture(nameText || spec.nameTagDefault, spec.nameTagBg, spec.nameTagFg);
  const ntPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.185, 0.052),
    new THREE.MeshBasicMaterial({ map: ntTex })
  );
  ntPlane.rotation.y = Math.PI / 2;
  ntPlane.position.set(frontX + 0.026, 0.195, pocketZ);
  body.add(ntPlane);

  // Small gold wing pin above nametag (Kejaksaan, Pengadilan, BPN)
  if (spec.hasWingPin) {
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.036, 0.11),
      createToonMat('#d4af37', gradientMap)
    );
    wing.position.set(frontX + 0.02, 0.275, pocketZ);
    body.add(wing);
  }

  // Agency label strip on character's LEFT chest (-Z)
  if (!spec.isBatik) {
    const clTex = getChestLabelTexture(spec.chestLabel, spec.chestTagBg, spec.chestTagFg);
    const clPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.195, 0.052),
      new THREE.MeshBasicMaterial({ map: clTex })
    );
    clPlane.rotation.y = Math.PI / 2;
    clPlane.position.set(frontX + 0.026, 0.195, -pocketZ);
    body.add(clPlane);
  }

  // Round Agency Chest Emblem above left chest (-Z)
  const embTex = getChestEmblemTexture(spec.chestEmblemBg, spec.chestEmblemAccent, spec.agency);
  const embPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.1, 0.1),
    new THREE.MeshBasicMaterial({ map: embTex, transparent: true })
  );
  embPlane.rotation.y = Math.PI / 2;
  embPlane.position.set(frontX + 0.026, 0.275, -pocketZ);
  body.add(embPlane);

  // Small pocket pin on left pocket flap (KPU Melayani / Guru PGRI round pin)
  if (spec.pocketPinColor) {
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.02, 10),
      createToonMat(spec.pocketPinColor, gradientMap)
    );
    pin.rotation.z = Math.PI / 2;
    pin.position.set(frontX + 0.032, 0.085, -pocketZ + 0.045);
    body.add(pin);
  }

  // Indonesian Red-White Flag patch on RIGHT sleeve (+Z outer face)
  if (spec.hasFlagPatch) {
    const flagTex = getFlagPatchTexture(spec.armArcColor);
    const flagPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(armW * 0.72, armW * 0.62),
      new THREE.MeshBasicMaterial({ map: flagTex, transparent: true })
    );
    flagPlane.position.set(0, armH * 0.14, armW * 0.5 + 0.008);
    rightArm.add(flagPlane);
  }

  // Agency Arm Shield / Round Patch on LEFT sleeve (-Z outer face)
  const armTex = getArmPatchTexture(spec.armPatchBg, spec.armPatchBorder, spec.agency);
  const armPatchPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(armW * 0.72, armW * 0.82),
    new THREE.MeshBasicMaterial({ map: armTex, transparent: true })
  );
  armPatchPlane.rotation.y = Math.PI;
  armPatchPlane.position.set(0, armH * 0.12, -(armW * 0.5 + 0.008));
  leftArm.add(armPatchPlane);
}

export function createLowPolyCharacterRig(
  appearance: ResolvedAppearance,
  opts: RigOptions = {}
): LowPolyCharacterRig {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);

  const grad = getCartoonGradientTexture();
  const castShadow = !opts.isSoftwareGl;
  const isFemale = appearance.gender === 'female';
  const dim = getBodyDimensions(appearance.bodySize, isFemale);
  const agColor = AGENCY_MAP[appearance.agency]?.color || '#f59e0b';
  const agencySpec = AGENCY_UNIFORMS[appearance.agency] || AGENCY_UNIFORMS.pemda;
  const uniform = UNIFORM_MAP[appearance.uniformStyle] || UNIFORM_MAP.khaki;
  const wearingMall = isMallOutfit(appearance.uniformStyle);
  const isPolice = Boolean(opts.isPolice);
  const showOfficialUniform =
    !isPolice && !wearingMall && opts.isOfficialAsn !== false;

  const isCasualRef = !isPolice && !showOfficialUniform && appearance.uniformStyle === 'kasual_mall';
  const shirtHex = isPolice
    ? '#1e293b'
    : showOfficialUniform
      ? agencySpec.shirt
      : isCasualRef
        ? '#f2f4f7'
        : uniform.shirt;
  const pantsHex = isPolice
    ? '#0f172a'
    : showOfficialUniform
      ? agencySpec.pants
      : isCasualRef
        ? isFemale
          ? '#7594ba'
          : '#2f343e'
        : uniform.pants;
  const beltHex = isPolice
    ? '#0a0a0a'
    : showOfficialUniform
      ? agencySpec.belt
      : isCasualRef
        ? isFemale
          ? '#6a87ad'
          : '#262a33'
        : '#3e2723';
  const buckleHex = isPolice
    ? '#e2e8f0'
    : showOfficialUniform
      ? agencySpec.buckle
      : '#cbd5e1';
  const collarHex = isPolice
    ? '#0f172a'
    : showOfficialUniform
      ? agencySpec.collar
      : isCasualRef
        ? '#edf0f4'
        : '#f8fafc';
  const hijabHex = showOfficialUniform ? agencySpec.hijab : '#f5f0e6';

  const skinMat = createSkinPbrMat(appearance.skinTone);
  const shirtMat =
    showOfficialUniform && agencySpec.isBatik
      ? createTexturedMat(getGuruBatikTexture(), grad, 0.72)
      : new THREE.MeshStandardMaterial({
          map: getCottonFabricTexture(shirtHex),
          roughness: 0.86,
          metalness: 0.02,
        });
  const pantsMat = isCasualRef
    ? new THREE.MeshStandardMaterial({
        map: isFemale ? getDenimTexture(pantsHex) : getCargoTwillTexture(pantsHex),
        roughness: isFemale ? 0.88 : 0.84,
        metalness: 0.03,
      })
    : new THREE.MeshStandardMaterial({
        map: getCargoTwillTexture(pantsHex),
        roughness: 0.82,
        metalness: 0.03,
      });
  const hairMat = new THREE.MeshStandardMaterial({
    map: getHairStrandTexture(appearance.hairColor),
    roughness: 0.34,
    metalness: 0.14,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: isCasualRef ? '#f4f6f9' : '#1e242b',
    roughness: isCasualRef ? 0.44 : 0.32,
    metalness: 0.08,
  });
  const shoeAccentMat = new THREE.MeshStandardMaterial({
    color: isCasualRef && !isFemale ? '#475569' : '#e2e8f0',
    roughness: 0.62,
    metalness: 0.04,
  });
  const beltMat = createToonMat(beltHex, grad, 0.56);
  const collarMat =
    showOfficialUniform && agencySpec.isBatik
      ? createTexturedMat(getUniformGoldHemTexture(), grad, 0.68)
      : new THREE.MeshStandardMaterial({
          map: getCottonFabricTexture(collarHex),
          roughness: 0.84,
          metalness: 0.02,
        });
  const hijabMat = new THREE.MeshStandardMaterial({
    map: getCottonFabricTexture(hijabHex),
    roughness: 0.84,
    metalness: 0.02,
  });

  // Subtle cartoon contact shadow under feet
  if (opts.includeShadowDisc !== false) {
    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(0.68 * Math.max(0.9, dim.torsoW / 0.6), 16),
      new THREE.MeshBasicMaterial({
        color: '#1e293b',
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.03;
    group.add(sh);
  }

  // === FULL 18-JOINT HUMANOID SKELETAL HIERARCHY ===
  // Named consistently for both procedural mocap AnimationClips & future GLTF/FBX retargeting.
  const root = new THREE.Object3D();
  root.name = 'root';
  inner.add(root);

  const legH = dim.legH;
  const thighLen = legH * 0.48;
  const shinLen = legH * 0.44;
  const footH = legH * 0.14;
  const restPelvisY = thighLen + shinLen + footH * 0.52;
  const legSpread = dim.torsoW * 0.255;
  const limbScale = dim.limbR;

  const pelvis = new THREE.Object3D();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, restPelvisY, 0);
  root.add(pelvis);

  // Sculpted pelvis/hip trouser block
  const pelvisGeo = new THREE.CylinderGeometry(dim.torsoD * 0.48, dim.torsoD * 0.52, 0.22, 10);
  pelvisGeo.scale(0.92, 1, dim.torsoW / Math.max(0.2, dim.torsoD));
  const pelvisMesh = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvisMesh.position.y = -0.02;
  pelvisMesh.castShadow = castShadow;
  pelvis.add(pelvisMesh);

  // Spine & Chest hierarchy
  const spine = new THREE.Object3D();
  spine.name = 'spine';
  spine.position.set(0, 0.08, 0);
  pelvis.add(spine);

  const chest = new THREE.Object3D();
  chest.name = 'chest';
  chest.position.set(0, dim.torsoH * 0.42, 0);
  spine.add(chest);

  // Sculpted waist/torso silhouette (smooth rounded profile matching AAA reference proportions)
  const torsoPts = isFemale
    ? [
        new THREE.Vector2(0.01, -dim.torsoH * 0.48),
        new THREE.Vector2(0.245, -dim.torsoH * 0.46),
        new THREE.Vector2(0.21, -dim.torsoH * 0.2),
        new THREE.Vector2(0.275, dim.torsoH * 0.12),
        new THREE.Vector2(0.295, dim.torsoH * 0.36),
        new THREE.Vector2(0.18, dim.torsoH * 0.49),
        new THREE.Vector2(0.01, dim.torsoH * 0.5),
      ]
    : [
        new THREE.Vector2(0.01, -dim.torsoH * 0.48),
        new THREE.Vector2(0.265, -dim.torsoH * 0.46),
        new THREE.Vector2(0.285, -dim.torsoH * 0.1),
        new THREE.Vector2(0.325, dim.torsoH * 0.22),
        new THREE.Vector2(0.335, dim.torsoH * 0.38),
        new THREE.Vector2(0.2, dim.torsoH * 0.49),
        new THREE.Vector2(0.01, dim.torsoH * 0.5),
      ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 16);
  torsoGeo.scale(dim.torsoD / 0.52, 1, dim.torsoW / 0.58);
  const body = new THREE.Mesh(torsoGeo, shirtMat);
  body.position.set(0, 0.04, 0);
  body.castShadow = castShadow;
  body.receiveShadow = castShadow;
  chest.add(body);

  // Female casual cropped tee shows subtle natural waist skin accent like the reference sheet
  if (isCasualRef && isFemale) {
    const midriff = new THREE.Mesh(
      new THREE.CylinderGeometry(dim.torsoD * 0.41, dim.torsoD * 0.46, 0.13, 14),
      skinMat
    );
    midriff.scale.set(0.95, 1, (dim.torsoW * 0.78) / Math.max(0.2, dim.torsoD));
    midriff.position.set(0, -dim.torsoH * 0.36, 0);
    body.add(midriff);
  }

  // Tapered soft deltoid shoulder caps rounding out the upper silhouette
  const shoulderCapGeo = new THREE.SphereGeometry(dim.torsoD * 0.42, 12, 10);
  const shCapL = new THREE.Mesh(shoulderCapGeo, shirtMat);
  shCapL.scale.set(0.95, 0.84, 0.76);
  shCapL.position.set(0, dim.torsoH * 0.34, -dim.torsoW * 0.48);
  const shCapR = shCapL.clone();
  shCapR.position.z = dim.torsoW * 0.48;
  body.add(shCapL, shCapR);

  // Belt & buckle / denim waistband wrapped cleanly at pelvis waist
  if (!(isCasualRef && !isFemale)) {
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(dim.torsoD * 0.5, dim.torsoD * 0.52, 0.085, 14),
      beltMat
    );
    belt.scale.set(0.94, 1, (dim.torsoW * 0.94) / Math.max(0.2, dim.torsoD));
    belt.position.set(0, -dim.torsoH * 0.44, 0);
    body.add(belt);
    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.082, isCasualRef ? 0.065 : 0.12),
      createToonMat(buckleHex, grad, 0.32)
    );
    buckle.position.set(dim.torsoD * 0.48, -dim.torsoH * 0.44, 0);
    body.add(buckle);
  }

  // Tailored crew-neck or layered shirt collar
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(dim.torsoD * 0.3, 0.036, 8, 16),
    collarMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(0.95, 1.18, 1);
  collar.position.set(0.02, dim.torsoH * 0.47, 0);
  body.add(collar);

  // === LEGS: Hip -> Thigh -> Shin (knee joint) -> Foot (ankle + athletic/platform sneakers) ===
  const wideLegJeans = isCasualRef && isFemale;
  const cargoPants = isCasualRef && !isFemale;
  const thighRTop = (wideLegJeans ? 0.126 : 0.118) * limbScale;
  const thighRBot = (wideLegJeans ? 0.114 : 0.092) * limbScale;
  const shinRTop = (wideLegJeans ? 0.114 : 0.088) * limbScale;
  const shinRBot = (wideLegJeans ? 0.128 : cargoPants ? 0.064 : 0.068) * limbScale;
  const soleMat = createToonMat(isCasualRef ? '#e8ecf1' : '#334155', grad, 0.78);

  const buildLegChain = (side: -1 | 1, prefix: 'left' | 'right') => {
    const hip = new THREE.Object3D();
    hip.name = `${prefix}Hip`;
    hip.position.set(0, -0.06, side * legSpread);
    pelvis.add(hip);

    const thigh = new THREE.Object3D();
    thigh.name = `${prefix}Thigh`;
    hip.add(thigh);

    const thighMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(thighRTop, thighRBot, thighLen, 12),
      pantsMat
    );
    thighMesh.position.y = -thighLen * 0.5;
    thighMesh.castShadow = castShadow;
    thigh.add(thighMesh);

    // Side flap cargo pockets for reference male cargo trousers
    if (cargoPants) {
      const pocket = new THREE.Mesh(
        new THREE.BoxGeometry(0.145, thighLen * 0.42, 0.055),
        pantsMat
      );
      pocket.position.set(0, -thighLen * 0.62, side * (thighRTop * 0.94));
      const flap = new THREE.Mesh(
        new THREE.BoxGeometry(0.152, 0.05, 0.065),
        new THREE.MeshStandardMaterial({ color: '#242933', roughness: 0.86 })
      );
      flap.position.set(0, -thighLen * 0.42, side * (thighRTop * 0.97));
      thigh.add(pocket, flap);
    }

    const shin = new THREE.Object3D();
    shin.name = `${prefix}Shin`;
    shin.position.set(0, -thighLen, 0);
    thigh.add(shin);

    // Rounded knee cap hides bending gap during walk/run/jump
    const knee = new THREE.Mesh(new THREE.SphereGeometry(thighRBot * 0.95, 10, 8), pantsMat);
    shin.add(knee);

    const shinMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(shinRTop, shinRBot, shinLen, 12),
      pantsMat
    );
    shinMesh.position.y = -shinLen * 0.5;
    shinMesh.castShadow = castShadow;
    shin.add(shinMesh);

    // Jogger elastic cuff for cargo pants
    if (cargoPants) {
      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(shinRBot * 1.02, 0.018, 6, 12),
        pantsMat
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -shinLen + 0.02;
      shin.add(cuff);
    }

    const foot = new THREE.Object3D();
    foot.name = `${prefix}Foot`;
    foot.position.set(0, -shinLen, 0);
    shin.add(foot);

    // Sculpted athletic/platform sneakers (or sleek leather dress shoes for uniform)
    const shoeUpper = new THREE.Mesh(
      new THREE.SphereGeometry(0.088 * limbScale, 12, 8),
      shoeMat
    );
    shoeUpper.scale.set(1.65, 0.68, 0.92);
    shoeUpper.position.set(0.065, -footH * 0.3, 0);
    shoeUpper.castShadow = castShadow;

    const shoeStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.14 * limbScale, footH * 0.25, 0.158 * limbScale),
      shoeAccentMat
    );
    shoeStripe.position.set(0.03, -footH * 0.32, 0);

    const shoeSole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095 * limbScale, 0.1 * limbScale, footH * (isCasualRef ? 0.44 : 0.32), 12),
      soleMat
    );
    shoeSole.scale.set(1.56, 1, 0.88);
    shoeSole.position.set(0.065, -footH * 0.66, 0);

    foot.add(shoeUpper, shoeStripe, shoeSole);

    return { hip, thigh, shin, foot, meshHandle: thighMesh };
  };

  const legL = buildLegChain(-1, 'left');
  const legR = buildLegChain(1, 'right');

  // === ARMS: Shoulder -> UpperArm -> Forearm (elbow) -> Hand ===
  const armW = 0.165 * limbScale;
  const armH = dim.torsoH * 0.86;
  const upperArmLen = armH * 0.48;
  const forearmLen = armH * 0.46;
  const armZ = dim.torsoW * 0.5 + armW * 0.42 + dim.shoulderExtra;
  const isLongSleeve =
    showOfficialUniform ||
    isPolice ||
    appearance.uniformStyle === 'jas_pejabat' ||
    appearance.uniformStyle === 'jaket_rebel' ||
    appearance.uniformStyle === 'batik_premium';
  const forearmMat = isLongSleeve ? shirtMat : skinMat;

  const buildArmChain = (side: -1 | 1, prefix: 'left' | 'right') => {
    const shoulder = new THREE.Object3D();
    shoulder.name = `${prefix}Shoulder`;
    shoulder.position.set(0, dim.torsoH * 0.36, side * armZ);
    chest.add(shoulder);

    const upperArm = new THREE.Object3D();
    upperArm.name = `${prefix}UpperArm`;
    shoulder.add(upperArm);

    const uMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(armW * 0.52, armW * 0.44, upperArmLen, 10),
      shirtMat
    );
    uMesh.position.y = -upperArmLen * 0.5;
    uMesh.castShadow = castShadow;
    upperArm.add(uMesh);

    const forearm = new THREE.Object3D();
    forearm.name = `${prefix}Forearm`;
    forearm.position.set(0, -upperArmLen, 0);
    upperArm.add(forearm);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(armW * 0.42, 8, 6), forearmMat);
    forearm.add(elbow);

    const fMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(armW * 0.42, armW * 0.34, forearmLen, 10),
      forearmMat
    );
    fMesh.position.y = -forearmLen * 0.5;
    fMesh.castShadow = castShadow;
    forearm.add(fMesh);

    const hand = new THREE.Object3D();
    hand.name = `${prefix}Hand`;
    hand.position.set(0, -forearmLen, 0);
    forearm.add(hand);

    // Sleek wristwatch on left wrist (-Z) matching both male & female reference characters
    if (prefix === 'left') {
      const watchBand = new THREE.Mesh(
        new THREE.TorusGeometry(armW * 0.35, 0.011, 6, 12),
        new THREE.MeshStandardMaterial({ color: isFemale ? '#3b2f2a' : '#181b22', roughness: 0.48, metalness: 0.25 })
      );
      watchBand.rotation.x = Math.PI / 2;
      watchBand.position.y = -forearmLen + 0.045;
      const watchFace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.018, 12),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.24, metalness: 0.82 })
      );
      watchFace.rotation.z = Math.PI / 2;
      watchFace.position.set(0, -forearmLen + 0.045, -(armW * 0.37));
      forearm.add(watchBand, watchFace);
    }

    // Rounded sculpted hand + subtle thumb
    const palm = new THREE.Mesh(
      new THREE.SphereGeometry(armW * 0.34, 8, 8),
      skinMat
    );
    palm.scale.set(0.92, 1.18, 0.72);
    palm.position.set(0.01, -armW * 0.28, 0);
    hand.add(palm);

    return { shoulder, upperArm, forearm, hand, meshHandle: uMesh };
  };

  const armL = buildArmChain(-1, 'left');
  const armR = buildArmChain(1, 'right');

  // Uniform-specific chest/sleeve details (lanyard ID badge on casual/ASN, patches, rank epaulettes)
  if (showOfficialUniform) {
    addOfficialUniformDetails({
      body,
      leftArm: armL.meshHandle,
      rightArm: armR.meshHandle,
      spec: agencySpec,
      dim,
      armW,
      armH,
      nameText: opts.uniformNameText || agencySpec.nameTagDefault,
      gradientMap: grad,
    });
  } else if (isPolice) {
    const pBadge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.03, 8),
      createToonMat('#fbbf24', grad)
    );
    pBadge.rotation.z = Math.PI / 2;
    pBadge.position.set(dim.torsoD * 0.5 + 0.02, 0.16, -dim.torsoW * 0.23);
    body.add(pBadge);
    const pStripe = new THREE.Mesh(
      new THREE.BoxGeometry(dim.torsoD + 0.025, 0.06, dim.torsoW + 0.025),
      createToonMat('#e2e8f0', grad)
    );
    pStripe.position.set(0, -dim.torsoH * 0.25, 0);
    body.add(pStripe);
  } else if (!isCasualRef) {
    // Neat layered lanyard strap + ID badge card for non-casual Mall/NPC outfits
    const strapMat = createToonMat(wearingMall ? uniform.trim : '#0284c7', grad);
    const lStrapL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.34, 0.028), strapMat);
    lStrapL.position.set(dim.torsoD * 0.5 + 0.012, 0.22, -0.055);
    lStrapL.rotation.x = 0.24;
    const lStrapR = lStrapL.clone();
    lStrapR.position.z = 0.055;
    lStrapR.rotation.x = -0.24;
    const badgeCard = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.11, 0.08),
      createToonMat('#f8fafc', grad)
    );
    badgeCard.position.set(dim.torsoD * 0.5 + 0.018, 0.04, 0);
    body.add(lStrapL, lStrapR, badgeCard);
  }

  // === NECK & HEAD ===
  const neck = new THREE.Object3D();
  neck.name = 'neck';
  neck.position.set(0, dim.torsoH * 0.52, 0);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.15, 10), skinMat);
  neckMesh.position.set(0, 0.05, 0);
  neck.add(neckMesh);

  const headJoint = new THREE.Object3D();
  headJoint.name = 'head';
  headJoint.position.set(0, 0.34, 0);
  neck.add(headJoint);

  const headGeo = buildHeadGeometry(appearance.faceShape, isFemale);
  const [hsx, hsy, hsz] = getHeadScale(appearance.faceShape);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.scale.set(hsx, hsy, hsz);
  head.castShadow = castShadow;
  headJoint.add(head);

  const wearingHijab = isFemale && appearance.hijab && !isPolice;

  // Sculpted smooth tucked ears (hidden under hijab wrap so they never poke through)
  const earGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const lEar = new THREE.Mesh(earGeo, skinMat);
  lEar.scale.set(0.58, 1.32, 0.45);
  lEar.position.set(-0.02, -0.02, -0.275);
  lEar.visible = !wearingHijab;
  const rEar = lEar.clone();
  rEar.position.z = 0.275;
  rEar.visible = !wearingHijab;
  head.add(lEar, rEar);

  // Realistic expressive painted eyes with radial iris, lashes & studio catchlights
  const eyeTex = getRealisticEyeTexture(isFemale);
  const eyeMat = new THREE.MeshBasicMaterial({
    map: eyeTex,
    transparent: true,
    alphaTest: 0.08,
    depthWrite: true,
  });
  const browMat = new THREE.MeshStandardMaterial({
    color: appearance.hairColor,
    roughness: 0.65,
    depthWrite: true,
  });
  const blushMat = new THREE.MeshBasicMaterial({
    color: '#fb7185',
    transparent: true,
    opacity: isFemale ? 0.22 : 0.12,
    depthWrite: false,
  });

  [-0.095, 0.095].forEach((ez) => {
    const side = ez < 0 ? -1 : 1;
    const eye = new THREE.Mesh(
      new THREE.PlaneGeometry(isFemale ? 0.115 : 0.105, isFemale ? 0.085 : 0.074),
      eyeMat
    );
    eye.position.set(0.276, 0.025, ez);
    eye.rotation.y = Math.PI / 2 - side * 0.22;
    eye.renderOrder = 2;
    head.add(eye);

    const brow = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.0085 : 0.0115, 0.078, 4, 6),
      browMat
    );
    brow.rotation.x = Math.PI / 2;
    brow.rotation.z = side * (isFemale ? 0.12 : 0.05);
    brow.position.set(0.280, 0.092, ez);
    brow.renderOrder = 2;
    head.add(brow);

    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.042, 10), blushMat);
    cheek.rotation.y = Math.PI / 2 - side * 0.34;
    cheek.position.set(0.252, -0.052, ez * 1.48);
    cheek.renderOrder = 1;
    head.add(cheek);
  });

  // Smooth sculpted nose bridge & soft rounded tip
  const noseBridge = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.095, 7), skinMat);
  noseBridge.position.set(0.292, -0.018, 0);
  noseBridge.rotation.z = -0.35;
  noseBridge.scale.set(0.75, 1, 0.85);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), skinMat);
  noseTip.position.set(0.302, -0.05, 0);
  head.add(noseBridge, noseTip);

  // Soft sculpted natural lips (rose-coral tint for female, warm natural tone for male)
  const lipMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#d4747e' : '#b8726d',
    roughness: 0.44,
    metalness: 0.05,
    depthWrite: true,
  });
  const lip = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.056, 4, 8), lipMat);
  lip.rotation.x = Math.PI / 2;
  lip.scale.set(0.72, 1, 1);
  lip.position.set(0.274, -0.128, 0);
  lip.renderOrder = 2;
  head.add(lip);

  // Hair group attached to head so it follows face shape & head animation cleanly
  const hairGroup = buildHairGroup(appearance.hairStyle, hairMat, castShadow);
  hairGroup.visible = !wearingHijab;
  head.add(hairGroup);

  // Official Agency Headwear (Pengadilan/Kejaksaan garrison cap, BPN beret, Police cap)
  if (showOfficialUniform && !wearingHijab && agencySpec.hatStyle !== 'none') {
    if (agencySpec.hatStyle === 'garrison_cap') {
      head.add(
        buildGarrisonCap(
          agencySpec.hatColor || agencySpec.shirt,
          agencySpec.hatTrim || '#d4af37',
          grad,
          castShadow
        )
      );
    } else if (agencySpec.hatStyle === 'beret') {
      head.add(
        buildBeret(
          agencySpec.hatColor || '#1c2430',
          agencySpec.hatTrim || '#d4af37',
          grad,
          castShadow
        )
      );
    }
  } else if (isPolice) {
    head.add(buildPoliceCap(grad, castShadow));
  }

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), hairMat);
  hair.visible = false;
  head.add(hair);

  // Back-and-sides hijab hood/wrap mounted onto `headJoint` with an unobstructed +X face opening!
  const hijabWrapMat = hijabMat.clone();
  hijabWrapMat.side = THREE.DoubleSide;

  const hijabMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.328, 22, 14, -Math.PI * 0.56, Math.PI * 1.12, 0.0, Math.PI * 0.84),
    hijabWrapMat
  );
  hijabMesh.position.set(-0.028, 0.018, 0);
  hijabMesh.scale.set(hsx * 1.04, hsy * 1.07, hsz * 1.08);
  hijabMesh.castShadow = castShadow;
  hijabMesh.visible = wearingHijab;

  // High crown forehead band (sits strictly above eyebrows so it never clips or shadows eyes)
  const ciputBand = new THREE.Mesh(
    new THREE.SphereGeometry(0.312, 18, 8, Math.PI * 0.56, Math.PI * 0.88, 0.0, Math.PI * 0.30),
    hijabWrapMat
  );
  ciputBand.position.set(0.01, 0.055, 0);
  ciputBand.rotation.z = -0.18;
  hijabMesh.add(ciputBand);

  // Side cheek framing drapes (strictly behind x <= 0.04 so the entire front face stays open)
  const sideFoldGeo = new THREE.CapsuleGeometry(0.072, 0.30, 6, 10);
  [-1, 1].forEach((side) => {
    const sideFold = new THREE.Mesh(sideFoldGeo, hijabWrapMat);
    sideFold.position.set(0.015, -0.175, side * 0.255);
    sideFold.scale.set(1.12, 1.05, 0.72);
    sideFold.rotation.x = side * -0.16;
    sideFold.rotation.z = 0.08;
    sideFold.castShadow = castShadow;
    hijabMesh.add(sideFold);
  });

  // Back-only shoulder drape (open front half — zero vertices in front of chin/face)
  const hijabBackDrape = new THREE.Mesh(
    new THREE.CylinderGeometry(0.285, 0.41, 0.44, 16, 1, true, Math.PI * 0.45, Math.PI * 1.1),
    hijabWrapMat
  );
  hijabBackDrape.rotation.y = Math.PI / 2;
  hijabBackDrape.position.set(-0.06, -0.25, 0);
  hijabBackDrape.castShadow = castShadow;
  hijabMesh.add(hijabBackDrape);

  // Under-chin neck wrap strictly below jawline (y = -0.31)
  const neckWrap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.215, 0.19, 14),
    hijabWrapMat
  );
  neckWrap.position.set(-0.018, -0.315, 0);
  neckWrap.castShadow = castShadow;
  hijabMesh.add(neckWrap);

  headJoint.add(hijabMesh);

  // Overall height scale based on bodySize
  inner.scale.setScalar(dim.heightScale);

  // Rotate forward axis to +Z if used in CharacterCreator studio preview
  if (opts.faceFrontZ) {
    inner.rotation.y = -Math.PI / 2;
  }

  const skeleton: HumanoidSkeleton = {
    root,
    pelvis,
    spine,
    chest,
    neck,
    head: headJoint,
    leftShoulder: armL.shoulder,
    leftUpperArm: armL.upperArm,
    leftForearm: armL.forearm,
    leftHand: armL.hand,
    rightShoulder: armR.shoulder,
    rightUpperArm: armR.upperArm,
    rightForearm: armR.forearm,
    rightHand: armR.hand,
    leftHip: legL.hip,
    leftThigh: legL.thigh,
    leftShin: legL.shin,
    leftFoot: legL.foot,
    rightHip: legR.hip,
    rightThigh: legR.thigh,
    rightShin: legR.shin,
    rightFoot: legR.foot,
    restPelvisY,
  };

  // Attach mocap-style skeletal AnimationMixer controller with random idle offset
  const animator = new CharacterAnimator(root, restPelvisY, Math.random() * 3.0);

  let labelSprite: THREE.Sprite | undefined;
  if (opts.label) {
    labelSprite = createCharacterLabelSprite(
      opts.label,
      isPolice ? '#ef4444' : opts.isSelf ? '#fbbf24' : agColor
    );
    labelSprite.position.set(0, 3.05 * dim.heightScale, 0);
    group.add(labelSprite);
  }

  return {
    group,
    body,
    leftArm: armL.meshHandle,
    rightArm: armR.meshHandle,
    leftLeg: legL.meshHandle,
    rightLeg: legR.meshHandle,
    head,
    hair: (hairGroup.children[0] as THREE.Mesh) || hair,
    hijabMesh,
    labelSprite,
    labelKey: opts.label,
    skeleton,
    animator,
  };
}
