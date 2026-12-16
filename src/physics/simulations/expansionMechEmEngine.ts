import { CONST } from '../constants';
import type {
  ExperimentRuntime,
  ExperimentSnapshot,
  ParamValues,
  SceneBody3D,
  Trail3D,
  Vec3,
  Vector3D,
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
// 1. MECHANIK (+4): ef-rotation, ef-gyroscope, ef-looping, ef-grav-potential
// ============================================================================

/** 1.1 Drehbewegung & Drehimpuls (HD-3D Drehschemel / Schiefe Ebene + 2D-Auswertung) */
export function createRotationRuntime(): ExperimentRuntime {
  let t = 0;
  let angle = 0;
  let raceT = 0;
  let histOmega: Array<[number, number]> = [[0, 2.4]];
  let histErot: Array<[number, number]> = [[0, 10]];

  const calc = (params: ParamValues) => {
    const mode = str(params, 'mode', 'pirouette') === 'race' ? 'race' : 'pirouette';
    const armRadiusM = Math.max(0.15, Math.min(0.85, num(params, 'armRadiusM', 0.65)));
    const massHandKg = Math.max(0.5, Math.min(8, num(params, 'massHandKg', 3.0)));
    const L0 = Math.max(1, num(params, 'angMomentum', 8.5)); // kg*m^2/s conserved!
    const slopeDeg = Math.max(5, Math.min(35, num(params, 'slopeDeg', 18)));
    const jCore = 0.65; // kg*m^2 torso + stool
    const inertia = jCore + 2 * massHandKg * armRadiusM * armRadiusM;
    const omega = L0 / inertia;
    const eRot = 0.5 * inertia * omega * omega;

    // Rolling race: a = g*sin(alpha) / (1 + c) where c = J/(mR^2)
    // Solid sphere: c = 2/5 = 0.4; Solid cylinder: c = 1/2 = 0.5; Hollow ring: c = 1.0
    const sinA = Math.sin((slopeDeg * Math.PI) / 180);
    const aSphere = (CONST.g * sinA) / 1.4;
    const aCyl = (CONST.g * sinA) / 1.5;
    const aRing = (CONST.g * sinA) / 2.0;
    const rampLen = 4.2;
    const dSphere = Math.min(rampLen, 0.5 * aSphere * raceT * raceT);
    const dCyl = Math.min(rampLen, 0.5 * aCyl * raceT * raceT);
    const dRing = Math.min(rampLen, 0.5 * aRing * raceT * raceT);
    return { mode, armRadiusM, massHandKg, L0, slopeDeg, inertia, omega, eRot, aSphere, aCyl, aRing, rampLen, dSphere, dCyl, dRing } as const;
  };

  return {
    reset(params) {
      t = 0;
      angle = 0;
      raceT = 0;
      const c = calc(params);
      histOmega = [[0, c.omega]];
      histErot = [[0, c.eRot]];
    },
    step(dt, params) {
      const c = calc(params);
      t += dt;
      angle += c.omega * dt;
      if (c.mode === 'race') {
        raceT += dt;
        const tFinishRing = Math.sqrt((2 * c.rampLen) / Math.max(0.1, c.aRing));
        if (raceT > tFinishRing + 1.2) raceT = 0;
      }
      if (histOmega.length === 0 || t - histOmega[histOmega.length - 1][0] >= 0.08) {
        histOmega.push([t, c.omega]);
        histErot.push([t, c.eRot]);
        if (histOmega.length > 180) {
          histOmega.shift();
          histErot.shift();
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const bodies: SceneBody3D[] = [
        { id: 'rot-base', kind: 'cylinder', position: [0, 0.08, 0], scale: [1.9, 0.16, 1.9], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'rot-base-rim', kind: 'ring', position: [0, 0.165, 0], rotation: [-Math.PI / 2, 0, 0], scale: [1.75, 1.75, 1], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'rot-bearing', kind: 'cylinder', position: [0, 0.28, 0], scale: [0.55, 0.24, 0.55], material: 'brass', layer: 'apparatus' },
        { id: 'rot-shaft', kind: 'cylinder', position: [0, 0.95, 0], scale: [0.14, 1.2, 0.14], material: 'enamelSilver', layer: 'apparatus' },
      ];

      const vectors: Vector3D[] = [];
      const trails: Trail3D[] = [];

      if (c.mode === 'pirouette') {
        const r3d = 0.45 + c.armRadiusM * 1.45;
        const cx = Math.cos(angle);
        const cz = Math.sin(angle);
        const barY = 1.42;
        const mScale = 0.22 + c.massHandKg * 0.025;

        bodies.push(
          { id: 'rot-turntable', kind: 'cylinder', position: [0, 0.45, 0], rotation: [0, -angle, 0], scale: [1.25, 0.1, 1.25], material: 'darkSteel', layer: 'apparatus' },
          { id: 'rot-turntable-mark', kind: 'box', position: [cx * 0.45, 0.51, cz * 0.45], rotation: [0, -angle, 0], scale: [0.35, 0.02, 0.05], material: 'accent:motion', layer: 'measuring' },
          { id: 'rot-hub', kind: 'cylinder', position: [0, barY, 0], scale: [0.24, 0.26, 0.24], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'rot-bar', kind: 'box', position: [0, barY, 0], rotation: [0, -angle, 0], scale: [3.6, 0.08, 0.08], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'rot-slide-l', kind: 'cylinder', position: [cx * r3d, barY, cz * r3d], rotation: [0, -angle, Math.PI / 2], scale: [0.16, 0.24, 0.16], material: 'brass', layer: 'apparatus' },
          { id: 'rot-slide-r', kind: 'cylinder', position: [-cx * r3d, barY, -cz * r3d], rotation: [0, -angle, Math.PI / 2], scale: [0.16, 0.24, 0.16], material: 'brass', layer: 'apparatus' },
          { id: 'rot-mass-l', kind: 'sphere', position: [cx * r3d, barY, cz * r3d], scale: [mScale, mScale, mScale], material: 'brushedCopper', layer: 'apparatus' },
          { id: 'rot-mass-r', kind: 'sphere', position: [-cx * r3d, barY, -cz * r3d], scale: [mScale, mScale, mScale], material: 'brushedCopper', layer: 'apparatus' },
          { id: 'rot-collar-top', kind: 'torus', position: [0, 1.62, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.2, 0.2, 0.2], material: 'enamelBlue', layer: 'apparatus' },
          { id: 'rot-encoder', kind: 'box', position: [0.92, 0.26, 0], scale: [0.32, 0.22, 0.28], material: 'bakeliteDark', layer: 'measuring' },
          { id: 'rot-sensor-led', kind: 'sphere', position: [0.76, 0.32, 0], scale: [0.05, 0.05, 0.05], material: 'glow:motion', layer: 'measuring' },
          { id: 'rot-foot-1', kind: 'cylinder', position: [1.35, 0.05, 0], scale: [0.18, 0.1, 0.18], material: 'rubberFoot', layer: 'apparatus' },
          { id: 'rot-foot-2', kind: 'cylinder', position: [-1.35, 0.05, 0], scale: [0.18, 0.1, 0.18], material: 'rubberFoot', layer: 'apparatus' },
          { id: 'rot-foot-3', kind: 'cylinder', position: [0, 0.05, 1.35], scale: [0.18, 0.1, 0.18], material: 'rubberFoot', layer: 'apparatus' },
        );

        const orbitPts: Vec3[] = [];
        for (let k = 0; k <= 40; k++) {
          const a = (k / 40) * Math.PI * 2;
          orbitPts.push([Math.cos(a) * r3d, barY, Math.sin(a) * r3d]);
        }
        trails.push({ id: 'rot-orbit', points: orbitPts, accent: 'motion', layer: 'trajectory' });

        vectors.push(
          {
            id: 'vec-L',
            origin: [0, barY + 0.18, 0],
            dir: [0, 1, 0],
            length: Math.min(1.6, 0.45 + c.L0 * 0.07),
            accent: 'magnetic',
            label: '\\vec{L} = J\\cdot\\vec{\\omega}',
            layer: 'kinematicVectors',
            description: 'Der Drehimpuls bleibt bei fehlendem äußeren Drehmoment exakt konstant.',
            formula: 'L = J \\cdot \\omega = \\text{konst.}',
            magnitudeText: `${c.L0.toFixed(1).replace('.', ',')} kg·m²/s`,
          },
          {
            id: 'vec-omega',
            origin: [0.22, barY + 0.18, 0],
            dir: [0, 1, 0],
            length: Math.min(1.7, 0.25 + c.omega * 0.11),
            accent: 'motion',
            label: '\\vec{\\omega}',
            layer: 'kinematicVectors',
            description: 'Verkleinert man den Radius r, sinkt das Trägheitsmoment J quadratisch und ω steigt stark an.',
            formula: '\\omega = \\frac{L}{J}',
            magnitudeText: `${c.omega.toFixed(2).replace('.', ',')} rad/s`,
          },
          {
            id: 'vec-v-tan',
            origin: [cx * r3d, barY, cz * r3d],
            dir: [-cz, 0, cx],
            length: Math.min(1.25, 0.25 + c.omega * c.armRadiusM * 0.22),
            accent: 'electric',
            label: '\\vec{v}',
            layer: 'kinematicVectors',
            magnitudeText: `${(c.omega * c.armRadiusM).toFixed(2).replace('.', ',')} m/s`,
          },
        );
      } else {
        // Rolling race on inclined 3-lane bench
        const rad = (c.slopeDeg * Math.PI) / 180;
        const ramp3D = 4.6;
        const cosA = Math.cos(rad);
        const sinA = Math.sin(rad);
        const xStart = -ramp3D * 0.48 * cosA;
        const yStart = 0.42 + ramp3D * sinA;
        const mapPos = (dM: number, laneZ: number): Vec3 => {
          const frac = dM / c.rampLen;
          const s = frac * (ramp3D - 0.5);
          return [xStart + s * cosA, yStart - s * sinA + 0.22, laneZ];
        };
        const pSph = mapPos(c.dSphere, -0.75);
        const pCyl = mapPos(c.dCyl, 0);
        const pRng = mapPos(c.dRing, 0.75);

        bodies.push(
          { id: 'race-ramp', kind: 'box', position: [0, 0.3 + (ramp3D * sinA) * 0.5, 0], rotation: [0, 0, -rad], scale: [ramp3D, 0.1, 2.4], material: 'darkSteel', layer: 'apparatus' },
          { id: 'race-rail-1', kind: 'box', position: [0, 0.36 + (ramp3D * sinA) * 0.5, -1.16], rotation: [0, 0, -rad], scale: [ramp3D, 0.08, 0.06], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'race-rail-2', kind: 'box', position: [0, 0.36 + (ramp3D * sinA) * 0.5, 1.16], rotation: [0, 0, -rad], scale: [ramp3D, 0.08, 0.06], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'race-pillar-l', kind: 'cylinder', position: [xStart, (yStart - 0.1) * 0.5, -0.9], scale: [0.1, yStart, 0.1], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'race-pillar-r', kind: 'cylinder', position: [xStart, (yStart - 0.1) * 0.5, 0.9], scale: [0.1, yStart, 0.1], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'race-gate', kind: 'box', position: [xStart + 0.2, yStart + 0.32, 0], scale: [0.06, 0.35, 2.3], material: 'ceramicWhite', layer: 'measuring' },
          { id: 'race-sphere', kind: 'sphere', position: pSph, rotation: [0, 0, -c.dSphere * 4.5], scale: [0.22, 0.22, 0.22], material: 'accent:motion', layer: 'apparatus' },
          { id: 'race-cyl', kind: 'cylinder', position: pCyl, rotation: [Math.PI / 2, 0, -c.dCyl * 4.5], scale: [0.22, 0.36, 0.22], material: 'brass', layer: 'apparatus' },
          { id: 'race-ring', kind: 'hollowCylinder', position: pRng, rotation: [Math.PI / 2, 0, -c.dRing * 4.5], scale: [0.22, 0.36, 0.22], material: 'brushedCopper', geo: { innerRadius: 0.78 }, layer: 'apparatus' },
          { id: 'race-finish', kind: 'box', position: [xStart + (ramp3D - 0.3) * cosA, 0.35, 0], scale: [0.08, 0.04, 2.35], material: 'accent:electric', layer: 'measuring' },
        );
        vectors.push({
          id: 'vec-a-sph',
          origin: pSph,
          dir: [cosA, -sinA, 0],
          length: 0.85,
          accent: 'motion',
          label: '\\vec{a}_{\\text{Kugel}}',
          layer: 'kinematicVectors',
          magnitudeText: `${c.aSphere.toFixed(2).replace('.', ',')} m/s²`,
        });
      }

      return {
        experimentId: 'ef-rotation',
        time: t,
        bodies,
        vectors,
        trails,
        cameraPresets: [
          { id: 'overview', label: 'Gesamtansicht', position: [4.2, 3.0, 4.4], target: [0, 1.0, 0] },
          { id: 'top', label: 'Draufsicht', position: [0.1, 5.2, 0.2], target: [0, 0.8, 0] },
          { id: 'side', label: 'Seitenansicht', position: [0, 1.6, 4.9], target: [0, 1.0, 0] },
        ],
        annotations: [
          { id: 'ann-j', position: [0, 1.68, 0], title: 'Trägheitsmoment J', detail: 'Je weiter außen die Masse liegt, desto größer J = ∑ mᵢ rᵢ².' },
          { id: 'ann-l', position: [0, 2.45, 0], title: 'Drehimpuls L = J·ω', detail: 'Bleibt beim Heranziehen der Massen erhalten; E_rot steigt durch Muskelarbeit!' },
        ],
        coordinateLegend: { xAxis: '+x: Radial / Rampe', yAxis: '+y: Drehachse (L)', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'expansion2D',
          title: c.mode === 'pirouette' ? 'Pirouetteneffekt: Drehimpulserhaltung & Rotationsenergie' : 'Wettrollen: Kugel vs. Vollzylinder vs. Hohlzylinder',
          variant: 'rotation2d',
          rotation2d: {
            mode: c.mode,
            armRadiusM: c.armRadiusM,
            omegaRadS: c.omega,
            inertiaKgM2: c.inertia,
            angMomentumJs: c.L0,
            eRotJ: c.eRot,
            raceDistM: [c.dSphere, c.dCyl, c.dRing],
            raceLabels: ['Vollkugel (2/5)', 'Vollzylinder (1/2)', 'Hohlring (1)'],
            slopeDeg: c.slopeDeg,
            time: t,
          },
        },
        statusBadge:
          c.mode === 'pirouette'
            ? { label: `L = ${c.L0.toFixed(1).replace('.', ',')} kg·m²/s konstant`, detail: `ω = ${c.omega.toFixed(2).replace('.', ',')} rad/s · E_rot = ${c.eRot.toFixed(1).replace('.', ',')} J`, tone: 'ok' }
            : { label: 'Sieger: Vollkugel (kleinstes J/mR² = 0,40)', detail: `a_Kugel = ${c.aSphere.toFixed(2).replace('.', ',')} vs. a_Ring = ${c.aRing.toFixed(2).replace('.', ',')} m/s²`, tone: 'ok' },
        plot: {
          title: c.mode === 'pirouette' ? 'Winkelgeschwindigkeit ω(t) & E_rot(t)' : 'Beschleunigungen a beim Wettrollen',
          xLabel: 't [s]',
          yLabel: 'ω [rad/s]',
          xMin: Math.max(0, t - 12),
          xMax: Math.max(12, t),
          yMin: 0,
          yMax: Math.max(12, c.omega * 1.25),
          series: [
            { id: 'omega', label: 'ω [rad/s]', accent: 'motion', points: histOmega },
          ],
          bars:
            c.mode === 'race'
              ? [
                  { label: 'Vollkugel (0,4)', value: c.aSphere, max: CONST.g * 0.6, accent: 'motion' },
                  { label: 'Zylinder (0,5)', value: c.aCyl, max: CONST.g * 0.6, accent: 'electric' },
                  { label: 'Hohlring (1,0)', value: c.aRing, max: CONST.g * 0.6, accent: 'lorentz' },
                ]
              : undefined,
        },
        readouts: [
          { label: 'J', value: c.inertia.toFixed(2).replace('.', ','), unit: 'kg·m²', accent: 'neutral' },
          { label: 'ω', value: c.omega.toFixed(2).replace('.', ','), unit: 'rad/s', accent: 'motion' },
          { label: 'L', value: c.L0.toFixed(2).replace('.', ','), unit: 'kg·m²/s', accent: 'magnetic' },
          { label: 'E_rot', value: c.eRot.toFixed(1).replace('.', ','), unit: 'J', accent: 'electric' },
        ],
        causalStepIndex: c.mode === 'pirouette' ? (c.armRadiusM < 0.35 ? 2 : 1) : 1,
        statusText:
          c.mode === 'pirouette'
            ? `r = ${(c.armRadiusM * 100).toFixed(0)} cm → J = ${c.inertia.toFixed(2).replace('.', ',')} kg·m² → ω = ${c.omega.toFixed(2).replace('.', ',')} rad/s`
            : `Rampe ${c.slopeDeg}°: Vollkugel (a = ${c.aSphere.toFixed(2).replace('.', ',')} m/s²) schlägt Hohlring (${c.aRing.toFixed(2).replace('.', ',')} m/s²)`,
        metrics: { inertia: c.inertia, omega: c.omega, angMomentum: c.L0, eRot: c.eRot, aSphere: c.aSphere, aRing: c.aRing },
      };
    },
  };
}

/** 1.2 Kreisel & Präzession (HD-3D Messing-Gyroskop mit Kardanlager, L, M, Ω_P & Nutation) */
export function createGyroscopeRuntime(): ExperimentRuntime {
  let t = 0;
  let precAngle = 0;
  let spinAngle = 0;
  let histPrec: Array<[number, number]> = [[0, 0]];

  const calc = (params: ParamValues) => {
    const spinRpm = Math.max(60, Math.min(3600, num(params, 'spinRpm', 1200)));
    const massKg = Math.max(0.2, Math.min(3.0, num(params, 'massKg', 0.85)));
    const armCm = Math.max(4, Math.min(20, num(params, 'armCm', 12)));
    const nutationAmpDeg = Math.max(0, Math.min(10, num(params, 'nutationDeg', 2.5)));
    const radiusM = 0.085;
    const jDisk = 0.5 * massKg * radiusM * radiusM;
    const omegaSpin = (spinRpm * 2 * Math.PI) / 60;
    const L = jDisk * omegaSpin;
    const torqueM = massKg * CONST.g * (armCm / 100);
    const omegaPrec = torqueM / Math.max(1e-5, L); // exact Ω_P = M / L!
    const omegaNut = omegaSpin * 0.45;
    const tiltDeg = 72 + nutationAmpDeg * Math.sin(omegaNut * t * 0.15);
    return { spinRpm, massKg, armCm, nutationAmpDeg, jDisk, omegaSpin, L, torqueM, omegaPrec, tiltDeg };
  };

  return {
    reset() {
      t = 0;
      precAngle = 0;
      spinAngle = 0;
      histPrec = [[0, 0]];
    },
    step(dt, params) {
      const c = calc(params);
      t += dt;
      precAngle += Math.min(4.5, c.omegaPrec) * dt;
      spinAngle += Math.min(22, c.omegaSpin * 0.12) * dt;
      if (histPrec.length === 0 || t - histPrec[histPrec.length - 1][0] >= 0.08) {
        histPrec.push([t, ((precAngle * 180) / Math.PI) % 360]);
        if (histPrec.length > 160) histPrec.shift();
      }
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const tiltRad = (c.tiltDeg * Math.PI) / 180;
      const axX = Math.sin(tiltRad) * Math.cos(precAngle);
      const axY = Math.cos(tiltRad);
      const axZ = Math.sin(tiltRad) * Math.sin(precAngle);
      const pivotY = 1.55;
      const armLen = 0.8 + (c.armCm / 20) * 0.95;
      const wheelPos: Vec3 = [axX * armLen, pivotY + axY * armLen, axZ * armLen];
      const tipPos: Vec3 = [axX * (armLen + 0.55), pivotY + axY * (armLen + 0.55), axZ * (armLen + 0.55)];

      // Rotor orientation quaternion approximated via Euler angles matching axis
      const yaw = -precAngle;
      const pitchZ = -(Math.PI / 2 - tiltRad);

      const bodies: SceneBody3D[] = [
        // Heavy tripod laboratory pedestal (all bases >= 0!)
        { id: 'gyro-base', kind: 'cylinder', position: [0, 0.08, 0], scale: [1.35, 0.16, 1.35], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'gyro-base-ring', kind: 'torus', position: [0, 0.16, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.64, 0.64, 0.64], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'gyro-foot-1', kind: 'cylinder', position: [0.95, 0.05, 0], scale: [0.16, 0.1, 0.16], material: 'rubberFoot', layer: 'apparatus' },
        { id: 'gyro-foot-2', kind: 'cylinder', position: [-0.48, 0.05, 0.82], scale: [0.16, 0.1, 0.16], material: 'rubberFoot', layer: 'apparatus' },
        { id: 'gyro-foot-3', kind: 'cylinder', position: [-0.48, 0.05, -0.82], scale: [0.16, 0.1, 0.16], material: 'rubberFoot', layer: 'apparatus' },
        { id: 'gyro-pillar', kind: 'cylinder', position: [0, 0.82, 0], scale: [0.14, 1.32, 0.14], material: 'darkSteel', layer: 'apparatus' },
        { id: 'gyro-collar', kind: 'cylinder', position: [0, 1.44, 0], scale: [0.24, 0.14, 0.24], material: 'brass', layer: 'apparatus' },
        { id: 'gyro-pivot-cup', kind: 'cone', position: [0, 1.54, 0], scale: [0.16, 0.16, 0.16], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'gyro-pivot-ball', kind: 'sphere', position: [0, pivotY, 0], scale: [0.09, 0.09, 0.09], material: 'brass', layer: 'apparatus' },
        // Gyroscope axle shaft from pivot to outer cap
        { id: 'gyro-axle', kind: 'cylinder', position: [axX * (armLen * 0.68), pivotY + axY * (armLen * 0.68), axZ * (armLen * 0.68)], rotation: [0, yaw, pitchZ - Math.PI / 2], scale: [0.055, armLen * 1.42, 0.055], material: 'enamelSilver', layer: 'apparatus' },
        // Heavy machined brass flywheel rim + web + spokes
        { id: 'gyro-hub', kind: 'cylinder', position: wheelPos, rotation: [0, yaw, pitchZ - Math.PI / 2], scale: [0.22, 0.18, 0.22], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'gyro-disc', kind: 'cylinder', position: wheelPos, rotation: [0, yaw, pitchZ - Math.PI / 2], scale: [0.68, 0.06, 0.68], material: 'darkSteel', layer: 'apparatus' },
        { id: 'gyro-rim', kind: 'hollowCylinder', position: wheelPos, rotation: [0, yaw, pitchZ - Math.PI / 2], scale: [0.76, 0.15, 0.76], material: 'brass', geo: { innerRadius: 0.78 }, layer: 'apparatus' },
        { id: 'gyro-guard-ring', kind: 'torus', position: wheelPos, rotation: [0, yaw + Math.PI / 2, pitchZ], scale: [0.84, 0.84, 0.84], material: 'brushedAlu', layer: 'housing' },
        { id: 'gyro-tip-cap', kind: 'sphere', position: tipPos, scale: [0.075, 0.075, 0.075], material: 'brushedCopper', layer: 'apparatus' },
        // Spinning strobe marker on flywheel so rotation speed is immediately visible
        {
          id: 'gyro-spin-mark',
          kind: 'sphere',
          position: [
            wheelPos[0] + (-Math.sin(precAngle) * Math.cos(spinAngle)) * 0.56,
            wheelPos[1] + Math.sin(spinAngle) * 0.56,
            wheelPos[2] + (Math.cos(precAngle) * Math.cos(spinAngle)) * 0.56,
          ],
          scale: [0.065, 0.065, 0.065],
          material: 'glow:motion',
          layer: 'measuring',
        },
        { id: 'gyro-counterweight', kind: 'cylinder', position: [-axX * 0.28, pivotY - axY * 0.28, -axZ * 0.28], rotation: [0, yaw, pitchZ - Math.PI / 2], scale: [0.12, 0.16, 0.12], material: 'ironCore', layer: 'apparatus' },
        { id: 'gyro-azimuth-scale', kind: 'ring', position: [0, 0.17, 0], rotation: [-Math.PI / 2, 0, 0], scale: [1.15, 1.15, 1], material: 'ceramicWhite', layer: 'measuring' },
      ];

      // Precession + Nutation trail traced by the tip of the gyroscope axle
      const trailPts: Vec3[] = [];
      for (let k = 0; k <= 72; k++) {
        const a = (k / 72) * Math.PI * 2;
        const nRad = ((72 + c.nutationAmpDeg * Math.sin(a * 6)) * Math.PI) / 180;
        const rT = armLen + 0.55;
        trailPts.push([Math.sin(nRad) * Math.cos(a) * rT, pivotY + Math.cos(nRad) * rT, Math.sin(nRad) * Math.sin(a) * rT]);
      }

      // Tangential direction of torque M = r x F_G (horizontal, perpendicular to axle!)
      const mDir: Vec3 = [-Math.sin(precAngle), 0, Math.cos(precAngle)];

      const vectors: Vector3D[] = [
        {
          id: 'vec-gyro-L',
          origin: wheelPos,
          dir: [axX, axY, axZ],
          length: 1.15,
          accent: 'magnetic',
          label: '\\vec{L}',
          layer: 'kinematicVectors',
          description: 'Der Eigendrehimpuls zeigt entlang der Kreiselachse. Das Drehmoment kippt ihn nicht nach unten, sondern dreht ihn seitlich!',
          formula: '\\vec{L} = J \\cdot \\vec{\\omega}',
          magnitudeText: `${c.L.toFixed(3).replace('.', ',')} N·m·s`,
        },
        {
          id: 'vec-gyro-FG',
          origin: wheelPos,
          dir: [0, -1, 0],
          length: 0.9,
          accent: 'neutral',
          label: '\\vec{F}_{\\text{G}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{G}} = m \\cdot g',
          magnitudeText: `${(c.massKg * CONST.g).toFixed(2).replace('.', ',')} N`,
        },
        {
          id: 'vec-gyro-M',
          origin: [0, pivotY, 0],
          dir: mDir,
          length: 0.95,
          accent: 'lorentz',
          label: '\\vec{M} = \\vec{r}\\times\\vec{F}_{\\text{G}}',
          layer: 'forceVectors',
          description: 'Das Gravitations-Drehmoment steht senkrecht auf L und bewirkt dL/dt = M (seitliche Ausweichbewegung = Präzession).',
          formula: '\\vec{M} = \\frac{\\mathrm{d}\\vec{L}}{\\mathrm{d}t}',
          magnitudeText: `${c.torqueM.toFixed(2).replace('.', ',')} N·m`,
        },
        {
          id: 'vec-gyro-Omega',
          origin: [0, pivotY + 0.25, 0],
          dir: [0, 1, 0],
          length: Math.min(1.4, 0.35 + c.omegaPrec * 0.25),
          accent: 'electric',
          label: '\\vec{\\Omega}_{\\text{P}}',
          layer: 'kinematicVectors',
          formula: '\\Omega_{\\text{P}} = \\frac{m \\cdot g \\cdot r}{J \\cdot \\omega}',
          magnitudeText: `${c.omegaPrec.toFixed(2).replace('.', ',')} rad/s`,
        },
      ];

      return {
        experimentId: 'ef-gyroscope',
        time: t,
        bodies,
        vectors,
        trails: [{ id: 'gyro-prec-trail', points: trailPts, accent: 'electric', layer: 'trajectory' }],
        cameraPresets: [
          { id: 'overview', label: 'Kreisel Gesamt', position: [3.6, 2.8, 3.8], target: [0, 1.4, 0] },
          { id: 'top', label: 'Präzessionskreis (Oben)', position: [0.05, 5.4, 0.05], target: [0, 1.4, 0] },
          { id: 'pivot', label: 'Drehmoment am Lager', position: [1.9, 1.9, 2.1], target: [0, 1.5, 0] },
        ],
        annotations: [
          { id: 'ann-gyro-m', position: [0, pivotY + 0.15, 0], title: 'Drehmoment M ⊥ L', detail: 'Die Änderung dL = M·dt steht waagerecht — deshalb kippt der Kreisel nicht um!' },
          { id: 'ann-gyro-w', position: wheelPos, title: 'Messing-Schwungrad', detail: 'Hohe Drehzahl ω vergrößert L und macht die Präzession langsamer & stabiler.' },
        ],
        coordinateLegend: { xAxis: '+x: Horizont', yAxis: '+y: Präzessionsachse Ω_P', zAxis: '+z: Horizont' },
        statusBadge: {
          label: `Präzession Ω_P = ${c.omegaPrec.toFixed(2).replace('.', ',')} rad/s`,
          detail: `T_P = ${(2 * Math.PI / Math.max(0.01, c.omegaPrec)).toFixed(1).replace('.', ',')} s · L = ${c.L.toFixed(3).replace('.', ',')} N·m·s`,
          tone: c.spinRpm < 300 ? 'warn' : 'ok',
        },
        plot: {
          title: 'Präzessionswinkel φ_P(t)',
          xLabel: 't [s]',
          yLabel: 'φ_P [°]',
          xMin: Math.max(0, t - 12),
          xMax: Math.max(12, t),
          yMin: 0,
          yMax: 360,
          series: [{ id: 'prec', label: 'φ_P(t) [°]', accent: 'electric', points: histPrec }],
        },
        readouts: [
          { label: 'Ω_P', value: c.omegaPrec.toFixed(2).replace('.', ','), unit: 'rad/s', accent: 'electric' },
          { label: 'L', value: c.L.toFixed(3).replace('.', ','), unit: 'N·m·s', accent: 'magnetic' },
          { label: 'M', value: c.torqueM.toFixed(2).replace('.', ','), unit: 'N·m', accent: 'lorentz' },
          { label: 'T_P', value: (2 * Math.PI / Math.max(0.01, c.omegaPrec)).toFixed(1).replace('.', ','), unit: 's', accent: 'neutral' },
        ],
        causalStepIndex: c.nutationAmpDeg > 0.5 ? 2 : 1,
        statusText: `n = ${c.spinRpm} min⁻¹ → L = ${c.L.toFixed(3).replace('.', ',')} N·m·s → Ω_P = M/L = ${c.omegaPrec.toFixed(2).replace('.', ',')} rad/s`,
        metrics: { omegaPrec: c.omegaPrec, angMomentum: c.L, torqueM: c.torqueM },
      };
    },
  };
}

/** 1.3 Looping & Achterbahn (2D-Präzision: h_min = 2,5 R, Normalkraft, Energiebalken) */
export function createLoopingRuntime(): ExperimentRuntime {
  let t = 0;
  let sTrack = 0; // distance along track (entry ramp + loop + exit)
  let detached = false;
  let detachX = 0;
  let detachY = 0;
  let detachVx = 0;
  let detachVy = 0;
  let histFn: Array<[number, number]> = [[0, 10]];

  const calcCfg = (params: ParamValues) => {
    const startHeightR = Math.max(1.5, Math.min(4.0, num(params, 'startHeightR', 2.65)));
    const radiusM = Math.max(4, Math.min(20, num(params, 'radiusM', 10)));
    const muRoll = Math.max(0, Math.min(0.12, num(params, 'muRoll', 0.0)));
    const massKg = Math.max(100, Math.min(1000, num(params, 'massKg', 400)));
    const h0 = startHeightR * radiusM;
    const rampLen = 2.6 * radiusM;
    const loopLen = 2 * Math.PI * radiusM;
    const exitLen = 2.0 * radiusM;
    // Exact threshold at top (y = 2R): 1/2 m v^2 >= 1/2 m g R -> h0 - mu*(ramp + pi*R) >= 2.5 R
    const sTop = rampLen + Math.PI * radiusM;
    const hReqR = 2.5 + (muRoll * sTop) / radiusM;
    const loopOk = startHeightR >= hReqR - 1e-4;
    return { startHeightR, radiusM, muRoll, massKg, h0, rampLen, loopLen, exitLen, sTop, hReqR, loopOk };
  };

  const trackStateAt = (s: number, cfg: ReturnType<typeof calcCfg>) => {
    const R = cfg.radiusM;
    let x = 0;
    let y = 0;
    let theta = 0; // 0 at bottom of loop, pi at top
    let inLoop = false;
    let tx = 1;
    let ty = 0;

    if (s <= cfg.rampLen) {
      const u = s / cfg.rampLen;
      // Smooth descent ramp from (-2.4R, h0) down to (0, 0)
      x = -2.4 * R * (1 - u);
      y = cfg.h0 * Math.pow(1 - u, 1.8);
      const dx = 2.4 * R;
      const dy = -1.8 * cfg.h0 * Math.pow(1 - u, 0.8);
      const n = Math.hypot(dx, dy) || 1;
      tx = dx / n;
      ty = dy / n;
    } else if (s <= cfg.rampLen + cfg.loopLen) {
      inLoop = true;
      theta = (s - cfg.rampLen) / R; // 0 .. 2*pi
      x = R * Math.sin(theta);
      y = R * (1 - Math.cos(theta));
      tx = Math.cos(theta);
      ty = Math.sin(theta);
    } else {
      const u = s - cfg.rampLen - cfg.loopLen;
      x = u;
      y = 0;
      tx = 1;
      ty = 0;
    }

    const eTotal = cfg.massKg * CONST.g * cfg.h0;
    const eLoss = Math.min(eTotal, cfg.muRoll * cfg.massKg * CONST.g * s);
    const ePot = cfg.massKg * CONST.g * y;
    const eKin = Math.max(0, eTotal - ePot - eLoss);
    const v = Math.sqrt((2 * eKin) / cfg.massKg);
    const fGravity = cfg.massKg * CONST.g;
    // In loop: F_N = m*v^2/R - m*g*cos(theta) (positive = pressed against track!)
    const fNormal = inLoop ? (cfg.massKg * v * v) / R - fGravity * Math.cos(theta) : fGravity;
    return { x, y, theta, inLoop, tx, ty, v, fNormal, fGravity, ePot, eKin, eLoss, eTotal };
  };

  return {
    reset(params) {
      t = 0;
      sTrack = 0.05;
      detached = false;
      const cfg = calcCfg(params);
      const st = trackStateAt(sTrack, cfg);
      histFn = [[0, st.fNormal / 1000]];
    },
    step(dt, params) {
      const cfg = calcCfg(params);
      t += dt;
      if (!detached) {
        const st = trackStateAt(sTrack, cfg);
        const vStep = Math.max(1.5, st.v);
        sTrack += vStep * dt * 1.15;
        const stNext = trackStateAt(sTrack, cfg);
        if (stNext.inLoop && stNext.fNormal < -1 && stNext.theta > Math.PI * 0.45 && stNext.theta < Math.PI * 1.45) {
          detached = true;
          detachX = stNext.x;
          detachY = stNext.y;
          detachVx = stNext.v * stNext.tx;
          detachVy = stNext.v * stNext.ty;
        }
        if (sTrack > cfg.rampLen + cfg.loopLen + cfg.exitLen) {
          sTrack = 0.05;
        }
        if (histFn.length === 0 || t - histFn[histFn.length - 1][0] >= 0.08) {
          histFn.push([t, Math.max(0, stNext.fNormal) / 1000]);
          if (histFn.length > 160) histFn.shift();
        }
      } else {
        detachX += detachVx * dt * 1.15;
        detachVy -= CONST.g * dt * 1.15;
        detachY += detachVy * dt * 1.15;
        if (detachY <= 0) {
          detached = false;
          sTrack = 0.05;
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const cfg = calcCfg(params);
      const st = trackStateAt(sTrack, cfg);
      const carX = detached ? detachX : st.x;
      const carY = detached ? Math.max(0, detachY) : st.y;
      const vNow = detached ? Math.hypot(detachVx, detachVy) : st.v;
      const fNormalShow = detached ? 0 : Math.max(0, st.fNormal);
      const gFactor = fNormalShow / Math.max(1, st.fGravity);

      // Build HD-3D Achterbahn-Looping apparatus on laboratory bench (all bases >= 0!)
      const sc = 0.92 / cfg.radiusM; // normalize loop radius to 0.92 m in 3D space!
      const baseY = 0.24;
      const to3d = (xM: number, yM: number, zOff: number): Vec3 => [xM * sc, baseY + yM * sc, zOff];

      // Continuous 3D track trails (twin rails) with slight helix Z-offset so entry ramp and exit track never intersect the loop!
      const railL: Vec3[] = [];
      const railR: Vec3[] = [];
      const totalS = cfg.rampLen + cfg.loopLen + cfg.exitLen;
      for (let i = 0; i <= 76; i++) {
        const si = (i / 76) * totalS;
        const p = trackStateAt(si, cfg);
        const zC = si <= cfg.rampLen ? -0.26 : si <= cfg.rampLen + cfg.loopLen ? -0.26 + ((si - cfg.rampLen) / cfg.loopLen) * 0.52 : 0.26;
        railL.push(to3d(p.x, p.y, zC - 0.1));
        railR.push(to3d(p.x, p.y, zC + 0.1));
      }

      const carZ = detached
        ? 0
        : sTrack <= cfg.rampLen
          ? -0.26
          : sTrack <= cfg.rampLen + cfg.loopLen
            ? -0.26 + ((sTrack - cfg.rampLen) / cfg.loopLen) * 0.52
            : 0.26;
      const carPos = to3d(carX, carY, carZ);
      const carRotZ = detached ? 0 : st.inLoop ? st.theta : Math.atan2(st.ty, st.tx);

      // Inward normal direction toward loop center (0, R) when inside loop
      const nDir: Vec3 = st.inLoop ? [-Math.sin(st.theta), Math.cos(st.theta), 0] : [0, 1, 0];
      const hTop3d = baseY + cfg.h0 * sc;
      const hMin3d = baseY + cfg.hReqR * cfg.radiusM * sc;

      const bodies: SceneBody3D[] = [
        // Heavy laboratory baseplate + structural pillars
        { id: 'lp-base', kind: 'box', position: [0, 0.08, 0], scale: [5.6, 0.16, 1.85], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'lp-start-tower', kind: 'cylinder', position: [-2.4 * cfg.radiusM * sc, (baseY + hTop3d) * 0.5 - 0.08, -0.26], scale: [0.1, Math.max(0.4, hTop3d - 0.16), 0.1], material: 'darkSteel', layer: 'apparatus' },
        { id: 'lp-mid-pillar', kind: 'cylinder', position: [-1.15 * cfg.radiusM * sc, 0.52, -0.26], scale: [0.08, 0.78, 0.08], material: 'darkSteel', layer: 'apparatus' },
        { id: 'lp-exit-pillar', kind: 'cylinder', position: [1.55 * cfg.radiusM * sc, 0.19, 0.26], scale: [0.08, 0.12, 0.08], material: 'darkSteel', layer: 'apparatus' },
        // Twin machined aluminum circular loop arches
        { id: 'lp-ring-back', kind: 'torus', position: [0, baseY + 0.92, -0.1], rotation: [0, 0, 0], scale: [0.92, 0.92, 0.28], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'lp-ring-front', kind: 'torus', position: [0, baseY + 0.92, 0.1], rotation: [0, 0, 0], scale: [0.92, 0.92, 0.28], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'lp-ring-brace-l', kind: 'cylinder', position: [-0.95, baseY + 0.48, 0], scale: [0.06, 0.96, 0.06], material: 'darkSteel', layer: 'apparatus' },
        { id: 'lp-ring-brace-r', kind: 'cylinder', position: [0.95, baseY + 0.48, 0], scale: [0.06, 0.96, 0.06], material: 'darkSteel', layer: 'apparatus' },
        // Height measuring rod showing minimum safe height h_min = 2.5 R!
        { id: 'lp-ruler-post', kind: 'cylinder', position: [-2.68, 1.9, -0.58], scale: [0.035, 3.6, 0.035], material: 'brushedAlu', layer: 'measuring' },
        { id: 'lp-hmin-marker', kind: 'box', position: [-2.44, hMin3d, -0.58], scale: [0.48, 0.035, 0.08], material: 'glow:lorentz', layer: 'measuring' },
        { id: 'lp-h0-marker', kind: 'box', position: [-2.44, hTop3d, -0.58], scale: [0.48, 0.035, 0.08], material: cfg.loopOk ? 'glow:motion' : 'glow:lorentz', layer: 'measuring' },
        // Metallic roller-coaster car riding the rails
        { id: 'lp-car-body', kind: 'box', position: carPos, rotation: [0, 0, carRotZ], scale: [0.28, 0.13, 0.22], material: detached ? 'glow:lorentz' : 'enamelRed', layer: 'apparatus' },
        { id: 'lp-car-cabin', kind: 'sphere', position: [carPos[0], carPos[1] + 0.05, carPos[2]], scale: [0.1, 0.09, 0.11], material: 'brass', layer: 'apparatus' },
      ];

      return {
        experimentId: 'ef-looping',
        time: t,
        bodies,
        vectors: [
          {
            id: 'vec-lp-fg',
            origin: carPos,
            dir: [0, -1, 0],
            length: 0.55,
            accent: 'neutral',
            label: '\\vec{F}_{\\text{G}}',
            layer: 'forceVectors',
            formula: 'F_{\\text{G}} = m \\cdot g',
            magnitudeText: `${(st.fGravity / 1000).toFixed(1).replace('.', ',')} kN`,
          },
          ...(fNormalShow > 10
            ? [
                {
                  id: 'vec-lp-fn',
                  origin: carPos,
                  dir: nDir,
                  length: Math.min(1.15, 0.25 + (fNormalShow / Math.max(1, st.fGravity)) * 0.28),
                  accent: 'lorentz' as const,
                  label: '\\vec{F}_{\\text{N}}',
                  layer: 'forceVectors' as const,
                  formula: 'F_{\\text{N}} = \\frac{m v^2}{R} - m g \\cos\\theta',
                  magnitudeText: `${(fNormalShow / 1000).toFixed(1).replace('.', ',')} kN`,
                },
              ]
            : []),
          {
            id: 'vec-lp-v',
            origin: carPos,
            dir: detached ? [detachVx / Math.max(1, vNow), detachVy / Math.max(1, vNow), 0] : [st.tx, st.ty, 0],
            length: Math.min(0.95, 0.2 + vNow * 0.025),
            accent: 'motion',
            label: '\\vec{v}',
            layer: 'kinematicVectors',
            magnitudeText: `${vNow.toFixed(1).replace('.', ',')} m/s`,
          },
        ],
        trails: [
          { id: 'lp-rail-l', points: railL, accent: 'electric', layer: 'trajectory' },
          { id: 'lp-rail-r', points: railR, accent: 'electric', layer: 'trajectory' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Looping 3D Gesamt', position: [0.4, 2.35, 5.2], target: [-0.25, 1.35, 0] },
          { id: 'apex', label: 'Scheitelpunkt (2R)', position: [0.8, 2.55, 2.4], target: [0, baseY + 1.84, 0] },
          { id: 'side', label: 'Seitenansicht', position: [-0.2, 1.6, 5.6], target: [-0.2, 1.3, 0] },
        ],
        annotations: [
          { id: 'ann-lp-top', position: [0, baseY + 1.98, 0], title: 'Scheitelpunkt (y = 2R)', detail: 'Hier muss F_Z = m·v²/R ≥ m·g gelten — sonst hebt der Wagen ab!' },
          { id: 'ann-lp-hmin', position: [-2.35, hMin3d + 0.14, -0.58], title: `Mindesthöhe h_min = ${cfg.hReqR.toFixed(2).replace('.', ',')} R`, detail: 'Reibungsfrei exakt 2,5 R (2 R Höhe + 0,5 R Bewegungsenergie).' },
        ],
        coordinateLegend: { xAxis: '+x: Bahnstrecke', yAxis: '+y: Höhe h [m]', zAxis: '+z: Spurbreite' },
        view2D: {
          kind: 'expansion2D',
          title: 'Looping & Achterbahn: Energieerhaltung & Zentripetalkraft',
          variant: 'looping',
          looping: {
            startHeightR: cfg.startHeightR,
            radiusM: cfg.radiusM,
            muRoll: cfg.muRoll,
            thetaRad: st.theta,
            carX,
            carY,
            vMs: vNow,
            fNormalN: fNormalShow,
            fGravityN: st.fGravity,
            ePotJ: st.ePot,
            eKinJ: st.eKin,
            eLossJ: st.eLoss,
            eTotalJ: st.eTotal,
            detached,
            loopOk: cfg.loopOk,
          },
        },
        statusBadge: detached || !cfg.loopOk
          ? {
              label: `Abgehoben! h₀ = ${cfg.startHeightR.toFixed(2).replace('.', ',')} R < ${cfg.hReqR.toFixed(2).replace('.', ',')} R`,
              detail: 'Im Scheitelpunkt reicht v²/R nicht für F_G (F_N → 0)!',
              tone: 'alert',
            }
          : {
              label: `Looping sicher (${gFactor.toFixed(1).replace('.', ',')} g Anpressdruck)`,
              detail: `h_min = ${cfg.hReqR.toFixed(2).replace('.', ',')} R · F_N ≥ 0 überall`,
              tone: 'ok',
            },
        plot: {
          title: 'Schienen-Normalkraft F_N(t) [kN]',
          xLabel: 't [s]',
          yLabel: 'F_N [kN]',
          xMin: Math.max(0, t - 10),
          xMax: Math.max(10, t),
          yMin: 0,
          yMax: Math.max(30, (st.fGravity * 7.5) / 1000),
          series: [{ id: 'fn', label: 'F_N [kN]', accent: 'lorentz', points: histFn }],
        },
        readouts: [
          { label: 'v', value: vNow.toFixed(1).replace('.', ','), unit: 'm/s', accent: 'motion' },
          { label: 'F_N', value: (fNormalShow / 1000).toFixed(2).replace('.', ','), unit: 'kN', accent: 'lorentz' },
          { label: 'h₀ / R', value: cfg.startHeightR.toFixed(2).replace('.', ','), unit: 'R', accent: 'electric' },
          { label: 'h_min / R', value: cfg.hReqR.toFixed(2).replace('.', ','), unit: 'R', accent: 'neutral' },
        ],
        causalStepIndex: detached ? 2 : st.inLoop ? 1 : 0,
        statusText: `Start h₀ = ${cfg.startHeightR.toFixed(2).replace('.', ',')}·R (Mindestmaß ${cfg.hReqR.toFixed(2).replace('.', ',')}·R) · v = ${vNow.toFixed(1).replace('.', ',')} m/s`,
        metrics: {
          startHeightR: cfg.startHeightR,
          hMinR: cfg.hReqR,
          loopOk: cfg.loopOk ? 1 : 0,
          vMs: vNow,
          fNormalN: fNormalShow,
        },
      };
    },
  };
}

/** 1.4 Gravitationspotenzial & Fluchtgeschwindigkeit (HD-3D Potenzialtrichter + 2D-Schnitt) */
export function createGravPotentialRuntime(): ExperimentRuntime {
  let t = 0;
  let orbAngle = 0;

  const BODIES = {
    earth: { name: 'Erde', M: 5.972e24, R: 6.371e6, mat: 'enamelBlue' as const },
    moon: { name: 'Mond', M: 7.342e22, R: 1.737e6, mat: 'ceramicWhite' as const },
    mars: { name: 'Mars', M: 6.417e23, R: 3.39e6, mat: 'brushedCopper' as const },
  };

  const calc = (params: ParamValues) => {
    const bodyKey = str(params, 'body', 'earth');
    const body: 'earth' | 'moon' | 'mars' = bodyKey === 'moon' ? 'moon' : bodyKey === 'mars' ? 'mars' : 'earth';
    const b = BODIES[body];
    const rRatio = Math.max(1.05, Math.min(6.0, num(params, 'rRatio', 1.5)));
    const vRatioEsc = Math.max(0.2, Math.min(1.45, num(params, 'vRatioEsc', 0.72)));
    const mProbe = 1000; // 1 t spacecraft
    const r = rRatio * b.R;
    const vEsc = Math.sqrt((2 * CONST.G * b.M) / r); // m/s
    const vOrb = vEsc / Math.SQRT2;
    const vNow = vRatioEsc * vEsc;
    const ePotMJ = (-(CONST.G * b.M * mProbe) / r) / 1e6;
    const eKinMJ = (0.5 * mProbe * vNow * vNow) / 1e6;
    const eTotMJ = ePotMJ + eKinMJ;
    const escaped = eTotMJ >= 0;
    return { body, b, rRatio, vRatioEsc, r, vEscKms: vEsc / 1000, vOrbKms: vOrb / 1000, vNowKms: vNow / 1000, ePotMJ, eKinMJ, eTotMJ, escaped };
  };

  return {
    reset() {
      t = 0;
      orbAngle = 0;
    },
    step(dt, params) {
      const c = calc(params);
      t += dt;
      orbAngle += (c.escaped ? 0.55 : 0.9 / Math.pow(c.rRatio, 0.75)) * dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const bodies: SceneBody3D[] = [
        { id: 'gp-base', kind: 'box', position: [0, 0.04, 0], scale: [5.4, 0.08, 5.4], material: 'matteObsidian', layer: 'apparatus' },
      ];
      // 3D Potential Funnel: 12 concentric contoured rings descending as -1/r (all y >= 0.25!)
      const funnelY = (rr: number) => 2.6 - 2.15 / Math.max(0.95, rr);
      for (let i = 0; i < 12; i++) {
        const rr = 1.0 + i * 0.44;
        const rad3d = 0.42 * rr;
        const y = funnelY(rr);
        bodies.push({
          id: `gp-ring-${i}`,
          kind: 'torus',
          position: [0, y, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [rad3d, rad3d, 0.45],
          material: i === 0 ? 'accent:magnetic' : i % 3 === 0 ? 'brushedAlu' : 'darkSteel',
          layer: 'apparatus',
        });
      }
      // 4 radial meridian ribs along the funnel
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        bodies.push({
          id: `gp-rib-${k}`,
          kind: 'cylinder',
          position: [Math.cos(a) * 1.45, 1.55, Math.sin(a) * 1.45],
          rotation: [0, -a, Math.PI / 2 - 0.42],
          scale: [0.025, 2.2, 0.025],
          material: 'brushedAlu',
          layer: 'measuring',
        });
      }
      // Central Planet at funnel throat + Probe ball
      bodies.push(
        { id: 'gp-planet', kind: 'sphere', position: [0, 0.55, 0], scale: [0.36, 0.36, 0.36], material: c.b.mat, layer: 'apparatus' },
        { id: 'gp-zero-plane', kind: 'ring', position: [0, 2.62, 0], rotation: [-Math.PI / 2, 0, 0], scale: [2.5, 2.5, 1], material: 'translucent:electric', layer: 'measuring' },
      );

      const probeR = c.escaped ? Math.min(5.5, c.rRatio + (t % 5) * 0.75) : c.rRatio;
      const px = Math.cos(orbAngle) * probeR * 0.42;
      const pz = Math.sin(orbAngle) * probeR * 0.42;
      const py = funnelY(probeR) + 0.14;
      bodies.push({ id: 'gp-probe', kind: 'sphere', position: [px, py, pz], scale: [0.13, 0.13, 0.13], material: c.escaped ? 'glow:motion' : 'glow:electric', layer: 'apparatus' });

      const curvePts: Array<[number, number]> = [];
      for (let i = 0; i <= 50; i++) {
        const rr = 1.0 + (i / 50) * 5.0;
        curvePts.push([rr, (-(CONST.G * c.b.M * 1000) / (rr * c.b.R)) / 1e6]);
      }
      const orbitTrail: Vec3[] = [];
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const rr = c.escaped ? c.rRatio + (i / 48) * 2.8 : c.rRatio;
        orbitTrail.push([Math.cos(a) * rr * 0.42, funnelY(rr) + 0.1, Math.sin(a) * rr * 0.42]);
      }

      return {
        experimentId: 'ef-grav-potential',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-gp-v', origin: [px, py, pz], dir: [-Math.sin(orbAngle), 0, Math.cos(orbAngle)], length: 0.75 * c.vRatioEsc, accent: 'motion', label: '\\vec{v}', layer: 'kinematicVectors', magnitudeText: `${c.vNowKms.toFixed(2).replace('.', ',')} km/s` },
          { id: 'vec-gp-fg', origin: [px, py, pz], dir: [-Math.cos(orbAngle), -0.3, -Math.sin(orbAngle)], length: 0.75 / Math.sqrt(c.rRatio), accent: 'lorentz', label: '\\vec{F}_{\\text{G}}', layer: 'forceVectors' },
        ],
        trails: [{ id: 'gp-orbit-trail', points: orbitTrail, accent: c.escaped ? 'motion' : 'electric', layer: 'trajectory' }],
        cameraPresets: [
          { id: 'overview', label: 'Potenzialtrichter 3D', position: [4.6, 3.6, 4.6], target: [0, 1.3, 0] },
          { id: 'side', label: 'Profilschnitt −1/r', position: [0, 1.6, 5.6], target: [0, 1.4, 0] },
          { id: 'top', label: 'Orbit Draufsicht', position: [0.05, 6.2, 0.05], target: [0, 1.2, 0] },
        ],
        annotations: [
          { id: 'ann-gp-0', position: [2.1, 2.65, 0], title: 'E_pot = 0 (r → ∞)', detail: 'Nur wenn E_ges = E_kin + E_pot ≥ 0 ist, verlässt die Sonde den Trichter!' },
          { id: 'ann-gp-p', position: [0, 0.75, 0], title: `${c.b.name} (Flucht ${c.vEscKms.toFixed(2).replace('.', ',')} km/s)`, detail: 'Im inhomogenen Radialfeld nimmt die Anziehung mit 1/r² ab.' },
        ],
        coordinateLegend: { xAxis: '+x: Radius r / R', yAxis: '+y: Potenzial Φ(r)', zAxis: '+z: Orbit' },
        view2D: {
          kind: 'expansion2D',
          title: `Gravitationspotenzial (${c.b.name}) & Fluchtgeschwindigkeit`,
          variant: 'gravFunnel2d',
          gravFunnel2d: {
            body: c.body,
            rRatio: c.rRatio,
            vRatioEsc: c.vRatioEsc,
            ePotMJ: c.ePotMJ,
            eKinMJ: c.eKinMJ,
            vEscKms: c.vEscKms,
            escaped: c.escaped,
          },
        },
        statusBadge: c.escaped
          ? { label: `Entkommen! E_ges = +${c.eTotMJ.toFixed(0)} MJ ≥ 0`, detail: `v = ${c.vNowKms.toFixed(2).replace('.', ',')} km/s ≥ v_Flucht (${c.vEscKms.toFixed(2).replace('.', ',')} km/s)`, tone: 'ok' }
          : { label: `Gebundener Orbit (E_ges = ${c.eTotMJ.toFixed(0)} MJ < 0)`, detail: `v_Flucht = ${c.vEscKms.toFixed(2).replace('.', ',')} km/s · Kreisbahn = ${c.vOrbKms.toFixed(2).replace('.', ',')} km/s`, tone: 'neutral' },
        plot: {
          title: 'Potenzielle Energie E_pot(r) für m = 1 t',
          xLabel: 'r / R_Planet',
          yLabel: 'E_pot [MJ]',
          xMin: 1,
          xMax: 6,
          yMin: Math.min(-10, curvePts[0][1] * 1.08),
          yMax: Math.max(5, Math.abs(curvePts[0][1]) * 0.25),
          cursorX: c.rRatio,
          series: [{ id: 'epot', label: 'E_pot(r)', accent: 'magnetic', points: curvePts }],
        },
        readouts: [
          { label: 'v_Flucht', value: c.vEscKms.toFixed(2).replace('.', ','), unit: 'km/s', accent: 'electric' },
          { label: 'v_Sonde', value: c.vNowKms.toFixed(2).replace('.', ','), unit: 'km/s', accent: 'motion' },
          { label: 'E_pot', value: c.ePotMJ.toFixed(0), unit: 'MJ', accent: 'magnetic' },
          { label: 'E_ges', value: c.eTotMJ.toFixed(0), unit: 'MJ', accent: c.escaped ? 'motion' : 'lorentz' },
        ],
        causalStepIndex: c.escaped ? 2 : 1,
        statusText: `${c.b.name} bei r = ${c.rRatio.toFixed(1).replace('.', ',')} R: v_Flucht = ${c.vEscKms.toFixed(2).replace('.', ',')} km/s · ${c.escaped ? 'Hyperbelbahn (frei)' : 'Gebundene Bahn'}`,
        metrics: { vEscKms: c.vEscKms, ePotMJ: c.ePotMJ, eTotMJ: c.eTotMJ, escaped: c.escaped ? 1 : 0 },
      };
    },
  };
}

// ============================================================================
// 2. ELEKTRIZITÄT & MAGNETISMUS (+5): em-kirchhoff, em-rlc-ac, em-bldc-motor,
//    em-electron-microscope, em-superconductor
// ============================================================================

/** 2.1 Kirchhoffsche Regeln, Spannungsteiler & Wheatstone-Brücke (2D-Präzision + Klickbar) */
export function createKirchhoffRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const mode: 'divider' | 'wheatstone' = str(params, 'mode', 'divider') === 'wheatstone' ? 'wheatstone' : 'divider';
    const u0V = Math.max(1, num(params, 'u0V', 12));
    const r1 = Math.max(10, num(params, 'r1', 200));
    const r2 = Math.max(10, num(params, 'r2', 300));
    const r3 = Math.max(10, num(params, 'r3', 200));
    const r4 = Math.max(10, num(params, 'r4', 300));
    const rLoad = Math.max(20, num(params, 'rLoad', 300));
    const loadConnected = bool(params, 'loadConnected', true);

    let uOutV = 0;
    let uBridgeV = 0;
    let iTotalMa = 0;
    let iBranch1Ma = 0;
    let iBranch2Ma = 0;
    let balanced = false;

    if (mode === 'divider') {
      const r2Eff = loadConnected ? (r2 * rLoad) / (r2 + rLoad) : r2;
      const rTot = r1 + r2Eff;
      iTotalMa = (u0V / rTot) * 1000;
      uOutV = u0V * (r2Eff / rTot);
      iBranch1Ma = (uOutV / r2) * 1000;
      iBranch2Ma = loadConnected ? (uOutV / rLoad) * 1000 : 0;
    } else {
      const uLeft = u0V * (r2 / (r1 + r2));
      const uRight = u0V * (r4 / (r3 + r4));
      uBridgeV = uLeft - uRight;
      uOutV = uLeft;
      iBranch1Ma = (u0V / (r1 + r2)) * 1000;
      iBranch2Ma = (u0V / (r3 + r4)) * 1000;
      iTotalMa = iBranch1Ma + iBranch2Ma;
      balanced = Math.abs(uBridgeV) < 0.05;
    }
    return { mode, u0V, r1, r2, r3, r4, rLoad, loadConnected, uOutV, uBridgeV, iTotalMa, iBranch1Ma, iBranch2Ma, balanced };
  };

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    onPointer2D(ev, params) {
      if (ev.type !== 'down') return;
      const mode = str(params, 'mode', 'divider');
      // Click on load switch area in divider mode toggles loadConnected!
      if (mode === 'divider' && ev.normX > 0.56 && ev.normX < 0.88 && ev.normY > 0.25 && ev.normY < 0.78) {
        return { ...params, loadConnected: !bool(params, 'loadConnected', true) };
      }
      // Click on center bridge in wheatstone mode auto-balances R4 = R2 * R3 / R1!
      if (mode === 'wheatstone' && ev.normX > 0.32 && ev.normX < 0.68 && ev.normY > 0.35 && ev.normY < 0.65) {
        const r1 = num(params, 'r1', 200);
        const r2 = num(params, 'r2', 300);
        const r3 = num(params, 'r3', 200);
        const r4Bal = Math.max(50, Math.min(1000, Math.round((r2 * r3) / r1 / 10) * 10));
        return { ...params, r4: r4Bal };
      }
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const uUnloaded = c.u0V * (c.r2 / (c.r1 + c.r2));
      const curve: Array<[number, number]> = [];
      for (let i = 0; i <= 40; i++) {
        const rl = 20 + (i / 40) * 1980;
        const rEff = (c.r2 * rl) / (c.r2 + rl);
        curve.push([rl, c.u0V * (rEff / (c.r1 + rEff))]);
      }

      return {
        experimentId: 'em-kirchhoff',
        time: t,
        bodies: ANCHOR_2D('em-kirchhoff'),
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Schaltplan 2D', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'nodes', label: 'Knoten-Analyse', position: [0, 4, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: 'Potenzialfarben', yAxis: 'Knotenströme I' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: c.mode === 'divider' ? 'Klick auf Lastzweig: R_Last zu-/abschalten' : 'Klick auf Brückenmitte: R₄ abgleichen',
        view2D: {
          kind: 'expansion2D',
          title: c.mode === 'divider' ? 'Belasteter Spannungsteiler & Kirchhoffsche Knotenregel' : 'Wheatstone-Messbrücke (Abgleich R₁/R₂ = R₃/R₄)',
          variant: 'kirchhoff',
          kirchhoff: { ...c, time: t },
        },
        statusBadge:
          c.mode === 'wheatstone'
            ? c.balanced
              ? { label: 'Brücke abgeglichen (U_Brücke ≈ 0 V)', detail: `R₁/R₂ = ${(c.r1 / c.r2).toFixed(2).replace('.', ',')} = R₃/R₄`, tone: 'ok' }
              : { label: `Brückenspannung U_B = ${c.uBridgeV.toFixed(2).replace('.', ',')} V`, detail: 'Abgleich bei R₁·R₄ = R₂·R₃', tone: 'warn' }
            : {
                label: c.loadConnected
                  ? `Belastet: U_ab = ${c.uOutV.toFixed(2).replace('.', ',')} V (Leerlauf ${uUnloaded.toFixed(2).replace('.', ',')} V)`
                  : `Unbelastet: U_ab = ${c.uOutV.toFixed(2).replace('.', ',')} V`,
                detail: `Knoten: I_ges = ${c.iTotalMa.toFixed(1).replace('.', ',')} mA = ${c.iBranch1Ma.toFixed(1).replace('.', ',')} + ${c.iBranch2Ma.toFixed(1).replace('.', ',')} mA`,
                tone: c.loadConnected && c.uOutV < uUnloaded * 0.8 ? 'warn' : 'ok',
              },
        plot: {
          title: 'Ausgangsspannung U_ab(R_Last) beim Spannungsteiler',
          xLabel: 'R_Last [Ω]',
          yLabel: 'U_ab [V]',
          xMin: 0,
          xMax: 2000,
          yMin: 0,
          yMax: c.u0V,
          cursorX: c.loadConnected ? c.rLoad : undefined,
          series: [{ id: 'uab', label: 'U_ab(R_Last)', accent: 'electric', points: curve }],
        },
        readouts: [
          { label: c.mode === 'wheatstone' ? 'U_Brücke' : 'U_ab', value: (c.mode === 'wheatstone' ? c.uBridgeV : c.uOutV).toFixed(2).replace('.', ','), unit: 'V', accent: 'electric' },
          { label: 'I_ges', value: c.iTotalMa.toFixed(1).replace('.', ','), unit: 'mA', accent: 'motion' },
          { label: 'I_1', value: c.iBranch1Ma.toFixed(1).replace('.', ','), unit: 'mA', accent: 'magnetic' },
          { label: 'I_2', value: c.iBranch2Ma.toFixed(1).replace('.', ','), unit: 'mA', accent: 'forceEl' },
        ],
        causalStepIndex: c.mode === 'wheatstone' ? (c.balanced ? 2 : 1) : c.loadConnected ? 2 : 1,
        statusText: c.mode === 'wheatstone' ? `U_Brücke = ${c.uBridgeV.toFixed(2).replace('.', ',')} V · I_ges = ${c.iTotalMa.toFixed(1).replace('.', ',')} mA` : `U_ab = ${c.uOutV.toFixed(2).replace('.', ',')} V · I_ges = I₁ + I₂ = ${c.iTotalMa.toFixed(1).replace('.', ',')} mA`,
        metrics: { uOutV: c.uOutV, uBridgeV: c.uBridgeV, iTotalMa: c.iTotalMa, balanced: c.balanced ? 1 : 0 },
      };
    },
  };
}

/** 2.2 RLC-Wechselstromkreis, Zeigerdiagramm, Bode-Plot & Zweikanal-Oszilloskop (2D-Präzision) */
export function createRlcAcRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const freqHz = Math.max(10, Math.min(2000, num(params, 'freqHz', 320)));
    const rOhm = Math.max(5, Math.min(500, num(params, 'rOhm', 40)));
    const lMh = Math.max(1, Math.min(200, num(params, 'lMh', 25)));
    const cUf = Math.max(0.5, Math.min(100, num(params, 'cUf', 10)));
    const u0V = Math.max(1, Math.min(24, num(params, 'u0V', 10)));
    const fm = str(params, 'filterMode', 'band');
    const filterMode = fm === 'lowpass' ? 'lowpass' : fm === 'highpass' ? 'highpass' : 'band';

    const L = lMh * 1e-3;
    const C = cUf * 1e-6;
    const w = 2 * Math.PI * freqHz;
    const xL = w * L;
    const xC = 1 / (w * C);
    const zOhm = Math.sqrt(rOhm * rOhm + (xL - xC) * (xL - xC));
    const phiRad = Math.atan2(xL - xC, rOhm);
    const phiDeg = (phiRad * 180) / Math.PI;
    const fResHz = 1 / (2 * Math.PI * Math.sqrt(L * C));
    const i0Ma = (u0V / zOhm) * 1000;

    // Filter transfer ratio |H(jω)| depending on output tap
    const ratio =
      filterMode === 'band'
        ? rOhm / zOhm
        : filterMode === 'lowpass'
          ? xC / zOhm
          : xL / zOhm;
    const gainDb = 20 * Math.log10(Math.max(1e-4, ratio));
    return { freqHz, fResHz, rOhm, lMh, cUf, u0V, zOhm, xL, xC, phiRad, phiDeg, i0Ma, filterMode, gainDb } as const;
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
      const bodePts: Array<[number, number]> = [];
      const L = c.lMh * 1e-3;
      const C = c.cUf * 1e-6;
      for (let i = 0; i <= 60; i++) {
        const f = 20 + (i / 60) * 1980;
        const w = 2 * Math.PI * f;
        const xl = w * L;
        const xc = 1 / (w * C);
        const z = Math.sqrt(c.rOhm * c.rOhm + (xl - xc) * (xl - xc));
        const h = c.filterMode === 'band' ? c.rOhm / z : c.filterMode === 'lowpass' ? xc / z : xl / z;
        bodePts.push([f, 20 * Math.log10(Math.max(1e-3, h))]);
      }
      const atRes = Math.abs(c.freqHz - c.fResHz) / c.fResHz < 0.04;

      return {
        experimentId: 'em-rlc-ac',
        time: t,
        bodies: ANCHOR_2D('em-rlc-ac'),
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Oszilloskop & Zeiger', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'lissajous', label: 'Lissajous XY', position: [0, 4, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: 'CH1: u(t) · CH2: i(t)', yAxis: 'Zeiger & Bode' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'RLC-Wechselstromkreis: Impedanz, Zeigerdiagramm & Zweikanal-Oszilloskop',
          variant: 'rlcAc',
          rlcAc: {
            freqHz: c.freqHz,
            fResHz: c.fResHz,
            rOhm: c.rOhm,
            lMh: c.lMh,
            cUf: c.cUf,
            u0V: c.u0V,
            zOhm: c.zOhm,
            xL: c.xL,
            xC: c.xC,
            phiDeg: c.phiDeg,
            i0Ma: c.i0Ma,
            filterMode: c.filterMode,
            gainDb: c.gainDb,
            time: t,
          },
        },
        statusBadge: atRes
          ? { label: `Resonanz! f ≈ f₀ = ${c.fResHz.toFixed(0)} Hz (φ ≈ 0°)`, detail: `X_L = X_C → Z = R = ${c.rOhm} Ω (Strommaximum!)`, tone: 'ok' }
          : {
              label: c.xL > c.xC ? `Induktiv (φ = +${c.phiDeg.toFixed(1).replace('.', ',')}°)` : `Kapazitiv (φ = ${c.phiDeg.toFixed(1).replace('.', ',')}°)`,
              detail: `f₀ = ${c.fResHz.toFixed(0)} Hz · Z = ${c.zOhm.toFixed(1).replace('.', ',')} Ω`,
              tone: 'neutral',
            },
        plot: {
          title: `Bode-Amplitudengang (${c.filterMode === 'band' ? 'Bandpass an R' : c.filterMode === 'lowpass' ? 'Tiefpass an C' : 'Hochpass an L'})`,
          xLabel: 'f [Hz]',
          yLabel: 'Verstärkung [dB]',
          xMin: 20,
          xMax: 2000,
          yMin: -40,
          yMax: 10,
          cursorX: c.freqHz,
          series: [{ id: 'bode', label: '|H(f)| [dB]', accent: 'electric', points: bodePts }],
        },
        readouts: [
          { label: 'Z', value: c.zOhm.toFixed(1).replace('.', ','), unit: 'Ω', accent: 'electric' },
          { label: 'φ', value: c.phiDeg.toFixed(1).replace('.', ','), unit: '°', accent: 'lorentz' },
          { label: 'f₀', value: c.fResHz.toFixed(0), unit: 'Hz', accent: 'magnetic' },
          { label: 'I₀', value: c.i0Ma.toFixed(1).replace('.', ','), unit: 'mA', accent: 'motion' },
        ],
        causalStepIndex: atRes ? 2 : 1,
        statusText: `X_L = ${c.xL.toFixed(1).replace('.', ',')} Ω, X_C = ${c.xC.toFixed(1).replace('.', ',')} Ω → Z = ${c.zOhm.toFixed(1).replace('.', ',')} Ω, φ = ${c.phiDeg.toFixed(1).replace('.', ',')}°`,
        metrics: { zOhm: c.zOhm, phiDeg: c.phiDeg, fResHz: c.fResHz, i0Ma: c.i0Ma, xL: c.xL, xC: c.xC },
      };
    },
  };
}

