import { parseSiNumberInput } from './siUnits';
import type { ParamValues } from './simulations/types';

export interface MysteryChallengeDef {
  expId: string;
  hiddenParamKey: string;
  targetLabel: string;
  targetSymbolLatex: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  /** Relative tolerance if the user submits no explicit uncertainty (e.g. 0.06 = ±6%). */
  defaultTolRel: number;
  /** Optional parameter overrides applied when starting the Mystery lab (e.g., disable autoHover). */
  setupOverrides?: ParamValues;
  instruction: string;
  methodHint: string;
}

export interface ActiveMysteryState {
  expId: string;
  hiddenParamKey: string;
  targetValue: number;
  seed: number;
  attempts: number;
  solved: boolean;
  lastFeedback: string;
  lastOk: boolean;
}

export const MYSTERY_CHALLENGES: Record<string, MysteryChallengeDef> = {
  'em-fadenstrahl': {
    expId: 'em-fadenstrahl',
    hiddenParamKey: 'bField',
    targetLabel: 'Unbekannte Flussdichte',
    targetSymbolLatex: 'B',
    unit: 'mT',
    min: 0.7,
    max: 2.6,
    step: 0.05,
    defaultTolRel: 0.05,
    setupOverrides: { beamMode: 'circle', heaterV: 6.3, helixAngle: 0 },
    instruction:
      'Bestimme die verborgene magnetische Flussdichte $B$ der Helmholtz-Spulen durch Variation der Beschleunigungsspannung $U_{\\text{B}}$ und Messung des Kreisbahnradius $r$.',
    methodHint: 'Nutze $B = \\frac{1}{r}\\sqrt{\\frac{2 m_{\\text{e}} U_{\\text{B}}}{e}}$ oder linearisiere $r^2$ über $U_{\\text{B}}$ im Messlabor.',
  },
  'em-millikan': {
    expId: 'em-millikan',
    hiddenParamKey: 'nCharge',
    targetLabel: 'Verborgene Ladungszahl',
    targetSymbolLatex: 'n',
    unit: 'e',
    min: 1,
    max: 7,
    step: 1,
    defaultTolRel: 0.04,
    setupOverrides: { autoHover: false, voltage: 120 },
    instruction:
      'Regle die Kondensatorspannung $U$ so ein, dass das Öltröpfchen exakt schwebt, und bestimme daraus die ganzzahlige Elementarladungszahl $n = Q/e$.',
    methodHint: 'Im Schwebezustand gilt $F_{\\text{el}} = F_{\\text{G}} - F_{\\text{A}}$, also $q = \\frac{m_{\\text{eff}} g d}{U}$ und $n = q/e$.',
  },
  'q-photo': {
    expId: 'q-photo',
    hiddenParamKey: 'wavelengthNm',
    targetLabel: 'Unbekannte Lichtwellenlänge',
    targetSymbolLatex: '\\lambda',
    unit: 'nm',
    min: 240,
    max: 490,
    step: 5,
    defaultTolRel: 0.04,
    setupOverrides: { cathode: 'Cs', counterVoltage: 0.2 },
    instruction:
      'Bestimme die unbekannte Wellenlänge $\\lambda$ des monochromatischen Lichts mithilfe der Gegenspannungsmethode an der Cäsium-Kathode ($W_{\\text{A}} = 2{,}14\\,\\text{eV}$).',
    methodHint: 'Erhöhe $U_{\\text{g}}$, bis der Photostrom gerade $0$ wird. Dann gilt $\\lambda = \\frac{hc}{e U_{\\text{g}} + W_{\\text{A}}}$.',
  },
  'wave-optics': {
    expId: 'wave-optics',
    hiddenParamKey: 'slitDistUm',
    targetLabel: 'Unbekannte Gitterkonstante',
    targetSymbolLatex: 'd',
    unit: 'µm',
    min: 6,
    max: 24,
    step: 1,
    defaultTolRel: 0.05,
    setupOverrides: { opticMode: 'grating', whiteLight: false, incidentDeg: 0, mediumN: 1.0 },
    instruction:
      'Ermittle die unbekannte Spalt-/Gitterkonstante $d$ aus der Beugungsfigur und dem Winkel der 1. Hauptordnung bei bekannter Laserwellenlänge $\\lambda$.',
    methodHint: 'Aus $\\sin(\\alpha_1) = \\lambda / d$ folgt $d = \\lambda / \\sin(\\alpha_1)$.',
  },
  'wave-pendulum': {
    expId: 'wave-pendulum',
    hiddenParamKey: 'length',
    targetLabel: 'Verborgene Fadenlänge',
    targetSymbolLatex: 'l',
    unit: 'm',
    min: 0.6,
    max: 2.8,
    step: 0.1,
    defaultTolRel: 0.05,
    setupOverrides: { pendulumKind: 'string', pendulumModel: 'smallAngle', damping: 0 },
    instruction:
      'Bestimme die unbekannte Fadenlänge $l$ des Fadenpendels aus der gemessenen Schwingungsdauer $T$ (Graph oder Telemetrie).',
    methodHint: 'Aus $T = 2\\pi\\sqrt{l/g}$ folgt $l = g\\left(\\frac{T}{2\\pi}\\right)^2$.',
  },
  'em-rc-rl': {
    expId: 'em-rc-rl',
    hiddenParamKey: 'capacitanceMf',
    targetLabel: 'Unbekannte Kapazität',
    targetSymbolLatex: 'C',
    unit: 'mF',
    min: 3,
    max: 28,
    step: 1,
    defaultTolRel: 0.06,
    setupOverrides: { circuitType: 'RC', sourceModel: 'lab', switchClosed: true, autoCycle: false },
    instruction:
      'Bestimme die verborgene Kapazität $C$ des Kondensators aus der Zeitkonstante $\\tau = R \\cdot C$ der Lade- oder Entladekurve.',
    methodHint: 'Bei $t = \\tau$ erreicht $U_{\\text{C}}$ genau $63{,}2\\,\\%$ von $U_0$ (oder linearisiere $\\ln(I)$ über $t$ im Messlabor).',
  },
  'ef-cavendish': {
    expId: 'ef-cavendish',
    hiddenParamKey: 'bigMass',
    targetLabel: 'Unbekannte Bleimasse',
    targetSymbolLatex: 'M',
    unit: 'kg',
    min: 0.8,
    max: 3.4,
    step: 0.1,
    defaultTolRel: 0.06,
    setupOverrides: { massSide: 'pos' },
    instruction:
      'Bestimme die unbekannte schwere Masse $M$ der Cavendish-Drehwaage durch Variation des Abstands $r$ und Auswertung der Gravitationskraft.',
    methodHint: 'Nutze $F_{\\text{G}} = G\\frac{M m}{r^2}$ bzw. die $1/r^2$-Linearisierung im Messlabor.',
  },
  'ef-fall': {
    expId: 'ef-fall',
    hiddenParamKey: 'height',
    targetLabel: 'Verborgene Fallhöhe',
    targetSymbolLatex: 'h',
    unit: 'm',
    min: 2.0,
    max: 11.5,
    step: 0.25,
    defaultTolRel: 0.05,
    setupOverrides: { medium: 'vacuum' },
    instruction:
      'Ermittle die unbekannte Fallhöhe $h$ im Vakuum aus der gemessenen Fallzeit $t$ und der Auftreffgeschwindigkeit $v$.',
    methodHint: 'Im freien Fall gilt $h = \\frac{1}{2} g t^2 = \\frac{v^2}{2g}$.',
  },
  'th-car-brake': {
    expId: 'th-car-brake',
    hiddenParamKey: 'massKg',
    targetLabel: 'Unbekannte Fahrzeugmasse',
    targetSymbolLatex: 'm',
    unit: 'kg',
    min: 1000,
    max: 2800,
    step: 50,
    defaultTolRel: 0.06,
    setupOverrides: { driveMode: 'emergency', regenMode: false, v0Kmh: 150 },
    instruction:
      'Bestimme die unbekannte Fahrzeugmasse $m$ aus der bei der Vollbremsung freigesetzten kinetischen Energie bzw. Scheibenerwärmung $\\Delta T$.',
    methodHint: 'Es gilt $E_{\\text{kin}} = \\frac{1}{2} m v_0^2 = c_{\\text{Scheibe}} m_{\\text{Scheibe}} \\Delta T$.',
  },
  'q-xray': {
    expId: 'q-xray',
    hiddenParamKey: 'uAccelKv',
    targetLabel: 'Verborgene Anodenspannung',
    targetSymbolLatex: 'U_{\\text{B}}',
    unit: 'kV',
    min: 20,
    max: 90,
    step: 2,
    defaultTolRel: 0.04,
    setupOverrides: { anode: 'Mo' },
    instruction:
      'Lies die kurzwellige Grenze $\\lambda_{\\min}$ im Röntgenspektrum ab und berechne daraus die verborgene Beschleunigungsspannung $U_{\\text{B}}$.',
    methodHint: 'Nach dem Duane-Hunt-Gesetz gilt $U_{\\text{B}} = \\frac{h c}{e \\cdot \\lambda_{\\min}}$.',
  },
};

