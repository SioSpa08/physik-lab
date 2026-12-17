import { buildTrainVoxelMask, Lbm3DSolver, type TrainShapeId } from '../cfd/lbm3d';
import { CONST } from '../constants';
import { rk45Integrate } from '../integrators/rk45';
import { createPlanckBuoyancySim } from './planck2dLab';
import type {
  ExperimentRuntime,
  ExperimentSnapshot,
  ParamValues,
  SceneBody3D,
  Trail3D,
  Vec3,
} from './types';

function num(p: ParamValues, key: string, fallback: number): number {
  const v = p[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}
function str(p: ParamValues, key: string, fallback: string): string {
  const v = p[key];
  return typeof v === 'string' ? v : fallback;
}
function bool(p: ParamValues, key: string, fallback: boolean): boolean {
  const v = p[key];
  return typeof v === 'boolean' ? v : fallback;
}

const ANCHOR_2D = (id: string): SceneBody3D[] => [
  { id: `${id}-2d-anchor`, kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' },
];

// ============================================================================
// 10. STRÖMUNGSMECHANIK & HYDRODYNAMIK (+4):
//     fluid-venturi, fluid-reynolds, fluid-archimedes, fluid-magnus
// ============================================================================

/** 10.1 Bernoulli & Venturi-Rohr (2D-Präzision + ziehbare Verengung d2!) */
export function createVenturiRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const d1Cm = Math.max(8, Math.min(20, num(params, 'd1Cm', 12)));
    const d2Cm = Math.max(3, Math.min(d1Cm - 0.5, num(params, 'd2Cm', 6)));
    const flowLps = Math.max(2, Math.min(45, num(params, 'flowLps', 16)));
    const p1Kpa = Math.max(105, Math.min(250, num(params, 'p1Kpa', 140)));
    const rho = 1000; // water kg/m^3

    const qM3s = flowLps / 1000;
    const a1 = Math.PI * Math.pow(d1Cm / 200, 2);
    const a2 = Math.PI * Math.pow(d2Cm / 200, 2);
    const v1Ms = qM3s / a1;
    const v2Ms = qM3s / a2;
    // Exact Bernoulli: p1 + 0.5*rho*v1^2 = p2 + 0.5*rho*v2^2
    const deltaPKpa = (0.5 * rho * (v2Ms * v2Ms - v1Ms * v1Ms)) / 1000;
    const p2Kpa = Math.max(2.3, p1Kpa - deltaPKpa);
    const cavitation = p1Kpa - deltaPKpa <= 3.2; // water vapor pressure ~2.3 kPa at 20 °C!
    return { d1Cm, d2Cm, flowLps, v1Ms, v2Ms, p1Kpa, p2Kpa, deltaPKpa, cavitation };
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    onPointer2D(ev, params) {
      if ((ev.type === 'down' || ev.dragging) && ev.normX > 0.34 && ev.normX < 0.66) {
        const d1 = num(params, 'd1Cm', 12);
        const halfGap = Math.abs(ev.normY - 0.62);
        const d2 = Math.round(Math.max(3, Math.min(d1 - 1, halfGap * 48)) * 2) / 2;
        return { ...params, d2Cm: d2 };
      }
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const pCurve: Array<[number, number]> = [];
      for (let d = 3; d <= c.d1Cm; d += 0.5) {
        const a1 = Math.PI * Math.pow(c.d1Cm / 200, 2);
        const a2 = Math.PI * Math.pow(d / 200, 2);
        const v1 = (c.flowLps / 1000) / a1;
        const v2 = (c.flowLps / 1000) / a2;
        pCurve.push([d, Math.max(0, c.p1Kpa - 0.5 * (v2 * v2 - v1 * v1))]);
      }

      return {
        experimentId: 'fluid-venturi',
        time: t,
        bodies: ANCHOR_2D('fluid-venturi'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Venturi-Rohr 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'neck', label: 'Engstelle', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Rohrachse x', yAxis: 'Steigrohr-Druck p [kPa]' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: 'Ziehen an Engstelle (Mitte): Durchmesser d₂ direkt verengen/weiten',
        view2D: {
          kind: 'expansion2D',
          title: 'Bernoulli-Gleichung & Venturi-Rohr (Kontinuität, Steigrohre & Kavitation)',
          variant: 'venturi',
          venturi: { ...c, time: t },
        },
        statusBadge: c.cavitation
          ? { label: `KAVITATION! p₂ sinkt auf Dampfdruck (≤ 3 kPa)`, detail: `v₂ = ${c.v2Ms.toFixed(1).replace('.', ',')} m/s → Wasser siedet kalt in der Engstelle!`, tone: 'alert' }
          : { label: `Venturi-Druckabfall Δp = −${c.deltaPKpa.toFixed(1).replace('.', ',')} kPa`, detail: `v₁ = ${c.v1Ms.toFixed(2).replace('.', ',')} → v₂ = ${c.v2Ms.toFixed(2).replace('.', ',')} m/s (A₁v₁ = A₂v₂)`, tone: 'ok' },
        plot: {
          title: 'Statischer Druck p₂(d₂) in der Engstelle',
          xLabel: 'Engstellen-Durchmesser d₂ [cm]',
          yLabel: 'p₂ [kPa]',
          xMin: 3,
          xMax: c.d1Cm,
          yMin: 0,
          yMax: c.p1Kpa * 1.05,
          cursorX: c.d2Cm,
          series: [{ id: 'p2', label: 'p₂(d₂) [kPa]', accent: 'magnetic', points: pCurve }],
        },
        readouts: [
          { label: 'v₁ → v₂', value: `${c.v1Ms.toFixed(1).replace('.', ',')} → ${c.v2Ms.toFixed(1).replace('.', ',')}`, unit: 'm/s', accent: 'motion' },
          { label: 'p₁ → p₂', value: `${c.p1Kpa.toFixed(0)} → ${c.p2Kpa.toFixed(1).replace('.', ',')}`, unit: 'kPa', accent: 'magnetic' },
          { label: 'Δp_dyn', value: c.deltaPKpa.toFixed(1).replace('.', ','), unit: 'kPa', accent: 'electric' },
          { label: 'A₁ / A₂', value: Math.pow(c.d1Cm / c.d2Cm, 2).toFixed(2).replace('.', ','), unit: '×', accent: 'neutral' },
        ],
        causalStepIndex: c.cavitation ? 2 : 1,
        statusText: `A₁/A₂ = ${Math.pow(c.d1Cm / c.d2Cm, 2).toFixed(1).replace('.', ',')}× → v₂ = ${c.v2Ms.toFixed(2).replace('.', ',')} m/s, p₂ = ${c.p2Kpa.toFixed(1).replace('.', ',')} kPa`,
        metrics: { v1Ms: c.v1Ms, v2Ms: c.v2Ms, p2Kpa: c.p2Kpa, deltaPKpa: c.deltaPKpa, cavitation: c.cavitation ? 1 : 0 },
      };
    },
  };
}

/** 10.2 Laminar vs. Turbulent & Reynolds-Zahl (2D-Präzision Strömungskanal: Kugel, Zylinder, Platte, Tropfen) */
export function createReynoldsRuntime(): ExperimentRuntime {
  let t = 0;

  const CW_MAP = {
    plate: { lam: 1.35, turb: 1.17, critRe: 1500, label: 'Quergestellte Platte' },
    cylinder: { lam: 1.2, turb: 0.85, critRe: 200000, label: 'Kreiszylinder' },
    sphere: { lam: 0.47, turb: 0.2, critRe: 250000, label: 'Kugel (Drag Crisis)' },
    airfoil: { lam: 0.055, turb: 0.045, critRe: 350000, label: 'Tropfenprofil' },
  } as const;

  const calc = (params: ParamValues) => {
    const rawS = str(params, 'shape', 'sphere');
    const shape: 'sphere' | 'cylinder' | 'plate' | 'airfoil' =
      rawS === 'plate' || rawS === 'cylinder' || rawS === 'airfoil' ? rawS : 'sphere';
    const vMs = Math.max(0.5, Math.min(45, num(params, 'vMs', 12)));
    const viscosityMul = Math.max(0.2, Math.min(50, num(params, 'viscosityMul', 1.0))); // 1 = air, 50 = oil-like
    const charLenM = 0.25;
    const nuAir = 1.5e-5; // m²/s
    const nu = nuAir * viscosityMul;
    const reNumber = (vMs * charLenM) / nu;
    const spec = CW_MAP[shape];
    const turbulent = reNumber > 2300;
    // Sphere / cylinder show famous drag crisis drop above critRe!
    const cw =
      reNumber < 200
        ? Math.min(3.5, spec.lam + 24 / Math.max(10, reNumber))
        : reNumber > spec.critRe
          ? spec.turb
          : spec.lam;
    const areaM2 = 0.05;
    const dragN = 0.5 * 1.225 * cw * areaM2 * vMs * vMs;
    return { shape, vMs, viscosityMul, reNumber, cw, dragN, turbulent, label: spec.label };
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      return {
        experimentId: 'fluid-reynolds',
        time: t,
        bodies: ANCHOR_2D('fluid-reynolds'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Strömungskanal 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'wake', label: 'Wirbelstraße', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Strömungsrichtung v', yAxis: 'Ablösewirbel / c_W' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: `Laminar vs. Turbulent & Reynolds-Zahl (${c.label})`,
          variant: 'reynolds',
          reynolds: {
            shape: c.shape,
            vMs: c.vMs,
            viscosityMul: c.viscosityMul,
            reNumber: c.reNumber,
            cw: c.cw,
            dragN: c.dragN,
            turbulent: c.turbulent,
            time: t,
          },
        },
        statusBadge: c.turbulent
          ? { label: `Turbulente Strömung (Re = ${c.reNumber.toExponential(1)})`, detail: `${c.label}: c_W = ${c.cw.toFixed(3).replace('.', ',')} · F_W = ${c.dragN.toFixed(2).replace('.', ',')} N`, tone: c.shape === 'plate' ? 'alert' : 'warn' }
          : { label: `Laminare Schichtenströmung (Re = ${c.reNumber.toFixed(0)} < 2300)`, detail: `Glatte Stromlinien ohne Wirbelstraße · c_W = ${c.cw.toFixed(2).replace('.', ',')}`, tone: 'ok' },
        plot: {
          title: 'c_W-Vergleich der 4 Grundformen (gleiche Querschnittsfläche A!)',
          xLabel: 'Körperform',
          yLabel: 'c_W',
          xMin: 0,
          xMax: 4,
          yMin: 0,
          yMax: 1.35,
          series: [],
          bars: [
            { label: 'Platte', value: 1.17, max: 1.3, accent: 'lorentz' },
            { label: 'Zylinder', value: 0.85, max: 1.3, accent: 'electric' },
            { label: 'Kugel', value: 0.47, max: 1.3, accent: 'magnetic' },
            { label: 'Tropfen', value: 0.05, max: 1.3, accent: 'motion' },
          ],
        },
        readouts: [
          { label: 'Re', value: c.reNumber >= 1e4 ? c.reNumber.toExponential(1) : c.reNumber.toFixed(0), unit: '', accent: c.turbulent ? 'lorentz' : 'motion' },
          { label: 'c_W', value: c.cw.toFixed(3).replace('.', ','), unit: '', accent: 'electric' },
          { label: 'F_W', value: c.dragN.toFixed(2).replace('.', ','), unit: 'N', accent: 'lorentz' },
          { label: 'Regime', value: c.turbulent ? 'Turbulent' : 'Laminar', unit: '', accent: 'magnetic' },
        ],
        causalStepIndex: c.turbulent ? 2 : 1,
        statusText: `${c.label}: Re = ${c.reNumber.toExponential(1)} → c_W = ${c.cw.toFixed(3).replace('.', ',')}, F_W = ${c.dragN.toFixed(2).replace('.', ',')} N`,
        metrics: { reNumber: c.reNumber, cw: c.cw, dragN: c.dragN, turbulent: c.turbulent ? 1 : 0 },
      };
    },
  };
}

