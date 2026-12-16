import { CONST } from '../constants';
import { rk4Step } from '../integrators/rk4';
import { buildLabStand } from './apparatusParts';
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

/** 0.7 Cavendish-Drehwaage (Gravitationskonstante G mit Laser-Lichtzeiger & gedämpfter Torsions-DGL!) */
export function createCavendishRuntime(): ExperimentRuntime {
  let t = 0;
  let theta = 0; // rad (magnified visual deflection, tracked simultaneously with exact physical mrad!)
  let omega = 0;
  let histS: Array<[number, number]> = [];

  return {
    reset() {
      t = 0;
      theta = 0;
      omega = 0;
      histS = [[0, 0]];
    },
    step(dt, params) {
      const M = num(params, 'bigMass', 1.5); // kg
      const rCm = num(params, 'distCm', 4.7); // cm
      const side = str(params, 'massSide', 'pos') === 'neg' ? -1 : 1;
      const mSmall = 0.015; // 15 g gold/lead spheres
      const armHalf = 0.05; // 5 cm torsion arm half-length (d = 10 cm)
      const rM = rCm * 1e-2;
      // Exact Newton gravitational force per pair: F_G = G * M * m / r^2
      const fGrav = (CONST.G * M * mSmall) / Math.max(1e-5, rM * rM);
      const torque = side * 2 * armHalf * fGrav; // N·m
      const dTorsion = 1.6e-8; // N·m / rad (quartz torsion fiber)
      const thetaEqPhys = torque / dTorsion; // physical equilibrium angle in rad (~4..12 mrad)

      // Exact damped harmonic torsion pendulum scaled to realistic classroom time scale (T ≈ 5 s visual)
      const w0 = 1.35;
      const zeta = 0.24;
      const next = rk4Step(
        (_tt, s) => [s[1], -2 * zeta * w0 * s[1] - w0 * w0 * (s[0] - thetaEqPhys)],
        t,
        [theta, omega],
        dt
      );
      t += dt;
      theta = next[0];
      omega = next[1];

      // Laser pointer deflection on scale at L_scale = 4.0 m: s = 2 * L_scale * theta (optical lever doubles angle!)
      const sMm = 2 * 4.0 * theta * 1000;
      histS.push([t, sMm]);
      if (histS.length > 260) histS.shift();
    },
    snapshot(params): ExperimentSnapshot {
      const M = num(params, 'bigMass', 1.5);
      const rCm = num(params, 'distCm', 4.7);
      const side = str(params, 'massSide', 'pos') === 'neg' ? -1 : 1;
      const mSmall = 0.015;
      const rM = rCm * 1e-2;
      const fGrav = (CONST.G * M * mSmall) / Math.max(1e-5, rM * rM);
      const sSpotMm = 2 * 4.0 * theta * 1000;

      // Visual exaggeration for readability while keeping exact sign & dynamics
      const visAngle = Math.max(-0.42, Math.min(0.42, theta * 38));
      const armR = 1.35;
      const mx1 = Math.cos(visAngle) * armR;
      const mz1 = -Math.sin(visAngle) * armR;
      const mx2 = -mx1;
      const mz2 = -mz1;

      // Large lead spheres positioned beside the ends of the torsion bar according to `side`
      const distVis = 0.72 + (rCm - 3.5) * 0.14;
      const bx1 = armR * 0.98;
      const bz1 = -side * distVis;
      const bx2 = -bx1;
      const bz2 = side * distVis;

      // Laser reflection point on wall ruler at z = +2.8
      const laserWallX = Math.max(-2.6, Math.min(2.6, Math.tan(2 * visAngle) * 2.8));

      const bodies: SceneBody3D[] = [
        { id: 'cav-base', kind: 'box', position: [0, 0.08, 0], scale: [4.8, 0.16, 3.2], material: 'bakeliteDark', layer: 'apparatus' },
        // Rear gallows mast offset cleanly behind torsion fiber with forward overhang arm so mirror is unobstructed!
        ...buildLabStand('cav-gallows', 0, -0.95, 3.3, 0.24),
        { id: 'cav-arm', kind: 'box', position: [0, 3.32, -0.45], scale: [0.14, 0.12, 1.05], material: 'brushedAlu', layer: 'apparatus' },
        // Quartz torsion fiber
        { id: 'cav-fiber', kind: 'cylinder', position: [0, 2.38, 0], scale: [0.018, 1.85, 0.018], material: 'enamelSilver', layer: 'apparatus' },
        // Small mirror at center of torsion bar
        { id: 'cav-mirror', kind: 'box', position: [0, 1.48, 0], rotation: [0, visAngle, 0], scale: [0.34, 0.28, 0.04], material: 'brushedAlu', layer: 'apparatus' },
        // Torsion dumbbell bar + two small spheres (m = 15 g)
        { id: 'cav-bar', kind: 'cylinder', position: [0, 1.36, 0], rotation: [0, visAngle, Math.PI / 2], scale: [0.045, armR * 2, 0.045], material: 'brass', layer: 'apparatus' },
        { id: 'cav-m1', kind: 'sphere', position: [mx1, 1.36, mz1], scale: [0.16, 0.16, 0.16], material: 'brass', layer: 'apparatus', castShadow: true },
        { id: 'cav-m2', kind: 'sphere', position: [mx2, 1.36, mz2], scale: [0.16, 0.16, 0.16], material: 'brass', layer: 'apparatus', castShadow: true },
        // Two heavy lead spheres (M) on rotatable cradle
        { id: 'cav-M1', kind: 'sphere', position: [bx1, 1.36, bz1], scale: [0.38, 0.38, 0.38], material: 'ironCore', layer: 'apparatus', castShadow: true },
        { id: 'cav-M2', kind: 'sphere', position: [bx2, 1.36, bz2], scale: [0.38, 0.38, 0.38], material: 'ironCore', layer: 'apparatus', castShadow: true },
        // Centered laser emitter beneath scale (normal incidence in XZ -> exact Law of Reflection: θ_out = 2θ!)
        { id: 'cav-laser', kind: 'cylinder', position: [0, 1.18, 2.55], rotation: [Math.PI / 2 - 0.11, 0, 0], scale: [0.09, 0.52, 0.09], material: 'darkSteel', layer: 'apparatus' },
        { id: 'cav-scale', kind: 'box', position: [0, 1.62, 2.95], scale: [5.4, 0.55, 0.08], material: 'bakeliteDark', layer: 'measuring' },
        ...([-2.0, -1.5, -1.0, -0.5, 0, 0.5, 1.0, 1.5, 2.0].map((tx, idx) => ({
          id: `cav-tick-${idx}`,
          kind: 'box' as const,
          position: [tx, 1.62, 2.905] as Vec3,
          scale: [0.024, tx === 0 ? 0.34 : 0.18, 0.015] as Vec3,
          material: (tx === 0 ? 'enamelRed' : 'brass') as SceneBody3D['material'],
          layer: 'measuring' as const,
        }))),
        { id: 'cav-spot', kind: 'disc', position: [laserWallX, 1.62, 2.89], rotation: [0, Math.PI, 0], scale: [0.095, 0.095, 1], material: 'glow:lorentz', layer: 'measuring' },
      ];

      const d1x = bx1 - mx1;
      const d1z = bz1 - mz1;
      const d1Len = Math.max(0.1, Math.hypot(d1x, d1z));
      const vectors: Vector3D[] = [
        {
          id: 'cav-fg1',
          origin: [mx1, 1.36, mz1],
          dir: [d1x / d1Len, 0, d1z / d1Len],
          length: Math.min(0.85, 0.25 + (fGrav * 1e9) * 0.65),
          accent: 'electric',
          label: '\\vec{F}_{\\text{G}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{G}} = G \\cdot \\frac{M \\cdot m}{r^2}',
          magnitudeText: `${(fGrav * 1e10).toFixed(2).replace('.', ',')} · 10⁻¹⁰ N`,
          description: 'Winzige Massenanziehung zwischen großer Bleikugel M und kleiner Testmasse m — erzeugt das Torsionsdrehmoment.',
        },
        {
          id: 'cav-fg2',
          origin: [mx2, 1.36, mz2],
          dir: [-d1x / d1Len, 0, -d1z / d1Len],
          length: Math.min(0.85, 0.25 + (fGrav * 1e9) * 0.65),
          accent: 'electric',
          label: '\\vec{F}_{\\text{G}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{G}} = G \\cdot \\frac{M \\cdot m}{r^2}',
          magnitudeText: `${(fGrav * 1e10).toFixed(2).replace('.', ',')} · 10⁻¹⁰ N`,
          description: 'Zweite symmetrische Gravitationskraft am gegenüberliegenden Hebelarm bildet ein reines Kräftepaar.',
        },
      ];

      const trails: Trail3D[] = [
        {
          id: 'cav-beam',
          points: [
            [0, 1.18, 2.3],
            [0, 1.48, 0.04],
            [laserWallX, 1.62, 2.89],
          ],
          accent: 'lorentz',
          layer: 'measuring',
        },
      ];

      return {
        experimentId: 'ef-cavendish',
        time: t,
        bodies,
        vectors,
        trails,
        annotations: [
          { id: 'ann-cav-m', position: [bx1, 1.95, bz1], title: `Bleikugel $M = ${M.toFixed(1).replace('.', ',')}\\,\\text{kg}$`, detail: 'Das Umschwenken auf die Gegenseite verdoppelt den messbaren Lichtzeigerausschlag.' },
          { id: 'ann-cav-sp', position: [laserWallX, 1.95, 2.9], title: 'Lichtzeiger-Skala', detail: 'Ein Drehwinkel $\\theta$ dreht den reflektierten Laserstrahl um $2\\theta$ (optischer Hebel).' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 3.6, 7.2], target: [0, 1.4, 0.4] },
          { id: 'top', label: 'Draufsicht', position: [0, 6.2, 0.6], target: [0, 1.3, 0] },
          { id: 'scale', label: 'Lichtzeiger', position: [0, 2.0, 5.4], target: [0, 1.48, 2.8] },
        ],
        coordinateLegend: { xAxis: '+x: Hantelarm', yAxis: '+y: Torsionsfaden', zAxis: '+z: Lichtzeiger-Skala' },
        plot: {
          title: 'Lichtzeiger-Ausschlag s(t) auf der Skala (L = 4 m)',
          xLabel: 'Zeit t [s]',
          yLabel: 'Auslenkung s [mm]',
          xMin: histS[0]?.[0] ?? 0,
          xMax: Math.max(8, t),
          yMin: -95,
          yMax: 95,
          series: [{ id: 's', label: 's(t) [mm]', accent: 'lorentz', points: histS }],
        },
        readouts: [
          { label: 'Kraft $F_{\\text{G}}$', value: (fGrav * 1e10).toFixed(2).replace('.', ','), unit: '·10⁻¹⁰ N', accent: 'electric' },
          { label: 'Lichtzeiger $s$', value: sSpotMm.toFixed(1).replace('.', ','), unit: 'mm', accent: 'lorentz' },
          { label: 'Drehwinkel $\\theta$', value: (theta * 1000).toFixed(2).replace('.', ','), unit: 'mrad', accent: 'magnetic' },
          { label: 'Konstante $G$', value: '6,674', unit: '·10⁻¹¹ m³/(kg·s²)', accent: 'neutral' },
        ],
        causalStepIndex: Math.abs(omega) < 0.002 && t > 1.5 ? 2 : 1,
        statusText: `Schwenke die Bleikugeln $M$ um — die winzige Gravitationskraft $F_{\\text{G}} = ${(fGrav * 1e10).toFixed(2).replace('.', ',')}\\cdot 10^{-10}\\,\\text{N}$ dreht den Lichtzeiger messbar über die Skala.`,
        metrics: { fGrav, theta, sSpotMm, G: CONST.G },
      };
    },
  };
}

