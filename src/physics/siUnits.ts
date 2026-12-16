import type { ExperimentSpec } from './curriculum/catalogTypes';
import type { ExperimentSnapshot, ParamValues, Plot2DConfig, TelemetryReadout } from './simulations/types';

export type UnitSystem = 'domain' | 'si';
export type ScaleMode = 'schematic' | 'trueScale';
export type ModelFidelity = 'ideal' | 'real';

const SI_PREFIX_FACTORS: Record<string, number> = {
  G: 1e9,
  M: 1e6,
  k: 1e3,
  d: 1e-1,
  c: 1e-2,
  m: 1e-3,
  u: 1e-6,
  'µ': 1e-6,
  n: 1e-9,
  p: 1e-12,
};

/**
 * Parses German/English numeric input with optional SI prefixes (e.g. "2,5k", "150m", "12u", "1,2e-3").
 * Returns null if the input is not a valid finite number.
 */
export function parseSiNumberInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '').replace(/,/g, '.');
  if (!cleaned) return null;
  const match = cleaned.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)([GMkdcmµunp])?$/);
  if (!match) return null;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return null;
  const prefix = match[2];
  const factor = prefix ? (SI_PREFIX_FACTORS[prefix] ?? 1) : 1;
  const out = base * factor;
  return Number.isFinite(out) ? out : null;
}

interface UnitConversionRule {
  siUnit: string;
  toSI: (v: number) => number;
}

const DOMAIN_TO_SI_RULES: Record<string, UnitConversionRule> = {
  'km/h': { siUnit: 'm/s', toSI: (v) => v / 3.6 },
  'km/s': { siUnit: 'm/s', toSI: (v) => v * 1e3 },
  'cm/s': { siUnit: 'm/s', toSI: (v) => v * 1e-2 },
  'mm/s': { siUnit: 'm/s', toSI: (v) => v * 1e-3 },
  'µm/s': { siUnit: 'm/s', toSI: (v) => v * 1e-6 },
  km: { siUnit: 'm', toSI: (v) => v * 1e3 },
  cm: { siUnit: 'm', toSI: (v) => v * 1e-2 },
  mm: { siUnit: 'm', toSI: (v) => v * 1e-3 },
  'µm': { siUnit: 'm', toSI: (v) => v * 1e-6 },
  nm: { siUnit: 'm', toSI: (v) => v * 1e-9 },
  pm: { siUnit: 'm', toSI: (v) => v * 1e-12 },
  AE: { siUnit: 'm', toSI: (v) => v * 1.495978707e11 },
  R_E: { siUnit: 'm', toSI: (v) => v * 6.371e6 },
  eV: { siUnit: 'J', toSI: (v) => v * 1.602176634e-19 },
  keV: { siUnit: 'J', toSI: (v) => v * 1.602176634e-16 },
  MeV: { siUnit: 'J', toSI: (v) => v * 1.602176634e-13 },
  GeV: { siUnit: 'J', toSI: (v) => v * 1.602176634e-10 },
  kJ: { siUnit: 'J', toSI: (v) => v * 1e3 },
  MJ: { siUnit: 'J', toSI: (v) => v * 1e6 },
  mJ: { siUnit: 'J', toSI: (v) => v * 1e-3 },
  'µJ': { siUnit: 'J', toSI: (v) => v * 1e-6 },
  bar: { siUnit: 'Pa', toSI: (v) => v * 1e5 },
  kPa: { siUnit: 'Pa', toSI: (v) => v * 1e3 },
  hPa: { siUnit: 'Pa', toSI: (v) => v * 1e2 },
  mT: { siUnit: 'T', toSI: (v) => v * 1e-3 },
  'µT': { siUnit: 'T', toSI: (v) => v * 1e-6 },
  kV: { siUnit: 'V', toSI: (v) => v * 1e3 },
  MV: { siUnit: 'V', toSI: (v) => v * 1e6 },
  mV: { siUnit: 'V', toSI: (v) => v * 1e-3 },
  'kV/m': { siUnit: 'V/m', toSI: (v) => v * 1e3 },
  mA: { siUnit: 'A', toSI: (v) => v * 1e-3 },
  'µA': { siUnit: 'A', toSI: (v) => v * 1e-6 },
  mF: { siUnit: 'F', toSI: (v) => v * 1e-3 },
  'µF': { siUnit: 'F', toSI: (v) => v * 1e-6 },
  nF: { siUnit: 'F', toSI: (v) => v * 1e-9 },
  pF: { siUnit: 'F', toSI: (v) => v * 1e-12 },
  kW: { siUnit: 'W', toSI: (v) => v * 1e3 },
  MW: { siUnit: 'W', toSI: (v) => v * 1e6 },
  mW: { siUnit: 'W', toSI: (v) => v * 1e-3 },
  kN: { siUnit: 'N', toSI: (v) => v * 1e3 },
  mN: { siUnit: 'N', toSI: (v) => v * 1e-3 },
  g: { siUnit: 'kg', toSI: (v) => v * 1e-3 },
  t: { siUnit: 'kg', toSI: (v) => v * 1e3 },
  '°C': { siUnit: 'K', toSI: (v) => v + 273.15 },
  ms: { siUnit: 's', toSI: (v) => v * 1e-3 },
  'µs': { siUnit: 's', toSI: (v) => v * 1e-6 },
  ns: { siUnit: 's', toSI: (v) => v * 1e-9 },
  min: { siUnit: 's', toSI: (v) => v * 60 },
  h: { siUnit: 's', toSI: (v) => v * 3600 },
  d: { siUnit: 's', toSI: (v) => v * 86400 },
  kHz: { siUnit: 'Hz', toSI: (v) => v * 1e3 },
  MHz: { siUnit: 'Hz', toSI: (v) => v * 1e6 },
  GHz: { siUnit: 'Hz', toSI: (v) => v * 1e9 },
  THz: { siUnit: 'Hz', toSI: (v) => v * 1e12 },
  EHz: { siUnit: 'Hz', toSI: (v) => v * 1e18 },
  'kΩ': { siUnit: 'Ω', toSI: (v) => v * 1e3 },
  'MΩ': { siUnit: 'Ω', toSI: (v) => v * 1e6 },
};

