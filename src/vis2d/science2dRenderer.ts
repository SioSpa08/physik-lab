import { ACCENTS, THEMES, wavelengthToHex } from '../design/tokens';
import type { View2DSpec } from '../physics/simulations/types';
import { drawMathText } from './canvasMath';

type ThemePalette = (typeof THEMES)['obsidian'];

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 2,
  head = 7
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(ang) * (head * 0.6), y2 - Math.sin(ang) * (head * 0.6));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: ThemePalette,
  accent?: string
): void {
  ctx.save();
  ctx.fillStyle = t.bgElevated;
  ctx.strokeStyle = t.borderHairline;
  ctx.lineWidth = 1;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (accent) {
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, 2.5, h);
  }
  ctx.restore();
}

// ============================================================================
// DYNAMIC ICE-3 EDDY-CURRENT BRAKE (SPLIT APPLICATION 2D VIEW)
// ============================================================================
export function renderIceBrake2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  d: NonNullable<Extract<View2DSpec, { kind: 'application2D' }>['iceBrake']>,
  t: ThemePalette
): void {
  const mono = '500 11px "JetBrains Mono", monospace';
  const monoSm = '500 10px "JetBrains Mono", monospace';
  const padX = 36;
  const trackY = h * 0.62;
  const trackW = w - padX * 2;

  // Steel rail with live heat glow according to railTempC
  const heatFrac = Math.min(1, Math.max(0, (d.railTempC - 22) / 140));
  ctx.fillStyle = t.bgElevated;
  ctx.fillRect(padX, trackY, trackW, 20);
  ctx.fillStyle = heatFrac > 0.15 ? ACCENTS.lorentz.hex : ACCENTS.neutral.hex;
  ctx.globalAlpha = 0.25 + heatFrac * 0.65;
  ctx.fillRect(padX, trackY, trackW, 8);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = t.borderStrong;
  ctx.lineWidth = 1;
  ctx.strokeRect(padX, trackY, trackW, 20);

  // Distance scale ticks along rail
  const maxDist = Math.max(1200, d.sBrakeM * 1.15);
  ctx.fillStyle = t.textMuted;
  for (let m = 0; m <= maxDist; m += 300) {
    const x = padX + (m / maxDist) * trackW;
    ctx.fillRect(x, trackY + 20, 1, 6);
    drawMathText(ctx, `${m} m`, x, trackY + 38, monoSm, 9.5, 'center');
  }

  // ICE-3 train nose moving proportionally along braking path
  const prog = Math.min(0.88, d.sBrakeM / maxDist);
  const trainX = padX + 24 + prog * (trackW - 140);
  const bogieY = trackY - 12 - d.airGapMm * 0.6;

  // Sleek ICE carbody silhouette
  ctx.save();
  ctx.fillStyle = t.bgSurface;
  ctx.strokeStyle = t.borderStrong;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(trainX - 88, bogieY - 46);
  ctx.lineTo(trainX + 60, bogieY - 46);
  ctx.quadraticCurveTo(trainX + 104, bogieY - 42, trainX + 114, bogieY - 12);
  ctx.lineTo(trainX - 88, bogieY - 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Signature red stripe
  ctx.fillStyle = ACCENTS.lorentz.hex;
  ctx.fillRect(trainX - 86, bogieY - 24, 186, 4);

  // Linear eddy-current magnet bar hovering above rail
  ctx.fillStyle = ACCENTS.magnetic.hex;
  ctx.fillRect(trainX - 42, bogieY - 4, 88, 10);

  // Pulsing eddy-current loops inside the rail underneath the magnet when moving
  if (d.vNowKmh > 2) {
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const ex = trainX - 24 + i * 26;
      const r = 7 + ((d.time * 18 + i * 4) % 8);
      ctx.globalAlpha = Math.max(0.2, 1 - r / 18);
      ctx.beginPath();
      ctx.ellipse(ex, trackY + 10, r, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Live force vectors on the train
  const vVecLen = Math.min(85, (d.vNowKmh / 300) * 85);
  if (vVecLen > 4) {
    drawArrow(ctx, trainX + 116, bogieY - 28, trainX + 116 + vVecLen, bogieY - 28, ACCENTS.motion.hex, 2.2);
    ctx.fillStyle = ACCENTS.motion.hex;
    drawMathText(ctx, `v = ${d.vNowKmh.toFixed(0)} km/h`, trainX + 120 + vVecLen * 0.5, bogieY - 38, monoSm, 10, 'center');
  }
  const fLen = Math.min(95, ((d.fEddyKn + d.fMechKn) / 280) * 95);
  if (fLen > 4) {
    const col = d.handoverActive ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex;
    drawArrow(ctx, trainX - 88, bogieY - 28, trainX - 88 - fLen, bogieY - 28, col, 2.2);
    ctx.fillStyle = col;
    drawMathText(
      ctx,
      d.handoverActive ? `F_R = ${d.fMechKn.toFixed(0)} kN` : `F_B = ${d.fEddyKn.toFixed(0)} kN`,
      trainX - 92 - fLen * 0.5,
      bogieY - 38,
      monoSm,
      10,
      'center'
    );
  }

  // Telemetry header strip inside 2D sheet
  const cardY = 60;
  const cw = (trackW - 24) / 3;
  drawCard(ctx, padX, cardY, cw, 64, t, ACCENTS.motion.hex);
  drawCard(ctx, padX + cw + 12, cardY, cw, 64, t, d.handoverActive ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex);
  drawCard(ctx, padX + (cw + 12) * 2, cardY, cw, 64, t, ACCENTS.lorentz.hex);

  ctx.fillStyle = t.textMuted;
  drawMathText(ctx, 'GESCHWINDIGKEIT & WEG', padX + 10, cardY + 18, monoSm, 9.5, 'left');
  ctx.fillStyle = t.textPrimary;
  drawMathText(ctx, `${d.vNowKmh.toFixed(0)} km/h · s = ${d.sBrakeM.toFixed(0)} m`, padX + 10, cardY + 42, mono, 11.5, 'left');

  ctx.fillStyle = t.textMuted;
  drawMathText(ctx, 'BREMSMODUS', padX + cw + 22, cardY + 18, monoSm, 9.5, 'left');
  ctx.fillStyle = d.handoverActive ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex;
  drawMathText(
    ctx,
    d.stopped ? 'STILLSTAND' : d.handoverActive ? 'Pneumatik (< 50 km/h)' : `Wirbelstrom (${d.fEddyKn.toFixed(0)} kN)`,
    padX + cw + 22,
    cardY + 42,
    mono,
    11,
    'left'
  );

  ctx.fillStyle = t.textMuted;
  drawMathText(ctx, 'SCHIENENERWÄRMUNG', padX + (cw + 12) * 2 + 10, cardY + 18, monoSm, 9.5, 'left');
  ctx.fillStyle = ACCENTS.lorentz.hex;
  drawMathText(ctx, `T = ${d.railTempC.toFixed(1).replace('.', ',')} °C · t = ${d.tBrakeS.toFixed(1).replace('.', ',')} s`, padX + (cw + 12) * 2 + 10, cardY + 42, mono, 11, 'left');

  ctx.fillStyle = t.textSecondary;
  drawMathText(
    ctx,
    'Lenzsche Regel: Wirbelstrom-Bremskraft F ∝ B² · v fällt gegen v → 0 auf null ab → Übergabe an Reibungsbremse!',
    w / 2,
    h - 18,
    monoSm,
    10,
    'center'
  );
}

// ============================================================================
// GRUNDPRINZIPIEN 2D RENDERER (MAGNET, CURRENT FLOW, DIN SCHEMATIC)
// ============================================================================
export function renderFoundation2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: Extract<View2DSpec, { kind: 'foundation2D' }>,
  t: ThemePalette
): void {
  const mono = '500 11px "JetBrains Mono", monospace';
  const monoSm = '500 10px "JetBrains Mono", monospace';
  const cx = w * 0.5;
  const cy = h * 0.52;

  // 1) MAGNET LAB (true dipole field summation, compass matrix, iron filings, field lines)
  if (spec.variant === 'magnet' && spec.magnet) {
    const d = spec.magnet;
    const scale = Math.min(w, h) * 0.36;

    // Build magnetic pole list (+1 = North, -1 = South)
    const poles: Array<{ x: number; y: number; q: number }> = [];
    if (d.setup === 'bar') {
      poles.push({ x: cx - scale * 0.42, y: cy, q: 1 }, { x: cx + scale * 0.42, y: cy, q: -1 });
    } else if (d.setup === 'horseshoe') {
      poles.push({ x: cx + scale * 0.35, y: cy - scale * 0.32, q: 1 }, { x: cx + scale * 0.35, y: cy + scale * 0.32, q: -1 });
    } else {
      const gap = scale * (0.24 + d.sepFrac * 0.42);
      const repel = d.setup === 'repel';
      poles.push(
        { x: cx - gap - scale * 0.48, y: cy, q: -1 },
        { x: cx - gap, y: cy, q: 1 },
        { x: cx + gap, y: cy, q: repel ? 1 : -1 },
        { x: cx + gap + scale * 0.48, y: cy, q: repel ? -1 : 1 }
      );
    }

    const sampleB = (px: number, py: number): { bx: number; by: number; mag: number } => {
      let bx = 0;
      let by = 0;
      for (const p of poles) {
        const dx = px - p.x;
        const dy = py - p.y;
        const r2 = dx * dx + dy * dy + 220;
        const inv = (p.q * d.strength * 2000) / Math.pow(r2, 1.5);
        bx += dx * inv;
        by += dy * inv;
      }
      return { bx, by, mag: Math.hypot(bx, by) };
    };

    // Field lines traced with RK2 from North poles
    if (d.showFieldLines) {
      ctx.save();
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.25;
      for (const p of poles) {
        if (p.q < 0) continue;
        const nRays = 12;
        for (let k = 0; k < nRays; k++) {
          const ang = (k / nRays) * Math.PI * 2;
          let x = p.x + Math.cos(ang) * 14;
          let y = p.y + Math.sin(ang) * 14;
          ctx.beginPath();
          ctx.moveTo(x, y);
          for (let step = 0; step < 90; step++) {
            const b1 = sampleB(x, y);
            if (b1.mag < 1e-4) break;
            const ds = 6;
            const mx = x + (b1.bx / b1.mag) * ds * 0.5;
            const my = y + (b1.by / b1.mag) * ds * 0.5;
            const b2 = sampleB(mx, my);
            if (b2.mag < 1e-4) break;
            x += (b2.bx / b2.mag) * ds;
            y += (b2.by / b2.mag) * ds;
            if (x < 24 || x > w - 24 || y < 52 || y > h - 46) break;
            ctx.lineTo(x, y);
            // Stop when hitting a South pole
            if (poles.some((sp) => sp.q < 0 && Math.hypot(x - sp.x, y - sp.y) < 13)) break;
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Iron filings texture (deterministic tangent needles)
    if (d.showFilings) {
      ctx.save();
      ctx.strokeStyle = t.textSecondary;
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 240; i++) {
        const fx = 36 + (((i * 73.17) % 1) * (w - 72));
        const fy = 60 + (((i * 39.71 + 0.13) % 1) * (h - 115));
        const b = sampleB(fx, fy);
        if (b.mag < 1e-4) continue;
        const ang = Math.atan2(b.by, b.bx);
        ctx.globalAlpha = Math.min(0.75, 0.2 + b.mag * 1.6);
        ctx.beginPath();
        ctx.moveTo(fx - Math.cos(ang) * 5, fy - Math.sin(ang) * 5);
        ctx.lineTo(fx + Math.cos(ang) * 5, fy + Math.sin(ang) * 5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Compass needle matrix
    if (d.showCompass) {
      const cols = 9;
      const rows = 5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = 54 + (c / (cols - 1)) * (w - 108);
          const py = 74 + (r / (rows - 1)) * (h - 140);
          if (poles.some((p) => Math.hypot(px - p.x, py - p.y) < 34)) continue;
          const b = sampleB(px, py);
          const ang = Math.atan2(b.by, b.bx);
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(ang);
          ctx.strokeStyle = t.borderStrong;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(0, 0, 9, 0, Math.PI * 2);
          ctx.stroke();
          // Red North tip, blue South tail
          ctx.fillStyle = ACCENTS.lorentz.hex;
          ctx.beginPath();
          ctx.moveTo(8, 0);
          ctx.lineTo(0, -2.5);
          ctx.lineTo(0, 2.5);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = ACCENTS.magnetic.hex;
          ctx.beginPath();
          ctx.moveTo(-8, 0);
          ctx.lineTo(0, -2.5);
          ctx.lineTo(0, 2.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // Draw magnet bodies cleanly on top
    const drawMagnetBar = (xLeft: number, yCenter: number, bw: number, bh: number, leftPole: 'N' | 'S') => {
      const half = bw / 2;
      ctx.fillStyle = leftPole === 'N' ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex;
      ctx.fillRect(xLeft, yCenter - bh / 2, half, bh);
      ctx.fillStyle = leftPole === 'N' ? ACCENTS.magnetic.hex : ACCENTS.lorentz.hex;
      ctx.fillRect(xLeft + half, yCenter - bh / 2, half, bh);
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(xLeft, yCenter - bh / 2, bw, bh);
      ctx.fillStyle = '#FFFFFF';
      drawMathText(ctx, leftPole, xLeft + half * 0.5, yCenter + 4, mono, 12, 'center');
      drawMathText(ctx, leftPole === 'N' ? 'S' : 'N', xLeft + half * 1.5, yCenter + 4, mono, 12, 'center');
    };

    if (d.setup === 'bar') {
      drawMagnetBar(cx - scale * 0.52, cy, scale * 1.04, 34, 'N');
    } else if (d.setup === 'horseshoe') {
      const bx = cx - scale * 0.45;
      const bw = scale * 0.9;
      ctx.fillStyle = t.bgElevated;
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.4;
      ctx.fillRect(bx, cy - scale * 0.42, 26, scale * 0.84);
      ctx.strokeRect(bx, cy - scale * 0.42, 26, scale * 0.84);
      ctx.fillStyle = ACCENTS.lorentz.hex;
      ctx.fillRect(bx + 26, cy - scale * 0.42, bw - 26, 26);
      ctx.fillStyle = ACCENTS.magnetic.hex;
      ctx.fillRect(bx + 26, cy + scale * 0.42 - 26, bw - 26, 26);
      ctx.fillStyle = '#FFFFFF';
      drawMathText(ctx, 'N', bx + bw - 18, cy - scale * 0.42 + 17, mono, 12, 'center');
      drawMathText(ctx, 'S', bx + bw - 18, cy + scale * 0.42 - 9, mono, 12, 'center');
    } else {
      const gap = scale * (0.24 + d.sepFrac * 0.42);
      const bw = scale * 0.56;
      drawMagnetBar(cx - gap - bw, cy, bw, 32, 'S');
      drawMagnetBar(cx + gap, cy, bw, 32, d.setup === 'repel' ? 'N' : 'S');
      if (d.setup === 'repel') {
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = ACCENTS.electric.hex;
        drawMathText(ctx, 'B = 0 (Nullpunkt)', cx, cy - 18, monoSm, 10, 'center');
      }
    }

    ctx.fillStyle = t.textSecondary;
    drawMathText(
      ctx,
      `Kompass-Nordspitze (rot) folgt Feldlinien N → S · Sonde Mitte: B = ${d.bProbeMt.toFixed(1).replace('.', ',')} mT`,
      w / 2,
      h - 18,
      monoSm,
      10,
      'center'
    );
    return;
  }

  // 2) CURRENT FLOW & SHORT CIRCUIT FUSE
  if (spec.variant === 'current' && spec.current) {
    const d = spec.current;
    const left = w * 0.16;
    const right = w * 0.84;
    const top = h * 0.27;
    const bot = h * 0.72;
    const midY = (top + bot) * 0.5;

    // Color-coded potential wires: High (+U) = amber/electric, Mid = motion, Low (0V) = magnetic
    const highCol = d.fuseBlown ? t.borderStrong : d.shortCircuit ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
    const midCol = d.fuseBlown ? t.borderStrong : ACCENTS.motion.hex;
    const lowCol = d.fuseBlown ? t.borderStrong : ACCENTS.magnetic.hex;

    ctx.lineCap = 'round';
    ctx.lineWidth = d.shortCircuit && !d.fuseBlown ? 4.2 : 2.6;

    // Left battery branch & top wire up to fuse
    ctx.strokeStyle = highCol;
    ctx.beginPath();
    ctx.moveTo(left, midY - 14);
    ctx.lineTo(left, top);
    ctx.lineTo(left + (right - left) * 0.25, top);
    ctx.stroke();

    // Top wire after fuse to R1
    ctx.beginPath();
    ctx.moveTo(left + (right - left) * 0.37, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, midY - 26);
    ctx.stroke();

    // Bottom return wire (0 V)
    ctx.strokeStyle = lowCol;
    ctx.beginPath();
    ctx.moveTo(right, midY + 26);
    ctx.lineTo(right, bot);
    ctx.lineTo(left, bot);
    ctx.lineTo(left, midY + 14);
    ctx.stroke();

    // Series R2 on bottom OR Parallel R2 inner branch
    if (d.topology === 'parallel') {
      const midX = (left + right) * 0.56;
      ctx.strokeStyle = highCol;
      ctx.beginPath();
      ctx.moveTo(midX, top);
      ctx.lineTo(midX, midY - 26);
      ctx.stroke();
      ctx.strokeStyle = lowCol;
      ctx.beginPath();
      ctx.moveTo(midX, midY + 26);
      ctx.lineTo(midX, bot);
      ctx.stroke();
      // R1 on inner branch
      ctx.fillStyle = t.bgSurface;
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.6;
      ctx.fillRect(midX - 16, midY - 26, 32, 52);
      ctx.strokeRect(midX - 16, midY - 26, 32, 52);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `R₁`, midX, midY - 2, monoSm, 10, 'center');
      drawMathText(ctx, `${d.r1Ohm} Ω`, midX, midY + 12, monoSm, 9, 'center');
    } else if (d.topology === 'series') {
      // Mid-potential segment on bottom-right
      ctx.strokeStyle = midCol;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(right, midY + 26);
      ctx.lineTo(right, bot);
      ctx.lineTo(cx + 30, bot);
      ctx.stroke();
      // R2 on bottom wire
      ctx.fillStyle = t.bgSurface;
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.6;
      ctx.fillRect(cx - 30, bot - 14, 60, 28);
      ctx.strokeRect(cx - 30, bot - 14, 60, 28);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `R₂ = ${d.r2Ohm} Ω`, cx, bot + 4, monoSm, 9.5, 'center');
    }

    // Right resistor (R1 for single/series, R2 for parallel)
    ctx.fillStyle = t.bgSurface;
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.6;
    ctx.fillRect(right - 16, midY - 26, 32, 52);
    ctx.strokeRect(right - 16, midY - 26, 32, 52);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, d.topology === 'parallel' ? 'R₂' : 'R₁', right, midY - 2, monoSm, 10, 'center');
    drawMathText(ctx, `${d.topology === 'parallel' ? d.r2Ohm : d.r1Ohm} Ω`, right, midY + 12, monoSm, 9, 'center');

    // Short-circuit bypass wire across the battery!
    if (d.shortCircuit) {
      const sx = left + (right - left) * 0.44;
      ctx.strokeStyle = d.fuseBlown ? t.borderStrong : ACCENTS.lorentz.hex;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sx, top);
      ctx.lineTo(sx, bot);
      ctx.stroke();
      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, 'KURZSCHLUSS', sx, midY - 4, monoSm, 10, 'center');
      drawMathText(ctx, 'R ≈ 0,35 Ω', sx, midY + 10, monoSm, 9.5, 'center');
    }

    // Glass melting fuse on top wire
    const fx1 = left + (right - left) * 0.25;
    const fx2 = left + (right - left) * 0.37;
    ctx.fillStyle = t.bgElevated;
    ctx.strokeStyle = d.fuseBlown ? ACCENTS.lorentz.hex : t.borderStrong;
    ctx.lineWidth = 1.5;
    ctx.fillRect(fx1, top - 11, fx2 - fx1, 22);
    ctx.strokeRect(fx1, top - 11, fx2 - fx1, 22);
    ctx.strokeStyle = d.fuseBlown ? ACCENTS.lorentz.hex : d.wireTempC > 90 ? ACCENTS.electric.hex : t.textPrimary;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (d.fuseBlown) {
      ctx.moveTo(fx1 + 4, top);
      ctx.lineTo((fx1 + fx2) * 0.5 - 6, top - 4);
      ctx.moveTo((fx1 + fx2) * 0.5 + 6, top + 4);
      ctx.lineTo(fx2 - 4, top);
    } else {
      ctx.moveTo(fx1 + 4, top);
      ctx.lineTo(fx2 - 4, top);
    }
    ctx.stroke();
    ctx.fillStyle = d.fuseBlown ? ACCENTS.lorentz.hex : t.textMuted;
    drawMathText(ctx, d.fuseBlown ? 'Sicherung 10 A AUS!' : 'Sicherung 10 A', (fx1 + fx2) * 0.5, top - 18, monoSm, 9.5, 'center');

    // DC Battery symbol on left
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(left - 18, midY - 12);
    ctx.lineTo(left + 18, midY - 12);
    ctx.stroke();
    ctx.strokeStyle = ACCENTS.magnetic.hex;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(left - 10, midY + 12);
    ctx.lineTo(left + 10, midY + 12);
    ctx.stroke();
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `+ ${d.voltageV} V`, left - 26, midY - 8, monoSm, 10, 'right');
    drawMathText(ctx, '− 0 V', left - 26, midY + 16, monoSm, 10, 'right');

    // Animated drifting charge carriers (electrons − → + OR conventional + → −)
    if (!d.fuseBlown && d.iTotalA > 0.02) {
      const dir = d.showConventional ? 1 : -1;
      const speed = Math.min(2.2, 0.25 + d.iTotalA * 0.12);
      const phase = ((d.time * speed * dir) % 1 + 1) % 1;
      const loopW = (d.shortCircuit ? (right - left) * 0.44 : right - left);
      const loopH = bot - top;
      const perim = 2 * (loopW + loopH);
      const count = 14;
      for (let i = 0; i < count; i++) {
        const s = ((i / count + phase) % 1) * perim;
        let px = left;
        let py = top;
        if (s < loopW) {
          px = left + s;
          py = top;
        } else if (s < loopW + loopH) {
          px = left + loopW;
          py = top + (s - loopW);
        } else if (s < 2 * loopW + loopH) {
          px = left + loopW - (s - loopW - loopH);
          py = bot;
        } else {
          px = left;
          py = bot - (s - 2 * loopW - loopH);
        }
        ctx.fillStyle = d.showConventional ? ACCENTS.electric.hex : ACCENTS.electron.hex;
        ctx.beginPath();
        ctx.arc(px, py, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = t.textSecondary;
    drawMathText(
      ctx,
      `${d.showConventional ? 'Technische Richtung (+ → −)' : 'Elektronendrift (− → +)'} · I_ges = ${d.iTotalA.toFixed(2).replace('.', ',')} A · Leitung ${d.wireTempC.toFixed(0)} °C`,
      w / 2,
      h - 18,
      monoSm,
      10,
      'center'
    );
    return;
  }

  // 3) 2D DIN CIRCUIT & METER CONNECTION EXPLORER
  if (spec.variant === 'circuit2d' && spec.circuit2d) {
    const d = spec.circuit2d;
    const left = w * 0.16;
    const right = w * 0.82;
    const top = h * 0.26;
    const bot = h * 0.72;
    const midY = (top + bot) * 0.5;

    ctx.strokeStyle = d.faultKind === 'short' ? ACCENTS.lorentz.hex : t.borderStrong;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(left, midY - 14);
    ctx.lineTo(left, top);
    ctx.lineTo(cx - 40, top);
    ctx.moveTo(cx + 40, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, midY - 24);
    ctx.moveTo(right, midY + 24);
    ctx.lineTo(right, bot);
    ctx.lineTo(left, bot);
    ctx.lineTo(left, midY + 14);
    ctx.stroke();

    // Switch on top wire
    ctx.strokeStyle = d.switchClosed ? ACCENTS.motion.hex : ACCENTS.electric.hex;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 40, top);
    ctx.lineTo(cx + 40, d.switchClosed ? top : top - 22);
    ctx.stroke();
    ctx.fillStyle = t.textMuted;
    drawMathText(ctx, d.switchClosed ? 'S (zu)' : 'S (offen)', cx, top - 28, monoSm, 9.5, 'center');

    // DC source on left
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(left - 16, midY - 12);
    ctx.lineTo(left + 16, midY - 12);
    ctx.stroke();
    ctx.strokeStyle = ACCENTS.magnetic.hex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(left - 9, midY + 12);
    ctx.lineTo(left + 9, midY + 12);
    ctx.stroke();
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `U₀ = ${d.voltageV} V`, left - 22, midY + 4, monoSm, 10, 'right');

    // Load Lamp / Resistor on right
    const lampBright = d.switchClosed && d.uLoadV > 1.5;
    if (d.preset === 'divider') {
      ctx.fillStyle = t.bgSurface;
      ctx.strokeStyle = t.borderStrong;
      ctx.fillRect(right - 16, midY - 24, 32, 48);
      ctx.strokeRect(right - 16, midY - 24, 32, 48);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `R_L`, right, midY + 4, monoSm, 10, 'center');
      // Auxiliary resistor on bottom
      ctx.fillStyle = t.bgSurface;
      ctx.fillRect(cx - 28, bot - 13, 56, 26);
      ctx.strokeRect(cx - 28, bot - 13, 56, 26);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `R_V=${d.rAuxOhm}Ω`, cx, bot + 4, monoSm, 9.5, 'center');
    } else {
      ctx.fillStyle = lampBright ? ACCENTS.electric.hex : t.bgSurface;
      ctx.globalAlpha = lampBright ? 0.35 : 1;
      ctx.beginPath();
      ctx.arc(right, midY, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = lampBright ? ACCENTS.electric.hex : t.borderStrong;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(right, midY, 22, 0, Math.PI * 2);
      ctx.moveTo(right - 14, midY - 14);
      ctx.lineTo(right + 14, midY + 14);
      ctx.moveTo(right + 14, midY - 14);
      ctx.lineTo(right - 14, midY + 14);
      ctx.stroke();
      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, lampBright ? 'Lampe AN' : 'Lampe AUS', right + 28, midY + 4, monoSm, 10, 'left');
    }

    // Draw Ammeter & Voltmeter circles cleanly according to preset!
    const drawMeter = (mx: number, my: number, letter: 'A' | 'V', valText: string, err: boolean) => {
      ctx.fillStyle = t.bgElevated;
      ctx.strokeStyle = err ? ACCENTS.lorentz.hex : letter === 'A' ? ACCENTS.electric.hex : ACCENTS.magnetic.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = err ? ACCENTS.lorentz.hex : t.textPrimary;
      drawMathText(ctx, letter, mx, my + 4, mono, 13, 'center');
      drawMathText(ctx, valText, mx, my + 34, monoSm, 9.5, 'center');
    };

    if (d.preset === 'ammeterWrong') {
      // Ammeter mistakenly wired in PARALLEL across load!
      const px = right - 95;
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px, top);
      ctx.lineTo(px, bot);
      ctx.stroke();
      drawMeter(px, midY, 'A', 'KURZSCHLUSS!', true);
    } else if (d.preset === 'voltmeterWrong') {
      // Voltmeter mistakenly wired in SERIES on top wire!
      drawMeter(left + 90, top, 'V', `${d.voltageV} V (sperrt!)`, true);
    } else {
      // Correct wiring: A in series (top-left), V parallel across load!
      drawMeter(left + 95, top, 'A', `${d.iCircuitA.toFixed(2).replace('.', ',')} A`, false);
      const px = right - 95;
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(px, top);
      ctx.lineTo(px, bot);
      ctx.stroke();
      ctx.setLineDash([]);
      drawMeter(px, midY, 'V', `${d.uLoadV.toFixed(1).replace('.', ',')} V`, false);
    }

    ctx.fillStyle = t.textSecondary;
    drawMathText(
      ctx,
      d.faultKind === 'short'
        ? 'FEHLER: Amperemeter hat R_i ≈ 0,05 Ω → parallel entsteht ein Kurzschluss!'
        : d.faultKind === 'open'
          ? 'FEHLER: Voltmeter hat R_i ≈ 10 MΩ → in Reihe fließt praktisch kein Strom!'
          : 'DIN-Norm: Amperemeter (A) immer in REIHE · Voltmeter (V) immer PARALLEL',
      w / 2,
      h - 18,
      monoSm,
      10,
      'center'
    );
  }
}

// ============================================================================
// NEW SCIENCE DOMAINS 2D RENDERER (THERMO, ASTRO, AERO)
// ============================================================================
export function renderScience2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: Extract<View2DSpec, { kind: 'science2D' }>,
  t: ThemePalette
): void {
  const mono = '500 11px "JetBrains Mono", monospace';
  const monoSm = '500 10px "JetBrains Mono", monospace';

  // 7.1 IDEAL GAS PISTON CHAMBER
  if (spec.variant === 'idealGas' && spec.idealGas) {
    const d = spec.idealGas;
    const chW = Math.min(340, w * 0.48);
    const chH = h - 140;
    const chX = w * 0.14;
    const chY = 72;
    const pistonY = chY + (1 - d.volFrac) * (chH - 36);

    // Cylinder frame
    ctx.fillStyle = t.bgCanvas;
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 2;
    ctx.fillRect(chX, chY, chW, chH);
    ctx.strokeRect(chX, chY, chW, chH);

    // Movable aluminum piston
    ctx.fillStyle = t.bgElevated;
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.fillRect(chX + 2, pistonY - 14, chW - 4, 14);
    ctx.strokeRect(chX + 2, pistonY - 14, chW - 4, 14);
    // Piston rod
    ctx.fillStyle = t.borderStrong;
    ctx.fillRect(chX + chW / 2 - 5, chY - 12, 10, Math.max(0, pistonY - chY - 2));

    // Bouncing gas molecules colored by temperature
    const pCol = d.tempK > 550 ? ACCENTS.lorentz.hex : d.tempK < 220 ? ACCENTS.magnetic.hex : ACCENTS.electric.hex;
    ctx.fillStyle = pCol;
    for (const p of d.particles) {
      const px = chX + 6 + p.x * (chW - 12);
      const py = chY + 6 + p.y * (chH - 12);
      if (py < pistonY + 4) continue;
      ctx.beginPath();
      ctx.arc(px, py, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Right readout gauge panel
    const gx = chX + chW + 26;
    const gw = Math.max(170, w - gx - 28);
    drawCard(ctx, gx, chY, gw, 168, t, pCol);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, 'Zustandsgrößen', gx + 12, chY + 22, mono, 11.5, 'left');
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `p = ${d.pressureKpa.toFixed(1).replace('.', ',')} kPa`, gx + 12, chY + 52, mono, 11, 'left');
    drawMathText(ctx, `T = ${d.tempK} K (${(d.tempK - 273.15).toFixed(0)} °C)`, gx + 12, chY + 78, mono, 11, 'left');
    drawMathText(ctx, `v_rms = ${d.vRmsMs.toFixed(0)} m/s`, gx + 12, chY + 104, mono, 11, 'left');
    drawMathText(ctx, `p · V = n · R · T`, gx + 12, chY + 142, mono, 11, 'left');

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'Mikroskopisches Teilchenmodell: Wandstöße pro Fläche und Zeit erzeugen den Druck p', w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 7.2 CAR BRAKE DISC & THERMAL FADING
  if (spec.variant === 'carBrake' && spec.carBrake) {
    const d = spec.carBrake;
    const cx = w * 0.34;
    const cy = h * 0.52;
    const rOuter = Math.min(w * 0.2, h * 0.3);
    const heat = Math.min(1, Math.max(0, (d.discTempC - 60) / 680));

    // Rotating vented brake rotor
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(d.time * Math.max(0, d.vNowKmh * 0.08));
    ctx.fillStyle = t.bgElevated;
    ctx.strokeStyle = heat > 0.55 ? ACCENTS.lorentz.hex : heat > 0.25 ? ACCENTS.electric.hex : t.borderStrong;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Thermal glow ring on friction surface
    if (heat > 0.08) {
      ctx.strokeStyle = heat > 0.5 ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
      ctx.globalAlpha = 0.2 + heat * 0.65;
      ctx.lineWidth = rOuter * 0.34;
      ctx.beginPath();
      ctx.arc(0, 0, rOuter * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Radial cooling slots & center hub
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rOuter * 0.48, Math.sin(a) * rOuter * 0.48);
      ctx.lineTo(Math.cos(a + 0.16) * rOuter * 0.92, Math.sin(a + 0.16) * rOuter * 0.92);
      ctx.stroke();
    }
    ctx.fillStyle = t.bgSurface;
    ctx.beginPath();
    ctx.arc(0, 0, rOuter * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Red brake caliper fixed on right edge
    ctx.fillStyle = ACCENTS.lorentz.hex;
    ctx.fillRect(cx + rOuter * 0.62, cy - rOuter * 0.42, rOuter * 0.46, rOuter * 0.84);
    ctx.strokeStyle = t.borderStrong;
    ctx.strokeRect(cx + rOuter * 0.62, cy - rOuter * 0.42, rOuter * 0.46, rOuter * 0.84);

    // Right energy split & temperature gauge
    const rx = w * 0.59;
    const rw = w - rx - 30;
    drawCard(ctx, rx, 72, rw, 198, t, d.fadingFrac > 0.05 ? ACCENTS.lorentz.hex : ACCENTS.motion.hex);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, 'Energiebilanz & Fading', rx + 12, 94, mono, 11.5, 'left');
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `Tempo: ${d.vNowKmh.toFixed(0)} / ${d.v0Kmh} km/h`, rx + 12, 122, mono, 10.5, 'left');
    drawMathText(ctx, `Bremsweg: ${d.sBrakeM.toFixed(1).replace('.', ',')} m (${d.tBrakeS.toFixed(1).replace('.', ',')} s)`, rx + 12, 144, mono, 10.5, 'left');
    ctx.fillStyle = d.discTempC > 550 ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
    drawMathText(ctx, `Scheibe: ${d.discTempC.toFixed(0)} °C${d.fadingFrac > 0.05 ? ' (FADING!)' : ''}`, rx + 12, 168, mono, 11, 'left');
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `Reibungswärme: ${d.eHeatKj.toFixed(0)} kJ`, rx + 12, 196, monoSm, 10, 'left');
    ctx.fillStyle = ACCENTS.motion.hex;
    drawMathText(ctx, `Rekuperation: ${d.eRegenKj.toFixed(0)} kJ`, rx + 12, 216, monoSm, 10, 'left');

    // Temperature bar (0..800 °C, fading line at 550 °C)
    const barW = rw - 24;
    ctx.fillStyle = t.bgCanvas;
    ctx.fillRect(rx + 12, 236, barW, 14);
    ctx.fillStyle = d.discTempC > 550 ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
    ctx.fillRect(rx + 12, 236, Math.min(barW, (d.discTempC / 800) * barW), 14);
    const fadeX = rx + 12 + (550 / 800) * barW;
    ctx.strokeStyle = t.textPrimary;
    ctx.beginPath();
    ctx.moveTo(fadeX, 232);
    ctx.lineTo(fadeX, 254);
    ctx.stroke();

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'Fading-Grenze bei 550 °C markiert · ½·m·v² = c·m_Fe·ΔT + E_Rekup', w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 7.3 HEAT PUMP & CARNOT ENERGY FLOW
  if (spec.variant === 'heatPump' && spec.heatPump) {
    const d = spec.heatPump;
    const midY = h * 0.52;
    const boxW = Math.min(148, w * 0.22);
    const boxH = 112;
    const xCold = w * 0.14;
    const xComp = w * 0.5 - boxW * 0.45;
    const xHot = w * 0.86 - boxW;

    drawCard(ctx, xCold, midY - boxH / 2, boxW, boxH, t, ACCENTS.magnetic.hex);
    ctx.fillStyle = ACCENTS.magnetic.hex;
    drawMathText(ctx, 'UMWELT (KALT)', xCold + 10, midY - 26, monoSm, 9.5, 'left');
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `${d.tColdC} °C`, xCold + 10, midY + 2, mono, 14, 'left');
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `Q̇_zu = ${d.qInKw.toFixed(2).replace('.', ',')} kW`, xCold + 10, midY + 30, monoSm, 10, 'left');

    drawCard(ctx, xComp, midY - 46, boxW * 0.9, 92, t, ACCENTS.electric.hex);
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, 'WÄRMEPUMPE', xComp + 10, midY - 18, monoSm, 9.5, 'left');
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `COP = ${d.copReal.toFixed(2).replace('.', ',')}`, xComp + 10, midY + 8, mono, 12.5, 'left');
    ctx.fillStyle = t.textMuted;
    drawMathText(ctx, `Carnot ${d.copCarnot.toFixed(1).replace('.', ',')}`, xComp + 10, midY + 28, monoSm, 9.5, 'left');

    drawCard(ctx, xHot, midY - boxH / 2, boxW, boxH, t, ACCENTS.lorentz.hex);
    ctx.fillStyle = ACCENTS.lorentz.hex;
    drawMathText(ctx, 'HEIZKREIS (WARM)', xHot + 10, midY - 26, monoSm, 9.5, 'left');
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `${d.tHotC} °C`, xHot + 10, midY + 2, mono, 14, 'left');
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `Q̇_ab = ${d.qOutKw.toFixed(2).replace('.', ',')} kW`, xHot + 10, midY + 30, monoSm, 10, 'left');

    // Proportional energy flow arrows (1. Hauptsatz!)
    drawArrow(ctx, xCold + boxW + 6, midY, xComp - 6, midY, ACCENTS.magnetic.hex, 3.2);
    drawArrow(ctx, xComp + boxW * 0.9 + 6, midY, xHot - 6, midY, ACCENTS.lorentz.hex, 4.4);
    drawArrow(ctx, xComp + boxW * 0.45, midY - 96, xComp + boxW * 0.45, midY - 48, ACCENTS.electric.hex, 2.8);
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, `Strom P_el = ${d.wElKw.toFixed(1).replace('.', ',')} kW`, xComp + boxW * 0.45, midY - 104, monoSm, 10, 'center');

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, '1. Hauptsatz: Q̇_ab = Q̇_zu + P_el · 2. Hauptsatz begrenzt COP ≤ T_warm / (T_warm − T_kalt)', w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 7.4 GREENHOUSE RADIATION BUDGET
  if (spec.variant === 'greenhouse' && spec.greenhouse) {
    const d = spec.greenhouse;
    const groundY = h * 0.78;
    const atmTopY = h * 0.34;
    const atmH = 54;

    // Ground & atmosphere layer
    ctx.fillStyle = t.bgElevated;
    ctx.fillRect(28, groundY, w - 56, h - groundY - 42);
    ctx.strokeStyle = t.borderStrong;
    ctx.beginPath();
    ctx.moveTo(28, groundY);
    ctx.lineTo(w - 28, groundY);
    ctx.stroke();

    // CO2-density tinted atmosphere band
    const co2Alpha = Math.min(0.45, 0.12 + ((d.co2Ppm - 180) / 820) * 0.33);
    ctx.fillStyle = ACCENTS.magnetic.hex;
    ctx.globalAlpha = co2Alpha;
    ctx.fillRect(28, atmTopY, w - 56, atmH);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ACCENTS.magnetic.hex;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(28, atmTopY, w - 56, atmH);
    ctx.setLineDash([]);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `Atmosphäre · CO₂ = ${d.co2Ppm} ppm (IR-Absorption ${(d.absorbedIrFrac * 100).toFixed(0)} %)`, w * 0.5, atmTopY + 30, monoSm, 10.5, 'center');

    // Incoming shortwave solar beam + Albedo reflection
    const sx = w * 0.24;
    drawArrow(ctx, sx - 35, 68, sx, groundY - 4, ACCENTS.electric.hex, 3.6);
    drawArrow(ctx, sx, groundY - 4, sx + 55, 76, ACCENTS.electric.hex, Math.max(1.2, d.albedo * 5.5));
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, `Sonne (${(d.solarWm2 / 4).toFixed(0)} W/m²)`, sx - 20, 62, monoSm, 10, 'center');
    drawMathText(ctx, `Albedo ${(d.albedo * 100).toFixed(0)} %`, sx + 58, 70, monoSm, 9.5, 'left');

    // Outgoing IR & Greenhouse back-radiation
    const irX = w * 0.64;
    drawArrow(ctx, irX, groundY - 4, irX, atmTopY + atmH + 2, ACCENTS.lorentz.hex, 3.8);
    drawArrow(ctx, irX + 34, atmTopY + atmH + 2, irX + 34, groundY - 4, ACCENTS.lorentz.hex, 2 + d.absorbedIrFrac * 2.5);
    drawArrow(ctx, irX, atmTopY - 2, irX, 72, ACCENTS.lorentz.hex, 2.2);
    ctx.fillStyle = ACCENTS.lorentz.hex;
    drawMathText(ctx, 'IR ins All', irX, 66, monoSm, 10, 'center');
    drawMathText(ctx, 'Gegenstrahlung', irX + 46, (atmTopY + atmH + groundY) * 0.5, monoSm, 10, 'left');

    ctx.fillStyle = t.textPrimary;
    drawMathText(
      ctx,
      `Erdboden: T = ${d.tSurfC.toFixed(1).replace('.', ',')} °C (ohne Atmosphäre: ${d.tNoAtmC.toFixed(1).replace('.', ',')} °C)`,
      w * 0.5,
      groundY + 24,
      mono,
      11.5,
      'center'
    );
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `Strahlungsantrieb ΔF = ${d.netForcingWm2 >= 0 ? '+' : ''}${d.netForcingWm2.toFixed(2).replace('.', ',')} W/m² (Referenz 280 ppm)`, w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 8.1 ROCKET ASCENT PROFILE & MAX-Q
  if (spec.variant === 'rocket' && spec.rocket) {
    const d = spec.rocket;
    const colX = w * 0.25;
    const topY = 70;
    const botY = h - 62;
    const spanH = botY - topY;

    // Atmosphere altitude bands (Troposphere -> Stratosphere -> Kármán 100 km)
    const karmanY = botY - (100 / 220) * spanH;
    ctx.strokeStyle = ACCENTS.magnetic.hex;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(42, karmanY);
    ctx.lineTo(w * 0.5, karmanY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ACCENTS.magnetic.hex;
    drawMathText(ctx, '100 km Kármán-Linie', w * 0.49, karmanY - 6, monoSm, 9.5, 'right');

    // Rocket position on altitude rail
    const normAlt = Math.min(1, d.altKm / 220);
    const ry = botY - 14 - normAlt * (spanH - 28);
    // Vertical altitude axis
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(colX - 48, topY);
    ctx.lineTo(colX - 48, botY);
    ctx.stroke();

    // Rocket body
    ctx.fillStyle = t.textPrimary;
    ctx.fillRect(colX - 7, ry - 20, 14, 28);
    ctx.fillStyle = ACCENTS.lorentz.hex;
    ctx.beginPath();
    ctx.moveTo(colX - 7, ry - 20);
    ctx.lineTo(colX, ry - 34);
    ctx.lineTo(colX + 7, ry - 20);
    ctx.closePath();
    ctx.fill();
    if (!d.burnedOut) {
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.beginPath();
      ctx.moveTo(colX - 6, ry + 8);
      ctx.lineTo(colX, ry + 26 + ((d.time * 40) % 10));
      ctx.lineTo(colX + 6, ry + 8);
      ctx.closePath();
      ctx.fill();
    }

    // Telemetry card on right
    const rx = w * 0.54;
    const rw = w - rx - 28;
    drawCard(ctx, rx, 70, rw, 212, t, d.burnedOut ? ACCENTS.motion.hex : ACCENTS.electric.hex);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `Stufe ${d.stage === 3 ? 'MECO (Aus)' : d.stage}`, rx + 12, 92, mono, 12, 'left');
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `Höhe h = ${d.altKm.toFixed(1).replace('.', ',')} km`, rx + 12, 120, mono, 11, 'left');
    drawMathText(ctx, `Tempo v = ${d.vMs.toFixed(0)} m/s`, rx + 12, 142, mono, 11, 'left');
    drawMathText(ctx, `Beschl. a = ${d.aMs2.toFixed(1).replace('.', ',')} m/s²`, rx + 12, 164, mono, 11, 'left');
    drawMathText(ctx, `Restmasse m = ${d.massT.toFixed(0)} / ${d.m0T} t`, rx + 12, 186, mono, 11, 'left');
    drawMathText(ctx, `Max-Q = ${d.maxQKpa.toFixed(1).replace('.', ',')} kPa`, rx + 12, 210, monoSm, 10, 'left');
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, `Ideal Δv = ${d.deltaVMs.toFixed(0)} m/s`, rx + 12, 236, mono, 11, 'left');

    // Propellant tank bar
    const fuelPct = Math.max(0, Math.min(1, (d.massT - d.dryMassT) / Math.max(1, d.m0T - d.dryMassT)));
    ctx.fillStyle = t.bgCanvas;
    ctx.fillRect(rx + 12, 252, rw - 24, 14);
    ctx.fillStyle = ACCENTS.magnetic.hex;
    ctx.fillRect(rx + 12, 252, fuelPct * (rw - 24), 14);

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'Wechsle rechts auf „Ableitung“ für die 4-Kanal-Kaskade h(t) → v(t) → a(t) → m(t)', w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 8.2 HERTZSPRUNG-RUSSELL DIAGRAM (LOG-LOG, REVERSED TEMPERATURE AXIS!)
  if (spec.variant === 'hrd' && spec.hrd) {
    const d = spec.hrd;
    const padL = 68;
    const padR = 32;
    const padT = 74;
    const padB = 64;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    // Map log10(T) from 4.6 (40,000 K LEFT) to 3.4 (2,500 K RIGHT)
    const mapX = (tempK: number) => padL + ((4.6 - Math.log10(Math.max(2500, Math.min(40000, tempK)))) / 1.2) * pw;
    // Map log10(L/L_sun) from -4 (BOTTOM) to +6 (TOP)
    const mapY = (lum: number) => padT + ((6 - Math.max(-4, Math.min(6, Math.log10(Math.max(1e-4, lum))))) / 10) * ph;

    // Axes
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + ph);
    ctx.lineTo(padL + pw, padT + ph);
    ctx.stroke();

    // Spectral class ticks along top
    const classes: Array<[string, number]> = [
      ['O', 33000], ['B', 17000], ['A', 9000], ['F', 6800], ['G', 5778], ['K', 4500], ['M', 3200],
    ];
    ctx.fillStyle = t.textMuted;
    for (const [cls, tk] of classes) {
      const x = mapX(tk);
      ctx.fillRect(x, padT + ph, 1, 5);
      drawMathText(ctx, cls, x, padT - 8, mono, 10.5, 'center');
      drawMathText(ctx, `${(tk / 1000).toFixed(tk < 10000 ? 1 : 0)}k`, x, padT + ph + 16, monoSm, 9, 'center');
    }

    // Main sequence band
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mapX(32000), mapY(1e5));
    ctx.bezierCurveTo(mapX(10000), mapY(40), mapX(5778), mapY(1), mapX(3000), mapY(0.002));
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = t.textMuted;
    drawMathText(ctx, 'Hauptreihe', mapX(9500), mapY(4) + 22, monoSm, 9.5, 'center');

    // Red Giant & White Dwarf regions
    ctx.fillStyle = ACCENTS.lorentz.hex;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.ellipse(mapX(3900), mapY(250), 46, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    drawMathText(ctx, 'Rote Riesen', mapX(3900), mapY(1200), monoSm, 9.5, 'center');

    ctx.fillStyle = ACCENTS.magnetic.hex;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.ellipse(mapX(15000), mapY(0.006), 44, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    drawMathText(ctx, 'Weiße Zwerge', mapX(15000), mapY(0.0007), monoSm, 9.5, 'center');

    // Sun reference dot
    const sx = mapX(5778);
    const sy = mapY(1);
    ctx.strokeStyle = t.textPrimary;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.stroke();
    drawMathText(ctx, '☉ Sonne', sx + 9, sy + 4, monoSm, 9.5, 'left');

    // Active star marker
    const px = mapX(d.tempK);
    const py = mapY(d.lumSolar);
    const starCol = d.tempK > 9500 ? ACCENTS.magnetic.hex : d.tempK < 4200 ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
    ctx.fillStyle = starCol;
    ctx.beginPath();
    ctx.arc(px, py, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `Spektralklasse ${d.spectralClass} · T = ${d.tempK.toFixed(0)} K · L = ${d.lumSolar < 0.1 ? d.lumSolar.toFixed(4) : d.lumSolar.toFixed(1)} L_☉`, w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 8.3 COSMOLOGICAL REDSHIFT SPECTROSCOPY
  if (spec.variant === 'redshift' && spec.redshift) {
    const d = spec.redshift;
    const padX = 48;
    const sw = w - padX * 2;
    const lMin = 380;
    const lMax = 920;
    const mapL = (nm: number) => padX + ((nm - lMin) / (lMax - lMin)) * sw;
    const balmer = [
      { name: 'H_δ', nm: 410.2 },
      { name: 'H_γ', nm: 434.0 },
      { name: 'H_β', nm: 486.1 },
      { name: 'H_α', nm: 656.3 },
    ];

    const drawSpecBar = (y: number, label: string, shiftFactor: number) => {
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, label, padX, y - 10, mono, 11, 'left');
      // Continuous visible band + NIR extension
      for (let i = 0; i < sw; i += 2) {
        const nm = lMin + (i / sw) * (lMax - lMin);
        ctx.fillStyle = nm <= 740 ? wavelengthToHex(nm) : t.bgElevated;
        ctx.globalAlpha = nm <= 740 ? 0.35 : 0.85;
        ctx.fillRect(padX + i, y, 2, 46);
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = t.borderStrong;
      ctx.strokeRect(padX, y, sw, 46);

      for (const ln of balmer) {
        const obs = ln.nm * shiftFactor;
        if (obs > lMax) continue;
        const x = mapL(obs);
        ctx.strokeStyle = obs <= 740 ? wavelengthToHex(obs) : ACCENTS.lorentz.hex;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 46);
        ctx.stroke();
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, `${ln.name}`, x, y + 60, monoSm, 9.5, 'center');
      }
    };

    const yLab = h * 0.28;
    const yGal = h * 0.58;
    drawSpecBar(yLab, 'Labor-Ruhespektrum (z = 0 · Wasserstoff-Balmer-Serie)', 1);
    drawSpecBar(yGal, `Galaxie in d = ${d.distMpc} Mpc (Rotverschiebung z = ${d.zRedshift.toFixed(3).replace('.', ',')})`, 1 + d.zRedshift);

    // Shift arrow on H_alpha
    const x0 = mapL(656.3);
    const x1 = Math.min(padX + sw - 4, mapL(d.lambdaObsNm));
    if (x1 - x0 > 6) {
      drawArrow(ctx, x0, yLab + 46, x1, yGal - 2, ACCENTS.lorentz.hex, 2);
    }

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `H_α: 656,3 nm → ${d.lambdaObsNm.toFixed(1).replace('.', ',')} nm · v = H₀·d = ${d.vKms.toFixed(0)} km/s`, w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 8.4 BLACK HOLE SCHWARZSCHILD HORIZON & GRAVITATIONAL LENSING
  if (spec.variant === 'blackhole' && spec.blackhole) {
    const d = spec.blackhole;
    const cx = w * 0.52;
    const cy = h * 0.54;
    const rPx = Math.min(w, h) * 0.068; // 1 r_S in px

    // Photon sphere (1.5 r_S) & critical capture cross-section (2.60 r_S)
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, rPx * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = ACCENTS.lorentz.hex;
    ctx.beginPath();
    ctx.arc(cx, cy, rPx * 2.598, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Event horizon
    ctx.fillStyle = '#07080A';
    ctx.strokeStyle = t.textPrimary;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Light geodesic coming from left at height b = impactRs * rPx
    const bPx = d.impactRs * rPx;
    const yStart = cy - bPx;
    ctx.strokeStyle = d.captured ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(36, yStart);
    if (d.captured) {
      ctx.quadraticCurveTo(cx - rPx * 0.4, yStart, cx + rPx * 0.1, cy - rPx * 0.6);
      ctx.quadraticCurveTo(cx + rPx * 0.5, cy, cx, cy);
    } else {
      const deflRad = (d.deflectDeg * Math.PI) / 180;
      const midX = cx;
      const midY = cy - Math.max(rPx * 1.55, bPx * 0.86);
      const endX = w - 36;
      const endY = midY + Math.tan(Math.min(1.25, deflRad)) * (endX - midX);
      ctx.quadraticCurveTo(midX, midY, endX, Math.min(h - 46, endY));
    }
    ctx.stroke();

    // Labels
    ctx.fillStyle = t.textMuted;
    drawMathText(ctx, 'r_S (Horizont)', cx, cy + rPx + 14, monoSm, 9.5, 'center');
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, '1,5 r_S Photonensphäre', cx + rPx * 1.6, cy - rPx * 1.1, monoSm, 9.5, 'left');
    ctx.fillStyle = ACCENTS.lorentz.hex;
    drawMathText(ctx, '2,60 r_S Einfang', cx + rPx * 2.65, cy + 4, monoSm, 9.5, 'left');

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `M = ${d.massSolar} M_☉ · r_S = ${d.rsKm.toFixed(1).replace('.', ',')} km · b = ${d.impactRs.toFixed(2).replace('.', ',')} r_S`, w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 9.1 AIRFOIL WIND TUNNEL (STREAMLINES + STALL VORTICES!)
  if (spec.variant === 'airfoil' && spec.airfoil) {
    const d = spec.airfoil;
    const cx = w * 0.46;
    const cy = h * 0.54;
    const chord = Math.min(260, w * 0.38);
    const alphaRad = (d.alphaDeg * Math.PI) / 180;

    // Animated streamlines flowing left to right
    const nLines = 9;
    const phase = (d.time * (d.vMs / 25)) % 1;
    for (let i = 0; i < nLines; i++) {
      const yOff = (i - (nLines - 1) / 2) * 26;
      const isUpperWake = d.stalled && yOff <= 10 && yOff >= -55;
      ctx.strokeStyle = isUpperWake ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex;
      ctx.globalAlpha = isUpperWake ? 0.78 : 0.62;
      ctx.lineWidth = isUpperWake ? 1.6 : 1.3;
      ctx.beginPath();
      for (let s = 0; s <= 44; s++) {
        const u = s / 44;
        const x = 32 + u * (w - 64);
        const dx = (x - cx) / (chord * 0.65);
        const env = Math.exp(-dx * dx);
        // Upwash ahead, strong downwash behind wing (Newton III lift!)
        const downwash = dx > 0 ? Math.min(1, dx * 0.6) * d.cL * 18 : 0;
        const split = yOff <= 0 ? -env * (22 + Math.max(0, d.alphaDeg) * 1.1) : env * 14;
        const turb = isUpperWake && x > cx - chord * 0.1 ? Math.sin(x * 0.11 - d.time * 12 + i * 2) * 14 : 0;
        const y = cy + yOff + split + downwash + turb;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Moving tracer dot on laminar lines
      if (!isUpperWake) {
        const tx = 32 + ((phase + i * 0.17) % 1) * (w - 64);
        ctx.fillStyle = ACCENTS.electric.hex;
        ctx.beginPath();
        ctx.arc(tx, cy + yOff, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Cambered NACA airfoil polygon rotated by alpha (nose UP = negative screen angle!)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(alphaRad);
    ctx.fillStyle = t.bgElevated;
    ctx.strokeStyle = d.stalled ? ACCENTS.lorentz.hex : t.textPrimary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-chord * 0.45, 0);
    ctx.bezierCurveTo(-chord * 0.42, -26 - d.camber * 320, chord * 0.1, -24 - d.camber * 240, chord * 0.55, 0);
    ctx.bezierCurveTo(chord * 0.1, 10 - d.camber * 120, -chord * 0.42, 16, -chord * 0.45, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Lift & Drag vectors at quarter-chord
    const liftPx = Math.max(-75, Math.min(95, d.cL * 48));
    const dragPx = Math.min(85, d.cD * 140);
    drawArrow(ctx, cx, cy, cx, cy - liftPx, d.stalled ? ACCENTS.lorentz.hex : ACCENTS.motion.hex, 2.6);
    drawArrow(ctx, cx, cy, cx + dragPx, cy, ACCENTS.lorentz.hex, 2.4);
    ctx.fillStyle = d.stalled ? ACCENTS.lorentz.hex : ACCENTS.motion.hex;
    drawMathText(ctx, `F_A = ${d.liftKn.toFixed(0)} kN`, cx + 8, cy - liftPx - 6, monoSm, 10, 'left');
    ctx.fillStyle = ACCENTS.lorentz.hex;
    drawMathText(ctx, `F_W = ${d.dragKn.toFixed(1).replace('.', ',')} kN`, cx + dragPx + 8, cy + 4, monoSm, 10, 'left');

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `Anstellwinkel α = ${d.alphaDeg.toFixed(1).replace('.', ',')}° · v = ${(d.vMs * 3.6).toFixed(0)} km/h · c_A = ${d.cL.toFixed(2).replace('.', ',')}`, w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 9.2 AIRCRAFT RTO RUNWAY & CARBON BRAKES
  if (spec.variant === 'aircraftRto' && spec.aircraftRto) {
    const d = spec.aircraftRto;
    const padX = 36;
    const rwyY = h * 0.56;
    const rwyH = 58;
    const totalW = w - padX * 2;
    const rwyEndPx = padX + totalW * 0.86; // Leave 14% overrun safety zone!
    const rwySpan = rwyEndPx - padX;

    // Runway asphalt / wet / icy tint
    ctx.fillStyle = d.surface === 'ice' ? ACCENTS.magnetic.hex : t.bgElevated;
    ctx.globalAlpha = d.surface === 'ice' ? 0.25 : 1;
    ctx.fillRect(padX, rwyY, rwySpan, rwyH);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padX, rwyY, rwySpan, rwyH);

    // Overrun red safety zone beyond runway end
    ctx.fillStyle = ACCENTS.lorentz.hex;
    ctx.globalAlpha = d.overrun ? 0.35 : 0.14;
    ctx.fillRect(rwyEndPx, rwyY, totalW - rwySpan, rwyH);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ACCENTS.lorentz.hex;
    ctx.strokeRect(rwyEndPx, rwyY, totalW - rwySpan, rwyH);
    ctx.fillStyle = ACCENTS.lorentz.hex;
    drawMathText(ctx, 'ENDE', rwyEndPx, rwyY - 8, monoSm, 9.5, 'center');

    // Runway centerline dashes
    ctx.strokeStyle = t.textMuted;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(padX + 16, rwyY + rwyH / 2);
    ctx.lineTo(rwyEndPx - 12, rwyY + rwyH / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Distance markers
    ctx.fillStyle = t.textMuted;
    for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
      const mx = padX + frac * rwySpan;
      drawMathText(ctx, `${Math.round(frac * d.runwayM)} m`, mx, rwyY + rwyH + 16, monoSm, 9.5, 'center');
    }

    // Aircraft silhouette along runway
    const acX = padX + Math.min(1.12, d.usedM / Math.max(100, d.runwayM)) * rwySpan;
    const acY = rwyY + rwyH / 2;
    ctx.fillStyle = t.textPrimary;
    // Fuselage + swept wings
    ctx.beginPath();
    ctx.moveTo(acX + 20, acY);
    ctx.lineTo(acX - 18, acY - 4);
    ctx.lineTo(acX - 18, acY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(acX + 4, acY);
    ctx.lineTo(acX - 8, acY - 22);
    ctx.lineTo(acX - 13, acY - 22);
    ctx.lineTo(acX - 4, acY);
    ctx.lineTo(acX - 13, acY + 22);
    ctx.lineTo(acX - 8, acY + 22);
    ctx.closePath();
    ctx.fill();

    // Glowing carbon brake dots under main gear
    if (d.brakeTempC > 250) {
      ctx.fillStyle = d.brakeTempC > 850 ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
      ctx.beginPath();
      ctx.arc(acX - 4, acY - 7, 3.8, 0, Math.PI * 2);
      ctx.arc(acX - 4, acY + 7, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Telemetry strip at top
    const cardW = (totalW - 24) / 3;
    drawCard(ctx, padX, 64, cardW, 60, t, d.overrun ? ACCENTS.lorentz.hex : ACCENTS.motion.hex);
    drawCard(ctx, padX + cardW + 12, 64, cardW, 60, t, ACCENTS.electric.hex);
    drawCard(ctx, padX + (cardW + 12) * 2, 64, cardW, 60, t, d.brakeTempC > 850 ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex);

    ctx.fillStyle = t.textMuted;
    drawMathText(ctx, `${d.aircraft.toUpperCase()} · TEMPO`, padX + 10, 82, monoSm, 9.5, 'left');
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `${d.vNowKts.toFixed(0)} / ${d.v1Kts} kt`, padX + 10, 106, mono, 12, 'left');

    ctx.fillStyle = t.textMuted;
    drawMathText(ctx, 'BAHN-RESERVE', padX + cardW + 22, 82, monoSm, 9.5, 'left');
    ctx.fillStyle = d.overrun ? ACCENTS.lorentz.hex : ACCENTS.motion.hex;
    drawMathText(ctx, d.overrun ? `OVERRUN +${(d.usedM - d.runwayM).toFixed(0)} m` : `${(d.runwayM - d.usedM).toFixed(0)} m frei`, padX + cardW + 22, 106, mono, 11.5, 'left');

    ctx.fillStyle = t.textMuted;
    drawMathText(ctx, 'KARBON-BREMSEN', padX + (cardW + 12) * 2 + 10, 82, monoSm, 9.5, 'left');
    ctx.fillStyle = d.brakeTempC > 850 ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
    drawMathText(ctx, `${d.brakeTempC.toFixed(0)} °C`, padX + (cardW + 12) * 2 + 10, 106, mono, 12, 'left');

    ctx.fillStyle = t.textSecondary;
    drawMathText(
      ctx,
      `Spoiler: ${d.spoilersOn ? 'AUSGEFAHREN' : 'AUS!'} · Schubumkehr: ${d.reverserOn ? 'AKTIV' : 'AUS'} · Piste: ${d.surface === 'dry' ? 'trocken' : d.surface === 'wet' ? 'nass' : 'vereist'}`,
      w / 2,
      h - 18,
      monoSm,
      10,
      'center'
    );
  }
}
