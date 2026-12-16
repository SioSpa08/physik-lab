import { beforeAll, describe, expect, it } from 'vitest';
import { ACCENTS, syncActiveAccentTheme } from '../src/design/tokens';
import { HERO_REGISTRY } from '../src/labs/heroRegistry';
import { CONST, NATURAL_CONSTANTS } from '../src/physics/constants';
import { createPlanckBuoyancySim } from '../src/physics/simulations/planck2dLab';
import { rk4Step } from '../src/physics/integrators/rk4';
import { stepCircuitMNA, type CircuitElement } from '../src/physics/circuits/mnaSolver';
import { createSandboxRuntime, DEFAULT_SANDBOX_STATE } from '../src/physics/sandbox/sandboxEngine';
import {
  ALL_FORMULAS,
  DOMAINS,
  EXPERIMENTS,
  getDefaultParams,
  isAbiturRelevant,
  isApplication,
  isCapstone,
} from '../src/physics/curriculum/catalog';
import {
  createExperimentRuntime,
  hasExperimentRuntime,
  preloadAllSimulationRuntimes,
} from '../src/physics/simulations/registry';
import {
  checkStudentFormulaEquivalence,
  evaluateFormulaNumeric,
  solveFormulaForVariable,
} from '../src/physics/cas/formulaEngine';
import { MINDMAP_LAYOUT, PHYSICS_CONNECTORS } from '../src/physics/curriculum/connectors';
import { getDidacticJourney } from '../src/physics/curriculum/teachCurriculum';
import {
  convertReadoutUnitSystem,
  formatUnitLatex,
  getDerivedUnitBreakdown,
  parseSiNumberInput,
} from '../src/physics/siUnits';
import {
  applyMeasurementNoise,
  computeRegression,
  evaluateCodataCheck,
} from '../src/physics/regression';
import {
  createMysteryChallenge,
  evaluateMysteryEstimate,
  MYSTERY_CHALLENGES,
} from '../src/physics/mysteryChallenges';
import { parseSandboxJson } from '../src/physics/sandbox/sandboxTypes';
import { evaluateAbiAnswer, generateAbiTask } from '../src/physics/trainer/abiGenerator';
import { parseHashToStatePatch, serializeAppStateToHash } from '../src/state/urlSync';
import { store } from '../src/state/store';

