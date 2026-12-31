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

function createMallAcpFacadeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  // Clean off-white ACP composite panel base
  ctx.fillStyle = '#eceee9';
  ctx.fillRect(0, 0, c.width, c.height);

  const cols = 10;
  const rows = 4;
  const cw = c.width / cols;
  const ch = c.height / rows;

  // Subtle tonal variance between composite panels
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const shade = ((r * 7 + col * 3) % 3) * 3;
      ctx.fillStyle = `rgb(${233 + shade}, ${235 + shade}, ${231 + shade})`;
      ctx.fillRect(col * cw, r * ch, cw, ch);
    }
  }

  // Geometric right-triangle accents matching real Mall Indramayu (red, yellow, green, teal)
  const RED = '#c82834';
  const YEL = '#eab314';
  const GRN = '#2c9338';
  const TEL = '#14848c';

  const drawTri = (
    col: number,
    row: number,
    corner: 'tl' | 'tr' | 'bl' | 'br',
    color: string
  ) => {
    const x = col * cw;
    const y = row * ch;
    const pad = 4;
    ctx.fillStyle = color;
    ctx.beginPath();
    if (corner === 'tl') {
      ctx.moveTo(x + pad, y + pad);
      ctx.lineTo(x + cw * 0.72, y + pad);
      ctx.lineTo(x + pad, y + ch * 0.88);
    } else if (corner === 'tr') {
      ctx.moveTo(x + cw - pad, y + pad);
      ctx.lineTo(x + cw * 0.28, y + pad);
      ctx.lineTo(x + cw - pad, y + ch * 0.88);
    } else if (corner === 'bl') {
      ctx.moveTo(x + pad, y + ch - pad);
      ctx.lineTo(x + cw * 0.72, y + ch - pad);
      ctx.lineTo(x + pad, y + ch * 0.12);
    } else {
      ctx.moveTo(x + cw - pad, y + ch - pad);
      ctx.lineTo(x + cw * 0.28, y + ch - pad);
      ctx.lineTo(x + cw - pad, y + ch * 0.12);
    }
    ctx.closePath();
    ctx.fill();
  };

  // Row 0 (top)
  drawTri(2, 0, 'br', YEL);
  drawTri(4, 0, 'tl', GRN);
  drawTri(5, 0, 'br', RED);
  drawTri(8, 0, 'br', YEL);
  // Row 1
  drawTri(1, 1, 'tl', RED);
  drawTri(3, 1, 'tl', RED);
  drawTri(6, 1, 'tl', TEL);
  drawTri(8, 1, 'tl', GRN);
  // Row 2
  drawTri(0, 2, 'tl', YEL);
  drawTri(2, 2, 'br', TEL);
  drawTri(4, 2, 'tl', YEL);
  drawTri(5, 2, 'tl', RED);
  drawTri(7, 2, 'tl', RED);
  drawTri(9, 2, 'br', YEL);
  // Row 3 (bottom above yellow fascia)
  drawTri(1, 3, 'br', GRN);
  drawTri(3, 3, 'br', TEL);
  drawTri(6, 3, 'br', YEL);
  drawTri(8, 3, 'tl', RED);

  // Crisp ACP horizontal & vertical panel seams on top of triangles
  ctx.strokeStyle = 'rgba(100,116,139,0.42)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i <= cols; i++) {
    ctx.beginPath();
    ctx.moveTo(i * cw, 0);
    ctx.lineTo(i * cw, c.height);
    ctx.stroke();
  }
  for (let i = 0; i <= rows; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * ch);
    ctx.lineTo(c.width, i * ch);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createRibbedFasciaTexture(baseHex: string, ribDarkHex: string, ribLightHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, c.width, c.height);

  // Fine vertical corrugated steel ribs
  for (let x = 0; x < c.width; x += 8) {
    ctx.fillStyle = ribLightHex;
    ctx.fillRect(x, 0, 2, c.height);
    ctx.fillStyle = ribDarkHex;
    ctx.fillRect(x + 4, 0, 2, c.height);
  }
  // Subtle horizontal seam line
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 0, c.width, 8);
  ctx.fillRect(0, c.height - 10, c.width, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createMallAngledWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  // Dark tinted glass interior reflection
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, '#1e293b');
  g.addColorStop(0.45, '#475569');
  g.addColorStop(1, '#334155');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);

  // Faint colorful retail display shapes behind the upper glass
  const swatches = ['#f1f5f9', '#cbd5e1', '#f472b6', '#fef08a', '#94a3b8', '#e2e8f0'];
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = swatches[i % swatches.length];
    ctx.globalAlpha = 0.28 + (i % 3) * 0.1;
    ctx.fillRect(16 + i * 42, 46 + (i % 4) * 14, 24, 96 - (i % 3) * 16);
  }
  ctx.globalAlpha = 1;

  // Bright diagonal glass reflection streaks
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let x = 60; x < c.width; x += 220) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x - 16, c.height);
    ctx.lineTo(x - 54, c.height);
    ctx.closePath();
    ctx.fill();
  }

  // White structural aluminum window mullions
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, c.width, 9);
  ctx.fillRect(0, c.height - 9, c.width, 9);
  for (let x = 0; x <= c.width; x += 64) {
    ctx.fillRect(x - 3, 0, 6, c.height);
  }
  // Diagonal architectural braces matching photo
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 7;
  for (const bx of [190, 810]) {
    ctx.beginPath();
    ctx.moveTo(bx - 36, c.height);
    ctx.lineTo(bx + 26, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createMallRooftopLogoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  // Thin vertical steel stanchion bars behind logo
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  for (const sx of [108, 160, 260, 390, 520, 650, 770, 875, 922]) {
    ctx.beginPath();
    ctx.moveTo(sx, 78);
    ctx.lineTo(sx, 192);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(100, 146);
  ctx.lineTo(928, 146);
  ctx.stroke();

  // Left: Stylized yellow Indramayu mango icon with teal-green leaf
  ctx.save();
  ctx.translate(106, 108);
  ctx.rotate(-0.34);
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.ellipse(-18, -56, 20, 10, -0.5, 0, Math.PI * 2);
  ctx.fill();
  const mg = ctx.createLinearGradient(-28, -32, 28, 38);
  mg.addColorStop(0, '#facc15');
  mg.addColorStop(1, '#d97706');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.ellipse(0, 2, 26, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#92400e';
  ctx.stroke();
  ctx.restore();

  // Center: Raised metallic serif "Mall Indramayu" logo
  ctx.font = 'bold 88px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Extrusion shadow
  ctx.fillStyle = '#0f172a';
  ctx.fillText('Mall Indramayu', 516, 118);
  // Metallic face
  const lg = ctx.createLinearGradient(0, 72, 0, 152);
  lg.addColorStop(0, '#94a3b8');
  lg.addColorStop(0.45, '#e2e8f0');
  lg.addColorStop(1, '#475569');
  ctx.fillStyle = lg;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.strokeText('Mall Indramayu', 512, 114);
  ctx.fillText('Mall Indramayu', 512, 114);

  // Right: Stylized golden paddy/wheat emblem with teal curved base
  ctx.save();
  ctx.translate(902, 104);
  // Teal curved base leaf
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(-26, 42);
  ctx.quadraticCurveTo(6, 56, 36, 18);
  ctx.quadraticCurveTo(18, 22, -6, 32);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, 46);
  ctx.quadraticCurveTo(34, 34, 44, -8);
  ctx.quadraticCurveTo(26, 8, 8, 28);
  ctx.closePath();
  ctx.fill();
  // Golden paddy grains
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2.5;
  const grains: Array<[number, number, number]> = [
    [-16, -42, -0.5], [-4, -30, -0.25], [6, -16, -0.1],
    [10, 0, 0.1], [8, 16, 0.2], [-10, -14, -0.4], [-4, 4, -0.2],
  ];
  for (const [gx, gy, gr] of grains) {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(gr);
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createMallArcadeWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Shaded cream/taupe indoor arcade wall
  ctx.fillStyle = '#c4bab0';
  ctx.fillRect(0, 0, c.width, c.height);

  // Far left colorful poster panel
  ctx.fillStyle = '#0e7490';
  ctx.fillRect(16, 44, 140, 178);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(28, 70, 116, 56);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(28, 140, 116, 62);

  // Center-left promotional banners
  ctx.fillStyle = '#262626';
  ctx.fillRect(210, 56, 86, 148);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(216, 64, 74, 42);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(310, 56, 86, 148);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(316, 64, 74, 110);

  // Center dark-framed double glass lobby entrance
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(428, 40, 198, 212);
  const g = ctx.createLinearGradient(0, 46, 0, 246);
  g.addColorStop(0, '#1e293b');
  g.addColorStop(0.5, '#334155');
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
  ctx.fillRect(438, 48, 178, 198);
  ctx.fillStyle = 'rgba(254,243,199,0.28)';
  ctx.fillRect(450, 74, 62, 130);
  ctx.fillRect(542, 74, 62, 130);

  // Right wing storefront ("Platinum" tenant hint)
  ctx.fillStyle = '#1e1b18';
  ctx.fillRect(674, 64, 316, 188);
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(660, 10, 344, 54);
  ctx.fillStyle = '#1f2937';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Platinum', 854, 46);
  ctx.fillStyle = 'rgba(254,240,138,0.22)';
  ctx.fillRect(692, 92, 120, 140);
  ctx.fillRect(838, 92, 120, 140);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildMallGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale; // ~16.48m
  const bd = b.h * ctx.scale; // ~12.16m
  const cast = !ctx.isSoftwareGl;

  // Paved plaza apron strictly within plot
  const apronMat = lib.getMat('mallApronV2', () =>
    new THREE.MeshStandardMaterial({
      map: lib.tileFloorTex,
      color: '#ddd7cc',
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  addBox(group, lib, bw + 0.35, 0.14, bd + 0.35, 0, 0.07, 0, apronMat, false, cast);

  // Main building volume set back inside plot for front terrace + stone curb median
  const mainD = bd * 0.72;
  const mainZ = -bd * 0.14;
  const frontZ = mainZ + mainD / 2;

  const acpFrontMat = lib.getMat('mallAcpFrontV2', () =>
    new THREE.MeshStandardMaterial({
      map: createMallAcpFacadeTexture(),
      roughness: 0.42,
      metalness: 0.16,
    })
  );
  const acpPlainMat = lib.getMat('mallAcpPlainV2', () =>
    new THREE.MeshStandardMaterial({
      color: '#ebede8',
      roughness: 0.46,
      metalness: 0.14,
    })
  );
  const redFasciaMat = lib.getMat('mallRedFasciaV2', () =>
    new THREE.MeshStandardMaterial({
      map: createRibbedFasciaTexture('#c82026', '#991b1b', '#e03e44'),
      roughness: 0.4,
      metalness: 0.25,
    })
  );
  const yellowFasciaMat = lib.getMat('mallYellowFasciaV2', () =>
    new THREE.MeshStandardMaterial({
      map: createRibbedFasciaTexture('#e8ab16', '#b8820b', '#facc15'),
      roughness: 0.38,
      metalness: 0.26,
    })
  );
  const yellowSolidMat = lib.getMat('mallYellowSolidV2', () =>
    new THREE.MeshStandardMaterial({
      color: '#e5a918',
      roughness: 0.4,
      metalness: 0.22,
    })
  );
  const redSolidMat = lib.getMat('mallRedSolidV2', () =>
    new THREE.MeshStandardMaterial({
      color: '#b91c1c',
      roughness: 0.42,
      metalness: 0.22,
    })
  );
  const angledWinMat = lib.getMat('mallAngledWinV2', () =>
    new THREE.MeshStandardMaterial({
      map: createMallAngledWindowTexture(),
      roughness: 0.18,
      metalness: 0.45,
      envMapIntensity: 0.9,
    })
  );
  const arcadeMat = lib.getMat('mallArcadeV2', () =>
    new THREE.MeshStandardMaterial({
      map: createMallArcadeWallTexture(),
      roughness: 0.65,
      metalness: 0.06,
    })
  );
  const logoMat = lib.getMat('mallRooftopLogoV2', () => {
    const logoTex = createMallRooftopLogoTexture();
    return new THREE.MeshStandardMaterial({
      map: logoTex,
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
      roughness: 0.28,
      metalness: 0.45,
      emissive: '#ffffff',
      emissiveMap: logoTex,
      emissiveIntensity: 0.18,
    });
  });
  const darkMetal = lib.metalMat('#1f2937', 0.42, 0.72);
  const chromeMat = lib.metalMat('#cbd5e1', 0.24, 0.85);
  const stoneCurbMat = lib.concreteMat('#8c8880');
  const hedgeMat = lib.stuccoMat('#2f6e33', 0.88);
  const treeLeafMat = lib.stuccoMat('#3d7a3e', 0.82);
  const barkMat = lib.stuccoMat('#6b5340', 0.92);
  const coneMat = lib.stuccoMat('#ea580c', 0.6);

  // 1) Ground Floor recessed arcade body (y: 0.14 .. 3.7m)
  const gfH = 3.55;
  addBox(group, lib, bw, gfH, mainD, 0, gfH / 2 + 0.14, mainZ, lib.stuccoMat('#d8d3c9', 0.8), cast, cast);
  const arcadePlane = new THREE.Mesh(lib.unitPlane, arcadeMat);
  arcadePlane.scale.set(bw - 0.15, gfH - 0.08, 1);
  arcadePlane.position.set(0, gfH / 2 + 0.14, frontZ + 0.04);
  group.add(arcadePlane);

  // Double glass entrance doors slightly proud of arcade wall for depth
  addBox(group, lib, 3.6, 2.75, 0.16, -0.35, 1.52, frontZ + 0.1, darkMetal);
  const doorGlow = new THREE.Mesh(lib.unitPlane, lib.warmInteriorGlassMat());
  doorGlow.scale.set(3.2, 2.48, 1);
  doorGlow.position.set(-0.35, 1.52, frontZ + 0.19);
  group.add(doorGlow);
  addBox(group, lib, 0.07, 2.5, 0.08, -0.35, 1.52, frontZ + 0.21, chromeMat);

  // Shaded outdoor terrace roof projecting forward
  const terraceD = Math.min(2.35, bd - mainD - 0.85);
  const soffitY = 3.35;
  addBox(group, lib, bw + 0.25, 0.22, terraceD, 0, soffitY, frontZ + terraceD / 2, lib.concreteMat('#475569'), cast, cast);
  // Subtle recessed soffit lights under terrace overhang
  const downlightMat = lib.emissiveMat('#fef3c7', 1.3);
  for (let i = -3; i <= 3; i++) {
    addBox(group, lib, 0.48, 0.05, 0.18, i * (bw * 0.125), soffitY - 0.12, frontZ + terraceD * 0.52, downlightMat);
  }

  // Split bold ground-floor ribbed fascia (left/center RED 62% + right YELLOW 38%)
  const fasciaZ = frontZ + terraceD + 0.08;
  const splitX = bw * 0.12; // ~1.98m right of center, matching IMG_2804
  const redW = bw / 2 + 0.15 + splitX;
  const yelW = bw / 2 + 0.15 - splitX;
  const redCenterX = -bw / 2 - 0.15 + redW / 2;
  const yelCenterX = splitX + yelW / 2;

  addBox(group, lib, redW, 0.92, 0.24, redCenterX, soffitY + 0.42, fasciaZ, redFasciaMat, cast);
  addBox(group, lib, yelW, 0.88, 0.24, yelCenterX, soffitY + 0.4, fasciaZ - 0.03, yellowFasciaMat, cast);

  // Iconic bold vertical RED structural pillar right at the red/yellow split seam
  addBox(group, lib, 0.46, soffitY + 0.25, 0.46, splitX - 0.18, (soffitY + 0.25) / 2 + 0.12, fasciaZ - 0.08, redSolidMat, cast, true);

  // Terrace railing posts & low horizontal rail
  const railZ = frontZ + terraceD - 0.22;
  addBox(group, lib, bw * 0.96, 0.06, 0.06, 0, 0.96, railZ, darkMetal);
  addBox(group, lib, bw * 0.96, 0.05, 0.05, 0, 0.52, railZ, darkMetal);
  for (let i = -5; i <= 5; i++) {
    const px = i * (bw * 0.088);
    if (Math.abs(px + 0.35) < 1.35) continue; // keep entrance clear
    addBox(group, lib, 0.06, 0.88, 0.06, px, 0.56, railZ, darkMetal);
  }

  // 2) Mid-level continuous angled glass windows (y: 4.12 .. 5.65m)
  const midCoreH = 1.6;
  addBox(group, lib, bw - 0.1, midCoreH, mainD - 0.2, 0, 4.12 + midCoreH / 2, mainZ, lib.stuccoMat('#334155', 0.8), cast, cast);
  const angledWin = new THREE.Mesh(lib.unitPlane, angledWinMat);
  angledWin.scale.set(bw * 0.96, 1.62, 1);
  angledWin.rotation.x = -0.17; // outward-slanted upper edge matching IMG_2804
  angledWin.position.set(0, 4.92, frontZ + 0.36);
  group.add(angledWin);

  // White/yellow sloped trim wings capping left/right ends of mid-level windows
  addBox(group, lib, bw * 0.98, 0.14, 0.72, 0, 4.18, frontZ + 0.26, yellowSolidMat);

  // Projecting bright YELLOW/MUSTARD fascia trim overhanging the angled windows
  const midFasciaY = 5.82;
  addBox(group, lib, bw + 0.65, 0.44, mainD + 1.15, 0, midFasciaY, mainZ + 0.48, yellowSolidMat, cast, cast);
  addBox(group, lib, bw + 0.72, 0.14, mainD + 1.22, 0, midFasciaY - 0.18, mainZ + 0.48, lib.stuccoMat('#9a6d10', 0.55));
  // Small floodlight brackets along top edge of yellow trim
  for (const fx of [-bw * 0.34, -bw * 0.1, bw * 0.14, bw * 0.38]) {
    addBox(group, lib, 0.18, 0.12, 0.16, fx, midFasciaY + 0.26, frontZ + 0.92, darkMetal);
  }

  // 3) Upper white ACP grid-paneled facade box with colorful triangles (y: 6.0 .. 10.2m)
  const upperH = 4.25;
  const upperCenterY = 6.0 + upperH / 2;
  addBox(group, lib, bw, upperH, mainD, 0, upperCenterY, mainZ, acpPlainMat, cast, cast);

  const acpFront = new THREE.Mesh(lib.unitPlane, acpFrontMat);
  acpFront.scale.set(bw - 0.04, upperH - 0.04, 1);
  acpFront.position.set(0, upperCenterY, frontZ + 0.03);
  group.add(acpFront);

  // Side accent strips (repeat ACP grid subtly on left & right walls)
  [-1, 1].forEach((side) => {
    const sidePlane = new THREE.Mesh(lib.unitPlane, acpFrontMat);
    sidePlane.scale.set(mainD - 0.1, upperH - 0.08, 1);
    sidePlane.rotation.y = side * (Math.PI / 2);
    sidePlane.position.set(side * (bw / 2 + 0.03), upperCenterY, mainZ);
    group.add(sidePlane);
  });

  // Roof cap parapet & hidden rooftop HVAC units
  const roofY = 6.0 + upperH;
  addBox(group, lib, bw + 0.18, 0.22, mainD + 0.18, 0, roofY + 0.11, mainZ, chromeMat);
  addHvacUnit(group, lib, -bw * 0.3, roofY + 0.22, mainZ - mainD * 0.26, 0.78, cast);
  addHvacUnit(group, lib, bw * 0.28, roofY + 0.22, mainZ - mainD * 0.26, 0.78, cast);

  // 4) Raised Rooftop Signage: Mango + metallic "Mall Indramayu" + Paddy emblem on stanchions
  const signW = bw * 0.64;
  const signH = 1.98;
  const signMesh = new THREE.Mesh(lib.unitPlane, logoMat);
  signMesh.scale.set(signW, signH, 1);
  signMesh.position.set(0.35, roofY + signH * 0.44 + 0.1, frontZ - 0.08);
  group.add(signMesh);

  // Thin vertical rooftop stanchion legs connecting roof cap to logo bar
  [-signW * 0.36, -signW * 0.16, 0.35, signW * 0.22, signW * 0.42].forEach((px) => {
    addBox(group, lib, 0.07, 0.95, 0.07, px, roofY + 0.56, frontZ - 0.11, chromeMat);
  });

  // 5) Ground frontage landscaping strictly inside the front setback strip
  const hedgeZ = railZ + 0.32;
  for (let i = -4; i <= 4; i++) {
    const hx = i * (bw * 0.105);
    if (Math.abs(hx + 0.35) < 1.65) continue; // clear front door
    addBox(group, lib, 1.05, 0.46, 0.42, hx, 0.35, hedgeZ, hedgeMat, false, true);
  }
  // Low stone curb median along the very front edge of the mall plot
  const curbZ = bd / 2 - 0.14;
  addBox(group, lib, bw * 0.98, 0.28, 0.34, 0, 0.22, curbZ, stoneCurbMat, cast, true);

  // Small roadside ornamental trees matching IMG_2804
  const treeSpots: Array<[number, number, number]> = [
    [-bw * 0.34, curbZ - 0.2, 0.85],
    [bw * 0.28, curbZ - 0.18, 0.95],
  ];
  for (const [tx, tz, sc] of treeSpots) {
    addCyl(group, lib, 0.08 * sc, 2.2 * sc, tx, 1.2 * sc, tz, barkMat, cast);
    const canopy = new THREE.Mesh(lib.sphereLow, treeLeafMat);
    canopy.scale.set(1.15 * sc, 0.85 * sc, 0.95 * sc);
    canopy.position.set(tx, 2.45 * sc, tz);
    canopy.castShadow = cast;
    group.add(canopy);
  }

  // Subtle orange traffic cones along the parking curb
  for (const cx of [-bw * 0.42, -bw * 0.2, bw * 0.06, bw * 0.4]) {
    addBox(group, lib, 0.24, 0.05, 0.24, cx, 0.39, curbZ - 0.02, darkMetal);
    const cone = new THREE.Mesh(lib.cone4, coneMat);
    cone.scale.set(0.14, 0.34, 0.14);
    cone.position.set(cx, 0.58, curbZ - 0.02);
    group.add(cone);
  }
}

function buildYogyaIndramayu(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Materials matching Yogya Indramayu (Mini Mall) reference photo
  const creamAcpTex = lib.getTex('yogyaCreamAcp', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#efe5cf';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(130, 112, 85, 0.24)';
    g.lineWidth = 3;
    for (let x = 0; x <= 512; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 512);
      g.stroke();
    }
    for (let y = 0; y <= 512; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 1.5);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, ctx.maxAnisotropy);
    return t;
  });

  const terraAcpTex = lib.getTex('yogyaTerraAcp', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#d4562e';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(92, 24, 10, 0.28)';
    g.lineWidth = 3;
    for (let x = 0; x <= 256; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
    for (let y = 0; y <= 256; y += 42) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 2);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const greenRibTex = lib.getTex('yogyaGreenRib', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#18a366';
    g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      g.fillStyle = x % 32 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(6, 78, 59, 0.18)';
      g.fillRect(x, 0, 4, 256);
    }
    g.strokeStyle = 'rgba(6, 78, 59, 0.22)';
    g.lineWidth = 2;
    for (let y = 0; y <= 256; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const windowGridTex = lib.getTex('yogyaWinGrid', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#4d777d');
    grad.addColorStop(0.55, '#689396');
    grad.addColorStop(1, '#314f54');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);
    // Subtle sky sheen
    g.fillStyle = 'rgba(220, 248, 255, 0.16)';
    g.beginPath();
    g.moveTo(40, 0);
    g.lineTo(180, 0);
    g.lineTo(90, 256);
    g.lineTo(0, 256);
    g.closePath();
    g.fill();
    // Crisp silver aluminum mullions
    g.strokeStyle = '#d9e3e4';
    g.lineWidth = 5;
    for (let x = 0; x <= 512; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
    for (let y = 0; y <= 256; y += 85) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, ctx.maxAnisotropy);
    return t;
  });

  const yogyaSignTex = lib.getTex('yogyaMainSignTex', () => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 384;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f2e8d2';
    g.fillRect(0, 0, 1024, 384);
    // Subtle ACP panel seams behind letters
    g.strokeStyle = 'rgba(130,112,85,0.22)';
    g.lineWidth = 3;
    for (let x = 128; x < 1024; x += 128) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 384);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(0, 192);
    g.lineTo(1024, 192);
    g.stroke();

    // Stylized colorful YOGYA Y-leaf emblem (left)
    const ex = 190;
    const ey = 188;
    // Left teal petal
    g.save();
    g.translate(ex - 42, ey - 28);
    g.rotate(-0.55);
    g.fillStyle = '#1d9a7a';
    g.beginPath();
    g.roundRect(-24, -52, 48, 92, 22);
    g.fill();
    g.restore();
    // Right red/orange petal
    g.save();
    g.translate(ex + 38, ey - 28);
    g.rotate(0.55);
    g.fillStyle = '#d9384a';
    g.beginPath();
    g.roundRect(-24, -52, 48, 92, 22);
    g.fill();
    g.restore();
    // Bottom stem orange/gold
    g.fillStyle = '#f0822a';
    g.beginPath();
    g.roundRect(ex - 26, ey - 10, 52, 108, 24);
    g.fill();
    // Inner leaf highlight
    g.fillStyle = '#f59e0b';
    g.beginPath();
    g.ellipse(ex + 34, ey - 22, 14, 24, 0.55, 0, Math.PI * 2);
    g.fill();

    // Bold YOGYA lettering with slight drop shadow
    g.font = '900 132px "Barlow Condensed", "Arial Black", sans-serif';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = 'rgba(40, 12, 28, 0.25)';
    g.fillText('YOGYA', 316, 136);
    g.fillStyle = '#a81d4f';
    g.fillText('YOGYA', 308, 128);

    // Rounded teal capsule badge: INDRAMAYU
    g.fillStyle = 'rgba(12, 54, 58, 0.26)';
    g.beginPath();
    g.roundRect(318, 214, 560, 82, 41);
    g.fill();
    g.fillStyle = '#186b72';
    g.beginPath();
    g.roundRect(310, 206, 560, 82, 41);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '800 50px "Plus Jakarta Sans", Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('INDRAMAYU', 590, 249);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, ctx.maxAnisotropy);
    return t;
  });

  const cfcTex = lib.getTex('yogyaCfcSign', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const g = c.getContext('2d')!;
    g.fillStyle = '#18181b';
    g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#ffffff';
    g.font = '900 52px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('CFC', 128, 48);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const creamMat = lib.getMat('yogyaCreamMat', () =>
    new THREE.MeshStandardMaterial({ map: creamAcpTex, roughness: 0.56, metalness: 0.08 })
  );
  const terraMat = lib.getMat('yogyaTerraMat', () =>
    new THREE.MeshStandardMaterial({ map: terraAcpTex, roughness: 0.52, metalness: 0.1 })
  );
  const greenMat = lib.getMat('yogyaGreenMat', () =>
    new THREE.MeshStandardMaterial({ map: greenRibTex, roughness: 0.5, metalness: 0.12 })
  );
  const limeTrimMat = lib.solidMat('#c8cb7a', 0.48, 0.14);
  const darkCanopyMat = lib.metalMat('#332422', 0.55, 0.35);
  const winGridMat = lib.getMat('yogyaWinGridMat', () =>
    new THREE.MeshStandardMaterial({ map: windowGridTex, roughness: 0.2, metalness: 0.45 })
  );
  const signMat = lib.getMat('yogyaSignMat', () =>
    new THREE.MeshStandardMaterial({
      map: yogyaSignTex,
      emissiveMap: yogyaSignTex,
      emissive: '#fff4dc',
      emissiveIntensity: 0.22,
      roughness: 0.45,
      metalness: 0.08,
    })
  );
  const darkInteriorMat = lib.solidMat('#1f1a19', 0.9, 0.05);
  const warmStoreGlass = lib.warmInteriorGlassMat();
  const whiteMat = lib.solidMat('#f8fafc', 0.6, 0.05);
  const yellowBoothMat = lib.solidMat('#eab308', 0.48, 0.14);
  const boothGlassMat = lib.reflectiveGlassMat('#1f3b4d');
  const redMat = lib.solidMat('#dc2626', 0.5, 0.12);

  // Paved plaza base inside plot
  addBox(group, lib, bw + 0.3, 0.14, bd + 0.3, 0, 0.07, 0, lib.concreteMat('#ded7cb'), false, cast);
  // Crisp black-white striped parking curb at very front edge
  const curbMat = lib.getMat(`yogyaCurb:${Math.round(bw)}`, () =>
    new THREE.MeshStandardMaterial({
      map: ctx.createCurbTexture(Math.max(4, Math.round(bw / 2.1)), 1),
      roughness: 0.86,
      metalness: 0.05,
    })
  );
  addBox(group, lib, bw + 0.1, 0.16, 0.2, 0, 0.08, bd / 2 - 0.1, curbMat);

  // Recessed main commercial mass (gives room for deep arcade canopy + guard booth inside plot)
  const mainD = bd * 0.72;
  const mainZ = -bd * 0.14;
  const frontZ = mainZ + mainD / 2;
  const bodyH = bh * 0.84;

  addBox(group, lib, bw * 0.92, bodyH, mainD, 0, bodyH / 2 + 0.14, mainZ, creamMat, cast, cast);

  // Shaded ground-floor recessed storefronts under canopy
  addBox(group, lib, bw * 0.90, 3.25, 0.4, 0, 1.76, frontZ + 0.02, darkInteriorMat);
  // Warm glazed entrance & left CFC outlet
  addBox(group, lib, bw * 0.24, 2.75, 0.14, -bw * 0.21, 1.52, frontZ + 0.24, warmStoreGlass);
  addBox(group, lib, 2.2, 0.65, 0.16, -bw * 0.21, 2.86, frontZ + 0.28, lib.getMat('yogyaCfcMat', () =>
    new THREE.MeshBasicMaterial({ map: cfcTex })
  ));
  addBox(group, lib, bw * 0.28, 2.85, 0.14, bw * 0.08, 1.56, frontZ + 0.24, warmStoreGlass);
  addBox(group, lib, bw * 0.22, 2.75, 0.14, bw * 0.34, 1.52, frontZ + 0.24, warmStoreGlass);

  // Dark bronze-brown ground-floor arcade canopy extending forward
  const canopyD = Math.min(2.05, bd - mainD - 0.35);
  addBox(group, lib, bw * 0.96, 0.34, canopyD, 0, 3.48, frontZ + canopyD / 2, darkCanopyMat, cast, cast);
  addBox(group, lib, bw * 0.97, 0.12, 0.16, 0, 3.62, frontZ + canopyD, lib.solidMat('#593b32', 0.48, 0.25));
  // Slim dark structural columns along canopy edge
  [-bw * 0.42, -bw * 0.18, bw * 0.04, bw * 0.24, bw * 0.42].forEach((cx) => {
    addBox(group, lib, 0.24, 3.34, 0.24, cx, 1.81, frontZ + canopyD - 0.25, darkCanopyMat, cast);
  });

  // Terracotta horizontal band right above the canopy & 2nd floor continuous window strip
  addBox(group, lib, bw * 0.93, 0.46, 0.32, 0, 3.88, frontZ + 0.12, terraMat);
  // Continuous 2nd-floor reflective mullioned glass windows
  const winY = 5.15;
  const winH = 2.15;
  // Left window bay (under green tower edge)
  addBox(group, lib, bw * 0.20, winH, 0.12, -bw * 0.32, winY, frontZ + 0.08, winGridMat);
  // Center window bay
  addBox(group, lib, bw * 0.23, winH, 0.12, -bw * 0.05, winY, frontZ + 0.08, winGridMat);
  // Right large window bay
  addBox(group, lib, bw * 0.29, winH, 0.12, bw * 0.26, winY, frontZ + 0.08, winGridMat);
  // Terracotta vertical divider piers between window bays
  [-bw * 0.20, bw * 0.09].forEach((px) => {
    addBox(group, lib, 0.56, winH + 0.35, 0.32, px, winY, frontZ + 0.14, terraMat, cast);
  });

  // Upper terracotta horizontal ribbon above right window bay
  addBox(group, lib, bw * 0.93, 0.42, 0.28, 0, winY + winH / 2 + 0.22, frontZ + 0.1, terraMat);
  // Right cream parapet wall above upper ribbon
  addBox(group, lib, bw * 0.38, 1.35, 0.32, bw * 0.25, winY + winH / 2 + 1.05, frontZ + 0.06, creamMat);
  addBox(group, lib, bw * 0.39, 0.18, 0.38, bw * 0.25, winY + winH / 2 + 1.78, frontZ + 0.08, limeTrimMat);

  // Signature elevated center-left YOGYA sign tower with subtle upward-right slope
  const towW = bw * 0.44;
  const towX = -bw * 0.14;
  const towH = 3.25;
  const towBaseY = winY + winH / 2 + 0.4;
  // Vibrant emerald-green vertical-ribbed backdrop panel extending upward
  addBox(group, lib, towW, towH + 1.05, 0.42, towX, towBaseY + towH * 0.48, frontZ + 0.08, greenMat, cast);
  // Main raised cream Yogya signboard panel shifted slightly forward & right
  addBox(group, lib, towW * 0.86, towH * 0.82, 0.36, towX + towW * 0.06, towBaseY + towH * 0.32, frontZ + 0.34, signMat, cast);
  // Slanted lime-yellow overhanging brow trim along top of tower
  const brow = addBox(group, lib, towW + 0.65, 0.28, 0.92, towX + 0.12, towBaseY + towH + 0.82, frontZ + 0.32, limeTrimMat, cast);
  brow.rotation.z = 0.11;
  // Left & right slanted lime cheek frames
  addBox(group, lib, 0.24, towH + 0.72, 0.82, towX - towW / 2 - 0.18, towBaseY + towH * 0.35, frontZ + 0.24, limeTrimMat);
  const rightFin = addBox(group, lib, 0.26, towH + 1.35, 0.92, towX + towW / 2 + 0.3, towBaseY + towH * 0.56, frontZ + 0.26, limeTrimMat, cast);
  rightFin.rotation.z = 0.0;

  // Twin tall stepped terracotta-red end towers framing both sides of the Mini Mall
  [-1, 1].forEach((side) => {
    const endX = side * (bw / 2 - 1.15);
    const endH = bodyH + (side > 0 ? 1.85 : 1.05);
    addBox(group, lib, 2.35, endH, mainD * 0.88, endX, endH / 2 + 0.14, mainZ + 0.28, terraMat, cast, cast);
    // Recessed cream vertical ACP center panel on front of end towers
    addBox(group, lib, 1.15, endH - 0.95, 0.16, endX, endH / 2 + 0.08, mainZ + mainD * 0.44 + 0.32, creamMat);
    // Cap trim
    addBox(group, lib, 2.55, 0.24, mainD * 0.92, endX, endH + 0.24, mainZ + 0.28, terraMat);
  });

  // Standing vertical promo banners (purple & yellow/red umbul-umbul) along arcade front
  const bannerPurple = lib.getMat('yogyaBanP', () =>
    new THREE.MeshStandardMaterial({ map: lib.getPromoBannerTexture('PROMO', '#6b21a8', '#fde047'), side: THREE.DoubleSide })
  );
  const bannerGold = lib.getMat('yogyaBanG', () =>
    new THREE.MeshStandardMaterial({ map: lib.getPromoBannerTexture('HEMAT', '#dc2626', '#fef08a'), side: THREE.DoubleSide })
  );
  const bp1 = new THREE.Mesh(lib.unitPlane, bannerPurple);
  bp1.scale.set(0.62, 2.4, 1);
  bp1.position.set(-bw * 0.30, 1.5, frontZ + canopyD - 0.02);
  const bp2 = new THREE.Mesh(lib.unitPlane, bannerGold);
  bp2.scale.set(0.62, 2.8, 1);
  bp2.position.set(-bw * 0.08, 1.75, frontZ + canopyD + 0.18);
  const bp3 = new THREE.Mesh(lib.unitPlane, bannerPurple);
  bp3.scale.set(0.62, 2.4, 1);
  bp3.position.set(bw * 0.38, 1.5, frontZ + canopyD + 0.06);
  group.add(bp1, bp2, bp3);

  // Iconic Yellow Security / Parking Booth & Red-White Boom Barrier inside front drop-off lane
  const boothX = bw * 0.05;
  const boothZ = Math.min(bd / 2 - 0.62, frontZ + canopyD + 0.42);
  addBox(group, lib, 1.85, 0.22, 1.05, boothX, 0.25, boothZ, yellowBoothMat);
  addBox(group, lib, 1.55, 2.05, 0.9, boothX, 1.38, boothZ, yellowBoothMat, cast);
  addBox(group, lib, 1.62, 0.92, 0.08, boothX, 1.72, boothZ + 0.44, boothGlassMat);
  addBox(group, lib, 1.78, 0.16, 1.1, boothX, 2.48, boothZ, darkCanopyMat);
  // White & red horizontal parking boom gate extending right
  addBox(group, lib, 0.22, 0.95, 0.22, boothX + 1.05, 0.62, boothZ + 0.12, lib.metalMat('#94a3b8', 0.4, 0.6));
  addBox(group, lib, 2.6, 0.1, 0.08, boothX + 2.35, 1.0, boothZ + 0.12, whiteMat);
  addBox(group, lib, 0.55, 0.11, 0.09, boothX + 1.7, 1.0, boothZ + 0.12, redMat);
  addBox(group, lib, 0.55, 0.11, 0.09, boothX + 2.8, 1.0, boothZ + 0.12, redMat);

  // Rooftop HVAC units hidden behind parapet
  addHvacUnit(group, lib, -bw * 0.25, bodyH + 0.14, mainZ - mainD * 0.2, 0.72, cast);
  addHvacUnit(group, lib, bw * 0.25, bodyH + 0.14, mainZ - mainD * 0.2, 0.72, cast);
}

function buildSuryaIndramayu(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Materials matching Surya Toserba Indramayu reference photo
  const redAcpTex = lib.getTex('suryaRedAcp', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#dc3639';
    g.fillRect(0, 0, 512, 512);
    // Subtle vertical tonal sheen
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, 'rgba(255,255,255,0.06)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.08)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
    // Crisp ACP square/rectangular panel seams
    g.strokeStyle = 'rgba(110, 12, 16, 0.34)';
    g.lineWidth = 3;
    for (let x = 0; x <= 512; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 512);
      g.stroke();
    }
    for (let y = 0; y <= 512; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 2);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, ctx.maxAnisotropy);
    return t;
  });

  const yellowAcpTex = lib.getTex('suryaYellowAcp', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f5cb2e';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(146, 94, 0, 0.25)';
    g.lineWidth = 3;
    for (let x = 0; x <= 256; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
    for (let y = 0; y <= 256; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const logoTex = lib.getTex('suryaLogoSignTex', () => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 320;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 1024, 320);

    // Circular green badge with red-white wave swoosh
    const cx = 195;
    const cy = 160;
    const r = 106;
    g.fillStyle = 'rgba(70, 8, 12, 0.35)';
    g.beginPath();
    g.arc(cx + 8, cy + 8, r + 4, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(cx, cy, r + 6, 0, Math.PI * 2);
    g.fill();

    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#158c56';
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
    // White wave band
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(cx - r - 10, cy + 20);
    g.bezierCurveTo(cx - 35, cy - 35, cx + 25, cy + 15, cx + r + 10, cy - 45);
    g.lineTo(cx + r + 10, cy + 35);
    g.bezierCurveTo(cx + 25, cy + 65, cx - 35, cy + 15, cx - r - 10, cy + 65);
    g.closePath();
    g.fill();
    // Red inner wave stripe
    g.fillStyle = '#dc2626';
    g.beginPath();
    g.moveTo(cx - r - 10, cy + 30);
    g.bezierCurveTo(cx - 35, cy - 18, cx + 25, cy + 28, cx + r + 10, cy - 28);
    g.lineTo(cx + r + 10, cy + 14);
    g.bezierCurveTo(cx + 25, cy + 48, cx - 35, cy + 2, cx - r - 10, cy + 52);
    g.closePath();
    g.fill();
    g.restore();

    // Bold white serif "SURYA" + spaced "TOSERBA"
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = 'bold 148px Georgia, "Times New Roman", serif';
    g.fillStyle = 'rgba(70, 8, 12, 0.35)';
    g.fillText('SURYA', 348, 128);
    g.fillStyle = '#ffffff';
    g.fillText('SURYA', 340, 120);

    g.font = 'bold 68px Georgia, "Times New Roman", serif';
    g.fillStyle = 'rgba(70, 8, 12, 0.35)';
    g.fillText('T O S E R B A', 350, 234);
    g.fillStyle = '#ffffff';
    g.fillText('T O S E R B A', 344, 228);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, ctx.maxAnisotropy);
    return t;
  });

  const bannerLeftTex = lib.getTex('suryaBannerLeft', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#ec4899');
    grad.addColorStop(0.55, '#38bdf8');
    grad.addColorStop(1, '#0284c7');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#fef08a';
    g.font = '900 44px Arial, sans-serif';
    g.fillText('BABY FAIR', 24, 58);
    g.fillStyle = '#ffffff';
    g.font = 'bold 24px Arial, sans-serif';
    g.fillText('DISKON HINGGA', 26, 98);
    g.fillStyle = '#be123c';
    g.font = '900 72px Arial, sans-serif';
    g.fillText('50%', 318, 86);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const bannerRightTex = lib.getTex('suryaBannerRight', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#b91c1c';
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#fef08a';
    g.fillRect(0, 0, 512, 10);
    g.fillRect(0, 118, 512, 10);
    g.fillStyle = '#fef08a';
    g.font = '900 38px Arial, sans-serif';
    g.fillText('SPESIAL PROMO', 24, 56);
    g.fillStyle = '#ffffff';
    g.font = 'bold 24px Arial, sans-serif';
    g.fillText('SURYA TOSERBA', 24, 96);
    g.fillStyle = '#ffffff';
    g.font = '900 72px Arial, sans-serif';
    g.fillText('70%', 336, 86);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const bakerySignTex = lib.getTex('suryaBakerySign', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const g = c.getContext('2d')!;
    g.fillStyle = '#261b18';
    g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#d6d3d1';
    g.font = 'italic bold 48px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Surya', 128, 52);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const redMat = lib.getMat('suryaRedAcpMat', () =>
    new THREE.MeshStandardMaterial({ map: redAcpTex, roughness: 0.46, metalness: 0.14 })
  );
  const yellowMat = lib.getMat('suryaYellowAcpMat', () =>
    new THREE.MeshStandardMaterial({ map: yellowAcpTex, roughness: 0.42, metalness: 0.16 })
  );
  const canopyMat = lib.metalMat('#5c564f', 0.52, 0.42);
  const columnMat = lib.concreteMat('#8a837a');
  const darkRecessMat = lib.solidMat('#241c1a', 0.88, 0.08);
  const warmStoreGlass = lib.warmInteriorGlassMat();
  const logoMat = lib.getMat('suryaLogoMat', () =>
    new THREE.MeshStandardMaterial({
      map: logoTex,
      transparent: true,
      alphaTest: 0.2,
      emissiveMap: logoTex,
      emissive: '#ffffff',
      emissiveIntensity: 0.25,
      roughness: 0.3,
    })
  );

  // Paved plaza base strictly inside plot
  addBox(group, lib, bw + 0.3, 0.14, bd + 0.3, 0, 0.07, 0, lib.concreteMat('#d8d2c8'), false, cast);

  // Monolithic red ACP commercial box recessed to leave room for deep overhang canopy inside plot
  const mainD = bd * 0.68;
  const mainZ = -bd * 0.16;
  const frontZ = mainZ + mainD / 2;
  const facadeH = bh * 0.94;
  addBox(group, lib, bw * 0.96, facadeH, mainD, 0, facadeH / 2 + 0.14, mainZ, redMat, cast, cast);

  // Thin bright yellow top coping strip along the entire red roof edge
  addBox(group, lib, bw * 0.97, 0.26, mainD + 0.24, 0, facadeH + 0.26, mainZ, yellowMat);

  // Small floodlight fixture arms mounted along the roofline
  [-bw * 0.28, -bw * 0.12, bw * 0.04, bw * 0.18].forEach((lx) => {
    addBox(group, lib, 0.08, 0.42, 0.45, lx, facadeH + 0.42, frontZ + 0.22, lib.metalMat('#334155', 0.4, 0.7));
    addBox(group, lib, 0.24, 0.12, 0.16, lx, facadeH + 0.54, frontZ + 0.42, lib.emissiveMat('#fef3c7', 0.8));
  });

  // Signature bright yellow vertical architectural frame box on right side (projects proud & slightly taller!)
  const fTowerW = bw * 0.22;
  const fTowerX = bw * 0.30;
  const fTowerH = facadeH + 0.58;
  const frameThick = 0.58;
  // Slightly proud red inner panel
  addBox(group, lib, fTowerW - 0.55, fTowerH - 0.65, 0.22, fTowerX, fTowerH / 2 + 0.14, frontZ + 0.11, redMat, cast);
  // Left & right thick vertical yellow pilasters + top yellow lintel (inverted-U iconic frame)
  addBox(group, lib, frameThick, fTowerH, 0.62, fTowerX - fTowerW / 2, fTowerH / 2 + 0.14, frontZ + 0.3, yellowMat, cast);
  addBox(group, lib, frameThick, fTowerH, 0.62, fTowerX + fTowerW / 2, fTowerH / 2 + 0.14, frontZ + 0.3, yellowMat, cast);
  addBox(group, lib, fTowerW + frameThick, frameThick, 0.68, fTowerX, fTowerH - 0.15, frontZ + 0.32, yellowMat, cast);

  // Signature horizontal yellow beam extending left from right tower + 2 drop pillars above canopy
  const beamW = bw * 0.38;
  const beamX = fTowerX - fTowerW / 2 - beamW / 2 + 0.15;
  const beamY = 4.35;
  addBox(group, lib, beamW, 0.48, 0.48, beamX, beamY, frontZ + 0.24, yellowMat, cast);
  // Drop pillars connecting horizontal beam to top of canopy
  addBox(group, lib, 0.36, 1.35, 0.44, beamX - beamW * 0.46, beamY - 0.68, frontZ + 0.22, yellowMat);
  addBox(group, lib, 0.36, 1.35, 0.44, beamX - beamW * 0.05, beamY - 0.68, frontZ + 0.22, yellowMat);

  // Raised circular green-red emblem + white serif "SURYA TOSERBA" signage centered-left on red wall
  const logoPlane = new THREE.Mesh(lib.unitPlane, logoMat);
  logoPlane.scale.set(Math.min(bw * 0.46, 6.2), Math.min(bw * 0.46, 6.2) * (320 / 1024), 1);
  logoPlane.position.set(-bw * 0.06, facadeH * 0.72, frontZ + 0.18);
  group.add(logoPlane);

  // Shaded ground-floor recessed storefronts under canopy
  addBox(group, lib, bw * 0.94, 3.05, 0.32, 0, 1.66, frontZ + 0.04, darkRecessMat);
  addBox(group, lib, bw * 0.34, 2.55, 0.12, bw * 0.02, 1.42, frontZ + 0.22, warmStoreGlass);
  addBox(group, lib, bw * 0.2, 2.35, 0.12, bw * 0.33, 1.32, frontZ + 0.22, warmStoreGlass);
  // Recessed "Surya" dark bakery sub-signage on right side under canopy
  const bak = new THREE.Mesh(lib.unitPlane, lib.getMat('suryaBakeryMat', () =>
    new THREE.MeshBasicMaterial({ map: bakerySignTex })
  ));
  bak.scale.set(1.85, 0.7, 1);
  bak.position.set(bw * 0.33, 2.35, frontZ + 0.28);
  group.add(bak);

  // Wide projecting flat steel overhang canopy inside plot
  const canopyD = Math.min(1.95, bd - mainD - 0.12);
  addBox(group, lib, bw * 0.98, 0.22, canopyD, 0, 3.16, frontZ + canopyD / 2, canopyMat, cast, cast);
  // Subtle ribbed under-soffit fascia edge
  addBox(group, lib, bw * 0.98, 0.12, 0.16, 0, 3.06, frontZ + canopyD - 0.05, lib.solidMat('#3f3b37', 0.6, 0.3));
  // Ground-floor concrete support columns
  [-bw * 0.34, 0, bw * 0.21, bw * 0.43].forEach((cx) => {
    addBox(group, lib, 0.38, 3.02, 0.38, cx, 1.65, frontZ + canopyD - 0.28, columnMat, cast);
  });

  // Two hanging colorful horizontal promo banners on the front canopy edge
  const bLeft = new THREE.Mesh(lib.unitPlane, lib.getMat('suryaBanLMat', () =>
    new THREE.MeshStandardMaterial({ map: bannerLeftTex, roughness: 0.55 })
  ));
  bLeft.scale.set(bw * 0.24, 0.66, 1);
  bLeft.position.set(-bw * 0.22, 2.74, frontZ + canopyD + 0.04);
  const bRight = new THREE.Mesh(lib.unitPlane, lib.getMat('suryaBanRMat', () =>
    new THREE.MeshStandardMaterial({ map: bannerRightTex, roughness: 0.55 })
  ));
  bRight.scale.set(bw * 0.26, 0.66, 1);
  bRight.position.set(bw * 0.22, 2.74, frontZ + canopyD + 0.04);
  group.add(bLeft, bRight);

  // Rooftop HVAC units
  addHvacUnit(group, lib, -bw * 0.26, facadeH + 0.14, mainZ - mainD * 0.18, 0.72, cast);
  addHvacUnit(group, lib, bw * 0.18, facadeH + 0.14, mainZ - mainD * 0.18, 0.72, cast);
}

function buildSwalayanGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  if (b.id === 'b_yogya' || b.shopId === 'yogya') {
    buildYogyaIndramayu(group, b, lib, ctx);
    return;
  }
  if (b.id === 'b_surya' || b.shopId === 'surya') {
    buildSuryaIndramayu(group, b, lib, ctx);
    return;
  }
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;
  const isYogya = b.roofColor === '#15803d';
  const primary = b.roofColor || '#ea580c';
  const accent = b.wallColor || '#facc15';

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

  if (b.id === 'b_kpu') {
    buildKpuIndramayu(group, b, lib, ctx);
    return;
  }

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

/**
 * Custom Kantor KPU Kabupaten Indramayu matching real-world photo:
 * crisp white plaster single-story building, overlapping warm terracotta hipped (limasan)
 * roofs with white fascia eaves, centered cream signboard panel with KPU emblem,
 * wide flat white entrance canopy/porch supported by square columns, dark double doors,
 * dark-framed multi-pane windows, and tropical palm planters.
 */
function buildKpuIndramayu(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Materials matching photo
  const whiteWallMat = lib.stuccoMat('#f4f4f1', 0.86);
  const creamPanelMat = lib.stuccoMat('#eceae2', 0.88);
  const plinthMat = lib.concreteMat('#475569');
  const fasciaMat = lib.solidMat('#f8fafc', 0.62, 0.05);
  const roofMat = lib.roofTileMat('#b8643a'); // warm terracotta-brown tile roof
  const ridgeMat = lib.solidMat('#8f4526', 0.72, 0.06);
  const frameMat = lib.solidMat('#1f2937', 0.48, 0.25);
  const glassMat = lib.reflectiveGlassMat('#1e2f3d');
  const doorMat = lib.solidMat('#26292e', 0.52, 0.28);
  const silverHandleMat = lib.metalMat('#e2e8f0', 0.3, 0.75);
  const maroonTrimMat = lib.solidMat('#7f1d1d', 0.6, 0.12);
  const planterMat = lib.concreteMat('#d6d3d1');

  // Crisp tiled civic courtyard apron
  const apronW = bw + 0.5;
  const apronD = bd + 0.5;
  addBox(
    group,
    lib,
    apronW,
    0.12,
    apronD,
    0,
    0.06,
    0,
    lib.getMat('kpuApron', () =>
      new THREE.MeshStandardMaterial({ map: lib.tileFloorTex, color: '#e6e2da', roughness: 0.86, metalness: 0.04 })
    ),
    false,
    cast
  );

  // Subtle black-white curb edge along front apron
  const curbMat = lib.getMat(`kpuCurb:${Math.round(apronW)}`, () =>
    new THREE.MeshStandardMaterial({
      map: ctx.createCurbTexture(Math.max(2, Math.round(apronW / 2.2)), 1),
      roughness: 0.85,
      metalness: 0.05,
    })
  );
  addBox(group, lib, apronW + 0.14, 0.16, 0.18, 0, 0.08, apronD / 2, curbMat);

  // Main single-story office block recessed to allow front canopy porch & planters
  const wallH = 3.85;
  const mainD = bd * 0.66;
  const mainZ = -bd * 0.14;
  const frontZ = mainZ + mainD / 2;

  addBox(group, lib, bw * 0.96, wallH, mainD, 0, wallH / 2 + 0.12, mainZ, whiteWallMat, cast, cast);
  // Dark gray low foundation plinth
  addBox(group, lib, bw * 0.96 + 0.12, 0.36, mainD + 0.12, 0, 0.28, mainZ, plinthMat, false, cast);
  // Clean white roof eaves band
  addBox(group, lib, bw * 0.96 + 0.3, 0.26, mainD + 0.3, 0, wallH + 0.12, mainZ, fasciaMat);

  // Clean axis-aligned warm terracotta hipped (limasan) roofs:
  // Bake rotateY(PI/4) into BufferGeometry BEFORE non-uniform scale so the mesh NEVER skews diagonally!
  const hipGeoMain = lib.getGeo('kpuHipMain', () => {
    const g = new THREE.CylinderGeometry(0.18, 0.7071, 1, 4);
    g.rotateY(Math.PI / 4);
    return g;
  });
  const roofMainW = bw * 0.96 + 0.9; // neat 0.45-unit overhang on left/right
  const roofMainD = mainD + 0.9;     // neat 0.45-unit overhang on front/back
  const roofMainH = 2.25;
  const roofMain = new THREE.Mesh(hipGeoMain, roofMat);
  roofMain.scale.set(roofMainW, roofMainH, roofMainD);
  roofMain.position.set(0, wallH + roofMainH * 0.5 + 0.14, mainZ);
  roofMain.rotation.y = 0;
  roofMain.castShadow = cast;
  group.add(roofMain);

  // Subtle centered projecting hipped crown roof strictly within main building footprint
  const roofCrownW = bw * 0.4;
  const roofCrownD = mainD * 0.96 + 0.5;
  const roofCrownH = 2.5;
  const roofCrown = new THREE.Mesh(hipGeoMain, roofMat);
  roofCrown.scale.set(roofCrownW, roofCrownH, roofCrownD);
  roofCrown.position.set(-bw * 0.08, wallH + roofCrownH * 0.5 + 0.18, mainZ + 0.06);
  roofCrown.rotation.y = 0;
  roofCrown.castShadow = cast;
  group.add(roofCrown);

  // Bright white fascia eaves trims neatly framing both centered hipped roofs
  addBox(group, lib, roofMainW + 0.08, 0.2, roofMainD + 0.08, 0, wallH + 0.16, mainZ, fasciaMat, cast);
  addBox(group, lib, roofCrownW + 0.06, 0.18, roofCrownD + 0.06, -bw * 0.08, wallH + 0.2, mainZ + 0.06, fasciaMat, cast);
  // Subtle roof ridge caps aligned cleanly along peaks
  addBox(group, lib, roofMainW * 0.28, 0.14, 0.2, 0, wallH + roofMainH + 0.14, mainZ, ridgeMat);
  addBox(group, lib, roofCrownW * 0.26, 0.14, 0.2, -bw * 0.08, wallH + roofCrownH + 0.18, mainZ + 0.06, ridgeMat);

  // Centered recessed cream signboard panel with crisp KPU emblem & dark typography
  const panelW = Math.min(bw * 0.32, 4.6);
  const panelX = -bw * 0.08;
  addBox(group, lib, panelW + 0.26, 2.25, 0.22, panelX, 2.48, frontZ + 0.08, frameMat);
  addBox(group, lib, panelW, 2.02, 0.24, panelX, 2.48, frontZ + 0.1, creamPanelMat);

  const kpuSignTex = lib.getMat('kpuHeroSignMat', () => {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 224;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#f2efe7';
    c.fillRect(0, 0, 512, 224);
    c.strokeStyle = '#374151';
    c.lineWidth = 6;
    c.strokeRect(8, 8, 496, 208);

    // Top maroon KPU shield emblem
    c.fillStyle = '#7f1d1d';
    c.beginPath();
    c.arc(256, 56, 30, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#d97706';
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('KPU', 256, 57);

    // Clean dark lettering matching photo
    c.fillStyle = '#1f2937';
    c.font = 'bold 31px "Plus Jakarta Sans", sans-serif';
    c.fillText('KOMISI PEMILIHAN UMUM', 256, 126);
    c.fillStyle = '#374151';
    c.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
    c.fillText('KABUPATEN INDRAMAYU', 256, 168);

    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, ctx.isSoftwareGl ? 1 : 4);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, metalness: 0.05 });
  });
  const signPlane = new THREE.Mesh(lib.unitPlane, kpuSignTex);
  signPlane.scale.set(panelW - 0.14, 1.88, 1);
  signPlane.position.set(panelX, 2.48, frontZ + 0.23);
  group.add(signPlane);

  // Subtle dark maroon horizontal accent strip along panel bottom
  addBox(group, lib, panelW + 0.26, 0.1, 0.28, panelX, 1.38, frontZ + 0.12, maroonTrimMat);

  // Right-side wide flat white concrete entrance canopy/porch (matching photo!)
  const porchW = Math.min(bw * 0.36, 5.2);
  const porchD = Math.min(2.15, bd - mainD - 0.25);
  const porchX = bw * 0.24;
  // Porch tiled platform
  addBox(group, lib, porchW + 0.25, 0.22, porchD + 0.25, porchX, 0.22, frontZ + porchD / 2, lib.concreteMat('#dedad2'), false, cast);
  // Crisp flat white overhanging canopy fascia
  addBox(group, lib, porchW + 0.55, 0.42, porchD + 0.45, porchX, 3.28, frontZ + porchD / 2, fasciaMat, cast);
  addBox(group, lib, porchW + 0.62, 0.1, porchD + 0.52, porchX, 3.52, frontZ + porchD / 2, lib.solidMat('#d1d5db', 0.6));

  // Square crisp white porch columns
  const colPositions = [porchX - porchW * 0.45, porchX - porchW * 0.1, porchX + porchW * 0.45];
  for (const cx of colPositions) {
    addBox(group, lib, 0.32, 2.95, 0.32, cx, 1.72, frontZ + porchD - 0.18, whiteWallMat, cast, cast);
    addBox(group, lib, 0.38, 0.18, 0.38, cx, 0.36, frontZ + porchD - 0.18, plinthMat);
  }

  // Dark double entrance doors under the right-side porch
  const doorX = porchX + 0.25;
  addBox(group, lib, 1.92, 2.38, 0.14, doorX, 1.5, frontZ + 0.05, frameMat);
  addBox(group, lib, 0.84, 2.18, 0.1, doorX - 0.44, 1.44, frontZ + 0.1, doorMat);
  addBox(group, lib, 0.84, 2.18, 0.1, doorX + 0.44, 1.44, frontZ + 0.1, doorMat);
  addBox(group, lib, 0.5, 1.12, 0.04, doorX - 0.44, 1.72, frontZ + 0.15, glassMat);
  addBox(group, lib, 0.5, 1.12, 0.04, doorX + 0.44, 1.72, frontZ + 0.15, glassMat);
  addBox(group, lib, 0.05, 0.42, 0.06, doorX - 0.09, 1.38, frontZ + 0.17, silverHandleMat);
  addBox(group, lib, 0.05, 0.42, 0.06, doorX + 0.09, 1.38, frontZ + 0.17, silverHandleMat);
  // Subtle "LOBBY" transom sign above doors
  addBox(group, lib, 1.25, 0.26, 0.08, doorX, 2.76, frontZ + 0.12, frameMat);

  // Dark-framed multi-pane sliding windows flanking the signboard & side facades
  const winXs = [-bw * 0.37, -bw * 0.26, porchX - porchW * 0.3, bw * 0.42];
  for (const wx of winXs) {
    if (Math.abs(wx - panelX) < panelW * 0.56) continue;
    addBox(group, lib, 1.24, 1.48, 0.1, wx, 2.02, frontZ + 0.04, frameMat);
    addBox(group, lib, 1.06, 1.3, 0.12, wx, 2.02, frontZ + 0.05, glassMat);
    addBox(group, lib, 0.06, 1.34, 0.14, wx, 2.02, frontZ + 0.06, frameMat); // center mullion
    addBox(group, lib, 1.1, 0.06, 0.14, wx, 2.02, frontZ + 0.06, frameMat); // mid crossbar
  }
  // Back & side windows
  for (const bx of [-bw * 0.32, 0, bw * 0.32]) {
    addRecessedWindow(group, lib, ctx, 1.3, 1.35, bx, 2.0, mainZ - mainD / 2 - 0.04, Math.PI, frameMat, glassMat, false);
  }
  for (const oz of [mainZ - mainD * 0.22, mainZ + mainD * 0.2]) {
    addRecessedWindow(group, lib, ctx, 1.15, 1.3, bw * 0.48 + 0.04, 2.0, oz, Math.PI / 2, frameMat, glassMat, false);
    addRecessedWindow(group, lib, ctx, 1.15, 1.3, -bw * 0.48 - 0.04, 2.0, oz, -Math.PI / 2, frameMat, glassMat, false);
  }

  // Low front white planter beds + lush small tropical palms (matching photo!)
  addBox(group, lib, bw * 0.28, 0.36, 0.68, -bw * 0.31, 0.28, frontZ + 0.56, planterMat);
  addPottedPlant(group, lib, panelX - panelW * 0.54, 0.12, frontZ + 0.62, 0.95);
  addPottedPlant(group, lib, panelX + panelW * 0.54, 0.12, frontZ + 0.62, 1.05);
  addPottedPlant(group, lib, -bw * 0.39, 0.42, frontZ + 0.56, 0.78);
  addPottedPlant(group, lib, -bw * 0.26, 0.42, frontZ + 0.56, 0.72);

  // Subtle low fence on sides/back + Merah Putih flagpole
  addPerimeterFence(group, lib, apronW, apronD, maroonTrimMat, frameMat);
  addMerahPutihFlag(group, lib, ctx, -bw * 0.42, apronD / 2 - 0.75, 7.6);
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

function hashBuildingVariant(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) >>> 0;
  }
  return h;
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

  // Pick one of 4 modern minimalist Indonesian house designs from the reference collage
  const variant = b.housingId === 'rumah_indramayu' ? 2 : hashBuildingVariant(b.id) % 4;

  // Shared cached textures for modern Indonesian residential accents
  const redBrickTex = lib.getTex('houseRedBrickAccent', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#c86a42';
    g.fillRect(0, 0, 256, 256);
    const brickH = 22;
    const brickW = 54;
    for (let row = 0; row < 12; row++) {
      const y = row * brickH;
      const offset = row % 2 === 0 ? 0 : brickW / 2;
      for (let col = -1; col < 6; col++) {
        const x = col * brickW + offset;
        const shade = ((row * 7 + col * 13) & 3) * 8 - 10;
        g.fillStyle = `rgb(${194 + shade}, ${96 + Math.floor(shade * 0.6)}, ${64 + Math.floor(shade * 0.4)})`;
        g.fillRect(x + 2, y + 2, brickW - 4, brickH - 4);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 2);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const darkStoneTex = lib.getTex('houseDarkStoneAccent', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#3c352f';
    g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 16; row++) {
      const y = row * 16;
      const off = (row % 2) * 20;
      for (let col = -1; col < 8; col++) {
        const v = 52 + ((row * 17 + col * 29) % 34);
        g.fillStyle = `rgb(${v + 8}, ${v + 2}, ${v - 4})`;
        g.fillRect(col * 38 + off + 1, y + 1, 36, 14);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1.5);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const travertineTex = lib.getTex('houseTravertineAccent', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#cec8be';
    g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 16; row++) {
      const v = 192 + ((row * 11) % 24) - 10;
      g.fillStyle = `rgb(${v}, ${v - 4}, ${v - 12})`;
      g.fillRect(0, row * 16, 256, 14);
      g.fillStyle = 'rgba(90, 82, 72, 0.2)';
      g.fillRect(0, row * 16 + 14, 256, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const flatRoofTex = lib.getTex('houseFlatRoofTile', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#736d68';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 22) {
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(0, y, 256, 3);
      g.fillStyle = 'rgba(15, 23, 42, 0.28)';
      g.fillRect(0, y + 18, 256, 4);
      const off = ((y / 22) % 2) * 16;
      for (let x = off; x < 256; x += 32) {
        g.fillStyle = 'rgba(15, 23, 42, 0.16)';
        g.fillRect(x, y, 2, 22);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const carportPavingTex = lib.getTex('houseCarportPaving', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#6c7075';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(30, 41, 59, 0.35)';
    g.lineWidth = 3;
    for (let y = 0; y <= 256; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
    for (let x = 0; x <= 256; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const brickMat = lib.getMat('houseBrickMat', () =>
    new THREE.MeshStandardMaterial({ map: redBrickTex, roughness: 0.88, metalness: 0.02 })
  );
  const darkStoneMat = lib.getMat('houseDarkStoneMat', () =>
    new THREE.MeshStandardMaterial({ map: darkStoneTex, roughness: 0.84, metalness: 0.06 })
  );
  const travertineMat = lib.getMat('houseTravertineMat', () =>
    new THREE.MeshStandardMaterial({ map: travertineTex, roughness: 0.8, metalness: 0.04 })
  );
  const darkRoofMat = lib.getMat('houseRoofDark', () =>
    new THREE.MeshStandardMaterial({ map: flatRoofTex, color: '#585c62', roughness: 0.72, metalness: 0.14 })
  );
  const brownRoofMat = lib.getMat('houseRoofBrown', () =>
    new THREE.MeshStandardMaterial({ map: flatRoofTex, color: '#9a8474', roughness: 0.74, metalness: 0.1 })
  );
  const greyRoofMat = lib.getMat('houseRoofGrey', () =>
    new THREE.MeshStandardMaterial({ map: flatRoofTex, color: '#a8a29c', roughness: 0.74, metalness: 0.08 })
  );
  const carportMat = lib.getMat('houseCarportMat', () =>
    new THREE.MeshStandardMaterial({ map: carportPavingTex, roughness: 0.88, metalness: 0.04 })
  );
  const frameBlack = lib.solidMat('#1d2126', 0.48, 0.32);
  const glassDark = lib.reflectiveGlassMat('#182838');
  const lawnMat = lib.solidMat('#5b853e', 0.92, 0.02);
  const whiteDoorMat = lib.solidMat('#f1f5f9', 0.56, 0.08);
  const darkDoorMat = lib.solidMat('#3a2e26', 0.65, 0.12);

  // Subtle paved base & front carport strictly inside plot
  const apronD = bd * 0.28;
  const frontEdgeZ = bd / 2;
  const mainD = bd * 0.72;
  const mainZ = -bd * 0.14;
  const frontZ = mainZ + mainD / 2;

  addBox(group, lib, bw, 0.08, bd, 0, 0.04, 0, lib.concreteMat('#dcd8d2'), false, cast);
  addBox(group, lib, bw * 0.56, 0.10, apronD + 0.15, -bw * 0.18, 0.05, frontEdgeZ - apronD / 2, carportMat, false, cast);
  addBox(group, lib, bw * 0.36, 0.10, apronD * 0.78, bw * 0.28, 0.05, frontEdgeZ - apronD * 0.42, lawnMat);

  // Low modern side boundary wing walls matching Indonesian housing cluster photos
  [-1, 1].forEach((side) => {
    addBox(group, lib, 0.16, 1.35, apronD + 0.15, side * (bw / 2 - 0.1), 0.72, frontEdgeZ - apronD / 2, lib.stuccoMat('#ebe6de', 0.86));
  });

  // Helper for slim modern paired vertical black-framed windows
  const addSlimWindow = (wx: number, wy: number, wz: number, ww = 0.46, wh = 1.48) => {
    addBox(group, lib, ww + 0.1, wh + 0.1, 0.08, wx, wy, wz, frameBlack);
    addBox(group, lib, ww, wh, 0.1, wx, wy, wz + 0.015, glassDark);
  };
  const addTransomWindow = (wx: number, wy: number, wz: number, ww: number, wh = 0.4) => {
    addBox(group, lib, ww + 0.1, wh + 0.1, 0.08, wx, wy, wz, frameBlack);
    addBox(group, lib, ww, wh, 0.1, wx, wy, wz + 0.015, glassDark);
  };

  if (variant === 0) {
    // Variant 0: Modern 2-Story Minimalist Townhouse w/ Balcony & Dark Stone Accent (Top-Left photo)
    const wallMat = lib.stuccoMat('#e9e2d2', 0.85);
    const h2 = Math.max(bh, 6.2);
    addBox(group, lib, bw * 0.96, h2, mainD, 0, h2 / 2 + 0.08, mainZ, wallMat, cast, cast);
    // Crisp white balcony side wing frames + roof slab
    [-1, 1].forEach((s) => {
      addBox(group, lib, 0.28, h2 + 0.25, 0.95, s * (bw * 0.47), (h2 + 0.25) / 2 + 0.08, frontZ + 0.42, wallMat, cast);
    });
    // Mid-level balcony slab & top parapet roof
    addBox(group, lib, bw * 0.98, 0.28, 1.05, 0, 3.25, frontZ + 0.45, wallMat, cast);
    addBox(group, lib, bw * 0.98, 0.34, 1.08, 0, h2 + 0.22, frontZ + 0.45, wallMat, cast);
    // Subtle dark pitched hipped roof cap behind parapet
    const rf = new THREE.Mesh(lib.cone4, darkRoofMat);
    rf.scale.set(bw * 0.98, 1.15, mainD + 0.4);
    rf.position.set(0, h2 + 0.85, mainZ);
    group.add(rf);

    // Vertical dark-brown natural stone accent panel on right side (ground + upper)
    addBox(group, lib, bw * 0.24, 3.05, 0.16, bw * 0.22, 1.62, frontZ + 0.06, darkStoneMat);
    addTransomWindow(bw * 0.22, 2.25, frontZ + 0.15, bw * 0.13, 0.24);
    addBox(group, lib, bw * 0.16, h2 - 3.55, 0.14, -bw * 0.08, 3.45 + (h2 - 3.55) / 2, frontZ + 0.05, darkStoneMat);

    // Ground floor dark door & wide recessed window on left
    addBox(group, lib, 0.96, 2.15, 0.1, -bw * 0.06, 1.18, frontZ + 0.05, darkDoorMat);
    addSlimWindow(-bw * 0.32, 1.55, frontZ + 0.05, 0.62, 1.28);
    addSlimWindow(-bw * 0.22, 1.55, frontZ + 0.05, 0.62, 1.28);

    // Upper floor slim paired vertical windows + glass balcony door
    addSlimWindow(-bw * 0.34, 4.7, frontZ + 0.05, 0.42, 1.38);
    addSlimWindow(-bw * 0.24, 4.7, frontZ + 0.05, 0.42, 1.38);
    addSlimWindow(bw * 0.09, 4.7, frontZ + 0.05, 0.42, 1.38);
    addSlimWindow(bw * 0.19, 4.7, frontZ + 0.05, 0.42, 1.38);
    addBox(group, lib, 0.85, 2.0, 0.1, bw * 0.33, 4.38, frontZ + 0.05, whiteDoorMat);

    // Sleek black vertical iron railing bars along 2nd-floor balcony
    const railZ = frontZ + 0.88;
    addBox(group, lib, bw * 0.92, 0.07, 0.07, 0, 4.35, railZ, frameBlack);
    addBox(group, lib, bw * 0.92, 0.05, 0.05, 0, 3.45, railZ, frameBlack);
    const barCount = Math.max(8, Math.floor(bw * 2.2));
    for (let i = 0; i <= barCount; i++) {
      const bx = -bw * 0.45 + (i / barCount) * (bw * 0.9);
      addBox(group, lib, 0.04, 0.92, 0.04, bx, 3.9, railZ, frameBlack);
    }
  } else if (variant === 1) {
    // Variant 1: Modern 1-Story Minimalist w/ Red-Orange Exposed Brick Pillar (Top-Right photo)
    const wallH = Math.min(4.35, Math.max(3.65, bh * 0.72));
    const wallMat = lib.stuccoMat('#dadbd7', 0.86);
    const trimMat = lib.stuccoMat('#f4f4f1', 0.8);
    addBox(group, lib, bw * 0.96, wallH, mainD, 0, wallH / 2 + 0.08, mainZ, wallMat, cast, cast);

    // Stepped proud central box volume around porch
    addBox(group, lib, bw * 0.48, wallH + 0.35, 0.65, -bw * 0.04, (wallH + 0.35) / 2 + 0.08, frontZ + 0.25, wallMat, cast);
    // Bold vertical exposed terracotta-red brick accent pillar on right wing!
    addBox(group, lib, bw * 0.22, wallH - 0.1, 0.22, bw * 0.34, wallH / 2 + 0.08, frontZ + 0.08, brickMat, cast);

    // Projecting flat white minimalist entrance canopy across center & left
    const canD = Math.min(1.45, apronD * 0.62);
    addBox(group, lib, bw * 0.72, 0.22, canD, -bw * 0.12, 2.75, frontZ + canD / 2, trimMat, cast);
    addBox(group, lib, 0.26, 2.68, 0.26, -bw * 0.24, 1.42, frontZ + 0.48, trimMat);
    addBox(group, lib, 0.26, 2.68, 0.26, bw * 0.16, 1.42, frontZ + 0.48, trimMat);

    // Recessed door, transom high window, and slim paired vertical windows
    addBox(group, lib, 0.98, 2.15, 0.1, -bw * 0.04, 1.18, frontZ + 0.54, darkDoorMat);
    addTransomWindow(-bw * 0.04, wallH - 0.42, frontZ + 0.55, bw * 0.26, 0.36);
    addSlimWindow(-bw * 0.39, 1.55, frontZ + 0.05, 0.4, 1.38);
    addSlimWindow(-bw * 0.31, 1.55, frontZ + 0.05, 0.4, 1.38);
    addSlimWindow(bw * 0.14, 1.55, frontZ + 0.05, 0.42, 1.45);

    // Modern low-sloped dark-grey tiled roof (stepped cleanly over main body)
    const rMain = new THREE.Mesh(lib.cone4, darkRoofMat);
    rMain.scale.set(bw * 0.88, 1.55, mainD + 0.65);
    rMain.position.set(bw * 0.06, wallH + 0.96, mainZ + 0.05);
    rMain.castShadow = cast;
    group.add(rMain);
    const rLeft = new THREE.Mesh(lib.cone4, darkRoofMat);
    rLeft.scale.set(bw * 0.46, 1.25, mainD * 0.9 + 0.5);
    rLeft.position.set(-bw * 0.24, wallH + 0.66, mainZ - 0.15);
    group.add(rLeft);
  } else if (variant === 2) {
    // Variant 2: Modern Light-Blue/White w/ Mono-Pitch Roof & Black Steel Carport Canopy (Middle-Right & Bottom-Left photos)
    const isPlayerHome = b.housingId === 'rumah_indramayu';
    const wallMat = lib.stuccoMat(isPlayerHome ? '#f4f6f8' : '#e6f1f6', 0.84);
    const wallH = Math.min(4.6, Math.max(3.85, bh * 0.78));
    addBox(group, lib, bw * 0.94, wallH, mainD, 0, wallH / 2 + 0.08, mainZ, wallMat, cast, cast);

    // Raised left main gable parapet box (mono-pitch modern roof!)
    addBox(group, lib, bw * 0.56, 1.15, mainD, -bw * 0.19, wallH + 0.62, mainZ, wallMat, cast);
    // Single-sloped tiled roofs (higher on left, lower step on right)
    const highRoof = addBox(group, lib, bw * 0.60, 0.18, mainD + 0.55, -bw * 0.19, wallH + 1.38, mainZ + 0.06, isPlayerHome ? brownRoofMat : brownRoofMat, cast);
    highRoof.rotation.x = 0.24;
    const lowRoof = addBox(group, lib, bw * 0.44, 0.18, mainD + 0.45, bw * 0.26, wallH + 0.34, mainZ + 0.05, brownRoofMat, cast);
    lowRoof.rotation.x = 0.22;

    // Subtle light travertine accent strip + slim vertical paired windows + high transom
    addBox(group, lib, bw * 0.22, 2.75, 0.14, -bw * 0.1, 1.48, frontZ + 0.06, travertineMat);
    addSlimWindow(-bw * 0.37, 1.58, frontZ + 0.05, 0.38, 1.45);
    addSlimWindow(-bw * 0.27, 1.58, frontZ + 0.05, 0.38, 1.45);
    addTransomWindow(-bw * 0.2, wallH + 0.12, frontZ + 0.05, bw * 0.22, 0.36);
    addSlimWindow(bw * 0.16, 1.58, frontZ + 0.05, 0.4, 1.38);
    addBox(group, lib, 0.94, 2.15, 0.1, bw * 0.33, 1.18, frontZ + 0.05, whiteDoorMat);

    // Sleek black-framed steel carport canopy extending over driveway (strictly inside plot)
    const cpW = bw * 0.58;
    const cpD = Math.min(2.15, apronD - 0.1);
    const cpX = bw * 0.18;
    const cpZ = frontZ + cpD / 2;
    const canopyTop = addBox(group, lib, cpW, 0.08, cpD, cpX, 2.68, cpZ, lib.metalMat('#2b3036', 0.42, 0.65), cast);
    canopyTop.rotation.x = 0.06;
    // Grid frame underside ribs + slender corner steel posts
    addBox(group, lib, 0.09, 2.65, 0.09, cpX + cpW / 2 - 0.12, 1.35, frontZ + cpD - 0.14, frameBlack);
    addBox(group, lib, 0.09, 2.65, 0.09, cpX - cpW / 2 + 0.12, 1.35, frontZ + cpD - 0.14, frameBlack);
    addBox(group, lib, cpW, 0.09, 0.09, cpX, 2.64, frontZ + cpD - 0.05, frameBlack);
    addPottedPlant(group, lib, -bw * 0.34, 0.08, frontZ + 0.52, 0.62);
  } else {
    // Variant 3: Warm Cream Minimalist w/ Grey Stone Accent & Dual-Slope Roof (Bottom-Right photo)
    const wallMat = lib.stuccoMat('#f0ead8', 0.85);
    const wallH = Math.min(4.45, Math.max(3.75, bh * 0.74));
    addBox(group, lib, bw * 0.94, wallH, mainD, 0, wallH / 2 + 0.08, mainZ, wallMat, cast, cast);
    // Darker grey vertical left trim wall wing
    addBox(group, lib, 0.28, wallH + 0.9, mainD + 0.25, -bw * 0.47, (wallH + 0.9) / 2 + 0.08, mainZ, lib.solidMat('#5e6266', 0.8, 0.06));
    // Subtle travertine vertical right accent wall
    addBox(group, lib, bw * 0.24, wallH - 0.1, 0.16, bw * 0.33, wallH / 2 + 0.08, frontZ + 0.06, travertineMat);

    // Higher front-left cream parapet + grey-beige tiled mono-pitch roof
    addBox(group, lib, bw * 0.58, 1.05, mainD, -bw * 0.18, wallH + 0.56, mainZ, wallMat, cast);
    const rHigh = addBox(group, lib, bw * 0.62, 0.18, mainD + 0.5, -bw * 0.18, wallH + 1.25, mainZ + 0.05, greyRoofMat, cast);
    rHigh.rotation.x = 0.23;
    const rLow = addBox(group, lib, bw * 0.42, 0.18, mainD + 0.4, bw * 0.27, wallH + 0.3, mainZ + 0.04, greyRoofMat, cast);
    rLow.rotation.x = 0.22;

    // White paneled door + slim paired vertical dark windows + horizontal high transom
    addBox(group, lib, 0.98, 2.15, 0.1, -bw * 0.33, 1.18, frontZ + 0.05, whiteDoorMat);
    addSlimWindow(-bw * 0.16, 1.55, frontZ + 0.05, 0.4, 1.38);
    addSlimWindow(-bw * 0.05, 1.55, frontZ + 0.05, 0.4, 1.38);
    addSlimWindow(bw * 0.12, 1.55, frontZ + 0.05, 0.4, 1.38);
    addSlimWindow(bw * 0.22, 1.55, frontZ + 0.05, 0.4, 1.38);
    addTransomWindow(-bw * 0.14, wallH - 0.15, frontZ + 0.05, bw * 0.24, 0.36);

    // Crisp horizontal white mini-canopy overhang above lower doors/windows
    addBox(group, lib, bw * 0.88, 0.18, 0.92, 0, 2.68, frontZ + 0.42, lib.solidMat('#ebe5d5', 0.8));
  }

  // Side AC condenser neatly tucked on side wall
  addAcOutdoorUnit(group, lib, bw / 2 - 0.06, 2.0, mainZ, Math.PI / 2);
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

  // Toyota Auto2000 Indramayu reference design: sleek brushed-silver ACP + sky-blue curtain wall + bold red central pylon
  const silverAcpTex = lib.getTex('auto2000SilverAcp', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#c8cfd6');
    grad.addColorStop(0.5, '#adb5bd');
    grad.addColorStop(1, '#98a1ab');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = 'rgba(51, 65, 85, 0.28)';
    g.lineWidth = 2;
    for (let x = 0; x <= 512; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 128);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const curtainTex = lib.getTex('auto2000CurtainWall', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#6a98c4');
    grad.addColorStop(0.55, '#4b7ca8');
    grad.addColorStop(1, '#264462');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);
    // Sky diagonal highlight
    g.fillStyle = 'rgba(224, 242, 254, 0.24)';
    g.beginPath();
    g.moveTo(40, 0);
    g.lineTo(180, 0);
    g.lineTo(80, 256);
    g.lineTo(0, 256);
    g.closePath();
    g.fill();
    // Crisp aluminum mullions
    g.strokeStyle = '#d3dce4';
    g.lineWidth = 5;
    for (let x = 0; x <= 512; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
    for (let y = 0; y <= 256; y += 85) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const toyotaSignTex = lib.getTex('auto2000ToyotaLogo', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 512, 128);
    // Silver oval Toyota emblem
    g.strokeStyle = '#f1f5f9';
    g.lineWidth = 8;
    g.beginPath();
    g.ellipse(76, 64, 52, 36, 0, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.ellipse(76, 64, 22, 34, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.ellipse(76, 52, 42, 16, 0, 0, Math.PI * 2);
    g.stroke();
    // Bold raised red TOYOTA lettering
    g.font = '900 78px "Barlow Condensed", "Arial Black", sans-serif';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(15, 23, 42, 0.35)';
    g.fillText('TOYOTA', 152, 70);
    g.fillStyle = '#dc2626';
    g.fillText('TOYOTA', 146, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, ctx.maxAnisotropy);
    return t;
  });

  const auto2000SignTex = lib.getTex('auto2000Badge', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#14171c';
    g.beginPath();
    g.roundRect(12, 14, 488, 100, 12);
    g.fill();
    g.font = 'italic 900 76px "Arial Black", Arial, sans-serif';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText('AUTO', 38, 66);
    g.fillStyle = '#ef4444';
    g.fillText('2000', 274, 66);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, ctx.maxAnisotropy);
    return t;
  });

  const phoneDecalTex = lib.getTex('auto2000PhoneDecal', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 512, 96);
    g.fillStyle = '#e11d48';
    g.beginPath();
    g.moveTo(28, 8);
    g.lineTo(504, 8);
    g.lineTo(484, 88);
    g.lineTo(8, 88);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '900 46px "Barlow Condensed", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('☎ 0234 - 272000', 256, 49);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const promoScreenTex = lib.getTex('auto2000PromoScreen', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 144;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 256, 144);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(1, '#0f172a');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 144);
    g.fillStyle = '#e0f2fe';
    g.beginPath();
    g.ellipse(128, 102, 85, 22, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f8fafc';
    g.font = 'bold 26px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('ALL NEW AVANZA', 128, 44);
    g.fillStyle = '#ef4444';
    g.font = 'bold 20px Arial, sans-serif';
    g.fillText('TEST DRIVE NOW', 128, 76);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const openHoursTex = lib.getTex('auto2000OpenHours', () => {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 96;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 384, 96);
    g.fillStyle = 'rgba(255, 255, 255, 0.92)';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '800 32px Arial, sans-serif';
    g.fillText('MINGGU BUKA', 192, 34);
    g.font = '600 22px Arial, sans-serif';
    g.fillText('09.30 - 15.00 WIB', 192, 68);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const silverAcpMat = lib.getMat('auto2000SilverMat', () =>
    new THREE.MeshStandardMaterial({ map: silverAcpTex, roughness: 0.34, metalness: 0.58 })
  );
  const darkSoffitMat = lib.metalMat('#4b5563', 0.45, 0.48);
  const redPylonMat = lib.solidMat('#e23d3d', 0.42, 0.16);
  const curtainMat = lib.getMat('auto2000CurtainMat', () =>
    new THREE.MeshStandardMaterial({ map: curtainTex, roughness: 0.16, metalness: 0.55 })
  );
  const lowerGlassMat = lib.reflectiveGlassMat('#1c2a36');
  const whiteTileMat = lib.concreteMat('#e5e7eb');

  // Paving-block plaza base strictly inside plot
  addBox(group, lib, bw + 0.3, 0.14, bd + 0.3, 0, 0.07, 0, lib.getMat('auto2000Paving', () =>
    new THREE.MeshStandardMaterial({ map: lib.concretePlinthTex.map, color: '#c4b8a8', roughness: 0.88 })
  ), false, cast);

  // Recessed main 3-tier volume leaving front apron for cantilevered canopy & palm planters
  const mainD = bd * 0.70;
  const mainZ = -bd * 0.15;
  const frontZ = mainZ + mainD / 2;
  const lvl1H = 3.25;
  const lvl2H = 3.1;
  const fasciaY = lvl1H + lvl2H + 0.65;

  // Ground floor showroom display box (warm-lit dark interior silhouette behind wide glass)
  addBox(group, lib, bw * 0.90, lvl1H, mainD * 0.96, 0, lvl1H / 2 + 0.14, mainZ, lib.solidMat('#262d36', 0.82, 0.15), cast, cast);
  addBox(group, lib, bw * 0.86, lvl1H - 0.35, 0.12, 0, lvl1H / 2 + 0.12, frontZ - 0.08, lowerGlassMat);
  // Subtle right-side showroom promo digital billboard behind glass
  const screenMesh = new THREE.Mesh(lib.unitPlane, lib.getMat('auto2000ScreenMat', () =>
    new THREE.MeshStandardMaterial({ map: promoScreenTex, emissiveMap: promoScreenTex, emissive: '#38bdf8', emissiveIntensity: 0.45, roughness: 0.25 })
  ));
  screenMesh.scale.set(2.8, 1.55, 1);
  screenMesh.position.set(bw * 0.24, 1.75, frontZ + 0.04);
  group.add(screenMesh);

  // Small horizontal lower fascia band above ground floor
  addBox(group, lib, bw * 0.94, 0.56, mainD + 0.35, 0, lvl1H + 0.36, mainZ + 0.16, silverAcpMat, cast);

  // Level 2 wide reflective sky-blue curtain wall
  addBox(group, lib, bw * 0.91, lvl2H, mainD * 0.98, 0, lvl1H + 0.55 + lvl2H / 2, mainZ, curtainMat, cast, cast);

  // Phone number red slanted decal on right 2nd-floor glass
  const phoneDecal = new THREE.Mesh(lib.unitPlane, lib.getMat('auto2000PhoneMat', () =>
    new THREE.MeshStandardMaterial({ map: phoneDecalTex, transparent: true, alphaTest: 0.15, emissiveMap: phoneDecalTex, emissive: '#fecdd3', emissiveIntensity: 0.2, roughness: 0.3 })
  ));
  phoneDecal.scale.set(bw * 0.34, bw * 0.34 * (96 / 512), 1);
  phoneDecal.position.set(bw * 0.24, lvl1H + 2.25, frontZ + 0.06);
  group.add(phoneDecal);

  // "MINGGU BUKA" decal on left 2nd-floor glass
  const openDecal = new THREE.Mesh(lib.unitPlane, lib.getMat('auto2000OpenMat', () =>
    new THREE.MeshBasicMaterial({ map: openHoursTex, transparent: true })
  ));
  openDecal.scale.set(bw * 0.26, bw * 0.26 * (96 / 384), 1);
  openDecal.position.set(-bw * 0.26, lvl1H + 2.15, frontZ + 0.06);
  group.add(openDecal);

  // Bold projecting Level-2 cantilevered brushed silver-grey ACP fascia
  addBox(group, lib, bw * 0.99, 1.38, mainD + 1.15, 0, fasciaY + 0.58, mainZ + 0.42, silverAcpMat, cast, cast);
  addBox(group, lib, bw * 0.98, 0.12, mainD + 1.1, 0, fasciaY - 0.12, mainZ + 0.42, darkSoffitMat);

  // Raised TOYOTA logo (left) and AUTO2000 logo (right) on the main silver fascia
  const tLogo = new THREE.Mesh(lib.unitPlane, lib.getMat('auto2000ToyotaMat', () =>
    new THREE.MeshStandardMaterial({ map: toyotaSignTex, transparent: true, alphaTest: 0.16, emissiveMap: toyotaSignTex, emissive: '#fee2e2', emissiveIntensity: 0.18, roughness: 0.32 })
  ));
  tLogo.scale.set(4.4, 1.1, 1);
  tLogo.position.set(-bw * 0.30, fasciaY + 0.58, frontZ + 1.02);
  const aLogo = new THREE.Mesh(lib.unitPlane, lib.getMat('auto2000BadgeMat', () =>
    new THREE.MeshStandardMaterial({ map: auto2000SignTex, transparent: true, alphaTest: 0.18, emissiveMap: auto2000SignTex, emissive: '#fee2e2', emissiveIntensity: 0.24, roughness: 0.32 })
  ));
  aLogo.scale.set(4.1, 1.02, 1);
  aLogo.position.set(bw * 0.26, fasciaY + 0.62, frontZ + 1.02);
  group.add(tLogo, aLogo);

  // Level 3 stepped setback clerestory glass + top grey ACP crown
  const topY = fasciaY + 1.28;
  addBox(group, lib, bw * 0.86, 1.05, mainD * 0.86, 0, topY + 0.52, mainZ - 0.18, curtainMat, cast);
  addBox(group, lib, bw * 0.88, 1.12, mainD * 0.88, 0, topY + 1.56, mainZ - 0.18, silverAcpMat, cast, cast);

  // Signature tall bright-red vertical pylon slicing right through the center-right facade
  addBox(group, lib, 1.25, fasciaY + 1.15, 1.1, bw * 0.03, (fasciaY + 1.15) / 2 + 0.14, frontZ + 0.52, redPylonMat, cast, cast);

  // Left-center bold cantilevered silver entrance canopy strictly inside plot
  const canD = Math.min(2.35, bd - mainD - 0.15);
  addBox(group, lib, bw * 0.42, 0.34, canD, -bw * 0.20, 3.65, frontZ + canD / 2, silverAcpMat, cast, cast);
  addBox(group, lib, bw * 0.40, 0.08, canD - 0.12, -bw * 0.20, 3.45, frontZ + canD / 2, darkSoffitMat);

  // Raised white tiled front curb planter + 3 small ornamental palms + safety cones
  addBox(group, lib, bw * 0.44, 0.32, 0.68, bw * 0.24, 0.28, frontZ + 0.65, whiteTileMat);
  const trunkMat = lib.solidMat('#6b4f35', 0.9, 0.02);
  const palmLeafMat = lib.solidMat('#3a6b35', 0.84, 0.02);
  [-bw * 0.36, bw * 0.08, bw * 0.30].forEach((px) => {
    const pz = frontZ + 0.72;
    addCyl(group, lib, 0.1, 1.55, px, 0.95, pz, trunkMat);
    for (let f = 0; f < 5; f++) {
      const ang = (f / 5) * Math.PI * 2;
      const frond = addBox(group, lib, 0.28, 0.06, 1.25, px + Math.sin(ang) * 0.5, 1.78, pz + Math.cos(ang) * 0.5, palmLeafMat);
      frond.rotation.y = ang;
      frond.rotation.x = 0.28;
    }
  });
  // Tiny orange safety cones inside apron edge
  const coneMat = lib.solidMat('#ea580c', 0.65, 0.06);
  [-bw * 0.16, bw * 0.46].forEach((cx) => {
    const c = new THREE.Mesh(lib.cone4, coneMat);
    c.scale.set(0.28, 0.48, 0.28);
    c.position.set(cx, 0.34, frontZ + 1.25);
    group.add(c);
  });
}

function buildMosqueGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  if (b.id === 'b_islamic_centre') {
    buildIslamicCentreIndramayu(group, b, lib, ctx);
    return;
  }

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

  // Grand central dome
  const mainR = Math.min(bw, bd) * 0.68;
  const dome = new THREE.Mesh(lib.domeHalf, emeraldMat);
  dome.scale.set(mainR, mainR * 0.78, mainR);
  dome.position.y = bh + 0.52;
  dome.castShadow = cast;
  group.add(dome);
  addCyl(group, lib, 0.14, 2.5, 0, bh + 0.52 + mainR * 0.39 + 1.1, 0, goldMat);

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

/**
 * Custom Islamic Centre Syekh Abdul Manan Indramayu matching real-world photo:
 * sandy-terracotta/taupe brick & crisp white plaster trim, monumental central iwan arch
 * portal flanked by twin golden minidome turrets, grand white central dome, repeating
 * pointed-arch arcade wings, forecourt reflecting pool walkway, and two towering
 * iconic corner minarets with square arched bases, corbeled balconies, white-and-terracotta
 * shafts, and slender golden crescent spires.
 */
function buildIslamicCentreIndramayu(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Palette matching photo exactly
  const terracottaMat = lib.stuccoMat('#9f7c63', 0.84);
  const darkBrickMat = lib.stuccoMat('#7c5e4a', 0.88);
  const whiteMat = lib.stuccoMat('#f3f1eb', 0.78);
  const goldMat = lib.metalMat('#c89336', 0.34, 0.76);
  const glassDarkMat = lib.reflectiveGlassMat('#1f2f38');
  const poolWaterMat = lib.getMat('icWater', () =>
    new THREE.MeshStandardMaterial({ color: '#2b6d85', roughness: 0.16, metalness: 0.42 })
  );
  const railMat = lib.metalMat('#475569', 0.48, 0.65);

  // Subtle decorative lattice band texture for minaret upper shafts
  const minBandMat = lib.getMat('icMinaretShaft', () => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 256;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#f3f1eb';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#9f7c63';
    c.fillRect(0, 0, 256, 64);
    c.fillRect(0, 192, 256, 64);
    c.fillStyle = '#e5ded4';
    for (let x = 8; x < 256; x += 24) {
      c.fillRect(x, 12, 12, 40);
      c.fillRect(x, 204, 12, 40);
    }
    c.strokeStyle = '#b4947a';
    c.lineWidth = 4;
    for (let y = 78; y < 184; y += 26) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(256, y);
      c.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, metalness: 0.08 });
  });

  // Grand stone forecourt apron
  addBox(group, lib, bw + 1.2, 0.24, bd + 1.2, 0, 0.12, 0, lib.concreteMat('#dedad2'), false, cast);

  // Recessed main sanctuary behind a shallow reflecting pool forecourt
  const mainZ = -bd * 0.1;
  const wingW = bw * 0.88;
  const wingD = bd * 0.56;
  const wingH = 4.65;
  const frontZ = mainZ + wingD / 2;

  // Main sanctuary wings (white plaster + warm terracotta cornice + parapet)
  addBox(group, lib, wingW, wingH, wingD, 0, wingH / 2 + 0.24, mainZ, whiteMat, cast, cast);
  addBox(group, lib, wingW + 0.3, 0.58, wingD + 0.3, 0, wingH + 0.26, mainZ, terracottaMat, cast);
  addBox(group, lib, wingW + 0.42, 0.22, wingD + 0.42, 0, wingH + 0.62, mainZ, whiteMat);

  // Repeating pointed-arch arcade bays on left & right wings
  const wingArchOffsets = [-wingW * 0.41, -wingW * 0.31, -wingW * 0.21, wingW * 0.21, wingW * 0.31, wingW * 0.41];
  for (const ax of wingArchOffsets) {
    // White arch surround frame
    addBox(group, lib, 1.55, 3.05, 0.14, ax, 1.78, frontZ + 0.06, whiteMat);
    // Dark recessed arch window
    const ag = new THREE.Mesh(lib.unitPlane, glassDarkMat);
    ag.scale.set(1.12, 2.25, 1);
    ag.position.set(ax, 1.62, frontZ + 0.15);
    group.add(ag);
    const aCap = new THREE.Mesh(lib.torusHalf, whiteMat);
    aCap.scale.set(0.62, 0.68, 0.22);
    aCap.position.set(ax, 2.68, frontZ + 0.14);
    group.add(aCap);
    // Warm terracotta spandrel dot between bays
    addBox(group, lib, 0.22, 3.1, 0.18, ax + (ax < 0 ? 0.92 : -0.92), 1.8, frontZ + 0.08, terracottaMat);
  }

  // Monumental central Iwan Portal (projecting sandy-terracotta block with crisp white borders)
  const portalW = bw * 0.31;
  const portalH = 6.2;
  const portalD = wingD + 1.35;
  const portalZ = mainZ + 0.55;
  const pFrontZ = portalZ + portalD / 2;

  addBox(group, lib, portalW, portalH, portalD, 0, portalH / 2 + 0.24, portalZ, terracottaMat, cast, cast);
  // Crisp white corner pilasters & top cornice trim
  addBox(group, lib, 0.42, portalH + 0.15, portalD + 0.18, -portalW / 2, portalH / 2 + 0.26, portalZ, whiteMat);
  addBox(group, lib, 0.42, portalH + 0.15, portalD + 0.18, portalW / 2, portalH / 2 + 0.26, portalZ, whiteMat);
  addBox(group, lib, portalW + 0.65, 0.42, portalD + 0.45, 0, portalH + 0.36, portalZ, whiteMat, cast);

  // Grand central white-framed pointed horseshoe arch portal
  addBox(group, lib, 3.2, 4.45, 0.18, 0, 2.52, pFrontZ + 0.06, whiteMat);
  addBox(group, lib, 2.55, 3.65, 0.24, 0, 2.15, pFrontZ + 0.06, darkBrickMat);
  const mainArchGlass = new THREE.Mesh(lib.unitPlane, glassDarkMat);
  mainArchGlass.scale.set(1.95, 2.75, 1);
  mainArchGlass.position.set(0, 1.9, pFrontZ + 0.2);
  group.add(mainArchGlass);
  const mainArchRing = new THREE.Mesh(lib.torusHalf, whiteMat);
  mainArchRing.scale.set(1.38, 1.48, 0.38);
  mainArchRing.position.set(0, 3.2, pFrontZ + 0.22);
  group.add(mainArchRing);
  // Warm subtle inner entrance chandelier glow
  const innerGlow = new THREE.Mesh(
    lib.sphereLow,
    lib.getMat('icGlow', () => new THREE.MeshBasicMaterial({ color: '#fde68a' }))
  );
  innerGlow.scale.setScalar(0.28);
  innerGlow.position.set(0, 3.55, pFrontZ + 0.14);
  group.add(innerGlow);

  // Two smaller flanking side arches on portal facade
  for (const sx of [-portalW * 0.36, portalW * 0.36]) {
    addBox(group, lib, 1.15, 2.8, 0.16, sx, 1.68, pFrontZ + 0.05, whiteMat);
    const sg = new THREE.Mesh(lib.unitPlane, glassDarkMat);
    sg.scale.set(0.84, 2.15, 1);
    sg.position.set(sx, 1.55, pFrontZ + 0.14);
    group.add(sg);
    const sr = new THREE.Mesh(lib.torusHalf, whiteMat);
    sr.scale.set(0.48, 0.56, 0.2);
    sr.position.set(sx, 2.6, pFrontZ + 0.14);
    group.add(sr);
  }

  // Elongated forecourt reflecting pool channel + low flanking railings
  const poolLen = Math.max(1.8, bd / 2 - pFrontZ - 0.35);
  const poolZ = pFrontZ + poolLen / 2 + 0.2;
  addBox(group, lib, 1.55, 0.22, poolLen, 0, 0.35, poolZ, whiteMat);
  addBox(group, lib, 1.12, 0.24, poolLen - 0.32, 0, 0.36, poolZ, poolWaterMat);
  for (const rx of [-2.15, 2.15]) {
    addBox(group, lib, 0.08, 0.52, poolLen, rx, 0.5, poolZ, railMat);
  }

  // Dome Ensemble matching photo:
  // 1) Grand central white hemispherical dome with tall crescent finial
  const mainDomeR = 5.4;
  const mainDome = new THREE.Mesh(lib.domeHalf, whiteMat);
  mainDome.scale.set(mainDomeR, mainDomeR * 0.85, mainDomeR);
  mainDome.position.set(0, wingH + 0.65, mainZ - 0.6);
  mainDome.castShadow = cast;
  group.add(mainDome);
  addCyl(group, lib, 0.09, 2.2, 0, wingH + 0.65 + mainDomeR * 0.43 + 1.0, mainZ - 0.6, goldMat);

  // 2) Twin iconic golden-ochre octagonal minidome turrets above central portal corners
  for (const tx of [-portalW * 0.42, portalW * 0.42]) {
    const baseY = portalH + 0.58;
    addCyl(group, lib, 0.58, 1.55, tx, baseY + 0.72, pFrontZ - 0.65, terracottaMat, cast);
    addCyl(group, lib, 0.64, 0.16, tx, baseY + 1.52, pFrontZ - 0.65, whiteMat);
    const goldCupola = new THREE.Mesh(lib.domeHalf, goldMat);
    goldCupola.scale.set(1.2, 1.55, 1.2);
    goldCupola.position.set(tx, baseY + 1.56, pFrontZ - 0.65);
    group.add(goldCupola);
    addCyl(group, lib, 0.05, 0.95, tx, baseY + 2.75, pFrontZ - 0.65, goldMat);
  }

  // 3) Secondary white domes atop left & right gallery wings
  for (const dx of [-wingW * 0.34, wingW * 0.34]) {
    const sd = new THREE.Mesh(lib.domeHalfLow, whiteMat);
    sd.scale.set(2.9, 2.45, 2.9);
    sd.position.set(dx, wingH + 0.68, mainZ - 0.3);
    group.add(sd);
    addCyl(group, lib, 0.06, 1.15, dx, wingH + 2.38, mainZ - 0.3, goldMat);
  }

  // Helper to construct the iconic tall corner minaret (exact tiered silhouette from photo!)
  const addMonumentalMinaret = (mx: number, mz: number, scaleFactor = 1) => {
    const mg = new THREE.Group();
    mg.position.set(mx, 0.24, mz);
    mg.scale.setScalar(scaleFactor);

    // Wide square sandy-terracotta tower base
    const baseW = 2.65;
    const baseH = 6.9;
    addBox(mg, lib, baseW, baseH, baseW, 0, baseH / 2, 0, terracottaMat, cast, cast);
    // White trim bands on base
    addBox(mg, lib, baseW + 0.18, 0.28, baseW + 0.18, 0, 2.4, 0, whiteMat);
    addBox(mg, lib, baseW + 0.24, 0.32, baseW + 0.24, 0, baseH - 0.55, 0, whiteMat);
    // 3 narrow tall arched windows on front face
    for (const ox of [-0.68, 0, 0.68]) {
      const wg = new THREE.Mesh(lib.unitPlane, glassDarkMat);
      wg.scale.set(0.36, 2.25, 1);
      wg.position.set(ox, 4.35, baseW / 2 + 0.04);
      mg.add(wg);
    }
    // Crenellated corbeled square lower balcony
    addBox(mg, lib, baseW + 0.85, 0.48, baseW + 0.85, 0, baseH + 0.24, 0, darkBrickMat, cast);
    addBox(mg, lib, baseW + 0.95, 0.26, baseW + 0.95, 0, baseH + 0.58, 0, whiteMat);

    // White mid-shaft transition & lower balcony ring
    const shaft1Y = baseH + 0.7;
    addCyl(mg, lib, 0.88, 2.65, 0, shaft1Y + 1.32, 0, whiteMat, cast, true);
    addCyl(mg, lib, 1.24, 0.38, 0, shaft1Y + 2.75, 0, darkBrickMat);
    addCyl(mg, lib, 1.32, 0.22, 0, shaft1Y + 3.0, 0, whiteMat);

    // Tall ornate white-and-terracotta cylindrical upper shaft
    const shaft2Y = shaft1Y + 3.1;
    addCyl(mg, lib, 0.76, 4.15, 0, shaft2Y + 2.08, 0, minBandMat, cast, true);
    // Upper balcony gallery
    addCyl(mg, lib, 1.06, 0.34, 0, shaft2Y + 4.2, 0, terracottaMat);
    addCyl(mg, lib, 1.12, 0.18, 0, shaft2Y + 4.44, 0, whiteMat);

    // Slender upper neck + tapering golden spire + crescent finial
    const spireY = shaft2Y + 4.52;
    addCyl(mg, lib, 0.44, 1.35, 0, spireY + 0.68, 0, whiteMat, false, true);
    const spire = new THREE.Mesh(lib.cone4, goldMat);
    spire.scale.set(0.88, 2.85, 0.88);
    spire.position.set(0, spireY + 2.68, 0);
    mg.add(spire);
    addCyl(mg, lib, 0.05, 0.85, 0, spireY + 4.35, 0, goldMat);
    // Tiny crescent moon ring at apex
    const crescent = new THREE.Mesh(lib.torusHalf, goldMat);
    crescent.scale.set(0.28, 0.28, 0.15);
    crescent.rotation.z = Math.PI;
    crescent.position.set(0, spireY + 4.88, 0);
    mg.add(crescent);

    group.add(mg);
  };

  // 2 towering outer front corner minarets (matching photo frame!)
  addMonumentalMinaret(-bw / 2 + 1.15, frontZ + 0.75, 1.0);
  addMonumentalMinaret(bw / 2 - 1.15, frontZ + 0.75, 1.0);

  // 1 smaller rear-right secondary minaret for authentic layered skyline depth
  addMonumentalMinaret(wingW * 0.24, mainZ - wingD / 2 + 1.2, 0.62);

  // Subtle decorative potted palms flanking outer courtyard
  addPottedPlant(group, lib, -bw * 0.4, 0.24, pFrontZ + 0.85, 1.15);
  addPottedPlant(group, lib, bw * 0.4, 0.24, pFrontZ + 0.85, 1.15);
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

function buildRsudIndramayu(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Materials matching RSUD Indramayu — Paviliun Kidang Kencana reference photo
  const whiteAcpTex = lib.getTex('rsudWhiteAcp', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#eaedf0';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(100, 116, 139, 0.25)';
    g.lineWidth = 3;
    for (let x = 0; x <= 512; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 512);
      g.stroke();
    }
    for (let y = 0; y <= 512; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, ctx.maxAnisotropy);
    return t;
  });

  const blueWinTex = lib.getTex('rsudBlueGlass', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#5a94c9');
    grad.addColorStop(0.55, '#3b73a8');
    grad.addColorStop(1, '#1e4268');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    // Crisp sky reflection band
    g.fillStyle = 'rgba(219, 234, 254, 0.24)';
    g.beginPath();
    g.moveTo(20, 0);
    g.lineTo(110, 0);
    g.lineTo(48, 256);
    g.lineTo(0, 256);
    g.closePath();
    g.fill();
    g.strokeStyle = '#1e293b';
    g.lineWidth = 4;
    g.strokeRect(2, 2, 252, 252);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const towerGlassTex = lib.getTex('rsudTowerGlass', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#6ba4d6');
    grad.addColorStop(0.5, '#3a6ea5');
    grad.addColorStop(1, '#1c3e66');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 512);
    // Multi-level horizontal aluminum mullions + center vertical mullion
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(128, 0);
    g.lineTo(128, 512);
    g.stroke();
    for (let y = 0; y <= 512; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, ctx.maxAnisotropy);
    return t;
  });

  const rooftopLogoTex = lib.getTex('rsudRoofLogo', () => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 360;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 1024, 360);

    // Circular red emblem with stylized white cross-heart swoosh above text
    const ex = 560;
    const ey = 86;
    g.fillStyle = '#c81e2b';
    g.beginPath();
    g.arc(ex, ey, 68, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(ex + 8, ey - 2, 48, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#c81e2b';
    g.fillRect(ex - 16, ey - 10, 44, 16);
    g.fillRect(ex - 2, ey - 24, 16, 44);
    // Warm orange accent crescent
    g.strokeStyle = '#f97316';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(ex, ey, 58, 0.9, 3.6);
    g.stroke();

    // Raised 3D-style RSUD Indramayu lettering
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 132px "Barlow Condensed", "Arial Black", sans-serif';
    g.fillStyle = 'rgba(15, 23, 42, 0.45)';
    g.fillText('RSUD Indramayu', 516, 258);
    g.fillStyle = '#1e3a8a';
    g.fillText('RSUD Indramayu', 510, 250);
    g.strokeStyle = '#f8fafc';
    g.lineWidth = 6;
    g.strokeText('RSUD Indramayu', 510, 250);
    g.fillStyle = '#1d3c78';
    g.fillText('RSUD Indramayu', 510, 250);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, ctx.maxAnisotropy);
    return t;
  });

  const canopySignTex = lib.getTex('rsudCanopySign', () => {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#9c2028';
    g.fillRect(0, 0, 768, 128);
    g.fillStyle = '#ffffff';
    g.font = '900 58px "Barlow Condensed", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('PAVILIUN KIDANG KENCANA', 384, 66);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, ctx.maxAnisotropy);
    return t;
  });

  const whiteMat = lib.getMat('rsudWhiteAcpMat', () =>
    new THREE.MeshStandardMaterial({ map: whiteAcpTex, roughness: 0.56, metalness: 0.08 })
  );
  const redMat = lib.solidMat('#9c2028', 0.48, 0.14);
  const darkRedMat = lib.solidMat('#78151c', 0.55, 0.16);
  const glassMat = lib.getMat('rsudBlueGlassMat', () =>
    new THREE.MeshStandardMaterial({ map: blueWinTex, roughness: 0.18, metalness: 0.5 })
  );
  const towerGlassMat = lib.getMat('rsudTowerGlassMat', () =>
    new THREE.MeshStandardMaterial({ map: towerGlassTex, roughness: 0.16, metalness: 0.52 })
  );
  const lobbyGlassMat = lib.reflectiveGlassMat('#142c44');
  const plinthWhiteMat = lib.concreteMat('#e7e5e4');
  const orangeWingMat = lib.solidMat('#c25d33', 0.65, 0.08);
  const pavingMat = lib.getMat('rsudPaving', () =>
    new THREE.MeshStandardMaterial({ map: lib.concretePlinthTex.map, color: '#9ca3af', roughness: 0.9 })
  );

  // Paving-block ground apron inside plot
  addBox(group, lib, bw + 0.3, 0.14, bd + 0.3, 0, 0.07, 0, pavingMat, false, cast);

  // Main 3-story building mass recessed to keep porte-cochère strictly clear of pk_rsud!
  const mainD = bd * 0.72;
  const mainZ = -bd * 0.14;
  const frontZ = mainZ + mainD / 2;

  // Left Wing (3 bays wide)
  const leftW = bw * 0.34;
  const leftH = bh * 0.80;
  const leftX = -bw * 0.28;
  const leftD = mainD * 0.92;
  const leftZ = mainZ - 0.15;
  const leftFrontZ = leftZ + leftD / 2;
  addBox(group, lib, leftW, leftH, leftD, leftX, leftH / 2 + 0.14, leftZ, whiteMat, cast, cast);
  addBox(group, lib, leftW + 0.25, 0.42, leftD + 0.2, leftX, leftH + 0.32, leftZ, redMat);
  // Left wing 3 window bays on Floor 2 & Floor 3 + red spandrel bands below sills
  [leftH * 0.42, leftH * 0.74].forEach((wy) => {
    addBox(group, lib, leftW + 0.08, 0.34, 0.14, leftX, wy - 0.92, leftFrontZ + 0.06, redMat);
    [-leftW * 0.31, 0, leftW * 0.31].forEach((ox) => {
      addBox(group, lib, leftW * 0.24, 1.48, 0.08, leftX + ox, wy, leftFrontZ + 0.05, glassMat);
    });
  });

  // Right Wing (slightly taller, 2 wide glass bays per floor)
  const rightW = bw * 0.40;
  const rightH = bh * 0.88;
  const rightX = bw * 0.26;
  const rightD = mainD * 0.98;
  const rightZ = mainZ + 0.05;
  const rightFrontZ = rightZ + rightD / 2;
  addBox(group, lib, rightW, rightH, rightD, rightX, rightH / 2 + 0.14, rightZ, whiteMat, cast, cast);
  addBox(group, lib, rightW + 0.3, 0.56, rightD + 0.22, rightX, rightH + 0.34, rightZ, redMat, cast);
  // Ground floor dark tinted glass behind parking edge
  addBox(group, lib, rightW * 0.86, 2.35, 0.1, rightX, 1.32, rightFrontZ + 0.05, lobbyGlassMat);
  // Floor 2 & 3: 2 wide reflective blue glass bays + bold crimson spandrel stripes
  [rightH * 0.42, rightH * 0.74].forEach((wy) => {
    addBox(group, lib, rightW + 0.08, 0.42, 0.16, rightX, wy - 1.05, rightFrontZ + 0.07, redMat);
    [-rightW * 0.23, rightW * 0.23].forEach((ox) => {
      addBox(group, lib, rightW * 0.38, 1.72, 0.08, rightX + ox, wy, rightFrontZ + 0.05, glassMat);
    });
  });
  // White vertical center pilaster dividing the 2 right-wing bays
  addBox(group, lib, 0.38, rightH, 0.18, rightX, rightH / 2 + 0.14, rightFrontZ + 0.09, whiteMat);

  // Far-right warm terracotta secondary wing peek matching photo edge
  addBox(group, lib, bw * 0.14, bh * 0.46, mainD * 0.72, bw * 0.49 - 0.3, bh * 0.23 + 0.14, mainZ - 0.55, orangeWingMat, cast);

  // Central proud vertical curtain-wall stair tower framed in bold crimson red
  const towW = bw * 0.22;
  const towH = bh * 0.90;
  const towX = -bw * 0.03;
  const towZ = frontZ + 0.32;
  // Thick crimson portal surround
  addBox(group, lib, towW, towH + 0.35, 0.95, towX, (towH + 0.35) / 2 + 0.14, towZ - 0.28, redMat, cast, cast);
  // Tall blue mullioned glass curtain wall
  addBox(group, lib, towW - 0.85, towH - 0.7, 0.16, towX, towH / 2 + 0.18, towZ + 0.16, towerGlassMat);
  // Recessed glass double entrance doors at base
  addBox(group, lib, towW - 1.1, 2.25, 0.14, towX, 1.26, towZ + 0.14, lobbyGlassMat);

  // Projecting crimson-red Porte-Cochère Drop-Off Canopy ("PAVILIUN KIDANG KENCANA")
  const canW = bw * 0.54;
  const canX = -bw * 0.18;
  const canD = Math.min(2.25, bd - mainD - 0.1);
  const canY = 3.05;
  addBox(group, lib, canW, 0.92, canD, canX, canY, frontZ + canD / 2, redMat, cast, cast);
  addBox(group, lib, canW - 0.2, 0.1, canD - 0.15, canX, canY - 0.46, frontZ + canD / 2, darkRedMat);
  // Illuminated front canopy fascia sign
  const canSign = new THREE.Mesh(lib.unitPlane, lib.getMat('rsudCanSignMat', () =>
    new THREE.MeshStandardMaterial({
      map: canopySignTex,
      emissiveMap: canopySignTex,
      emissive: '#ffffff',
      emissiveIntensity: 0.3,
      roughness: 0.42,
    })
  ));
  canSign.scale.set(canW * 0.92, 0.78, 1);
  canSign.position.set(canX, canY + 0.02, frontZ + canD + 0.03);
  group.add(canSign);

  // Two stout crimson columns on clean white square stone plinth bases
  [canX - canW * 0.36, canX + canW * 0.26].forEach((px) => {
    const pz = frontZ + canD - 0.38;
    addBox(group, lib, 0.72, 0.56, 0.72, px, 0.42, pz, plinthWhiteMat, false, cast);
    addBox(group, lib, 0.54, canY - 0.98, 0.54, px, 0.7 + (canY - 0.98) / 2, pz, redMat, cast);
  });

  // Rooftop raised 3D RSUD Indramayu logo + emblem mounted above right wing
  const roofSign = new THREE.Mesh(lib.unitPlane, lib.getMat('rsudRoofLogoMat', () =>
    new THREE.MeshStandardMaterial({
      map: rooftopLogoTex,
      transparent: true,
      alphaTest: 0.18,
      emissiveMap: rooftopLogoTex,
      emissive: '#dbeafe',
      emissiveIntensity: 0.28,
      roughness: 0.32,
      side: THREE.DoubleSide,
    })
  ));
  roofSign.scale.set(rightW * 0.98, rightW * 0.98 * (360 / 1024), 1);
  roofSign.position.set(rightX, rightH + 1.58, frontZ + 0.08);
  group.add(roofSign);

  // Ornamental greenery shrub planter on right corner
  const foliageMat = lib.solidMat('#2d5e32', 0.85, 0.02);
  addCyl(group, lib, 0.1, 1.35, rightX + rightW * 0.28, 0.8, frontZ + 0.62, lib.solidMat('#5c4033', 0.9, 0.02));
  const crown = new THREE.Mesh(lib.sphereLow, foliageMat);
  crown.scale.set(1.8, 0.95, 1.3);
  crown.position.set(rightX + rightW * 0.28, 1.85, frontZ + 0.62);
  group.add(crown);
}

function buildRsMmIndramayu(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Materials matching RSU MM Kepandean Indramayu reference photo
  const whiteAcpTex = lib.getTex('rsmmWhiteAcp', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#dde3e8';
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = 'rgba(71, 85, 105, 0.34)';
    g.lineWidth = 3;
    for (let x = 0; x <= 512; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
    for (let y = 0; y <= 256; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const signTex = lib.getTex('rsmmFacadeSignTex', () => {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 384;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 768, 384);

    // Oval blue "MM" emblem with crisp white rim
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(384, 86, 98, 52, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1d4ed8';
    g.beginPath();
    g.ellipse(384, 86, 90, 44, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = 'bold 58px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('MM', 384, 90);

    // Hospital title lines centered underneath
    g.fillStyle = 'rgba(15, 23, 42, 0.35)';
    g.font = '900 44px Arial, sans-serif';
    g.fillText('RUMAH SAKIT UMUM MM', 387, 198);
    g.fillStyle = '#f8fafc';
    g.fillText('RUMAH SAKIT UMUM MM', 384, 195);

    g.font = '800 36px Arial, sans-serif';
    g.fillStyle = '#f8fafc';
    g.fillText('KEPANDEAN', 384, 256);
    g.fillText('INDRAMAYU', 384, 308);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, ctx.maxAnisotropy);
    return t;
  });

  const groundGlassTex = lib.getTex('rsmmGroundGlass', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#4a5562');
    grad.addColorStop(0.65, '#333d48');
    grad.addColorStop(1, '#64707d');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);
    // Frosted horizontal safety stripe (red/pink/blue) matching reference photo
    g.fillStyle = 'rgba(226, 232, 240, 0.52)';
    g.fillRect(0, 146, 512, 22);
    g.fillStyle = 'rgba(220, 38, 38, 0.52)';
    g.fillRect(0, 146, 512, 8);
    g.fillStyle = 'rgba(59, 130, 246, 0.46)';
    g.fillRect(0, 160, 512, 8);
    // Vertical aluminum mullions
    g.strokeStyle = '#d1d5db';
    g.lineWidth = 6;
    for (let x = 0; x <= 512; x += 128) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const upperGrilleTex = lib.getTex('rsmmUpperGrille', () => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#253129';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = 2;
    for (let x = 0; x < 128; x += 12) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 128);
      g.stroke();
    }
    for (let y = 0; y < 128; y += 22) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(128, y);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const limeMat = lib.solidMat('#8db62a', 0.56, 0.08);
  const blueMat = lib.solidMat('#1f6fd1', 0.46, 0.16);
  const redCapMat = lib.solidMat('#cb3237', 0.5, 0.12);
  const whiteAcpMat = lib.getMat('rsmmWhiteAcpMat', () =>
    new THREE.MeshStandardMaterial({ map: whiteAcpTex, roughness: 0.46, metalness: 0.12 })
  );
  const whiteMat = lib.solidMat('#eef2f6', 0.52, 0.1);
  const darkDoorMat = lib.solidMat('#333840', 0.48, 0.35);
  const silverMat = lib.metalMat('#cbd5e1', 0.35, 0.72);
  const winMat = lib.getMat('rsmmWinMat', () =>
    new THREE.MeshStandardMaterial({ map: groundGlassTex, roughness: 0.22, metalness: 0.42 })
  );
  const grilleMat = lib.getMat('rsmmGrilleMat', () =>
    new THREE.MeshStandardMaterial({ map: upperGrilleTex, roughness: 0.5 })
  );
  const ledStripMat = lib.emissiveMat('#4ade80', 1.1);
  const blueAwningMat = lib.metalMat('#1d4ed8', 0.44, 0.38);

  // Concrete apron slab strictly inside plot
  addBox(group, lib, bw + 0.26, 0.14, bd + 0.26, 0, 0.07, 0, lib.concreteMat('#b9b8b4'), false, cast);

  // Main 2-story clinical block recessed slightly inside plot for canopy & stanchion queue rail
  const mainD = bd * 0.76;
  const mainZ = -bd * 0.12;
  const frontZ = mainZ + mainD / 2;
  const lowerH = 3.95;
  const acpBandH = 1.65;
  const upperH = Math.max(2.6, bh - lowerH - acpBandH + 0.55);

  // Ground-floor light grey base
  addBox(group, lib, bw * 0.96, lowerH, mainD, 0, lowerH / 2 + 0.14, mainZ, lib.stuccoMat('#cfd4d8', 0.8), cast, cast);
  // Wide front ground-floor glazed panels with red/blue safety stripe
  addBox(group, lib, bw * 0.88, 2.35, 0.12, 0, 1.85, frontZ + 0.04, winMat);
  // Structural white columns separating window bays
  [-bw * 0.44, -bw * 0.18, bw * 0.18, bw * 0.44].forEach((cx) => {
    addBox(group, lib, 0.4, lowerH, 0.34, cx, lowerH / 2 + 0.14, frontZ + 0.12, whiteMat, cast);
  });
  // Centered dark glass double entrance doors + silver handles + glowing green LED strip + red mat
  addBox(group, lib, 2.1, 2.25, 0.18, 0, 1.32, frontZ + 0.1, darkDoorMat);
  addBox(group, lib, 0.08, 0.52, 0.08, -0.18, 1.32, frontZ + 0.22, silverMat);
  addBox(group, lib, 0.08, 0.52, 0.08, 0.18, 1.32, frontZ + 0.22, silverMat);
  addBox(group, lib, 1.5, 0.18, 0.12, 0, 2.55, frontZ + 0.18, ledStripMat);
  addBox(group, lib, 1.8, 0.04, 0.58, 0, 0.16, frontZ + 0.42, lib.solidMat('#9a3412', 0.9, 0.02));

  // Slim projecting royal-blue sloped canopy awning across the entire facade
  const awningD = Math.min(1.18, bd - mainD - 0.15);
  const aw = addBox(group, lib, bw * 0.98, 0.12, awningD, 0, 3.35, frontZ + awningD / 2, blueAwningMat, cast);
  aw.rotation.x = 0.08;

  // Mid-level bold white grid-paneled ACP band + royal-blue lower stripe
  const bandY = lowerH + acpBandH / 2 + 0.14;
  addBox(group, lib, bw * 0.98, acpBandH, mainD + 0.42, 0, bandY, mainZ + 0.18, whiteAcpMat, cast, cast);
  addBox(group, lib, bw * 0.99, 0.46, 0.18, 0, lowerH + 0.37, frontZ + 0.36, blueMat);

  // Upper vibrant lime-green 2nd-story facade
  const upBaseY = lowerH + acpBandH + 0.14;
  addBox(group, lib, bw * 0.96, upperH, mainD, 0, upBaseY + upperH / 2, mainZ, limeMat, cast, cast);
  // Royal-blue continuous horizontal accent stripe across lime-green upper wall
  addBox(group, lib, bw * 0.97, 0.42, 0.12, 0, upBaseY + upperH * 0.52, frontZ + 0.04, blueMat);
  // Thin crimson-red top roof coping strip
  addBox(group, lib, bw * 0.98, 0.32, mainD + 0.16, 0, upBaseY + upperH + 0.12, mainZ, redCapMat);

  // Recessed dark upper window grilles on left & right wings
  [-bw * 0.39, bw * 0.39].forEach((wx) => {
    addBox(group, lib, bw * 0.16, upperH * 0.62, 0.14, wx, upBaseY + upperH * 0.48, frontZ + 0.04, grilleMat);
    addBox(group, lib, 0.18, upperH * 0.65, 0.22, wx, upBaseY + upperH * 0.48, frontZ + 0.08, limeMat);
  });

  // Signature twin clusters of 4 white vertical protruding decorative fins flanking center signage
  [-bw * 0.24, bw * 0.24].forEach((clusterX) => {
    for (let i = 0; i < 4; i++) {
      const fx = clusterX + (i - 1.5) * 0.32;
      addBox(group, lib, 0.14, upperH + 0.85, 0.26, fx, upBaseY + upperH / 2 + 0.38, frontZ + 0.14, whiteMat, cast);
    }
  });

  // Centered oval blue "MM" emblem + white "RUMAH SAKIT UMUM MM KEPANDEAN INDRAMAYU" sign
  const signPlane = new THREE.Mesh(lib.unitPlane, lib.getMat('rsmmSignMat', () =>
    new THREE.MeshStandardMaterial({
      map: signTex,
      transparent: true,
      alphaTest: 0.16,
      emissiveMap: signTex,
      emissive: '#e0f2fe',
      emissiveIntensity: 0.22,
      roughness: 0.38,
    })
  ));
  signPlane.scale.set(bw * 0.44, upperH * 0.96, 1);
  signPlane.position.set(0, upBaseY + upperH * 0.48, frontZ + 0.15);
  group.add(signPlane);

  // Neat tiny potted plants flanking front doors
  const bushMat = lib.solidMat('#2f6a34', 0.86, 0.02);
  [-bw * 0.34, bw * 0.32, bw * 0.41].forEach((px) => {
    addCyl(group, lib, 0.16, 0.28, px, 0.28, frontZ + 0.45, lib.solidMat('#44403c', 0.9, 0.02));
    const bsh = new THREE.Mesh(lib.sphereLow, bushMat);
    bsh.scale.set(0.42, 0.45, 0.42);
    bsh.position.set(px, 0.6, frontZ + 0.45);
    group.add(bsh);
  });

  // White stanchion queue posts flanking front walkway (inside plot clearance)
  const postZ = Math.min(bd / 2 - 0.16, frontZ + 1.0);
  [-bw * 0.42, -bw * 0.18, bw * 0.18, bw * 0.42].forEach((px) => {
    addCyl(group, lib, 0.05, 0.78, px, 0.52, postZ, whiteMat);
  });
  // Horizontal top connecting bars on left and right stanchion segments
  addBox(group, lib, bw * 0.24, 0.05, 0.05, -bw * 0.30, 0.82, postZ, whiteMat);
  addBox(group, lib, bw * 0.24, 0.05, 0.05, bw * 0.30, 0.82, postZ, whiteMat);
}

function buildHospitalGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  if (b.id === 'b_rsud') {
    buildRsudIndramayu(group, b, lib, ctx);
    return;
  }
  if (b.id === 'b_rs_mm') {
    buildRsMmIndramayu(group, b, lib, ctx);
    return;
  }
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

function buildFitnessPlusIndramayu(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Mottled dark charcoal concrete texture matching Fitness Plus reference photo
  const darkConcreteTex = lib.getTex('fitplusConcrete', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#4b4e51';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 48; i++) {
      const rx = (i * 97) % 512;
      const ry = (i * 61) % 512;
      const r = 45 + (i % 4) * 28;
      const grad = g.createRadialGradient(rx, ry, 4, rx, ry, r);
      const bright = i % 2 === 0;
      grad.addColorStop(0, bright ? 'rgba(210, 214, 218, 0.14)' : 'rgba(20, 22, 24, 0.18)');
      grad.addColorStop(1, 'rgba(75, 78, 81, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 512, 512);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, ctx.maxAnisotropy);
    return t;
  });

  // Warm-lit modern gym glass interior with glowing geometric LED ceiling rectangles & equipment silhouettes
  const gymInteriorTex = lib.getTex('fitplusInterior', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d')!;
    const bg = g.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, '#3a322a');
    bg.addColorStop(0.55, '#2b2824');
    bg.addColorStop(1, '#181a1c');
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 256);

    // Warm glowing geometric ceiling LED square rings
    g.strokeStyle = '#fff7e6';
    g.lineWidth = 4;
    [
      [48, 24, 118, 26],
      [210, 28, 130, 24],
      [378, 22, 102, 28],
    ].forEach(([x, y, w, h]) => {
      g.strokeRect(x, y, w, h);
    });
    // Downlight glow dots
    g.fillStyle = '#fde68a';
    for (let x = 35; x < 500; x += 62) {
      g.beginPath();
      g.arc(x, 62, 4, 0, Math.PI * 2);
      g.fill();
    }
    // Silhouetted columns & gym rack / treadmill shapes
    g.fillStyle = '#15171a';
    g.fillRect(156, 0, 22, 256);
    g.fillRect(362, 0, 20, 256);
    // Machines & treadmills
    for (let x = 30; x < 490; x += 58) {
      g.fillRect(x, 148, 34, 108);
      g.fillRect(x + 6, 128, 10, 22);
    }
    // Warm lit reception sign hint on right bay
    g.fillStyle = 'rgba(224, 242, 254, 0.72)';
    g.fillRect(420, 126, 62, 34);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  // Glowing golden-yellow Fitness Plus shield monogram emblem
  const fpLogoTex = lib.getTex('fitplusShieldLogo', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 256, 256);
    // Soft yellow glow halo
    const glow = g.createRadialGradient(128, 128, 18, 128, 128, 118);
    glow.addColorStop(0, 'rgba(250, 204, 21, 0.78)');
    glow.addColorStop(0.55, 'rgba(234, 179, 8, 0.25)');
    glow.addColorStop(1, 'rgba(234, 179, 8, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, 256, 256);

    // Bold angular shield outline
    g.fillStyle = '#fde047';
    g.strokeStyle = '#ca8a04';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(54, 48);
    g.lineTo(202, 48);
    g.lineTo(188, 162);
    g.lineTo(128, 214);
    g.lineTo(68, 162);
    g.closePath();
    g.fill();
    g.stroke();

    // Inner dark cutout + bold "FP" monogram
    g.fillStyle = '#332e08';
    g.beginPath();
    g.moveTo(74, 68);
    g.lineTo(182, 68);
    g.lineTo(172, 152);
    g.lineTo(128, 190);
    g.lineTo(84, 152);
    g.closePath();
    g.fill();

    g.fillStyle = '#fef08a';
    g.font = '900 84px "Barlow Condensed", "Arial Black", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('FP', 128, 126);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const wallMat = lib.getMat('fitplusWallMat', () =>
    new THREE.MeshStandardMaterial({ map: darkConcreteTex, roughness: 0.78, metalness: 0.08 })
  );
  const pilasterMat = lib.solidMat('#2c3035', 0.72, 0.16);
  const yellowAlcoveMat = lib.getMat('fitplusAlcoveYellow', () =>
    new THREE.MeshStandardMaterial({
      color: '#a3a818',
      emissive: '#8f9412',
      emissiveIntensity: 0.42,
      roughness: 0.56,
      metalness: 0.12,
    })
  );
  const interiorMat = lib.getMat('fitplusIntMat', () =>
    new THREE.MeshStandardMaterial({
      map: gymInteriorTex,
      emissiveMap: gymInteriorTex,
      emissive: '#ffedd5',
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.25,
    })
  );
  const logoMat = lib.getMat('fitplusLogoMat', () =>
    new THREE.MeshStandardMaterial({
      map: fpLogoTex,
      transparent: true,
      alphaTest: 0.15,
      emissiveMap: fpLogoTex,
      emissive: '#facc15',
      emissiveIntensity: 1.0,
      roughness: 0.28,
    })
  );
  const warmLampMat = lib.emissiveMat('#ffedd5', 1.6);

  // Dark asphalt/concrete apron strictly inside plot
  addBox(group, lib, bw + 0.24, 0.14, bd + 0.24, 0, 0.07, 0, lib.concreteMat('#383b40'), false, cast);

  const mainD = bd * 0.76;
  const mainZ = -bd * 0.12;
  const frontZ = mainZ + mainD / 2;

  // Main matte dark concrete body (left 70%)
  const bodyW = bw * 0.70;
  const bodyX = -bw * 0.15;
  addBox(group, lib, bodyW, bh, mainD, bodyX, bh / 2 + 0.14, mainZ, wallMat, cast, cast);

  // Upper projecting slim roofline fascia + 4 warm wall-wash spotlights
  addBox(group, lib, bodyW + 0.28, 0.34, 0.75, bodyX, bh + 0.06, frontZ + 0.28, pilasterMat, cast);
  [-0.36, -0.14, 0.1, 0.34].forEach((f) => {
    addBox(group, lib, 0.22, 0.08, 0.18, bodyX + bodyW * f, bh - 0.12, frontZ + 0.56, warmLampMat);
  });

  // Vertical dark pilaster divider splitting main wall into 2 wide athletic bays
  addBox(group, lib, 0.34, bh, 0.42, bodyX, bh / 2 + 0.14, frontZ + 0.14, pilasterMat, cast);

  // Wide floor-to-ceiling backlit glass gym frontage (2 bays)
  addBox(group, lib, bodyW * 0.45, 2.75, 0.1, bodyX - bodyW * 0.24, 1.54, frontZ + 0.06, interiorMat);
  addBox(group, lib, bodyW * 0.45, 2.75, 0.1, bodyX + bodyW * 0.24, 1.54, frontZ + 0.06, interiorMat);

  // Low dark concrete planter box along left window w/ crisp upright snake-plant blades
  addBox(group, lib, bodyW * 0.46, 0.44, 0.48, bodyX - bodyW * 0.24, 0.36, frontZ + 0.28, pilasterMat);
  const leafMat = lib.solidMat('#3f6212', 0.78, 0.02);
  for (let i = 0; i < 9; i++) {
    const lx = bodyX - bodyW * 0.44 + (i / 8) * (bodyW * 0.4);
    const blade = addBox(group, lib, 0.08, 0.56 + (i % 2) * 0.18, 0.06, lx, 0.84, frontZ + 0.28, leafMat);
    blade.rotation.z = ((i % 3) - 1) * 0.16;
  }

  // Right side iconic projecting yellow-glow portal entrance box
  const portW = bw * 0.30;
  const portX = bw * 0.35;
  const portD = Math.min(1.65, bd - mainD - 0.1);
  const portH = bh * 0.94;
  // Dark outer backing block + narrow recessed side window slot
  addBox(group, lib, portW, portH, mainD * 0.96, portX, portH / 2 + 0.14, mainZ, pilasterMat, cast, cast);
  addBox(group, lib, 0.26, 1.05, 0.08, portX - portW / 2 + 0.2, portH * 0.65, frontZ + 0.04, lib.solidMat('#111827', 0.25, 0.5));
  // Lower entrance glass door bay
  addBox(group, lib, portW * 0.76, 2.55, 0.12, portX + 0.1, 1.42, frontZ + 0.08, interiorMat);
  // Protruding curved-style dark frame around upper illuminated yellow alcove
  const alcBaseY = 3.05;
  const alcH = portH - alcBaseY + 0.18;
  // Alcove glowing yellow back/sides/top recess
  addBox(group, lib, portW * 0.82, alcH - 0.35, 0.18, portX + 0.1, alcBaseY + alcH / 2, frontZ + 0.16, yellowAlcoveMat);
  // Projecting side cheek & top canopy frame housing the neon wash
  addBox(group, lib, 0.32, alcH, portD, portX - portW * 0.34, alcBaseY + alcH / 2, frontZ + portD / 2, pilasterMat, cast);
  addBox(group, lib, 0.32, alcH, portD, portX + portW * 0.44, alcBaseY + alcH / 2, frontZ + portD / 2, pilasterMat, cast);
  addBox(group, lib, portW * 0.86, 0.28, portD, portX + 0.06, alcBaseY + alcH - 0.12, frontZ + portD / 2, pilasterMat, cast);
  addBox(group, lib, portW * 0.86, 0.26, portD, portX + 0.06, alcBaseY + 0.06, frontZ + portD / 2, pilasterMat, cast);
  // Subtle yellow inner cheek liner panels
  addBox(group, lib, 0.08, alcH - 0.42, portD - 0.2, portX - portW * 0.20, alcBaseY + alcH / 2, frontZ + portD / 2, yellowAlcoveMat);
  addBox(group, lib, 0.08, alcH - 0.42, portD - 0.2, portX + portW * 0.30, alcBaseY + alcH / 2, frontZ + portD / 2, yellowAlcoveMat);
  // Glowing golden-yellow "FP" shield emblem centered inside the alcove
  const fpMesh = new THREE.Mesh(lib.unitPlane, logoMat);
  fpMesh.scale.set(1.85, 1.85, 1);
  fpMesh.position.set(portX + 0.06, alcBaseY + alcH * 0.52, frontZ + 0.42);
  group.add(fpMesh);
}

function buildNaturalFitnessIndramayu(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = b.height * ctx.scale;
  const cast = !ctx.isSoftwareGl;

  // Stacked grey-white natural stone side pillar cladding texture
  const stackedStoneTex = lib.getTex('naturaStackedStone', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#52565c';
    g.fillRect(0, 0, 256, 512);
    for (let row = 0; row < 28; row++) {
      const y = row * 18;
      const off = (row % 2) * 26;
      for (let col = -1; col < 6; col++) {
        const tone = ((row * 13 + col * 19) % 4);
        g.fillStyle = tone === 0 ? '#cbd5e1' : tone === 1 ? '#64748b' : tone === 2 ? '#334155' : '#94a3b8';
        g.fillRect(col * 52 + off + 2, y + 2, 48, 14);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1.5);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  // Upper 2nd-floor framed fitness poster window textures (dark slate + warm gold workout banners)
  const posterUpperLeftTex = lib.getTex('naturaUpperPosterL', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d')!;
    const bg = g.createLinearGradient(0, 0, 512, 256);
    bg.addColorStop(0, '#1f2937');
    bg.addColorStop(0.55, '#334155');
    bg.addColorStop(1, '#111827');
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 256);
    // Diagonal bright yellow accent lines matching photo
    g.strokeStyle = '#facc15';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(150, 256);
    g.lineTo(240, 0);
    g.moveTo(330, 256);
    g.lineTo(420, 0);
    g.stroke();
    // Stylized athletic silhouette accents
    g.fillStyle = 'rgba(253, 224, 71, 0.25)';
    g.beginPath();
    g.arc(92, 92, 32, 0, Math.PI * 2);
    g.arc(276, 86, 30, 0, Math.PI * 2);
    g.arc(430, 96, 28, 0, Math.PI * 2);
    g.fill();
    // Crisp banner title
    g.fillStyle = '#facc15';
    g.font = '900 42px "Barlow Condensed", Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('STRONG · ACTIVE · FIT', 256, 206);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const posterUpperRightTex = lib.getTex('naturaUpperPosterR', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d')!;
    const bg = g.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.6, '#1e293b');
    bg.addColorStop(1, '#334155');
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 256);
    // White diamond badge with Natural Fitness emblem in center
    g.fillStyle = '#f1f5f9';
    g.beginPath();
    g.moveTo(145, 118);
    g.lineTo(256, 62);
    g.lineTo(367, 118);
    g.lineTo(256, 174);
    g.closePath();
    g.fill();
    g.fillStyle = '#a3be12';
    g.beginPath();
    g.arc(256, 108, 22, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1f2937';
    g.font = '900 24px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('NATURAL', 256, 146);
    g.font = 'bold 18px Arial, sans-serif';
    g.fillText('FITNESS', 256, 166);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const frostedDoorTex = lib.getTex('naturaDoorLogo', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 384;
    const g = c.getContext('2d')!;
    g.fillStyle = '#dce4e8';
    g.fillRect(0, 0, 256, 384);
    // Lower dark blue-teal fitness graphic wave
    g.fillStyle = '#1e3a5f';
    g.beginPath();
    g.moveTo(0, 250);
    g.lineTo(256, 210);
    g.lineTo(256, 384);
    g.lineTo(0, 384);
    g.closePath();
    g.fill();
    // Yellow-green stylized twin leaf/barbell icon
    g.fillStyle = '#b4cc18';
    g.beginPath();
    g.arc(106, 134, 24, 0, Math.PI * 2);
    g.arc(150, 134, 24, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1e293b';
    g.font = '900 32px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('NATURAL', 128, 92);
    g.fillText('FITNESS', 128, 192);
    g.fillStyle = '#fef08a';
    g.font = 'bold 18px Arial, sans-serif';
    g.fillText('GYM · POWER', 128, 305);
    g.fillText('ACTIVITY', 128, 332);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  const fasciaGreyMat = lib.solidMat('#9ba4ae', 0.62, 0.14);
  const darkCharcoalMat = lib.solidMat('#42454a', 0.78, 0.08);
  const navyDoorMat = lib.solidMat('#1e3a8a', 0.42, 0.32);
  const yellowPillarMat = lib.solidMat('#eab308', 0.46, 0.12);
  const redAccentMat = lib.solidMat('#9e2329', 0.5, 0.14);
  const blackFrameMat = lib.solidMat('#181a1f', 0.45, 0.38);
  const stoneMat = lib.getMat('naturaStoneMat', () =>
    new THREE.MeshStandardMaterial({ map: stackedStoneTex, roughness: 0.85, metalness: 0.05 })
  );
  const doorTexMat = lib.getMat('naturaDoorMat', () =>
    new THREE.MeshStandardMaterial({ map: frostedDoorTex, roughness: 0.32, metalness: 0.18 })
  );

  // Paved sidewalk apron inside plot
  addBox(group, lib, bw + 0.24, 0.14, bd + 0.24, 0, 0.07, 0, lib.concreteMat('#cbd0d5'), false, cast);

  const mainD = bd * 0.82;
  const mainZ = -bd * 0.09;
  const frontZ = mainZ + mainD / 2;
  const groundH = 3.15;
  const bandH = 1.05;
  const upperH = Math.max(2.35, bh - groundH - bandH + 0.45);

  // Ground floor shell (left bay red, right bay charcoal plaster)
  addBox(group, lib, bw * 0.46, groundH, mainD, -bw * 0.24, groundH / 2 + 0.14, mainZ, redAccentMat, cast, cast);
  addBox(group, lib, bw * 0.46, groundH, mainD, bw * 0.22, groundH / 2 + 0.14, mainZ, darkCharcoalMat, cast, cast);
  // Textured stacked grey-white natural stone right corner pier
  addBox(group, lib, bw * 0.08, groundH + bandH + upperH, mainD * 0.98, bw * 0.46, (groundH + bandH + upperH) / 2 + 0.14, mainZ, stoneMat, cast);

  // Signature bright yellow vertical columns framing the left entrance bay
  addBox(group, lib, 0.36, groundH, 0.34, -bw * 0.44, groundH / 2 + 0.14, frontZ + 0.12, yellowPillarMat, cast);
  addBox(group, lib, 0.42, groundH, 0.38, -bw * 0.02, groundH / 2 + 0.14, frontZ + 0.14, yellowPillarMat, cast);

  // Left entrance: thick royal-navy portal frame + frosted Natural Fitness double doors
  const leftDoorX = -bw * 0.24;
  addBox(group, lib, bw * 0.28, 2.55, 0.28, leftDoorX, 1.42, frontZ + 0.1, navyDoorMat, cast);
  addBox(group, lib, bw * 0.22, 2.25, 0.1, leftDoorX, 1.28, frontZ + 0.22, doorTexMat);

  // Right entrance: thick royal-navy portal frame + frosted Natural Fitness glass doors
  const rightDoorX = bw * 0.18;
  addBox(group, lib, bw * 0.26, 2.45, 0.26, rightDoorX, 1.36, frontZ + 0.08, navyDoorMat, cast);
  addBox(group, lib, bw * 0.20, 2.15, 0.1, rightDoorX, 1.22, frontZ + 0.18, doorTexMat);

  // Stepped mid-level light-grey protruding fascia divider band
  const bandY = groundH + bandH / 2 + 0.14;
  addBox(group, lib, bw * 0.47, bandH, mainD + 0.65, -bw * 0.24, bandY, mainZ + 0.28, fasciaGreyMat, cast, cast);
  addBox(group, lib, bw * 0.46, bandH - 0.12, mainD + 0.48, bw * 0.22, bandY - 0.06, mainZ + 0.2, fasciaGreyMat, cast, cast);
  // Subtle dark soffit vent slots under grey band
  addBox(group, lib, bw * 0.22, 0.1, 0.16, -bw * 0.24, groundH + 0.14, frontZ + 0.36, blackFrameMat);
  addBox(group, lib, bw * 0.22, 0.1, 0.16, bw * 0.22, groundH + 0.14, frontZ + 0.28, blackFrameMat);

  // 2nd Floor: Large black-framed workout poster glass bays
  const upBaseY = groundH + bandH + 0.14;
  addBox(group, lib, bw * 0.90, upperH, mainD, -bw * 0.03, upBaseY + upperH / 2, mainZ, blackFrameMat, cast, cast);
  const pLeft = new THREE.Mesh(lib.unitPlane, lib.getMat('naturaPostLMat', () =>
    new THREE.MeshStandardMaterial({ map: posterUpperLeftTex, roughness: 0.28, metalness: 0.25 })
  ));
  pLeft.scale.set(bw * 0.43, upperH - 0.32, 1);
  pLeft.position.set(-bw * 0.24, upBaseY + upperH / 2, frontZ + 0.06);
  const pRight = new THREE.Mesh(lib.unitPlane, lib.getMat('naturaPostRMat', () =>
    new THREE.MeshStandardMaterial({ map: posterUpperRightTex, roughness: 0.28, metalness: 0.25 })
  ));
  pRight.scale.set(bw * 0.42, upperH - 0.32, 1);
  pRight.position.set(bw * 0.21, upBaseY + upperH / 2, frontZ + 0.06);
  group.add(pLeft, pRight);

  // Small ornate green bench tucked outside right lower entrance inside plot
  addBox(group, lib, 1.35, 0.42, 0.42, bw * 0.34, 0.36, frontZ + 0.42, lib.solidMat('#22c55e', 0.65, 0.15));
  addBox(group, lib, 1.35, 0.45, 0.08, bw * 0.34, 0.72, frontZ + 0.25, lib.solidMat('#15803d', 0.65, 0.15));
}

function buildGymGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  if (b.id === 'b_gym_fitplus') {
    buildFitnessPlusIndramayu(group, b, lib, ctx);
    return;
  }
  if (b.id === 'b_gym_natura') {
    buildNaturalFitnessIndramayu(group, b, lib, ctx);
    return;
  }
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

function createKaraokeCanvasTex(
  lib: BuildingAssetLibrary,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  return lib.getTex(key, () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    draw(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  });
}

function getRainbowStripTex(lib: BuildingAssetLibrary): THREE.CanvasTexture {
  return createKaraokeCanvasTex(lib, 'kar_rainbow_rgb', 512, 32, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0.0, '#ff2d55');
    g.addColorStop(0.18, '#f97316');
    g.addColorStop(0.34, '#facc15');
    g.addColorStop(0.52, '#22c55e');
    g.addColorStop(0.7, '#06b6d4');
    g.addColorStop(0.86, '#6366f1');
    g.addColorStop(1.0, '#e879f9');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function getMusicalNoteTex(
  lib: BuildingAssetLibrary,
  key: string,
  symbol: string,
  glowColor: string,
  coreColor: string
): THREE.CanvasTexture {
  return createKaraokeCanvasTex(lib, key, 160, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 116px sans-serif';
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 18;
    ctx.fillStyle = glowColor;
    ctx.fillText(symbol, w / 2, h / 2 + 4);
    ctx.shadowBlur = 6;
    ctx.fillStyle = coreColor;
    ctx.fillText(symbol, w / 2, h / 2 + 4);
    ctx.restore();
  });
}

function getDarkStoneTex(lib: BuildingAssetLibrary): THREE.CanvasTexture {
  return createKaraokeCanvasTex(lib, 'kar_mm_dark_stone', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2d3138';
    ctx.fillRect(0, 0, w, h);
    const rows = 8;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 32;
      for (let x = -32; x < w + 32; x += 64) {
        const shade = 38 + ((r * 17 + Math.abs(x) * 7) % 24);
        ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 6})`;
        ctx.fillRect(x + offset + 2, r * rh + 2, 60, rh - 4);
      }
    }
    // Subtle speckle grain
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 180; i++) {
      ctx.fillRect((i * 73) % w, (i * 137) % h, 2, 2);
    }
  });
}

function getPurpleAcpTex(lib: BuildingAssetLibrary): THREE.CanvasTexture {
  return createKaraokeCanvasTex(lib, 'kar_achils_acp', 256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3b1c73');
    grad.addColorStop(0.55, '#2b1b63');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Horizontal composite panel grid seams
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 3;
    for (let y = 0; y <= h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.16)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  });
}

function buildMmKaraokeFacade(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = Math.max(b.height * ctx.scale, 7.2);
  const fz = bd * 0.5;

  const bodyMat = lib.getMat('karMmBody', () =>
    new THREE.MeshStandardMaterial({ color: '#1f242e', roughness: 0.55, metalness: 0.35 })
  );
  const crownMat = lib.getMat('karMmCrown', () =>
    new THREE.MeshStandardMaterial({ color: '#2b323d', roughness: 0.38, metalness: 0.65 })
  );
  const goldSlatMat = lib.getMat('karMmGoldSlat', () =>
    new THREE.MeshStandardMaterial({ color: '#dfb020', roughness: 0.32, metalness: 0.62 })
  );
  const goldTrimMat = lib.getMat('karMmGoldTrim', () =>
    new THREE.MeshStandardMaterial({ color: '#c49014', roughness: 0.28, metalness: 0.72 })
  );
  const recessMat = lib.getMat('karMmRecess', () =>
    new THREE.MeshStandardMaterial({ color: '#29200e', roughness: 0.78, metalness: 0.18 })
  );
  const stoneTex = getDarkStoneTex(lib);
  const stoneMat = lib.getMat('karMmStone', () =>
    new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.88, metalness: 0.08 })
  );
  const blackFrameMat = lib.getMat('karMmBlackFrame', () =>
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.38, metalness: 0.68 })
  );
  const tintedGlassMat = lib.getMat('karMmTintedGlass', () =>
    new THREE.MeshPhysicalMaterial({
      color: '#1e3a4c',
      roughness: 0.12,
      metalness: 0.22,
      transparent: true,
      opacity: 0.76,
    })
  );
  const canopyGlassMat = lib.getMat('karMmCanopyGlass', () =>
    new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      roughness: 0.14,
      metalness: 0.15,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    })
  );
  const warmLobbyGlow = lib.getMat('karMmLobbyGlow', () =>
    new THREE.MeshBasicMaterial({ color: '#fef08a' })
  );
  const chromeMat = lib.getMat('karChrome', () =>
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.22, metalness: 0.85 })
  );
  const stepMat = lib.getMat('karStepConcrete', () =>
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85, metalness: 0.05 })
  );

  // Main boxy commercial shell
  const body = new THREE.Mesh(lib.unitBox, bodyMat);
  body.scale.set(bw, bh, bd);
  body.position.set(0, bh / 2, 0);
  body.castShadow = !ctx.isSoftwareGl;
  body.receiveShadow = !ctx.isSoftwareGl;
  group.add(body);

  // Metallic dark gray upper crown & cornice overhang
  const crown = new THREE.Mesh(lib.unitBox, crownMat);
  crown.scale.set(bw + 0.34, 0.86, bd + 0.34);
  crown.position.set(0, bh + 0.32, 0.06);
  crown.castShadow = !ctx.isSoftwareGl;
  const crownLip = new THREE.Mesh(lib.unitBox, blackFrameMat);
  crownLip.scale.set(bw + 0.52, 0.16, bd + 0.52);
  crownLip.position.set(0, bh + 0.78, 0.08);
  const crownGoldLed = new THREE.Mesh(lib.unitBox, warmLobbyGlow);
  crownGoldLed.scale.set(bw + 0.38, 0.08, 0.08);
  crownGoldLed.position.set(0, bh - 0.12, fz + 0.18);
  group.add(crown, crownLip, crownGoldLed);

  // Upper facade dark backing + bold gold/mustard-yellow vertical slatted louvers
  const upperY0 = 2.85;
  const upperH = bh - upperY0 - 0.18;
  const upperCy = upperY0 + upperH / 2;
  const backing = new THREE.Mesh(lib.unitBox, recessMat);
  backing.scale.set(bw - 0.16, upperH, 0.16);
  backing.position.set(0, upperCy, fz + 0.04);
  group.add(backing);

  const slatBandTop = new THREE.Mesh(lib.unitBox, goldTrimMat);
  slatBandTop.scale.set(bw + 0.18, 0.22, 0.34);
  slatBandTop.position.set(0, bh - 0.14, fz + 0.14);
  const slatBandBot = slatBandTop.clone();
  slatBandBot.position.y = upperY0;
  group.add(slatBandTop, slatBandBot);

  const slatCount = 26;
  const slatSpan = bw - 0.44;
  for (let i = 0; i < slatCount; i++) {
    const sx = -slatSpan / 2 + (slatSpan / (slatCount - 1)) * i;
    const slat = new THREE.Mesh(lib.unitBox, goldSlatMat);
    slat.scale.set(0.16, upperH - 0.12, 0.24);
    slat.position.set(sx, upperCy, fz + 0.18);
    group.add(slat);
  }
  // Subtle wrap-around corner slats on left & right sides
  [-1, 1].forEach((side) => {
    for (let j = 0; j < 4; j++) {
      const sz = fz - 0.32 - j * 0.46;
      const sideSlat = new THREE.Mesh(lib.unitBox, goldSlatMat);
      sideSlat.scale.set(0.22, upperH - 0.12, 0.16);
      sideSlat.position.set(side * (bw * 0.5 + 0.08), upperCy, sz);
      group.add(sideSlat);
    }
  });

  // Centered raised 3D-style signboard ("MM KARAOKE" bold dark lettering on gold panel)
  const mmSignTex = createKaraokeCanvasTex(lib, 'kar_mm_sign_tex', 640, 176, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fde047');
    g.addColorStop(0.5, '#e5b31a');
    g.addColorStop(1, '#ca920a');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#18181b';
    c.lineWidth = 10;
    c.strokeRect(10, 10, w - 20, h - 20);
    // Subtle top sheen
    c.fillStyle = 'rgba(255,255,255,0.22)';
    c.fillRect(16, 16, w - 32, 24);
    // Raised 3D-style dark text shadow + bold black lettering
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 72px sans-serif';
    c.fillStyle = 'rgba(255,255,255,0.38)';
    c.fillText('MM KARAOKE', w / 2 + 2, 78);
    c.fillStyle = '#0f172a';
    c.fillText('MM KARAOKE', w / 2, 74);
    c.fillStyle = '#1e293b';
    c.font = '800 22px sans-serif';
    c.fillText('GRAND EXECUTIVE & FAMILY LOUNGE', w / 2, 134);
  });
  const signW = Math.min(bw * 0.72, 7.2);
  const signH = 1.9;
  const signFrame = new THREE.Mesh(lib.unitBox, blackFrameMat);
  signFrame.scale.set(signW + 0.28, signH + 0.28, 0.34);
  signFrame.position.set(0, upperCy + 0.15, fz + 0.42);
  signFrame.castShadow = !ctx.isSoftwareGl;
  const signFace = new THREE.Mesh(
    lib.unitPlane,
    lib.getMat('karMmSignFace', () => new THREE.MeshBasicMaterial({ map: mmSignTex }))
  );
  signFace.scale.set(signW, signH, 1);
  signFace.position.set(0, upperCy + 0.15, fz + 0.6);
  group.add(signFrame, signFace);

  // Ground floor dark stone-textured side pillars flanking entrance bay
  const pillarW = 1.65;
  [-1, 1].forEach((side) => {
    const px = side * (bw * 0.5 - pillarW * 0.5 - 0.08);
    const pillar = new THREE.Mesh(lib.unitBox, stoneMat);
    pillar.scale.set(pillarW, upperY0, 0.62);
    pillar.position.set(px, upperY0 / 2, fz + 0.26);
    pillar.castShadow = !ctx.isSoftwareGl;
    const cap = new THREE.Mesh(lib.unitBox, goldTrimMat);
    cap.scale.set(pillarW + 0.1, 0.12, 0.68);
    cap.position.set(px, upperY0 - 0.06, fz + 0.26);
    const base = new THREE.Mesh(lib.unitBox, blackFrameMat);
    base.scale.set(pillarW + 0.08, 0.24, 0.68);
    base.position.set(px, 0.12, fz + 0.26);
    group.add(pillar, cap, base);
  });

  // Ground floor warm lobby backing + wide tinted glass double doors
  const doorBayW = Math.min(bw - pillarW * 2 - 0.4, 6.2);
  const doorH = 2.45;
  const lobbyGlow = new THREE.Mesh(lib.unitBox, warmLobbyGlow);
  lobbyGlow.scale.set(doorBayW - 0.2, doorH - 0.15, 0.08);
  lobbyGlow.position.set(0, doorH / 2 + 0.08, fz - 0.02);
  const glassWall = new THREE.Mesh(lib.unitBox, tintedGlassMat);
  glassWall.scale.set(doorBayW, doorH, 0.1);
  glassWall.position.set(0, doorH / 2 + 0.08, fz + 0.14);
  group.add(lobbyGlow, glassWall);

  // Door frame & mullions
  const topMull = new THREE.Mesh(lib.unitBox, blackFrameMat);
  topMull.scale.set(doorBayW + 0.14, 0.14, 0.22);
  topMull.position.set(0, doorH + 0.1, fz + 0.18);
  const midMull = new THREE.Mesh(lib.unitBox, blackFrameMat);
  midMull.scale.set(0.1, doorH, 0.22);
  midMull.position.set(0, doorH / 2 + 0.08, fz + 0.18);
  [-1, 1].forEach((side) => {
    const outerMull = midMull.clone();
    outerMull.position.x = side * (doorBayW * 0.5);
    const innerMull = midMull.clone();
    innerMull.position.x = side * (doorBayW * 0.22);
    const handle = new THREE.Mesh(lib.cyl8, chromeMat);
    handle.scale.set(0.055, 0.72, 0.055);
    handle.position.set(side * 0.18, 1.15, fz + 0.26);
    group.add(outerMull, innerMull, handle);
  });
  group.add(topMull, midMull);

  // Sleek black-framed glass canopy extending over front entrance
  const canopyW = doorBayW + 1.6;
  const canopyD = 1.65;
  const canopyY = doorH + 0.36;
  const canopyGlass = new THREE.Mesh(lib.unitBox, canopyGlassMat);
  canopyGlass.scale.set(canopyW - 0.16, 0.07, canopyD - 0.14);
  canopyGlass.position.set(0, canopyY, fz + canopyD / 2 + 0.08);
  const cFront = new THREE.Mesh(lib.unitBox, blackFrameMat);
  cFront.scale.set(canopyW, 0.14, 0.14);
  cFront.position.set(0, canopyY, fz + canopyD + 0.06);
  const cBack = cFront.clone();
  cBack.position.z = fz + 0.1;
  group.add(canopyGlass, cFront, cBack);
  [-1, 0, 1].forEach((idx) => {
    const rib = new THREE.Mesh(lib.unitBox, blackFrameMat);
    rib.scale.set(0.11, 0.13, canopyD);
    rib.position.set(idx * (canopyW * 0.46), canopyY, fz + canopyD / 2 + 0.08);
    group.add(rib);
    if (idx !== 0) {
      const rod = new THREE.Mesh(lib.cyl8, chromeMat);
      rod.scale.set(0.04, 1.38, 0.04);
      rod.position.set(idx * (canopyW * 0.44), canopyY + 0.48, fz + canopyD * 0.56);
      rod.rotation.x = 0.72;
      group.add(rod);
    }
  });
  // Recessed entrance step
  const step = new THREE.Mesh(lib.unitBox, stepMat);
  step.scale.set(canopyW + 0.4, 0.16, canopyD + 0.25);
  step.position.set(0, 0.08, fz + canopyD / 2 + 0.04);
  step.receiveShadow = !ctx.isSoftwareGl;
  group.add(step);
}

function buildAchilsKaraokeFacade(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = Math.max(b.height * ctx.scale, 8.2);
  const fz = bd * 0.5;

  const acpTex = getPurpleAcpTex(lib);
  const acpMat = lib.getMat('karAchilsAcp', () =>
    new THREE.MeshStandardMaterial({ map: acpTex, roughness: 0.36, metalness: 0.42 })
  );
  const darkSideMat = lib.getMat('karAchilsSide', () =>
    new THREE.MeshStandardMaterial({ color: '#1b163c', roughness: 0.52, metalness: 0.32 })
  );
  const recessBlackMat = lib.getMat('karAchilsRecess', () =>
    new THREE.MeshStandardMaterial({ color: '#0c0a18', roughness: 0.82, metalness: 0.16 })
  );
  const frameMat = lib.getMat('karAchilsFrame', () =>
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.4, metalness: 0.65 })
  );
  const neonRed = lib.getMat('karNeonRed', () => new THREE.MeshBasicMaterial({ color: '#ff2d55' }));
  const neonBlue = lib.getMat('karNeonBlue', () => new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const neonMagenta = lib.getMat('karNeonMagenta', () => new THREE.MeshBasicMaterial({ color: '#e879f9' }));
  const bulbWarm = lib.getMat('karWarmBulb', () => new THREE.MeshBasicMaterial({ color: '#fde68a' }));
  const warmGlass = lib.getMat('karAchilsWarmGlass', () =>
    new THREE.MeshPhysicalMaterial({
      color: '#fef3c7',
      emissive: '#d97706',
      emissiveIntensity: 0.38,
      roughness: 0.14,
      transparent: true,
      opacity: 0.82,
    })
  );
  const stepMat = lib.getMat('karStepConcrete', () =>
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85, metalness: 0.05 })
  );

  // Tall multi-story deep purple / navy-blue ACP tower body
  const body = new THREE.Mesh(lib.unitBox, darkSideMat);
  body.scale.set(bw, bh, bd);
  body.position.set(0, bh / 2, 0);
  body.castShadow = !ctx.isSoftwareGl;
  body.receiveShadow = !ctx.isSoftwareGl;
  group.add(body);

  // Front ACP cladding panel with crisp composite grid seams
  const acpFront = new THREE.Mesh(lib.unitBox, acpMat);
  acpFront.scale.set(bw + 0.08, bh, 0.24);
  acpFront.position.set(0, bh / 2, fz + 0.06);
  group.add(acpFront);

  // Parapet coping + side architectural fins
  const roofTrim = new THREE.Mesh(lib.unitBox, frameMat);
  roofTrim.scale.set(bw + 0.28, 0.24, bd + 0.24);
  roofTrim.position.set(0, bh + 0.12, 0.04);
  group.add(roofTrim);
  [-1, 1].forEach((side) => {
    const fin = new THREE.Mesh(lib.unitBox, frameMat);
    fin.scale.set(0.22, bh, 0.44);
    fin.position.set(side * (bw * 0.5 + 0.04), bh / 2, fz + 0.12);
    group.add(fin);
  });

  // Left-side architectural geometric diagonal lattice cut-out glowing with Red, Blue & Magenta LED strips!
  const latW = bw * 0.34;
  const latH = bh - 2.95;
  const latX = -bw * 0.5 + latW * 0.5 + 0.36;
  const latCy = 2.75 + latH / 2;

  const latBack = new THREE.Mesh(lib.unitBox, recessBlackMat);
  latBack.scale.set(latW, latH, 0.18);
  latBack.position.set(latX, latCy, fz + 0.19);
  group.add(latBack);

  // Perimeter border of lattice frame
  const latBorderT = new THREE.Mesh(lib.unitBox, frameMat);
  latBorderT.scale.set(latW + 0.2, 0.18, 0.32);
  latBorderT.position.set(latX, latCy + latH / 2, fz + 0.26);
  const latBorderB = latBorderT.clone();
  latBorderB.position.y = latCy - latH / 2;
  const latBorderL = new THREE.Mesh(lib.unitBox, frameMat);
  latBorderL.scale.set(0.18, latH, 0.32);
  latBorderL.position.set(latX - latW / 2, latCy, fz + 0.26);
  const latBorderR = latBorderL.clone();
  latBorderR.position.x = latX + latW / 2;
  group.add(latBorderT, latBorderB, latBorderL, latBorderR);

  // Diagonal lattice bars & alternating Red / Blue / Magenta neon LED strips
  const neonPalette = [neonRed, neonBlue, neonMagenta];
  const diagLen = Math.hypot(latW - 0.2, (latH - 0.4) / 3);
  for (let row = 0; row < 3; row++) {
    const ry = latCy - latH * 0.32 + row * (latH * 0.32);
    const nMat = neonPalette[row % 3];
    const barA = new THREE.Mesh(lib.unitBox, frameMat);
    barA.scale.set(diagLen, 0.16, 0.2);
    barA.position.set(latX, ry, fz + 0.28);
    barA.rotation.z = 0.46;
    const ledA = new THREE.Mesh(lib.unitBox, nMat);
    ledA.scale.set(diagLen - 0.12, 0.08, 0.08);
    ledA.position.set(latX, ry, fz + 0.38);
    ledA.rotation.z = 0.46;

    const barB = barA.clone();
    barB.rotation.z = -0.46;
    const ledB = new THREE.Mesh(lib.unitBox, neonPalette[(row + 1) % 3]);
    ledB.scale.set(diagLen - 0.12, 0.08, 0.08);
    ledB.position.set(latX, ry, fz + 0.38);
    ledB.rotation.z = -0.46;
    group.add(barA, ledA, barB, ledB);
  }

  // Bright yellow/cyan glowing canvas signage ("ACHILS KARAOKE") centered high on facade
  const achilsSignTex = createKaraokeCanvasTex(lib, 'kar_achils_sign_tex', 640, 180, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#1e1040');
    g.addColorStop(1, '#0c1638');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    // Double neon border (cyan outer, yellow inner)
    c.strokeStyle = '#22d3ee';
    c.lineWidth = 10;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.strokeStyle = '#facc15';
    c.lineWidth = 4;
    c.strokeRect(20, 20, w - 40, h - 40);
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 72px sans-serif';
    c.shadowColor = '#facc15';
    c.shadowBlur = 14;
    c.fillStyle = '#fde047';
    c.fillText('ACHILS', w / 2, 68);
    c.shadowColor = '#22d3ee';
    c.shadowBlur = 12;
    c.font = '800 38px sans-serif';
    c.fillStyle = '#67e8f9';
    c.fillText('KARAOKE', w / 2, 128);
    c.restore();
  });
  const signW = Math.min(bw * 0.56, 6.1);
  const signH = 1.95;
  const signX = bw * 0.16;
  const signY = bh - 1.55;
  const signBox = new THREE.Mesh(lib.unitBox, frameMat);
  signBox.scale.set(signW + 0.2, signH + 0.2, 0.3);
  signBox.position.set(signX, signY, fz + 0.34);
  const signFace = new THREE.Mesh(
    lib.unitPlane,
    lib.getMat('karAchilsSignFace', () => new THREE.MeshBasicMaterial({ map: achilsSignTex }))
  );
  signFace.scale.set(signW, signH, 1);
  signFace.position.set(signX, signY, fz + 0.51);
  group.add(signBox, signFace);

  // Subtle horizontal cyan & magenta accent strips under the main sign
  const acpCyan = new THREE.Mesh(lib.unitBox, neonBlue);
  acpCyan.scale.set(signW + 0.1, 0.08, 0.08);
  acpCyan.position.set(signX, signY - signH * 0.5 - 0.36, fz + 0.24);
  const acpMag = new THREE.Mesh(lib.unitBox, neonMagenta);
  acpMag.scale.set(signW - 0.8, 0.08, 0.08);
  acpMag.position.set(signX, signY - signH * 0.5 - 0.58, fz + 0.24);
  group.add(acpCyan, acpMag);

  // Ground floor warm-lit glass lobby doors + small awning
  const lobbyW = bw - 1.8;
  const doorH = 2.35;
  const lobbyGlass = new THREE.Mesh(lib.unitBox, warmGlass);
  lobbyGlass.scale.set(lobbyW, doorH, 0.12);
  lobbyGlass.position.set(0, doorH / 2 + 0.18, fz + 0.22);
  group.add(lobbyGlass);
  [-1, -0.35, 0.35, 1].forEach((frac) => {
    const mull = new THREE.Mesh(lib.unitBox, frameMat);
    mull.scale.set(0.11, doorH + 0.08, 0.22);
    mull.position.set(frac * (lobbyW * 0.48), doorH / 2 + 0.18, fz + 0.28);
    group.add(mull);
  });

  // Awning bar carrying outdoor warm hanging string lights
  const awningY = doorH + 0.34;
  const awningD = 1.25;
  const awning = new THREE.Mesh(lib.unitBox, frameMat);
  awning.scale.set(bw - 0.6, 0.16, awningD);
  awning.position.set(0, awningY, fz + awningD / 2 + 0.12);
  group.add(awning);
  const bulbCount = 9;
  for (let i = 0; i < bulbCount; i++) {
    const bx = -(bw - 1.2) / 2 + ((bw - 1.2) / (bulbCount - 1)) * i;
    const cord = new THREE.Mesh(lib.cyl8, frameMat);
    cord.scale.set(0.025, 0.22 + (i % 2) * 0.06, 0.025);
    cord.position.set(bx, awningY - 0.16, fz + awningD + 0.06);
    const bulb = new THREE.Mesh(lib.sphereLow, bulbWarm);
    bulb.scale.set(0.15, 0.17, 0.15);
    bulb.position.set(bx, awningY - 0.3 - (i % 2) * 0.06, fz + awningD + 0.06);
    group.add(cord, bulb);
  }

  // Concrete front step & small terrace railing flanking open center entrance
  const step = new THREE.Mesh(lib.unitBox, stepMat);
  step.scale.set(bw - 0.3, 0.2, 1.45);
  step.position.set(0, 0.1, fz + 0.85);
  step.receiveShadow = !ctx.isSoftwareGl;
  group.add(step);

  const railW = (bw - 3.6) / 2;
  [-1, 1].forEach((side) => {
    const rcx = side * (1.45 + railW / 2);
    const railZ = fz + 1.48;
    const topRail = new THREE.Mesh(lib.unitBox, frameMat);
    topRail.scale.set(railW, 0.07, 0.07);
    topRail.position.set(rcx, 0.96, railZ);
    const midRail = topRail.clone();
    midRail.position.y = 0.58;
    group.add(topRail, midRail);
    [-0.5, 0, 0.5].forEach((pf) => {
      const post = new THREE.Mesh(lib.unitBox, frameMat);
      post.scale.set(0.07, 0.84, 0.07);
      post.position.set(rcx + pf * railW, 0.58, railZ);
      group.add(post);
    });
  });
}

function buildRatuKaraokeFrontage(
  parent: THREE.Group,
  spanW: number,
  bh: number,
  faceZ: number,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext,
  includeParkingApron: boolean
): void {
  const matteBlackMat = lib.getMat('karRatuBlack', () =>
    new THREE.MeshStandardMaterial({ color: '#14161b', roughness: 0.86, metalness: 0.14 })
  );
  const frameMat = lib.getMat('karRatuFrame', () =>
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.38, metalness: 0.65 })
  );
  const rainbowTex = getRainbowStripTex(lib);
  const rainbowMat = lib.getMat('karRatuRainbow', () =>
    new THREE.MeshBasicMaterial({ map: rainbowTex })
  );
  const glassMat = lib.getMat('karRatuGlass', () =>
    new THREE.MeshPhysicalMaterial({
      color: '#1f2937',
      emissive: '#3b0764',
      emissiveIntensity: 0.25,
      roughness: 0.12,
      transparent: true,
      opacity: 0.78,
    })
  );
  const warmHintMat = lib.getMat('karRatuWarm', () =>
    new THREE.MeshBasicMaterial({ color: '#f472b6' })
  );
  const noteCyanTex = getMusicalNoteTex(lib, 'kar_note_cyan', '♫', '#06b6d4', '#cffafe');
  const notePinkTex = getMusicalNoteTex(lib, 'kar_note_pink', '♪', '#ec4899', '#fce7f3');
  const noteGoldTex = getMusicalNoteTex(lib, 'kar_note_gold', '♪', '#facc15', '#fef9c3');

  const noteCyanMat = lib.getMat('karNoteCyanMat', () =>
    new THREE.MeshBasicMaterial({ map: noteCyanTex, transparent: true, alphaTest: 0.22, side: THREE.DoubleSide })
  );
  const notePinkMat = lib.getMat('karNotePinkMat', () =>
    new THREE.MeshBasicMaterial({ map: notePinkTex, transparent: true, alphaTest: 0.22, side: THREE.DoubleSide })
  );
  const noteGoldMat = lib.getMat('karNoteGoldMat', () =>
    new THREE.MeshBasicMaterial({ map: noteGoldTex, transparent: true, alphaTest: 0.22, side: THREE.DoubleSide })
  );

  // Upper matte-black facade plate
  const upperY0 = 2.65;
  const upperH = bh - upperY0;
  const upperCy = upperY0 + upperH / 2;
  const plate = new THREE.Mesh(lib.unitBox, matteBlackMat);
  plate.scale.set(spanW - 0.12, upperH, 0.22);
  plate.position.set(0, upperCy, faceZ + 0.08);
  parent.add(plate);

  // Vibrant rainbow / RGB LED strip borders framing the upper facade
  const borderT = 0.18;
  const topLed = new THREE.Mesh(lib.unitBox, rainbowMat);
  topLed.scale.set(spanW, borderT, 0.12);
  topLed.position.set(0, bh - 0.09, faceZ + 0.24);
  const botLed = topLed.clone();
  botLed.position.y = upperY0 + 0.09;
  const leftLed = new THREE.Mesh(lib.unitBox, rainbowMat);
  leftLed.scale.set(borderT, upperH, 0.12);
  leftLed.position.set(-spanW / 2 + 0.1, upperCy, faceZ + 0.24);
  const rightLed = leftLed.clone();
  rightLed.position.x = spanW / 2 - 0.1;
  parent.add(topLed, botLed, leftLed, rightLed);

  // Glowing floating musical note icons on both left & right sides
  const sideOffset = Math.max(2.0, spanW * 0.37);
  [
    { x: -sideOffset, y: upperCy + 0.45, mat: noteCyanMat, s: 1.05 },
    { x: -sideOffset + 0.72, y: upperCy - 0.55, mat: notePinkMat, s: 0.78 },
    { x: sideOffset, y: upperCy + 0.35, mat: noteGoldMat, s: 1.0 },
    { x: sideOffset - 0.72, y: upperCy - 0.52, mat: noteCyanMat, s: 0.78 },
  ].forEach((n) => {
    if (Math.abs(n.x) < spanW * 0.46) {
      const spr = new THREE.Mesh(lib.unitPlane, n.mat);
      spr.scale.set(n.s, n.s, 1);
      spr.position.set(n.x, n.y, faceZ + 0.32);
      parent.add(spr);
    }
  });

  // Bright yellow-and-cyan glowing signage ("RATU FAMILY KARAOKE") centered on facade
  const ratuSignTex = createKaraokeCanvasTex(lib, 'kar_ratu_sign_tex', 640, 176, (c, w, h) => {
    c.fillStyle = '#09090d';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#22d3ee';
    c.lineWidth = 6;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 76px sans-serif';
    c.shadowColor = '#facc15';
    c.shadowBlur = 16;
    c.fillStyle = '#fde047';
    c.fillText('RATU', w / 2, 66);
    c.shadowColor = '#22d3ee';
    c.shadowBlur = 14;
    c.font = '800 34px sans-serif';
    c.fillStyle = '#67e8f9';
    c.fillText('FAMILY KARAOKE', w / 2, 128);
    c.restore();
  });
  const signW = Math.min(spanW * 0.56, 5.8);
  const signH = Math.min(upperH * 0.62, 1.85);
  const signFace = new THREE.Mesh(
    lib.unitPlane,
    lib.getMat('karRatuSignFace', () => new THREE.MeshBasicMaterial({ map: ratuSignTex }))
  );
  signFace.scale.set(signW, signH, 1);
  signFace.position.set(0, upperCy + 0.05, faceZ + 0.28);
  parent.add(signFace);

  // Red glowing marquee / running-text LED bar above the doorway
  const marqueeTex = createKaraokeCanvasTex(lib, 'kar_ratu_marquee_tex', 512, 48, (c, w, h) => {
    c.fillStyle = '#190508';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ef4444';
    c.lineWidth = 3;
    c.strokeRect(2, 2, w - 4, h - 4);
    c.fillStyle = '#ff4d4d';
    c.font = 'bold 20px monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('★ WELCOME TO RATU FAMILY KARAOKE · VIP ★', w / 2, h / 2 + 1);
  });
  const mqW = Math.min(spanW * 0.86, 8.2);
  const marqueeBox = new THREE.Mesh(lib.unitBox, frameMat);
  marqueeBox.scale.set(mqW + 0.16, 0.44, 0.24);
  marqueeBox.position.set(0, upperY0 - 0.12, faceZ + 0.22);
  const marqueeFace = new THREE.Mesh(
    lib.unitPlane,
    lib.getMat('karRatuMarqueeFace', () => new THREE.MeshBasicMaterial({ map: marqueeTex }))
  );
  marqueeFace.scale.set(mqW, 0.34, 1);
  marqueeFace.position.set(0, upperY0 - 0.12, faceZ + 0.36);
  parent.add(marqueeBox, marqueeFace);

  // Wide glass-front entrance bay
  const gW = Math.min(spanW - 1.0, 8.0);
  const gH = 2.25;
  const glowBack = new THREE.Mesh(lib.unitBox, warmHintMat);
  glowBack.scale.set(gW - 0.3, gH - 0.2, 0.06);
  glowBack.position.set(0, gH / 2 + 0.06, faceZ - 0.02);
  const glassBay = new THREE.Mesh(lib.unitBox, glassMat);
  glassBay.scale.set(gW, gH, 0.1);
  glassBay.position.set(0, gH / 2 + 0.06, faceZ + 0.14);
  parent.add(glowBack, glassBay);

  [-0.5, -0.18, 0.18, 0.5].forEach((f) => {
    const mull = new THREE.Mesh(lib.unitBox, frameMat);
    mull.scale.set(0.1, gH + 0.08, 0.22);
    mull.position.set(f * gW, gH / 2 + 0.06, faceZ + 0.2);
    parent.add(mull);
  });

  // Paved front parking apron with painted stall stripes for motorcycles & cars
  if (includeParkingApron) {
    const apronMat = lib.getMat('karRatuApron', () =>
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.9, metalness: 0.04 })
    );
    const lineMat = lib.getMat('karRatuLine', () =>
      new THREE.MeshBasicMaterial({ color: '#e2e8f0' })
    );
    const apronD = 2.45;
    const apron = new THREE.Mesh(lib.unitBox, apronMat);
    apron.scale.set(spanW + 0.2, 0.06, apronD);
    apron.position.set(0, 0.03, faceZ + apronD / 2 + 0.05);
    apron.receiveShadow = !ctx.isSoftwareGl;
    parent.add(apron);
    const stalls = 4;
    for (let i = 0; i <= stalls; i++) {
      const lx = -spanW * 0.44 + (spanW * 0.88 / stalls) * i;
      const stripe = new THREE.Mesh(lib.unitBox, lineMat);
      stripe.scale.set(0.08, 0.02, apronD - 0.55);
      stripe.position.set(lx, 0.068, faceZ + apronD / 2 + 0.18);
      parent.add(stripe);
    }
  }
}

function buildRatuKaraokeFacade(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  const bw = b.w * ctx.scale;
  const bd = b.h * ctx.scale;
  const bh = Math.max(b.height * ctx.scale, 6.4);

  const matteBlackMat = lib.getMat('karRatuBlack', () =>
    new THREE.MeshStandardMaterial({ color: '#14161b', roughness: 0.86, metalness: 0.14 })
  );
  const body = new THREE.Mesh(lib.unitBox, matteBlackMat);
  body.scale.set(bw, bh, bd);
  body.position.set(0, bh / 2, 0);
  body.castShadow = !ctx.isSoftwareGl;
  body.receiveShadow = !ctx.isSoftwareGl;
  group.add(body);

  // Main street frontage on -X (facing Jl. Bantaran Timur & entrance (2856, 2021)) with paved parking apron
  const westFront = new THREE.Group();
  westFront.rotation.y = -Math.PI / 2;
  buildRatuKaraokeFrontage(westFront, bd, bh, bw * 0.5, lib, ctx, true);
  group.add(westFront);

  // Matching wide hero frontage on +Z (facing Jl. Pesisir Karangsong Selatan)
  buildRatuKaraokeFrontage(group, bw, bh, bd * 0.5, lib, ctx, false);
}

function buildKaraokeGenerator(
  group: THREE.Group,
  b: BuildingRect,
  lib: BuildingAssetLibrary,
  ctx: BuildingBuildContext
): void {
  if (b.id === 'b_kar_mm') {
    buildMmKaraokeFacade(group, b, lib, ctx);
    return;
  }
  if (b.id === 'b_kar_achils') {
    buildAchilsKaraokeFacade(group, b, lib, ctx);
    return;
  }
  if (b.id === 'b_kar_ratu') {
    buildRatuKaraokeFacade(group, b, lib, ctx);
    return;
  }
  buildMmKaraokeFacade(group, b, lib, ctx);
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
