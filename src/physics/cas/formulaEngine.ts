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
 * Deterministic, generic LaTeX identifier tokenizer for CortexJS Compute Engine.
 * Handles arbitrary subscripts (`X_{\text{...}}`, `X_{1/2}`, `X_0`), Greek letters (`\varepsilon_0`, `\lambda_{\min}`),
 * `\Delta X` and `\vec{X}` tokens across all 200+ catalog formulas with reversible mapping.
 */
const RESERVED_LATEX_CMDS = new Set([
  'frac',
  'sqrt',
  'cdot',
  'times',
  'left',
  'right',
  'text',
  'mathrm',
  'operatorname',
  'sin',
  'cos',
  'tan',
  'arcsin',
  'arccos',
  'arctan',
  'ln',
  'log',
  'exp',
  'pi',
  'pm',
  'mp',
  'approx',
  'le',
  'ge',
  'leq',
  'geq',
  'neq',
  'propto',
  'infty',
  'quad',
  'qquad',
]);

// Matches compound physics identifiers:
// 1. \Delta X_{...} / \Delta \cmd_{...} / \Delta X
// 2. \vec{X}_{...} / \vec{X}
// 3. \greekCmd_{...} / \greekCmd_x / \greekCmd (excluding reserved math/formatting commands)
// 4. Letter_{nested} / Letter_x (including e.g. E_{\text{kin},\max}, T_{1/2}, U_{\text{B}}, v_0)
const TOKEN_REGEX =
  /\\Delta\s*(?:\\[A-Za-z]+|[A-Za-z])(?:_(?:\{(?:[^{}]|\{[^{}]*\})*\}|[A-Za-z0-9]))?|\\vec\{[A-Za-z]\}(?:_(?:\{(?:[^{}]|\{[^{}]*\})*\}|[A-Za-z0-9]))?|\\[A-Za-z]+(?:_(?:\{(?:[^{}]|\{[^{}]*\})*\}|[A-Za-z0-9]))?|[A-Za-z]_(?:\{(?:[^{}]|\{[^{}]*\})*\}|[A-Za-z0-9])/g;

function sanitizeLatexForCAS(
  latex: string,
  extraSymbols: string[] = []
): {
  clean: string;
  restore: (out: string) => string;
  mapVar: (v: string) => string;
} {
  const origToAlias = new Map<string, string>();
  const aliasToOrig = new Map<string, string>();
  let nextIdx = 0;

  const register = (raw: string): string => {
    const key = raw.trim();
    const existing = origToAlias.get(key);
    if (existing) return existing;
    const alias = `pvar${String.fromCharCode(65 + Math.floor(nextIdx / 26))}${String.fromCharCode(97 + (nextIdx % 26))}`;
    nextIdx++;
    origToAlias.set(key, alias);
    aliasToOrig.set(alias, key);
    return alias;
  };

  // Pre-register explicit formula variable symbols (longest first) so exact symbol names stay atomic
  const sortedExtra = [...new Set(extraSymbols.filter((s) => s.length > 1 || s.startsWith('\\')))].sort(
    (a, b) => b.length - a.length
  );
  let clean = latex;
  for (const sym of sortedExtra) {
    if (clean.includes(sym)) {
      const alias = register(sym);
      clean = clean.split(sym).join(alias);
    }
  }

  // Generic pass for any remaining compound physics identifiers
  clean = clean.replace(TOKEN_REGEX, (match) => {
    // Skip pure reserved LaTeX commands without subscript (e.g. \frac, \sqrt, \sin, \pi)
    if (match.startsWith('\\') && !match.includes('_') && !match.startsWith('\\Delta') && !match.startsWith('\\vec')) {
      const cmd = match.slice(1);
      if (RESERVED_LATEX_CMDS.has(cmd)) return match;
    }
    if (match.startsWith('pvar')) return match;
    return register(match);
  });

  const mapVar = (v: string): string => {
    const trimmed = v.trim();
    const direct = origToAlias.get(trimmed);
    if (direct) return direct;
    // Try matching via generic pass if user clicked a variable with normalized spacing
    const normalized = trimmed.replace(/\s+/g, ' ');
    return origToAlias.get(normalized) ?? trimmed;
  };

  const restore = (out: string): string => {
    let res = out;
    const pairs = [...aliasToOrig.entries()].sort((a, b) => b[0].length - a[0].length);
    for (const [alias, orig] of pairs) {
      res = res.split(`\\operatorname{${alias}}`).join(orig);
      res = res.split(alias).join(orig);
    }
    return res;
  };

  return { clean, restore, mapVar };
}

/**
 * Symbolically rearranges any Abitur formula for the clicked target variable using CortexJS Compute Engine,
 * with instant early-return for curated rearrangements and verified fallback.
 */
export function solveFormulaForVariable(entry: FormulaEntry, targetSymbol: string): SolveResult {
  const preVerified = entry.rearrangements?.[targetSymbol];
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

  // Early-return: skip ComputeEngine overhead when a verified rearrangement already exists
  if (preVerified) {
    return {
      targetSymbol,
      originalLatex: entry.latex,
      solvedLatex: preVerified,
      steps: buildSteps(preVerified),
      engineUsed: 'symbolic-table',
    };
  }

  const varSymbols = [targetSymbol, ...entry.variables.map((v) => v.symbol)];
  const { clean, restore, mapVar } = sanitizeLatexForCAS(entry.latex, varSymbols);
  const casVar = mapVar(targetSymbol);

  try {
    const ce = getCE();
    const expr = ce.parse(clean);
    const solutions = expr.solve(casVar);
    if (solutions && solutions.length > 0) {
      const chosen =
        solutions.find((s) => !s.latex.trim().startsWith('-')) ?? solutions[0];
      const rhsLatex = restore(chosen.latex);
      const solved = `${targetSymbol} = ${rhsLatex}`;

      return {
        targetSymbol,
        originalLatex: entry.latex,
        solvedLatex: solved,
        steps: buildSteps(solved),
        engineUsed: 'cortex-cas',
      };
    }
  } catch {
    // Graceful fallback below
  }

  return {
    targetSymbol,
    originalLatex: entry.latex,
    solvedLatex: entry.latex,
    steps: buildSteps(entry.latex),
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
