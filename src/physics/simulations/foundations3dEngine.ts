import { CONST } from '../constants';
import { rk4Step } from '../integrators/rk4';
import { yoshidaStep } from '../integrators/symplectic';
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
// 6 NEW VERSTÄNDNIS- & GRUNDLAGEN-SIMULATIONEN (5 HD-3D + 1 2D-PRÄZISION):
//   1. found-forces-3d       (Kräfteparallelogramm & Gleichgewicht HD-3D)
//   2. found-lever-torque    (Hebelgesetz & Drehmoment HD-3D)
//   3. found-energy-skate    (Energieerhaltung U-Bahn HD-3D)
//   4. found-wave-basics     (Transversal- vs. Longitudinalwelle HD-3D)
//   5. found-heat-conduction (Wärmeleitung im 3D-Teilchenmodell HD-3D)
//   6. found-ohm-water       (Spannung, Strom & Widerstand verstehen 2D)
// ============================================================================

/** F1: Kräfteparallelogramm & Kräftegleichgewicht (HD-3D Kräftetisch mit 360°-Skala!) */
export function createFoundForces3dRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const f1N = Math.max(1, Math.min(20, num(params, 'f1N', 10)));
    const ang1Deg = Math.max(-180, Math.min(180, num(params, 'ang1Deg', 25)));
    const f2N = Math.max(1, Math.min(20, num(params, 'f2N', 8)));
    const ang2Deg = Math.max(-180, Math.min(180, num(params, 'ang2Deg', 110)));
    const showEquilibrant = bool(params, 'showEquilibrant', true);

    const a1 = (ang1Deg * Math.PI) / 180;
    const a2 = (ang2Deg * Math.PI) / 180;
    const fx1 = f1N * Math.cos(a1);
    const fz1 = -f1N * Math.sin(a1);
    const fx2 = f2N * Math.cos(a2);
    const fz2 = -f2N * Math.sin(a2);
    const fxRes = fx1 + fx2;
    const fzRes = fz1 + fz2;
    const fResN = Math.hypot(fxRes, fzRes);
    const resDeg = (Math.atan2(-fzRes, fxRes) * 180) / Math.PI;
    return { f1N, ang1Deg, f2N, ang2Deg, showEquilibrant, a1, a2, fx1, fz1, fx2, fz2, fxRes, fzRes, fResN, resDeg };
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
      const tableY = 1.08;
      const rTable = 1.65;
      const vScale = 0.068;

      const p1: Vec3 = [c.fx1 * vScale, tableY + 0.14, c.fz1 * vScale];
      const p2: Vec3 = [c.fx2 * vScale, tableY + 0.14, c.fz2 * vScale];
      const pRes: Vec3 = [c.fxRes * vScale, tableY + 0.14, c.fzRes * vScale];

      // Rim pulley anchors around 360° force table
      const rim1: Vec3 = [Math.cos(c.a1) * rTable, tableY + 0.14, -Math.sin(c.a1) * rTable];
      const rim2: Vec3 = [Math.cos(c.a2) * rTable, tableY + 0.14, -Math.sin(c.a2) * rTable];
      const eqAng = Math.atan2(-c.fzRes, c.fxRes) + Math.PI;
      const rimEq: Vec3 = [Math.cos(eqAng) * rTable, tableY + 0.14, -Math.sin(eqAng) * rTable];

      const w1Y = 0.45 + (1 - c.f1N / 22) * 0.35;
      const w1H = 0.1 + c.f1N * 0.014;
      const w2Y = 0.45 + (1 - c.f2N / 22) * 0.35;
      const w2H = 0.1 + c.f2N * 0.014;
      const wEqY = 0.44 + (1 - Math.min(25, c.fResN) / 28) * 0.3;
      const wEqH = 0.1 + Math.min(25, c.fResN) * 0.012;

      const bodies: SceneBody3D[] = [
        // Heavy laboratory tripod pedestal + graduated circular force table (exact radius rTable = 1.65!)
        { id: 'ft-base', kind: 'cylinder', position: [0, 0.06, 0], scale: [1.35, 0.12, 1.35], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'ft-pillar', kind: 'cylinder', position: [0, 0.56, 0], scale: [0.16, 0.92, 0.16], material: 'darkSteel', layer: 'apparatus' },
        { id: 'ft-table', kind: 'cylinder', position: [0, tableY, 0], scale: [rTable, 0.12, rTable], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'ft-rim', kind: 'torus', position: [0, tableY + 0.07, 0], rotation: [Math.PI / 2, 0, 0], scale: [rTable, rTable, 0.18], material: 'brushedAlu', layer: 'measuring' },
        // Central brass force ring & alignment pin
        { id: 'ft-pin', kind: 'cylinder', position: [0, tableY + 0.14, 0], scale: [0.04, 0.24, 0.04], material: 'enamelSilver', layer: 'measuring' },
        { id: 'ft-ring', kind: 'torus', position: [0, tableY + 0.14, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.14, 0.14, 0.35], material: 'brass', layer: 'apparatus' },
        // Pulley 1 (tangential axle!) + hanging brass mass 1 cleanly OUTSIDE tabletop!
        { id: 'ft-pulley-1', kind: 'cylinder', position: rim1, rotation: [0, c.a1 + Math.PI / 2, Math.PI / 2], scale: [0.14, 0.05, 0.14], material: 'brass', layer: 'apparatus' },
        { id: 'ft-weight-1', kind: 'cylinder', position: [rim1[0] * 1.1, w1Y, rim1[2] * 1.1], scale: [0.14, w1H, 0.14], material: 'glow:electric', layer: 'apparatus' },
        // Pulley 2 + hanging brass mass 2
        { id: 'ft-pulley-2', kind: 'cylinder', position: rim2, rotation: [0, c.a2 + Math.PI / 2, Math.PI / 2], scale: [0.14, 0.05, 0.14], material: 'brass', layer: 'apparatus' },
        { id: 'ft-weight-2', kind: 'cylinder', position: [rim2[0] * 1.1, w2Y, rim2[2] * 1.1], scale: [0.14, w2H, 0.14], material: 'glow:magnetic', layer: 'apparatus' },
      ];

      if (c.showEquilibrant && c.fResN > 0.2) {
        bodies.push(
          { id: 'ft-pulley-eq', kind: 'cylinder', position: rimEq, rotation: [0, eqAng + Math.PI / 2, Math.PI / 2], scale: [0.14, 0.05, 0.14], material: 'enamelSilver', layer: 'apparatus' },
          { id: 'ft-weight-eq', kind: 'cylinder', position: [rimEq[0] * 1.1, wEqY, rimEq[2] * 1.1], scale: [0.15, wEqH, 0.15], material: 'glow:motion', layer: 'apparatus' }
        );
      }

      const trails: Trail3D[] = [
        { id: 'ft-string-1', points: [[0, tableY + 0.14, 0], rim1, [rim1[0] * 1.1, w1Y + w1H * 0.5, rim1[2] * 1.1]], accent: 'electric', layer: 'trajectory' },
        { id: 'ft-string-2', points: [[0, tableY + 0.14, 0], rim2, [rim2[0] * 1.1, w2Y + w2H * 0.5, rim2[2] * 1.1]], accent: 'magnetic', layer: 'trajectory' },
        ...(c.showEquilibrant && c.fResN > 0.2
          ? [
              { id: 'ft-string-eq', points: [[0, tableY + 0.14, 0] as Vec3, rimEq, [rimEq[0] * 1.1, wEqY + wEqH * 0.5, rimEq[2] * 1.1] as Vec3], accent: 'motion' as const, layer: 'trajectory' as const },
            ]
          : []),
        // Parallelogram completion lines showing vector addition geometrically!
        { id: 'ft-para-1', points: [p1, pRes], accent: 'magnetic', layer: 'measuring' },
        { id: 'ft-para-2', points: [p2, pRes], accent: 'electric', layer: 'measuring' },
      ];

      const vectors = [
        { id: 'vec-f1', origin: [0, tableY + 0.15, 0] as Vec3, dir: [Math.cos(c.a1), 0, -Math.sin(c.a1)] as Vec3, length: c.f1N * vScale, accent: 'electric' as const, label: '\\vec{F}_1', layer: 'forceVectors' as const, magnitudeText: `${c.f1N.toFixed(1).replace('.', ',')} N` },
        { id: 'vec-f2', origin: [0, tableY + 0.15, 0] as Vec3, dir: [Math.cos(c.a2), 0, -Math.sin(c.a2)] as Vec3, length: c.f2N * vScale, accent: 'magnetic' as const, label: '\\vec{F}_2', layer: 'forceVectors' as const, magnitudeText: `${c.f2N.toFixed(1).replace('.', ',')} N` },
        ...(c.fResN > 0.15
          ? [
              { id: 'vec-fres', origin: [0, tableY + 0.17, 0] as Vec3, dir: [c.fxRes / c.fResN, 0, c.fzRes / c.fResN] as Vec3, length: c.fResN * vScale, accent: 'lorentz' as const, label: '\\vec{F}_{\\text{res}}', layer: 'forceVectors' as const, formula: '\\vec{F}_{\\text{res}} = \\vec{F}_1 + \\vec{F}_2', magnitudeText: `${c.fResN.toFixed(2).replace('.', ',')} N` },
            ]
          : []),
        ...(c.showEquilibrant && c.fResN > 0.15
          ? [
              { id: 'vec-feq', origin: [0, tableY + 0.17, 0] as Vec3, dir: [-c.fxRes / c.fResN, 0, -c.fzRes / c.fResN] as Vec3, length: c.fResN * vScale, accent: 'motion' as const, label: '\\vec{F}_{\\text{Gegen}}', layer: 'forceVectors' as const, magnitudeText: `${c.fResN.toFixed(2).replace('.', ',')} N` },
            ]
          : []),
      ];

      // Plot F_res vs angle difference Δα (0°..180° — Kosinussatz!)
      const cosPts: Array<[number, number]> = [];
      for (let da = 0; da <= 180; da += 5) {
        cosPts.push([da, Math.sqrt(c.f1N * c.f1N + c.f2N * c.f2N + 2 * c.f1N * c.f2N * Math.cos((da * Math.PI) / 180))]);
      }
      const deltaDeg = Math.abs(((c.ang2Deg - c.ang1Deg + 540) % 360) - 180);

      return {
        experimentId: 'found-forces-3d',
        time: t,
        bodies,
        vectors,
        trails,
        cameraPresets: [
          { id: 'overview', label: 'Kräftetisch 3D', position: [2.8, 3.2, 3.2], target: [0, 1.0, 0] },
          { id: 'top', label: 'Draufsicht (Parallelogramm)', position: [0.02, 4.9, 0.02], target: [0, 1.1, 0] },
        ],
        annotations: [
          { id: 'ann-ft-ring', position: [0, tableY + 0.35, 0], title: c.showEquilibrant ? 'Kräftegleichgewicht (ΣF = 0)' : 'Resultierende Kraft F_res', detail: 'Kräfte addieren sich als Vektoren im Parallelogramm, nicht einfach als Zahlen!' },
        ],
        coordinateLegend: { xAxis: '+x: 0°-Achse', yAxis: '+y: Tisch-Normale', zAxis: '−z: 90°-Achse' },
        view2D: {
          kind: 'expansion2D',
          title: 'Kräfteparallelogramm (2D-Konstruktion): Vektoraddition & Kosinussatz',
          variant: 'foundForces2d',
          foundForces2d: { f1N: c.f1N, ang1Deg: c.ang1Deg, f2N: c.f2N, ang2Deg: c.ang2Deg, fResN: c.fResN, resDeg: c.resDeg, balanced: c.showEquilibrant },
        },
        statusBadge: {
          label: `F_res = ${c.fResN.toFixed(2).replace('.', ',')} N (Richtung ${c.resDeg.toFixed(0)}°) · Δα = ${deltaDeg.toFixed(0)}°`,
          detail: c.showEquilibrant ? 'Gegenkraft F_Gegen = −F_res hält den Ring exakt mittig im Gleichgewicht!' : 'Ohne Gegenkraft beschleunigt der Ring in Richtung F_res',
          tone: c.showEquilibrant ? 'ok' : 'warn',
        },
        plot: {
          title: 'Resultierende Kraft nach dem Kosinussatz',
          xLabel: 'Winkel Δα zwischen F₁ & F₂ [°]',
          yLabel: 'Resultierende [N]',
          xMin: 0,
          xMax: 180,
          yMin: 0,
          yMax: c.f1N + c.f2N + 2,
          cursorX: deltaDeg,
          series: [{ id: 'fres', label: 'Resultierende [N]', accent: 'lorentz', points: cosPts }],
        },
        readouts: [
          { label: '$F_{\\text{res}}$', value: c.fResN.toFixed(2).replace('.', ','), unit: 'N', accent: 'lorentz' },
          { label: '$F_x \\,/\\, F_y$', value: `${c.fxRes.toFixed(1).replace('.', ',')} / ${(-c.fzRes).toFixed(1).replace('.', ',')}`, unit: 'N', accent: 'electric' },
          { label: 'Winkel $\\alpha_{\\text{res}}$', value: c.resDeg.toFixed(1).replace('.', ','), unit: '°', accent: 'magnetic' },
          { label: 'Summe $F_1 + F_2$', value: (c.f1N + c.f2N).toFixed(1).replace('.', ','), unit: 'N', accent: 'neutral' },
        ],
        causalStepIndex: c.showEquilibrant ? 2 : 1,
        statusText: `F₁ = ${c.f1N} N (${c.ang1Deg}°), F₂ = ${c.f2N} N (${c.ang2Deg}°) → Resultierende = ${c.fResN.toFixed(2).replace('.', ',')} N (${c.resDeg.toFixed(1).replace('.', ',')}°)`,
        metrics: { fResN: c.fResN, resDeg: c.resDeg, deltaDeg },
      };
    },
  };
}