function formatCompactSI(v: number): string {
  if (!Number.isFinite(v)) return '–';
  const a = Math.abs(v);
  if (a === 0) return '0';
  if (a >= 1e4 || a < 1e-2) {
    const exp = Math.floor(Math.log10(a));
    const mant = v / Math.pow(10, exp);
    return `${mant.toFixed(2).replace('.', ',')} · 10^${exp}`;
  }
  if (a >= 100) return v.toFixed(1).replace('.', ',');
  if (a >= 10) return v.toFixed(2).replace('.', ',');
  return v.toFixed(3).replace('.', ',');
}

/** Converts a single telemetry readout into strict SI base/coherent units when unitSystem === 'si'. */
export function convertReadoutUnitSystem(item: TelemetryReadout, system: UnitSystem): TelemetryReadout {
  if (system !== 'si') return item;
  const rule = DOMAIN_TO_SI_RULES[item.unit.trim()];
  if (!rule) return item;
  const rawStr = item.value.trim().replace(/\s+/g, '').replace(',', '.');
  if (!/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(rawStr)) return item;
  const numVal = Number(rawStr);
  if (!Number.isFinite(numVal)) return item;
  const converted = rule.toSI(numVal);
  return {
    ...item,
    value: formatCompactSI(converted),
    unit: rule.siUnit,
  };
}