/** 10.3 Archimedes, Auftrieb & U-Boot-Ballasttanks (2D Box2D/Planck-Starrkörper + Hydrostatik p = ρgh) */
export function createArchimedesRuntime(): ExperimentRuntime {
  let t = 0;
  let subDepthM = 12;
  let subVy = 0;
  const planckSim = createPlanckBuoyancySim();

  const calc = (params: ParamValues) => {
    const mode = str(params, 'mode', 'block') === 'submarine' ? 'submarine' : 'block';
    const bodyDensity = Math.max(200, Math.min(2800, num(params, 'bodyDensity', 700)));
    const fluidDensity = Math.max(700, Math.min(1300, num(params, 'fluidDensity', 1000))); // 1000 water, 1025 sea, 1240 dead sea
    const ballastPct = Math.max(0, Math.min(100, num(params, 'ballastPct', 50)));
    const volM3 = mode === 'submarine' ? 120 : 1.0;

    // Effective submarine density scales from 880 kg/m^3 (empty ballast) to 1160 kg/m^3 (full ballast)
    const rhoEff = mode === 'submarine' ? 880 + (ballastPct / 100) * 280 : bodyDensity;
    const ps = planckSim.getState();
    const submergedFrac =
      mode === 'block' && t > 0.02
        ? Math.max(0, Math.min(1, ps.submergedFrac))
        : Math.max(0, Math.min(1, rhoEff / fluidDensity));
    const fWeightKn = (rhoEff * volM3 * CONST.g) / 1000;
    const vDisplaced = mode === 'submarine' ? volM3 * (subDepthM > 0.5 ? 1 : submergedFrac) : volM3 * submergedFrac;
    const fBuoyKn = (fluidDensity * vDisplaced * CONST.g) / 1000;
    const depthM = mode === 'submarine' ? subDepthM : Math.max(0, -ps.yM + 0.5);
    const hydroPressBar = 1.013 + (fluidDensity * CONST.g * depthM) / 1e5;
    const state =
      Math.abs(rhoEff - fluidDensity) < 12
        ? 'neutral'
        : rhoEff < fluidDensity
          ? 'floating'
          : 'sinking';
    return { mode, bodyDensity, fluidDensity, ballastPct, rhoEff, volM3, submergedFrac, fWeightKn, fBuoyKn, depthM, hydroPressBar, state, ps } as const;
  };

  return {
    reset() {
      t = 0;
      subDepthM = 12;
      subVy = 0;
      planckSim.reset('block', 700, 1000);
    },
    step(dt, params) {
      t += dt;
      const c = calc(params);
      planckSim.step(dt, c.mode, c.rhoEff, c.fluidDensity);
      if (c.mode === 'submarine') {
        const netAcc = ((c.rhoEff - c.fluidDensity) / c.rhoEff) * CONST.g;
        subVy = (subVy + netAcc * dt * 2.5) * Math.exp(-1.4 * dt);
        subDepthM = Math.max(0, Math.min(60, subDepthM + subVy * dt * 4));
        if (subDepthM === 0 || subDepthM === 60) subVy = 0;
      }
    },
    onPointer2D(ev, params) {
      if (ev.type === 'down' || ev.dragging) {
        const mode = str(params, 'mode', 'block') === 'submarine' ? 'submarine' : 'block';
        planckSim.dragTo(ev.normX, ev.normY, ev.type === 'down');
        if (mode === 'submarine') {
          subDepthM = Math.max(0, Math.min(60, ((ev.normY - 0.34) / 0.54) * 60));
          subVy = 0;
        }
      }
      return undefined;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const pCurve: Array<[number, number]> = [];
      for (let d = 0; d <= 60; d += 5) {
        pCurve.push([d, 1.013 + (c.fluidDensity * CONST.g * d) / 1e5]);
      }

      return {
        experimentId: 'fluid-archimedes',
        time: t,
        bodies: ANCHOR_2D('fluid-archimedes'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Tauchbecken 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'sub', label: 'U-Boot', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Wasserbecken (Box2D)', yAxis: 'Tiefe h [m] · p(h)' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: 'Ziehen & Loslassen im Becken: Körper eintauchen, kippen oder fallen lassen (Box2D)',
        view2D: {
          kind: 'expansion2D',
          title: c.mode === 'submarine' ? 'U-Boot-Ballasttanks: Statisches Tauchen & Hydrostatischer Druck' : 'Archimedisches Prinzip: Box2D-Auftrieb, Eintauchtiefe & Metazentrum',
          variant: 'archimedes',
          archimedes: {
            mode: c.mode,
            bodyDensity: c.rhoEff,
            fluidDensity: c.fluidDensity,
            ballastPct: c.ballastPct,
            depthM: c.depthM,
            fBuoyKn: c.fBuoyKn,
            fWeightKn: c.fWeightKn,
            hydroPressBar: c.hydroPressBar,
            state: c.state,
            submergedFrac: c.submergedFrac,
            tiltRad: c.mode === 'submarine' ? Math.max(-0.28, Math.min(0.28, subVy * 0.045 + c.ps.angleRad * 0.3)) : c.ps.angleRad,
            xOffsetM: c.ps.xM,
            ySurfaceM: c.ps.yM,
            buoyancyOffsetX: c.ps.buoyancyOffsetX,
            splashEnergy: c.ps.splashEnergy,
            time: t,
          },
        },
        statusBadge:
          c.state === 'neutral'
            ? { label: `SCHWEBT! ρ_Körper ≈ ρ_Fluid (${c.fluidDensity} kg/m³)`, detail: `F_A = F_G = ${c.fBuoyKn.toFixed(1).replace('.', ',')} kN · Druck p = ${c.hydroPressBar.toFixed(2).replace('.', ',')} bar`, tone: 'ok' }
            : c.state === 'floating'
              ? { label: `Schwimmt (${(c.submergedFrac * 100).toFixed(0)} % eingetaucht)`, detail: `ρ_Körper = ${c.rhoEff.toFixed(0)} < ρ_Fluid = ${c.fluidDensity} kg/m³`, tone: 'ok' }
              : { label: `SINKT! F_G > F_A,max (${c.rhoEff.toFixed(0)} > ${c.fluidDensity} kg/m³)`, detail: `Tiefe ${c.depthM.toFixed(1).replace('.', ',')} m → p = ${c.hydroPressBar.toFixed(2).replace('.', ',')} bar`, tone: 'warn' },
        plot: {
          title: 'Hydrostatischer Gesamtdruck p(h) = p₀ + ρ·g·h',
          xLabel: 'Wassertiefe h [m]',
          yLabel: 'Druck p [bar]',
          xMin: 0,
          xMax: 60,
          yMin: 0,
          yMax: 8.5,
          cursorX: c.depthM,
          series: [{ id: 'ph', label: 'p(h) [bar]', accent: 'magnetic', points: pCurve }],
        },
        readouts: [
          { label: 'F_Auftrieb', value: c.fBuoyKn.toFixed(2).replace('.', ','), unit: 'kN', accent: 'magnetic' },
          { label: 'F_Gewicht', value: c.fWeightKn.toFixed(2).replace('.', ','), unit: 'kN', accent: 'neutral' },
          { label: 'p(h)', value: c.hydroPressBar.toFixed(2).replace('.', ','), unit: 'bar', accent: 'electric' },
          { label: 'ρ_eff', value: c.rhoEff.toFixed(0), unit: 'kg/m³', accent: 'motion' },
        ],
        causalStepIndex: c.state === 'neutral' ? 2 : 1,
        statusText: `ρ = ${c.rhoEff.toFixed(0)} vs. ${c.fluidDensity} kg/m³ → ${c.state === 'floating' ? 'Schwimmt' : c.state === 'neutral' ? 'Schwebt' : 'Sinkt'} (p = ${c.hydroPressBar.toFixed(2).replace('.', ',')} bar)`,
        metrics: { fBuoyKn: c.fBuoyKn, fWeightKn: c.fWeightKn, hydroPressBar: c.hydroPressBar, submergedFrac: c.submergedFrac },
      };
    },
  };
}

/** 10.4 Magnus-Effekt (HD-3D rotierender Ball / Flettner-Rotor mit gekrümmter Flugbahn + 2D-Schnitt) */
export function createMagnusRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const rawBody = str(params, 'bodyType', 'soccer');
    const bodyType: 'soccer' | 'tennis' | 'flettner' =
      rawBody === 'tennis' || rawBody === 'flettner' ? rawBody : 'soccer';
    const vMs = Math.max(8, Math.min(40, num(params, 'vMs', 24)));
    const spinRpm = Math.max(-1800, Math.min(1800, num(params, 'spinRpm', 750)));
    const radiusM = bodyType === 'tennis' ? 0.0335 : bodyType === 'flettner' ? 0.14 : 0.11;
    const massKg = bodyType === 'tennis' ? 0.058 : bodyType === 'flettner' ? 0.85 : 0.43;
    const rho = 1.225;
    const omega = (spinRpm * 2 * Math.PI) / 60;
    // Exact Magnus lift force F_M ∝ ω × v: with v = +x and ω = +y, ω × v = -z!
    const spinParam = (Math.abs(omega) * radiusM) / Math.max(1, vMs);
    const cL = bodyType === 'flettner' ? Math.min(1.8, 1.9 * spinParam) : Math.min(0.55, 0.85 * spinParam);
    const area = bodyType === 'flettner' ? 2 * radiusM * 0.42 : Math.PI * radiusM * radiusM;
    const fMagnusN = -Math.sign(spinRpm) * 0.5 * rho * area * vMs * vMs * cL;
    const flightTime = 22 / vMs; // 22 m free-kick distance
    const deflectM = 0.5 * (fMagnusN / massKg) * flightTime * flightTime;

    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 32; i++) {
      const f = i / 32;
      const x = f * 22;
      const dtF = f * flightTime;
      const z = 0.5 * (fMagnusN / massKg) * dtF * dtF;
      pts.push([x, z]);
    }
    return { bodyType, vMs, spinRpm, omega, fMagnusN, deflectM, flightTime, pts };
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      // Couple flight animation speed directly to vMs (real time scaled ~1.4x for clarity)
      const frac = (t / Math.max(0.45, c.flightTime * 1.45)) % 1;
      const ballX = -2.6 + frac * 5.2;
      const ballZ = Math.max(-2.1, Math.min(2.1, (c.deflectM / 4.5) * frac * frac * 1.8));
      // True parabolic vertical gravity trajectory: y = y0 + 4*h_max*f*(1-f)
      const ballY = 0.28 + 4 * 1.15 * frac * (1 - frac);
      // Positive Y rotation matches right-hand rule ω = +y when spinRpm > 0!
      const spinAngle = t * (c.spinRpm / 60) * 1.8;
      const ballR = c.bodyType === 'tennis' ? 0.15 : c.bodyType === 'flettner' ? 0.20 : 0.22;

      const bodies: SceneBody3D[] = [
        { id: 'mg-base', kind: 'box', position: [0, 0.04, 0], scale: [6.4, 0.08, 4.4], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'mg-line-start', kind: 'box', position: [-2.6, 0.085, 0], scale: [0.05, 0.01, 4.0], material: 'ceramicWhite', layer: 'measuring' },
        { id: 'mg-line-goal', kind: 'box', position: [2.6, 0.085, 0], scale: [0.05, 0.01, 4.0], material: 'ceramicWhite', layer: 'measuring' },
        { id: 'mg-post-l', kind: 'cylinder', position: [2.6, 0.85, -1.2], scale: [0.07, 1.6, 0.07], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'mg-post-r', kind: 'cylinder', position: [2.6, 0.85, 1.2], scale: [0.07, 1.6, 0.07], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'mg-crossbar', kind: 'cylinder', position: [2.6, 1.65, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.07, 2.48, 0.07], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'mg-wall-1', kind: 'cylinder', position: [-0.2, 0.72, -0.25], scale: [0.16, 1.32, 0.16], material: 'darkSteel', layer: 'apparatus' },
        { id: 'mg-wall-2', kind: 'cylinder', position: [-0.2, 0.72, 0.12], scale: [0.16, 1.32, 0.16], material: 'darkSteel', layer: 'apparatus' },
        { id: 'mg-wall-3', kind: 'cylinder', position: [-0.2, 0.72, 0.48], scale: [0.16, 1.32, 0.16], material: 'darkSteel', layer: 'apparatus' },
        // Spinning ball or Flettner rotor cylinder matching exact spinAngle!
        {
          id: 'mg-ball',
          kind: c.bodyType === 'flettner' ? 'cylinder' : 'sphere',
          position: [ballX, ballY, ballZ],
          rotation: [0, spinAngle, 0],
          scale: c.bodyType === 'flettner' ? [ballR, 0.56, ballR] : [ballR, ballR, ballR],
          material: c.bodyType === 'tennis' ? 'glow:motion' : c.bodyType === 'flettner' ? 'brushedAlu' : 'ceramicWhite',
          layer: 'apparatus',
        },
        { id: 'mg-ball-band', kind: 'torus', position: [ballX, ballY, ballZ], rotation: [Math.PI / 2, 0, 0], scale: [ballR * 1.01, ballR * 1.01, ballR * 1.01], material: 'enamelRed', layer: 'apparatus' },
        { id: 'mg-ball-dot', kind: 'sphere', position: [ballX + Math.cos(spinAngle) * ballR, ballY, ballZ - Math.sin(spinAngle) * ballR], scale: [0.05, 0.05, 0.05], material: 'glow:lorentz', layer: 'micro' },
        { id: 'mg-launcher', kind: 'cylinder', position: [-2.8, 0.28, 0], rotation: [0, 0, Math.PI / 2], scale: [0.22, 0.45, 0.22], material: 'brushedAlu', layer: 'apparatus' },
      ];

      const traj3d: Vec3[] = c.pts.map(([x, z], idx) => {
        const f = idx / (c.pts.length - 1);
        return [-2.6 + (x / 22) * 5.2, 0.28 + 4 * 1.15 * f * (1 - f), Math.max(-2.1, Math.min(2.1, (z / 4.5) * 1.8))];
      });
      const straightRef: Vec3[] = [];
      for (let i = 0; i <= 20; i++) {
        const f = i / 20;
        straightRef.push([-2.6 + f * 5.2, 0.28 + 4 * 1.15 * f * (1 - f), 0]);
      }

      const magnusTrails: Trail3D[] = [
        { id: 'mg-curve', points: traj3d, accent: 'lorentz', layer: 'trajectory' },
        { id: 'mg-ref', points: straightRef, accent: 'neutral', layer: 'measuring' },
      ];
      const spinNorm = Math.max(-1, Math.min(1, c.spinRpm / 1800));
      for (let i = 0; i < 8; i++) {
        const zOff = -0.7 + (i / 7) * 1.4;
        const pts: Vec3[] = [];
        const coRot = zOff * spinNorm > 0;
        for (let s = 0; s <= 16; s++) {
          const x = ballX + 1.2 - (s / 16) * 2.4;
          const dx = x - ballX;
          const near = Math.exp(-(dx * dx) / 0.28);
          const zDeflect = zOff + Math.sign(zOff || 1) * near * (coRot ? 0.12 : 0.26) - (dx < 0 ? spinNorm * 0.22 * (-dx) : 0);
          pts.push([x, ballY + (i % 2 === 0 ? 0.08 : -0.08), zDeflect]);
        }
        magnusTrails.push({ id: `mg-stream-${i}`, points: pts, accent: coRot ? 'electron' : 'electric', layer: 'fieldVectors' });
        for (let k = 0; k < 2; k++) {
          const u = (t * (coRot ? 1.35 : 0.85) + i * 0.23 + k * 0.5) % 1;
          const x = ballX + 1.2 - u * 2.4;
          const dx = x - ballX;
          const near = Math.exp(-(dx * dx) / 0.28);
          const zDeflect = zOff + Math.sign(zOff || 1) * near * (coRot ? 0.12 : 0.26) - (dx < 0 ? spinNorm * 0.22 * (-dx) : 0);
          bodies.push({
            id: `mg-flow-${i}-${k}`,
            kind: 'cylinder',
            position: [x, ballY + (i % 2 === 0 ? 0.08 : -0.08), zDeflect],
            rotation: [0, 0, Math.PI / 2],
            scale: [0.018, 0.2, 0.018],
            material: coRot ? 'glow:electron' : 'glow:electric',
            layer: 'fieldVectors',
          });
        }
      }

      return {
        experimentId: 'fluid-magnus',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-mg-v', origin: [ballX, ballY, ballZ], dir: [1, 0, 0], length: 0.85, accent: 'motion', label: '\\vec{v}', layer: 'kinematicVectors' },
          { id: 'vec-mg-w', origin: [ballX, ballY, ballZ], dir: [0, c.spinRpm >= 0 ? 1 : -1, 0], length: Math.max(0.2, Math.abs(c.spinRpm) / 1800 * 0.9), accent: 'magnetic', label: '\\vec{\\omega}', layer: 'kinematicVectors' },
          { id: 'vec-mg-fm', origin: [ballX, ballY, ballZ], dir: [0, 0, c.fMagnusN >= 0 ? 1 : -1], length: Math.max(0.15, Math.abs(c.fMagnusN) * 0.28), accent: 'lorentz', label: '\\vec{F}_{\\text{Magnus}}', layer: 'forceVectors', formula: '\\vec{F}_{\\text{M}} \\propto \\vec{\\omega} \\times \\vec{v}', magnitudeText: `${Math.abs(c.fMagnusN).toFixed(2).replace('.', ',')} N` },
        ],
        trails: magnusTrails,
        cameraPresets: [
          { id: 'overview', label: 'Bananenflanke 3D', position: [-3.8, 2.5, 3.6], target: [0.3, 0.9, 0] },
          { id: 'top', label: 'Draufsicht (Krümmung)', position: [0, 6.2, 0.05], target: [0, 0.6, 0] },
          { id: 'behind', label: 'Schützen-Perspektive', position: [-4.6, 1.35, 0.05], target: [2.6, 1.0, 0] },
        ],
        annotations: [
          { id: 'ann-mg-ber', position: [ballX, ballY + 0.45, ballZ], title: 'Druckdifferenz (Bernoulli)', detail: 'Auf der mitdrehenden Seite strömt Luft schneller → Unterdruck zieht den Ball seitlich aus der Bahn!' },
        ],
        coordinateLegend: { xAxis: '+x: Flugrichtung (22 m)', yAxis: '+y: Höhe', zAxis: '+z: Seitliche Ablenkung' },
        view2D: {
          kind: 'expansion2D',
          title: 'Magnus-Effekt: Rotierende Grenzschicht, Druckdifferenz & Kurvenflugbahn',
          variant: 'magnus2d',
          magnus2d: { ...c, time: t },
        },
        statusBadge: {
          label: `Seitliche Ablenkung Δz = ${c.deflectM >= 0 ? '+' : ''}${c.deflectM.toFixed(2).replace('.', ',')} m auf 22 m`,
          detail: `Magnuskraft F_M = ${Math.abs(c.fMagnusN).toFixed(2).replace('.', ',')} N (${c.spinRpm} min⁻¹)`,
          tone: Math.abs(c.deflectM) > 0.8 ? 'ok' : 'neutral',
        },
        plot: {
          title: 'Seitliche Bahnkurve z(x) auf 22 m Distanz',
          xLabel: 'Distanz x [m]',
          yLabel: 'Ablenkung z [m]',
          xMin: 0,
          xMax: 22,
          yMin: -4.5,
          yMax: 4.5,
          series: [{ id: 'zx', label: 'Flugbahn z(x)', accent: 'lorentz', points: c.pts }],
        },
        readouts: [
          { label: 'F_Magnus', value: Math.abs(c.fMagnusN).toFixed(2).replace('.', ','), unit: 'N', accent: 'lorentz' },
          { label: 'Δz (22 m)', value: c.deflectM.toFixed(2).replace('.', ','), unit: 'm', accent: 'electric' },
          { label: 'Spin n', value: c.spinRpm.toFixed(0), unit: 'min⁻¹', accent: 'magnetic' },
          { label: 'v₀', value: c.vMs.toFixed(0), unit: 'm/s', accent: 'motion' },
        ],
        causalStepIndex: Math.abs(c.spinRpm) > 200 ? 2 : 1,
        statusText: `v = ${c.vMs} m/s, Spin ${c.spinRpm} min⁻¹ → F_M = ${Math.abs(c.fMagnusN).toFixed(2).replace('.', ',')} N, Ablenkung ${c.deflectM.toFixed(2).replace('.', ',')} m`,
        metrics: { fMagnusN: c.fMagnusN, deflectM: c.deflectM },
      };
    },
  };
}

// ============================================================================
// 11. HALBLEITER, ELEKTRONIK & SIGNALE (+4):
//     elec-pn-diode, elec-transistor, elec-nyquist, elec-pid
// ============================================================================

/** 11.1 p-n-Übergang, Diode, Kennlinie & Brückengleichrichter (2D-Präzision) */
export function createPnDiodeRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const mode: 'diode' | 'rectifier' = str(params, 'mode', 'diode') === 'rectifier' ? 'rectifier' : 'diode';
    const biasV = Math.max(-5.0, Math.min(1.2, num(params, 'biasV', 0.72)));
    const dopingRel = Math.max(0.4, Math.min(3.0, num(params, 'dopingRel', 1.0)));
    const capUf = Math.max(0, Math.min(2000, num(params, 'capUf', 470)));
    const uDiff = 0.7; // Si built-in potential ~0.7 V
    // Depletion width W ∝ sqrt((U_D - U) / N_doping)
    const depletionNm = Math.max(15, (420 / Math.sqrt(dopingRel)) * Math.sqrt(Math.max(0.02, uDiff - Math.min(0.68, biasV))));
    // Exact Shockley silicon diode equation calibrated to textbook 0.70 V knee with series resistance
    const uT = 0.02585; // thermal voltage kT/e at 300 K
    const evalSiCurrentMa = (u: number): number => {
      if (u <= 0) return -0.001;
      const iRaw = 1e-7 * (Math.exp(Math.min(34, u / (1.5 * uT))) - 1);
      return Math.min(180, iRaw / (1 + iRaw * 0.006));
    };
    const currentMa = evalSiCurrentMa(biasV);
    const conducting = biasV >= 0.62;
    // Full-wave bridge rectifier (100 Hz ripple) with load R = 200 Ohm: ΔU_Brumm ≈ I_load / (2*f*C)
    const uPeak = 12 - 1.4; // 12 V AC minus 2*0.7 V diode drops
    const iLoadA = uPeak / 200;
    const rippleV = capUf < 5 ? uPeak : Math.min(uPeak, iLoadA / (100 * capUf * 1e-6));
    return { mode, biasV, dopingRel, capUf, depletionNm, currentMa, rippleV, conducting, evalSiCurrentMa };
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const ivCurve: Array<[number, number]> = [];
      for (let i = 0; i <= 60; i++) {
        const u = -2.0 + (i / 60) * 3.1;
        ivCurve.push([u, u <= 0 ? 0 : Math.min(150, c.evalSiCurrentMa(u))]);
      }

      return {
        experimentId: 'elec-pn-diode',
        time: t,
        bodies: ANCHOR_2D('elec-pn-diode'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'p-n-Übergang 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'rect', label: 'Gleichrichter', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'p-Zone | Sperrschicht | n-Zone', yAxis: 'Kennlinie I(U)' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: c.mode === 'rectifier' ? 'Graetz-Brückengleichrichter & Glättungskondensator' : 'p-n-Übergang: Sperrschicht, Diffusion & Shockley-Kennlinie (Si)',
          variant: 'pnDiode',
          pnDiode: { ...c, time: t },
        },
        statusBadge:
          c.mode === 'rectifier'
            ? { label: c.capUf < 20 ? 'Pulsierende Gleichspannung (ohne Glättung)' : `Geglättet! Restwelligkeit ΔU = ${c.rippleV.toFixed(2).replace('.', ',')} V`, detail: `C = ${c.capUf} µF · 2×0,7 V Dioden-Spannungsabfall`, tone: c.rippleV < 1.2 ? 'ok' : 'warn' }
            : c.conducting
              ? { label: `Durchlassrichtung! U = +${c.biasV.toFixed(2).replace('.', ',')} V > 0,7 V`, detail: `Sperrschicht abgebaut (${c.depletionNm.toFixed(0)} nm) → I = ${c.currentMa.toFixed(1).replace('.', ',')} mA`, tone: 'ok' }
              : { label: c.biasV < 0 ? `Sperrrichtung (U = ${c.biasV.toFixed(2).replace('.', ',')} V)` : `Unterhalb Schwellenspannung (0,7 V)`, detail: `Breite Raumladungszone: ${c.depletionNm.toFixed(0)} nm · I ≈ 0 mA`, tone: 'neutral' },
        plot: {
          title: 'Dioden-Kennlinie I(U) nach Shockley (Silizium)',
          xLabel: 'Spannung U [V]',
          yLabel: 'Strom I [mA]',
          xMin: -2.0,
          xMax: 1.15,
          yMin: -5,
          yMax: 155,
          cursorX: Math.max(-2, Math.min(1.15, c.biasV)),
          series: [{ id: 'iv', label: 'I(U) [mA]', accent: 'electric', points: ivCurve }],
        },
        readouts: [
          { label: 'U_Diode', value: c.biasV.toFixed(2).replace('.', ','), unit: 'V', accent: 'electric' },
          { label: 'I_Diode', value: c.currentMa.toFixed(1).replace('.', ','), unit: 'mA', accent: 'motion' },
          { label: 'Sperrschicht', value: c.depletionNm.toFixed(0), unit: 'nm', accent: 'magnetic' },
          { label: 'ΔU_Brumm', value: c.rippleV.toFixed(2).replace('.', ','), unit: 'V', accent: 'lorentz' },
        ],
        causalStepIndex: c.conducting ? 2 : 1,
        statusText: c.mode === 'rectifier' ? `Gleichrichter mit C = ${c.capUf} µF → Restwelligkeit ${c.rippleV.toFixed(2).replace('.', ',')} V` : `U = ${c.biasV.toFixed(2).replace('.', ',')} V → Sperrschicht ${c.depletionNm.toFixed(0)} nm, I = ${c.currentMa.toFixed(1).replace('.', ',')} mA`,
        metrics: { currentMa: c.currentMa, depletionNm: c.depletionNm, rippleV: c.rippleV, conducting: c.conducting ? 1 : 0 },
      };
    },
  };
}