/** 2.3 Drehstrom & Elektromotor (BLDC / Asynchron: HD-3D Auto-Fade Stator + 2D 3-Phasen-Zeiger) */
export function createBldcMotorRuntime(): ExperimentRuntime {
  let t = 0;
  let thetaField = 0;
  let thetaRotor = 0;

  const calc = (params: ParamValues) => {
    const freqHz = Math.max(1, Math.min(100, num(params, 'freqHz', 25)));
    const slipPct = Math.max(0, Math.min(25, num(params, 'slipPct', 4)));
    const iPeakA = Math.max(1, Math.min(30, num(params, 'iPeakA', 12)));
    const polePairs = Math.round(Math.max(1, Math.min(3, num(params, 'polePairs', 1))));
    const rpmSync = (60 * freqHz) / polePairs;
    const rpmRotor = rpmSync * (1 - slipPct / 100);
    const iA = iPeakA * Math.sin(thetaField);
    const iB = iPeakA * Math.sin(thetaField - (2 * Math.PI) / 3);
    const iC = iPeakA * Math.sin(thetaField - (4 * Math.PI) / 3);
    // Kloss-like torque relation vs slip + current
    const s = Math.max(0.01, slipPct / 100);
    const torqueNm = iPeakA * 0.85 * ((2 * s * 0.12) / (s * s + 0.12 * 0.12) + (slipPct === 0 ? 0.65 : 0));
    return { freqHz, slipPct, iPeakA, polePairs, rpmSync, rpmRotor, iA, iB, iC, torqueNm };
  };

  return {
    reset() {
      t = 0;
      thetaField = 0;
      thetaRotor = 0;
    },
    step(dt, params) {
      const c = calc(params);
      t += dt;
      const visOmega = 1.2 + (c.freqHz / 100) * 5.0;
      thetaField += visOmega * dt;
      thetaRotor += visOmega * (1 - c.slipPct / 100) * dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const cx = Math.cos(thetaRotor);
      const cz = Math.sin(thetaRotor);
      const fx = Math.cos(thetaField);
      const fz = Math.sin(thetaField);
      const centerY = 1.35;

      const bodies: SceneBody3D[] = [
        { id: 'bldc-base', kind: 'box', position: [0, 0.08, 0], scale: [3.2, 0.16, 2.4], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'bldc-mount-l', kind: 'box', position: [-0.9, 0.36, 0], scale: [0.35, 0.44, 1.4], material: 'darkSteel', layer: 'apparatus' },
        { id: 'bldc-mount-r', kind: 'box', position: [0.9, 0.36, 0], scale: [0.35, 0.44, 1.4], material: 'darkSteel', layer: 'apparatus' },
        // Auto-fade outer ribbed aluminum stator housing!
        {
          id: 'bldc-housing',
          kind: 'hollowCylinder',
          position: [0, centerY, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [1.22, 1.85, 1.22],
          material: 'brushedAlu',
          geo: { innerRadius: 0.84, cutaway: true },
          layer: 'housing',
          autoFade: { focusPoint: [0, centerY, 0], nearDist: 2.2, farDist: 5.5, minOpacity: 0.14 },
        },
        { id: 'bldc-lamination', kind: 'hollowCylinder', position: [0, centerY, 0], rotation: [0, 0, Math.PI / 2], scale: [1.02, 1.5, 1.02], material: 'ironCore', geo: { innerRadius: 0.78, cutaway: true }, layer: 'apparatus' },
        // Rotor shaft + iron core + N/S permanent magnet poles
        { id: 'bldc-shaft', kind: 'cylinder', position: [0.35, centerY, 0], rotation: [0, 0, Math.PI / 2], scale: [0.14, 3.0, 0.14], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'bldc-rotor-core', kind: 'cylinder', position: [0, centerY, 0], rotation: [thetaRotor, 0, Math.PI / 2], scale: [0.54, 1.35, 0.54], material: 'darkSteel', layer: 'apparatus' },
        { id: 'bldc-pole-n', kind: 'box', position: [0, centerY + cx * 0.34, cz * 0.34], rotation: [thetaRotor, 0, 0], scale: [1.26, 0.28, 0.36], material: 'enamelRed', layer: 'apparatus' },
        { id: 'bldc-pole-s', kind: 'box', position: [0, centerY - cx * 0.34, -cz * 0.34], rotation: [thetaRotor, 0, 0], scale: [1.26, 0.28, 0.36], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'bldc-terminal-box', kind: 'box', position: [0, 2.52, 0], scale: [0.75, 0.32, 0.65], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'bldc-term-u', kind: 'cylinder', position: [-0.2, 2.72, 0], scale: [0.06, 0.12, 0.06], material: 'accent:electric', layer: 'apparatus' },
        { id: 'bldc-term-v', kind: 'cylinder', position: [0, 2.72, 0], scale: [0.06, 0.12, 0.06], material: 'accent:magnetic', layer: 'apparatus' },
        { id: 'bldc-term-w', kind: 'cylinder', position: [0.2, 2.72, 0], scale: [0.06, 0.12, 0.06], material: 'accent:lorentz', layer: 'apparatus' },
      ];

      // 6 copper stator coils (U+, U-, V+, V-, W+, W-) around perimeter
      const phaseCur = [c.iA, -c.iA, c.iB, -c.iB, c.iC, -c.iC];
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const active = Math.abs(phaseCur[k]) > c.iPeakA * 0.5;
        bodies.push({
          id: `bldc-coil-${k}`,
          kind: 'cylinder',
          position: [0, centerY + Math.cos(a) * 0.86, Math.sin(a) * 0.86],
          rotation: [a, 0, 0],
          scale: [0.22, 0.24, 0.22],
          material: active ? 'glow:electric' : 'brushedCopper',
          layer: 'apparatus',
        });
      }

      const vectors: Vector3D[] = [
        {
          id: 'vec-bldc-B',
          origin: [0, centerY, 0],
          dir: [0, fx, fz],
          length: 1.35,
          accent: 'magnetic',
          label: '\\vec{B}_{\\text{Dreh}}',
          layer: 'fieldVectors',
          description: 'Die drei um 120° phasenverschobenen Spulen erzeugen ein gleichförmig rotierendes Drehfeld.',
          formula: 'n_{\\text{sync}} = \\frac{60\\cdot f}{p}',
          magnitudeText: `${c.rpmSync.toFixed(0)} min⁻¹`,
        },
        {
          id: 'vec-bldc-M',
          origin: [1.55, centerY + cx * 0.4, cz * 0.4],
          dir: [0, -cz, cx],
          length: Math.min(1.1, 0.3 + c.torqueNm * 0.04),
          accent: 'lorentz',
          label: '\\vec{F}_{\\text{L}}',
          layer: 'forceVectors',
          magnitudeText: `M = ${c.torqueNm.toFixed(1).replace('.', ',')} N·m`,
        },
      ];

      const wavePts: Array<[number, number]> = [];
      const wavePtsB: Array<[number, number]> = [];
      for (let i = 0; i <= 48; i++) {
        const ang = (i / 48) * 2 * Math.PI;
        wavePts.push([(i / 48) * 20, c.iPeakA * Math.sin(ang + thetaField)]);
        wavePtsB.push([(i / 48) * 20, c.iPeakA * Math.sin(ang + thetaField - (2 * Math.PI) / 3)]);
      }

      return {
        experimentId: 'em-bldc-motor',
        time: t,
        bodies,
        vectors,
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Motor Schnittmodell', position: [3.6, 2.4, 3.8], target: [0, centerY, 0] },
          { id: 'front', label: 'Drehfeld Frontal', position: [3.9, centerY, 0.1], target: [0, centerY, 0] },
          { id: 'zoom', label: 'Stator-Spulen Detail', position: [2.1, centerY + 0.4, 1.5], target: [0, centerY, 0] },
        ],
        annotations: [
          { id: 'ann-bldc-stator', position: [0, centerY + 1.15, 0], title: '3-Phasen-Stator (U, V, W)', detail: 'Auto-Fade Gehäuse blendet beim Ranzoomen aus und zeigt die 6 Kupferspulen.' },
          { id: 'ann-bldc-rotor', position: [0, centerY, 0], title: `Rotor (${c.slipPct === 0 ? 'Synchron / BLDC' : `Asynchron ${c.slipPct}% Schlupf`})`, detail: 'Folgt dem rotierenden Magnetfeld über Lorentzkraft bzw. Polmitnahme.' },
        ],
        coordinateLegend: { xAxis: '+x: Motorwelle', yAxis: '+y: Stator-Ebene', zAxis: '+z: Stator-Ebene' },
        view2D: {
          kind: 'expansion2D',
          title: '3-Phasen-Drehstrom & Rotierender Magnetfeld-Zeiger',
          variant: 'bldcPhasor',
          bldcPhasor: {
            freqHz: c.freqHz,
            slipPct: c.slipPct,
            polePairs: c.polePairs,
            thetaFieldRad: thetaField,
            thetaRotorRad: thetaRotor,
            iA: c.iA,
            iB: c.iB,
            iC: c.iC,
            torqueNm: c.torqueNm,
            rpmSync: c.rpmSync,
            rpmRotor: c.rpmRotor,
          },
        },
        statusBadge: {
          label: c.slipPct === 0 ? `BLDC Synchron (${c.rpmSync.toFixed(0)} min⁻¹)` : `Asynchronmotor (Schlupf ${c.slipPct} %)`,
          detail: `n_Rotor = ${c.rpmRotor.toFixed(0)} min⁻¹ · M = ${c.torqueNm.toFixed(1).replace('.', ',')} N·m`,
          tone: 'ok',
        },
        plot: {
          title: 'Drehstrom-Phasen L1 (U) & L2 (V)',
          xLabel: 't [ms]',
          yLabel: 'I [A]',
          xMin: 0,
          xMax: 20,
          yMin: -32,
          yMax: 32,
          series: [
            { id: 'iA', label: 'I_U(t)', accent: 'electric', points: wavePts },
            { id: 'iB', label: 'I_V(t)', accent: 'magnetic', points: wavePtsB },
          ],
        },
        readouts: [
          { label: 'n_sync', value: c.rpmSync.toFixed(0), unit: 'min⁻¹', accent: 'magnetic' },
          { label: 'n_Rotor', value: c.rpmRotor.toFixed(0), unit: 'min⁻¹', accent: 'motion' },
          { label: 'M', value: c.torqueNm.toFixed(1).replace('.', ','), unit: 'N·m', accent: 'lorentz' },
          { label: 'Schlupf s', value: c.slipPct.toFixed(1).replace('.', ','), unit: '%', accent: 'electric' },
        ],
        causalStepIndex: c.slipPct > 0 ? 2 : 1,
        statusText: `f = ${c.freqHz} Hz, p = ${c.polePairs} → Drehfeld ${c.rpmSync.toFixed(0)} min⁻¹ · Rotor ${c.rpmRotor.toFixed(0)} min⁻¹`,
        metrics: { rpmSync: c.rpmSync, rpmRotor: c.rpmRotor, torqueNm: c.torqueNm },
      };
    },
  };
}