/** 0.8 Rotierendes Bezugssystem & Scheinkräfte (Inertialsystem vs. Mitrotierendes System: Coriolis & Zentrifugalkraft!) */
export function createCoriolisRuntime(): ExperimentRuntime {
  let t = 0;
  let trailLab: Vec3[] = [];
  let trailRot: Vec3[] = [];

  return {
    reset() {
      t = 0;
      trailLab = [[0, 0.34, 0]];
      trailRot = [[0, 0.34, 0]];
    },
    step(dt, params) {
      const omega = num(params, 'omega', 1.1); // rad/s
      const vRad = num(params, 'vLaunch', 1.3); // m/s (units/s)
      const rDisk = 3.1;
      t += dt;
      const r = vRad * t;
      if (r > rDisk) {
        t = 0;
        trailLab = [[0, 0.34, 0]];
        trailRot = [[0, 0.34, 0]];
        return;
      }
      // In inertial frame: ball moves straight along +x: (r, 0)
      trailLab.push([r, 0.34, 0]);
      // In rotating frame (counter-clockwise omega): angle lags by -omega * t!
      const phi = -omega * t;
      trailRot.push([r * Math.cos(phi), 0.34, -r * Math.sin(phi)]);
    },
    snapshot(params): ExperimentSnapshot {
      const omega = num(params, 'omega', 1.1);
      const vRad = num(params, 'vLaunch', 1.3);
      const frame = str(params, 'refFrame', 'rotating'); // 'inertial' | 'rotating'
      const m = 0.5; // kg
      const r = Math.min(3.1, vRad * t);
      const diskAngle = frame === 'inertial' ? omega * t : 0;

      // Exact ball position in selected reference frame
      const phi = frame === 'inertial' ? 0 : -omega * t;
      const bx = r * Math.cos(phi);
      const bz = -r * Math.sin(phi);

      // Exact basis vectors in right-handed XZ turntable plane (CCW +y rotation: +x -> -z):
      // e_r = (cos φ, 0, -sin φ), e_φ = d(e_r)/dφ = (-sin φ, 0, -cos φ)!
      const erX = Math.cos(phi);
      const erZ = -Math.sin(phi);
      const ephiX = -Math.sin(phi);
      const ephiZ = -Math.cos(phi);

      // Exact velocity in rotating frame: v' = d(r e_r)/dt = v_r * e_r - ω * r * e_φ
      const vPrimeX = vRad * erX - omega * r * ephiX;
      const vPrimeZ = vRad * erZ - omega * r * ephiZ;
      const vPrimeMag = Math.hypot(vPrimeX, vPrimeZ);

      // Exact fictitious forces in rotating frame with ω = (0, omega, 0):
      // F_Zf = +m ω² r e_r (radial outward)
      // F_Cor = -2 m (ω × v') = (-2 m ω v'_z, 0, +2 m ω v'_x)  (strictly perpendicular to v'!)
      const fCent = m * omega * omega * r;
      const fCorX = -2 * m * omega * vPrimeZ;
      const fCorZ = 2 * m * omega * vPrimeX;
      const fCor = Math.hypot(fCorX, fCorZ);

      const bodies: SceneBody3D[] = [
        // Heavy motorized turntable pedestal & central brass drive hub
        { id: 'cor-pedestal', kind: 'cylinder', position: [0, 0.08, 0], scale: [1.55, 0.16, 1.55], material: 'darkSteel', layer: 'apparatus' },
        { id: 'cor-hub', kind: 'cylinder', position: [0, 0.34, 0], scale: [0.26, 0.18, 0.26], material: 'brass', layer: 'apparatus' },
        { id: 'cor-disk', kind: 'cylinder', position: [0, 0.22, 0], rotation: [0, diskAngle, 0], scale: [3.2, 0.12, 3.2], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'cor-rim', kind: 'torus', position: [0, 0.28, 0], rotation: [Math.PI / 2, 0, 0], scale: [3.2, 3.2, 0.075], material: 'brushedAlu', layer: 'apparatus' },
        // Orthogonal reference axes & 45° brass rim graduations fixed to turntable
        { id: 'cor-spoke', kind: 'box', position: [Math.cos(diskAngle) * 1.55, 0.29, -Math.sin(diskAngle) * 1.55], rotation: [0, diskAngle, 0], scale: [3.1, 0.02, 0.08], material: 'accent:neutral', layer: 'measuring' },
        { id: 'cor-spoke-perp', kind: 'box', position: [0, 0.288, 0], rotation: [0, diskAngle + Math.PI / 2, 0], scale: [6.2, 0.018, 0.04], material: 'brass', layer: 'measuring' },
        { id: 'cor-target', kind: 'cylinder', position: [Math.cos(diskAngle) * 2.95, 0.38, -Math.sin(diskAngle) * 2.95], scale: [0.16, 0.2, 0.16], material: 'enamelRed', layer: 'apparatus' },
        { id: 'cor-launcher', kind: 'cylinder', position: [0.32, 0.38, 0], rotation: [0, 0, Math.PI / 2], scale: [0.09, 0.44, 0.09], material: 'brushedCopper', layer: 'apparatus' },
        // Rolling steel sphere
        { id: 'cor-ball', kind: 'sphere', position: [bx, 0.42, bz], scale: [0.16, 0.16, 0.16], material: 'glow:electric', layer: 'apparatus', castShadow: true },
      ];
      for (let d = 0; d < 8; d++) {
        const a = diskAngle + (d * Math.PI) / 4;
        bodies.push({
          id: `cor-deg-${d}`,
          kind: 'box',
          position: [Math.cos(a) * 3.04, 0.3, -Math.sin(a) * 3.04],
          rotation: [0, a, 0],
          scale: [0.14, 0.03, 0.04],
          material: d === 0 ? 'enamelRed' : 'brass',
          layer: 'measuring',
        });
      }

      const vectors: Vector3D[] = [
        {
          id: 'cor-v',
          origin: [bx, 0.44, bz],
          dir: frame === 'inertial' ? [1, 0, 0] : [vPrimeX, 0, vPrimeZ],
          length: 0.85,
          accent: 'motion',
          label: frame === 'inertial' ? '\\vec{v}' : "\\vec{v}'",
          layer: 'kinematicVectors',
          formula: frame === 'inertial' ? '\\vec{v} = \\text{konst.}' : "\\vec{v}' = \\vec{v} - \\vec{\\omega} \\times \\vec{r}",
          magnitudeText: `${(frame === 'inertial' ? vRad : vPrimeMag).toFixed(2).replace('.', ',')} m/s`,
          description: frame === 'inertial' ? 'Im Inertialsystem wirkt keine horizontale Kraft: die Kugel rollt kräftefrei geradeaus.' : 'Relativgeschwindigkeit aus Sicht eines mitrotierenden Beobachters.',
        },
      ];

      if (frame === 'rotating' && Math.abs(omega) > 0.05 && fCor > 1e-4) {
        vectors.push(
          {
            id: 'cor-fcor',
            origin: [bx, 0.46, bz],
            dir: [fCorX / fCor, 0, fCorZ / fCor],
            length: Math.min(1.4, 0.25 + fCor * 0.45),
            accent: 'lorentz',
            label: '\\vec{F}_{\\text{Cor}}',
            layer: 'forceVectors',
            formula: '\\vec{F}_{\\text{Cor}} = -2 m (\\vec{\\omega} \\times \\vec{v}\')',
            magnitudeText: `${fCor.toFixed(2).replace('.', ',')} N`,
            description: 'Corioliskraft: steht stets exakt senkrecht auf v\' und lenkt auf einer linksdrehenden Scheibe nach rechts ab.',
          },
          {
            id: 'cor-fzen',
            origin: [bx, 0.46, bz],
            dir: [erX, 0, erZ],
            length: Math.min(1.3, 0.15 + fCent * 0.35),
            accent: 'forceEl',
            label: '\\vec{F}_{\\text{Zf}}',
            layer: 'forceVectors',
            formula: 'F_{\\text{Zf}} = m \\cdot \\omega^2 \\cdot r',
            magnitudeText: `${fCent.toFixed(2).replace('.', ',')} N`,
            description: 'Zentrifugalkraft radial nach außen — reine Scheinkraft im beschleunigten Bezugssystem.',
          }
        );
      }

      const trails: Trail3D[] = [
        {
          id: 'cor-path',
          points: frame === 'inertial' ? trailLab : trailRot,
          accent: frame === 'inertial' ? 'electric' : 'lorentz',
          layer: 'trajectory',
        },
      ];

      // Plot lateral deflection angle vs r
      const deflCurve: Array<[number, number]> = [];
      for (let rr = 0; rr <= 3.1; rr += 0.12) {
        const dtLoc = rr / Math.max(0.2, vRad);
        deflCurve.push([rr, Math.abs(omega * dtLoc * (180 / Math.PI))]);
      }

      return {
        experimentId: 'ef-coriolis',
        time: t,
        bodies,
        vectors,
        trails,
        annotations: [
          { id: 'ann-cor-ball', position: [bx, 0.9, bz], title: frame === 'inertial' ? 'Kräftefreie Gerade (Inertialsystem)' : 'Gekrümmte Bahn (Scheinkräfte)', detail: frame === 'inertial' ? 'Die rote Zielmarke dreht sich unter der Kugel weg.' : 'Aus Sicht der Drehscheibe erzwingen $\\vec{F}_{\\text{Cor}}$ und $\\vec{F}_{\\text{Zf}}$ die Kurve.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Schräg', position: [0.4, 5.2, 5.4], target: [0, 0.3, 0] },
          { id: 'top', label: 'Draufsicht', position: [0, 7.2, 0.2], target: [0, 0.3, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Abschussrichtung', yAxis: '+y: Drehachse ω', zAxis: '+z: Querablenkung' },
        view2D: {
          kind: 'vectorDiagram',
          title: '2D-Draufsicht: Inertialbahn (gerade) vs. Coriolis-Bahn (gekrümmt)',
          variant: 'coriolis',
          coriolis: {
            omega,
            discAngle: omega * t,
            ballX: bx,
            ballZ: bz,
            inertialPts: trailLab.map((p) => [p[0], p[2]]),
            rotPts: trailRot.map((p) => [p[0], p[2]]),
          },
        },
        plot: {
          title: 'Ablenkwinkel Δφ(r) im mitrotierenden System',
          xLabel: 'Abstand r [m]',
          yLabel: 'Ablenkung Δφ [°]',
          xMin: 0,
          xMax: 3.2,
          yMin: 0,
          yMax: Math.max(60, Math.abs(omega) * (3.1 / Math.max(0.3, vRad)) * 62),
          cursorX: r,
          series: [{ id: 'phi', label: 'Δφ(r) [°]', accent: 'lorentz', points: deflCurve }],
        },
        readouts: [
          { label: 'System', value: frame === 'inertial' ? 'Inertial' : 'Rotierend', unit: '', accent: 'electric' },
          { label: 'Corioliskraft $F_{\\text{Cor}}$', value: (frame === 'rotating' ? fCor : 0).toFixed(2).replace('.', ','), unit: 'N', accent: 'lorentz' },
          { label: 'Zentrifugalkraft $F_{\\text{Zf}}$', value: (frame === 'rotating' ? fCent : 0).toFixed(2).replace('.', ','), unit: 'N', accent: 'forceEl' },
          { label: 'Winkeltempo $\\omega$', value: omega.toFixed(1).replace('.', ','), unit: 'rad/s', accent: 'motion' },
        ],
        causalStepIndex: frame === 'rotating' ? 2 : 0,
        statusText:
          frame === 'inertial'
            ? 'Inertialsystem: Die Kugel bewegt sich exakt geradlinig — die Zielmarke dreht sich unter ihr weg.'
            : `Mitrotierendes System: Corioliskraft $F_{\\text{Cor}} = ${fCor.toFixed(2).replace('.', ',')}\\,\\text{N}$ lenkt die Kugel seitlich ab.`,
        metrics: { r, fCor, fCent, omega },
      };
    },
  };
}

/** Rel 2: Längenkontraktion & Atmosphären-Myonen (Erdsystem = Zeitdilatation vs. Myonensystem = Längenkontraktion!) */
export function createLorentzMuonsRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const beta = Math.max(0.5, Math.min(0.996, num(params, 'beta', 0.98)));
      const h0Km = num(params, 'altitudeKm', 10.0); // km
      const frame = str(params, 'refFrame', 'earth'); // 'earth' | 'muon'
      const gamma = 1 / Math.sqrt(Math.max(1e-5, 1 - beta * beta));
      const tau0Us = 2.2; // proper lifetime in µs
      const vMps = beta * CONST.c;
      const tFlightEarthUs = ((h0Km * 1000) / vMps) * 1e6;
      const tauEarthUs = gamma * tau0Us;
      const hContractedKm = h0Km / gamma;

      // Survival fractions (identical in BOTH frames — physical invariance!)
      const survRel = Math.exp(-tFlightEarthUs / tauEarthUs);
      const survClassic = Math.exp(-tFlightEarthUs / tau0Us);

      // Visual column height: full 3.6 u in earth frame, Lorentz-contracted 3.6 / gamma in muon frame!
      const colH = frame === 'earth' ? 3.6 : Math.max(0.45, 3.6 / gamma);
      const fracDown = (t * 0.48) % 1;
      const muonY = frame === 'earth' ? 0.25 + (1 - fracDown) * colH : 1.9;
      const groundY = frame === 'earth' ? 0.12 : Math.max(0.12, 1.9 - (1 - fracDown) * colH);
      const topY = groundY + colH;

      const bodies: SceneBody3D[] = [
        // Earth ground surface plate
        { id: 'mu-ground', kind: 'box', position: [0, groundY, 0], scale: [6.8, 0.16, 3.2], material: 'bakeliteDark', layer: 'apparatus' },
        // Translucent atmosphere column showing exact physical Lorentz contraction in muon frame!
        { id: 'mu-atmo', kind: 'box', position: [0, groundY + 0.08 + colH * 0.5, 0], scale: [5.4, colH, 2.2], material: 'translucent:magnetic', layer: 'housing' },
        // Upper atmosphere creation layer
        { id: 'mu-top', kind: 'box', position: [0, topY + 0.06, 0], scale: [5.6, 0.08, 2.4], material: 'enamelSilver', layer: 'apparatus' },
        // Ground muon scintillator detector with twin PMT photomultiplier tubes
        { id: 'mu-det', kind: 'box', position: [0, groundY + 0.2, 0], scale: [1.4, 0.24, 1.15], material: 'brushedCopper', layer: 'apparatus' },
        { id: 'mu-pmt-l', kind: 'cylinder', position: [-0.95, groundY + 0.2, 0], rotation: [0, 0, Math.PI / 2], scale: [0.1, 0.54, 0.1], material: 'darkSteel', layer: 'apparatus' },
        { id: 'mu-pmt-r', kind: 'cylinder', position: [0.95, groundY + 0.2, 0], rotation: [0, 0, Math.PI / 2], scale: [0.1, 0.54, 0.1], material: 'darkSteel', layer: 'apparatus' },
        // Brass altitude tick marks along right measurement ruler
        { id: 'mu-tick-0', kind: 'box', position: [3.1, groundY + 0.08, 0], scale: [0.22, 0.03, 0.04], material: 'brass', layer: 'measuring' },
        { id: 'mu-tick-mid', kind: 'box', position: [3.1, groundY + 0.08 + colH * 0.5, 0], scale: [0.16, 0.03, 0.04], material: 'brass', layer: 'measuring' },
        { id: 'mu-tick-top', kind: 'box', position: [3.1, topY, 0], scale: [0.22, 0.03, 0.04], material: 'brass', layer: 'measuring' },
      ];

      // 8 relativistic muons descending (or stationary in muon frame while Earth rushes upward!)
      for (let i = 0; i < 8; i++) {
        const xOff = -1.75 + i * 0.5;
        const alive = i / 8 < survRel || i === 3;
        const yPos = frame === 'earth' ? muonY : muonY + ((i % 3) - 1) * 0.05;
        bodies.push({
          id: `mu-p-${i}`,
          kind: 'sphere',
          position: [xOff, yPos, ((i % 2) - 0.5) * 0.4],
          scale: [0.11, 0.11, 0.11],
          material: alive ? 'glow:electric' : 'darkSteel',
          layer: 'apparatus',
        });
      }

      const vectors: Vector3D[] = [
        {
          id: 'mu-v',
          origin: frame === 'earth' ? [0, muonY, 0.65] : [0, groundY + 0.18, 0.65],
          dir: frame === 'earth' ? [0, -1, 0] : [0, 1, 0],
          length: 0.95,
          accent: 'motion',
          label: frame === 'earth' ? '\\vec{v}_{\\mu}' : '\\vec{v}_{\\text{Erde}}',
          layer: 'kinematicVectors',
          formula: frame === 'earth' ? '\\Delta t = \\gamma \\cdot \\tau_0' : "h' = \\frac{h_0}{\\gamma}",
          magnitudeText: `${beta.toFixed(3).replace('.', ',')} c`,
          description: frame === 'earth' ? 'Im Erdsystem fliegen die Myonen mit v ≈ c und leben um Faktor γ länger.' : 'Im Ruhesystem des Myons rast die Erde entgegen — die Atmosphäre ist auf h₀ / γ verkürzt!',
        },
      ];

      const curveRel: Array<[number, number]> = [];
      const curveClass: Array<[number, number]> = [];
      for (let h = 0; h <= h0Km; h += h0Km / 40) {
        const tf = ((h * 1000) / vMps) * 1e6;
        curveRel.push([h, 100 * Math.exp(-tf / tauEarthUs)]);
        curveClass.push([h, 100 * Math.exp(-tf / tau0Us)]);
      }

      return {
        experimentId: 'rel-lorentz-muons',
        time: t,
        bodies,
        vectors,
        trails: [
          {
            id: 'mu-alt-ruler',
            points: [
              [3.1, groundY + 0.08, 0],
              [3.1, topY, 0],
            ],
            accent: 'electric',
            layer: 'measuring',
          },
        ],
        annotations: [
          {
            id: 'ann-mu-h',
            position: [3.1, groundY + colH * 0.5, 0],
            title: frame === 'earth' ? `Atmosphäre $h_0 = ${h0Km.toFixed(1).replace('.', ',')}\\,\\text{km}$` : `Kontrahierte Höhe $h' = ${hContractedKm.toFixed(2).replace('.', ',')}\\,\\text{km}$`,
            detail: frame === 'earth' ? `Lebensdauer gedehnt auf $\\tau = \\gamma\\tau_0 = ${tauEarthUs.toFixed(1).replace('.', ',')}\\,\\mu\\text{s}$.` : `Eigenlebensdauer bleibt $\\tau_0 = 2{,}2\\,\\mu\\text{s}$, aber der Weg schrumpft um Faktor $\\gamma = ${gamma.toFixed(2).replace('.', ',')}$.`,
          },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.6, 2.5, 8.2], target: [0, 1.9, 0] },
          { id: 'detector', label: 'Detektor', position: [2.2, 1.4, 3.6], target: [0, 0.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Horizontale', yAxis: '+y: Flughöhe h', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'beamCrossSection',
          title: '2D-Vergleich: Zeitdilatation (Erdsystem) ↔ Längenkontraktion (Myonensystem)',
          variant: 'muons',
          muons: {
            beta,
            gamma,
            altitudeKm: h0Km,
            hContractedKm,
            survRel,
            survClassic,
            prog: fracDown,
          },
        },
        plot: {
          title: 'Überlebende Myonen N(h)/N₀ [%] — Relativistisch vs. Klassisch',
          xLabel: 'Zurückgelegte Höhe h [km]',
          yLabel: 'Anteil N/N₀ [%]',
          xMin: 0,
          xMax: h0Km,
          yMin: 0,
          yMax: 105,
          series: [
            { id: 'rel', label: 'Relativistisch (mit γ)', accent: 'electric', points: curveRel },
            { id: 'cls', label: 'Klassisch (ohne SRT)', accent: 'neutral', points: curveClass },
          ],
        },
        readouts: [
          { label: 'Lorentzfaktor $\\gamma$', value: gamma.toFixed(2).replace('.', ','), unit: '', accent: 'magnetic' },
          { label: frame === 'earth' ? 'Höhe $h_0$' : "Kontrahiert $h'$", value: (frame === 'earth' ? h0Km : hContractedKm).toFixed(2).replace('.', ','), unit: 'km', accent: 'motion' },
          { label: 'Überleben (SRT)', value: (survRel * 100).toFixed(1).replace('.', ','), unit: '%', accent: 'electric' },
          { label: 'Klassisch erwartet', value: (survClassic * 100).toFixed(3).replace('.', ','), unit: '%', accent: 'lorentz' },
        ],
        causalStepIndex: frame === 'muon' ? 2 : 1,
        statusText: `In BEIDEN Bezugssystemen erreichen exakt ${(survRel * 100).toFixed(1).replace('.', ',')} % der Myonen den Boden — im Erdsystem durch Zeitdilatation, im Myonensystem durch Längenkontraktion $h' = h_0/\\gamma$.`,
        metrics: { beta, gamma, hContractedKm, survRel, survClassic },
      };
    },
  };
}