/** Converts axis labels, ranges, and curve coordinates of a Plot2DConfig into coherent SI units. */
export function convertPlotUnitSystem(plot: Plot2DConfig, system: UnitSystem): Plot2DConfig {
  if (system !== 'si') return plot;
  const extractUnit = (lbl: string): string | null => {
    const m = lbl.match(/\[([^\]]+)\]/);
    return m ? m[1].trim() : null;
  };
  const xUnit = extractUnit(plot.xLabel);
  const yUnit = extractUnit(plot.yLabel);
  const xRule = xUnit ? DOMAIN_TO_SI_RULES[xUnit] : undefined;
  const yRule = yUnit ? DOMAIN_TO_SI_RULES[yUnit] : undefined;
  if (!xRule && !yRule) return plot;

  const fx = (v: number) => (xRule ? xRule.toSI(v) : v);
  const fy = (v: number) => (yRule ? yRule.toSI(v) : v);

  return {
    ...plot,
    xLabel: xRule && xUnit ? plot.xLabel.replace(`[${xUnit}]`, `[${xRule.siUnit}]`) : plot.xLabel,
    yLabel: yRule && yUnit ? plot.yLabel.replace(`[${yUnit}]`, `[${yRule.siUnit}]`) : plot.yLabel,
    xMin: fx(plot.xMin),
    xMax: fx(plot.xMax),
    yMin: fy(plot.yMin),
    yMax: fy(plot.yMax),
    cursorX: typeof plot.cursorX === 'number' ? fx(plot.cursorX) : plot.cursorX,
    series: plot.series.map((s) => ({
      ...s,
      points: s.points.map(([px, py]) => [fx(px), fy(py)] as [number, number]),
    })),
  };
}

export interface ScaleBarSpec {
  label: string;
  barPx: number;
  note: string;
}

const SCALE_RELEVANT_IDS = new Set([
  'em-braun',
  'em-fadenstrahl',
  'em-capacitor',
  'em-millikan',
  'ef-circle-kepler',
  'ef-grav-potential',
  'ast-swingby-lagrange',
  'ast-exoplanet',
  'ast-tides-roche',
  'ast-orbit-blackhole',
  'wave-optics',
  'wave-michelson',
  'wave-optical-instruments',
  'wave-fiber-tir',
  'found-optics-lens',
  'nuc-rutherford',
  'q-bragg',
]);

export function isScaleRelevantExperiment(expId: string): boolean {
  return SCALE_RELEVANT_IDS.has(expId);
}

export function getScaleBarSpec(
  expId: string,
  params: ParamValues,
  scaleMode: ScaleMode
): ScaleBarSpec | null {
  if (!SCALE_RELEVANT_IDS.has(expId)) return null;
  const trueScale = scaleMode === 'trueScale';
  switch (expId) {
    case 'em-braun':
      return { label: trueScale ? '5 cm' : '10 cm (schem.)', barPx: trueScale ? 72 : 96, note: trueScale ? '1 : 1 Längsschnitt' : 'Querabstand gespreizt' };
    case 'em-fadenstrahl':
      return { label: trueScale ? '2 cm' : '4 cm', barPx: trueScale ? 64 : 84, note: trueScale ? 'Spiegelskala 1 : 1' : 'Übersicht' };
    case 'em-capacitor':
      return { label: `${Number(params.spacingMm ?? 12).toFixed(0)} mm`, barPx: trueScale ? 62 : 92, note: trueScale ? 'Plattenabstand d maßstabsgetreu' : 'Feldlinien gespreizt' };
    case 'em-millikan':
      return { label: trueScale ? '0,5 mm (Okular)' : '2 mm (Kammer)', barPx: trueScale ? 80 : 68, note: trueScale ? 'Okular-Messstriche' : 'Tröpfchen 100× vergrößert' };
    case 'ef-circle-kepler': {
      const sys = String(params.system ?? 'sunEarth');
      return {
        label: sys === 'earthSat' ? '1 R_E (6 371 km)' : '1 AE (1,50·10¹¹ m)',
        barPx: trueScale ? 86 : 64,
        note: trueScale ? 'Bahnradius 1 : 1 (Körper unskaliert)' : 'Zentralkörper sichtbar vergrößert',
      };
    }
    case 'nuc-rutherford':
      return { label: trueScale ? '100 fm' : '10 pm (schem.)', barPx: 76, note: trueScale ? 'Kern-Skala (10⁻¹³ m)' : 'Atomhülle vs. Kern 10⁵× komprimiert' };
    case 'q-bragg':
      return { label: '200 pm', barPx: 74, note: trueScale ? 'Graphit-Netzebenen d₁ = 213 pm' : 'Kristallgitter-Schema' };
    default:
      return { label: trueScale ? '1 : 1 Maßstab' : 'Schematisch', barPx: 72, note: trueScale ? 'Maßstabsgetreue Geometrie' : 'Didaktisch überhöht' };
  }
}