/** 2.4 Elektronenmikroskop & Magnetlinse (HD-3D TEM-Säule + Spiralbahnen + 2D-Strahlengang) */
export function createElectronMicroscopeRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const uAccelKv = Math.max(10, Math.min(300, num(params, 'uAccelKv', 100)));
    const coilCurrentA = Math.max(0.4, Math.min(4.0, num(params, 'coilCurrentA', 1.8)));
    const uV = uAccelKv * 1000;
    // Relativistic de Broglie wavelength: lambda = h / sqrt(2 m_e e U (1 + eU/(2 m_e c^2)))
    const mc2 = CONST.m_e * CONST.c * CONST.c;
    const pRel = Math.sqrt(2 * CONST.m_e * CONST.e * uV * (1 + (CONST.e * uV) / (2 * mc2)));
    const lambdaM = CONST.h / pRel;
    const lambdaPm = lambdaM * 1e12;
    // Magnetic lens focal length f ∝ U / I^2 (Busch formula)
    const focalMm = Math.max(8, Math.min(180, (24 * (uAccelKv / 100)) / (coilCurrentA * coilCurrentA * 0.35)));
    const alphaRad = 0.015; // realistic TEM objective aperture ~15 mrad
    const resolutionNm = Math.max(0.05, (0.61 * lambdaM) / alphaRad * 1e9);
    const targetFocalMm = 32;
    const focused = Math.abs(focalMm - targetFocalMm) < 5.5;
    return { uAccelKv, coilCurrentA, lambdaPm, focalMm, resolutionNm, focused };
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
      const bodies: SceneBody3D[] = [
        { id: 'tem-base', kind: 'cylinder', position: [0, 0.1, 0], scale: [1.5, 0.2, 1.5], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'tem-screen', kind: 'cylinder', position: [0, 0.24, 0], scale: [1.05, 0.06, 1.05], material: 'phosphorScreen', layer: 'apparatus' },
        { id: 'tem-spot', kind: 'disc', position: [0, 0.28, 0], rotation: [-Math.PI / 2, 0, 0], scale: [c.focused ? 0.14 : 0.42, c.focused ? 0.14 : 0.42, 1], material: 'phosphorGlowCore', layer: 'measuring' },
        // Vertical vacuum column with auto-fade!
        {
          id: 'tem-column',
          kind: 'hollowCylinder',
          position: [0, 1.85, 0],
          scale: [0.68, 3.1, 0.68],
          material: 'brushedAlu',
          geo: { innerRadius: 0.86, cutaway: true },
          layer: 'housing',
          autoFade: { focusPoint: [0, 1.85, 0], nearDist: 2.0, farDist: 5.2, minOpacity: 0.15 },
        },
        // Cathode gun top assembly
        { id: 'tem-gun-cap', kind: 'cylinder', position: [0, 3.45, 0], scale: [0.75, 0.35, 0.75], material: 'darkSteel', layer: 'apparatus' },
        { id: 'tem-filament', kind: 'helix', position: [0, 3.18, 0], scale: [0.14, 0.2, 0.14], material: 'tungstenHot', geo: { turns: 5, tubeRadius: 0.08 }, layer: 'micro' },
        { id: 'tem-wehnelt', kind: 'hollowCylinder', position: [0, 3.08, 0], scale: [0.34, 0.22, 0.34], material: 'brushedAlu', geo: { innerRadius: 0.55 }, layer: 'apparatus' },
        { id: 'tem-anode', kind: 'apertureDisk', position: [0, 2.75, 0], scale: [0.52, 0.08, 0.52], material: 'brass', geo: { innerRadius: 0.25 }, layer: 'apparatus' },
        // Condenser & Objective Magnetic Lenses (Copper coil + iron pole piece)
        { id: 'tem-lens1-coil', kind: 'torus', position: [0, 2.2, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.58, 0.58, 0.58], material: 'brushedCopper', layer: 'apparatus' },
        { id: 'tem-lens1-yoke', kind: 'hollowCylinder', position: [0, 2.2, 0], scale: [0.78, 0.34, 0.78], material: 'ironCore', geo: { innerRadius: 0.72, cutaway: true }, layer: 'apparatus' },
        { id: 'tem-sample-holder', kind: 'box', position: [0.55, 1.75, 0], scale: [1.1, 0.06, 0.16], material: 'brass', layer: 'apparatus' },
        { id: 'tem-sample-grid', kind: 'ring', position: [0, 1.75, 0], rotation: [-Math.PI / 2, 0, 0], scale: [0.18, 0.18, 1], material: 'accent:electric', layer: 'micro' },
        { id: 'tem-lens2-coil', kind: 'torus', position: [0, 1.32, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.62, 0.62, 0.62], material: 'brushedCopper', layer: 'apparatus' },
        { id: 'tem-lens2-yoke', kind: 'hollowCylinder', position: [0, 1.32, 0], scale: [0.82, 0.38, 0.82], material: 'ironCore', geo: { innerRadius: 0.7, cutaway: true }, layer: 'apparatus' },
        { id: 'tem-aperture', kind: 'apertureDisk', position: [0, 0.85, 0], scale: [0.46, 0.06, 0.46], material: 'darkSteel', geo: { innerRadius: 0.28 }, layer: 'apparatus' },
        { id: 'tem-pump', kind: 'cylinder', position: [-0.95, 0.6, 0], scale: [0.28, 0.9, 0.28], material: 'darkSteel', layer: 'apparatus' },
      ];

      // 3 spiraling electron ray trails through the axial magnetic lens (Larmor rotation!)
      const trails: Trail3D[] = [];
      const rayY: number[] = [];
      const focusFrac = Math.min(1.5, 32 / c.focalMm);
      for (let rayIdx = 0; rayIdx < 3; rayIdx++) {
        const pts: Vec3[] = [];
        const baseAng = (rayIdx * 2 * Math.PI) / 3 + t * 0.4;
        for (let i = 0; i <= 40; i++) {
          const u = i / 40; // 0 = cathode (y=3.1), 1 = screen (y=0.28)
          const y = 3.1 - u * 2.82;
          // Beam expands after gun, gets focused by magnetic lens around u=0.63
          const rRaw = u < 0.55 ? 0.05 + Math.sin(u * Math.PI * 1.1) * 0.22 : Math.abs(0.24 * (1 - (u - 0.55) / 0.45 * focusFrac));
          const r = Math.min(0.32, Math.max(0.015, rRaw));
          const twist = u > 0.35 ? (u - 0.35) * c.coilCurrentA * 2.2 : 0;
          pts.push([Math.cos(baseAng + twist) * r, y, Math.sin(baseAng + twist) * r]);
          if (rayIdx === 0) rayY.push(r);
        }
        trails.push({ id: `tem-ray-${rayIdx}`, points: pts, accent: 'electron', layer: 'trajectory' });
      }

      const lambdaCurve: Array<[number, number]> = [];
      for (let i = 0; i <= 40; i++) {
        const ukv = 10 + (i / 40) * 290;
        const uv = ukv * 1000;
        const mc2 = CONST.m_e * CONST.c * CONST.c;
        const p = Math.sqrt(2 * CONST.m_e * CONST.e * uv * (1 + (CONST.e * uv) / (2 * mc2)));
        lambdaCurve.push([ukv, (CONST.h / p) * 1e12]);
      }

      return {
        experimentId: 'em-electron-microscope',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-tem-B', origin: [0, 1.0, 0], dir: [0, 1, 0], length: 0.65, accent: 'magnetic', label: '\\vec{B}_{\\text{Linse}}', layer: 'fieldVectors' },
          { id: 'vec-tem-v', origin: [0.16, 2.55, 0], dir: [0, -1, 0], length: 0.55, accent: 'electron', label: '\\vec{v}_{\\text{e}}', layer: 'kinematicVectors' },
        ],
        trails,
        cameraPresets: [
          { id: 'overview', label: 'TEM-Säule Gesamt', position: [3.6, 2.3, 3.8], target: [0, 1.7, 0] },
          { id: 'lens', label: 'Magnetlinse & Spiralbahn', position: [1.8, 1.5, 1.9], target: [0, 1.4, 0] },
          { id: 'gun', label: 'Glühkathode', position: [1.5, 3.1, 1.5], target: [0, 3.0, 0] },
        ],
        annotations: [
          { id: 'ann-tem-lens', position: [0.55, 1.32, 0], title: 'Magnetische Linse', detail: 'Inhomogenes axiales B-Feld zwingt Elektronen auf fokussierende Spiralbahnen.' },
          { id: 'ann-tem-screen', position: [0, 0.35, 0], title: 'Fluoreszenzschirm', detail: `Auflösung ${c.resolutionNm.toFixed(2).replace('.', ',')} nm (Lichtmikroskop ~200 nm).` },
        ],
        coordinateLegend: { xAxis: '+x: Probenhalter', yAxis: '+y: Strahlachse', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'expansion2D',
          title: 'Elektronenmikroskop: Magnetlinsen-Strahlengang & Auflösung vs. Licht',
          variant: 'emLens2d',
          emLens2d: {
            uAccelKv: c.uAccelKv,
            coilCurrentA: c.coilCurrentA,
            focalMm: c.focalMm,
            lambdaPm: c.lambdaPm,
            resolutionNm: c.resolutionNm,
            rayY,
            focused: c.focused,
          },
        },
        statusBadge: c.focused
          ? { label: `Scharf fokussiert! d_min ≈ ${c.resolutionNm.toFixed(2).replace('.', ',')} nm`, detail: `λ_deBroglie = ${c.lambdaPm.toFixed(2).replace('.', ',')} pm (~${Math.round(200 / c.resolutionNm)}× besser als Licht!)`, tone: 'ok' }
          : { label: `Defokussiert (f = ${c.focalMm.toFixed(0)} mm, Soll 32 mm)`, detail: 'Spulenstrom I_Spule nachstellen', tone: 'warn' },
        plot: {
          title: 'Relativistische de-Broglie-Wellenlänge λ(U_B)',
          xLabel: 'U_B [kV]',
          yLabel: 'λ [pm]',
          xMin: 10,
          xMax: 300,
          yMin: 0,
          yMax: 14,
          cursorX: c.uAccelKv,
          series: [{ id: 'lam', label: 'λ_e(U_B) [pm]', accent: 'electron', points: lambdaCurve }],
        },
        readouts: [
          { label: 'λ_e', value: c.lambdaPm.toFixed(2).replace('.', ','), unit: 'pm', accent: 'electron' },
          { label: 'd_min', value: c.resolutionNm.toFixed(2).replace('.', ','), unit: 'nm', accent: 'motion' },
          { label: 'f_Linse', value: c.focalMm.toFixed(1).replace('.', ','), unit: 'mm', accent: 'magnetic' },
          { label: 'U_B', value: c.uAccelKv.toFixed(0), unit: 'kV', accent: 'electric' },
        ],
        causalStepIndex: c.focused ? 2 : 1,
        statusText: `U_B = ${c.uAccelKv} kV → λ = ${c.lambdaPm.toFixed(2).replace('.', ',')} pm · f = ${c.focalMm.toFixed(1).replace('.', ',')} mm`,
        metrics: { lambdaPm: c.lambdaPm, focalMm: c.focalMm, resolutionNm: c.resolutionNm, focused: c.focused ? 1 : 0 },
      };
    },
  };
}

