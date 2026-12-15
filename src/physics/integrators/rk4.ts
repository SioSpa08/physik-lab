/**
 * Pure TypeScript 4th-order Runge-Kutta (RK4) ODE integrator.
 * Zero external dependencies — used across mechanics, electrodynamics,
 * oscillations, RC/RL/LC circuits, relativistic cyclotrons, and Kepler orbits.
 */
export type DerivativeFn = (t: number, y: readonly number[]) => number[];

export function rk4Step(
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

/** Sub-stepped RK4 integration for stiff ODEs (e.g., rapid LC oscillations or cyclotron orbits). */
export function rk4Integrate(
  f: DerivativeFn,
  t0: number,
  y0: readonly number[],
  totalDt: number,
  substeps = 4
): number[] {
  const h = totalDt / Math.max(1, substeps);
  let y = Array.from(y0);
  let t = t0;
  for (let s = 0; s < substeps; s++) {
    y = rk4Step(f, t, y, h);
    t += h;
  }
  return y;
}