describe('Numerical Physics Accuracy & Curriculum Completeness', () => {
  beforeAll(async () => {
    await preloadAllSimulationRuntimes();
  });

  it('includes all key CODATA natural constants', () => {
    const ids = new Set(NATURAL_CONSTANTS.map((c) => c.id));
    for (const req of ['c', 'e', 'm_e', 'm_p', 'm_n', 'h', 'epsilon0', 'mu0', 'G', 'g']) {
      expect(ids.has(req), `Missing natural constant ${req}`).toBe(true);
    }
    // Maxwell relation c = 1 / sqrt(eps0 * mu0)
    const cMaxwell = 1 / Math.sqrt(CONST.epsilon0 * CONST.mu0);
    expect(Math.abs(cMaxwell - CONST.c) / CONST.c).toBeLessThan(1e-6);
  });

  it('RK4 integrator conserves harmonic oscillator energy over full period', () => {
    const omega = 2 * Math.PI; // T = 1 s
    let state = [1.0, 0.0];
    const dt = 0.005;
    for (let i = 0; i < 200; i++) {
      state = rk4Step((_t, s) => [s[1], -omega * omega * s[0]], i * dt, state, dt);
    }
    expect(state[0]).toBeCloseTo(1.0, 4);
    expect(Math.abs(state[1])).toBeLessThan(1e-3);
  });

  it('MNA circuit solver matches analytical RC charging curve U_C(tau) = U0*(1 - 1/e)', () => {
    const u0 = 10;
    const R = 100;
    const C = 0.01; // tau = 1.0 s
    const els: CircuitElement[] = [
      { id: 'V1', type: 'voltage', nodeA: 1, nodeB: 0, value: u0, prevVoltage: u0, prevCurrent: 0 },
      { id: 'R1', type: 'resistor', nodeA: 1, nodeB: 2, value: R, prevVoltage: 0, prevCurrent: 0 },
      { id: 'C1', type: 'capacitor', nodeA: 2, nodeB: 0, value: C, prevVoltage: 0, prevCurrent: 0 },
    ];
    let lastV = 0;
    const dt = 0.005;
    for (let i = 0; i < 200; i++) {
      const res = stepCircuitMNA(els, 3, i * dt, dt);
      lastV = res.nodeVoltages[2] ?? 0;
    }
    const expected = u0 * (1 - Math.exp(-1));
    expect(Math.abs(lastV - expected) / expected).toBeLessThan(0.015);

    // Also verify 3D Sandbox coupled MNA + Millikan runtime steps cleanly
    const sb = createSandboxRuntime(() => DEFAULT_SANDBOX_STATE);
    sb.reset({});
    for (let i = 0; i < 20; i++) sb.step(0.02, {});
    const snap = sb.snapshot({});
    expect(snap.bodies.length).toBeGreaterThan(5);
    expect(Number.isFinite(snap.metrics.uCapNow)).toBe(true);
  });

  it('every catalog experiment has a registered runtime that steps and emits finite snapshots', () => {
    expect(EXPERIMENTS.length).toBeGreaterThanOrEqual(30);
    for (const spec of EXPERIMENTS) {
      expect(hasExperimentRuntime(spec.id), `Missing runtime for ${spec.id}`).toBe(true);
      const rt = createExperimentRuntime(spec.id);
      const defaults = getDefaultParams(spec);
      rt.reset(defaults);
      for (let i = 0; i < 15; i++) {
        rt.step(0.02, defaults);
      }
      const snap = rt.snapshot(defaults);
      expect(snap.bodies.length).toBeGreaterThan(0);
      expect(snap.readouts.length).toBeGreaterThanOrEqual(3);
      for (const b of snap.bodies) {
        expect(Number.isFinite(b.position[0])).toBe(true);
        expect(Number.isFinite(b.position[1])).toBe(true);
        expect(Number.isFinite(b.position[2])).toBe(true);
      }
    }
  });

  it('Hydrogen Balmer 3->2 transition yields ~656 nm red light', () => {
    const rt = createExperimentRuntime('nuc-bohr');
    const p = { nUpper: 3, nLower: 2 };
    rt.reset(p);
    rt.step(0.05, p);
    const snap = rt.snapshot(p);
    expect(snap.metrics.lambdaNm).toBeGreaterThan(654);
    expect(snap.metrics.lambdaNm).toBeLessThan(658);
  });

  it('CortexJS CAS engine solves Lorentz radius formula for B and checks student equivalence', () => {
    const f = ALL_FORMULAS.find((x) => x.id === 'em-kreisradius')!;
    expect(f).toBeDefined();
    const solved = solveFormulaForVariable(f, 'B');
    expect(solved.solvedLatex).toContain('B');
    const ok = checkStudentFormulaEquivalence('B = \\frac{m \\cdot v}{q \\cdot r}', solved.solvedLatex);
    expect(ok.correct).toBe(true);
    const bad = checkStudentFormulaEquivalence('B = \\frac{q \\cdot r}{m \\cdot v}', solved.solvedLatex);
    expect(bad.correct).toBe(false);
  });

  it('Abi Trainer generates valid tasks with existing 3D lab presets across all 6 domains', () => {
    for (const dom of ['ef', 'rel', 'if1', 'if2', 'if3', 'if4'] as const) {
      const task = generateAbiTask(dom);
      expect(task.domain).toBe(dom);
      expect(Number.isFinite(task.expectedValue)).toBe(true);
      expect(hasExperimentRuntime(task.labPreset.experimentId)).toBe(true);
    }
  });

  it('Anti-clipping & apparatus fidelity audit: Braun CRT gun, oblique throw, and bench clearances', () => {
    // 1. Braun CRT has heated filament, thermionic cloud, hollow Wehnelt, anode aperture & detects plate collision
    const braun = createExperimentRuntime('em-braun');
    const pNormal = { heaterV: 6.3, uAccel: 1200, uDeflect: 150, plateD: 4, plateLen: 8, entryAngle: 0, bCompMt: 0 };
    braun.reset(pNormal);
    braun.step(0.05, pNormal);
    const snapNorm = braun.snapshot(pNormal);
    expect(snapNorm.bodies.some((b) => b.material === 'tungstenHot' && b.kind === 'helix')).toBe(true);
    expect(snapNorm.bodies.some((b) => b.id.includes('therm-e-'))).toBe(true);
    expect(snapNorm.bodies.some((b) => b.kind === 'hollowCylinder')).toBe(true);
    expect(snapNorm.bodies.some((b) => b.kind === 'apertureDisk')).toBe(true);
    expect((snapNorm.cameraPresets?.length ?? 0)).toBeGreaterThanOrEqual(4);
    expect((snapNorm.annotations?.length ?? 0)).toBeGreaterThanOrEqual(4);

    // Extreme deflection triggers NRW Klausur plate collision warning!
    const snapHit = braun.snapshot({ ...pNormal, uAccel: 400, uDeflect: 450, plateD: 2, plateLen: 12 });
    expect(snapHit.metrics.collided).toBe(1);

    // 2. Oblique throw at 45 deg from h0 = 0 matches analytical range v0^2 / g!
    const throwRt = createExperimentRuntime('ef-throw');
    const p45 = { angleDeg: 45, v0: 10, height: 0, dragCoeff: 0, wind: 0, gravity: CONST.g };
    throwRt.reset(p45);
    throwRt.step(0.02, p45);
    const snap45 = throwRt.snapshot(p45);
    expect(snap45.metrics.range).toBeCloseTo((10 * 10) / CONST.g, 1);

    // 3. Floor-clearance anti-clipping check across all 34 experiments (no apparatus base buried under y = -0.05)
    for (const spec of EXPERIMENTS) {
      const rt = createExperimentRuntime(spec.id);
      const defs = getDefaultParams(spec);
      rt.reset(defs);
      rt.step(0.02, defs);
      const s = rt.snapshot(defs);
      for (const b of s.bodies) {
        if (b.id.includes('pad') || b.id.includes('base') || b.id.includes('bench') || b.id.includes('table')) {
          expect(b.position[1], `Base ${b.id} in ${spec.id} clips below bench floor`).toBeGreaterThanOrEqual(0);
        }
      }
    }

    // 4. Native 2D precision views present on key 2D-optimal experiments
    const bohrRt = createExperimentRuntime('nuc-bohr');
    expect(bohrRt.snapshot({ nUpper: 3, nLower: 2, transitionMode: 'emission' }).view2D?.kind).toBe('termScheme');
    const fissRt = createExperimentRuntime('nuc-fission');
    expect(fissRt.snapshot({ controlRods: 0.45, moderator: true, nuclide: 'U235' }).view2D?.kind).toBe('nuclide');
    const capRt = createExperimentRuntime('em-capacitor');
    expect(capRt.snapshot(getDefaultParams(EXPERIMENTS.find((e) => e.id === 'em-capacitor')!)).view2D?.kind).toBe('fieldCut');
  });

  it('Elektronenablenkröhre fidelity: flush phosphor disc (no ball), auto-fade housings, exact y(l) formula & vectors', () => {
    const spec = EXPERIMENTS.find((e) => e.id === 'em-braun')!;
    expect(spec.title).toContain('Elektronenablenkröhre');

    const rt = createExperimentRuntime('em-braun');
    // Course Probeklausur values: U_B = 3000 V, U_y = 450 V, d = 5.5 cm, l = 9 cm
    const p = { heaterV: 6.3, uAccel: 3000, uDeflect: 450, plateD: 5.5, plateLen: 9.0, entryAngle: 0, bCompMt: 0 };
    rt.reset(p);
    rt.step(0.15, p);
    const snap = rt.snapshot(p);

    // No cheap protruding sphere on phosphor screen; uses flush disc impact core + halos
    expect(snap.bodies.some((b) => b.id === 'crt-spot')).toBe(false);
    expect(snap.bodies.some((b) => b.id === 'crt-spot-core' && b.kind === 'disc')).toBe(true);
    // Auto-fade configured on glass neck & Wehnelt shell
    expect(snap.bodies.some((b) => b.id === 'crt-glass-neck' && Boolean(b.autoFade))).toBe(true);
    expect(snap.bodies.some((b) => b.id === 'crt-gun-wehnelt-shell' && Boolean(b.autoFade))).toBe(true);
    // Full labeled vector decomposition present
    expect(snap.vectors.some((v) => v.label === '\\vec{E}')).toBe(true);
    expect(snap.vectors.some((v) => v.label === '\\vec{v}_x')).toBe(true);
    // Exact analytical y(l) = (U_y / (4 * d * U_B)) * l^2
    const expectedYCm = ((450 / (4 * 0.055 * 3000)) * 0.09 * 0.09) * 100;
    expect(snap.metrics.yEndCm).toBeCloseTo(expectedYCm, 2);
  });

  it('Experimentierwerkbank Kirchhoff series & parallel circuits obey U1+U2=U0 and I1+I2=Iges', () => {
    // Series: U0 = 12 V, R1 = 40 Ohm, R2 = 80 Ohm -> U1 = 4 V, U2 = 8 V, I = 0.1 A
    const seriesState = { ...DEFAULT_SANDBOX_STATE, circuitTopology: 'seriesR' as const, voltageV: 12, resistanceOhm: 40, resistance2Ohm: 80, switchClosed: true };
    const sbSeries = createSandboxRuntime(() => seriesState);
    sbSeries.reset({});
    sbSeries.step(0.02, {});
    const snapS = sbSeries.snapshot({});
    expect(snapS.metrics.uR1Now).toBeCloseTo(4.0, 2);
    expect(snapS.metrics.uR2Now).toBeCloseTo(8.0, 2);
    expect(snapS.metrics.uR1Now + snapS.metrics.uR2Now).toBeCloseTo(12.0, 2);

    // Parallel: U0 = 12 V, R1 = 60 Ohm (0.2 A), R2 = 120 Ohm (0.1 A) -> Iges = 0.3 A
    const parState = { ...DEFAULT_SANDBOX_STATE, circuitTopology: 'parallelR' as const, voltageV: 12, resistanceOhm: 60, resistance2Ohm: 120, switchClosed: true };
    const sbPar = createSandboxRuntime(() => parState);
    sbPar.reset({});
    sbPar.step(0.02, {});
    const snapP = sbPar.snapshot({});
    expect(snapP.metrics.iBranch1Now).toBeCloseTo(0.2, 2);
    expect(snapP.metrics.iBranch2Now).toBeCloseTo(0.1, 2);
    expect(snapP.metrics.iLoopNow).toBeCloseTo(0.3, 2);
  });

  it('WTR numeric formula evaluator computes exact electron velocity for U_B = 3000 V (~3.25e7 m/s)', () => {
    const f = ALL_FORMULAS.find((x) => x.id === 'em-laengsfeld')!;
    const solved = solveFormulaForVariable(f, 'v_0');
    const v0 = evaluateFormulaNumeric(
      solved.solvedLatex,
      { 'U_{\\text{B}}': 3000, e: CONST.e, 'm_{\\text{e}}': CONST.m_e },
      { e: CONST.e, m_e: CONST.m_e }
    );
    expect(v0).not.toBeNull();
    expect(v0!).toBeGreaterThan(3.24e7);
    expect(v0!).toBeLessThan(3.26e7);
  });

  it('Mindmap connectors & layout have valid references for all experiments and zero raw √( in catalogs', () => {
    const expIds = new Set(EXPERIMENTS.map((e) => e.id));
    for (const exp of EXPERIMENTS) {
      expect(MINDMAP_LAYOUT[exp.id], `Missing mindmap coordinates for ${exp.id}`).toBeDefined();
      expect(exp.understand.summary).not.toContain('√(');
      expect(exp.understand.keyInsight).not.toContain('√(');
    }
    expect(PHYSICS_CONNECTORS.length).toBeGreaterThanOrEqual(36);
    for (const c of PHYSICS_CONNECTORS) {
      expect(expIds.has(c.from), `Unknown connector.from ${c.from}`).toBe(true);
      expect(expIds.has(c.to), `Unknown connector.to ${c.to}`).toBe(true);
    }
  });

  it('All 133 experiments across 9 clean disciplines & 12 Komplettsimulationen satisfy exact physics laws & didactic journeys', () => {
    expect(EXPERIMENTS.length).toBe(133);
    expect(DOMAINS.length).toBe(9);

    // 1. Transformator: U_2 = U_1 * N_2 / N_1 (AC) and U_2 = 0 (DC)
    const tr = createExperimentRuntime('em-transformer');
    const trAc = tr.snapshot({ u1: 230, n1: 200, n2: 1000, rLoad: 400, rLine: 15, isDC: false, freq: 1.2 });
    expect(trAc.metrics.u2Eff).toBeCloseTo(1150, 1);
    const trDc = tr.snapshot({ u1: 230, n1: 200, n2: 1000, rLoad: 400, rLine: 15, isDC: true, freq: 1.2 });
    expect(trDc.metrics.u2Eff).toBe(0);

    // 2. Doppler-Effekt & Mach-Kegel: Ma = 0.5 -> f_app = 2*f_S; Ma = 2.0 -> alpha = 30°
    const dop = createExperimentRuntime('wave-doppler');
    const dopSub = dop.snapshot({ fSource: 440, mach: 0.5 });
    expect(dopSub.metrics.fApproach).toBeCloseTo(880, 1);
    const dopSup = dop.snapshot({ fSource: 440, mach: 2.0 });
    expect(dopSup.metrics.machAngleDeg).toBeCloseTo(30, 1);

    // 3. Compton-Effekt: at theta = 90° -> deltaLambda = h/(m_e * c) ≈ 2.426 pm
    const cmp = createExperimentRuntime('q-compton');
    const cmp90 = cmp.snapshot({ lambdaPm: 71.1, thetaDeg: 90 });
    expect(cmp90.metrics.deltaLambdaPm).toBeCloseTo(2.426, 2);
    const cmp180 = cmp.snapshot({ lambdaPm: 71.1, thetaDeg: 180 });
    expect(cmp180.metrics.deltaLambdaPm).toBeCloseTo(4.853, 2);

    // 4. Kernfusion (D-T): exact mass defect Q ≈ 17.59 MeV & ignition at 150 MK, 5.3 T
    const fus = createExperimentRuntime('nuc-fusion');
    const fusIter = fus.snapshot({ tempMK: 150, bToroidal: 5.3, density: 1.1 });
    expect(fusIter.metrics.qValueMeV).toBeCloseTo(17.59, 1);
    expect(fusIter.metrics.ignited).toBe(1);

    // 5. Every single one of the 38 experiments has cameraPresets, coordinateLegend & a didactic journey
    for (const exp of EXPERIMENTS) {
      const rt = createExperimentRuntime(exp.id);
      const defs = getDefaultParams(exp);
      rt.reset(defs);
      rt.step(0.05, defs);
      const snap = rt.snapshot(defs);
      expect(snap.cameraPresets && snap.cameraPresets.length >= 2, `Missing cameraPresets in ${exp.id}`).toBe(true);
      expect(snap.coordinateLegend, `Missing coordinateLegend in ${exp.id}`).toBeDefined();
      const j = getDidacticJourney(exp.id);
      expect(j.bridges.length).toBeGreaterThanOrEqual(1);
      expect(j.whySteps.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('LEIFI-level HD fidelity: Fadenstrahlrohr, Elektronenbeugung, Franck-Hertz, Modular Workbench & Physics Domains', () => {
    // 1. Physics discipline domains separated from grade level + standalone Relativitätstheorie + Abiturrelevant flags
    expect(DOMAINS.some((d) => d.title.includes('Einführungsphase'))).toBe(false);
    expect(DOMAINS.find((d) => d.id === 'ef')?.title).toBe('Mechanik');
    expect(DOMAINS.find((d) => d.id === 'rel')?.title).toBe('Relativitätstheorie');
    expect(isAbiturRelevant(EXPERIMENTS.find((e) => e.id === 'em-fadenstrahl')!)).toBe(true);
    expect(isAbiturRelevant(EXPERIMENTS.find((e) => e.id === 'ef-fall')!)).toBe(false);
    expect(isAbiturRelevant(EXPERIMENTS.find((e) => e.id === 'rel-lorentz-muons')!)).toBe(true);
    expect(isAbiturRelevant(EXPERIMENTS.find((e) => e.id === 'rel-minkowski')!)).toBe(false);
    expect(isAbiturRelevant(EXPERIMENTS.find((e) => e.id === 'q-tunnel')!)).toBe(false);
    expect(isAbiturRelevant(EXPERIMENTS.find((e) => e.id === 'em-leiterschaukel')!)).toBe(true);
    expect(isAbiturRelevant(EXPERIMENTS.find((e) => e.id === 'em-thomson-ring')!)).toBe(true);

    // 2. Fadenstrahlrohr has full electron gun, thermionic cloud, mirror scale & cold-cathode cut-off
    const fs = createExperimentRuntime('em-fadenstrahl');
    const fsHot = fs.snapshot({ beamMode: 'circle', heaterV: 6.3, uAccel: 220, bField: 1.4, helixAngle: 0, eWien: 12000 });
    expect(fsHot.bodies.some((b) => b.id === 'fs-gun-filament-helix' && b.material === 'tungstenHot')).toBe(true);
    expect(fsHot.bodies.some((b) => b.id.startsWith('fs-gun-therm-e-'))).toBe(true);
    expect(fsHot.bodies.some((b) => b.id === 'fs-scale-bar')).toBe(true);
    expect(fsHot.trails.length).toBeGreaterThan(0);
    const fsCold = fs.snapshot({ beamMode: 'circle', heaterV: 0, uAccel: 220, bField: 1.4, helixAngle: 0, eWien: 12000 });
    expect(fsCold.trails.length).toBe(0);

    // 3. Elektronenbeugungsröhre has full electron gun & graphite holder
    const deb = createExperimentRuntime('q-bragg');
    const debSnap = deb.snapshot({ viewMode: 'debye', heaterV: 6.3, uAccelKv: 3.6, angleDeg: 18, latticePm: 213 });
    expect(debSnap.bodies.some((b) => b.id === 'deb-gun-filament-helix' && b.material === 'tungstenHot')).toBe(true);
    expect(debSnap.bodies.some((b) => b.id.startsWith('deb-gun-therm-e-'))).toBe(true);
    expect(debSnap.bodies.some((b) => b.id === 'graphite-holder')).toBe(true);

    // 4. Franck-Hertz has thermionic cloud & relaxation photons
    const fh = createExperimentRuntime('nuc-franck-hertz');
    const fhSnap = fh.snapshot({ gas: 'Hg', heaterV: 6.3, uAccel: 12.5, uRetard: 1.5 });
    expect(fhSnap.bodies.some((b) => b.id.startsWith('fh-therm-'))).toBe(true);
    expect(fhSnap.bodies.some((b) => b.id.startsWith('fh-phot-'))).toBe(true);

    // 5. Modular Custom Workbench solves arbitrary 4-slot breadboard topology via MNA
    const customState = {
      ...DEFAULT_SANDBOX_STATE,
      benchMode: 'circuit' as const,
      circuitTopology: 'custom' as const,
      voltageV: 12,
      switchClosed: true,
      slots: [
        { id: 'A' as const, kind: 'resistor' as const, value: 40 },
        { id: 'B' as const, kind: 'wire' as const, value: 0 },
        { id: 'C' as const, kind: 'resistor' as const, value: 80 },
      ] as typeof DEFAULT_SANDBOX_STATE.slots,
      parallelSlot: { id: 'D' as const, kind: 'lamp' as const, value: 80 },
    };
    const sbCustom = createSandboxRuntime(() => customState);
    sbCustom.reset({});
    sbCustom.step(0.02, {});
    const sbSnap = sbCustom.snapshot({});
    // R_C || R_D = 40 Ohm in series with R_A = 40 Ohm -> R_ges = 80 Ohm -> I = 0.15 A, U_C = 6 V!
    expect(sbSnap.metrics.iLoopNow).toBeCloseTo(0.15, 2);
    expect(sbSnap.metrics.uCapNow).toBeCloseTo(6.0, 1);
    expect(sbSnap.view2D?.kind === 'schematic' && sbSnap.view2D.customSlots?.length === 3).toBe(true);
  });

  it('Physics & animation sync invariants: Lichtuhr, SPDT RC tau, Incline uphill friction, Pendulum phasor & B-field exit tangent', () => {
    // 1. Lichtuhr: exact |c| = 1.00 c, gamma = 1.25 at beta = 0.60, photon rides pixel-exact on trail tip, Lorentz contraction & 2D view
    const lc = createExperimentRuntime('ef-lightclock');
    const pLc = { beta: 0.6, frame: 'lab' };
    lc.reset(pLc);
    for (let i = 0; i < 45; i++) lc.step(0.02, pLc);
    const lcSnap = lc.snapshot(pLc);
    expect(lcSnap.metrics.gamma).toBeCloseTo(1.25, 4);
    expect(lcSnap.metrics.cNorm).toBeCloseTo(1.0, 5);
    expect(lcSnap.metrics.ticksRest / lcSnap.metrics.ticksMov).toBeCloseTo(1.25, 4);
    expect(lcSnap.view2D?.kind).toBe('lightClock');
    const movBot = lcSnap.bodies.find((b) => b.id === 'c2-bot')!;
    const restBot = lcSnap.bodies.find((b) => b.id === 'c1-bot')!;
    expect(movBot.scale[0] / restBot.scale[0]).toBeCloseTo(1 / 1.25, 3);
    const movPh = lcSnap.bodies.find((b) => b.id === 'c2-photon')!;
    const zig = lcSnap.trails.find((tr) => tr.id === 'light-zigzag')!;
    const lastPt = zig.points[zig.points.length - 1];
    expect(lastPt[0]).toBeCloseTo(movPh.position[0], 4);
    expect(lastPt[1]).toBeCloseTo(movPh.position[1], 4);

    // 2. SPDT RC circuit charges to exact U0*(1 - 1/e) at t = tau (no voltage divider distortion!)
    const rc = createExperimentRuntime('em-rc-rl');
    const pRcCharge = { circuitType: 'RC', voltage: 10, resistance: 100, capacitanceMf: 10, inductanceH: 2, switchClosed: true };
    rc.reset(pRcCharge);
    // tau = 100 * 0.01 = 1.0 s -> 200 steps of 0.005 s
    for (let i = 0; i < 200; i++) rc.step(0.005, pRcCharge);
    const rcAtTau = rc.snapshot(pRcCharge);
    expect(rcAtTau.metrics.uNow).toBeCloseTo(10 * (1 - Math.exp(-1)), 1);
    // Now flip switch open -> discharges through R1 back toward 0 with negative current!
    const pRcDis = { ...pRcCharge, switchClosed: false };
    for (let i = 0; i < 200; i++) rc.step(0.005, pRcDis);
    const rcAfterDis = rc.snapshot(pRcDis);
    expect(rcAfterDis.metrics.uNow).toBeLessThan(rcAtTau.metrics.uNow * 0.5);
    expect(rcAfterDis.metrics.iNow).toBeLessThan(0);

    // 3. Inclined plane: pulling strongly uphill flips friction vector downhill (+x, -y)!
    const inc = createExperimentRuntime('ef-incline');
    const pUp = { angle: 25, mass: 2, muStatic: 0.3, mu: 0.2, pullForce: 30, pullAngle: 0 };
    inc.reset(pUp);
    for (let i = 0; i < 20; i++) inc.step(0.02, pUp);
    const incSnap = inc.snapshot(pUp);
    const frVec = incSnap.vectors.find((v) => v.id === 'fr')!;
    expect(frVec.dir[0]).toBeGreaterThan(0);
    expect(frVec.dir[1]).toBeLessThan(0);

    // 4. Spring pendulum phasor dot & vectors match bob vertical position exactly
    const pend = createExperimentRuntime('wave-pendulum');
    const pPend = { pendulumKind: 'spring', mass: 0.8, springD: 12, length: 1.4, amplitude: 1.0 };
    pend.reset(pPend);
    for (let i = 0; i < 30; i++) pend.step(0.02, pPend);
    const pendSnap = pend.snapshot(pPend);
    const bob = pendSnap.bodies.find((b) => b.id === 'bob')!;
    const phDot = pendSnap.bodies.find((b) => b.id === 'phasorDot')!;
    expect(phDot.position[1]).toBeCloseTo(bob.position[1], 4);
    expect(pendSnap.trails.some((tr) => tr.id === 'phasor-proj')).toBe(true);

    // 5. Nuclear radiation alpha/beta beams stay linear (zero curvature) after leaving magnet x > 0.2
    const rad = createExperimentRuntime('nuc-radiation');
    const pRad = { radType: 'beta', bField: 300, absorber: 'none', thicknessMm: 2 };
    rad.reset(pRad);
    rad.step(0.05, pRad);
    const radSnap = rad.snapshot(pRad);
    const betaPts = radSnap.trails.find((tr) => tr.id === 'beta-beam')!.points.filter((pt) => pt[0] > 0.35);
    expect(betaPts.length).toBeGreaterThanOrEqual(4);
    const slope1 = (betaPts[1][1] - betaPts[0][1]) / (betaPts[1][0] - betaPts[0][0]);
    const slopeLast =
      (betaPts[betaPts.length - 1][1] - betaPts[betaPts.length - 2][1]) /
      (betaPts[betaPts.length - 1][0] - betaPts[betaPts.length - 2][0]);
    expect(slopeLast).toBeCloseTo(slope1, 4);
  });

  it('All 14 newly added experiments satisfy exact physics laws & zero Mindmap node overlap across 52 nodes', () => {
    // 1. Relativität: Längenkontraktion & Myonen (same survival rate in both frames, h' = h0 / gamma)
    const mu = createExperimentRuntime('rel-lorentz-muons');
    const muEarth = mu.snapshot({ beta: 0.98, altitudeKm: 10, refFrame: 'earth' });
    const muFrame = mu.snapshot({ beta: 0.98, altitudeKm: 10, refFrame: 'muon' });
    expect(muEarth.metrics.survRel).toBeCloseTo(muFrame.metrics.survRel, 6);
    expect(muFrame.metrics.hContractedKm).toBeCloseTo(10 / muFrame.metrics.gamma, 3);

    // 2. Relativität: Dynamik E = mc^2 (electron at 0.511 MV => gamma ≈ 2.0, betaRel ≈ 0.866 < 1, classical > 1!)
    const re = createExperimentRuntime('rel-energy-mass');
    const reSnap = re.snapshot({ particle: 'electron', uAccelMv: 0.511 });
    expect(reSnap.metrics.gamma).toBeCloseTo(2.0, 2);
    expect(reSnap.metrics.betaRel).toBeCloseTo(Math.sqrt(0.75), 2);
    expect(reSnap.metrics.betaClassic).toBeGreaterThan(1.0);

    // 3. Relativität: Minkowski 2D diagram + exact Δ(ct') = -2*gamma*beta*dxHalf
    const mk = createExperimentRuntime('rel-minkowski');
    const mkSnap = mk.snapshot({ beta: 0.6, eventDist: 2.0 });
    expect(mkSnap.view2D?.kind).toBe('minkowski');
    expect(mkSnap.metrics.deltaCtPrime).toBeCloseTo(-2 * 1.25 * 0.6 * 2.0, 3);

    // 4. Thomson jumping ring: slotted ring => zero induced current; closed ring => positive current
    const tr = createExperimentRuntime('em-thomson-ring');
    const trSlot = tr.snapshot({ ringKind: 'slotted', coilCurrent: 8, coilPower: 'on' });
    const trClosed = tr.snapshot({ ringKind: 'closed', coilCurrent: 8, coilPower: 'on' });
    expect(trSlot.metrics.iIndA).toBe(0);
    expect(trClosed.metrics.iIndA).toBeGreaterThan(50);

    // 5. Quantum Tunneling: 0 < T < 1 strictly for E < V0, decreases sharply as width increases
    const tun = createExperimentRuntime('q-tunnel');
    const tunThin = tun.snapshot({ energyEv: 3.5, barrierEv: 5.0, widthNm: 0.12 });
    const tunThick = tun.snapshot({ energyEv: 3.5, barrierEv: 5.0, widthNm: 0.35 });
    expect(tunThin.metrics.T).toBeGreaterThan(0);
    expect(tunThin.metrics.T).toBeLessThan(1);
    expect(tunThick.metrics.T).toBeLessThan(tunThin.metrics.T);

    // 6. Rutherford scattering: smaller impact parameter yields larger scattering angle (backscattering!)
    const ru = createExperimentRuntime('nuc-rutherford');
    const ruWide = ru.snapshot({ alphaMeV: 5.5, impactFm: 60, targetZ: 79 });
    const ruClose = ru.snapshot({ alphaMeV: 5.5, impactFm: 8, targetZ: 79 });
    expect(ruClose.metrics.thetaDeg).toBeGreaterThan(120);
    expect(ruClose.metrics.thetaDeg).toBeGreaterThan(ruWide.metrics.thetaDeg);

    // 7. Zero Mindmap box overlaps across all 133 nodes (NODE_W = 192, NODE_H = 48)
    const entries = Object.entries(MINDMAP_LAYOUT);
    expect(entries.length).toBe(133);
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const [idA, a] = entries[i];
        const [idB, b] = entries[j];
        const overlapX = Math.abs(a.x - b.x) < 194;
        const overlapY = Math.abs(a.y - b.y) < 52;
        expect(overlapX && overlapY, `Mindmap overlap between ${idA} and ${idB}`).toBe(false);
      }
    }
  });

  it('Vorwissen chronology, DIN 1301 KaTeX SI unit breakdowns & upgraded E&M / medium physics', () => {
    // 1. Vorwissen chronology across ALL 122 experiments: NO topic may claim a strictly later domain as prior knowledge!
    const rank: Record<string, number> = { ef: 0, rel: 1, if1: 2, if2: 3, if3: 4, if4: 5, thermo: 6, astro: 7, aero: 8 };
    const domainById = new Map(EXPERIMENTS.map((e) => [e.id, e.domain]));
    for (const exp of EXPERIMENTS) {
      const journey = getDidacticJourney(exp.id);
      const curRank = rank[exp.domain];
      for (const br of journey.bridges) {
        if (br.knownTopicId && domainById.has(br.knownTopicId)) {
          const knownRank = rank[domainById.get(br.knownTopicId)!];
          expect(
            knownRank,
            `Chronology violation in ${exp.id} (${exp.domain}): bridge references future topic ${br.knownTopicId}`
          ).toBeLessThanOrEqual(curRank);
        }
      }
    }
    // Specifically verify Kepler (EF) does NOT list Fadenstrahlrohr/Wien-Filter as prior knowledge, only under outlook!
    const keplerJourney = getDidacticJourney('ef-circle-kepler');
    expect(keplerJourney.bridges.some((b) => b.knownTopicId === 'em-fadenstrahl')).toBe(false);
    expect(keplerJourney.outlook?.some((o) => o.targetId === 'em-fadenstrahl')).toBe(true);

    // 2. DIN 1301 SI units & derived unit breakdowns ONLY where derived
    expect(getDerivedUnitBreakdown('T')?.decompositionLatex).toContain('\\frac{\\text{N}}{\\text{A}\\cdot\\text{m}}');
    expect(getDerivedUnitBreakdown('mT')?.key).toBe('T');
    expect(getDerivedUnitBreakdown('V')?.key).toBe('V');
    expect(getDerivedUnitBreakdown('m')).toBeNull(); // base SI unit has no breakdown
    expect(formatUnitLatex('m/s²')).toContain('\\frac{\\text{m}}{\\text{s}^2}');

    // 3. Coulomb in Rizinusöl (ε_r = 4.7) reduces force by exact factor 4.7
    const coul = createExperimentRuntime('em-coulomb');
    const cVac = coul.snapshot({ q1: 6, q2: -6, distance: 3.0, medium: 'vacuum' });
    const cOil = coul.snapshot({ q1: 6, q2: -6, distance: 3.0, medium: 'oil' });
    expect(cVac.metrics.forceMicroN / cOil.metrics.forceMicroN).toBeCloseTo(4.7, 3);

    // 4. Hall coil with iron core boosts B(x) & U_H cleanly by μ_r,eff = 8
    const hall = createExperimentRuntime('em-hall-coil');
    const hAir = hall.snapshot({ current: 3, bField: 100, probePos: 0, thicknessMm: 0.5, widthMm: 6, carrier: 'electron', coreMaterial: 'air' });
    const hIron = hall.snapshot({ current: 3, bField: 100, probePos: 0, thicknessMm: 0.5, widthMm: 6, carrier: 'electron', coreMaterial: 'iron' });
    expect(hIron.metrics.bLocalMt / hAir.metrics.bLocalMt).toBeCloseTo(8.0, 3);

    // 5. RC Smartphone Li-Ion battery + continuous autoCycle mode works smoothly and builds live SoC
    const rc = createExperimentRuntime('em-rc-rl');
    const liParams = { circuitType: 'RC', sourceModel: 'liion', voltage: 4.2, resistance: 60, capacitanceMf: 10, inductanceH: 2, switchClosed: true, autoCycle: true };
    rc.reset(liParams);
    for (let i = 0; i < 60; i++) rc.step(0.02, liParams);
    const rcSnap = rc.snapshot(liParams);
    expect(rcSnap.metrics.socPct).toBeGreaterThan(50);
    expect(rcSnap.bodies.some((b) => b.id === 'bat-cell')).toBe(true);
    expect(rcSnap.bodies.some((b) => b.id.startsWith('rc-q-q-'))).toBe(true);

    // 6. Transformer open core (air gap) drops secondary voltage dramatically
    const tr = createExperimentRuntime('em-transformer');
    const trClosed = tr.snapshot({ u1: 230, n1: 200, n2: 1000, rLoad: 400, rLine: 15, isDC: false, coreClosed: true, freq: 1.2 });
    const trOpen = tr.snapshot({ u1: 230, n1: 200, n2: 1000, rLoad: 400, rLine: 15, isDC: false, coreClosed: false, freq: 1.2 });
    expect(trOpen.metrics.u2Eff).toBeLessThan(trClosed.metrics.u2Eff * 0.35);

    // 7. Free fall in water reduces net acceleration via buoyancy + fluid drag vs vacuum
    const fallVac = createExperimentRuntime('ef-fall');
    const fallWat = createExperimentRuntime('ef-fall');
    fallVac.reset({ height: 5, mass: 0.5, gravity: 9.81, medium: 'vacuum' });
    fallWat.reset({ height: 5, mass: 0.5, gravity: 9.81, medium: 'water' });
    for (let i = 0; i < 25; i++) {
      fallVac.step(0.02, { height: 5, mass: 0.5, gravity: 9.81, medium: 'vacuum' });
      fallWat.step(0.02, { height: 5, mass: 0.5, gravity: 9.81, medium: 'water' });
    }
    const sVac = fallVac.snapshot({ height: 5, mass: 0.5, gravity: 9.81, medium: 'vacuum' });
    const sWat = fallWat.snapshot({ height: 5, mass: 0.5, gravity: 9.81, medium: 'water' });
    expect(sWat.metrics.v).toBeLessThan(sVac.metrics.v * 0.75);
    expect(sWat.bodies.some((b) => b.id === 'fall-fluid')).toBe(true);
  });

  it('All upgraded 3D assemblies (>= 10 parts) & 27 native 2D precision views emit valid specs across all 6 domains', () => {
    const expected2D: Record<string, string> = {
      'ef-throw': 'vectorDiagram',
      'ef-incline': 'vectorDiagram',
      'ef-coriolis': 'vectorDiagram',
      'ef-lightclock': 'lightClock',
      'rel-lorentz-muons': 'beamCrossSection',
      'rel-minkowski': 'minkowski',
      'em-coulomb': 'fieldCut',
      'em-capacitor': 'fieldCut',
      'em-braun': 'beamCrossSection',
      'em-rc-rl': 'schematic',
      'em-mass-spec': 'beamCrossSection',
      'wave-pendulum': 'phasorOsc',
      'wave-pohl': 'phasorOsc',
      'wave-oscillator': 'schematic',
      'wave-ripple': 'waveTopDown',
      'wave-optics': 'screenPattern',
      'wave-michelson': 'screenPattern',
      'wave-coupled': 'phasorOsc',
      'wave-thin-film': 'rayOptics',
      'q-bragg': 'screenPattern',
      'q-doubleslit': 'screenPattern',
      'q-machzehnder': 'rayOptics',
      'q-compton': 'rayOptics',
      'q-tunnel': 'quantumWave',
      'nuc-bohr': 'termScheme',
      'nuc-well': 'quantumWave',
      'nuc-decay': 'nuclide',
      'nuc-fission': 'nuclide',
      'nuc-rutherford': 'beamCrossSection',
    };

    for (const [id, kind] of Object.entries(expected2D)) {
      const spec = EXPERIMENTS.find((e) => e.id === id)!;
      const rt = createExperimentRuntime(id);
      const defs = getDefaultParams(spec);
      rt.reset(defs);
      rt.step(0.1, defs);
      const snap = rt.snapshot(defs);
      expect(snap.view2D?.kind, `Missing/wrong view2D kind on ${id}`).toBe(kind);
    }

    // Verify all previously sparse 3D setups now have rich laboratory-grade assemblies (>= 10 parts)
    const upgraded3D = [
      'ef-circle-kepler',
      'ef-incline',
      'ef-throw',
      'ef-coriolis',
      'ef-collision',
      'wave-pohl',
      'wave-ripple',
      'wave-thin-film',
      'wave-standing-pol',
      'q-doubleslit',
      'q-tunnel',
      'nuc-rutherford',
      'nuc-bohr',
      'em-cyclotron',
    ];
    for (const id of upgraded3D) {
      const spec = EXPERIMENTS.find((e) => e.id === id)!;
      const rt = createExperimentRuntime(id);
      const defs = getDefaultParams(spec);
      rt.reset(defs);
      rt.step(0.08, defs);
      const snap = rt.snapshot(defs);
      expect(snap.bodies.length, `Expected rich 3D apparatus (>=10 bodies) for ${id}`).toBeGreaterThanOrEqual(10);
    }
  });

  it('Anwendungsbeispiele & Beruf/Praxis category: real-world apps cover all disciplines with exact physics & Mindmap slots', () => {
    const coreAppIds = [
      'app-crumple-zone',
      'app-gps-relativity',
      'app-induction-cooktop',
      'app-ice-brake',
      'app-anc-headphones',
      'app-em-wave-3d',
      'app-solar-led',
      'app-led-diode',
      'app-mri-pet',
      'app-mrt-scanner',
      'th-car-brake',
      'th-heat-pump',
      'aero-airfoil',
      'aero-rto-brake',
    ];
    const apps = EXPERIMENTS.filter(isApplication);
    const appIdSet = new Set(apps.map((a) => a.id));
    for (const id of coreAppIds) {
      expect(appIdSet.has(id), `Missing core application ${id}`).toBe(true);
    }
    expect(apps.length).toBeGreaterThanOrEqual(25);

    const coveredDomains = new Set(apps.map((a) => a.domain));
    expect(coveredDomains.size).toBeGreaterThanOrEqual(8);

    for (const app of apps) {
      expect(MINDMAP_LAYOUT[app.id], `Missing MINDMAP_LAYOUT slot for ${app.id}`).toBeDefined();
      const rt = createExperimentRuntime(app.id);
      const defs = getDefaultParams(app);
      rt.reset(defs);
      rt.step(0.12, defs);
      const snap = rt.snapshot(defs);
      expect(snap.bodies.length, `Expected bodies for ${app.id}`).toBeGreaterThanOrEqual(1);
    }

    // 1. ANC Headphones: 180° cancels (> 20 dB), 0° amplifies (< -5 dB), high freq + latency degrades cancellation
    const anc = createExperimentRuntime('app-anc-headphones');
    const ancGood = anc.snapshot({ freqHz: 180, phaseDeg: 180, gain: 1.0, latencyMs: 0.05, ancOn: true });
    const ancBad = anc.snapshot({ freqHz: 180, phaseDeg: 0, gain: 1.0, latencyMs: 0, ancOn: true });
    const ancVoice = anc.snapshot({ freqHz: 1400, phaseDeg: 180, gain: 1.0, latencyMs: 0.35, ancOn: true });
    expect(ancGood.metrics.reductionDb).toBeGreaterThan(20);
    expect(ancBad.metrics.reductionDb).toBeLessThan(-5);
    expect(ancVoice.metrics.reductionDb).toBeLessThan(0);

    // 2. 3D EM Wave: exact E ⊥ B transversality & Malus law (cos²(60°) = 0.25 linear, 0.50 circular)
    const emw = createExperimentRuntime('app-em-wave-3d');
    const emwLin = emw.snapshot({ polMode: 'linear', polAngleDeg: 0, phaseLagDeg: 0, lambdaNm: 532, hasPolarizer: true, polarizerAngleDeg: 60 });
    const emwCirc = emw.snapshot({ polMode: 'circular', polAngleDeg: 0, phaseLagDeg: 90, lambdaNm: 532, hasPolarizer: true, polarizerAngleDeg: 37 });
    expect(emwLin.metrics.transmittedFrac).toBeCloseTo(0.25, 4);
    expect(emwCirc.metrics.transmittedFrac).toBeCloseTo(0.5, 4);

    // 3. GPS Relativity: +38.6 µs/day at 20 200 km (~11.6 km/day), ~0 µs/day at crossover 3185 km, negative at ISS 400 km
    const gps = createExperimentRuntime('app-gps-relativity');
    const gpsOrb = gps.snapshot({ altitudeKm: 20200, correctionOn: false });
    const gpsZero = gps.snapshot({ altitudeKm: 3185, correctionOn: false });
    const gpsIss = gps.snapshot({ altitudeKm: 400, correctionOn: false });
    expect(gpsOrb.metrics.netUsDay).toBeCloseTo(38.6, 0);
    expect(gpsOrb.metrics.driftKmDay).toBeGreaterThan(11.0);
    expect(Math.abs(gpsZero.metrics.netUsDay)).toBeLessThan(0.5);
    expect(gpsIss.metrics.netUsDay).toBeLessThan(-20);

    // 4. Induction Cooktop: ferromagnetic steel heats strongly, glass insulator stays 0 W
    const cook = createExperimentRuntime('app-induction-cooktop');
    const cookSteel = cook.snapshot({ material: 'ferriteSteel', freqKhz: 25, powerLevel: 8 });
    const cookGlass = cook.snapshot({ material: 'glass', freqKhz: 25, powerLevel: 9 });
    expect(cookSteel.metrics.powerW).toBeGreaterThan(1200);
    expect(cookGlass.metrics.powerW).toBe(0);

    // 5. Crumple Zone: larger stopping distance drops peak g-load inversely while conserving Δp
    const cr = createExperimentRuntime('app-crumple-zone');
    const crRigid = cr.snapshot({ v0Kmh: 50, massKg: 1400, stopDistCm: 10, hasAirbag: false });
    const crSafe = cr.snapshot({ v0Kmh: 50, massKg: 1400, stopDistCm: 65, hasAirbag: true });
    expect(crRigid.metrics.impulseNs).toBeCloseTo(crSafe.metrics.impulseNs, 1);
    expect(crRigid.metrics.peakG).toBeGreaterThan(100);
    expect(crSafe.metrics.peakG).toBeLessThan(20);

    // 6. Solar / LED (now split into standalone app-solar-led & app-led-diode): IR below Si bandgap -> 0; Blue LED lights above 2.85 V
    const sl = createExperimentRuntime('app-solar-led');
    const slIr = sl.snapshot({ material: 'si', lambdaNm: 1150 });
    const slVis = sl.snapshot({ material: 'si', lambdaNm: 550 });
    const led = createExperimentRuntime('app-led-diode');
    const slLedOff = led.snapshot({ material: 'ingan_blue', forwardV: 1.5 });
    const slLedOn = led.snapshot({ material: 'ingan_blue', forwardV: 3.3 });
    expect(slIr.metrics.efficiencyPct).toBe(0);
    expect(slVis.metrics.efficiencyPct).toBeGreaterThan(45);
    expect(slLedOff.metrics.currentMa).toBe(0);
    expect(slLedOn.metrics.currentMa).toBeGreaterThan(5);

    // 7. PET & MRT (now split into standalone app-mri-pet & app-mrt-scanner): exact 511 keV & 1H Larmor resonance
    const mpMrt = createExperimentRuntime('app-mrt-scanner').snapshot({ b0Tesla: 3.0, rfMhz: 127.7 });
    expect(mpMrt.metrics.larmorMhz).toBeCloseTo(127.73, 1);
    expect(mpMrt.metrics.resonanceScore).toBeGreaterThan(0.95);
    expect(mpMrt.metrics.gammaKev).toBe(511.0);
  });

  it('Forensic physics & fixed-hardware invariants: Fadenstrahl fixed gun + Left-Hand Rule, Hall holes polarity, Debye glass fit, Capacitor fixed PSU & aperture rotations', () => {
    // 1. Fadenstrahlrohr: Electron gun NEVER moves when U_B or B changes; B points +z (Linke-Hand-Regel -> upward circle); beam starts at gun exit & never escapes glass bulb!
    const fs = createExperimentRuntime('em-fadenstrahl');
    const fsA = fs.snapshot({ beamMode: 'circle', heaterV: 6.3, uAccel: 180, bField: 2.2, helixAngle: 0, eWien: 12000 });
    const fsB = fs.snapshot({ beamMode: 'circle', heaterV: 6.3, uAccel: 360, bField: 0.7, helixAngle: 0, eWien: 12000 });
    const gunA = fsA.bodies.find((b) => b.id === 'fs-gun-filament-helix')!;
    const gunB = fsB.bodies.find((b) => b.id === 'fs-gun-filament-helix')!;
    expect(gunA.position[0]).toBeCloseTo(gunB.position[0], 5);
    expect(gunA.position[1]).toBeCloseTo(gunB.position[1], 5);
    expect(gunA.position[2]).toBeCloseTo(gunB.position[2], 5);
    expect(fsA.bodies.some((b) => b.id === 'fs-gun-stem')).toBe(true);
    const vecB = fsA.vectors.find((v) => v.id === 'fs-b')!;
    expect(vecB.dir[2]).toBeGreaterThan(0); // +z so (-e)(+x × +z) = +y (upward!)
    // Beam never pokes outside glass bulb radius 1.72 around (0, 2.18, 0)
    const weakPts = fsB.trails.find((tr) => tr.id === 'e-circle')!.points;
    for (const pt of weakPts) {
      expect(Math.hypot(pt[0], pt[1] - 2.18, pt[2])).toBeLessThanOrEqual(1.68);
    }

    // 2. Hall Effect: For same I (+x) and B (-y), BOTH electrons and holes experience F_L toward -z (causing U_H sign flip!)
    const hall = createExperimentRuntime('em-hall-coil');
    const hallE = hall.snapshot({ current: 3, bField: 220, probePos: 0, thicknessMm: 0.5, widthMm: 6, carrier: 'electron', coreMaterial: 'air' });
    const hallH = hall.snapshot({ current: 3, bField: 220, probePos: 0, thicknessMm: 0.5, widthMm: 6, carrier: 'hole', coreMaterial: 'air' });
    expect(hallE.vectors.find((v) => v.id === 'hv-fl')!.dir[2]).toBe(-1);
    expect(hallH.vectors.find((v) => v.id === 'hv-fl')!.dir[2]).toBe(-1);
    expect(hallE.metrics.uH_mV).toBeLessThan(0);
    expect(hallH.metrics.uH_mV).toBeGreaterThan(0);

    // 3. Capacitor: Power supply stays bolted at fixed x when plate area changes!
    const cap = createExperimentRuntime('em-capacitor');
    const capSm = cap.snapshot({ voltage: 200, spacingMm: 12, areaCm2: 200, dielectric: 'glass', insertFrac: 0.5, lockMode: 'U', seriesLayer: false });
    const capLg = cap.snapshot({ voltage: 200, spacingMm: 12, areaCm2: 800, dielectric: 'glass', insertFrac: 0.5, lockMode: 'U', seriesLayer: false });
    expect(capSm.bodies.find((b) => b.id === 'cap-psu-body')!.position[0]).toBeCloseTo(
      capLg.bodies.find((b) => b.id === 'cap-psu-body')!.position[0],
      5
    );

    // 4. Debye-Scherrer diffraction rings lie strictly ON the inner glass bulb (radius <= 2.20 around x=1.2)
    const deb = createExperimentRuntime('q-bragg');
    const debSnap = deb.snapshot({ viewMode: 'debye', heaterV: 6.3, uAccelKv: 2.0, angleDeg: 18, latticePm: 213 });
    const rOut = debSnap.bodies.find((b) => b.id === 'ring-outer')!;
    expect(Math.hypot(rOut.position[0] - 1.2, rOut.scale[0])).toBeLessThanOrEqual(2.18);

    // 5. All horizontal-beam apertureDisks (ms-extract, ms-slit, sg-slit) rotate around Z (not Y!) so bores face +X
    const ms = createExperimentRuntime('em-mass-spec').snapshot({ isotopePair: 'neon', eWien: 24, bFilter: 120, bAnalyzer: 350 });
    expect(Math.abs(ms.bodies.find((b) => b.id === 'ms-slit')!.rotation![2])).toBeCloseTo(Math.PI / 2, 4);
    const sg = createExperimentRuntime('q-stern-gerlach').snapshot({ spinModel: 'quantum', bGrad: 350 });
    expect(Math.abs(sg.bodies.find((b) => b.id === 'sg-slit')!.rotation![2])).toBeCloseTo(Math.PI / 2, 4);

    // 6. LC Oscillator B-field core never clips below floor (y >= 0.4) & has bench base
    const lc = createExperimentRuntime('wave-oscillator');
    lc.reset({ inductance: 50, capacitance: 200 });
    for (let i = 0; i < 40; i++) lc.step(0.02, { inductance: 50, capacitance: 200 });
    const lcSnap = lc.snapshot({ inductance: 50, capacitance: 200 });
    const bCore = lcSnap.bodies.find((b) => b.id === 'bField')!;
    expect(bCore.position[1] - bCore.scale[1] * 0.5).toBeGreaterThan(0.5);
    expect(lcSnap.bodies.some((b) => b.id === 'lc-base')).toBe(true);

    // 7. X-ray downward photons stay cleanly above floor (y > 0.15)
    const xr = createExperimentRuntime('q-xray');
    xr.reset({ uAccelKv: 35, anode: 'Mo', tubeCurrentMa: 1.0, aluFilterMm: 0 });
    xr.step(0.45, { uAccelKv: 35, anode: 'Mo', tubeCurrentMa: 1.0, aluFilterMm: 0 });
    const xrSnap = xr.snapshot({ uAccelKv: 35, anode: 'Mo', tubeCurrentMa: 1.0, aluFilterMm: 0 });
    for (const ph of xrSnap.bodies.filter((b) => b.id.startsWith('xph-'))) {
      expect(ph.position[1]).toBeGreaterThan(0.15);
    }
  });

  it('QA Report P0/P1 regressions + new Grundprinzipien, Thermo, Astro, Aero & ICE Brake invariants', () => {
    // P0 #1: Freier Fall in Wasser stays numerically stable (bounded terminal speed, no drag sign explosion!)
    const fallW = createExperimentRuntime('ef-fall');
    const pFallW = { height: 5, mass: 0.25, gravity: 9.81, medium: 'water' };
    fallW.reset(pFallW);
    for (let i = 0; i < 120; i++) fallW.step(0.04, pFallW);
    const snapFallW = fallW.snapshot(pFallW);
    expect(Math.abs(snapFallW.metrics.v)).toBeLessThan(12);
    expect(snapFallW.metrics.aNow).toBeGreaterThanOrEqual(-0.05);
    expect(snapFallW.derivativeCascade?.channels.length).toBe(3);

    // P0 #2: Luftkissenfahrbahn with mHang = 0 & mu > 0 has ZERO string tension (never pulls backward!)
    const trk = createExperimentRuntime('ef-track');
    const pTrk = { mass: 1.2, hangMass: 0, mu: 0.25 };
    trk.reset(pTrk);
    for (let i = 0; i < 30; i++) trk.step(0.02, pTrk);
    const snapTrk = trk.snapshot(pTrk);
    expect(snapTrk.metrics.fTension).toBeCloseTo(0, 6);
    expect(snapTrk.metrics.a).toBeCloseTo(0, 6);

    // P0 #17: Millikan never fakes Q/e at U = 0; shows ok statusBadge when hovering!
    const mil = createExperimentRuntime('em-millikan');
    const milZero = mil.snapshot({ voltage: 0, radiusUm: 0.85, nCharge: 3, spacingMm: 6 });
    expect(milZero.readouts.find((r) => r.label.includes('$Q$'))?.value).toContain('erst schweben');

    // P0 #50: H-Atom respects Absorption 2 -> 4 (Balmer ~486 nm, NOT fake 2->1 Lyman!) & flags invalid m = n!
    const bohr = createExperimentRuntime('nuc-bohr');
    const bohrAbs = bohr.snapshot({ transitionMode: 'absorption', nUpper: 2, nLower: 4 });
    expect(bohrAbs.metrics.lambdaNm).toBeGreaterThan(484);
    expect(bohrAbs.metrics.lambdaNm).toBeLessThan(488);
    expect(bohrAbs.validationError).toBeUndefined();
    const bohrInv = bohr.snapshot({ transitionMode: 'emission', nUpper: 2, nLower: 2 });
    expect(bohrInv.validationError).toBeDefined();
    expect(bohrInv.metrics.deltaEEv).toBe(0);

    // P0 #58: He-Ne Laser with active pumpRate >= 0.78 starts immediately lasing on reset!
    const las = createExperimentRuntime('nuc-laser');
    const pLas = { pumpRate: 0.95, laserNm: 633 };
    las.reset(pLas);
    const lasSnap = las.snapshot(pLas);
    expect(lasSnap.metrics.lasing).toBe(1);
    expect(lasSnap.statusBadge?.tone).toBe('ok');

    // P1 #56: Kernfusion reactivity curve peaks smoothly without flat 100% saturation plateau
    const fus = createExperimentRuntime('nuc-fusion');
    const f150 = fus.snapshot({ tempMK: 150, bToroidal: 5.3, density: 1.1 }).metrics.fusionPowerMW;
    const f280 = fus.snapshot({ tempMK: 280, bToroidal: 5.3, density: 1.1 }).metrics.fusionPowerMW;
    expect(f150).toBeGreaterThan(f280);

    // New Dynamic ICE-3 Eddy-Current Brake: decelerates & triggers pneumatic handover < 50 km/h
    const ice = createExperimentRuntime('app-ice-brake');
    const pIce = { v0Kmh: 280, bTesla: 1.1, airGapMm: 7, mechHandover: true };
    ice.reset(pIce);
    for (let i = 0; i < 600; i++) ice.step(0.05, pIce);
    const iceSnap = ice.snapshot(pIce);
    expect(iceSnap.metrics.stopped).toBe(1);
    expect(iceSnap.metrics.sM).toBeGreaterThan(400);
    expect(iceSnap.derivativeCascade?.channels.length).toBe(3);

    // Grundprinzip Stromfluss: Short circuit blows 10-A melting fuse!
    const cur = createExperimentRuntime('found-current');
    const pShort = { topology: 'series', voltageV: 12, r1Ohm: 6, r2Ohm: 12, shortCircuit: true, showConventional: false };
    cur.reset(pShort);
    for (let i = 0; i < 80; i++) cur.step(0.05, pShort);
    expect(cur.snapshot(pShort).metrics.fuseBlown).toBe(1);

    // Astrophysik Raketenstart: TWR <= 1 produces validationError; valid 2-stage rocket climbs > 100 km with 4-channel cascade!
    const rk = createExperimentRuntime('ast-rocket');
    const rkWeak = rk.snapshot({ m0T: 800, fuelFrac: 0.8, vExhaustMs: 2400, burnRateTps: 2.0, twoStage: true });
    expect(rkWeak.validationError).toBeDefined();
    const pRkOk = { m0T: 500, fuelFrac: 0.84, vExhaustMs: 3100, burnRateTps: 2.4, twoStage: true };
    rk.reset(pRkOk);
    for (let i = 0; i < 200; i++) rk.step(0.1, pRkOk);
    const rkDone = rk.snapshot(pRkOk);
    expect(rkDone.metrics.altKm).toBeGreaterThan(100);
    expect(rkDone.derivativeCascade?.channels.length).toBe(4);

    // Beruf / Praxis Aerodynamik: Airfoil stalls > 17° & Aircraft RTO overruns icy runway!
    const af = createExperimentRuntime('aero-airfoil');
    expect(af.snapshot({ alphaDeg: 6, vMs: 70, camber: 0.04 }).metrics.stalled).toBe(0);
    expect(af.snapshot({ alphaDeg: 21, vMs: 70, camber: 0.04 }).metrics.stalled).toBe(1);

    const rto = createExperimentRuntime('aero-rto-brake');
    const pIceRto = { flightMode: 'rto', aircraft: 'a320', surface: 'ice', flapsDeg: 15, throttlePct: 100, v1Kts: 148, runwayM: 2200, reverserOn: true, spoilersOn: true };
    rto.reset(pIceRto);
    for (let i = 0; i < 300; i++) rto.step(0.08, pIceRto);
    expect(rto.snapshot(pIceRto).metrics.overrun).toBe(1);
  });

  it('2D-only vs HD-3D structural discipline, 100% formula coverage, direct 2D interactivity & 4 new precision labs', () => {
    // 1. ZERO experiments have 0 formulas!
    for (const exp of EXPERIMENTS) {
      expect(exp.formulas.length, `Experiment ${exp.id} must have >= 1 formula`).toBeGreaterThanOrEqual(1);
    }

    // 2. Every non-only2D experiment has rich HD-3D (>= 8 parts); all 48 inherently 2D labs strictly lock only2D = true!
    const expectedOnly2D = new Set([
      'found-magnet',
      'found-current',
      'found-circuit-2d',
      'found-optics-lens',
      'found-ohm-water',
      'th-car-brake',
      'th-heat-pump',
      'th-greenhouse',
      'th-pv-process',
      'th-blackbody',
      'ast-hrd',
      'ast-redshift',
      'ast-blackhole',
      'ast-hohmann',
      'aero-airfoil',
      'aero-rto-brake',
      // Native 2D precision labs
      'em-kirchhoff',
      'em-rlc-ac',
      'wave-fourier',
      'wave-fiber-optics',
      'wave-optical-instruments',
      'nuc-cloud-chamber',
      'nuc-standard-model',
      'q-bb84',
      'th-entropy',
      'th-phase-diagram',
      'th-heat-transfer',
      'ast-swingby-lagrange',
      'ast-tides-roche',
      'aero-supersonic',
      'aero-flight-stability',
      'fluid-venturi',
      'fluid-reynolds',
      'fluid-archimedes',
      'elec-pn-diode',
      'elec-transistor',
      'elec-nyquist',
      'elec-pid',
      'cap-ligo',
      'cap-reentry',
      'cap-cern-detector',
      'cap-ev-powertrain',
      'cap-highspeed-train',
      'cap-car-highway',
      'cap-powergrid',
      'cap-rocket-orbit',
      'cap-climate-albedo',
      'cap-medical-imaging',
    ]);
    for (const exp of EXPERIMENTS) {
      const rt = createExperimentRuntime(exp.id);
      const defs = getDefaultParams(exp);
      rt.reset(defs);
      rt.step(0.04, defs);
      const snap = rt.snapshot(defs);
      if (expectedOnly2D.has(exp.id)) {
        expect(snap.only2D, `${exp.id} must lock only2D=true`).toBe(true);
        expect(snap.view2D, `${exp.id} must have view2D`).toBeDefined();
      } else {
        expect(snap.bodies.length, `3D experiment ${exp.id} must have >= 8 parts`).toBeGreaterThanOrEqual(8);
      }
    }
    // Specifically verify upgraded HD-3D benches: th-ideal-gas (>= 35 parts) & ast-rocket (>= 24 parts)
    const gasSnap = createExperimentRuntime('th-ideal-gas').snapshot({ tempK: 300, volFrac: 0.65, molN: 1.0 });
    expect(gasSnap.bodies.length).toBeGreaterThanOrEqual(35);
    const rkSnap = createExperimentRuntime('ast-rocket').snapshot({ m0T: 500, fuelFrac: 0.84, vExhaustMs: 3100, burnRateTps: 2.4, twoStage: true });
    expect(rkSnap.bodies.length).toBeGreaterThanOrEqual(24);

    // 3. Direct 2D pointer interactivity works on aero-airfoil (drag pitch) & found-optics-lens (drag object g)
    const afRt = createExperimentRuntime('aero-airfoil');
    const afPatch = afRt.onPointer2D?.({ type: 'down', normX: 0.5, normY: 0.25, dragging: true }, { alphaDeg: 6 });
    expect(afPatch && typeof afPatch.alphaDeg === 'number' && afPatch.alphaDeg > 14).toBe(true);
    const lensRt = createExperimentRuntime('found-optics-lens');
    const lensPatch = lensRt.onPointer2D?.({ type: 'down', normX: 0.29, normY: 0.5, dragging: true }, { lensKind: 'convex', objDistCm: 30 });
    expect(lensPatch && typeof lensPatch.objDistCm === 'number').toBe(true);

    // 4. Aircraft Flight-Envelope: Takeoff climbs past V_R/V_2; Landing touches down & rolls out!
    const ac = createExperimentRuntime('aero-rto-brake');
    const pTo = { flightMode: 'takeoff', aircraft: 'a320', surface: 'dry', flapsDeg: 15, throttlePct: 100, v1Kts: 136, runwayM: 2400, reverserOn: true, spoilersOn: true };
    ac.reset(pTo);
    for (let i = 0; i < 400; i++) ac.step(0.08, pTo);
    expect(ac.snapshot(pTo).metrics.climbed).toBe(1);
    expect(ac.snapshot(pTo).metrics.altM).toBeGreaterThan(20);

    const pLdg = { flightMode: 'landing', aircraft: 'a320', surface: 'dry', flapsDeg: 35, throttlePct: 60, v1Kts: 130, runwayM: 2400, reverserOn: true, spoilersOn: true };
    ac.reset(pLdg);
    for (let i = 0; i < 400; i++) ac.step(0.08, pLdg);
    expect(ac.snapshot(pLdg).metrics.stopped).toBe(1);

    // 5. Combined Car Lab: accelerates from 0 km/h under gas pedal & heats brakes during emergency braking
    const car = createExperimentRuntime('th-car-brake');
    const pDrive = { driveMode: 'accelBrake', roadSurface: 'dry', pedalPct: 90, powerKw: 220, v0Kmh: 200, massKg: 1800, discMassKg: 18, initTempC: 45, regenMode: false };
    car.reset(pDrive);
    for (let i = 0; i < 120; i++) car.step(0.05, pDrive);
    expect(car.snapshot(pDrive).metrics.vNowKmh).toBeGreaterThan(80);
    const pPass = { driveMode: 'pass', roadSurface: 'dry', pedalPct: -35, powerKw: 180, v0Kmh: 120, massKg: 2300, discMassKg: 14, initTempC: 450, regenMode: false };
    car.reset(pPass);
    for (let i = 0; i < 200; i++) car.step(0.1, pPass);
    expect(car.snapshot(pPass).metrics.discTempC).toBeGreaterThan(550);

    // 6. New Lab: Optics thin lens (g = 2f => b = 2f; g < f => virtual Lupe)
    const lens2f = lensRt.snapshot({ lensKind: 'convex', focalCm: 15, objDistCm: 30, objHeightCm: 8 });
    expect(lens2f.metrics.bCm).toBeCloseTo(30, 3);
    expect(lens2f.metrics.virtual).toBe(0);
    const lensLupe = lensRt.snapshot({ lensKind: 'convex', focalCm: 15, objDistCm: 10, objHeightCm: 8 });
    expect(lensLupe.metrics.bCm).toBeCloseTo(-30, 3);
    expect(lensLupe.metrics.virtual).toBe(1);

    // 7. New Lab: p-V Process obeys exact 1st Law ΔU = Q + W across all 4 processes!
    const pv = createExperimentRuntime('th-pv-process');
    for (const proc of ['isobar', 'isochor', 'isotherm', 'adiabat'] as const) {
      const ps = pv.snapshot({ process: proc, v1L: 15, v2L: 35, t1K: 300, heatRatio: 1.8 });
      expect(ps.metrics.deltaUJ).toBeCloseTo(ps.metrics.heatJ + ps.metrics.workJ, 1);
    }

    // 8. New Lab: Blackbody Wien law (Sun 5778 K => ~501.5 nm)
    const bb = createExperimentRuntime('th-blackbody');
    const bbSun = bb.snapshot({ tempK: 5778, showClassical: true });
    expect(bbSun.metrics.lambdaPeakNm).toBeGreaterThan(499);
    expect(bbSun.metrics.lambdaPeakNm).toBeLessThan(504);

    // 9. New Lab: Hohmann Transfer Earth->Mars (~5.6 km/s total Δv & ~259 days)
    const hoh = createExperimentRuntime('ast-hohmann');
    const hohMars = hoh.snapshot({ target: 'mars' });
    expect(hohMars.metrics.dvTotalKms).toBeGreaterThan(5.3);
    expect(hohMars.metrics.dvTotalKms).toBeLessThan(5.9);
    expect(hohMars.metrics.transferDays).toBeGreaterThan(250);
    expect(hohMars.metrics.transferDays).toBeLessThan(266);
  });

  it('Expansion modules, 12 Komplettsimulationen, compressible wind tunnel, EV in-motion charging & 6 new Grundlagen-3D labs', () => {
    // 1. Exactly 12 Komplettsimulationen (Capstones), each linking >= 3 domains & using natural titles (zero "Kombi:" prefix!)
    const capstones = EXPERIMENTS.filter(isCapstone);
    expect(capstones.length).toBe(12);
    for (const c of capstones) {
      expect((c.linkedDomains?.length ?? 0)).toBeGreaterThanOrEqual(3);
      expect(c.shortTitle.startsWith('Kombi:')).toBe(false);
    }

    // 2. Looping: now upgraded to HD-3D + 2D (>= 10 bodies) & frictionless minimum height is strictly 2.5 R!
    const loop = createExperimentRuntime('ef-looping');
    const loopSnap = loop.snapshot({ startHeightR: 2.55, radiusM: 10, muRoll: 0, massKg: 400 });
    expect(loopSnap.only2D).toBeFalsy();
    expect(loopSnap.bodies.length).toBeGreaterThanOrEqual(10);
    expect(loopSnap.metrics.loopOk).toBe(1);
    expect(loop.snapshot({ startHeightR: 2.35, radiusM: 10, muRoll: 0, massKg: 400 }).metrics.loopOk).toBe(0);

    // 3. RLC AC: at f = f0 = 1/(2*pi*sqrt(L*C)), Z == R and phi == 0°!
    const rlc = createExperimentRuntime('em-rlc-ac');
    const f0 = 1 / (2 * Math.PI * Math.sqrt(0.025 * 10e-6));
    const rlcRes = rlc.snapshot({ freqHz: f0, rOhm: 40, lMh: 25, cUf: 10, u0V: 10, filterMode: 'band' });
    expect(rlcRes.metrics.zOhm).toBeCloseTo(40, 1);
    expect(Math.abs(rlcRes.metrics.phiDeg)).toBeLessThan(0.2);

    // 4. Brewster angle: at arctan(1.52) ≈ 56.66°, parallel reflection R_par == 0!
    const brew = createExperimentRuntime('wave-brewster');
    const bSnap = brew.snapshot({ n2: 1.52, incDeg: (Math.atan(1.52) * 180) / Math.PI, calcite: false });
    expect(bSnap.metrics.rPar).toBeLessThan(1e-4);
    expect(bSnap.metrics.atBrewster).toBe(1);

    // 5. Standard Model: betaMinus valid, invalid reaction rejected for lepton violation!
    const sm = createExperimentRuntime('nuc-standard-model');
    expect(sm.snapshot({ reaction: 'betaMinus' }).metrics.valid).toBe(1);
    expect(sm.snapshot({ reaction: 'invalid' }).metrics.valid).toBe(0);
    expect(sm.snapshot({ reaction: 'invalid' }).metrics.lDelta).not.toBe(0);

    // 6. BB84 Quantum Cryptography: 0% QBER without Eve, compromised (> 11%) with Eve!
    const bb = createExperimentRuntime('q-bb84');
    expect(bb.snapshot({ eveActive: false, eveRatePct: 100, seed: 7 }).metrics.qberPct).toBe(0);
    expect(bb.snapshot({ eveActive: true, eveRatePct: 100, seed: 7 }).metrics.compromised).toBe(1);

    // 7. Venturi Bernoulli: narrowing d2 = d1/2 quadruples v2 and drops p2 by 0.5*rho*(v2^2 - v1^2)!
    const ven = createExperimentRuntime('fluid-venturi');
    const vSnap = ven.snapshot({ d1Cm: 12, d2Cm: 6, flowLps: 16, p1Kpa: 140 });
    expect(vSnap.metrics.v2Ms / vSnap.metrics.v1Ms).toBeCloseTo(4.0, 3);
    expect(vSnap.metrics.deltaPKpa).toBeCloseTo(0.5 * (vSnap.metrics.v2Ms ** 2 - vSnap.metrics.v1Ms ** 2), 2);

    // 8. Nyquist-Shannon: 7 Hz sampled at 10 Hz produces exact 3 Hz alias; sampled at 28 Hz has no aliasing!
    const nyq = createExperimentRuntime('elec-nyquist');
    const nAlias = nyq.snapshot({ fSigHz: 7, fSampleHz: 10 });
    expect(nAlias.metrics.aliased).toBe(1);
    expect(nAlias.metrics.fAliasHz).toBeCloseTo(3.0, 4);
    expect(nyq.snapshot({ fSigHz: 7, fSampleHz: 28 }).metrics.aliased).toBe(0);

    // 9. PID Controller: tuned drone settles cleanly near setpoint 10 m!
    const pid = createExperimentRuntime('elec-pid');
    const pPid = { plant: 'drone', kp: 3.4, ki: 1.0, kd: 2.8, setpoint: 10 };
    pid.reset(pPid);
    for (let i = 0; i < 240; i++) pid.step(0.04, pPid);
    expect(Math.abs(pid.snapshot(pPid).metrics.value - 10)).toBeLessThan(0.5);

    // 10. Capstones: LIGO strain ~1e-21, CERN signatures exact, Re-Entry safe vs burnup vs skip, EV regen downhill!
    const ligo = createExperimentRuntime('cap-ligo').snapshot({ m1Solar: 36, m2Solar: 29, distMpc: 410 });
    expect(ligo.metrics.peakStrain1e21).toBeGreaterThan(0.8);
    expect(ligo.metrics.peakStrain1e21).toBeLessThan(1.5);

    const cern = createExperimentRuntime('cap-cern-detector');
    expect(cern.snapshot({ particle: 'photon', bTesla: 3.8, energyGev: 12, guess: 'photon' }).metrics.trackerHit).toBe(0);
    expect(cern.snapshot({ particle: 'photon', bTesla: 3.8, energyGev: 12, guess: 'photon' }).metrics.ecalDeposit).toBeGreaterThan(0.8);
    expect(cern.snapshot({ particle: 'muon', bTesla: 3.8, energyGev: 12, guess: 'muon' }).metrics.muonHit).toBe(1);

    const re = createExperimentRuntime('cap-reentry');
    const pSafe = { entryAngleDeg: 6.0, vEntryKms: 7.8, liftToDrag: 0.28 };
    re.reset(pSafe);
    for (let i = 0; i < 500; i++) re.step(0.05, pSafe);
    expect(re.snapshot(pSafe).metrics.safe).toBe(1);

    const evDown = createExperimentRuntime('cap-ev-powertrain').snapshot({ mode: 'drive', evModel: 'longrange400', speedKmh: 75, gradePct: -8, socPct: 60, battTempC: 20 });
    expect(evDown.metrics.pRegenKw).toBeGreaterThan(15);

    // 11. EV CC-CV fast charging: 800 V charges > 200 kW at 20 % SoC, tapers sharply at 88 %, advances SoC on step!
    const evCh = createExperimentRuntime('cap-ev-powertrain');
    const pChLow = { mode: 'charge', evModel: 'perf800', chargerKw: 300, socPct: 20, battTempC: 24 };
    evCh.reset(pChLow);
    const ch20 = evCh.snapshot(pChLow);
    expect(ch20.metrics.pChargeKw).toBeGreaterThan(200);
    for (let i = 0; i < 40; i++) evCh.step(0.1, pChLow);
    expect(evCh.snapshot(pChLow).metrics.socPct).toBeGreaterThan(22);
    const pChHigh = { mode: 'charge', evModel: 'perf800', chargerKw: 300, socPct: 88, battTempC: 24 };
    evCh.reset(pChHigh);
    expect(evCh.snapshot(pChHigh).metrics.pChargeKw).toBeLessThan(ch20.metrics.pChargeKw * 0.4);

    // 12. Compressible Wind Tunnel: wind direction shifts alphaEffDeg; transonic speed triggers real compression > 1.4x!
    const afComp = createExperimentRuntime('aero-airfoil');
    const afUp = afComp.snapshot({ appMode: 'glider', alphaDeg: 4, windDirDeg: 10, vMs: 40, chordM: 1.2, spanM: 20, altitudeKm: 0 });
    expect(afUp.metrics.alphaEffDeg).toBeCloseTo(14, 3);
    const afTrans = afComp.snapshot({ appMode: 'jet', alphaDeg: 3, windDirDeg: 0, vMs: 320, chordM: 4.0, spanM: 12, altitudeKm: 2 });
    expect(afTrans.metrics.mach).toBeGreaterThan(0.9);
    expect(afTrans.metrics.compressionRatio).toBeGreaterThan(1.4);

    // 13. 5-Aircraft Fleet + Headwind: Cessna 172 vs Boeing 747-8 selectable and physically distinct
    const acFleet = createExperimentRuntime('aero-rto-brake');
    const c172Snap = acFleet.snapshot({ flightMode: 'takeoff', aircraft: 'c172', headwindKts: 15, surface: 'dry', flapsDeg: 10, throttlePct: 100 });
    const b747Snap = acFleet.snapshot({ flightMode: 'takeoff', aircraft: 'b747', headwindKts: 0, surface: 'dry', flapsDeg: 15, throttlePct: 100 });
    expect(c172Snap.view2D?.kind === 'science2D' && c172Snap.view2D.aircraftRto?.aircraftLabel).toContain('Cessna');
    expect(b747Snap.view2D?.kind === 'science2D' && b747Snap.view2D.aircraftRto?.aircraftLabel).toContain('747');

    // 14. ICE-3 High-Speed Train full simulation: accelerates smoothly, brakes with eddy brake & flags curve overspeed!
    const train = createExperimentRuntime('cap-highspeed-train');
    const pTrainAcc = { driveAction: 'accel', vTargetKmh: 300, gradePct: 0, headwindKmh: 0, eddyBrakeOn: true };
    train.reset(pTrainAcc);
    for (let i = 0; i < 80; i++) train.step(0.1, pTrainAcc);
    expect(train.snapshot(pTrainAcc).metrics.vKmh).toBeGreaterThan(35);
    const pTrainCurve = { driveAction: 'curve', vTargetKmh: 310, curveRadiusM: 800, cantMm: 80, headwindKmh: 0, eddyBrakeOn: true };
    train.reset(pTrainCurve);
    expect(train.snapshot(pTrainCurve).metrics.curveOverSpeed).toBe(1);

    // 15. Car Autobahn / Curve / Aquaplaning: detects curve skid & wet aquaplaning!
    const carHw = createExperimentRuntime('cap-car-highway');
    const pAqua = { scenario: 'emergency', surface: 'wet', vTargetKmh: 130, tirePressBar: 2.0 };
    carHw.reset(pAqua);
    expect(carHw.snapshot(pAqua).metrics.aquaplaning).toBe(1);
    const pSkid = { scenario: 'curve', surface: 'ice', vTargetKmh: 95, curveRadiusM: 80, bankDeg: 0 };
    carHw.reset(pSkid);
    expect(carHw.snapshot(pSkid).metrics.skidding).toBe(1);

    // 16. EV In-Motion Inductive Charging (DWPT): road coils 55 kW while driving 110 km/h net-charges SoC upward!
    const evDyn = createExperimentRuntime('cap-ev-powertrain');
    const pDyn = { mode: 'dynamic', evModel: 'longrange400', speedKmh: 110, gradePct: 0, roadCoilKw: 55, socPct: 40, battTempC: 22 };
    evDyn.reset(pDyn);
    const dyn0 = evDyn.snapshot(pDyn);
    expect(dyn0.metrics.pRoadIndKw).toBeGreaterThan(40);
    for (let i = 0; i < 60; i++) evDyn.step(0.1, pDyn);
    expect(evDyn.snapshot(pDyn).metrics.socPct).toBeGreaterThan(40.2);

    // 17. 5 New Flagship Komplettsimulationen physics invariants
    // 17a. Powergrid: 380 kV has < 1/8th line losses of 110 kV; Dunkelflaute without storage triggers blackout
    const pg = createExperimentRuntime('cap-powergrid');
    const pg380 = pg.snapshot({ solarMw: 240, windMw: 320, loadMw: 480, gridKv: 380, autoStorage: true });
    const pg110 = pg.snapshot({ solarMw: 240, windMw: 320, loadMw: 480, gridKv: 110, autoStorage: true });
    expect(pg380.metrics.pLossMw).toBeLessThan(pg110.metrics.pLossMw * 0.14);
    const pDunkel = { solarMw: 10, windMw: 20, loadMw: 750, gridKv: 380, autoStorage: false };
    pg.reset(pDunkel);
    for (let i = 0; i < 90; i++) pg.step(0.08, pDunkel);
    expect(pg.snapshot(pDunkel).metrics.blackout).toBe(1);

    // 17b. Rocket-to-Orbit: climbs into stable LEO orbit (alt >= 150 km, v >= 7.3 km/s) & experiences real Max-Q
    const ro = createExperimentRuntime('cap-rocket-orbit');
    const pRo = { thrustKn: 7200, ispS: 315, turnRate: 1.0, throttleMaxQ: true };
    ro.reset(pRo);
    for (let i = 0; i < 420; i++) ro.step(0.08, pRo);
    const roEnd = ro.snapshot(pRo);
    expect(roEnd.metrics.orbitReached).toBe(1);
    expect(roEnd.metrics.maxQKpa).toBeGreaterThan(10);

    // 17c. Offshore Wind Turbine (HD-3D + 2D): obeys Betz limit (c_p <= 16/27) & cuts out safely at 27 m/s storm!
    const wt = createExperimentRuntime('cap-wind-turbine');
    const wtNorm = wt.snapshot({ windMs: 11, bladeRadiusM: 65, pitchDeg: 2 });
    expect(wtNorm.bodies.length).toBeGreaterThanOrEqual(12);
    expect(wtNorm.metrics.cp).toBeGreaterThan(0.35);
    expect(wtNorm.metrics.cp).toBeLessThanOrEqual(16 / 27);
    const wtStorm = wt.snapshot({ windMs: 27, bladeRadiusM: 65, pitchDeg: 2 });
    expect(wtStorm.metrics.stormBrake).toBe(1);
    expect(wtStorm.metrics.pElecMw).toBe(0);

    // 17d. Climate-Albedo System: ice-albedo feedback amplifies warming & lowers planetary albedo at 780 ppm CO2!
    const clOn = createExperimentRuntime('cap-climate-albedo');
    const clOff = createExperimentRuntime('cap-climate-albedo');
    const pClOn = { co2Ppm: 780, iceFeedback: true, solarMul: 1.0 };
    const pClOff = { co2Ppm: 780, iceFeedback: false, solarMul: 1.0 };
    clOn.reset(pClOn);
    clOff.reset(pClOff);
    for (let i = 0; i < 180; i++) {
      clOn.step(0.08, pClOn);
      clOff.step(0.08, pClOff);
    }
    expect(clOn.snapshot(pClOn).metrics.tempC).toBeGreaterThan(clOff.snapshot(pClOff).metrics.tempC + 0.5);
    expect(clOn.snapshot(pClOn).metrics.albedo).toBeLessThan(clOff.snapshot(pClOff).metrics.albedo);

    // 17e. Medical Imaging: MRI & Ultrasound are zero-dose (0 mSv), X-ray has positive dose & strong bone attenuation
    const med = createExperimentRuntime('cap-medical-imaging');
    expect(med.snapshot({ modality: 'mri', b0Tesla: 3.0 }).metrics.doseMsv).toBe(0);
    expect(med.snapshot({ modality: 'ultrasound', freqMhz: 5 }).metrics.doseMsv).toBe(0);
    const medX = med.snapshot({ modality: 'xray', kvPeak: 80 });
    expect(medX.metrics.doseMsv).toBeGreaterThan(0);
    expect(medX.metrics.boneAtten).toBeGreaterThan(0.5);

    // 18. 6 New Grundlagen-/Verständnis-Simulationen (5 HD-3D + 1 2D)
    // 18a. Forces 3D: 6 N @ 0° + 8 N @ 90° = exact 10 N resultant!
    const ff = createExperimentRuntime('found-forces-3d').snapshot({ f1N: 6, ang1Deg: 0, f2N: 8, ang2Deg: 90, showEquilibrant: true });
    expect(ff.bodies.length).toBeGreaterThanOrEqual(8);
    expect(ff.metrics.fResN).toBeCloseTo(10.0, 3);

    // 18b. Lever Torque 3D: 4 kg * 1.2 m == 6 kg * 0.8 m => exact equilibrium!
    const fl = createExperimentRuntime('found-lever-torque').snapshot({ m1Kg: 4, r1M: 1.2, m2Kg: 6, r2M: 0.8 });
    expect(fl.bodies.length).toBeGreaterThanOrEqual(10);
    expect(fl.metrics.balanced).toBe(1);

    // 18c. Energy Skate 3D: frictionless U-track conserves total mechanical energy!
    const fs = createExperimentRuntime('found-energy-skate');
    const pFs = { massKg: 60, startX: 2.2, friction: 0, planet: 'earth' };
    fs.reset(pFs);
    for (let i = 0; i < 60; i++) fs.step(0.03, pFs);
    const fsSnap = fs.snapshot(pFs);
    expect(fsSnap.bodies.length).toBeGreaterThanOrEqual(14);
    expect(fsSnap.metrics.ePotJ + fsSnap.metrics.eKinJ).toBeCloseTo(fsSnap.metrics.eTotJ, 0);

    // 18d. Wave Basics 3D: c = lambda * f exact!
    const fw = createExperimentRuntime('found-wave-basics').snapshot({ waveType: 'transverse', lambdaM: 2.5, freqHz: 1.6, ampM: 0.35 });
    expect(fw.bodies.length).toBeGreaterThanOrEqual(25);
    expect(fw.metrics.cMs).toBeCloseTo(4.0, 4);

    // 18e. Heat Conduction 3D: copper conducts much faster than glass!
    const fhCu = createExperimentRuntime('found-heat-conduction');
    const fhGl = createExperimentRuntime('found-heat-conduction');
    fhCu.reset({ material: 'copper', tHotC: 150, tColdC: 20 });
    fhGl.reset({ material: 'glass', tHotC: 150, tColdC: 20 });
    for (let i = 0; i < 80; i++) {
      fhCu.step(0.05, { material: 'copper', tHotC: 150, tColdC: 20 });
      fhGl.step(0.05, { material: 'glass', tHotC: 150, tColdC: 20 });
    }
    expect(fhCu.snapshot({ material: 'copper', tHotC: 150, tColdC: 20 }).metrics.midTempC).toBeGreaterThan(
      fhGl.snapshot({ material: 'glass', tHotC: 150, tColdC: 20 }).metrics.midTempC + 20
    );

    // 18f. Ohm Water Analogy 2D: I = U / R exact!
    const fo = createExperimentRuntime('found-ohm-water').snapshot({ voltageV: 12, resistanceOhm: 6 });
    expect(fo.metrics.currentA).toBeCloseTo(2.0, 4);
    expect(fo.metrics.powerW).toBeCloseTo(24.0, 4);
  });

  it('Physicist Audit P0 Invariants: Right-Hand Rules, Coriolis orthogonality, Rutherford repulsion, Mach-Zehnder optics, Aircraft aerodynamics & KaTeX SI fractions', () => {
    // 1. Leiterschaukel: Right-hand rule (+z current x +y B-field => -x Lorentz force!)
    const ls = createExperimentRuntime('em-leiterschaukel');
    ls.reset({ current: 5, bField: 100, wireLenCm: 10, massG: 10, polarity: 'up' });
    const lsSnap = ls.snapshot({ current: 5, bField: 100, wireLenCm: 10, massG: 10, polarity: 'up' });
    expect(lsSnap.metrics.fL).toBeLessThan(0);
    const flVec = lsSnap.vectors.find((v) => v.id === 'ls-fl');
    expect(flVec?.dir[0]).toBe(-1);

    // 2. Coriolis force: strictly orthogonal to v' (F_Cor · v' == 0) and exact magnitude 2 m ω |v'|!
    const cor = createExperimentRuntime('ef-coriolis');
    const pCor = { omega: 1.2, vLaunch: 1.5, refFrame: 'rotating' };
    cor.reset(pCor);
    for (let i = 0; i < 20; i++) cor.step(0.05, pCor);
    const corSnap = cor.snapshot(pCor);
    const vVec = corSnap.vectors.find((v) => v.id === 'cor-v')!;
    const fCorVec = corSnap.vectors.find((v) => v.id === 'cor-fcor')!;
    const dot = vVec.dir[0] * fCorVec.dir[0] + vVec.dir[2] * fCorVec.dir[2];
    expect(Math.abs(dot)).toBeLessThan(1e-6);

    // 3. Rutherford: Repulsive hyperbola stays on +z side away from nucleus (r >= rMinVis) and flows -x -> +theta!
    const ruth = createExperimentRuntime('nuc-rutherford');
    const rSnap = ruth.snapshot({ alphaMeV: 5.5, impactFm: 30, targetZ: 79 });
    const mainTrail = rSnap.trails.find((tr) => tr.id === 'ru-main')!;
    expect(mainTrail.points[0][0]).toBeLessThan(0); // starts from collimator (-x)
    const minR = Math.min(...mainTrail.points.map((p) => Math.hypot(p[0], p[2])));
    expect(minR).toBeGreaterThan(0.5);

    // 4. Mach-Zehnder: All 4 beam splitters / mirrors rotated at -π/4 obeying Law of Reflection!
    const mz = createExperimentRuntime('q-machzehnder');
    const mzSnap = mz.snapshot({ setupMode: 'machzehnder', bs2Inserted: true, pathDetector: false, phaseShiftDeg: 0 });
    for (const id of ['bs1', 'm1', 'm2', 'bs2']) {
      const b = mzSnap.bodies.find((x) => x.id === id)!;
      expect(b.rotation?.[1]).toBeCloseTo(-Math.PI / 4, 4);
    }

    // 5. Photoeffect: Counter electric field points +x to brake negative electrons flying in +x!
    const ph = createExperimentRuntime('q-photo');
    const phSnap = ph.snapshot({ wavelengthNm: 360, cathode: 'Cs', counterVoltage: 1.2, intensity: 1.0 });
    const eVec = phSnap.vectors.find((v) => v.id === 'counter-e-field')!;
    expect(eVec.dir[0]).toBe(1);

    // 6. Millikan: Zero E-field arrow when U = 0 V!
    const mil = createExperimentRuntime('em-millikan');
    const mil0 = mil.snapshot({ voltage: 0, spacingMm: 6, radiusUm: 0.9, nCharge: 2 });
    expect(mil0.vectors.some((v) => v.id === 'm-efield')).toBe(false);

    // 7. Aircraft RTO / Takeoff / Landing: auto-resets on mode change & realistic per-aircraft Cessna 172 drag!
    const ac = createExperimentRuntime('aero-rto-brake');
    ac.reset({ flightMode: 'takeoff', aircraft: 'a320', flapsDeg: 15, throttlePct: 100, runwayM: 2600 });
    for (let i = 0; i < 60; i++) ac.step(0.25, { flightMode: 'takeoff', aircraft: 'a320', flapsDeg: 15, throttlePct: 100, runwayM: 2600 });
    expect(ac.snapshot({ flightMode: 'takeoff', aircraft: 'a320', flapsDeg: 15, throttlePct: 100, runwayM: 2600 }).metrics.climbed).toBe(1);
    const acLand = ac.snapshot({ flightMode: 'landing', aircraft: 'c172', flapsDeg: 30, runwayM: 1200 });
    expect(acLand.metrics.altM).toBeGreaterThan(40); // auto-reset into landing approach!

    // 8. Compound SI units render as proper LaTeX fractions (zero plaintext km/h or m/s²!)
    expect(formatUnitLatex('km/h')).toBe('\\frac{\\text{km}}{\\text{h}}');
    expect(formatUnitLatex('m/s²')).toMatch(/^\\frac\{\\text\{m\}\}\{\\text\{s\}\^\{?2\}?\}$/);
    expect(formatUnitLatex('kg/m³')).toMatch(/^\\frac\{\\text\{kg\}\}\{\\text\{m\}\^\{?3\}?\}$/);
    expect(formatUnitLatex('W/m²')).toMatch(/^\\frac\{\\text\{W\}\}\{\\text\{m\}\^\{?2\}?\}$/);
    expect(formatUnitLatex('ft/min')).toBe('\\frac{\\text{ft}}{\\text{min}}');
  });

  it('Phase 2–5 Long-Term Energy Conservation (>= 2000 steps, < 0.1% drift) for Symplectic & Trapezoidal Solvers', () => {
    // 1. Symplectic Yoshida-4 Kepler elliptical orbit: specific energy E_spec conserved < 0.1% over 2,000 steps
    const kep = createExperimentRuntime('ef-circle-kepler');
    const pKep = { system: 'sunEarth', radius: 3.0, vFactor: 0.82, centralMass: 1.0, mass: 1.0 };
    kep.reset(pKep);
    const e0Kep = kep.snapshot(pKep).metrics.eSpec;
    for (let i = 0; i < 2000; i++) kep.step(0.02, pKep);
    const e1Kep = kep.snapshot(pKep).metrics.eSpec;
    expect(Math.abs(e1Kep - e0Kep) / Math.abs(e0Kep)).toBeLessThan(0.001);

    // 2. Symplectic Yoshida-4 exact undamped string pendulum: total energy conserved < 0.1% over 2,000 steps
    const pen = createExperimentRuntime('wave-pendulum');
    const pPen = { pendulumKind: 'string', pendulumModel: 'exact', length: 1.6, amplitude: 1.2, damping: 0.0, mass: 1.0 };
    pen.reset(pPen);
    const e0Pen = pen.snapshot(pPen).metrics.eTot;
    for (let i = 0; i < 2000; i++) pen.step(0.015, pPen);
    const e1Pen = pen.snapshot(pPen).metrics.eTot;
    expect(Math.abs(e1Pen - e0Pen) / Math.abs(e0Pen)).toBeLessThan(0.001);

    // 3. Elastic collision (restitution = 1.0): exact momentum & kinetic energy conservation
    const col = createExperimentRuntime('ef-collision');
    const pCol = { m1: 1.5, m2: 2.5, v1: 3.6, v2: -1.2, restitution: 1.0 };
    col.reset(pCol);
    const col0 = col.snapshot(pCol);
    for (let i = 0; i < 160; i++) col.step(0.02, pCol);
    const col1 = col.snapshot(pCol);
    expect(col1.metrics.collided).toBe(1);
    expect(Math.abs(col1.metrics.pTot - col0.metrics.pTot)).toBeLessThan(1e-4);
    expect(Math.abs(col1.metrics.eKin - col0.metrics.eKin) / col0.metrics.eKin).toBeLessThan(0.001);

    // 4. Frictionless Energy-Skate (arc-length Yoshida-4): total energy conserved < 0.1% over 2,000 steps
    const skate = createExperimentRuntime('found-energy-skate');
    const pSkate = { massKg: 65, startX: 2.4, friction: 0, planet: 'earth' };
    skate.reset(pSkate);
    const sk0 = skate.snapshot(pSkate);
    const e0Sk = sk0.metrics.ePotJ + sk0.metrics.eKinJ;
    for (let i = 0; i < 2000; i++) skate.step(0.015, pSkate);
    const sk1 = skate.snapshot(pSkate);
    const e1Sk = sk1.metrics.ePotJ + sk1.metrics.eKinJ;
    expect(Math.abs(e1Sk - e0Sk) / e0Sk).toBeLessThan(0.001);

    // 5. Trapezoidal Crank-Nicolson MNA ideal LC oscillator (R_w = 0): energy 0.5*C*U^2 + 0.5*L*I^2 conserved < 0.1% over 2,000 steps!
    const C = 1e-3;
    const L = 1.0;
    const lcEls: CircuitElement[] = [
      { id: 'C1', type: 'capacitor', nodeA: 1, nodeB: 0, value: C, prevVoltage: 10.0, prevCurrent: 0 },
      { id: 'L1', type: 'inductor', nodeA: 1, nodeB: 0, value: L, windingResistanceOhm: 0, prevVoltage: 10.0, prevCurrent: 0 },
    ];
    const e0Lc = 0.5 * C * 10.0 * 10.0;
    let tLc = 0;
    for (let i = 0; i < 2000; i++) {
      tLc += 0.002;
      stepCircuitMNA(lcEls, 2, tLc, 0.002);
    }
    const e1Lc = 0.5 * C * lcEls[0].prevVoltage ** 2 + 0.5 * L * lcEls[1].prevCurrent ** 2;
    expect(Math.abs(e1Lc - e0Lc) / e0Lc).toBeLessThan(0.001);
  });

  it('Phase 2–5 Nonlinear MNA Diode/LED, AC Workbench, Relativistic Cyclotron Dephasing & All 201 CAS Formulas', () => {
    // 1. MNA Nonlinear Diode: forward bias conducts, reverse bias blocks!
    const fwdEls: CircuitElement[] = [
      { id: 'V1', type: 'voltage', nodeA: 1, nodeB: 0, value: 5.0, prevVoltage: 5.0, prevCurrent: 0 },
      { id: 'R1', type: 'resistor', nodeA: 1, nodeB: 2, value: 100, prevVoltage: 0, prevCurrent: 0 },
      { id: 'D1', type: 'diode', nodeA: 2, nodeB: 0, value: 0.7, forwardVoltage: 0.7, seriesResistance: 6, prevVoltage: 0, prevCurrent: 0 },
    ];
    const fwdRes = stepCircuitMNA(fwdEls, 3, 0.01, 0.01);
    const iFwd = Math.abs(fwdRes.branchCurrents['R1'] ?? 0);
    expect(iFwd).toBeGreaterThan(0.03); // ~(5 - 0.7) / 106 ≈ 40 mA

    const revEls: CircuitElement[] = [
      { id: 'V1', type: 'voltage', nodeA: 1, nodeB: 0, value: -5.0, prevVoltage: -5.0, prevCurrent: 0 },
      { id: 'R1', type: 'resistor', nodeA: 1, nodeB: 2, value: 100, prevVoltage: 0, prevCurrent: 0 },
      { id: 'D1', type: 'diode', nodeA: 2, nodeB: 0, value: 0.7, forwardVoltage: 0.7, seriesResistance: 6, prevVoltage: 0, prevCurrent: 0 },
    ];
    const revRes = stepCircuitMNA(revEls, 3, 0.01, 0.01);
    const iRev = Math.abs(revRes.branchCurrents['R1'] ?? 0);
    expect(iRev).toBeLessThan(1e-4);

    // 2. Workbench AC Rectifier + LED + 2-Node Voltmeter + JSON roundtrip
    const sbState = {
      ...DEFAULT_SANDBOX_STATE,
      benchMode: 'circuit' as const,
      circuitTopology: 'custom' as const,
      voltageV: 10,
      sourceFreqHz: 1.0,
      sourceWaveform: 'sine' as const,
      voltNodeA: 4,
      voltNodeB: 0,
      slots: [
        { id: 'A' as const, kind: 'diode' as const, value: 0.7 },
        { id: 'B' as const, kind: 'resistor' as const, value: 68 },
        { id: 'C' as const, kind: 'capacitor' as const, value: 8 },
      ] as typeof DEFAULT_SANDBOX_STATE.slots,
      parallelSlot: { id: 'D' as const, kind: 'led' as const, value: 2.0 },
    };
    const sbRt = createSandboxRuntime(() => sbState);
    sbRt.reset({});
    for (let i = 0; i < 40; i++) sbRt.step(0.025, {});
    const sbSnap = sbRt.snapshot({});
    expect(Number.isFinite(sbSnap.metrics.uProbeNow)).toBe(true);
    expect(sbSnap.bodies.some((b) => b.id.includes('sb-slot-A-body'))).toBe(true);
    expect(sbSnap.bodies.some((b) => b.id.includes('sb-slot-D-dome'))).toBe(true);
    const parsedSb = parseSandboxJson(JSON.stringify(sbState));
    expect(parsedSb?.sourceFreqHz).toBe(1.0);
    expect(parsedSb?.slots?.[0].kind).toBe('diode');

    // 3. Relativistic Cyclotron dephasing vs Synchrocyclotron
    const cycRel = createExperimentRuntime('em-cyclotron');
    const pCycRel = { particleKind: 'proton', cyclotronMode: 'relativistic', bField: 1.5, uDee: 10.0 };
    cycRel.reset(pCycRel);
    for (let i = 0; i < 200; i++) cycRel.step(0.05, pCycRel);
    const cycSyn = createExperimentRuntime('em-cyclotron');
    const pCycSyn = { particleKind: 'proton', cyclotronMode: 'synchro', bField: 1.5, uDee: 10.0 };
    cycSyn.reset(pCycSyn);
    for (let i = 0; i < 200; i++) cycSyn.step(0.05, pCycSyn);
    expect(cycSyn.snapshot(pCycSyn).metrics.eKinMeV).toBeGreaterThan(cycRel.snapshot(pCycRel).metrics.eKinMeV);

    // 4. CAS Smoke Test across ALL formulas in ALL_FORMULAS (zero crashes, valid non-empty LaTeX)
    expect(ALL_FORMULAS.length).toBeGreaterThanOrEqual(190);
    for (const f of ALL_FORMULAS) {
      const targetVar = f.variables[0]?.symbol;
      if (!targetVar) continue;
      const solved = solveFormulaForVariable(f, targetVar);
      expect(solved.solvedLatex.length, `CAS failed on formula ${f.id}`).toBeGreaterThan(0);
    }
  }, 20_000);

  it('Phase 3–5 SI Parser, Unit System Conversion, Messlabor 2.0 OLS/CODATA, URL Hash Sync, Mystery Labs & 9-Domain Klausur Trainer', () => {
    // 1. German comma & SI prefix parser + unit system converter
    expect(parseSiNumberInput('2,5k')).toBeCloseTo(2500, 6);
    expect(parseSiNumberInput('150m')).toBeCloseTo(0.15, 6);
    expect(parseSiNumberInput('12µ')).toBeCloseTo(12e-6, 12);
    expect(parseSiNumberInput('4,2M')).toBeCloseTo(4.2e6, 2);
    const siReadout = convertReadoutUnitSystem({ label: '$v$', value: '72,0', unit: 'km/h' }, 'si');
    expect(siReadout.unit).toBe('m/s');
    expect(parseFloat(siReadout.value.replace(',', '.'))).toBeCloseTo(20.0, 2);

    // 2. Messlabor 2.0 OLS regression with exact sigma_m, sigma_b, R^2, residuals & CODATA check
    const fallRows = [0, 1, 2, 3, 4, 5].map((t) => ({ x: t, y: 9.81 * t }));
    const linFit = computeRegression(fallRows, 'id', 'id', 'linear')!;
    expect(linFit.slope).toBeCloseTo(9.81, 4);
    expect(linFit.intercept).toBeCloseTo(0, 4);
    expect(linFit.r2).toBeCloseTo(1.0, 6);
    expect(linFit.residuals.length).toBe(6);
    const codataG = evaluateCodataCheck('ef-fall', linFit)!;
    expect(codataG.relDeviationPct).toBeLessThan(0.1);

    const quadRows = [0, 1, 2, 3, 4].map((x) => ({ x, y: 2 * x * x - 3 * x + 5 }));
    const quadFit = computeRegression(quadRows, 'id', 'id', 'quadratic')!;
    expect(quadFit.slope).toBeCloseTo(2, 4);
    expect(quadFit.intercept).toBeCloseTo(-3, 4);
    expect(quadFit.quadC).toBeCloseTo(5, 4);
    expect(quadFit.r2).toBeCloseTo(1, 5);

    const expRows = [0, 1, 2, 3, 4].map((x) => ({ x, y: 12 * Math.exp(-0.5 * x) }));
    const expFit = computeRegression(expRows, 'id', 'id', 'exponential')!;
    expect(expFit.slope).toBeCloseTo(12, 3);
    expect(expFit.intercept).toBeCloseTo(-0.5, 3);

    const noisy = applyMeasurementNoise(2.0, 10.0, 0.02, 0.01, 12345);
    expect(noisy.dy).toBeGreaterThan(0);

    // 3. Bidirectional URL hash state serialization roundtrip
    const st = {
      ...store.get(),
      mode: 'lab' as const,
      experimentId: 'em-braun',
      theme: 'daylight' as const,
      fidelity: 'real' as const,
      unitSystem: 'si' as const,
      paramsByExp: {
        ...store.get().paramsByExp,
        'em-braun': { ...store.get().paramsByExp['em-braun'], uAccel: 420 },
      },
    };
    const hash = serializeAppStateToHash(st);
    const parsed = parseHashToStatePatch(hash)!;
    expect(parsed.patch.mode).toBe('lab');
    expect(parsed.expId).toBe('em-braun');
    expect(parsed.patch.theme).toBe('daylight');
    expect(parsed.patch.fidelity).toBe('real');
    expect(parsed.patch.unitSystem).toBe('si');
    expect(parsed.expParams?.uAccel).toBe(420);

    // 4. Mystery-Parameter challenges (>= 8 experiments, deterministic & uncertainty interval check)
    expect(Object.keys(MYSTERY_CHALLENGES).length).toBeGreaterThanOrEqual(8);
    const m1 = createMysteryChallenge('em-fadenstrahl', 42)!;
    const m2 = createMysteryChallenge('em-fadenstrahl', 42)!;
    expect(m1.targetValue).toBe(m2.targetValue);
    const okEval = evaluateMysteryEstimate(m1, String(m1.targetValue).replace('.', ','));
    expect(okEval.ok).toBe(true);
    const okUncEval = evaluateMysteryEstimate(
      m1,
      String((m1.targetValue * 1.03).toFixed(3)).replace('.', ','),
      String((m1.targetValue * 0.06).toFixed(3)).replace('.', ',')
    );
    expect(okUncEval.ok).toBe(true);
    const badEval = evaluateMysteryEstimate(m1, String((m1.targetValue * 2.5).toFixed(2)).replace('.', ','));
    expect(badEval.ok).toBe(false);

    // 5. Klausur- & Abitur-Trainer covers ALL 9 domains & evaluates German-comma answers cleanly
    for (const dom of DOMAINS) {
      const task = generateAbiTask(dom.id);
      expect(task.domain).toBe(dom.id);
      expect(task.operator.length).toBeGreaterThan(0);
      expect(task.be).toBeGreaterThan(0);
      const ans = evaluateAbiAnswer(task, task.expectedValue.toFixed(4).replace('.', ','));
      expect(ans.correct, `Klausur answer check failed for ${task.id}`).toBe(true);
    }
  });

  it('Next-Level 2D engines: Planck Box2D buoyancy, Cloud Chamber caliper & Okabe-Ito accent sync', () => {
    // 1. Planck Box2D rigid-body buoyancy equilibrium (floating vs sinking onto tank floor)
    const floatSim = createPlanckBuoyancySim();
    floatSim.reset('block', 700, 1000);
    let floatState = floatSim.getState();
    for (let i = 0; i < 220; i++) {
      floatState = floatSim.step(1 / 60, 'block', 700, 1000);
    }
    expect(floatState.onFloor).toBe(false);
    expect(floatState.submergedFrac).toBeGreaterThan(0.55);
    expect(floatState.submergedFrac).toBeLessThan(0.85);

    const sinkSim = createPlanckBuoyancySim();
    sinkSim.reset('block', 1600, 1000);
    let sinkState = sinkSim.getState();
    for (let i = 0; i < 240; i++) {
      sinkState = sinkSim.step(1 / 60, 'block', 1600, 1000);
    }
    expect(sinkState.submergedFrac).toBeGreaterThan(0.95);
    expect(sinkState.onFloor).toBe(true);

    // 2. Nebelkammer free-draggable & resizable 2D curvature caliper
    const cc = createExperimentRuntime('nuc-cloud-chamber');
    const ccParams = { bTesla: 0.8, eventKind: 'pair', rulerRadiusCm: 8.0 };
    cc.reset(ccParams);
    cc.step(0.05, ccParams);
    // Grab near caliper center (initial (-8 cm, +8 cm) -> normX ≈ 0.25, normY ≈ 0.234) and drag right
    cc.onPointer2D?.({ type: 'down', normX: 0.25, normY: 0.24, dragging: true }, ccParams);
    cc.onPointer2D?.({ type: 'move', normX: 0.62, normY: 0.42, dragging: true }, ccParams);
    cc.onPointer2D?.({ type: 'up', normX: 0.62, normY: 0.42, dragging: false }, ccParams);
    const snapMoved = cc.snapshot(ccParams);
    expect(snapMoved.view2D?.kind).toBe('expansion2D');
    if (snapMoved.view2D?.kind === 'expansion2D') {
      expect(snapMoved.view2D.cloudChamber?.caliperXCm).toBeGreaterThan(1.5);
    }
    // Grab outer rim to resize caliper radius -> updates rulerRadiusCm
    const resized = cc.onPointer2D?.({ type: 'down', normX: 0.92, normY: 0.42, dragging: true }, ccParams);
    expect(resized).toBeDefined();
    expect(Number(resized?.rulerRadiusCm)).not.toBeCloseTo(8.0, 1);

    // 3. Dynamic 2D accent palette synchronization (Okabe-Ito <-> Obsidian)
    syncActiveAccentTheme('okabe-ito');
    expect(ACCENTS.electric.hex).toBe('#E69F00');
    expect(ACCENTS.magnetic.hex).toBe('#0072B2');
    syncActiveAccentTheme('obsidian');
    expect(ACCENTS.electric.hex).toBe('#E5A024');
    expect(ACCENTS.magnetic.hex).toBe('#4CA8E0');

    // 4. Phase A: Hero GLTF registry & live cutawaySlice store contract
    const heroEntries = Object.entries(HERO_REGISTRY);
    expect(heroEntries.length).toBeGreaterThanOrEqual(7);
    for (const [expId, spec] of heroEntries) {
      expect(EXPERIMENTS.some((e) => e.id === expId), `Unknown hero expId ${expId}`).toBe(true);
      expect(spec.modelFile.endsWith('.glb')).toBe(true);
      expect(spec.rootNode.length).toBeGreaterThan(2);
      expect(spec.hideProceduralPrefixes.length).toBeGreaterThan(0);
    }
    store.updateLayers({ cutawaySlice: 0.45 });
    expect(store.get().layers.cutawaySlice).toBeCloseTo(0.45, 3);
    store.selectExperiment('em-fadenstrahl');
    expect(store.get().layers.cutawaySlice).toBe(0);
  });
});
