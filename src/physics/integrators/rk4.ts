/**
 * Pure TypeScript 4th-order Runge-Kutta (RK4) ODE integrator.
 * Zero external dependencies — used across mechanics, electrodynamics,
 * oscillations, RC/RL/LC circuits, relativistic cyclotrons, and Kepler orbits.
 */
export type DerivativeFn = (t: number, y: readonly number[]) => number[];

function rk4SingleStep(
  f: DerivativeFn,
  t: number,
  y: readonly number[],
  dt: number
): number[] {
  const n = y.length;
  const k1 = f(t, y);

  const y2 = new Array<number>(n);
  for (let i = 0; i < n; i++) y2[i] = y[i] + 0.5 * dt * k1[i];
  const k2 = f(t + 0.5 * dt, y2);

  const y3 = new Array<number>(n);
  for (let i = 0; i < n; i++) y3[i] = y[i] + 0.5 * dt * k2[i];
  const k3 = f(t + 0.5 * dt, y3);

  const y4 = new Array<number>(n);
  for (let i = 0; i < n; i++) y4[i] = y[i] + dt * k3[i];
  const k4 = f(t + dt, y4);

  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    out[i] = y[i] + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }
  return out;
}

/**
 * 4th-order Runge-Kutta step with automatic substep protection (maxH) so
 * fast-forward playback (e.g. 10x speed) remains numerically stable.
 */
export function rk4Step(
  f: DerivativeFn,
  t: number,
  y: readonly number[],
  dt: number,
  maxH = 0.01
): number[] {
  const absDt = Math.abs(dt);
  if (absDt === 0) return Array.from(y);
  const safeMaxH = Math.max(1e-7, maxH);
  if (absDt <= safeMaxH) {
    return rk4SingleStep(f, t, y, dt);
  }
  const substeps = Math.min(256, Math.ceil(absDt / safeMaxH));
  const h = dt / substeps;
  let curY = Array.from(y);
  let curT = t;
  for (let s = 0; s < substeps; s++) {
    curY = rk4SingleStep(f, curT, curY, h);
    curT += h;
  }
  return curY;
}

/** Sub-stepped RK4 integration for stiff ODEs (e.g., rapid LC oscillations or cyclotron orbits). */
export function rk4Integrate(
  f: DerivativeFn,
  t0: number,
  y0: readonly number[],
  totalDt: number,
  substeps = 4,
  maxH = 0.01
): number[] {
  const safeMaxH = Math.max(1e-7, maxH);
  const minByMaxH = Math.min(400, Math.ceil(Math.abs(totalDt) / safeMaxH));
  const n = Math.max(1, substeps, minByMaxH);
  const h = totalDt / n;
  let y = Array.from(y0);
  let t = t0;
  for (let s = 0; s < n; s++) {
    y = rk4SingleStep(f, t, y, h);
    t += h;
  }
  return y;
}
