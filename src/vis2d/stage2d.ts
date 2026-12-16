import { contours } from 'd3-contour';
import {
  ACCENTS,
  sampleColormapRgb,
  syncActiveAccentTheme,
  THEMES,
  wavelengthToHex,
  type ColormapId,
  type ThemeId,
} from '../design/tokens';
import type { ScaleBarSpec } from '../physics/siUnits';
import type { View2DSpec } from '../physics/simulations/types';
import { drawMathText } from './canvasMath';

type Science2DMod = typeof import('./science2dRenderer');
type Expansion2DMod = typeof import('./expansion2dRendererB');
type GpuWaveMod = typeof import('./gpuWave2d');

let scienceMod: Science2DMod | null = null;
let sciencePromise: Promise<Science2DMod> | null = null;
let expansionMod: Expansion2DMod | null = null;
let expansionPromise: Promise<Expansion2DMod> | null = null;
let gpuWaveMod: GpuWaveMod | null = null;
let gpuWavePromise: Promise<GpuWaveMod> | null = null;

function loadGpuWaveMod(onReady: () => void): GpuWaveMod | null {
  if (gpuWaveMod) return gpuWaveMod;
  if (!gpuWavePromise) {
    gpuWavePromise = import('./gpuWave2d').then((m) => {
      gpuWaveMod = m;
      return m;
    });
  }
  void gpuWavePromise.then(() => onReady());
  return null;
}

function loadScienceMod(onReady: () => void): Science2DMod | null {
  if (scienceMod) return scienceMod;
  if (!sciencePromise) {
    sciencePromise = import('./science2dRenderer').then((m) => {
      scienceMod = m;
      return m;
    });
  }
  void sciencePromise.then(() => onReady());
  return null;
}

function loadExpansionMod(onReady: () => void): Expansion2DMod | null {
  if (expansionMod) return expansionMod;
  if (!expansionPromise) {
    expansionPromise = import('./expansion2dRendererB').then((m) => {
      expansionMod = m;
      return m;
    });
  }
  void expansionPromise.then(() => onReady());
  return null;
}

/**
 * Native 2D Precision Stage Renderer.
 * Renders inherently 2D scientific representations (Chart of Nuclides, Hydrogen Term Scheme,
 * Top-Down Ripple Tank Heatmap, Electric Equipotential Cut, DIN Circuit Schematic,
 * Optical Diffraction / Debye-Scherrer Screen with mm micrometer scale) at full Retina crispness.
 */
export class Stage2D {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private theme: ThemeId;
  private colormap: ColormapId = 'rdbu';
  private scaleBar: ScaleBarSpec | null = null;
  private lastSpec: View2DSpec | null = null;
  private waveBufferCanvas: HTMLCanvasElement | null = null;
  private waveImageData: ImageData | null = null;

  constructor(canvas: HTMLCanvasElement, _initialTheme: ThemeId = 'obsidian') {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire Stage2D context');
    this.ctx = ctx;
    this.theme = 'obsidian';
    syncActiveAccentTheme('obsidian');
  }

  public setTheme(_theme: ThemeId): void {
    this.theme = 'obsidian';
    syncActiveAccentTheme('obsidian');
  }

  public setColormap(map: ColormapId): void {
    this.colormap = map;
  }

  public setScaleBar(spec: ScaleBarSpec | null): void {
    this.scaleBar = spec;
  }