export function hasMysteryChallenge(expId: string): boolean {
  return Object.prototype.hasOwnProperty.call(MYSTERY_CHALLENGES, expId);
}

export function createMysteryChallenge(expId: string, seed = Date.now()): ActiveMysteryState | null {
  const def = MYSTERY_CHALLENGES[expId];
  if (!def) return null;
  // Deterministic LCG from seed
  const s = (Math.abs(Math.floor(seed)) * 1664525 + 1013904223) >>> 0;
  const u = (s % 10000) / 10000;
  const steps = Math.max(1, Math.round((def.max - def.min) / def.step));
  const pickedStep = Math.round(u * steps);
  const rawVal = def.min + pickedStep * def.step;
  const targetValue = Number(rawVal.toFixed(4));
  return {
    expId,
    hiddenParamKey: def.hiddenParamKey,
    targetValue,
    seed,
    attempts: 0,
    solved: false,
    lastFeedback: '',
    lastOk: false,
  };
}

export interface MysteryEvalResult {
  ok: boolean;
  relErrorPct: number;
  feedback: string;
}

/**
 * Evaluates a user's measured estimate + optional uncertainty (±Δ) against the true secret value.
 * Passes if either:
 *  - User provided a reasonable uncertainty Δ (<= 15% of estimate) and true value lies inside [est - Δ, est + Δ], OR
 *  - Relative deviation |est - true| / true <= defaultTolRel.
 */