/** 11.2 Transistor (MOSFET) als Schalter, Verstärker & NAND-Logikgatter (2D-Präzision) */
export function createTransistorRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const mode = str(params, 'mode', 'amp') === 'nand' ? 'nand' : 'amp';
    const vGateV = Math.max(0, Math.min(5.0, num(params, 'vGateV', 2.6)));
    const rLoadOhm = Math.max(100, Math.min(2000, num(params, 'rLoadOhm', 500)));
    const vSupplyV = 5.0;
    const vInA = bool(params, 'vInA', true);
    const vInB = bool(params, 'vInB', false);

    // n-MOSFET model: V_th = 1.4 V, k = 12 mA/V^2
    const vTh = 1.4;
    const kMa = 12;
    let iDrainMa = 0;
    let vOutV = vSupplyV;
    let region: 'cutoff' | 'active' | 'saturation' = 'cutoff';

    if (vGateV <= vTh) {
      region = 'cutoff';
      iDrainMa = 0;
      vOutV = vSupplyV;
    } else {
      const iSatMa = 0.5 * kMa * Math.pow(vGateV - vTh, 2);
      const iMaxMa = (vSupplyV / rLoadOhm) * 1000;
      if (iSatMa >= iMaxMa * 0.92) {
        region = 'saturation';
        iDrainMa = iMaxMa * 0.96;
        vOutV = Math.max(0.18, vSupplyV - (iDrainMa / 1000) * rLoadOhm);
      } else {
        region = 'active';
        iDrainMa = iSatMa;
        vOutV = vSupplyV - (iDrainMa / 1000) * rLoadOhm;
      }
    }
    const gm = vGateV > vTh ? kMa * (vGateV - vTh) * 1e-3 : 0; // S
    const gain = region === 'active' ? gm * rLoadOhm : 0;
    const nandOut = !(vInA && vInB);
    return { mode, vGateV, vInA, vInB, rLoadOhm, vSupplyV, iDrainMa, vOutV, gain, region, nandOut } as const;
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const transCurve: Array<[number, number]> = [];
      for (let i = 0; i <= 40; i++) {
        const vg = (i / 40) * 5;
        const iSat = vg <= 1.4 ? 0 : 0.5 * 12 * Math.pow(vg - 1.4, 2);
        const iMax = (5 / c.rLoadOhm) * 1000;
        const iD = Math.min(iMax * 0.96, iSat);
        transCurve.push([vg, Math.max(0.18, 5 - (iD / 1000) * c.rLoadOhm)]);
      }

      return {
        experimentId: 'elec-transistor',
        time: t,
        bodies: ANCHOR_2D('elec-transistor'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Transistor & Logik 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'nand', label: 'NAND-Gatter', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Gate-Spannung U_GS [V]', yAxis: 'Ausgang U_DS [V]' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: c.mode === 'nand' ? 'CMOS / NMOS NAND-Logikgatter (Vom Transistor zum Prozessor!)' : 'n-MOSFET: Kennlinienfeld, Arbeitspunkt & Spannungsverstärkung',
          variant: 'transistor',
          transistor: { ...c, time: t },
        },
        statusBadge:
          c.mode === 'nand'
            ? { label: `NAND(${c.vInA ? '1' : '0'}, ${c.vInB ? '1' : '0'}) = ${c.nandOut ? '1 (HIGH +5 V)' : '0 (LOW 0 V)'}`, detail: 'Nur wenn beide Transistoren A und B leiten, wird Ausgang Y auf Masse gezogen!', tone: c.nandOut ? 'ok' : 'warn' }
            : {
                label: c.region === 'cutoff' ? 'Sperrbereich (AUS · U_GS < 1,4 V)' : c.region === 'active' ? `Sättigungsbereich (Verstärker · |V_u| = ${c.gain.toFixed(1).replace('.', ',')}×)` : 'Triodenbereich (Schalter EIN · U_DS ≈ 0,2 V)',
                detail: `I_D = ${c.iDrainMa.toFixed(1).replace('.', ',')} mA · U_out = ${c.vOutV.toFixed(2).replace('.', ',')} V`,
                tone: c.region === 'active' ? 'ok' : 'neutral',
              },
        plot: {
          title: 'Übertragungskennlinie U_out(U_GS) der Inverter-/Verstärkerstufe',
          xLabel: 'U_GS [V]',
          yLabel: 'U_out [V]',
          xMin: 0,
          xMax: 5,
          yMin: 0,
          yMax: 5.4,
          cursorX: c.vGateV,
          series: [{ id: 'vtc', label: 'U_out(U_GS)', accent: 'electric', points: transCurve }],
        },
        readouts: [
          { label: 'U_GS', value: c.vGateV.toFixed(2).replace('.', ','), unit: 'V', accent: 'electric' },
          { label: 'U_out', value: c.vOutV.toFixed(2).replace('.', ','), unit: 'V', accent: 'magnetic' },
          { label: 'I_Drain', value: c.iDrainMa.toFixed(1).replace('.', ','), unit: 'mA', accent: 'motion' },
          { label: c.mode === 'nand' ? 'NAND Y' : 'Verstärkung', value: c.mode === 'nand' ? (c.nandOut ? '1' : '0') : `${c.gain.toFixed(1).replace('.', ',')}×`, unit: '', accent: 'lorentz' },
        ],
        causalStepIndex: c.mode === 'nand' ? 2 : c.region === 'active' ? 2 : 1,
        statusText: c.mode === 'nand' ? `A=${c.vInA ? 1 : 0}, B=${c.vInB ? 1 : 0} → NAND = ${c.nandOut ? 1 : 0}` : `MOSFET (${c.region === 'cutoff' ? 'Sperrbereich' : c.region === 'active' ? 'Sättigungsbereich' : 'Triodenbereich'}): U_GS = ${c.vGateV.toFixed(2).replace('.', ',')} V → U_out = ${c.vOutV.toFixed(2).replace('.', ',')} V`,
        metrics: { vOutV: c.vOutV, iDrainMa: c.iDrainMa, gain: c.gain, nandOut: c.nandOut ? 1 : 0 },
      };
    },
  };
}

/** 11.3 Abtasttheorem (Nyquist-Shannon) & Aliasing (2D-Präzision Signal-Rekonstruktion) */
export function createNyquistRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const fSigHz = Math.max(1, Math.min(20, num(params, 'fSigHz', 7)));
    const fSampleHz = Math.max(2, Math.min(40, num(params, 'fSampleHz', 10)));
    const fNyquist = fSampleHz / 2;
    const aliased = fSampleHz <= 2 * fSigHz;
    // Exact folded alias frequency: f_alias = |f_sig - round(f_sig / f_s) * f_s|
    const kNearest = Math.round(fSigHz / fSampleHz);
    const fAliasHz = Math.abs(fSigHz - kNearest * fSampleHz);
    return { fSigHz, fSampleHz, fNyquist, aliased, fAliasHz };
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const ptsOrig: Array<[number, number]> = [];
      const ptsAlias: Array<[number, number]> = [];
      for (let i = 0; i <= 100; i++) {
        const x = i / 100; // 1.0 s window
        ptsOrig.push([x, Math.sin(2 * Math.PI * c.fSigHz * x)]);
        const sign = Math.sin(2 * Math.PI * c.fSigHz * (1 / c.fSampleHz)) * Math.sin(2 * Math.PI * c.fAliasHz * (1 / c.fSampleHz)) >= 0 ? 1 : -1;
        ptsAlias.push([x, sign * Math.sin(2 * Math.PI * c.fAliasHz * x)]);
      }

      return {
        experimentId: 'elec-nyquist',
        time: t,
        bodies: ANCHOR_2D('elec-nyquist'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Abtast-Oszilloskop 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'alias', label: 'Aliasing', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Zeit t [s]', yAxis: 'Original vs. Alias-Signal' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'Nyquist-Shannon-Abtasttheorem & Aliasing (Scheinfrequenzen)',
          variant: 'nyquist',
          nyquist: { ...c, time: t },
        },
        statusBadge: c.aliased
          ? { label: `ALIASING! f_s = ${c.fSampleHz} Hz ≤ 2·f_Sig (${2 * c.fSigHz} Hz)`, detail: `Rekonstruierte Scheinfrequenz: f_Alias = ${c.fAliasHz.toFixed(1).replace('.', ',')} Hz statt ${c.fSigHz} Hz!`, tone: 'alert' }
          : { label: `Nyquist erfüllt! f_s = ${c.fSampleHz} Hz > 2·f_Sig (${2 * c.fSigHz} Hz)`, detail: 'Signal lässt sich verlustfrei aus den Abtastpunkten rekonstruieren!', tone: 'ok' },
        plot: {
          title: 'Original-Sinus vs. rekonstruiertes Signal (1 s Fenster)',
          xLabel: 't [s]',
          yLabel: 'Amplitude',
          xMin: 0,
          xMax: 1,
          yMin: -1.25,
          yMax: 1.25,
          series: [
            { id: 'orig', label: `Original (${c.fSigHz} Hz)`, accent: 'magnetic', points: ptsOrig },
            { id: 'alias', label: c.aliased ? `Alias (${c.fAliasHz.toFixed(1).replace('.', ',')} Hz)` : 'Rekonstruiert', accent: c.aliased ? 'lorentz' : 'motion', points: ptsAlias },
          ],
        },
        readouts: [
          { label: 'f_Signal', value: c.fSigHz.toFixed(1).replace('.', ','), unit: 'Hz', accent: 'magnetic' },
          { label: 'f_Abtast', value: c.fSampleHz.toFixed(1).replace('.', ','), unit: 'Hz', accent: 'electric' },
          { label: 'f_Nyquist', value: c.fNyquist.toFixed(1).replace('.', ','), unit: 'Hz', accent: 'neutral' },
          { label: 'f_Rekonstr.', value: (c.aliased ? c.fAliasHz : c.fSigHz).toFixed(1).replace('.', ','), unit: 'Hz', accent: c.aliased ? 'lorentz' : 'motion' },
        ],
        causalStepIndex: c.aliased ? 2 : 1,
        statusText: c.aliased ? `Unterabtastung: ${c.fSigHz} Hz @ ${c.fSampleHz} Hz → Scheinfrequenz ${c.fAliasHz.toFixed(1).replace('.', ',')} Hz` : `Korrekte Abtastung (${c.fSampleHz} Hz > 2·${c.fSigHz} Hz)`,
        metrics: { fAliasHz: c.fAliasHz, aliased: c.aliased ? 1 : 0, fNyquist: c.fNyquist },
      };
    },
  };
}

/** 11.4 PID-Regelkreis-Labor (2D-Präzision: Drohnen-Höhe & Ofen-Temperatur mit Live-Sprungantwort!) */
export function createPidLoopRuntime(): ExperimentRuntime {
  let t = 0;
  let value = 0;
  let vel = 0;
  let integral = 0;
  let peakVal = 0;
  let output = 0;
  let lastPlant = 'drone';
  let history: Array<[number, number]> = [[0, 0]];

  const resetState = (plant: string) => {
    lastPlant = plant;
    t = 0;
    value = plant === 'thermal' ? 20 : 0;
    vel = 0;
    integral = 0;
    peakVal = value;
    output = 0;
    history = [[0, value]];
  };

  return {
    reset(params) {
      resetState(str(params, 'plant', 'drone'));
    },
    step(dt, params) {
      const plant = str(params, 'plant', 'drone') === 'thermal' ? 'thermal' : 'drone';
      if (plant !== lastPlant) resetState(plant);
      const kp = Math.max(0, Math.min(12, num(params, 'kp', 3.2)));
      const ki = Math.max(0, Math.min(5, num(params, 'ki', 0.8)));
      const kd = Math.max(0, Math.min(6, num(params, 'kd', 2.4)));
      const setpoint = Math.max(2, Math.min(100, num(params, 'setpoint', plant === 'thermal' ? 60 : 10)));
      const sub = 6;
      const h = Math.min(0.05, dt) / sub;

      for (let i = 0; i < sub; i++) {
        const err = setpoint - value;
        integral = Math.max(-50, Math.min(50, integral + err * h));
        // Derivative-on-measurement (-vel) prevents artificial derivative kick when changing setpoint!
        const deriv = -vel;
        output = Math.max(-35, Math.min(45, kp * err + ki * integral + kd * deriv));

        if (plant === 'drone') {
          // 2nd-order drone vertical dynamics: m*y'' = F_thrust - m*g - c*y'
          const acc = output - 0.35 * vel - 2.0; // small constant gravity offset so I-term removes steady-state error!
          vel += acc * h;
          value = Math.max(0, value + vel * h);
        } else {
          // 2nd-order thermal lag (heater inertia + room cooling)
          const heatRate = Math.max(0, output) * 0.55 - 0.14 * (value - 20);
          vel += (heatRate - vel) * 2.5 * h;
          value = Math.max(10, value + vel * h);
        }
        peakVal = Math.max(peakVal, value);
        t += h;
      }

      if (history.length === 0 || t - history[history.length - 1][0] >= 0.06) {
        history.push([t, value]);
        if (history.length > 200) history.shift();
      }
    },
    snapshot(params): ExperimentSnapshot {
      const plant = str(params, 'plant', 'drone') === 'thermal' ? 'thermal' : 'drone';
      const kp = num(params, 'kp', 3.2);
      const ki = num(params, 'ki', 0.8);
      const kd = num(params, 'kd', 2.4);
      const setpoint = num(params, 'setpoint', plant === 'thermal' ? 60 : 10);
      const startVal = plant === 'thermal' ? 20 : 0;
      const overshootPct = Math.max(0, ((peakVal - setpoint) / Math.max(1, setpoint - startVal)) * 100);
      const settled = t > 1.8 && Math.abs(value - setpoint) < Math.max(0.3, setpoint * 0.03) && Math.abs(vel) < 0.35;
      const unit = plant === 'thermal' ? '°C' : 'm';

      return {
        experimentId: 'elec-pid',
        time: t,
        bodies: ANCHOR_2D('elec-pid'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'PID-Regelkreis 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'step', label: 'Sprungantwort', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Zeit t [s]', yAxis: plant === 'thermal' ? 'Temperatur [°C]' : 'Drohnenhöhe [m]' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: plant === 'thermal' ? 'PID-Regelkreis: Temperatur-Regelung (P-, I- & D-Anteil)' : 'PID-Regelkreis: Drohnen-Höhenstabilisierung (Überschwingen & Dämpfung)',
          variant: 'pidLoop',
          pidLoop: { plant, kp, ki, kd, setpoint, value, output, overshootPct, settled, history, time: t },
        },
        statusBadge: settled
          ? { label: `Eingeschwungen! Ist = ${value.toFixed(2).replace('.', ',')} ${unit} (Soll ${setpoint} ${unit})`, detail: `Überschwingen: ${overshootPct.toFixed(1).replace('.', ',')} %`, tone: 'ok' }
          : overshootPct > 25
            ? { label: `Starkes Überschwingen (+${overshootPct.toFixed(0)} %)!`, detail: 'D-Anteil K_d erhöhen (bremst) oder K_p senken!', tone: 'warn' }
            : { label: `Regelt ein… (Abweichung e = ${(setpoint - value).toFixed(2).replace('.', ',')} ${unit})`, detail: ki === 0 ? 'Ohne I-Anteil bleibt eine bleibende Regelabweichung!' : `u(t) = ${output.toFixed(1).replace('.', ',')}`, tone: 'neutral' },
        plot: {
          title: 'Sprungantwort Istwert y(t) vs. Sollwert w',
          xLabel: 't [s]',
          yLabel: plant === 'thermal' ? 'T [°C]' : 'Höhe y [m]',
          xMin: Math.max(0, t - 14),
          xMax: Math.max(14, t),
          yMin: 0,
          yMax: Math.max(setpoint * 1.45, peakVal * 1.1),
          series: [{ id: 'pid', label: 'Istwert y(t)', accent: 'motion', points: history }],
        },
        readouts: [
          { label: 'Istwert y', value: value.toFixed(2).replace('.', ','), unit, accent: 'motion' },
          { label: 'Sollwert w', value: setpoint.toFixed(1).replace('.', ','), unit, accent: 'electric' },
          { label: 'Regelfehler e', value: (setpoint - value).toFixed(2).replace('.', ','), unit, accent: 'lorentz' },
          { label: 'Überschw.', value: overshootPct.toFixed(1).replace('.', ','), unit: '%', accent: 'magnetic' },
        ],
        causalStepIndex: settled ? 2 : 1,
        statusText: `PID (K_p=${kp}, K_i=${ki}, K_d=${kd}): Ist = ${value.toFixed(2).replace('.', ',')} ${unit} (Soll ${setpoint} ${unit})`,
        metrics: { value, error: setpoint - value, overshootPct, settled: settled ? 1 : 0 },
      };
    },
  };
}

// ============================================================================
// 12. CROSS-DOMAIN CAPSTONE MISSIONS (+5):
//     cap-ligo, cap-aurora, cap-reentry, cap-cern-detector, cap-ev-powertrain
// ============================================================================

/** CAP 1: LIGO – Gravitationswellen-Detektor (Wellen + Astro + ART + Quanten, 2D-Präzision Split-View) */
export function createCapLigoRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const m1Solar = Math.max(5, Math.min(60, num(params, 'm1Solar', 36)));
    const m2Solar = Math.max(5, Math.min(60, num(params, 'm2Solar', 29)));
    const distMpc = Math.max(40, Math.min(1500, num(params, 'distMpc', 410))); // GW150914 = 36+29 M_sun @ 410 Mpc!
    // Chirp mass M_c = (m1*m2)^(3/5) / (m1+m2)^(1/5)
    const mChirp = Math.pow(m1Solar * m2Solar, 0.6) / Math.pow(m1Solar + m2Solar, 0.2);
    // Peak strain h ~ 1.0e-21 * (M_c / 28) * (410 / D_Mpc)
    const peakStrain1e21 = 1.05 * (mChirp / 28.1) * (410 / distMpc);
    const mergerFrac = (t * 0.16) % 1; // 0..0.82 inspiral -> 0.85 merger -> 1.0 ringdown
    // Instantaneous chirp frequency 35 Hz -> 250 Hz (scales inversely with total mass!)
    const fPeak = 250 * (65 / (m1Solar + m2Solar));
    const freqHz = mergerFrac < 0.85 ? 32 + (fPeak - 32) * Math.pow(mergerFrac / 0.85, 2.2) : fPeak * Math.exp(-(mergerFrac - 0.85) * 4);
    const env = mergerFrac < 0.85 ? 0.15 + 0.85 * Math.pow(mergerFrac / 0.85, 1.8) : Math.exp(-(mergerFrac - 0.85) * 18);
    const strain1e21 = peakStrain1e21 * env;
    // LIGO arm length L = 4000 m -> ΔL = h * L in femtometers (10^-15 m)!
    // 1e-21 * 4000 m = 4e-18 m = 0.004 fm (1/1000 of a proton diameter!)
    const deltaLFm = strain1e21 * 1e-21 * 4000 * 1e15;

    const chirpPts: Array<[number, number]> = [];
    for (let i = 0; i <= 140; i++) {
      const u = i / 140;
      const e = u < 0.85 ? 0.12 + 0.88 * Math.pow(u / 0.85, 2.1) : Math.exp(-(u - 0.85) * 20);
      const phase = u < 0.85 ? 42 * Math.pow(u / 0.85, 2.3) : 42 + (u - 0.85) * 115;
      chirpPts.push([u * 0.25, peakStrain1e21 * e * Math.sin(phase)]);
    }
    return { m1Solar, m2Solar, distMpc, mChirp, strain1e21, peakStrain1e21, deltaLFm, freqHz, mergerFrac, chirpPts };
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      return {
        experimentId: 'cap-ligo',
        time: t,
        bodies: ANCHOR_2D('cap-ligo'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'LIGO Split-View 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'chirp', label: 'Chirp', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'BH-Inspiral → 4-km-Arme → Chirp', yAxis: 'Raumzeit-Dehnung h [10⁻²¹]' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'LIGO-Gravitationswellen-Detektor: Schwarze Löcher & 4-km-Michelson-Interferometer',
          variant: 'capLigo',
          capLigo: {
            m1Solar: c.m1Solar,
            m2Solar: c.m2Solar,
            distMpc: c.distMpc,
            strain1e21: c.strain1e21,
            deltaLFm: c.deltaLFm,
            freqHz: c.freqHz,
            mergerFrac: c.mergerFrac,
            chirpPts: c.chirpPts,
            time: t,
          },
        },
        statusBadge: {
          label: `Spitzen-Dehnung h = ${c.peakStrain1e21.toFixed(2).replace('.', ',')} · 10⁻²¹ (ΔL = ${(c.peakStrain1e21 * 4e-3).toFixed(4).replace('.', ',')} fm)`,
          detail: `≈ 1/250 eines Protonendurchmessers über 4 km Armlänge · Chirp-Masse ${c.mChirp.toFixed(1).replace('.', ',')} M_☉`,
          tone: c.mergerFrac > 0.78 && c.mergerFrac < 0.9 ? 'alert' : 'ok',
        },
        plot: {
          title: 'Gravitationswellen-Chirp h(t) [10⁻²¹] (GW150914-Prinzip)',
          xLabel: 'Zeit t [s]',
          yLabel: 'Strain h [10⁻²¹]',
          xMin: 0,
          xMax: 0.25,
          yMin: -Math.max(1.5, c.peakStrain1e21 * 1.25),
          yMax: Math.max(1.5, c.peakStrain1e21 * 1.25),
          cursorX: c.mergerFrac * 0.25,
          series: [{ id: 'chirp', label: 'h(t) [10⁻²¹]', accent: 'electric', points: c.chirpPts }],
        },
        readouts: [
          { label: 'Strain h', value: `${c.strain1e21.toFixed(2).replace('.', ',')}·10⁻²¹`, unit: '', accent: 'electric' },
          { label: 'ΔL (4 km)', value: c.deltaLFm.toExponential(1), unit: 'fm', accent: 'lorentz' },
          { label: 'Chirp f', value: c.freqHz.toFixed(0), unit: 'Hz', accent: 'magnetic' },
          { label: 'M_Chirp', value: c.mChirp.toFixed(1).replace('.', ','), unit: 'M_☉', accent: 'motion' },
        ],
        causalStepIndex: c.mergerFrac > 0.7 ? 2 : 1,
        statusText: `${c.m1Solar}+${c.m2Solar} M_☉ @ ${c.distMpc} Mpc → h = ${c.peakStrain1e21.toFixed(2).replace('.', ',')}·10⁻²¹`,
        metrics: { peakStrain1e21: c.peakStrain1e21, deltaLFm: c.deltaLFm, freqHz: c.freqHz, mChirp: c.mChirp },
      };
    },
  };
}

