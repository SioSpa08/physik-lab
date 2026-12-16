import { CONST } from './constants';

export type AxisTransform = 'id' | 'sq' | 'sqrt' | 'inv' | 'inv2' | 'ln';
export type FitModelKind = 'linear' | 'quadratic' | 'power' | 'exponential';

export interface DataPointRow {
  x: number;
  y: number;
  dx?: number;
  dy?: number;
}

export interface RegressionResult {
  model: FitModelKind;
  /** Primary slope m (linear), leading coeff a (quad/power/exp). */
  slope: number;
  /** Intercept b (linear), linear coeff b (quad), exponent b (power/exp). */
  intercept: number;
  /** Constant term c (quadratic only). */
  quadC?: number;
  /** Standard uncertainty of slope sigma_m (linear / linearized fit). */
  sigmaSlope: number;
  /** Standard uncertainty of intercept sigma_b. */
  sigmaIntercept: number;
  /** Coefficient of determination R^2 in [0, 1]. */
  r2: number;
  /** Transformed/fitted points [X, Y]. */
  points: Array<[number, number]>;
  /** Residuals r_i = Y_i - Y_hat(X_i) paired with X_i. */
  residuals: Array<[number, number]>;
  /** Evaluates the fitted model Y_hat(X) in the working coordinate system. */
  evalAt: (x: number) => number;
  /** Human-readable equation summary. */
  equationLabel: string;
}

export function applyAxisTransform(v: number, tf: AxisTransform): number | null {
  switch (tf) {
    case 'id':
      return v;
    case 'sq':
      return v * v;
    case 'sqrt':
      return v >= 0 ? Math.sqrt(v) : null;
    case 'inv':
      return Math.abs(v) > 1e-12 ? 1 / v : null;
    case 'inv2':
      return Math.abs(v) > 1e-12 ? 1 / (v * v) : null;
    case 'ln':
      return v > 1e-12 ? Math.log(v) : null;
  }
}

/** Deterministic Box-Muller Gaussian noise + quantization step for reproducible lab noise. */
export function applyMeasurementNoise(
  x: number,
  y: number,
  relSigma: number,
  digitStep: number,
  seed: number
): DataPointRow {
  let s = (seed * 1664525 + 1013904223) >>> 0;
  const nextU = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return Math.max(1e-7, s / 4294967296);
  };
  const z1 = Math.sqrt(-2 * Math.log(nextU())) * Math.cos(2 * Math.PI * nextU());
  const z2 = Math.sqrt(-2 * Math.log(nextU())) * Math.cos(2 * Math.PI * nextU());

  const sy = Math.max(digitStep * 0.5, Math.abs(y) * relSigma);
  const sx = Math.max(digitStep * 0.25, Math.abs(x) * relSigma * 0.35);
  const quant = (val: number, step: number) => (step > 0 ? Math.round(val / step) * step : val);

  return {
    x: quant(x + z1 * sx, digitStep * 0.5),
    y: quant(y + z2 * sy, digitStep),
    dx: sx,
    dy: sy,
  };
}

function solve3x3(A: number[][], b: number[]): [number, number, number] | null {
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < 3; col++) {
    let piv = col;
    for (let r = col + 1; r < 3; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    }
    if (Math.abs(M[piv][col]) < 1e-15) return null;
    if (piv !== col) {
      const tmp = M[col];
      M[col] = M[piv];
      M[piv] = tmp;
    }
    const d = M[col][col];
    for (let c = col; c <= 3; c++) M[col][c] /= d;
    for (let r = 0; r < 3; r++) {
      if (r === col) continue;
      const f = M[r][col];
      for (let c = col; c <= 3; c++) M[r][c] -= f * M[col][c];
    }
  }
  return [M[0][3], M[1][3], M[2][3]];
}

