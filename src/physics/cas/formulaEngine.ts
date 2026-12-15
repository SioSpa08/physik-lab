import { ComputeEngine } from '@cortex-js/compute-engine';
import type { FormulaEntry } from '../curriculum/catalogTypes';

let engineSingleton: ComputeEngine | null = null;

function getCE(): ComputeEngine {
  if (!engineSingleton) {
    engineSingleton = new ComputeEngine();
  }
  return engineSingleton;
}

export interface SolveResult {
  targetSymbol: string;
  originalLatex: string;
  solvedLatex: string;
  steps: Array<{ label: string; op?: string; latex: string }>;
  engineUsed: 'cortex-cas' | 'symbolic-table';
}

/**
 * Normalizes Physics LaTeX identifiers with subscripts/Greek letters into clean CAS tokens
 * so ComputeEngine can algebraically manipulate them without treating `v_0` or `U_B` as invalid syntax.
 */
function sanitizeLatexForCAS(latex: string): {
  clean: string;
  restore: (out: string) => string;
  mapVar: (v: string) => string;
} {
  const tokenMap: Array<[string, string]> = [
    ['E_{\\text{kin},\\max}', 'Ekinmax'],
    ['E_{\\text{kin}}', 'Ekin'],
    ['E_{\\text{el}}', 'Eel'],
    ['E_{\\text{mag}}', 'Emag'],
    ['E_{\\text{Ph}}', 'Eph'],
    ['F_{\\text{el}}', 'Fel'],
    ['p_{\\text{Ph}}', 'Pph'],
    ['U_{\\max}', 'Umax'],
    ['\\lambda_{\\min}', 'Lmin'],
    ['\\Delta t_0', 'dtzero'],
    ['\\Delta t', 'dt'],
    ['\\Delta x', 'dx'],
    ['\\Delta p_x', 'dpx'],
    ['\\Delta E', 'dE'],
    ['\\Delta U', 'dU'],
    ['\\Delta m', 'dm'],
    ['\\varepsilon_0', 'epszero'],
    ['\\varepsilon_r', 'epsr'],
    ['\\mu_0', 'muzero'],
    ['\\mu_r', 'mur'],
    ['\\lambda', 'lam'],
    ['\\omega', 'omg'],
    ['\\alpha', 'alp'],
    ['\\theta', 'tht'],
    ['\\tau', 'tauv'],
    ['\\Phi', 'Phiv'],
    ['\\mu', 'muv'],
    ['\\psi', 'psiv'],
    ['T_{1/2}', 'Thalf'],
    ['d_{1/2}', 'dhalf'],
    ['U_{\\text{B}}', 'Ub'],
    ['U_{\\text{y}}', 'Uy'],
    ['U_{\\text{P}}', 'Up'],
    ['U_{\\text{H}}', 'Uh'],
    ['m_{\\text{e}}', 'melec'],
    ['m_{\\text{p}}', 'mprot'],
    ['\\varepsilon_{\\text{r}}', 'epsr'],
    ['\\mu_{\\text{r}}', 'mur'],
    ['F_C', 'Fc'],
    ['F_L', 'Fl'],
    ['F_Z', 'Fz'],
    ['F_G', 'Fg'],
    ['F_R', 'Fr'],
    ['F_N', 'Fn'],
    ['U_H', 'Uh'],
    ['U_B', 'Ub'],
    ['U_P', 'Up'],
    ['U_g', 'Ug'],
    ['W_A', 'Wa'],
    ['E_B', 'Eb'],
    ['E_n', 'En'],
    ['I_0', 'Izero'],
    ['N_0', 'Nzero'],
    ['m_0', 'mzero'],
    ['m_1', 'mone'],
    ['m_2', 'mtwo'],
    ['q_1', 'qone'],
    ['q_2', 'qtwo'],
    ['v_0', 'vzero'],
    ['h_0', 'hzero'],
  ];

  let clean = latex;
  for (const [orig, sym] of tokenMap) {
    clean = clean.split(orig).join(sym);
  }

  const mapVar = (v: string): string => {
    for (const [orig, sym] of tokenMap) {
      if (v === orig) return sym;
    }
    return v;
  };

  const restore = (out: string): string => {
    let res = out;
    // Sort longest token first to prevent partial replacements
    const sorted = [...tokenMap].sort((a, b) => b[1].length - a[1].length);
    for (const [orig, sym] of sorted) {
      res = res.split(`\\operatorname{${sym}}`).join(orig);
      res = res.split(sym).join(orig);
    }
    return res;
  };

  return { clean, restore, mapVar };
}

