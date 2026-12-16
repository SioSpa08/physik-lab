import { ACCENTS, planckKelvinToHex, sampleColormapHex, type THEMES, wavelengthToHex } from '../design/tokens';
import type { View2DSpec } from '../physics/simulations/types';
import { drawMathText } from './canvasMath';

type GpuFluidMod = typeof import('./gpuFluid2d');
let gpuFluidMod: GpuFluidMod | null = null;
let gpuFluidLoading = false;

function getGpuFluidMod(): GpuFluidMod | null {
  if (gpuFluidMod) return gpuFluidMod;
  if (!gpuFluidLoading) {
    gpuFluidLoading = true;
    void import('./gpuFluid2d').then((m) => {
      gpuFluidMod = m;
    });
  }
  return null;
}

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

/** Exact CIE-1931 Planck Blackbody RGB hex color from Kelvin temperature (800..30 000 K). */
function kelvinToRgbHex(tempK: number): string {
  return planckKelvinToHex(tempK);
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
  const trackY = h * 0.65;
  const trackW = w - padX * 2;

  const heatFrac = Math.min(1, Math.max(0, (d.railTempC - 22) / 140));
  ctx.fillStyle = t.bgElevated;
  ctx.fillRect(padX, trackY, trackW, 20);
  ctx.fillStyle = heatFrac > 0.1 ? sampleColormapHex('inferno', 0.25 + heatFrac * 0.72) : ACCENTS.neutral.hex;
  ctx.globalAlpha = 0.25 + heatFrac * 0.65;
  ctx.fillRect(padX, trackY, trackW, 8);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = t.borderStrong;
  ctx.lineWidth = 1;
  ctx.strokeRect(padX, trackY, trackW, 20);

  const maxDist = Math.max(1200, d.sBrakeM * 1.15);
  ctx.fillStyle = t.textMuted;
  for (let m = 0; m <= maxDist; m += 300) {
    const x = padX + (m / maxDist) * trackW;
    ctx.fillRect(x, trackY + 20, 1, 6);
    drawMathText(ctx, `${m} m`, x, trackY + 38, monoSm, 9.5, 'center');
  }

  const prog = Math.min(0.86, d.sBrakeM / maxDist);
  const trainX = padX + 24 + prog * (trackW - 140);
  const bogieY = trackY - 12 - d.airGapMm * 0.6;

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

  ctx.fillStyle = ACCENTS.lorentz.hex;
  ctx.fillRect(trainX - 86, bogieY - 24, 186, 4);

  ctx.fillStyle = ACCENTS.magnetic.hex;
  ctx.fillRect(trainX - 42, bogieY - 4, 88, 10);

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

  const cardY = 82;
  const cw = (trackW - 24) / 3;
  drawCard(ctx, padX, cardY, cw, 62, t, ACCENTS.motion.hex);
  drawCard(ctx, padX + cw + 12, cardY, cw, 62, t, d.handoverActive ? ACCENTS.lorentz.hex : ACCENTS.magnetic.hex);
  drawCard(ctx, padX + (cw + 12) * 2, cardY, cw, 62, t, ACCENTS.lorentz.hex);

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
// GRUNDPRINZIPIEN 2D RENDERER (MAGNET + HALL PROBE, CURRENT, CIRCUIT2D, OPTICS LENS)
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

  // 1) MAGNET LAB WITH INTERACTIVE DRAGGABLE HALL PROBE
  if (spec.variant === 'magnet' && spec.magnet) {
    const d = spec.magnet;
    const scale = Math.min(w, h) * 0.36;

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
            if (poles.some((sp) => sp.q < 0 && Math.hypot(x - sp.x, y - sp.y) < 13)) break;
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (d.showFilings) {
      ctx.save();
      ctx.strokeStyle = t.textSecondary;
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 260; i++) {
        const fx = 36 + (((i * 73.17) % 1) * (w - 72));
        const fy = 68 + (((i * 39.71 + 0.13) % 1) * (h - 122));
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

    if (d.showCompass) {
      const cols = 9;
      const rows = 5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = 54 + (c / (cols - 1)) * (w - 108);
          const py = 86 + (r / (rows - 1)) * (h - 150);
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

    // Draggable Interactive Hall Probe + Live Local B-Vector!
    const px = d.probeX * w;
    const py = d.probeY * h;
    const pb = sampleB(px, py);
    const pAng = Math.atan2(pb.by, pb.bx);
    ctx.save();
    ctx.fillStyle = t.bgSurface;
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawArrow(ctx, px - Math.cos(pAng) * 8, py - Math.sin(pAng) * 8, px + Math.cos(pAng) * 18, py + Math.sin(pAng) * 18, ACCENTS.electric.hex, 2.2, 6);
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, `Sonde: ${d.bProbeMt.toFixed(1).replace('.', ',')} mT`, px, py - 20, monoSm, 10, 'center');
    ctx.restore();

    ctx.fillStyle = t.textSecondary;
    drawMathText(
      ctx,
      'Ziehe mit der Maus über das Feld, um die Hall-Sonde zu positionieren · Kompass-Nord (rot) zeigt N → S',
      w / 2,
      h - 18,
      monoSm,
      10,
      'center'
    );
    return;
  }

  // 2) CURRENT FLOW & CLICKABLE SHORT CIRCUIT / 10-A FUSE
  if (spec.variant === 'current' && spec.current) {
    const d = spec.current;
    const left = w * 0.16;
    const right = w * 0.84;
    const top = h * 0.28;
    const bot = h * 0.72;
    const midY = (top + bot) * 0.5;

    const highCol = d.fuseBlown ? t.borderStrong : d.shortCircuit ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
    const midCol = d.fuseBlown ? t.borderStrong : ACCENTS.motion.hex;
    const lowCol = d.fuseBlown ? t.borderStrong : ACCENTS.magnetic.hex;

    ctx.lineCap = 'round';
    ctx.lineWidth = d.shortCircuit && !d.fuseBlown ? 4.2 : 2.6;

    ctx.strokeStyle = highCol;
    ctx.beginPath();
    ctx.moveTo(left, midY - 14);
    ctx.lineTo(left, top);
    ctx.lineTo(left + (right - left) * 0.25, top);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(left + (right - left) * 0.37, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, midY - 26);
    ctx.stroke();

    ctx.strokeStyle = lowCol;
    ctx.beginPath();
    ctx.moveTo(right, midY + 26);
    ctx.lineTo(right, bot);
    ctx.lineTo(left, bot);
    ctx.lineTo(left, midY + 14);
    ctx.stroke();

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
      ctx.fillStyle = t.bgSurface;
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.6;
      ctx.fillRect(midX - 16, midY - 26, 32, 52);
      ctx.strokeRect(midX - 16, midY - 26, 32, 52);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, 'R₁', midX, midY - 2, monoSm, 10, 'center');
      drawMathText(ctx, `${d.r1Ohm} Ω`, midX, midY + 12, monoSm, 9, 'center');
    } else if (d.topology === 'series') {
      ctx.strokeStyle = midCol;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(right, midY + 26);
      ctx.lineTo(right, bot);
      ctx.lineTo(cx + 30, bot);
      ctx.stroke();
      ctx.fillStyle = t.bgSurface;
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.6;
      ctx.fillRect(cx - 30, bot - 14, 60, 28);
      ctx.strokeRect(cx - 30, bot - 14, 60, 28);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `R₂ = ${d.r2Ohm} Ω`, cx, bot + 4, monoSm, 9.5, 'center');
    }

    ctx.fillStyle = t.bgSurface;
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.6;
    ctx.fillRect(right - 16, midY - 26, 32, 52);
    ctx.strokeRect(right - 16, midY - 26, 32, 52);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, d.topology === 'parallel' ? 'R₂' : 'R₁', right, midY - 2, monoSm, 10, 'center');
    drawMathText(ctx, `${d.topology === 'parallel' ? d.r2Ohm : d.r1Ohm} Ω`, right, midY + 12, monoSm, 9, 'center');

    // Interactive Short-circuit bridge zone (clickable!)
    const sx = left + (right - left) * 0.44;
    if (d.shortCircuit) {
      ctx.strokeStyle = d.fuseBlown ? t.borderStrong : ACCENTS.lorentz.hex;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sx, top);
      ctx.lineTo(sx, bot);
      ctx.stroke();
      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, 'KURZSCHLUSS (Klick)', sx, midY - 4, monoSm, 10, 'center');
      drawMathText(ctx, 'R ≈ 0,35 Ω', sx, midY + 10, monoSm, 9.5, 'center');
    } else {
      ctx.strokeStyle = t.borderHairline;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, top);
      ctx.lineTo(sx, midY - 14);
      ctx.moveTo(sx, midY + 14);
      ctx.lineTo(sx, bot);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, 'Brücke (Klick)', sx, midY + 3, monoSm, 9, 'center');
    }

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
    drawMathText(ctx, d.fuseBlown ? 'AUS! (Klick: tauschen)' : 'Sicherung 10 A', (fx1 + fx2) * 0.5, top - 18, monoSm, 9.5, 'center');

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

    if (!d.fuseBlown && d.iTotalA > 0.02) {
      const dir = d.showConventional ? 1 : -1;
      const speed = Math.min(2.2, 0.25 + d.iTotalA * 0.12);
      const phase = ((d.time * speed * dir) % 1 + 1) % 1;
      const loopW = d.shortCircuit ? (right - left) * 0.44 : right - left;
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
      // Also animate parallel branch R1 carriers + explicit current direction arrow!
      if (d.topology === 'parallel' && !d.shortCircuit) {
        const midX = (left + right) * 0.56;
        for (let j = 0; j < 4; j++) {
          const u = ((j / 4 + phase) % 1 + 1) % 1;
          ctx.fillStyle = d.showConventional ? ACCENTS.electric.hex : ACCENTS.electron.hex;
          ctx.beginPath();
          ctx.arc(midX, top + u * (bot - top), 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const arrCol = d.showConventional ? ACCENTS.electric.hex : ACCENTS.electron.hex;
      const ax1 = cx - dir * 36;
      const ax2 = cx + dir * 36;
      drawArrow(ctx, ax1, top - 16, ax2, top - 16, arrCol, 2, 6);
      ctx.fillStyle = arrCol;
      drawMathText(ctx, d.showConventional ? `I = ${d.iTotalA.toFixed(2).replace('.', ',')} A` : 'e⁻-Drift', cx, top - 24, monoSm, 9.5, 'center');
    }

    ctx.fillStyle = t.textSecondary;
    drawMathText(
      ctx,
      `${d.showConventional ? 'Technische Richtung (+ → −)' : 'Elektronendrift (− → +)'} · Klick direkt auf Brücke oder Sicherung · I = ${d.iTotalA.toFixed(2).replace('.', ',')} A`,
      w / 2,
      h - 18,
      monoSm,
      10,
      'center'
    );
    return;
  }

  // 3) 2D DIN CIRCUIT & CLICKABLE SWITCH
  if (spec.variant === 'circuit2d' && spec.circuit2d) {
    const d = spec.circuit2d;
    const left = w * 0.16;
    const right = w * 0.82;
    const top = h * 0.28;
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

    // Clickable Switch S
    ctx.strokeStyle = d.switchClosed ? ACCENTS.motion.hex : ACCENTS.electric.hex;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx - 40, top);
    ctx.lineTo(cx + 40, d.switchClosed ? top : top - 24);
    ctx.stroke();
    ctx.fillStyle = t.textPrimary;
    ctx.beginPath();
    ctx.arc(cx - 40, top, 3.5, 0, Math.PI * 2);
    ctx.arc(cx + 40, top, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.switchClosed ? ACCENTS.motion.hex : ACCENTS.electric.hex;
    drawMathText(ctx, d.switchClosed ? 'S (zu · Klick)' : 'S (offen · Klick)', cx, top - 30, monoSm, 9.5, 'center');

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

    const lampBright = d.switchClosed && d.uLoadV > 1.5;
    if (d.preset === 'divider') {
      ctx.fillStyle = t.bgSurface;
      ctx.strokeStyle = t.borderStrong;
      ctx.fillRect(right - 16, midY - 24, 32, 48);
      ctx.strokeRect(right - 16, midY - 24, 32, 48);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, 'R_L', right, midY + 4, monoSm, 10, 'center');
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
      const px = right - 95;
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px, top);
      ctx.lineTo(px, bot);
      ctx.stroke();
      drawMeter(px, midY, 'A', 'KURZSCHLUSS!', true);
    } else if (d.preset === 'voltmeterWrong') {
      drawMeter(left + 90, top, 'V', `${d.voltageV} V (sperrt!)`, true);
    } else {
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

    // Animated current flow dots & technical current arrow when switch S is closed!
    if (d.switchClosed && !d.fuseBlown && d.faultKind !== 'open' && d.iCircuitA > 0.02) {
      const speed = d.faultKind === 'short' ? 2.4 : Math.min(1.8, 0.28 + d.iCircuitA * 0.22);
      const phase = (d.time * speed) % 1;
      const loopRight = d.preset === 'ammeterWrong' ? right - 95 : right;
      const loopW = loopRight - left;
      const loopH = bot - top;
      const perim = 2 * (loopW + loopH);
      const col = d.faultKind === 'short' ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
      for (let i = 0; i < 12; i++) {
        const s = ((i / 12 + phase) % 1) * perim;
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
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      drawArrow(ctx, left + 16, top - 16, left + 74, top - 16, col, 2, 6);
      ctx.fillStyle = col;
      drawMathText(ctx, `I = ${d.iCircuitA.toFixed(2).replace('.', ',')} A`, left + 45, top - 24, monoSm, 9, 'center');
    }

    ctx.fillStyle = t.textSecondary;
    drawMathText(
      ctx,
      d.faultKind === 'short'
        ? 'FEHLER: Amperemeter hat R_i ≈ 0,05 Ω → parallel entsteht ein Kurzschluss!'
        : d.faultKind === 'open'
          ? 'FEHLER: Voltmeter hat R_i ≈ 10 MΩ → in Reihe fließt praktisch kein Strom!'
          : 'DIN-Norm: Amperemeter (A) immer in REIHE · Voltmeter (V) immer PARALLEL · Klick auf Schalter S',
      w / 2,
      h - 18,
      monoSm,
      10,
      'center'
    );
    return;
  }

  // 4) GEOMETRIC OPTICS LAB (DRAGGABLE OBJECT + CONVEX/CONCAVE LENS + DISPERSION PRISM)
  if (spec.variant === 'opticsLens' && spec.opticsLens) {
    const d = spec.opticsLens;
    const axisY = h * 0.56;

    if (d.lensKind === 'prism') {
      // Equilateral 60° glass prism centered at (cx, axisY)
      const s = Math.min(w, h) * 0.34;
      const topX = cx;
      const topY = axisY - s * 0.58;
      const blX = cx - s * 0.52;
      const brX = cx + s * 0.52;
      const baseY = axisY + s * 0.34;

      ctx.fillStyle = ACCENTS.magnetic.hex;
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.lineTo(brX, baseY);
      ctx.lineTo(blX, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Incoming white ray onto left face
      const hitLX = (topX + blX) * 0.5;
      const hitLY = (topY + baseY) * 0.5;
      const incRad = ((d.incidenceDeg - 30) * Math.PI) / 180;
      const srcX = 48;
      const srcY = hitLY + Math.tan(incRad) * (hitLX - srcX);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(srcX, Math.max(84, Math.min(h - 54, srcY)));
      ctx.lineTo(hitLX, hitLY);
      ctx.stroke();

      // Dispersed spectral rays (Red 660 nm -> Violet 410 nm via Cauchy dispersion!)
      const lambdas = [660, 610, 565, 510, 460, 415];
      for (let i = 0; i < lambdas.length; i++) {
        const nm = lambdas[i];
        const nLam = d.nGlass + (550 - nm) * 0.00018;
        const devRad = (nLam - 1) * 0.92 + (d.incidenceDeg - 42) * 0.004;
        const hitRX = (topX + brX) * 0.5 + 4;
        const hitRY = hitLY + i * 5 - 4;
        ctx.strokeStyle = wavelengthToHex(nm);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(hitLX, hitLY);
        ctx.lineTo(hitRX, hitRY);
        ctx.lineTo(w - 42, hitRY + Math.tan(devRad) * (w - 42 - hitRX));
        ctx.stroke();
      }

      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, 'Weißes Licht', srcX + 12, Math.max(96, Math.min(h - 60, srcY)) - 12, monoSm, 10, 'left');
      drawMathText(ctx, `Glasprisma (60°, n_D = ${d.nGlass.toFixed(2).replace('.', ',')})`, cx, baseY + 20, monoSm, 10, 'center');
      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, 'Dispersion: Brechungsindex n(λ) steigt zu kurzen Wellenlängen → Violett wird stärker abgelenkt als Rot', w / 2, h - 18, monoSm, 10, 'center');
      return;
    }

    // Optical axis & scale (60 cm = 42% of width on each side of center lens)
    const pxPerCm = (w * 0.42) / 60;
    const mapX = (cm: number) => cx + cm * pxPerCm;
    const mapY = (cm: number) => axisY - cm * pxPerCm * 1.45;

    // Optical axis
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(28, axisY);
    ctx.lineTo(w - 28, axisY);
    ctx.stroke();

    // Focal points F, 2F, F', 2F'
    for (const [mult, lbl] of [[-2, '2F'], [-1, 'F'], [1, "F'"], [2, "2F'"]] as const) {
      const fx = mapX(mult * d.focalCm);
      if (fx < 34 || fx > w - 34) continue;
      ctx.fillStyle = ACCENTS.magnetic.hex;
      ctx.beginPath();
      ctx.arc(fx, axisY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      drawMathText(ctx, lbl, fx, axisY + 16, monoSm, 9.5, 'center');
    }

    // Thin lens body (bi-convex or bi-concave)
    const lensH = Math.min(130, h * 0.34);
    ctx.fillStyle = ACCENTS.magnetic.hex;
    ctx.globalAlpha = 0.2;
    ctx.beginPath();
    if (d.lensKind === 'convex') {
      ctx.moveTo(cx, axisY - lensH);
      ctx.quadraticCurveTo(cx + 18, axisY, cx, axisY + lensH);
      ctx.quadraticCurveTo(cx - 18, axisY, cx, axisY - lensH);
    } else {
      ctx.moveTo(cx - 14, axisY - lensH);
      ctx.lineTo(cx + 14, axisY - lensH);
      ctx.quadraticCurveTo(cx + 3, axisY, cx + 14, axisY + lensH);
      ctx.lineTo(cx - 14, axisY + lensH);
      ctx.quadraticCurveTo(cx - 3, axisY, cx - 14, axisY - lensH);
    }
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ACCENTS.magnetic.hex;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Object arrow (left, draggable!)
    const ox = mapX(-d.objDistCm);
    const oy = mapY(d.objHeightCm);
    drawArrow(ctx, ox, axisY, ox, oy, ACCENTS.electric.hex, 3, 9);
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, `G (g = ${d.objDistCm} cm)`, ox, oy - 10, monoSm, 10, 'center');

    // Principal Rays (1. Parallelstrahl, 2. Mittelpunktstrahl, 3. Brennpunktstrahl)
    const fRightX = mapX(d.lensKind === 'convex' ? d.focalCm : -d.focalCm);
    const ix = mapX(d.imgDistCm);
    const iy = mapY(d.imgHeightCm);

    // Ray 1: Parallel to axis -> through focal point F'
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(cx, oy);
    const dx1 = d.lensKind === 'convex' ? fRightX - cx : cx - fRightX;
    const dy1 = d.lensKind === 'convex' ? axisY - oy : oy - axisY;
    const ext1 = (w - 32 - cx) / Math.max(1, dx1);
    ctx.lineTo(w - 32, oy + dy1 * ext1);
    ctx.stroke();

    // Ray 2: Center ray (straight through optical center!)
    ctx.strokeStyle = ACCENTS.magnetic.hex;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    const slope2 = (axisY - oy) / Math.max(1, cx - ox);
    ctx.lineTo(w - 32, axisY + slope2 * (w - 32 - cx));
    ctx.stroke();

    // Dashed virtual extensions if virtual image (g < f or concave!)
    if (d.virtual && !d.atFocus && ix > 24 && ix < w - 24) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx, oy);
      ctx.lineTo(ix, iy);
      ctx.moveTo(cx, axisY);
      ctx.lineTo(ix, iy);
      ctx.stroke();
      ctx.restore();
    }

    // Image arrow B (solid green if real, dashed amber/red if virtual!)
    if (!d.atFocus && ix > 24 && ix < w - 24 && iy > 68 && iy < h - 42) {
      if (d.virtual) {
        ctx.save();
        ctx.setLineDash([4, 3]);
        drawArrow(ctx, ix, axisY, ix, iy, ACCENTS.lorentz.hex, 2.6, 8);
        ctx.restore();
        ctx.fillStyle = ACCENTS.lorentz.hex;
        drawMathText(ctx, `B virtuell (${Math.abs(d.magnification).toFixed(1).replace('.', ',')}×)`, ix, iy - 10, monoSm, 10, 'center');
      } else {
        drawArrow(ctx, ix, axisY, ix, iy, ACCENTS.motion.hex, 3, 9);
        ctx.fillStyle = ACCENTS.motion.hex;
        drawMathText(ctx, `B reell (b = ${d.imgDistCm.toFixed(1).replace('.', ',')} cm)`, ix, iy + (iy > axisY ? 16 : -10), monoSm, 10, 'center');
      }
    }

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'Ziehe den Gegenstand G direkt mit der Maus auf der optischen Achse · 1/f = 1/g + 1/b', w / 2, h - 18, monoSm, 10, 'center');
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
    const chH = h - 150;
    const chX = w * 0.14;
    const chY = 86;
    const pistonY = chY + (1 - d.volFrac) * (chH - 36);

    ctx.fillStyle = t.bgCanvas;
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 2;
    ctx.fillRect(chX, chY, chW, chH);
    ctx.strokeRect(chX, chY, chW, chH);

    ctx.fillStyle = t.bgElevated;
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.fillRect(chX + 2, pistonY - 14, chW - 4, 14);
    ctx.strokeRect(chX + 2, pistonY - 14, chW - 4, 14);
    ctx.fillStyle = t.borderStrong;
    ctx.fillRect(chX + chW / 2 - 5, chY - 12, 10, Math.max(0, pistonY - chY - 2));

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

    const gx = chX + chW + 26;
    const gw = Math.max(170, w - gx - 28);
    drawCard(ctx, gx, chY, gw, 168, t, pCol);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, 'Zustandsgrößen', gx + 12, chY + 22, mono, 11.5, 'left');
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `p = ${d.pressureKpa.toFixed(1).replace('.', ',')} kPa`, gx + 12, chY + 52, mono, 11, 'left');
    drawMathText(ctx, `T = ${d.tempK} K (${(d.tempK - 273.15).toFixed(0)} °C)`, gx + 12, chY + 78, mono, 11, 'left');
    drawMathText(ctx, `v_rms = ${d.vRmsMs.toFixed(0)} m/s`, gx + 12, chY + 104, mono, 11, 'left');
    drawMathText(ctx, 'p · V = n · R · T', gx + 12, chY + 142, mono, 11, 'left');

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'Mikroskopisches Teilchenmodell: Wandstöße pro Fläche und Zeit erzeugen den Druck p', w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 7.2 FULL 2D VEHICLE DYNAMICS + BRAKE THERMODYNAMICS & FADING LAB
  if (spec.variant === 'carBrake' && spec.carBrake) {
    const d = spec.carBrake;
    const roadY = h * 0.72;
    const padX = 32;
    const spanW = w - padX * 2;
    const heat = Math.min(1, Math.max(0, (d.discTempC - 60) / 680));

    // Road strip (icy/wet/dry tint) with scrolling dashed lane markers
    ctx.fillStyle = d.roadSurface === 'ice' ? ACCENTS.magnetic.hex : t.bgElevated;
    ctx.globalAlpha = d.roadSurface === 'ice' ? 0.22 : 1;
    ctx.fillRect(padX, roadY, spanW, 24);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = t.borderStrong;
    ctx.strokeRect(padX, roadY, spanW, 24);
    const scrollOff = (d.sBrakeM * 14) % 56;
    ctx.strokeStyle = t.textMuted;
    ctx.lineWidth = 2;
    for (let x = padX + 56 - scrollOff; x < padX + spanW - 16; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, roadY + 12);
      ctx.lineTo(x + 22, roadY + 12);
      ctx.stroke();
    }

    // Detailed side-profile car chassis with live pitch/dive suspension!
    const carCx = w * 0.37;
    const wheelR = 24;
    const wheelY = roadY - wheelR;
    ctx.save();
    ctx.translate(carCx, wheelY - 18);
    ctx.rotate((d.pitchDeg * Math.PI) / 180);
    // Sleek sedan/fastback silhouette
    ctx.fillStyle = t.bgSurface;
    ctx.strokeStyle = t.textPrimary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-112, 16);
    ctx.lineTo(-112, -8);
    ctx.lineTo(-76, -16);
    ctx.quadraticCurveTo(-48, -48, 8, -48);
    ctx.quadraticCurveTo(46, -46, 74, -14);
    ctx.lineTo(114, -4);
    ctx.lineTo(114, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Side window glass
    ctx.fillStyle = ACCENTS.magnetic.hex;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.moveTo(-64, -15);
    ctx.quadraticCurveTo(-40, -40, 6, -40);
    ctx.lineTo(54, -15);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    // Headlight & glowing brake taillight when braking!
    ctx.fillStyle = ACCENTS.electric.hex;
    ctx.fillRect(108, -3, 6, 8);
    if (d.fBrakeKn > 0.4) {
      ctx.fillStyle = ACCENTS.lorentz.hex;
      ctx.fillRect(-114, -6, 6, 10);
    }
    ctx.restore();

    // Spinning front & rear wheels with internal glowing brake rotor!
    for (const wx of [carCx - 66, carCx + 68]) {
      ctx.save();
      ctx.translate(wx, wheelY);
      ctx.fillStyle = t.bgCanvas;
      ctx.strokeStyle = t.textPrimary;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glowing brake disc inside wheel
      ctx.fillStyle = heat > 0.5 ? ACCENTS.lorentz.hex : heat > 0.2 ? ACCENTS.electric.hex : t.bgElevated;
      ctx.globalAlpha = 0.35 + heat * 0.65;
      ctx.beginPath();
      ctx.arc(0, 0, wheelR * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Rotating wheel spokes
      ctx.rotate(d.wheelAngle);
      ctx.strokeStyle = t.textSecondary;
      ctx.lineWidth = 1.4;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (wheelR - 4), Math.sin(a) * (wheelR - 4));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Live horizontal Force Vectors on Car (Drive, Drag, Brake)
    const vecY = wheelY - 36;
    if (d.fDriveKn > 0.3) {
      const len = Math.min(95, 20 + d.fDriveKn * 7);
      drawArrow(ctx, carCx + 118, vecY, carCx + 118 + len, vecY, ACCENTS.motion.hex, 2.6);
      ctx.fillStyle = ACCENTS.motion.hex;
      drawMathText(ctx, `F_A = ${d.fDriveKn.toFixed(1).replace('.', ',')} kN`, carCx + 118 + len * 0.5, vecY - 12, monoSm, 10, 'center');
    }
    if (d.fDragKn > 0.15) {
      const len = Math.min(72, 14 + d.fDragKn * 18);
      drawArrow(ctx, carCx - 118, vecY - 16, carCx - 118 - len, vecY - 16, ACCENTS.magnetic.hex, 2);
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, `F_W = ${d.fDragKn.toFixed(2).replace('.', ',')} kN`, carCx - 122 - len, vecY - 12, monoSm, 9.5, 'right');
    }
    if (d.fBrakeKn > 0.3) {
      const len = Math.min(95, 20 + d.fBrakeKn * 5);
      drawArrow(ctx, carCx - 118, vecY + 12, carCx - 118 - len, vecY + 12, ACCENTS.lorentz.hex, 2.6);
      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, `F_B = ${d.fBrakeKn.toFixed(1).replace('.', ',')} kN`, carCx - 122 - len, vecY + 16, monoSm, 10, 'right');
    }

    // Right Brake Rotor Thermal Cutaway & Energy Split Card
    const rx = w * 0.64;
    const rw = w - rx - 24;
    drawCard(ctx, rx, 82, rw, 212, t, d.fadingFrac > 0.05 ? ACCENTS.lorentz.hex : ACCENTS.electric.hex);
    const dcx = rx + rw * 0.5;
    const dcy = 136;
    ctx.strokeStyle = heat > 0.5 ? ACCENTS.lorentz.hex : heat > 0.2 ? ACCENTS.electric.hex : t.borderStrong;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(dcx, dcy, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = ACCENTS.lorentz.hex;
    ctx.fillRect(dcx + 22, dcy - 14, 15, 28);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `${d.discTempC.toFixed(0)} °C`, dcx, dcy + 4, monoSm, 10, 'center');

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `Tempo: ${d.vNowKmh.toFixed(0)} km/h · a = ${d.aMs2.toFixed(1).replace('.', ',')} m/s²`, rx + 10, 190, monoSm, 10, 'left');
    drawMathText(ctx, `Strecke: ${d.sBrakeM.toFixed(1).replace('.', ',')} m · Pedal ${d.pedalPct > 0 ? '+' : ''}${d.pedalPct}%`, rx + 10, 208, monoSm, 10, 'left');
    drawMathText(ctx, `Wärme Q: ${d.eHeatKj.toFixed(0)} kJ`, rx + 10, 228, monoSm, 10, 'left');
    ctx.fillStyle = ACCENTS.motion.hex;
    drawMathText(ctx, `Rekup: ${d.eRegenKj.toFixed(0)} kJ`, rx + 10, 246, monoSm, 10, 'left');

    // Temperature Fading Bar (550 °C mark)
    const barW = rw - 20;
    ctx.fillStyle = t.bgCanvas;
    ctx.fillRect(rx + 10, 264, barW, 13);
    ctx.fillStyle = d.discTempC > 550 ? ACCENTS.lorentz.hex : ACCENTS.electric.hex;
    ctx.fillRect(rx + 10, 264, Math.min(barW, (d.discTempC / 800) * barW), 13);
    const fadeX = rx + 10 + (550 / 800) * barW;
    ctx.strokeStyle = t.textPrimary;
    ctx.beginPath();
    ctx.moveTo(fadeX, 260);
    ctx.lineTo(fadeX, 281);
    ctx.stroke();

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'Fahrzeug-Längsdynamik + Bremsscheiben-Thermik · Fading-Grenze bei 550 °C · Pedal-Regler rechts für Gas/Bremse', w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 7.3 HEAT PUMP & CARNOT ENERGY FLOW
  if (spec.variant === 'heatPump' && spec.heatPump) {
    const d = spec.heatPump;
    const midY = h * 0.56;
    const boxW = Math.min(156, w * 0.23);
    const boxH = 112;
    const xCold = w * 0.12;
    const xComp = w * 0.5 - boxW * 0.45;
    const xHot = w * 0.88 - boxW;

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

    drawArrow(ctx, xCold + boxW + 6, midY, xComp - 6, midY, ACCENTS.magnetic.hex, 3.2);
    drawArrow(ctx, xComp + boxW * 0.9 + 6, midY, xHot - 6, midY, ACCENTS.lorentz.hex, 4.4);
    drawArrow(ctx, xComp + boxW * 0.45, midY - 92, xComp + boxW * 0.45, midY - 48, ACCENTS.electric.hex, 2.8);
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, `Strom P_el = ${d.wElKw.toFixed(1).replace('.', ',')} kW`, xComp + boxW * 0.45, midY - 100, monoSm, 10, 'center');

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, '1. Hauptsatz: Q̇_ab = Q̇_zu + P_el · 2. Hauptsatz begrenzt COP ≤ T_warm / (T_warm − T_kalt)', w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 7.4 GREENHOUSE RADIATION BUDGET (Dynamic Photon & CO2 Layer Simulation)
  if (spec.variant === 'greenhouse' && spec.greenhouse) {
    const d = spec.greenhouse;
    const animT = performance.now() * 0.001;
    const leftW = w * 0.72;
    const groundY = h * 0.78;
    const atmTopY = h * 0.36;
    const atmH = 56;

    // Ground crust tinted subtly by surface temperature
    ctx.fillStyle = t.bgElevated;
    ctx.fillRect(28, groundY, leftW - 36, h - groundY - 40);
    const warmAlpha = Math.max(0.04, Math.min(0.28, (d.tSurfC + 18) / 140));
    ctx.fillStyle = ACCENTS.lorentz.hex;
    ctx.globalAlpha = warmAlpha;
    ctx.fillRect(28, groundY, leftW - 36, 10);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = t.borderStrong;
    ctx.beginPath();
    ctx.moveTo(28, groundY);
    ctx.lineTo(leftW - 8, groundY);
    ctx.stroke();

    // Stratified Atmosphere + CO2 Molecule Nodes
    const co2Alpha = Math.min(0.42, 0.1 + ((d.co2Ppm - 180) / 820) * 0.32);
    ctx.fillStyle = ACCENTS.magnetic.hex;
    ctx.globalAlpha = co2Alpha;
    ctx.fillRect(28, atmTopY, leftW - 36, atmH);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ACCENTS.magnetic.hex;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(28, atmTopY, leftW - 36, atmH);
    ctx.setLineDash([]);

    const molCount = Math.max(6, Math.min(26, Math.round((d.co2Ppm / 1000) * 26)));
    for (let m = 0; m < molCount; m++) {
      const mx = 48 + ((m + 0.5) / molCount) * (leftW - 76);
      const my = atmTopY + 16 + ((m * 17) % 26);
      const pulse = 0.45 + 0.45 * Math.sin(animT * 3.2 + m * 1.1);
      ctx.fillStyle = ACCENTS.magnetic.hex;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = t.textPrimary;
    drawMathText(
      ctx,
      `Atmosphäre · CO₂ = ${d.co2Ppm} ppm (IR-Absorption ${(d.absorbedIrFrac * 100).toFixed(0)} %)`,
      (28 + leftW - 8) * 0.5,
      atmTopY + atmH - 12,
      monoSm,
      10,
      'center'
    );

    // Animated Solar Short-Wave & Albedo Rays
    const sx = leftW * 0.28;
    drawArrow(ctx, sx - 35, 92, sx, groundY - 4, ACCENTS.electric.hex, 2.4);
    drawArrow(ctx, sx, groundY - 4, sx + 55, 96, ACCENTS.electric.hex, Math.max(1.2, d.albedo * 4.5));
    for (let p = 0; p < 3; p++) {
      const u = (animT * 0.55 + p / 3) % 1;
      const px = sx - 35 + u * 35;
      const py = 92 + u * (groundY - 96);
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();

      const rx = sx + u * 55;
      const ry = groundY - 4 - u * (groundY - 100);
      ctx.globalAlpha = Math.max(0.35, d.albedo * 1.4);
      ctx.beginPath();
      ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, `Sonne (${(d.solarWm2 / 4).toFixed(0)} W/m²)`, sx - 16, 84, monoSm, 9.5, 'center');
    drawMathText(ctx, `Albedo ${(d.albedo * 100).toFixed(0)} %`, sx + 58, 92, monoSm, 9, 'left');

    // Animated Ground IR & Gegenstrahlung
    const irX = leftW * 0.68;
    drawArrow(ctx, irX, groundY - 4, irX, atmTopY + atmH + 2, ACCENTS.lorentz.hex, 2.6);
    drawArrow(ctx, irX + 34, atmTopY + atmH + 2, irX + 34, groundY - 4, ACCENTS.lorentz.hex, 1.6 + d.absorbedIrFrac * 2.2);
    drawArrow(ctx, irX, atmTopY - 2, irX, 92, ACCENTS.lorentz.hex, 1.8);
    for (let p = 0; p < 3; p++) {
      const u = (animT * 0.45 + p / 3) % 1;
      ctx.fillStyle = ACCENTS.lorentz.hex;
      ctx.beginPath();
      ctx.arc(irX, groundY - 4 - u * (groundY - atmTopY - atmH - 6), 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(irX + 34, atmTopY + atmH + 2 + u * (groundY - atmTopY - atmH - 6), 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = ACCENTS.lorentz.hex;
    drawMathText(ctx, 'IR ins All', irX, 84, monoSm, 9.5, 'center');
    drawMathText(ctx, 'Gegenstrahlung', irX + 42, (atmTopY + atmH + groundY) * 0.5, monoSm, 9.5, 'left');

    // Right Calibrated Radiation Budget Column
    const bx = leftW + 6;
    const bw = w - bx - 20;
    drawCard(ctx, bx, 96, bw, h - 140, t, ACCENTS.electric.hex);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, 'Strahlungsbilanz', bx + 10, 114, monoSm, 10, 'left');
    const items = [
      { lbl: 'Sonne (1/4 S₀)', val: `${(d.solarWm2 / 4).toFixed(0)} W/m²`, col: ACCENTS.electric.hex },
      { lbl: 'Albedo-Verlust', val: `-${((d.solarWm2 / 4) * d.albedo).toFixed(0)} W/m²`, col: ACCENTS.magnetic.hex },
      { lbl: 'IR-Absorption', val: `${(d.absorbedIrFrac * 100).toFixed(0)} %`, col: ACCENTS.lorentz.hex },
      { lbl: 'Antrieb ΔF', val: `${d.netForcingWm2 >= 0 ? '+' : ''}${d.netForcingWm2.toFixed(2).replace('.', ',')} W/m²`, col: ACCENTS.motion.hex },
    ];
    items.forEach((it, idx) => {
      const iy = 142 + idx * 42;
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, it.lbl, bx + 10, iy, monoSm, 9, 'left');
      ctx.fillStyle = it.col;
      drawMathText(ctx, it.val, bx + 10, iy + 15, mono, 10.5, 'left');
    });

    ctx.fillStyle = t.textPrimary;
    drawMathText(
      ctx,
      `Erdboden: T = ${d.tSurfC.toFixed(1).replace('.', ',')} °C (ohne Atmosphäre: ${d.tNoAtmC.toFixed(1).replace('.', ',')} °C)`,
      leftW * 0.5,
      groundY + 22,
      mono,
      11,
      'center'
    );
    return;
  }

  // 7.5 (NEW) P-V DIAGRAM & FIRST LAW ENERGY BALANCE
  if (spec.variant === 'pvProcess' && spec.pvProcess) {
    const d = spec.pvProcess;
    const padL = 68;
    const padT = 104;
    const padB = 64;
    const pw = w * 0.56;
    const ph = h - padT - padB;
    const pMax = Math.max(320, d.p1Kpa * 1.18, d.p2Kpa * 1.18);
    const mapX = (v: number) => padL + ((v - 5) / 50) * pw;
    const mapY = (p: number) => padT + (1 - p / pMax) * ph;

    // Axes
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + ph);
    ctx.lineTo(padL + pw, padT + ph);
    ctx.stroke();

    // Background reference isotherms for T1 and T2
    const R = 8.31446;
    for (const [tRef, lbl] of [[d.t1K, `T₁=${d.t1K.toFixed(0)}K`], [d.t2K, `T₂=${d.t2K.toFixed(0)}K`]] as const) {
      ctx.strokeStyle = t.borderHairline;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      let started = false;
      for (let v = 6; v <= 54; v += 1.5) {
        const pKpa = (R * tRef) / v;
        if (pKpa > pMax) continue;
        if (!started) {
          ctx.moveTo(mapX(v), mapY(pKpa));
          started = true;
        } else ctx.lineTo(mapX(v), mapY(pKpa));
      }
      ctx.stroke();
      ctx.setLineDash([]);
      void lbl;
    }

    // Shaded work integral area W = -∫ p dV
    if (d.curvePts.length > 1 && d.process !== 'isochor') {
      ctx.fillStyle = d.workJ < 0 ? ACCENTS.electric.hex : ACCENTS.motion.hex;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.moveTo(mapX(d.curvePts[0][0]), mapY(0));
      for (const [v, p] of d.curvePts) ctx.lineTo(mapX(v), mapY(p));
      ctx.lineTo(mapX(d.curvePts[d.curvePts.length - 1][0]), mapY(0));
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Main p(V) process path
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    d.curvePts.forEach(([v, p], i) => {
      if (i === 0) ctx.moveTo(mapX(v), mapY(p));
      else ctx.lineTo(mapX(v), mapY(p));
    });
    ctx.stroke();

    // State 1 & State 2 markers
    for (const [vx, py, lbl, col] of [
      [d.v1L, d.p1Kpa, '1', ACCENTS.magnetic.hex],
      [d.v2L, d.p2Kpa, '2', ACCENTS.lorentz.hex],
    ] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(mapX(vx), mapY(py), 5.5, 0, Math.PI * 2);
      ctx.fill();
      drawMathText(ctx, `Zustand ${lbl}`, mapX(vx) + 9, mapY(py) - 6, monoSm, 10, 'left');
    }

    ctx.fillStyle = t.textMuted;
    drawMathText(ctx, 'Volumen V [L]', padL + pw * 0.5, padT + ph + 22, monoSm, 10, 'center');
    drawMathText(ctx, 'p [kPa]', padL + 8, padT + 10, monoSm, 10, 'left');

    // Right 1. Hauptsatz Card
    const rx = padL + pw + 26;
    const rw = w - rx - 24;
    drawCard(ctx, rx, padT, rw, 195, t, ACCENTS.electric.hex);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, '1. Hauptsatz: ΔU = Q + W', rx + 10, padT + 22, mono, 11, 'left');
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, `Arbeit W = ${(d.workJ / 1000).toFixed(2).replace('.', ',')} kJ`, rx + 10, padT + 54, mono, 11, 'left');
    ctx.fillStyle = ACCENTS.lorentz.hex;
    drawMathText(ctx, `Wärme Q = ${(d.heatJ / 1000).toFixed(2).replace('.', ',')} kJ`, rx + 10, padT + 80, mono, 11, 'left');
    ctx.fillStyle = ACCENTS.motion.hex;
    drawMathText(ctx, `ΔU = ${(d.deltaUJ / 1000).toFixed(2).replace('.', ',')} kJ`, rx + 10, padT + 106, mono, 11, 'left');
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `T₁ = ${d.t1K.toFixed(0)} K → T₂ = ${d.t2K.toFixed(0)} K`, rx + 10, padT + 140, monoSm, 10, 'left');
    drawMathText(ctx, `p₁ = ${d.p1Kpa.toFixed(0)} → p₂ = ${d.p2Kpa.toFixed(0)} kPa`, rx + 10, padT + 162, monoSm, 10, 'left');

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'Schattierte Fläche unter p(V) entspricht exakt dem Betrag der Volumenarbeit |W| = |∫ p dV|', w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 7.6 (NEW) PLANCK BLACKBODY SPECTRUM & WIEN THERMAL COLOR SWATCH
  if (spec.variant === 'blackbody' && spec.blackbody) {
    const d = spec.blackbody;
    const padL = 62;
    const padR = 165;
    const padT = 104;
    const padB = 64;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const mapX = (nm: number) => padL + ((nm - 150) / 2450) * pw;
    const mapY = (val: number) => padT + (1 - Math.min(115, val) / 115) * ph;

    // Spectroscopic sub-grid + UV / VIS / IR band markers
    ctx.save();
    ctx.strokeStyle = t.borderHairline;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 0.8;
    for (let i = 1; i < 10; i++) {
      const gx = padL + (i / 10) * pw;
      ctx.beginPath();
      ctx.moveTo(gx, padT);
      ctx.lineTo(gx, padT + ph);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = t.textMuted;
    drawMathText(ctx, 'UV', mapX(260), padT - 10, monoSm, 8.5, 'center');
    drawMathText(ctx, 'VIS (380–740 nm)', mapX(560), padT - 10, monoSm, 8.5, 'center');
    drawMathText(ctx, 'IR', mapX(1500), padT - 10, monoSm, 8.5, 'center');

    // Visible spectrum rainbow backdrop band (380..740 nm)
    const xVis1 = mapX(380);
    const xVis2 = mapX(740);
    for (let x = xVis1; x <= xVis2; x += 2) {
      const nm = 380 + ((x - xVis1) / (xVis2 - xVis1)) * 360;
      ctx.fillStyle = wavelengthToHex(nm);
      ctx.globalAlpha = 0.24;
      ctx.fillRect(x, padT, 2, ph);
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + ph);
    ctx.lineTo(padL + pw, padT + ph);
    ctx.stroke();

    // Classical Rayleigh-Jeans UV catastrophe curve (dashed red)
    if (d.showClassical && d.rjPts.length > 1) {
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      d.rjPts.forEach(([nm, v], i) => {
        if (i === 0) ctx.moveTo(mapX(nm), mapY(v));
        else ctx.lineTo(mapX(nm), mapY(v));
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, 'UV-Katastrophe (klassisch)', mapX(1240), padT + 16, monoSm, 9.5, 'left');
    }

    // Quantum Planck curve + subtle area fill
    if (d.planckPts.length > 1) {
      ctx.save();
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.globalAlpha = 0.1;
      ctx.beginPath();
      ctx.moveTo(mapX(d.planckPts[0][0]), padT + ph);
      d.planckPts.forEach(([nm, v]) => {
        ctx.lineTo(mapX(nm), mapY(v));
      });
      ctx.lineTo(mapX(d.planckPts[d.planckPts.length - 1][0]), padT + ph);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    d.planckPts.forEach(([nm, v], i) => {
      if (i === 0) ctx.moveTo(mapX(nm), mapY(v));
      else ctx.lineTo(mapX(nm), mapY(v));
    });
    ctx.stroke();

    // Wien peak vertical marker
    if (d.lambdaPeakNm >= 150 && d.lambdaPeakNm <= 2600) {
      const px = mapX(d.lambdaPeakNm);
      ctx.strokeStyle = ACCENTS.motion.hex;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, padT + ph);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ACCENTS.motion.hex;
      drawMathText(ctx, `λ_max = ${d.lambdaPeakNm.toFixed(0)} nm`, Math.max(padL + 65, px), padT + 14, monoSm, 10, 'center');
    }

    for (const nm of [400, 700, 1200, 1800, 2400]) {
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, `${nm}`, mapX(nm), padT + ph + 16, monoSm, 9.5, 'center');
    }

    // Right physical glow color preview swatch!
    const sx = w - padR + 18;
    const sw = padR - 36;
    const glowHex = kelvinToRgbHex(d.tempK);
    drawCard(ctx, sx, padT, sw, 184, t, glowHex);
    ctx.fillStyle = glowHex;
    ctx.beginPath();
    ctx.arc(sx + sw / 2, padT + 56, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = t.borderStrong;
    ctx.stroke();
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `${d.tempK} K`, sx + sw / 2, padT + 112, mono, 12, 'center');
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'Glühfarbe', sx + sw / 2, padT + 130, monoSm, 9.5, 'center');
    drawMathText(ctx, `${d.lambdaPeakNm.toFixed(0)} nm`, sx + sw / 2, padT + 156, monoSm, 10, 'center');

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'Wiensches Gesetz λ_max · T = 2,898 mm·K · Stefan-Boltzmann S = σ·T⁴', w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 8.1 ROCKET ASCENT PROFILE & MAX-Q
  if (spec.variant === 'rocket' && spec.rocket) {
    const d = spec.rocket;
    const colX = w * 0.25;
    const topY = 86;
    const botY = h - 62;
    const spanH = botY - topY;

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

    const normAlt = Math.min(1, d.altKm / 220);
    const ry = botY - 14 - normAlt * (spanH - 28);
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(colX - 48, topY);
    ctx.lineTo(colX - 48, botY);
    ctx.stroke();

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

    const rx = w * 0.54;
    const rw = w - rx - 28;
    drawCard(ctx, rx, 86, rw, 212, t, d.burnedOut ? ACCENTS.motion.hex : ACCENTS.electric.hex);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `Stufe ${d.stage === 3 ? 'MECO (Aus)' : d.stage}`, rx + 12, 108, mono, 12, 'left');
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `Höhe h = ${d.altKm.toFixed(1).replace('.', ',')} km`, rx + 12, 136, mono, 11, 'left');
    drawMathText(ctx, `Tempo v = ${d.vMs.toFixed(0)} m/s`, rx + 12, 158, mono, 11, 'left');
    drawMathText(ctx, `Beschl. a = ${d.aMs2.toFixed(1).replace('.', ',')} m/s²`, rx + 12, 180, mono, 11, 'left');
    drawMathText(ctx, `Restmasse m = ${d.massT.toFixed(0)} / ${d.m0T} t`, rx + 12, 202, mono, 11, 'left');
    drawMathText(ctx, `Max-Q = ${d.maxQKpa.toFixed(1).replace('.', ',')} kPa`, rx + 12, 226, monoSm, 10, 'left');
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, `Ideal Δv = ${d.deltaVMs.toFixed(0)} m/s`, rx + 12, 252, mono, 11, 'left');

    const fuelPct = Math.max(0, Math.min(1, (d.massT - d.dryMassT) / Math.max(1, d.m0T - d.dryMassT)));
    ctx.fillStyle = t.bgCanvas;
    ctx.fillRect(rx + 12, 268, rw - 24, 14);
    ctx.fillStyle = ACCENTS.magnetic.hex;
    ctx.fillRect(rx + 12, 268, fuelPct * (rw - 24), 14);

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'Wechsle rechts auf „Ableitung“ für die 4-Kanal-Kaskade h(t) → v(t) → a(t) → m(t)', w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 8.2 HERTZSPRUNG-RUSSELL DIAGRAM
  if (spec.variant === 'hrd' && spec.hrd) {
    const d = spec.hrd;
    const padL = 68;
    const padR = 32;
    const padT = 88;
    const padB = 64;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const mapX = (tempK: number) => padL + ((4.6 - Math.log10(Math.max(2500, Math.min(40000, tempK)))) / 1.2) * pw;
    const mapY = (lum: number) => padT + ((6 - Math.max(-4, Math.min(6, Math.log10(Math.max(1e-4, lum))))) / 10) * ph;

    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + ph);
    ctx.lineTo(padL + pw, padT + ph);
    ctx.stroke();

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

    const sx = mapX(5778);
    const sy = mapY(1);
    ctx.strokeStyle = t.textPrimary;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.stroke();
    drawMathText(ctx, '☉ Sonne', sx + 9, sy + 4, monoSm, 9.5, 'left');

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
        drawMathText(ctx, ln.name, x, y + 60, monoSm, 9.5, 'center');
      }
    };

    const yLab = h * 0.31;
    const yGal = h * 0.60;
    drawSpecBar(yLab, 'Labor-Ruhespektrum (z = 0 · Wasserstoff-Balmer-Serie)', 1);
    drawSpecBar(yGal, `Galaxie in d = ${d.distMpc} Mpc (Rotverschiebung z = ${d.zRedshift.toFixed(3).replace('.', ',')})`, 1 + d.zRedshift);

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
    const cy = h * 0.56;
    const rPx = Math.min(w, h) * 0.068;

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

    ctx.fillStyle = '#07080A';
    ctx.strokeStyle = t.textPrimary;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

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

  // 8.5 (NEW) HOHMANN TRANSFER ORBITAL PLANNER
  if (spec.variant === 'hohmann' && spec.hohmann) {
    const d = spec.hohmann;
    const cx = w * 0.40;
    const cy = h * 0.56;
    const rMax = Math.min(w * 0.31, h * 0.36);
    const r1 = rMax * d.r1Rel;
    const r2 = rMax * d.r2Rel;
    const aEll = (r1 + r2) * 0.5;
    const cEll = (r2 - r1) * 0.5;
    const bEll = Math.sqrt(r1 * r2);

    // Central star/planet
    ctx.fillStyle = d.target === 'mars' ? ACCENTS.electric.hex : ACCENTS.magnetic.hex;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();

    // Inner & Outer circular orbits
    ctx.strokeStyle = ACCENTS.magnetic.hex;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = ACCENTS.lorentz.hex;
    ctx.beginPath();
    ctx.arc(cx, cy, r2, 0, Math.PI * 2);
    ctx.stroke();

    // Hohmann half-ellipse transfer orbit (Periapsis left at cx - r1 -> Apoapsis right at cx + r2!)
    const ellCx = cx + cEll;
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(ellCx, cy, aEll, bEll, 0, Math.PI, 0, false);
    ctx.stroke();
    ctx.setLineDash([]);

    // Burn markers Δv1 (Periapsis) & Δv2 (Apoapsis)
    ctx.fillStyle = ACCENTS.electric.hex;
    ctx.beginPath();
    ctx.arc(cx - r1, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    drawMathText(ctx, `Δv₁ (+${d.dv1Kms.toFixed(2).replace('.', ',')})`, cx - r1 - 8, cy + 16, monoSm, 9.5, 'right');

    ctx.fillStyle = ACCENTS.motion.hex;
    ctx.beginPath();
    ctx.arc(cx + r2, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    drawMathText(ctx, `Δv₂ (+${d.dv2Kms.toFixed(2).replace('.', ',')})`, cx + r2 + 8, cy + 16, monoSm, 9.5, 'left');

    // Moving spacecraft along transfer ellipse
    const theta = Math.PI * (1 - d.phaseFrac);
    const scX = ellCx + Math.cos(theta) * aEll;
    const scY = cy - Math.sin(theta) * bEll;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(scX, scY, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Right Orbital Telemetry Card
    const rx = w * 0.72;
    const rw = w - rx - 24;
    drawCard(ctx, rx, 92, rw, 198, t, ACCENTS.electric.hex);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, 'Orbital-Budget', rx + 10, 114, mono, 11.5, 'left');
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `1. Zündung: ${d.dv1Kms.toFixed(2).replace('.', ',')} km/s`, rx + 10, 144, monoSm, 10, 'left');
    drawMathText(ctx, `2. Zündung: ${d.dv2Kms.toFixed(2).replace('.', ',')} km/s`, rx + 10, 166, monoSm, 10, 'left');
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, `Gesamt Δv: ${(d.dv1Kms + d.dv2Kms).toFixed(2).replace('.', ',')} km/s`, rx + 10, 192, mono, 10.5, 'left');
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `v_Kreis = ${d.vCirc1Kms.toFixed(1).replace('.', ',')} km/s`, rx + 10, 224, monoSm, 10, 'left');
    drawMathText(ctx, `v_Flucht = ${d.vEsc1Kms.toFixed(1).replace('.', ',')} km/s`, rx + 10, 244, monoSm, 10, 'left');
    drawMathText(ctx, `Dauer: ${d.transferDays >= 2 ? d.transferDays.toFixed(0) + ' d' : (d.transferDays * 24).toFixed(1).replace('.', ',') + ' h'}`, rx + 10, 268, monoSm, 10, 'left');

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'Energieeffiziente Hohmann-Transferellipse · 2. kosmische Geschwindigkeit v_Flucht = √2 · v_Kreis', w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 9.1 TRUE NACA 4-DIGIT AIRFOIL WIND TUNNEL (WebGL2 GPU NAVIER-STOKES CFD + C_p + STALL + MOUSE DRAG!)
  if (spec.variant === 'airfoil' && spec.airfoil) {
    const d = spec.airfoil;
    const cx = w * 0.44;
    const cy = h * 0.56;
    const chord = Math.min(w * 0.34, Math.max(130, 120 + d.chordM * 32));
    const alphaRad = (d.alphaDeg * Math.PI) / 180;
    const windRad = (d.windDirDeg * Math.PI) / 180;

    // Live WebGL2 GPU 2D Navier-Stokes Wind Tunnel (smoke ribbons, suction low-pressure zone & stall vortex shedding!)
    const tunX = 28;
    const tunY = 82;
    const tunW = w - 56;
    const tunH = h - 114;
    const gf = getGpuFluidMod();
    const lightTheme = t.bgCanvas !== '#090A0C';
    const isIce3 = d.appMode === 'ice3';
    const gpuCanvas = gf
      ? gf.renderGpuFluid2D({
          obstacle: isIce3
            ? {
                kind: 'cylinder',
                cxNorm: (cx - tunX) / Math.max(1, tunW),
                cyNorm: (cy + tunH * 0.16 - tunY) / Math.max(1, tunH),
                radiusNorm: 0.13,
                shape: 'airfoil',
              }
            : {
                kind: 'airfoil',
                cxNorm: (cx - tunX) / Math.max(1, tunW),
                cyNorm: (cy - tunY) / Math.max(1, tunH),
                chordNorm: chord / Math.max(1, tunW),
                alphaRad,
                camber: d.camber,
                windRad,
              },
          flowSpeed: Math.max(0.45, Math.min(1.9, d.vMs / 65)),
          vorticity: d.stalled ? Math.max(14.0, d.turbulence ?? 18.0) : (d.turbulence ?? 5.5),
          visMode: d.visMode ?? 'dye',
          lightTheme,
          simKey: isIce3 ? 'aero-airfoil-ice3' : 'aero-airfoil',
        })
      : null;

    if (gpuCanvas) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(gpuCanvas, tunX, tunY, tunW, tunH);
      ctx.restore();
    }

    if (isIce3) {
      // Crisp ICE 3 Triebkopf side profile on rail bed inside the wind tunnel
      const railY = cy + tunH * 0.28;
      const trainX = cx - chord * 0.45;
      const trainW = chord * 1.15;
      const trainH = Math.max(28, tunH * 0.22);
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tunX + 8, railY);
      ctx.lineTo(tunX + tunW - 8, railY);
      ctx.stroke();

      ctx.fillStyle = '#eceef2';
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(trainX, railY - 6);
      ctx.quadraticCurveTo(trainX + trainW * 0.12, railY - trainH, trainX + trainW * 0.36, railY - trainH);
      ctx.lineTo(trainX + trainW, railY - trainH);
      ctx.lineTo(trainX + trainW, railY - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // DB Red Stripe + Tinted Cockpit Glass + Bogie Wheels
      ctx.fillStyle = ACCENTS.lorentz.hex;
      ctx.fillRect(trainX + trainW * 0.14, railY - trainH * 0.36, trainW * 0.85, 4);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(trainX + trainW * 0.08, railY - trainH * 0.48);
      ctx.lineTo(trainX + trainW * 0.26, railY - trainH * 0.86);
      ctx.lineTo(trainX + trainW * 0.34, railY - trainH * 0.48);
      ctx.closePath();
      ctx.fill();
      for (const wx of [trainX + trainW * 0.24, trainX + trainW * 0.36, trainX + trainW * 0.78, trainX + trainW * 0.90]) {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(wx, railY - 4, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
      ctx.strokeStyle = t.borderHairline;
      ctx.lineWidth = 1;
      ctx.strokeRect(tunX, tunY, tunW, tunH);

    // Animated Compressible Wind-Tunnel Streamlines (subtle overlay over GPU CFD, full opacity in fallback)
    const nLines = gpuCanvas ? 7 : 11;
    const phase = (d.time * Math.min(4.5, d.vMs / 36)) % 1;
    for (let i = 0; i < nLines; i++) {
      const yOff = ((i - (nLines - 1) / 2) / ((nLines - 1) / 2)) * (h * 0.34);
      const isUpperWake = d.stalled && yOff <= 16 && yOff >= -58;
      ctx.strokeStyle = isUpperWake ? ACCENTS.lorentz.hex : d.mach >= 0.85 ? ACCENTS.electric.hex : ACCENTS.magnetic.hex;
      ctx.globalAlpha = gpuCanvas ? (isUpperWake ? 0.36 : 0.22) : isUpperWake ? 0.78 : 0.52;
      ctx.lineWidth = isUpperWake ? 1.5 : 1.15;
      ctx.beginPath();
      for (let s = 0; s <= 52; s++) {
        const u = s / 52;
        const x = 30 + u * (w - 60);
        const dxPx = x - cx;
        const dx = dxPx / (chord * 0.62);
        const env = Math.exp(-dx * dx);
        const windTiltY = dxPx < 0 ? -dxPx * Math.tan(windRad) * 0.55 : -dxPx * Math.tan(windRad) * 0.22;
        const downwash = dx > 0 ? Math.min(1, dx * 0.65) * d.cL * 19 : 0;
        const split = yOff <= 0 ? -env * (22 + Math.max(0, d.alphaEffDeg) * 1.15) : env * 14;
        const turb = isUpperWake && x > cx - chord * 0.08 ? Math.sin(x * 0.11 - d.time * 13 + i * 2.1) * 15 : 0;
        const y = cy + yOff + windTiltY + split + downwash + turb;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (!isUpperWake) {
        const uDot = (phase + i * 0.17) % 1;
        const tx = 30 + uDot * (w - 60);
        const dxPx = tx - cx;
        const windTiltY = dxPx < 0 ? -dxPx * Math.tan(windRad) * 0.55 : -dxPx * Math.tan(windRad) * 0.22;
        ctx.fillStyle = ACCENTS.electric.hex;
        ctx.beginPath();
        ctx.arc(tx, cy + yOff + windTiltY, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Incoming Wind Vector Indicator on left side (shows exact wind speed & angle!)
    const wx0 = 42;
    const wy0 = cy + 68;
    const wLen = Math.min(72, 26 + (d.vMs / 420) * 46);
    drawArrow(ctx, wx0, wy0, wx0 + Math.cos(windRad) * wLen, wy0 - Math.sin(windRad) * wLen, ACCENTS.electric.hex, 2.4, 7);
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, `v_Wind = ${d.vMs} m/s (${d.windDirDeg >= 0 ? '+' : ''}${d.windDirDeg}°)`, wx0, wy0 + 18, monoSm, 9.5, 'left');

    // Air Compression Halo at Stagnation Point + Transonic/Supersonic Shock Wave when M > 0.35!
    const leX = cx - Math.cos(alphaRad) * 0.35 * chord;
    const leY = cy - Math.sin(alphaRad) * 0.35 * chord;
    if (d.mach > 0.35) {
      const compAlpha = Math.min(0.55, (d.compressionRatio - 1) * 0.55);
      const gradC = ctx.createRadialGradient(leX - 4, leY, 4, leX - 4, leY, 34 + d.mach * 28);
      gradC.addColorStop(0, `rgba(229, 160, 36, ${compAlpha.toFixed(2)})`);
      gradC.addColorStop(1, 'rgba(229, 160, 36, 0)');
      ctx.fillStyle = gradC;
      ctx.beginPath();
      ctx.arc(leX - 4, leY, 34 + d.mach * 28, 0, Math.PI * 2);
      ctx.fill();
    }
    if (d.mach >= 0.8) {
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = d.mach >= 1.0 ? 2.4 : 1.8;
      if (d.mach >= 1.0) {
        const mu = Math.asin(1 / d.mach);
        const coneL = w * 0.38;
        ctx.beginPath();
        ctx.moveTo(leX - 4, leY);
        ctx.lineTo(leX - 4 + Math.cos(mu) * coneL, leY - Math.sin(mu) * coneL);
        ctx.moveTo(leX - 4, leY);
        ctx.lineTo(leX - 4 + Math.cos(mu) * coneL, leY + Math.sin(mu) * coneL);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(cx + chord * 0.08, cy - chord * 0.12);
        ctx.lineTo(cx + chord * 0.14, cy - chord * 0.55);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Mathematical NACA 4-digit airfoil geometry (m = camber, p = 0.4, t = 0.14)
    const mC = d.camber;
    const pC = 0.4;
    const thick = 0.14;
    const sampleNaca = (xFrac: number): { xu: number; yu: number; xl: number; yl: number } => {
      const yt = 5 * thick * (0.2969 * Math.sqrt(xFrac) - 0.126 * xFrac - 0.3516 * xFrac * xFrac + 0.2843 * Math.pow(xFrac, 3) - 0.1015 * Math.pow(xFrac, 4));
      const yc =
        mC <= 0.0001
          ? 0
          : xFrac < pC
            ? (mC / (pC * pC)) * (2 * pC * xFrac - xFrac * xFrac)
            : (mC / Math.pow(1 - pC, 2)) * (1 - 2 * pC + 2 * pC * xFrac - xFrac * xFrac);
      // Note: screen Y is downward so negative yc lifts camber upward!
      return { xu: (xFrac - 0.35) * chord, yu: -(yc + yt) * chord, xl: (xFrac - 0.35) * chord, yl: -(yc - yt) * chord };
    };

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(alphaRad);

    // Draw NACA body (main wing 0..0.76 chord)
    ctx.fillStyle = t.bgElevated;
    ctx.strokeStyle = d.stalled ? ACCENTS.lorentz.hex : t.textPrimary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const nPts = 28;
    for (let i = 0; i <= nPts; i++) {
      const xf = (i / nPts) * 0.78;
      const p = sampleNaca(xf);
      if (i === 0) ctx.moveTo(p.xu, p.yu);
      else ctx.lineTo(p.xu, p.yu);
    }
    for (let i = nPts; i >= 0; i--) {
      const xf = (i / nPts) * 0.78;
      const p = sampleNaca(xf);
      ctx.lineTo(p.xl, p.yl);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Articulated Trailing-Edge Flap (0.78..1.0 chord rotated downward by flapsDeg!)
    const hingeX = (0.78 - 0.35) * chord;
    ctx.save();
    ctx.translate(hingeX, 0);
    ctx.rotate((d.flapsDeg * Math.PI) / 180);
    ctx.fillStyle = ACCENTS.electric.hex;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.moveTo(0, -0.045 * chord);
    ctx.lineTo(0.24 * chord, 0);
    ctx.lineTo(0, 0.03 * chord);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = d.flapsDeg > 0 ? ACCENTS.electric.hex : t.textPrimary;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // Surface C_p Pressure Distribution Vectors along upper (suction!) & lower surfaces!
    if (!d.stalled && Math.abs(d.cL) > 0.08) {
      for (const xf of [0.14, 0.28, 0.44, 0.62]) {
        const p = sampleNaca(xf);
        const weight = Math.exp(-Math.pow((xf - 0.25) / 0.32, 2));
        const sucLen = Math.min(44, Math.max(6, d.cL * 22 * weight));
        if (d.cL > 0) {
          drawArrow(ctx, p.xu, p.yu - 2, p.xu, p.yu - 2 - sucLen, ACCENTS.magnetic.hex, 1.4, 5);
          drawArrow(ctx, p.xl, p.yl + 14 * weight, p.xl, p.yl + 2, ACCENTS.electric.hex, 1.2, 4.5);
        }
      }
    }
    ctx.restore();

    // Lift & Drag resultant vectors at aerodynamic quarter-chord center
    const liftPx = d.cL >= 0 ? Math.max(46, Math.min(108, d.cL * 48)) : Math.max(-85, Math.min(-38, d.cL * 48));
    const dragPx = Math.min(85, Math.max(26, d.cD * 135));
    drawArrow(ctx, cx, cy, cx, cy - liftPx, d.stalled ? ACCENTS.lorentz.hex : ACCENTS.motion.hex, 2.6);
    drawArrow(ctx, cx, cy, cx + dragPx, cy, ACCENTS.lorentz.hex, 2.4);
    ctx.fillStyle = d.stalled ? ACCENTS.lorentz.hex : ACCENTS.motion.hex;
    drawMathText(ctx, `F_A = ${d.liftKn.toFixed(0)} kN`, cx + 10, cy - liftPx - (liftPx >= 0 ? 10 : -14), monoSm, 10, 'left');
    ctx.fillStyle = ACCENTS.lorentz.hex;
    drawMathText(ctx, `F_W = ${d.dragKn.toFixed(1).replace('.', ',')} kN`, cx + dragPx + 8, cy + 4, monoSm, 10, 'left');

    // Bernoulli & Compression Readout Card top-right
    const bx = w - 230;
    drawCard(ctx, bx, 64, 206, 94, t, d.mach >= 0.8 ? ACCENTS.electric.hex : ACCENTS.magnetic.hex);
    ctx.fillStyle = ACCENTS.magnetic.hex;
    drawMathText(ctx, `Oben: ${d.vUpperMs.toFixed(0)} · Unten: ${d.vLowerMs.toFixed(0)} m/s`, bx + 10, 84, monoSm, 9.5, 'left');
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, `Mach ${d.mach.toFixed(2).replace('.', ',')} · ρ_Stau/ρ₀ = ${d.compressionRatio.toFixed(2).replace('.', ',')}×`, bx + 10, 104, monoSm, 9.5, 'left');
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `Flügel: ${d.chordM.toFixed(1).replace('.', ',')}×${d.spanM.toFixed(0)} m (A=${d.wingAreaM2.toFixed(0)} m²)`, bx + 10, 124, monoSm, 9.5, 'left');
    ctx.fillStyle = t.textMuted;
    drawMathText(ctx, `Höhe ${d.altitudeKm} km · α_eff = ${d.alphaEffDeg.toFixed(1).replace('.', ',')}°`, bx + 10, 144, monoSm, 9.5, 'left');

    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, `Links ziehen: Windrichtung θ (${d.windDirDeg >= 0 ? '+' : ''}${d.windDirDeg}°) · Mitte: Flügelwinkel α (${d.alphaDeg.toFixed(1).replace('.', ',')}°) · α_krit = ${d.alphaCrit.toFixed(1).replace('.', ',')}°`, w / 2, h - 18, monoSm, 10, 'center');
    return;
  }

  // 9.2 FULL 2D AIRCRAFT FLIGHT-ENVELOPE LAB (PFD AIRSPEED TAPE + SIDE-PROFILE RUNWAY & CLIMB!)
  if (spec.variant === 'aircraftRto' && spec.aircraftRto) {
    const d = spec.aircraftRto;

    // 1) Left Aviation PFD Airspeed Tape (0..220 kt) with V_Stall barber pole + V1 / VR / V2 bugs!
    const tapeX = 24;
    const tapeY = 104;
    const tapeW = 86;
    const tapeH = h - 160;
    ctx.fillStyle = t.bgCanvas;
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.4;
    ctx.fillRect(tapeX, tapeY, tapeW, tapeH);
    ctx.strokeRect(tapeX, tapeY, tapeW, tapeH);

    const ktsMax = 210;
    const mapKtsY = (kts: number) => tapeY + tapeH - (Math.max(0, Math.min(ktsMax, kts)) / ktsMax) * tapeH;

    // Red Stall Barber Pole below V_Stall
    const yStall = mapKtsY(d.vStallKts);
    ctx.fillStyle = ACCENTS.lorentz.hex;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(tapeX + tapeW - 10, yStall, 10, tapeY + tapeH - yStall);
    ctx.globalAlpha = 1;

    // Tick marks every 20 kt
    ctx.fillStyle = t.textMuted;
    for (let k = 0; k <= 200; k += 20) {
      const y = mapKtsY(k);
      ctx.fillRect(tapeX + tapeW - 8, y, 8, 1);
      if (k % 40 === 0) drawMathText(ctx, `${k}`, tapeX + tapeW - 12, y + 3, monoSm, 9, 'right');
    }

    // Color-coded V-Speed Bug Markers on PFD Tape (auto-deconflicted vertical spacing!)
    const bugs = [
      { vk: d.vStallKts, lbl: 'Vs', col: ACCENTS.lorentz.hex },
      { vk: d.v1Kts, lbl: 'V1', col: ACCENTS.electric.hex },
      { vk: d.vRKts, lbl: 'VR', col: ACCENTS.magnetic.hex },
      { vk: d.v2Kts, lbl: 'V2', col: ACCENTS.motion.hex },
    ].sort((a, b) => b.vk - a.vk);
    let lastLblY = -999;
    for (const bg of bugs) {
      const y = mapKtsY(bg.vk);
      ctx.strokeStyle = bg.col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tapeX + 2, y);
      ctx.lineTo(tapeX + 18, y);
      ctx.stroke();
      const lblY = Math.max(y, lastLblY + 11);
      lastLblY = lblY;
      ctx.fillStyle = bg.col;
      drawMathText(ctx, bg.lbl, tapeX + 21, lblY + 3, monoSm, 8.5, 'left');
    }

    // Live current speed needle on PFD tape
    const yCur = mapKtsY(d.vNowKts);
    ctx.fillStyle = t.bgElevated;
    ctx.strokeStyle = ACCENTS.motion.hex;
    ctx.lineWidth = 1.6;
    ctx.fillRect(tapeX + 2, yCur - 10, tapeW - 4, 20);
    ctx.strokeRect(tapeX + 2, yCur - 10, tapeW - 4, 20);
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `${d.vNowKts.toFixed(0)} kt`, tapeX + tapeW / 2, yCur + 4, monoSm, 10, 'center');
    ctx.fillStyle = t.textMuted;
    drawMathText(ctx, 'AIRSPEED', tapeX + tapeW / 2, tapeY - 8, monoSm, 9, 'center');

    // 2) Main Side-Profile Runway & Climb Sky Area
    const sx = tapeX + tapeW + 20;
    const sw = w - sx - 24;
    const groundY = h - 78;
    const rwyEndPx = sx + sw * 0.85;
    const rwySpan = rwyEndPx - sx;

    // Altitude grid lines (50 m, 100 m)
    const pxPerAltM = (groundY - 125) / 140;
    ctx.strokeStyle = t.borderHairline;
    ctx.setLineDash([4, 4]);
    for (const aM of [50, 100]) {
      const ay = groundY - aM * pxPerAltM;
      ctx.beginPath();
      ctx.moveTo(sx, ay);
      ctx.lineTo(sx + sw, ay);
      ctx.stroke();
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, `${aM} m`, sx + sw - 4, ay - 4, monoSm, 9, 'right');
    }
    ctx.setLineDash([]);

    // Runway pavement + piano-key threshold + dashed centerline + touchdown blocks + Overrun zone!
    ctx.fillStyle = d.surface === 'ice' ? ACCENTS.magnetic.hex : t.bgElevated;
    ctx.globalAlpha = d.surface === 'ice' ? 0.28 : 1;
    ctx.fillRect(sx, groundY, rwySpan, 20);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = t.borderStrong;
    ctx.strokeRect(sx, groundY, rwySpan, 20);
    // Piano-key threshold bars on runway start
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    for (let k = 0; k < 4; k++) {
      ctx.fillRect(sx + 4, groundY + 2 + k * 4.2, 10, 2.2);
    }
    // Runway centerline dashes & touchdown zone markers
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let rx = sx + 22; rx < rwyEndPx - 14; rx += 26) {
      ctx.fillRect(rx, groundY + 9, 13, 2);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.58)';
    ctx.fillRect(sx + rwySpan * 0.16, groundY + 3, 18, 3);
    ctx.fillRect(sx + rwySpan * 0.16, groundY + 14, 18, 3);

    // Overrun safety zone
    ctx.fillStyle = ACCENTS.lorentz.hex;
    ctx.globalAlpha = d.overrun ? 0.42 : 0.16;
    ctx.fillRect(rwyEndPx, groundY, sx + sw - rwyEndPx, 20);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ACCENTS.lorentz.hex;
    ctx.strokeRect(rwyEndPx, groundY, sx + sw - rwyEndPx, 20);

    // Distance ticks along runway + V1 / VR tarmac decision flags!
    ctx.fillStyle = t.textMuted;
    for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
      const mx = sx + frac * rwySpan;
      drawMathText(ctx, `${Math.round(frac * d.runwayM)} m`, mx, groundY + 34, monoSm, 9, 'center');
    }

    // 3° Landing glideslope + 4-light PAPI precision approach path indicator in landing mode!
    if (d.flightMode === 'landing') {
      const tdX = sx + rwySpan * 0.22;
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, groundY - 46 * pxPerAltM);
      ctx.lineTo(tdX, groundY);
      ctx.stroke();
      ctx.setLineDash([]);
      // 4-light PAPI box beside touchdown zone (2 white, 2 red = on 3° glidepath!)
      for (let p = 0; p < 4; p++) {
        ctx.fillStyle = p < 2 ? '#ffffff' : ACCENTS.lorentz.hex;
        ctx.beginPath();
        ctx.arc(tdX + 12 + p * 7, groundY - 5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, 'PAPI 3°', tdX + 22, groundY - 12, monoSm, 8, 'center');
    }

    // Headwind / Tailwind visual indicator strip above runway when wind != 0!
    if (Math.abs(d.headwindKts) >= 1) {
      const windDir = d.headwindKts > 0 ? -1 : 1;
      const wy = 114;
      const wxMid = sx + rwySpan * 0.42;
      drawArrow(ctx, wxMid - windDir * 24, wy, wxMid + windDir * 24, wy, ACCENTS.magnetic.hex, 2, 6);
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(
        ctx,
        `${d.headwindKts > 0 ? 'Gegenwind' : 'Rückenwind'} ${Math.abs(d.headwindKts)} kt (GS ${d.vGroundKts.toFixed(0)} kt)`,
        wxMid,
        wy - 9,
        monoSm,
        9.5,
        'center'
      );
    }

    // Detailed Side-Profile Aircraft (5 distinct silhouettes: C172, A320, B737, A350, B747!)
    const sc = d.aircraft === 'c172' ? 0.72 : d.aircraft === 'b747' ? 1.18 : d.aircraft === 'a350' ? 1.1 : 1.0;
    const normX = Math.max(0.04, Math.min(1.12, (d.usedM + (d.flightMode === 'landing' ? 350 : 0)) / Math.max(100, d.runwayM)));
    const acX = sx + normX * rwySpan;
    // Wheel tires sit FLUSH on groundY when altM === 0 (gear bottom is at local y = 14 * sc)!
    const acY = groundY - 14.5 * sc - Math.min(130, d.altM) * pxPerAltM;

    // Touchdown white tire smoke puffs right after landing contact!
    if (d.touchdownTime !== undefined && d.touchdownTime >= 0) {
      const age = d.time - d.touchdownTime;
      if (age >= 0 && age < 2.2) {
        const alpha = Math.max(0, 0.72 * (1 - age / 2.2));
        ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.arc(acX - 8 - k * 9 - age * 14, groundY - 3 - k * 2.5 - age * 5, 4 + age * 5 + k * 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.save();
    ctx.translate(acX, acY);
    ctx.rotate(-(d.pitchDeg * Math.PI) / 180);
    ctx.scale(sc, sc);

    ctx.fillStyle = t.bgSurface;
    ctx.strokeStyle = t.textPrimary;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-42, -5);
    if (d.aircraft === 'b747') {
      ctx.lineTo(8, -5);
      ctx.quadraticCurveTo(16, -12, 34, -11);
      ctx.quadraticCurveTo(46, -6, 52, 2);
    } else {
      ctx.lineTo(30, -5);
      ctx.quadraticCurveTo(46, -4, 50, 2);
    }
    ctx.quadraticCurveTo(46, 6, 30, 6);
    ctx.lineTo(-34, 6);
    ctx.lineTo(-46, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vertical tail fin
    ctx.beginPath();
    ctx.moveTo(-36, -5);
    ctx.lineTo(-46, -24);
    ctx.lineTo(-37, -24);
    ctx.lineTo(-22, -5);
    ctx.closePath();
    ctx.fillStyle = d.aircraft === 'c172' ? ACCENTS.electric.hex : ACCENTS.magnetic.hex;
    ctx.fill();
    ctx.stroke();

    // Cockpit window + cabin window strip
    ctx.fillStyle = ACCENTS.magnetic.hex;
    ctx.fillRect(34, d.aircraft === 'b747' ? -9 : -3, 7, 3);
    if (d.aircraft !== 'c172') {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      for (let wx = -24; wx <= 24; wx += 6) {
        ctx.fillRect(wx, -2, 3.2, 2.2);
      }
    }

    // Wing root + deflected trailing-edge Flaps proportional to flapsDeg!
    ctx.fillStyle = t.bgElevated;
    ctx.strokeStyle = t.textSecondary;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(14, 1);
    ctx.lineTo(-10, 3);
    ctx.lineTo(-10, 6);
    ctx.lineTo(14, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (d.flapsDeg > 2) {
      const fAng = (d.flapsDeg / 40) * 0.65;
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-9, 4);
      ctx.lineTo(-9 - Math.cos(fAng) * 11, 4 + Math.sin(fAng) * 11);
      ctx.stroke();
    }

    if (d.aircraft === 'c172') {
      // Spinning propeller blur disc!
      const pLen = 9 + Math.abs(Math.sin(d.time * 28)) * 4;
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(51, -pLen);
      ctx.lineTo(51, pLen);
      ctx.stroke();
    } else {
      ctx.fillStyle = t.bgElevated;
      ctx.strokeStyle = t.textPrimary;
      ctx.lineWidth = 1.3;
      ctx.fillRect(-4, 5, 16, 7);
      ctx.strokeRect(-4, 5, 16, 7);
      if (d.aircraft === 'b747') {
        ctx.fillRect(-16, 6, 12, 6);
        ctx.strokeRect(-16, 6, 12, 6);
      }
      if (d.flightMode === 'takeoff' && d.throttlePct > 20) {
        const flicker = Math.sin(d.time * 36) * 3;
        ctx.fillStyle = ACCENTS.electric.hex;
        ctx.beginPath();
        ctx.moveTo(-4, 6);
        ctx.lineTo(-24 - (d.throttlePct / 100) * 18 + flicker, 8.5);
        ctx.lineTo(-4, 11);
        ctx.closePath();
        ctx.fill();
      } else if ((d.phase === 'abort' || d.phase === 'rollout' || d.phase === 'overrun') && d.reverserOn && d.vNowKts > 15) {
        // Forward-deflected thrust reverser cowl & dual exhaust plumes!
        ctx.fillStyle = ACCENTS.electric.hex;
        ctx.beginPath();
        ctx.moveTo(6, 5);
        ctx.lineTo(24, -4);
        ctx.lineTo(16, 6);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(6, 11);
        ctx.lineTo(22, 16);
        ctx.lineTo(14, 11);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Deployed Ground Spoilers tilted up on wing during RTO / Rollout!
    if ((d.phase === 'abort' || d.phase === 'rollout' || d.phase === 'overrun') && d.spoilersOn) {
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(-14, -15);
      ctx.stroke();
    }

    // Landing gear with rotating tires & glowing carbon brakes (retracted when altM > 18 m!)
    if (d.altM < 18) {
      ctx.strokeStyle = t.textSecondary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(28, 6);
      ctx.lineTo(28, 12);
      ctx.moveTo(-2, 6);
      ctx.lineTo(-2, 12);
      ctx.stroke();
      const wRot = d.usedM * 0.25;
      // Main gear bogie + glowing carbon brake core
      ctx.fillStyle = d.brakeTempC > 850 ? ACCENTS.lorentz.hex : d.brakeTempC > 300 ? ACCENTS.electric.hex : t.textPrimary;
      ctx.beginPath();
      ctx.arc(-2, 12, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = t.bgCanvas;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-2 - Math.cos(wRot) * 2.6, 12 - Math.sin(wRot) * 2.6);
      ctx.lineTo(-2 + Math.cos(wRot) * 2.6, 12 + Math.sin(wRot) * 2.6);
      ctx.stroke();
      // Nose wheel
      ctx.fillStyle = t.textPrimary;
      ctx.beginPath();
      ctx.arc(28, 12, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 4 Labeled Live Aerodynamic & Braking Force Vectors on Aircraft (F_A, F_G, F_Schub, F_Brems/F_W)!
    const liftLen = Math.min(58, (d.fLiftKn / Math.max(1, d.fWeightKn)) * 42);
    if (liftLen > 4) {
      drawArrow(ctx, acX, acY - 12, acX, acY - 12 - liftLen, ACCENTS.motion.hex, 2.2, 6);
      ctx.fillStyle = ACCENTS.motion.hex;
      drawMathText(ctx, `F_A`, acX + 7, acY - 14 - liftLen * 0.65, monoSm, 8.8, 'left');
    }
    drawArrow(ctx, acX, acY + 10, acX, acY + 46, ACCENTS.neutral.hex, 1.8, 5);
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'F_G', acX + 7, acY + 42, monoSm, 8.8, 'left');

    if (d.fThrustKn > 0.5) {
      const tLen = Math.min(56, 18 + (d.fThrustKn / Math.max(1, d.fWeightKn)) * 75);
      drawArrow(ctx, acX + 46 * sc, acY, acX + 46 * sc + tLen, acY, ACCENTS.electric.hex, 2.2, 6);
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(ctx, 'F_Schub', acX + 46 * sc + tLen * 0.5, acY - 9, monoSm, 8.5, 'center');
    }
    const totalRetardKn = d.fBrakeKn + (d.fDragKn ?? 0);
    if (totalRetardKn > 0.4) {
      const bLen = Math.min(64, 16 + (totalRetardKn / Math.max(1, d.fWeightKn)) * 70);
      drawArrow(ctx, acX - 44 * sc, acY, acX - 44 * sc - bLen, acY, ACCENTS.lorentz.hex, 2.2, 6);
      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, d.fBrakeKn > 0.4 ? 'F_Brems' : 'F_W', acX - 44 * sc - bLen * 0.5, acY - 9, monoSm, 8.5, 'center');
    }

    // Compact Top-Right Flight Telemetry Strip (generous width so V1/VR never clip!)
    const cw = Math.min(316, sw * 0.56);
    drawCard(ctx, sx + sw - cw, 62, cw, 66, t, d.overrun ? ACCENTS.lorentz.hex : ACCENTS.electric.hex);
    ctx.fillStyle = t.textPrimary;
    drawMathText(
      ctx,
      `${d.aircraftLabel} · V₁ ${d.v1Kts} / V_R ${d.vRKts} kt (Flaps ${d.flapsDeg}°)`,
      sx + sw - cw + 10,
      83,
      monoSm,
      9.4,
      'left'
    );
    ctx.fillStyle = d.brakeTempC > 850 ? ACCENTS.lorentz.hex : t.textSecondary;
    drawMathText(
      ctx,
      d.altM > 1
        ? `Höhe ${d.altM.toFixed(0)} m · Steigrate ${d.climbFpm >= 0 ? '+' : ''}${d.climbFpm.toFixed(0)} ft/min`
        : `Karbon-Bremse ${d.brakeTempC.toFixed(0)} °C · Rest ${Math.max(0, d.runwayM - d.usedM).toFixed(0)} m`,
      sx + sw - cw + 10,
      106,
      monoSm,
      10,
      'left'
    );

    ctx.fillStyle = t.textSecondary;
    drawMathText(
      ctx,
      `Links: PFD-Speedtape (rot = Stall < ${d.vStallKts.toFixed(0)} kt) · F_A = ${d.fLiftKn.toFixed(0)} kN vs. F_G = ${d.fWeightKn.toFixed(0)} kN · Piste: ${d.surface === 'dry' ? 'trocken' : d.surface === 'wet' ? 'nass' : 'vereist'}`,
      w / 2,
      h - 18,
      monoSm,
      10,
      'center'
    );
  }
}
