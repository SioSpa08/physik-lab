/**
 * Modified Nodal Analysis (MNA) transient circuit solver (SPICE-like).
 * Uses the energy-conserving Trapezoidal Rule (Crank-Nicolson) with automatic
 * sub-stepping (>= 8 substeps per call) for capacitors & inductors so ideal LC/RLC
 * circuits exhibit zero artificial numerical damping, plus damped Newton-Raphson
 * iteration for nonlinear semiconductor elements (diode / LED).
 */

export type CircuitElementType =
  | 'voltage'
  | 'resistor'
  | 'capacitor'
  | 'inductor'
  | 'switch'
  | 'diode'
  | 'led';

export type VoltageWaveform = 'sine' | 'square' | 'triangle';

export interface CircuitElement {
  id: string;
  type: CircuitElementType;
  /** Node index A (0 = GND). For diode/LED: anode. */
  nodeA: number;
  /** Node index B (0 = GND). For diode/LED: cathode. */
  nodeB: number;
  /** Value in SI units (V for voltage, Ohm for resistor, F for capacitor, H for inductor, Vf for diode/led). */
  value: number;
  /** Optional AC frequency in Hz for voltage sources (0 = DC). */
  freqHz?: number;
  /** Optional AC waveform for voltage sources with freqHz > 0. */
  waveform?: VoltageWaveform;
  /** Explicit internal resistance (Ohm) for voltage sources (default 1e-4 Ohm for ideal). */
  internalResistanceOhm?: number;
  /** Explicit winding resistance (Ohm) for inductors (default 0 Ohm for ideal). */
  windingResistanceOhm?: number;
  /** Forward threshold voltage (V) for diodes/LEDs (default 0.7 V diode / 2.0 V LED). */
  forwardVoltage?: number;
  /** Shockley ideality factor n (default 1.5 diode / 2.0 LED). */
  idealityN?: number;
  /** Series ohmic resistance (Ohm) for diodes/LEDs (default 1.5 Ohm diode / 8 Ohm LED). */
  seriesResistance?: number;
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

const V_THERMAL = 0.02585; // k_B * T / e at 300 K (V)
const G_LEAK_DIODE = 1e-9;

function evalVoltageSource(src: CircuitElement, t: number): number {
  const freq = src.freqHz ?? 0;
  if (freq <= 0) return src.value;
  const wf = src.waveform ?? 'sine';
  if (wf === 'sine') {
    return src.value * Math.sin(2 * Math.PI * freq * t);
  }
  const phase = (((freq * t) % 1) + 1) % 1;
  if (wf === 'square') {
    return phase < 0.5 ? src.value : -src.value;
  }
  // triangle waveform with peak +/- value, zero crossing at phase = 0
  if (phase < 0.25) return src.value * (4 * phase);
  if (phase < 0.75) return src.value * (2 - 4 * phase);
  return src.value * (4 * phase - 4);
}

/**
 * C1-continuous Shockley diode + asymptotic series resistance model.
 * Guarantees exact exponential turn-on at forwardVoltage without exp() overflow.
 */
function evalDiodeIV(el: CircuitElement, vd: number): { current: number; conductance: number } {
  const isLed = el.type === 'led';
  const vf = Math.max(0.2, el.forwardVoltage ?? (el.value > 0 ? el.value : isLed ? 2.0 : 0.7));
  const n = Math.max(1.0, el.idealityN ?? (isLed ? 2.0 : 1.5));
  const rs = Math.max(0.2, el.seriesResistance ?? (isLed ? 8.0 : 1.5));
  const nVt = n * V_THERMAL;
  // Calibrate saturation current so I(Vf) = 20 mA
  const iSat = 0.02 * Math.exp(-vf / nVt);
  // Transition voltage where dI/dV reaches 1/Rs (smooth C1 splice)
  const vLin = nVt * Math.log(nVt / Math.max(1e-30, iSat * rs));

  if (vd <= vLin) {
    const expTerm = Math.exp(Math.max(-60, vd / nVt));
    const current = iSat * (expTerm - 1) + G_LEAK_DIODE * vd;
    const conductance = (iSat / nVt) * expTerm + G_LEAK_DIODE;
    return { current, conductance };
  }
  const iLin = iSat * (Math.exp(vLin / nVt) - 1) + G_LEAK_DIODE * vLin;
  const gLin = 1 / rs + G_LEAK_DIODE;
  return {
    current: iLin + gLin * (vd - vLin),
    conductance: gLin,
  };
}

function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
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

function solveSubstepTrapezoidal(
  elements: CircuitElement[],
  vSources: CircuitElement[],
  nonlinears: CircuitElement[],
  nodeCount: number,
  tNext: number,
  h: number
): CircuitSolveResult {
  const unknownNodes = Math.max(0, nodeCount - 1);
  const size = unknownNodes + vSources.length;
  const empty: CircuitSolveResult = {
    nodeVoltages: new Array(nodeCount).fill(0),
    branchCurrents: {},
    branchVoltages: {},
    shortCircuitWarning: false,
  };
  if (size === 0) return empty;

  const hasNonlinear = nonlinears.length > 0;
  const maxIter = hasNonlinear ? 8 : 1;
  const nlV = new Map<string, number>();
  for (const nl of nonlinears) {
    nlV.set(nl.id, nl.prevVoltage);
  }

  let lastSol: number[] | null = null;
  let lastValidSol: number[] | null = null;

  for (let iter = 0; iter < maxIter; iter++) {
    const G: number[][] = Array.from({ length: size }, () => new Array<number>(size).fill(0));
    const rhs = new Array<number>(size).fill(0);

    // Ultra-tiny GMIN keeps floating sub-circuits non-singular without damping ideal LC oscillations
    const GMIN = 1e-11;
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
      // Current flowing A -> B leaves A (-) and enters B (+)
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
        // Trapezoidal rule: I_{n+1} = (2C/h) V_{n+1} + [-(2C/h) V_n - I_n]
        const c = Math.max(1e-12, el.value);
        const geq = (2 * c) / h;
        const ieq = -geq * el.prevVoltage - el.prevCurrent;
        stampConductance(el.nodeA, el.nodeB, geq);
        stampCurrentSource(el.nodeA, el.nodeB, ieq);
      } else if (el.type === 'inductor') {
        // Trapezoidal rule for L in series with explicit windingResistanceOhm (0 = ideal):
        // (2L/h + Rw) I_{n+1} = V_{n+1} + V_n + (2L/h - Rw) I_n
        const l = Math.max(1e-9, el.value);
        const rw = Math.max(0, el.windingResistanceOhm ?? 0);
        const twoLOverH = (2 * l) / h;
        const req = twoLOverH + rw;
        const geq = 1 / req;
        const ieq = geq * (el.prevVoltage + (twoLOverH - rw) * el.prevCurrent);
        stampConductance(el.nodeA, el.nodeB, geq);
        stampCurrentSource(el.nodeA, el.nodeB, ieq);
      } else if (el.type === 'diode' || el.type === 'led') {
        const vd = nlV.get(el.id) ?? el.prevVoltage;
        const { current, conductance } = evalDiodeIV(el, vd);
        const ieq = current - conductance * vd;
        stampConductance(el.nodeA, el.nodeB, conductance);
        stampCurrentSource(el.nodeA, el.nodeB, ieq);
      }
    }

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
      const rInt = Math.max(1e-6, src.internalResistanceOhm ?? 1e-4);
      G[row][row] -= rInt;
      rhs[row] = evalVoltageSource(src, tNext);
    });

    const sol = solveLinearSystem(G, rhs);
    if (!sol) {
      // Fallback to last converged iterate if Newton step became ill-conditioned
      lastSol = lastValidSol;
      break;
    }
    lastSol = sol;
    lastValidSol = sol;

    if (!hasNonlinear) break;

    let maxDelta = 0;
    for (const nl of nonlinears) {
      const vA = nl.nodeA > 0 ? sol[nl.nodeA - 1] : 0;
      const vB = nl.nodeB > 0 ? sol[nl.nodeB - 1] : 0;
      const vNew = vA - vB;
      const vOld = nlV.get(nl.id) ?? 0;
      const rawDelta = vNew - vOld;
      maxDelta = Math.max(maxDelta, Math.abs(rawDelta));
      // Voltage-step damping prevents exponential overshoot on diode knees
      const dampedStep = Math.max(-0.15, Math.min(0.15, rawDelta));
      nlV.set(nl.id, vOld + dampedStep);
    }
    if (maxDelta < 1e-5) break;
  }

  if (!lastSol) {
    return { ...empty, shortCircuitWarning: true };
  }

  const nodeVoltages = [0];
  for (let i = 0; i < unknownNodes; i++) nodeVoltages.push(lastSol[i]);

  const branchCurrents: Record<string, number> = {};
  const branchVoltages: Record<string, number> = {};
  let shortCircuitWarning = false;

  vSources.forEach((src, idx) => {
    const iSrc = lastSol[unknownNodes + idx];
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
      const geq = (2 * c) / h;
      i = geq * (v - el.prevVoltage) - el.prevCurrent;
    } else if (el.type === 'inductor') {
      const l = Math.max(1e-9, el.value);
      const rw = Math.max(0, el.windingResistanceOhm ?? 0);
      const twoLOverH = (2 * l) / h;
      const req = twoLOverH + rw;
      i = (v + el.prevVoltage + (twoLOverH - rw) * el.prevCurrent) / req;
    } else if (el.type === 'diode' || el.type === 'led') {
      i = evalDiodeIV(el, v).current;
    }
    el.prevVoltage = v;
    el.prevCurrent = i;
    branchVoltages[el.id] = v;
    branchCurrents[el.id] = i;
  }

  return { nodeVoltages, branchCurrents, branchVoltages, shortCircuitWarning };
}

export function stepCircuitMNA(
  elements: CircuitElement[],
  nodeCount: number,
  t: number,
  dt: number,
  minSubsteps = 8
): CircuitSolveResult {
  const safeDt = Math.max(1e-6, dt);
  const vSources = elements.filter((el) => el.type === 'voltage');
  const nonlinears = elements.filter((el) => el.type === 'diode' || el.type === 'led');
  const substeps = Math.max(minSubsteps, Math.min(64, Math.ceil(safeDt / 0.0005)));
  const h = safeDt / substeps;

  let res: CircuitSolveResult = {
    nodeVoltages: new Array(nodeCount).fill(0),
    branchCurrents: {},
    branchVoltages: {},
    shortCircuitWarning: false,
  };
  let anyShort = false;
  for (let s = 0; s < substeps; s++) {
    const tNext = t + (s + 1) * h;
    res = solveSubstepTrapezoidal(elements, vSources, nonlinears, nodeCount, tNext, h);
    if (res.shortCircuitWarning) anyShort = true;
  }
  res.shortCircuitWarning = anyShort;
  return res;
}