/** CAP 2: Polarlichter (Aurora) & Erdmagnetfeld (HD-3D Erde + Dipolfeld + Spiralbahnen + 2D O₂/N₂-Spektrum!) */
export function createCapAuroraRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const solarWindKms = Math.max(300, Math.min(950, num(params, 'solarWindKms', 580)));
    const bzNt = Math.max(-25, Math.min(10, num(params, 'bzNt', -12))); // southward Bz drives reconnection!
    const altitudeKm = Math.max(90, Math.min(280, num(params, 'altitudeKm', 110)));
    const kpIndex = Math.min(9, Math.max(1, Math.round(1.5 + (solarWindKms - 300) / 140 + Math.max(0, -bzNt) * 0.24)));
    // Spectral lines by altitude:
    // 100–140 km: O2 green 557.7 nm + N2+ violet-blue 427.8 nm
    // > 180 km: O red 630.0 nm & 636.4 nm
    const linesNm =
      altitudeKm > 185
        ? [630.0, 636.4, 557.7]
        : altitudeKm < 105
          ? [427.8, 470.9, 557.7, 670.5]
          : [427.8, 557.7, 630.0];
    const stormLevel = kpIndex >= 7 ? 'G3–G5 Geomagnetischer Sturm (Aurora bis NRW sichtbar!)' : kpIndex >= 5 ? 'G1–G2 Sturm (Skandinavien / Norddeutschland)' : 'Ruhig (Polarkreis-Oval)';
    return { solarWindKms, bzNt, altitudeKm, kpIndex, linesNm, stormLevel };
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const earthY = 1.65;
      const earthR = 0.85;
      const dipoleTilt = 0.18; // ~10.3° geomagnetic dipole tilt relative to vertical!
      const cosT = Math.cos(dipoleTilt);
      const sinT = Math.sin(dipoleTilt);
      const tiltVec = (lx: number, ly: number, lz: number): Vec3 => [
        lx * cosT - ly * sinT,
        earthY + lx * sinT + ly * cosT,
        lz,
      ];
      const ovalR = 0.34 + (c.kpIndex / 9) * 0.28; // Stronger storm pushes Aurora oval equatorward!
      const ovalCap = Math.sqrt(Math.max(0.1, earthR * earthR - ovalR * ovalR)) + 0.05;
      const primaryNm = c.altitudeKm > 185 ? 630 : c.altitudeKm < 105 ? 428 : 558;

      const bodies: SceneBody3D[] = [
        { id: 'aur-base', kind: 'cylinder', position: [0, 0.06, 0], scale: [2.2, 0.12, 2.2], material: 'matteObsidian', layer: 'apparatus' },
        // Grounded pedestal from base top (0.12) directly into Earth south pole (earthY - earthR = 0.80)
        { id: 'aur-stand', kind: 'cylinder', position: [0, 0.46, 0], scale: [0.09, 0.68, 0.09], material: 'darkSteel', layer: 'apparatus' },
        { id: 'aur-earth', kind: 'sphere', position: [0, earthY, 0], rotation: [0, t * 0.25, dipoleTilt], scale: [earthR, earthR, earthR], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'aur-atmo', kind: 'sphere', position: [0, earthY, 0], scale: [earthR * 1.08, earthR * 1.08, earthR * 1.08], material: 'translucent:magnetic', opacity: 0.2, layer: 'housing' },
        // Glowing Northern & Southern Auroral Ovals tilted cleanly along geomagnetic dipole axis!
        { id: 'aur-oval-n', kind: 'torus', position: tiltVec(0, ovalCap, 0), rotation: [Math.PI / 2, -dipoleTilt, 0], scale: [ovalR, ovalR, 0.45], material: 'glow:motion', spectralNm: primaryNm, layer: 'micro' },
        { id: 'aur-oval-s', kind: 'torus', position: tiltVec(0, -ovalCap, 0), rotation: [Math.PI / 2, -dipoleTilt, 0], scale: [ovalR, ovalR, 0.45], material: 'glow:motion', spectralNm: primaryNm, layer: 'micro' },
        { id: 'aur-axis', kind: 'cylinder', position: [0, earthY, 0], rotation: [0, 0, dipoleTilt], scale: [0.04, earthR * 2.55, 0.04], material: 'brushedAlu', layer: 'measuring' },
      ];

      // 8 Dipole magnetic field lines (r = L * cos^2(lambda)) tilted with dipole axis!
      const trails: Trail3D[] = [];
      for (let k = 0; k < 8; k++) {
        const phi = (k * Math.PI) / 4;
        const pts: Vec3[] = [];
        for (let i = 0; i <= 28; i++) {
          const lam = -1.25 + (i / 28) * 2.5;
          const r = 2.35 * Math.cos(lam) * Math.cos(lam);
          pts.push(tiltVec(Math.cos(phi) * r * Math.cos(lam), r * Math.sin(lam), Math.sin(phi) * r * Math.cos(lam)));
        }
        trails.push({ id: `aur-dipole-${k}`, points: pts, accent: 'magnetic', layer: 'fieldVectors' });
      }

      // Spiraling electron/proton beam guided along tilted field line into northern polar cusp!
      const spiralPts: Vec3[] = [];
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const lam = -0.3 + u * 1.48;
        const rBase = 2.35 * Math.cos(lam) * Math.cos(lam);
        const gyr = 0.08 * (1 - u * 0.65);
        const ang = u * 26 - t * 8;
        spiralPts.push(tiltVec(rBase * Math.cos(lam) + Math.cos(ang) * gyr, rBase * Math.sin(lam), Math.sin(ang) * gyr));
      }
      trails.push({ id: 'aur-spiral', points: spiralPts, accent: 'electron', layer: 'trajectory' });

      // Animated solar wind particles arriving from -x
      for (let p = 0; p < 6; p++) {
        const ph = (t * (c.solarWindKms / 450) + p / 6) % 1;
        const x = -3.4 + ph * 2.2;
        const y = earthY + Math.sin(p * 1.7) * 0.7;
        const z = Math.cos(p * 2.3) * 0.6;
        bodies.push({
          id: `aur-sw-${p}`,
          kind: 'sphere',
          position: [x, y, z],
          scale: [0.065, 0.065, 0.065],
          material: p % 2 === 0 ? 'glow:electron' : 'glow:positive',
          layer: 'micro',
        });
      }

      // Altitude-dependent relative emission intensity of N₂⁺ (428 nm), atomic O (557.7 nm), atomic O (630 nm)
      const intN2 = Math.round(100 * Math.exp(-Math.pow((c.altitudeKm - 95) / 28, 2)));
      const intOGreen = Math.round(100 * Math.exp(-Math.pow((c.altitudeKm - 125) / 45, 2)));
      const intORed = Math.round(100 * Math.exp(-Math.pow((c.altitudeKm - 230) / 55, 2)));

      return {
        experimentId: 'cap-aurora',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-aur-sw', origin: [-3.2, earthY, 0], dir: [1, 0, 0], length: 0.9, accent: 'electric', label: '\\vec{v}_{\\text{Sonnenwind}}', layer: 'kinematicVectors', magnitudeText: `${c.solarWindKms} km/s` },
          { id: 'vec-aur-fl', origin: [1.65, earthY + 0.55, 0], dir: [-0.3, 0.9, 0.2], length: 0.65, accent: 'lorentz', label: '\\vec{F}_{\\text{L}}', layer: 'forceVectors', description: 'Die Lorentzkraft zwingt Sonnenwind-Teilchen auf Spiralbahnen entlang der Magnetfeldlinien zu den Polen.' },
        ],
        trails,
        cameraPresets: [
          { id: 'overview', label: 'Erdmagnetfeld & Aurora', position: [3.4, 2.8, 4.2], target: [0, earthY, 0] },
          { id: 'pole', label: 'Nordpol-Aurora-Oval', position: [0.4, 4.4, 1.8], target: [0, earthY + 0.7, 0] },
          { id: 'spiral', label: 'Magnetische Flasche', position: [2.6, 2.2, 2.2], target: [1.2, earthY + 0.4, 0] },
        ],
        annotations: [
          { id: 'ann-aur-n', position: tiltVec(0, earthR + 0.22, 0), title: `Aurora-Oval (${c.altitudeKm} km · ${primaryNm} nm)`, detail: 'Angeregte Sauerstoffatome (O) senden grünes (557,7 nm) oder rotes (630,0 nm) Licht aus; N₂⁺ leuchtet blau-violett (427,8 nm)!' },
        ],
        coordinateLegend: { xAxis: '+x: Sonnenwind →', yAxis: '+y: Erdachse (Dipol)', zAxis: '+z: Magnetosphäre' },
        view2D: {
          kind: 'expansion2D',
          title: 'Polarlichter (Aurora): Atomares O- & N₂⁺-Emissionsspektrum nach Atmosphärenhöhe',
          variant: 'capAurora2d',
          capAurora2d: { ...c },
        },
        statusBadge: {
          label: `Kp = ${c.kpIndex} · ${c.altitudeKm} km Höhe (${primaryNm} nm ${primaryNm === 558 ? 'O-Grün' : primaryNm === 630 ? 'O-Rot' : 'N₂⁺-Violett'})`,
          detail: c.stormLevel,
          tone: c.kpIndex >= 7 ? 'alert' : c.kpIndex >= 5 ? 'warn' : 'ok',
        },
        plot: {
          title: `Relative Emissionsintensität in ${c.altitudeKm} km Höhe [%]`,
          xLabel: 'Übergang',
          yLabel: 'Intensität [%]',
          xMin: 0,
          xMax: 4,
          yMin: 0,
          yMax: 105,
          series: [],
          bars: [
            { label: 'N₂⁺ 428 nm', value: intN2, max: 100, accent: 'magnetic' },
            { label: 'O 558 nm', value: intOGreen, max: 100, accent: 'motion' },
            { label: 'O 630 nm', value: intORed, max: 100, accent: 'lorentz' },
          ],
        },
        readouts: [
          { label: 'Kp-Index', value: `Kp ${c.kpIndex}`, unit: '/ 9', accent: c.kpIndex >= 6 ? 'lorentz' : 'motion' },
          { label: 'Sonnenwind', value: c.solarWindKms.toFixed(0), unit: 'km/s', accent: 'electric' },
          { label: 'Höhe', value: c.altitudeKm.toFixed(0), unit: 'km', accent: 'magnetic' },
          { label: 'Hauptlinie', value: primaryNm.toFixed(0), unit: 'nm', accent: 'motion' },
        ],
        causalStepIndex: c.kpIndex >= 5 ? 2 : 1,
        statusText: `Sonnenwind ${c.solarWindKms} km/s, B_z = ${c.bzNt} nT → Kp ${c.kpIndex}, Hauptemission ${primaryNm} nm`,
        metrics: { kpIndex: c.kpIndex, primaryNm, solarWindKms: c.solarWindKms },
      };
    },
  };
}

/** CAP 3: Raumkapsel-Wiedereintritt (Re-Entry Entry Corridor: Astro + Aero + Thermo + Funkblackout, 2D-Präzision) */
export function createCapReentryRuntime(): ExperimentRuntime {
  let t = 0;
  let altKm = 120;
  let vNowKms = 7.8;
  let gammaDeg = -6.2;
  let gLoad = 0;
  let shieldTempC = 80;
  let outcome: 'flying' | 'safe' | 'burnup' | 'skip' = 'flying';
  let corridorPts: Array<[number, number]> = [[7.8, 120]];

  const getCfg = (params: ParamValues) => {
    const entryAngleDeg = Math.max(2.0, Math.min(12.0, num(params, 'entryAngleDeg', 6.2)));
    const vEntryKms = Math.max(7.2, Math.min(11.2, num(params, 'vEntryKms', 7.8))); // 7.8 LEO, 11.0 Apollo Lunar!
    const liftToDrag = Math.max(0.0, Math.min(0.6, num(params, 'liftToDrag', 0.28)));
    return { entryAngleDeg, vEntryKms, liftToDrag };
  };

  return {
    reset(params) {
      const cfg = getCfg(params);
      t = 0;
      altKm = 120;
      vNowKms = cfg.vEntryKms;
      gammaDeg = -cfg.entryAngleDeg;
      gLoad = 0;
      shieldTempC = 80;
      outcome = 'flying';
      corridorPts = [[vNowKms, altKm]];
    },
    step(dt, params) {
      if (outcome !== 'flying') return;
      const cfg = getCfg(params);
      const dtMission = Math.min(0.08, dt) * 22; // accelerated real-time mission (~15 s)
      const rE = 6371000;
      const ballCoeff = 320; // kg/m^2

      const deriv = (_tt: number, s: readonly number[]): number[] => {
        const v = Math.max(150, s[0]);
        const gamRad = Math.max((-75 * Math.PI) / 180, Math.min((25 * Math.PI) / 180, s[1]));
        const altM = Math.max(0, s[2]);
        const tempK = Math.max(250, s[3]);

        const rho = 1.225 * Math.exp(-altM / 7200);
        const dragAcc = (0.5 * rho * v * v) / ballCoeff;
        const liftAcc = dragAcc * cfg.liftToDrag;
        const gLocal = CONST.g * Math.pow(rE / (rE + altM), 2);

        const qHeat = 1.83e-4 * Math.sqrt(rho / 2.2) * Math.pow(v, 3);
        const tEqK = Math.pow(Math.max(350 ** 4, qHeat / (0.85 * 5.67037e-8)), 0.25);

        const dv = -dragAcc - gLocal * Math.sin(gamRad);
        const dGam = (liftAcc - (gLocal - (v * v) / (rE + altM)) * Math.cos(gamRad)) / v;
        const dAlt = v * Math.sin(gamRad);
        const dTemp = (tEqK - tempK) * 0.22;
        return [dv, dGam, dAlt, dTemp];
      };

      const segs = 4;
      const hSeg = dtMission / segs;
      for (let i = 0; i < segs; i++) {
        const y0 = [vNowKms * 1000, (gammaDeg * Math.PI) / 180, altKm * 1000, shieldTempC + 273.15];
        const res = rk45Integrate(deriv, t, y0, hSeg, { rtol: 1e-5, atol: 1e-4, minH: 0.01, maxH: hSeg });
        t = res.t;
        vNowKms = Math.max(0.15, res.y[0] / 1000);
        gammaDeg = Math.max(-75, Math.min(25, (res.y[1] * 180) / Math.PI));
        altKm = res.y[2] / 1000;
        shieldTempC = res.y[3] - 273.15;

        const v = vNowKms * 1000;
        const rho = 1.225 * Math.exp(-Math.max(0, altKm) / 7.2);
        const dragAcc = (0.5 * rho * v * v) / ballCoeff;
        gLoad = Math.hypot(dragAcc, dragAcc * cfg.liftToDrag) / CONST.g;

        if (shieldTempC > 2400 || gLoad > 14.5) {
          outcome = 'burnup';
          break;
        }
        if (altKm > 125 && gammaDeg > 0.5) {
          outcome = 'skip';
          break;
        }
        if (altKm <= 10) {
          altKm = 10;
          outcome = 'safe';
          break;
        }
      }

      if (corridorPts.length === 0 || Math.hypot(vNowKms - corridorPts[corridorPts.length - 1][0], (altKm - corridorPts[corridorPts.length - 1][1]) / 15) > 0.15) {
        corridorPts.push([vNowKms, altKm]);
        if (corridorPts.length > 160) corridorPts.shift();
      }
    },
    snapshot(params): ExperimentSnapshot {
      const cfg = getCfg(params);
      const blackout = altKm < 85 && altKm > 32 && vNowKms > 3.2 && shieldTempC > 950;

      return {
        experimentId: 'cap-reentry',
        time: t,
        bodies: ANCHOR_2D('cap-reentry'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'Entry Corridor 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'telem', label: 'Telemetrie', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Geschwindigkeit v [km/s]', yAxis: 'Höhe h [km]' },
        defaultView: '2d',
        only2D: true,
        workflowMode: 'run',
        workflowActionLabel: 'Wiedereintritt starten',
        view2D: {
          kind: 'expansion2D',
          title: 'Raumkapsel-Wiedereintritt: Entry Corridor, Hitzeschild, g-Last & Funkblackout',
          variant: 'capReentry',
          capReentry: {
            entryAngleDeg: cfg.entryAngleDeg,
            vEntryKms: cfg.vEntryKms,
            altKm,
            vNowKms,
            gLoad,
            shieldTempC,
            blackout,
            outcome,
            corridorPts,
          },
        },
        statusBadge:
          outcome === 'safe'
            ? { label: 'SICHERE LANDUNG! Fallschirm bei 10 km ausgelöst', detail: `Max. Hitzeschild-Belastung gemeistert (α = −${cfg.entryAngleDeg.toFixed(1).replace('.', ',')}°)`, tone: 'ok' }
            : outcome === 'burnup'
              ? { label: `VERGLÜHT / ÜBERLAST! (${shieldTempC.toFixed(0)} °C · ${gLoad.toFixed(1).replace('.', ',')} g)`, detail: 'Eintrittswinkel zu steil — flacher anfliegen (5°–7°)!', tone: 'alert' }
              : outcome === 'skip'
                ? { label: 'ABGEPRALLT! Kapsel springt zurück ins All!', detail: 'Eintrittswinkel zu flach — steiler anfliegen!', tone: 'alert' }
                : blackout
                  ? { label: `PLASMA-FUNKBLACKOUT! (${shieldTempC.toFixed(0)} °C · ${gLoad.toFixed(1).replace('.', ',')} g)`, detail: 'Ionisierte Luftschicht reflektiert Funkwellen vollständig!', tone: 'warn' }
                  : { label: `Abstieg: h = ${altKm.toFixed(0)} km · v = ${vNowKms.toFixed(2).replace('.', ',')} km/s`, detail: `g-Last: ${gLoad.toFixed(1).replace('.', ',')} g · Schild: ${shieldTempC.toFixed(0)} °C`, tone: 'neutral' },
        plot: {
          title: 'Entry Corridor: Höhe h(v) [km] über Geschwindigkeit [km/s]',
          xLabel: 'Geschwindigkeit v [km/s]',
          yLabel: 'Höhe h [km]',
          xMin: 0,
          xMax: 11.5,
          yMin: 0,
          yMax: 125,
          series: [{ id: 'cor', label: 'Flugpfad h(v)', accent: outcome === 'burnup' || outcome === 'skip' ? 'lorentz' : 'electric', points: corridorPts }],
        },
        readouts: [
          { label: 'Höhe h', value: altKm.toFixed(1).replace('.', ','), unit: 'km', accent: 'magnetic' },
          { label: 'Tempo v', value: vNowKms.toFixed(2).replace('.', ','), unit: 'km/s', accent: 'motion' },
          { label: 'g-Last', value: gLoad.toFixed(1).replace('.', ','), unit: 'g', accent: gLoad > 8 ? 'lorentz' : 'electric' },
          { label: 'Schild T', value: shieldTempC.toFixed(0), unit: '°C', accent: shieldTempC > 1500 ? 'lorentz' : 'electric' },
        ],
        causalStepIndex: outcome === 'safe' ? 2 : blackout ? 1 : 0,
        statusText: `α = −${cfg.entryAngleDeg.toFixed(1).replace('.', ',')}° · h = ${altKm.toFixed(0)} km, ${gLoad.toFixed(1).replace('.', ',')} g, ${shieldTempC.toFixed(0)} °C${blackout ? ' [BLACKOUT]' : ''}`,
        metrics: { altKm, vNowKms, gLoad, shieldTempC, safe: outcome === 'safe' ? 1 : 0, burnup: outcome === 'burnup' ? 1 : 0, skip: outcome === 'skip' ? 1 : 0 },
      };
    },
  };
}

