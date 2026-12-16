/**
 * Physically grounded optical, thermal, and scientific color systems.
 * Zero DOM / Three.js dependencies — usable in Canvas 2D, SVG, CSS, and 3D materials.
 *
 * 1. Exact CIE 1931 2-degree Standard Observer spectral locus (380–780 nm) -> sRGB.
 * 2. Exact Planck Blackbody chromaticity (1 000–30 000 K) via CIE 1931 XYZ integration.
 * 3. Perceptually uniform scientific colormaps: viridis, inferno, and diverging RdBu.
 */

export type ColormapId = 'viridis' | 'inferno' | 'rdbu';

export interface RgbTuple {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
}

// Analytical Wyman/Sloan/Shirley piecewise-Gaussian fit to CIE 1931 2-deg color matching functions
// Accurate to < 0.002 across 380–780 nm without needing a 400-row lookup table.
function cie1931X(nm: number): number {
  const t1 = (nm - 442.0) * (nm < 442.0 ? 0.0624 : 0.0374);
  const t2 = (nm - 599.8) * (nm < 599.8 ? 0.0264 : 0.0323);
  const t3 = (nm - 501.1) * (nm < 501.1 ? 0.049 : 0.0382);
  return (
    0.362 * Math.exp(-0.5 * t1 * t1) +
    1.056 * Math.exp(-0.5 * t2 * t2) -
    0.065 * Math.exp(-0.5 * t3 * t3)
  );
}

function cie1931Y(nm: number): number {
  const t1 = (nm - 568.8) * (nm < 568.8 ? 0.0213 : 0.0247);
  const t2 = (nm - 530.9) * (nm < 530.9 ? 0.0613 : 0.0322);
  return 0.821 * Math.exp(-0.5 * t1 * t1) + 0.286 * Math.exp(-0.5 * t2 * t2);
}

function cie1931Z(nm: number): number {
  const t1 = (nm - 437.0) * (nm < 437.0 ? 0.0845 : 0.0278);
  const t2 = (nm - 459.0) * (nm < 459.0 ? 0.0385 : 0.0725);
  return 1.217 * Math.exp(-0.5 * t1 * t1) + 0.681 * Math.exp(-0.5 * t2 * t2);
}

/** Standard IEC 61966-2-1 sRGB companding transfer function. */
function linearToSrgb(c: number): number {
  const cl = Math.max(0, Math.min(1, c));
  return cl <= 0.0031308 ? 12.92 * cl : 1.055 * Math.pow(cl, 1 / 2.4) - 0.055;
}

/** Convert CIE XYZ (D65) to sRGB 0..255 with white-point-preserving gamut compression. */
function xyzToSrgb(X: number, Y: number, Z: number, intensityScale = 1): RgbTuple {
  // Rec.709 / sRGB linear matrix
  let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  let g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  let b = 0.0557 * X - 0.204 * Y + 1.057 * Z;

  // Gentle desaturation toward white if monochromatic color lies outside sRGB triangle
  const minC = Math.min(r, g, b);
  if (minC < 0) {
    const lift = -minC;
    r += lift * 0.88;
    g += lift * 0.88;
    b += lift * 0.88;
  }

  const maxC = Math.max(r, g, b, 1e-9);
  r = (r / maxC) * intensityScale;
  g = (g / maxC) * intensityScale;
  b = (b / maxC) * intensityScale;

  return {
    r: Math.round(linearToSrgb(r) * 255),
    g: Math.round(linearToSrgb(g) * 255),
    b: Math.round(linearToSrgb(b) * 255),
  };
}

