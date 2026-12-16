import { getAccentHex, THEMES } from '../design/tokens';
import { EXPERIMENT_BY_ID } from '../physics/curriculum/catalog';
import {
  applyMeasurementNoise,
  computeRegression,
  evaluateCodataCheck,
  type AxisTransform,
  type DataPointRow,
  type FitModelKind,
  type RegressionResult,
} from '../physics/regression';
import { loadExperimentRuntime } from '../physics/simulations/registry';
import type { ExperimentSnapshot } from '../physics/simulations/types';
import { store } from '../state/store';
import { escapeAttr, setSafeHtml } from './domSafe';
import { katexToHtml } from './katexHelper';

export type { AxisTransform, DataPointRow, FitModelKind };

interface FitSession {
  xLabel: string;
  yLabel: string;
  xTransform: AxisTransform;
  yTransform: AxisTransform;
  fitModel: FitModelKind;
  noiseOn: boolean;
  noiseRelPct: number;
  noiseSeed: number;
  sweepParamKey: string;
  sweepBusy: boolean;
  rows: DataPointRow[];
  importError: string;
}

const STORAGE_KEY = 'physik-lab-meas-v2';
const sessionsByExp = new Map<string, FitSession>();
let storageLoaded = false;

interface PersistedSession {
  xLabel: string;
  yLabel: string;
  xTransform: AxisTransform;
  yTransform: AxisTransform;
  fitModel: FitModelKind;
  noiseOn: boolean;
  noiseRelPct: number;
  rows: DataPointRow[];
}

function loadPersistedSessions(): void {
  if (storageLoaded) return;
  storageLoaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, PersistedSession>;
    if (!parsed || typeof parsed !== 'object') return;
    for (const [expId, p] of Object.entries(parsed)) {
      if (!p || !Array.isArray(p.rows)) continue;
      sessionsByExp.set(expId, {
        xLabel: typeof p.xLabel === 'string' ? p.xLabel : 'x',
        yLabel: typeof p.yLabel === 'string' ? p.yLabel : 'y',
        xTransform: p.xTransform ?? 'id',
        yTransform: p.yTransform ?? 'id',
        fitModel: p.fitModel ?? 'linear',
        noiseOn: Boolean(p.noiseOn),
        noiseRelPct: typeof p.noiseRelPct === 'number' ? p.noiseRelPct : 2,
        noiseSeed: 1,
        sweepParamKey: '',
        sweepBusy: false,
        rows: p.rows.filter((r) => r && Number.isFinite(r.x) && Number.isFinite(r.y)).slice(0, 200),
        importError: '',
      });
    }
  } catch {
    // Ignore unavailable or malformed localStorage
  }
}

function persistSessions(): void {
  try {
    const out: Record<string, PersistedSession> = {};
    for (const [expId, s] of sessionsByExp.entries()) {
      if (s.rows.length === 0) continue;
      out[expId] = {
        xLabel: s.xLabel,
        yLabel: s.yLabel,
        xTransform: s.xTransform,
        yTransform: s.yTransform,
        fitModel: s.fitModel,
        noiseOn: s.noiseOn,
        noiseRelPct: s.noiseRelPct,
        rows: s.rows.slice(0, 200),
      };
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(out));
  } catch {
    // Quota or private mode
  }
}

function getSession(expId: string, snap?: ExperimentSnapshot): FitSession {
  loadPersistedSessions();
  let s = sessionsByExp.get(expId);
  if (!s) {
    const spec = EXPERIMENT_BY_ID[expId];
    const firstRange = spec?.params.find((p) => p.kind === 'range')?.key ?? '';
    s = {
      xLabel: snap?.plot.xLabel || 'x',
      yLabel: snap?.plot.yLabel || 'y',
      xTransform: 'id',
      yTransform: 'id',
      fitModel: 'linear',
      noiseOn: false,
      noiseRelPct: 2,
      noiseSeed: 1,
      sweepParamKey: firstRange,
      sweepBusy: false,
      rows: [],
      importError: '',
    };
    sessionsByExp.set(expId, s);
  } else if (!s.sweepParamKey) {
    const spec = EXPERIMENT_BY_ID[expId];
    s.sweepParamKey = spec?.params.find((p) => p.kind === 'range')?.key ?? '';
  }
  return s;
}