/** CAP 4: Teilchendetektor-Zwiebel (CERN / CMS-Prinzip: E-Lehre + SRT + Kernphysik, 2D-Präzision) */
export function createCapCernRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const bTesla = Math.max(1.0, Math.min(4.0, num(params, 'bTesla', 3.8))); // CMS superconducting solenoid = 3.8 T!
    const energyGev = Math.max(2, Math.min(40, num(params, 'energyGev', 12)));
    const rawP = str(params, 'particle', 'electron');
    const particle =
      rawP === 'photon' || rawP === 'muon' || rawP === 'neutron' || rawP === 'mystery' ? rawP : 'electron';
    const rawG = str(params, 'guess', 'electron');
    const guess = rawG === 'photon' || rawG === 'muon' || rawG === 'neutron' ? rawG : 'electron';

    const actual = particle === 'mystery' ? 'muon' : particle;
    const charged = actual === 'electron' || actual === 'muon';
    // Exact relativistic track radius: r [m] = p [GeV/c] / (0.3 * B [T])
    const radiusM = charged ? energyGev / (0.3 * bTesla) : 999;
    const trackerHit = charged;
    const ecalDeposit = actual === 'electron' || actual === 'photon' ? 0.96 : actual === 'muon' ? 0.04 : 0.08;
    const hcalDeposit = actual === 'neutron' ? 0.92 : actual === 'muon' ? 0.06 : 0.02;
    const muonHit = actual === 'muon';
    const solved = particle === 'mystery' && guess === 'muon';
    return { bTesla, energyGev, particle, actual, guess, radiusM, trackerHit, ecalDeposit, hcalDeposit, muonHit, solved } as const;
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const sigDesc: Record<'electron' | 'photon' | 'muon' | 'neutron', string> = {
        electron: 'Gekrümmte Tracker-Spur + vollständiger Schauer im ECAL!',
        photon: 'KEINE Tracker-Spur (neutral!), aber voller Schauer im ECAL!',
        muon: 'Gekrümmte Tracker-Spur + durchdringt ECAL & HCAL bis in die äußeren Myonkammern!',
        neutron: 'KEINE Tracker-Spur, kaum ECAL, aber großer hadronischer Schauer im HCAL!',
      };
      const deParticle: Record<'electron' | 'photon' | 'muon' | 'neutron', string> = {
        electron: 'Elektron (e⁻)',
        photon: 'Photon (γ)',
        muon: 'Myon (μ⁻)',
        neutron: 'Neutron (n)',
      };

      return {
        experimentId: 'cap-cern-detector',
        time: t,
        bodies: ANCHOR_2D('cap-cern-detector'),
        vectors: [],
        trails: [],
        cameraPresets: [{ id: 'overview', label: 'CMS-Querschnitt 2D', position: [0, 5, 0.01], target: [0, 0, 0] }, { id: 'calo', label: 'Kalorimeter', position: [0, 4, 0.01], target: [0, 0, 0] }],
        coordinateLegend: { xAxis: 'Tracker → ECAL → HCAL → Myon', yAxis: 'B = 3,8 T Solenoid' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'CERN / CMS-Teilchendetektor: Detektor-Zwiebel & Teilchen-Identifikation',
          variant: 'capCern',
          capCern: {
            bTesla: c.bTesla,
            particle: c.particle,
            guess: c.guess,
            energyGev: c.energyGev,
            radiusM: c.radiusM,
            ecalDeposit: c.ecalDeposit,
            hcalDeposit: c.hcalDeposit,
            muonHit: c.muonHit,
            trackerHit: c.trackerHit,
            solved: c.solved,
          },
        },
        statusBadge:
          c.particle === 'mystery'
            ? c.solved
              ? { label: 'Richtig identifiziert: Myon (μ⁻)!', detail: sigDesc.muon, tone: 'ok' }
              : { label: 'Unbekannte Spur im Detektor — prüfe alle Schichten!', detail: `Aktueller Tipp: ${deParticle[c.guess]} (noch nicht korrekt — prüfe Ladungsspur & Durchdringungstiefe!)`, tone: 'warn' }
            : { label: `Signatur: ${deParticle[c.actual]} (${c.energyGev} GeV @ ${c.bTesla.toFixed(1).replace('.', ',')} T)`, detail: sigDesc[c.actual], tone: 'ok' },
        plot: {
          title: 'Energiedeposition in den Detektorschichten [%]',
          xLabel: 'Subdetektor',
          yLabel: 'Signal [%]',
          xMin: 0,
          xMax: 4,
          yMin: 0,
          yMax: 105,
          series: [],
          bars: [
            { label: 'Tracker', value: c.trackerHit ? 90 : 0, max: 100, accent: 'magnetic' },
            { label: 'ECAL', value: c.ecalDeposit * 100, max: 100, accent: 'electric' },
            { label: 'HCAL', value: c.hcalDeposit * 100, max: 100, accent: 'lorentz' },
            { label: 'Myon', value: c.muonHit ? 95 : 0, max: 100, accent: 'motion' },
          ],
        },
        readouts: [
          { label: 'Spurradius r', value: c.trackerHit ? c.radiusM.toFixed(2).replace('.', ',') : '∞ (neutral)', unit: c.trackerHit ? 'm' : '', accent: 'magnetic' },
          { label: 'ECAL', value: `${(c.ecalDeposit * 100).toFixed(0)}`, unit: '%', accent: 'electric' },
          { label: 'HCAL', value: `${(c.hcalDeposit * 100).toFixed(0)}`, unit: '%', accent: 'lorentz' },
          { label: 'Myonkammer', value: c.muonHit ? 'TREFFER' : '—', unit: '', accent: 'motion' },
        ],
        causalStepIndex: c.particle !== 'mystery' || c.solved ? 2 : 1,
        statusText: `B = ${c.bTesla.toFixed(1).replace('.', ',')} T, E = ${c.energyGev} GeV → ${c.particle === 'mystery' ? 'Rätsel-Spur aktiv' : sigDesc[c.actual]}`,
        metrics: { radiusM: c.radiusM, ecalDeposit: c.ecalDeposit, hcalDeposit: c.hcalDeposit, muonHit: c.muonHit ? 1 : 0, trackerHit: c.trackerHit ? 1 : 0, solved: c.solved ? 1 : 0 },
      };
    },
  };
}

/** CAP 5: E-Auto End-to-End (Fahrt & Rekuperation + realistisches CC-CV-Schnellladen mit 3 Fahrzeugtypen) */
export function createCapEvPowertrainRuntime(): ExperimentRuntime {
  let t = 0;
  let liveSocPct = 25;
  let liveBattTempC = 20;
  let lastInitSoc = 25;
  let lastMode = 'drive';

  const EV_FLEET = {
    compact400: { label: 'Kompakt-EV (60 kWh · 400 V)', capKwh: 60, uNom: 360, massKg: 1680, cwA: 0.56, rIntBase: 0.085, maxChargeKw: 135 },
    longrange400: { label: 'Langstrecken-EV (82 kWh · 400 V)', capKwh: 82, uNom: 385, massKg: 1950, cwA: 0.53, rIntBase: 0.062, maxChargeKw: 220 },
    perf800: { label: '800-V-Schnelllader (95 kWh · 800 V)', capKwh: 95, uNom: 760, massKg: 2150, cwA: 0.55, rIntBase: 0.055, maxChargeKw: 320 },
  } as const;

  const evalChargePowerKw = (
    soc: number,
    tempC: number,
    chargerKw: number,
    ev: (typeof EV_FLEET)[keyof typeof EV_FLEET]
  ) => {
    // Realistic Li-Ion CC-CV curve: constant-current plateau up to ~55%, mild taper to 80%, steep CV taper above 80%
    const maxVehicleKw = ev.maxChargeKw;
    const coldDerate = tempC < 12 ? Math.max(0.28, 1 - (12 - tempC) * 0.026) : tempC > 42 ? 0.72 : 1.0;
    const socFactor =
      soc < 10
        ? 0.75 + (soc / 10) * 0.25
        : soc <= 55
          ? 1.0
          : soc <= 80
            ? 1.0 - ((soc - 55) / 25) * 0.52
            : Math.max(0.06, 0.48 * Math.exp(-(soc - 80) * 0.11));
    return Math.min(chargerKw, maxVehicleKw * coldDerate * socFactor);
  };

  const calc = (params: ParamValues) => {
    const rawM = str(params, 'mode', 'drive');
    const mode: 'drive' | 'charge' | 'dynamic' =
      rawM === 'charge' ? 'charge' : rawM === 'dynamic' ? 'dynamic' : 'drive';
    const rawModel = str(params, 'evModel', 'longrange400');
    const evModel: keyof typeof EV_FLEET =
      rawModel === 'compact400' || rawModel === 'perf800' ? rawModel : 'longrange400';
    const ev = EV_FLEET[evModel];
    const speedKmh = Math.max(10, Math.min(200, num(params, 'speedKmh', 110)));
    const gradePct = Math.max(-12, Math.min(12, num(params, 'gradePct', 0)));
    const initSocPct = Math.max(5, Math.min(98, num(params, 'socPct', mode === 'charge' ? 20 : mode === 'dynamic' ? 45 : 78)));
    const initTempC = Math.max(-15, Math.min(45, num(params, 'battTempC', 20)));
    const chargerKw = Math.max(11, Math.min(350, num(params, 'chargerKw', 250)));
    const roadCoilKw = Math.max(10, Math.min(140, num(params, 'roadCoilKw', 55)));

    const socPct = mode === 'charge' || mode === 'dynamic' ? liveSocPct : initSocPct;
    const battTempC = mode === 'charge' || mode === 'dynamic' ? liveBattTempC : initTempC;
    const vMs = speedKmh / 3.6;

    const rIntOhm = ev.rIntBase * (battTempC < 15 ? 1 + (15 - battTempC) * 0.062 : 1);
    const uPackV = ev.uNom * (0.91 + (socPct / 100) * 0.16);

    // Drive powertrain physics
    const pAeroKw = (0.5 * 1.225 * ev.cwA * vMs * vMs * vMs) / 1000;
    const pRollKw = (0.011 * ev.massKg * CONST.g * vMs) / 1000;
    const sinG = gradePct / Math.sqrt(10000 + gradePct * gradePct);
    const pClimbKw = (ev.massKg * CONST.g * sinG * vMs) / 1000;
    const pWheelKw = pAeroKw + pRollKw + pClimbKw;
    const auxKw = battTempC < 5 ? 2.4 : 0.7;

    let pBattKw = 0;
    let pLossInvMotKw = 0;
    let pLossRintKw = 0;
    let pRegenKw = 0;
    let pChargeKw = 0;
    let pRoadIndKw = 0;
    let iChargeA = 0;
    let timeTo80Min = 0;

    if (mode === 'charge') {
      pChargeKw = evalChargePowerKw(socPct, battTempC, chargerKw, ev);
      iChargeA = (pChargeKw * 1000) / Math.max(200, uPackV);
      pLossRintKw = (iChargeA * iChargeA * rIntOhm) / 1000;
      pLossInvMotKw = pChargeKw * 0.045;
      pBattKw = -(Math.max(0, pChargeKw - pLossRintKw - pLossInvMotKw));
      if (socPct < 80) {
        let mins = 0;
        for (let s = socPct; s < 80; s += 2) {
          const pS = Math.max(3, evalChargePowerKw(s + 1, Math.min(35, battTempC + (s - socPct) * 0.18), chargerKw, ev));
          mins += ((ev.capKwh * 0.02) / pS) * 60;
        }
        timeTo80Min = mins;
      }
    } else if (mode === 'dynamic') {
      // Dynamic Wireless Power Transfer (DWPT) induction road coils while driving!
      const etaInd = 0.88 * (speedKmh > 140 ? Math.max(0.74, 1 - (speedKmh - 140) * 0.003) : 1);
      pRoadIndKw = roadCoilKw * etaInd;
      const pDriveNeedKw = pWheelKw >= 0 ? pWheelKw / 0.91 + auxKw : -Math.max(0, Math.abs(pWheelKw) * 0.8 - auxKw);
      pLossInvMotKw = pWheelKw >= 0 ? pWheelKw * (1 / 0.91 - 1) + roadCoilKw * (1 - etaInd) : Math.abs(pWheelKw) * 0.2 + roadCoilKw * (1 - etaInd);
      pRegenKw = pWheelKw < 0 ? Math.max(0, Math.abs(pWheelKw) * 0.8 - auxKw) : 0;
      const netDcKw = pDriveNeedKw - pRoadIndKw; // negative => battery CHARGES while driving!
      const iPackA = (Math.abs(netDcKw) * 1000) / Math.max(200, uPackV);
      iChargeA = netDcKw < 0 ? iPackA : 0;
      pLossRintKw = (iPackA * iPackA * rIntOhm) / 1000;
      pBattKw = netDcKw + pLossRintKw;
      pChargeKw = Math.max(0, -pBattKw);
    } else if (pWheelKw >= 0) {
      const etaDrivetrain = 0.91;
      const pElecMotorKw = pWheelKw / etaDrivetrain;
      pLossInvMotKw = pElecMotorKw - pWheelKw;
      const pDcNeedKw = pElecMotorKw + auxKw;
      const iPackA = (pDcNeedKw * 1000) / uPackV;
      pLossRintKw = (iPackA * iPackA * rIntOhm) / 1000;
      pBattKw = pDcNeedKw + pLossRintKw;
    } else {
      const pAvailKw = Math.abs(pWheelKw);
      const etaRegen = 0.8;
      pRegenKw = Math.max(0, pAvailKw * etaRegen - auxKw);
      pLossInvMotKw = pAvailKw * (1 - etaRegen);
      const iRegenA = (pRegenKw * 1000) / uPackV;
      pLossRintKw = (iRegenA * iRegenA * rIntOhm) / 1000;
      pBattKw = -Math.max(0, pRegenKw - pLossRintKw);
    }

    const usableKwh = ev.capKwh * (socPct / 100);
    const kwhPer100km = mode !== 'charge' && pBattKw > 0.5 ? (pBattKw / speedKmh) * 100 : 0;
    const rangeKm =
      mode === 'charge'
        ? (usableKwh / 18.5) * 100
        : pBattKw <= 0.4
          ? 1200
          : Math.min(1200, (usableKwh / pBattKw) * speedKmh);

    return {
      mode,
      evModel,
      evLabel: ev.label,
      uPackV,
      capKwh: ev.capKwh,
      chargerKw,
      roadCoilKw,
      pRoadIndKw,
      speedKmh,
      gradePct,
      socPct,
      battTempC,
      pBattKw,
      pChargeKw,
      iChargeA,
      timeTo80Min,
      pLossRintKw,
      pLossInvMotKw,
      pAeroKw,
      pRollKw,
      pClimbKw,
      pRegenKw,
      kwhPer100km,
      rangeKm,
      rIntOhm,
      ev,
    };
  };

  return {
    reset(params) {
      t = 0;
      const mode = str(params, 'mode', 'drive');
      lastMode = mode;
      lastInitSoc = num(params, 'socPct', mode === 'charge' ? 20 : 78);
      liveSocPct = lastInitSoc;
      liveBattTempC = num(params, 'battTempC', 20);
    },
    step(dt, params) {
      t += dt;
      const mode = str(params, 'mode', 'drive');
      const initSoc = num(params, 'socPct', mode === 'charge' ? 20 : 78);
      if (mode !== lastMode || Math.abs(initSoc - lastInitSoc) > 0.5) {
        lastMode = mode;
        lastInitSoc = initSoc;
        liveSocPct = initSoc;
        liveBattTempC = num(params, 'battTempC', 20);
      }
      if (mode === 'charge' && liveSocPct < 99.5) {
        const c = calc(params);
        const dtHours = (dt * 108) / 3600;
        const dSoc = ((Math.max(0, -c.pBattKw) * dtHours) / c.capKwh) * 100;
        liveSocPct = Math.min(100, liveSocPct + dSoc);
        const dTemp = (c.pLossRintKw * 0.45 - (liveBattTempC - 28) * 0.08) * dt;
        liveBattTempC = Math.max(-15, Math.min(46, liveBattTempC + dTemp));
      } else if (mode === 'dynamic') {
        const c = calc(params);
        // Live driving energy balance: 1 sim second ≈ 3.5 real minutes on the induction highway!
        const dtHours = (dt * 210) / 3600;
        const dSoc = ((-c.pBattKw * dtHours) / c.capKwh) * 100;
        liveSocPct = Math.max(2, Math.min(100, liveSocPct + dSoc));
        const dTemp = (c.pLossRintKw * 0.35 - (liveBattTempC - 26) * 0.08) * dt;
        liveBattTempC = Math.max(-15, Math.min(46, liveBattTempC + dTemp));
      }
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const plotSeries: Array<[number, number]> = [];
      if (c.mode === 'charge') {
        for (let s = 5; s <= 100; s += 2.5) {
          plotSeries.push([s, evalChargePowerKw(s, c.battTempC, c.chargerKw, c.ev)]);
        }
      } else {
        for (let v = 30; v <= 180; v += 10) {
          const vm = v / 3.6;
          const pa = (0.5 * 1.225 * c.ev.cwA * vm ** 3) / 1000;
          const pr = (0.011 * c.ev.massKg * CONST.g * vm) / 1000;
          const pb = (pa + pr) / 0.89 + (c.battTempC < 5 ? 2.4 : 0.7);
          plotSeries.push([v, (pb / v) * 100]);
        }
      }

      return {
        experimentId: 'cap-ev-powertrain',
        time: t,
        bodies: ANCHOR_2D('cap-ev-powertrain'),
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'E-Auto End-to-End 2D', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'charge', label: 'Ladekurve', position: [0, 4, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: {
          xAxis: c.mode === 'charge' ? 'Ladestand SoC [%] (CC → CV)' : 'Akku (R_i) → Motor → Straße',
          yAxis: c.mode === 'charge' ? 'Ladeleistung P [kW]' : 'Leistung P [kW]',
        },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title:
            c.mode === 'charge'
              ? `E-Auto Schnellladen (CC-CV): ${c.evLabel} an ${c.chargerKw} kW-Ladesäule`
              : c.mode === 'dynamic'
                ? `Induktives Laden während der Fahrt (DWPT): ${c.roadCoilKw} kW Fahrbahnspulen @ ${c.speedKmh} km/h`
                : `E-Auto Antriebsstrang: ${c.evLabel} — Akku-R_i, Motor, Rekuperation & Luftwiderstand`,
          variant: 'capEvPowertrain',
          capEvPowertrain: {
            mode: c.mode,
            evModel: c.evModel,
            evLabel: c.evLabel,
            uPackV: c.uPackV,
            capKwh: c.capKwh,
            chargerKw: c.chargerKw,
            roadCoilKw: c.roadCoilKw,
            pRoadIndKw: c.pRoadIndKw,
            speedKmh: c.speedKmh,
            gradePct: c.gradePct,
            socPct: c.socPct,
            battTempC: c.battTempC,
            pBattKw: c.pBattKw,
            pChargeKw: c.pChargeKw,
            iChargeA: c.iChargeA,
            timeTo80Min: c.timeTo80Min,
            pLossRintKw: c.pLossRintKw,
            pLossInvMotKw: c.pLossInvMotKw,
            pAeroKw: c.pAeroKw,
            pRollKw: c.pRollKw,
            pClimbKw: c.pClimbKw,
            pRegenKw: c.pRegenKw,
            rangeKm: c.rangeKm,
            time: t,
          },
        },
        statusBadge:
          c.mode === 'dynamic'
            ? c.pBattKw < -0.5
              ? {
                  label: `LÄDT WÄHREND DER FAHRT! Netto +${Math.abs(c.pBattKw).toFixed(1).replace('.', ',')} kW → SoC ${c.socPct.toFixed(1).replace('.', ',')} %`,
                  detail: `Induktionsfahrbahn (${c.pRoadIndKw.toFixed(0)} kW) übertrifft Fahrbedarf bei ${c.speedKmh} km/h → theoretisch unbegrenzte Reichweite!`,
                  tone: 'ok',
                }
              : {
                  label: `Teil-Entladung trotz Induktionsspur: −${c.pBattKw.toFixed(1).replace('.', ',')} kW · SoC ${c.socPct.toFixed(1).replace('.', ',')} %`,
                  detail: `Bei ${c.speedKmh} km/h ist P_Luft (${c.pAeroKw.toFixed(1).replace('.', ',')} kW) größer als Fahrbahn-Induktion (${c.pRoadIndKw.toFixed(0)} kW)`,
                  tone: 'warn',
                }
            : c.mode === 'charge'
            ? {
                label:
                  c.socPct >= 80
                    ? `CV-Phase (Drosselung ab 80 % SoC): ${c.pChargeKw.toFixed(0)} kW · SoC ${c.socPct.toFixed(1).replace('.', ',')} %`
                    : `CC-Schnellladen: ${c.pChargeKw.toFixed(0)} kW (${c.iChargeA.toFixed(0)} A @ ${c.uPackV.toFixed(0)} V)`,
                detail:
                  c.battTempC < 10
                    ? `Coldgate! Kalter Akku (${c.battTempC.toFixed(0)} °C) drosselt Ladeleistung · 80 % in ~${c.timeTo80Min.toFixed(0)} min`
                    : c.socPct < 80
                      ? `Bis 80 % SoC: ca. ${c.timeTo80Min.toFixed(0)} min · I²·R_i-Wärme: ${c.pLossRintKw.toFixed(1).replace('.', ',')} kW`
                      : `Zellschutz-Phase: Strom sinkt exponentiell gegen 100 %`,
                tone: c.battTempC < 8 ? 'warn' : 'ok',
              }
            : c.pRegenKw > 1
              ? { label: `REKUPERATION! Akku lädt bergab mit +${c.pRegenKw.toFixed(1).replace('.', ',')} kW`, detail: `Drehfeldmotor arbeitet bei ${c.gradePct} % Gefälle als Generator`, tone: 'ok' }
              : {
                  label: `Verbrauch ${c.kwhPer100km.toFixed(1).replace('.', ',')} kWh/100 km · Reichweite ${c.rangeKm.toFixed(0)} km`,
                  detail: c.battTempC < 0 ? `Kälte erhöht R_i auf ${(c.rIntOhm * 1000).toFixed(0)} mΩ + Wärmepumpe aktiv!` : `Luftwiderstand wächst mit v³ (${c.pAeroKw.toFixed(1).replace('.', ',')} kW bei ${c.speedKmh} km/h)`,
                  tone: c.kwhPer100km > 26 ? 'warn' : 'ok',
                },
        plot:
          c.mode === 'charge'
            ? {
                title: `CC-CV-Ladekurve P(SoC) — ${c.evLabel} (${c.battTempC.toFixed(0)} °C)`,
                xLabel: 'Ladestand SoC [%]',
                yLabel: 'Ladeleistung [kW]',
                xMin: 0,
                xMax: 100,
                yMin: 0,
                yMax: Math.max(150, c.chargerKw * 1.1),
                cursorX: c.socPct,
                series: [{ id: 'charge', label: 'P_Laden(SoC) [kW]', accent: 'motion', points: plotSeries }],
              }
            : {
                title: 'Verbrauch [kWh/100 km] vs. Tempo (P_Luft ∝ v³)',
                xLabel: 'Geschwindigkeit [km/h]',
                yLabel: 'kWh / 100 km',
                xMin: 30,
                xMax: 180,
                yMin: 5,
                yMax: 45,
                cursorX: c.speedKmh,
                series: [{ id: 'cons', label: 'Verbrauch (Ebene)', accent: 'electric', points: plotSeries }],
              },
        readouts:
          c.mode === 'charge'
            ? [
                { label: 'Ladeleistung', value: c.pChargeKw.toFixed(1).replace('.', ','), unit: 'kW', accent: 'motion' },
                { label: 'Ladestrom $I$', value: c.iChargeA.toFixed(0), unit: 'A', accent: 'electric' },
                { label: 'SoC / $U_{\\text{Pack}}$', value: `${c.socPct.toFixed(1).replace('.', ',')} % · ${c.uPackV.toFixed(0)}`, unit: 'V', accent: 'magnetic' },
                { label: '$I^2 R_{\\text{i}}$ / 80 %', value: `${c.pLossRintKw.toFixed(1).replace('.', ',')} kW · ${c.timeTo80Min.toFixed(0)}`, unit: 'min', accent: 'lorentz' },
              ]
            : c.mode === 'dynamic'
              ? [
                  { label: 'Induktion $P_{\\text{Ind}}$', value: `+${c.pRoadIndKw.toFixed(1).replace('.', ',')}`, unit: 'kW', accent: 'motion' },
                  { label: 'Netto $P_{\\text{Akku}}$', value: `${c.pBattKw <= 0 ? '+' : '−'}${Math.abs(c.pBattKw).toFixed(1).replace('.', ',')}`, unit: 'kW', accent: c.pBattKw <= 0 ? 'motion' : 'lorentz' },
                  { label: 'Live-SoC', value: c.socPct.toFixed(1).replace('.', ','), unit: '%', accent: 'electric' },
                  { label: 'Luft $P_{\\text{Luft}}$', value: c.pAeroKw.toFixed(1).replace('.', ','), unit: 'kW', accent: 'magnetic' },
                ]
              : [
                  { label: '$P_{\\text{Akku}}$', value: c.pBattKw.toFixed(1).replace('.', ','), unit: 'kW', accent: c.pBattKw < 0 ? 'motion' : 'electric' },
                  { label: '$P_{\\text{Luft}} (v^3)$', value: c.pAeroKw.toFixed(1).replace('.', ','), unit: 'kW', accent: 'lorentz' },
                  { label: '$I^2 R_{\\text{i}}$', value: c.pLossRintKw.toFixed(2).replace('.', ','), unit: 'kW', accent: 'magnetic' },
                  { label: 'Reichweite', value: c.rangeKm >= 1199 ? '>1200' : c.rangeKm.toFixed(0), unit: 'km', accent: 'motion' },
                ],
        causalStepIndex: c.mode === 'charge' ? (c.socPct >= 80 ? 2 : 1) : c.mode === 'dynamic' ? 2 : c.pRegenKw > 1 ? 2 : 1,
        statusText:
          c.mode === 'charge'
            ? `${c.evLabel} lädt: ${c.pChargeKw.toFixed(0)} kW (${c.iChargeA.toFixed(0)} A @ ${c.uPackV.toFixed(0)} V), SoC ${c.socPct.toFixed(1).replace('.', ',')} %, Akku ${c.battTempC.toFixed(0)} °C`
            : c.mode === 'dynamic'
              ? `Induktiv-Autobahn (${c.speedKmh} km/h): +${c.pRoadIndKw.toFixed(1).replace('.', ',')} kW Spulen vs. ${(c.pAeroKw + c.pRollKw).toFixed(1).replace('.', ',')} kW Bedarf → SoC ${c.socPct.toFixed(1).replace('.', ',')} %`
              : `${c.speedKmh} km/h, Steigung ${c.gradePct} %, ${c.battTempC.toFixed(0)} °C → Akkuleistung ${c.pBattKw.toFixed(1).replace('.', ',')} kW, Reichweite ${c.rangeKm.toFixed(0)} km`,
        metrics: { pBattKw: c.pBattKw, pAeroKw: c.pAeroKw, pRegenKw: c.pRegenKw, pRoadIndKw: c.pRoadIndKw, rangeKm: c.rangeKm, pChargeKw: c.pChargeKw, socPct: c.socPct, timeTo80Min: c.timeTo80Min },
      };
    },
  };
}