/** Concise list of active physical real-world effects shown when Model Fidelity = 'real'. */
export function getActiveRealEffectsSummary(expId: string): string {
  if (expId === 'em-millikan') return 'Cunningham-Korrektur · Brownsche Bewegung · Auftrieb';
  if (expId === 'em-braun' || expId === 'em-fadenstrahl' || expId === 'q-bragg' || expId === 'q-xray') {
    return 'Relativistik (γ, p = γm₀v) · Messrauschen';
  }
  if (expId === 'em-rc-rl' || expId === 'em-kirchhoff' || expId === 'em-rlc-ac') {
    return 'Innenwiderstand R_i · Spulen-R_w · Messrauschen';
  }
  if (expId === 'wave-pendulum' || expId === 'ef-fall' || expId === 'ef-throw') {
    return 'Luftreibung · Exakte DGL · Messrauschen';
  }
  return 'Real-Korrekturen · Messrauschen (Messlabor)';
}

export interface SIUnitDecomposition {
  key: string;
  symbolLatex: string;
  name: string;
  decompositionLatex: string;
  plainTooltip: string;
}

/**
 * Derived SI & physics units with their exact DIN 1301 / ISO 80000 decompositions.
 * Base units (m, s, kg, A, K) and dimensionless units (%, °, rad) intentionally have no breakdown.
 */