/** F2: Hebelgesetz & Drehmoment (HD-3D Messing-Hebelwaage mit verschiebbaren Gewichten!) */
export function createFoundLeverTorqueRuntime(): ExperimentRuntime {
  let t = 0;
  let tiltRad = 0;
  let omegaTilt = 0;

  const calc = (params: ParamValues) => {
    const m1Kg = Math.max(0.5, Math.min(10, num(params, 'm1Kg', 4)));
    const r1M = Math.max(0.2, Math.min(2.0, num(params, 'r1M', 1.2)));
    const m2Kg = Math.max(0.5, Math.min(10, num(params, 'm2Kg', 6)));
    const r2M = Math.max(0.2, Math.min(2.0, num(params, 'r2M', 0.8)));
    const tau1Nm = m1Kg * CONST.g * r1M; // counterclockwise (+)
    const tau2Nm = m2Kg * CONST.g * r2M; // clockwise (−)
    const netTau = tau1Nm - tau2Nm;
    const balanced = Math.abs(netTau) < 0.35;
    return { m1Kg, r1M, m2Kg, r2M, tau1Nm, tau2Nm, netTau, balanced };
  };

  return {
    reset() {
      t = 0;
      tiltRad = 0;
      omegaTilt = 0;
    },
    step(dt, params) {
      const c = calc(params);
      const h = Math.min(0.05, dt);
      t += h;
      const inertia = 8 + c.m1Kg * c.r1M * c.r1M + c.m2Kg * c.r2M * c.r2M;
      // Gentle restoring torque near pivot + damping so beam tilts realistically to max ±22°!
      const alpha = (c.netTau - 36 * tiltRad) / inertia;
      omegaTilt = (omegaTilt + alpha * h) * Math.exp(-3.2 * h);
      tiltRad = Math.max(-0.36, Math.min(0.36, tiltRad + omegaTilt * h));
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const pivotY = 1.28;
      const cosT = Math.cos(tiltRad);
      const sinT = Math.sin(tiltRad);
      const x1 = -c.r1M * 1.15;
      const x2 = c.r2M * 1.15;
      const m1H = 0.16 + c.m1Kg * 0.05;
      const m2H = 0.16 + c.m2Kg * 0.05;
      const off1 = 0.05 + m1H * 0.5;
      const off2 = 0.05 + m2H * 0.5;
      // Offset masses & notches strictly along tilted beam normal (-sinT, cosT) -> zero shear or floating!
      const pos1: Vec3 = [x1 * cosT - off1 * sinT, pivotY + x1 * sinT + off1 * cosT, 0];
      const pos2: Vec3 = [x2 * cosT - off2 * sinT, pivotY + x2 * sinT + off2 * cosT, 0];

      const bodies: SceneBody3D[] = [
        { id: 'lv-base', kind: 'box', position: [0, 0.08, 0], scale: [4.9, 0.16, 1.3], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'lv-stand', kind: 'cone', position: [0, 0.72, 0], scale: [0.36, 1.14, 0.36], material: 'darkSteel', layer: 'apparatus' },
        { id: 'lv-axle', kind: 'cylinder', position: [0, pivotY, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.1, 0.42, 0.1], material: 'brass', layer: 'apparatus' },
        // Tilting graduated lever beam
        { id: 'lv-beam', kind: 'box', position: [0, pivotY, 0], rotation: [0, 0, tiltRad], scale: [4.8, 0.1, 0.24], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'lv-center-mark', kind: 'box', position: [-0.06 * sinT, pivotY + 0.06 * cosT, 0], rotation: [0, 0, tiltRad], scale: [0.06, 0.06, 0.28], material: c.balanced ? 'glow:motion' : 'glow:lorentz', layer: 'measuring' },
        // Left & right brass calibration mass stacks seated flush on tilted beam
        { id: 'lv-mass-1', kind: 'cylinder', position: pos1, rotation: [0, 0, tiltRad], scale: [0.24 + c.m1Kg * 0.015, m1H, 0.24 + c.m1Kg * 0.015], material: 'brass', layer: 'apparatus' },
        { id: 'lv-mass-2', kind: 'cylinder', position: pos2, rotation: [0, 0, tiltRad], scale: [0.24 + c.m2Kg * 0.015, m2H, 0.24 + c.m2Kg * 0.015], material: 'brushedCopper', layer: 'apparatus' },
        // Scale notch markers along beam (-2m, -1m, +1m, +2m)
        ...[-2.3, -1.15, 1.15, 2.3].map((nx, idx) => ({
          id: `lv-notch-${idx}`,
          kind: 'box' as const,
          position: [nx * cosT - 0.055 * sinT, pivotY + nx * sinT + 0.055 * cosT, 0] as Vec3,
          rotation: [0, 0, tiltRad] as Vec3,
          scale: [0.03, 0.04, 0.26] as Vec3,
          material: 'darkSteel' as const,
          layer: 'measuring' as const,
        })),
      ];

      return {
        experimentId: 'found-lever-torque',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-lv-f1', origin: pos1, dir: [0, -1, 0], length: 0.25 + c.m1Kg * 0.08, accent: 'electric', label: '\\vec{F}_1', layer: 'forceVectors', magnitudeText: `${(c.m1Kg * CONST.g).toFixed(1).replace('.', ',')} N` },
          { id: 'vec-lv-f2', origin: pos2, dir: [0, -1, 0], length: 0.25 + c.m2Kg * 0.08, accent: 'magnetic', label: '\\vec{F}_2', layer: 'forceVectors', magnitudeText: `${(c.m2Kg * CONST.g).toFixed(1).replace('.', ',')} N` },
        ],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Hebelwaage 3D', position: [0, 2.1, 5.2], target: [0, 1.2, 0] },
          { id: 'pivot', label: 'Drehpunkt & Balken', position: [1.6, 2.0, 2.6], target: [0, 1.28, 0] },
        ],
        annotations: [
          { id: 'ann-lv-eq', position: [0, pivotY + 0.42, 0], title: c.balanced ? 'Im Gleichgewicht! M₁ = M₂' : 'Netto-Drehmoment kippt Balken', detail: 'Nicht die Masse allein, sondern Kraft × Hebelarm (M = F·r) entscheidet!' },
        ],
        coordinateLegend: { xAxis: '±x: Hebelarm r [m]', yAxis: '+y: Höhe', zAxis: '+z: Drehachse M' },
        view2D: {
          kind: 'expansion2D',
          title: 'Hebelgesetz: Drehmoment-Waage (M₁ = F₁·r₁ vs. M₂ = F₂·r₂)',
          variant: 'foundLever2d',
          foundLever2d: { m1Kg: c.m1Kg, r1M: c.r1M, m2Kg: c.m2Kg, r2M: c.r2M, tau1Nm: c.tau1Nm, tau2Nm: c.tau2Nm, tiltDeg: (tiltRad * 180) / Math.PI, balanced: c.balanced },
        },
        statusBadge: c.balanced
          ? { label: `GLEICHGEWICHT! M₁ = M₂ = ${c.tau1Nm.toFixed(1).replace('.', ',')} N·m`, detail: `${c.m1Kg} kg × ${c.r1M.toFixed(1).replace('.', ',')} m = ${c.m2Kg} kg × ${c.r2M.toFixed(1).replace('.', ',')} m`, tone: 'ok' }
          : { label: c.netTau > 0 ? `Kippt nach LINKS (ΔM = +${c.netTau.toFixed(1).replace('.', ',')} N·m)` : `Kippt nach RECHTS (ΔM = ${c.netTau.toFixed(1).replace('.', ',')} N·m)`, detail: `M₁ = ${c.tau1Nm.toFixed(1).replace('.', ',')} vs. M₂ = ${c.tau2Nm.toFixed(1).replace('.', ',')} N·m`, tone: 'warn' },
        plot: {
          title: 'Drehmoment-Vergleich M₁ (links) vs. M₂ (rechts) [N·m]',
          xLabel: 'Hebelseite',
          yLabel: 'M [N·m]',
          xMin: 0,
          xMax: 3,
          yMin: 0,
          yMax: Math.max(80, c.tau1Nm * 1.2, c.tau2Nm * 1.2),
          series: [],
          bars: [
            { label: 'Links M₁', value: c.tau1Nm, max: Math.max(80, c.tau1Nm * 1.2, c.tau2Nm * 1.2), accent: 'electric' },
            { label: 'Rechts M₂', value: c.tau2Nm, max: Math.max(80, c.tau1Nm * 1.2, c.tau2Nm * 1.2), accent: 'magnetic' },
          ],
        },
        readouts: [
          { label: 'M₁ (links)', value: c.tau1Nm.toFixed(1).replace('.', ','), unit: 'N·m', accent: 'electric' },
          { label: 'M₂ (rechts)', value: c.tau2Nm.toFixed(1).replace('.', ','), unit: 'N·m', accent: 'magnetic' },
          { label: '$\\Delta M_{\\text{netto}}$', value: c.netTau.toFixed(1).replace('.', ','), unit: 'N·m', accent: c.balanced ? 'motion' : 'lorentz' },
          { label: 'Neigung', value: ((tiltRad * 180) / Math.PI).toFixed(1).replace('.', ','), unit: '°', accent: 'neutral' },
        ],
        causalStepIndex: c.balanced ? 2 : 1,
        statusText: `M₁ = ${c.tau1Nm.toFixed(1).replace('.', ',')} N·m vs. M₂ = ${c.tau2Nm.toFixed(1).replace('.', ',')} N·m (${c.balanced ? 'ausbalanciert!' : 'nicht im Gleichgewicht'})`,
        metrics: { tau1Nm: c.tau1Nm, tau2Nm: c.tau2Nm, m1Kg: c.m1Kg, m2Kg: c.m2Kg, balanced: c.balanced ? 1 : 0 },
      };
    },
  };
}