/** Appends a single measured point directly from an interactive oscilloscope click. */
export function addMeasurementPoint(expId: string, x: number, y: number, xLabel?: string, yLabel?: string): void {
  const s = getSession(expId);
  if (s.rows.length === 0) {
    if (xLabel) s.xLabel = xLabel;
    if (yLabel) s.yLabel = yLabel;
  }
  s.rows.push(maybeNoisyRow(s, x, y));
  persistSessions();
}

/** Exposes current measurement rows & fit settings to the 1-Click Protocol Exporter. */
export function getMeasurementSessionData(expId: string): {
  xLabel: string;
  yLabel: string;
  xTransform: AxisTransform;
  yTransform: AxisTransform;
  fitModel: FitModelKind;
  rows: DataPointRow[];
} {
  const s = getSession(expId);
  return {
    xLabel: s.xLabel,
    yLabel: s.yLabel,
    xTransform: s.xTransform,
    yTransform: s.yTransform,
    fitModel: s.fitModel,
    rows: s.rows.map((r) => ({ ...r })),
  };
}

/** Legacy helper kept for backward compatibility with older unit tests. */
export function computeLinearRegression(
  rows: DataPointRow[],
  xTf: AxisTransform,
  yTf: AxisTransform
): RegressionResult | null {
  return computeRegression(rows, xTf, yTf, 'linear');
}