/** Rel 3: Minkowski-Raumzeitdiagramm & Relativität der Gleichzeitigkeit (2D-Minkowski-Ansicht + 3D-Zugexperiment!) */
export function createMinkowskiRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const beta = Math.max(-0.85, Math.min(0.85, num(params, 'beta', 0.55)));
      const gamma = 1 / Math.sqrt(Math.max(0.05, 1 - beta * beta));
      const dxLs = num(params, 'eventDist', 2.4); // half-train length in light-seconds
      // Two lightning flashes simultaneous in lab frame at ct = 0.0, x = ±dxLs
      const eventA: [number, number] = [-dxLs, 0];
      const eventB: [number, number] = [dxLs, 0];

      // Exact Lorentz transform into moving train frame: ct' = gamma*(ct - beta*x)
      const ctPrimeA = gamma * (eventA[1] - beta * eventA[0]);
      const ctPrimeB = gamma * (eventB[1] - beta * eventB[0]);
      const deltaCtPrime = ctPrimeB - ctPrimeA; // -2 * gamma * beta * dxLs!
      const s2 = Math.pow(eventB[1] - eventA[1], 2) - Math.pow(eventB[0] - eventA[0], 2);

      // Animated light pulses expanding from both lightning strikes at exact speed c = 1!
      const cycleT = 4.2;
      const ctNow = (t * 0.9) % cycleT;
      const xTrain = Math.max(-2.6, Math.min(2.6, beta * ctNow));
      const trainHalfW = dxLs / gamma;

      // Exact time when front & rear light waves hit moving observer in train middle (x = beta * ct)
      const ctHitRight = dxLs / (1 + beta);
      const ctHitLeft = dxLs / (1 - beta);

      const bodies: SceneBody3D[] = [
        // Railway embankment (lab frame)
        { id: 'mk-ground', kind: 'box', position: [0, 0.08, 0], scale: [9.0, 0.16, 2.6], material: 'bakeliteDark', layer: 'apparatus' },
        // Lab observer standing at midpoint x = 0
        { id: 'mk-obs-lab', kind: 'cylinder', position: [0, 0.5, 1.05], scale: [0.14, 0.68, 0.14], material: 'enamelSilver', layer: 'apparatus' },
        // Moving translucent train carriage (Lorentz-contracted!)
        { id: 'mk-train', kind: 'box', position: [xTrain, 0.85, 0], scale: [trainHalfW * 2, 1.05, 1.15], material: 'labGlass', layer: 'housing' },
        // Train observer at midpoint xTrain
        { id: 'mk-obs-train', kind: 'cylinder', position: [xTrain, 0.68, 0], scale: [0.14, 0.68, 0.14], material: 'glow:motion', layer: 'apparatus' },
        // Lightning impact posts A (-dxLs) and B (+dxLs)
        { id: 'mk-post-a', kind: 'cylinder', position: [-dxLs, 0.6, -0.78], scale: [0.06, 1.0, 0.06], material: 'glow:electric', layer: 'apparatus' },
        { id: 'mk-post-b', kind: 'cylinder', position: [dxLs, 0.6, -0.78], scale: [0.06, 1.0, 0.06], material: 'glow:lorentz', layer: 'apparatus' },
        // Expanding light pulses traveling inward at speed c = 1
        { id: 'mk-phot-a', kind: 'sphere', position: [Math.min(4.2, -dxLs + ctNow), 0.85, 0], scale: [0.14, 0.14, 0.14], material: 'glow:electric', layer: 'apparatus' },
        { id: 'mk-phot-b', kind: 'sphere', position: [Math.max(-4.2, dxLs - ctNow), 0.85, 0], scale: [0.14, 0.14, 0.14], material: 'glow:lorentz', layer: 'apparatus' },
      ];

      const vectors: Vector3D[] = [];
      if (Math.abs(beta) > 0.03) {
        vectors.push({
          id: 'mk-v',
          origin: [xTrain, 1.55, 0],
          dir: [Math.sign(beta), 0, 0],
          length: Math.abs(beta) * 1.6,
          accent: 'motion',
          label: '\\vec{v}',
          layer: 'kinematicVectors',
          formula: "\\Delta t' = -\\gamma \\frac{v \\cdot \\Delta x}{c^2}",
          magnitudeText: `${beta.toFixed(2).replace('.', ',')} c`,
          description: 'Der Zug bewegt sich dem Blitz B entgegen und läuft vor Blitz A davon — im Zugsystem blitzt B zuerst!',
        });
      }

      // Plot delta t' vs beta
      const simCurve: Array<[number, number]> = [];
      for (let b = -0.85; b <= 0.85; b += 0.05) {
        const g = 1 / Math.sqrt(1 - b * b);
        simCurve.push([b, -2 * g * b * dxLs]);
      }

      return {
        experimentId: 'rel-minkowski',
        time: t,
        bodies,
        vectors,
        trails: [
          { id: 'mk-ray-a', points: [[-dxLs, 0.85, 0], [Math.min(4.2, -dxLs + ctNow), 0.85, 0]], accent: 'electric', layer: 'trajectory' },
          { id: 'mk-ray-b', points: [[dxLs, 0.85, 0], [Math.max(-4.2, dxLs - ctNow), 0.85, 0]], accent: 'lorentz', layer: 'trajectory' },
        ],
        defaultView: '2d',
        view2D: {
          kind: 'minkowski',
          title: '2D-Minkowski-Raumzeitdiagramm (Lichtkegel & gedrehte Achsen)',
          beta,
          gamma,
          eventA,
          eventB,
          ctNow: ctNow - 1.2,
        },
        annotations: [
          { id: 'ann-mk-a', position: [-dxLs, 1.35, -0.78], title: 'Blitz A (links)', detail: `Erreicht Zugmitte bei $ct = ${ctHitLeft.toFixed(2).replace('.', ',')}\\,\\text{Ls}$.` },
          { id: 'ann-mk-b', position: [dxLs, 1.35, -0.78], title: 'Blitz B (rechts)', detail: `Erreicht Zugmitte bei $ct = ${ctHitRight.toFixed(2).replace('.', ',')}\\,\\text{Ls}$ — bei $v > 0$ deutlich früher!` },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Zug-Experiment', position: [0, 2.8, 7.6], target: [0, 0.8, 0] },
          { id: 'top', label: 'Draufsicht', position: [0, 6.8, 1.4], target: [0, 0.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Gleisrichtung', yAxis: '+y: Höhe', zAxis: '+z: Bahndamm' },
        plot: {
          title: "Zeitdifferenz Δ(ct') im Zugsystem als Funktion von β = v/c",
          xLabel: 'Geschwindigkeit β = v / c',
          yLabel: "Δ(ct') [Ls]",
          xMin: -0.9,
          xMax: 0.9,
          yMin: -8,
          yMax: 8,
          cursorX: beta,
          series: [{ id: 'dtp', label: "Δ(ct') = −γ·β·Δx", accent: 'magnetic', points: simCurve }],
        },
        readouts: [
          { label: "Zeitversatz $\\Delta(ct')$", value: deltaCtPrime.toFixed(2).replace('.', ','), unit: 'Ls', accent: 'magnetic' },
          { label: 'Lorentzfaktor $\\gamma$', value: gamma.toFixed(3).replace('.', ','), unit: '', accent: 'motion' },
          { label: 'Achsenwinkel $\\alpha$', value: ((Math.atan(Math.abs(beta)) * 180) / Math.PI).toFixed(1).replace('.', ','), unit: '°', accent: 'electric' },
          { label: 'Intervall $s^2$', value: s2.toFixed(1).replace('.', ','), unit: 'Ls²', accent: 'neutral' },
        ],
        causalStepIndex: Math.abs(beta) > 0.1 ? 2 : 0,
        statusText: `Relativität der Gleichzeitigkeit ($\\beta = ${beta.toFixed(2).replace('.', ',')}$): Im Labor gleichzeitig ($\\Delta t = 0$), im Zug um $\\Delta(ct') = ${deltaCtPrime.toFixed(2).replace('.', ',')}\\,\\text{Ls}$ zeitversetzt.`,
        metrics: { beta, gamma, deltaCtPrime, s2 },
      };
    },
  };
}

