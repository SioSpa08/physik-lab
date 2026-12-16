import { MathfieldElement } from 'mathlive';
import { CONST, NATURAL_CONSTANTS, SI_PREFIXES } from '../physics/constants';

// DSGVO: Prevent MathLive from ever attempting external CDN fetches for sounds or fonts
try {
  MathfieldElement.soundsDirectory = null;
  MathfieldElement.fontsDirectory = null;
} catch {
  // Ignore in non-DOM test environments
}
import { ALL_FORMULAS, DOMAINS, EXPERIMENT_BY_ID } from '../physics/curriculum/catalog';
import {
  cleanTopicGroupLabel,
  isAbiturRelevant,
  type DomainId,
  type FormulaEntry,
} from '../physics/curriculum/catalogTypes';
import { formatUnitLatex, getDerivedUnitBreakdown } from '../physics/siUnits';
import {
  checkStudentFormulaEquivalence,
  evaluateFormulaNumeric,
  solveFormulaForVariable,
} from '../physics/cas/formulaEngine';
import { store } from '../state/store';
import { getDomainFigCode, renderDomainAnatomySvg, renderFormulaBenchSvg } from './anatomy/domainInstruments';
import { escapeAttr, setSafeHtml } from './domSafe';
import { formatScientificGerman, katexToHtml, renderRichMath } from './katexHelper';
import { renderLegalFooterHtml } from './legalUI';

interface MathFieldEl extends HTMLElement {
  value: string;
}

const KNOWN_CONST_DEFAULTS: Record<string, number> = {
  e: CONST.e,
  'm_{\\text{e}}': CONST.m_e,
  m_e: CONST.m_e,
  'm_{\\text{p}}': CONST.m_p,
  m_p: CONST.m_p,
  g: CONST.g,
  G: CONST.G,
  c: CONST.c,
  h: CONST.h,
  '\\varepsilon_0': CONST.epsilon0,
  '\\mu_0': CONST.mu0,
};

const DOMAIN_SHORT: Record<DomainId, string> = {
  ef: 'Mechanik',
  rel: 'Relativität',
  if1: 'Elektrizität',
  if2: 'Wellen & Signale',
  if3: 'Quanten',
  if4: 'Atom & Kern',
  thermo: 'Thermo',
  astro: 'Astro',
  aero: 'Strömung & Flug',
};

function defaultInputForUnit(symbol: string, unit: string): { value: number; prefixPower: number } {
  if (symbol in KNOWN_CONST_DEFAULTS) {
    return { value: KNOWN_CONST_DEFAULTS[symbol], prefixPower: 0 };
  }
  if (unit === 'V') return { value: 1.5, prefixPower: 3 };
  if (unit === 'm') return { value: 5.0, prefixPower: -2 };
  if (unit === 'T') return { value: 1.4, prefixPower: -3 };
  if (unit === 'C') return { value: 1.602e-19, prefixPower: 0 };
  if (unit === 'kg') return { value: 9.109e-31, prefixPower: 0 };
  if (unit === 'm/s') return { value: 2.3e7, prefixPower: 0 };
  if (unit === 'F') return { value: 100, prefixPower: -12 };
  if (unit === 'A') return { value: 2.0, prefixPower: 0 };
  if (unit === 's') return { value: 1.0, prefixPower: 0 };
  return { value: 2.0, prefixPower: 0 };
}