/**
 * CAP 6: ICE-3 Hochgeschwindigkeitszug — Komplettsimulation
 * Ganzer 8-Wagen-Zug: Anfahren, quadratischer Luftwiderstand + Gegenwind, Steigung,
 * überhöhte Kurvenfahrt (Gleisüberhöhung u), Rekuperation + Wirbelstrom- & Druckluftbremse!
 */
export function createCapTrainRuntime(): ExperimentRuntime {
  let t = 0;
  let vMs = 0;
  let distM = 0;
  let brakeStartDistM = 0;
  let railTempC = 22;
  let histV: Array<[number, number]> = [[0, 0]];
  let lastAction = 'accel';
  const lbm = new Lbm3DSolver(28, 12, 12);
  let lastMaskKey = '';
  const boxRefSolver = new Lbm3DSolver(28, 12, 12, buildTrainVoxelMask(28, 12, 12, 'boxfront', true, false));
  boxRefSolver.step(12, 0.08, 0);
  const boxRefCp = boxRefSolver.sampleCpProfileX(50);

  const MAX_TRACT_N = 300_000; // 300 kN starting tractive effort (wheel-rail μ≈0.18 on driven axles)

  const evalDragRollN = (v: number, headwindKmh: number) => {
    const vRel = Math.max(0, v + headwindKmh / 3.6);
    // Realistic Davis formula for 200 m ICE-3: F_roll + F_aero (cW*A_eff ≈ 6.8 m² incl. skin friction)
    const fRollN = 5200 + 180 * v;
    const fAeroN = 0.5 * 1.225 * 6.8 * vRel * vRel;
    return { fRollN, fAeroN };
  };

  const getCfg = (params: ParamValues) => {
    const rawA = str(params, 'driveAction', 'accel');
    const driveAction: 'accel' | 'cruise' | 'curve' | 'brake' | 'manual' =
      rawA === 'cruise' || rawA === 'curve' || rawA === 'brake' || rawA === 'manual' ? rawA : 'accel';
    const throttlePct = Math.max(-100, Math.min(100, num(params, 'throttlePct', 45)));
    const massKg = Math.max(200, Math.min(900, num(params, 'massT', 450))) * 1000;
    const maxPowerW = Math.max(2, Math.min(16, num(params, 'powerMw', 8))) * 1_000_000;
    const vTargetKmh = Math.max(60, Math.min(450, num(params, 'vTargetKmh', 300)));
    const gradePct = Math.max(-4, Math.min(4, num(params, 'gradePct', 0)));
    const curveRadiusM = Math.max(400, Math.min(4500, num(params, 'curveRadiusM', 1800)));
    const cantMm = Math.max(0, Math.min(180, num(params, 'cantMm', 130))); // Gleisüberhöhung (max 160-180 mm)
    const headwindKmh = Math.max(-60, Math.min(80, num(params, 'headwindKmh', 0)));
    const eddyBrakeOn = bool(params, 'eddyBrakeOn', true);
    const cwFactor = Math.max(0.18, Math.min(0.48, num(params, 'cwFactor', 0.26)));
    const showFlow = bool(params, 'showFlow', true);
    const rawMed = str(params, 'fluidMedium', 'air');
    const fluidMedium = rawMed === 'water' || rawMed === 'helium' || rawMed === 'oil' || rawMed === 'co2' ? rawMed : 'air';
    const rawStyle = str(params, 'flowStyle', 'streamlines');
    const flowStyle: 'streamlines' | 'vortices' | 'dense' =
      rawStyle === 'vortices' || rawStyle === 'dense' ? rawStyle : 'streamlines';
    const rawShape = str(params, 'trainShape', 'ice3');
    const trainShape: TrainShapeId = rawShape === 'shinkansen' || rawShape === 'boxfront' ? rawShape : 'ice3';
    const pantographOn = bool(params, 'pantographOn', true);
    const tunnelOn = bool(params, 'tunnelOn', false);
    const sidewindKmh = Math.max(0, Math.min(80, num(params, 'sidewindKmh', 0)));
    const probeX = Math.max(0, Math.min(50, num(params, 'probeX', 6)));
    const rawPlot = str(params, 'plotMode', 'cp');
    const plotMode: 'cp' | 'drag' | 'vtrain' = rawPlot === 'drag' || rawPlot === 'vtrain' ? rawPlot : 'cp';
    const turbulence = Math.max(0, Math.min(22, num(params, 'turbulence', 6.5)));
    const rhoMap: Record<string, number> = { air: 1.225, water: 998, helium: 0.178, oil: 870, co2: 1.98 };
    const rhoRatio = Math.min(25, (rhoMap[fluidMedium] ?? 1.225) / 1.225);
    // Standard gauge 1435 mm -> track center 1500 mm; max comfort lateral accel 0.65 m/s^2
    const aLatMax = CONST.g * (cantMm / 1500) + 0.65;
    const vCurveMaxKmh = Math.sqrt(curveRadiusM * aLatMax) * 3.6;
    return {
      driveAction,
      throttlePct,
      massKg,
      maxPowerW,
      vTargetKmh,
      gradePct,
      curveRadiusM,
      cantMm,
      headwindKmh,
      eddyBrakeOn,
      cwFactor,
      showFlow,
      fluidMedium,
      flowStyle,
      trainShape,
      pantographOn,
      tunnelOn,
      sidewindKmh,
      probeX,
      plotMode,
      turbulence,
      rhoRatio,
      vCurveMaxKmh,
    };
  };

  const computeForces = (v: number, cfg: ReturnType<typeof getCfg>) => {
    const { fRollN, fAeroN: baseAeroN } = evalDragRollN(v, cfg.headwindKmh);
    const fAeroN = baseAeroN * (cfg.cwFactor / 0.26) * cfg.rhoRatio;
    const fGradeN = cfg.massKg * CONST.g * (cfg.gradePct / 100);
    let fTractionN = 0;
    let fEddyN = 0;
    let fMechBrakeN = 0;
    let pElectricMw = 0;

    if (cfg.driveAction === 'brake') {
      if (v > 0.2) {
        // Regenerative (electrodynamic) + Linear Eddy-Current brake (velocity-dependent!) + Pneumatic disc brake
        const fRegenN = Math.min(140_000, v > 4 ? (4_800_000 / v) : 35_000 * v);
        fEddyN = cfg.eddyBrakeOn ? Math.min(165_000, 2600 * v * Math.exp(-v / 140) + 90_000 * Math.min(1, v / 25)) : 0;
        fMechBrakeN = 185_000;
        fTractionN = -fRegenN; // negative traction = regen feed-back to catenary!
        pElectricMw = -(fRegenN * v * 0.85) / 1e6;
      }
    } else if (cfg.driveAction === 'manual') {
      const thr = cfg.throttlePct / 100;
      if (thr > 0.01) {
        const availTract = Math.min(MAX_TRACT_N, cfg.maxPowerW / Math.max(5, v));
        fTractionN = availTract * thr;
        pElectricMw = (fTractionN * v) / 0.9e6;
      } else if (thr < -0.01 && v > 0.15) {
        const brk = -thr;
        const fRegenN = Math.min(140_000, v > 4 ? (4_800_000 / v) : 35_000 * v) * brk;
        fEddyN = cfg.eddyBrakeOn ? Math.min(165_000, 2600 * v * Math.exp(-v / 140) + 90_000 * Math.min(1, v / 25)) * brk : 0;
        fMechBrakeN = 185_000 * brk;
        fTractionN = -fRegenN;
        pElectricMw = -(fRegenN * v * 0.85) / 1e6;
      }
    } else {
      const vTargetMs = cfg.vTargetKmh / 3.6;
      const errV = vTargetMs - v;
      if (errV > 0.3) {
        const availTract = Math.min(MAX_TRACT_N, cfg.maxPowerW / Math.max(5, v));
        fTractionN = cfg.driveAction === 'accel' ? availTract : Math.min(availTract, fRollN + fAeroN + fGradeN + errV * 45_000);
      } else if (errV < -0.5) {
        // Gentle regenerative speed holding
        fTractionN = Math.max(-120_000, errV * 35_000);
      } else {
        fTractionN = Math.max(-80_000, Math.min(MAX_TRACT_N, fRollN + fAeroN + fGradeN));
      }
      pElectricMw = (fTractionN * v) / (fTractionN >= 0 ? 0.9e6 : 1.15e6);
    }

    const netN = fTractionN - fRollN - fAeroN - fGradeN - fEddyN - fMechBrakeN;
    return { fTractionN, fRollN, fAeroN, fGradeN, fEddyN, fMechBrakeN, pElectricMw, aMs2: netN / cfg.massKg };
  };

  return {
    reset(params) {
      const cfg = getCfg(params);
      lastAction = cfg.driveAction;
      t = 0;
      distM = 0;
      brakeStartDistM = 0;
      railTempC = 22;
      vMs = cfg.driveAction === 'accel' ? 0 : cfg.vTargetKmh / 3.6;
      histV = [[0, vMs * 3.6]];
    },
    step(dt, params) {
      const cfg = getCfg(params);
      if (cfg.driveAction !== lastAction) {
        lastAction = cfg.driveAction;
        if (cfg.driveAction === 'accel' && vMs < 1) {
          vMs = 0;
        } else if (cfg.driveAction === 'brake') {
          if (vMs < 5) vMs = cfg.vTargetKmh / 3.6;
          brakeStartDistM = distM;
        }
      }
      const sub = 5;
      const h = (dt * 2.5) / sub; // 2.5x timescale so 0→300 km/h & full stop unfold briskly!
      for (let i = 0; i < sub; i++) {
        const f = computeForces(vMs, cfg);
        vMs = Math.max(0, vMs + f.aMs2 * h);
        if (cfg.driveAction === 'brake' && vMs < 0.08) vMs = 0;
        distM += vMs * h;
        // Rail heating from eddy-current brake + cooling
        const eddyPowerKw = (f.fEddyN * vMs) / 1000;
        railTempC += (eddyPowerKw * 0.0022 - (railTempC - 22) * 0.025) * h;
        t += h;
      }
      if (histV.length === 0 || t - histV[histV.length - 1][0] >= 0.4) {
        histV.push([t, vMs * 3.6]);
        if (histV.length > 180) histV.shift();
      }
      const maskKey = `${cfg.trainShape}|${cfg.pantographOn}|${cfg.tunnelOn}`;
      if (maskKey !== lastMaskKey) {
        lastMaskKey = maskKey;
        lbm.setSolidMask(buildTrainVoxelMask(28, 12, 12, cfg.trainShape, cfg.pantographOn, cfg.tunnelOn));
        lbm.reset(0.08, Math.atan2(cfg.sidewindKmh / 3.6, Math.max(10, vMs)));
        lbm.step(8);
      } else {
        const uLat = Math.max(0.03, Math.min(0.12, (vMs + cfg.headwindKmh / 3.6) / 1000));
        const beta = Math.atan2(cfg.sidewindKmh / 3.6, Math.max(10, vMs));
        lbm.step(2, uLat, beta);
      }
    },
    snapshot(params): ExperimentSnapshot {
      const cfg = getCfg(params);
      const f = computeForces(vMs, cfg);
      const vKmh = vMs * 3.6;
      const phase: 'accel' | 'cruise' | 'curve' | 'brake' | 'manual' | 'stopped' =
        (cfg.driveAction === 'brake' || (cfg.driveAction === 'manual' && cfg.throttlePct < 0)) && vMs <= 0.1
          ? 'stopped'
          : cfg.driveAction;
      const curveOverSpeed = cfg.driveAction === 'curve' && vKmh > cfg.vCurveMaxKmh;

      const vRelMs = Math.max(8, vMs + cfg.headwindKmh / 3.6);
      const bodies: SceneBody3D[] = [];
      const trails: Trail3D[] = [];

      if (cfg.showFlow) {
        const turbScale = 0.45 + (cfg.turbulence / 22) * 1.15;
        const sidewindTan = (cfg.sidewindKmh / 3.6) / Math.max(12, vRelMs);
        const shapeWakeBoost = cfg.trainShape === 'boxfront' ? 1.65 : cfg.trainShape === 'shinkansen' ? 0.85 : 1.0;
        const sampleTrainFlow = (x: number, y0: number, z0: number): Vec3 => {
          const dxNose = x - 7.6;
          const upDecay = x > 7.6 ? Math.exp(-(dxNose * dxNose) / 10.24) : 0;
          const noseEnv = x <= 7.6 && x >= -21.7 ? Math.pow(Math.min(1, (7.6 - x) / 6.4), 0.58) : 0;
          const wakeEnv = x < -21.2 ? Math.min(1, (-21.2 - x) / 3.8) : 0;
          const wakeAmp = wakeEnv * turbScale * shapeWakeBoost * (0.16 + (cfg.cwFactor - 0.18) * 1.15);
          const wakeFreq = 0.24 * vRelMs;
          const wakeY = wakeAmp * Math.sin(x * 0.78 + t * wakeFreq + z0 * 0.95);
          const wakeZ = wakeAmp * 0.9 * Math.cos(x * 0.68 + t * wakeFreq + y0 * 0.82);

          const xNorm = Math.max(0, Math.min(1, (12.5 - x) / 37.5));
          const yNorm = Math.max(0, Math.min(1, y0 / 5.8));
          const zNorm = Math.max(0, Math.min(1, (z0 + 3.2) / 6.4));
          const [, lbmVy, lbmVz] = lbm.sampleVelocity(xNorm, yNorm, zNorm);

          const centerWeight = Math.exp(-(z0 * z0) / 1.85);
          const pantoBump = cfg.pantographOn && x < -11.0 && x > -14.8 ? 0.78 * Math.exp(-Math.pow((x + 12.9) / 1.2, 2)) * centerWeight : 0;
          const minRoofY = 0.85 + 3.28 * noseEnv * centerWeight + pantoBump;
          const y = Math.max(0.42, y0 + upDecay * 0.58 * centerWeight + Math.max(0, minRoofY - y0) + wakeY + lbmVy * 0.45);

          const sideEnv = x <= 7.6 && x >= -21.7 ? 1.66 * noseEnv * Math.exp(-Math.pow((y0 - 2.2) / 1.9, 2)) : 0;
          const zSign = z0 === 0 ? 0 : Math.sign(z0);
          const sideDrift = Math.max(0, 12.5 - x) * sidewindTan * 0.18;
          const z = z0 + zSign * (upDecay * 0.44 + Math.max(0, sideEnv - Math.abs(z0)) * 0.95) + wakeZ + lbmVz * 0.45 + sideDrift;
          return [x, y, z];
        };

        // True volumetric 3D streamline lattice: roof crest, upper/lower flanks, underbody & wake vortices
        const streamSpecs: Array<{ y0: number; z0: number; accent: 'electron' | 'magnetic' | 'lorentz' }> = [
          // Centerline & roof-crest layers
          { y0: 1.5, z0: 0, accent: 'lorentz' },
          { y0: 2.6, z0: 0, accent: 'electron' },
          { y0: 3.7, z0: 0, accent: 'electron' },
          { y0: 4.5, z0: 0, accent: 'magnetic' },
          { y0: 2.8, z0: -0.65, accent: 'electron' },
          { y0: 2.8, z0: 0.65, accent: 'electron' },
          { y0: 3.9, z0: -0.65, accent: 'magnetic' },
          { y0: 3.9, z0: 0.65, accent: 'magnetic' },
          // Both flanks (left & right)
          { y0: 1.2, z0: -1.45, accent: 'magnetic' },
          { y0: 1.2, z0: 1.45, accent: 'magnetic' },
          { y0: 2.2, z0: -1.45, accent: 'electron' },
          { y0: 2.2, z0: 1.45, accent: 'electron' },
          { y0: 3.2, z0: -1.45, accent: 'electron' },
          { y0: 3.2, z0: 1.45, accent: 'electron' },
          { y0: 1.7, z0: -2.05, accent: 'magnetic' },
          { y0: 1.7, z0: 2.05, accent: 'magnetic' },
          { y0: 2.9, z0: -2.05, accent: 'electron' },
          { y0: 2.9, z0: 2.05, accent: 'electron' },
          // Outer laminar envelope & underbody
          { y0: 0.65, z0: -0.95, accent: 'magnetic' },
          { y0: 0.65, z0: 0.95, accent: 'magnetic' },
          { y0: 2.3, z0: -2.65, accent: 'magnetic' },
          { y0: 2.3, z0: 2.65, accent: 'magnetic' },
          { y0: 4.8, z0: -1.35, accent: 'magnetic' },
          { y0: 4.8, z0: 1.35, accent: 'magnetic' },
        ];
        const smoothTrail = (pts: Vec3[], passes = 2): Vec3[] => {
          let cur = pts;
          for (let p = 0; p < passes; p++) {
            const next: Vec3[] = [cur[0]];
            for (let i = 1; i < cur.length - 1; i++) {
              next.push([
                0.25 * cur[i - 1][0] + 0.5 * cur[i][0] + 0.25 * cur[i + 1][0],
                0.25 * cur[i - 1][1] + 0.5 * cur[i][1] + 0.25 * cur[i + 1][1],
                0.25 * cur[i - 1][2] + 0.5 * cur[i][2] + 0.25 * cur[i + 1][2],
              ]);
            }
            next.push(cur[cur.length - 1]);
            cur = next;
          }
          return cur;
        };
        const activeStreams = cfg.flowStyle === 'dense' ? streamSpecs : streamSpecs.slice(0, 18);
        activeStreams.forEach((sp, idx) => {
          const pts: Vec3[] = [];
          const steps = 76;
          for (let s = 0; s <= steps; s++) {
            const x = 12.5 - (s / steps) * 37.5;
            pts.push(sampleTrainFlow(x, sp.y0, sp.z0));
          }
          trails.push({
            id: `wind-stream-${idx}`,
            points: smoothTrail(pts, 2),
            accent: cfg.flowStyle === 'vortices' && idx % 3 === 0 ? 'lorentz' : sp.accent,
            layer: 'fieldVectors',
          });
        });

        // 54 animated 3D volumetric airflow streak ribbons oriented along smooth centered-difference 3D flow tangent
        const particleCount = cfg.flowStyle === 'dense' ? 54 : 38;
        const flowSpeedVis = Math.max(8, vRelMs * 0.45);
        for (let p = 0; p < particleCount; p++) {
          const sp = streamSpecs[p % streamSpecs.length];
          const phaseOffset = (p * 37.5) / particleCount;
          const x = 12.5 - ((t * flowSpeedVis + phaseOffset) % 37.5);
          const p0 = sampleTrainFlow(x, sp.y0, sp.z0);
          const pPrev = sampleTrainFlow(x + 0.4, sp.y0, sp.z0);
          const pNext = sampleTrainFlow(x - 0.4, sp.y0, sp.z0);
          const dx = pNext[0] - pPrev[0];
          const dy = pNext[1] - pPrev[1];
          const dz = pNext[2] - pPrev[2];
          const yaw = Math.atan2(-dz, Math.abs(dx) + 1e-4);
          const pitch = Math.atan2(dy, Math.hypot(dx, dz) + 1e-4);
          const nearNose = x > 3.5 && x < 8.5 && Math.abs(sp.z0) < 1.3;
          const mat = nearNose ? 'glow:lorentz' : sp.accent === 'electron' ? 'glow:electron' : 'glow:magnetic';
          bodies.push({
            id: `wind-streak-${p}`,
            kind: 'box',
            position: p0,
            rotation: [0, yaw, pitch],
            scale: [0.85 + (vRelMs / 100) * 0.65, 0.045, 0.045],
            material: mat,
            layer: 'fieldVectors',
          });
        }

        // Pantograph Strouhal helical vortex street
        if (cfg.pantographOn) {
          for (let v = 0; v < 2; v++) {
            const pts: Vec3[] = [];
            const sign = v === 0 ? 1 : -1;
            for (let s = 0; s <= 64; s++) {
              const u = s / 64;
              const x = -12.9 - u * 12.5;
              const r = 0.14 + u * 0.34 * turbScale;
              const phi = u * 16 - t * Math.max(6, vRelMs * 0.35) + v * Math.PI;
              pts.push([x, 4.68 + Math.sin(phi) * r, sign * 0.28 + Math.cos(phi) * r]);
            }
            trails.push({ id: `wind-panto-vortex-${v}`, points: smoothTrail(pts, 2), accent: 'lorentz', layer: 'fieldVectors' });
          }
        }

        // Twin 3D counter-rotating trailing wake vortices behind tail
        for (let w = 0; w < 4; w++) {
          const pts: Vec3[] = [];
          const zBase = w < 2 ? -1.1 : 1.1;
          const dir = w % 2 === 0 ? 1 : -1;
          for (let s = 0; s <= 56; s++) {
            const u = s / 56;
            const x = -21.4 - u * 7.0;
            const r = (0.22 + u * 0.65) * shapeWakeBoost * (0.65 + 0.35 * turbScale);
            const phi = dir * (u * 12 - t * Math.max(5, vRelMs * 0.28)) + w * 1.57;
            pts.push([x, 2.15 + Math.sin(phi) * r, zBase + Math.cos(phi) * r]);
          }
          trails.push({ id: `wind-wake-vortex-${w}`, points: smoothTrail(pts, 2), accent: w % 2 === 0 ? 'lorentz' : 'magnetic', layer: 'fieldVectors' });
        }

        const qDyn = 0.5 * 1.225 * vRelMs * vRelMs;
        const stagR = Math.min(0.46, 0.26 + Math.sqrt(qDyn) * 0.0022);
        bodies.push({
          id: 'flow-stagnation',
          kind: 'sphere',
          position: [7.75, 1.85, 0],
          scale: [stagR, stagR, stagR],
          material: 'translucent:lorentz',
          layer: 'fieldVectors',
        });

        // Full-scale wind-tunnel intake portal at x = +12.8
        bodies.push(
          { id: 'tunnel-nozzle-top', kind: 'box', position: [12.8, 5.8, 0], scale: [0.16, 0.12, 6.4], material: 'darkSteel', layer: 'apparatus' },
          { id: 'tunnel-nozzle-bot', kind: 'box', position: [12.8, 0.15, 0], scale: [0.16, 0.12, 6.4], material: 'darkSteel', layer: 'apparatus' },
          { id: 'tunnel-nozzle-left', kind: 'box', position: [12.8, 2.98, -3.2], scale: [0.16, 5.65, 0.12], material: 'brass', layer: 'apparatus' },
          { id: 'tunnel-nozzle-right', kind: 'box', position: [12.8, 2.98, 3.2], scale: [0.16, 5.65, 0.12], material: 'brass', layer: 'apparatus' },
        );
      }

      // Speed-synced scrolling trackside poles & ground-speed markers
      for (let i = 0; i < 5; i++) {
        const px = 14 - ((distM + i * 7.6) % 38);
        bodies.push({
          id: `track-pole-${i}`,
          kind: 'cylinder',
          position: [px, 2.6, 3.1],
          scale: [0.09, 5.2, 0.09],
          material: 'darkSteel',
          layer: 'apparatus',
        });
      }
      for (let i = 0; i < 10; i++) {
        const mx = 14 - ((distM + i * 3.8) % 38);
        bodies.push({
          id: `track-mark-${i}`,
          kind: 'box',
          position: [mx, 0.14, i % 2 === 0 ? 2.28 : -2.28],
          scale: [0.55, 0.04, 0.14],
          material: 'brass',
          layer: 'measuring',
        });
      }

      const vectors: ExperimentSnapshot['vectors'] = [
        {
          id: 'vec-train-aero',
          origin: [7.8, 2.35, 0],
          dir: [-1, 0, 0],
          length: Math.min(5.5, Math.max(1.8, f.fAeroN / 18000)),
          accent: 'lorentz',
          label: 'F_Luft',
          layer: 'forceVectors',
        },
        ...(f.fTractionN > 100
          ? [
              {
                id: 'vec-train-traction',
                origin: [2.2, 1.1, 1.85] as [number, number, number],
                dir: [1, 0, 0] as [number, number, number],
                length: Math.min(5.0, Math.max(1.8, f.fTractionN / 45000)),
                accent: 'motion' as const,
                label: 'F_Zug',
                layer: 'forceVectors' as const,
              },
            ]
          : []),
        ...(f.fEddyN > 100
          ? [
              {
                id: 'vec-train-eddy',
                origin: [1.5, 0.72, 1.65] as [number, number, number],
                dir: [-1, 0, 0] as [number, number, number],
                length: Math.min(4.5, Math.max(1.5, f.fEddyN / 35000)),
                accent: 'magnetic' as const,
                label: 'F_Wirbel',
                layer: 'forceVectors' as const,
              },
            ]
          : []),
      ];

      const lbmForces = lbm.getForces(1.225 * cfg.rhoRatio, Math.max(5, vRelMs), 10.5);
      const probe = lbm.sampleProbe(cfg.probeX / 50, 0.45, 0.5, Math.max(5, vRelMs));
      const probeSceneX = 11.5 - (cfg.probeX / 50) * 34.0;
      bodies.push({
        id: 'pitot-probe',
        kind: 'sphere',
        position: [probeSceneX, 2.35, 0],
        scale: [0.22, 0.22, 0.22],
        material: 'glow:lorentz',
        layer: 'measuring',
      });
      if (cfg.tunnelOn) {
        bodies.push(
          { id: 'tunnel-arch-top', kind: 'box', position: [-6.5, 5.95, 0], scale: [34, 0.18, 6.8], material: 'labGlass', layer: 'housing' },
          { id: 'tunnel-wall-l', kind: 'box', position: [-6.5, 3.0, -3.4], scale: [34, 5.9, 0.16], material: 'labGlass', layer: 'housing' },
          { id: 'tunnel-wall-r', kind: 'box', position: [-6.5, 3.0, 3.4], scale: [34, 5.9, 0.16], material: 'labGlass', layer: 'housing' },
        );
      }

      const cpProfile = lbm.sampleCpProfileX(50);
      const dragCurve: Array<[number, number]> = [];
      for (let vk = 50; vk <= 360; vk += 15) {
        const vm = vk / 3.6;
        dragCurve.push([vk, (0.5 * 1.225 * cfg.rhoRatio * lbmForces.cw * 10.5 * vm * vm) / 1000]);
      }

      const activePlot: ExperimentSnapshot['plot'] =
        cfg.plotMode === 'cp'
          ? {
              title: 'Druckbeiwert c_p(x) entlang der Zuglänge (3D-LBM)',
              xLabel: 'Zuglänge x [m]',
              yLabel: 'Druckbeiwert c_p',
              xMin: 0,
              xMax: 50,
              yMin: -0.7,
              yMax: 1.05,
              cursorX: cfg.probeX,
              series: [
                { id: 'cp-active', label: `${cfg.trainShape.toUpperCase()} (aktiv)`, accent: 'motion', points: cpProfile },
                { id: 'cp-box', label: 'Regionalzug (Kastenfront)', accent: 'lorentz', points: boxRefCp },
              ],
            }
          : cfg.plotMode === 'drag'
            ? {
                title: 'Aerodynamischer Widerstand F_W(v) [kN]',
                xLabel: 'Tempo v [km/h]',
                yLabel: 'Widerstand F_W [kN]',
                xMin: 50,
                xMax: 360,
                yMin: 0,
                yMax: Math.max(80, dragCurve[dragCurve.length - 1][1] * 1.1),
                cursorX: vKmh,
                series: [{ id: 'fw-v', label: 'F_W(v) [kN]', accent: 'lorentz', points: dragCurve }],
              }
            : {
                title: 'Geschwindigkeitsverlauf v(t) des ICE-3 [km/h]',
                xLabel: 'Zeit t [s]',
                yLabel: 'Tempo v [km/h]',
                xMin: Math.max(0, t - 120),
                xMax: Math.max(120, t),
                yMin: 0,
                yMax: 380,
                series: [{ id: 'vtrain', label: 'v(t) [km/h]', accent: phase === 'brake' ? 'lorentz' : 'electric', points: histV }],
              };

      const strouhalHz = cfg.pantographOn ? (0.2 * vRelMs) / 0.12 : 0;

      const alphaRad = Math.atan(cfg.gradePct / 100);
      const fGravityKn = (cfg.massKg * CONST.g) / 1000;
      const fNormalKn = fGravityKn * Math.cos(alphaRad);
      const fCentripetalKn = (cfg.massKg * vMs * vMs) / cfg.curveRadiusM / 1000;
      const rhoKgM3 = 1.225 * cfg.rhoRatio;
      const qDynKpa = (0.5 * rhoKgM3 * vRelMs * vRelMs) / 1000;
      const mach = vRelMs / 340.3;
      const pAeroMw = (f.fAeroN * vMs) / 1e6;
      const massT = Math.round(cfg.massKg / 1000);

      return {
        experimentId: 'cap-highspeed-train',
        time: t,
        bodies,
        vectors,
        trails,
        annotations: [
          { id: 'ann-train-nose', position: [7.6, 2.8, 0], title: `Aerodynamik-Nase (${vKmh.toFixed(0)} km/h)`, detail: `Quadratischer Luftwiderstand F_Luft = ${(f.fAeroN / 1000).toFixed(1).replace('.', ',')} kN bei Gegenwind ${cfg.headwindKmh} km/h.` },
          { id: 'ann-train-eddy', position: [1.5, 1.2, 1.6], title: `Wirbelstrombremse (${(f.fEddyN / 1000).toFixed(0)} kN)`, detail: `Induzierte Gegenkraft nach Lenz; Schienentemperatur ${railTempC.toFixed(0)} °C.` },
        ],
        cameraPresets: [
          { id: 'overview', label: '3D-Windkanal Gesamt', position: [13.5, 6.8, 15.5], target: [-4.5, 2.2, 0] },
          { id: 'nose', label: 'Aerodynamik-Nase', position: [13.0, 3.6, 7.2], target: [4.5, 2.1, 0] },
          { id: 'bogie', label: 'Drehgestell & Schiene', position: [6.2, 2.1, 5.4], target: [1.5, 0.85, 0.4] },
        ],
        coordinateLegend: { xAxis: '+x: Fahrtrichtung / Anströmung', yAxis: '+y: Höhe / Auftrieb', zAxis: '+z: Spurweite / Querkraft' },
        defaultView: '3d',
        view2D: {
          kind: 'expansion2D',
          title: 'ICE-3 Hochgeschwindigkeitszug: Anfahren, Luftwiderstand, Kurvenüberhöhung & Wirbelstrombremse',
          variant: 'capTrain',
          capTrain: {
            phase,
            vKmh,
            vTargetKmh: cfg.vTargetKmh,
            distM,
            massKg: cfg.massKg,
            gradePct: cfg.gradePct,
            curveRadiusM: cfg.curveRadiusM,
            cantMm: cfg.cantMm,
            vCurveMaxKmh: cfg.vCurveMaxKmh,
            curveOverSpeed,
            headwindKmh: cfg.headwindKmh,
            fTractionKn: f.fTractionN / 1000,
            fAeroKn: f.fAeroN / 1000,
            fRollKn: f.fRollN / 1000,
            fGradeKn: f.fGradeN / 1000,
            fEddyKn: f.fEddyN / 1000,
            fMechBrakeKn: f.fMechBrakeN / 1000,
            fNetKn: (f.aMs2 * cfg.massKg) / 1000,
            fGravityKn,
            fNormalKn,
            fCentripetalKn,
            aMs2: f.aMs2,
            qDynKpa,
            mach,
            pAeroMw,
            pElectricMw: f.pElectricMw,
            railTempC,
            cwFactor: cfg.cwFactor,
            rhoKgM3,
            strouhalHz,
            pantographOn: cfg.pantographOn,
            tunnelOn: cfg.tunnelOn,
            showFlow: cfg.showFlow,
            flowStyle: cfg.flowStyle,
            turbulence: cfg.turbulence,
            trainShape: cfg.trainShape,
            time: t,
          },
        },
        statusBadge: curveOverSpeed
          ? { label: `KURVENTEMPO ZU HOCH! ${vKmh.toFixed(0)} > ${cfg.vCurveMaxKmh.toFixed(0)} km/h`, detail: `Radius ${cfg.curveRadiusM} m mit ${cfg.cantMm} mm Überhöhung überschritten!`, tone: 'alert' }
          : phase === 'stopped'
            ? { label: `ZUG STEHT! Bremsweg ${((distM - brakeStartDistM) / 1000).toFixed(2).replace('.', ',')} km`, detail: `Schienentemperatur: ${railTempC.toFixed(0)} °C`, tone: 'ok' }
            : phase === 'brake'
              ? { label: `VOLLBREMSUNG: ${vKmh.toFixed(0)} km/h (${Math.abs(f.aMs2).toFixed(2).replace('.', ',')} m/s²)`, detail: `Wirbelstrom ${(f.fEddyN / 1000).toFixed(0)} kN · Rückspeisung ${Math.abs(f.pElectricMw).toFixed(1).replace('.', ',')} MW`, tone: 'warn' }
              : { label: `${vKmh.toFixed(0)} km/h · Oberleitung ${f.pElectricMw >= 0 ? '+' : ''}${f.pElectricMw.toFixed(1).replace('.', ',')} MW`, detail: `F_Luft = ${(f.fAeroN / 1000).toFixed(1).replace('.', ',')} kN · F_Roll = ${(f.fRollN / 1000).toFixed(1).replace('.', ',')} kN`, tone: 'ok' },
        plot: activePlot,
        readouts: [
          { label: 'Tempo v', value: vKmh.toFixed(0), unit: 'km/h', accent: 'motion' },
          { label: 'Widerstand F_W', value: (lbmForces.dragN / 1000).toFixed(1).replace('.', ','), unit: 'kN', accent: 'lorentz' },
          { label: 'Pitot c_p', value: `${probe.cp >= 0 ? '+' : ''}${probe.cp.toFixed(2).replace('.', ',')}`, unit: `(${probe.speed.toFixed(0)} m/s)`, accent: 'electric' },
          { label: 'Beiwert c_W', value: lbmForces.cw.toFixed(2).replace('.', ','), unit: cfg.pantographOn ? `Sr=${strouhalHz.toFixed(0)}Hz` : '', accent: 'magnetic' },
        ],
        causalStepIndex: phase === 'brake' ? 2 : 1,
        statusText: `ICE-3 (${massT} t): ${vKmh.toFixed(0)} km/h · F_Luft = ${(f.fAeroN / 1000).toFixed(1).replace('.', ',')} kN · F_Wirbel = ${(f.fEddyN / 1000).toFixed(0)} kN · Schiene ${railTempC.toFixed(0)} °C`,
        metrics: {
          vKmh,
          distM,
          railTempC,
          fAeroKn: f.fAeroN / 1000,
          fEddyKn: f.fEddyN / 1000,
          pElectricMw: f.pElectricMw,
          vCurveMaxKmh: cfg.vCurveMaxKmh,
          curveOverSpeed: curveOverSpeed ? 1 : 0,
        },
      };
    },
  };
}