function olsLinear(pts: Array<[number, number]>): {
  m: number;
  b: number;
  sigmaM: number;
  sigmaB: number;
  r2: number;
} | null {
  const n = pts.length;
  if (n < 2) return null;
  let sx = 0;
  let sy = 0;
  for (const [x, y] of pts) {
    sx += x;
    sy += y;
  }
  const mx = sx / n;
  const my = sy / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const [x, y] of pts) {
    const dx = x - mx;
    const dy = y - my;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  if (sxx < 1e-18) return null;
  const m = sxy / sxx;
  const b = my - m * mx;
  let sse = 0;
  for (const [x, y] of pts) {
    const res = y - (m * x + b);
    sse += res * res;
  }
  const dof = Math.max(1, n - 2);
  const s2 = n > 2 ? sse / dof : 0;
  const sigmaM = Math.sqrt(s2 / sxx);
  const sigmaB = Math.sqrt(s2 * (1 / n + (mx * mx) / sxx));
  const r2 = syy < 1e-18 ? 1 : Math.min(1, Math.max(0, 1 - sse / syy));
  return { m, b, sigmaM, sigmaB, r2 };
}

/**
 * Computes Linear (with axis transforms), Quadratic, Power-law, or Exponential fit
 * with exact OLS standard uncertainties sigma_m, sigma_b, R^2, and residual array.
 */