function parseReadoutNumeric(valStr: string): number | null {
  const cleaned = valStr
    .replace(/\$/g, '')
    .replace(/,/g, '.')
    .replace(/·10\^\{?(-?\d+)\}?/g, 'e$1')
    .replace(/\\cdot\s*10\^\{?(-?\d+)\}?/g, 'e$1');
  const m = cleaned.match(/[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

function extractLivePoint(snap: ExperimentSnapshot): DataPointRow {
  const primary = snap.plot.series[0];
  if (primary && primary.points.length > 0) {
    if (typeof snap.plot.cursorX === 'number' && Number.isFinite(snap.plot.cursorX)) {
      const cx = snap.plot.cursorX;
      let best = primary.points[0];
      let bestD = Infinity;
      for (const p of primary.points) {
        const d = Math.abs(p[0] - cx);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      return { x: best[0], y: best[1] };
    }
    const last = primary.points[primary.points.length - 1];
    return { x: last[0], y: last[1] };
  }
  const firstNum = parseReadoutNumeric(snap.readouts[0]?.value ?? '0');
  return { x: snap.time, y: firstNum ?? 0 };
}

function extractSweepY(snap: ExperimentSnapshot): { value: number; label: string } | null {
  for (const r of snap.readouts) {
    const v = parseReadoutNumeric(r.value);
    if (v !== null) {
      const cleanLbl = r.label.replace(/\$/g, '').trim();
      return { value: v, label: r.unit ? `${cleanLbl} [${r.unit}]` : cleanLbl };
    }
  }
  const primary = snap.plot.series[0];
  if (primary && primary.points.length > 0) {
    const last = primary.points[primary.points.length - 1];
    return { value: last[1], label: snap.plot.yLabel || 'y' };
  }
  return null;
}

function maybeNoisyRow(sess: FitSession, x: number, y: number): DataPointRow {
  if (!sess.noiseOn) return { x, y };
  sess.noiseSeed += 1;
  const rel = Math.max(0.002, sess.noiseRelPct / 100);
  const mag = Math.max(Math.abs(y), 1e-3);
  const digitStep = Math.pow(10, Math.floor(Math.log10(mag)) - 3);
  return applyMeasurementNoise(x, y, rel, digitStep, sess.noiseSeed * 7919);
}

function parseCsvRows(raw: string): DataPointRow[] {
  const out: DataPointRow[] = [];
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    const parts = line.includes(';')
      ? line.split(';').map((s) => s.trim().replace(',', '.'))
      : line.split(/[,\t]+/).map((s) => s.trim());
    if (parts.length < 2) continue;
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      const dx = parts[2] !== undefined && Number.isFinite(Number(parts[2])) ? Math.abs(Number(parts[2])) : undefined;
      const dy = parts[3] !== undefined && Number.isFinite(Number(parts[3])) ? Math.abs(Number(parts[3])) : undefined;
      out.push({ x, y, dx, dy });
    }
  }
  return out;
}

const TF_OPTIONS: Array<{ id: AxisTransform; label: string }> = [
  { id: 'id', label: 'Linear (u)' },
  { id: 'sq', label: 'Quadrat (u²)' },
  { id: 'sqrt', label: 'Wurzel (√u)' },
  { id: 'inv', label: 'Reziprok (1/u)' },
  { id: 'inv2', label: '1/u²' },
  { id: 'ln', label: 'Logarithmus (ln u)' },
];

const MODEL_OPTIONS: Array<{ id: FitModelKind; label: string }> = [
  { id: 'linear', label: 'Linear (Y = m·X + b)' },
  { id: 'quadratic', label: 'Quadratisch (a·x² + b·x + c)' },
  { id: 'power', label: 'Potenzgesetz (a·x^b)' },
  { id: 'exponential', label: 'Exponentiell (a·e^(b·x))' },
];

function drawFitPreview(
  canvas: HTMLCanvasElement,
  fit: RegressionResult | null,
  rows: DataPointRow[],
  xLbl: string,
  yLbl: string,
  xTf: AxisTransform,
  yTf: AxisTransform
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(220, Math.floor(rect.width));
  const h = Math.max(132, Math.floor(rect.height));
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const theme = store.get().theme;
  const t = THEMES[theme];

  ctx.fillStyle = t.bgCanvas;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = t.borderHairline;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

  if (!fit || fit.points.length < 2) {
    ctx.fillStyle = t.textMuted;
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Mindestens 2 Messpunkte (oder 8× Auto-Sweep)', w / 2, h / 2);
    return;
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of fit.points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const dx = Math.max(1e-6, maxX - minX);
  const dy = Math.max(1e-6, maxY - minY);
  const x0 = minX - dx * 0.08;
  const x1 = maxX + dx * 0.08;
  const y0 = minY - dy * 0.14;
  const y1 = maxY + dy * 0.14;

  const padL = 44;
  const padR = 12;
  const padT = 14;
  const padB = 22;
  const mapX = (v: number) => padL + ((v - x0) / (x1 - x0)) * (w - padL - padR);
  const mapY = (v: number) => h - padB - ((v - y0) / (y1 - y0)) * (h - padT - padB);

  // Grid hairlines
  ctx.strokeStyle = t.borderHairline;
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const gy = padT + ((h - padT - padB) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(padL, gy);
    ctx.lineTo(w - padR, gy);
    ctx.stroke();
  }

  // Smooth fitted curve (works for linear, quadratic, power & exponential!)
  ctx.strokeStyle = getAccentHex('electric', theme);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  const samples = 64;
  let started = false;
  for (let i = 0; i <= samples; i++) {
    const sx = x0 + (i / samples) * (x1 - x0);
    const sy = fit.evalAt(sx);
    if (!Number.isFinite(sy)) continue;
    const px = mapX(sx);
    const py = mapY(sy);
    if (py < padT - 30 || py > h - padB + 30) {
      started = false;
      continue;
    }
    if (!started) {
      ctx.moveTo(px, py);
      started = true;
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.stroke();

  // Error bars (when dx/dy are present & axis is linear or untransformed)
  const canDrawErrBars = fit.model !== 'linear' || (xTf === 'id' && yTf === 'id');
  if (canDrawErrBars) {
    ctx.strokeStyle = t.textMuted;
    ctx.lineWidth = 1;
    for (let i = 0; i < Math.min(rows.length, fit.points.length); i++) {
      const r = rows[i];
      const [pxVal, pyVal] = fit.points[i];
      const cx = mapX(pxVal);
      const cy = mapY(pyVal);
      if (r.dy && r.dy > 0) {
        const yTop = mapY(pyVal + r.dy);
        const yBot = mapY(pyVal - r.dy);
        ctx.beginPath();
        ctx.moveTo(cx, yTop);
        ctx.lineTo(cx, yBot);
        ctx.moveTo(cx - 2.5, yTop);
        ctx.lineTo(cx + 2.5, yTop);
        ctx.moveTo(cx - 2.5, yBot);
        ctx.lineTo(cx + 2.5, yBot);
        ctx.stroke();
      }
      if (r.dx && r.dx > 0) {
        const xL = mapX(pxVal - r.dx);
        const xR = mapX(pxVal + r.dx);
        ctx.beginPath();
        ctx.moveTo(xL, cy);
        ctx.lineTo(xR, cy);
        ctx.stroke();
      }
    }
  }

  // Measured points
  ctx.fillStyle = getAccentHex('motion', theme);
  for (const [x, y] of fit.points) {
    ctx.beginPath();
    ctx.arc(mapX(x), mapY(y), 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = t.textMuted;
  ctx.font = '400 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(xLbl, padL + (w - padL - padR) * 0.5, h - 6);
  ctx.textAlign = 'left';
  ctx.fillText(yLbl, padL + 4, 11);
}

function drawResidualPlot(canvas: HTMLCanvasElement, fit: RegressionResult | null): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(220, Math.floor(rect.width));
  const h = Math.max(76, Math.floor(rect.height));
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const theme = store.get().theme;
  const t = THEMES[theme];

  ctx.fillStyle = t.bgCanvas;
  ctx.fillRect(0, 0, w, h);

  if (!fit || fit.residuals.length < 2) {
    ctx.fillStyle = t.textMuted;
    ctx.font = '400 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Residuen r_i = y_i − ŷ_i', w / 2, h / 2 + 3);
    return;
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let maxAbsR = 0;
  for (const [x, r] of fit.residuals) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (Math.abs(r) > maxAbsR) maxAbsR = Math.abs(r);
  }
  const dx = Math.max(1e-6, maxX - minX);
  const rLim = Math.max(1e-6, maxAbsR * 1.25);
  const padL = 44;
  const padR = 12;
  const padT = 14;
  const padB = 10;
  const midY = padT + (h - padT - padB) * 0.5;
  const mapX = (x: number) => padL + ((x - (minX - dx * 0.08)) / (dx * 1.16)) * (w - padL - padR);
  const mapR = (r: number) => midY - (r / rLim) * ((h - padT - padB) * 0.46);

  // Zero baseline
  ctx.strokeStyle = t.borderStrong;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, midY);
  ctx.lineTo(w - padR, midY);
  ctx.stroke();

  // Residual stems & dots
  const col = getAccentHex('forceEl', theme);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 1.2;
  for (const [x, r] of fit.residuals) {
    const px = mapX(x);
    const py = mapR(r);
    ctx.beginPath();
    ctx.moveTo(px, midY);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = t.textMuted;
  ctx.font = '400 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Residuen r_i = y_i − ŷ_i', padL + 4, 10);
  ctx.textAlign = 'right';
  ctx.fillText(`±${maxAbsR.toPrecision(2).replace('.', ',')}`, padL - 4, padT + 4);
}

/**
 * Messlabor 2.0: Persistent measurement table, optional Gaussian noise,
 * 8-point Auto-Sweep, Linear/Quadratic/Power/Exponential fits with OLS σ_m/σ_b,
 * residual plot, CODATA comparison, CSV + JSON import/export & Protocol export.
 */
export function renderMeasurementLabPanel(
  container: HTMLElement,
  snap: ExperimentSnapshot,
  onRerender: () => void,
  onOpenExport?: () => void
): void {
  const sess = getSession(snap.experimentId, snap);
  const spec = EXPERIMENT_BY_ID[snap.experimentId];
  const rangeParams = (spec?.params ?? []).filter((p) => p.kind === 'range');
  if (rangeParams.length > 0 && !rangeParams.some((p) => p.key === sess.sweepParamKey)) {
    sess.sweepParamKey = rangeParams[0].key;
  }

  const live = extractLivePoint(snap);
  const fit = computeRegression(sess.rows, sess.xTransform, sess.yTransform, sess.fitModel);
  const codata = evaluateCodataCheck(snap.experimentId, fit);

  const fmt = (n: number) => {
    if (!Number.isFinite(n)) return '–';
    const abs = Math.abs(n);
    if (abs >= 1e4 || (abs > 0 && abs < 1e-3)) return n.toExponential(2).replace('.', ',');
    return (abs >= 100 ? n.toFixed(1) : abs >= 1 ? n.toFixed(3) : n.toPrecision(3)).replace('.', ',');
  };

  const p1Name = sess.fitModel === 'linear' ? 'Steigung m' : 'Koeffizient a';
  const p2Name =
    sess.fitModel === 'linear'
      ? 'Abschnitt b'
      : sess.fitModel === 'quadratic'
        ? 'Linear b'
        : sess.fitModel === 'power'
          ? 'Exponent b'
          : 'Rate b';

  setSafeHtml(
    container,
    `
    <div class="card">
      <div class="card-label">Messwerte erfassen · Messlabor 2.0</div>
      <div class="measure-actions-row">
        <button class="icon-btn primary" id="btn-meas-capture">+ Messpunkt (${fmt(live.x)} | ${fmt(live.y)})</button>
        <button class="icon-btn" id="btn-meas-sample" title="8 Stützstellen direkt aus aktuellem Graph übernehmen">Aus Graph</button>
      </div>

      ${
        rangeParams.length > 0
          ? `<div class="measure-actions-row" style="margin-top:4px;">
              <select class="lab-select" id="sel-meas-sweep" aria-label="Sweep-Parameter wählen" style="flex:1;min-width:0;">
                ${rangeParams
                  .map(
                    (p) =>
                      `<option value="${escapeAttr(p.key)}" ${sess.sweepParamKey === p.key ? 'selected' : ''}>${escapeAttr(p.label.replace(/\$/g, ''))}${p.unit ? ` [${escapeAttr(p.unit)}]` : ''}</option>`
                  )
                  .join('')}
              </select>
              <button class="icon-btn" id="btn-meas-sweep" ${sess.sweepBusy ? 'disabled' : ''} title="Variiert den Parameter automatisch über 8 Messpunkte">${sess.sweepBusy ? 'Misst …' : '8× Auto-Sweep'}</button>
            </div>`
          : ''
      }

      <div class="measure-actions-row" style="margin-top:4px;align-items:center;">
        <label class="toggle-label" style="font-size:11.5px;margin:0;">
          <input type="checkbox" id="chk-meas-noise" ${sess.noiseOn ? 'checked' : ''} />
          <span>Messrauschen (Gauß)</span>
        </label>
        ${
          sess.noiseOn
            ? `<select class="lab-select" id="sel-meas-noise" style="width:76px;" aria-label="Rauschstärke">
                <option value="1" ${sess.noiseRelPct === 1 ? 'selected' : ''}>±1 %</option>
                <option value="2" ${sess.noiseRelPct === 2 ? 'selected' : ''}>±2 %</option>
                <option value="5" ${sess.noiseRelPct === 5 ? 'selected' : ''}>±5 %</option>
              </select>`
            : ''
        }
      </div>

      <div class="measure-actions-row" style="margin-top:4px;flex-wrap:wrap;">
        <button class="icon-btn" id="btn-meas-export">CSV</button>
        <label class="icon-btn measure-import-lbl">
          CSV Import
          <input type="file" id="inp-meas-import" accept=".csv,.txt" style="display:none;" />
        </label>
        <button class="icon-btn" id="btn-meas-json-exp">JSON</button>
        <label class="icon-btn measure-import-lbl">
          JSON Import
          <input type="file" id="inp-meas-json-imp" accept=".json" style="display:none;" />
        </label>
        ${onOpenExport ? '<button class="icon-btn" id="btn-meas-protocol">Protokoll</button>' : ''}
        <button class="icon-btn" id="btn-meas-clear">Leeren</button>
      </div>
      ${sess.importError ? `<div class="measure-err">${escapeAttr(sess.importError)}</div>` : ''}
    </div>

    <div class="card">
      <div class="card-label">Regression, Linearisierung &amp; Residuen</div>
      <label class="measure-tf-field" style="margin-bottom:6px;">
        <span>Fit-Modell</span>
        <select class="lab-select" id="sel-meas-model">
          ${MODEL_OPTIONS.map((o) => `<option value="${o.id}" ${sess.fitModel === o.id ? 'selected' : ''}>${o.label}</option>`).join('')}
        </select>
      </label>

      ${
        sess.fitModel === 'linear'
          ? `<div class="measure-tf-grid">
              <label class="measure-tf-field">
                <span>X-Achse (${escapeAttr(sess.xLabel)})</span>
                <select class="lab-select" id="sel-meas-xtf">
                  ${TF_OPTIONS.map((o) => `<option value="${o.id}" ${sess.xTransform === o.id ? 'selected' : ''}>${o.label}</option>`).join('')}
                </select>
              </label>
              <label class="measure-tf-field">
                <span>Y-Achse (${escapeAttr(sess.yLabel)})</span>
                <select class="lab-select" id="sel-meas-ytf">
                  ${TF_OPTIONS.map((o) => `<option value="${o.id}" ${sess.yTransform === o.id ? 'selected' : ''}>${o.label}</option>`).join('')}
                </select>
              </label>
            </div>`
          : ''
      }

      <div class="measure-canvas-wrap">
        <canvas id="measure-fit-canvas"></canvas>
      </div>
      <canvas class="measure-residual-canvas" id="measure-residual-canvas"></canvas>

      ${
        fit
          ? `<div class="measure-fit-summary">
              <div><span>${p1Name}</span><strong>${fmt(fit.slope)} ± ${fmt(fit.sigmaSlope)}</strong></div>
              <div><span>${p2Name}</span><strong>${fmt(fit.intercept)} ± ${fmt(fit.sigmaIntercept)}</strong></div>
              ${fit.quadC !== undefined ? `<div><span>Konstante c</span><strong>${fmt(fit.quadC)}</strong></div>` : ''}
              <div><span>Bestimmtheit R²</span><strong class="${fit.r2 >= 0.98 ? 'fit-good' : ''}">${fit.r2.toFixed(4).replace('.', ',')}</strong></div>
            </div>`
          : `<div class="home-empty-hint" style="margin-top:4px;">Mindestens ${sess.fitModel === 'quadratic' ? '3' : '2'} Messpunkte aufnehmen (oder „8× Auto-Sweep“ starten).</div>`
      }

      ${
        codata
          ? `<div class="codata-box">
              <div style="font-weight:600;margin-bottom:2px;">CODATA-Vergleich: ${katexToHtml(codata.symbolLatex, false)} (${escapeAttr(codata.constantName)})</div>
              <div class="mono" style="font-size:11px;">Messwert: ${fmt(codata.measuredValue)} ${escapeAttr(codata.unit)} · Referenz: ${fmt(codata.referenceValue)} ${escapeAttr(codata.unit)} · Δ = ${codata.relDeviationPct.toFixed(2).replace('.', ',')} %</div>
              <div style="font-size:10.5px;color:var(--text-secondary);margin-top:2px;">${escapeAttr(codata.formulaHint)}</div>
            </div>`
          : ''
      }
    </div>

    <div class="card">
      <div class="card-label">Messwerttabelle (${sess.rows.length} Punkte · lokal gespeichert)</div>
      ${
        sess.rows.length === 0
          ? `<div class="home-empty-hint">Noch keine Messpunkte gespeichert.</div>`
          : `<div class="measure-table-wrap">
              <table class="measure-table">
                <thead><tr><th>#</th><th>x</th><th>y</th><th>±Δy</th><th></th></tr></thead>
                <tbody>
                  ${sess.rows
                    .map(
                      (r, i) => `<tr>
                        <td>${i + 1}</td>
                        <td>${fmt(r.x)}</td>
                        <td>${fmt(r.y)}</td>
                        <td>${r.dy !== undefined ? fmt(r.dy) : '–'}</td>
                        <td><button class="measure-del-btn" data-del-row="${i}" title="Zeile löschen">×</button></td>
                      </tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
      }
    </div>
  `
  );

  const canvas = container.querySelector<HTMLCanvasElement>('#measure-fit-canvas');
  const resCanvas = container.querySelector<HTMLCanvasElement>('#measure-residual-canvas');
  requestAnimationFrame(() => {
    if (canvas) {
      drawFitPreview(canvas, fit, sess.rows, sess.xLabel, sess.yLabel, sess.xTransform, sess.yTransform);
    }
    if (resCanvas) {
      drawResidualPlot(resCanvas, fit);
    }
  });

  container.querySelector('#btn-meas-capture')?.addEventListener('click', () => {
    const raw = extractLivePoint(snap);
    sess.rows.push(maybeNoisyRow(sess, raw.x, raw.y));
    sess.importError = '';
    persistSessions();
    onRerender();
  });

  container.querySelector('#btn-meas-sample')?.addEventListener('click', () => {
    const pts = snap.plot.series[0]?.points ?? [];
    if (pts.length >= 2) {
      const count = Math.min(8, pts.length);
      sess.rows = [];
      for (let i = 0; i < count; i++) {
        const idx = Math.min(pts.length - 1, Math.round((i / Math.max(1, count - 1)) * (pts.length - 1)));
        sess.rows.push(maybeNoisyRow(sess, pts[idx][0], pts[idx][1]));
      }
      sess.xLabel = snap.plot.xLabel || 'x';
      sess.yLabel = snap.plot.yLabel || 'y';
      sess.importError = '';
      persistSessions();
      onRerender();
    }
  });

  container.querySelector<HTMLSelectElement>('#sel-meas-sweep')?.addEventListener('change', (e) => {
    sess.sweepParamKey = (e.target as HTMLSelectElement).value;
  });

  container.querySelector('#btn-meas-sweep')?.addEventListener('click', () => {
    const pDef = rangeParams.find((p) => p.key === sess.sweepParamKey);
    if (!pDef || typeof pDef.min !== 'number' || typeof pDef.max !== 'number' || sess.sweepBusy) return;
    sess.sweepBusy = true;
    sess.importError = '';
    onRerender();

    void loadExperimentRuntime(snap.experimentId)
      .then((rt) => {
        const baseParams = store.getEffectiveParams();
        const rows: DataPointRow[] = [];
        let yLbl = snap.plot.yLabel || 'y';
        const steps = 8;
        for (let i = 0; i < steps; i++) {
          const frac = steps > 1 ? i / (steps - 1) : 0;
          const xVal = pDef.min! + frac * (pDef.max! - pDef.min!);
          const testParams = { ...baseParams, [pDef.key]: xVal };
          rt.reset(testParams);
          for (let f = 0; f < 10; f++) {
            rt.step(0.05, testParams);
          }
          const sOut = rt.snapshot(testParams);
          const measY = extractSweepY(sOut);
          if (measY) {
            yLbl = measY.label;
            rows.push(maybeNoisyRow(sess, xVal, measY.value));
          }
        }
        sess.rows = rows;
        const cleanX = pDef.label.replace(/\$/g, '').trim();
        sess.xLabel = pDef.unit ? `${cleanX} [${pDef.unit}]` : cleanX;
        sess.yLabel = yLbl;
        sess.sweepBusy = false;
        persistSessions();
        onRerender();
      })
      .catch(() => {
        sess.sweepBusy = false;
        sess.importError = 'Auto-Sweep konnte für dieses Experiment nicht ausgeführt werden.';
        onRerender();
      });
  });

  container.querySelector<HTMLInputElement>('#chk-meas-noise')?.addEventListener('change', (e) => {
    sess.noiseOn = (e.target as HTMLInputElement).checked;
    persistSessions();
    onRerender();
  });

  container.querySelector<HTMLSelectElement>('#sel-meas-noise')?.addEventListener('change', (e) => {
    sess.noiseRelPct = Number((e.target as HTMLSelectElement).value) || 2;
    persistSessions();
    onRerender();
  });

  container.querySelector('#btn-meas-protocol')?.addEventListener('click', () => {
    onOpenExport?.();
  });

  container.querySelector('#btn-meas-clear')?.addEventListener('click', () => {
    sess.rows = [];
    sess.importError = '';
    persistSessions();
    onRerender();
  });

  container.querySelector('#btn-meas-export')?.addEventListener('click', () => {
    const header = `${sess.xLabel};${sess.yLabel};dx;dy`;
    const body = sess.rows
      .map((r) =>
        [
          r.x.toString().replace('.', ','),
          r.y.toString().replace('.', ','),
          r.dx !== undefined ? r.dx.toString().replace('.', ',') : '',
          r.dy !== undefined ? r.dy.toString().replace('.', ',') : '',
        ].join(';')
      )
      .join('\n');
    const blob = new Blob([`${header}\n${body}\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `physik-lab-${snap.experimentId}-messreihe.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  container.querySelector('#btn-meas-json-exp')?.addEventListener('click', () => {
    const payload = {
      experimentId: snap.experimentId,
      xLabel: sess.xLabel,
      yLabel: sess.yLabel,
      xTransform: sess.xTransform,
      yTransform: sess.yTransform,
      fitModel: sess.fitModel,
      rows: sess.rows,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `physik-lab-${snap.experimentId}-messreihe.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  container.querySelector<HTMLInputElement>('#inp-meas-import')?.addEventListener('change', (ev) => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsvRows(String(reader.result ?? ''));
      if (parsed.length === 0) {
        sess.importError = 'Keine gültigen Zahlenpaare (x;y) in der CSV gefunden.';
      } else {
        sess.rows = parsed.slice(0, 200);
        sess.importError = '';
        persistSessions();
      }
      onRerender();
    };
    reader.readAsText(file);
  });

  container.querySelector<HTMLInputElement>('#inp-meas-json-imp')?.addEventListener('change', (ev) => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result ?? '')) as Partial<PersistedSession>;
        if (!obj || !Array.isArray(obj.rows)) {
          throw new Error('bad');
        }
        const valid = obj.rows
          .filter((r) => r && Number.isFinite(r.x) && Number.isFinite(r.y))
          .map((r) => ({ x: Number(r.x), y: Number(r.y), dx: r.dx, dy: r.dy }))
          .slice(0, 200);
        if (valid.length === 0) {
          sess.importError = 'JSON enthält keine gültigen Messpunkte.';
        } else {
          sess.rows = valid;
          if (typeof obj.xLabel === 'string') sess.xLabel = obj.xLabel;
          if (typeof obj.yLabel === 'string') sess.yLabel = obj.yLabel;
          if (obj.fitModel) sess.fitModel = obj.fitModel;
          if (obj.xTransform) sess.xTransform = obj.xTransform;
          if (obj.yTransform) sess.yTransform = obj.yTransform;
          sess.importError = '';
          persistSessions();
        }
      } catch {
        sess.importError = 'Ungültiges JSON-Format für Messreihen.';
      }
      onRerender();
    };
    reader.readAsText(file);
  });

  container.querySelector<HTMLSelectElement>('#sel-meas-model')?.addEventListener('change', (e) => {
    sess.fitModel = (e.target as HTMLSelectElement).value as FitModelKind;
    persistSessions();
    onRerender();
  });

  container.querySelector<HTMLSelectElement>('#sel-meas-xtf')?.addEventListener('change', (e) => {
    sess.xTransform = (e.target as HTMLSelectElement).value as AxisTransform;
    persistSessions();
    onRerender();
  });

  container.querySelector<HTMLSelectElement>('#sel-meas-ytf')?.addEventListener('change', (e) => {
    sess.yTransform = (e.target as HTMLSelectElement).value as AxisTransform;
    persistSessions();
    onRerender();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-del-row]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.delRow);
      if (Number.isInteger(idx) && idx >= 0 && idx < sess.rows.length) {
        sess.rows.splice(idx, 1);
        persistSessions();
        onRerender();
      }
    });
  });
}