  public render(spec: View2DSpec): void {
    this.lastSpec = spec;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width));
    const h = Math.max(180, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    const t = THEMES[this.theme];
    syncActiveAccentTheme(this.theme);
    this.renderDraftingBackdrop(ctx, w, h, spec, t);

    const rerenderLast = () => {
      if (this.lastSpec) this.render(this.lastSpec);
    };

    if (spec.kind === 'termScheme') this.renderTermScheme(ctx, w, h, spec, t);
    else if (spec.kind === 'nuclide') this.renderNuclideChart(ctx, w, h, spec, t);
    else if (spec.kind === 'waveTopDown') this.renderWaveTopDown(ctx, w, h, spec, t);
    else if (spec.kind === 'fieldCut') this.renderFieldCut(ctx, w, h, spec, t);
    else if (spec.kind === 'schematic') this.renderSchematic(ctx, w, h, spec, t);
    else if (spec.kind === 'screenPattern') this.renderScreenPattern(ctx, w, h, spec, t);
    else if (spec.kind === 'lightClock') this.renderLightClock(ctx, w, h, spec, t);
    else if (spec.kind === 'minkowski') this.renderMinkowski(ctx, w, h, spec, t);
    else if (spec.kind === 'vectorDiagram') this.renderVectorDiagram(ctx, w, h, spec, t);
    else if (spec.kind === 'rayOptics') this.renderRayOptics(ctx, w, h, spec, t);
    else if (spec.kind === 'phasorOsc') this.renderPhasorOsc(ctx, w, h, spec, t);
    else if (spec.kind === 'quantumWave') this.renderQuantumWave(ctx, w, h, spec, t);
    else if (spec.kind === 'beamCrossSection') this.renderBeamCrossSection(ctx, w, h, spec, t);
    else if (spec.kind === 'application2D') this.renderApplication2D(ctx, w, h, spec, t);
    else if (spec.kind === 'foundation2D') {
      const m = loadScienceMod(rerenderLast);
      if (m) m.renderFoundation2D(ctx, w, h, spec, t);
    } else if (spec.kind === 'science2D') {
      const m = loadScienceMod(rerenderLast);
      if (m) m.renderScience2D(ctx, w, h, spec, t);
    } else if (spec.kind === 'expansion2D') {
      const m = loadExpansionMod(rerenderLast);
      if (m) m.renderExpansion2D(ctx, w, h, spec, t);
    }

    if (this.scaleBar) {
      this.renderScaleBarOverlay(ctx, w, h, this.scaleBar, t);
    }

    ctx.restore();
  }

  private renderScaleBarOverlay(
    ctx: CanvasRenderingContext2D,
    _w: number,
    h: number,
    bar: ScaleBarSpec,
    t: (typeof THEMES)['obsidian']
  ): void {
    const x0 = 22;
    const y0 = h - 52;
    const bw = Math.max(40, Math.min(130, bar.barPx));
    ctx.save();
    ctx.fillStyle = t.bgSurface;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(x0 - 6, y0 - 18, Math.max(bw + 16, 148), 32);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 - 6 + 0.5, y0 - 18 + 0.5, Math.max(bw + 16, 148) - 1, 31);

    ctx.strokeStyle = t.textPrimary;
    ctx.lineWidth = this.theme === 'projector' ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 3);
    ctx.lineTo(x0, y0 + 2);
    ctx.lineTo(x0 + bw, y0 + 2);
    ctx.lineTo(x0 + bw, y0 - 3);
    ctx.stroke();

    ctx.fillStyle = t.textPrimary;
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(bar.label, x0, y0 - 4);
    ctx.fillStyle = t.textMuted;
    ctx.font = '400 8.5px "IBM Plex Sans", sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(bar.note, x0, y0 + 4);
    ctx.restore();
  }

  /**
   * Unified Swiss Technical Drafting Plate backdrop (Fibonacci 13px inset, corner ticks,
   * subtle architectural header band & framed bottom analytical bar).
   */
  private renderDraftingBackdrop(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: View2DSpec,
    t: (typeof THEMES)['obsidian']
  ): void {
    const m = 10;
    const pw = w - m * 2;
    const ph = h - m * 2;

    ctx.fillStyle = t.bgCanvas;
    ctx.fillRect(0, 0, w, h);

    // Subtle elevated technical sheet plate
    ctx.fillStyle = t.bgSurface;
    ctx.fillRect(m, m, pw, ph);

    // Clipped dual-scale drafting grid (55px Fibonacci major + subtle intersection dots)
    ctx.save();
    ctx.beginPath();
    ctx.rect(m, m + 34, pw, Math.max(40, ph - 66));
    ctx.clip();

    const step = 55;
    ctx.strokeStyle = t.gridMinor;
    ctx.lineWidth = 1;
    for (let x = m + step; x < w - m; x += step) {
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, m + 34);
      ctx.lineTo(Math.round(x) + 0.5, h - m - 32);
      ctx.stroke();
    }
    for (let y = m + 34 + step; y < h - m - 32; y += step) {
      ctx.beginPath();
      ctx.moveTo(m, Math.round(y) + 0.5);
      ctx.lineTo(w - m, Math.round(y) + 0.5);
      ctx.stroke();
    }
    // Fine registration crosshairs at grid intersections
    ctx.fillStyle = t.borderStrong;
    for (let x = m + step; x < w - m; x += step) {
      for (let y = m + 34 + step; y < h - m - 32; y += step) {
        ctx.fillRect(Math.round(x) - 0.5, Math.round(y) - 0.5, 2, 2);
      }
    }
    ctx.restore();

    // Top title-block band & bottom analytical footer band
    ctx.fillStyle = t.bgElevated;
    ctx.fillRect(m, m, pw, 34);
    ctx.fillRect(m, h - m - 30, pw, 30);

    ctx.strokeStyle = t.borderHairline;
    ctx.lineWidth = 1;
    ctx.strokeRect(m + 0.5, m + 0.5, pw - 1, ph - 1);
    ctx.beginPath();
    ctx.moveTo(m, m + 34.5);
    ctx.lineTo(w - m, m + 34.5);
    ctx.moveTo(m, h - m - 30.5);
    ctx.lineTo(w - m, h - m - 30.5);
    ctx.stroke();

    // Crisp left-aligned title & right-aligned plate descriptor inside header band
    const plateTitleFont = '600 12px "IBM Plex Sans", sans-serif';
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, spec.title, m + 13, m + 21, plateTitleFont, 12, 'left');

    const kindTag =
      spec.kind === 'application2D'
        ? '2D · ANWENDUNG'
        : spec.kind === 'foundation2D'
          ? '2D · GRUNDPRINZIP'
          : spec.kind === 'science2D'
            ? '2D · LABORSIMULATION'
            : spec.kind === 'schematic'
              ? '2D · DIN-SCHALTPLAN'
              : spec.kind === 'nuclide'
                ? '2D · NUKLIDKARTE'
                : spec.kind === 'minkowski'
                  ? '2D · RAUMZEIT'
                  : '2D · MESSANSICHT';
    ctx.fillStyle = t.textMuted;
    ctx.font = '500 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(kindTag, w - m - 13, m + 17);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Precision L-shaped architectural registration marks on all 4 corners
    const tick = 9;
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(m + 0.5, m + tick);
    ctx.lineTo(m + 0.5, m + 0.5);
    ctx.lineTo(m + tick, m + 0.5);
    // Top-right
    ctx.moveTo(w - m - tick, m + 0.5);
    ctx.lineTo(w - m - 0.5, m + 0.5);
    ctx.lineTo(w - m - 0.5, m + tick);
    // Bottom-left
    ctx.moveTo(m + 0.5, h - m - tick);
    ctx.lineTo(m + 0.5, h - m - 0.5);
    ctx.lineTo(m + tick, h - m - 0.5);
    // Bottom-right
    ctx.moveTo(w - m - tick, h - m - 0.5);
    ctx.lineTo(w - m - 0.5, h - m - 0.5);
    ctx.lineTo(w - m - 0.5, h - m - tick);
    ctx.stroke();
  }

  private drawPlateCard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    cw: number,
    ch: number,
    t: (typeof THEMES)['obsidian'],
    accentHex?: string
  ): void {
    ctx.fillStyle = t.bgElevated;
    ctx.fillRect(x, y, cw, ch);
    ctx.strokeStyle = t.borderHairline;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);
    if (accentHex) {
      ctx.fillStyle = accentHex;
      ctx.fillRect(x, y, cw, 2);
    }
  }

  private renderTermScheme(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'termScheme' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const top = 104;
    const bot = h - 54;
    const left = Math.max(76, w * 0.16);
    const right = Math.min(w - 48, w * 0.72);
    const mapY = (eEv: number) => top + ((0 - eEv) / 14.5) * (bot - top);

    // Ionization continuum shading above 0 eV
    ctx.fillStyle = 'rgba(76, 168, 224, 0.08)';
    ctx.fillRect(left, top - 22, right - left, 22);
    ctx.strokeStyle = t.borderStrong;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(right, top);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = t.textMuted;
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Ionisationsgrenze: 0,00 eV (n = ∞)', (left + right) * 0.5, top - 7);

    // Levels n = 1..6 with staggered label y-offsets for closely spaced upper levels (n = 4, 5, 6)!
    const levels = [1, 2, 3, 4, 5, 6];
    let lastRightLabelY = Infinity;
    let lastLeftLabelY = Infinity;
    for (const n of levels) {
      const e = -13.606 / (n * n);
      const y = mapY(e);
      const isHighlighted = n === spec.nUpper || n === spec.nLower;
      ctx.strokeStyle = isHighlighted ? t.textPrimary : t.borderStrong;
      ctx.lineWidth = isHighlighted ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();

      ctx.fillStyle = isHighlighted ? t.textPrimary : t.textSecondary;
      ctx.font = isHighlighted ? '600 10.5px "JetBrains Mono", monospace' : '500 10px "JetBrains Mono", monospace';
      // Keep minimum 13px vertical spacing between labels for n = 4, 5, 6
      const ly = Math.min(y + 4, lastLeftLabelY - 13);
      lastLeftLabelY = ly;
      ctx.textAlign = 'right';
      ctx.fillText(`${e.toFixed(2).replace('.', ',')} eV`, left - 10, ly);

      const ry = Math.min(y + 4, lastRightLabelY - 13);
      lastRightLabelY = ry;
      ctx.textAlign = 'left';
      ctx.fillText(`n = ${n}`, right + 10, ry);
    }

    // Active transition arrow (only when transition is physically valid, i.e., !spec.ionized & deltaEEv > 0)
    const yUp = mapY(-13.606 / (spec.nUpper * spec.nUpper));
    const yLo = mapY(-13.606 / (spec.nLower * spec.nLower));
    const xArrow = left + (right - left) * 0.45;
    if (!spec.ionized && spec.deltaEEv > 0.001) {
      const col = wavelengthToHex(spec.lambdaNm);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(xArrow, spec.mode === 'emission' ? yUp : yLo);
      ctx.lineTo(xArrow, spec.mode === 'emission' ? yLo : yUp);
      ctx.stroke();

      // Arrowhead
      const tipY = spec.mode === 'emission' ? yLo : yUp;
      const dir = spec.mode === 'emission' ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(xArrow, tipY);
      ctx.lineTo(xArrow - 6, tipY - dir * 10);
      ctx.lineTo(xArrow + 6, tipY - dir * 10);
      ctx.closePath();
      ctx.fill();

      ctx.font = '600 11.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        `${spec.mode === 'emission' ? 'Emission' : 'Absorption'} · ΔE = ${spec.deltaEEv.toFixed(2).replace('.', ',')} eV · λ = ${spec.lambdaNm.toFixed(1).replace('.', ',')} nm`,
        xArrow + 14,
        (yUp + yLo) / 2 + 4
      );
    } else {
      ctx.fillStyle = ACCENTS.lorentz.hex;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        'Kein gültiger Quantensprung (Emission erfordert m > n, Absorption erfordert m < n)',
        (left + right) * 0.5,
        (top + bot) * 0.5
      );
    }

    // Visible Balmer spectral bar at bottom (Emission lines on black OR Absorption dark Fraunhofer lines on continuous spectrum!)
    const barY = h - 30;
    const barH = 14;
    if (spec.mode === 'absorption') {
      const barW = right - left;
      for (let ix = 0; ix < barW; ix += 2) {
        const lam = 380 + (ix / Math.max(1, barW)) * 340;
        ctx.fillStyle = wavelengthToHex(lam);
        ctx.fillRect(left + ix, barY, 2.5, barH);
      }
      for (const m of [3, 4, 5, 6]) {
        const dE = 13.606 * (1 / 4 - 1 / (m * m));
        const nm = 1239.84 / dE;
        const sx = left + ((nm - 380) / 340) * barW;
        ctx.strokeStyle = '#07080a';
        ctx.lineWidth = !spec.ionized && m === spec.nUpper && spec.nLower === 2 ? 4.2 : 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, barY + 1);
        ctx.lineTo(sx, barY + barH - 1);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#07080a';
      ctx.fillRect(left, barY, right - left, barH);
      for (const m of [3, 4, 5, 6]) {
        const dE = 13.606 * (1 / 4 - 1 / (m * m));
        const nm = 1239.84 / dE;
        const frac = (nm - 380) / (720 - 380);
        const sx = left + frac * (right - left);
        ctx.strokeStyle = wavelengthToHex(nm);
        ctx.lineWidth = !spec.ionized && m === spec.nUpper && spec.nLower === 2 ? 3.5 : 1.8;
        ctx.beginPath();
        ctx.moveTo(sx, barY + 1);
        ctx.lineTo(sx, barY + barH - 1);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1;
    ctx.strokeRect(left, barY, right - left, barH);
  }

  private renderNuclideChart(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'nuclide' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const padL = 62;
    const padR = 46;
    const padT = 104;
    const padB = 46;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const maxN = 152;
    const maxZ = 98;
    const mapX = (N: number) => padL + (N / maxN) * pw;
    const mapY = (Z: number) => padT + (1 - Z / maxZ) * ph;

    // Axes
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + ph);
    ctx.lineTo(padL + pw, padT + ph);
    ctx.stroke();

    // N = Z reference line
    ctx.strokeStyle = t.borderHairline;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(mapX(0), mapY(0));
    ctx.lineTo(mapX(95), mapY(95));
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw valley of stability & decay bands (α, β⁻, β⁺, stable)
    const cellW = Math.max(3, pw / maxN + 0.6);
    const cellH = Math.max(3, ph / maxZ + 0.6);
    for (let Z = 1; Z <= 94; Z += 2) {
      // Empirical stable neutron line N_stab(Z)
      const nStab = Math.round(Z + 0.0068 * Z * Z);
      for (let dN = -10; dN <= 12; dN += 2) {
        const N = nStab + dN;
        if (N < 0 || N > maxN) continue;
        let fill = '#3b4250'; // stable black/slate
        if (Z >= 83) fill = ACCENTS.electric.hex; // alpha-rich heavy nuclei
        else if (dN > 2) fill = ACCENTS.electron.hex; // beta- (neutron-rich)
        else if (dN < -2) fill = ACCENTS.positive.hex; // beta+ / EC (proton-rich)

        ctx.globalAlpha = Math.abs(dN) <= 2 && Z < 83 ? 0.92 : 0.42;
        ctx.fillStyle = fill;
        ctx.fillRect(mapX(N) - cellW / 2, mapY(Z) - cellH / 2, cellW * 1.6, cellH * 1.6);
      }
    }
    ctx.globalAlpha = 1;

    // Key landmark nuclides with staggered label offsets so ²H and ⁴He never collide!
    const landmarks = [
      { Z: 1, N: 1, label: '²H', dx: 8, dy: 12 },
      { Z: 2, N: 2, label: '⁴He', dx: 10, dy: -4 },
      { Z: 6, N: 6, label: '¹²C', dx: 8, dy: -4 },
      { Z: 26, N: 30, label: '⁵⁶Fe', dx: 8, dy: 3 },
      { Z: 82, N: 126, label: '²⁰⁸Pb', dx: 8, dy: 3 },
      { Z: 92, N: 143, label: '²³⁵U', dx: -40, dy: -6 },
    ];
    ctx.font = '500 10px "JetBrains Mono", monospace';
    for (const lm of landmarks) {
      const lx = mapX(lm.N);
      const ly = mapY(lm.Z);
      ctx.fillStyle = t.textPrimary;
      ctx.beginPath();
      ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.textSecondary;
      ctx.fillText(lm.label, lx + lm.dx, ly + lm.dy);
    }

    // Selected nuclide crosshair + sample α/β⁻ decay vectors
    const sx = mapX(spec.selectedN);
    const sy = mapY(spec.selectedZ);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, Math.PI * 2);
    ctx.stroke();

    if (spec.selectedZ >= 82) {
      // Show α decay vector (ΔZ = -2, ΔN = -2)
      const ax = mapX(spec.selectedN - 2);
      const ay = mapY(spec.selectedZ - 2);
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ax, ay);
      ctx.stroke();
    }

    // Legend & axes labels
    ctx.fillStyle = t.textPrimary;
    const nuclFont = '600 11px "JetBrains Mono", monospace';
    drawMathText(
      ctx,
      `Auswahl: ${spec.nuclideLabel} (Z = ${spec.selectedZ}, N = ${spec.selectedN}) · E_B / A = ${spec.bindPerNucMeV.toFixed(2)} MeV · Δm = ${spec.massDefectU.toFixed(4)} u`,
      padL + 8,
      padT - 10,
      nuclFont,
      11,
      'left'
    );

    ctx.fillStyle = t.textMuted;
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillText('Neutronenzahl N →', padL + pw - 125, h - 14);
    ctx.save();
    ctx.translate(18, padT + ph / 2 + 40);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Protonenzahl Z →', 0, 0);
    ctx.restore();

    // Compact legend box top-left
    const legItems = [
      { col: '#64748b', lbl: 'Stabil' },
      { col: ACCENTS.electric.hex, lbl: 'α-Zerfall (ΔZ=−2, ΔN=−2)' },
      { col: ACCENTS.electron.hex, lbl: 'β⁻-Zerfall (ΔZ=+1, ΔN=−1)' },
      { col: ACCENTS.positive.hex, lbl: 'β⁺-Zerfall (ΔZ=−1, ΔN=+1)' },
    ];
    legItems.forEach((it, i) => {
      const ly = padT + 14 + i * 16;
      ctx.fillStyle = it.col;
      ctx.fillRect(padL + 12, ly - 7, 9, 9);
      ctx.fillStyle = t.textSecondary;
      ctx.fillText(it.lbl, padL + 27, ly + 1);
    });
  }

  private renderWaveTopDown(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'waveTopDown' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const padX = 48;
    const padY = 92;
    const sizeW = w - padX * 2;
    const sizeH = h - padY - 38;
    const gx = Math.max(2, spec.gridX);
    const gz = Math.max(2, spec.gridZ);

    // Primary path: Real-time WebGL2 GPU FDTD 2D Wave Equation (240×180 + optical caustics)
    const gwMod = loadGpuWaveMod(() => {
      if (this.lastSpec) this.render(this.lastSpec);
    });
    const gpuCanvas = gwMod
      ? gwMod.renderGpuWave2D({
          modeLabel: spec.modeLabel,
          wavelength: spec.wavelength,
          hasRefractionStep: Boolean(spec.hasRefractionStep),
          colormap: this.colormap,
          time: performance.now() * 0.001,
          phaseRad: spec.phaseRad,
          damping: spec.damping,
          modeOverride: spec.modeOverride,
          splash: spec.splash,
        })
      : null;

    if (gpuCanvas) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(gpuCanvas, padX, padY, sizeW, sizeH);
      ctx.restore();
    } else {
      // Automatic zero-GC ImageData software fallback while GPU chunk loads or if WebGL2 float FBOs are unsupported
      if (!this.waveBufferCanvas || this.waveBufferCanvas.width !== gx || this.waveBufferCanvas.height !== gz) {
        this.waveBufferCanvas = document.createElement('canvas');
        this.waveBufferCanvas.width = gx;
        this.waveBufferCanvas.height = gz;
        const bctx = this.waveBufferCanvas.getContext('2d');
        this.waveImageData = bctx ? bctx.createImageData(gx, gz) : null;
      }
      const bctx = this.waveBufferCanvas.getContext('2d');
      if (bctx && this.waveImageData) {
        const data = this.waveImageData.data;
        let p = 0;
        for (let iz = 0; iz < gz; iz++) {
          const rowOff = iz * gx;
          for (let ix = 0; ix < gx; ix++) {
            const val = spec.heights[rowOff + ix] ?? 0;
            const norm = Math.max(-1, Math.min(1, val / 0.34));
            const rgb = sampleColormapRgb(this.colormap, norm * 0.5 + 0.5);
            data[p++] = rgb.r;
            data[p++] = rgb.g;
            data[p++] = rgb.b;
            data[p++] = 255;
          }
        }
        bctx.putImageData(this.waveImageData, 0, 0);
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(this.waveBufferCanvas, padX, padY, sizeW, sizeH);
        ctx.restore();
      }
    }

    if (spec.hasRefractionStep) {
      const midX = padX + sizeW * 0.52;
      ctx.strokeStyle = '#ffffff';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(midX, padY);
      ctx.lineTo(midX, padY + sizeH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      ctx.font = '500 10.5px "JetBrains Mono", monospace';
      ctx.fillText('Tiefwasser (c₁)', padX + 10, padY + 18);
      ctx.fillText('Flachwasser (c₂ < c₁ → Brechung)', midX + 10, padY + 18);
    }

    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1;
    ctx.strokeRect(padX, padY, sizeW, sizeH);

    ctx.fillStyle = t.textSecondary;
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillText(`2D-Draufsicht · ${spec.modeLabel} · λ = ${spec.wavelength.toFixed(1)} cm · Colormap: ${this.colormap.toUpperCase()}`, padX, h - 14);
  }

  private renderFieldCut(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'fieldCut' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const cx = w / 2;
    const cy = h / 2 + 16;

    if (spec.variant === 'capacitor' && spec.capacitor) {
      const cap = spec.capacitor;
      const plateW = Math.min(w * 0.56, 360);
      const gapPx = Math.max(54, Math.min(180, cap.dMm * 7.5));
      const yTop = cy - gapPx / 2;
      const yBot = cy + gapPx / 2;

      // Dielectric block (parallel slide-in OR horizontal series layer!)
      if (cap.insertFrac > 0.02 && cap.epsR > 1.05) {
        ctx.fillStyle = 'rgba(76, 168, 224, 0.22)';
        ctx.strokeStyle = ACCENTS.magnetic.hex;
        ctx.lineWidth = 1.2;
        if (cap.seriesLayer) {
          const layerH = gapPx * cap.insertFrac * 0.85;
          ctx.fillRect(cx - plateW / 2, yBot - layerH, plateW, layerH);
          ctx.strokeRect(cx - plateW / 2, yBot - layerH, plateW, layerH);
        } else {
          const dw = plateW * cap.insertFrac;
          ctx.fillRect(cx - plateW / 2, yTop + 4, dw, gapPx - 8);
          ctx.strokeRect(cx - plateW / 2, yTop + 4, dw, gapPx - 8);
        }
      }

      // Equipotential dashed lines: exact piecewise linear potential U(y) for series dielectric (dense in air, ε_r× wider in dielectric)!
      ctx.strokeStyle = ACCENTS.forceEl.hex;
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.1;
      const hasSeries = cap.seriesLayer && cap.insertFrac > 0.02 && cap.epsR > 1.05;
      const dDielFrac = hasSeries ? cap.insertFrac * 0.85 : 0;
      const dAirFrac = 1 - dDielFrac;
      const totalEffD = dAirFrac + dDielFrac / Math.max(1, cap.epsR);
      for (let i = 1; i <= 5; i++) {
        const uFrac = i / 6; // voltage drop fraction from top plate (0) to bottom plate (1)
        let yFrac = uFrac;
        if (hasSeries) {
          const airDropFrac = dAirFrac / totalEffD;
          if (uFrac <= airDropFrac) {
            yFrac = (uFrac / Math.max(1e-4, airDropFrac)) * dAirFrac;
          } else {
            yFrac = dAirFrac + ((uFrac - airDropFrac) / Math.max(1e-4, 1 - airDropFrac)) * dDielFrac;
          }
        }
        const y = yTop + yFrac * gapPx;
        ctx.beginPath();
        ctx.moveTo(cx - plateW / 2 - 18, y);
        ctx.lineTo(cx + plateW / 2 + 18, y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Vertical E-field arrows
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 9; i++) {
        const x = cx - plateW * 0.44 + (i / 8) * plateW * 0.88;
        ctx.beginPath();
        ctx.moveTo(x, yTop + 10);
        ctx.lineTo(x, yBot - 10);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, yBot - 8);
        ctx.lineTo(x - 4, yBot - 16);
        ctx.lineTo(x + 4, yBot - 16);
        ctx.closePath();
        ctx.fill();
      }

      // Plates
      ctx.fillStyle = ACCENTS.positive.hex;
      ctx.fillRect(cx - plateW / 2, yTop - 8, plateW, 8);
      ctx.fillStyle = ACCENTS.electron.hex;
      ctx.fillRect(cx - plateW / 2, yBot, plateW, 8);

      ctx.fillStyle = t.textPrimary;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillText(`+ Pol (+U = ${cap.uV.toFixed(0)} V)`, cx - plateW / 2, yTop - 16);
      ctx.fillText(`− Pol (0 V) · E = ${(cap.eFieldVpm / 1000).toFixed(1)} kV/m · Gestrichelt: Äquipotentiallinien`, cx - plateW / 2, yBot + 24);
      return;
    }

    // Dipole / multi-charge 2D continuous equipotential contours (marching squares) + directional E-field arrows!
    const charges = spec.charges ?? [
      { x: -1.6, y: 0, q: 4 },
      { x: 1.6, y: 0, q: -4 },
    ];
    const scale = Math.min(w, h) * 0.14;
    const evalPhi = (wx: number, wy: number): number => {
      let phi = 0;
      for (const ch of charges) {
        const dx = wx - ch.x;
        const dy = wy - ch.y;
        phi += ch.q / Math.sqrt(dx * dx + dy * dy + 0.08);
      }
      return phi;
    };

    // 1) Smooth d3-contour Marching-Squares equipotential iso-contours + subtle potential shading
    const gCols = 64;
    const gRows = 42;
    const x0 = 36;
    const y0 = 58;
    const gw = w - 72;
    const gh = h - 94;
    const flatPhi = new Float64Array(gCols * gRows);
    for (let r = 0; r < gRows; r++) {
      const py = y0 + ((r + 0.5) / gRows) * gh;
      const wy = (py - cy) / scale;
      const rowOff = r * gCols;
      for (let c = 0; c < gCols; c++) {
        const px = x0 + ((c + 0.5) / gCols) * gw;
        const wx = (px - cx) / scale;
        flatPhi[rowOff + c] = evalPhi(wx, wy);
      }
    }

    const isoLevels = [-5.5, -3.5, -2.0, -1.0, -0.35, 0.35, 1.0, 2.0, 3.5, 5.5];
    const gen = contours().size([gCols, gRows]).smooth(true).thresholds(isoLevels);
    const sx = gw / gCols;
    const sy = gh / gRows;

    ctx.save();
    for (const mp of gen(Array.from(flatPhi))) {
      const isPos = mp.value > 0;
      ctx.beginPath();
      for (const poly of mp.coordinates) {
        for (const ring of poly) {
          for (let i = 0; i < ring.length; i++) {
            const px = x0 + ring[i][0] * sx;
            const py = y0 + ring[i][1] * sy;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        }
      }
      ctx.fillStyle = isPos ? ACCENTS.positive.hex : ACCENTS.electron.hex;
      ctx.globalAlpha = 0.045;
      ctx.fill();
      ctx.strokeStyle = ACCENTS.forceEl.hex;
      ctx.lineWidth = Math.abs(mp.value) < 0.5 ? 1.35 : 0.95;
      ctx.globalAlpha = 0.58;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // 1b) Continuous RK2 electric field streamlines radiating cleanly from each positive/negative pole
    ctx.save();
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = 0.42;
    for (const src of charges) {
      const dirSign = src.q >= 0 ? 1 : -1;
      const nRays = 10;
      for (let k = 0; k < nRays; k++) {
        const ang = (k / nRays) * Math.PI * 2 + 0.15;
        let wx = src.x + Math.cos(ang) * 0.28;
        let wy = src.y + Math.sin(ang) * 0.28;
        ctx.beginPath();
        ctx.moveTo(cx + wx * scale, cy + wy * scale);
        for (let step = 0; step < 56; step++) {
          let ex = 0;
          let ey = 0;
          let hitPole = false;
          for (const ch of charges) {
            const dx = wx - ch.x;
            const dy = wy - ch.y;
            const d2 = dx * dx + dy * dy + 0.04;
            if (step > 3 && d2 < 0.09) hitPole = true;
            const d3 = d2 * Math.sqrt(d2);
            ex += (ch.q * dx) / d3;
            ey += (ch.q * dy) / d3;
          }
          const mag = Math.hypot(ex, ey);
          if (hitPole || mag < 1e-4) break;
          wx += (dirSign * ex * 0.11) / mag;
          wy += (dirSign * ey * 0.11) / mag;
          const px = cx + wx * scale;
          const py = cy + wy * scale;
          if (px < x0 || px > x0 + gw || py < y0 || py > y0 + gh) break;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    ctx.restore();

    // 2) Crisp directional E-field vector arrows with arrowheads!
    const cols = 18;
    const rows = 12;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = 44 + ((c + 0.5) / cols) * (w - 88);
        const py = 64 + ((r + 0.5) / rows) * (h - 100);
        const wx = (px - cx) / scale;
        const wy = (py - cy) / scale;
        let ex = 0;
        let ey = 0;
        let nearCharge = false;
        for (const ch of charges) {
          const dx = wx - ch.x;
          const dy = wy - ch.y;
          const r2 = dx * dx + dy * dy + 0.12;
          if (dx * dx + dy * dy < 0.24) nearCharge = true;
          const dist = Math.sqrt(r2);
          ex += (ch.q * dx) / (r2 * dist);
          ey += (ch.q * dy) / (r2 * dist);
        }
        if (nearCharge) continue;
        const mag = Math.hypot(ex, ey);
        if (mag > 0.05) {
          const len = Math.min(20, 8 + Math.log1p(mag) * 4.2);
          const ux = (ex / mag) * len;
          const uy = (ey / mag) * len;
          ctx.globalAlpha = Math.min(0.88, 0.32 + Math.log1p(mag) * 0.24);
          this.drawArrow2D(ctx, px - ux * 0.5, py - uy * 0.5, px + ux * 0.5, py + uy * 0.5, ACCENTS.electric.hex, 1.3);
        }
      }
    }
    ctx.globalAlpha = 1;

    for (const ch of charges) {
      const qx = cx + ch.x * scale;
      const qy = cy + ch.y * scale;
      ctx.fillStyle = ch.q >= 0 ? ACCENTS.positive.hex : ACCENTS.electron.hex;
      ctx.beginPath();
      ctx.arc(qx, qy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b0c0e';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(ch.q >= 0 ? '+' : '−', qx, qy + 5);
    }
    ctx.textAlign = 'left';
  }

  private renderSchematic(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'schematic' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const xL = Math.max(82, w * 0.16);
    const xR = Math.min(w - 92, w * 0.82);
    const yT = Math.max(96, h * 0.28);
    const yB = Math.min(h - 74, h * 0.74);
    const midX = (xL + xR) / 2;
    const midY = (yT + yB) / 2;
    const schFont = '500 11px "JetBrains Mono", monospace';
    const topo = spec.topology ?? 'rlc';

    const drawMeter = (mx: number, my: number, letter: 'A' | 'V', color: string) => {
      ctx.fillStyle = t.bgCanvas;
      ctx.beginPath();
      ctx.arc(mx, my, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(letter, mx, my + 0.5);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    };

    // Main outer loop wires
    ctx.strokeStyle = spec.switchClosed ? ACCENTS.motion.hex : t.textSecondary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xL, midY - 22);
    ctx.lineTo(xL, yT);
    const sw1 = xL + (xR - xL) * 0.24;
    const sw2 = sw1 + 44;
    ctx.lineTo(sw1, yT);
    ctx.stroke();

    // Series Ammeter A right on top-left main wire (always in series!)
    const ampX = xL + (sw1 - xL) * 0.5;
    drawMeter(ampX, yT, 'A', ACCENTS.motion.hex);

    // Switch S
    ctx.strokeStyle = spec.switchClosed ? ACCENTS.motion.hex : t.textSecondary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sw1, yT);
    ctx.lineTo(sw2, spec.switchClosed ? yT : yT - 20);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(sw2, yT);
    ctx.lineTo(xR, yT);
    ctx.lineTo(xR, yB);
    ctx.lineTo(xL, yB);
    ctx.lineTo(xL, midY + 22);
    ctx.stroke();

    // DC Voltage Source U_0 on left branch (+ longer thin bar, - shorter thick bar)
    ctx.fillStyle = t.bgCanvas;
    ctx.fillRect(xL - 18, midY - 20, 36, 40);
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(xL - 17, midY - 7);
    ctx.lineTo(xL + 17, midY - 7);
    ctx.stroke();
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(xL - 9, midY + 7);
    ctx.lineTo(xL + 9, midY + 7);
    ctx.stroke();
    ctx.lineWidth = 2;

    // Resistor R1 (IEC rectangle) on top wire
    const r1X = midX + 18;
    ctx.fillStyle = t.bgSurface;
    ctx.fillRect(r1X - 28, yT - 11, 56, 22);
    ctx.strokeStyle = t.textPrimary;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(r1X - 28, yT - 11, 56, 22);

    if (topo === 'custom' && spec.customSlots && spec.customSlots.length === 3) {
      // Clear default top R1 box so Slot A renders cleanly with its actual component symbol
      ctx.fillStyle = t.bgCanvas;
      ctx.fillRect(r1X - 32, yT - 14, 64, 28);
      ctx.strokeStyle = spec.switchClosed ? ACCENTS.motion.hex : t.textSecondary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r1X - 34, yT);
      ctx.lineTo(r1X + 34, yT);
      ctx.stroke();

      const drawIecPart = (cx: number, cy: number, kind: string, horiz: boolean) => {
        ctx.fillStyle = t.bgCanvas;
        if (horiz) ctx.fillRect(cx - 28, cy - 16, 56, 32);
        else ctx.fillRect(cx - 16, cy - 28, 32, 56);

        if (kind === 'wire') {
          ctx.strokeStyle = spec.switchClosed ? ACCENTS.motion.hex : t.textSecondary;
          ctx.lineWidth = 2;
          ctx.beginPath();
          if (horiz) {
            ctx.moveTo(cx - 30, cy);
            ctx.lineTo(cx + 30, cy);
          } else {
            ctx.moveTo(cx, cy - 30);
            ctx.lineTo(cx, cy + 30);
          }
          ctx.stroke();
        } else if (kind === 'open') {
          ctx.fillStyle = t.textPrimary;
          for (const sgn of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(horiz ? cx + sgn * 16 : cx, horiz ? cy : cy + sgn * 16, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (kind === 'resistor') {
          ctx.fillStyle = t.bgSurface;
          ctx.strokeStyle = t.textPrimary;
          ctx.lineWidth = 1.8;
          if (horiz) {
            ctx.fillRect(cx - 24, cy - 10, 48, 20);
            ctx.strokeRect(cx - 24, cy - 10, 48, 20);
          } else {
            ctx.fillRect(cx - 10, cy - 24, 20, 48);
            ctx.strokeRect(cx - 10, cy - 24, 20, 48);
          }
        } else if (kind === 'lamp') {
          ctx.fillStyle = t.bgSurface;
          ctx.strokeStyle = ACCENTS.electric.hex;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(cx, cy, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx - 10, cy - 10);
          ctx.lineTo(cx + 10, cy + 10);
          ctx.moveTo(cx + 10, cy - 10);
          ctx.lineTo(cx - 10, cy + 10);
          ctx.stroke();
        } else if (kind === 'capacitor') {
          ctx.strokeStyle = ACCENTS.electric.hex;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          if (horiz) {
            ctx.moveTo(cx - 8, cy - 16);
            ctx.lineTo(cx - 8, cy + 16);
            ctx.moveTo(cx + 8, cy - 16);
            ctx.lineTo(cx + 8, cy + 16);
          } else {
            ctx.moveTo(cx - 16, cy - 8);
            ctx.lineTo(cx + 16, cy - 8);
            ctx.moveTo(cx - 16, cy + 8);
            ctx.lineTo(cx + 16, cy + 8);
          }
          ctx.stroke();
        } else if (kind === 'inductor') {
          ctx.strokeStyle = ACCENTS.magnetic.hex;
          ctx.lineWidth = 2.2;
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            if (horiz) ctx.arc(cx - 21 + k * 14, cy, 7, Math.PI, 0);
            else ctx.arc(cx, cy - 21 + k * 14, 7, -Math.PI / 2, Math.PI / 2);
            ctx.stroke();
          }
        } else if (kind === 'diode' || kind === 'led') {
          const col = kind === 'led' ? ACCENTS.forceEl.hex : t.textPrimary;
          ctx.strokeStyle = col;
          ctx.fillStyle = kind === 'led' ? col : t.bgSurface;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          if (horiz) {
            ctx.moveTo(cx - 12, cy - 11);
            ctx.lineTo(cx - 12, cy + 11);
            ctx.lineTo(cx + 10, cy);
            ctx.closePath();
          } else {
            ctx.moveTo(cx - 11, cy - 12);
            ctx.lineTo(cx + 11, cy - 12);
            ctx.lineTo(cx, cy + 10);
            ctx.closePath();
          }
          ctx.fill();
          ctx.stroke();
          // Cathode bar
          ctx.beginPath();
          if (horiz) {
            ctx.moveTo(cx + 11, cy - 11);
            ctx.lineTo(cx + 11, cy + 11);
          } else {
            ctx.moveTo(cx - 11, cy + 11);
            ctx.lineTo(cx + 11, cy + 11);
          }
          ctx.stroke();
          if (kind === 'led') {
            // Optical emission arrows
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(cx + 2, cy - 13);
            ctx.lineTo(cx + 10, cy - 22);
            ctx.moveTo(cx + 9, cy - 11);
            ctx.lineTo(cx + 17, cy - 20);
            ctx.stroke();
          }
        }
      };

      const [slotA, slotB, slotC] = spec.customSlots;
      drawIecPart(r1X, yT, slotA.kind, true);
      drawIecPart(xR, midY, slotB.kind, false);
      drawIecPart(midX, yB, slotC.kind, true);

      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `A: ${slotA.valueText} (${slotA.uDropV.toFixed(1)} V)`, r1X, yT - 20, schFont, 10.5, 'center');
      drawMathText(ctx, `B: ${slotB.valueText} (${slotB.uDropV.toFixed(1)} V)`, xR + 18, midY, schFont, 10.5, 'left');
      drawMathText(ctx, `C: ${slotC.valueText} (${slotC.uDropV.toFixed(1)} V)`, midX, yB + 26, schFont, 10.5, 'center');

      if (spec.parallelSlot && spec.parallelSlot.kind !== 'open') {
        const py = yB - 58;
        ctx.strokeStyle = spec.switchClosed ? ACCENTS.electric.hex : t.textSecondary;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(xL + 60, yB);
        ctx.lineTo(xL + 60, py);
        ctx.lineTo(xR - 46, py);
        ctx.lineTo(xR - 46, yB);
        ctx.stroke();
        drawIecPart(midX, py, spec.parallelSlot.kind, true);
        ctx.fillStyle = t.textSecondary;
        drawMathText(
          ctx,
          `D ∥ C: ${spec.parallelSlot.valueText} (${spec.parallelSlot.currentMa.toFixed(1)} mA)`,
          midX,
          py - 20,
          schFont,
          10.5,
          'center'
        );
      }
    } else if (topo === 'seriesR') {
      // Second Resistor R2 in series on bottom wire + Parallel Voltmeter V across R2!
      const r2X = midX + 18;
      ctx.fillStyle = t.bgSurface;
      ctx.fillRect(r2X - 28, yB - 11, 56, 22);
      ctx.strokeStyle = t.textPrimary;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(r2X - 28, yB - 11, 56, 22);

      // Parallel Voltmeter across R2 (dashed leads)
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(r2X - 44, yB);
      ctx.lineTo(r2X - 44, yB + 40);
      ctx.lineTo(r2X + 44, yB + 40);
      ctx.lineTo(r2X + 44, yB);
      ctx.stroke();
      ctx.setLineDash([]);
      drawMeter(r2X, yB + 40, 'V', ACCENTS.electric.hex);

      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `R_1 = ${spec.resistanceOhm} Ω  (U_1 = ${(spec.uR1 ?? 0).toFixed(2)} V)`, r1X - 58, yT - 18, schFont, 11, 'left');
      drawMathText(ctx, `R_2 = ${spec.resistance2Ohm ?? 68} Ω  (U_2 = ${(spec.uR2 ?? 0).toFixed(2)} V)`, r2X - 58, yB - 18, schFont, 11, 'left');
    } else if (topo === 'parallelR') {
      // Parallel branch with R1 on inner vertical branch & R2 on outer vertical branch!
      const b1X = midX + 10;
      ctx.strokeStyle = spec.switchClosed ? ACCENTS.motion.hex : t.textSecondary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b1X, yT);
      ctx.lineTo(b1X, yB);
      ctx.stroke();

      // Clear top R1 box & draw vertical R1 on b1X and vertical R2 on xR
      ctx.fillStyle = t.bgCanvas;
      ctx.fillRect(r1X - 30, yT - 13, 60, 26);
      ctx.beginPath();
      ctx.moveTo(r1X - 32, yT);
      ctx.lineTo(r1X + 32, yT);
      ctx.stroke();

      ctx.fillStyle = t.bgSurface;
      ctx.strokeStyle = t.textPrimary;
      ctx.lineWidth = 1.8;
      ctx.fillRect(b1X - 11, midY - 28, 22, 56);
      ctx.strokeRect(b1X - 11, midY - 28, 22, 56);
      ctx.fillRect(xR - 11, midY - 28, 22, 56);
      ctx.strokeRect(xR - 11, midY - 28, 22, 56);

      // Node junction dots
      ctx.fillStyle = t.textPrimary;
      for (const ny of [yT, yB]) {
        ctx.beginPath();
        ctx.arc(b1X, ny, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Parallel Voltmeter outside right branch
      const vx = xR + 46;
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(xR, yT);
      ctx.lineTo(vx, yT);
      ctx.lineTo(vx, yB);
      ctx.lineTo(xR, yB);
      ctx.stroke();
      ctx.setLineDash([]);
      drawMeter(vx, midY, 'V', ACCENTS.electric.hex);

      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `R_1 = ${spec.resistanceOhm} Ω`, b1X - 90, midY - 4, schFont, 11, 'left');
      drawMathText(ctx, `I_1 = ${((spec.iBranch1 ?? 0) * 1000).toFixed(1)} mA`, b1X - 90, midY + 14, schFont, 10.5, 'left');
      drawMathText(ctx, `R_2 = ${spec.resistance2Ohm ?? 120} Ω`, xR - 98, midY - 4, schFont, 11, 'left');
      drawMathText(ctx, `I_2 = ${((spec.iBranch2 ?? 0) * 1000).toFixed(1)} mA`, xR - 98, midY + 14, schFont, 10.5, 'left');
    } else {
      // RLC / RC / RL dynamic circuit with Inductor L, Capacitor C + Millikan + Hall + Parallel Voltmeter
      if (spec.hasL) {
        ctx.fillStyle = t.bgCanvas;
        ctx.fillRect(xR - 14, midY - 38, 28, 76);
        ctx.strokeStyle = ACCENTS.magnetic.hex;
        ctx.lineWidth = 2.2;
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.arc(xR, midY - 27 + k * 18, 9, -Math.PI / 2, Math.PI / 2);
          ctx.stroke();
        }
        if (spec.hasHall) {
          ctx.fillStyle = ACCENTS.forceEl.hex;
          ctx.fillRect(xR + 18, midY - 10, 24, 20);
          ctx.fillStyle = '#090a0c';
          ctx.font = '700 9.5px "JetBrains Mono", monospace';
          ctx.fillText('H', xR + 27, midY + 3);
        }
      }

      if (spec.hasC) {
        ctx.fillStyle = t.bgCanvas;
        ctx.fillRect(midX - 18, yB - 22, 36, 44);
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(midX - 10, yB - 20);
        ctx.lineTo(midX - 10, yB + 20);
        ctx.moveTo(midX + 10, yB - 20);
        ctx.lineTo(midX + 10, yB + 20);
        ctx.stroke();
        if (spec.hasMillikan) {
          ctx.fillStyle = ACCENTS.forceEl.hex;
          ctx.beginPath();
          ctx.arc(midX, yB, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        // Parallel Voltmeter across Capacitor C
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(midX - 38, yB);
        ctx.lineTo(midX - 38, yB + 40);
        ctx.lineTo(midX + 38, yB + 40);
        ctx.lineTo(midX + 38, yB);
        ctx.stroke();
        ctx.setLineDash([]);
        drawMeter(midX, yB + 40, 'V', ACCENTS.electric.hex);
      }

      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `R = ${spec.resistanceOhm} Ω`, r1X - 24, yT - 18, schFont, 11, 'left');
      if (spec.hasL) drawMathText(ctx, `L = ${spec.inductanceH.toFixed(1)} H`, xR - 86, midY + 4, schFont, 11, 'left');
      if (spec.hasC) drawMathText(ctx, `C = ${spec.capacitanceMf} mF  (U_C = ${spec.uCap.toFixed(2)} V)`, midX - 96, yB - 28, schFont, 11, 'left');
    }

    // Common Source, Switch & Ammeter readouts (cleanly separated above switch / below ammeter)
    ctx.fillStyle = t.textPrimary;
    drawMathText(ctx, `U_0 = ${spec.voltageV} V`, xL + 22, midY + 4, schFont, 11, 'left');
    drawMathText(ctx, `S: ${spec.switchClosed ? 'ZU' : 'AUF'}`, (sw1 + sw2) / 2, yT - 24, schFont, 11, 'center');
    ctx.fillStyle = ACCENTS.motion.hex;
    drawMathText(ctx, `I = ${(spec.iLoop * 1000).toFixed(1)} mA`, ampX, yT + 30, schFont, 11, 'center');
  }

  private renderScreenPattern(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'screenPattern' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const padX = 46;
    const padY = 96;
    const sw = w - padX * 2;
    const sh = h - padY - 58;

    // Dark optical projection screen
    ctx.fillStyle = '#060709';
    ctx.fillRect(padX, padY, sw, sh);
    ctx.strokeStyle = t.borderStrong;
    ctx.strokeRect(padX, padY, sw, sh);

    if (spec.ringsCm) {
      // Debye-Scherrer concentric fluorescent rings + millimeter crosshairs
      const cx = padX + sw / 2;
      const cy = padY + sh / 2;
      const maxR = Math.min(sw, sh) * 0.44;
      const pxPerCm = maxR / 4.2;

      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.moveTo(padX, cy);
      ctx.lineTo(padX + sw, cy);
      ctx.moveTo(cx, padY);
      ctx.lineTo(cx, padY + sh);
      ctx.stroke();

      // Center spot
      ctx.fillStyle = ACCENTS.motion.hex;
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();

      // Inner and outer rings
      [spec.ringsCm[0], spec.ringsCm[1]].forEach((rCm, idx) => {
        ctx.strokeStyle = idx === 0 ? ACCENTS.motion.hex : ACCENTS.forceEl.hex;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(maxR, rCm * pxPerCm), 0, Math.PI * 2);
        ctx.stroke();
      });

      ctx.fillStyle = t.textPrimary;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillText(`2D-Fluoreszenzschirm · r₁ = ${spec.ringsCm[0].toFixed(2)} cm · r₂ = ${spec.ringsCm[1].toFixed(2)} cm`, padX, h - 22);
      return;
    }

    // 1D diffraction intensity band (true spectral color OR full white-light spectrum!)
    const N = spec.intensities.length;
    const bandTop = padY + sh * 0.24;
    const bandH = sh * 0.52;

    if (spec.whiteLight) {
      // Polychromatic white-light grating rainbow dispersion (orders 0, ±1, ±2)
      for (let i = 0; i < sw; i++) {
        const u = (i / sw) * 2 - 1; // -1..+1
        const absU = Math.abs(u);
        if (absU < 0.025) {
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.fillRect(padX + i, bandTop, 1.5, bandH);
        } else {
          // Order 1 (0.18..0.44) and overlapping Order 2 (0.36..0.88)
          let r = 0;
          let g = 0;
          let b = 0;
          for (const k of [1, 2]) {
            const nm = (absU / (0.00062 * k));
            if (nm >= 380 && nm <= 740) {
              const hex = wavelengthToHex(nm);
              const wgt = k === 1 ? 0.95 : 0.65;
              r += parseInt(hex.slice(1, 3), 16) * wgt;
              g += parseInt(hex.slice(3, 5), 16) * wgt;
              b += parseInt(hex.slice(5, 7), 16) * wgt;
            }
          }
          if (r + g + b > 5) {
            ctx.fillStyle = `rgb(${Math.min(255, Math.round(r))},${Math.min(255, Math.round(g))},${Math.min(255, Math.round(b))})`;
            ctx.fillRect(padX + i, bandTop, 1.5, bandH);
          }
        }
      }
    } else {
      const hex = wavelengthToHex(spec.lambdaNm);
      for (let i = 0; i < N; i++) {
        const inten = Math.max(0, Math.min(1, spec.intensities[i]));
        if (inten < 0.01) continue;
        const x = padX + (i / N) * sw;
        ctx.fillStyle = hex;
        ctx.globalAlpha = Math.pow(inten, 0.65);
        ctx.fillRect(x, bandTop, sw / N + 1, bandH);
      }
      ctx.globalAlpha = 1;
    }

    // Millimeter ruler ticks at bottom of screen
    const tickY = padY + sh + 4;
    ctx.strokeStyle = t.textMuted;
    ctx.fillStyle = t.textMuted;
    ctx.font = '400 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (let k = -4; k <= 4; k++) {
      const tx = padX + ((k + 4) / 8) * sw;
      ctx.beginPath();
      ctx.moveTo(tx, tickY);
      ctx.lineTo(tx, tickY + 7);
      ctx.stroke();
      const mmVal = (k / 4) * spec.xRangeMm;
      ctx.fillText(`${mmVal.toFixed(0)} mm`, tx, tickY + 19);
    }
    ctx.textAlign = 'left';
    if (spec.subtitle) {
      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, spec.subtitle, padX, padY - 10, '400 10px "JetBrains Mono", monospace', 10, 'left');
    }
  }

  private renderLightClock(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'lightClock' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const padL = Math.max(44, w * 0.07);
    const padR = Math.max(36, w * 0.05);
    const mono = '500 11px "JetBrains Mono", monospace';
    const monoBold = '600 11.5px "JetBrains Mono", monospace';

    // Left panel: Resting light clock (Eigenzeit Δt₀)
    const restCx = padL + Math.min(72, w * 0.11);
    const restMirrorW = Math.min(76, w * 0.12);
    const divX = restCx + restMirrorW / 2 + 28;
    const movLeft = divX + 36;
    const movRight = w - padR;
    const movSpan = Math.max(140, movRight - movLeft);

    // Match 1:1 isotropic Euclidean scale (pxPerL === mirrorH) so 3-4-5 & 45° light rays have exact geometric angles!
    const availH = Math.max(96, h - 168);
    const pxPerL = movSpan / 2.5;
    const mirrorH = Math.max(96, Math.min(availH, pxPerL));
    const yCenter = Math.max(100 + mirrorH / 2, h * 0.5);
    const yTop = yCenter - mirrorH / 2;
    const yBot = yCenter + mirrorH / 2;

    ctx.strokeStyle = t.borderHairline;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(restCx, yTop);
    ctx.lineTo(restCx, yBot);
    ctx.stroke();
    ctx.setLineDash([]);

    // Resting mirrors
    ctx.fillStyle = t.borderStrong;
    ctx.fillRect(restCx - restMirrorW / 2, yTop - 7, restMirrorW, 7);
    ctx.fillRect(restCx - restMirrorW / 2, yBot, restMirrorW, 7);

    // Resting photon
    const yRestPx = yBot - spec.yRestNorm * mirrorH;
    ctx.fillStyle = ACCENTS.electric.hex;
    ctx.beginPath();
    ctx.arc(restCx, yRestPx, 6, 0, Math.PI * 2);
    ctx.fill();

    // Vertical distance callout L = c·Δt₀/2
    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(restCx - restMirrorW / 2 - 12, yTop);
    ctx.lineTo(restCx - restMirrorW / 2 - 12, yBot);
    ctx.stroke();

    ctx.fillStyle = t.textPrimary;
    drawMathText(
      ctx,
      spec.frame === 'lab' ? 'Ruhende Uhr (Labor)' : 'Ruhende Uhr (Schiff)',
      restCx,
      yTop - 22,
      monoBold,
      11.5,
      'center'
    );
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(
      ctx,
      `T_0 = ${(spec.halfTripsRest * 0.5).toFixed(2).replace('.', ',')} Ticks`,
      restCx,
      yBot + 26,
      mono,
      11,
      'center'
    );

    // Divider line
    ctx.strokeStyle = t.borderHairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(divX, yTop - 24);
    ctx.lineTo(divX, yBot + 36);
    ctx.stroke();

    // Right panel: Moving clock + EXACT Pythagoras right triangle
    const dirSign = spec.frame === 'lab' ? 1 : -1;
    const xOrigin = dirSign > 0 ? movLeft : movRight;
    const xCurrent = xOrigin + dirSign * spec.sweepFrac * movSpan;

    // Exact horizontal distance for one half-trip: dx_half / L = beta * gamma (1:1 isotropic with mirrorH when mirrorH === pxPerL)
    const ratio = spec.beta * spec.gamma;
    const halfDxPx = ratio * pxPerL;

    // Draw full faint preview zigzag along exact physical slope
    ctx.strokeStyle = 'rgba(76, 168, 224, 0.25)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    if (spec.beta >= 0.02 && halfDxPx > 2) {
      ctx.beginPath();
      ctx.moveTo(xOrigin, yBot);
      const maxSteps = Math.ceil(movSpan / halfDxPx) + 1;
      for (let k = 1; k <= maxSteps; k++) {
        const dist = k * halfDxPx;
        if (dist >= movSpan) {
          const prevDist = (k - 1) * halfDxPx;
          const frac = (movSpan - prevDist) / halfDxPx;
          const prevUp = (k - 1) % 2 === 0;
          const endY = prevUp ? yBot - frac * mirrorH : yTop + frac * mirrorH;
          ctx.lineTo(xOrigin + dirSign * movSpan, endY);
          break;
        }
        const yk = k % 2 === 1 ? yTop : yBot;
        ctx.lineTo(xOrigin + dirSign * dist, yk);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Highlight exact Pythagoras right triangle on first half-leg!
    const triDx = Math.min(movSpan * 0.92, Math.max(0, halfDxPx));
    const triScale = halfDxPx > 0.001 ? triDx / halfDxPx : 0;
    const triTopY = yBot - triScale * mirrorH;
    const triEndX = xOrigin + dirSign * triDx;

    if (spec.beta >= 0.05 && triDx > 16) {
      // Shaded right triangle interior
      ctx.fillStyle = 'rgba(76, 168, 224, 0.07)';
      ctx.beginPath();
      ctx.moveTo(xOrigin, yBot);
      ctx.lineTo(triEndX, yBot);
      ctx.lineTo(triEndX, triTopY);
      ctx.closePath();
      ctx.fill();

      // Right angle symbol at (triEndX, yBot)
      const sq = 11;
      ctx.strokeStyle = t.textMuted;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(dirSign > 0 ? triEndX - sq : triEndX, yBot - sq, sq, sq);

      // Vertical leg: L = c · Δt₀ / 2
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(triEndX, yBot);
      ctx.lineTo(triEndX, triTopY);
      ctx.stroke();

      // Horizontal leg: v · Δt / 2
      ctx.strokeStyle = ACCENTS.motion.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(xOrigin, yBot);
      ctx.lineTo(triEndX, yBot);
      ctx.stroke();

      // Hypotenuse: c · Δt / 2
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(xOrigin, yBot);
      ctx.lineTo(triEndX, triTopY);
      ctx.stroke();

      // Clean geometric labels
      ctx.fillStyle = ACCENTS.motion.hex;
      drawMathText(
        ctx,
        '½ · v · Δt',
        (xOrigin + triEndX) / 2,
        yBot + 20,
        mono,
        11,
        'center'
      );
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(
        ctx,
        'L = ½·c·Δt₀',
        triEndX + (dirSign > 0 ? 10 : -10),
        (yBot + triTopY) / 2 + 4,
        mono,
        10.5,
        dirSign > 0 ? 'left' : 'right'
      );
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(
        ctx,
        '½ · c · Δt',
        (xOrigin + triEndX) / 2 - dirSign * 14,
        (yBot + triTopY) / 2 - 12,
        monoBold,
        11,
        'center'
      );
    }

    // Active traced zigzag path up to current photon position
    const yMovPx = yBot - spec.yMovNorm * mirrorH;
    ctx.strokeStyle = ACCENTS.magnetic.hex;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(xOrigin, yBot);
    if (spec.beta >= 0.02 && halfDxPx > 2) {
      const completedSegs = Math.floor(spec.halfTripsMov);
      for (let k = 1; k <= completedSegs; k++) {
        const xk = xOrigin + dirSign * k * halfDxPx;
        const yk = k % 2 === 1 ? yTop : yBot;
        ctx.lineTo(xk, yk);
      }
      ctx.lineTo(xCurrent, yMovPx);
    } else {
      ctx.moveTo(xOrigin + dirSign * movSpan * 0.5, yBot);
      ctx.lineTo(xOrigin + dirSign * movSpan * 0.5, yMovPx);
    }
    ctx.stroke();

    // Lorentz-contracted moving mirrors at current position
    const movDrawX = spec.beta < 0.02 ? xOrigin + dirSign * movSpan * 0.5 : xCurrent;
    const contractedW = Math.max(18, restMirrorW / spec.gamma);
    ctx.fillStyle = t.borderStrong;
    ctx.fillRect(movDrawX - contractedW / 2, yTop - 7, contractedW, 7);
    ctx.fillRect(movDrawX - contractedW / 2, yBot, contractedW, 7);

    // Moving photon
    ctx.fillStyle = ACCENTS.magnetic.hex;
    ctx.beginPath();
    ctx.arc(movDrawX, yMovPx, 6, 0, Math.PI * 2);
    ctx.fill();

    // Header & Pythagoras formula bar
    ctx.fillStyle = t.textPrimary;
    drawMathText(
      ctx,
      `Bewegte Uhr (β = ${spec.beta.toFixed(2).replace('.', ',')} · γ = ${spec.gamma.toFixed(3).replace('.', ',')} · L' = ${(100 / spec.gamma).toFixed(0)} % L₀)`,
      (movLeft + movRight) / 2,
      yTop - 22,
      monoBold,
      11.5,
      'center'
    );
    ctx.fillStyle = t.textSecondary;
    drawMathText(
      ctx,
      `Pythagoras: (½ c Δt)² = (½ c Δt₀)² + (½ v Δt)²   ⇒   Δt = γ · Δt₀   (${(spec.halfTripsMov * 0.5).toFixed(2).replace('.', ',')} Ticks vs. ${(spec.halfTripsRest * 0.5).toFixed(2).replace('.', ',')} Ticks)`,
      w / 2,
      h - 18,
      mono,
      11,
      'center'
    );
  }

  private renderMinkowski(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'minkowski' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const cx = w * 0.5;
    const cy = h * 0.54;
    const scale = Math.min(w * 0.4, h * 0.38) / 4.2;
    const mapX = (x: number) => cx + x * scale;
    const mapY = (ct: number) => cy - ct * scale;
    const mono = '500 11px "JetBrains Mono", monospace';

    // Light cone ct = ±x (future & past)
    ctx.fillStyle = 'rgba(232, 165, 58, 0.06)';
    ctx.beginPath();
    ctx.moveTo(mapX(-4.2), mapY(4.2));
    ctx.lineTo(mapX(0), mapY(0));
    ctx.lineTo(mapX(4.2), mapY(4.2));
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = ACCENTS.electric.hex;
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(mapX(-4.0), mapY(-4.0));
    ctx.lineTo(mapX(4.0), mapY(4.0));
    ctx.moveTo(mapX(-4.0), mapY(4.0));
    ctx.lineTo(mapX(4.0), mapY(-4.0));
    ctx.stroke();
    ctx.setLineDash([]);

    // Lab axes (x, ct)
    ctx.strokeStyle = t.borderStrong;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mapX(-4.2), mapY(0));
    ctx.lineTo(mapX(4.2), mapY(0));
    ctx.moveTo(mapX(0), mapY(-3.6));
    ctx.lineTo(mapX(0), mapY(4.2));
    ctx.stroke();

    // Moving frame axes (x': ct = beta*x, ct': x = beta*ct)
    const b = spec.beta;
    ctx.strokeStyle = ACCENTS.motion.hex;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(mapX(-4.0), mapY(-4.0 * b));
    ctx.lineTo(mapX(4.0), mapY(4.0 * b));
    ctx.moveTo(mapX(-3.6 * b), mapY(-3.6));
    ctx.lineTo(mapX(4.0 * b), mapY(4.0));
    ctx.stroke();

    // Simultaneity line in moving frame passing through Event A (slope = beta)
    const [ax, act] = spec.eventA;
    const [bx, bct] = spec.eventB;
    ctx.strokeStyle = ACCENTS.magnetic.hex;
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(mapX(-3.6), mapY(act + b * (-3.6 - ax)));
    ctx.lineTo(mapX(3.6), mapY(act + b * (3.6 - ax)));
    ctx.stroke();
    ctx.setLineDash([]);

    // Current lab ct sweep line
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mapX(-4.0), mapY(spec.ctNow));
    ctx.lineTo(mapX(4.0), mapY(spec.ctNow));
    ctx.stroke();

    // Events A & B
    const drawEv = (x: number, ct: number, lbl: string, col: string) => {
      const px = mapX(x);
      const py = mapY(ct);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, lbl, px + 10, py - 8, mono, 11, 'left');
    };
    drawEv(ax, act, 'Blitz A (links)', ACCENTS.electric.hex);
    drawEv(bx, bct, 'Blitz B (rechts)', ACCENTS.lorentz.hex);

    // Axis labels
    ctx.fillStyle = t.textSecondary;
    drawMathText(ctx, 'x [Ls]', mapX(4.0), mapY(0) + 18, mono, 11, 'right');
    drawMathText(ctx, 'ct [Ls]', mapX(0) + 10, mapY(4.0) + 6, mono, 11, 'left');
    ctx.fillStyle = ACCENTS.motion.hex;
    drawMathText(ctx, "x' (t'=0)", mapX(3.7), mapY(3.7 * b) - 10, mono, 11, 'right');
    drawMathText(ctx, "ct' (x'=0)", mapX(3.8 * b) + 10, mapY(3.8) + 6, mono, 11, 'left');
    ctx.fillStyle = ACCENTS.electric.hex;
    drawMathText(ctx, 'Lichtkegel ct = ±x', mapX(-3.1), mapY(3.1) - 10, mono, 10.5, 'left');

    const dtPrime = spec.gamma * (bct - b * bx - (act - b * ax));
    ctx.fillStyle = t.textSecondary;
    drawMathText(
      ctx,
      `Gleichzeitigkeit: Im Labor Δ(ct) = ${(bct - act).toFixed(2).replace('.', ',')} Ls · Im Zug Δ(ct') = ${dtPrime.toFixed(2).replace('.', ',')} Ls (β = ${b.toFixed(2).replace('.', ',')}, γ = ${spec.gamma.toFixed(2).replace('.', ',')})`,
      w / 2,
      h - 16,
      mono,
      11,
      'center'
    );
  }

  private drawArrow2D(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    lineW = 2.2,
    headLen = 9
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 3) return;
    const ang = Math.atan2(dy, dx);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineW;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(ang) * (headLen * 0.7), y2 - Math.sin(ang) * (headLen * 0.7));
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(ang - 0.42) * headLen, y2 - Math.sin(ang - 0.42) * headLen);
    ctx.lineTo(x2 - Math.cos(ang + 0.42) * headLen, y2 - Math.sin(ang + 0.42) * headLen);
    ctx.closePath();
    ctx.fill();
  }

  private renderVectorDiagram(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'vectorDiagram' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const mono = '500 11px "JetBrains Mono", monospace';
    // Title rendered centrally by renderDraftingBackdrop

    if (spec.variant === 'incline' && spec.incline) {
      const d = spec.incline;
      const rad = (d.angleDeg * Math.PI) / 180;
      const baseY = h - 78;
      const baseL = Math.min(w * 0.62, 420);
      const xRight = w * 0.5 + baseL * 0.5;
      const xLeft = xRight - baseL;
      const rampH = Math.min(h * 0.48, baseL * Math.tan(rad));
      const actualRad = Math.atan2(rampH, baseL);

      // Wedge triangle
      ctx.fillStyle = this.theme === 'obsidian' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(xLeft, baseY);
      ctx.lineTo(xRight, baseY);
      ctx.lineTo(xLeft, baseY - rampH);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Angle arc at right corner
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(xRight, baseY, 44, Math.PI, Math.PI + actualRad, false);
      ctx.stroke();
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(ctx, `α = ${d.angleDeg.toFixed(0)}°`, xRight - 56, baseY - 12, mono, 11, 'right');

      // Block center on midpoint of slope
      const cx = (xLeft + xRight) * 0.5 + Math.sin(actualRad) * 18;
      const cy = baseY - rampH * 0.5 - Math.cos(actualRad) * 18;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(actualRad);
      ctx.fillStyle = this.theme === 'obsidian' ? '#252b36' : '#d5d8de';
      ctx.strokeStyle = t.textPrimary;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-34, -18, 68, 36);
      ctx.strokeRect(-34, -18, 68, 36);
      ctx.restore();

      // Force vectors scaled cleanly to F_G
      const scale = Math.min(138, h * 0.27) / Math.max(0.5, d.fg);
      const fgLen = d.fg * scale;
      const fhLen = d.fh * scale;
      const fnLen = d.fn * scale;
      const frLen = d.fr * scale;

      const fgTipX = cx;
      const fgTipY = cy + fgLen;
      const fhTipX = cx + Math.cos(actualRad) * fhLen;
      const fhTipY = cy + Math.sin(actualRad) * fhLen;
      const fnDownTipX = cx - Math.sin(actualRad) * fnLen;
      const fnDownTipY = cy + Math.cos(actualRad) * fnLen;
      const fnUpTipX = cx + Math.sin(actualRad) * fnLen;
      const fnUpTipY = cy - Math.cos(actualRad) * fnLen;

      // Dashed parallelogram construction lines!
      ctx.strokeStyle = t.textMuted;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(fhTipX, fhTipY);
      ctx.lineTo(fgTipX, fgTipY);
      ctx.lineTo(fnDownTipX, fnDownTipY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw F_G (down), F_H (down-slope), F_N (perp up & down component), F_R (up-slope)
      this.drawArrow2D(ctx, cx, cy, fgTipX, fgTipY, ACCENTS.neutral.hex, 2.4);
      this.drawArrow2D(ctx, cx, cy, fhTipX, fhTipY, ACCENTS.electric.hex, 2.4);
      this.drawArrow2D(ctx, cx, cy, fnDownTipX, fnDownTipY, ACCENTS.magnetic.hex, 1.8);
      this.drawArrow2D(ctx, cx, cy, fnUpTipX, fnUpTipY, ACCENTS.magnetic.hex, 2.4);
      if (frLen > 4) {
        this.drawArrow2D(
          ctx,
          cx,
          cy,
          cx - Math.cos(actualRad) * frLen,
          cy - Math.sin(actualRad) * frLen,
          ACCENTS.lorentz.hex,
          2.4
        );
      }

      // Labels
      ctx.fillStyle = ACCENTS.neutral.hex;
      drawMathText(ctx, `F_G = ${d.fg.toFixed(1)} N`, fgTipX + 8, fgTipY - 4, mono, 11, 'left');
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(ctx, `F_H = F_G·sin α = ${d.fh.toFixed(1)} N`, fhTipX + 8, fhTipY + 2, mono, 11, 'left');
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, `F_N = F_G·cos α = ${d.fn.toFixed(1)} N`, fnUpTipX + 8, fnUpTipY, mono, 11, 'left');
      if (frLen > 4) {
        ctx.fillStyle = ACCENTS.lorentz.hex;
        drawMathText(
          ctx,
          `F_R = ${d.fr.toFixed(1)} N`,
          cx - Math.cos(actualRad) * frLen - 10,
          cy - Math.sin(actualRad) * frLen - 8,
          mono,
          11,
          'right'
        );
      }

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Kräfteparallelogramm · μ = ${d.mu.toFixed(2).replace('.', ',')} · Status: ${d.sliding ? 'Gleitet abwärts (F_H > F_R)' : 'Haftet ruhend (F_H ≤ F_Haft,max)'}`,
        w / 2,
        h - 18,
        mono,
        11,
        'center'
      );
      return;
    }

    if (spec.variant === 'throw' && spec.throwData) {
      const d = spec.throwData;
      const padL = 62;
      const padR = 36;
      const padT = 56;
      const padB = 54;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const maxX = Math.max(8, ...d.points.map((p) => p[0]), d.xNow * 1.15);
      const maxY = Math.max(4, d.apexY * 1.25, d.h0 * 1.25);
      const mapX = (x: number) => padL + (x / maxX) * plotW;
      const mapY = (y: number) => padT + (1 - y / maxY) * plotH;

      // Axes
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padL, padT);
      ctx.lineTo(padL, padT + plotH);
      ctx.lineTo(padL + plotW, padT + plotH);
      ctx.stroke();

      // Trajectory parabola + strobe dots
      if (d.points.length >= 2) {
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        d.points.forEach(([px, py], i) => {
          const sx = mapX(px);
          const sy = mapY(py);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();

        // Stroboscopic equal-time snapshots
        const stride = Math.max(1, Math.floor(d.points.length / 10));
        ctx.fillStyle = ACCENTS.electric.hex;
        for (let i = 0; i < d.points.length; i += stride) {
          ctx.beginPath();
          ctx.arc(mapX(d.points[i][0]), mapY(d.points[i][1]), 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Live projectile & velocity decomposition triangle (v_x, v_y, v)
      const bx = mapX(d.xNow);
      const by = mapY(d.yNow);
      const vScale = 12;
      this.drawArrow2D(ctx, bx, by, bx + d.vx * vScale, by, ACCENTS.magnetic.hex, 2.0);
      this.drawArrow2D(ctx, bx, by, bx, by - d.vy * vScale, ACCENTS.forceEl.hex, 2.0);
      this.drawArrow2D(ctx, bx, by, bx + d.vx * vScale, by - d.vy * vScale, ACCENTS.motion.hex, 2.4);

      ctx.strokeStyle = t.textMuted;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(bx + d.vx * vScale, by);
      ctx.lineTo(bx + d.vx * vScale, by - d.vy * vScale);
      ctx.lineTo(bx, by - d.vy * vScale);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = t.textPrimary;
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, `v_x = ${d.vx.toFixed(1)} m/s`, bx + d.vx * vScale + 6, by + 4, mono, 10.5, 'left');
      ctx.fillStyle = ACCENTS.forceEl.hex;
      drawMathText(ctx, `v_y = ${d.vy.toFixed(1)} m/s`, bx - 8, by - d.vy * vScale, mono, 10.5, 'right');

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Scheitelhöhe y_max = ${d.apexY.toFixed(2).replace('.', ',')} m · Start: h₀ = ${d.h0.toFixed(1)} m, v₀ = ${d.v0.toFixed(1)} m/s, α = ${d.angleDeg.toFixed(0)}°`,
        w / 2,
        h - 18,
        mono,
        11,
        'center'
      );
      return;
    }

    if (spec.variant === 'coriolis' && spec.coriolis) {
      const d = spec.coriolis;
      const cx = w * 0.5;
      const cy = h * 0.52;
      const R = Math.min(w, h) * 0.36;

      // Rotating disc outline + rotating radial spokes
      ctx.fillStyle = this.theme === 'obsidian' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)';
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = t.borderHairline;
      ctx.lineWidth = 1;
      for (let k = 0; k < 8; k++) {
        const a = d.discAngle + (k * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        ctx.stroke();
      }

      const mapP = (px: number, pz: number): [number, number] => [cx + (px / 2.9) * R, cy + (pz / 2.9) * R];
      const drawPath = (pts: Array<[number, number]>, col: string, dashed = false) => {
        if (pts.length < 2) return;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        pts.forEach(([x, z], idx) => {
          const [sx, sy] = mapP(x, z);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      };

      drawPath(d.inertialPts, ACCENTS.motion.hex, true);
      drawPath(d.rotPts, ACCENTS.lorentz.hex, false);

      const [bx, by] = mapP(d.ballX, d.ballZ);
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.beginPath();
      ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = ACCENTS.motion.hex;
      drawMathText(ctx, '--- Inertialsystem (geradlinig)', 20, 48, mono, 10.5, 'left');
      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, '─── Rotierendes System (Coriolis-Ablenkung)', 20, 66, mono, 10.5, 'left');
      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, `Drehgeschwindigkeit ω = ${d.omega.toFixed(2).replace('.', ',')} rad/s`, w / 2, h - 18, mono, 11, 'center');
    }
  }

  private renderRayOptics(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'rayOptics' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const mono = '500 11px "JetBrains Mono", monospace';
    // Title rendered centrally by renderDraftingBackdrop

    if (spec.variant === 'thinFilm' && spec.thinFilm) {
      const d = spec.thinFilm;
      const yTop = h * 0.44;
      const filmH = Math.max(48, Math.min(130, 38 + (d.thicknessNm / 600) * 90));
      const yBot = yTop + filmH;
      const col = wavelengthToHex(d.lambdaNm);

      // Film & substrate bands
      ctx.fillStyle = 'rgba(76, 168, 224, 0.14)';
      ctx.fillRect(40, yTop, w - 80, filmH);
      ctx.fillStyle = d.nSub > 1.05 ? 'rgba(148, 155, 166, 0.16)' : 'rgba(255,255,255,0.02)';
      ctx.fillRect(40, yBot, w - 80, h - yBot - 44);

      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(40, yTop);
      ctx.lineTo(w - 40, yTop);
      ctx.moveTo(40, yBot);
      ctx.lineTo(w - 40, yBot);
      ctx.stroke();

      const radA = (Math.max(6, d.angleDeg) * Math.PI) / 180;
      const radB = (Math.max(4, d.betaDeg) * Math.PI) / 180;
      const xHit1 = w * 0.36;
      const dxIn = Math.tan(radA) * 120;
      const dxFilm = Math.tan(radB) * filmH;
      const xBot = xHit1 + dxFilm;
      const xHit2 = xBot + dxFilm;

      // Normal line
      ctx.strokeStyle = t.textMuted;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xHit1, yTop - 110);
      ctx.lineTo(xHit1, yBot + 24);
      ctx.stroke();
      ctx.setLineDash([]);

      // Incident ray -> Ray 1 reflected (top) & Ray 2 refracted -> reflected -> exiting
      this.drawArrow2D(ctx, xHit1 - dxIn, yTop - 120, xHit1, yTop, col, 2.6);
      this.drawArrow2D(ctx, xHit1, yTop, xHit1 + dxIn, yTop - 120, col, 2.3);
      this.drawArrow2D(ctx, xHit1, yTop, xBot, yBot, col, 2.2);
      this.drawArrow2D(ctx, xBot, yBot, xHit2, yTop, col, 2.2);
      this.drawArrow2D(ctx, xHit2, yTop, xHit2 + dxIn, yTop - 120, col, 2.3);

      // Phase jump badges
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(ctx, 'Phasensprung λ/2 (n₁ < n_Schicht)', xHit1 - 12, yTop - 14, mono, 10, 'right');
      ctx.fillStyle = d.nSub > d.nFilm ? ACCENTS.electric.hex : ACCENTS.forceEl.hex;
      drawMathText(
        ctx,
        d.nSub > d.nFilm ? 'Phasensprung λ/2 (n_Basis > n_Schicht)' : 'Kein Phasensprung (n_Basis ≤ n_Schicht)',
        xBot + 12,
        yBot + 16,
        mono,
        10,
        'left'
      );

      // Labels for layers & reflectance swatch (Luft cleanly above incoming ray/phase jump!)
      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, 'Luft (n = 1,00)', 50, yTop - 86, mono, 10.5, 'left');
      drawMathText(ctx, `Schicht: d = ${d.thicknessNm} nm · n = ${d.nFilm.toFixed(2).replace('.', ',')}`, 50, yTop + filmH * 0.5 + 4, mono, 10.5, 'left');
      drawMathText(ctx, `Substrat: n = ${d.nSub.toFixed(2).replace('.', ',')}`, 50, yBot + 20, mono, 10.5, 'left');

      ctx.fillStyle = col;
      ctx.globalAlpha = Math.max(0.15, d.reflectance);
      ctx.fillRect(w - 150, 44, 108, 34);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = t.borderStrong;
      ctx.strokeRect(w - 150, 44, 108, 34);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `R = ${(d.reflectance * 100).toFixed(0)} %`, w - 96, 65, mono, 11, 'center');

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Δs_opt = 2·n·d·cos β = ${d.deltaSOptNm.toFixed(0)} nm · Phasensprünge: ${d.phaseJumps} · λ = ${d.lambdaNm} nm`,
        w / 2,
        h - 18,
        mono,
        11,
        'center'
      );
      return;
    }

    if (spec.variant === 'machZehnder' && spec.machZehnder) {
      const d = spec.machZehnder;
      const x0 = w * 0.16;
      const x1 = w * 0.34;
      const x2 = w * 0.66;
      const x3 = w * 0.84;
      const yTop = h * 0.28;
      const yBot = h * 0.68;

      // Beam arms
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x0, yBot);
      ctx.lineTo(x1, yBot);
      // Lower-then-up path (BS1 -> M2 -> BS2)
      ctx.lineTo(x2, yBot);
      ctx.lineTo(x2, yTop);
      // Up-then-right path (BS1 -> M1 -> BS2)
      ctx.moveTo(x1, yBot);
      ctx.lineTo(x1, yTop);
      ctx.lineTo(x2, yTop);
      // Outputs to D1 & D2
      ctx.lineTo(x3, yTop);
      ctx.moveTo(x2, yTop);
      ctx.lineTo(x2, yTop - 68);
      ctx.stroke();

      // Draw 45° beam splitters & mirrors
      const drawOptic = (x: number, y: number, col: string, lbl: string, dyLbl: number) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x - 18, y + 18);
        ctx.lineTo(x + 18, y - 18);
        ctx.stroke();
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, lbl, x, y + dyLbl, mono, 10.5, 'center');
      };
      drawOptic(x1, yBot, ACCENTS.magnetic.hex, 'ST 1 (50:50)', 32);
      drawOptic(x1, yTop, t.textPrimary, 'Spiegel M₁', -26);
      drawOptic(x2, yBot, t.textPrimary, 'Spiegel M₂', 32);
      drawOptic(x2, yTop, ACCENTS.magnetic.hex, 'ST 2 (50:50)', 30);

      // Which-way detector badge on upper arm
      if (d.whichWay) {
        ctx.fillStyle = ACCENTS.lorentz.hex;
        ctx.fillRect((x1 + x2) * 0.5 - 46, yTop - 15, 92, 30);
        ctx.fillStyle = '#ffffff';
        drawMathText(ctx, 'Welcher-Weg', (x1 + x2) * 0.5, yTop + 4, mono, 10, 'center');
      }

      // Detectors D1 & D2 with live probability bars
      ctx.fillStyle = ACCENTS.forceEl.hex;
      ctx.fillRect(x3, yTop - 18, 22, 36);
      drawMathText(ctx, `D₁: ${(d.pD1 * 100).toFixed(0)} %`, x3 + 11, yTop + 34, mono, 11, 'center');

      ctx.fillStyle = ACCENTS.lorentz.hex;
      ctx.fillRect(x2 - 18, yTop - 92, 36, 22);
      drawMathText(ctx, `D₂: ${(d.pD2 * 100).toFixed(0)} %`, x2 + 28, yTop - 78, mono, 11, 'left');

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        d.whichWay
          ? 'Welcher-Weg-Information aktiv → Interferenz komplett zerstört (50 % / 50 % Teilchenverhalten)!'
          : `Interferenz aktiv (Δφ = ${d.phaseShiftDeg.toFixed(0)}°): P(D₁) = ${(d.pD1 * 100).toFixed(0)} % · P(D₂) = ${(d.pD2 * 100).toFixed(0)} %`,
        w / 2,
        h - 18,
        mono,
        11,
        'center'
      );
      return;
    }

    if (spec.variant === 'compton' && spec.compton) {
      const d = spec.compton;
      const cx = w * 0.42;
      const cy = h * 0.5;
      const radT = (d.thetaDeg * Math.PI) / 180;
      const radP = (d.phiDeg * Math.PI) / 180;

      // Dashed axis
      ctx.strokeStyle = t.borderStrong;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(48, cy);
      ctx.lineTo(w - 48, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Incident photon, scattered photon (up at theta), recoil electron (only when θ >= 0.5°, scaled by momentum!)
      this.drawArrow2D(ctx, 84, cy, cx - 10, cy, ACCENTS.electric.hex, 2.8);
      this.drawArrow2D(ctx, cx, cy, cx + Math.cos(radT) * 165, cy - Math.sin(radT) * 165, ACCENTS.magnetic.hex, 2.6);
      const hasRecoil = d.thetaDeg >= 0.5;
      const recLen = 48 + 105 * Math.sin(radT * 0.5);
      if (hasRecoil) {
        this.drawArrow2D(ctx, cx, cy, cx + Math.cos(radP) * recLen, cy + Math.sin(radP) * recLen, ACCENTS.electron.hex, 2.6);
      }

      ctx.fillStyle = ACCENTS.electron.hex;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fill();

      // Angle arcs
      if (hasRecoil) {
        ctx.strokeStyle = ACCENTS.magnetic.hex;
        ctx.beginPath();
        ctx.arc(cx, cy, 42, -radT, 0);
        ctx.stroke();
      }
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, `θ = ${d.thetaDeg.toFixed(0)}°`, cx + 52, cy - 18, mono, 11, 'left');

      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(ctx, `p_γ = h/λ (${d.lambdaPm.toFixed(1).replace('.', ',')} pm)`, 96, cy - 14, mono, 10.5, 'left');
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, `p'_γ (${d.lambdaPrimePm.toFixed(2).replace('.', ',')} pm)`, cx + Math.cos(radT) * 172, cy - Math.sin(radT) * 172 - (hasRecoil ? 0 : 14), mono, 10.5, 'left');
      ctx.fillStyle = ACCENTS.electron.hex;
      if (hasRecoil) {
        drawMathText(
          ctx,
          `Rückstoß-e⁻ (E_kin = ${d.eRecKev.toFixed(2).replace('.', ',')} keV)`,
          cx + Math.cos(radP) * (recLen + 8),
          Math.min(h - 46, cy + Math.sin(radP) * (recLen + 8) + 8),
          mono,
          10.5,
          'left'
        );
      } else {
        drawMathText(ctx, 'Kein Rückstoß (θ = 0° · E_kin = 0,00 keV)', cx + 14, cy + 32, mono, 10.5, 'left');
      }

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Impulserhaltung: p_γ = p'_γ + p_e · Compton-Verschiebung Δλ = ${d.deltaLambdaPm.toFixed(3).replace('.', ',')} pm`,
        w / 2,
        h - 18,
        mono,
        11,
        'center'
      );
    }
  }

  private renderPhasorOsc(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'phasorOsc' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const mono = '500 11px "JetBrains Mono", monospace';
    // Title rendered centrally by renderDraftingBackdrop

    if (spec.variant === 'pendulum' && spec.pendulum) {
      const d = spec.pendulum;
      const cy = h * 0.52;
      const R = Math.min(w * 0.16, h * 0.3);
      const cx = Math.max(R + 36, w * 0.22);

      // Left phasor circle
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating elongation phasor y, velocity phasor (+90°) & acceleration phasor (+180°)
      const px = cx + Math.cos(d.phaseRad) * R;
      const py = cy - Math.sin(d.phaseRad) * R;
      this.drawArrow2D(ctx, cx, cy, px, py, ACCENTS.electric.hex, 2.6);
      this.drawArrow2D(ctx, cx, cy, cx + Math.cos(d.phaseRad + Math.PI / 2) * R * 0.72, cy - Math.sin(d.phaseRad + Math.PI / 2) * R * 0.72, ACCENTS.motion.hex, 1.8);

      // Right sine wave plot connected horizontally!
      const xWave0 = cx + R + 44;
      const waveW = Math.max(120, w - xWave0 - 34);
      ctx.strokeStyle = t.borderHairline;
      ctx.beginPath();
      ctx.moveTo(xWave0, cy);
      ctx.lineTo(xWave0 + waveW, cy);
      ctx.stroke();

      // Horizontal projection line from phasor tip to wave start
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(xWave0, py);
      ctx.stroke();
      ctx.setLineDash([]);

      // Sine curve y(t)
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const u = i / 140;
        const sx = xWave0 + u * waveW;
        const sy = cy - Math.sin(d.phaseRad - u * Math.PI * 4) * R;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      // Velocity cosine curve (v/ω)
      ctx.strokeStyle = ACCENTS.motion.hex;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const u = i / 140;
        const sx = xWave0 + u * waveW;
        const sy = cy - Math.cos(d.phaseRad - u * Math.PI * 4) * R * 0.72;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.beginPath();
      ctx.arc(xWave0, py, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Zeigerdiagramm (ω = ${d.omega.toFixed(2).replace('.', ',')} rad/s, T = ${d.periodT.toFixed(2).replace('.', ',')} s) · Gelb: y(t), Grün: v(t) (+90° voraus)`,
        w / 2,
        h - 18,
        mono,
        11,
        'center'
      );
      return;
    }

    if (spec.variant === 'pohl' && spec.pohl) {
      const d = spec.pohl;
      const cx = w * 0.34;
      const cy = h * 0.52;
      const R = Math.min(w * 0.18, h * 0.3);

      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      // Exciter phasor & lagging oscillator phasor
      const aDrive = d.drivePhaseRad;
      const aOsc = d.drivePhaseRad - d.phaseLagRad;
      this.drawArrow2D(ctx, cx, cy, cx + Math.cos(aDrive) * R * 0.85, cy - Math.sin(aDrive) * R * 0.85, ACCENTS.magnetic.hex, 2.5);
      this.drawArrow2D(ctx, cx, cy, cx + Math.cos(aOsc) * R * Math.min(1.15, d.ampNorm), cy - Math.sin(aOsc) * R * Math.min(1.15, d.ampNorm), ACCENTS.lorentz.hex, 2.7);

      const lagDeg = ((d.phaseLagRad * 180) / Math.PI) % 360;
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, 'Erreger (f_E)', cx + R + 28, cy - 32, mono, 11, 'left');
      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, `Schwinger (eilt Δφ = ${lagDeg.toFixed(0)}° nach)`, cx + R + 28, cy - 8, mono, 11, 'left');
      ctx.fillStyle = t.textPrimary;
      drawMathText(
        ctx,
        lagDeg > 70 && lagDeg < 110
          ? 'Resonanzfall: Δφ ≈ 90° (maximaler Energieübertrag!)'
          : lagDeg <= 70
            ? 'Unterkritisch (f < f₀): nahezu gleichphasig'
            : 'Überkritisch (f > f₀): nahezu gegenphasig (180°)',
        cx + R + 28,
        cy + 20,
        mono,
        11,
        'left'
      );

      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, `Frequenzverhältnis η = f/f₀ = ${d.eta.toFixed(2).replace('.', ',')} · Dämpfung δ = ${d.damp.toFixed(2).replace('.', ',')}`, w / 2, h - 18, mono, 11, 'center');
      return;
    }

    if (spec.variant === 'coupled' && spec.coupled) {
      const d = spec.coupled;
      const padL = 56;
      const padR = 28;
      const plotW = w - padL - padR;
      const y1Mid = h * 0.34;
      const y2Mid = h * 0.68;
      const ampPx = h * 0.12;

      const drawTrace = (pts: Array<[number, number]>, midY: number, col: string, lbl: string) => {
        ctx.strokeStyle = t.borderHairline;
        ctx.beginPath();
        ctx.moveTo(padL, midY);
        ctx.lineTo(padL + plotW, midY);
        ctx.stroke();

        ctx.fillStyle = col;
        drawMathText(ctx, lbl, padL + 4, midY - ampPx - 12, mono, 10.5, 'left');

        if (pts.length < 2) return;
        const t0 = pts[0][0];
        const tSpan = Math.max(1, pts[pts.length - 1][0] - t0);
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        pts.forEach(([tt, yy], idx) => {
          const sx = padL + ((tt - t0) / tSpan) * plotW;
          const sy = midY - Math.max(-1.2, Math.min(1.2, yy)) * ampPx;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
      };

      drawTrace(d.hist1, y1Mid, ACCENTS.electric.hex, 'Pendel 1: y₁(t) (Schwebungshüllkurve)');
      drawTrace(d.hist2, y2Mid, ACCENTS.magnetic.hex, 'Pendel 2: y₂(t) (Energieaustausch 90° versetzt)');
      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, `Schwebungsdauer T_S = ${d.tBeat.toFixed(2).replace('.', ',')} s — Energie pendelt vollständig zwischen beiden Oszillatoren`, w / 2, h - 18, mono, 11, 'center');
    }
  }

  private renderQuantumWave(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'quantumWave' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const mono = '500 11px "JetBrains Mono", monospace';
    // Title rendered centrally by renderDraftingBackdrop

    if (spec.variant === 'well' && spec.well) {
      const d = spec.well;
      const xL = w * 0.22;
      const xR = w * 0.78;
      const wellW = xR - xL;
      const yTop = 64;
      const yBot = h - 62;
      const wellH = yBot - yTop;

      // Infinite potential walls V = ∞
      ctx.strokeStyle = t.textPrimary;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(xL, yTop);
      ctx.lineTo(xL, yBot);
      ctx.lineTo(xR, yBot);
      ctx.lineTo(xR, yTop);
      ctx.stroke();

      // Discrete energy rungs n = 1..maxN (E_n ∝ n²), always scaling cleanly for n = 6!
      const maxN = Math.max(6, d.n);
      const maxLevelE = (maxN * maxN + 2) * d.e1Ev;
      for (let nn = 1; nn <= maxN; nn++) {
        const eN = nn * nn * d.e1Ev;
        const yN = yBot - (eN / maxLevelE) * wellH * 0.92;
        const active = nn === d.n;
        ctx.strokeStyle = active ? ACCENTS.electric.hex : t.borderStrong;
        ctx.lineWidth = active ? 2 : 1;
        ctx.setLineDash(active ? [] : [4, 4]);
        ctx.beginPath();
        ctx.moveTo(xL, yN);
        ctx.lineTo(xR, yN);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = active ? ACCENTS.electric.hex : t.textMuted;
        drawMathText(ctx, `n = ${nn} (${eN.toFixed(2).replace('.', ',')} eV)`, xR + 10, yN + 4, mono, 10, 'left');
      }

      // Draw active ψ_n(x) & shaded |ψ_n(x)|² centered on active energy rung!
      const yActive = yBot - (Math.min(maxLevelE, d.eEv) / maxLevelE) * wellH * 0.92;
      const ampPx = Math.min(48, wellH * 0.16);
      const osc = Math.cos(d.phase);

      // Shaded probability density |ψ|²
      ctx.fillStyle = 'rgba(76, 168, 224, 0.26)';
      ctx.beginPath();
      ctx.moveTo(xL, yActive);
      for (let i = 0; i <= 120; i++) {
        const u = i / 120;
        const prob = Math.pow(Math.sin(d.n * Math.PI * u), 2);
        ctx.lineTo(xL + u * wellW, yActive - prob * ampPx);
      }
      ctx.lineTo(xR, yActive);
      ctx.closePath();
      ctx.fill();

      // Standing wave ψ_n(x)
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const u = i / 120;
        const psi = Math.sin(d.n * Math.PI * u) * osc;
        const sx = xL + u * wellW;
        const sy = yActive - psi * ampPx;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, 'x = 0', xL, yBot + 16, mono, 10.5, 'center');
      drawMathText(ctx, `x = L = ${d.widthNm.toFixed(2).replace('.', ',')} nm`, xR, yBot + 16, mono, 10.5, 'center');
      drawMathText(
        ctx,
        `Gelb: ψ_${d.n}(x) · Blau schattiert: Aufenthaltswahrscheinlichkeit |ψ_${d.n}(x)|² (${d.n - 1} innere Knoten)`,
        w / 2,
        h - 18,
        mono,
        11,
        'center'
      );
      return;
    }

    if (spec.variant === 'tunnel' && spec.tunnel) {
      const d = spec.tunnel;
      const padL = 54;
      const padR = 40;
      const yBase = h * 0.72;
      const maxH = h * 0.44;
      const vScale = maxH / Math.max(8, d.barrierEv * 1.15);
      const yV0 = yBase - d.barrierEv * vScale;
      const yE = yBase - d.energyEv * vScale;

      const xB1 = w * 0.44;
      const bW = Math.max(38, Math.min(180, (d.widthNm / 0.4) * 150));
      const xB2 = xB1 + bW;

      // Barrier rectangle V₀
      ctx.fillStyle = 'rgba(224, 82, 99, 0.16)';
      ctx.strokeStyle = ACCENTS.lorentz.hex;
      ctx.lineWidth = 2;
      ctx.fillRect(xB1, yV0, bW, yBase - yV0);
      ctx.strokeRect(xB1, yV0, bW, yBase - yV0);

      // Particle energy baseline E
      ctx.strokeStyle = t.borderStrong;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(padL, yE);
      ctx.lineTo(w - padR, yE);
      ctx.stroke();
      ctx.setLineDash([]);

      // Wavefunction across all 3 regions: incident -> exponential decay -> transmitted!
      const amp = 34;
      const kWave = 0.085;
      const tAmp = Math.sqrt(Math.max(0.002, d.transmission));
      const decayRate = -Math.log(Math.max(0.06, tAmp)) / Math.max(1, bW);

      ctx.strokeStyle = ACCENTS.electron.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let sx = padL; sx <= w - padR; sx += 2) {
        let psi = 0;
        if (sx < xB1) {
          psi = Math.sin(kWave * (sx - xB1) - d.phase);
        } else if (sx <= xB2) {
          psi = Math.exp(-decayRate * (sx - xB1)) * Math.sin(-d.phase);
        } else {
          psi = tAmp * Math.sin(kWave * (sx - xB2) - d.phase);
        }
        const sy = yE - psi * amp;
        if (sx === padL) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, `Barriere V₀ = ${d.barrierEv.toFixed(1)} eV (L = ${d.widthNm.toFixed(2)} nm)`, xB1 + bW * 0.5, yV0 - 12, mono, 10.5, 'center');
      ctx.fillStyle = ACCENTS.electron.hex;
      drawMathText(ctx, `E = ${d.energyEv.toFixed(1)} eV`, padL + 6, yE - 44, mono, 10.5, 'left');
      ctx.fillStyle = ACCENTS.forceEl.hex;
      drawMathText(ctx, `T = ${(d.transmission * 100).toFixed(1).replace('.', ',')} %`, xB2 + 12, yE - 44, mono, 11, 'left');

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Exponentielles Abklingen e^(-κx) in der Barriere · Transmission T = ${(d.transmission * 100).toFixed(2).replace('.', ',')} % · Reflexion R = ${((1 - d.transmission) * 100).toFixed(2).replace('.', ',')} %`,
        w / 2,
        h - 18,
        mono,
        11,
        'center'
      );
    }
  }

  private renderBeamCrossSection(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'beamCrossSection' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const mono = '500 11px "JetBrains Mono", monospace';
    // Title rendered centrally by renderDraftingBackdrop

    if (spec.variant === 'braun' && spec.braun) {
      const d = spec.braun;
      const cy = h * 0.52;
      const xCath = w * 0.1;
      const xAnode = w * 0.24;
      const xP1 = w * 0.3;
      const platePx = Math.min(w * 0.24, 175);
      const xP2 = xP1 + platePx;
      const xScr = w * 0.86;
      const pxPerCmY = Math.min(26, (h * 0.34) / Math.max(3, d.plateDCm * 0.85));
      const halfDPx = (d.plateDCm * 0.5) * pxPerCmY;

      // Optical centerline
      ctx.strokeStyle = t.borderHairline;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xCath, cy);
      ctx.lineTo(xScr, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Gun schematic: heated cathode + Wehnelt + perforated anode
      ctx.strokeStyle = d.heaterOn ? ACCENTS.electric.hex : t.textMuted;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(xCath, cy - 16);
      ctx.lineTo(xCath, cy + 16);
      ctx.stroke();
      ctx.strokeStyle = t.textPrimary;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(xAnode, cy - 42);
      ctx.lineTo(xAnode, cy - 8);
      ctx.moveTo(xAnode, cy + 8);
      ctx.lineTo(xAnode, cy + 42);
      ctx.stroke();

      // Deflection plates
      ctx.fillStyle = d.uDeflect >= 0 ? ACCENTS.positive.hex : ACCENTS.electron.hex;
      ctx.fillRect(xP1, cy - halfDPx - 8, platePx, 8);
      ctx.fillStyle = d.uDeflect >= 0 ? ACCENTS.electron.hex : ACCENTS.positive.hex;
      ctx.fillRect(xP1, cy + halfDPx, platePx, 8);

      // Phosphor screen + cm scale
      ctx.strokeStyle = ACCENTS.forceEl.hex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(xScr, cy - h * 0.34);
      ctx.lineTo(xScr, cy + h * 0.34);
      ctx.stroke();

      if (d.heaterOn) {
        const rawEndPx = d.yEndCm * pxPerCmY;
        const uStop = d.collided && Math.abs(rawEndPx) > halfDPx ? Math.sqrt(halfDPx / Math.abs(rawEndPx)) : 1;
        const yEndPx = Math.max(-halfDPx, Math.min(halfDPx, rawEndPx));
        const yScrPx = Math.max(-h * 0.33, Math.min(h * 0.33, d.yScreenCm * pxPerCmY));

        // Beam: straight inside gun -> parabola inside plates (stopping right at plate edge on collision!) -> tangent to screen
        ctx.strokeStyle = ACCENTS.electron.hex;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(xCath, cy);
        ctx.lineTo(xP1, cy);
        for (let i = 1; i <= 40; i++) {
          const u = (i / 40) * uStop;
          const sx = xP1 + u * platePx;
          const sy = cy - Math.max(-halfDPx, Math.min(halfDPx, u * u * rawEndPx));
          ctx.lineTo(sx, sy);
        }
        if (!d.collided) {
          ctx.lineTo(xScr, cy - yScrPx);
        }
        ctx.stroke();

        // Crisp impact marker right on the plate when the beam collides!
        if (d.collided) {
          const hitX = xP1 + uStop * platePx;
          const hitY = cy - Math.sign(rawEndPx || 1) * halfDPx;
          ctx.fillStyle = ACCENTS.lorentz.hex;
          ctx.beginPath();
          ctx.arc(hitX, hitY, 5.5, 0, Math.PI * 2);
          ctx.fill();
          drawMathText(ctx, 'Plattenkontakt!', hitX + 10, hitY + (rawEndPx >= 0 ? -12 : 16), mono, 10.5, 'left');
        }

        // Famous Abitur geometric proof: backward tangent intersects x-axis at EXACTLY x = l/2!
        if (!d.collided && Math.abs(yEndPx) > 4) {
          ctx.strokeStyle = ACCENTS.electric.hex;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(xP1 + platePx * 0.5, cy);
          ctx.lineTo(xP2, cy - yEndPx);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = ACCENTS.electric.hex;
          ctx.beginPath();
          ctx.arc(xP1 + platePx * 0.5, cy, 4, 0, Math.PI * 2);
          ctx.fill();
          drawMathText(ctx, 'x = l/2 (Tangenten-Schnittpunkt!)', xP1 + platePx * 0.5, cy + 20, mono, 10, 'center');
        }
      }

      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, 'Glühkathode', xCath, cy + 56, mono, 10, 'center');
      drawMathText(ctx, 'Anode (+U_B)', xAnode, cy + 56, mono, 10, 'center');
      drawMathText(ctx, `Platten l = ${d.plateLenCm} cm, d = ${d.plateDCm} cm`, xP1 + platePx * 0.5, cy - halfDPx - 18, mono, 10.5, 'center');
      drawMathText(
        ctx,
        d.collided
          ? 'Plattenkollision! |y(l)| ≥ d/2 — Strahl trifft Ablenkplatte.'
          : `y₁ = ${d.yEndCm.toFixed(2).replace('.', ',')} cm · Gesamtablenkung am Schirm y_ges = ${d.yScreenCm.toFixed(2).replace('.', ',')} cm`,
        w / 2,
        h - 18,
        mono,
        11,
        'center'
      );
      return;
    }

    if (spec.variant === 'massSpec' && spec.massSpec) {
      const d = spec.massSpec;
      const xSrc = w * 0.1;
      const xSlit = w * 0.36;
      const yAxis = h * 0.28;

      // Wien filter box
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(xSrc + 30, yAxis - 26, xSlit - xSrc - 36, 52);
      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, 'Wien-Filter (E ⊥ B₁)', (xSrc + xSlit) * 0.5, yAxis - 36, mono, 10.5, 'center');

      // Analyzer chamber B2
      ctx.fillStyle = 'rgba(76, 168, 224, 0.1)';
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.fillRect(xSlit, yAxis - 16, w * 0.52, h * 0.58);
      ctx.strokeRect(xSlit, yAxis - 16, w * 0.52, h * 0.58);

      // Straight filtered beam
      this.drawArrow2D(ctx, xSrc, yAxis, xSlit, yAxis, ACCENTS.motion.hex, 2.4);

      // Semicircular isotope paths
      const maxR = Math.max(...d.isotopes.map((i) => i.rM), 0.01);
      const maxRPx = Math.min(w * 0.24, h * 0.24);
      d.isotopes.forEach((iso) => {
        const rPx = (iso.rM / maxR) * maxRPx;
        const col = ACCENTS[iso.accent].hex;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(xSlit, yAxis + rPx, rPx, -Math.PI / 2, Math.PI / 2, false);
        ctx.stroke();

        // Hit dot on detector wall at x = xSlit, y = yAxis + 2*rPx
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(xSlit, yAxis + 2 * rPx, 5, 0, Math.PI * 2);
        ctx.fill();
        drawMathText(ctx, `${iso.label} (2r = ${(2 * iso.rM * 100).toFixed(1)} cm)`, xSlit - 12, yAxis + 2 * rPx + 4, mono, 10.5, 'right');
      });

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Selektiert: v = E/B₁ = ${(d.vWien / 1e5).toFixed(2).replace('.', ',')}·10⁵ m/s · Analysator B₂ = ${d.b2Mt} mT → r = m·v/(q·B₂) ∝ m`,
        w / 2,
        h - 18,
        mono,
        11,
        'center'
      );
      return;
    }

    if (spec.variant === 'rutherford' && spec.rutherford) {
      const d = spec.rutherford;
      const cx = w * 0.56;
      const cy = h * 0.5;
      const scale = 3.2;

      // Central Gold nucleus
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Au-Kern (Z = ${d.targetZ})`, cx + 16, cy + 4, mono, 10.5, 'left');

      // Draw reference family of hyperbolic scattering tracks + highlighted active track
      const impacts = [-70, -45, -22, 22, 45, 70, d.impactFm];
      impacts.forEach((bVal, idx) => {
        const isActive = idx === impacts.length - 1;
        const absB = Math.max(4, Math.abs(bVal));
        const sign = bVal >= 0 ? 1 : -1;
        const kC = (2 * d.targetZ * 1.44) / Math.max(1, d.alphaMeV);
        const theta = 2 * Math.atan(kC / (2 * absB));

        ctx.strokeStyle = isActive ? ACCENTS.lorentz.hex : 'rgba(148, 155, 166, 0.35)';
        ctx.lineWidth = isActive ? 2.8 : 1.3;
        ctx.beginPath();
        const xStart = 44;
        const yStart = cy - sign * absB * scale;
        const xTurn = cx - Math.max(18, absB * 0.9);
        const yTurn = cy - sign * Math.max(14, absB * scale * 0.82);
        const outX = xTurn + Math.cos(Math.PI - theta) * -260;
        const outY = yTurn - sign * Math.sin(theta) * 260;
        ctx.moveTo(xStart, yStart);
        ctx.quadraticCurveTo(xTurn, yTurn, outX, outY);
        ctx.stroke();
      });

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Stoßparameter b = ${d.impactFm.toFixed(0)} fm → Streuwinkel θ = ${d.thetaDeg.toFixed(1).replace('.', ',')}° · E_α = ${d.alphaMeV.toFixed(1)} MeV`,
        w / 2,
        h - 18,
        mono,
        11,
        'center'
      );
      return;
    }

    if (spec.variant === 'muons' && spec.muons) {
      const d = spec.muons;
      const midX = w * 0.5;
      const yTop = 64;
      const yBot = h - 66;
      const fullH = yBot - yTop;
      const contrH = Math.max(24, fullH / Math.max(1, d.gamma));

      // Divider
      ctx.strokeStyle = t.borderStrong;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(midX, 46);
      ctx.lineTo(midX, yBot + 16);
      ctx.stroke();
      ctx.setLineDash([]);

      // Left: Earth frame (full altitude h_0, time-dilated lifetime γ·τ_0)
      const xL = w * 0.25;
      ctx.fillStyle = 'rgba(76, 168, 224, 0.14)';
      ctx.fillRect(xL - 70, yTop, 140, fullH);
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.strokeRect(xL - 70, yTop, 140, fullH);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Erdsystem: h₀ = ${d.altitudeKm.toFixed(0)} km`, xL, yTop - 12, mono, 11, 'center');
      drawMathText(ctx, `Zeitdilatation: τ' = γ·τ₀ = ${(d.gamma * 2.2).toFixed(1)} µs`, xL, yBot + 18, mono, 10.5, 'center');

      // Right: Muon frame (contracted altitude h' = h_0 / γ, proper lifetime τ_0)
      const xR = w * 0.75;
      const yTopR = yBot - contrH;
      ctx.fillStyle = 'rgba(229, 160, 36, 0.16)';
      ctx.fillRect(xR - 70, yTopR, 140, contrH);
      ctx.strokeStyle = ACCENTS.electric.hex;
      ctx.strokeRect(xR - 70, yTopR, 140, contrH);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `Myonensystem: h' = h₀/γ = ${d.hContractedKm.toFixed(2).replace('.', ',')} km`, xR, yTopR - 12, mono, 11, 'center');
      drawMathText(ctx, 'Eigenlebensdauer: τ₀ = 2,20 µs', xR, yBot + 18, mono, 10.5, 'center');

      // Animated falling muon dots in both frames reaching ground simultaneously!
      const yDotL = yTop + d.prog * fullH;
      const yDotR = yTopR + d.prog * contrH;
      ctx.fillStyle = ACCENTS.lorentz.hex;
      ctx.beginPath();
      ctx.arc(xL, yDotL, 6, 0, Math.PI * 2);
      ctx.arc(xR, yDotR, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Identische Überlebensrate in BEIDEN Systemen: ${(d.survRel * 100).toFixed(1).replace('.', ',')} % (klassisch nur ${(d.survClassic * 100).toFixed(2).replace('.', ',')} %!) · γ = ${d.gamma.toFixed(2).replace('.', ',')}`,
        w / 2,
        h - 18,
        mono,
        11,
        'center'
      );
    }
  }

  private renderApplication2D(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: Extract<View2DSpec, { kind: 'application2D' }>,
    t: (typeof THEMES)['obsidian']
  ): void {
    const mono = '500 11px "JetBrains Mono", monospace';
    const monoSm = '500 10px "JetBrains Mono", monospace';
    const titleFont = '600 12.5px "IBM Plex Sans", sans-serif';

    // Title rendered centrally by renderDraftingBackdrop

    // 1) Active Noise Cancelling — 3-trace acoustic wave superposition + dB gauge
    if (spec.variant === 'anc' && spec.anc) {
      const d = spec.anc;
      const padL = 62;
      const padR = 148;
      const plotW = Math.max(120, w - padL - padR);
      const topY = 74;
      const bandH = (h - 134) / 3;
      const effRad = (d.effPhaseDeg * Math.PI) / 180;
      const gEff = d.ancOn ? d.gain : 0;

      const drawBand = (idx: number, label: string, color: string, evalFn: (ph: number) => number) => {
        const cy = topY + bandH * (idx + 0.5);
        const ampPx = Math.min(44, bandH * 0.34);
        ctx.strokeStyle = t.borderHairline;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, cy);
        ctx.lineTo(padL + plotW, cy);
        ctx.stroke();

        ctx.fillStyle = color;
        drawMathText(ctx, label, padL, cy - ampPx - 8, monoSm, 10, 'left');

        ctx.strokeStyle = color;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) {
          const frac = i / 140;
          const x = padL + frac * plotW;
          const ph = frac * Math.PI * 6 - d.time * 4.5;
          const y = cy - evalFn(ph) * ampPx;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };

      drawBand(0, `1. Störschall außen: p_Stör(t) (f = ${d.freqHz.toFixed(0)} Hz)`, ACCENTS.forceEl.hex, (ph) => Math.sin(ph));
      drawBand(
        1,
        d.ancOn
          ? `2. Gegenschall DSP: p_Anti(t) (Δφ_eff = ${d.effPhaseDeg.toFixed(1).replace('.', ',')}°, g = ${(d.gain * 100).toFixed(0)} %)`
          : '2. Gegenschall DSP: AUS',
        ACCENTS.magnetic.hex,
        (ph) => gEff * Math.sin(ph + effRad)
      );
      drawBand(
        2,
        `3. Restschall am Trommelfell: p_res = p_Stör + p_Anti (${(d.residualRatio * 100).toFixed(0)} %)`,
        d.residualRatio < 0.25 ? ACCENTS.motion.hex : ACCENTS.electric.hex,
        (ph) => Math.sin(ph) + gEff * Math.sin(ph + effRad)
      );

      // Vertical dB attenuation gauge on right
      const gx = padL + plotW + 32;
      const gy = topY + 12;
      const gh = h - 160;
      ctx.fillStyle = t.bgElevated;
      ctx.fillRect(gx, gy, 88, gh);
      ctx.strokeStyle = t.borderStrong;
      ctx.strokeRect(gx, gy, 88, gh);

      const barFill = Math.max(0, Math.min(1, d.reductionDb / 36));
      const barH = barFill * (gh - 48);
      ctx.fillStyle = d.reductionDb > 12 ? ACCENTS.motion.hex : d.reductionDb < 0 ? ACCENTS.forceEl.hex : ACCENTS.electric.hex;
      ctx.fillRect(gx + 22, gy + gh - 24 - barH, 44, barH);

      ctx.fillStyle = t.textPrimary;
      drawMathText(
        ctx,
        `${d.reductionDb >= 0 ? '-' : '+'}${Math.abs(d.reductionDb).toFixed(1).replace('.', ',')} dB`,
        gx + 44,
        gy + 16,
        mono,
        11,
        'center'
      );
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, 'Lärm-Reduktion', gx + 44, gy + gh - 8, monoSm, 9.5, 'center');

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Destruktive Interferenz bei Δφ = 180° · Latenzfehler Δφ_err = 360°·f·τ = ${(360 * d.freqHz * d.latencyMs * 1e-3).toFixed(1).replace('.', ',')}°`,
        w / 2,
        h - 18,
        mono,
        10.5,
        'center'
      );
      return;
    }

    // 2) 3D Electromagnetic Wave & Polarization — Lissajous E_y–E_z front view + side projection
    if (spec.variant === 'emWave3D' && spec.emWave3D) {
      const d = spec.emWave3D;
      const polRad = (d.polAngleDeg * Math.PI) / 180;
      const lagRad = (d.phaseLagDeg * Math.PI) / 180;
      const filtRad = (d.polarizerAngleDeg * Math.PI) / 180;
      const specHex = wavelengthToHex(d.lambdaNm);

      // Left pane: Front-on Blick in den Strahl (E_z vs E_y Lissajous figure!)
      const lCx = Math.max(135, w * 0.27);
      const lCy = h * 0.52;
      const lR = Math.min(w * 0.19, h * 0.31);

      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(lCx, lCy, lR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lCx - lR - 14, lCy);
      ctx.lineTo(lCx + lR + 14, lCy);
      ctx.moveTo(lCx, lCy - lR - 14);
      ctx.lineTo(lCx, lCy + lR + 14);
      ctx.stroke();

      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, 'E_y', lCx + 8, lCy - lR - 6, monoSm, 10, 'left');
      drawMathText(ctx, 'E_z', lCx + lR + 12, lCy + 14, monoSm, 10, 'center');
      drawMathText(ctx, 'Blick in den Strahl (y-z-Ebene)', lCx, lCy - lR - 26, mono, 10.5, 'center');

      // Polarizer slit line if enabled
      if (d.hasPolarizer) {
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lCx - Math.sin(filtRad) * lR * 1.15, lCy + Math.cos(filtRad) * lR * 1.15);
        ctx.lineTo(lCx + Math.sin(filtRad) * lR * 1.15, lCy - Math.cos(filtRad) * lR * 1.15);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw Lissajous orbit
      const evalPol = (ph: number): [number, number] => {
        if (d.polMode === 'circular') return [Math.sin(ph), Math.cos(ph)];
        if (d.polMode === 'elliptical') return [Math.sin(ph), 0.72 * Math.sin(ph + lagRad)];
        const s = Math.sin(ph);
        return [s * Math.cos(polRad), s * Math.sin(polRad)];
      };
      ctx.strokeStyle = specHex;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const ph = (i / 120) * Math.PI * 2;
        const [ey, ez] = evalPol(ph);
        const px = lCx + ez * lR * 0.85;
        const py = lCy - ey * lR * 0.85;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Rotating live E and orthogonal B vectors!
      const [eyNow, ezNow] = evalPol(-d.time * 3.8);
      const exTip = lCx + ezNow * lR * 0.85;
      const eyTip = lCy - eyNow * lR * 0.85;
      this.drawArrow2D(ctx, lCx, lCy, exTip, eyTip, specHex, 2.4);
      // B = e_x × E => By = -Ez, Bz = +Ey
      const bxTip = lCx + eyNow * lR * 0.72;
      const byTip = lCy + ezNow * lR * 0.72;
      this.drawArrow2D(ctx, lCx, lCy, bxTip, byTip, ACCENTS.magnetic.hex, 2.0);
      ctx.fillStyle = specHex;
      drawMathText(ctx, 'E', exTip + 8, eyTip - 4, mono, 11, 'left');
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, 'B', bxTip + 8, byTip + 10, mono, 11, 'left');

      // Right pane: Side projection of E_y(x) and B_z(x) + Intensity S(x)
      const rL = w * 0.52;
      const rR = w - 28;
      const rW = Math.max(120, rR - rL);
      const rCy = h * 0.52;
      const rAmp = Math.min(82, h * 0.24);
      ctx.strokeStyle = t.borderStrong;
      ctx.beginPath();
      ctx.moveTo(rL, rCy);
      ctx.lineTo(rR, rCy);
      ctx.stroke();

      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, 'Seitenprojektion entlang +x (E_y & B_z in Phase)', rL + rW / 2, rCy - rAmp - 24, mono, 10.5, 'center');
      const filtPx = rL + rW * 0.55;
      if (d.hasPolarizer) {
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(filtPx, rCy - rAmp - 12);
        ctx.lineTo(filtPx, rCy + rAmp + 12);
        ctx.stroke();
        ctx.fillStyle = ACCENTS.electric.hex;
        drawMathText(ctx, `Polfilter ${d.polarizerAngleDeg.toFixed(0)}°`, filtPx, rCy - rAmp - 16, monoSm, 9.5, 'center');
      }

      const k = 2.6 + ((750 - d.lambdaNm) / 370) * 2.2;
      ctx.strokeStyle = specHex;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const f = i / 120;
        const x = rL + f * rW;
        const env = d.polMode === 'packet' ? Math.exp(-Math.pow((f - ((d.time * 0.24) % 1)) / 0.14, 2)) : 1;
        const att = d.hasPolarizer && x > filtPx ? Math.sqrt(d.transmittedFrac) : 1;
        const y = rCy - Math.sin(f * Math.PI * k - d.time * 3.8) * rAmp * env * att;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `λ = ${d.lambdaNm.toFixed(0)} nm · E ⊥ B ⊥ S · Transmission I/I₀ = ${(d.transmittedFrac * 100).toFixed(1).replace('.', ',')} %`,
        w / 2,
        h - 18,
        mono,
        10.5,
        'center'
      );
      return;
    }

    // 3) Induction Cooktop & Split Dynamic ICE-3 Eddy-Current Brake
    if (spec.variant === 'iceBrake' && spec.iceBrake) {
      const m = loadScienceMod(() => {
        if (this.lastSpec) this.render(this.lastSpec);
      });
      if (m) m.renderIceBrake2D(ctx, w, h, spec.iceBrake, t);
      return;
    }
    if (spec.variant === 'inductionCooktop' && spec.inductionCooktop) {
      const d = spec.inductionCooktop;
      const cx = w * 0.36;
      const midY = h * 0.56;

      if (d.mode === 'cooktop') {
        // Cutaway schematic: Copper coil -> Ceran plate -> Ferromagnetic pot base with eddy loops
        ctx.fillStyle = 'rgba(76, 168, 224, 0.12)';
        ctx.fillRect(cx - 130, midY - 12, 260, 22);
        ctx.strokeStyle = ACCENTS.magnetic.hex;
        ctx.strokeRect(cx - 130, midY - 12, 260, 22);
        ctx.fillStyle = t.textMuted;
        drawMathText(ctx, 'Glaskeramik (Ceran, Isolator)', cx, midY + 4, monoSm, 9.5, 'center');

        // Copper coil windings below Ceran
        for (let i = -3; i <= 3; i++) {
          if (i === 0) continue;
          ctx.fillStyle = ACCENTS.electric.hex;
          ctx.beginPath();
          ctx.arc(cx + i * 28, midY + 34, 9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = t.textSecondary;
        drawMathText(ctx, `Kupfer-Flachspule (${d.freqKhz} kHz AC)`, cx, midY + 62, monoSm, 10, 'center');

        // Pot bottom & walls above Ceran
        ctx.fillStyle = d.powerW > 400 ? 'rgba(235, 94, 72, 0.32)' : 'rgba(160, 170, 185, 0.22)';
        ctx.fillRect(cx - 102, midY - 46, 204, 30);
        ctx.strokeStyle = t.borderStrong;
        ctx.strokeRect(cx - 102, midY - 46, 204, 30);
        ctx.strokeRect(cx - 102, midY - 118, 204, 72);
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, `${d.materialLabel} (${d.tempC.toFixed(1).replace('.', ',')} °C)`, cx, midY - 82, mono, 10.5, 'center');

        // Animated magnetic flux loops crossing Ceran into pot base
        const dir = Math.sin(d.time * 5) >= 0 ? -1 : 1;
        for (const ox of [-56, 0, 56]) {
          this.drawArrow2D(ctx, cx + ox, midY + 22, cx + ox, midY - 26, ACCENTS.magnetic.hex, 1.8);
          if (d.powerW > 20) {
            ctx.strokeStyle = ACCENTS.electric.hex;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(cx + ox, midY - 31, 18, 6, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.fillStyle = ACCENTS.magnetic.hex;
        drawMathText(ctx, dir > 0 ? 'B(t) ↑↓' : 'B(t) ↓↑', cx + 115, midY - 24, monoSm, 10, 'left');
      } else {
        // ICE eddy-current rail brake schematic
        ctx.fillStyle = 'rgba(130, 145, 165, 0.26)';
        ctx.fillRect(cx - 150, midY + 18, 300, 32);
        ctx.strokeStyle = t.borderStrong;
        ctx.strokeRect(cx - 150, midY + 18, 300, 32);
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, `Stahlschiene (rel. Tempo v = ${d.trainKmh} km/h)`, cx, midY + 38, monoSm, 10, 'center');

        for (let i = 0; i < 4; i++) {
          const px = cx - 90 + i * 60;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(235, 94, 72, 0.35)' : 'rgba(76, 168, 224, 0.35)';
          ctx.fillRect(px - 20, midY - 62, 40, 62);
          ctx.strokeStyle = t.borderStrong;
          ctx.strokeRect(px - 20, midY - 62, 40, 62);
          ctx.fillStyle = t.textPrimary;
          drawMathText(ctx, i % 2 === 0 ? 'N' : 'S', px, midY - 26, mono, 11, 'center');
        }
        this.drawArrow2D(ctx, cx + 100, midY - 82, cx - 20, midY - 82, ACCENTS.lorentz.hex, 2.4);
        ctx.fillStyle = ACCENTS.lorentz.hex;
        drawMathText(ctx, `F_Lenz = ${d.brakingForceKn.toFixed(1).replace('.', ',')} kN`, cx + 40, midY - 92, mono, 10.5, 'center');
      }

      // Right pane: Framed Material Heating Comparison Card
      const bx = w * 0.65;
      const by = 78;
      const bw = Math.max(132, w - bx - 24);
      this.drawPlateCard(ctx, bx - 12, by - 16, bw + 24, 252, t, ACCENTS.electric.hex);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, 'Materialvergleich (Induktion)', bx, by + 4, mono, 10.5, 'left');
      const mats = [
        { name: 'Gusseisen', pct: 1.0, col: ACCENTS.forceEl.hex },
        { name: 'Edelstahl (magn.)', pct: 0.82, col: ACCENTS.electric.hex },
        { name: 'Aluminium', pct: 0.14, col: ACCENTS.magnetic.hex },
        { name: 'Kupfer', pct: 0.1, col: ACCENTS.lorentz.hex },
        { name: 'Glas / Keramik', pct: 0.0, col: ACCENTS.neutral.hex },
      ];
      mats.forEach((item, idx) => {
        const y = by + 22 + idx * 42;
        ctx.fillStyle = t.textSecondary;
        drawMathText(ctx, item.name, bx, y + 10, monoSm, 10, 'left');
        ctx.fillStyle = t.bgCanvas;
        ctx.fillRect(bx, y + 16, bw, 12);
        ctx.fillStyle = item.col;
        ctx.fillRect(bx, y + 16, bw * item.pct, 12);
      });

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        d.mode === 'cooktop'
          ? `Skin-Tiefe δ = ${d.skinDepthMm > 45 ? '∞' : `${d.skinDepthMm.toFixed(2).replace('.', ',')} mm`} · P = ${d.powerW.toFixed(0)} W`
          : `Verschleißfreie Wirbelstrombremse · 7 mm Luftspalt · F_B = ${d.brakingForceKn.toFixed(1).replace('.', ',')} kN`,
        w / 2,
        h - 18,
        mono,
        10.5,
        'center'
      );
      return;
    }

    // 4) Crumple Zone & Airbag — Equal Impulse Area Δp = ∫ F(t) dt comparison
    if (spec.variant === 'crumpleZone' && spec.crumpleZone) {
      const d = spec.crumpleZone;
      const padL = 68;
      const padR = 32;
      const padT = 82;
      const padB = 64;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const v0 = d.v0Kmh / 3.6;
      const rigidDurMs = ((2 * 0.12) / Math.max(0.1, v0)) * 1000;
      const rigidPeakKn = ((d.massKg * v0 * v0) / (2 * 0.12) * (Math.PI / 2)) / 1000;
      const curPeakKn = d.avgForceKn * (Math.PI / 2);
      const tMax = Math.max(120, d.durationMs * 1.25);
      const fMax = Math.max(curPeakKn * 1.35, Math.min(rigidPeakKn * 1.05, 1800));

      const mapX = (ms: number) => padL + (ms / tMax) * plotW;
      const mapY = (kn: number) => padT + plotH - Math.min(1, kn / fMax) * plotH;

      // Axes
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padL, padT);
      ctx.lineTo(padL, padT + plotH);
      ctx.lineTo(padL + plotW, padT + plotH);
      ctx.stroke();

      // 40 g human injury threshold line
      const f40gKn = (d.massKg * 40 * 9.81) / 1000;
      if (f40gKn < fMax) {
        const y40 = mapY(f40gKn);
        ctx.strokeStyle = ACCENTS.forceEl.hex;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(padL, y40);
        ctx.lineTo(padL + plotW, y40);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = ACCENTS.forceEl.hex;
        drawMathText(ctx, `Belastungsgrenze ~40 g (${f40gKn.toFixed(0)} kN)`, padL + plotW - 6, y40 - 6, monoSm, 10, 'right');
      }

      // Shaded rigid pulse (short & extreme peak!)
      ctx.fillStyle = 'rgba(235, 94, 72, 0.14)';
      ctx.beginPath();
      ctx.moveTo(mapX(0), mapY(0));
      for (let i = 0; i <= 50; i++) {
        const ms = (i / 50) * rigidDurMs;
        ctx.lineTo(mapX(ms), mapY(rigidPeakKn * Math.sin((Math.PI * ms) / rigidDurMs)));
      }
      ctx.lineTo(mapX(rigidDurMs), mapY(0));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ACCENTS.forceEl.hex;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Shaded current vehicle + airbag pulse (long Δt & low peak — EXACT SAME AREA Δp!)
      const curCol = d.peakG > 40 ? ACCENTS.electric.hex : ACCENTS.motion.hex;
      ctx.fillStyle = d.peakG > 40 ? 'rgba(229, 160, 36, 0.18)' : 'rgba(62, 184, 133, 0.2)';
      ctx.beginPath();
      ctx.moveTo(mapX(0), mapY(0));
      for (let i = 0; i <= 80; i++) {
        const ms = (i / 80) * d.durationMs;
        ctx.lineTo(mapX(ms), mapY(curPeakKn * Math.sin((Math.PI * ms) / d.durationMs)));
      }
      ctx.lineTo(mapX(d.durationMs), mapY(0));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = curCol;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.fillStyle = curCol;
      drawMathText(
        ctx,
        `Aktuell: Δt = ${d.durationMs.toFixed(0)} ms · ${d.peakG.toFixed(1).replace('.', ',')} g (Fläche = Δp)`,
        mapX(d.durationMs * 0.52),
        Math.max(padT + 22, mapY(curPeakKn) - 10),
        mono,
        10.5,
        'center'
      );
      ctx.fillStyle = ACCENTS.forceEl.hex;
      drawMathText(ctx, `Starr (12 cm): ${rigidDurMs.toFixed(0)} ms`, mapX(rigidDurMs) + 8, padT + 18, monoSm, 10, 'left');

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Identische Fläche = Impulsänderung Δp = m·v₀ = ${(d.impulseNs / 1000).toFixed(1).replace('.', ',')} kN·s · Bremsweg s_eff = ${(d.stopDistM * 100).toFixed(0)} cm`,
        w / 2,
        h - 18,
        mono,
        10.5,
        'center'
      );
      return;
    }

    // 5) GPS Relativity — SRT (<0), ART (>0), and Net daily clock drift vs. Orbit Altitude
    if (spec.variant === 'gpsRelativity' && spec.gpsRelativity) {
      const d = spec.gpsRelativity;
      const padL = 68;
      const padR = 32;
      const padT = 76;
      const padB = 64;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const mapX = (hKm: number) => padL + (hKm / 36000) * plotW;
      const mapY = (us: number) => padT + ((55 - us) / 88) * plotH;

      // Zero line
      const y0 = mapY(0);
      ctx.strokeStyle = t.borderStrong;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(padL, y0);
      ctx.lineTo(padL + plotW, y0);
      ctx.moveTo(padL, padT);
      ctx.lineTo(padL, padT + plotH);
      ctx.stroke();

      const M_E = 5.9722e24;
      const R_E = 6.371e6;
      const G_C = 6.6743e-11;
      const C = 299792458;
      const drawCurve = (color: string, fn: (hKm: number) => number, dashed = false) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = dashed ? 1.6 : 2.5;
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const hKm = 200 + (i / 90) * 35800;
          const r = R_E + hKm * 1000;
          const x = mapX(hKm);
          const y = mapY(fn(r));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      };

      const srtFn = (r: number) => -86400 * ((G_C * M_E) / (2 * r * C * C)) * 1e6;
      const artFn = (r: number) => 86400 * ((G_C * M_E) / (C * C)) * (1 / R_E - 1 / r) * 1e6;
      drawCurve(ACCENTS.magnetic.hex, srtFn, true);
      drawCurve(ACCENTS.lorentz.hex, artFn, true);
      drawCurve(ACCENTS.electric.hex, (r) => srtFn(r) + artFn(r), false);

      // Mark key reference orbits: ISS (400 km), Zero Crossover (3185 km), GPS (20 200 km), GEO (35 786 km)
      const marks: Array<{ hKm: number; lbl: string; yOff: number; align: CanvasTextAlign }> = [
        { hKm: 400, lbl: 'ISS', yOff: 14, align: 'left' },
        { hKm: 3185, lbl: 'SRT = ART (3 185 km)', yOff: 28, align: 'left' },
        { hKm: 20200, lbl: 'GPS (20 200 km)', yOff: 14, align: 'center' },
        { hKm: 35786, lbl: 'GEO', yOff: 14, align: 'right' },
      ];
      for (const m of marks) {
        const mx = mapX(m.hKm);
        ctx.strokeStyle = t.borderHairline;
        ctx.beginPath();
        ctx.moveTo(mx, padT);
        ctx.lineTo(mx, padT + plotH);
        ctx.stroke();
        ctx.fillStyle = t.textMuted;
        drawMathText(ctx, m.lbl, mx, padT + plotH + m.yOff, monoSm, 9.5, m.align);
      }

      // Active orbit cursor dot
      const cx = mapX(d.altitudeKm);
      const cy = mapY(d.netUsDay);
      ctx.fillStyle = ACCENTS.electric.hex;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      drawMathText(ctx, `${d.netUsDay >= 0 ? '+' : ''}${d.netUsDay.toFixed(1).replace('.', ',')} µs/d`, cx + 10, cy - 8, mono, 10.5, 'left');

      ctx.fillStyle = ACCENTS.lorentz.hex;
      drawMathText(ctx, 'ART (Gravitation, +)', padL + 12, padT + 14, monoSm, 10, 'left');
      ctx.fillStyle = ACCENTS.electric.hex;
      drawMathText(ctx, 'Netto = ART + SRT', padL + 160, padT + 14, monoSm, 10, 'left');
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, 'SRT (Tempo, −)', padL + 12, padT + plotH - 12, monoSm, 10, 'left');

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        `Ohne Korrektur: Δs = c · |Δt| = ${d.driftKmDay.toFixed(2).replace('.', ',')} km/Tag · Korrektur: ${d.correctionOn ? 'AKTIV (~3 m Genauigkeit)' : 'AUS'}`,
        w / 2,
        h - 18,
        mono,
        10.5,
        'center'
      );
      return;
    }

    // 6) Solar Cell & LED — Semiconductor Energy Band Diagram (E_V, E_g, E_C) + Thermalization/Emission
    if (spec.variant === 'solarLed' && spec.solarLed) {
      const d = spec.solarLed;
      const specHex = wavelengthToHex(Math.max(390, Math.min(730, d.lambdaNm)));
      const bLeft = 64;
      const bRight = w * 0.56;
      const bw = bRight - bLeft;
      const topC = 92;
      const gapPx = Math.min(148, Math.max(58, d.bandgapEv * 42));
      const botC = topC + 54;
      const topV = botC + gapPx;
      const botV = topV + 54;

      // Conduction band E_C
      ctx.fillStyle = 'rgba(76, 168, 224, 0.16)';
      ctx.fillRect(bLeft, topC, bw, botC - topC);
      ctx.strokeStyle = ACCENTS.magnetic.hex;
      ctx.strokeRect(bLeft, topC, bw, botC - topC);
      ctx.fillStyle = ACCENTS.magnetic.hex;
      drawMathText(ctx, 'Leitungsband E_C', bLeft + 10, topC + 20, mono, 10.5, 'left');

      // Valence band E_V
      ctx.fillStyle = 'rgba(235, 94, 72, 0.16)';
      ctx.fillRect(bLeft, topV, bw, botV - topV);
      ctx.strokeStyle = ACCENTS.forceEl.hex;
      ctx.strokeRect(bLeft, topV, bw, botV - topV);
      ctx.fillStyle = ACCENTS.forceEl.hex;
      drawMathText(ctx, 'Valenzband E_V', bLeft + 10, topV + 22, mono, 10.5, 'left');

      // Bandgap Fermi-level dashed reference & animated charge carriers (band-precise!)
      const fermiY = (botC + topV) * 0.5;
      ctx.strokeStyle = t.borderStrong;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(bLeft, fermiY);
      ctx.lineTo(bRight, fermiY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, 'Fermi-Niveau E_F', bRight - 8, fermiY - 5, monoSm, 9.2, 'right');

      // Animated valence electrons & conduction carriers
      for (let i = 0; i < 5; i++) {
        const ex = bLeft + 26 + ((i * 58 + d.time * 18) % Math.max(80, bw - 52));
        ctx.fillStyle = ACCENTS.forceEl.hex;
        ctx.beginPath();
        ctx.arc(ex, topV + 34, 4, 0, Math.PI * 2);
        ctx.fill();
        if (d.currentMa > 0.5) {
          ctx.fillStyle = ACCENTS.magnetic.hex;
          ctx.beginPath();
          ctx.arc(bRight - (ex - bLeft), botC - 16, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Bandgap double arrow (placed cleanly above E_F so it never touches right transition label!)
      const gx = bLeft + bw * 0.16;
      this.drawArrow2D(ctx, gx, topV - 2, gx, botC + 2, t.textSecondary, 1.5);
      this.drawArrow2D(ctx, gx, botC + 2, gx, topV - 2, t.textSecondary, 1.5);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, `E_g = ${d.bandgapEv.toFixed(2).replace('.', ',')} eV`, gx + 10, fermiY - 12, mono, 10.5, 'left');

      // Transition arrow (Solar excitation up OR LED recombination down — label placed below E_F!)
      const tx = bLeft + bw * 0.78;
      if (d.deviceMode === 'solar') {
        const absorbed = d.photonEv >= d.bandgapEv;
        const liftPx = Math.min(gapPx + 42, (d.photonEv / Math.max(0.5, d.bandgapEv)) * gapPx);
        if (absorbed) {
          this.drawArrow2D(ctx, tx, topV + 14, tx, topV - liftPx, specHex, 2.5);
          ctx.fillStyle = specHex;
          drawMathText(ctx, `h·f = ${d.photonEv.toFixed(2).replace('.', ',')} eV`, tx - 10, fermiY + 20, monoSm, 10, 'right');
          if (d.photonEv > d.bandgapEv + 0.08) {
            this.drawArrow2D(ctx, tx + 24, topV - liftPx, tx + 24, botC - 4, ACCENTS.forceEl.hex, 1.6);
            ctx.fillStyle = ACCENTS.forceEl.hex;
            drawMathText(ctx, 'Wärme', tx + 30, topC + 36, monoSm, 9.5, 'left');
          }
        } else {
          ctx.strokeStyle = specHex;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(tx - 40, fermiY + 18);
          ctx.lineTo(tx + 45, fermiY + 18);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = specHex;
          drawMathText(ctx, 'h·f < E_g (Transmission!)', tx, fermiY + 32, monoSm, 10, 'center');
        }
      } else {
        const emitting = d.currentMa > 0.5;
        if (emitting) {
          this.drawArrow2D(ctx, tx, botC - 6, tx, topV + 6, specHex, 2.6);
          ctx.fillStyle = specHex;
          drawMathText(ctx, `Rekombination → λ = ${d.lambdaNm.toFixed(0)} nm`, tx - 10, fermiY + 20, monoSm, 10, 'right');
        } else {
          ctx.fillStyle = t.textMuted;
          drawMathText(ctx, `U_F < U_S (${d.thresholdV.toFixed(2).replace('.', ',')} V)`, tx - 10, fermiY + 20, monoSm, 10, 'right');
        }
      }

      // Right framed technical readout card with exact Planck equation & spectral bar
      const rx = w * 0.61;
      const rw = Math.max(180, w - rx - 24);
      this.drawPlateCard(ctx, rx - 12, 82, rw + 12, 206, t, specHex);
      ctx.fillStyle = t.textPrimary;
      drawMathText(ctx, d.materialLabel, rx, 108, titleFont, 12, 'left');
      ctx.fillStyle = t.textSecondary;
      drawMathText(ctx, `Bandlücke: E_g = ${d.bandgapEv.toFixed(2).replace('.', ',')} eV`, rx, 138, mono, 11, 'left');
      drawMathText(ctx, `Schwelle: U_S ≈ E_g / e = ${d.thresholdV.toFixed(2).replace('.', ',')} V`, rx, 164, mono, 11, 'left');
      drawMathText(ctx, `Photon: λ = ${d.lambdaNm.toFixed(0)} nm (${d.photonEv.toFixed(2).replace('.', ',')} eV)`, rx, 190, mono, 11, 'left');
      drawMathText(ctx, `Strom: I = ${d.currentMa.toFixed(1).replace('.', ',')} mA`, rx, 216, mono, 11, 'left');
      ctx.fillStyle = specHex;
      ctx.fillRect(rx, 240, 100, 18);
      ctx.strokeStyle = t.borderStrong;
      ctx.strokeRect(rx + 0.5, 240.5, 99, 17);
      ctx.fillStyle = t.textMuted;
      drawMathText(ctx, 'Spektralfarbe', rx + 110, 253, monoSm, 10, 'left');

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        'Quantenbedingung: e · U_S ≈ E_g = h · c / λ (Schulversuch zur Bestimmung von h mit LEDs)',
        w / 2,
        h - 18,
        mono,
        10.5,
        'center'
      );
      return;
    }

    // 7) PET Coincidence Reconstruction (LORs) & MRT Larmor Resonance
    if (spec.variant === 'mriPet' && spec.mriPet) {
      const d = spec.mriPet;
      if (d.modality === 'pet') {
        const cx = w * 0.42;
        const cy = h * 0.52;
        const r = Math.min(w * 0.25, h * 0.34);

        // 16 detector crystals around ring
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2;
          const x = cx + Math.cos(ang) * r;
          const y = cy + Math.sin(ang) * r;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ang);
          ctx.fillStyle = t.bgElevated;
          ctx.strokeStyle = t.borderStrong;
          ctx.fillRect(-10, -14, 20, 28);
          ctx.strokeRect(-10, -14, 20, 28);
          ctx.restore();
        }

        // Patient bore phantom
        ctx.strokeStyle = t.borderHairline;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
        ctx.stroke();

        // Intersecting Lines of Response (LORs) through exact hotspot!
        const hx = cx + d.hotspotX * r * 0.72;
        const hy = cy - d.hotspotZ * r * 0.72;
        for (const ang of d.lorAngles) {
          const dx = Math.cos(ang);
          const dy = Math.sin(ang);
          const rx0 = hx - cx;
          const ry0 = hy - cy;
          const b = rx0 * dx + ry0 * dy;
          const c = rx0 * rx0 + ry0 * ry0 - r * r;
          const disc = Math.sqrt(Math.max(1, b * b - c));
          ctx.strokeStyle = 'rgba(229, 160, 36, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(hx + (-b - disc) * dx, hy + (-b - disc) * dy);
          ctx.lineTo(hx + (-b + disc) * dx, hy + (-b + disc) * dy);
          ctx.stroke();
        }

        ctx.fillStyle = ACCENTS.forceEl.hex;
        ctx.beginPath();
        ctx.arc(hx, hy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        drawMathText(ctx, '¹⁸F-Tracer', hx + 10, hy - 8, monoSm, 10, 'left');

        // Right framed PET legend card
        const lx = w * 0.69;
        const lw = Math.max(175, w - lx - 24);
        this.drawPlateCard(ctx, lx - 12, 86, lw + 12, 176, t, ACCENTS.electric.hex);
        ctx.fillStyle = t.textPrimary;
        drawMathText(ctx, 'PET-Rekonstruktion', lx, 110, titleFont, 12, 'left');
        ctx.fillStyle = t.textSecondary;
        drawMathText(ctx, 'e⁺ + e⁻ → 2 γ (je 511 keV)', lx, 142, mono, 10.5, 'left');
        drawMathText(ctx, 'Winkel: exakt 180°', lx, 166, mono, 10.5, 'left');
        drawMathText(ctx, `Flugzeit Δt = ${d.tofPs.toFixed(0)} ps`, lx, 190, mono, 10.5, 'left');
        drawMathText(ctx, 'Schnittpunkt der LORs', lx, 214, mono, 10.5, 'left');
        drawMathText(ctx, '= exakter Tumor-Ort!', lx, 234, mono, 10.5, 'left');
      } else {
        // MRT Larmor resonance curve
        const padL = 64;
        const padR = 32;
        const padT = 82;
        const padB = 64;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;
        const fMin = Math.max(10, d.larmorMhz - 35);
        const fMax = d.larmorMhz + 35;
        const mapX = (f: number) => padL + ((f - fMin) / (fMax - fMin)) * plotW;
        const mapY = (s: number) => padT + (1 - s) * plotH;

        ctx.strokeStyle = t.borderStrong;
        ctx.beginPath();
        ctx.moveTo(padL, padT);
        ctx.lineTo(padL, padT + plotH);
        ctx.lineTo(padL + plotW, padT + plotH);
        ctx.stroke();

        ctx.strokeStyle = ACCENTS.motion.hex;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const f = fMin + (i / 120) * (fMax - fMin);
          const sig = 1 / (1 + Math.pow((f - d.larmorMhz) / 2.2, 2));
          if (i === 0) ctx.moveTo(mapX(f), mapY(sig));
          else ctx.lineTo(mapX(f), mapY(sig));
        }
        ctx.stroke();

        // Active RF transmitter cursor
        const rfX = Math.max(padL, Math.min(padL + plotW, mapX(d.rfMhz)));
        ctx.strokeStyle = ACCENTS.electric.hex;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(rfX, padT);
        ctx.lineTo(rfX, padT + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = ACCENTS.motion.hex;
        drawMathText(ctx, `f_L = ${d.larmorMhz.toFixed(2).replace('.', ',')} MHz`, mapX(d.larmorMhz), padT - 10, mono, 11, 'center');
        ctx.fillStyle = ACCENTS.electric.hex;
        drawMathText(ctx, `HF-Sender: ${d.rfMhz.toFixed(1).replace('.', ',')} MHz (${(d.resonanceScore * 100).toFixed(0)} %)`, rfX, padT + plotH + 18, monoSm, 10, 'center');
      }

      ctx.fillStyle = t.textSecondary;
      drawMathText(
        ctx,
        d.modality === 'pet'
          ? 'Positronen-Emissions-Tomographie: Angewandte Paarvernichtung E = m_e·c² = 511 keV'
          : `Magnetresonanztomographie: ¹H-Larmorfrequenz f_L = 42,58 MHz/T · ${d.b0Tesla.toFixed(1).replace('.', ',')} T (strahlungsfrei)`,
        w / 2,
        h - 18,
        mono,
        10.5,
        'center'
      );
    }
  }
}