export function computeRegression(
  rows: DataPointRow[],
  xTf: AxisTransform,
  yTf: AxisTransform,
  model: FitModelKind = 'linear'
): RegressionResult | null {
  const pts: Array<[number, number]> = [];
  for (const r of rows) {
    const tx = model === 'linear' ? applyAxisTransform(r.x, xTf) : r.x;
    const ty = model === 'linear' ? applyAxisTransform(r.y, yTf) : r.y;
    if (tx !== null && ty !== null && Number.isFinite(tx) && Number.isFinite(ty)) {
      pts.push([tx, ty]);
    }
  }
  if (pts.length < 2) return null;

  if (model === 'linear') {
    const ols = olsLinear(pts);
    if (!ols) return null;
    const evalAt = (x: number) => ols.m * x + ols.b;
    const residuals: Array<[number, number]> = pts.map(([x, y]) => [x, y - evalAt(x)]);
    return {
      model: 'linear',
      slope: ols.m,
      intercept: ols.b,
      sigmaSlope: ols.sigmaM,
      sigmaIntercept: ols.sigmaB,
      r2: ols.r2,
      points: pts,
      residuals,
      evalAt,
      equationLabel: 'Y = m·X + b',
    };
  }

  if (model === 'quadratic') {
    if (pts.length < 3) return null;
    let s0 = 0;
    let s1 = 0;
    let s2 = 0;
    let s3 = 0;
    let s4 = 0;
    let sy = 0;
    let sxy = 0;
    let sx2y = 0;
    for (const [x, y] of pts) {
      const x2 = x * x;
      s0 += 1;
      s1 += x;
      s2 += x2;
      s3 += x2 * x;
      s4 += x2 * x2;
      sy += y;
      sxy += x * y;
      sx2y += x2 * y;
    }
    const coef = solve3x3(
      [
        [s4, s3, s2],
        [s3, s2, s1],
        [s2, s1, s0],
      ],
      [sx2y, sxy, sy]
    );
    if (!coef) return null;
    const [a, b, c] = coef;
    const evalAt = (x: number) => a * x * x + b * x + c;
    const meanY = sy / s0;
    let sse = 0;
    let sst = 0;
    const residuals: Array<[number, number]> = pts.map(([x, y]) => {
      const res = y - evalAt(x);
      sse += res * res;
      sst += (y - meanY) * (y - meanY);
      return [x, res];
    });
    const r2 = sst < 1e-18 ? 1 : Math.min(1, Math.max(0, 1 - sse / sst));
    const rms = Math.sqrt(sse / Math.max(1, pts.length - 3));
    return {
      model: 'quadratic',
      slope: a,
      intercept: b,
      quadC: c,
      sigmaSlope: rms / Math.max(1e-6, Math.sqrt(s4)),
      sigmaIntercept: rms / Math.max(1e-6, Math.sqrt(s2)),
      r2,
      points: pts,
      residuals,
      evalAt,
      equationLabel: 'y = a·x² + b·x + c',
    };
  }

  if (model === 'power') {
    const posPts = pts.filter(([x, y]) => x > 1e-12 && y > 1e-12);
    if (posPts.length < 2) return null;
    const logPts: Array<[number, number]> = posPts.map(([x, y]) => [Math.log(x), Math.log(y)]);
    const ols = olsLinear(logPts);
    if (!ols) return null;
    const a = Math.exp(ols.b);
    const bExp = ols.m;
    const evalAt = (x: number) => (x > 0 ? a * Math.pow(x, bExp) : 0);
    const meanY = posPts.reduce((acc, [, y]) => acc + y, 0) / posPts.length;
    let sse = 0;
    let sst = 0;
    const residuals: Array<[number, number]> = posPts.map(([x, y]) => {
      const res = y - evalAt(x);
      sse += res * res;
      sst += (y - meanY) * (y - meanY);
      return [x, res];
    });
    const r2 = sst < 1e-18 ? 1 : Math.min(1, Math.max(0, 1 - sse / sst));
    return {
      model: 'power',
      slope: a,
      intercept: bExp,
      sigmaSlope: a * ols.sigmaB,
      sigmaIntercept: ols.sigmaM,
      r2,
      points: posPts,
      residuals,
      evalAt,
      equationLabel: 'y = a · x^b',
    };
  }

  // Exponential: y = a * exp(b * x)
  const posY = pts.filter(([, y]) => y > 1e-12);
  if (posY.length < 2) return null;
  const semiLog: Array<[number, number]> = posY.map(([x, y]) => [x, Math.log(y)]);
  const ols = olsLinear(semiLog);
  if (!ols) return null;
  const a = Math.exp(ols.b);
  const bRate = ols.m;
  const evalAt = (x: number) => a * Math.exp(bRate * x);
  const meanY = posY.reduce((acc, [, y]) => acc + y, 0) / posY.length;
  let sse = 0;
  let sst = 0;
  const residuals: Array<[number, number]> = posY.map(([x, y]) => {
    const res = y - evalAt(x);
    sse += res * res;
    sst += (y - meanY) * (y - meanY);
    return [x, res];
  });
  const r2 = sst < 1e-18 ? 1 : Math.min(1, Math.max(0, 1 - sse / sst));
  return {
    model: 'exponential',
    slope: a,
    intercept: bRate,
    sigmaSlope: a * ols.sigmaB,
    sigmaIntercept: ols.sigmaM,
    r2,
    points: posY,
    residuals,
    evalAt,
    equationLabel: 'y = a · e^(b·x)',
  };
}

export interface CodataCheckResult {
  constantName: string;
  symbolLatex: string;
  referenceValue: number;
  measuredValue: number;
  unit: string;
  relDeviationPct: number;
  formulaHint: string;
}

/**
 * Compares the fitted slope of supported precision experiments against CODATA reference constants.
 */
