import * as THREE from 'three';
import { AGENCY_MAP } from '../shared/types.ts';
import type { BuildingRect } from '../shared/indramayuMap.ts';
import type { PbrMapSet } from './pbrPipeline.ts';

export interface BuildingBuildContext {
  scale: number;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  nightWindowMat: THREE.MeshBasicMaterial;
  flags: THREE.Mesh[];
  texLoader: THREE.TextureLoader;
  stuccoPbr: PbrMapSet | null;
  roofPbr: PbrMapSet | null;
  pavingPbr: PbrMapSet | null;
  createLabelSprite: (text: string, borderColor?: string) => THREE.Sprite;
  createCurbTexture: (repeatX: number, repeatY: number) => THREE.CanvasTexture;
}

interface ProceduralTexSet {
  map: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
}

/**
 * Shared procedural geometry, PBR material, and CanvasTexture cache so all 67+
 * multi-part Indonesian buildings share GPU resources and keep draw calls lean.
 */
export class BuildingAssetLibrary {
  private geoCache = new Map<string, THREE.BufferGeometry>();
  private matCache = new Map<string, THREE.Material>();
  private texCache = new Map<string, THREE.Texture>();
  private maxAniso: number;

  // Shared core unit geometries
  public readonly unitBox: THREE.BoxGeometry;
  public readonly unitPlane: THREE.PlaneGeometry;
  public readonly cyl8: THREE.CylinderGeometry;
  public readonly cyl12: THREE.CylinderGeometry;
  public readonly cone4: THREE.ConeGeometry;
  public readonly sphereLow: THREE.SphereGeometry;
  public readonly domeHalf: THREE.SphereGeometry;
  public readonly domeHalfLow: THREE.SphereGeometry;
  public readonly torusHalf: THREE.TorusGeometry;

  // Shared base textures
  public readonly dampStuccoBase: ProceduralTexSet;
  public readonly brickTex: ProceduralTexSet;
  public readonly woodSlatTex: ProceduralTexSet;
  public readonly spandekTex: ProceduralTexSet;
  public readonly rollingDoorTex: ProceduralTexSet;
  public readonly concretePlinthTex: ProceduralTexSet;
  public readonly curtainWallTex: THREE.CanvasTexture;
  public readonly tileFloorTex: THREE.CanvasTexture;
  public readonly ceramicRoofTex: THREE.CanvasTexture;
  public readonly billboardTexA: THREE.CanvasTexture;
  public readonly billboardTexB: THREE.CanvasTexture;

  constructor(maxAnisotropy: number) {
    this.maxAniso = Math.min(8, Math.max(1, maxAnisotropy));

    this.unitBox = this.trackGeo('unitBox', new THREE.BoxGeometry(1, 1, 1));
    this.unitPlane = this.trackGeo('unitPlane', new THREE.PlaneGeometry(1, 1));
    this.cyl8 = this.trackGeo('cyl8', new THREE.CylinderGeometry(0.5, 0.5, 1, 8));
    this.cyl12 = this.trackGeo('cyl12', new THREE.CylinderGeometry(0.5, 0.5, 1, 12));
    this.cone4 = this.trackGeo('cone4', new THREE.ConeGeometry(0.7071, 1, 4));
    this.cone4.rotateY(Math.PI / 4);
    this.sphereLow = this.trackGeo('sphereLow', new THREE.SphereGeometry(0.5, 10, 8));
    this.domeHalf = this.trackGeo(
      'domeHalf',
      new THREE.SphereGeometry(0.5, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2)
    );
    this.domeHalfLow = this.trackGeo(
      'domeHalfLow',
      new THREE.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)
    );
    this.torusHalf = this.trackGeo('torusHalf', new THREE.TorusGeometry(0.5, 0.08, 6, 14, Math.PI));