/** F3: Energieerhaltung auf der U-Bahn (HD-3D Parabelbahn mit Kugel, Reibung & Live-Energiebalken!) */
export function createFoundEnergySkateRuntime(): ExperimentRuntime {
  let t = 0;
  let xPos = -2.2;
  let vx = 0;
  let eThermJ = 0;
  let lastSkateSig = '';
  let histEkin: Array<[number, number]> = [[0, 0]];
  let histEpot: Array<[number, number]> = [[0, 100]];
  const A_CURVE = 0.42; // y(x) = A * x^2

  const getCfg = (params: ParamValues) => {
    const startX = Math.max(0.8, Math.min(2.4, num(params, 'startX', 2.2)));
    const massKg = Math.max(1, Math.min(80, num(params, 'massKg', 25)));
    const friction = Math.max(0, Math.min(0.18, num(params, 'friction', 0.0)));
    const rawP = str(params, 'planet', 'earth');
    const gravity = rawP === 'moon' ? 1.62 : rawP === 'jupiter' ? 24.79 : CONST.g;
    const y0 = A_CURVE * startX * startX;
    const eTotJ = massKg * gravity * y0;
    const sig = `${startX.toFixed(2)}|${rawP}`;
    return { startX, massKg, friction, gravity, y0, eTotJ, planet: rawP, sig };
  };

  return {
    reset(params) {
      const cfg = getCfg(params);
      t = 0;
      xPos = -cfg.startX;
      vx = 0;
      eThermJ = 0;
      lastSkateSig = cfg.sig;
      histEkin = [[0, 0]];
      histEpot = [[0, cfg.eTotJ]];
    },
    step(dt, params) {
      const cfg = getCfg(params);
      if (cfg.sig !== lastSkateSig) {
        xPos = -cfg.startX;
        vx = 0;
        eThermJ = 0;
        lastSkateSig = cfg.sig;
      }
      const sub = 6;
      const h = Math.min(0.05, dt) / sub;

      if (cfg.friction <= 1e-9) {
        // Frictionless branch: exact separable Hamiltonian in arc-length coordinate s(x)
        // H(s, v_s) = 0.5 * v_s^2 + g * A * x(s)^2 -> 4th-order symplectic Yoshida step!
        const arcFromX = (x: number) => {
          const u = 2 * A_CURVE * x;
          return 0.5 * x * Math.sqrt(1 + u * u) + Math.asinh(u) / (4 * A_CURVE);
        };
        const xFromArc = (sTarget: number, xGuess: number) => {
          let xg = xGuess;
          for (let it = 0; it < 5; it++) {
            const u = 2 * A_CURVE * xg;
            const f = arcFromX(xg) - sTarget;
            const df = Math.sqrt(1 + u * u);
            xg -= f / df;
          }
          return xg;
        };
        let sCur = arcFromX(xPos);
        let vsCur = vx * Math.sqrt(1 + Math.pow(2 * A_CURVE * xPos, 2));
        let lastX = xPos;
        const accelS = (q: number[]): number[] => {
          const xk = xFromArc(q[0], lastX);
          lastX = xk;
          const slope = 2 * A_CURVE * xk;
          return [(-cfg.gravity * slope) / Math.sqrt(1 + slope * slope)];
        };
        const res = yoshidaStep([sCur], [vsCur], accelS, h * sub, sub);
        sCur = res.q[0];
        vsCur = res.v[0];
        xPos = Math.max(-2.5, Math.min(2.5, xFromArc(sCur, xPos)));
        const slopeEnd = 2 * A_CURVE * xPos;
        vx = vsCur / Math.sqrt(1 + slopeEnd * slopeEnd);
        eThermJ = 0;
        t += h * sub;
      } else {
        const deriv = (_t: number, st: readonly number[]): number[] => {
          const x = st[0];
          const v = st[1];
          const slope = 2 * A_CURVE * x;
          const invDen = 1 / (1 + slope * slope);
          const speed = Math.abs(v) * Math.sqrt(1 + slope * slope);
          const fDir = v >= 0 ? 1 : -1;
          const nAcc = (cfg.gravity + 2 * A_CURVE * v * v) * invDen;
          const ax =
            (-cfg.gravity * slope - 2 * A_CURVE * slope * v * v) * invDen -
            (speed > 0.01 ? cfg.friction * nAcc * fDir * Math.sqrt(invDen) : 0);
          return [v, ax];
        };
        for (let i = 0; i < sub; i++) {
          const next = rk4Step(deriv, t, [xPos, vx], h);
          xPos = Math.max(-2.5, Math.min(2.5, next[0]));
          vx = next[1];
          if (Math.abs(xPos) < 0.02 && Math.abs(vx) < 0.02) {
            vx = 0;
          }
          const yNow = A_CURVE * xPos * xPos;
          const vNow = Math.abs(vx) * Math.sqrt(1 + Math.pow(2 * A_CURVE * xPos, 2));
          const eMech = cfg.massKg * cfg.gravity * yNow + 0.5 * cfg.massKg * vNow * vNow;
          eThermJ = Math.max(0, cfg.eTotJ - eMech);
          t += h;
        }
      }
      const yNow = A_CURVE * xPos * xPos;
      const vNow = Math.abs(vx) * Math.sqrt(1 + Math.pow(2 * A_CURVE * xPos, 2));
      if (histEkin.length === 0 || t - histEkin[histEkin.length - 1][0] >= 0.06) {
        histEkin.push([t, 0.5 * cfg.massKg * vNow * vNow]);
        histEpot.push([t, cfg.massKg * cfg.gravity * yNow]);
        if (histEkin.length > 160) {
          histEkin.shift();
          histEpot.shift();
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const cfg = getCfg(params);
      const yNow = A_CURVE * xPos * xPos;
      const vNow = Math.abs(vx) * Math.sqrt(1 + Math.pow(2 * A_CURVE * xPos, 2));
      const ePotJ = cfg.massKg * cfg.gravity * yNow;
      const eKinJ = Math.max(0, 0.5 * cfg.massKg * vNow * vNow);
      const trackBaseY = 0.36;

      // 3D Parabolic U-Track rails cleanly spaced at ±0.11 so 0.32-diameter sphere rides ON the rails!
      const railL: Vec3[] = [];
      const railR: Vec3[] = [];
      for (let i = 0; i <= 40; i++) {
        const x = -2.45 + (i / 40) * 4.9;
        const y = trackBaseY + A_CURVE * x * x;
        railL.push([x, y, -0.11]);
        railR.push([x, y, 0.11]);
      }
      const slope = 2 * A_CURVE * xPos;
      const tNorm = Math.hypot(1, slope);
      // Offset sphere strictly along local track normal (-slope/tNorm, 1/tNorm) -> zero rail clipping!
      const ballPos: Vec3 = [xPos - (slope / tNorm) * 0.145, trackBaseY + yNow + (1 / tNorm) * 0.145, 0];
      const vSign = vx >= 0 ? 1 : -1;

      const bodies: SceneBody3D[] = [
        { id: 'sk-base', kind: 'box', position: [0, 0.08, 0], scale: [5.4, 0.16, 1.5], material: 'matteObsidian', layer: 'apparatus' },
        // Support pillars under parabolic half-pipe
        ...[-2.35, -1.5, 0, 1.5, 2.35].map((px, i) => {
          const py = trackBaseY + A_CURVE * px * px;
          return {
            id: `sk-pillar-${i}`,
            kind: 'cylinder' as const,
            position: [px, 0.16 + (py - 0.16) * 0.5, 0] as Vec3,
            scale: [0.09, Math.max(0.18, py - 0.16), 0.09] as Vec3,
            material: 'darkSteel' as const,
            layer: 'apparatus' as const,
          };
        }),
        // Curved parabolic sleepers/ties connecting the twin U-track rails
        ...[-2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1].map((sx, idx) => {
          const sy = trackBaseY + A_CURVE * sx * sx - 0.03;
          const rotZ = Math.atan(2 * A_CURVE * sx);
          return {
            id: `sk-tie-${idx}`,
            kind: 'box' as const,
            position: [sx, sy, 0] as Vec3,
            rotation: [0, 0, rotZ] as Vec3,
            scale: [0.12, 0.04, 0.52] as Vec3,
            material: 'brushedAlu' as const,
            layer: 'apparatus' as const,
          };
        }),
        // 3D live vertical energy columns mounted behind track!
        { id: 'sk-bar-epot', kind: 'box', position: [-0.6, 0.16 + (ePotJ / Math.max(1, cfg.eTotJ)) * 0.9, -0.58], scale: [0.22, Math.max(0.04, (ePotJ / Math.max(1, cfg.eTotJ)) * 1.8), 0.18], material: 'glow:magnetic', layer: 'measuring' },
        { id: 'sk-bar-ekin', kind: 'box', position: [0, 0.16 + (eKinJ / Math.max(1, cfg.eTotJ)) * 0.9, -0.58], scale: [0.22, Math.max(0.04, (eKinJ / Math.max(1, cfg.eTotJ)) * 1.8), 0.18], material: 'glow:motion', layer: 'measuring' },
        { id: 'sk-bar-etherm', kind: 'box', position: [0.6, 0.16 + (eThermJ / Math.max(1, cfg.eTotJ)) * 0.9, -0.58], scale: [0.22, Math.max(0.04, (eThermJ / Math.max(1, cfg.eTotJ)) * 1.8), 0.18], material: 'glow:lorentz', layer: 'measuring' },
        // Chrome rolling sphere
        { id: 'sk-ball', kind: 'sphere', position: ballPos, scale: [0.16, 0.16, 0.16], material: 'brass', layer: 'apparatus' },
      ];

      return {
        experimentId: 'found-energy-skate',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-sk-v', origin: ballPos, dir: [(vSign * 1) / tNorm, (vSign * slope) / tNorm, 0], length: Math.min(1.0, vNow * 0.12), accent: 'motion', label: '\\vec{v}', layer: 'kinematicVectors', magnitudeText: `${vNow.toFixed(1).replace('.', ',')} m/s` },
          { id: 'vec-sk-fg', origin: ballPos, dir: [0, -1, 0], length: 0.45, accent: 'neutral', label: '\\vec{F}_{\\text{G}}', layer: 'forceVectors' },
        ],
        trails: [
          { id: 'sk-rail-l', points: railL, accent: 'electric', layer: 'trajectory' },
          { id: 'sk-rail-r', points: railR, accent: 'electric', layer: 'trajectory' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'U-Bahn & Energie 3D', position: [0.4, 2.5, 5.2], target: [0, 1.2, 0] },
          { id: 'bars', label: '3D-Energiesäulen', position: [0, 1.8, 4.0], target: [0, 1.0, -0.3] },
        ],
        annotations: [
          { id: 'ann-sk-tot', position: [0, 2.2, -0.58], title: 'Gesamtenergie konstant', detail: 'Ohne Reibung schwingt die Kugel ewig auf exakt dieselbe Starthöhe!' },
        ],
        coordinateLegend: { xAxis: '±x: Bahnposition', yAxis: '+y: Höhe h & Energie', zAxis: '−z: Energiebalken' },
        view2D: {
          kind: 'expansion2D',
          title: 'Energieerhaltung: Potenzielle, Kinetische & Thermische Energie im Live-Vergleich',
          variant: 'foundEnergySkate2d',
          foundEnergySkate2d: { xPos, yPos: yNow, vMs: vNow, ePotJ, eKinJ, eThermJ, eTotJ: cfg.eTotJ, gravity: cfg.gravity },
        },
        statusBadge: {
          label: `E_ges = ${cfg.eTotJ.toFixed(0)} J konstant (${((ePotJ / Math.max(1, cfg.eTotJ)) * 100).toFixed(0)} % E_pot · ${((eKinJ / Math.max(1, cfg.eTotJ)) * 100).toFixed(0)} % E_kin)`,
          detail: cfg.friction > 0 ? `Reibungswärme E_therm = ${eThermJ.toFixed(0)} J · g = ${cfg.gravity.toFixed(2).replace('.', ',')} m/s²` : `Reibungsfrei · v = ${vNow.toFixed(2).replace('.', ',')} m/s`,
          tone: 'ok',
        },
        plot: {
          title: 'Energieumwandlung Potenziell ↔ Kinetisch [J]',
          xLabel: 't [s]',
          yLabel: 'Energie [J]',
          xMin: Math.max(0, t - 10),
          xMax: Math.max(10, t),
          yMin: 0,
          yMax: cfg.eTotJ * 1.15,
          series: [
            { id: 'epot', label: 'Potenzielle E [J]', accent: 'magnetic', points: histEpot },
            { id: 'ekin', label: 'Kinetische E [J]', accent: 'motion', points: histEkin },
          ],
        },
        readouts: [
          { label: '$E_{\\text{pot}}$', value: ePotJ.toFixed(0), unit: 'J', accent: 'magnetic' },
          { label: '$E_{\\text{kin}}$', value: eKinJ.toFixed(0), unit: 'J', accent: 'motion' },
          { label: '$E_{\\text{therm}}$', value: eThermJ.toFixed(0), unit: 'J', accent: 'lorentz' },
          { label: 'Tempo $v$', value: vNow.toFixed(2).replace('.', ','), unit: 'm/s', accent: 'electric' },
        ],
        causalStepIndex: cfg.friction > 0 ? 2 : 1,
        statusText: `h = ${yNow.toFixed(2).replace('.', ',')} m, v = ${vNow.toFixed(2).replace('.', ',')} m/s → Gesamtenergie konstant ${cfg.eTotJ.toFixed(0)} J`,
        metrics: { ePotJ, eKinJ, eThermJ, eTotJ: cfg.eTotJ, vNow },
      };
    },
  };
}

/** F4: Transversal- vs. Longitudinalwelle verstehen (HD-3D gekoppelte Schwingerkette mit roten Marker-Teilchen!) */
export function createFoundWaveBasicsRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const waveType: 'transverse' | 'longitudinal' = str(params, 'waveType', 'transverse') === 'longitudinal' ? 'longitudinal' : 'transverse';
    const freqHz = Math.max(0.2, Math.min(3.0, num(params, 'freqHz', 0.8)));
    const lambdaM = Math.max(0.8, Math.min(4.0, num(params, 'lambdaM', 2.0)));
    const ampM = Math.max(0.1, Math.min(0.6, num(params, 'ampM', 0.35)));
    const cMs = lambdaM * freqHz;
    return { waveType, freqHz, lambdaM, ampM, cMs };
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
      const yMid = 1.45;
      const nBeads = 25;
      const span = 4.8;
      const bodies: SceneBody3D[] = [
        { id: 'wb-base', kind: 'box', position: [0, 0.08, 0], scale: [5.4, 0.16, 1.1], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'wb-post-l', kind: 'cylinder', position: [-2.55, 0.82, 0], scale: [0.09, 1.38, 0.09], material: 'darkSteel', layer: 'apparatus' },
        { id: 'wb-post-r', kind: 'cylinder', position: [2.55, 0.82, 0], scale: [0.09, 1.38, 0.09], material: 'darkSteel', layer: 'apparatus' },
        { id: 'wb-rail', kind: 'cylinder', position: [0, yMid, 0], rotation: [0, 0, Math.PI / 2], scale: [0.025, 5.1, 0.025], material: 'brushedAlu', layer: 'measuring' },
      ];

      const waveLine: Vec3[] = [];
      let markerPos: Vec3 = [0, yMid, 0];
      let markerVelDir: Vec3 = [0, 1, 0];
      let markerVelMag = 0;
      const kWave = (2 * Math.PI) / c.lambdaM;
      const omega = 2 * Math.PI * c.freqHz;
      // Prevent longitudinal bead interpenetration (k * A_long <= 0.72)
      const longAmp = Math.min(c.ampM * 0.65, 0.68 / Math.max(0.4, kWave));

      for (let i = 0; i < nBeads; i++) {
        const x0 = -span * 0.5 + (i / (nBeads - 1)) * span;
        const phase = omega * t - kWave * (x0 + span * 0.5);
        const disp = c.ampM * Math.sin(phase);
        const cosP = Math.cos(phase);
        const velSign = cosP >= 0 ? 1 : -1;
        const px = c.waveType === 'longitudinal' ? x0 + longAmp * Math.sin(phase) : x0;
        const py = c.waveType === 'transverse' ? yMid + disp : yMid;
        const isMarker = i === 8 || i === 16;
        if (i === 12) {
          markerPos = [px, py, 0];
          markerVelDir = c.waveType === 'transverse' ? [0, velSign, 0] : [velSign, 0, 0];
          markerVelMag = Math.abs(cosP);
        }
        waveLine.push([px, py, 0]);
        bodies.push({
          id: `wb-bead-${i}`,
          kind: 'sphere',
          position: [px, py, 0],
          scale: isMarker || i === 12 ? [0.11, 0.11, 0.11] : [0.075, 0.075, 0.075],
          material: isMarker || i === 12 ? 'glow:lorentz' : 'enamelSilver',
          layer: 'apparatus',
        });
      }

      const wavePts: Array<[number, number]> = [];
      for (let i = 0; i <= 80; i++) {
        const x = (i / 80) * 4.8;
        wavePts.push([x, c.ampM * Math.sin(omega * t - kWave * x)]);
      }

      return {
        experimentId: 'found-wave-basics',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-wb-c', origin: [-1.75, yMid + 0.72, 0], dir: [1, 0, 0], length: Math.min(1.4, 0.35 + c.cMs * 0.14), accent: 'motion', label: '\\vec{c}_{\\text{Welle}}', layer: 'kinematicVectors', formula: 'c = \\lambda \\cdot f', magnitudeText: `${c.cMs.toFixed(2).replace('.', ',')} m/s` },
          ...(markerVelMag > 0.08
            ? [{ id: 'vec-wb-osc', origin: markerPos, dir: markerVelDir, length: 0.12 + markerVelMag * 0.45, accent: 'lorentz' as const, label: '\\vec{v}_{\\text{Teilchen}}', layer: 'kinematicVectors' as const }]
            : []),
        ],
        trails: [{ id: 'wb-curve', points: waveLine, accent: 'magnetic', layer: 'trajectory' }],
        cameraPresets: [
          { id: 'overview', label: 'Wellenmaschine 3D', position: [0.4, 2.2, 4.9], target: [0, 1.35, 0] },
          { id: 'close', label: 'Rotes Marker-Teilchen', position: [0, 1.75, 2.4], target: [0, 1.45, 0] },
        ],
        annotations: [
          { id: 'ann-wb-m', position: [1.32, yMid + 0.78, 0], title: 'Kein Materietransport!', detail: 'Die roten Marker-Teilchen schwingen nur an ihrem Platz — die Welle wandert trotzdem nach rechts!' },
        ],
        coordinateLegend: { xAxis: '+x: Ausbreitung c = λ·f', yAxis: '+y: Transversal-Elongation', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'expansion2D',
          title: c.waveType === 'transverse' ? 'Transversalwelle (Schwingung ⊥ Ausbreitung)' : 'Longitudinalwelle (Schwingung ∥ Ausbreitung: Verdichtung & Verdünnung)',
          variant: 'foundWaveBasics2d',
          foundWaveBasics2d: { ...c, time: t },
        },
        statusBadge: {
          label: `${c.waveType === 'transverse' ? 'Transversalwelle (⊥)' : 'Longitudinalwelle (∥)'} · c = λ·f = ${c.cMs.toFixed(2).replace('.', ',')} m/s`,
          detail: 'Beobachte die roten Teilchen: Sie schwingen lokal, während die Energie vorwärts läuft!',
          tone: 'ok',
        },
        plot: {
          title: 'Momentanbild y(x) = ŷ·sin(ωt − kx)',
          xLabel: 'Ort x [m]',
          yLabel: 'Auslenkung [m]',
          xMin: 0,
          xMax: 4.8,
          yMin: -0.65,
          yMax: 0.65,
          series: [{ id: 'yx', label: 'Auslenkung', accent: 'magnetic', points: wavePts }],
        },
        readouts: [
          { label: 'Tempo c = λ·f', value: c.cMs.toFixed(2).replace('.', ','), unit: 'm/s', accent: 'motion' },
          { label: 'Wellenlänge λ', value: c.lambdaM.toFixed(2).replace('.', ','), unit: 'm', accent: 'magnetic' },
          { label: 'Frequenz f', value: c.freqHz.toFixed(2).replace('.', ','), unit: 'Hz', accent: 'electric' },
          { label: 'Periode T', value: (1 / c.freqHz).toFixed(2).replace('.', ','), unit: 's', accent: 'neutral' },
        ],
        causalStepIndex: 1,
        statusText: `c = λ·f = ${c.lambdaM.toFixed(1).replace('.', ',')} m · ${c.freqHz.toFixed(1).replace('.', ',')} Hz = ${c.cMs.toFixed(2).replace('.', ',')} m/s`,
        metrics: { cMs: c.cMs, lambdaM: c.lambdaM, freqHz: c.freqHz },
      };
    },
  };
}

