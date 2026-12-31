import * as THREE from 'three';

export interface EscalatorPairHandle {
  group: THREE.Group;
  update: (dt: number) => void;
  dispose: () => void;
}

function createStepTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  // Base brushed dark-steel step tread
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, c.width, c.height);

  const stepCount = 16;
  const sh = c.height / stepCount;
  for (let i = 0; i < stepCount; i++) {
    const y = i * sh;
    // Step tread surface
    ctx.fillStyle = i % 2 === 0 ? '#475569' : '#3b495c';
    ctx.fillRect(0, y + 4, c.width, sh - 6);
    // Grooved longitudinal anti-slip cleats
    ctx.fillStyle = '#1e293b';
    for (let x = 8; x < c.width - 8; x += 10) {
      ctx.fillRect(x, y + 5, 3, sh - 9);
    }
    // High-visibility yellow safety nosing line on every step edge
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, y + sh - 5, c.width, 4);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, y + sh - 1, c.width, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.anisotropy = 4;
  return tex;
}

function createArrowPostTexture(direction: 'up' | 'down'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, c.width, c.height);

  const isUp = direction === 'up';
  const color = isUp ? '#22c55e' : '#ef4444';
  const glow = isUp ? '#4ade80' : '#f87171';

  // Crisp glowing circle border
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(64, 72, 46, 0, Math.PI * 2);
  ctx.stroke();

  // Bold directional chevron arrow (UP ▲ or DOWN ▼)
  ctx.fillStyle = glow;
  ctx.beginPath();
  if (isUp) {
    ctx.moveTo(64, 42);
    ctx.lineTo(92, 82);
    ctx.lineTo(75, 82);
    ctx.lineTo(75, 102);
    ctx.lineTo(53, 102);
    ctx.lineTo(53, 82);
    ctx.lineTo(36, 82);
  } else {
    ctx.moveTo(64, 102);
    ctx.lineTo(92, 62);
    ctx.lineTo(75, 62);
    ctx.lineTo(75, 42);
    ctx.lineTo(53, 42);
    ctx.lineTo(53, 62);
    ctx.lineTo(36, 62);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isUp ? 'NAIK' : 'TURUN', 64, 152);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Builds a properly oriented side-by-side escalator pair:
 *  - Left lane (x = -laneOffset): UP escalator (green ▲ upward arrow, steps scroll UP)
 *  - Right lane (x = +laneOffset): DOWN escalator (red/amber ▼ downward arrow, steps scroll DOWN)
 *
 * Uses right-handed Three.js X-rotation: +slopeRad puts South (+Z) LOW and North (-Z) HIGH.
 *  - mode='from_bottom': South (+Z) sits flush at y=0, North (-Z) rises UP to upper landing.
 *  - mode='from_top': North (-Z) sits flush at y=0, South (+Z) descends DOWN into floor well.
 */