export function evaluateMysteryEstimate(
  state: ActiveMysteryState,
  rawEstimate: string,
  rawUncertainty?: string
): MysteryEvalResult {
  const def = MYSTERY_CHALLENGES[state.expId];
  if (!def) return { ok: false, relErrorPct: 100, feedback: 'Unbekannte Laborprüfung.' };

  const est = parseSiNumberInput(rawEstimate);
  if (est === null || !Number.isFinite(est)) {
    return { ok: false, relErrorPct: 100, feedback: 'Bitte einen gültigen Zahlenwert eingeben (z. B. 1,45).' };
  }

  const unc = rawUncertainty && rawUncertainty.trim() ? parseSiNumberInput(rawUncertainty) : null;
  const truth = state.targetValue;
  const absErr = Math.abs(est - truth);
  const relErr = truth !== 0 ? absErr / Math.abs(truth) : absErr;
  const relErrorPct = relErr * 100;

  if (unc !== null && unc > 0) {
    const maxAllowedUnc = Math.max(def.step * 2, Math.abs(truth) * 0.15);
    if (unc > maxAllowedUnc) {
      return {
        ok: false,
        relErrorPct,
        feedback: `Messunsicherheit ±${unc.toFixed(2).replace('.', ',')} ${def.unit} ist zu groß (> 15 %). Bitte präziser messen.`,
      };
    }
    if (absErr <= unc) {
      return {
        ok: true,
        relErrorPct,
        feedback: `Bestanden! Wahrer Wert: ${truth.toString().replace('.', ',')} ${def.unit} liegt im Messintervall (Δ = ${relErrorPct.toFixed(1).replace('.', ',')} %).`,
      };
    }
    return {
      ok: false,
      relErrorPct,
      feedback: `Noch außerhalb des Intervalls (Abweichung ${relErrorPct.toFixed(1).replace('.', ',')} %). Tipp: ${def.methodHint}`,
    };
  }

  if (relErr <= def.defaultTolRel || absErr <= def.step * 0.51) {
    return {
      ok: true,
      relErrorPct,
      feedback: `Treffer! Wahrer Wert: ${truth.toString().replace('.', ',')} ${def.unit} (Abweichung ${relErrorPct.toFixed(1).replace('.', ',')} %).`,
    };
  }

  const dir = est < truth ? 'zu klein' : 'zu groß';
  return {
    ok: false,
    relErrorPct,
    feedback: `Wert ist ${dir} (Abweichung ${relErrorPct.toFixed(1).replace('.', ',')} %). Prüfe Messwerte oder linearisiere im Messlabor.`,
  };
}
