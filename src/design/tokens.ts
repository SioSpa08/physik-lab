import {
  cieWavelengthToHex,
  planckKelvinToHex,
  planckKelvinToRgb,
  sampleColormapHex,
  sampleColormapRgb,
  type ColormapId,
} from './physicsColors';

export {
  cieWavelengthToHex as wavelengthToHex,
  planckKelvinToHex,
  planckKelvinToRgb,
  sampleColormapHex,
  sampleColormapRgb,
  type ColormapId,
};

export type ThemeId = 'obsidian' | 'daylight' | 'okabe-ito' | 'projector';

export const THEME_ORDER: readonly ThemeId[] = ['obsidian', 'daylight', 'okabe-ito', 'projector'];

export const THEME_LABELS: Record<ThemeId, string> = {
  obsidian: 'Oppenheimer',
  daylight: 'Papier',
  'okabe-ito': 'Okabe-Ito',
  projector: 'Beamer (Hellgrau)',
};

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

/** Okabe-Ito colorblind-safe scientific accent palette (deuteranopia, protanopia, tritanopia verified). */
const OKABE_ITO_ACCENTS: Record<AccentToken, string> = {
  electric: '#E69F00', // Orange
  magnetic: '#0072B2', // Deep Blue
  lorentz: '#D55E00', // Vermilion
  forceEl: '#009E73', // Bluish Green
  motion: '#56B4E9', // Sky Blue
  electron: '#0072B2', // Deep Blue
  positive: '#CC79A7', // Reddish Purple
  neutral: '#4A5568', // Slate
};

/** High-contrast dark-ink accents calibrated for 6m classroom projection (Beamer / Smartboard). */
const PROJECTOR_ACCENTS: Record<AccentToken, string> = {
  electric: '#B45309',
  magnetic: '#0369A1',
  lorentz: '#B91C1C',
  forceEl: '#047857',
  motion: '#15803D',
  electron: '#1D4ED8',
  positive: '#BE185D',
  neutral: '#334155',
};

/** Distinct stroke dash patterns used in Okabe-Ito mode so every physics class is distinguishable without color. */
const OKABE_ITO_DASHES: Record<AccentToken, number[]> = {
  electric: [], // solid
  magnetic: [7, 3], // long dash
  lorentz: [3, 2], // short dash
  forceEl: [8, 3, 2, 3], // dash-dot
  motion: [2, 2], // dotted
  electron: [5, 2, 2, 2], // dash-dot-dot
  positive: [10, 3],
  neutral: [4, 4],
};

const BASE_ACCENTS: Record<AccentToken, string> = {
  electric: '#E5A024',
  magnetic: '#4CA8E0',
  lorentz: '#E05263',
  forceEl: '#2EB886',
  motion: '#92D050',
  electron: '#5FA8F5',
  positive: '#E56B7F',
  neutral: '#949BA6',
};

export function getAccentHex(token: AccentToken, theme: ThemeId): string {
  if (theme === 'okabe-ito') return OKABE_ITO_ACCENTS[token];
  if (theme === 'projector') return PROJECTOR_ACCENTS[token];
  return BASE_ACCENTS[token];
}

/**
 * Synchronizes the shared ACCENTS palette with the active theme so all 48 native 2D renderers,
 * Mindmap connectors, and UI overlays respect Okabe-Ito colorblind and Beamer high-contrast palettes.
 */
export function syncActiveAccentTheme(theme: ThemeId): void {
  const keys = Object.keys(BASE_ACCENTS) as AccentToken[];
  for (const k of keys) {
    ACCENTS[k].hex = getAccentHex(k, theme);
  }
}

export function getAccentDashPattern(token: AccentToken, theme: ThemeId): number[] {
  if (theme === 'okabe-ito') return OKABE_ITO_DASHES[token];
  return [];
}

export function getThemeCanvasMetrics(theme: ThemeId): { lineWidthMul: number; fontScale: number } {
  if (theme === 'projector') return { lineWidthMul: 1.65, fontScale: 1.24 };
  if (theme === 'okabe-ito') return { lineWidthMul: 1.2, fontScale: 1.04 };
  return { lineWidthMul: 1.0, fontScale: 1.0 };
}

export function isLightTheme(theme: ThemeId): boolean {
  return theme !== 'obsidian';
}

export interface ThemePalette {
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

/**
 * Four WCAG 2.2 AA/AAA Calibrated Precision Laboratory Instrument Themes.
 * Matte technical surfaces, 1px hairline rules, calibrated color strictly for physics phenomena.
 */
export const THEMES: Record<ThemeId, ThemePalette> = {
  obsidian: {
    bgCanvas: '#0C0B09',
    bgSurface: '#131210',
    bgElevated: '#1B1916',
    borderHairline: '#292622',
    borderStrong: '#403B34',
    textPrimary: '#ECE6DA',
    textSecondary: '#A8A196',
    textMuted: '#8B8479',
    gridMajor: '#25221E',
    gridMinor: '#171512',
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
  'okabe-ito': {
    bgCanvas: '#F5F6F3',
    bgSurface: '#FFFFFF',
    bgElevated: '#EAECE7',
    borderHairline: '#CFD4CC',
    borderStrong: '#969E94',
    textPrimary: '#111317',
    textSecondary: '#353B45',
    textMuted: '#4C5460',
    gridMajor: '#CBD0C8',
    gridMinor: '#E5E8E2',
  },
  projector: {
    bgCanvas: '#E5E4DF',
    bgSurface: '#EFECE6',
    bgElevated: '#F6F4EF',
    borderHairline: '#9A978F',
    borderStrong: '#2C2B29',
    textPrimary: '#111112',
    textSecondary: '#2C2B29',
    textMuted: '#4A4844',
    gridMajor: '#C7C5BE',
    gridMinor: '#DCDAD3',
  },
};