export function createEscalatorPair(opts: {
  x: number;
  z: number;
  mode: 'from_bottom' | 'from_top';
  slopeLength?: number;
  slopeAngleRad?: number;
  laneWidth?: number;
  laneGap?: number;
}): EscalatorPairHandle {
  const {
    x,
    z,
    mode,
    slopeLength = 5.4,
    slopeAngleRad = 0.5, // ~28.6° real commercial escalator pitch
    laneWidth = 1.45,
    laneGap = 0.42,
  } = opts;

  const group = new THREE.Group();
  group.position.set(x, 0, z);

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

  const sinA = Math.sin(slopeAngleRad);
  const cosA = Math.cos(slopeAngleRad);
  const halfRise = (slopeLength / 2) * sinA;
  const halfRun = (slopeLength / 2) * cosA;

  // Exact pivot position so entry landing is perfectly flush at y = 0:
  // With rotation.x = +slopeAngleRad: South (+Z) is LOW, North (-Z) is HIGH.
  const midY = mode === 'from_bottom' ? halfRise - 0.14 : -halfRise - 0.14;
  const midZ = mode === 'from_bottom' ? -halfRun : halfRun;

  const upStepTex = trackTex(createStepTexture());
  const downStepTex = trackTex(createStepTexture());

  const chassisMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42, metalness: 0.65 })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.3, metalness: 0.8 })
  );
  const handrailMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.48, metalness: 0.2 })
  );
  const combMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.55, metalness: 0.15 })
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      roughness: 0.1,
      metalness: 0.12,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const upStepMat = trackMat(
    new THREE.MeshStandardMaterial({ map: upStepTex, roughness: 0.45, metalness: 0.4 })
  );
  const downStepMat = trackMat(
    new THREE.MeshStandardMaterial({ map: downStepTex, roughness: 0.45, metalness: 0.4 })
  );

  const upArrowMat = trackMat(
    new THREE.MeshBasicMaterial({ map: trackTex(createArrowPostTexture('up')), side: THREE.DoubleSide })
  );
  const downArrowMat = trackMat(
    new THREE.MeshBasicMaterial({ map: trackTex(createArrowPostTexture('down')), side: THREE.DoubleSide })
  );

  const laneOffset = laneWidth / 2 + laneGap / 2;

  const buildLane = (laneX: number, dir: 'up' | 'down') => {
    const laneGroup = new THREE.Group();
    laneGroup.position.set(laneX, midY, midZ);
    laneGroup.rotation.x = slopeAngleRad; // +angle => South (+Z) LOW, North (-Z) HIGH!

    // Solid metallic structural truss/chassis underside
    const truss = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(laneWidth + 0.24, 0.36, slopeLength)),
      chassisMat
    );
    truss.position.set(0, -0.06, 0);
    laneGroup.add(truss);

    // Brushed stainless side skirt panels
    const skirtGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.26, slopeLength));
    for (const sx of [-(laneWidth / 2 + 0.08), laneWidth / 2 + 0.08]) {
      const sk = new THREE.Mesh(skirtGeo, steelMat);
      sk.position.set(sx, 0.16, 0);
      laneGroup.add(sk);
    }

    // Animated step surface sitting strictly flush on top of the truss
    const stepPlane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(laneWidth - 0.04, slopeLength)),
      dir === 'up' ? upStepMat : downStepMat
    );
    stepPlane.rotation.x = -Math.PI / 2;
    stepPlane.position.set(0, 0.135, 0);
    laneGroup.add(stepPlane);

    // Glass balustrades & moving black rubber handrails aligned flush with exact slope
    const railH = 0.88;
    const glassGeo = trackGeo(new THREE.BoxGeometry(0.06, railH, slopeLength));
    const railTopGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.08, slopeLength + 0.55));
    for (const sx of [-(laneWidth / 2 + 0.09), laneWidth / 2 + 0.09]) {
      const gl = new THREE.Mesh(glassGeo, glassMat);
      gl.position.set(sx, 0.13 + railH / 2, 0);
      laneGroup.add(gl);
      const hr = new THREE.Mesh(railTopGeo, handrailMat);
      hr.position.set(sx, 0.13 + railH + 0.04, 0);
      laneGroup.add(hr);
    }

    group.add(laneGroup);

    // Horizontal yellow safety comb plates flush at entry landing (y = 0.02)
    const entryZ = mode === 'from_bottom' ? 0.25 : -0.25;
    const combPlate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(laneWidth + 0.08, 0.04, 0.56)),
      combMat
    );
    combPlate.position.set(laneX, 0.02, entryZ);
    group.add(combPlate);

    // Entrance balustrade direction post showing glowing GREEN ▲ UP or RED ▼ DOWN
    const postZ = mode === 'from_bottom' ? 0.56 : -0.56;
    const postX = laneX + (dir === 'up' ? -(laneWidth / 2 + 0.12) : laneWidth / 2 + 0.12);
    const post = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 1.08, 0.28)),
      chassisMat
    );
    post.position.set(postX, 0.54, postZ);
    group.add(post);

    const arrowPlane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.42, 0.62)),
      dir === 'up' ? upArrowMat : downArrowMat
    );
    arrowPlane.position.set(
      laneX,
      1.18,
      mode === 'from_bottom' ? postZ + 0.06 : postZ - 0.06
    );
    if (mode === 'from_top') arrowPlane.rotation.y = Math.PI;
    group.add(arrowPlane);

    // Subtle colored LED floor threshold strip
    const strip = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(laneWidth - 0.08, 0.16)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: dir === 'up' ? '#22c55e' : '#ef4444',
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(laneX, 0.042, mode === 'from_bottom' ? 0.58 : -0.58);
    group.add(strip);
  };

  // Left lane = UP (green ▲), Right lane = DOWN (red ▼)
  buildLane(-laneOffset, 'up');
  buildLane(laneOffset, 'down');

  // If on Ground Floor, add upper floor soffit header fascia where escalators enter Lantai 2
  if (mode === 'from_bottom') {
    const landingY = halfRise * 2 - 0.12;
    const totalW = laneWidth * 2 + laneGap + 0.6;
    const header = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(totalW, 0.34, 1.4)),
      steelMat
    );
    header.position.set(0, landingY, -halfRun * 2 - 0.55);
    group.add(header);
  } else {
    // On 2nd Floor, add crisp dark recessed opening frame under the descent
    const totalW = laneWidth * 2 + laneGap + 0.48;
    const frameRear = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(totalW, 0.24, 0.22)),
      steelMat
    );
    frameRear.position.set(0, 0.06, 0.18);
    const floorMask = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(totalW - 0.16, halfRun * 2)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#0f172a', side: THREE.DoubleSide }))
    );
    floorMask.rotation.x = -Math.PI / 2;
    floorMask.position.set(0, 0.012, halfRun + 0.1);
    group.add(frameRear, floorMask);
  }

  return {
    group,
    update: (dt: number) => {
      // Top-face plane UV runs v=0 (South/+Z, bottom) -> v=1 (North/-Z, top):
      // UP moves South -> North (decrease offset.y); DOWN moves North -> South (increase offset.y).
      const speed = 0.68;
      upStepTex.offset.y = (upStepTex.offset.y - speed * dt) % 1;
      downStepTex.offset.y = (downStepTex.offset.y + speed * dt) % 1;
    },
    dispose: () => {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTexs) t.dispose();
    },
  };
}
