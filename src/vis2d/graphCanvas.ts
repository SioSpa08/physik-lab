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

interface CursorSample {
  x: number;
  y: number;
}

/**
 * High-DPI 2D Precision Oscilloscope & Graph Canvas Renderer.
 * Features:
 * - Real-time physics curves + Ghost reference overlays (A vs. B)
 * - Okabe-Ito colorblind-safe dash patterns & Beamer high-contrast scaling
 * - Interactive Tektronix-style Hover Crosshair, Dual-Cursor A/B (Δx, Δy, Δy/Δx, f = 1/Δx),
 *   Mouse-Wheel Zoom, and Double-Click Reset.
 */
export class GraphCanvas {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private theme: ThemeId;
  private unitSystem: UnitSystem = 'domain';
  private lastPlot: Plot2DConfig | null = null;
  private lastRightInset = 0;
  private lastGhost: PlotSeries2D[] | undefined;

  // Interactive oscilloscope state
  private hoverNorm: { x: number; y: number } | null = null;
  private cursorA: number | null = null;
  private cursorB: number | null = null;
  private zoomFactor = 1;
  private zoomCenterFrac = 0.5;
  private lastPlotBox = { padL: 46, padT: 24, plotW: 200, plotH: 100, xMin: 0, xMax: 1, yMin: 0, yMax: 1 };
  private onSamplePoint?: (x: number, y: number) => void;

  constructor(canvas: HTMLCanvasElement, _initialTheme: ThemeId = 'obsidian') {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = ctx;
    this.theme = 'obsidian';
    this.bindInteractions();
  }

  public setOnSamplePoint(cb: (x: number, y: number) => void): void {
    this.onSamplePoint = cb;
  }

  public setTheme(_theme: ThemeId): void {
    this.theme = 'obsidian';
  }

  public setUnitSystem(system: UnitSystem): void {
    this.unitSystem = system;
  }

  public resetView(): void {
    this.zoomFactor = 1;
    this.zoomCenterFrac = 0.5;
    this.cursorA = null;
    this.cursorB = null;
    if (this.lastPlot) this.render(this.lastPlot, this.lastRightInset, this.lastGhost);
  }

  private bindInteractions(): void {
    this.canvas.style.cursor = 'crosshair';

    const getRel = (e: PointerEvent | WheelEvent): { x: number; y: number } | null => {
      const r = this.canvas.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return null;
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const pixelToDataX = (px: number): number | null => {
      const b = this.lastPlotBox;
      if (px < b.padL || px > b.padL + b.plotW) return null;
      const frac = (px - b.padL) / Math.max(1, b.plotW);
      return b.xMin + frac * (b.xMax - b.xMin);
    };

    this.canvas.addEventListener('pointermove', (e) => {
      const p = getRel(e);
      if (!p) return;
      const b = this.lastPlotBox;
      if (p.x >= b.padL && p.x <= b.padL + b.plotW && p.y >= b.padT && p.y <= b.padT + b.plotH) {
        this.hoverNorm = { x: p.x, y: p.y };
      } else {
        this.hoverNorm = null;
      }
      if (this.lastPlot) this.render(this.lastPlot, this.lastRightInset, this.lastGhost);
    });

    this.canvas.addEventListener('pointerleave', () => {
      if (this.hoverNorm) {
        this.hoverNorm = null;
        if (this.lastPlot) this.render(this.lastPlot, this.lastRightInset, this.lastGhost);
      }
    });

    this.canvas.addEventListener('click', (e) => {
      if (!this.lastPlot || this.lastPlot.series.length === 0) return;
      const r = this.canvas.getBoundingClientRect();
      const px = e.clientX - r.left;
      const xData = pixelToDataX(px);
      if (xData === null) return;

      if (e.shiftKey && this.onSamplePoint) {
        const pt = this.samplePrimaryAt(this.lastPlot, xData);
        if (pt) this.onSamplePoint(pt.x, pt.y);
        return;
      }

      // Tektronix Dual-Cursor cycle: A -> B -> Clear
      if (this.cursorA === null) {
        this.cursorA = xData;
      } else if (this.cursorB === null) {
        this.cursorB = xData;
      } else {
        this.cursorA = null;
        this.cursorB = null;
      }
      this.render(this.lastPlot, this.lastRightInset, this.lastGhost);
    });

    this.canvas.addEventListener('dblclick', () => {
      this.resetView();
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.lastPlot || this.lastPlot.series.length === 0) return;
        const p = getRel(e);
        if (!p) return;
        const b = this.lastPlotBox;
        if (p.x < b.padL || p.x > b.padL + b.plotW) return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.25 : 0.8;
        const nextZoom = Math.max(1, Math.min(12, this.zoomFactor * factor));
        const frac = (p.x - b.padL) / Math.max(1, b.plotW);
        this.zoomCenterFrac = Math.max(0, Math.min(1, this.zoomCenterFrac + (frac - 0.5) * (1 / this.zoomFactor - 1 / nextZoom)));
        this.zoomFactor = nextZoom;
        if (this.zoomFactor <= 1.02) {
          this.zoomFactor = 1;
          this.zoomCenterFrac = 0.5;
        }
        this.render(this.lastPlot, this.lastRightInset, this.lastGhost);
      },
      { passive: false }
    );
  }