const DERIVED_SI_REGISTRY: Record<string, SIUnitDecomposition> = {
  T: {
    key: 'T',
    symbolLatex: '\\text{T}',
    name: 'Tesla (magnetische Flussdichte)',
    decompositionLatex: '1\\,\\text{T} = 1\\,\\frac{\\text{N}}{\\text{A}\\cdot\\text{m}} = 1\\,\\frac{\\text{V}\\cdot\\text{s}}{\\text{m}^2} = 1\\,\\frac{\\text{kg}}{\\text{A}\\cdot\\text{s}^2}',
    plainTooltip: '1 T = 1 N/(A·m) = 1 V·s/m² = 1 kg/(A·s²)',
  },
  N: {
    key: 'N',
    symbolLatex: '\\text{N}',
    name: 'Newton (Kraft)',
    decompositionLatex: '1\\,\\text{N} = 1\\,\\frac{\\text{kg}\\cdot\\text{m}}{\\text{s}^2}',
    plainTooltip: '1 N = 1 kg·m/s²',
  },
  V: {
    key: 'V',
    symbolLatex: '\\text{V}',
    name: 'Volt (elektrische Spannung)',
    decompositionLatex: '1\\,\\text{V} = 1\\,\\frac{\\text{J}}{\\text{C}} = 1\\,\\frac{\\text{W}}{\\text{A}} = 1\\,\\frac{\\text{kg}\\cdot\\text{m}^2}{\\text{A}\\cdot\\text{s}^3}',
    plainTooltip: '1 V = 1 J/C = 1 W/A = 1 kg·m²/(A·s³)',
  },
  'V/m': {
    key: 'V/m',
    symbolLatex: '\\frac{\\text{V}}{\\text{m}}',
    name: 'Elektrische Feldstärke',
    decompositionLatex: '1\\,\\frac{\\text{V}}{\\text{m}} = 1\\,\\frac{\\text{N}}{\\text{C}} = 1\\,\\frac{\\text{kg}\\cdot\\text{m}}{\\text{A}\\cdot\\text{s}^3}',
    plainTooltip: '1 V/m = 1 N/C = 1 kg·m/(A·s³)',
  },
  C: {
    key: 'C',
    symbolLatex: '\\text{C}',
    name: 'Coulomb (elektrische Ladung)',
    decompositionLatex: '1\\,\\text{C} = 1\\,\\text{A}\\cdot\\text{s}',
    plainTooltip: '1 C = 1 A·s',
  },
  F: {
    key: 'F',
    symbolLatex: '\\text{F}',
    name: 'Farad (elektrische Kapazität)',
    decompositionLatex: '1\\,\\text{F} = 1\\,\\frac{\\text{C}}{\\text{V}} = 1\\,\\frac{\\text{A}\\cdot\\text{s}}{\\text{V}} = 1\\,\\frac{\\text{A}^2\\cdot\\text{s}^4}{\\text{kg}\\cdot\\text{m}^2}',
    plainTooltip: '1 F = 1 C/V = 1 A·s/V = 1 A²·s⁴/(kg·m²)',
  },
  Ohm: {
    key: 'Ohm',
    symbolLatex: '\\Omega',
    name: 'Ohm (elektrischer Widerstand)',
    decompositionLatex: '1\\,\\Omega = 1\\,\\frac{\\text{V}}{\\text{A}} = 1\\,\\frac{\\text{kg}\\cdot\\text{m}^2}{\\text{A}^2\\cdot\\text{s}^3}',
    plainTooltip: '1 Ω = 1 V/A = 1 kg·m²/(A²·s³)',
  },
  H: {
    key: 'H',
    symbolLatex: '\\text{H}',
    name: 'Henry (Induktivität)',
    decompositionLatex: '1\\,\\text{H} = 1\\,\\frac{\\text{V}\\cdot\\text{s}}{\\text{A}} = 1\\,\\frac{\\text{Wb}}{\\text{A}} = 1\\,\\frac{\\text{kg}\\cdot\\text{m}^2}{\\text{A}^2\\cdot\\text{s}^2}',
    plainTooltip: '1 H = 1 V·s/A = 1 Wb/A = 1 kg·m²/(A²·s²)',
  },
  Wb: {
    key: 'Wb',
    symbolLatex: '\\text{Wb}',
    name: 'Weber (magnetischer Fluss)',
    decompositionLatex: '1\\,\\text{Wb} = 1\\,\\text{T}\\cdot\\text{m}^2 = 1\\,\\text{V}\\cdot\\text{s} = 1\\,\\frac{\\text{kg}\\cdot\\text{m}^2}{\\text{A}\\cdot\\text{s}^2}',
    plainTooltip: '1 Wb = 1 T·m² = 1 V·s',
  },
  J: {
    key: 'J',
    symbolLatex: '\\text{J}',
    name: 'Joule (Energie / Arbeit)',
    decompositionLatex: '1\\,\\text{J} = 1\\,\\text{N}\\cdot\\text{m} = 1\\,\\text{W}\\cdot\\text{s} = 1\\,\\frac{\\text{kg}\\cdot\\text{m}^2}{\\text{s}^2}',
    plainTooltip: '1 J = 1 N·m = 1 W·s = 1 kg·m²/s²',
  },
  W: {
    key: 'W',
    symbolLatex: '\\text{W}',
    name: 'Watt (Leistung)',
    decompositionLatex: '1\\,\\text{W} = 1\\,\\frac{\\text{J}}{\\text{s}} = 1\\,\\text{V}\\cdot\\text{A} = 1\\,\\frac{\\text{kg}\\cdot\\text{m}^2}{\\text{s}^3}',
    plainTooltip: '1 W = 1 J/s = 1 V·A',
  },
  Hz: {
    key: 'Hz',
    symbolLatex: '\\text{Hz}',
    name: 'Hertz (Frequenz)',
    decompositionLatex: '1\\,\\text{Hz} = 1\\,\\text{s}^{-1} = \\frac{1}{\\text{s}}',
    plainTooltip: '1 Hz = 1/s = 1 s⁻¹',
  },
  eV: {
    key: 'eV',
    symbolLatex: '\\text{eV}',
    name: 'Elektronenvolt (Energie)',
    decompositionLatex: '1\\,\\text{eV} = e \\cdot 1\\,\\text{V} \\approx 1{,}602 \\cdot 10^{-19}\\,\\text{J}',
    plainTooltip: '1 eV = 1,602 · 10⁻¹⁹ J',
  },
  Bq: {
    key: 'Bq',
    symbolLatex: '\\text{Bq}',
    name: 'Becquerel (Aktivität)',
    decompositionLatex: '1\\,\\text{Bq} = 1\\,\\text{s}^{-1}',
    plainTooltip: '1 Bq = 1 Zerfall/s = 1 s⁻¹',
  },
  Gy: {
    key: 'Gy',
    symbolLatex: '\\text{Gy}',
    name: 'Gray / Sievert (Strahlendosis)',
    decompositionLatex: '1\\,\\text{Gy} = 1\\,\\frac{\\text{J}}{\\text{kg}} = 1\\,\\frac{\\text{m}^2}{\\text{s}^2}',
    plainTooltip: '1 Gy = 1 J/kg',
  },
  Pa: {
    key: 'Pa',
    symbolLatex: '\\text{Pa}',
    name: 'Pascal (Druck / mechanische Spannung)',
    decompositionLatex: '1\\,\\text{Pa} = 1\\,\\frac{\\text{N}}{\\text{m}^2} = 1\\,\\frac{\\text{kg}}{\\text{m}\\cdot\\text{s}^2}',
    plainTooltip: '1 Pa = 1 N/m² = 1 kg/(m·s²)',
  },
};

