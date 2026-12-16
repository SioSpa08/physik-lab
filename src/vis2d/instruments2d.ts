import { ACCENTS, type THEMES, wavelengthToHex, type AccentToken } from '../design/tokens';
import { drawMathText } from './canvasMath';

export type Palette = (typeof THEMES)['obsidian'];

export const MONO = '500 11px "JetBrains Mono", monospace';
export const MONO_SM = '500 10px "JetBrains Mono", monospace';
export const MONO_XS = '500 9px "JetBrains Mono", monospace';

export function drawVecArrow(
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

export function drawSwissCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: Palette,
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

/**
 * Reusable Instrument 1: Universal Dual-Channel Oscilloscope (+ optional Lissajous XY inset).
 * Shared across RLC AC, Fourier, Nyquist, LIGO, PID, and Rectifier modules.
 */
export function drawOscilloscopePanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: Palette,
  opts: {
    title: string;
    ch1Label: string;
    ch1Color: string;
    ch1Sample: (u: number) => number; // u in [0..1] -> [-1..1]
    ch2Label?: string;
    ch2Color?: string;
    ch2Sample?: (u: number) => number;
    sampleDots?: Array<{ u: number; v: number; color: string }>;
  }
): void {
  drawSwissCard(ctx, x, y, w, h, t, opts.ch1Color);
  const padL = 12;
  const padT = 26;
  const padB = 14;
  const gw = w - padL * 2;
  const gh = h - padT - padB;
  const midY = y + padT + gh * 0.5;

  // Header & channel legend
  ctx.fillStyle = t.textPrimary;
  drawMathText(ctx, opts.title, x + padL, y + 16, MONO_SM, 10, 'left');
  ctx.fillStyle = opts.ch1Color;
  drawMathText(ctx, `— ${opts.ch1Label}`, x + w - padL - (opts.ch2Label ? 115 : 0), y + 16, MONO_XS, 9, 'right');
  if (opts.ch2Label && opts.ch2Color) {
    ctx.fillStyle = opts.ch2Color;
    drawMathText(ctx, `— ${opts.ch2Label}`, x + w - padL, y + 16, MONO_XS, 9, 'right');
  }

  // Graticule grid (8x4)
  ctx.save();
  ctx.strokeStyle = t.borderHairline;
  ctx.lineWidth = 0.8;
  for (let i = 0; i <= 8; i++) {
    const gx = x + padL + (i / 8) * gw;
    ctx.beginPath();
    ctx.moveTo(gx, y + padT);
    ctx.lineTo(gx, y + padT + gh);
    ctx.stroke();
  }
  for (let j = 0; j <= 4; j++) {
    const gy = y + padT + (j / 4) * gh;
    ctx.beginPath();
    ctx.moveTo(x + padL, gy);
    ctx.lineTo(x + padL + gw, gy);
    ctx.stroke();
  }
  // Zero centerline
  ctx.strokeStyle = t.borderStrong;
  ctx.beginPath();
  ctx.moveTo(x + padL, midY);
  ctx.lineTo(x + padL + gw, midY);
  ctx.stroke();

  const drawTrace = (fn: (u: number) => number, col: string, lw: number) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    const steps = Math.max(80, Math.round(gw * 0.7));
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const v = Math.max(-1.05, Math.min(1.05, fn(u)));
      const px = x + padL + u * gw;
      const py = midY - v * (gh * 0.44);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  };

  if (opts.ch2Sample && opts.ch2Color) drawTrace(opts.ch2Sample, opts.ch2Color, 1.8);
  drawTrace(opts.ch1Sample, opts.ch1Color, 2.2);

  if (opts.sampleDots) {
    for (const d of opts.sampleDots) {
      const px = x + padL + d.u * gw;
      const py = midY - Math.max(-1.05, Math.min(1.05, d.v)) * (gh * 0.44);
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, midY);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Reusable Instrument 2: Optical Spectrometer Bar (380–750 nm) for Emission & Absorption/Fraunhofer lines.
 */
export function drawSpectrometerBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: Palette,
  opts: {
    mode: 'emission' | 'absorption';
    linesNm: number[];
    title?: string;
  }
): void {
  const barY = opts.title ? y + 18 : y;
  const barH = opts.title ? h - 34 : h - 16;
  if (opts.title) {
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, opts.title, x, y + 11, MONO_SM, 10, 'left');
  }
  const mapNm = (nm: number) => x + ((nm - 380) / 370) * w;

  ctx.save();
  if (opts.mode === 'absorption') {
    for (let px = 0; px < w; px += 2) {
      const nm = 380 + (px / w) * 370;
      ctx.fillStyle = wavelengthToHex(nm);
      ctx.fillRect(x + px, barY, 2.5, barH);
    }
    for (const nm of opts.linesNm) {
      if (nm < 380 || nm > 750) continue;
      const lx = mapNm(nm);
      ctx.fillStyle = '#07080a';
      ctx.fillRect(lx - 1.5, barY, 3, barH);
    }
  } else {
    ctx.fillStyle = '#07080a';
    ctx.fillRect(x, barY, w, barH);
    for (const nm of opts.linesNm) {
      if (nm < 380 || nm > 750) continue;
      const lx = mapNm(nm);
      const col = wavelengthToHex(nm);
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.28;
      ctx.fillRect(lx - 4, barY, 8, barH);
      ctx.globalAlpha = 1;
      ctx.fillRect(lx - 1.2, barY, 2.4, barH);
    }
  }
  ctx.strokeStyle = t.borderStrong;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, barY + 0.5, w - 1, barH - 1);

  ctx.fillStyle = t.textMuted;
  for (const nm of [400, 450, 500, 550, 600, 650, 700, 750]) {
    const lx = mapNm(nm);
    ctx.fillRect(lx, barY + barH, 1, 4);
    drawMathText(ctx, `${nm}`, lx, barY + barH + 13, MONO_XS, 8.5, 'center');
  }
  ctx.restore();
}

