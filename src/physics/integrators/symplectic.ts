/**
 * Symplectic integrators for conservative Hamiltonian systems (orbits, pendulums, energy tracks).
 * Strictly pure TypeScript (zero Three.js, zero DOM).
 * Preserves phase-space volume and keeps total mechanical energy bounded over thousands of orbits.
 */

export type AccelFn = (q: number[]) => number[];

/**
 * 2nd-order Velocity-Verlet symplectic step with optional substepping.
 */
export function velocityVerletStep(
  q: number[],
  v: number[],
  accel: AccelFn,
  dt: number,
  substeps = 1
): { q: number[]; v: number[] } {
  const n = Math.max(1, Math.round(substeps));
  const h = dt / n;
  let curQ = [...q];
  let curV = [...v];
  let a = accel(curQ);

  for (let s = 0; s < n; s++) {
    const halfV = curV.map((vi, i) => vi + 0.5 * h * a[i]);
    const nextQ = curQ.map((qi, i) => qi + h * halfV[i]);
    const nextA = accel(nextQ);
    curV = halfV.map((vi, i) => vi + 0.5 * h * nextA[i]);
    curQ = nextQ;
    a = nextA;
  }
  return { q: curQ, v: curV };
}

// 4th-order Yoshida symplectic composition coefficients
const CBRT2 = Math.cbrt(2);
const W1 = 1 / (2 - CBRT2);
const W0 = -CBRT2 / (2 - CBRT2);
const C1 = W1 * 0.5;
const C2 = (W0 + W1) * 0.5;
const C3 = C2;
const C4 = C1;
const D1 = W1;
const D2 = W0;
const D3 = W1;

/**
 * 4th-order Yoshida symplectic integrator for high-precision long-term energy conservation
 * in conservative Hamiltonian systems (Kepler orbits, gravitational potentials, undamped pendulums).
 */
export function yoshidaStep(
  q: number[],
  v: number[],
  accel: AccelFn,
  dt: number,
  substeps = 1
): { q: number[]; v: number[] } {
  const n = Math.max(1, Math.round(substeps));
  const h = dt / n;
  const curQ = [...q];
  const curV = [...v];
  const dim = curQ.length;

  for (let s = 0; s < n; s++) {
    for (let i = 0; i < dim; i++) curQ[i] += C1 * h * curV[i];
    let a = accel(curQ);
    for (let i = 0; i < dim; i++) curV[i] += D1 * h * a[i];

    for (let i = 0; i < dim; i++) curQ[i] += C2 * h * curV[i];
    a = accel(curQ);
    for (let i = 0; i < dim; i++) curV[i] += D2 * h * a[i];

    for (let i = 0; i < dim; i++) curQ[i] += C3 * h * curV[i];
    a = accel(curQ);
    for (let i = 0; i < dim; i++) curV[i] += D3 * h * a[i];

    for (let i = 0; i < dim; i++) curQ[i] += C4 * h * curV[i];
  }

  return { q: curQ, v: curV };
}
