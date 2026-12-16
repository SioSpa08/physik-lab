import type { ExperimentSpec } from './curriculum/catalogTypes';
import type { ExperimentSnapshot } from './simulations/types';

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