/** Maps a prefixed or compound unit string to its primary derived SI registry key (if any). */
export function resolveDerivedUnitKey(rawUnit: string): string | null {
  const u = rawUnit.trim();
  if (!u) return null;
  if (/V\s*\/\s*m/i.test(u) || /N\s*\/\s*C/.test(u)) return 'V/m';
  if (/eV\b/.test(u)) return 'eV';
  if (/(?:^|[\s·])(h|k|M|G)?Pa(?:$|\s)/.test(u)) return 'Pa';
  if (/(?:^|[\s·])(p|n|µ|u|m|k|M|G)?T(?:$|\s)/.test(u)) return 'T';
  if (/(?:^|[\s·])(p|n|µ|u|m|k|M|G)?Wb(?:$|\s)/.test(u)) return 'Wb';
  if (/(?:^|[\s·])(p|n|µ|u|m|k|M|G)?Hz(?:$|\s)/.test(u)) return 'Hz';
  if (/(?:^|[\s·])(p|n|µ|u|m|k|M|G)?Bq(?:$|\s)/.test(u)) return 'Bq';
  if (/(?:^|[\s·])(m|µ)?(Gy|Sv)(?:$|\s)/.test(u)) return 'Gy';
  if (/(?:^|[\s·])(p|n|µ|u|m|k|M|G)?Ω(?:$|\s)/.test(u) || /Ohm/i.test(u)) return 'Ohm';
  if (/(?:^|[\s·])(p|n|µ|u|m|k|M|G)?F(?:$|\s)/.test(u)) return 'F';
  if (/(?:^|[\s·])(p|n|µ|u|m|k|M|G)?H(?:$|\s)/.test(u)) return 'H';
  if (/(?:^|[\s·])(p|n|µ|u|m|k|M|G)?J(?:$|\s)/.test(u)) return 'J';
  if (/(?:^|[\s·])(p|n|µ|u|m|k|M|G)?W(?:$|\s)/.test(u)) return 'W';
  if (/(?:^|[\s·])(p|n|µ|u|m|k|M|G)?V(?:$|\s)/.test(u)) return 'V';
  if (/(?:^|[\s·])(p|n|µ|u|m|k|M|G)?N(?:$|\s)/.test(u)) return 'N';
  if (/(?:^|[\s·])(p|n|µ|u|m|k|M|G)?C(?:$|\s)/.test(u)) return 'C';
  return null;
}

export function getDerivedUnitBreakdown(rawUnit: string): SIUnitDecomposition | null {
  const key = resolveDerivedUnitKey(rawUnit);
  return key ? DERIVED_SI_REGISTRY[key] ?? null : null;
}

/**
 * Formats a physical unit string into DIN 1301 upright KaTeX markup.
 * Examples:
 *  - 'm/s²' -> '\\frac{\\text{m}}{\\text{s}^2}'
 *  - '·10⁵ V/m' -> '\\cdot 10^{5}\\,\\frac{\\text{V}}{\\text{m}}'
 *  - 'mT' -> '\\text{mT}'
 *  - 'Ω' -> '\\Omega'
 */
