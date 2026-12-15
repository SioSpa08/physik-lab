/**
 * Lightweight Modified Nodal Analysis (MNA) transient circuit solver (SPICE-like).
 * Uses Backward-Euler companion models for capacitors & inductors so arbitrary
 * combinations of R, L, C, DC/AC Voltage Sources, and Switches stay unconditionally stable.
 */

export type CircuitElementType = 'voltage' | 'resistor' | 'capacitor' | 'inductor' | 'switch';

export interface CircuitElement {
  id: string;
  type: CircuitElementType;
  /** Node index A (0 = GND). */
  nodeA: number;
  /** Node index B (0 = GND). */
  nodeB: number;
  /** Value in SI units (V for voltage, Ohm for resistor, F for capacitor, H for inductor). */
  value: number;
  /** Optional AC frequency in Hz for voltage sources (0 = DC). */
  freqHz?: number;
  /** For switches: true = closed (low resistance), false = open (high resistance). */
  closed?: boolean;
  /** Dynamic state: previous voltage across element (V). */
  prevVoltage: number;
  /** Dynamic state: previous current through element (A). */
  prevCurrent: number;
}

export interface CircuitSolveResult {
  nodeVoltages: number[];
  branchCurrents: Record<string, number>;
  branchVoltages: Record<string, number>;
  shortCircuitWarning: boolean;
}

function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    // Partial pivoting
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-15) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const diag = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= diag;

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      if (Math.abs(factor) < 1e-18) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }
  return M.map((row) => row[n]);
}

export function stepCircuitMNA(
  elements: CircuitElement[],
  nodeCount: number,
  t: number,
  dt: number
): CircuitSolveResult {
  const safeDt = Math.max(1e-6, dt);
  const vSources = elements.filter((el) => el.type === 'voltage');
  const unknownNodes = Math.max(0, nodeCount - 1); // node 0 is GND
  const size = unknownNodes + vSources.length;

  const empty: CircuitSolveResult = {
    nodeVoltages: new Array(nodeCount).fill(0),
    branchCurrents: {},
    branchVoltages: {},
    shortCircuitWarning: false,
  };
  if (size === 0) return empty;

  const G: number[][] = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const rhs = new Array<number>(size).fill(0);

  // Tiny gmin to ground on every node prevents floating singular sub-circuits
  const GMIN = 1e-9;
  for (let i = 0; i < unknownNodes; i++) {
    G[i][i] += GMIN;
  }

  const stampConductance = (a: number, b: number, gVal: number) => {
    if (a > 0) G[a - 1][a - 1] += gVal;
    if (b > 0) G[b - 1][b - 1] += gVal;
    if (a > 0 && b > 0) {
      G[a - 1][b - 1] -= gVal;
      G[b - 1][a - 1] -= gVal;
    }
  };

  const stampCurrentSource = (a: number, b: number, iVal: number) => {
    // Current flowing from A -> B leaves A (-) and enters B (+)
    if (a > 0) rhs[a - 1] -= iVal;
    if (b > 0) rhs[b - 1] += iVal;
  };

  for (const el of elements) {
    if (el.type === 'resistor') {
      const r = Math.max(0.05, el.value);
      stampConductance(el.nodeA, el.nodeB, 1 / r);
    } else if (el.type === 'switch') {
      const r = el.closed ? 0.005 : 1e8;
      stampConductance(el.nodeA, el.nodeB, 1 / r);
    } else if (el.type === 'capacitor') {
      const c = Math.max(1e-12, el.value);
      const geq = c / safeDt;
      const ieq = -geq * el.prevVoltage;
      stampConductance(el.nodeA, el.nodeB, geq);
      stampCurrentSource(el.nodeA, el.nodeB, ieq);
    } else if (el.type === 'inductor') {
      const l = Math.max(1e-9, el.value);
      // Small series winding resistance (0.2 Ohm) guarantees physical realism
      const req = l / safeDt + 0.2;
      const geq = 1 / req;
      const ieq = el.prevCurrent;
      stampConductance(el.nodeA, el.nodeB, geq);
      stampCurrentSource(el.nodeA, el.nodeB, ieq);
    }
  }

  // Stamp ideal voltage sources (with tiny internal resistance 0.02 Ohm for short-circuit safety)
  vSources.forEach((src, idx) => {
    const row = unknownNodes + idx;
    const a = src.nodeA;
    const b = src.nodeB;
    if (a > 0) {
      G[a - 1][row] += 1;
      G[row][a - 1] += 1;
    }
    if (b > 0) {
      G[b - 1][row] -= 1;
      G[row][b - 1] -= 1;
    }
    G[row][row] -= 0.005; // 5 mOhm internal resistance
    const freq = src.freqHz ?? 0;
    const vInst = freq > 0 ? src.value * Math.sin(2 * Math.PI * freq * t) : src.value;
    rhs[row] = vInst;
  });

  const sol = solveLinearSystem(G, rhs);
  if (!sol) {
    return { ...empty, shortCircuitWarning: true };
  }

  const nodeVoltages = [0];
  for (let i = 0; i < unknownNodes; i++) nodeVoltages.push(sol[i]);

  const branchCurrents: Record<string, number> = {};
  const branchVoltages: Record<string, number> = {};
  let shortCircuitWarning = false;

  vSources.forEach((src, idx) => {
    const iSrc = sol[unknownNodes + idx];
    const v = (nodeVoltages[src.nodeA] ?? 0) - (nodeVoltages[src.nodeB] ?? 0);
    src.prevVoltage = v;
    src.prevCurrent = iSrc;
    branchVoltages[src.id] = v;
    branchCurrents[src.id] = iSrc;
    if (Math.abs(iSrc) > 40) shortCircuitWarning = true;
  });

  for (const el of elements) {
    if (el.type === 'voltage') continue;
    const v = (nodeVoltages[el.nodeA] ?? 0) - (nodeVoltages[el.nodeB] ?? 0);
    let i = 0;
    if (el.type === 'resistor') {
      i = v / Math.max(0.05, el.value);
    } else if (el.type === 'switch') {
      i = v / (el.closed ? 0.005 : 1e8);
    } else if (el.type === 'capacitor') {
      const c = Math.max(1e-12, el.value);
      i = (c / safeDt) * (v - el.prevVoltage);
    } else if (el.type === 'inductor') {
      const l = Math.max(1e-9, el.value);
      const req = l / safeDt + 0.2;
      i = el.prevCurrent + v / req;
    }
    el.prevVoltage = v;
    el.prevCurrent = i;
    branchVoltages[el.id] = v;
    branchCurrents[el.id] = i;
  }

  return { nodeVoltages, branchCurrents, branchVoltages, shortCircuitWarning };
}
