import {
  getAccentDashPattern,
  getAccentHex,
  getThemeCanvasMetrics,
  THEMES,
  type ThemeId,
} from '../design/tokens';
import { convertPlotUnitSystem, type UnitSystem } from '../physics/siUnits';
import type { Plot2DConfig, PlotSeries2D } from '../physics/simulations/types';
import { drawMathText, measureMathText } from './canvasMath';

/**
 * High-DPI 2D Precision Oscilloscope & Graph Canvas Renderer.
 * Renders real-time physics curves, optional Ghost reference overlays (A vs. B),
 * Okabe-Ito colorblind-safe dash styles, Beamer high-contrast scaling, and SI unit conversion.
 */
export class GraphCanvas {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private theme: ThemeId;
  private unitSystem: UnitSystem = 'domain';

  constructor(canvas: HTMLCanvasElement, initialTheme: ThemeId = 'obsidian') {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = ctx;
    this.theme = initialTheme;
  }

  public setTheme(theme: ThemeId): void {
    this.theme = theme;
  }

  public setUnitSystem(system: UnitSystem): void {
    this.unitSystem = system;
  }

  public render(rawPlot: Plot2DConfig, rightTitleInset = 0, ghostSeries?: PlotSeries2D[]): void {
    const plot = convertPlotUnitSystem(rawPlot, this.unitSystem);
    const metrics = getThemeCanvasMetrics(this.theme);
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(120, Math.floor(rect.width));
    const cssH = Math.max(100, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (this.canvas.width !== cssW * dpr || this.canvas.height !== cssH * dpr) {
      this.canvas.width = cssW * dpr;
      this.canvas.height = cssH * dpr;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    const t = THEMES[this.theme];
    ctx.fillStyle = t.bgSurface;
    ctx.fillRect(0, 0, cssW, cssH);

    // Header title on Row 1 + Legend cleanly stacked on Row 2 -> ZERO overlap on any viewport width!
    const hasLegend = plot.series.length > 0 && !(plot.bars && plot.bars.length > 0);
    const showYLabel = Boolean(plot.yLabel && cssH >= 130 && cssW >= 240 && !(plot.bars && plot.bars.length > 0));
    const padL = showYLabel ? 60 : 46;
    const padR = 12;
    const padT = hasLegend ? 38 : 24;
    const padB = 26;
    const plotW = Math.max(40, cssW - padL - padR);
    const plotH = Math.max(40, cssH - padT - padB);

    // Row 1: Graph title with proper mathematical subscripts (cleanly clipped to full canvas width)
    const titlePx = Math.round(11 * metrics.fontScale);
    const legPx = Math.round(9.5 * metrics.fontScale);
    const tickPx = Math.round(9.5 * metrics.fontScale);
    const titleFont = `600 ${titlePx}px "IBM Plex Sans", -apple-system, sans-serif`;
    ctx.fillStyle = t.textPrimary;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    const maxTitleW = Math.max(60, cssW - padL - padR - rightTitleInset);
    let titleText = plot.title;
    if (measureMathText(ctx, titleText, titleFont, titlePx) > maxTitleW) {
      while (titleText.length > 6 && measureMathText(ctx, `${titleText}…`, titleFont, titlePx) > maxTitleW) {
        titleText = titleText.slice(0, -1);
      }
      titleText = `${titleText}…`;
    }
    drawMathText(ctx, titleText, padL, 5, titleFont, titlePx, 'left');

    // Row 2: Compact Legend below title (left-aligned, never colliding with title!)
    if (hasLegend) {
      let lx = padL;
      const legFont = `500 ${legPx}px "JetBrains Mono", monospace`;
      for (const s of plot.series) {
        const tw = measureMathText(ctx, s.label, legFont, legPx);
        if (lx + 16 + tw > cssW - padR + 4) break;
        const col = getAccentHex(s.accent, this.theme);
        const dash = getAccentDashPattern(s.accent, this.theme);
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(2, 2.2 * metrics.lineWidthMul);
        ctx.setLineDash(dash.length > 0 ? [4, 2] : []);
        ctx.beginPath();
        ctx.moveTo(lx, 25);
        ctx.lineTo(lx + 11, 25);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = t.textSecondary;
        drawMathText(ctx, s.label, lx + 14, 21, legFont, legPx, 'left');
        lx += 14 + tw + 11;
      }
      if (ghostSeries && ghostSeries.length > 0 && lx + 64 < cssW - padR) {
        ctx.strokeStyle = t.textMuted;
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lx, 25);
        ctx.lineTo(lx + 11, 25);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = t.textMuted;
        drawMathText(ctx, 'Referenz (A)', lx + 14, 21, legFont, legPx, 'left');
      }
    }

    // Pure bar chart mode ONLY when there are no time-series curves to display!
    if (plot.bars && plot.bars.length > 0 && plot.series.length === 0) {
      this.renderBars(ctx, plot, padL, padT, plotW, plotH, t);
      ctx.restore();
      return;
    }

    // Subtle grid hairlines
    ctx.strokeStyle = t.borderHairline;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padT + (i / 4) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, Math.round(y) + 0.5);
      ctx.lineTo(padL + plotW, Math.round(y) + 0.5);
      ctx.stroke();

      const yVal = plot.yMax - (i / 4) * (plot.yMax - plot.yMin);
      ctx.fillStyle = t.textMuted;
      ctx.font = `400 ${tickPx}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.fmtAxis(yVal), padL - 6, y);
    }

    for (let i = 0; i <= 4; i++) {
      const x = padL + (i / 4) * plotW;
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, padT);
      ctx.lineTo(Math.round(x) + 0.5, padT + plotH);
      ctx.stroke();

      const xVal = plot.xMin + (i / 4) * (plot.xMax - plot.xMin);
      ctx.fillStyle = t.textMuted;
      ctx.font = `400 ${tickPx}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(this.fmtAxis(xVal), x, padT + plotH + 4);
    }

