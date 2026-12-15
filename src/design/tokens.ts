export type ThemeId = 'obsidian' | 'daylight';

export type AccentToken =
  | 'electric'
  | 'magnetic'
  | 'lorentz'
  | 'forceEl'
  | 'motion'
  | 'electron'
  | 'positive'
  | 'neutral';

export type MaterialToken =
  | 'brushedAlu'
  | 'matteObsidian'
  | 'brushedCopper'
  | 'labGlass'
  | 'labGlassRim'
  | 'plasmaGlow'
  | 'ceramicWhite'
  | 'dielectricPaper'
  | 'dielectricGlass'
  | 'dielectricCeramic'
  | 'benchSurface'
  | 'wireframeCage'
  | 'darkSteel'
  | 'brass'
  | 'tungstenHot'
  | 'tungstenWarm'
  | 'bakeliteDark'
  | 'phosphorScreen'
  | 'phosphorGlowCore'
  | 'phosphorGlowHalo'
  | 'graphiteDark'
  | 'ironCore'
  | 'enamelRed'
  | 'enamelBlue'
  | 'enamelSilver'
  | 'rubberFoot'
  | `accent:${AccentToken}`
  | `glow:${AccentToken}`
  | `translucent:${AccentToken}`;

export interface AccentSpec {
  id: AccentToken;
  hex: string;
  label: string;
  quantities: string;
}

/**
 * Calibrated physical semantics ONLY for scientific curves, 3D field vectors,
 * particle beams, and optical phenomena — NEVER for decorating UI chrome.
 */
export const ACCENTS: Record<AccentToken, AccentSpec> = {
  electric: {
    id: 'electric',
    hex: '#E5A024',
    label: 'Elektrisches Feld & Spannung',
    quantities: '$\\vec{E},\\, U,\\, W_{\\text{el}},\\, C$',
  },
  magnetic: {
    id: 'magnetic',
    hex: '#4CA8E0',
    label: 'Magnetfeld & Induktion',
    quantities: '$\\vec{B},\\, \\Phi,\\, L,\\, \\otimes/\\odot$',
  },
  lorentz: {
    id: 'lorentz',
    hex: '#E05263',
    label: 'Lorentzkraft & Nordpol',
    quantities: '$\\vec{F}_{\\text{L}},\\, \\vec{F}_{\\text{M}},\\, \\alpha,\\, \\text{N}$',
  },
  forceEl: {
    id: 'forceEl',
    hex: '#2EB886',
    label: 'Elektrische Kraft, Hall & Südpol',
    quantities: '$\\vec{F}_{\\text{el}},\\, U_{\\text{H}},\\, \\text{S}$',
  },
  motion: {
    id: 'motion',
    hex: '#92D050',
    label: 'Bewegung, Strom & Impuls',
    quantities: '$\\vec{v},\\, I,\\, \\vec{a},\\, \\vec{p}$',
  },
  electron: {
    id: 'electron',
    hex: '#5FA8F5',
    label: 'Negative Ladung / Elektron',
    quantities: '$\\text{e}^-,\\, -,\\, \\beta^-$',
  },
  positive: {
    id: 'positive',
    hex: '#E56B7F',
    label: 'Positive Ladung / Proton',
    quantities: '$\\text{h}^+,\\, +,\\, \\text{p}^+$',
  },
  neutral: {
    id: 'neutral',
    hex: '#949BA6',
    label: 'Mechanik, Gewichtskraft & Neutral',
    quantities: '$\\vec{F}_{\\text{G}},\\, \\vec{F}_{\\text{N}},\\, \\gamma,\\, \\text{n}^0$',
  },
};

/**
 * Precision Laboratory Instrument Monochrome Surface System.
 * Matte technical surfaces, 1px hairline rules, calibrated color strictly for physics phenomena.
 */
export const THEMES: Record<
  ThemeId,
  {
    bgCanvas: string;
    bgSurface: string;
    bgElevated: string;
    borderHairline: string;
    borderStrong: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    gridMajor: string;
    gridMinor: string;
  }
> = {
  obsidian: {
    bgCanvas: '#090A0C',
    bgSurface: '#0F1114',
    bgElevated: '#15181D',
    borderHairline: '#22262E',
    borderStrong: '#343A46',
    textPrimary: '#ECEFF4',
    textSecondary: '#A4ABB8',
    textMuted: '#8D96A6',
    gridMajor: '#1D2129',
    gridMinor: '#13161B',
  },
  daylight: {
    bgCanvas: '#F4F4F1',
    bgSurface: '#FCFBF9',
    bgElevated: '#EAEAE5',
    borderHairline: '#DADAD3',
    borderStrong: '#BDBDB4',
    textPrimary: '#16181C',
    textSecondary: '#434852',
    textMuted: '#555B66',
    gridMajor: '#D6D6CE',
    gridMinor: '#E7E7E1',
  },
};

/**
 * Physically grounded wavelength (nm) -> RGB hex color approximation (380..780 nm).
 * Below 380 nm (UV / X-ray) maps to deep violet-indigo; above 780 nm (IR) maps to deep crimson.
 */
export function wavelengthToHex(nm: number): string {
  if (nm < 380) return '#7B68EE';
  if (nm > 780) return '#8F1D2C';

  let r = 0;
  let g = 0;
  let b = 0;
  if (nm >= 380 && nm < 440) {
    r = -(nm - 440) / (440 - 380);
    g = 0;
    b = 1;
  } else if (nm >= 440 && nm < 490) {
    r = 0;
    g = (nm - 440) / (490 - 440);
    b = 1;
  } else if (nm >= 490 && nm < 510) {
    r = 0;
    g = 1;
    b = -(nm - 510) / (510 - 490);
  } else if (nm >= 510 && nm < 580) {
    r = (nm - 510) / (580 - 510);
    g = 1;
    b = 0;
  } else if (nm >= 580 && nm < 645) {
    r = 1;
    g = -(nm - 645) / (645 - 580);
    b = 0;
  } else {
    r = 1;
    g = 0;
    b = 0;
  }

  let factor = 1;
  if (nm < 420) factor = 0.38 + 0.62 * ((nm - 380) / 40);
  else if (nm > 700) factor = 0.38 + 0.62 * ((780 - nm) / 80);

  const toHex = (c: number) =>
    Math.round(Math.pow(Math.max(0, Math.min(1, c * factor)), 0.8) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