/**
 * CAP 7: Auto-Komplettsimulation — Autobahn, überhöhte Kurve, Aquaplaning & Vollbremsung
 * Verbindet Kinematik/Dynamik, Zentripetalkraft (Kamm'scher Kreis), Strömung (Luftwiderstand & Aquaplaning) und Brems-Thermik!
 */
export function createCapCarHighwayRuntime(): ExperimentRuntime {
  let t = 0;
  let vMs = 0;
  let distM = 0;
  let discTempC = 45;
  let histV: Array<[number, number]> = [[0, 0]];
  let lastScenario = 'highway';

  const getCfg = (params: ParamValues) => {
    const rawS = str(params, 'scenario', 'highway');
    const scenario: 'highway' | 'curve' | 'emergency' | 'manual' =
      rawS === 'curve' || rawS === 'emergency' || rawS === 'manual' ? rawS : 'highway';
    const rawSurf = str(params, 'surface', 'dry');
    const surface: 'dry' | 'wet' | 'ice' = rawSurf === 'wet' || rawSurf === 'ice' ? rawSurf : 'dry';
    const throttlePct = Math.max(-100, Math.min(100, num(params, 'throttlePct', 35)));
    const massKg = Math.max(900, Math.min(3000, num(params, 'massKg', 1650)));
    const cwA = Math.max(0.35, Math.min(1.4, num(params, 'cwA', 0.62)));
    const vTargetKmh = Math.max(30, Math.min(320, num(params, 'vTargetKmh', scenario === 'curve' ? 115 : 180)));
    const curveRadiusM = Math.max(40, Math.min(400, num(params, 'curveRadiusM', 120)));
    const bankDeg = Math.max(0, Math.min(18, num(params, 'bankDeg', 4)));
    const tirePressBar = Math.max(1.6, Math.min(3.2, num(params, 'tirePressBar', 2.4)));
    const powerKw = Math.max(50, Math.min(750, num(params, 'powerKw', 180)));

    const muBase = surface === 'dry' ? 0.96 : surface === 'wet' ? 0.56 : 0.16;
    // NASA / Horne aquaplaning speed formula: v_aqua [km/h] ≈ 63.4 * sqrt(p_bar)
    const vAquaKmh = 63.4 * Math.sqrt(tirePressBar);
    const bankRad = (bankDeg * Math.PI) / 180;
    const tanB = Math.tan(bankRad);
    // Exact banked-curve maximum speed: v_max = sqrt(R * g * (tan(β) + μ) / (1 - μ * tan(β)))
    const vCurveMaxMs = Math.sqrt((curveRadiusM * CONST.g * (tanB + muBase)) / Math.max(0.15, 1 - muBase * tanB));
    const vCurveMaxKmh = vCurveMaxMs * 3.6;

    return { scenario, surface, throttlePct, massKg, cwA, vTargetKmh, curveRadiusM, bankDeg, tirePressBar, powerKw, muBase, vAquaKmh, vCurveMaxKmh, bankRad };
  };

  return {
    reset(params) {
      const cfg = getCfg(params);
      lastScenario = cfg.scenario;
      t = 0;
      distM = 0;
      discTempC = 45;
      vMs = cfg.scenario === 'highway' ? 0 : cfg.vTargetKmh / 3.6;
      histV = [[0, vMs * 3.6]];
    },
    step(dt, params) {
      const cfg = getCfg(params);
      if (cfg.scenario !== lastScenario) {
        lastScenario = cfg.scenario;
        if (cfg.scenario !== 'manual') {
          distM = 0;
          vMs = cfg.scenario === 'highway' ? 0 : cfg.vTargetKmh / 3.6;
          discTempC = 45;
        }
      }
      const sub = 6;
      const h = Math.min(0.05, dt) / sub;
      for (let i = 0; i < sub; i++) {
        const vKmhNow = vMs * 3.6;
        const aqua = cfg.surface === 'wet' && vKmhNow >= cfg.vAquaKmh;
        const muEff = aqua ? 0.12 : cfg.muBase;
        const fDragN = 0.5 * 1.225 * cfg.cwA * vMs * vMs;
        const fRollN = 0.012 * cfg.massKg * CONST.g;
        let aMs2 = 0;

        if (cfg.scenario === 'emergency') {
          if (vMs > 0.08) {
            const fade = discTempC > 540 ? 0.72 : 1.0;
            const fBrakeN = muEff * cfg.massKg * CONST.g * fade;
            aMs2 = -(fBrakeN + fDragN + fRollN) / cfg.massKg;
            const brakePowerW = fBrakeN * vMs;
            discTempC += (brakePowerW / (460 * 18) - (discTempC - 35) * 0.015) * h;
          } else {
            vMs = 0;
          }
        } else if (cfg.scenario === 'manual') {
          const thr = cfg.throttlePct / 100;
          if (thr > 0.01) {
            const fDriveMax = Math.min(muEff * cfg.massKg * CONST.g * 0.65, (cfg.powerKw * 1000) / Math.max(4, vMs));
            aMs2 = (fDriveMax * thr - fDragN - fRollN) / cfg.massKg;
            discTempC = Math.max(40, discTempC - (discTempC - 40) * 0.04 * h);
          } else if (thr < -0.01 && vMs > 0.08) {
            const fade = discTempC > 540 ? 0.72 : 1.0;
            const fBrakeN = muEff * cfg.massKg * CONST.g * fade * (-thr);
            aMs2 = -(fBrakeN + fDragN + fRollN) / cfg.massKg;
            discTempC += ((fBrakeN * vMs) / (460 * 18) - (discTempC - 35) * 0.015) * h;
          } else {
            aMs2 = vMs > 0.02 ? -(fDragN + fRollN) / cfg.massKg : 0;
            discTempC = Math.max(40, discTempC - (discTempC - 40) * 0.04 * h);
          }
        } else if (cfg.scenario === 'curve') {
          const targetMs = cfg.vTargetKmh / 3.6;
          aMs2 = Math.max(-5, Math.min(4, (targetMs - vMs) * 1.8));
        } else {
          // Highway acceleration to vTargetKmh limited by power P/v & tire grip
          const targetMs = cfg.vTargetKmh / 3.6;
          const fDriveMax = Math.min(muEff * cfg.massKg * CONST.g * 0.65, (cfg.powerKw * 1000) / Math.max(4, vMs));
          if (vMs < targetMs - 0.2) {
            aMs2 = (fDriveMax - fDragN - fRollN) / cfg.massKg;
          } else {
            aMs2 = Math.max(-4, (targetMs - vMs) * 1.4);
          }
          discTempC = Math.max(40, discTempC - (discTempC - 40) * 0.04 * h);
        }

        vMs = Math.max(0, vMs + aMs2 * h);
        distM += vMs * h;
        t += h;
      }
      if (histV.length === 0 || t - histV[histV.length - 1][0] >= 0.12) {
        histV.push([t, vMs * 3.6]);
        if (histV.length > 180) histV.shift();
      }
    },
    snapshot(params): ExperimentSnapshot {
      const cfg = getCfg(params);
      const vKmh = vMs * 3.6;
      const aquaplaning = cfg.surface === 'wet' && vKmh >= cfg.vAquaKmh;
      const muEff = aquaplaning ? 0.12 : cfg.muBase;
      const fDragN = 0.5 * 1.225 * cfg.cwA * vMs * vMs;
      const fDriveN =
        cfg.scenario === 'highway'
          ? Math.min(muEff * cfg.massKg * CONST.g * 0.65, (cfg.powerKw * 1000) / Math.max(4, vMs))
          : cfg.scenario === 'manual' && cfg.throttlePct > 0
            ? Math.min(muEff * cfg.massKg * CONST.g * 0.65, (cfg.powerKw * 1000) / Math.max(4, vMs)) * (cfg.throttlePct / 100)
            : 0;
      const fBrakeN =
        cfg.scenario === 'emergency' && vMs > 0.1
          ? muEff * cfg.massKg * CONST.g
          : cfg.scenario === 'manual' && cfg.throttlePct < 0 && vMs > 0.1
            ? muEff * cfg.massKg * CONST.g * (-cfg.throttlePct / 100)
            : 0;
      const fCentripetalN = cfg.scenario === 'curve' ? (cfg.massKg * vMs * vMs) / cfg.curveRadiusM : 0;
      const fGripMaxN = muEff * cfg.massKg * CONST.g;
      const skidding = cfg.scenario === 'curve' && (vKmh > cfg.vCurveMaxKmh || aquaplaning);
      const aMs2 =
        fBrakeN > 0
          ? -(fBrakeN + fDragN) / cfg.massKg
          : fDriveN > 0
            ? (fDriveN - fDragN - 0.012 * cfg.massKg * CONST.g) / cfg.massKg
            : cfg.scenario === 'manual' && vMs > 0.02
              ? -(fDragN + 0.012 * cfg.massKg * CONST.g) / cfg.massKg
              : 0;
      const stopDistM = (vMs * vMs) / Math.max(0.5, 2 * muEff * CONST.g);

      // Braking distance vs speed curve for plot
      const brakePts: Array<[number, number]> = [];
      for (let vk = 20; vk <= 220; vk += 10) {
        const vm = vk / 3.6;
        const mEff = cfg.surface === 'wet' && vk >= cfg.vAquaKmh ? 0.14 : cfg.muBase;
        brakePts.push([vk, (vm * vm) / (2 * mEff * CONST.g)]);
      }

      return {
        experimentId: 'cap-car-highway',
        time: t,
        bodies: ANCHOR_2D('cap-car-highway'),
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Fahrdynamik 2D', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'curve', label: 'Kurve & Haftung', position: [0, 4, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: 'Fahrbahn / Kurve (Kamm-Kreis)', yAxis: 'Tempo v [km/h] & Kräfte [kN]' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title:
            cfg.scenario === 'curve'
              ? `Auto in überhöhter Kurve (R = ${cfg.curveRadiusM} m, β = ${cfg.bankDeg}°): Zentripetalkraft & Haftgrenze`
              : cfg.scenario === 'emergency'
                ? 'Autobahn-Vollbremsung: Haftreibung, Aquaplaning & glühende Bremsscheiben'
                : 'Autobahn-Fahrdynamik: Anfahren, Luftwiderstand F_W ∝ v² & Bremsweg',
          variant: 'capCarHighway',
          capCarHighway: {
            scenario: cfg.scenario,
            surface: cfg.surface,
            vKmh,
            aMs2,
            distM,
            curveRadiusM: cfg.curveRadiusM,
            bankDeg: cfg.bankDeg,
            vCurveMaxKmh: cfg.vCurveMaxKmh,
            skidding,
            aquaplaning,
            fDriveKn: fDriveN / 1000,
            fDragKn: fDragN / 1000,
            fCentripetalKn: fCentripetalN / 1000,
            fGripMaxKn: fGripMaxN / 1000,
            fBrakeKn: fBrakeN / 1000,
            discTempC,
            stopDistM,
            time: t,
          },
        },
        statusBadge: aquaplaning
          ? { label: `AQUAPLANING! v = ${vKmh.toFixed(0)} ≥ ${cfg.vAquaKmh.toFixed(0)} km/h (Reifen schwimmt auf!)`, detail: `Wasserkeil senkt μ auf ~0,12 → Bremsweg ${stopDistM.toFixed(0)} m!`, tone: 'alert' }
          : skidding
            ? { label: `AUSBRUCH IN DER KURVE! ${vKmh.toFixed(0)} > v_max (${cfg.vCurveMaxKmh.toFixed(0)} km/h)`, detail: `F_Z = ${(fCentripetalN / 1000).toFixed(1).replace('.', ',')} kN übersteigt Haftgrenze!`, tone: 'alert' }
            : cfg.scenario === 'emergency' && vMs <= 0.1
              ? { label: `STILLSTAND nach ${distM.toFixed(1).replace('.', ',')} m!`, detail: `Bremsscheiben auf ${discTempC.toFixed(0)} °C erhitzt`, tone: 'ok' }
              : { label: `${vKmh.toFixed(0)} km/h · Bremsweg ${stopDistM.toFixed(0)} m (${cfg.surface === 'dry' ? 'trocken' : cfg.surface === 'wet' ? 'nass' : 'Glatteis'})`, detail: cfg.scenario === 'curve' ? `Kurvenlimit v_max = ${cfg.vCurveMaxKmh.toFixed(0)} km/h · F_Z = ${(fCentripetalN / 1000).toFixed(1).replace('.', ',')} kN` : `F_Luft = ${(fDragN / 1000).toFixed(2).replace('.', ',')} kN · Scheibe ${discTempC.toFixed(0)} °C`, tone: 'ok' },
        plot: {
          title: 'Bremsweg s_Brems(v) nach Fahrbahnzustand (quadratisch ∝ v²!)',
          xLabel: 'Geschwindigkeit v [km/h]',
          yLabel: 'Bremsweg [m]',
          xMin: 20,
          xMax: 220,
          yMin: 0,
          yMax: cfg.surface === 'ice' ? 950 : cfg.surface === 'wet' ? 480 : 240,
          cursorX: Math.min(220, Math.max(20, vKmh)),
          series: [{ id: 'sbrake', label: 's_Brems(v) [m]', accent: 'lorentz', points: brakePts }],
        },
        readouts: [
          { label: 'Tempo v', value: vKmh.toFixed(0), unit: 'km/h', accent: 'motion' },
          { label: cfg.scenario === 'curve' ? 'F_Zentripetal' : 'F_Luft (v²)', value: (cfg.scenario === 'curve' ? fCentripetalN / 1000 : fDragN / 1000).toFixed(2).replace('.', ','), unit: 'kN', accent: 'electric' },
          { label: 'v_Kurve,max', value: cfg.vCurveMaxKmh.toFixed(0), unit: 'km/h', accent: skidding ? 'lorentz' : 'magnetic' },
          { label: 'Bremsweg / T', value: `${stopDistM.toFixed(0)} m · ${discTempC.toFixed(0)}`, unit: '°C', accent: 'lorentz' },
        ],
        causalStepIndex: skidding || aquaplaning ? 2 : 1,
        statusText: `${vKmh.toFixed(0)} km/h (${cfg.surface === 'dry' ? 'trocken' : cfg.surface === 'wet' ? 'nass' : 'Glatteis'}) · Bremsweg ${stopDistM.toFixed(0)} m · Kurvenlimit ${cfg.vCurveMaxKmh.toFixed(0)} km/h · Scheibe ${discTempC.toFixed(0)} °C`,
        metrics: { vKmh, stopDistM, vCurveMaxKmh: cfg.vCurveMaxKmh, skidding: skidding ? 1 : 0, aquaplaning: aquaplaning ? 1 : 0, discTempC },
      };
    },
  };
}