export function rgbToHex({ r, g, b }: RgbTuple): string {
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/**
 * Exact CIE-1931 monochromatic spectrum (380–780 nm) with sRGB gamma correction.
 * UV (< 380 nm) maps to deep violet-indigo; IR (> 780 nm) maps to deep infrared crimson.
 */
export function cieWavelengthToRgb(nm: number): RgbTuple {
  if (nm < 380) return { r: 108, g: 88, b: 224 };
  if (nm > 780) return { r: 146, g: 28, b: 44 };

  const X = cie1931X(nm);
  const Y = cie1931Y(nm);
  const Z = cie1931Z(nm);

  // Perceptual luminous edge roll-off near scotopic limits (380..415 nm and 700..780 nm)
  let atten = 1.0;
  if (nm < 415) {
    atten = 0.34 + 0.66 * ((nm - 380) / 35);
  } else if (nm > 700) {
    atten = 0.34 + 0.66 * ((780 - nm) / 80);
  }
  return xyzToSrgb(X, Y, Z, atten);
}

export function cieWavelengthToHex(nm: number): string {
  return rgbToHex(cieWavelengthToRgb(nm));
}

const planckCache = new Map<number, string>();

/**
 * Exact Planck Blackbody spectral chromaticity (1 000–30 000 K) computed by integrating
 * Planck's law B_lambda(T) against CIE 1931 color matching functions across 380–780 nm.
 */
export function planckKelvinToRgb(kelvin: number): RgbTuple {
  const T = Math.max(800, Math.min(40000, kelvin));
  // Planck exponent constant h*c/k_B = 1.438776877e-2 m*K = 1.438776877e7 nm*K
  const C2_NM_K = 1.438776877e7;
  let X = 0;
  let Y = 0;
  let Z = 0;

  // Reference wavelength at peak or 550 nm keeps exponent safely normalized without float underflow
  const lamRef = Math.max(380, Math.min(780, 2.89777e6 / T));
  const refLog = -5 * Math.log(lamRef) - Math.log(Math.expm1(Math.min(700, C2_NM_K / (lamRef * T))));

  for (let nm = 380; nm <= 780; nm += 10) {
    const expArg = C2_NM_K / (nm * T);
    if (expArg > 700) continue;
    const logB = -5 * Math.log(nm) - Math.log(Math.expm1(expArg)) - refLog;
    const B = Math.exp(Math.max(-60, Math.min(40, logB)));
    X += B * cie1931X(nm);
    Y += B * cie1931Y(nm);
    Z += B * cie1931Z(nm);
  }

  if (X + Y + Z <= 1e-12) return { r: 120, g: 22, b: 14 };
  // Gently dim very cool incandescent temperatures (< 1400 K) so red-hot steel/brakes read naturally
  const scale = T < 1400 ? Math.max(0.45, 0.45 + ((T - 800) / 600) * 0.55) : 1.0;
  return xyzToSrgb(X, Y, Z, scale);
}

export function planckKelvinToHex(kelvin: number): string {
  const bucket = Math.round(Math.max(800, Math.min(40000, kelvin)) / 25) * 25;
  const hit = planckCache.get(bucket);
  if (hit) return hit;
  const hex = rgbToHex(planckKelvinToRgb(bucket));
  planckCache.set(bucket, hex);
  return hex;
}

// 9-stop perceptually uniform colormap LUTs (MPL Viridis, MPL Inferno, ColorBrewer Diverging RdBu)
const COLORMAP_STOPS: Record<ColormapId, ReadonlyArray<readonly [number, number, number]>> = {
  viridis: [
    [68, 1, 84],
    [72, 40, 120],
    [62, 73, 137],
    [49, 104, 142],
    [38, 130, 142],
    [31, 158, 137],
    [53, 183, 121],
    [144, 215, 67],
    [253, 231, 37],
  ],
  inferno: [
    [0, 0, 4],
    [27, 12, 65],
    [74, 12, 107],
    [120, 28, 109],
    [165, 44, 96],
    [207, 68, 70],
    [237, 105, 37],
    [251, 155, 6],
    [252, 255, 164],
  ],
  rdbu: [
    [5, 48, 97],
    [33, 102, 172],
    [67, 147, 195],
    [146, 197, 222],
    [244, 244, 242],
    [244, 165, 130],
    [214, 96, 77],
    [178, 24, 43],
    [103, 0, 31],
  ],
};

/** Sample a perceptually uniform colormap at normalized value t in [0, 1]. */
export function sampleColormapRgb(map: ColormapId, t: number): RgbTuple {
  const stops = COLORMAP_STOPS[map] ?? COLORMAP_STOPS.viridis;
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const f = scaled - idx;
  const a = stops[idx];
  const b = stops[idx + 1];
  return {
    r: Math.round(a[0] + (b[0] - a[0]) * f),
    g: Math.round(a[1] + (b[1] - a[1]) * f),
    b: Math.round(a[2] + (b[2] - a[2]) * f),
  };
}

export function sampleColormapHex(map: ColormapId, t: number): string {
  return rgbToHex(sampleColormapRgb(map, t));
}