/** 2.5 Supraleitung & Meißner-Ochsenfeld-Effekt (HD-3D Kryostat, YBCO-Puck, Schwebemagnet & Feldverdrängung) */
export function createSuperconductorRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const tempK = Math.max(40, Math.min(160, num(params, 'tempK', 77)));
    const tcK = 92; // YBCO YBa2Cu3O7
    const bExtMt = Math.max(20, Math.min(400, num(params, 'bExtMt', 120)));
    const fluxPinning = bool(params, 'fluxPinning', true);
    const isSuper = tempK < tcK;
    // BCS-like critical field drop B_c(T) = B_c0 * (1 - (T/Tc)^2)
    const expellFrac = isSuper ? Math.max(0.15, 1 - Math.pow(tempK / tcK, 2)) : 0;
    const rOhm = isSuper ? 0 : 0.04 + (tempK - tcK) * 0.0022;
    const levHeightMm = isSuper ? (fluxPinning ? 14 : 18 * expellFrac) : 0;
    return { tempK, tcK, bExtMt, fluxPinning, isSuper, expellFrac, rOhm, levHeightMm };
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
      const bob = c.isSuper ? Math.sin(t * 2.8) * (c.fluxPinning ? 0.015 : 0.05) : 0;
      const magY = c.isSuper ? 1.12 + (c.levHeightMm / 20) * 0.55 + bob : 0.62;
      const tilt = c.isSuper && c.fluxPinning ? 0.16 : 0;

      const bodies: SceneBody3D[] = [
        // Insulated cryostat dish + liquid nitrogen bath + YBCO ceramic pellet
        { id: 'sc-base', kind: 'cylinder', position: [0, 0.06, 0], scale: [2.2, 0.12, 2.2], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'sc-dish-outer', kind: 'hollowCylinder', position: [0, 0.34, 0], scale: [1.75, 0.44, 1.75], material: 'ceramicWhite', geo: { innerRadius: 0.86 }, layer: 'apparatus' },
        { id: 'sc-dish-floor', kind: 'cylinder', position: [0, 0.16, 0], scale: [1.58, 0.08, 1.58], material: 'darkSteel', layer: 'apparatus' },
        { id: 'sc-ln2', kind: 'cylinder', position: [0, 0.3, 0], scale: [1.48, 0.22, 1.48], material: c.tempK <= 85 ? 'translucent:magnetic' : 'labGlass', opacity: 0.42, layer: 'apparatus' },
        { id: 'sc-ybco', kind: 'cylinder', position: [0, 0.36, 0], scale: [0.92, 0.22, 0.92], material: 'graphiteDark', layer: 'apparatus' },
        { id: 'sc-ybco-rim', kind: 'torus', position: [0, 0.47, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.46, 0.46, 0.46], material: c.isSuper ? 'glow:magnetic' : 'darkSteel', layer: 'micro' },
        // Levitating NdFeB dipole magnet (North red / South blue)
        { id: 'sc-mag-n', kind: 'cylinder', position: [0, magY + 0.09, 0], rotation: [tilt, t * (c.isSuper && !c.fluxPinning ? 0.6 : 0), 0], scale: [0.48, 0.18, 0.48], material: 'enamelRed', layer: 'apparatus' },
        { id: 'sc-mag-s', kind: 'cylinder', position: [0, magY - 0.09, 0], rotation: [tilt, t * (c.isSuper && !c.fluxPinning ? 0.6 : 0), 0], scale: [0.48, 0.18, 0.48], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'sc-mag-shell', kind: 'hollowCylinder', position: [0, magY, 0], rotation: [tilt, 0, 0], scale: [0.5, 0.36, 0.5], material: 'enamelSilver', geo: { innerRadius: 0.92 }, layer: 'apparatus' },
        // Temperature sensor probe + thermometer readout tower
        { id: 'sc-probe-arm', kind: 'cylinder', position: [1.25, 0.62, 0], scale: [0.06, 1.0, 0.06], material: 'brushedAlu', layer: 'measuring' },
        { id: 'sc-probe-tip', kind: 'cylinder', position: [0.72, 0.52, 0], rotation: [0, 0, Math.PI / 2], scale: [0.04, 1.05, 0.04], material: 'brushedCopper', layer: 'measuring' },
        { id: 'sc-meter', kind: 'box', position: [1.55, 0.35, 0], scale: [0.58, 0.54, 0.45], material: 'bakeliteDark', layer: 'measuring' },
        { id: 'sc-meter-led', kind: 'sphere', position: [1.55, 0.52, 0.23], scale: [0.07, 0.07, 0.07], material: c.isSuper ? 'glow:motion' : 'glow:lorentz', layer: 'measuring' },
        // Vapor wisps when cold
        { id: 'sc-vap-1', kind: 'sphere', position: [-0.65, 0.65 + (t * 0.25) % 0.4, 0.5], scale: [0.22, 0.12, 0.22], material: 'translucent:neutral', opacity: c.tempK < 95 ? 0.24 : 0.05, layer: 'micro' },
        { id: 'sc-vap-2', kind: 'sphere', position: [0.55, 0.72 + ((t * 0.25 + 0.2) % 0.4), -0.45], scale: [0.24, 0.12, 0.24], material: 'translucent:neutral', opacity: c.tempK < 95 ? 0.24 : 0.05, layer: 'micro' },
      ];

      // 8 Magnetic field lines showing Meißner-Ochsenfeld expulsion around YBCO when T < Tc!
      const trails: Trail3D[] = [];
      for (let k = 0; k < 8; k++) {
        const phi = (k * Math.PI) / 4;
        const pts: Vec3[] = [];
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          const ang = -Math.PI * 0.45 + u * Math.PI * 1.9;
          let r = 0.22 + Math.sin(u * Math.PI) * 1.1;
          let y = magY + Math.cos(u * Math.PI) * 0.62;
          // Meißner expulsion: push field lines cleanly OUTSIDE the YBCO pellet (y < 0.54 & r < 0.65)!
          if (c.isSuper && y < 0.62 && r < 0.78) {
            const push = c.fluxPinning ? 0.78 : 1.0;
            y = 0.58 + (0.62 - y) * 0.25 * push;
            r = Math.max(r, 0.68 * push);
          }
          void ang;
          pts.push([Math.cos(phi) * r, Math.max(0.18, y), Math.sin(phi) * r]);
        }
        trails.push({ id: `sc-bfield-${k}`, points: pts, accent: 'magnetic', layer: 'fieldVectors' });
      }

      // Flux-pinning vortex tubes penetrating YBCO when fluxPinning is ON & T < Tc
      if (c.isSuper && c.fluxPinning) {
        for (let v = 0; v < 4; v++) {
          const a = (v * Math.PI) / 2 + 0.4;
          bodies.push({
            id: `sc-flux-tube-${v}`,
            kind: 'cylinder',
            position: [Math.cos(a) * 0.24, (magY + 0.36) * 0.5, Math.sin(a) * 0.24],
            scale: [0.025, magY - 0.32, 0.025],
            material: 'glow:electric',
            layer: 'micro',
          });
        }
      }

      const rCurve: Array<[number, number]> = [];
      for (let i = 0; i <= 48; i++) {
        const tk = 40 + (i / 48) * 120;
        rCurve.push([tk, tk < c.tcK ? 0 : 0.04 + (tk - c.tcK) * 0.0022]);
      }

      return {
        experimentId: 'em-superconductor',
        time: t,
        bodies,
        vectors: c.isSuper
          ? [
              { id: 'vec-sc-up', origin: [0, magY, 0], dir: [0, 1, 0], length: 0.85, accent: 'magnetic', label: '\\vec{F}_{\\text{Meißner}}', layer: 'forceVectors', description: 'Abschirmströme an der Supraleiter-Oberfläche erzeugen ein Gegenfeld und tragen den Magneten.' },
              { id: 'vec-sc-fg', origin: [0.16, magY, 0], dir: [0, -1, 0], length: 0.85, accent: 'neutral', label: '\\vec{F}_{\\text{G}}', layer: 'forceVectors' },
            ]
          : [],
        trails,
        cameraPresets: [
          { id: 'overview', label: 'Kryostat Gesamt', position: [3.2, 2.1, 3.4], target: [0, 0.8, 0] },
          { id: 'gap', label: 'Schwebespalt Detail', position: [1.7, 0.95, 1.7], target: [0, 0.85, 0] },
          { id: 'top', label: 'Feldverdrängung', position: [0.1, 4.0, 0.1], target: [0, 0.7, 0] },
        ],
        annotations: [
          { id: 'ann-sc-ybco', position: [0, 0.42, 0.5], title: 'YBCO-Supraleiter (T_c = 92 K)', detail: 'Unterhalb von 92 K fällt der elektrische Widerstand sprunghaft auf exakt 0 Ω.' },
          { id: 'ann-sc-pin', position: [0, magY + 0.25, 0], title: c.fluxPinning ? 'Flux-Pinning (Typ II)' : 'Reiner Meißner-Effekt', detail: c.fluxPinning ? 'Einzelne Flussschläuche verankern den Magneten stabil gegen seitliches Abrutschen.' : 'Vollständige Feldverdrängung (idealer Diamagnet χ = −1).' },
        ],
        coordinateLegend: { xAxis: '+x: Kryostat', yAxis: '+y: Schwebehöhe h', zAxis: '+z: Tiefe' },
        statusBadge: c.isSuper
          ? { label: `Supraleitend! T = ${c.tempK} K < T_c (92 K)`, detail: `R = 0 Ω · Schwebehöhe ${c.levHeightMm.toFixed(1).replace('.', ',')} mm`, tone: 'ok' }
          : { label: `Normalleitend (T = ${c.tempK} K ≥ 92 K)`, detail: 'Magnetfeld durchdringt YBCO · Magnet liegt auf!', tone: 'alert' },
        plot: {
          title: 'Spezifischer Widerstand R(T) am Sprungpunkt T_c = 92 K',
          xLabel: 'T [K]',
          yLabel: 'R [Ω]',
          xMin: 40,
          xMax: 160,
          yMin: -0.01,
          yMax: 0.22,
          cursorX: c.tempK,
          series: [{ id: 'rT', label: 'R(T) [Ω]', accent: 'magnetic', points: rCurve }],
        },
        readouts: [
          { label: 'T', value: c.tempK.toFixed(0), unit: 'K', accent: c.isSuper ? 'magnetic' : 'lorentz' },
          { label: 'R', value: c.isSuper ? '0,000' : c.rOhm.toFixed(3).replace('.', ','), unit: 'Ω', accent: 'electric' },
          { label: 'h_Schwebe', value: c.levHeightMm.toFixed(1).replace('.', ','), unit: 'mm', accent: 'motion' },
          { label: 'χ_mag', value: c.isSuper ? '−1,0' : '0,0', unit: '', accent: 'neutral' },
        ],
        causalStepIndex: c.isSuper ? (c.fluxPinning ? 2 : 1) : 0,
        statusText: c.isSuper ? `T = ${c.tempK} K < 92 K → R = 0 Ω, Meißner-Feldverdrängung aktiv` : `T = ${c.tempK} K ≥ 92 K → Supraleitung zusammengebrochen`,
        metrics: { tempK: c.tempK, isSuper: c.isSuper ? 1 : 0, rOhm: c.rOhm, levHeightMm: c.levHeightMm },
      };
    },
  };
}