/** Extracts crisp physical structure insights directly from a formula's mathematical form. */
function analyzeFormulaStructure(f: FormulaEntry): string[] {
  const insights: string[] = [];
  const rhs = f.latex.includes('=') ? f.latex.split('=').slice(1).join('=') : f.latex;
  if (rhs.includes('^2')) {
    insights.push('Quadratische Abhängigkeit ($x^2$): Verdoppelt sich die quadrierte Größe, vervierfacht sich das Ergebnis.');
  }
  if (rhs.includes('^3')) {
    insights.push('Kubische Abhängigkeit ($x^3$): Schon eine Verdopplung verachtfacht den Wert (z. B. Strömungsleistung oder Kepler-Dritte-Potenz).');
  }
  if (rhs.includes('^4')) {
    insights.push('Vierte Potenz ($T^4$): Extrem sensitive Abhängigkeit — doppelte Temperatur bedeutet 16-fache Strahlungsleistung.');
  }
  if (rhs.includes('\\sqrt')) {
    insights.push('Wurzel-Zusammenhang ($\\sqrt{\\dots}$): Um das Ergebnis zu verdoppeln, muss die Größe unter der Wurzel vervierfacht werden.');
  }
  if (rhs.includes('\\frac')) {
    insights.push('Verhältnis / Bruch: Größen im Zähler wirken direkt proportional (größer $\\to$ größer), Größen im Nenner umgekehrt proportional (größer $\\to$ kleiner).');
  }
  if (rhs.includes('e^{-') || rhs.includes('e^{')) {
    insights.push('Exponentieller Verlauf ($e^x$): Die Änderungsrate ist jederzeit proportional zum aktuellen Bestand — charakterisiert durch Zeitkonstante oder Halbwertszeit.');
  }
  if (rhs.includes('\\sin') || rhs.includes('\\cos')) {
    insights.push('Winkel-/Schwingungsanteil ($\\sin / \\cos$): Bestimmt die wirksame Projektion oder periodische Phasenlage zwischen $0$ und Maximum.');
  }
  if (insights.length === 0) {
    insights.push('Direkter linearer Zusammenhang: Alle Faktoren auf der rechten Seite skalieren das Ergebnis proportional.');
  }
  return insights.slice(0, 3);
}