/** F5: Wärmeleitung im 3D-Teilchenmodell (Gitteratome schwingen stärker bei höherem T + Fourier-Gesetz!) */
export function createFoundHeatConductionRuntime(): ExperimentRuntime {
  let t = 0;
  const N = 12;
  let tempsC: number[] = Array.from({ length: N }, (_, i) => (i === 0 ? 120 : 20));
  let lastMat = 'copper';

  const MATS = {
    copper: { label: 'Kupfer', lambda: 401, alpha: 0.85, mat: 'brushedCopper' as const },
    iron: { label: 'Eisen', lambda: 80, alpha: 0.24, mat: 'darkSteel' as const },
    glass: { label: 'Glas', lambda: 1.0, alpha: 0.035, mat: 'labGlass' as const },
  } as const;

  const getCfg = (params: ParamValues) => {
    const rawM = str(params, 'material', 'copper');
    const material: keyof typeof MATS = rawM === 'iron' || rawM === 'glass' ? rawM : 'copper';
    const tHotC = Math.max(40, Math.min(250, num(params, 'tHotC', 150)));
    const tColdC = Math.max(0, Math.min(40, num(params, 'tColdC', 20)));
    return { material, spec: MATS[material], tHotC, tColdC };
  };

  return {
    reset(params) {
      const cfg = getCfg(params);
      lastMat = cfg.material;
      t = 0;
      tempsC = Array.from({ length: N }, (_, i) => (i === 0 ? cfg.tHotC : cfg.tColdC));
    },
    step(dt, params) {
      const cfg = getCfg(params);
      if (cfg.material !== lastMat) {
        lastMat = cfg.material;
        tempsC = Array.from({ length: N }, (_, i) => (i === 0 ? cfg.tHotC : cfg.tColdC));
      }
      const sub = 6;
      const h = Math.min(0.05, dt) / sub;
      for (let s = 0; s < sub; s++) {
        const next = [...tempsC];
        next[0] = cfg.tHotC;
        next[N - 1] = cfg.tColdC;
        for (let i = 1; i < N - 1; i++) {
          next[i] = tempsC[i] + cfg.spec.alpha * (tempsC[i - 1] - 2 * tempsC[i] + tempsC[i + 1]) * h * 6;
        }
        tempsC = next;
        t += h;
      }
    },
    snapshot(params): ExperimentSnapshot {
      const cfg = getCfg(params);
      const rodY = 1.15;
      // Live transient Fourier heat flux from actual midpoint temperature gradient!
      const midIdx = Math.floor(N / 2);
      const dxM = 0.25 / (N - 1);
      const localGrad = Math.max(0, (tempsC[midIdx - 1] - tempsC[midIdx + 1]) / (2 * dxM));
      const fluxWm2 = cfg.spec.lambda * localGrad;

      const bodies: SceneBody3D[] = [
        { id: 'hc-base', kind: 'box', position: [0, 0.08, 0], scale: [5.2, 0.16, 1.4], material: 'matteObsidian', layer: 'apparatus' },
        // Hot heater block (left) & Cold heatsink block (right) cleanly enclosing the rod (top = 1.44 > 1.39!)
        { id: 'hc-hot-block', kind: 'box', position: [-2.1, 0.8, 0], scale: [0.65, 1.28, 0.75], material: 'glow:lorentz', layer: 'apparatus' },
        { id: 'hc-cold-block', kind: 'box', position: [2.1, 0.8, 0], scale: [0.65, 1.28, 0.75], material: 'enamelBlue', layer: 'apparatus' },
        // Translucent rod shell (auto-fade when zooming in to see vibrating lattice atoms!)
        { id: 'hc-rod-shell', kind: 'cylinder', position: [0, rodY, 0], rotation: [0, 0, Math.PI / 2], scale: [0.24, 3.6, 0.24], material: cfg.spec.mat, opacity: 0.35, autoFade: { focusPoint: [0, rodY, 0], nearDist: 1.8, farDist: 3.6, minOpacity: 0.08 }, layer: 'housing' },
      ];

      // 2x12 vibrating 3D crystal lattice atoms — oscillation amplitude grows with local temperature T(x)!
      for (let i = 0; i < N; i++) {
        const x0 = -1.65 + (i / (N - 1)) * 3.3;
        const frac = Math.max(0, Math.min(1, (tempsC[i] - cfg.tColdC) / Math.max(1, cfg.tHotC - cfg.tColdC)));
        const amp = 0.008 + frac * 0.075;
        for (const zRow of [-0.08, 0.08]) {
          const jy = Math.sin(t * (10 + frac * 18) + i * 2.1 + zRow * 12) * amp;
          const jz = Math.cos(t * (9 + frac * 16) + i * 1.7 + zRow * 9) * amp;
          bodies.push({
            id: `hc-atom-${i}-${zRow > 0 ? 'f' : 'b'}`,
            kind: 'sphere',
            position: [x0, rodY + jy, zRow + jz],
            scale: [0.068, 0.068, 0.068],
            material: frac > 0.65 ? 'glow:lorentz' : frac > 0.3 ? 'glow:electric' : 'glow:magnetic',
            layer: 'micro',
          });
        }
      }

      const profPts: Array<[number, number]> = tempsC.map((tc, i) => [(i / (N - 1)) * 25, tc]);

      return {
        experimentId: 'found-heat-conduction',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-hc-q', origin: [-0.8, rodY + 0.42, 0], dir: [1, 0, 0], length: Math.min(1.5, 0.25 + Math.log10(1 + cfg.spec.lambda) * 0.4), accent: 'electric', label: '\\dot{Q}', layer: 'forceVectors', formula: '\\dot{Q} = \\lambda \\cdot A \\cdot \\frac{\\Delta T}{L}', magnitudeText: `${(fluxWm2 / 1000).toFixed(1).replace('.', ',')} kW/m²` },
        ],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Wärmeleitung 3D', position: [0.4, 2.2, 4.6], target: [0, 1.0, 0] },
          { id: 'atoms', label: 'Gitteratome (Zoom)', position: [-0.6, 1.35, 1.85], target: [-0.4, rodY, 0] },
        ],
        annotations: [
          { id: 'ann-hc-vib', position: [-0.7, rodY + 0.28, 0], title: 'Gitterschwingungen (Wärme)', detail: 'Heiße Atome schwingen heftiger und stoßen ihre Nachbarn an — so wandert Wärme von warm nach kalt!' },
        ],
        coordinateLegend: { xAxis: '+x: Stablänge 0..25 cm', yAxis: '+y: Schwingungs-Amplitude', zAxis: '±z: Gittertiefe' },
        view2D: {
          kind: 'expansion2D',
          title: `Wärmeleitung (${cfg.spec.label}, λ = ${cfg.spec.lambda} W/(m·K)): Temperaturprofil T(x, t)`,
          variant: 'foundHeatCond2d',
          foundHeatCond2d: { material: cfg.material, tHotC: cfg.tHotC, tColdC: cfg.tColdC, tempsC, fluxWm2, time: t },
        },
        statusBadge: {
          label: `${cfg.spec.label}: λ = ${cfg.spec.lambda} W/(m·K) · Mitte = ${tempsC[Math.floor(N / 2)].toFixed(0)} °C`,
          detail: `Wärmestromdichte q = ${(fluxWm2 / 1000).toFixed(1).replace('.', ',')} kW/m² (Kupfer leitet 400× besser als Glas!)`,
          tone: 'ok',
        },
        plot: {
          title: 'Temperaturverlauf T(x) längs des 25-cm-Stabes [°C]',
          xLabel: 'Position x [cm]',
          yLabel: 'T [°C]',
          xMin: 0,
          xMax: 25,
          yMin: 0,
          yMax: Math.max(160, cfg.tHotC + 15),
          series: [{ id: 'tx', label: 'T(x) [°C]', accent: 'lorentz', points: profPts }],
        },
        readouts: [
          { label: 'Leitfähigkeit λ', value: cfg.spec.lambda.toString(), unit: 'W/(m·K)', accent: 'electric' },
          { label: 'Mitte T(12 cm)', value: tempsC[Math.floor(N / 2)].toFixed(1).replace('.', ','), unit: '°C', accent: 'lorentz' },
          { label: 'Wärmefluss q', value: (fluxWm2 / 1000).toFixed(1).replace('.', ','), unit: 'kW/m²', accent: 'motion' },
          { label: 'ΔT', value: (cfg.tHotC - cfg.tColdC).toFixed(0), unit: 'K', accent: 'magnetic' },
        ],
        causalStepIndex: 1,
        statusText: `${cfg.spec.label} (λ = ${cfg.spec.lambda} W/(m·K)): Wärme fließt von ${cfg.tHotC} °C nach ${cfg.tColdC} °C`,
        metrics: { lambda: cfg.spec.lambda, midTempC: tempsC[Math.floor(N / 2)], fluxWm2 },
      };
    },
  };
}