export function evaluateCodataCheck(expId: string, fit: RegressionResult | null): CodataCheckResult | null {
  if (!fit || fit.model !== 'linear' || !Number.isFinite(fit.slope) || Math.abs(fit.slope) < 1e-20) {
    return null;
  }
  switch (expId) {
    case 'ef-fall': {
      // If y = v(t) [m/s] vs t [s] -> slope = g; if s(t) vs t^2 -> slope = g/2
      const gMeas = Math.abs(fit.slope);
      const bestG = Math.abs(gMeas - CONST.g) < Math.abs(2 * gMeas - CONST.g) ? gMeas : 2 * gMeas;
      return {
        constantName: 'Erdbeschleunigung (Standard)',
        symbolLatex: 'g',
        referenceValue: CONST.g,
        measuredValue: bestG,
        unit: 'm/s²',
        relDeviationPct: (Math.abs(bestG - CONST.g) / CONST.g) * 100,
        formulaHint: 'Aus Steigung von v(t) bzw. s(t²)',
      };
    }
    case 'q-photo': {
      // U_g [V] vs f [10^14 Hz]: slope ≈ (h/e) * 10^14 ≈ 0.41357 V / (10^14 Hz)
      const hOverE_ref = CONST.h / CONST.e; // 4.135667e-15 V·s
      const rawSlope = Math.abs(fit.slope);
      // Detect if x-axis is in 10^14 Hz (slope ~ 0.41) or Hz (slope ~ 4.13e-15)
      const hMeas = rawSlope > 1e-5 ? rawSlope * 1e-14 * CONST.e : rawSlope * CONST.e;
      return {
        constantName: 'Plancksches Wirkungsquantum (CODATA)',
        symbolLatex: 'h',
        referenceValue: CONST.h,
        measuredValue: hMeas,
        unit: 'J·s',
        relDeviationPct: (Math.abs(hMeas - CONST.h) / CONST.h) * 100,
        formulaHint: `h = e · m (CODATA h/e = ${hOverE_ref.toExponential(3)} V·s)`,
      };
    }
    case 'wave-pendulum': {
      // T^2 vs L: slope = 4 pi^2 / g => g = 4 pi^2 / slope
      const gEst = (4 * Math.PI * Math.PI) / Math.max(1e-6, Math.abs(fit.slope));
      if (gEst > 1 && gEst < 50) {
        return {
          constantName: 'Ortsfaktor (CODATA Standard)',
          symbolLatex: 'g',
          referenceValue: CONST.g,
          measuredValue: gEst,
          unit: 'm/s²',
          relDeviationPct: (Math.abs(gEst - CONST.g) / CONST.g) * 100,
          formulaHint: 'Aus Steigung m = 4π²/g bei T²(l)',
        };
      }
      return null;
    }
    case 'em-fadenstrahl': {
      const refEM = CONST.e / CONST.m_e;
      // r [cm] vs 1/B [1/mT] -> m = r*B in cm*mT = 1e-5 m*T; if U_B ~ 220V -> e/m ≈ 2*U_B / (m_SI)^2
      const slopeSI = Math.abs(fit.slope) * 1e-5;
      const emEst = slopeSI > 1e-9 ? (2 * 220) / (slopeSI * slopeSI) : 0;
      if (emEst > 1e9 && emEst < 1e13) {
        return {
          constantName: 'Spezifische Elektronenladung (CODATA)',
          symbolLatex: 'e/m_{\\text{e}}',
          referenceValue: refEM,
          measuredValue: emEst,
          unit: 'C/kg',
          relDeviationPct: (Math.abs(emEst - refEM) / refEM) * 100,
          formulaHint: 'Aus r(1/B)-Linearisierung (e/m_e = 2U_B / (B·r)²)',
        };
      }
      return null;
    }
    case 'q-xray': {
      // lambda_min [pm] vs 1/U_B [1/kV] -> slope = (h*c/e) * 1e9 ≈ 1239.84 pm·kV
      const refHcOverE = ((CONST.h * CONST.c) / CONST.e) * 1e9; // pm·kV
      const meas = Math.abs(fit.slope);
      return {
        constantName: 'Duane-Hunt-Konstante h·c / e (CODATA)',
        symbolLatex: 'hc/e',
        referenceValue: refHcOverE,
        measuredValue: meas,
        unit: 'pm·kV',
        relDeviationPct: (Math.abs(meas - refHcOverE) / refHcOverE) * 100,
        formulaHint: 'Aus Steigung von λ_min über 1/U_B',
      };
    }
    default:
      return null;
  }
}
