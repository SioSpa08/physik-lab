import type { DerivativeFn } from './rk4';

export interface RK45Options {
  rtol?: number;
  atol?: number;
  minH?: number;
  maxH?: number;
  maxSteps?: number;
}

export interface RK45Result {
  y: number[];
  t: number;
  steps: number;
}

// Dormand-Prince 5(4) Butcher tableau coefficients
const A21 = 1 / 5;
const A31 = 3 / 40;
const A32 = 9 / 40;
const A41 = 44 / 45;
const A42 = -56 / 15;
const A43 = 32 / 9;
const A51 = 19372 / 6561;
const A52 = -25360 / 2187;
const A53 = 64448 / 6561;
const A54 = -212 / 729;
const A61 = 9017 / 3168;
const A62 = -355 / 33;
const A63 = 46732 / 5247;
const A64 = 49 / 176;
const A65 = -5103 / 18656;

// 5th-order solution weights
const B1 = 35 / 384;
const B3 = 500 / 1113;
const B4 = 125 / 192;
const B5 = -2187 / 6784;
const B6 = 11 / 84;

// Error difference weights (b_i - b*_i)
const E1 = 71 / 57600;
const E3 = -71 / 16695;
const E4 = 71 / 1920;
const E5 = -17253 / 339200;
const E6 = 22 / 525;
const E7 = -1 / 40;

/**
 * Adaptive Dormand-Prince RK45 ODE integrator for stiff dynamics, atmospheric reentry,
 * rocket ascent, and close gravitational flybys (swing-by / Lagrange).
 */
export function rk45Integrate(
  deriv: DerivativeFn,
  t0: number,
  y0: number[],
  dtTotal: number,
  opts: RK45Options = {}
): RK45Result {
  const rtol = opts.rtol ?? 1e-6;
  const atol = opts.atol ?? 1e-8;
  const minH = opts.minH ?? 1e-6;
  const maxH = opts.maxH ?? Math.max(Math.abs(dtTotal), 1e-3);
  const maxSteps = opts.maxSteps ?? 400;

  if (Math.abs(dtTotal) < 1e-15) {
    return { y: [...y0], t: t0, steps: 0 };
  }

  const dir = dtTotal >= 0 ? 1 : -1;
  const tEnd = t0 + dtTotal;
  let t = t0;
  let y = [...y0];
  let h = dir * Math.min(Math.abs(dtTotal), maxH);
  const n = y.length;
  let steps = 0;

  let k1 = deriv(t, y);

  while (dir * (tEnd - t) > 1e-12 && steps < maxSteps) {
    if (dir * (t + h - tEnd) > 0) {
      h = tEnd - t;
    }

    const y2 = new Array<number>(n);
    for (let i = 0; i < n; i++) y2[i] = y[i] + h * A21 * k1[i];
    const k2 = deriv(t + (1 / 5) * h, y2);

    const y3 = new Array<number>(n);
    for (let i = 0; i < n; i++) y3[i] = y[i] + h * (A31 * k1[i] + A32 * k2[i]);
    const k3 = deriv(t + (3 / 10) * h, y3);

    const y4 = new Array<number>(n);
    for (let i = 0; i < n; i++) y4[i] = y[i] + h * (A41 * k1[i] + A42 * k2[i] + A43 * k3[i]);
    const k4 = deriv(t + (4 / 5) * h, y4);

    const y5 = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      y5[i] = y[i] + h * (A51 * k1[i] + A52 * k2[i] + A53 * k3[i] + A54 * k4[i]);
    }
    const k5 = deriv(t + (8 / 9) * h, y5);

    const y6 = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      y6[i] = y[i] + h * (A61 * k1[i] + A62 * k2[i] + A63 * k3[i] + A64 * k4[i] + A65 * k5[i]);
    }
    const k6 = deriv(t + h, y6);

    const yNext = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      yNext[i] = y[i] + h * (B1 * k1[i] + B3 * k3[i] + B4 * k4[i] + B5 * k5[i] + B6 * k6[i]);
    }
    const k7 = deriv(t + h, yNext);

    let errSq = 0;
    for (let i = 0; i < n; i++) {
      const err = h * (E1 * k1[i] + E3 * k3[i] + E4 * k4[i] + E5 * k5[i] + E6 * k6[i] + E7 * k7[i]);
      const sc = atol + rtol * Math.max(Math.abs(y[i]), Math.abs(yNext[i]));
      const ratio = err / sc;
      errSq += ratio * ratio;
    }
    const errNorm = Math.sqrt(errSq / Math.max(1, n));

    if (errNorm <= 1 || Math.abs(h) <= minH * 1.01) {
      t += h;
      y = yNext;
      k1 = k7;
      steps++;
    }

    const factor = errNorm === 0 ? 4.0 : Math.min(4.0, Math.max(0.2, 0.9 * Math.pow(errNorm, -0.2)));
    h = dir * Math.min(maxH, Math.max(minH, Math.abs(h) * factor));
  }

  return { y, t, steps };
}