  private samplePrimaryAt(plot: Plot2DConfig, xVal: number): CursorSample | null {
    const primary = plot.series[0];
    if (!primary || primary.points.length === 0) return null;
    const pts = primary.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if ((a[0] <= xVal && b[0] >= xVal) || (a[0] >= xVal && b[0] <= xVal)) {
        const span = b[0] - a[0];
        const f = Math.abs(span) > 1e-12 ? (xVal - a[0]) / span : 0;
        return { x: xVal, y: a[1] + f * (b[1] - a[1]) };
      }
    }
    // Nearest point fallback
    let best = pts[0];
    let bestD = Infinity;
    for (const p of pts) {
      const d = Math.abs(p[0] - xVal);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return { x: best[0], y: best[1] };
  }

  public render(rawPlot: Plot2DConfig, rightTitleInset = 0, ghostSeries?: PlotSeries2D[]): void {
    this.lastPlot = rawPlot;
    this.lastRightInset = rightTitleInset;
    this.lastGhost = ghostSeries;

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

    // Effective zoomed X-window
    const rawSpanX = Math.max(1e-6, plot.xMax - plot.xMin);
    const visSpanX = rawSpanX / this.zoomFactor;
    const centerX = plot.xMin + this.zoomCenterFrac * rawSpanX;
    let xMinVis = centerX - visSpanX * 0.5;
    let xMaxVis = centerX + visSpanX * 0.5;
    if (xMinVis < plot.xMin) {
      xMinVis = plot.xMin;
      xMaxVis = Math.min(plot.xMax, xMinVis + visSpanX);
    }
    if (xMaxVis > plot.xMax) {
      xMaxVis = plot.xMax;
      xMinVis = Math.max(plot.xMin, xMaxVis - visSpanX);
    }
    this.lastPlotBox = {
      padL,
      padT,
      plotW,
      plotH,
      xMin: xMinVis,
      xMax: xMaxVis,
      yMin: plot.yMin,
      yMax: plot.yMax,
    };

    // Row 1: Graph title with proper mathematical subscripts (cleanly clipped to full canvas width)
    const titlePx = Math.round(11 * metrics.fontScale);
    const legPx = Math.round(9.5 * metrics.fontScale);
    const tickPx = Math.round(9.5 * metrics.fontScale);
    const titleFont = `600 ${titlePx}px "IBM Plex Sans", -apple-system, sans-serif`;
    ctx.fillStyle = t.textPrimary;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    const maxTitleW = Math.max(60, cssW - padL - padR - rightTitleInset);
    let titleText = this.zoomFactor > 1.05 ? `${plot.title} (${this.zoomFactor.toFixed(1).replace('.', ',')}×)` : plot.title;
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

    // Subtle millimeter sub-gridlines (20 subdivisions, skipping major 5er ticks)
    ctx.save();
    ctx.strokeStyle = t.borderHairline;
    ctx.globalAlpha = 0.26;
    ctx.lineWidth = 0.75;
    for (let i = 1; i < 20; i++) {
      if (i % 5 === 0) continue;
      const ySub = Math.round(padT + (i / 20) * plotH) + 0.5;
      ctx.beginPath();
      ctx.moveTo(padL, ySub);
      ctx.lineTo(padL + plotW, ySub);
      ctx.stroke();

      const xSub = Math.round(padL + (i / 20) * plotW) + 0.5;
      ctx.beginPath();
      ctx.moveTo(xSub, padT);
      ctx.lineTo(xSub, padT + plotH);
      ctx.stroke();
    }
    ctx.restore();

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

      const xVal = xMinVis + (i / 4) * (xMaxVis - xMinVis);
      ctx.fillStyle = t.textMuted;
      ctx.font = `400 ${tickPx}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(this.fmtAxis(xVal), x, padT + plotH + 4);
    }

    ctx.textAlign = 'left';

    const xSpan = Math.max(1e-6, xMaxVis - xMinVis);
    const ySpan = Math.max(1e-6, plot.yMax - plot.yMin);
    const mapX = (x: number) => padL + ((x - xMinVis) / xSpan) * plotW;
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

    // Optional vertical simulation cursor marker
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
    plot.series.forEach((s, seriesIdx) => {
      if (s.points.length < 2) return;
      const col = getAccentHex(s.accent, this.theme);
      const dash = getAccentDashPattern(s.accent, this.theme);

      if (seriesIdx === 0) {
        const baseY = Math.max(padT, Math.min(padT + plotH, mapY(0)));
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.07;
        ctx.beginPath();
        ctx.moveTo(mapX(s.points[0][0]), baseY);
        for (let i = 0; i < s.points.length; i++) {
          ctx.lineTo(mapX(s.points[i][0]), mapY(s.points[i][1]));
        }
        ctx.lineTo(mapX(s.points[s.points.length - 1][0]), baseY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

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
        ctx.save();
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.32;
        ctx.lineWidth = 0.9;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx, padT + plotH);
        ctx.moveTo(mx, my);
        ctx.lineTo(padL, my);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(mx, my, 3.2 * Math.min(1.35, metrics.lineWidthMul), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = t.bgSurface;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    });

    // Tektronix Dual-Cursor A & B markers
    const drawProbeCursor = (xVal: number, tag: string, col: string) => {
      const px = mapX(xVal);
      const pt = this.samplePrimaryAt(plot, xVal);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
      if (pt) {
        const py = mapY(pt.y);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(px, py, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = col;
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.textBaseline = 'top';
      ctx.textAlign = 'center';
      ctx.fillText(tag, px, padT + 2);
    };

    const sampleA = this.cursorA !== null ? this.samplePrimaryAt(plot, this.cursorA) : null;
    const sampleB = this.cursorB !== null ? this.samplePrimaryAt(plot, this.cursorB) : null;
    if (this.cursorA !== null) drawProbeCursor(this.cursorA, 'A', getAccentHex('electric', this.theme));
    if (this.cursorB !== null) drawProbeCursor(this.cursorB, 'B', getAccentHex('magnetic', this.theme));

    // Live hover crosshair + snapped point dot
    let hoverSample: CursorSample | null = null;
    if (this.hoverNorm && plot.series.length > 0) {
      const xHover = xMinVis + ((this.hoverNorm.x - padL) / Math.max(1, plotW)) * xSpan;
      hoverSample = this.samplePrimaryAt(plot, xHover);
      ctx.strokeStyle = t.textMuted;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(this.hoverNorm.x, padT);
      ctx.lineTo(this.hoverNorm.x, padT + plotH);
      if (hoverSample) {
        const hy = mapY(hoverSample.y);
        ctx.moveTo(padL, hy);
        ctx.lineTo(padL + plotW, hy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (hoverSample) {
        ctx.fillStyle = t.textPrimary;
        ctx.beginPath();
        ctx.arc(mapX(hoverSample.x), mapY(hoverSample.y), 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    // Instrument Measurement Overlay Strip (Dual-Cursor Δx/Δy/m OR Hover Readout)
    let readoutBadge = '';
    if (sampleA && sampleB) {
      const dx = sampleB.x - sampleA.x;
      const dy = sampleB.y - sampleA.y;
      const slope = Math.abs(dx) > 1e-9 ? dy / dx : 0;
      const isTimeSec = /\[s\]/i.test(plot.xLabel);
      const freqStr = isTimeSec && Math.abs(dx) > 1e-4 ? ` · f=${this.fmtAxis(1 / Math.abs(dx))}Hz` : '';
      readoutBadge = `Δx=${this.fmtAxis(dx)} · Δy=${this.fmtAxis(dy)} · m=${this.fmtAxis(slope)}${freqStr}`;
    } else if (hoverSample) {
      readoutBadge = `x=${this.fmtAxis(hoverSample.x)} · y=${this.fmtAxis(hoverSample.y)}`;
    }
    if (readoutBadge) {
      ctx.font = '500 9px "JetBrains Mono", monospace';
      const tw = ctx.measureText(readoutBadge).width;
      const bx = Math.max(padL + 2, padL + plotW - tw - 12);
      const by = padT + 3;
      ctx.fillStyle = t.bgElevated;
      ctx.fillRect(bx, by, tw + 10, 15);
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, tw + 9, 14);
      ctx.fillStyle = t.textPrimary;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(readoutBadge, bx + 5, by + 8);
    }

    // Axis labels (with real typographic subscripts — positioned cleanly above bottom edge)
    ctx.fillStyle = t.textMuted;
    const axisFont = '500 9.5px "IBM Plex Sans", sans-serif';
    ctx.textBaseline = 'bottom';
    drawMathText(ctx, plot.xLabel, padL + plotW * 0.5, cssH - 1, axisFont, 9.5, 'center');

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
    if (val === 0 || Math.abs(val) < 1e-15) return '0';
    const abs = Math.abs(val);
    if (abs >= 1e4 || abs < 1e-2) {
      const exp = Math.floor(Math.log10(abs));
      const mant = val / 10 ** exp;
      const supMap: Record<string, string> = {
        '-': '⁻',
        '0': '⁰',
        '1': '¹',
        '2': '²',
        '3': '³',
        '4': '⁴',
        '5': '⁵',
        '6': '⁶',
        '7': '⁷',
        '8': '⁸',
        '9': '⁹',
      };
      const expStr = String(exp)
        .split('')
        .map((c) => supMap[c] ?? c)
        .join('');
      return `${mant.toFixed(1).replace('.', ',')}·10${expStr}`;
    }
    if (abs >= 100) return val.toFixed(0);
    if (abs >= 10) return val.toFixed(1).replace('.', ',');
    if (abs >= 1) return val.toFixed(2).replace('.', ',');
    return val.toFixed(3).replace('.', ',');
  }
}