/** Rel 4: Relativistische Dynamik & E = m·c² (Linearbeschleuniger: Klassisches v > c vs. Relativistisches Limit c!) */
export function createRelEnergyRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const particle = str(params, 'particle', 'electron'); // 'electron' | 'proton'
      const uMv = num(params, 'uAccelMv', 1.0); // MV (Mega-Volt!)
      const m0 = particle === 'electron' ? CONST.m_e : CONST.m_p;
      const e0MeV = (m0 * CONST.c * CONST.c) / CONST.e / 1e6; // 0.511 MeV or 938.3 MeV
      const eKinMeV = uMv; // q = 1e => E_kin = uMv [MeV]
      const gamma = 1 + eKinMeV / e0MeV;
      const betaRel = Math.sqrt(Math.max(0, 1 - 1 / (gamma * gamma)));
      const betaClassic = Math.sqrt((2 * eKinMeV) / e0MeV);
      const eTotMeV = e0MeV + eKinMeV;
      const pMeVc = Math.sqrt(Math.max(0, eTotMeV * eTotMeV - e0MeV * e0MeV));

      // Animated particle pulses racing along two parallel accelerator tubes (top = relativistic, bottom = classical)
      const xRel = -3.4 + ((t * Math.max(0.25, betaRel * 2.4)) % 6.8);
      const xClass = -3.4 + ((t * Math.min(6.0, Math.max(0.25, betaClassic * 2.4))) % 6.8);

      const bodies: SceneBody3D[] = [
        { id: 're-bench', kind: 'box', position: [0, 0.08, 0], scale: [8.0, 0.16, 3.0], material: 'bakeliteDark', layer: 'apparatus' },
        // Relativistic linac drift tubes (top)
        { id: 're-tube-r', kind: 'hollowCylinder', position: [0, 2.0, 0], rotation: [0, 0, Math.PI / 2], scale: [0.36, 6.8, 0.36], material: 'labGlass', geo: { innerRadius: 0.88 }, layer: 'housing' },
        { id: 're-part-r', kind: 'sphere', position: [xRel, 2.0, 0], scale: [0.15, 0.15, 0.15], material: 'glow:electric', layer: 'apparatus' },
        // Classical comparison reference track (bottom)
        { id: 're-tube-c', kind: 'hollowCylinder', position: [0, 0.95, 0], rotation: [0, 0, Math.PI / 2], scale: [0.28, 6.8, 0.28], material: 'darkSteel', geo: { innerRadius: 0.86, cutaway: true }, layer: 'housing' },
        { id: 're-part-c', kind: 'sphere', position: [xClass, 0.95, 0], scale: [0.13, 0.13, 0.13], material: 'glow:lorentz', layer: 'apparatus' },
      ];

      // 5 copper RF accelerating drift-tube rings
      for (let i = 0; i < 5; i++) {
        const rx = -2.6 + i * 1.3;
        bodies.push({
          id: `re-rf-${i}`,
          kind: 'torus',
          position: [rx, 2.0, 0],
          rotation: [0, Math.PI / 2, 0],
          scale: [0.44, 0.44, 0.12],
          material: 'brushedCopper',
          layer: 'apparatus',
        });
      }

      const maxU = particle === 'electron' ? 5.0 : 4000;
      const curveRel: Array<[number, number]> = [];
      const curveCls: Array<[number, number]> = [];
      for (let i = 0; i <= 40; i++) {
        const u = (i / 40) * maxU;
        const g = 1 + u / e0MeV;
        curveRel.push([u, Math.sqrt(Math.max(0, 1 - 1 / (g * g)))]);
        curveCls.push([u, Math.min(2.2, Math.sqrt((2 * u) / e0MeV))]);
      }

      return {
        experimentId: 'rel-energy-mass',
        time: t,
        bodies,
        vectors: [
          {
            id: 're-v-rel',
            origin: [xRel, 2.0, 0.25],
            dir: [1, 0, 0],
            length: Math.max(0.2, betaRel * 1.2),
            accent: 'electric',
            label: '\\vec{v}_{\\text{rel}}',
            layer: 'kinematicVectors',
            formula: 'v = c\\sqrt{1 - \\gamma^{-2}}',
            magnitudeText: `${betaRel.toFixed(4).replace('.', ',')} c`,
            description: 'Relativistische Geschwindigkeit: nähert sich asymptotisch c, überschreitet c aber niemals.',
          },
          {
            id: 're-v-cls',
            origin: [xClass, 0.95, 0.25],
            dir: [1, 0, 0],
            length: Math.min(1.8, Math.max(0.2, betaClassic * 1.2)),
            accent: 'lorentz',
            label: '\\vec{v}_{\\text{kl}}',
            layer: 'kinematicVectors',
            formula: 'v_{\\text{kl}} = \\sqrt{\\frac{2 e U}{m_0}}',
            magnitudeText: `${betaClassic.toFixed(2).replace('.', ',')} c`,
            description: 'Klassische Newton-Rechnung: würde bereits ab U > 256 kV für Elektronen unphysikalisch v > c vorhersagen!',
          },
        ],
        trails: [
          { id: 're-beam-r', points: [[-3.4, 2.0, 0], [3.4, 2.0, 0]], accent: 'electric', layer: 'trajectory' },
        ],
        annotations: [
          { id: 'ann-re-top', position: [-2.2, 2.65, 0], title: `Relativistisch ($\\gamma = ${gamma.toFixed(2).replace('.', ',')}$)`, detail: `Energie wächst unbegrenzt ($E_{\\text{ges}} = ${eTotMeV.toFixed(2).replace('.', ',')}\\,\\text{MeV}$), Tempo bleibt $< c$.` },
          { id: 'ann-re-bot', position: [-2.2, 0.45, 0], title: 'Klassische Näherung', detail: betaClassic >= 1 ? 'Verletzt die Lichtgeschwindigkeit $c$!' : 'Bei kleinen Energien ($E_{\\text{kin}} \\ll E_0$) noch brauchbar.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.2, 2.6, 8.2], target: [0, 1.5, 0] },
          { id: 'tube', label: 'HF-Röhre', position: [1.2, 2.3, 3.8], target: [0, 2.0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Beschleunigungsstrecke', yAxis: '+y: Vergleich', zAxis: '+z: Tiefe' },
        plot: {
          title: 'v / c als Funktion der Spannung U — Limit c vs. Klassisch',
          xLabel: 'Spannung U [MV]',
          yLabel: 'Tempo v / c',
          xMin: 0,
          xMax: maxU,
          yMin: 0,
          yMax: 1.6,
          cursorX: Math.min(maxU, uMv),
          series: [
            { id: 'rel', label: 'Relativistisch (< 1 c)', accent: 'electric', points: curveRel },
            { id: 'cls', label: 'Klassisch (bricht c)', accent: 'lorentz', points: curveCls },
          ],
        },
        readouts: [
          { label: 'Tempo $v_{\\text{rel}}$', value: betaRel.toFixed(4).replace('.', ','), unit: 'c', accent: 'electric' },
          { label: 'Lorentzfaktor $\\gamma$', value: gamma.toFixed(3).replace('.', ','), unit: '', accent: 'magnetic' },
          { label: 'Gesamtenergie $E$', value: eTotMeV.toFixed(2).replace('.', ','), unit: 'MeV', accent: 'motion' },
          { label: 'Impuls $p$', value: pMeVc.toFixed(2).replace('.', ','), unit: 'MeV/c', accent: 'lorentz' },
        ],
        causalStepIndex: betaClassic >= 1 ? 2 : 1,
        statusBadge: betaClassic >= 1
          ? { label: 'Relativistisches Limit (< c)', detail: `Klassische Rechnung verletzt c (${betaClassic.toFixed(2).replace('.', ',')} c)`, tone: 'warn' }
          : { label: 'Klassische Näherung noch gültig', detail: `γ = ${gamma.toFixed(3).replace('.', ',')}`, tone: 'ok' },
        statusText: `Ruheenergie $E_0 = m_0 c^2 = ${e0MeV.toFixed(2).replace('.', ',')}\\,\\text{MeV}$ — bei $U = ${uMv.toFixed(2).replace('.', ',')}\\,\\text{MV}$ erreicht das Teilchen $v = ${betaRel.toFixed(4).replace('.', ',')}\\,c$ (klassisch wären es unmögliche $${betaClassic.toFixed(2).replace('.', ',')}\\,c$).`,
        metrics: { betaRel, betaClassic, gamma, eTotMeV, e0MeV, pMeVc },
      };
    },
  };
}