export function formatUnitLatex(rawUnit: string): string {
  const u = rawUnit.trim();
  if (!u) return '';

  // Handle leading scientific power prefix like '·10⁻¹⁰ N' or '·10⁵ V/m'
  const supMap: Record<string, string> = {
    '⁰': '0',
    '¹': '1',
    '²': '2',
    '³': '3',
    '⁴': '4',
    '⁵': '5',
    '⁶': '6',
    '⁷': '7',
    '⁸': '8',
    '⁹': '9',
    '⁻': '-',
  };
  const decodeSup = (s: string) =>
    s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (m) => `^{${Array.from(m).map((ch) => supMap[ch] ?? ch).join('')}}`);

  const sciMatch = u.match(/^·\s*10([⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+)\s*(.*)$/);
  if (sciMatch) {
    const exp = Array.from(sciMatch[1]).map((ch) => supMap[ch] ?? ch).join('');
    const rest = sciMatch[2].trim();
    return `\\cdot 10^{${exp}}${rest ? `\\,${formatUnitLatex(rest)}` : ''}`;
  }

  // Exact common compound units for crisp textbook KaTeX fractions (zero plain slashes!)
  const exactMap: Record<string, string> = {
    'm/s': '\\frac{\\text{m}}{\\text{s}}',
    'm/s²': '\\frac{\\text{m}}{\\text{s}^2}',
    'm/s³': '\\frac{\\text{m}}{\\text{s}^3}',
    'km/h': '\\frac{\\text{km}}{\\text{h}}',
    'km/s': '\\frac{\\text{km}}{\\text{s}}',
    'cm/s': '\\frac{\\text{cm}}{\\text{s}}',
    'mm/s': '\\frac{\\text{mm}}{\\text{s}}',
    'µm/s': '\\frac{\\mu\\text{m}}{\\text{s}}',
    'ft/min': '\\frac{\\text{ft}}{\\text{min}}',
    'AE/s': '\\frac{\\text{AE}}{\\text{s}}',
    's²/AE³': '\\frac{\\text{s}^2}{\\text{AE}^3}',
    'kg/m³': '\\frac{\\text{kg}}{\\text{m}^3}',
    'kg/m': '\\frac{\\text{kg}}{\\text{m}}',
    'kg/s': '\\frac{\\text{kg}}{\\text{s}}',
    'g/kNs': '\\frac{\\text{g}}{\\text{kN}\\cdot\\text{s}}',
    'g/(kN·s)': '\\frac{\\text{g}}{\\text{kN}\\cdot\\text{s}}',
    'kWh/100 km': '\\frac{\\text{kWh}}{100\\,\\text{km}}',
    'W/m²': '\\frac{\\text{W}}{\\text{m}^2}',
    'kW/m²': '\\frac{\\text{kW}}{\\text{m}^2}',
    'mW/m²': '\\frac{\\text{mW}}{\\text{m}^2}',
    'J/K': '\\frac{\\text{J}}{\\text{K}}',
    'J/(kg·K)': '\\frac{\\text{J}}{\\text{kg}\\cdot\\text{K}}',
    'kJ/kg': '\\frac{\\text{kJ}}{\\text{kg}}',
    'W/(m·K)': '\\frac{\\text{W}}{\\text{m}\\cdot\\text{K}}',
    'W/(m²·K)': '\\frac{\\text{W}}{\\text{m}^2\\cdot\\text{K}}',
    'V/m': '\\frac{\\text{V}}{\\text{m}}',
    'kV/m': '\\frac{\\text{kV}}{\\text{m}}',
    'N/m': '\\frac{\\text{N}}{\\text{m}}',
    'N/(A·m)': '\\frac{\\text{N}}{\\text{A}\\cdot\\text{m}}',
    'T/m': '\\frac{\\text{T}}{\\text{m}}',
    'mT/m': '\\frac{\\text{mT}}{\\text{m}}',
    'J/T': '\\frac{\\text{J}}{\\text{T}}',
    'C/kg': '\\frac{\\text{C}}{\\text{kg}}',
    'rad/s': '\\frac{\\text{rad}}{\\text{s}}',
    'rad/s²': '\\frac{\\text{rad}}{\\text{s}^2}',
    'A/s': '\\frac{\\text{A}}{\\text{s}}',
    'V/s': '\\frac{\\text{V}}{\\text{s}}',
    'kg·m/s': '\\frac{\\text{kg}\\cdot\\text{m}}{\\text{s}}',
    'kg·m²': '\\text{kg}\\cdot\\text{m}^2',
    'N·m': '\\text{N}\\cdot\\text{m}',
    'N·s': '\\text{N}\\cdot\\text{s}',
    'MeV/c': '\\frac{\\text{MeV}}{c}',
    'GeV/c': '\\frac{\\text{GeV}}{c}',
    'eV/c': '\\frac{\\text{eV}}{c}',
    'MeV/Nukl.': '\\frac{\\text{MeV}}{\\text{Nukl.}}',
    'm³/(kg·s²)': '\\frac{\\text{m}^3}{\\text{kg}\\cdot\\text{s}^2}',
    'Ω': '\\Omega',
    'kΩ': '\\text{k}\\Omega',
    'MΩ': '\\text{M}\\Omega',
    'µs': '\\mu\\text{s}',
    'µm': '\\mu\\text{m}',
    'µN': '\\mu\\text{N}',
    'µF': '\\mu\\text{F}',
    'µC': '\\mu\\text{C}',
    'µJ': '\\mu\\text{J}',
    'µW': '\\mu\\text{W}',
    'µA': '\\mu\\text{A}',
    's⁻¹': '\\text{s}^{-1}',
    's⁻²': '\\text{s}^{-2}',
    'min⁻¹': '\\text{min}^{-1}',
    'nm⁻¹': '\\text{nm}^{-1}',
    'm⁻¹': '\\text{m}^{-1}',
    'cm²': '\\text{cm}^2',
    'm²': '\\text{m}^2',
    'm³': '\\text{m}^3',
    'Ls²': '\\text{Ls}^2',
    '°': '^\\circ',
    '°C': '{}^\\circ\\text{C}',
    '″': "''",
    '%': '\\%',
    '% L₀': '\\%\\,L_0',
    '· e': '\\cdot e',
    'c': 'c',
    'L_☉': 'L_\\odot',
    'R_☉': 'R_\\odot',
    'M_☉': 'M_\\odot',
    'R_⊕': 'R_\\oplus',
    'M_J': 'M_{\\text{J}}',
    'R_P': 'R_{\\text{P}}',
    'r_S': 'r_{\\text{S}}',
    '·10⁻¹¹ m³/(kg·s²)': '\\cdot 10^{-11}\\,\\frac{\\text{m}^3}{\\text{kg}\\cdot\\text{s}^2}',
  };
  if (u in exactMap) return exactMap[u];

  const formatSimplePart = (part: string): string => {
    const clean = part.trim().replace(/^\((.+)\)$/, '$1');
    if (clean in exactMap) return exactMap[clean];
    const withSup = decodeSup(clean);
    return withSup
      .replace(/_/g, '\\_')
      .replace(/µ/g, '\\mu ')
      .replace(/Ω/g, '\\Omega ')
      .replace(/·/g, '\\cdot ')
      .replace(/°/g, '^\\circ ')
      .replace(/%/g, '\\%')
      .replace(/([A-Za-zÄÖÜäöüß]+)/g, '\\text{$1}');
  };

  // Automatic textbook fraction conversion for any remaining compound unit "A / B" (e.g. "kPa/m", "km/s/Mpc")
  if (u.includes('/') && !u.startsWith('/')) {
    const slashIdx = u.indexOf('/');
    const numPart = u.slice(0, slashIdx).trim();
    const denPart = u.slice(slashIdx + 1).trim();
    if (numPart && denPart && !denPart.includes('/')) {
      return `\\frac{${formatSimplePart(numPart)}}{${formatSimplePart(denPart)}}`;
    }
  }

  // Clean general fallback with upright text, Greek micro/Omega, escaped underscores, and exponents
  return formatSimplePart(u);
}

/** Collects all unique derived SI units actively used by an experiment (formulas + params + readouts). */
export function collectDerivedUnitsForExperiment(
  spec: ExperimentSpec,
  snap?: ExperimentSnapshot
): SIUnitDecomposition[] {
  const seen = new Set<string>();
  const out: SIUnitDecomposition[] = [];
  const consider = (unit: string) => {
    const info = getDerivedUnitBreakdown(unit);
    if (info && !seen.has(info.key)) {
      seen.add(info.key);
      out.push(info);
    }
  };

  for (const f of spec.formulas) {
    for (const v of f.variables) consider(v.unit);
  }
  for (const p of spec.params) consider(p.unit);
  if (snap) {
    for (const r of snap.readouts) consider(r.unit);
  }
  return out;
}
