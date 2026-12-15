import 'mathlive';
import { CONST, NATURAL_CONSTANTS, SI_PREFIXES } from '../physics/constants';
import { ALL_FORMULAS, DOMAINS, EXPERIMENT_BY_ID } from '../physics/curriculum/catalog';
import type { DomainId } from '../physics/curriculum/catalogTypes';
import { formatUnitLatex, getDerivedUnitBreakdown } from '../physics/siUnits';
import {
  checkStudentFormulaEquivalence,
  evaluateFormulaNumeric,
  solveFormulaForVariable,
} from '../physics/cas/formulaEngine';
import { store } from '../state/store';
import { escapeAttr, setSafeHtml } from './domSafe';
import { formatScientificGerman, katexToHtml, renderRichMath } from './katexHelper';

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

function defaultInputForUnit(symbol: string, unit: string): { value: number; prefixPower: number } {
  if (symbol in KNOWN_CONST_DEFAULTS) {
    return { value: KNOWN_CONST_DEFAULTS[symbol], prefixPower: 0 };
  }
  if (unit === 'V') return { value: 1.5, prefixPower: 3 }; // 1.5 kV
  if (unit === 'm') return { value: 5.0, prefixPower: -2 }; // 5 cm
  if (unit === 'T') return { value: 1.4, prefixPower: -3 }; // 1.4 mT
  if (unit === 'C') return { value: 1.602e-19, prefixPower: 0 };
  if (unit === 'kg') return { value: 9.109e-31, prefixPower: 0 };
  if (unit === 'm/s') return { value: 2.3e7, prefixPower: 0 };
  if (unit === 'F') return { value: 100, prefixPower: -12 };
  if (unit === 'A') return { value: 2.0, prefixPower: 0 };
  if (unit === 's') return { value: 1.0, prefixPower: 0 };
  return { value: 2.0, prefixPower: 0 };
}

export function renderFormulaStudio(container: HTMLElement): void {
  const s = store.get();
  const q = s.formulaSearch.trim().toLowerCase();
  const domFilter = s.formulaDomainFilter;
  const activeExp = EXPERIMENT_BY_ID[s.experimentId];
  const topicOnly = s.formulaScope === 'topic' && !q && domFilter === 'all' && Boolean(activeExp);

  const filtered = ALL_FORMULAS.filter((f) => {
    if (topicOnly && activeExp && f.experimentId !== activeExp.id) return false;
    if (!topicOnly && domFilter !== 'all' && f.domain !== domFilter) return false;
    if (!q) return true;
    return (
      f.name.toLowerCase().includes(q) ||
      f.latex.toLowerCase().includes(q) ||
      f.variables.some((v) => v.label.toLowerCase().includes(q))
    );
  });

  const selected =
    filtered.find((f) => f.id === s.selectedFormulaId) ??
    ALL_FORMULAS.find((f) => f.id === s.selectedFormulaId) ??
    filtered[0] ??
    ALL_FORMULAS[0];

  const validVar =
    selected.variables.find((v) => v.symbol === s.selectedSolveVar)?.symbol ??
    selected.variables[1]?.symbol ??
    selected.variables[0]?.symbol ??
    '';

  const targetVarMeta = selected.variables.find((v) => v.symbol === validVar);
  const solved = solveFormulaForVariable(selected, validVar);
  const expSpec = EXPERIMENT_BY_ID[selected.experimentId];

  const inputVars = selected.variables.filter((v) => v.symbol !== validVar);

  setSafeHtml(
    container,
    `
    <div style="display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:12px;border-bottom:1px solid var(--border-hairline);padding-bottom:12px;">
      <div style="display:flex;align-items:baseline;gap:12px;">
        <h2 style="font-size:20px;font-weight:500;letter-spacing:-0.015em;">Formeln</h2>
        <span class="mono" style="font-size:12px;color:var(--text-muted);">${filtered.length} von ${ALL_FORMULAS.length}</span>
      </div>
      <button class="icon-btn primary" id="fs-open-lab">Simulation öffnen (${expSpec?.shortTitle ?? ''})</button>
    </div>

    <div class="studio-grid">
      <div class="formula-list-card">
        <div class="tool-segment" style="margin-bottom:6px;width:100%;">
          <button class="seg-btn ${s.formulaScope === 'topic' ? 'active' : ''}" data-fs-scope="topic" style="flex:1;">${activeExp?.shortTitle ?? 'Thema'}</button>
          <button class="seg-btn ${s.formulaScope === 'all' ? 'active' : ''}" data-fs-scope="all" style="flex:1;">Alle (${ALL_FORMULAS.length})</button>
        </div>
        <input id="fs-search" class="search-input" type="search" placeholder="Suchen" value="${escapeAttr(s.formulaSearch)}" />
        <div class="domain-chips" style="margin:4px 0 6px;">
          <button class="chip ${domFilter === 'all' && s.formulaScope === 'all' ? 'active' : ''}" data-fs-dom="all">Alle</button>
          ${DOMAINS.map(
            (d) =>
              `<button class="chip ${domFilter === d.id && s.formulaScope === 'all' ? 'active' : ''}" data-fs-dom="${d.id}">${d.code}</button>`
          ).join('')}
        </div>
        ${filtered
          .map(
            (f) => `<button class="formula-row-btn ${f.id === selected.id ? 'active' : ''}" data-fs-id="${f.id}">
              <div style="font-size:11.5px;font-weight:600;">${f.name}</div>
              <div>${katexToHtml(f.latex, false)}</div>
            </button>`
          )
          .join('')}
      </div>

      <div style="display:flex;flex-direction:column;gap:14px;">
        <div class="studio-surface">
          <div class="card-label">${selected.name}</div>
          <div class="formula-box" style="font-size:16px;">${katexToHtml(selected.latex, true)}</div>
          <div class="card-label" style="margin-top:4px;">Umstellen nach</div>
          <div class="var-pill-row">
            ${selected.variables
              .map(
                (v) => `<button class="var-pill ${v.symbol === validVar ? 'active' : ''}" data-solve-var="${escapeAttr(v.symbol)}">
                  ${katexToHtml(v.symbol)} <span style="color:var(--text-muted);font-size:11px;">${renderRichMath(v.label)}${v.unit ? ` [${v.unit}]` : ''}</span>
                </button>`
              )
              .join('')}
          </div>
        </div>

        <div class="studio-surface">
          <div class="card-label">Umformungsschritte</div>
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
          <div class="card-label">WTR-Rechner</div>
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

        <div class="studio-surface">
          <div class="card-label">SI-Präfixe</div>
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

        <div class="studio-surface">
          <div class="card-label">Naturkonstanten (CODATA)</div>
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
      </div>
    </div>
  `
  );

  // Live WTR recalculation function
  const resultBox = container.querySelector('#wtr-result-box') as HTMLElement | null;
  const recalcWtr = () => {
    if (!resultBox) return;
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

  container.querySelector('#fs-open-lab')?.addEventListener('click', () => {
    store.selectExperiment(selected.experimentId);
    store.update({ mode: 'lab' });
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