    ctx.textAlign = 'left';

    const xSpan = Math.max(1e-6, plot.xMax - plot.xMin);
    const ySpan = Math.max(1e-6, plot.yMax - plot.yMin);
    const mapX = (x: number) => padL + ((x - plot.xMin) / xSpan) * plotW;
    const mapY = (y: number) => padT + (1 - (y - plot.yMin) / ySpan) * plotH;

    // Zero baseline if visible
    if (plot.yMin < 0 && plot.yMax > 0) {
      const y0 = Math.round(mapY(0)) + 0.5;
      ctx.strokeStyle = t.borderStrong;
      ctx.beginPath();
      ctx.moveTo(padL, y0);
      ctx.lineTo(padL + plotW, y0);
      ctx.stroke();
    }

    // Clip plot region
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    // Optional vertical cursor marker
    if (typeof plot.cursorX === 'number' && Number.isFinite(plot.cursorX)) {
      const cx = mapX(plot.cursorX);
      ctx.strokeStyle = getAccentHex('electric', this.theme);
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2 * metrics.lineWidthMul;
      ctx.beginPath();
      ctx.moveTo(cx, padT);
      ctx.lineTo(cx, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Optional Ghost reference curves (dashed, dimmed behind live curves for A vs. B comparison)
    if (ghostSeries && ghostSeries.length > 0) {
      for (const gs of ghostSeries) {
        if (gs.points.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = getAccentHex(gs.accent, this.theme);
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.6 * metrics.lineWidthMul;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let i = 0; i < gs.points.length; i++) {
          const px = mapX(gs.points[i][0]);
          const py = mapY(gs.points[i][1]);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // Series curves + live point indicator marker
    for (const s of plot.series) {
      if (s.points.length < 2) continue;
      const col = getAccentHex(s.accent, this.theme);
      const dash = getAccentDashPattern(s.accent, this.theme);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.85 * metrics.lineWidthMul;
      ctx.lineJoin = 'round';
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let i = 0; i < s.points.length; i++) {
        const px = mapX(s.points[i][0]);
        const py = mapY(s.points[i][1]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Highlight live point at cursorX (interpolated) or rightmost sample point
      let markerPt: [number, number] | null = null;
      if (typeof plot.cursorX === 'number' && Number.isFinite(plot.cursorX)) {
        const cx = plot.cursorX;
        for (let i = 0; i < s.points.length - 1; i++) {
          const a = s.points[i];
          const b = s.points[i + 1];
          if ((a[0] <= cx && b[0] >= cx) || (a[0] >= cx && b[0] <= cx)) {
            const span = b[0] - a[0];
            const f = Math.abs(span) > 1e-9 ? (cx - a[0]) / span : 0;
            markerPt = [cx, a[1] + f * (b[1] - a[1])];
            break;
          }
        }
      } else {
        markerPt = s.points[s.points.length - 1];
      }

      if (markerPt) {
        const mx = mapX(markerPt[0]);
        const my = mapY(markerPt[1]);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(mx, my, 3.2 * Math.min(1.35, metrics.lineWidthMul), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = t.bgSurface;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }

    ctx.restore();

    // Axis labels (with real typographic subscripts)
    ctx.fillStyle = t.textMuted;
    const axisFont = '500 9.5px "IBM Plex Sans", sans-serif';
    ctx.textBaseline = 'bottom';
    drawMathText(ctx, plot.xLabel, padL + plotW, cssH - 2, axisFont, 9.5, 'right');

    // Crisp rotated Y-axis label on far left with guaranteed clearance from Y-ticks
    if (showYLabel && plot.yLabel) {
      ctx.save();
      ctx.translate(6, padT + plotH * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = t.textMuted;
      ctx.textBaseline = 'top';
      const yFont = '500 9px "IBM Plex Sans", sans-serif';
      let yText = plot.yLabel;
      const maxYLen = Math.max(40, plotH - 4);
      if (measureMathText(ctx, yText, yFont, 9) > maxYLen) {
        while (yText.length > 5 && measureMathText(ctx, `${yText}…`, yFont, 9) > maxYLen) {
          yText = yText.slice(0, -1);
        }
        yText = `${yText}…`;
      }
      drawMathText(ctx, yText, 0, 0, yFont, 9, 'center');
      ctx.restore();
    }

    ctx.restore();
  }

  private renderBars(
    ctx: CanvasRenderingContext2D,
    plot: Plot2DConfig,
    padL: number,
    padT: number,
    plotW: number,
    plotH: number,
    t: (typeof THEMES)['obsidian']
  ): void {
    const bars = plot.bars!;
    const slotW = plotW / bars.length;
    const barW = Math.min(68, slotW * 0.56);

    ctx.strokeStyle = t.borderHairline;
    ctx.beginPath();
    ctx.moveTo(padL, padT + plotH + 0.5);
    ctx.lineTo(padL + plotW, padT + plotH + 0.5);
    ctx.stroke();

    bars.forEach((b, idx) => {
      const cx = padL + slotW * (idx + 0.5);
      const frac = Math.max(0, Math.min(1, Math.abs(b.value) / Math.max(1e-6, b.max)));
      const h = frac * (plotH - 18);
      const bx = cx - barW / 2;
      const by = padT + plotH - h;

      ctx.fillStyle = getAccentHex(b.accent, this.theme);
      ctx.fillRect(bx, by, barW, h);

      ctx.fillStyle = t.textPrimary;
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(b.value.toFixed(1), cx, by - 3);

      ctx.fillStyle = t.textSecondary;
      const barLabelFont = '500 10px "IBM Plex Sans", sans-serif';
      ctx.textBaseline = 'top';
      drawMathText(ctx, b.label, cx, padT + plotH + 5, barLabelFont, 10, 'center');
    });
  }

  private fmtAxis(val: number): string {
    if (Math.abs(val) >= 1000) return `${(val / 1000).toFixed(1).replace('.', ',')}k`;
    if (Math.abs(val) >= 10) return val.toFixed(0);
    if (Math.abs(val) >= 1) return val.toFixed(1).replace('.', ',');
    if (Math.abs(val) < 1e-4) return '0';
    return val.toFixed(2).replace('.', ',');
  }
}
