import {
  AGENCY_MAP,
  AgencyId,
  Gender,
  UNIFORM_MAP,
  UniformStyle,
  VEHICLE_SPECS,
  VehicleKind,
} from '../shared/types';

export function drawCharacterSprite(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    angle: number;
    gender: Gender;
    agency: AgencyId;
    uniformStyle: UniformStyle;
    hijab: boolean;
    walkPhase?: number;
    scale?: number;
  }
): void {
  const { x, y, angle, gender, agency, uniformStyle, hijab, walkPhase = 0, scale = 1 } = opts;
  const uniform = UNIFORM_MAP[uniformStyle] || UNIFORM_MAP.khaki;
  const agencyColor = AGENCY_MAP[agency]?.color || '#d97706';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 13, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(angle);

  const swing = Math.sin(walkPhase) * 4.5;

  // Feet / shoes
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.ellipse(swing, -6, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-swing, 6, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Arms
  ctx.fillStyle = uniform.shirt;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-4 - swing * 0.6, -13, 10, 6, 3);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-4 + swing * 0.6, 7, 10, 6, 3);
  ctx.fill();
  ctx.stroke();

  // Hands
  ctx.fillStyle = '#e5b892';
  ctx.beginPath();
  ctx.arc(4 - swing * 0.6, -10, 2.5, 0, Math.PI * 2);
  ctx.arc(4 + swing * 0.6, 10, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Shoulders / Torso
  const torsoW = gender === 'male' ? 13 : 11;
  const torsoH = gender === 'male' ? 20 : 18;
  ctx.fillStyle = uniform.shirt;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-torsoW / 2, -torsoH / 2, torsoW, torsoH, 5);
  ctx.fill();
  ctx.stroke();

  // Agency lanyard / shoulder stripe accent
  ctx.fillStyle = agencyColor;
  ctx.fillRect(-1.5, -torsoH / 2 + 2, 3, 4);
  ctx.fillRect(-1.5, torsoH / 2 - 6, 3, 4);

  // Head
  if (gender === 'female' && hijab) {
    // Hijab wrap matching dark neutral or agency tint
    ctx.fillStyle = uniformStyle === 'putih_hitam' ? '#0f172a' : uniform.trim;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.8, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Small face peeking forward
    ctx.fillStyle = '#ecc29f';
    ctx.beginPath();
    ctx.ellipse(3.6, 0, 4.4, 5.2, 0, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
  } else {
    // Skin head
    ctx.fillStyle = '#ecc29f';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair
    ctx.fillStyle = gender === 'female' ? '#2c1e18' : '#18181b';
    ctx.beginPath();
    ctx.arc(-1.8, 0, 7.1, Math.PI * 0.45, Math.PI * 1.55);
    ctx.fill();

    if (gender === 'female') {
      // Bun/ponytail hint
      ctx.beginPath();
      ctx.arc(-7.5, 0, 3.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Small hair crest
      ctx.beginPath();
      ctx.ellipse(-0.5, 0, 5.5, 6.2, 0, Math.PI * 0.55, Math.PI * 1.45);
      ctx.fill();
    }
  }

  // Forward direction crisp glasses/nose hint
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(4.8, -2.1, 1.0, 0, Math.PI * 2);
  ctx.arc(4.8, 2.1, 1.0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawVehicleSprite(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    angle: number;
    kind: VehicleKind;
    color: string;
    isOfficial: boolean;
    hasDriver?: boolean;
    braking?: boolean;
    headlightsOn?: boolean;
    time?: number;
  }
): void {
  const { x, y, angle, kind, color, isOfficial, hasDriver = false, braking = false, headlightsOn = true, time = 0 } = opts;
  const spec = VEHICLE_SPECS[kind];
  const L = spec.length;
  const W = spec.width;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Headlight glow cones when active
  if (hasDriver && headlightsOn) {
    const grad = ctx.createLinearGradient(L / 2, 0, L / 2 + 80, 0);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
    grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(L / 2 - 2, -W / 2 + 2);
    ctx.lineTo(L / 2 + 80, -W * 1.15);
    ctx.lineTo(L / 2 + 80, W * 1.15);
    ctx.lineTo(L / 2 - 2, W / 2 - 2);
    ctx.closePath();
    ctx.fill();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.roundRect(-L / 2 + 4, -W / 2 + 5, L, W, kind === 'motor_dinas' ? 6 : 7);
  ctx.fill();

  if (kind === 'motor_dinas') {
    // Motorcycle wheels
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-L / 2, -3.5, 9, 7);
    ctx.fillRect(L / 2 - 9, -3.5, 9, 7);
    // Body frame
    ctx.fillStyle = color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-L / 2 + 2, -W / 2 + 1, L - 4, W - 2, 5);
    ctx.fill();
    ctx.stroke();
    // Handlebars
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(L / 2 - 11, -W / 2 - 2);
    ctx.lineTo(L / 2 - 11, W / 2 + 2);
    ctx.stroke();
    // Seat
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-L / 2 + 5, -4.5, 11, 9, 3);
    ctx.fill();
    // Red license plate rear tip
    if (isOfficial) {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-L / 2, -3.5, 2.5, 7);
    }
    if (hasDriver) {
      // Helmet top-down
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-2, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Wheels
  ctx.fillStyle = '#0f172a';
  const wheelY = W / 2 - 1.5;
  ctx.fillRect(L * 0.2, -wheelY - 1.5, 11, 4);
  ctx.fillRect(L * 0.2, wheelY - 2.5, 11, 4);
  ctx.fillRect(-L * 0.34, -wheelY - 1.5, 11, 4);
  ctx.fillRect(-L * 0.34, wheelY - 2.5, 11, 4);

  // Main chassis
  ctx.fillStyle = color;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-L / 2, -W / 2, L, W, 6);
  ctx.fill();
  ctx.stroke();

  // Pickup bed
  if (kind === 'pickup') {
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(-L / 2 + 4, -W / 2 + 3.5, L * 0.44, W - 7);
    // Mango crates in pickup bed!
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-L / 2 + 7, -W / 2 + 5.5, 9, 8);
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(-L / 2 + 7, 1, 9, 7);
    // Cabin roof
    ctx.fillStyle = color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(1, -W / 2 + 3, L * 0.28, W - 6, 3);
    ctx.fill();
    ctx.stroke();
    // Windshield
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(L * 0.29, -W / 2 + 4, 6.5, W - 8);
  } else if (kind === 'angkot') {
    // Classic yellow/amber Angkot stripe & roof rack
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-L / 2 + 4, -W / 2 + 1, L - 8, 2.4);
    ctx.fillRect(-L / 2 + 4, W / 2 - 3.4, L - 8, 2.4);
    // Roof cabin
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-L / 2 + 5, -W / 2 + 4, L - 15, W - 8, 4);
    ctx.fill();
    ctx.stroke();
    // Windshield
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(L / 2 - 10, -W / 2 + 4.5, 6.5, W - 9);
  } else if (kind === 'operasional') {
    // Utility van/SUV roof
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(-L / 2 + 6, -W / 2 + 4, L - 20, W - 8, 4);
    ctx.fill();
    // Side stripe
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-L / 2 + 4, -W / 2 + 1.5, L - 8, 2.5);
    ctx.fillRect(-L / 2 + 4, W / 2 - 4, L - 8, 2.5);
    // Windshields
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.roundRect(L * 0.17, -W / 2 + 3.5, 8.5, W - 7, 2);
    ctx.fill();
    ctx.fillRect(-L / 2 + 4, -W / 2 + 4, 5, W - 8);
  } else {
    // Sedan / Mobil Dinas
    // Windshield
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(L * 0.12, -W / 2 + 3.5, 10, W - 7, 2);
    ctx.fill();
    // Rear window
    ctx.beginPath();
    ctx.roundRect(-L * 0.34, -W / 2 + 4, 7.5, W - 8, 2);
    ctx.fill();
    // Roof panel highlight
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(-L * 0.2, -W / 2 + 4.5, L * 0.33, W - 9, 3);
    ctx.fill();
    // Hood crease
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L * 0.28, -4);
    ctx.lineTo(L * 0.45, -3);
    ctx.moveTo(L * 0.28, 4);
    ctx.lineTo(L * 0.45, 3);
    ctx.stroke();
  }

  // Official red license plate bar & subtle beacon
  if (isOfficial) {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(L / 2 - 2.5, -5.5, 2.5, 11);
    ctx.fillRect(-L / 2, -5.5, 2.5, 11);
    if (hasDriver) {
      const pulse = Math.sin(time * 10) > 0;
      ctx.fillStyle = pulse ? '#38bdf8' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(-4, -5.5, 6, 4.5, 1.5);
      ctx.fill();
      ctx.fillStyle = pulse ? '#ef4444' : '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(-4, 1, 6, 4.5, 1.5);
      ctx.fill();
    } else {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-3.5, -5, 5, 10);
    }
  }

  // Headlights
  ctx.fillStyle = hasDriver ? '#fef08a' : '#e2e8f0';
  ctx.fillRect(L / 2 - 2, -W / 2 + 2.5, 2.5, 5);
  ctx.fillRect(L / 2 - 2, W / 2 - 7.5, 2.5, 5);

  // Brake lights
  ctx.fillStyle = braking ? '#ff2a2a' : '#7f1d1d';
  ctx.fillRect(-L / 2, -W / 2 + 2.5, 2.2, 5);
  ctx.fillRect(-L / 2, W / 2 - 7.5, 2.2, 5);

  ctx.restore();
}