    this.dampStuccoBase = this.buildDampStuccoTextures();
    this.brickTex = this.buildBrickTextures();
    this.woodSlatTex = this.buildWoodSlatTextures();
    this.spandekTex = this.buildSpandekTextures();
    this.rollingDoorTex = this.buildRollingDoorTextures();
    this.concretePlinthTex = this.buildConcretePlinthTextures();
    this.curtainWallTex = this.buildCurtainWallTexture();
    this.tileFloorTex = this.buildTileFloorTexture();
    this.ceramicRoofTex = this.buildCeramicRoofTexture();
    this.billboardTexA = this.buildLedBillboardTexture(
      'INDRAMAYU FAIR',
      'DISKON HINGGA 70%',
      '#0f172a',
      '#f59e0b',
      '#38bdf8'
    );
    this.billboardTexB = this.buildLedBillboardTexture(
      'MANGGA DERMAYU',
      'FESTIVAL KULINER PANTURA',
      '#14532d',
      '#facc15',
      '#86efac'
    );
  }

  private trackGeo<T extends THREE.BufferGeometry>(key: string, g: T): T {
    this.geoCache.set(key, g);
    return g;
  }

  public getGeo(key: string, factory: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.geoCache.get(key);
    if (!g) {
      g = factory();
      this.geoCache.set(key, g);
    }
    return g;
  }

  public getMat<T extends THREE.Material>(key: string, factory: () => T): T {
    let m = this.matCache.get(key) as T | undefined;
    if (!m) {
      m = factory();
      this.matCache.set(key, m);
    }
    return m;
  }

  public getTex<T extends THREE.Texture>(key: string, factory: () => T): T {
    let t = this.texCache.get(key) as T | undefined;
    if (!t) {
      t = factory();
      this.texCache.set(key, t);
    }
    return t;
  }

  private finalizeTex(canvas: HTMLCanvasElement, isColor: boolean, repX = 1, repY = 1): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.anisotropy = Math.min(4, this.maxAniso);
    return tex;
  }

  private makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')!];
  }

  /**
   * Neutral white stucco with realistic tropical plaster grain and subtle
   * vertical rain/damp stains toward the bottom edge (multiplied by wall color).
   */
  private buildDampStuccoTextures(): ProceduralTexSet {
    const [c, ctx] = this.makeCanvas(256, 256);
    const [bc, bctx] = this.makeCanvas(256, 256);

    ctx.fillStyle = '#f6f3ee';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);

    // Fine stucco aggregate speckle
    for (let i = 0; i < 2400; i++) {
      const x = (i * 73 + (i >> 2) * 19) % 256;
      const y = (i * 137 + (i >> 3) * 31) % 256;
      const bright = i % 2 === 0;
      ctx.fillStyle = bright ? 'rgba(255,255,255,0.08)' : 'rgba(92,82,68,0.065)';
      ctx.fillRect(x, y, 2, 2);
      bctx.fillStyle = bright ? 'rgba(220,220,220,0.22)' : 'rgba(40,40,40,0.22)';
      bctx.fillRect(x, y, 2, 2);
    }

    // Subtle vertical tropical rain streaks near top eaves
    for (let i = 0; i < 28; i++) {
      const x = (i * 29 + 11) % 256;
      const len = 36 + ((i * 17) % 64);
      const grad = ctx.createLinearGradient(x, 0, x, len);
      grad.addColorStop(0, 'rgba(68,62,52,0.16)');
      grad.addColorStop(1, 'rgba(68,62,52,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 3 + (i % 4), len);
    }

    // Subtle rising damp/dirt moisture band near ground base
    const baseGrad = ctx.createLinearGradient(0, 178, 0, 256);
    baseGrad.addColorStop(0, 'rgba(72,66,54,0)');
    baseGrad.addColorStop(0.55, 'rgba(68,64,49,0.10)');
    baseGrad.addColorStop(1, 'rgba(48,46,35,0.26)');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 178, 256, 78);

    const map = this.getTex('dampStuccoMap', () => this.finalizeTex(c, true, 1, 1));
    const bumpMap = this.getTex('dampStuccoBump', () => this.finalizeTex(bc, false, 1, 1));
    return { map, bumpMap };
  }

  private buildBrickTextures(): ProceduralTexSet {
    const [c, ctx] = this.makeCanvas(256, 256);
    const [bc, bctx] = this.makeCanvas(256, 256);

    ctx.fillStyle = '#9ca3af'; // mortar
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, 0, 256, 256);

    const rows = 12;
    const cols = 6;
    const bh = 256 / rows;
    const bw = 256 / cols;
    const palette = ['#8f412c', '#9c4b34', '#7f3624', '#a6543a', '#743121'];

    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * bw + off + 2;
        const y = r * bh + 2;
        const w = bw - 4;
        const h = bh - 4;
        ctx.fillStyle = palette[(r * 7 + col * 3 + 10) % palette.length];
        ctx.fillRect(x, y, w, h);
        // subtle darkening bottom edge
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.fillRect(x, y + h - 3, w, 3);
        ctx.fillStyle = 'rgba(255,215,190,0.08)';
        ctx.fillRect(x, y, w, 2);

        bctx.fillStyle = '#c8c8c8';
        bctx.fillRect(x, y, w, h);
      }
    }

    const map = this.getTex('brickMap', () => this.finalizeTex(c, true, 2, 1.5));
    const bumpMap = this.getTex('brickBump', () => this.finalizeTex(bc, false, 2, 1.5));
    return { map, bumpMap };
  }

  private buildWoodSlatTextures(): ProceduralTexSet {
    const [c, ctx] = this.makeCanvas(256, 256);
    const [bc, bctx] = this.makeCanvas(256, 256);
    const slats = 16;
    const sw = 256 / slats;
    const shades = ['#8c5832', '#9a6238', '#7d4d2a', '#a36a3f'];

    for (let i = 0; i < slats; i++) {
      const x = i * sw;
      ctx.fillStyle = shades[i % shades.length];
      ctx.fillRect(x + 1.5, 0, sw - 3, 256);
      // dark gap between slats
      ctx.fillStyle = '#29170b';
      ctx.fillRect(x, 0, 1.5, 256);
      ctx.fillRect(x + sw - 1.5, 0, 1.5, 256);
      // wood grain streaks
      ctx.fillStyle = 'rgba(42,22,8,0.12)';
      ctx.fillRect(x + sw * 0.3, 0, 1.5, 256);
      ctx.fillStyle = 'rgba(255,210,160,0.08)';
      ctx.fillRect(x + sw * 0.65, 0, 1.5, 256);

      bctx.fillStyle = '#d4d4d4';
      bctx.fillRect(x + 1.5, 0, sw - 3, 256);
      bctx.fillStyle = '#181818';
      bctx.fillRect(x, 0, 1.5, 256);
      bctx.fillRect(x + sw - 1.5, 0, 1.5, 256);
    }

    const map = this.getTex('woodSlatMap', () => this.finalizeTex(c, true, 1.5, 1));
    const bumpMap = this.getTex('woodSlatBump', () => this.finalizeTex(bc, false, 1.5, 1));
    return { map, bumpMap };
  }

  private buildSpandekTextures(): ProceduralTexSet {
    const [c, ctx] = this.makeCanvas(128, 128);
    const [bc, bctx] = this.makeCanvas(128, 128);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, 128, 128);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 128, 128);

    for (let x = 0; x < 128; x += 12) {
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(x, 0, 3, 128);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x + 3, 0, 3, 128);
      bctx.fillStyle = '#2e2e2e';
      bctx.fillRect(x, 0, 3, 128);
      bctx.fillStyle = '#dadada';
      bctx.fillRect(x + 3, 0, 5, 128);
    }
    const map = this.getTex('spandekMap', () => this.finalizeTex(c, true, 2, 1));
    const bumpMap = this.getTex('spandekBump', () => this.finalizeTex(bc, false, 2, 1));
    return { map, bumpMap };
  }

  private buildRollingDoorTextures(): ProceduralTexSet {
    const [c, ctx] = this.makeCanvas(128, 128);
    const [bc, bctx] = this.makeCanvas(128, 128);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(0, 0, 128, 128);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 128, 128);

    for (let y = 0; y < 128; y += 8) {
      ctx.fillStyle = 'rgba(15,23,42,0.28)';
      ctx.fillRect(0, y, 128, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(0, y + 2, 128, 2);
      bctx.fillStyle = '#282828';
      bctx.fillRect(0, y, 128, 2);
      bctx.fillStyle = '#dedede';
      bctx.fillRect(0, y + 2, 128, 4);
    }
    // subtle wear near bottom handle rail
    ctx.fillStyle = 'rgba(30,41,59,0.25)';
    ctx.fillRect(0, 114, 128, 14);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(46, 108, 36, 5);

    const map = this.getTex('rollingDoorMap', () => this.finalizeTex(c, true, 1, 1));
    const bumpMap = this.getTex('rollingDoorBump', () => this.finalizeTex(bc, false, 1, 1));
    return { map, bumpMap };
  }

  private buildConcretePlinthTextures(): ProceduralTexSet {
    const [c, ctx] = this.makeCanvas(128, 128);
    const [bc, bctx] = this.makeCanvas(128, 128);
    ctx.fillStyle = '#b4b2aa';
    ctx.fillRect(0, 0, 128, 128);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1200; i++) {
      const x = (i * 53) % 128;
      const y = (i * 97) % 128;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(60,58,52,0.12)' : 'rgba(255,255,255,0.09)';
      ctx.fillRect(x, y, 2, 2);
      bctx.fillStyle = i % 2 === 0 ? 'rgba(40,40,40,0.35)' : 'rgba(220,220,220,0.25)';
      bctx.fillRect(x, y, 2, 2);
    }
    const map = this.getTex('concretePlinthMap', () => this.finalizeTex(c, true, 2, 1));
    const bumpMap = this.getTex('concretePlinthBump', () => this.finalizeTex(bc, false, 2, 1));
    return { map, bumpMap };
  }

  private buildCurtainWallTexture(): THREE.CanvasTexture {
    const [c, ctx] = this.makeCanvas(256, 256);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.45, '#1e4e79');
    grad.addColorStop(1, '#0f2742');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle interior band reflections & ceiling light glints
    for (let y = 0; y < 256; y += 64) {
      ctx.fillStyle = 'rgba(255,248,225,0.12)';
      ctx.fillRect(0, y + 10, 256, 12);
      ctx.fillStyle = 'rgba(15,23,42,0.38)';
      ctx.fillRect(0, y + 48, 256, 16);
    }
    // Crisp dark anodized aluminum mullion grid
    ctx.fillStyle = '#1e293b';
    for (let x = 0; x <= 256; x += 64) ctx.fillRect(x - 2, 0, 4, 256);
    for (let y = 0; y <= 256; y += 64) ctx.fillRect(0, y - 3, 256, 6);

    return this.getTex('curtainWallMap', () => this.finalizeTex(c, true, 2, 1));
  }

  private buildTileFloorTexture(): THREE.CanvasTexture {
    const [c, ctx] = this.makeCanvas(128, 128);
    ctx.fillStyle = '#e7dfd3';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(120,108,92,0.32)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 128; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();
    }
    return this.getTex('tileFloorMap', () => this.finalizeTex(c, true, 3, 2));
  }

  private buildCeramicRoofTexture(): THREE.CanvasTexture {
    const [c, ctx] = this.makeCanvas(128, 128);
    ctx.fillStyle = '#e8e2dc'; // multiplied by roofColor
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      ctx.fillRect(0, y + 13, 128, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(0, y + 1, 128, 3);
      const xOff = (y / 16) % 2 === 0 ? 0 : 8;
      for (let x = xOff; x < 128; x += 16) {
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(x, y, 2, 16);
      }
    }
    return this.getTex('ceramicRoofMap', () => this.finalizeTex(c, true, 3, 2));
  }

  public buildLedBillboardTexture(
    title: string,
    subtitle: string,
    bgHex: string,
    accentHex: string,
    subHex: string
  ): THREE.CanvasTexture {
    const key = `bb:${title}:${subtitle}:${bgHex}`;
    return this.getTex(key, () => {
      const [c, ctx] = this.makeCanvas(512, 256);
      const g = ctx.createLinearGradient(0, 0, 512, 256);
      g.addColorStop(0, bgHex);
      g.addColorStop(1, '#020617');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);

      // Decorative diagonal glow bars
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.moveTo(360, 0);
      ctx.lineTo(512, 0);
      ctx.lineTo(512, 256);
      ctx.lineTo(250, 256);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, 492, 236);

      ctx.fillStyle = accentHex;
      ctx.font = 'bold 46px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, 256, 98);

      ctx.fillStyle = subHex;
      ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(subtitle, 256, 164);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, this.maxAniso);
      return tex;
    });
  }

  public getSignTexture(
    key: string,
    title: string,
    subtitle: string,
    bgHex: string,
    borderHex: string,
    textHex: string,
    emblemText?: string
  ): THREE.CanvasTexture {
    return this.getTex(`sign:${key}`, () => {
      const [c, ctx] = this.makeCanvas(512, 128);
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = borderHex;
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, 500, 116);

      let textStartX = 256;
      if (emblemText) {
        ctx.fillStyle = '#faf7f2';
        ctx.beginPath();
        ctx.arc(62, 64, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = borderHex;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = bgHex;
        ctx.font = 'bold 19px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(emblemText, 62, 65);
        ctx.textAlign = 'left';
        textStartX = 116;
      } else {
        ctx.textAlign = 'center';
      }

      ctx.textBaseline = 'middle';
      ctx.fillStyle = textHex;
      ctx.font = subtitle ? 'bold 27px "Plus Jakarta Sans", sans-serif' : 'bold 34px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(title, textStartX, subtitle ? 48 : 64, emblemText ? 378 : 476);

      if (subtitle) {
        ctx.fillStyle = borderHex;
        ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(subtitle, textStartX, 85, emblemText ? 378 : 476);
      }

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, this.maxAniso);
      return tex;
    });
  }

  public getMinimarketFasciaTexture(brand: 'alfamart' | 'indomaret' | 'vantiara'): THREE.CanvasTexture {
    return this.getTex(`mmFascia:${brand}`, () => {
      const [c, ctx] = this.makeCanvas(512, 128);
      const stripes =
        brand === 'alfamart'
          ? ['#dc2626', '#facc15', '#1d4ed8']
          : brand === 'indomaret'
            ? ['#1d4ed8', '#facc15', '#dc2626']
            : ['#0f766e', '#f59e0b', '#14b8a6'];
      const label =
        brand === 'alfamart' ? 'Alfamart' : brand === 'indomaret' ? 'Indomaret' : 'VANTIARA MART';

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 512, 128);
      // Classic tri-color Indonesian minimarket bottom stripes
      ctx.fillStyle = stripes[0];
      ctx.fillRect(0, 86, 512, 14);
      ctx.fillStyle = stripes[1];
      ctx.fillRect(0, 100, 512, 14);
      ctx.fillStyle = stripes[2];
      ctx.fillRect(0, 114, 512, 14);

      ctx.fillStyle = stripes[0];
      ctx.font = 'italic 900 54px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 256, 46);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, this.maxAniso);
      return tex;
    });
  }

  public getPromoBannerTexture(label: string, bgHex: string, fgHex: string): THREE.CanvasTexture {
    return this.getTex(`promo:${label}:${bgHex}`, () => {
      const [c, ctx] = this.makeCanvas(128, 256);
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, 128, 256);
      ctx.strokeStyle = fgHex;
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 112, 240);
      ctx.fillStyle = fgHex;
      ctx.font = '900 28px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 64, 92, 104);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('HEMAT', 64, 142);
      ctx.fillText('SETIAP', 64, 174);
      ctx.fillText('HARI', 64, 206);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, this.maxAniso);
      return tex;
    });
  }

  // ---- Shared Material Getters ----

  public stuccoMat(colorHex: string, roughness = 0.88): THREE.MeshStandardMaterial {
    return this.getMat(`stucco:${colorHex}:${roughness}`, () =>
      new THREE.MeshStandardMaterial({
        color: colorHex,
        map: this.dampStuccoBase.map,
        bumpMap: this.dampStuccoBase.bumpMap,
        bumpScale: 0.04,
        roughness,
        metalness: 0.03,
      })
    );
  }

  public roofTileMat(colorHex: string): THREE.MeshStandardMaterial {
    return this.getMat(`roofTile:${colorHex}`, () =>
      new THREE.MeshStandardMaterial({
        color: colorHex,
        map: this.ceramicRoofTex,
        roughness: 0.84,
        metalness: 0.04,
      })
    );
  }

  public spandekMat(colorHex: string): THREE.MeshStandardMaterial {
    return this.getMat(`spandek:${colorHex}`, () =>
      new THREE.MeshStandardMaterial({
        color: colorHex,
        map: this.spandekTex.map,
        bumpMap: this.spandekTex.bumpMap,
        bumpScale: 0.05,
        roughness: 0.56,
        metalness: 0.42,
      })
    );
  }

  public concreteMat(colorHex = '#b9b6ae'): THREE.MeshStandardMaterial {
    return this.getMat(`conc:${colorHex}`, () =>
      new THREE.MeshStandardMaterial({
        color: colorHex,
        map: this.concretePlinthTex.map,
        bumpMap: this.concretePlinthTex.bumpMap,
        bumpScale: 0.045,
        roughness: 0.92,
        metalness: 0.04,
      })
    );
  }

  public brickMat(): THREE.MeshStandardMaterial {
    return this.getMat('brickMat', () =>
      new THREE.MeshStandardMaterial({
        map: this.brickTex.map,
        bumpMap: this.brickTex.bumpMap,
        bumpScale: 0.06,
        roughness: 0.88,
        metalness: 0.03,
      })
    );
  }

  public woodSlatMat(): THREE.MeshStandardMaterial {
    return this.getMat('woodSlatMat', () =>
      new THREE.MeshStandardMaterial({
        map: this.woodSlatTex.map,
        bumpMap: this.woodSlatTex.bumpMap,
        bumpScale: 0.05,
        roughness: 0.78,
        metalness: 0.05,
      })
    );
  }

  public metalMat(colorHex: string, roughness = 0.44, metalness = 0.65): THREE.MeshStandardMaterial {
    return this.getMat(`metal:${colorHex}:${roughness}:${metalness}`, () =>
      new THREE.MeshStandardMaterial({ color: colorHex, roughness, metalness })
    );
  }

  public solidMat(colorHex: string, roughness = 0.78, metalness = 0.05): THREE.MeshStandardMaterial {
    return this.getMat(`solid:${colorHex}:${roughness}:${metalness}`, () =>
      new THREE.MeshStandardMaterial({ color: colorHex, roughness, metalness })
    );
  }

  public emissiveMat(colorHex: string, intensity = 1.6): THREE.MeshStandardMaterial {
    return this.getMat(`emissive:${colorHex}:${intensity}`, () =>
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: intensity,
        roughness: 0.25,
        metalness: 0.05,
      })
    );
  }

  public reflectiveGlassMat(tintHex = '#1b3552'): THREE.MeshPhysicalMaterial {
    return this.getMat(`rglass:${tintHex}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: tintHex,
        roughness: 0.06,
        metalness: 0.22,
        reflectivity: 1.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.85,
      })
    );
  }

  public curtainWallMat(): THREE.MeshPhysicalMaterial {
    return this.getMat('curtainWallMat', () =>
      new THREE.MeshPhysicalMaterial({
        map: this.curtainWallTex,
        roughness: 0.08,
        metalness: 0.35,
        reflectivity: 1.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.9,
      })
    );
  }

  public warmInteriorGlassMat(): THREE.MeshStandardMaterial {
    return this.getMat('warmStoreGlass', () =>
      new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: '#fbbf24',
        emissiveIntensity: 0.65,
        roughness: 0.14,
        metalness: 0.1,
        envMapIntensity: 1.35,
      })
    );
  }

  public rollingDoorMat(colorHex = '#d1d5db'): THREE.MeshStandardMaterial {
    return this.getMat(`rdoor:${colorHex}`, () =>
      new THREE.MeshStandardMaterial({
        color: colorHex,
        map: this.rollingDoorTex.map,
        bumpMap: this.rollingDoorTex.bumpMap,
        bumpScale: 0.06,
        roughness: 0.54,
        metalness: 0.58,
      })
    );
  }

  public dispose(): void {
    this.geoCache.forEach((g) => g.dispose());
    this.geoCache.clear();
    this.matCache.forEach((m) => m.dispose());
    this.matCache.clear();
    this.texCache.forEach((t) => t.dispose());
    this.texCache.clear();
  }
}

// ---------- Low-level scaled placement helpers (reuse shared geometries!) ----------

function addBox(
  parent: THREE.Object3D,
  lib: BuildingAssetLibrary,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  cast = false,
  receive = false
): THREE.Mesh {
  const m = new THREE.Mesh(lib.unitBox, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Object3D,
  lib: BuildingAssetLibrary,
  r: number,
  h: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  cast = false,
  smooth = false
): THREE.Mesh {
  const m = new THREE.Mesh(smooth ? lib.cyl12 : lib.cyl8, mat);
  m.scale.set(r * 2, h, r * 2);
  m.position.set(x, y, z);
  m.castShadow = cast;
  parent.add(m);
  return m;
}

function addRecessedWindow(
  parent: THREE.Object3D,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  rotY: number,
  frameMat: THREE.Material,
  glassMat: THREE.Material,
  withHood = false
): void {
  const wg = new THREE.Group();
  wg.position.set(x, y, z);
  wg.rotation.y = rotY;
  // Outer frame
  addBox(wg, lib, w + 0.22, h + 0.22, 0.14, 0, 0, 0, frameMat);
  // Reflective tinted pane
  const pane = new THREE.Mesh(lib.unitPlane, glassMat);
  pane.scale.set(w, h, 1);
  pane.position.z = 0.075;
  wg.add(pane);
  // Warm night glow overlay
  const glow = new THREE.Mesh(lib.unitPlane, ctx.nightWindowMat);
  glow.scale.set(w * 0.96, h * 0.96, 1);
  glow.position.z = 0.082;
  wg.add(glow);
  // Mullions
  addBox(wg, lib, 0.06, h + 0.04, 0.16, 0, 0, 0.01, frameMat);
  addBox(wg, lib, w + 0.04, 0.06, 0.16, 0, 0, 0.01, frameMat);
  // Sill ledge
  addBox(wg, lib, w + 0.36, 0.12, 0.28, 0, -h / 2 - 0.12, 0.08, frameMat);
  if (withHood) {
    // Tropical sun/rain hood ("topi-topi jendela")
    addBox(wg, lib, w + 0.44, 0.10, 0.48, 0, h / 2 + 0.14, 0.20, frameMat, !ctx.isSoftwareGl);
  }
  parent.add(wg);
}

function addAcOutdoorUnit(
  parent: THREE.Object3D,
  lib: BuildingAssetLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addBox(g, lib, 0.72, 0.50, 0.28, 0, 0, 0, lib.solidMat('#e5e7eb', 0.62, 0.12));
  addCyl(g, lib, 0.17, 0.04, -0.10, 0.0, 0.15, lib.metalMat('#1f2937', 0.6, 0.4)).rotation.x =
    Math.PI / 2;
  // Bracket arms
  addBox(g, lib, 0.06, 0.06, 0.30, -0.24, -0.27, -0.02, lib.metalMat('#475569', 0.5, 0.6));
  addBox(g, lib, 0.06, 0.06, 0.30, 0.24, -0.27, -0.02, lib.metalMat('#475569', 0.5, 0.6));
  parent.add(g);
}

function addWaterTank(
  parent: THREE.Object3D,
  lib: BuildingAssetLibrary,
  x: number,
  y: number,
  z: number,
  colorHex = '#ea580c',
  cast = false
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const standMat = lib.metalMat('#334155', 0.55, 0.65);
  // 4 steel tower legs
  [
    [-0.36, -0.36],
    [0.36, -0.36],
    [-0.36, 0.36],
    [0.36, 0.36],
  ].forEach(([lx, lz]) => {
    addBox(g, lib, 0.08, 0.85, 0.08, lx, 0.425, lz, standMat);
  });
  addBox(g, lib, 0.92, 0.08, 0.92, 0, 0.86, 0, standMat);
  // Iconic Indonesian orange/blue toren air drum
  const tankMat = lib.solidMat(colorHex, 0.36, 0.06);
  addCyl(g, lib, 0.46, 0.95, 0, 1.38, 0, tankMat, cast, true);
  const lid = new THREE.Mesh(lib.domeHalfLow, tankMat);
  lid.scale.set(0.92, 0.32, 0.92);
  lid.position.y = 1.85;
  g.add(lid);
  addCyl(g, lib, 0.14, 0.12, 0, 2.04, 0, lib.solidMat('#1f2937', 0.55, 0.1));
  parent.add(g);
}

function addHvacUnit(
  parent: THREE.Object3D,
  lib: BuildingAssetLibrary,
  x: number,
  y: number,
  z: number,
  scale = 1,
  cast = false
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const housing = lib.metalMat('#cbd5e1', 0.52, 0.42);
  const darkFan = lib.metalMat('#1e293b', 0.65, 0.35);
  addBox(g, lib, 2.2 * scale, 1.05 * scale, 1.35 * scale, 0, 0.52 * scale, 0, housing, cast);
  addCyl(g, lib, 0.42 * scale, 0.12 * scale, -0.45 * scale, 1.08 * scale, 0, darkFan);
  addCyl(g, lib, 0.42 * scale, 0.12 * scale, 0.45 * scale, 1.08 * scale, 0, darkFan);
  // Ductwork stub
  addBox(g, lib, 0.48 * scale, 0.36 * scale, 0.9 * scale, 1.25 * scale, 0.35 * scale, 0, housing);
  parent.add(g);
}

function addPottedPlant(
  parent: THREE.Object3D,
  lib: BuildingAssetLibrary,
  x: number,
  y: number,
  z: number,
  scale = 1
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addCyl(g, lib, 0.28 * scale, 0.46 * scale, 0, 0.23 * scale, 0, lib.solidMat('#9a4f30', 0.85, 0.04));
  const leafDark = lib.solidMat('#166534', 0.66, 0.02);
  const leafMid = lib.solidMat('#15803d', 0.62, 0.02);
  const leafLight = lib.solidMat('#22c55e', 0.60, 0.02);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const frond = new THREE.Mesh(lib.sphereLow, i % 2 === 0 ? leafMid : leafDark);
    frond.scale.set(0.32 * scale, 0.22 * scale, 0.55 * scale);
    frond.position.set(Math.cos(a) * 0.2 * scale, 0.62 * scale + (i % 2) * 0.1 * scale, Math.sin(a) * 0.2 * scale);
    frond.rotation.set(-0.35, -a + Math.PI / 2, 0);
    g.add(frond);
  }
  const crown = new THREE.Mesh(lib.sphereLow, leafLight);
  crown.scale.set(0.36 * scale, 0.30 * scale, 0.36 * scale);
  crown.position.y = 0.84 * scale;
  g.add(crown);
  parent.add(g);
}

function addMerahPutihFlag(
  parent: THREE.Object3D,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext,
  x: number,
  z: number,
  poleH = 8.4
): void {
  const poleMat = lib.metalMat('#e2e8f0', 0.32, 0.72);
  addCyl(parent, lib, 0.26, 0.45, x, 0.225, z, lib.concreteMat('#cbd5e1'));
  addCyl(parent, lib, 0.09, poleH, x, poleH / 2 + 0.2, z, poleMat, !ctx.isSoftwareGl);
  const finial = new THREE.Mesh(lib.sphereLow, lib.metalMat('#eab308', 0.32, 0.8));
  finial.scale.setScalar(0.24);
  finial.position.set(x, poleH + 0.25, z);
  parent.add(finial);

  const flagRed = new THREE.Mesh(
    lib.getGeo('flagHalf', () => new THREE.PlaneGeometry(2.3, 0.62)),
    lib.getMat('flagRedMat', () =>
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.85, side: THREE.DoubleSide })
    )
  );
  flagRed.position.set(x + 1.15, poleH - 0.15, z);
  const flagWhite = new THREE.Mesh(
    lib.getGeo('flagHalf', () => new THREE.PlaneGeometry(2.3, 0.62)),
    lib.getMat('flagWhiteMat', () =>
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.85, side: THREE.DoubleSide })
    )
  );
  flagWhite.position.set(x + 1.15, poleH - 0.77, z);
  ctx.flags.push(flagRed, flagWhite);
  parent.add(flagRed, flagWhite);
}

function addBalconyWithRailing(
  parent: THREE.Object3D,
  lib: BuildingAssetLibrary,
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
  slabMat: THREE.Material,
  railMat: THREE.Material
): void {
  addBox(parent, lib, w, 0.18, d, x, y, z, slabMat);
  // Top handrail & mid rail
  addBox(parent, lib, w, 0.08, 0.08, x, y + 0.88, z + d / 2 - 0.06, railMat);
  addBox(parent, lib, w, 0.05, 0.05, x, y + 0.48, z + d / 2 - 0.06, railMat);
  addBox(parent, lib, 0.08, 0.08, d, x - w / 2 + 0.04, y + 0.88, z, railMat);
  addBox(parent, lib, 0.08, 0.08, d, x + w / 2 - 0.04, y + 0.88, z, railMat);
  // Vertical pickets
  const postCount = Math.max(3, Math.floor(w / 0.55));
  for (let i = 0; i <= postCount; i++) {
    const px = x - w / 2 + (i / postCount) * w;
    addBox(parent, lib, 0.05, 0.84, 0.05, px, y + 0.46, z + d / 2 - 0.06, railMat);
  }
}

function addPerimeterFence(
  parent: THREE.Object3D,
  lib: BuildingAssetLibrary,
  apronW: number,
  apronD: number,
  pierMat: THREE.Material,
  railMat: THREE.Material
): void {
  const fz = apronD / 2 - 0.08;
  const gateHalf = Math.min(2.8, apronW * 0.24);
  const segW = apronW / 2 - gateHalf - 0.2;
  if (segW > 0.8) {
    [-1, 1].forEach((side) => {
      const cx = side * (gateHalf + segW / 2);
      // Low masonry wall + dark iron railing
      addBox(parent, lib, segW, 0.55, 0.22, cx, 0.34, fz, pierMat);
      addBox(parent, lib, segW, 0.07, 0.07, cx, 1.15, fz, railMat);
      addBox(parent, lib, segW, 0.06, 0.06, cx, 0.78, fz, railMat);
      const bars = Math.max(3, Math.floor(segW / 0.65));
      for (let i = 0; i <= bars; i++) {
        const bx = cx - segW / 2 + (i / bars) * segW;
        addBox(parent, lib, 0.05, 0.62, 0.05, bx, 0.86, fz, railMat);
      }
      // Corner pier + gate pier
      addBox(parent, lib, 0.48, 1.48, 0.48, side * gateHalf, 0.76, fz, pierMat);
      addBox(parent, lib, 0.56, 0.14, 0.56, side * gateHalf, 1.54, fz, lib.solidMat('#e5dfd4', 0.78));
      addBox(parent, lib, 0.46, 1.38, 0.46, side * (apronW / 2 - 0.15), 0.72, fz, pierMat);
    });
  }
}

// =========================================================================
// 1. SHOPPING MALL / PLAZA & SWALAYAN
// =========================================================================

function buildMallGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Paved plaza apron & drop-off bay strictly within plot + subtle 0.35m trim
  const apronMat = lib.getMat('mallApron', () =>
    new THREE.MeshStandardMaterial({
      map: lib.tileFloorTex,
      color: '#dfd8cd',
      roughness: 0.78,
      metalness: 0.06,
    })
  );
  addBox(group, lib, bw + 0.4, 0.14, bd + 0.4, 0, 0.07, 0, apronMat, false, cast);

  // Main stepped commercial podium + upper tower volume (GSB front setback for drop-off bay)
  const mainD = bd * 0.78;
  const mainZ = -bd * 0.11;
  const frontZ = mainZ + mainD / 2;
  const concreteFrame = lib.concreteMat('#cbd5e1');
  const darkSteel = lib.metalMat('#1e293b', 0.36, 0.72);
  const bronzeClad = lib.metalMat('#b45309', 0.38, 0.56);
  const acpGold = lib.metalMat('#d97706', 0.32, 0.62);
  const glassCurtain = lib.curtainWallMat();

  // Ground-to-mid podium block
  const podiumH = bh * 0.58;
  addBox(group, lib, bw, podiumH, mainD, 0, podiumH / 2 + 0.1, mainZ, lib.stuccoMat('#ebe6de', 0.72), cast, cast);
  // Upper glazed atrium volume (slightly set back for realistic silhouette)
  const upperH = bh * 0.42;
  addBox(group, lib, bw * 0.94, upperH, mainD * 0.90, 0, podiumH + upperH / 2 + 0.1, mainZ - 0.15, glassCurtain, cast, cast);

  // Expansive reflective curtain-wall panels wrapping front & sides
  const cwFront = new THREE.Mesh(lib.unitPlane, glassCurtain);
  cwFront.scale.set(bw * 0.78, podiumH * 0.78, 1);
  cwFront.position.set(0, podiumH * 0.54 + 0.1, frontZ + 0.04);
  group.add(cwFront);

  [-1, 1].forEach((side) => {
    const cwSide = new THREE.Mesh(lib.unitPlane, glassCurtain);
    cwSide.scale.set(mainD * 0.72, podiumH * 0.74, 1);
    cwSide.rotation.y = side * (Math.PI / 2);
    cwSide.position.set(side * (bw / 2 + 0.04), podiumH * 0.54 + 0.1, mainZ);
    group.add(cwSide);
  });

  // Structural vertical pilasters & horizontal floor slab fins
  const pilasterCount = 5;
  for (let i = 0; i < pilasterCount; i++) {
    const px = -bw * 0.44 + (i / (pilasterCount - 1)) * (bw * 0.88);
    addBox(group, lib, 0.48, bh + 0.1, 0.52, px, bh / 2 + 0.15, frontZ + 0.10, concreteFrame, cast);
  }
  [podiumH * 0.52, podiumH + 0.1, bh + 0.05].forEach((ly, idx) => {
    addBox(
      group,
      lib,
      bw + (idx === 1 ? 0.55 : 0.4),
      idx === 2 ? 0.85 : 0.42,
      mainD + (idx === 1 ? 0.55 : 0.4),
      0,
      ly,
      mainZ,
      idx === 2 ? bronzeClad : darkSteel,
      cast
    );
  });

  // Bold geometric overhanging entrance canopy + drop-off bay columns (fits inside plot!)
  const canopyW = bw * 0.66;
  const canopyD = Math.min(2.5, bd - mainD - 0.15);
  addBox(group, lib, canopyW, 0.55, canopyD, 0, 3.65, frontZ + canopyD / 2, darkSteel, cast, cast);
  addBox(group, lib, canopyW + 0.3, 0.22, canopyD + 0.2, 0, 4.0, frontZ + canopyD / 2, acpGold, cast);
  // Warm soffit downlights under canopy
  addBox(group, lib, canopyW * 0.78, 0.08, Math.min(0.6, canopyD * 0.45), 0, 3.35, frontZ + canopyD * 0.48, lib.emissiveMat('#fef08a', 1.8));
  [-canopyW * 0.42, canopyW * 0.42].forEach((cx) => {
    addCyl(group, lib, 0.24, 3.45, cx, 1.8, frontZ + canopyD - 0.32, concreteFrame, cast, true);
  });

  // Wide sliding glass entrance doors with glowing lobby behind
  addBox(group, lib, 5.4, 3.1, 0.24, 0, 1.65, frontZ + 0.06, darkSteel);
  const lobbyGlow = new THREE.Mesh(lib.unitPlane, lib.warmInteriorGlassMat());
  lobbyGlow.scale.set(4.8, 2.75, 1);
  lobbyGlow.position.set(0, 1.65, frontZ + 0.19);
  group.add(lobbyGlow);
  // Stainless sliding door mullions
  [-1.2, 0, 1.2].forEach((dx) => {
    addBox(group, lib, 0.08, 2.8, 0.08, dx, 1.65, frontZ + 0.21, lib.metalMat('#cbd5e1', 0.25, 0.85));
  });

  // Curved glass skylight crown atop Mall
  const crownBase = new THREE.Mesh(lib.cyl12, bronzeClad);
  crownBase.scale.set(bw * 0.66, 1.6, mainD * 0.48);
  crownBase.position.set(0, bh + 1.25, mainZ);
  crownBase.castShadow = cast;
  group.add(crownBase);
  const atriumDome = new THREE.Mesh(lib.domeHalf, lib.reflectiveGlassMat('#0c4a6e'));
  atriumDome.scale.set(bw * 0.56, 2.6, mainD * 0.38);
  atriumDome.position.set(0, bh + 2.05, mainZ);
  group.add(atriumDome);

  // Rooftop HVAC / Chiller units behind low parapet
  addHvacUnit(group, lib, -bw * 0.30, bh + 0.48, mainZ - mainD * 0.28, 0.84, cast);
  addHvacUnit(group, lib, bw * 0.28, bh + 0.48, mainZ - mainD * 0.28, 0.84, cast);

  // Illuminated rooftop fascia signboard & outdoor LED billboard panels
  const mallSignTex = lib.getSignTexture(
    b.id,
    b.shortLabel ?? 'MALL INDRAMAYU',
    'SHOPPING PLAZA & LIFESTYLE',
    '#7c2d12',
    '#f5c451',
    '#ffffff'
  );
  const signMat = lib.getMat(`signMat:${b.id}`, () =>
    new THREE.MeshStandardMaterial({
      map: mallSignTex,
      emissiveMap: mallSignTex,
      emissive: '#fef3c7',
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.1,
    })
  );
  addBox(group, lib, bw * 0.62, 1.45, 0.22, 0, bh + 1.05, frontZ + 0.32, signMat);

  // Twin glowing LED billboard panels flanking the main glass atrium
  const bbMatA = lib.getMat('bbMatA', () =>
    new THREE.MeshStandardMaterial({
      map: lib.billboardTexA,
      emissiveMap: lib.billboardTexA,
      emissive: '#ffffff',
      emissiveIntensity: 0.65,
      roughness: 0.25,
    })
  );
  const bbMatB = lib.getMat('bbMatB', () =>
    new THREE.MeshStandardMaterial({
      map: lib.billboardTexB,
      emissiveMap: lib.billboardTexB,
      emissive: '#ffffff',
      emissiveIntensity: 0.65,
      roughness: 0.25,
    })
  );
  const bbLeft = new THREE.Mesh(lib.unitPlane, bbMatA);
  bbLeft.scale.set(3.6, 2.0, 1);
  bbLeft.position.set(-bw * 0.34, podiumH + upperH * 0.45, frontZ + 0.14);
  const bbRight = new THREE.Mesh(lib.unitPlane, bbMatB);
  bbRight.scale.set(3.6, 2.0, 1);
  bbRight.position.set(bw * 0.34, podiumH + upperH * 0.45, frontZ + 0.14);
  group.add(bbLeft, bbRight);
}

function buildSwalayanGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;
  const isYogya = b.shopId === 'yogya';
  const primary = isYogya ? '#15803d' : '#ea580c';
  const accent = isYogya ? '#dc2626' : '#facc15';

  // Paved plaza base inside plot
  addBox(group, lib, bw + 0.3, 0.14, bd + 0.3, 0, 0.07, 0, lib.concreteMat('#dfd8cd'), false, cast);

  // Main commercial shell with GSB front setback for overhang canopy
  const mainD = bd * 0.76;
  const mainZ = -bd * 0.12;
  const frontZ = mainZ + mainD / 2;
  addBox(group, lib, bw, bh, mainD, 0, bh / 2 + 0.1, mainZ, lib.stuccoMat('#f4efe6', 0.8), cast, cast);

  // Full-width glazed lower storefront + warm interior glow
  const sfMat = lib.warmInteriorGlassMat();
  const sf = new THREE.Mesh(lib.unitPlane, sfMat);
  sf.scale.set(bw * 0.82, 3.0, 1);
  sf.position.set(0, 1.75, frontZ + 0.04);
  group.add(sf);

  // Upper reflective curtain-wall strip
  const cw = new THREE.Mesh(lib.unitPlane, lib.curtainWallMat());
  cw.scale.set(bw * 0.86, bh * 0.36, 1);
  cw.position.set(0, bh * 0.66, frontZ + 0.04);
  group.add(cw);

  // Bold corner pilasters
  [-1, 1].forEach((side) => {
    addBox(group, lib, 1.25, bh + 1.4, mainD * 0.28, side * (bw / 2 - 0.55), bh / 2 + 0.75, frontZ - mainD * 0.1, lib.solidMat(primary, 0.65, 0.1), cast);
  });

  // Prominent protruding branded fascia band + overhang canopy
  addBox(group, lib, bw + 0.4, 1.65, mainD + 0.4, 0, bh + 0.82, mainZ, lib.solidMat(primary, 0.6, 0.1), cast);
  addBox(group, lib, bw + 0.48, 0.32, mainD + 0.48, 0, bh + 1.75, mainZ, lib.solidMat(accent, 0.55, 0.1));

  const canopyD = Math.min(1.8, bd - mainD - 0.1);
  addBox(group, lib, bw * 0.88, 0.44, canopyD, 0, 3.35, frontZ + canopyD / 2, lib.metalMat(accent, 0.45, 0.35), cast);
  [-bw * 0.38, -bw * 0.12, bw * 0.12, bw * 0.38].forEach((cx) => {
    addCyl(group, lib, 0.14, 3.25, cx, 1.72, frontZ + canopyD - 0.2, lib.metalMat('#334155', 0.45, 0.65));
  });

  // Illuminated brand fascia signboard
  const sTex = lib.getSignTexture(
    b.id,
    isYogya ? 'YOGYA INDRAMAYU' : 'SURYA TOSERBA',
    isYogya ? 'SUPERMARKET & DEPT. STORE' : 'BELANJA HEMAT KELUARGA',
    primary,
    accent,
    '#ffffff'
  );
  const sMat = lib.getMat(`signMat:${b.id}`, () =>
    new THREE.MeshStandardMaterial({
      map: sTex,
      emissiveMap: sTex,
      emissive: '#fef3c7',
      emissiveIntensity: 0.42,
      roughness: 0.38,
    })
  );
  addBox(group, lib, Math.min(bw * 0.72, 11), 1.45, 0.18, 0, bh + 0.88, frontZ + 0.28, sMat);

  // LED promo billboard + rooftop HVAC units
  const bbMat = lib.getMat('bbMatB', () =>
    new THREE.MeshStandardMaterial({
      map: lib.billboardTexB,
      emissiveMap: lib.billboardTexB,
      emissive: '#ffffff',
      emissiveIntensity: 0.55,
      roughness: 0.25,
    })
  );
  const bb = new THREE.Mesh(lib.unitPlane, bbMat);
  bb.scale.set(Math.min(3.4, bw * 0.28), 1.7, 1);
  bb.position.set(bw * 0.30, bh * 0.66, frontZ + 0.12);
  group.add(bb);

  addHvacUnit(group, lib, -bw * 0.25, bh + 1.9, mainZ - mainD * 0.2, 0.72, cast);
  addHvacUnit(group, lib, bw * 0.25, bh + 1.9, mainZ - mainD * 0.2, 0.72, cast);
}

// =========================================================================
// 2. GOVERNMENT BUILDINGS, PENDOPO & SCHOOL
// =========================================================================

function buildGovernmentGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  const agency = b.agencyId ? AGENCY_MAP[b.agencyId] : null;
  const accentHex =
    b.id === 'b_kpu'
      ? '#7a201c'
      : b.id === 'b_kejaksaan'
        ? '#14532d'
        : b.id === 'b_pengadilan'
          ? '#1e293b'
          : b.id === 'b_bpn'
            ? '#0c4a6e'
            : b.id === 'b_kemenag'
              ? '#065f46'
              : b.id === 'b_sekolah'
                ? '#1e3a8a'
                : agency?.color ?? '#334155';

  // Paved civic courtyard apron kept strictly inside building plot
  const apronW = bw + 0.4;
  const apronD = bd + 0.4;
  const apronMat = lib.getMat('govApron', () =>
    new THREE.MeshStandardMaterial({
      map: lib.tileFloorTex,
      color: '#e5ddd0',
      roughness: 0.86,
      metalness: 0.04,
    })
  );
  addBox(group, lib, apronW, 0.12, apronD, 0, 0.06, 0, apronMat, false, cast);

  if (b.id === 'b_kpu') {
    const curbMat = lib.getMat(`kpuCurb:${Math.round(apronW)}`, () =>
      new THREE.MeshStandardMaterial({
        map: ctx.createCurbTexture(Math.max(2, Math.round(apronW / 2.2)), 1),
        roughness: 0.85,
        metalness: 0.05,
      })
    );
    addBox(group, lib, apronW + 0.16, 0.18, 0.20, 0, 0.09, -apronD / 2, curbMat);
    addBox(group, lib, apronW + 0.16, 0.18, 0.20, 0, 0.09, apronD / 2, curbMat);
  }

  // GSB front setback: recess main civic block so portico, steps, fence & flagpole stay inside plot!
  const mainD = bd * 0.74;
  const mainZ = -bd * 0.12;
  const frontZ = mainZ + mainD / 2;
  const wallMat = lib.stuccoMat(b.wallColor, 0.88);
  const accentMat = lib.solidMat(accentHex, 0.74, 0.06);
  const trimMat = lib.solidMat('#f1ece3', 0.80, 0.04);
  const roofMat = lib.roofTileMat(b.roofColor);
  const goldMat = lib.metalMat('#eab308', 0.36, 0.72);
  const glassMat = lib.reflectiveGlassMat('#19334d');
  const woodDoorMat = lib.solidMat('#5c3b28', 0.80, 0.05);

  // Main civic stucco building body + concrete/accent plinth + cornice bands
  addBox(group, lib, bw, bh, mainD, 0, bh / 2 + 0.12, mainZ, wallMat, cast, cast);
  addBox(group, lib, bw + 0.26, 0.92, mainD + 0.26, 0, 0.56, mainZ, accentMat, false, cast);
  addBox(group, lib, bw + 0.26, 0.28, mainD + 0.26, 0, bh * 0.50 + 0.12, mainZ, trimMat);
  addBox(group, lib, bw + 0.52, 0.52, mainD + 0.52, 0, bh + 0.04, mainZ, trimMat, cast);

  // Multi-tiered hipped Indonesian roof (atap limas / joglo-modern accent)
  addBox(group, lib, bw + 0.9, 0.44, mainD + 0.9, 0, bh + 0.42, mainZ, roofMat, cast);
  const hipBase = new THREE.Mesh(lib.cone4, roofMat);
  hipBase.scale.set(bw + 0.85, 3.0, mainD + 0.85);
  hipBase.position.set(0, bh + 2.04, mainZ);
  hipBase.castShadow = cast;
  group.add(hipBase);

  const hipUpper = new THREE.Mesh(lib.cone4, roofMat);
  hipUpper.scale.set(bw * 0.52, 1.85, mainD * 0.54);
  hipUpper.position.set(0, bh + 3.6, mainZ);
  hipUpper.castShadow = cast;
  group.add(hipUpper);
  addBox(group, lib, Math.max(2.2, bw * 0.26), 0.24, 0.28, 0, bh + 4.48, mainZ, goldMat);

  // Symmetrical recessed tinted windows along front, back & sides
  const winCols = Math.max(2, Math.floor((bw - 4.4) / 2.75));
  for (let i = 0; i < winCols; i++) {
    const ox = -bw / 2 + 2.0 + (winCols === 1 ? (bw - 4.0) / 2 : (i / (winCols - 1)) * (bw - 4.0));
    if (Math.abs(ox) < 2.1) continue; // leave central portico clear on ground floor
    addRecessedWindow(group, lib, ctx, 1.38, 1.52, ox, 2.35, frontZ + 0.05, 0, trimMat, glassMat, true);
    addRecessedWindow(group, lib, ctx, 1.38, 1.52, ox, 2.35, mainZ - mainD / 2 - 0.05, Math.PI, trimMat, glassMat, true);
  }
  const upperWinCols = Math.max(3, Math.floor((bw - 2.6) / 2.65));
  for (let i = 0; i < upperWinCols; i++) {
    const ox = -bw / 2 + 1.6 + (i / (upperWinCols - 1)) * (bw - 3.2);
    if (bh > 5.5) {
      addRecessedWindow(group, lib, ctx, 1.35, 1.48, ox, bh * 0.72, frontZ + 0.05, 0, trimMat, glassMat, false);
      addRecessedWindow(group, lib, ctx, 1.35, 1.48, ox, bh * 0.72, mainZ - mainD / 2 - 0.05, Math.PI, trimMat, glassMat, false);
    }
  }
  const sideWinCols = Math.max(2, Math.floor((mainD - 2.2) / 2.6));
  for (let i = 0; i < sideWinCols; i++) {
    const oz = mainZ - mainD / 2 + 1.4 + (sideWinCols === 1 ? 0 : (i / (sideWinCols - 1)) * (mainD - 2.8));
    addRecessedWindow(group, lib, ctx, 1.25, 1.42, bw / 2 + 0.05, 2.35, oz, Math.PI / 2, trimMat, glassMat, true);
    addRecessedWindow(group, lib, ctx, 1.25, 1.42, -bw / 2 - 0.05, 2.35, oz, -Math.PI / 2, trimMat, glassMat, true);
    if (bh > 5.5) {
      addRecessedWindow(group, lib, ctx, 1.25, 1.42, bw / 2 + 0.05, bh * 0.72, oz, Math.PI / 2, trimMat, glassMat);
      addRecessedWindow(group, lib, ctx, 1.25, 1.42, -bw / 2 - 0.05, bh * 0.72, oz, -Math.PI / 2, trimMat, glassMat);
    }
  }

  // Grand entrance concrete steps + dignified portico terrace inside plot!
  const portW = Math.min(bw * 0.44, 6.2);
  const portD = Math.min(2.35, bd - mainD - 0.35);
  addBox(group, lib, portW + 0.7, 0.24, portD + 0.35, 0, 0.22, frontZ + portD / 2, lib.concreteMat('#d6d0c4'), false, cast);
  addBox(group, lib, portW, 0.22, portD * 0.72, 0, 0.42, frontZ + portD * 0.34, trimMat, false, cast);

  // Double wooden civic entrance doors + doormat + brass handles
  addBox(group, lib, 2.65, 2.72, 0.20, 0, 1.85, frontZ + 0.05, trimMat);
  addBox(group, lib, 1.08, 2.45, 0.12, -0.58, 1.72, frontZ + 0.10, woodDoorMat);
  addBox(group, lib, 1.08, 2.45, 0.12, 0.58, 1.72, frontZ + 0.10, woodDoorMat);
  addBox(group, lib, 0.62, 1.05, 0.04, -0.58, 2.1, frontZ + 0.16, glassMat);
  addBox(group, lib, 0.62, 1.05, 0.04, 0.58, 2.1, frontZ + 0.16, glassMat);
  addBox(group, lib, 0.07, 0.32, 0.08, -0.14, 1.56, frontZ + 0.19, goldMat);
  addBox(group, lib, 0.07, 0.32, 0.08, 0.14, 1.56, frontZ + 0.19, goldMat);
  addBox(group, lib, 2.1, 0.06, 0.85, 0, 0.54, frontZ + 0.72, lib.solidMat('#784c2a', 0.94, 0.02));

  // Grand portico columns + canopy entablature + official emblem pediment
  addBox(group, lib, portW + 0.5, 0.36, portD + 0.18, 0, 3.62, frontZ + portD / 2, trimMat, cast);
  addBox(group, lib, portW + 0.72, 0.34, portD + 0.3, 0, 3.92, frontZ + portD / 2, accentMat, cast);
  const colCount = 4;
  for (let i = 0; i < colCount; i++) {
    const cx = -portW * 0.42 + (i / (colCount - 1)) * (portW * 0.84);
    addBox(group, lib, 0.48, 0.48, 0.48, cx, 0.66, frontZ + portD - 0.25, accentMat);
    addCyl(group, lib, 0.20, 2.75, cx, 2.22, frontZ + portD - 0.25, trimMat, cast, true);
    addBox(group, lib, 0.48, 0.22, 0.48, cx, 3.44, frontZ + portD - 0.25, goldMat);
  }

  // Official signboard fascia plaque customized for every agency
  const signTitle =
    b.id === 'b_kpu'
      ? 'KOMISI PEMILIHAN UMUM'
      : b.id === 'b_kejaksaan'
        ? 'KEJAKSAAN NEGERI'
        : b.id === 'b_pengadilan'
          ? 'PENGADILAN NEGERI'
          : b.id === 'b_bpn'
            ? 'ATR / BPN INDRAMAYU'
            : b.id === 'b_kemenag'
              ? 'KEMENTERIAN AGAMA'
              : b.id === 'b_sekolah'
                ? 'SMAN 1 INDRAMAYU'
                : (b.shortLabel ?? b.name).toUpperCase();
  const emblem =
    b.id === 'b_kpu'
      ? 'KPU'
      : b.id === 'b_kejaksaan'
        ? 'KEJARI'
        : b.id === 'b_pengadilan'
          ? 'PN'
          : b.id === 'b_bpn'
            ? 'BPN'
            : b.id === 'b_kemenag'
              ? 'KEM'
              : b.id === 'b_sekolah'
                ? 'SMA'
                : 'GOV';

  const signTex = lib.getSignTexture(
    b.id,
    signTitle,
    'KABUPATEN INDRAMAYU',
    accentHex,
    '#f5c451',
    '#faf7f2',
    emblem
  );
  const signMat = lib.getMat(`signMat:${b.id}`, () =>
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.55, metalness: 0.08 })
  );
  addBox(group, lib, Math.min(portW + 0.35, 5.6), 1.12, 0.16, 0, 4.6, frontZ + portD + 0.08, signMat, cast);

  // Subtle side AC outdoor condensers & low perimeter fence w/ open gate
  addAcOutdoorUnit(group, lib, bw / 2 + 0.14, 2.1, mainZ - mainD * 0.18, Math.PI / 2);
  addAcOutdoorUnit(group, lib, -bw / 2 - 0.14, 2.1, mainZ - mainD * 0.18, -Math.PI / 2);
  addPerimeterFence(group, lib, apronW, apronD, accentMat, lib.metalMat('#1f2937', 0.45, 0.7));
  addPottedPlant(group, lib, -portW * 0.52 - 0.45, 0.12, frontZ + 0.9, 0.9);
  addPottedPlant(group, lib, portW * 0.52 + 0.45, 0.12, frontZ + 0.9, 0.9);

  if (b.hasFlag) {
    addMerahPutihFlag(group, lib, ctx, bw / 2 - 1.25, apronD / 2 - 0.85, 8.2);
  }
}

function buildPendopoGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Raised stone Javanese courtyard terrace inside plot
  addBox(group, lib, bw + 0.4, 0.18, bd + 0.4, 0, 0.09, 0, lib.concreteMat('#ddd5c6'), false, cast);
  addBox(group, lib, bw - 0.2, 0.68, bd * 0.86, 0, 0.50, -bd * 0.04, lib.solidMat('#9a3412', 0.78), false, cast);

  // Inner Indis white hall body + optional photographic heritage facade accent
  const wallMat = lib.stuccoMat('#f5f0e6', 0.86);
  const trimMat = lib.solidMat('#ede6d8', 0.8);
  const roofMat = lib.roofTileMat(b.roofColor);
  const goldMat = lib.metalMat('#eab308', 0.35, 0.72);
  addBox(group, lib, bw * 0.82, bh * 0.9, bd * 0.64, 0, bh * 0.45 + 0.82, -bd * 0.10, wallMat, cast, cast);

  // Grand Indis white colonnade veranda columns
  const cols = 6;
  for (let i = 0; i < cols; i++) {
    const cx = -bw * 0.42 + (i / (cols - 1)) * (bw * 0.84);
    addBox(group, lib, 0.62, 0.52, 0.62, cx, 1.05, bd * 0.33, lib.solidMat('#78350f', 0.76));
    addCyl(group, lib, 0.26, bh * 0.78, cx, bh * 0.39 + 1.15, bd * 0.33, trimMat, cast, true);
    addBox(group, lib, 0.64, 0.26, 0.64, cx, bh * 0.78 + 1.15, bd * 0.33, goldMat);
  }
  // Wide ceremonial front steps inside plot
  addBox(group, lib, bw * 0.34, 0.32, 0.95, 0, 0.32, bd * 0.44, lib.concreteMat('#e5ddd0'));
  addBox(group, lib, bw * 0.30, 0.30, 0.65, 0, 0.62, bd * 0.40, lib.concreteMat('#e5ddd0'));

  // Iconic double-tiered Javanese Limasan/Joglo Pendopo roof
  const lower = new THREE.Mesh(lib.cone4, roofMat);
  lower.scale.set(bw + 0.6, 4.0, bd + 0.4);
  lower.position.y = bh + 1.9;
  lower.castShadow = cast;
  group.add(lower);

  const upper = new THREE.Mesh(lib.cone4, lib.roofTileMat('#a64d1a'));
  upper.scale.set(bw * 0.54, 3.0, bd * 0.52);
  upper.position.y = bh + 4.45;
  upper.castShadow = cast;
  group.add(upper);

  addBox(group, lib, bw * 0.24, 0.32, 0.32, 0, bh + 5.95, 0, goldMat);

  // Official Pemda fascia plaque
  const tex = lib.getSignTexture(
    b.id,
    'PENDOPO & PEMDA',
    'KABUPATEN INDRAMAYU',
    '#7c2d12',
    '#f5c451',
    '#faf7f2',
    'IMY'
  );
  addBox(
    group,
    lib,
    6.4,
    1.15,
    0.16,
    0,
    3.6,
    bd * 0.39,
    lib.getMat('signMat:pemda', () => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }))
  );

  addPerimeterFence(group, lib, bw + 0.4, bd + 0.4, lib.solidMat('#9a3412', 0.8), lib.metalMat('#1f2937', 0.45, 0.7));
  if (b.hasFlag) addMerahPutihFlag(group, lib, ctx, bw / 2 - 1.2, bd / 2 - 0.75, 9.0);
}

// =========================================================================
// 3. MINIMARKETS (GAYA ALFAMART / INDOMARET / VANTIARA)
// =========================================================================

function buildMinimarketGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  const brand: 'alfamart' | 'indomaret' | 'vantiara' =
    b.shopId === 'indomaret' ? 'indomaret' : b.shopId === 'vantiara' ? 'vantiara' : 'alfamart';
  const c1 = brand === 'alfamart' ? '#dc2626' : brand === 'indomaret' ? '#1d4ed8' : '#0f766e';
  const c2 = brand === 'alfamart' ? '#facc15' : brand === 'indomaret' ? '#facc15' : '#f59e0b';
  const c3 = brand === 'alfamart' ? '#1d4ed8' : brand === 'indomaret' ? '#dc2626' : '#14b8a6';

  // GSB front setback inside plot: main shell at back, elevated terrace + ATM + motorcycle strip in front!
  const mainD = bd * 0.64;
  const mainZ = -bd * 0.18;
  const frontZ = mainZ + mainD / 2;

  // Elevated tiled front terrace strictly inside plot
  addBox(group, lib, bw + 0.1, 0.26, bd * 0.84, 0, 0.13, -bd * 0.08, lib.getMat('mmTile', () =>
    new THREE.MeshStandardMaterial({ map: lib.tileFloorTex, color: '#f1ece4', roughness: 0.72 })
  ), false, cast);
  // Subtle ramp edge leading from motorcycle strip onto terrace
  const ramp = addBox(group, lib, 1.35, 0.12, 0.55, bw * 0.25, 0.08, bd * 0.34, lib.concreteMat('#cbd5e1'));
  ramp.rotation.x = 0.22;
  // Motorcycle parking strip painted cleanly along the front edge of the minimarket plot
  const stripZ = bd * 0.42;
  addBox(group, lib, bw * 0.88, 0.04, bd * 0.16, -bw * 0.02, 0.05, stripZ, lib.concreteMat('#525866'));
  for (let i = 0; i <= 4; i++) {
    const lx = -bw * 0.42 + (i / 4) * (bw * 0.80);
    addBox(group, lib, 0.06, 0.05, bd * 0.14, lx, 0.06, stripZ, lib.solidMat('#f8fafc', 0.82));
  }

  // Main boxy commercial shell (warm white stucco w/ damp plinth)
  addBox(group, lib, bw, bh, mainD, 0, bh / 2 + 0.26, mainZ, lib.stuccoMat('#f8fafc', 0.84), cast, cast);

  // Full-height illuminated front storefront windows + interior glowing shelf hint
  const winW = bw * 0.68;
  const winH = bh * 0.68;
  const glassFrameMat = lib.metalMat('#e2e8f0', 0.35, 0.65);
  addBox(group, lib, winW + 0.24, winH + 0.2, 0.18, -bw * 0.08, winH / 2 + 0.30, frontZ - 0.02, glassFrameMat);
  const storeGlow = new THREE.Mesh(lib.unitPlane, lib.warmInteriorGlassMat());
  storeGlow.scale.set(winW, winH, 1);
  storeGlow.position.set(-bw * 0.08, winH / 2 + 0.30, frontZ + 0.08);
  group.add(storeGlow);
  [-winW * 0.32, winW * 0.32].forEach((mx) => {
    addBox(group, lib, 0.08, winH, 0.08, mx - bw * 0.08, winH / 2 + 0.30, frontZ + 0.10, glassFrameMat);
  });
  // Double glass entry doors with stainless pull handles
  addBox(group, lib, 0.09, winH * 0.82, 0.12, -bw * 0.08, winH * 0.41 + 0.30, frontZ + 0.12, lib.metalMat('#334155', 0.3, 0.7));
  addBox(group, lib, 0.05, 0.45, 0.12, -bw * 0.08 - 0.16, 1.35, frontZ + 0.16, lib.metalMat('#cbd5e1', 0.2, 0.9));
  addBox(group, lib, 0.05, 0.45, 0.12, -bw * 0.08 + 0.16, 1.35, frontZ + 0.16, lib.metalMat('#cbd5e1', 0.2, 0.9));

  // Protruding tri-color striped fascia canopy / awning with brand signboard
  const canopyD = bd * 0.82;
  const canopyZ = -bd * 0.07;
  addBox(group, lib, bw + 0.35, 0.34, canopyD, 0, bh + 0.44, canopyZ, lib.solidMat(c1, 0.58, 0.08), cast);
  addBox(group, lib, bw + 0.40, 0.28, canopyD + 0.05, 0, bh + 0.75, canopyZ, lib.solidMat(c2, 0.56, 0.08));
  addBox(group, lib, bw + 0.35, 0.34, canopyD, 0, bh + 1.06, canopyZ, lib.solidMat(c3, 0.58, 0.08));

  // Crisp glowing backlit minimarket brand fascia front panel
  const fTex = lib.getMinimarketFasciaTexture(brand);
  const fMat = lib.getMat(`mmFasciaMat:${brand}`, () =>
    new THREE.MeshStandardMaterial({
      map: fTex,
      emissiveMap: fTex,
      emissive: '#ffffff',
      emissiveIntensity: 0.45,
      roughness: 0.32,
    })
  );
  addBox(group, lib, bw * 0.86, 1.15, 0.16, 0, bh + 0.90, canopyZ + canopyD / 2 + 0.08, fMat);
  // Warm soffit light strips shining down onto the front porch
  addBox(group, lib, bw * 0.74, 0.06, 0.22, 0, bh + 0.24, frontZ + 0.42, lib.emissiveMat('#fef9c3', 1.6));

  // Corner ATM kiosk booth on the elevated front porch
  const atmX = bw / 2 - 0.82;
  const atmZ = frontZ + 0.42;
  addBox(group, lib, 0.95, 2.2, 0.76, atmX, 1.36, atmZ, lib.solidMat('#1e3a8a', 0.42, 0.2), cast);
  addBox(group, lib, 0.60, 0.40, 0.08, atmX, 1.68, atmZ + 0.38, lib.emissiveMat('#38bdf8', 1.35));
  addBox(group, lib, 0.64, 0.16, 0.24, atmX, 1.22, atmZ + 0.44, lib.metalMat('#94a3b8', 0.4, 0.6));

  // Outdoor dual trash bins & promotional standing banner
  addCyl(group, lib, 0.22, 0.76, -bw / 2 + 0.50, 0.64, frontZ + 0.46, lib.solidMat('#16a34a', 0.55, 0.08));
  addCyl(group, lib, 0.22, 0.76, -bw / 2 + 1.00, 0.64, frontZ + 0.46, lib.solidMat('#eab308', 0.55, 0.08));
  const promoTex = lib.getPromoBannerTexture('PROMO!', c1, '#fef08a');
  addBox(group, lib, 0.66, 1.65, 0.08, -bw * 0.43, 1.08, frontZ + 0.80, lib.getMat(`promoMat:${brand}`, () =>
    new THREE.MeshStandardMaterial({ map: promoTex, roughness: 0.42 })
  ));

  // Rooftop AC condensers & small water tank
  addAcOutdoorUnit(group, lib, -bw * 0.26, bh + 1.48, mainZ - 0.3, 0);
  addAcOutdoorUnit(group, lib, -bw * 0.04, bh + 1.48, mainZ - 0.3, 0);
  addWaterTank(group, lib, bw * 0.30, bh + 1.24, mainZ - mainD * 0.2, '#0284c7');
}

// =========================================================================
// 4. CAFÉS & MODERN HANGOUT SPOTS
// =========================================================================

function buildCafeGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Warm timber patio deck strictly inside plot
  addBox(group, lib, bw, 0.16, bd, 0, 0.08, 0, lib.woodSlatMat(), false, cast);

  const blackSteel = lib.metalMat('#18181b', 0.42, 0.72);
  const brick = lib.brickMat();
  const wood = lib.woodSlatMat();
  const roofMat = lib.spandekMat('#27272a');

  // Rear/main industrial brick volume (set back to fit full seating patio inside plot!)
  const mainD = bd * 0.52;
  const mainZ = -bd * 0.24;
  addBox(group, lib, bw, bh, mainD, 0, bh / 2 + 0.16, mainZ, brick, cast, cast);

  // Warm vertical teak wood slat feature cladding band along upper facade
  addBox(group, lib, bw * 0.62, bh * 0.38, 0.18, bw * 0.16, bh * 0.78 + 0.16, mainZ + mainD / 2 + 0.06, wood);

  // Large industrial multi-pane front glass windows with warm cozy glow
  const winW = bw * 0.78;
  const winH = bh * 0.58;
  addBox(group, lib, winW + 0.24, winH + 0.2, 0.16, 0, winH / 2 + 0.32, mainZ + mainD / 2 + 0.02, blackSteel);
  const cg = new THREE.Mesh(lib.unitPlane, lib.warmInteriorGlassMat());
  cg.scale.set(winW, winH, 1);
  cg.position.set(0, winH / 2 + 0.32, mainZ + mainD / 2 + 0.11);
  group.add(cg);
  for (let i = -2; i <= 2; i++) {
    addBox(group, lib, 0.08, winH, 0.12, (i / 2.2) * (winW / 2), winH / 2 + 0.32, mainZ + mainD / 2 + 0.12, blackSteel);
  }

  // Modern sloped shed roof with dark matte metal fascia
  const shedRoof = addBox(group, lib, bw + 0.35, 0.28, mainD + 0.45, 0, bh + 0.42, mainZ, roofMat, cast);
  shedRoof.rotation.x = 0.07;

  // Outdoor steel pergola frame over seating patio (fits cleanly within front half of plot)
  const patioD = bd * 0.44;
  const patioZ = mainZ + mainD / 2 + patioD / 2;
  const pergW = bw * 0.90;
  const pergH = 3.05;
  [-pergW / 2, pergW / 2].forEach((px) => {
    addBox(group, lib, 0.14, pergH, 0.14, px, pergH / 2 + 0.16, patioZ + patioD * 0.42, blackSteel, cast);
  });
  addBox(group, lib, pergW + 0.25, 0.14, 0.14, 0, pergH + 0.16, patioZ + patioD * 0.42, blackSteel);
  for (let i = 0; i <= 5; i++) {
    const bx = -pergW / 2 + (i / 5) * pergW;
    addBox(group, lib, 0.08, 0.10, patioD * 0.94, bx, pergH + 0.18, patioZ - 0.04, wood);
  }

  // Warm hanging string lights across patio pergola
  const bulbMat = lib.emissiveMat('#fde68a', 2.2);
  for (let i = 0; i < 6; i++) {
    const bx = -pergW * 0.40 + (i / 5) * (pergW * 0.80);
    const sag = Math.sin((i / 5) * Math.PI) * 0.22;
    const bulb = new THREE.Mesh(lib.sphereLow, bulbMat);
    bulb.scale.setScalar(0.16);
    bulb.position.set(bx, pergH - 0.04 - sag, patioZ + 0.2);
    group.add(bulb);
  }

  // Outdoor round café tables, chairs & fabric umbrellas
  const tableMat = lib.solidMat('#5c3a21', 0.65, 0.05);
  const umbrellaMat = lib.solidMat(b.id === 'b_warung_karangsong' ? '#c2410c' : '#d6d3d1', 0.84, 0.02);
  const tableCount = bw > 9 ? 3 : 2;
  for (let i = 0; i < tableCount; i++) {
    const tx = tableCount === 2 ? (i === 0 ? -1.8 : 1.8) : -2.6 + i * 2.6;
    const tz = patioZ;
    addCyl(group, lib, 0.10, 0.72, tx, 0.52, tz, blackSteel);
    addCyl(group, lib, 0.52, 0.08, tx, 0.88, tz, tableMat, cast, true);
    [-0.72, 0.72].forEach((ox) => {
      addCyl(group, lib, 0.18, 0.06, tx + ox, 0.52, tz, tableMat);
      addCyl(group, lib, 0.04, 0.38, tx + ox, 0.33, tz, blackSteel);
    });
    addCyl(group, lib, 0.04, 2.05, tx, 1.42, tz, blackSteel);
    const umb = new THREE.Mesh(lib.cone4, umbrellaMat);
    umb.scale.set(1.7, 0.50, 1.7);
    umb.position.set(tx, 2.40, tz);
    group.add(umb);
  }

  // Minimalist backlit signboard mounted on corner brackets
  const cTex = lib.getSignTexture(
    b.id,
    b.id === 'b_warung_karangsong' ? 'SEAFOOD KARANGSONG' : 'KOPI CIMANUK',
    'COFFEE & EATERY',
    '#18181b',
    '#f59e0b',
    '#fef3c7'
  );
  addBox(group, lib, 0.08, 0.08, 0.8, -bw / 2 - 0.12, 3.2, mainZ + mainD / 2, blackSteel);
  addBox(
    group,
    lib,
    2.8,
    0.75,
    0.14,
    0,
    bh + 0.82,
    mainZ + mainD / 2 + 0.3,
    lib.getMat(`signMat:${b.id}`, () =>
      new THREE.MeshStandardMaterial({
        map: cTex,
        emissiveMap: cTex,
        emissive: '#fef3c7',
        emissiveIntensity: 0.45,
        roughness: 0.38,
      })
    )
  );

  // Potted tropical plants (monstera / palms)
  addPottedPlant(group, lib, -bw * 0.42, 0.16, bd / 2 - 0.55, 0.92);
  addPottedPlant(group, lib, bw * 0.42, 0.16, bd / 2 - 0.55, 0.95);
}

// =========================================================================
// 5. SHOPHOUSES (RUKO), BOARDING HOUSES (KOST) & RESIDENTIAL HOUSES
// =========================================================================

function buildRukoGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Subdivide wide plots into 2–4 distinct narrow Indonesian ruko bays!
  const bayCount = Math.max(2, Math.round(bw / 4.2));
  const bayW = bw / bayCount;
  const bayColors = ['#f1ece3', '#e6e2da', '#f5e9dc', '#e2e8f0'];
  const awningColors = ['#b91c1c', '#0369a1', '#047857', '#b45309'];
  const frameMat = lib.solidMat('#f8fafc', 0.78);
  const darkMetal = lib.metalMat('#1f2937', 0.48, 0.68);
  const glassMat = lib.reflectiveGlassMat('#1e3a5f');
  const concMat = lib.concreteMat('#cbd5e1');

  // Sidewalk apron strip kept strictly inside plot
  addBox(group, lib, bw + 0.1, 0.12, bd + 0.1, 0, 0.06, 0, concMat, false, cast);

  // GSB front setback for awnings, balconies & rolling-door frontage
  const mainD = bd * 0.80;
  const mainZ = -bd * 0.10;
  const frontZ = mainZ + mainD / 2;

  for (let i = 0; i < bayCount; i++) {
    const bx = -bw / 2 + bayW * (i + 0.5);
    const wCol = bayColors[i % bayColors.length];
    const aCol = awningColors[i % awningColors.length];

    // Individual bay stucco body
    addBox(group, lib, bayW - 0.08, bh, mainD, bx, bh / 2 + 0.12, mainZ, lib.stuccoMat(wCol, 0.88), cast, cast);
    // Corner/party-wall concrete divider column
    addBox(group, lib, 0.34, bh + 0.5, mainD + 0.22, bx - bayW / 2 + 0.14, bh / 2 + 0.25, mainZ, concMat);

    // Ground-floor corrugated steel rolling door / folding gate (varied open heights)
    const openState = (i + b.id.length) % 3;
    if (openState === 2) {
      const shopGlow = new THREE.Mesh(lib.unitPlane, lib.warmInteriorGlassMat());
      shopGlow.scale.set(bayW * 0.72, 2.35, 1);
      shopGlow.position.set(bx, 1.38, frontZ + 0.03);
      group.add(shopGlow);
      addBox(group, lib, bayW * 0.76, 0.38, 0.28, bx, 2.75, frontZ + 0.10, darkMetal);
    } else {
      const doorH = openState === 1 ? 1.55 : 2.45;
      addBox(
        group,
        lib,
        bayW * 0.74,
        doorH,
        0.12,
        bx,
        2.58 - doorH / 2,
        frontZ + 0.04,
        lib.rollingDoorMat(i % 2 === 0 ? '#cbd5e1' : '#94a3b8')
      );
      if (openState === 1) {
        const darkInt = new THREE.Mesh(lib.unitPlane, lib.warmInteriorGlassMat());
        darkInt.scale.set(bayW * 0.72, 1.0, 1);
        darkInt.position.set(bx, 0.65, frontZ + 0.02);
        group.add(darkInt);
      }
    }

    // Protruding floor ledges (lisplang) & individual colored shopfront awning
    const overhangD = Math.min(0.95, bd - mainD - 0.12);
    addBox(group, lib, bayW + 0.06, 0.26, overhangD, bx, 3.05, frontZ + overhangD / 2, lib.solidMat(aCol, 0.74), cast);
    addBox(group, lib, bayW + 0.06, 0.24, mainD + 0.24, bx, bh * 0.56, mainZ, concMat);
    addBox(group, lib, bayW + 0.14, 0.34, mainD + 0.36, bx, bh + 0.12, mainZ, lib.solidMat(aCol, 0.76));

    // Upper-story recessed window + balcony with dark metal railings
    addRecessedWindow(
      group,
      lib,
      ctx,
      Math.min(1.65, bayW * 0.48),
      1.35,
      bx,
      bh * 0.76,
      frontZ + 0.04,
      0,
      frameMat,
      glassMat,
      true
    );
    addBalconyWithRailing(group, lib, bayW * 0.78, Math.min(0.85, overhangD), bx, bh * 0.56 + 0.08, frontZ + Math.min(0.85, overhangD) / 2, concMat, darkMetal);

    // Wall-mounted AC outdoor unit per bay
    addAcOutdoorUnit(group, lib, bx + bayW * 0.26, bh * 0.82, frontZ + 0.22, 0);
  }
  // Far-right closing column
  addBox(group, lib, 0.34, bh + 0.5, mainD + 0.22, bw / 2 - 0.14, bh / 2 + 0.25, mainZ, concMat);

  // Sloped spandek roof tucked behind parapet + rooftop water tanks (toren air)
  const spandek = addBox(group, lib, bw - 0.3, 0.26, mainD - 0.3, 0, bh + 0.55, mainZ - 0.08, lib.spandekMat(b.roofColor), cast);
  spandek.rotation.x = 0.14;
  addWaterTank(group, lib, -bw * 0.30, bh + 0.38, mainZ - mainD * 0.18, '#ea580c', cast);
  if (bayCount >= 3) {
    addWaterTank(group, lib, bw * 0.30, bh + 0.38, mainZ - mainD * 0.18, '#0284c7', cast);
  }
}

function buildKostGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;
  const accentHex =
    b.housingId === 'kost_vip' ? '#6d28d9' : b.housingId === 'kost_ac' ? '#d97706' : '#059669';

  addBox(group, lib, bw + 0.1, 0.12, bd + 0.1, 0, 0.06, 0, lib.concreteMat('#d6d3cd'), false, cast);
  const mainD = bd * 0.80;
  const mainZ = -bd * 0.10;
  const frontZ = mainZ + mainD / 2;
  addBox(group, lib, bw, bh, mainD, 0, bh / 2 + 0.12, mainZ, lib.stuccoMat(b.wallColor, 0.88), cast, cast);
  addBox(group, lib, bw + 0.2, 0.65, mainD + 0.2, 0, 0.42, mainZ, lib.concreteMat('#9ca3af'));

  // Multi-story floor ledges (lisplang)
  const floors = bh > 6.2 ? 2 : 1;
  const trimMat = lib.solidMat(accentHex, 0.72, 0.06);
  const frameMat = lib.solidMat('#f8fafc', 0.8);
  const railMat = lib.metalMat('#1f2937', 0.46, 0.68);
  const glassMat = lib.reflectiveGlassMat('#1e3a5f');

  // Ground-floor porch awning canopy inside plot
  const awningD = Math.min(1.15, bd - mainD - 0.15);
  addBox(group, lib, bw * 0.86, 0.24, awningD, 0, 2.75, frontZ + awningD / 2, lib.spandekMat(accentHex), cast);

  // Repeating room doors & recessed windows across floors
  const roomCount = Math.max(3, Math.floor(bw / 2.5));
  for (let i = 0; i < roomCount; i++) {
    const rx = -bw * 0.36 + (i / (roomCount - 1)) * (bw * 0.72);
    addBox(group, lib, 0.82, 2.0, 0.10, rx, 1.15, frontZ + 0.05, lib.solidMat('#6b4423', 0.82));
    if (floors === 2) {
      addRecessedWindow(group, lib, ctx, 1.1, 1.15, rx, bh * 0.74, frontZ + 0.04, 0, frameMat, glassMat, true);
      if (b.housingId !== 'kost_kipas') {
        addAcOutdoorUnit(group, lib, rx + 0.62, bh * 0.68, frontZ + 0.22, 0);
      }
    }
  }

  if (floors === 2) {
    addBalconyWithRailing(group, lib, bw * 0.92, Math.min(0.92, awningD), 0, bh * 0.52, frontZ + Math.min(0.92, awningD) / 2, lib.concreteMat('#d1d5db'), railMat);
  }
  addBox(group, lib, bw + 0.34, 0.36, mainD + 0.34, 0, bh + 0.14, mainZ, trimMat);

  // Pitched tiled roof + rooftop orange water tank (toren air)
  const roof = new THREE.Mesh(lib.cone4, lib.roofTileMat(b.roofColor));
  roof.scale.set(bw + 0.55, 2.8, mainD + 0.55);
  roof.position.set(0, bh + 1.58, mainZ);
  roof.castShadow = cast;
  group.add(roof);
  addWaterTank(group, lib, bw * 0.32, bh + 0.32, mainZ - mainD * 0.28, '#ea580c', cast);

  // Potted entrance plants & Kost fascia signboard
  addPottedPlant(group, lib, -bw * 0.42, 0.12, frontZ + 0.7, 0.82);
  addPottedPlant(group, lib, bw * 0.42, 0.12, frontZ + 0.7, 0.82);
  const kTex = lib.getSignTexture(b.id, b.shortLabel ?? 'KOST', 'KAMAR TERSEDIA', accentHex, '#fef08a', '#ffffff');
  addBox(
    group,
    lib,
    3.6,
    0.72,
    0.14,
    0,
    3.22,
    frontZ + awningD + 0.05,
    lib.getMat(`signMat:${b.id}`, () => new THREE.MeshStandardMaterial({ map: kTex, roughness: 0.45 }))
  );
}

function buildHouseGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  const trimColor = b.housingId === 'rumah_indramayu' ? '#0284c7' : '#e5dfd4';
  const trimMat = lib.solidMat(trimColor, 0.80);
  const glassMat = lib.reflectiveGlassMat('#1f3b5c');

  // GSB front setback inside plot for front porch canopy & potted plant
  const mainD = bd * 0.80;
  const mainZ = -bd * 0.10;
  const frontZ = mainZ + mainD / 2;

  // Damp-stained plaster wall + concrete base plinth
  addBox(group, lib, bw, bh, mainD, 0, bh / 2 + 0.08, mainZ, lib.stuccoMat(b.wallColor, 0.88), cast, cast);
  addBox(group, lib, bw + 0.18, 0.45, mainD + 0.18, 0, 0.24, mainZ, lib.concreteMat('#a8a29e'));

  // Pitched ceramic-tile hipped roof + eaves overhang
  addBox(group, lib, bw + 0.45, 0.22, mainD + 0.45, 0, bh + 0.12, mainZ, lib.solidMat('#f1ece3', 0.84));
  const roof = new THREE.Mesh(lib.cone4, lib.roofTileMat(b.roofColor));
  roof.scale.set(bw + 0.65, 2.75, mainD + 0.65);
  roof.position.set(0, bh + 1.54, mainZ);
  roof.castShadow = cast;
  group.add(roof);

  // Cozy front terrace canopy + twin columns + front wooden door
  const porchW = Math.min(bw * 0.62, 5.0);
  const porchD = Math.min(1.35, bd - mainD - 0.12);
  addBox(group, lib, porchW, 0.20, porchD, 0, 2.45, frontZ + porchD / 2, lib.spandekMat(b.roofColor), cast);
  [-porchW * 0.42, porchW * 0.42].forEach((cx) => {
    addBox(group, lib, 0.22, 2.35, 0.22, cx, 1.24, frontZ + porchD - 0.14, trimMat);
  });
  addBox(group, lib, 1.0, 2.05, 0.10, 0, 1.12, frontZ + 0.05, lib.solidMat('#5c3b28', 0.82));

  // Framed recessed windows with tropical sun hoods
  const winW = Math.min(1.38, bw * 0.18);
  addRecessedWindow(group, lib, ctx, winW, 1.18, -bw * 0.28, bh * 0.46, frontZ + 0.04, 0, trimMat, glassMat, true);
  addRecessedWindow(group, lib, ctx, winW, 1.18, bw * 0.28, bh * 0.46, frontZ + 0.04, 0, trimMat, glassMat, true);
  if (bh > 5.0) {
    addRecessedWindow(group, lib, ctx, winW, 1.1, 0, bh * 0.76, frontZ + 0.04, 0, trimMat, glassMat);
  }
  // Side AC condenser & potted terrace plant
  addAcOutdoorUnit(group, lib, bw / 2 + 0.14, 2.0, mainZ, Math.PI / 2);
  addPottedPlant(group, lib, -bw * 0.36, 0.06, frontZ + porchD * 0.52, 0.74);
}

// =========================================================================
// 6. SHOWROOM, MOSQUE, LANDMARKS, STATION & SPORT CENTER
// =========================================================================

function buildShowroomGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Sleek dark steel & glass automotive showroom (GSB setback for canopy!)
  const darkMetal = lib.metalMat('#0f172a', 0.36, 0.78);
  const silverAcp = lib.metalMat('#cbd5e1', 0.28, 0.72);
  const mainD = bd * 0.76;
  const mainZ = -bd * 0.12;
  const frontZ = mainZ + mainD / 2;
  addBox(group, lib, bw + 0.3, 0.14, bd + 0.3, 0, 0.07, 0, lib.concreteMat('#cbd5e1'), false, cast);
  addBox(group, lib, bw, bh, mainD, 0, bh / 2 + 0.14, mainZ, lib.stuccoMat('#f1f5f9', 0.56), cast, cast);

  // Double-height glowing front display glass wall
  const glass = new THREE.Mesh(lib.unitPlane, lib.warmInteriorGlassMat());
  glass.scale.set(bw * 0.86, bh * 0.72, 1);
  glass.position.set(0, bh * 0.42 + 0.14, frontZ + 0.05);
  group.add(glass);
  for (let i = -2; i <= 2; i++) {
    addBox(group, lib, 0.14, bh * 0.78, 0.22, i * (bw * 0.2), bh * 0.42 + 0.14, frontZ + 0.1, darkMetal);
  }

  // Dramatic cantilevered roof fascia + cyan LED accent strip
  addBox(group, lib, bw + 0.45, 1.55, mainD + 0.55, 0, bh + 0.75, mainZ + 0.12, darkMetal, cast);
  addBox(group, lib, bw + 0.50, 0.26, 0.28, 0, bh + 0.22, frontZ + 0.42, lib.emissiveMat('#38bdf8', 2.0));
  addBox(group, lib, bw + 0.50, 0.26, 0.28, 0, bh + 0.22, mainZ - mainD / 2 - 0.18, lib.emissiveMat('#38bdf8', 1.8));
  const canopyD = Math.min(2.1, bd - mainD - 0.15);
  addBox(group, lib, bw * 0.45, 0.28, canopyD, 0, 3.85, frontZ + canopyD / 2, silverAcp, cast);

  // Illuminated showroom signage
  const sTex = lib.getSignTexture(
    b.id,
    'SHOWROOM OTOMOTIF',
    'DEALER RESMI MOTOR & MOBIL',
    '#0f172a',
    '#38bdf8',
    '#ffffff'
  );
  addBox(
    group,
    lib,
    8.2,
    1.28,
    0.16,
    0,
    bh + 0.9,
    frontZ + 0.48,
    lib.getMat('signMat:showroom', () =>
      new THREE.MeshStandardMaterial({
        map: sTex,
        emissiveMap: sTex,
        emissive: '#38bdf8',
        emissiveIntensity: 0.45,
        roughness: 0.3,
      })
    )
  );
}

function buildMosqueGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  const whiteMat = lib.stuccoMat('#f8f6f2', 0.80);
  const emeraldMat = lib.solidMat(b.roofColor, 0.42, 0.16);
  const goldMat = lib.metalMat('#eab308', 0.30, 0.82);

  addBox(group, lib, bw + 1.2, 0.26, bd + 1.2, 0, 0.13, 0, lib.concreteMat('#e5e0d8'), false, cast);
  addBox(group, lib, bw, bh, bd, 0, bh / 2 + 0.26, 0, whiteMat, cast, cast);
  // Decorative emerald cornice band
  addBox(group, lib, bw + 0.52, 0.65, bd + 0.52, 0, bh + 0.25, 0, emeraldMat, cast);

  // Rhythmic arched colonnade windows on front facade
  const archCount = Math.max(3, Math.floor(bw / 3.2));
  for (let i = 0; i < archCount; i++) {
    const ax = -bw * 0.36 + (i / (archCount - 1)) * (bw * 0.72);
    const archGlass = new THREE.Mesh(lib.unitPlane, lib.reflectiveGlassMat('#064e3b'));
    archGlass.scale.set(1.3, bh * 0.46, 1);
    archGlass.position.set(ax, bh * 0.42 + 0.26, bd / 2 + 0.05);
    group.add(archGlass);
    const archTop = new THREE.Mesh(lib.torusHalf, goldMat);
    archTop.scale.set(1.32, 1.15, 0.65);
    archTop.position.set(ax, bh * 0.65 + 0.26, bd / 2 + 0.08);
    group.add(archTop);
  }

  // Grand central dome + optional flanking domes (Islamic Centre)
  const mainR = Math.min(bw, bd) * 0.68;
  const dome = new THREE.Mesh(lib.domeHalf, emeraldMat);
  dome.scale.set(mainR, mainR * 0.78, mainR);
  dome.position.y = bh + 0.52;
  dome.castShadow = cast;
  group.add(dome);
  addCyl(group, lib, 0.14, 2.5, 0, bh + 0.52 + mainR * 0.39 + 1.1, 0, goldMat);

  if (b.id === 'b_islamic_centre') {
    [-bw * 0.3, bw * 0.3].forEach((sx) => {
      const sd = new THREE.Mesh(lib.domeHalfLow, emeraldMat);
      sd.scale.set(mainR * 0.58, mainR * 0.48, mainR * 0.58);
      sd.position.set(sx, bh + 0.52, 0);
      group.add(sd);
    });
  }

  // 4 slender tiered minarets with balcony rings & gold spires
  [
    [bw / 2 - 0.85, bd / 2 - 0.85],
    [-bw / 2 + 0.85, bd / 2 - 0.85],
    [bw / 2 - 0.85, -bd / 2 + 0.85],
    [-bw / 2 + 0.85, -bd / 2 + 0.85],
  ].forEach(([mx, mz]) => {
    const mh = bh + 7.4;
    addCyl(group, lib, 0.62, mh, mx, mh / 2, mz, whiteMat, cast, true);
    addCyl(group, lib, 0.92, 0.42, mx, bh + 4.8, mz, emeraldMat);
    const cap = new THREE.Mesh(lib.cone4, goldMat);
    cap.scale.set(1.3, 2.4, 1.3);
    cap.position.set(mx, mh + 1.1, mz);
    group.add(cap);
  });
}

function buildLandmarkGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Dispatch specialized civic/market/industrial landmarks
  if (b.id === 'b_gudang_jtb') {
    addBox(group, lib, bw, bh, bd, 0, bh / 2, 0, lib.spandekMat('#cbd5e1'), cast, cast);
    const roof = new THREE.Mesh(lib.cone4, lib.spandekMat('#334155'));
    roof.scale.set(bw + 0.6, 2.4, bd + 0.6);
    roof.position.y = bh + 1.2;
    group.add(roof);
    [-bw * 0.25, bw * 0.25].forEach((bx) => {
      addBox(group, lib, 3.6, 3.4, 0.16, bx, 1.75, bd / 2 + 0.06, lib.rollingDoorMat('#94a3b8'));
    });
    return;
  }

  if (b.id === 'b_pasar') {
    addBox(group, lib, bw + 0.8, 0.16, bd + 0.8, 0, 0.08, 0, lib.concreteMat('#d6d3d1'), false, cast);
    addBox(group, lib, bw, bh, bd, 0, bh / 2 + 0.16, 0, lib.stuccoMat('#e5ddd5', 0.9), cast, cast);
    const roof = new THREE.Mesh(lib.cone4, lib.spandekMat(b.roofColor));
    roof.scale.set(bw + 1.2, 2.6, bd + 1.2);
    roof.position.y = bh + 1.45;
    roof.castShadow = cast;
    group.add(roof);
    // Bustling market stall awnings & shutters
    const stalls = 5;
    const sw = bw / stalls;
    const cols = ['#dc2626', '#16a34a', '#2563eb', '#d97706', '#0f766e'];
    for (let i = 0; i < stalls; i++) {
      const sx = -bw / 2 + sw * (i + 0.5);
      addBox(group, lib, sw * 0.88, 0.20, 1.25, sx, 2.6, bd / 2 + 0.55, lib.solidMat(cols[i % cols.length], 0.84));
      addBox(group, lib, sw * 0.72, 2.2, 0.10, sx, 1.25, bd / 2 + 0.05, lib.rollingDoorMat('#9ca3af'));
    }
    return;
  }

  // Heritage/civic/coastal landmark (Gedung Arsip Lama, BPS, Pos Wisata Karangsong)
  buildGovernmentGenerator(group, b, lib, ctx);
}

function buildStationGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Raised passenger platform w/ yellow safety tactile strip
  addBox(group, lib, bw + 2.2, 0.68, bd + 2.2, 0, 0.34, 0, lib.concreteMat('#e2dcd0'), false, cast);
  addBox(group, lib, bw + 2.0, 0.06, 0.38, 0, 0.70, bd / 2 + 0.72, lib.solidMat('#facc15', 0.75));
  addBox(group, lib, bw + 2.0, 0.06, 0.38, 0, 0.70, -bd / 2 - 0.72, lib.solidMat('#facc15', 0.75));

  // Main Indis heritage station hall
  addBox(group, lib, bw * 0.74, bh * 0.64, bd * 0.68, 0, bh * 0.32 + 0.68, 0, lib.stuccoMat(b.wallColor, 0.86), cast, cast);
  // Overhanging KAI orange canopy roof + navy blue fascia
  addBox(group, lib, bw * 0.98, 0.68, bd * 0.94, 0, bh * 0.72 + 0.52, 0, lib.spandekMat('#ea580c'), cast);
  addBox(group, lib, bw * 1.0, 0.44, bd * 0.96, 0, bh * 0.66 + 0.42, 0, lib.solidMat('#1e3a8a', 0.52));

  // Row of white steel platform columns & warm arched station windows
  for (let i = -3; i <= 3; i++) {
    const px = i * (bw * 0.135);
    addCyl(group, lib, 0.20, bh * 0.64, px, bh * 0.32 + 0.68, bd * 0.42, lib.metalMat('#f8fafc', 0.45, 0.4), cast);
    if (Math.abs(i) < 3) {
      addRecessedWindow(
        group,
        lib,
        ctx,
        2.0,
        1.9,
        px,
        bh * 0.34 + 0.68,
        bd * 0.34 + 0.04,
        0,
        lib.solidMat('#f8fafc', 0.75),
        lib.warmInteriorGlassMat()
      );
    }
  }
  const stTex = lib.getSignTexture(
    b.id,
    'STASIUN JATIBARANG',
    'PT. KERETA API INDONESIA',
    '#1e3a8a',
    '#ea580c',
    '#ffffff'
  );
  addBox(
    group,
    lib,
    9.2,
    1.25,
    0.18,
    0,
    bh * 0.86 + 0.5,
    bd * 0.48,
    lib.getMat('signMat:stasiun', () => new THREE.MeshStandardMaterial({ map: stTex, roughness: 0.45 }))
  );
}

function buildSportCenterGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  addBox(group, lib, bw, 0.16, bd, 0, 0.08, 0, lib.concreteMat('#cbd5e1'), false, cast);
  addBox(group, lib, bw * 0.92, 0.20, bd * 0.78, 0, 0.12, bd * 0.06, lib.solidMat('#b45309', 0.85));
  addBox(group, lib, bw * 0.76, 0.24, bd * 0.56, 0, 0.14, bd * 0.06, lib.solidMat('#16a34a', 0.88));

  const lineMat = lib.solidMat('#f8fafc', 0.8);
  addBox(group, lib, 0.18, 0.04, bd * 0.54, 0, 0.27, bd * 0.06, lineMat);
  const ring = new THREE.Mesh(
    lib.getGeo('sportMidRing', () => new THREE.RingGeometry(1.15, 1.32, 20)),
    lineMat
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.28, bd * 0.06);
  group.add(ring);

  const goalMat = lib.metalMat('#f8fafc', 0.35, 0.6);
  [-1, 1].forEach((side) => {
    addBox(group, lib, 0.35, 1.35, 2.2, side * (bw * 0.36), 0.78, bd * 0.06, goalMat);
  });

  // Stepped North Grandstand (Tribun Utama GOR) + sloped spandek roof
  addBox(group, lib, bw * 0.72, 1.2, bd * 0.18, 0, 0.7, -bd * 0.40, lib.concreteMat('#e2e8f0'), cast);
  addBox(group, lib, bw * 0.72, 1.0, bd * 0.10, 0, 1.8, -bd * 0.44, lib.concreteMat('#cbd5e1'), cast);
  const sRoof = addBox(group, lib, bw * 0.78, 0.34, bd * 0.26, 0, 2.95, -bd * 0.39, lib.spandekMat('#0284c7'), cast);
  sRoof.rotation.x = 0.14;

  // 4 Floodlight Towers
  const towerMat = lib.metalMat('#475569', 0.42, 0.7);
  const lampMat = lib.emissiveMat('#fef9c3', 2.0);
  [
    [-bw * 0.46, -bd * 0.42],
    [bw * 0.46, -bd * 0.42],
    [-bw * 0.46, bd * 0.44],
    [bw * 0.46, bd * 0.44],
  ].forEach(([tx, tz]) => {
    addCyl(group, lib, 0.20, 7.6, tx, 3.8, tz, towerMat, cast);
    addBox(group, lib, 1.5, 0.7, 0.5, tx, 7.7, tz, lampMat);
  });
}

// =========================================================================
// 10. MALL PELAYANAN PUBLIK (MPP) — LAYANAN 1 PINTU INDRAMAYU
// =========================================================================

function buildMppGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  const whiteMat = lib.stuccoMat('#f8fafc', 0.80);
  const navyMat = lib.solidMat('#1e3a8a', 0.56, 0.14);
  const skyMat = lib.solidMat('#0284c7', 0.48, 0.18);
  const goldMat = lib.metalMat('#eab308', 0.34, 0.72);
  const glassMat = lib.reflectiveGlassMat('#1e40af');
  const frameMat = lib.metalMat('#cbd5e1', 0.35, 0.65);

  // Wide raised civic plaza & steps
  addBox(group, lib, bw + 0.5, 0.24, bd + 0.5, 0, 0.12, 0, lib.concreteMat('#e2e8f0'), false, cast);
  addBox(group, lib, bw * 0.58, 0.16, 1.35, 0, 0.28, bd * 0.46, lib.concreteMat('#cbd5e1'), false, cast);

  // Main civic hall mass
  const mainD = bd * 0.68;
  const mainZ = -bd * 0.12;
  const frontZ = mainZ + mainD / 2;
  addBox(group, lib, bw, bh, mainD, 0, bh / 2 + 0.24, mainZ, whiteMat, cast, cast);

  // Navy & sky-blue horizontal cornice bands + gold crest trim
  addBox(group, lib, bw + 0.22, 0.95, mainD + 0.22, 0, bh + 0.34, mainZ, navyMat, cast);
  addBox(group, lib, bw + 0.32, 0.22, mainD + 0.32, 0, bh + 0.88, mainZ, goldMat);
  addBox(group, lib, bw + 0.16, 0.32, mainD + 0.16, 0, bh * 0.54, mainZ, skyMat);

  // Symmetrical glass curtain windows on both floors
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) <= 1) continue;
    const ox = i * (bw * 0.13);
    addRecessedWindow(group, lib, ctx, 1.55, 1.75, ox, 2.25, frontZ + 0.05, 0, frameMat, glassMat, true);
    addRecessedWindow(group, lib, ctx, 1.55, 1.65, ox, bh * 0.72, frontZ + 0.05, 0, frameMat, glassMat, false);
  }

  // Grand front entrance portico canopy + 6 tall civic columns
  const portW = bw * 0.56;
  const portZ = frontZ + 1.15;
  addBox(group, lib, portW, 0.55, 2.55, 0, 4.4, portZ, navyMat, cast);
  addBox(group, lib, portW + 0.2, 0.16, 2.7, 0, 4.74, portZ, goldMat);
  for (let c = 0; c < 6; c++) {
    const cx = -portW * 0.44 + (c / 5) * (portW * 0.88);
    addCyl(group, lib, 0.23, 4.2, cx, 2.34, portZ + 0.95, whiteMat, cast, true);
    addBox(group, lib, 0.54, 0.24, 0.54, cx, 0.38, portZ + 0.95, navyMat);
  }

  // Wide sliding glass entrance doors glowing inside
  const doorGlow = new THREE.Mesh(lib.unitPlane, lib.warmInteriorGlassMat());
  doorGlow.scale.set(portW * 0.62, 3.05, 1);
  doorGlow.position.set(0, 1.82, frontZ + 0.08);
  group.add(doorGlow);
  addBox(group, lib, portW * 0.66, 0.18, 0.18, 0, 3.38, frontZ + 0.10, frameMat);
  addBox(group, lib, 0.08, 3.05, 0.12, 0, 1.82, frontZ + 0.12, frameMat);

  // Formal signboard on portico fascia
  const signTex = lib.getSignTexture(
    'mpp_indramayu',
    'MALL PELAYANAN PUBLIK',
    'LAYANAN 1 PINTU • KTP • SIM • PERIZINAN',
    '#0f172a',
    '#facc15',
    '#f8fafc',
    'MPP'
  );
  const signMesh = new THREE.Mesh(
    lib.unitPlane,
    lib.getMat('mppSignMat', () => new THREE.MeshBasicMaterial({ map: signTex }))
  );
  signMesh.scale.set(portW * 0.96, 1.55, 1);
  signMesh.position.set(0, 5.65, portZ + 1.28);
  group.add(signMesh);
  addBox(group, lib, portW * 0.98, 1.66, 0.16, 0, 5.65, portZ + 1.18, navyMat);

  // Planters + animated Merah Putih flagpole
  addPottedPlant(group, lib, -portW * 0.52, 0.24, frontZ + 1.35, 0.9);
  addPottedPlant(group, lib, portW * 0.52, 0.24, frontZ + 1.35, 0.9);
  if (b.hasFlag) {
    addMerahPutihFlag(group, lib, ctx, bw * 0.43, bd * 0.42, 8.0);
  }
}

// =========================================================================
// 11. BANK BRI (DARK BLUE & WHITE, ORANGE TRIM, OFFICIAL-STYLE LOGO + ATM)
// =========================================================================

function buildBankBriGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  const briBlue = lib.solidMat('#003d79', 0.48, 0.18);
  const briWhite = lib.stuccoMat('#f8fafc', 0.78);
  const briOrange = lib.solidMat('#f37021', 0.46, 0.14);
  const silverMat = lib.metalMat('#e2e8f0', 0.30, 0.72);
  const glassMat = lib.reflectiveGlassMat('#0c4a6e');

  // Paved tiled banking plaza
  addBox(group, lib, bw + 0.4, 0.22, bd + 0.4, 0, 0.11, 0, lib.concreteMat('#e5e7eb'), false, cast);

  // Main Bank BRI building shell (offset slightly west to leave clean space for outdoor ATM Galeri booth on east side)
  const mainW = bw * 0.74;
  const mainD = bd * 0.76;
  const mainX = -bw * 0.12;
  const mainZ = -bd * 0.08;
  const frontZ = mainZ + mainD / 2;
  const eastX = mainX + mainW / 2;

  addBox(group, lib, mainW, bh, mainD, mainX, bh / 2 + 0.22, mainZ, briWhite, cast, cast);

  // Iconic dark-blue upper fascia band + bright orange lower accent stripe
  addBox(group, lib, mainW + 0.35, 2.05, mainD + 0.35, mainX, bh - 0.55, mainZ, briBlue, cast);
  addBox(group, lib, mainW + 0.42, 0.34, mainD + 0.42, mainX, bh - 1.65, mainZ, briOrange);
  addBox(group, lib, mainW + 0.36, 0.28, mainD + 0.36, mainX, bh + 0.56, mainZ, silverMat);

  // Crisp canvas-drawn official-style BRI Logo fascia signboard
  const briTex = lib.getTex('sign:bri_logo', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 160;
    const g = c.getContext('2d')!;
    // Dark blue background
    g.fillStyle = '#003d79';
    g.fillRect(0, 0, 512, 160);
    // Orange bottom stripe
    g.fillStyle = '#f37021';
    g.fillRect(0, 140, 512, 20);
    // Stylized white rounded-square geometric emblem (bank mark)
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.roundRect(38, 28, 92, 92, 16);
    g.fill();
    // Inside emblem: intertwined stylized "B" pillars in BRI blue & orange
    g.fillStyle = '#003d79';
    g.fillRect(54, 42, 22, 64);
    g.beginPath();
    g.arc(78, 58, 16, -Math.PI / 2, Math.PI / 2);
    g.fill();
    g.beginPath();
    g.arc(82, 90, 17, -Math.PI / 2, Math.PI / 2);
    g.fill();
    g.fillStyle = '#f37021';
    g.fillRect(88, 52, 24, 14);
    g.fillRect(92, 82, 22, 16);
    g.fillStyle = '#ffffff';
    g.fillRect(66, 52, 12, 12);
    g.fillRect(66, 82, 14, 14);

    // Bold BANK BRI lettering
    g.fillStyle = '#ffffff';
    g.font = '900 58px "Plus Jakarta Sans", sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText('BANK BRI', 154, 62);
    g.fillStyle = '#fde68a';
    g.font = 'bold 21px "Plus Jakarta Sans", sans-serif';
    g.fillText('CABANG INDRAMAYU', 156, 110);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  });
  const briMat = lib.getMat('briSignMat', () => new THREE.MeshBasicMaterial({ map: briTex }));

  // Front fascia logo (facing south road)
  const frontLogo = new THREE.Mesh(lib.unitPlane, briMat);
  frontLogo.scale.set(mainW * 0.90, 2.05, 1);
  frontLogo.position.set(mainX, bh - 0.55, frontZ + 0.20);
  group.add(frontLogo);

  // East fascia logo (facing parking lot / ATM Galeri!)
  const eastLogo = new THREE.Mesh(lib.unitPlane, briMat);
  eastLogo.scale.set(mainD * 0.86, 1.95, 1);
  eastLogo.rotation.y = Math.PI / 2;
  eastLogo.position.set(eastX + 0.20, bh - 0.55, mainZ);
  group.add(eastLogo);

  // Blue glass entrance canopy + automatic sliding doors on east & front facade
  addBox(group, lib, mainW * 0.52, 0.28, 1.45, mainX, 3.65, frontZ + 0.72, briBlue, cast);
  addBox(group, lib, mainW * 0.54, 0.10, 1.50, mainX, 3.82, frontZ + 0.72, briOrange);
  const doorFront = new THREE.Mesh(lib.unitPlane, lib.warmInteriorGlassMat());
  doorFront.scale.set(mainW * 0.44, 3.05, 1);
  doorFront.position.set(mainX, 1.75, frontZ + 0.06);
  group.add(doorFront);

  for (const ox of [-mainW * 0.34, mainW * 0.34]) {
    addRecessedWindow(group, lib, ctx, 1.25, 2.1, mainX + ox, 2.0, frontZ + 0.04, 0, silverMat, glassMat, false);
  }
  addRecessedWindow(group, lib, ctx, 1.65, 2.2, eastX + 0.04, 2.0, mainZ - 0.4, Math.PI / 2, silverMat, glassMat, false);

  // Outdoor ATM Galeri booth right beside east facade (interactable with [F]!)
  const atmX = bw * 0.38;
  const atmZ = bd * 0.14;
  addBox(group, lib, 2.55, 3.35, 3.35, atmX, 1.88, atmZ, briBlue, cast, cast);
  addBox(group, lib, 2.75, 0.42, 3.55, atmX, 3.55, atmZ, briOrange);
  const atmGlass = new THREE.Mesh(
    lib.unitBox,
    lib.getMat('atmGlass', () =>
      new THREE.MeshBasicMaterial({ color: '#dbeafe', transparent: true, opacity: 0.76 })
    )
  );
  atmGlass.scale.set(0.12, 2.35, 2.55);
  atmGlass.position.set(atmX + 1.24, 1.48, atmZ);
  group.add(atmGlass);
  // 2 glowing ATM machine screens inside the glass booth
  for (const oz of [-0.62, 0.62]) {
    addBox(group, lib, 0.55, 1.45, 0.58, atmX + 0.35, 1.0, atmZ + oz, silverMat);
    addBox(group, lib, 0.08, 0.42, 0.36, atmX + 0.64, 1.22, atmZ + oz, lib.emissiveMat('#38bdf8', 1.8));
  }
  const atmSignTex = lib.getSignTexture(
    'atm_bri',
    'ATM GALERI BRI',
    '24 JAM • SETOR & TARIK',
    '#003d79',
    '#f37021',
    '#ffffff'
  );
  const atmSign = new THREE.Mesh(
    lib.unitPlane,
    lib.getMat('atmSignMat', () => new THREE.MeshBasicMaterial({ map: atmSignTex }))
  );
  atmSign.scale.set(3.2, 0.85, 1);
  atmSign.rotation.y = Math.PI / 2;
  atmSign.position.set(atmX + 1.32, 3.05, atmZ);
  group.add(atmSign);
}

// =========================================================================
// 12. PASAR IKAN KARANGSONG (OPEN-AIR COASTAL FISH MARKET & CRATES)
// =========================================================================

function buildFishMarketGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Wet glossy coastal tiled floor
  const wetTileMat = lib.getMat('fishMarketWetTile', () =>
    new THREE.MeshStandardMaterial({
      map: lib.tileFloorTex,
      color: '#cbd5e1',
      roughness: 0.22,
      metalness: 0.14,
      envMapIntensity: 1.05,
    })
  );
  addBox(group, lib, bw, 0.22, bd, 0, 0.11, 0, wetTileMat, false, cast);

  // Steel truss columns around open-air market perimeter
  const steelMat = lib.metalMat('#475569', 0.42, 0.72);
  const roofMat = lib.spandekMat('#0284c7');
  const colsX = [-bw * 0.45, -bw * 0.15, bw * 0.15, bw * 0.45];
  const colsZ = [-bd * 0.42, bd * 0.42];
  for (const cx of colsX) {
    for (const cz of colsZ) {
      addCyl(group, lib, 0.19, bh, cx, bh / 2 + 0.22, cz, steelMat, cast);
      addBox(group, lib, 0.56, 0.48, 0.56, cx, 0.44, cz, lib.concreteMat('#94a3b8'));
    }
  }

  // Wide blue pitched corrugated metal roof (dual slopes for tropical rain runoff)
  const slopeL = addBox(group, lib, bw + 0.9, 0.26, bd * 0.60, 0, bh + 0.65, -bd * 0.26, roofMat, cast);
  slopeL.rotation.x = -0.22;
  const slopeR = addBox(group, lib, bw + 0.9, 0.26, bd * 0.60, 0, bh + 0.65, bd * 0.26, roofMat, cast);
  slopeR.rotation.x = 0.22;
  addBox(group, lib, bw + 1.0, 0.34, 0.6, 0, bh + 1.65, 0, lib.solidMat('#0369a1', 0.55, 0.2));

  // Hanging warm market lamps along the central aisle
  const lampMat = lib.emissiveMat('#fef3c7', 1.8);
  for (const lx of [-bw * 0.3, 0, bw * 0.3]) {
    addCyl(group, lib, 0.04, 1.1, lx, bh - 0.15, 0, steelMat);
    addBox(group, lib, 0.55, 0.18, 0.35, lx, bh - 0.72, 0, lampMat);
  }

  // Wooden & concrete fish display stalls + iconic blue fish crates ("keranjang ikan")
  const stallMat = lib.concreteMat('#d6d3d1');
  const woodMat = lib.woodSlatMat();
  const crateBlue = lib.solidMat('#0284c7', 0.52, 0.08);
  const crateOrange = lib.solidMat('#f97316', 0.55, 0.06);
  const fishSilver = lib.metalMat('#cbd5e1', 0.26, 0.68);
  const iceMat = lib.solidMat('#e0f2fe', 0.32, 0.08);

  const stallRows = [-bd * 0.22, bd * 0.22];
  for (let r = 0; r < stallRows.length; r++) {
    const sz = stallRows[r];
    for (let s = 0; s < 3; s++) {
      const sx = -bw * 0.30 + s * (bw * 0.30);
      addBox(group, lib, 3.3, 0.88, 1.35, sx, 0.66, sz, s % 2 === 0 ? stallMat : woodMat, false, cast);
      // Ice bed on top of stall
      addBox(group, lib, 3.05, 0.12, 1.15, sx, 1.14, sz, iceMat);
      // Fresh fish trays
      addBox(group, lib, 0.85, 0.18, 0.58, sx - 0.85, 1.24, sz, crateBlue);
      addBox(group, lib, 0.68, 0.10, 0.42, sx - 0.85, 1.34, sz, fishSilver);
      addBox(group, lib, 0.85, 0.18, 0.58, sx + 0.12, 1.24, sz, crateBlue);
      addBox(group, lib, 0.68, 0.10, 0.42, sx + 0.12, 1.34, sz, fishSilver);
      addBox(group, lib, 0.72, 0.22, 0.52, sx + 1.0, 1.26, sz, crateOrange);
      // Floor stack of blue plastic fish baskets beside stall
      addBox(group, lib, 0.78, 0.42, 0.56, sx - 1.9, 0.43, sz + (r === 0 ? 0.5 : -0.5), crateBlue);
      addBox(group, lib, 0.74, 0.40, 0.54, sx - 1.9, 0.82, sz + (r === 0 ? 0.5 : -0.5), crateBlue);
    }
  }

  // Prominent coastal market fascia signboard facing beach / pier (north side) & parking (south side)
  const fmTex = lib.getSignTexture(
    'pasar_ikan_karangsong',
    'PASAR IKAN KARANGSONG',
    'PELELANGAN & JUAL HASIL PANCING',
    '#0c4a6e',
    '#38bdf8',
    '#f8fafc',
    'TPI'
  );
  const fmMat = lib.getMat('fishMarketSignMat', () => new THREE.MeshBasicMaterial({ map: fmTex }));
  const signN = new THREE.Mesh(lib.unitPlane, fmMat);
  signN.scale.set(bw * 0.68, 1.55, 1);
  signN.rotation.y = Math.PI;
  signN.position.set(0, bh + 0.95, -bd * 0.52 - 0.12);
  const signS = new THREE.Mesh(lib.unitPlane, fmMat);
  signS.scale.set(bw * 0.68, 1.55, 1);
  signS.position.set(0, bh + 0.95, bd * 0.52 + 0.12);
  group.add(signN, signS);
}

// =========================================================================
// NEW INDRAMAYU VENUES: HOSPITAL, GYM, KARAOKE & HIDDEN BACK-ALLEY VENUE
// =========================================================================

function buildHospitalGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;

  const whiteWall = lib.getMat('hospWhiteWall', () =>
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.78, metalness: 0.04 })
  );
  const accentMat = lib.getMat(`hospAccent_${b.roofColor}`, () =>
    new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.55, metalness: 0.14 })
  );
  const glassMat = lib.getMat('hospGlass', () =>
    new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.18, metalness: 0.45 })
  );
  const crossRed = lib.getMat('hospCrossRed', () =>
    new THREE.MeshBasicMaterial({ color: '#dc2626' })
  );
  const ambBayMat = lib.getMat('hospAmbBay', () =>
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.85 })
  );

  // Main multi-story clinical block
  const body = new THREE.Mesh(lib.unitBox, whiteWall);
  body.scale.set(bw * 0.94, bh, bd * 0.9);
  body.position.set(0, bh / 2, 0);
  body.castShadow = !ctx.isSoftwareGl;
  body.receiveShadow = !ctx.isSoftwareGl;
  group.add(body);

  // Colored roof crown band
  const crown = new THREE.Mesh(lib.unitBox, accentMat);
  crown.scale.set(bw * 0.98, 0.75, bd * 0.94);
  crown.position.set(0, bh + 0.3, 0);
  group.add(crown);

  // Clean horizontal glass window bands (front & back)
  for (let row = 0; row < 2; row++) {
    const wy = 2.6 + row * 2.55;
    if (wy > bh - 0.8) break;
    const winF = new THREE.Mesh(lib.unitPlane, glassMat);
    winF.scale.set(bw * 0.82, 1.15, 1);
    winF.position.set(0, wy, bd * 0.451);
    const winB = new THREE.Mesh(lib.unitPlane, glassMat);
    winB.rotation.y = Math.PI;
    winB.scale.set(bw * 0.82, 1.15, 1);
    winB.position.set(0, wy, -bd * 0.451);
    group.add(winF, winB);
  }

  // Ambulance canopy & red cross emblem on front/east side
  const canopy = new THREE.Mesh(lib.unitBox, accentMat);
  canopy.scale.set(bw * 0.44, 0.32, 2.2);
  canopy.position.set(0, 2.65, bd * 0.5);
  const bayPad = new THREE.Mesh(lib.unitBox, ambBayMat);
  bayPad.scale.set(bw * 0.5, 0.08, 2.4);
  bayPad.position.set(0, 0.04, bd * 0.5);
  group.add(canopy, bayPad);

  // Iconic Medical Cross on facade
  const crossV = new THREE.Mesh(lib.unitBox, crossRed);
  crossV.scale.set(0.42, 1.45, 0.14);
  crossV.position.set(0, bh - 0.9, bd * 0.46);
  const crossH = new THREE.Mesh(lib.unitBox, crossRed);
  crossH.scale.set(1.45, 0.42, 0.14);
  crossH.position.set(0, bh - 0.9, bd * 0.46);
  group.add(crossV, crossH);

  // Signboard
  const signTex = lib.getSignTexture(
    `hosp_${b.id}`,
    b.shortLabel || b.name.toUpperCase(),
    'LAYANAN KESEHATAN & IGD 24 JAM',
    '#f8fafc',
    b.roofColor,
    '#0f172a',
    '+'
  );
  const signMat = lib.getMat(`hospSign_${b.id}`, () => new THREE.MeshBasicMaterial({ map: signTex }));
  const signF = new THREE.Mesh(lib.unitPlane, signMat);
  signF.scale.set(Math.min(bw * 0.78, 8.2), 1.35, 1);
  signF.position.set(0, bh + 1.4, bd * 0.47);
  group.add(signF);
}

function buildGymGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;

  const baseMat = lib.getMat(`gymBase_${b.wallColor}`, () =>
    new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.62, metalness: 0.16 })
  );
  const accentMat = lib.getMat(`gymAccent_${b.roofColor}`, () =>
    new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.42, metalness: 0.28 })
  );
  const glassMat = lib.getMat('gymGlass', () =>
    new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.16, metalness: 0.6, opacity: 0.75, transparent: true })
  );

  const body = new THREE.Mesh(lib.unitBox, baseMat);
  body.scale.set(bw * 0.94, bh, bd * 0.92);
  body.position.set(0, bh / 2, 0);
  body.castShadow = !ctx.isSoftwareGl;
  group.add(body);

  // Sporty angled stripe band + dark fascia
  const fascia = new THREE.Mesh(lib.unitBox, accentMat);
  fascia.scale.set(bw * 0.98, 1.15, bd * 0.96);
  fascia.position.set(0, bh - 0.35, 0);
  group.add(fascia);

  // Floor-to-ceiling athletic glass frontage
  const glassF = new THREE.Mesh(lib.unitPlane, glassMat);
  glassF.scale.set(bw * 0.84, Math.max(2.2, bh * 0.62), 1);
  glassF.position.set(0, bh * 0.36, bd * 0.465);
  group.add(glassF);

  const signTex = lib.getSignTexture(
    `gym_${b.id}`,
    b.shortLabel || b.name.toUpperCase(),
    'FITNESS · CARDIO · WORKOUT',
    '#0f172a',
    b.roofColor,
    '#f8fafc',
    'GYM'
  );
  const signMat = lib.getMat(`gymSign_${b.id}`, () => new THREE.MeshBasicMaterial({ map: signTex }));
  const signF = new THREE.Mesh(lib.unitPlane, signMat);
  signF.scale.set(Math.min(bw * 0.86, 8.2), 1.4, 1);
  signF.position.set(0, bh + 0.95, bd * 0.48);
  group.add(signF);
}

function buildKaraokeGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;

  const darkMat = lib.getMat(`karDark_${b.wallColor}`, () =>
    new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.45, metalness: 0.32 })
  );
  const neonMat = lib.getMat(`karNeon_${b.roofColor}`, () =>
    new THREE.MeshBasicMaterial({ color: b.roofColor })
  );
  const goldNeon = lib.getMat('karGoldNeon', () =>
    new THREE.MeshBasicMaterial({ color: '#facc15' })
  );

  const body = new THREE.Mesh(lib.unitBox, darkMat);
  body.scale.set(bw * 0.94, bh, bd * 0.92);
  body.position.set(0, bh / 2, 0);
  body.castShadow = !ctx.isSoftwareGl;
  group.add(body);

  // Vibrant glowing neon perimeter trim
  const trimTop = new THREE.Mesh(lib.unitBox, neonMat);
  trimTop.scale.set(bw * 0.98, 0.24, bd * 0.96);
  trimTop.position.set(0, bh - 0.12, 0);
  const trimMid = new THREE.Mesh(lib.unitBox, goldNeon);
  trimMid.scale.set(bw * 0.96, 0.16, 0.14);
  trimMid.position.set(0, bh * 0.48, bd * 0.465);
  const trimSide = new THREE.Mesh(lib.unitBox, neonMat);
  trimSide.scale.set(0.2, bh * 0.85, 0.2);
  trimSide.position.set(-bw * 0.46, bh * 0.425, bd * 0.465);
  const trimSideR = trimSide.clone();
  trimSideR.position.x = bw * 0.46;
  group.add(trimTop, trimMid, trimSide, trimSideR);

  // Illuminated marquee sign
  const signTex = lib.getSignTexture(
    `kar_${b.id}`,
    b.shortLabel || b.name.toUpperCase(),
    'KARAOKE · LOUNGE · VIP ROOM',
    '#1e1b4b',
    b.roofColor,
    '#fef08a',
    'VIP'
  );
  const signMat = lib.getMat(`karSign_${b.id}`, () => new THREE.MeshBasicMaterial({ map: signTex }));
  const signF = new THREE.Mesh(lib.unitPlane, signMat);
  signF.scale.set(Math.min(bw * 0.88, 8.6), 1.55, 1);
  signF.position.set(0, bh + 1.0, bd * 0.48);
  group.add(signF);
}

function buildHiddenSpaGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  // Deliberately low-key dark concrete building tucked in the back alley — NO big billboard!
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;

  const alleyWall = lib.getMat('hiddenAlleyWall', () =>
    new THREE.MeshStandardMaterial({ color: '#44403c', roughness: 0.92, metalness: 0.04 })
  );
  const roofMat = lib.getMat('hiddenAlleyRoof', () =>
    new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.9 })
  );
  const doorMat = lib.getMat('hiddenAlleyDoor', () =>
    new THREE.MeshStandardMaterial({ color: '#450a0a', roughness: 0.72 })
  );
  const dimLantern = lib.getMat('hiddenAlleyLantern', () =>
    new THREE.MeshBasicMaterial({ color: '#fb7185' })
  );

  const body = new THREE.Mesh(lib.unitBox, alleyWall);
  body.scale.set(bw, bh, bd);
  body.position.set(0, bh / 2, 0);
  body.castShadow = !ctx.isSoftwareGl;
  group.add(body);

  const roof = new THREE.Mesh(lib.unitBox, roofMat);
  roof.scale.set(bw + 0.3, 0.32, bd + 0.3);
  roof.position.set(0, bh + 0.14, 0);
  group.add(roof);

  // Small discreet wooden doorway facing +X alley + one tiny dim rose lantern
  const door = new THREE.Mesh(lib.unitBox, doorMat);
  door.scale.set(0.16, 2.2, 1.35);
  door.position.set(bw / 2 + 0.04, 1.1, 0);
  const lantern = new THREE.Mesh(lib.sphereLow, dimLantern);
  lantern.scale.set(0.26, 0.32, 0.26);
  lantern.position.set(bw / 2 + 0.32, 2.55, 0.9);
  group.add(door, lantern);
}

// =========================================================================
// DISPATCHER ENTRY POINT
// =========================================================================

export function buildRealisticBuilding(
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): THREE.Group {
  const group = new THREE.Group();

  switch (b.kind) {
    case 'mall':
      buildMallGenerator(group, b, lib, ctx);
      break;
    case 'swalayan':
      buildSwalayanGenerator(group, b, lib, ctx);
      break;
    case 'pendopo':
      buildPendopoGenerator(group, b, lib, ctx);
      break;
    case 'agency':
    case 'school':
      buildGovernmentGenerator(group, b, lib, ctx);
      break;
    case 'minimarket':
      buildMinimarketGenerator(group, b, lib, ctx);
      break;
    case 'cafe':
      buildCafeGenerator(group, b, lib, ctx);
      break;
    case 'showroom':
      buildShowroomGenerator(group, b, lib, ctx);
      break;
    case 'mosque':
      buildMosqueGenerator(group, b, lib, ctx);
      break;
    case 'shop':
      buildRukoGenerator(group, b, lib, ctx);
      break;
    case 'house':
      if (b.housingId && b.housingId.startsWith('kost_')) {
        buildKostGenerator(group, b, lib, ctx);
      } else {
        buildHouseGenerator(group, b, lib, ctx);
      }
      break;
    case 'station':
      buildStationGenerator(group, b, lib, ctx);
      break;
    case 'sport_center':
      buildSportCenterGenerator(group, b, lib, ctx);
      break;
    case 'mpp':
      buildMppGenerator(group, b, lib, ctx);
      break;
    case 'bank':
      buildBankBriGenerator(group, b, lib, ctx);
      break;
    case 'fish_market':
      buildFishMarketGenerator(group, b, lib, ctx);
      break;
    case 'hospital':
      buildHospitalGenerator(group, b, lib, ctx);
      break;
    case 'gym':
      buildGymGenerator(group, b, lib, ctx);
      break;
    case 'karaoke':
      buildKaraokeGenerator(group, b, lib, ctx);
      break;
    case 'hidden_spa':
      buildHiddenSpaGenerator(group, b, lib, ctx);
      break;
    case 'landmark':
    default:
      buildLandmarkGenerator(group, b, lib, ctx);
      break;
  }

  // Reusable human-scale modular facade trim pass (parapet coping, corner downpipes, AC units on brackets)
  if (
    b.kind === 'shop' ||
    b.kind === 'cafe' ||
    b.kind === 'minimarket' ||
    b.kind === 'agency' ||
    b.kind === 'house'
  ) {
    const bw = b.w * ctx.scale;
    const bd = b.h * ctx.scale;
    const bh = b.height * ctx.scale;
    const trimMat = lib.getMat('facadeTrimSlate', () =>
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.72, metalness: 0.28 })
    );
    const acBodyMat = lib.getMat('acUnitWhite', () =>
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65, metalness: 0.12 })
    );
    const acGrillMat = lib.getMat('acGrillDark', () =>
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85, metalness: 0.2 })
    );

    // Subtle corner rainwater downpipes matching real Indonesian buildings
    const pipe = new THREE.Mesh(lib.cyl8, trimMat);
    pipe.scale.set(0.11, bh * 0.94, 0.11);
    pipe.position.set(bw * 0.48, bh * 0.47, bd * 0.48);
    group.add(pipe);

    // Outdoor split-AC condenser unit mounted above human door clearance (~2.7m high) on side facade
    if (b.kind === 'shop' || b.kind === 'cafe' || b.kind === 'minimarket' || b.kind === 'agency') {
      const acX = -bw * 0.5 - 0.19;
      const acY = Math.min(bh - 0.9, 2.85);
      const ac = new THREE.Mesh(lib.unitBox, acBodyMat);
      ac.scale.set(0.32, 0.52, 0.74);
      ac.position.set(acX, acY, bd * 0.12);
      const fan = new THREE.Mesh(lib.cyl8, acGrillMat);
      fan.rotation.z = Math.PI / 2;
      fan.scale.set(0.36, 0.04, 0.36);
      fan.position.set(acX - 0.17, acY, bd * 0.12 - 0.12);
      const bracket = new THREE.Mesh(lib.unitBox, trimMat);
      bracket.scale.set(0.34, 0.05, 0.72);
      bracket.position.set(acX, acY - 0.28, bd * 0.12);
      group.add(ac, fan, bracket);
    }

    // Crisp modular roof coping rim trimming parapet edge
    if (b.kind === 'shop' || b.kind === 'minimarket' || b.kind === 'cafe') {
      const cap = new THREE.Mesh(lib.unitBox, trimMat);
      cap.scale.set(bw + 0.14, 0.14, bd + 0.14);
      cap.position.set(0, bh + 0.06, 0);
      group.add(cap);
    }
  }

  // Optional overhead map label (kept crisp & slightly higher to clear multi-tiered roofs)
  if (b.shortLabel) {
    const col = b.agencyId
      ? AGENCY_MAP[b.agencyId].color
      : b.shopId
        ? '#38bdf8'
        : b.kind === 'station'
          ? '#ea580c'
          : b.kind === 'sport_center'
            ? '#0284c7'
            : '#f59e0b';
    const bh = b.height * ctx.scale;
    const spr = ctx.createLabelSprite(b.shortLabel, col);
    spr.position.y =
      bh +
      (b.kind === 'mosque'
        ? 11.4
        : b.kind === 'pendopo'
          ? 8.2
          : b.kind === 'agency' || b.kind === 'school'
            ? 6.6
            : b.kind === 'mall'
              ? 6.4
              : 4.8);
    spr.scale.set(9.4, 2.05, 1);
    group.add(spr);
  }

  return group;
}