/**
 * Symbolically rearranges any Abitur formula for the clicked target variable using CortexJS Compute Engine,
 * with verified physics-domain fallback when multiple branches (e.g. ±√) occur.
 */
export function solveFormulaForVariable(entry: FormulaEntry, targetSymbol: string): SolveResult {
  const preVerified = entry.rearrangements?.[targetSymbol];
  const { clean, restore, mapVar } = sanitizeLatexForCAS(entry.latex);
  const casVar = mapVar(targetSymbol);

  const manual = entry.manualSteps?.[targetSymbol];
  const buildSteps = (solved: string): Array<{ label: string; op?: string; latex: string }> => {
    if (manual && manual.length > 0) {
      return [
        { label: 'Ausgangsgleichung', latex: entry.latex },
        ...manual.map((m, idx) => ({
          label: idx === manual.length - 1 ? `Endergebnis (nach $${targetSymbol}$ aufgelöst)` : `Umformungsschritt ${idx + 1}`,
          op: m.op,
          latex: m.latex,
        })),
      ];
    }
    return [
      { label: 'Ausgangsgleichung', latex: entry.latex },
      { label: `Nach $${targetSymbol}$ umgestellt`, latex: solved },
    ];
  };

  try {
    const ce = getCE();
    const expr = ce.parse(clean);
    const solutions = expr.solve(casVar);
    if (solutions && solutions.length > 0) {
      const chosen =
        solutions.find((s) => !s.latex.trim().startsWith('-')) ?? solutions[0];
      const rhsLatex = restore(chosen.latex);
      const solved = preVerified ?? `${targetSymbol} = ${rhsLatex}`;

      return {
        targetSymbol,
        originalLatex: entry.latex,
        solvedLatex: solved,
        steps: buildSteps(solved),
        engineUsed: preVerified ? 'symbolic-table' : 'cortex-cas',
      };
    }
  } catch {
    // Graceful fallback below
  }

  const fallback = preVerified ?? entry.latex;
  return {
    targetSymbol,
    originalLatex: entry.latex,
    solvedLatex: fallback,
    steps: buildSteps(fallback),
    engineUsed: 'symbolic-table',
  };
}

function numberToLatexLiteral(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e-3 && abs < 1e6) {
    return `(${Number(n.toPrecision(10))})`;
  }
  const exp = Math.floor(Math.log10(abs));
  const mant = n / Math.pow(10, exp);
  return `(${mant.toPrecision(10)} \\cdot 10^{${exp}})`;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Evaluates a rearranged formula's right-hand side numerically with SI values and natural constants
 * so students can verify their scientific-calculator (WTR) computations cleanly.
 */
