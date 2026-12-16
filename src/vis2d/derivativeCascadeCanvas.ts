import {
  getAccentDashPattern,
  getAccentHex,
  getThemeCanvasMetrics,
  THEMES,
  type ThemeId,
} from '../design/tokens';
import type { DerivativeCascadeSpec } from '../physics/simulations/types';
import { drawMathText, measureMathText } from './canvasMath';

/**
 * Stacked Vertical Derivative Oscilloscope ("von oben nach unten"):
 * Renders 2–4 synchronized channels (e.g. s(t) -> v(t) -> a(t), h -> v -> a -> m, Phi -> U_ind)
 * sharing a single aligned x-axis and live vertical time cursor across every row.
 */
export class DerivativeCascadeCanvas {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private theme: ThemeId;

  constructor(canvas: HTMLCanvasElement, theme: ThemeId) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable for DerivativeCascadeCanvas');
    this.ctx = ctx;
    this.theme = theme;
  }

  public setTheme(theme: ThemeId): void {
    this.theme = theme;
  }

  public render(spec: DerivativeCascadeSpec): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width));
    const h = Math.max(190, Math.floor(rect.height));
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = THEMES[this.theme];
    const metrics = getThemeCanvasMetrics(this.theme);

    ctx.fillStyle = t.bgSurface;
    ctx.fillRect(0, 0, w, h);

    const channels = spec.channels;
    if (channels.length === 0) return;

    const padL = 48;
    const padR = 12;
    const padTop = spec.title ? 20 : 8;
    const padBot = 20;
    const gap = 8;
    const availH = Math.max(80, h - padTop - padBot - gap * (channels.length - 1));
    const chH = availH / channels.length;
    const plotW = Math.max(80, w - padL - padR);
    const xSpan = Math.max(1e-6, spec.xMax - spec.xMin);
    const mapX = (x: number) => padL + ((x - spec.xMin) / xSpan) * plotW;

    if (spec.title) {
      ctx.fillStyle = t.textSecondary;
      const ttlFont = '500 10px "JetBrains Mono", monospace';
      const maxTw = Math.max(70, w - padL - 134);
      let ttl = spec.title;
      if (measureMathText(ctx, ttl, ttlFont, 10) > maxTw) {
        while (ttl.length > 6 && measureMathText(ctx, `${ttl}…`, ttlFont, 10) > maxTw) {
          ttl = ttl.slice(0, -1);
        }
        ttl = `${ttl}…`;
      }
      drawMathText(ctx, ttl, padL, 13, ttlFont, 10, 'left');
    }

    channels.forEach((ch, idx) => {
      const yTop = padTop + idx * (chH + gap);
      const yBot = yTop + chH;
      const ySpan = Math.max(1e-6, ch.yMax - ch.yMin);
      const mapY = (y: number) => yBot - ((y - ch.yMin) / ySpan) * (chH - 14) - 4;
      const accentHex = getAccentHex(ch.accent, this.theme);
      const dash = getAccentDashPattern(ch.accent, this.theme);

      // Subtle hairline channel box
      ctx.fillStyle = t.bgCanvas;
      ctx.fillRect(padL, yTop, plotW, chH);
      ctx.strokeStyle = t.borderHairline;
      ctx.lineWidth = 1;
      ctx.strokeRect(padL + 0.5, yTop + 0.5, plotW - 1, chH - 1);

      // Zero baseline when 0 is inside range
      if (ch.yMin < 0 && ch.yMax > 0) {
        const y0 = mapY(0);
        ctx.strokeStyle = t.borderStrong;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(padL, y0);
        ctx.lineTo(padL + plotW, y0);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Curve
      if (ch.points.length >= 2) {
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 1.8 * metrics.lineWidthMul;
        ctx.setLineDash(dash);
        ctx.beginPath();
        let started = false;
        for (const [pxVal, pyVal] of ch.points) {
          const sx = mapX(pxVal);
          const sy = Math.max(yTop + 2, Math.min(yBot - 2, mapY(pyVal)));
          if (!started) {
            ctx.moveTo(sx, sy);
            started = true;
          } else {
            ctx.lineTo(sx, sy);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Channel title (top-left inside row) & live value (top-right inside row)
      const rowFont = '500 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, ch.title, padL + 5, yTop + 11, rowFont, 9.5, 'left');

      if (ch.currentValue) {
        ctx.fillStyle = accentHex;
        drawMathText(ctx, ch.currentValue, padL + plotW - 5, yTop + 11, rowFont, 9.5, 'right');
      }

      // Left y-scale labels (max & min)
      ctx.fillStyle = t.textMuted;
      ctx.font = '400 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(fmtAxis(ch.yMax), padL - 5, yTop + 9);
      ctx.fillText(fmtAxis(ch.yMin), padL - 5, yBot - 2);

      // Subtle downward derivative arrow connector between consecutive channels
      if (idx < channels.length - 1) {
        ctx.fillStyle = t.textMuted;
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('d/dt ↓', padL * 0.45, yBot + gap * 0.5 + 3);
      }
    });

    // Shared synchronized vertical cursor across all channels
    if (typeof spec.cursorX === 'number' && Number.isFinite(spec.cursorX)) {
      const cx = Math.max(padL, Math.min(padL + plotW, mapX(spec.cursorX)));
      ctx.strokeStyle = t.textSecondary;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(cx, padTop);
      ctx.lineTo(cx, h - padBot);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Bottom shared x-axis ticks & label
    ctx.fillStyle = t.textMuted;
    ctx.font = '400 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(fmtAxis(spec.xMin), padL, h - 6);
    ctx.textAlign = 'center';
    ctx.fillText(spec.xLabel, padL + plotW * 0.5, h - 6);
    ctx.textAlign = 'right';
    ctx.fillText(fmtAxis(spec.xMax), padL + plotW, h - 6);
  }
}

function fmtAxis(v: number): string {
  const a = Math.abs(v);
  if (a >= 1000) return v.toFixed(0);
  if (a >= 100) return v.toFixed(0);
  if (a >= 10) return v.toFixed(1).replace('.', ',');
  return v.toFixed(2).replace('.', ',');
}