export function renderFormulaStudio(container: HTMLElement): void {
  const s = store.get();
  const q = s.formulaSearch.trim().toLowerCase();
  const domFilter = s.formulaDomainFilter;
  const activeExp = EXPERIMENT_BY_ID[s.experimentId];
  const topicOnly = s.formulaScope === 'topic' && !q && domFilter === 'all' && Boolean(activeExp);
  const activeTab = s.formulaTab;

  const filtered = ALL_FORMULAS.filter((f) => {
    const exp = EXPERIMENT_BY_ID[f.experimentId];
    if (s.formulaAbiturOnly && (!exp || !isAbiturRelevant(exp))) return false;
    if (topicOnly && activeExp && f.experimentId !== activeExp.id) return false;
    if (!topicOnly && domFilter !== 'all' && f.domain !== domFilter) return false;
    if (!q) return true;
    return (
      f.name.toLowerCase().includes(q) ||
      f.latex.toLowerCase().includes(q) ||
      (exp?.title.toLowerCase().includes(q) ?? false) ||
      (exp?.topicGroup.toLowerCase().includes(q) ?? false) ||
      f.variables.some((v) => v.label.toLowerCase().includes(q) || v.symbol.toLowerCase().includes(q))
    );
  });

  const selected =
    filtered.find((f) => f.id === s.selectedFormulaId) ??
    filtered[0] ??
    ALL_FORMULAS.find((f) => f.id === s.selectedFormulaId) ??
    ALL_FORMULAS[0];

  const validVar =
    selected.variables.find((v) => v.symbol === s.selectedSolveVar)?.symbol ??
    selected.variables[1]?.symbol ??
    selected.variables[0]?.symbol ??
    '';

  const targetVarMeta = selected.variables.find((v) => v.symbol === validVar);
  const solved = solveFormulaForVariable(selected, validVar);
  const expSpec = EXPERIMENT_BY_ID[selected.experimentId];
  const domainMeta = DOMAINS.find((d) => d.id === selected.domain);
  const siblingFormulas = expSpec ? expSpec.formulas.filter((f) => f.id !== selected.id) : [];
  const inputVars = selected.variables.filter((v) => v.symbol !== validVar);
  const structureHints = analyzeFormulaStructure(selected);
  const abiRelevant = expSpec ? isAbiturRelevant(expSpec) : false;

  setSafeHtml(
    container,
    `
    <div class="fref-shell iso">
    <div class="fref-header">
      <div class="fref-header-brand">
        <div class="fref-header-anatomy" aria-hidden="true">${renderFormulaBenchSvg('fref-header-anatomy-svg')}</div>
        <div>
          <div class="fref-kicker">Formelsammlung &amp; Verstehen · ohne Simulation</div>
          <h1 class="fref-title">Formeln &amp; Wissen</h1>
        </div>
      </div>
      <div class="fref-header-right">
        <span class="mono fref-counter">${filtered.length} von ${ALL_FORMULAS.length} Formeln</span>
        <button class="icon-btn" id="fs-open-lab" title="Zugehörige interaktive Simulation öffnen">
          In Simulation testen: ${escapeAttr(expSpec?.shortTitle ?? '')} →
        </button>
      </div>
    </div>

    <div class="studio-grid">
      <div class="formula-list-card">
        <div class="fref-filter-head">
          <div class="tool-segment" style="width:100%;">
            <button class="seg-btn ${s.formulaScope === 'all' ? 'active' : ''}" data-fs-scope="all" style="flex:1;">Alle (${ALL_FORMULAS.length})</button>
            <button class="seg-btn ${s.formulaScope === 'topic' ? 'active' : ''}" data-fs-scope="topic" style="flex:1;" title="${escapeAttr(activeExp?.title ?? 'Aktuelles Thema')}">Aktuelles Thema</button>
          </div>
          <div class="fref-search-row">
            <input id="fs-search" class="search-input" type="search" placeholder="Formel, Größe, Thema suchen…" value="${escapeAttr(s.formulaSearch)}" />
            <button class="chip ${s.formulaAbiturOnly ? 'active' : ''}" id="fs-abi-toggle" title="Nur abiturrelevante Kernformeln">Abitur</button>
          </div>
          <div class="domain-chips">
            <button class="chip ${domFilter === 'all' && s.formulaScope === 'all' ? 'active' : ''}" data-fs-dom="all">Alle</button>
            ${DOMAINS.map(
              (d) =>
                `<button class="chip ${domFilter === d.id && s.formulaScope === 'all' ? 'active' : ''}" data-fs-dom="${d.id}">${DOMAIN_SHORT[d.id]}</button>`
            ).join('')}
          </div>
        </div>

        <div class="fref-list-scroll">
          ${
            filtered.length === 0
              ? `<div class="fref-empty">Keine Formel für diesen Filter gefunden.</div>`
              : filtered
                  .map((f) => {
                    const fExp = EXPERIMENT_BY_ID[f.experimentId];
                    const isAbi = fExp ? isAbiturRelevant(fExp) : false;
                    return `<button class="formula-row-btn ${f.id === selected.id ? 'active' : ''}" data-fs-id="${f.id}">
                      <div class="fref-row-top">
                        <span class="fref-row-name">${renderRichMath(f.name)}</span>
                        ${isAbi ? '<span class="fref-abi-dot" title="Abiturrelevant"></span>' : ''}
                      </div>
                      <div class="fref-row-math">${katexToHtml(f.latex, false)}</div>
                      <div class="fref-row-meta">${escapeAttr(DOMAIN_SHORT[f.domain])} · ${escapeAttr(fExp?.shortTitle ?? '')}</div>
                    </button>`;
                  })
                  .join('')
          }
        </div>
      </div>

      <div class="fref-detail-col">
        <div class="studio-surface fref-hero-card">
          <div class="fref-hero-anatomy">
            <div class="fref-hero-main">
              <div class="fref-meta-badges">
                <span class="badge">${escapeAttr(domainMeta?.title ?? '')}</span>
                ${expSpec ? `<span class="badge">${escapeAttr(cleanTopicGroupLabel(expSpec.topicGroup))}</span>` : ''}
                ${abiRelevant ? '<span class="badge badge-abi"><span class="abi-dot"></span> Abiturrelevant</span>' : ''}
              </div>
              <h2 class="fref-formula-heading">${renderRichMath(selected.name)}</h2>
              <div class="formula-box fref-formula-display">${katexToHtml(selected.latex, true)}</div>
            </div>

            <div class="iso-plate fref-anatomy-plate" id="fs-anatomy-plate" tabindex="0" role="button" aria-label="3D-Apparatur zu ${escapeAttr(expSpec?.shortTitle ?? selected.name)} in Simulation öffnen">
              <div class="iso-plate-corners" aria-hidden="true">
                <span class="iso-plate-corner" data-corner="fig">${getDomainFigCode(selected.domain)}</span>
                <span class="iso-plate-corner" data-corner="title">${escapeAttr(DOMAIN_SHORT[selected.domain].toUpperCase())}</span>
                <span class="iso-plate-corner" data-corner="hint">TIPPEN · SIMULATION</span>
                <span class="iso-plate-corner" data-corner="readout">${selected.variables.length} GRÖSSEN</span>
              </div>
              ${renderDomainAnatomySvg(selected.domain, 'fref-plate-anatomy-svg')}
            </div>
          </div>

          <div class="fref-vars-section">
            <div class="card-label">Größen &amp; SI-Einheiten (DIN 1301)</div>
            <div class="constants-table-wrap">
            <table class="constants-table">
              <thead>
                <tr><th>Zeichen</th><th>Physikalische Größe</th><th>SI-Einheit</th><th>Zerlegung</th></tr>
              </thead>
              <tbody>
                ${selected.variables
                  .map((v) => {
                    const br = v.unit ? getDerivedUnitBreakdown(v.unit) : null;
                    return `<tr>
                      <td>${katexToHtml(v.symbol)}</td>
                      <td>${renderRichMath(v.label)}</td>
                      <td class="mono">${v.unit ? katexToHtml(formatUnitLatex(v.unit), false) : '1 (dimensionslos)'}</td>
                      <td style="color:var(--text-secondary);font-size:11.5px;">${br ? katexToHtml(br.decompositionLatex, false) : 'Basiseinheit / Kennzahl'}</td>
                    </tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
            </div>
          </div>
        </div>

        <div class="fref-subtabs">
          <button class="fref-tab-btn ${activeTab === 'explain' ? 'active' : ''}" data-fs-tab="explain">Erklärung, Warum &amp; Herleitung</button>
          <button class="fref-tab-btn ${activeTab === 'solve' ? 'active' : ''}" data-fs-tab="solve">Umstellen, WTR-Rechner &amp; Prüfen</button>
          <button class="fref-tab-btn ${activeTab === 'constants' ? 'active' : ''}" data-fs-tab="constants">Naturkonstanten &amp; SI-Präfixe</button>
        </div>

        ${
          activeTab === 'explain'
            ? `
          <div class="studio-surface">
            <div class="card-label">Warum ist diese Formel so? — Physikalische Intuition</div>
            ${
              expSpec
                ? `<p class="fref-prose">${renderRichMath(expSpec.understand.summary)}</p>
                   <div class="fref-insight-box">
                     <div class="card-label" style="margin-bottom:4px;">Kernaussage</div>
                     <p class="fref-prose" style="color:var(--text-primary);">${renderRichMath(expSpec.understand.keyInsight)}</p>
                   </div>`
                : ''
            }
            <div class="card-label" style="margin-top:4px;">Mathematische Struktur &amp; Proportionalitäten</div>
            <ul class="fref-bullet-list">
              ${structureHints.map((h) => `<li>${renderRichMath(h)}</li>`).join('')}
            </ul>
            ${
              expSpec && expSpec.understand.causalChain.length > 0
                ? `<div class="card-label" style="margin-top:6px;">Physikalische Wirkungskette</div>
                   <div class="fref-causal-grid">
                     ${expSpec.understand.causalChain
                       .map(
                         (c, idx) => `<div class="fref-causal-card">
                           <div class="fref-causal-step"><span class="mono">0${idx + 1}</span> ${renderRichMath(c.step)}</div>
                           <div class="fref-causal-detail">${renderRichMath(c.detail)}</div>
                         </div>`
                       )
                       .join('')}
                   </div>`
                : ''
            }
          </div>

          ${
            expSpec && expSpec.derivation.length > 0
              ? `<div class="studio-surface">
                   <div class="card-label">Schritt-für-Schritt-Herleitung</div>
                   <div class="fref-deriv-list">
                     ${expSpec.derivation
                       .map(
                         (d, idx) => `<div class="fref-deriv-step">
                           <div class="fref-deriv-title"><span class="mono">${idx + 1}.</span> ${renderRichMath(d.title)}</div>
                           <p class="fref-prose">${renderRichMath(d.explanation)}</p>
                           <div class="formula-box">${katexToHtml(d.latex, true)}</div>
                         </div>`
                       )
                       .join('')}
                   </div>
                 </div>`
              : ''
          }

          ${
            expSpec && expSpec.abiFocus.pitfalls.length > 0
              ? `<div class="studio-surface">
                   <div class="card-label">Typische Verständnis- &amp; Klausurfallen</div>
                   <ul class="fref-bullet-list">
                     ${expSpec.abiFocus.pitfalls.map((p) => `<li>${renderRichMath(p)}</li>`).join('')}
                   </ul>
                   ${
                     expSpec.abiFocus.examTip
                       ? `<div class="fref-tip-line"><strong>Merkhilfe:</strong> ${renderRichMath(expSpec.abiFocus.examTip)}</div>`
                       : ''
                   }
                 </div>`
              : ''
          }

          ${
            siblingFormulas.length > 0
              ? `<div class="studio-surface">
                   <div class="card-label">Weitere Formeln zum Thema „${escapeAttr(expSpec?.shortTitle ?? '')}“</div>
                   <div class="var-pill-row">
                     ${siblingFormulas
                       .map(
                         (sf) => `<button class="var-pill" data-fs-id="${sf.id}">
                           <span>${renderRichMath(sf.name)}:</span> ${katexToHtml(sf.latex, false)}
                         </button>`
                       )
                       .join('')}
                   </div>
                 </div>`
              : ''
          }
        `
            : activeTab === 'solve'
              ? `
          <div class="studio-surface">
            <div class="card-label">Umstellen nach gesuchter Größe</div>
            <div class="var-pill-row">
              ${selected.variables
                .map(
                  (v) => `<button class="var-pill ${v.symbol === validVar ? 'active' : ''}" data-solve-var="${escapeAttr(v.symbol)}">
                    ${katexToHtml(v.symbol)} <span style="color:var(--text-muted);font-size:11px;">${renderRichMath(v.label)}${v.unit ? ` [${v.unit}]` : ''}</span>
                  </button>`
                )
                .join('')}
            </div>
            <div class="card-label" style="margin-top:6px;">Umformungsschritte</div>
            ${solved.steps
              .map(
                (st, idx) => `<div style="display:flex;flex-direction:column;gap:4px;">
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:var(--text-secondary);">
                  <span>${idx + 1}. ${renderRichMath(st.label)}</span>
                  ${st.op ? `<span class="mono" style="color:var(--text-primary);">${katexToHtml(st.op)}</span>` : ''}
                </div>
                <div class="formula-box">${katexToHtml(st.latex, true)}</div>
              </div>`
              )
              .join('')}
          </div>

          <div class="studio-surface">
            <div class="card-label">WTR-Rechner (mit SI-Präfixen &amp; Einheitenprüfung)</div>
            <div class="wtr-grid" id="wtr-inputs">
              ${inputVars
                .map((v, idx) => {
                  const def = defaultInputForUnit(v.symbol, v.unit);
                  const isConst = v.symbol in KNOWN_CONST_DEFAULTS;
                  return `<div class="wtr-input-box">
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;">
                      <span>${katexToHtml(v.symbol)} <span style="color:var(--text-muted);">${renderRichMath(v.label)}</span></span>
                      <span class="mono" style="font-size:10px;color:var(--text-muted);">${v.unit || '1'}</span>
                    </div>
                    <div class="wtr-input-row">
                      <input type="text" class="wtr-num-input" data-wtr-val="${idx}" data-wtr-sym="${escapeAttr(v.symbol)}" value="${isConst ? def.value.toExponential(3) : def.value}" />
                      ${
                        !isConst && v.unit
                          ? `<select class="lab-select" style="padding:3px 4px;font-size:10.5px;" data-wtr-pre="${idx}">
                              ${SI_PREFIXES.map(
                                (pr) =>
                                  `<option value="${pr.factor}" ${pr.power === def.prefixPower ? 'selected' : ''}>${pr.symbol || 'Basis'}</option>`
                              ).join('')}
                            </select>`
                          : ''
                      }
                    </div>
                  </div>`;
                })
                .join('')}
            </div>
            <div class="wtr-result-box" id="wtr-result-box"></div>
          </div>

          <div class="studio-surface">
            <div class="card-label">Selbst umstellen nach ${katexToHtml(validVar)}</div>
            <math-field id="fs-mathfield" virtual-keyboard-mode="manual"></math-field>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <button class="icon-btn primary" id="fs-check-btn">Prüfen</button>
              <button class="icon-btn" id="fs-fill-hint">Lösung einfügen</button>
              <span id="fs-feedback" style="font-size:12px;color:var(--text-secondary);"></span>
            </div>
          </div>
        `
              : `
          <div class="studio-surface">
            <div class="card-label">Naturkonstanten (CODATA-Referenz)</div>
            <table class="constants-table">
              <thead>
                <tr><th>Symbol</th><th>Größe</th><th>Wert</th><th>Einheit</th><th>Bedeutung</th></tr>
              </thead>
              <tbody>
                ${NATURAL_CONSTANTS.map(
                  (c) => `<tr>
                    <td>${katexToHtml(c.latex)}</td>
                    <td>${c.name}</td>
                    <td class="mono">${c.displayValue}</td>
                    <td>${katexToHtml(formatUnitLatex(c.unit), false)}</td>
                    <td style="color:var(--text-secondary);font-size:11.5px;">${renderRichMath(c.note)}</td>
                  </tr>`
                ).join('')}
              </tbody>
            </table>
          </div>

          <div class="studio-surface">
            <div class="card-label">SI-Präfixe (Zehnerpotenzen)</div>
            <table class="constants-table">
              <thead>
                <tr><th>Präfix</th><th>Zeichen</th><th>Faktor</th><th>Beispiel</th></tr>
              </thead>
              <tbody>
                ${SI_PREFIXES.map(
                  (p) => `<tr>
                    <td>${p.name}</td>
                    <td class="mono" style="font-weight:600;">${p.symbol || '–'}</td>
                    <td>${katexToHtml(p.latex)}</td>
                    <td>${renderRichMath(p.example)}</td>
                  </tr>`
                ).join('')}
              </tbody>
            </table>
          </div>
        `
        }
      </div>
    </div>
    ${renderLegalFooterHtml()}
    </div>
  `
  );

  // Live WTR calculation when in 'solve' tab
  const resultBox = container.querySelector('#wtr-result-box') as HTMLElement | null;
  if (resultBox) {
    const recalcWtr = () => {
      const siMap: Record<string, number> = {};
      const siDisplayParts: string[] = [];

      inputVars.forEach((v, idx) => {
        const inp = container.querySelector(`[data-wtr-val="${idx}"]`) as HTMLInputElement | null;
        const pre = container.querySelector(`[data-wtr-pre="${idx}"]`) as HTMLSelectElement | null;
        const rawNum = Number((inp?.value ?? '0').replace(',', '.'));
        const factor = pre ? Number(pre.value) : 1;
        const siVal = rawNum * factor;
        siMap[v.symbol] = siVal;
        const fmt = formatScientificGerman(siVal, 3);
        const uLatex = formatUnitLatex(v.unit);
        siDisplayParts.push(`${v.symbol} = ${fmt.latex}${uLatex ? `\\,${uLatex}` : ''}`);
      });

      const out = evaluateFormulaNumeric(solved.solvedLatex, siMap, {
        c: CONST.c,
        e: CONST.e,
        m_e: CONST.m_e,
        m_p: CONST.m_p,
        h: CONST.h,
        epsilon0: CONST.epsilon0,
        mu0: CONST.mu0,
        G: CONST.G,
        g: CONST.g,
      });

      if (out === null) {
        setSafeHtml(
          resultBox,
          `<div style="font-size:12px;color:var(--text-secondary);">Prüfe die Eingabewerte (ungültige Zahl oder Division durch 0).</div>`
        );
        return;
      }

      const fmtOut = formatScientificGerman(out, 3);
      const outUnitLatex = targetVarMeta?.unit ? formatUnitLatex(targetVarMeta.unit) : '';
      const unitStr = outUnitLatex ? `\\,${outUnitLatex}` : '';
      const siBreak = targetVarMeta?.unit ? getDerivedUnitBreakdown(targetVarMeta.unit) : null;
      setSafeHtml(
        resultBox,
        `
        <div style="font-size:11px;color:var(--text-muted);">1. In SI-Basiseinheiten:</div>
        <div style="font-size:12px;overflow-x:auto;">${katexToHtml(siDisplayParts.join(', \\quad '), false)}</div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">2. WTR-Ergebnis (3 signifikante Stellen):</div>
        <div style="font-size:16px;">${katexToHtml(`${validVar} \\approx ${fmtOut.latex}${unitStr}`, false)}</div>
        ${
          siBreak
            ? `<div class="si-wtr-breakdown"><span>SI-Aufteilung:</span> ${katexToHtml(siBreak.decompositionLatex, false)}</div>`
            : ''
        }
      `
      );
    };

    recalcWtr();
    container.querySelectorAll<HTMLInputElement>('[data-wtr-val]').forEach((inp) => {
      inp.addEventListener('input', recalcWtr);
    });
    container.querySelectorAll<HTMLSelectElement>('[data-wtr-pre]').forEach((sel) => {
      sel.addEventListener('change', recalcWtr);
    });
  }

  const searchInp = container.querySelector('#fs-search') as HTMLInputElement | null;
  searchInp?.addEventListener('input', () => {
    const pos = searchInp.selectionStart ?? searchInp.value.length;
    store.update({ formulaSearch: searchInp.value, formulaScope: searchInp.value ? 'all' : store.get().formulaScope });
    const nextInp = container.querySelector('#fs-search') as HTMLInputElement | null;
    if (nextInp) {
      nextInp.focus();
      nextInp.setSelectionRange(pos, pos);
    }
  });

  container.querySelector('#fs-abi-toggle')?.addEventListener('click', () => {
    store.update({ formulaAbiturOnly: !store.get().formulaAbiturOnly, formulaScope: 'all' });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-fs-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const scope = btn.dataset.fsScope as 'topic' | 'all';
      store.update({ formulaScope: scope, formulaDomainFilter: 'all', formulaSearch: '' });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-fs-dom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({ formulaDomainFilter: btn.dataset.fsDom as DomainId | 'all', formulaScope: 'all' });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-fs-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({ formulaTab: btn.dataset.fsTab as 'explain' | 'solve' | 'constants' });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-fs-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.fsId!;
      const f = ALL_FORMULAS.find((x) => x.id === id);
      store.update({
        selectedFormulaId: id,
        selectedSolveVar: f?.variables[1]?.symbol ?? f?.variables[0]?.symbol ?? '',
      });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-solve-var]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.update({ selectedSolveVar: btn.dataset.solveVar! });
    });
  });

  const openSelectedExp = () => {
    store.selectExperiment(selected.experimentId);
    store.update({ mode: 'lab' });
  };
  container.querySelector('#fs-open-lab')?.addEventListener('click', openSelectedExp);
  const anatomyPlate = container.querySelector('#fs-anatomy-plate') as HTMLElement | null;
  anatomyPlate?.addEventListener('click', openSelectedExp);
  anatomyPlate?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openSelectedExp();
    }
  });

  const mf = container.querySelector('#fs-mathfield') as MathFieldEl | null;
  const fb = container.querySelector('#fs-feedback') as HTMLElement | null;

  container.querySelector('#fs-fill-hint')?.addEventListener('click', () => {
    if (mf) mf.value = solved.solvedLatex;
  });

  container.querySelector('#fs-check-btn')?.addEventListener('click', () => {
    if (!mf || !fb) return;
    const res = checkStudentFormulaEquivalence(mf.value, solved.solvedLatex);
    fb.textContent = res.feedback;
    fb.style.color = res.correct ? 'var(--accent-forceEl)' : 'var(--accent-lorentz)';
  });
}