export function evaluateFormulaNumeric(
  solvedLatex: string,
  siValuesBySymbol: Record<string, number>,
  constantsMap: Record<string, number>
): number | null {
  try {
    const ce = getCE();
    const rhsRaw = solvedLatex.includes('=')
      ? solvedLatex.split('=').slice(1).join('=').trim()
      : solvedLatex.trim();

    // Combine explicit user SI inputs with standard CODATA constants (user overrides take precedence)
    const allValues: Record<string, number> = {
      '\\varepsilon_0': constantsMap.epsilon0 ?? 8.8541878128e-12,
      '\\mu_0': constantsMap.mu0 ?? 1.25663706212e-6,
      'm_{\\text{e}}': constantsMap.m_e ?? 9.1093837015e-31,
      m_e: constantsMap.m_e ?? 9.1093837015e-31,
      'm_{\\text{p}}': constantsMap.m_p ?? 1.67262192369e-27,
      m_p: constantsMap.m_p ?? 1.67262192369e-27,
      e: constantsMap.e ?? 1.602176634e-19,
      h: constantsMap.h ?? 6.62607015e-34,
      c: constantsMap.c ?? 2.99792458e8,
      g: constantsMap.g ?? 9.81,
      G: constantsMap.G ?? 6.6743e-11,
      ...siValuesBySymbol,
    };

    // Sort longest symbol first so compound tokens (U_{\text{B}}, m_{\text{e}}, \varepsilon_0) replace before single letters
    const entries = Object.entries(allValues)
      .filter(([, v]) => Number.isFinite(v))
      .sort((a, b) => b[0].length - a[0].length);

    let subbed = rhsRaw;
    for (const [sym, val] of entries) {
      const lit = numberToLatexLiteral(val);
      if (/^[A-Za-z]$/.test(sym)) {
        // Single ASCII letter: avoid replacing inside LaTeX commands (\frac, \text, \sqrt, \cdot) or inside words
        const rx = new RegExp(`(?<![\\\\A-Za-z])${escapeRegExp(sym)}(?![A-Za-z])`, 'g');
        subbed = subbed.replace(rx, lit);
      } else {
        subbed = subbed.split(sym).join(lit);
      }
    }

    const numExpr = ce.parse(subbed).N();
    const rawVal = numExpr.valueOf();
    const numeric = typeof rawVal === 'number' ? rawVal : Number(rawVal);
    return Number.isFinite(numeric) ? numeric : null;
  } catch {
    return null;
  }
}

/**
 * Verifies a user-entered LaTeX rearrangement from MathLive <math-field> against the expected formula
 * using CortexJS Compute Engine symbolic equivalence (`isSame` / `isEqual`).
 */
export function checkStudentFormulaEquivalence(
  userLatex: string,
  expectedLatex: string
): { correct: boolean; feedback: string } {
  const trimmed = userLatex.trim();
  if (!trimmed) {
    return { correct: false, feedback: 'Bitte gib zuerst eine umgestellte Gleichung ein.' };
  }

  try {
    const ce = getCE();
    const uSan = sanitizeLatexForCAS(trimmed).clean;
    const eSan = sanitizeLatexForCAS(expectedLatex).clean;

    // Allow student to enter either full equation `B = ...` or just the RHS expression
    const uRhs = uSan.includes('=') ? uSan.split('=').slice(1).join('=') : uSan;
    const eRhs = eSan.includes('=') ? eSan.split('=').slice(1).join('=') : eSan;

    const uExpr = ce.parse(uRhs).simplify();
    const eExpr = ce.parse(eRhs).simplify();

    if (uExpr.isSame(eExpr) || uExpr.isEqual(eExpr) === true) {
      return {
        correct: true,
        feedback: 'Korrekt! Dein Term ist mathematisch äquivalent zur Zielformel.',
      };
    }

    // Secondary check: difference simplifies to 0
    const diff = ce.box(['Subtract', uExpr, eExpr]).simplify();
    if (diff.isEqual(0) === true || diff.latex === '0') {
      return {
        correct: true,
        feedback: 'Korrekt! Die algebraische Umformung stimmt exakt.',
      };
    }

    return {
      correct: false,
      feedback: 'Noch nicht äquivalent — prüfe Zähler/Nenner, Vorzeichen oder Wurzeln.',
    };
  } catch {
    return {
      correct: false,
      feedback: 'Ausdruck konnte nicht geparst werden — prüfe Klammern und Bruchstriche.',
    };
  }
}