/** F6: Spannung, Strom & Widerstand verstehen — Wassermodell ↔ Elektronenmodell (2D-Präzision!) */
export function createFoundOhmWaterRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const voltageV = Math.max(1, Math.min(24, num(params, 'voltageV', 12)));
    const resistanceOhm = Math.max(2, Math.min(60, num(params, 'resistanceOhm', 12)));
    const currentA = voltageV / resistanceOhm;
    const powerW = voltageV * currentA;
    return { voltageV, resistanceOhm, currentA, powerW };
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
      const iuPts: Array<[number, number]> = [];
      for (let u = 0; u <= 24; u += 2) {
        iuPts.push([u, u / c.resistanceOhm]);
      }

      return {
        experimentId: 'found-ohm-water',
        time: t,
        bodies: ANCHOR_2D('found-ohm-water'),
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Modellvergleich 2D', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'ohm', label: 'Ohmsches Gesetz', position: [0, 4, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: 'Links: Wasserkreislauf · Rechts: Stromkreis', yAxis: 'U = R · I' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'Spannung U, Stromstärke I & Widerstand R — Höhen-/Wassermodell vs. Elektronenkreis',
          variant: 'foundOhmWater',
          foundOhmWater: { ...c, time: t },
        },
        statusBadge: {
          label: `I = U / R = ${c.voltageV} V / ${c.resistanceOhm} Ω = ${c.currentA.toFixed(2).replace('.', ',')} A · P = ${c.powerW.toFixed(1).replace('.', ',')} W`,
          detail: 'Spannung = Druck/Höhe · Widerstand = Engstelle · Strom = fließende Menge pro Sekunde!',
          tone: 'ok',
        },
        plot: {
          title: `Ohmsche Kennlinie I(U) bei R = ${c.resistanceOhm} Ω (Steigung = 1/R)`,
          xLabel: 'Spannung U [V]',
          yLabel: 'Stromstärke I [A]',
          xMin: 0,
          xMax: 24,
          yMin: 0,
          yMax: Math.max(2.5, 24 / c.resistanceOhm + 0.5),
          cursorX: c.voltageV,
          series: [{ id: 'iu', label: 'I(U) = U / R', accent: 'electric', points: iuPts }],
        },
        readouts: [
          { label: 'Spannung U', value: c.voltageV.toFixed(1).replace('.', ','), unit: 'V', accent: 'electric' },
          { label: 'Widerstand R', value: c.resistanceOhm.toFixed(0), unit: 'Ω', accent: 'lorentz' },
          { label: 'Strom I = U/R', value: c.currentA.toFixed(2).replace('.', ','), unit: 'A', accent: 'magnetic' },
          { label: 'Leistung P = U·I', value: c.powerW.toFixed(1).replace('.', ','), unit: 'W', accent: 'motion' },
        ],
        causalStepIndex: 1,
        statusText: `U = ${c.voltageV} V, R = ${c.resistanceOhm} Ω → I = ${c.currentA.toFixed(2).replace('.', ',')} A, P = ${c.powerW.toFixed(1).replace('.', ',')} W`,
        metrics: { voltageV: c.voltageV, resistanceOhm: c.resistanceOhm, currentA: c.currentA, powerW: c.powerW },
      };
    },
  };
}
