import { ACCENTS, THEMES } from '../design/tokens';
import type { ExperimentSnapshot } from '../physics/simulations/types';
import { store } from '../state/store';
import { escapeAttr, setSafeHtml } from './domSafe';

export type AxisTransform = 'id' | 'sq' | 'sqrt' | 'inv' | 'inv2' | 'ln';

export interface DataPointRow {
  x: number;
  y: number;
}

interface FitSession {
  xLabel: string;
  yLabel: string;
  xTransform: AxisTransform;
  yTransform: AxisTransform;
  rows: DataPointRow[];
  importError: string;
}

const sessionsByExp = new Map<string, FitSession>();

function getSession(expId: string, snap: ExperimentSnapshot): FitSession {
  let s = sessionsByExp.get(expId);
  if (!s) {
    s = {
      xLabel: snap.plot.xLabel || 'x',
      yLabel: snap.plot.yLabel || 'y',
      xTransform: 'id',
      yTransform: 'id',
      rows: [],
      importError: '',
    };
    sessionsByExp.set(expId, s);
  }
  return s;
}

export function applyAxisTransform(v: number, tf: AxisTransform): number | null {
  switch (tf) {
    case 'id':
      return v;
    case 'sq':
      return v * v;
    case 'sqrt':
      return v >= 0 ? Math.sqrt(v) : null;
    case 'inv':
      return Math.abs(v) > 1e-9 ? 1 / v : null;
    case 'inv2':
      return Math.abs(v) > 1e-9 ? 1 / (v * v) : null;
    case 'ln':
      return v > 1e-9 ? Math.log(v) : null;
  }
}

export interface LinearFitResult {
  slope: number;
  intercept: number;
  r2: number;
  points: Array<[number, number]>;
}

/** Exact Ordinary Least Squares regression Y = m*X + b with R². */
export function computeLinearRegression(
  rows: DataPointRow[],
  xTf: AxisTransform,
  yTf: AxisTransform
): LinearFitResult | null {
  const pts: Array<[number, number]> = [];
  for (const r of rows) {
    const tx = applyAxisTransform(r.x, xTf);
    const ty = applyAxisTransform(r.y, yTf);
    if (tx !== null && ty !== null && Number.isFinite(tx) && Number.isFinite(ty)) {
      pts.push([tx, ty]);
    }
  }
  if (pts.length < 2) return null;

  let sx = 0;
  let sy = 0;
  for (const [x, y] of pts) {
    sx += x;
    sy += y;
  }
  const mx = sx / pts.length;
  const my = sy / pts.length;

  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const [x, y] of pts) {
    const dx = x - mx;
    const dy = y - my;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  if (sxx < 1e-12) return null;

  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const r2 = syy < 1e-12 ? 1 : Math.min(1, Math.max(0, (sxy * sxy) / (sxx * syy)));
  return { slope, intercept, r2, points: pts };
}

function extractLivePoint(snap: ExperimentSnapshot): DataPointRow {
  // Prefer live plot cursor or rightmost primary series point, else telemetry [t, first numeric readout]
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
  const firstNum = parseFloat((snap.readouts[0]?.value ?? '0').replace(',', '.'));
  return { x: snap.time, y: Number.isFinite(firstNum) ? firstNum : 0 };
}

