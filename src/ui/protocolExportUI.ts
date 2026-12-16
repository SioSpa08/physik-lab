import { EXPERIMENT_BY_ID } from '../physics/curriculum/catalog';
import { computeRegression, type AxisTransform, type DataPointRow, type FitModelKind } from '../physics/regression';
import type { ExperimentSnapshot } from '../physics/simulations/types';
import { store } from '../state/store';
import { escapeAttr, setSafeHtml } from './domSafe';
import { katexToHtml } from './katexHelper';

export interface ProtocolExportContext {
  snap: ExperimentSnapshot;
  captureStagePng: () => string | null;
  captureGraphPng: () => string | null;
  getMeasurementData: () => {
    xLabel: string;
    yLabel: string;
    xTransform: AxisTransform;
    yTransform: AxisTransform;
    fitModel: FitModelKind;
    rows: DataPointRow[];
  };
}

let modalEl: HTMLElement | null = null;

export function closeProtocolExportModal(): void {
  if (modalEl) modalEl.classList.add('hidden');
}

export function isProtocolExportModalOpen(): boolean {
  return Boolean(modalEl && !modalEl.classList.contains('hidden'));
}

function downloadBlob(content: string | Blob, filename: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function fmtDe(v: number): string {
  if (!Number.isFinite(v)) return '–';
  if (Math.abs(v) >= 1e4 || (Math.abs(v) > 0 && Math.abs(v) < 1e-3)) return v.toExponential(3).replace('.', ',');
  return v.toFixed(3).replace('.', ',');
}

export function buildLatexProtocol(ctx: ProtocolExportContext): string {
  const s = store.get();
  const spec = EXPERIMENT_BY_ID[ctx.snap.experimentId];
  const params = store.getCurrentParams();
  const meas = ctx.getMeasurementData();
  const fit = computeRegression(meas.rows, meas.xTransform, meas.yTransform, meas.fitModel);
  const dateStr = new Date().toLocaleDateString('de-DE');

  const paramRows = (spec?.params ?? [])
    .map((p) => {
      const val = params[p.key] ?? p.defaultValue;
      const cleanLabel = p.label.replace(/\$/g, '');
      return `  ${cleanLabel} & \\num{${String(val)}} & \\text{${p.unit || '–'}} \\\\`;
    })
    .join('\n');

  const measRows = meas.rows
    .map((r, i) => `  ${i + 1} & \\num{${r.x.toPrecision(4)}} & \\num{${r.y.toPrecision(4)}} \\\\`)
    .join('\n');

  const formulaLines = (spec?.formulas ?? [])
    .map((f) => `\\subsection*{${f.name}}\n\\[\n  ${f.latex}\n\\]`)
    .join('\n\n');

  const fitBlock = fit
    ? `\\section*{Auswertung (${fit.equationLabel})}
\\begin{itemize}
  \\item Parameter 1 ($m$ bzw. $a$): \\(\\num{${fit.slope.toPrecision(4)}} \\pm \\num{${fit.sigmaSlope.toPrecision(3)}}\\)
  \\item Parameter 2 ($b$): \\(\\num{${fit.intercept.toPrecision(4)}} \\pm \\num{${fit.sigmaIntercept.toPrecision(3)}}\\)
  \\item Bestimmtheitsmaß: \\(R^2 = \\num{${fit.r2.toFixed(5)}}\\)
\\end{itemize}`
    : '';

  return `\\documentclass[a4paper,11pt]{article}
\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage[ngerman]{babel}
\\usepackage{amsmath,amssymb,booktabs}
\\usepackage[locale=DE]{siunitx}

\\title{Versuchsprotokoll: ${spec?.title ?? ctx.snap.experimentId}}
\\author{Physik Lab}
\\date{${dateStr}}

\\begin{document}
\\maketitle

\\section*{Versuchsparameter (${s.fidelity === 'real' ? 'Real-Modell' : 'Ideal-Modell'})}
\\begin{tabular}{lll}
  \\toprule
  Parameter & Wert & Einheit \\\\
  \\midrule
${paramRows || '  Standardkonfiguration & -- & -- \\\\'}
  \\bottomrule
\\end{tabular}

\\section*{Aktuelle Messwerte (Telemetrie)}
\\begin{itemize}
${ctx.snap.readouts.map((r) => `  \\item ${r.label.replace(/\$/g, '')}: ${r.value} ${r.unit}`).join('\n')}
\\end{itemize}

${
  meas.rows.length > 0
    ? `\\section*{Messreihe (${meas.rows.length} Punkte)}
\\begin{tabular}{rrr}
  \\toprule
  \\# & ${meas.xLabel} & ${meas.yLabel} \\\\
  \\midrule
${measRows}
  \\bottomrule
\\end{tabular}

${fitBlock}`
    : ''
}

\\section*{Physikalische Grundlagen \\& Formeln}
${formulaLines}

\\end{document}
`;
}

export function buildMarkdownProtocol(ctx: ProtocolExportContext): string {
  const s = store.get();
  const spec = EXPERIMENT_BY_ID[ctx.snap.experimentId];
  const params = store.getCurrentParams();
  const meas = ctx.getMeasurementData();
  const fit = computeRegression(meas.rows, meas.xTransform, meas.yTransform, meas.fitModel);
  const dateStr = new Date().toLocaleDateString('de-DE');

  const lines: string[] = [
    `# Versuchsprotokoll: ${spec?.title ?? ctx.snap.experimentId}`,
    '',
    `- **Datum:** ${dateStr}`,
    `- **Modell:** ${s.fidelity === 'real' ? 'Real' : 'Ideal'} · **Einheiten:** ${s.unitSystem === 'si' ? 'SI-Basis' : 'Facheinheiten'}`,
    '',
    '## 1. Eingestellte Parameter',
    '| Parameter | Wert | Einheit |',
    '| --- | ---: | --- |',
    ...(spec?.params ?? []).map((p) => `| ${p.label} | ${String(params[p.key] ?? p.defaultValue)} | ${p.unit || '–'} |`),
    '',
    '## 2. Live-Telemetrie',
    ...ctx.snap.readouts.map((r) => `- **${r.label}:** ${r.value} ${r.unit}`),
    '',
  ];

  if (meas.rows.length > 0) {
    lines.push(
      `## 3. Messreihe (${meas.rows.length} Messpunkte)`,
      `| # | ${meas.xLabel} | ${meas.yLabel} |`,
      '| ---: | ---: | ---: |',
      ...meas.rows.map((r, i) => `| ${i + 1} | ${fmtDe(r.x)} | ${fmtDe(r.y)} |`),
      ''
    );
    if (fit) {
      lines.push(
        `### Auswertung (${fit.equationLabel})`,
        `- $m = ${fmtDe(fit.slope)} \\pm ${fmtDe(fit.sigmaSlope)}$`,
        `- $b = ${fmtDe(fit.intercept)} \\pm ${fmtDe(fit.sigmaIntercept)}$`,
        `- $R^2 = ${fit.r2.toFixed(5).replace('.', ',')}$`,
        ''
      );
    }
  }

  if (spec && spec.formulas.length > 0) {
    lines.push('## 4. Zentrale Formeln');
    for (const f of spec.formulas) {
      lines.push(`### ${f.name}`, `$$${f.latex}$$`, '');
    }
  }

  return lines.join('\n');
}

function triggerPrintPdf(ctx: ProtocolExportContext): void {
  const root = document.getElementById('print-protocol-root');
  if (!root) return;
  const s = store.get();
  const spec = EXPERIMENT_BY_ID[ctx.snap.experimentId];
  const params = store.getCurrentParams();
  const meas = ctx.getMeasurementData();
  const fit = computeRegression(meas.rows, meas.xTransform, meas.yTransform, meas.fitModel);
  const stagePng = ctx.captureStagePng();
  const graphPng = ctx.captureGraphPng();
  const dateStr = new Date().toLocaleDateString('de-DE');

  setSafeHtml(
    root,
    `
    <div class="proto-header">
      <h1 class="proto-title">Versuchsprotokoll: ${escapeAttr(spec?.title ?? ctx.snap.experimentId)}</h1>
      <div class="proto-meta">Physik Lab · ${dateStr} · ${s.fidelity === 'real' ? 'Real-Modell' : 'Ideal-Modell'}</div>
    </div>

    ${
      stagePng || graphPng
        ? `<section class="proto-section">
            <h2>1. Versuchsaufbau &amp; Messgraph</h2>
            <div class="proto-visuals">
              ${stagePng ? `<img src="${stagePng}" alt="Versuchsaufbau" />` : ''}
              ${graphPng ? `<img src="${graphPng}" alt="Messgraph" />` : ''}
            </div>
          </section>`
        : ''
    }

    <section class="proto-section">
      <h2>2. Parameter &amp; Aktuelle Messwerte</h2>
      <table class="proto-table">
        <thead><tr><th>Parameter</th><th>Wert</th><th>Einheit</th></tr></thead>
        <tbody>
          ${(spec?.params ?? [])
            .map(
              (p) =>
                `<tr><td>${escapeAttr(p.label.replace(/\$/g, ''))}</td><td>${escapeAttr(String(params[p.key] ?? p.defaultValue))}</td><td>${escapeAttr(p.unit || '–')}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
    </section>

    ${
      meas.rows.length > 0
        ? `<section class="proto-section">
            <h2>3. Messreihe &amp; Regression (${meas.rows.length} Punkte)</h2>
            <table class="proto-table">
              <thead><tr><th>#</th><th>${escapeAttr(meas.xLabel)}</th><th>${escapeAttr(meas.yLabel)}</th></tr></thead>
              <tbody>
                ${meas.rows
                  .slice(0, 24)
                  .map((r, i) => `<tr><td>${i + 1}</td><td>${fmtDe(r.x)}</td><td>${fmtDe(r.y)}</td></tr>`)
                  .join('')}
              </tbody>
            </table>
            ${
              fit
                ? `<p style="margin-top:6pt;font-size:9.5pt;"><strong>Fit (${escapeAttr(fit.equationLabel)}):</strong> m = ${fmtDe(fit.slope)} ± ${fmtDe(fit.sigmaSlope)} · b = ${fmtDe(fit.intercept)} ± ${fmtDe(fit.sigmaIntercept)} · R² = ${fit.r2.toFixed(5).replace('.', ',')}</p>`
                : ''
            }
          </section>`
        : ''
    }

    ${
      spec && spec.formulas.length > 0
        ? `<section class="proto-section">
            <h2>4. Physikalische Formeln</h2>
            <div class="proto-formula-list">
              ${spec.formulas
                .slice(0, 6)
                .map(
                  (f) => `<div class="proto-formula-item">
                    <div style="font-size:8.5pt;font-weight:600;margin-bottom:3pt;">${escapeAttr(f.name)}</div>
                    ${katexToHtml(f.latex, true)}
                  </div>`
                )
                .join('')}
            </div>
          </section>`
        : ''
    }

    <div class="proto-footer">
      <span>Physik Lab — Offline Versuchsprotokoll (DIN 1301)</span>
      <span>${escapeAttr(ctx.snap.experimentId)}</span>
    </div>
  `
  );

  closeProtocolExportModal();
  window.setTimeout(() => window.print(), 120);
}

function downloadCombinedPng(ctx: ProtocolExportContext): void {
  const stagePng = ctx.captureStagePng();
  const graphPng = ctx.captureGraphPng();
  if (!stagePng && !graphPng) return;

  const spec = EXPERIMENT_BY_ID[ctx.snap.experimentId];
  const loadImg = (src: string | null) =>
    new Promise<HTMLImageElement | null>((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  void Promise.all([loadImg(stagePng), loadImg(graphPng)]).then(([imgStage, imgGraph]) => {
    const outW = 1600;
    const headH = 58;
    const bodyH = 740;
    const c = document.createElement('canvas');
    c.width = outW;
    c.height = headH + bodyH;
    const g = c.getContext('2d');
    if (!g) return;

    g.fillStyle = '#0f1114';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#eceff4';
    g.font = '600 22px "IBM Plex Sans", sans-serif';
    g.fillText(`Physik Lab — ${spec?.shortTitle ?? ctx.snap.experimentId}`, 24, 36);
    g.fillStyle = '#a4abb8';
    g.font = '400 14px "JetBrains Mono", monospace';
    g.fillText(new Date().toLocaleDateString('de-DE'), outW - 130, 35);

    const drawFit = (img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
      const scale = Math.min(w / Math.max(1, img.width), h / Math.max(1, img.height));
      const dw = img.width * scale;
      const dh = img.height * scale;
      g.drawImage(img, x + (w - dw) * 0.5, y + (h - dh) * 0.5, dw, dh);
    };

    if (imgStage && imgGraph) {
      drawFit(imgStage, 16, headH + 12, 980, bodyH - 24);
      drawFit(imgGraph, 1012, headH + 12, 572, bodyH - 24);
    } else if (imgStage) {
      drawFit(imgStage, 16, headH + 12, outW - 32, bodyH - 24);
    } else if (imgGraph) {
      drawFit(imgGraph, 16, headH + 12, outW - 32, bodyH - 24);
    }

    c.toBlob((blob) => {
      if (blob) downloadBlob(blob, `physik-lab-${ctx.snap.experimentId}.png`, 'image/png');
    }, 'image/png');
  });
}

export function openProtocolExportModal(ctx: ProtocolExportContext): void {
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.className = 'shortcuts-backdrop';
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    modalEl.setAttribute('aria-labelledby', 'export-modal-title');
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeProtocolExportModal();
    });
    document.body.appendChild(modalEl);
  }
  modalEl.classList.remove('hidden');

  const spec = EXPERIMENT_BY_ID[ctx.snap.experimentId];
  setSafeHtml(
    modalEl,
    `
    <div class="shortcuts-modal" style="max-width:520px;">
      <div class="shortcuts-head">
        <h2 id="export-modal-title">Versuchsprotokoll exportieren</h2>
        <button class="icon-btn" id="btn-exp-close" aria-label="Schließen">×</button>
      </div>
      <div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px;">
        ${escapeAttr(spec?.title ?? ctx.snap.experimentId)} · 100 % lokal im Browser erstellt
      </div>
      <div class="export-grid">
        <button class="export-option-btn" id="btn-proto-pdf">
          <span class="export-option-title">Druck-PDF (DIN A4)</span>
          <span class="export-option-sub">Viewport, Messgraph, Tabelle, Regression &amp; Formeln drucken</span>
        </button>
        <button class="export-option-btn" id="btn-proto-tex">
          <span class="export-option-title">LaTeX (.tex · siunitx)</span>
          <span class="export-option-sub">Fertiges DIN-Dokument mit Tabellen &amp; Gleichungen</span>
        </button>
        <button class="export-option-btn" id="btn-proto-md">
          <span class="export-option-title">Markdown (.md)</span>
          <span class="export-option-sub">Für Obsidian, Git &amp; digitale Schul-Notizen</span>
        </button>
        <button class="export-option-btn" id="btn-proto-png">
          <span class="export-option-title">PNG-Snapshot (Hi-Res)</span>
          <span class="export-option-sub">Aktuelle 3D/2D-Bühne &amp; Live-Graph kombiniert</span>
        </button>
      </div>
    </div>
  `
  );

  modalEl.querySelector('#btn-exp-close')?.addEventListener('click', closeProtocolExportModal);
  modalEl.querySelector('#btn-proto-pdf')?.addEventListener('click', () => triggerPrintPdf(ctx));
  modalEl.querySelector('#btn-proto-tex')?.addEventListener('click', () => {
    downloadBlob(buildLatexProtocol(ctx), `physik-lab-${ctx.snap.experimentId}.tex`, 'application/x-tex;charset=utf-8');
    closeProtocolExportModal();
  });
  modalEl.querySelector('#btn-proto-md')?.addEventListener('click', () => {
    downloadBlob(buildMarkdownProtocol(ctx), `physik-lab-${ctx.snap.experimentId}.md`, 'text/markdown;charset=utf-8');
    closeProtocolExportModal();
  });
  modalEl.querySelector('#btn-proto-png')?.addEventListener('click', () => {
    downloadCombinedPng(ctx);
    closeProtocolExportModal();
  });
}