/**
 * Reusable Instrument 3: Proportional Energy Sankey / Conservation Bar Monitor.
 */
export function drawEnergySankeyPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: Palette,
  opts: {
    title: string;
    totalLabel?: string;
    items: Array<{ label: string; value: number; max: number; unit: string; accent: AccentToken }>;
  }
): void {
  drawSwissCard(ctx, x, y, w, h, t, ACCENTS.electric.hex);
  ctx.fillStyle = t.textPrimary;
  drawMathText(ctx, opts.title, x + 10, y + 18, MONO_SM, 10, 'left');
  if (opts.totalLabel) {
    ctx.fillStyle = t.textMuted;
    drawMathText(ctx, opts.totalLabel, x + w - 10, y + 18, MONO_XS, 9, 'right');
  }
  const n = Math.max(1, opts.items.length);
  const availH = Math.max(40, h - 30);
  const rowH = Math.min(34, availH / n);
  const compact = rowH < 26;
  const top = y + (compact ? 27 : 31);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
  ctx.clip();
  for (let i = 0; i < opts.items.length; i++) {
    const it = opts.items[i];
    const ry = top + i * rowH;
    const col = ACCENTS[it.accent].hex;
    const frac = Math.max(0, Math.min(1, Math.abs(it.value) / Math.max(1e-6, it.max)));
    const valStr = `${it.value.toFixed(Math.abs(it.value) >= 100 ? 0 : 1).replace('.', ',')} ${it.unit}`;
    if (compact) {
      // Single-line compact Swiss gauge row: [Label] [████░░░] [Value] -> ZERO vertical overlap!
      const cy = ry + rowH * 0.5;
      const barX = x + Math.max(150, Math.min(250, w * 0.44));
      const barW = Math.max(40, w - (barX - x) - 72);
      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, it.label, x + 10, cy + 3, MONO_XS, 8.8, 'left');
      ctx.fillStyle = t.bgCanvas;
      ctx.fillRect(barX, cy - 3.5, barW, 7);
      ctx.fillStyle = col;
      ctx.fillRect(barX, cy - 3.5, barW * frac, 7);
      ctx.fillStyle = col;
      drawMathText(ctx, valStr, x + w - 10, cy + 3, MONO_XS, 8.8, 'right');
    } else {
      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, it.label, x + 10, ry + 10, MONO_XS, 9.5, 'left');
      ctx.fillStyle = col;
      drawMathText(ctx, valStr, x + w - 10, ry + 10, MONO_XS, 9.5, 'right');
      const barX = x + 10;
      const barW = Math.max(10, w - 20);
      const barY = ry + 15;
      ctx.fillStyle = t.bgCanvas;
      ctx.fillRect(barX, barY, barW, 8);
      ctx.fillStyle = col;
      ctx.fillRect(barX, barY, barW * frac, 8);
    }
  }
  ctx.restore();
}

/**
 * Reusable Instrument 4: Unified 2D Flow & Streamline / Schlieren Renderer
 * (powers Venturi, Reynolds, Supersonic Schlieren, Magnus & Heat Convection).
 */
export function drawFlowStreamlines(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    rows: number;
    time: number;
    speedScale: number;
    color: string;
    deflectY: (u: number, rowNorm: number) => number; // u in [0..1], rowNorm in [-1..1] -> offset in px
    turbulence?: number;
  }
): void {
  ctx.save();
  ctx.strokeStyle = opts.color;
  for (let r = 0; r < opts.rows; r++) {
    const rowNorm = opts.rows === 1 ? 0 : (r / (opts.rows - 1)) * 2 - 1;
    const baseY = y + h * 0.5 + rowNorm * (h * 0.42);
    ctx.globalAlpha = 0.45 + 0.35 * (1 - Math.abs(rowNorm));
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const px = x + u * w;
      const wake = opts.turbulence && u > 0.52 ? Math.sin(u * 26 - opts.time * 7 + r * 1.9) * opts.turbulence * (u - 0.52) * 26 : 0;
      const py = baseY + opts.deflectY(u, rowNorm) + wake;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Animated tracer dot moving along streamline
    const uDot = (((opts.time * 0.32 * opts.speedScale) + r * 0.17) % 1 + 1) % 1;
    const dx = x + uDot * w;
    const wakeD = opts.turbulence && uDot > 0.52 ? Math.sin(uDot * 26 - opts.time * 7 + r * 1.9) * opts.turbulence * (uDot - 0.52) * 26 : 0;
    const dy = baseY + opts.deflectY(uDot, rowNorm) + wakeD;
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = ACCENTS.electric.hex;
    ctx.beginPath();
    ctx.arc(dx, dy, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