function parseCsvRows(raw: string): DataPointRow[] {
  const out: DataPointRow[] = [];
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    // Support semicolon CSV with German decimal commas OR comma CSV with dot decimals
    const parts = line.includes(';')
      ? line.split(';').map((s) => s.trim().replace(',', '.'))
      : line.split(/[,\t]+/).map((s) => s.trim());
    if (parts.length < 2) continue;
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      out.push({ x, y });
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

function drawFitPreview(canvas: HTMLCanvasElement, fit: LinearFitResult | null, xLbl: string, yLbl: string): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(220, Math.floor(rect.width));
  const h = Math.max(130, Math.floor(rect.height));
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const t = THEMES[store.get().theme];

  ctx.fillStyle = t.bgCanvas;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = t.borderHairline;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

  if (!fit || fit.points.length < 2) {
    ctx.fillStyle = t.textMuted;
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Mindestens 2 Messpunkte für Linearisierung aufnehmen', w / 2, h / 2);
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
  const y0 = minY - dy * 0.12;
  const y1 = maxY + dy * 0.12;

  const padL = 42;
  const padR = 12;
  const padT = 14;
  const padB = 22;
  const mapX = (v: number) => padL + ((v - x0) / (x1 - x0)) * (w - padL - padR);
  const mapY = (v: number) => h - padB - ((v - y0) / (y1 - y0)) * (h - padT - padB);

  // Regression line
  ctx.strokeStyle = ACCENTS.electric.hex;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(mapX(x0), mapY(fit.slope * x0 + fit.intercept));
  ctx.lineTo(mapX(x1), mapY(fit.slope * x1 + fit.intercept));
  ctx.stroke();

  // Measured points
  ctx.fillStyle = ACCENTS.motion.hex;
  for (const [x, y] of fit.points) {
    ctx.beginPath();
    ctx.arc(mapX(x), mapY(y), 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = t.textMuted;
  ctx.font = '400 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(xLbl, padL + (w - padL - padR) * 0.5, h - 6);
  ctx.textAlign = 'left';
  ctx.fillText(yLbl, padL + 4, 11);
}

/**
 * Renders the interactive Measurement Table, CSV Import/Export & Linearization Lab
 * inside the right-hand cockpit tab ("Messreihe").
 */
export function renderMeasurementLabPanel(
  container: HTMLElement,
  snap: ExperimentSnapshot,
  onRerender: () => void
): void {
  const sess = getSession(snap.experimentId, snap);
  const live = extractLivePoint(snap);
  const fit = computeLinearRegression(sess.rows, sess.xTransform, sess.yTransform);

  const fmt = (n: number) => (Math.abs(n) >= 100 ? n.toFixed(1) : Math.abs(n) >= 1 ? n.toFixed(3) : n.toPrecision(3)).replace('.', ',');

  setSafeHtml(
    container,
    `
    <div class="card">
      <div class="card-label">Messwerte erfassen &amp; auswerten</div>
      <div class="measure-actions-row">
        <button class="icon-btn primary" id="btn-meas-capture">+ Messpunkt (${fmt(live.x)} | ${fmt(live.y)})</button>
        <button class="icon-btn" id="btn-meas-sample" title="6 Beispiel-Punkte direkt aus aktuellem Graph übernehmen">Aus Graph</button>
      </div>
      <div class="measure-actions-row">
        <button class="icon-btn" id="btn-meas-export">CSV Export</button>
        <label class="icon-btn measure-import-lbl">
          CSV Import
          <input type="file" id="inp-meas-import" accept=".csv,.txt" style="display:none;" />
        </label>
        <button class="icon-btn" id="btn-meas-clear">Leeren</button>
      </div>
      ${sess.importError ? `<div class="measure-err">${escapeAttr(sess.importError)}</div>` : ''}
    </div>

    <div class="card">
      <div class="card-label">Linearisierung &amp; Ausgleichsgerade (Y = m·X + b)</div>
      <div class="measure-tf-grid">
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
      </div>
      <div class="measure-canvas-wrap">
        <canvas id="measure-fit-canvas"></canvas>
      </div>
      ${
        fit
          ? `<div class="measure-fit-summary">
              <div><span>Steigung m</span><strong>${fmt(fit.slope)}</strong></div>
              <div><span>Achsenabschnitt b</span><strong>${fmt(fit.intercept)}</strong></div>
              <div><span>Bestimmtheit R²</span><strong class="${fit.r2 >= 0.98 ? 'fit-good' : ''}">${fit.r2.toFixed(4).replace('.', ',')}</strong></div>
            </div>`
          : `<div class="home-empty-hint" style="margin-top:4px;">Erfasse mindestens 2 Punkte (oder klicke „Aus Graph“), um m, b und R² live zu berechnen.</div>`
      }
    </div>

    <div class="card">
      <div class="card-label">Messwerttabelle (${sess.rows.length} Punkte)</div>
      ${
        sess.rows.length === 0
          ? `<div class="home-empty-hint">Noch keine Messpunkte gespeichert.</div>`
          : `<div class="measure-table-wrap">
              <table class="measure-table">
                <thead><tr><th>#</th><th>x</th><th>y</th><th></th></tr></thead>
                <tbody>
                  ${sess.rows
                    .map(
                      (r, i) => `<tr>
                        <td>${i + 1}</td>
                        <td>${fmt(r.x)}</td>
                        <td>${fmt(r.y)}</td>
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
  if (canvas) {
    requestAnimationFrame(() => drawFitPreview(canvas, fit, sess.xLabel, sess.yLabel));
  }

  container.querySelector('#btn-meas-capture')?.addEventListener('click', () => {
    sess.rows.push(extractLivePoint(snap));
    sess.importError = '';
    onRerender();
  });

  container.querySelector('#btn-meas-sample')?.addEventListener('click', () => {
    const pts = snap.plot.series[0]?.points ?? [];
    if (pts.length >= 2) {
      const count = Math.min(8, pts.length);
      sess.rows = [];
      for (let i = 0; i < count; i++) {
        const idx = Math.min(pts.length - 1, Math.round((i / Math.max(1, count - 1)) * (pts.length - 1)));
        sess.rows.push({ x: pts[idx][0], y: pts[idx][1] });
      }
      sess.xLabel = snap.plot.xLabel || 'x';
      sess.yLabel = snap.plot.yLabel || 'y';
      sess.importError = '';
      onRerender();
    }
  });

  container.querySelector('#btn-meas-clear')?.addEventListener('click', () => {
    sess.rows = [];
    sess.importError = '';
    onRerender();
  });

  container.querySelector('#btn-meas-export')?.addEventListener('click', () => {
    const header = `${sess.xLabel};${sess.yLabel}`;
    const body = sess.rows.map((r) => `${r.x.toString().replace('.', ',')};${r.y.toString().replace('.', ',')}`).join('\n');
    const blob = new Blob([`${header}\n${body}\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `physik-lab-${snap.experimentId}-messreihe.csv`;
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
      }
      onRerender();
    };
    reader.readAsText(file);
  });

  container.querySelector<HTMLSelectElement>('#sel-meas-xtf')?.addEventListener('change', (e) => {
    sess.xTransform = (e.target as HTMLSelectElement).value as AxisTransform;
    onRerender();
  });

  container.querySelector<HTMLSelectElement>('#sel-meas-ytf')?.addEventListener('change', (e) => {
    sess.yTransform = (e.target as HTMLSelectElement).value as AxisTransform;
    onRerender();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-del-row]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.delRow);
      if (Number.isInteger(idx) && idx >= 0 && idx < sess.rows.length) {
        sess.rows.splice(idx, 1);
        onRerender();
      }
    });
  });
}
