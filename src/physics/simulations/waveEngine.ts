import { CONST } from '../constants';
import { rk4Step } from '../integrators/rk4';
import { yoshidaStep } from '../integrators/symplectic';
import { lorentzGammaFromBeta, relativisticDopplerRatio } from '../relativity';
import { buildBananaPost, buildLabStand } from './apparatusParts';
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

/** 2.1 Feder- & Fadenpendel mit Zeigerdiagramm & Energiebalken */
/** Exact complete elliptic integral period multiplier T(phi0)/T0 = 1 / AGM(1, cos(phi0/2)). */
function exactPendulumPeriodRatio(phi0Rad: number): number {
  const half = Math.min(Math.PI * 0.495, Math.abs(phi0Rad) * 0.5);
  let a = 1;
  let b = Math.max(1e-6, Math.cos(half));
  for (let i = 0; i < 6; i++) {
    const aNext = 0.5 * (a + b);
    const bNext = Math.sqrt(a * b);
    a = aNext;
    b = bNext;
  }
  return 1 / Math.max(1e-6, a);
}

/** 2.1 Federpendel & Fadenpendel mit exakter DGL (sin φ vs. Kleinwinkel), symplektischem Integrator & Zeigerdiagramm */
export function createPendulumRuntime(): ExperimentRuntime {
  let t = 0;
  let y = 1.1; // m for spring, or rad (phi) for string pendulum
  let v = 0; // m/s for spring, or rad/s (omega) for string pendulum
  let histY: Array<[number, number]> = [];
  let histV: Array<[number, number]> = [];
  let histVReal: Array<[number, number]> = [];
  let histA: Array<[number, number]> = [];
  let lastAmp = 1.1;
  let lastOmega = Math.sqrt(12 / 0.8);
  let lastKind = 'spring';
  let lastModel = 'exact';
  let lastDamp = 0;

  const syncOscParams = (params: ParamValues) => {
    const kind = str(params, 'pendulumKind', 'spring');
    const pendulumModel = str(params, 'pendulumModel', 'exact') === 'smallAngle' ? 'smallAngle' : 'exact';
    const m = num(params, 'mass', 0.8);
    const D = num(params, 'springD', 12);
    const L = num(params, 'length', 1.4);
    const A = num(params, 'amplitude', 1.1);
    const realFidelity = str(params, '__fidelity', 'ideal') === 'real';
    const dampParam = num(params, 'damping', 0);
    const damping = dampParam > 0 ? dampParam : realFidelity ? 0.08 : 0;
    const omega0 = Math.sqrt(kind === 'spring' ? D / Math.max(0.1, m) : CONST.g / Math.max(0.2, L));
    // For string pendulum, map amplitude slider (0.3..1.5) to physical initial angle phi0 in rad (0.27..1.35 rad ≈ 15°..77°)
    const phi0 = kind === 'string' ? Math.min(2.2, A * 0.9) : A;

    if (
      Math.abs(A - lastAmp) > 1e-4 ||
      Math.abs(omega0 - lastOmega) > 1e-4 ||
      kind !== lastKind ||
      pendulumModel !== lastModel ||
      Math.abs(damping - lastDamp) > 1e-4
    ) {
      if (kind !== lastKind || pendulumModel !== lastModel || Math.abs(damping - lastDamp) > 1e-4) {
        y = phi0;
        v = 0;
      } else {
        const phase = Math.atan2(y, v / Math.max(0.01, lastOmega));
        y = phi0 * Math.sin(phase);
        v = phi0 * omega0 * Math.cos(phase);
      }
      lastAmp = A;
      lastOmega = omega0;
      lastKind = kind;
      lastModel = pendulumModel;
      lastDamp = damping;
    }
    return { kind, pendulumModel, m, D, L, A, phi0, omega: omega0, damping };
  };

  return {
    reset(params) {
      t = 0;
      const kind = str(params, 'pendulumKind', 'spring');
      const pendulumModel = str(params, 'pendulumModel', 'exact') === 'smallAngle' ? 'smallAngle' : 'exact';
      const m = num(params, 'mass', 0.8);
      const D = num(params, 'springD', 12);
      const L = num(params, 'length', 1.4);
      const A = num(params, 'amplitude', 1.1);
      const realFidelity = str(params, '__fidelity', 'ideal') === 'real';
      const dampParam = num(params, 'damping', 0);
      const damping = dampParam > 0 ? dampParam : realFidelity ? 0.08 : 0;
      const omega = Math.sqrt(kind === 'spring' ? D / Math.max(0.1, m) : CONST.g / Math.max(0.2, L));
      const phi0 = kind === 'string' ? Math.min(2.2, A * 0.9) : A;
      lastAmp = A;
      lastOmega = omega;
      lastKind = kind;
      lastModel = pendulumModel;
      lastDamp = damping;
      y = phi0;
      v = 0;
      const a0 =
        kind === 'string' && pendulumModel === 'exact'
          ? -omega * omega * Math.sin(y)
          : -omega * omega * y;
      histY = [[0, y]];
      histV = [[0, 0]];
      histVReal = [[0, 0]];
      histA = [[0, a0]];
    },
    step(dt, params) {
      const { kind, pendulumModel, omega, damping } = syncOscParams(params);
      const omega2 = omega * omega;
      const useExactSin = kind === 'string' && pendulumModel === 'exact';

      if (damping <= 1e-9) {
        // Conservative undamped branch -> 4th-order symplectic Yoshida integrator!
        const accel = (q: number[]) => [useExactSin ? -omega2 * Math.sin(q[0]) : -omega2 * q[0]];
        const sub = Math.max(4, Math.min(24, Math.ceil(Math.abs(dt) / 0.005)));
        const res = yoshidaStep([y], [v], accel, dt, sub);
        t += dt;
        y = res.q[0];
        v = res.v[0];
      } else {
        const next = rk4Step(
          (_tt, s) => [
            s[1],
            (useExactSin ? -omega2 * Math.sin(s[0]) : -omega2 * s[0]) - 2 * damping * s[1],
          ],
          t,
          [y, v],
          dt
        );
        t += dt;
        y = next[0];
        v = next[1];
      }

      const accNow = (useExactSin ? -omega2 * Math.sin(y) : -omega2 * y) - 2 * damping * v;
      histY.push([t, y]);
      histV.push([t, v / omega]);
      histVReal.push([t, v]);
      histA.push([t, accNow]);
      if (histY.length > 220) {
        histY.shift();
        histV.shift();
        histVReal.shift();
        histA.shift();
      }
    },
    snapshot(params): ExperimentSnapshot {
      const { kind, pendulumModel, m, D, L, A, phi0, omega, damping } = syncOscParams(params);
      const useExactSin = kind === 'string' && pendulumModel === 'exact';
      const periodT0 = (2 * Math.PI) / omega;
      const periodTExact = useExactSin ? periodT0 * exactPendulumPeriodRatio(phi0) : periodT0;
      const periodT = useExactSin ? periodTExact : periodT0;
      const periodShiftPct = ((periodTExact - periodT0) / periodT0) * 100;

      const eKin = kind === 'string' ? 0.5 * m * L * L * v * v : 0.5 * m * v * v;
      const ePot =
        kind === 'string'
          ? useExactSin
            ? m * CONST.g * L * (1 - Math.cos(y))
            : 0.5 * m * CONST.g * L * y * y
          : 0.5 * D * y * y;
      const eTot = Math.max(1e-6, eKin + ePot);

      const rPh = 0.95;
      const ampSafe = Math.max(0.15, phi0);
      const nY = Math.max(-1.25, Math.min(1.25, y / ampSafe));
      const nV = Math.max(-1.25, Math.min(1.25, v / (omega * ampSafe)));
      // Phasor rotates strictly synchronized with live state (y, v/omega)!
      const phX = -3.4 - nV * rPh;
      const phY = 2.2 + nY * rPh;
      const springMassY = Math.max(0.75, Math.min(3.55, phY));

      const bodies: SceneBody3D[] = [
        // Portal stand flush on bench y = 0 supporting crossbar cleanly
        ...buildLabStand('pend-st-l', -1.25, 0, 4.34, 0.34),
        ...buildLabStand('pend-st-r', 1.25, 0, 4.34, 0.34),
        { id: 'stand', kind: 'box', position: [0, 4.4, 0], scale: [2.8, 0.14, 0.38], material: 'brushedAlu' },
        // Phasor circle (Zeigerdiagramm) on the left at x = -3.4
        { id: 'phasorRing', kind: 'torus', position: [-3.4, 2.2, 0], scale: [rPh, rPh, rPh], material: 'darkSteel' },
        { id: 'phasorDot', kind: 'sphere', position: [phX, phY, 0], scale: [0.16, 0.16, 0.16], material: 'glow:magnetic' },
      ];

      const pendTrails: Trail3D[] = [
        {
          id: 'phasor-arm',
          points: [
            [-3.4, 2.2, 0],
            [phX, phY, 0],
          ],
          accent: 'magnetic',
          layer: 'measuring',
        },
      ];

      if (kind === 'spring') {
        const springLen = Math.max(0.45, 4.33 - (springMassY + 0.32));
        bodies.push(
          // Authentic 3D helical spring coil stretching dynamically without clipping!
          {
            id: 'springCore',
            kind: 'helix',
            position: [0, springMassY + 0.32 + springLen * 0.5, 0],
            scale: [0.24, springLen, 0.24],
            material: 'enamelSilver',
            geo: { turns: 11, tubeRadius: 0.11 },
          },
          { id: 'bob', kind: 'cylinder', position: [0, springMassY, 0], scale: [0.46, 0.64, 0.46], material: 'brass', castShadow: true }
        );
        // Exact horizontal projection line from phasor tip to bob center!
        pendTrails.push({
          id: 'phasor-proj',
          points: [
            [phX, phY, 0],
            [0, springMassY, 0],
          ],
          accent: 'electric',
          layer: 'measuring',
        });
      } else {
        const theta = Math.max(-1.5, Math.min(1.5, y));
        const len3d = Math.min(3.55, 1.45 + L * 0.78);
        const bx = Math.sin(theta) * len3d;
        const by = 4.33 - Math.cos(theta) * len3d;
        bodies.push(
          { id: 'rod', kind: 'cylinder', position: [bx / 2, (4.33 + by) / 2, 0], rotation: [0, 0, theta], scale: [0.03, len3d, 0.03], material: 'enamelSilver' },
          { id: 'bob', kind: 'sphere', position: [bx, by, 0], scale: [0.34, 0.34, 0.34], material: 'brass', castShadow: true }
        );
      }

      const pendVectors: Vector3D[] = [];
      if (kind === 'spring') {
        const fRestore = -D * y;
        if (Math.abs(fRestore) > 0.2) {
          pendVectors.push({
            id: 'pend-fruck',
            origin: [0, springMassY, 0.35],
            dir: [0, Math.sign(fRestore), 0],
            length: Math.min(1.4, Math.abs(fRestore) * 0.08),
            accent: 'forceEl',
            label: '\\vec{F}_{\\text{rück}}',
            layer: 'forceVectors',
            formula: 'F_{\\text{rück}} = -D \\cdot y',
            magnitudeText: `${Math.abs(fRestore).toFixed(2).replace('.', ',')} N`,
            description: 'Hookesche Rückstellkraft der Feder: zeigt stets entgegen der Auslenkung y zur Ruhelage zurück.',
          });
        }
        if (Math.abs(v) > 0.08) {
          pendVectors.push({
            id: 'pend-v',
            origin: [0.52, springMassY, 0],
            dir: [0, Math.sign(v), 0],
            length: Math.min(1.3, Math.abs(v) * 0.26),
            accent: 'motion',
            label: '\\vec{v}',
            layer: 'kinematicVectors',
            formula: 'v(t) = y_{\\max} \\cdot \\omega \\cdot \\cos(\\omega t)',
            magnitudeText: `${v.toFixed(2).replace('.', ',')} m/s`,
            description: 'Momentangeschwindigkeit der Masse: maximal beim Nulldurchgang, 0 an den Umkehrpunkten.',
          });
        }
      } else {
        const thetaNow = Math.max(-1.5, Math.min(1.5, y));
        const len3d = Math.min(3.55, 1.45 + L * 0.78);
        const bxNow = Math.sin(thetaNow) * len3d;
        const byNow = 4.33 - Math.cos(thetaNow) * len3d;
        const fgMag = m * CONST.g;
        const vTang = L * v;
        const fsMag = m * (CONST.g * Math.cos(thetaNow) + (vTang * vTang) / Math.max(0.25, L));
        pendVectors.push(
          {
            id: 'pend-fg',
            origin: [bxNow, byNow, 0],
            dir: [0, -1, 0],
            length: 0.9,
            accent: 'neutral',
            label: '\\vec{F}_{\\text{G}}',
            layer: 'forceVectors',
            formula: 'F_{\\text{G}} = m \\cdot g',
            magnitudeText: `${fgMag.toFixed(2).replace('.', ',')} N`,
            description: 'Gewichtskraft am Fadenpendel — ihre Tangentialkomponente wirkt als Rückstellkraft.',
          },
          {
            id: 'pend-fs',
            origin: [bxNow, byNow, 0],
            dir: [-Math.sin(thetaNow), Math.cos(thetaNow), 0],
            length: Math.min(1.25, 0.9 * (fsMag / Math.max(0.1, fgMag))),
            accent: 'magnetic',
            label: '\\vec{F}_{\\text{S}}',
            layer: 'forceVectors',
            formula: 'F_{\\text{S}} = m g \\cos\\varphi + m \\frac{v^2}{l}',
            magnitudeText: `${fsMag.toFixed(2).replace('.', ',')} N`,
            description: 'Fadenkraft entlang des Fadens: zusammen mit der Gewichtskraft ergibt sie die resultierende Rückstellkraft.',
          },
          {
            id: 'pend-fruck',
            origin: [bxNow, byNow, 0.2],
            dir: [-Math.cos(thetaNow) * Math.sign(thetaNow || 1), -Math.sin(thetaNow) * Math.sign(thetaNow || 1), 0],
            length: Math.min(1.1, Math.abs(Math.sin(thetaNow)) * 1.4),
            accent: 'forceEl',
            label: '\\vec{F}_{\\text{rück}}',
            layer: 'forceVectors',
            formula: 'F_{\\text{rück}} = -m g \\sin\\varphi \\approx -\\frac{m g}{l} y',
            magnitudeText: `${(fgMag * Math.abs(Math.sin(thetaNow))).toFixed(2).replace('.', ',')} N`,
            description: 'Rückstellende Tangentialkomponente der Gewichtskraft (Kleinwinkelnäherung harmonisch).',
          }
        );
      }

      return {
        experimentId: 'wave-pendulum',
        time: t,
        bodies,
        vectors: pendVectors,
        trails: pendTrails,
        annotations: [
          { id: 'ann-pend-bob', position: [0, 2.5, 0], title: kind === 'spring' ? 'Schwingende Masse ($m$)' : 'Pendelkörper ($l$)', detail: kind === 'spring' ? '$T_{\\text{Feder}} = 2\\pi\\sqrt{m/D}$ — unabhängig von der Amplitude!' : '$T_{\\text{Faden}} = 2\\pi\\sqrt{l/g}$ — unabhängig von der Masse $m$!' },
          { id: 'ann-pend-phasor', position: [-3.2, 3.3, 0], title: 'Zeigerdiagramm (Kreisbewegung)', detail: 'Die vertikale Projektion eines gleichförmig rotierenden Zeigers liefert exakt $y(t) = y_{\\max} \\sin(\\omega t)$.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 3.0, 7.6], target: [-0.4, 2.2, 0] },
          { id: 'bob', label: 'Pendel Detail', position: [1.6, 2.3, 3.2], target: [0, 2.2, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Zeiger → Pendel', yAxis: '+y: Elongation (y)', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'phasorOsc',
          title: '2D-Zeigerdiagramm ↔ Harmonische Sinuswelle y(t) & v(t)',
          variant: 'pendulum',
          pendulum: {
            phaseRad: Math.atan2(y, v / Math.max(0.01, omega)),
            amp: A,
            omega,
            periodT,
            yNorm: y / Math.max(0.05, A),
          },
        },
        plot: {
          title: 'Harmonische Schwingung: Elongation y(t) & norm. Tempo v(t)/ω',
          xLabel: 't [s]',
          yLabel: 'y [m]',
          xMin: histY[0]?.[0] ?? 0,
          xMax: Math.max(4, t),
          yMin: -A * 1.3,
          yMax: A * 1.3,
          series: [
            { id: 'y', label: 'y(t)', accent: 'electric', points: histY },
            { id: 'v', label: 'v(t)/ω', accent: 'motion', points: histV },
          ],
          bars: [
            { label: 'E_kin [J]', value: eKin, max: eTot, accent: 'motion' },
            { label: 'E_pot/Spann [J]', value: ePot, max: eTot, accent: 'electric' },
          ],
        },
        derivativeCascade: {
          title: 'Harmonische Ableitungskaskade: y(t) → v(t) → a(t) (90° / 180° Phasenversatz)',
          xLabel: 'Zeit t [s]',
          xMin: histY[0]?.[0] ?? 0,
          xMax: Math.max(4, t),
          cursorX: t,
          channels: [
            { title: 'Elongation y(t) = y_max · sin(ωt)', yLabel: 'y [m]', yMin: -A * 1.25, yMax: A * 1.25, accent: 'electric', points: histY, currentValue: `${y.toFixed(2).replace('.', ',')} m` },
            { title: 'Geschwindigkeit v(t) = ẏ(t)', yLabel: 'v [m/s]', yMin: -A * omega * 1.25, yMax: A * omega * 1.25, accent: 'motion', points: histVReal, currentValue: `${v.toFixed(2).replace('.', ',')} m/s` },
            { title: 'Beschleunigung a(t) = ÿ(t) = −ω²·y(t)', yLabel: 'a [m/s²]', yMin: -A * omega * omega * 1.25, yMax: A * omega * omega * 1.25, accent: 'lorentz', points: histA, currentValue: `${(-omega * omega * y).toFixed(2).replace('.', ',')} m/s²` },
          ],
        },
        readouts: [
          {
            label: kind === 'string' && useExactSin ? '$T(\\varphi_0)$ vs. $T_0$' : 'Periodendauer $T$',
            value:
              kind === 'string' && useExactSin
                ? `${periodTExact.toFixed(3).replace('.', ',')} / ${periodT0.toFixed(3).replace('.', ',')}`
                : periodT.toFixed(3).replace('.', ','),
            unit: 's',
            accent: 'magnetic',
          },
          { label: 'Kreisfrequenz $\\omega_0$', value: omega.toFixed(2).replace('.', ','), unit: 'rad/s', accent: 'electric' },
          {
            label: kind === 'string' ? 'Winkel $\\varphi$' : 'Elongation $y$',
            value: kind === 'string' ? `${((y * 180) / Math.PI).toFixed(1).replace('.', ',')}` : y.toFixed(2).replace('.', ','),
            unit: kind === 'string' ? '°' : 'm',
            accent: 'electric',
          },
          { label: 'Gesamtenergie $E$', value: eTot.toFixed(3).replace('.', ','), unit: 'J', accent: 'forceEl' },
        ],
        causalStepIndex: Math.abs(y) < phi0 * 0.25 ? 2 : 1,
        statusText:
          kind === 'spring'
            ? `Federpendel (symplektisch): $T = 2\\pi\\sqrt{m/D} = ${periodT.toFixed(3).replace('.', ',')}\\,\\text{s}$${damping > 0 ? ` · Dämpfung $\\gamma = ${damping.toFixed(2).replace('.', ',')}\\,\\text{s}^{-1}$` : ''}`
            : useExactSin
              ? `Fadenpendel exakt ($\\ddot{\\varphi} = -\\frac{g}{l}\\sin\\varphi$, $\\varphi_0 = ${((phi0 * 180) / Math.PI).toFixed(0)}^\\circ$): $T(\\varphi_0) = ${periodTExact.toFixed(3).replace('.', ',')}\\,\\text{s}$ vs. Kleinwinkel $T_0 = ${periodT0.toFixed(3).replace('.', ',')}\\,\\text{s}$ ($+${periodShiftPct.toFixed(1).replace('.', ',')} %)`
              : `Fadenpendel Kleinwinkel ($\\sin\\varphi \\approx \\varphi$): $T_0 = 2\\pi\\sqrt{l/g} = ${periodT0.toFixed(3).replace('.', ',')}\\,\\text{s}$`,
        metrics: { periodT, periodT0, periodTExact, omega, eTot, eKin, ePot, damping },
      };
    },
  };
}

/** 2.2 Pohl'sches Rad (gedämpfte & erzwungene Schwingungen + Resonanzkurve) */
export function createPohlRuntime(): ExperimentRuntime {
  let t = 0;
  let phi = 0;
  let omegaDot = 0;

  return {
    reset() {
      t = 0;
      phi = 0.2;
      omegaDot = 0;
    },
    step(dt, params) {
      const f0 = 1.0; // eigenfrequency Hz
      const w0 = 2 * Math.PI * f0;
      const fDrive = num(params, 'driveFreq', 0.95);
      const wDrive = 2 * Math.PI * fDrive;
      const damp = num(params, 'damping', 0.25);

      const next = rk4Step(
        (tt, s) => [s[1], -2 * damp * w0 * s[1] - w0 * w0 * s[0] + 6.5 * Math.sin(wDrive * tt)],
        t,
        [phi, omegaDot],
        dt
      );
      t += dt;
      phi = Math.max(-2.6, Math.min(2.6, next[0]));
      omegaDot = next[1];
    },
    snapshot(params): ExperimentSnapshot {
      const f0 = 1.0;
      const fDrive = num(params, 'driveFreq', 0.95);
      const damp = num(params, 'damping', 0.25);

      // Analytical resonance amplitude curve A(f)
      const curve: Array<[number, number]> = [];
      for (let f = 0.2; f <= 2.0; f += 0.03) {
        const eta = f / f0;
        const amp = 1 / Math.sqrt(Math.pow(1 - eta * eta, 2) + Math.pow(2 * damp * eta, 2));
        curve.push([f, Math.min(4.5, amp)]);
      }
      const etaNow = fDrive / f0;
      const ampSteady = 1 / Math.sqrt(Math.pow(1 - etaNow * etaNow, 2) + Math.pow(2 * damp * etaNow, 2));
      const phaseDeg = (Math.atan2(2 * damp * etaNow, 1 - etaNow * etaNow) * 180) / Math.PI;

      const driveAng = 2 * Math.PI * fDrive * t;
      const crankX = -2.75 + Math.cos(driveAng) * 0.34;
      const crankY = 1.25 + Math.sin(driveAng) * 0.34;
      const bodies: SceneBody3D[] = [
        // Heavy bakelite laboratory bench & support stand flush at y = 0
        { id: 'pohl-base', kind: 'box', position: [-0.3, 0.08, 0], scale: [7.0, 0.16, 2.5], material: 'bakeliteDark', layer: 'apparatus' },
        ...buildLabStand('pohl-stand', 0, -0.45, 2.35, 0.36),
        { id: 'pohl-axle', kind: 'cylinder', position: [0, 2.2, -0.18], rotation: [Math.PI / 2, 0, 0], scale: [0.09, 0.72, 0.09], material: 'enamelSilver', layer: 'apparatus' },
        // Outer calibrated brass degree scale ring behind the copper resonance wheel
        { id: 'pohl-scale-ring', kind: 'torus', position: [0, 2.2, -0.18], scale: [1.65, 1.65, 0.045], material: 'brass', layer: 'measuring' },
        // Machined spoked copper resonance wheel + brass hub + central spiral restoring spring (spin around local Y after X=90°!)
        { id: 'wheel', kind: 'cylinder', position: [0, 2.2, 0], rotation: [Math.PI / 2, -phi, 0], scale: [1.4, 0.18, 1.4], material: 'brushedCopper', layer: 'apparatus', castShadow: true },
        { id: 'wheel-rim', kind: 'torus', position: [0, 2.2, 0], scale: [1.4, 1.4, 0.085], material: 'brass', layer: 'apparatus' },
        { id: 'wheel-hub', kind: 'cylinder', position: [0, 2.2, 0.12], rotation: [Math.PI / 2, 0, 0], scale: [0.22, 0.16, 0.22], material: 'brass', layer: 'apparatus' },
        { id: 'wheel-spring', kind: 'helix', position: [0, 2.2, 0.22], rotation: [Math.PI / 2, -phi, 0], scale: [0.32, 0.14, 0.32], material: 'enamelSilver', geo: { turns: 5, tubeRadius: 0.06 }, layer: 'apparatus' },
        { id: 'pointer', kind: 'box', position: [Math.sin(phi) * 0.85, 2.2 + Math.cos(phi) * 0.85, 0.15], rotation: [0, 0, -phi], scale: [0.09, 1.48, 0.06], material: 'glow:lorentz', layer: 'measuring' },
        // U-shaped electromagnetic eddy-current brake jaws with copper excitation coils + banana terminals!
        { id: 'brake-post', kind: 'box', position: [1.62, 1.12, 0], scale: [0.24, 1.92, 0.42], material: 'darkSteel', layer: 'apparatus' },
        { id: 'brake-yoke', kind: 'box', position: [1.62, 2.2, 0], scale: [0.36, 0.86, 0.86], material: 'ironCore', layer: 'apparatus' },
        { id: 'brake-jaw-f', kind: 'box', position: [1.34, 2.2, 0.3], scale: [0.58, 0.56, 0.22], material: 'enamelRed', layer: 'apparatus' },
        { id: 'brake-jaw-b', kind: 'box', position: [1.34, 2.2, -0.3], scale: [0.58, 0.56, 0.22], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'brake-coil', kind: 'helix', position: [1.62, 1.62, 0], scale: [0.24, 0.65, 0.24], material: 'brushedCopper', geo: { turns: 8, tubeRadius: 0.075 }, layer: 'apparatus' },
        ...buildBananaPost('pohl-bp-p', 2.25, 0.16, 0.6, 'pos'),
        ...buildBananaPost('pohl-bp-n', 2.25, 0.16, -0.6, 'neg'),
        // Eccentric variable-frequency exciter motor + crank pin + pushrod
        { id: 'motor-base', kind: 'box', position: [-2.75, 0.65, 0], scale: [0.95, 0.98, 0.9], material: 'darkSteel', layer: 'apparatus' },
        { id: 'motor', kind: 'cylinder', position: [-2.75, 1.25, 0.12], rotation: [Math.PI / 2, -driveAng, 0], scale: [0.46, 0.36, 0.46], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'motor-pin', kind: 'sphere', position: [crankX, crankY, 0.34], scale: [0.08, 0.08, 0.08], material: 'brass', layer: 'apparatus' },
      ];
      // 12 radial degree scale ticks around outer brass ring
      for (let d = 0; d < 12; d++) {
        const a = (d / 12) * Math.PI * 2;
        bodies.push({
          id: `pohl-tick-${d}`,
          kind: 'box',
          position: [Math.sin(a) * 1.65, 2.2 + Math.cos(a) * 1.65, -0.14],
          rotation: [0, 0, -a],
          scale: [0.028, d === 0 ? 0.18 : 0.1, 0.03],
          material: d === 0 ? 'enamelRed' : 'brass',
          layer: 'measuring',
        });
      }

      return {
        experimentId: 'wave-pohl',
        time: t,
        bodies,
        vectors: [
          {
            id: 'pohl-b',
            origin: [1.55, 2.2, 0.55],
            dir: [0, 0, -1],
            length: Math.max(0.25, damp * 1.4),
            accent: 'magnetic',
            label: '\\vec{B}_{\\text{Wirbel}}',
            layer: 'fieldVectors',
            formula: 'M_{\\text{Brems}} \\propto -\\delta \\cdot \\dot{\\varphi}',
            magnitudeText: `δ = ${damp.toFixed(2).replace('.', ',')}`,
            description: 'Magnetfeld der Wirbelstrombremse: induziert Wirbelströme im Kupferrad und dämpft die Resonanzspitze.',
          },
          {
            id: 'pohl-v',
            origin: [Math.sin(phi) * 1.35, 2.2 + Math.cos(phi) * 1.35, 0.25],
            dir: [Math.cos(phi) * Math.sign(omegaDot || 1), -Math.sin(phi) * Math.sign(omegaDot || 1), 0],
            length: Math.min(1.1, Math.abs(omegaDot) * 0.25),
            accent: 'motion',
            label: '\\vec{v}_{\\text{Rad}}',
            layer: 'kinematicVectors',
            formula: '\\Delta\\varphi = \\arctan\\left(\\frac{2\\delta \\eta}{1 - \\eta^2}\\right)',
            magnitudeText: `Δφ = ${phaseDeg.toFixed(0)}°`,
            description: 'Momentane Drehbewegung des Pohlschen Rades (bei Resonanz exakt 90° hinter dem Erreger).',
          },
        ],
        trails: [
          { id: 'pohl-rod', points: [[crankX, crankY, 0.34], [-0.28, 2.2, 0.26]], accent: 'electric' },
        ],
        annotations: [
          { id: 'ann-pohl-brake', position: [1.55, 2.8, 0], title: 'Wirbelstrombremse', detail: 'Stellt die geschwindigkeitsproportionale Dämpfung $\\delta$ über die Stromstärke ein.' },
          { id: 'ann-pohl-mot', position: [-2.8, 2.0, 0], title: 'Erregermotor ($f_{\\text{Erreger}}$)', detail: 'Bei $f_{\\text{Erreger}} = f_0$ tritt Resonanz mit Phasenverschiebung $\\Delta\\varphi = 90^\\circ$ auf.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.2, 2.8, 7.6], target: [-0.2, 2.1, 0] },
          { id: 'brake', label: 'Wirbelstrombremse', position: [2.2, 2.4, 3.2], target: [1.2, 2.2, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Erreger → Bremse', yAxis: '+y: Höhe', zAxis: '+z: Drehachse' },
        view2D: {
          kind: 'phasorOsc',
          title: '2D-Resonanz-Zeigerdiagramm (Erreger vs. Phasenversatz Δφ)',
          variant: 'pohl',
          pohl: {
            drivePhaseRad: driveAng,
            phaseLagRad: (phaseDeg * Math.PI) / 180,
            ampNorm: Math.min(1.15, ampSteady / 2.2),
            eta: etaNow,
            damp,
          },
        },
        statusBadge: Math.abs(etaNow - 1.0) < 0.08
          ? { label: 'Resonanz (f ≈ f₀ · Δφ ≈ 90°)', detail: 'Maximale Energieaufnahme', tone: 'ok' }
          : etaNow < 0.92
            ? { label: 'Unterkritisch (f < f₀)', detail: 'Nahezu gleichphasig mit Erreger', tone: 'neutral' }
            : { label: 'Überkritisch (f > f₀)', detail: 'Annähernd gegenphasig (→ 180°)', tone: 'warn' },
        plot: {
          title: 'Resonanzkurve A(f_Erreger) bei Dämpfung δ',
          xLabel: 'f_Erreger / f₀',
          yLabel: 'Amplitude A',
          xMin: 0.2,
          xMax: 2.0,
          yMin: 0,
          yMax: 4.6,
          cursorX: fDrive,
          series: [{ id: 'res', label: 'A(f)', accent: 'lorentz', points: curve }],
        },
        readouts: [
          { label: 'Erreger f / f₀', value: etaNow.toFixed(2), unit: '', accent: 'electric' },
          { label: 'Resonanz-Amp.', value: ampSteady.toFixed(2), unit: '×', accent: 'lorentz' },
          { label: 'Phasenversatz Δφ', value: phaseDeg.toFixed(0), unit: '°', accent: 'magnetic' },
          { label: 'Dämpfung δ', value: damp.toFixed(2), unit: '', accent: 'neutral' },
        ],
        causalStepIndex: Math.abs(etaNow - 1) < 0.08 ? 2 : 1,
        statusText: Math.abs(etaNow - 1) < 0.08 ? 'RESONANZ! Erregerfrequenz ≈ Eigenfrequenz f₀ (Δφ ≈ 90°)' : `Erzwungene Schwingung (Phasenversatz ${phaseDeg.toFixed(0)}°)`,
        metrics: { etaNow, ampSteady, phaseDeg },
      };
    },
  };
}

/** 2.3 EM-Schwingkreis (L-C) & Hertz'scher Dipol */
export function createEMOszillatorRuntime(): ExperimentRuntime {
  let t = 0;
  let Q = 1.0;
  let I = 0;
  let histQ: Array<[number, number]> = [];
  let histI: Array<[number, number]> = [];

  return {
    reset() {
      t = 0;
      Q = 1.0;
      I = 0;
      histQ = [[0, 1.0]];
      histI = [[0, 0]];
    },
    step(dt, params) {
      const lMh = num(params, 'inductance', 50); // mH
      const cUf = num(params, 'capacitance', 200); // uF
      const damp = num(params, 'damping', 0.04);
      const w0 = 1 / Math.sqrt(lMh * 1e-3 * (cUf * 1e-6)) * 0.025; // visual time scaling

      const next = rk4Step((_tt, s) => [s[1], -w0 * w0 * s[0] - damp * s[1]], t, [Q, I], dt);
      t += dt;
      Q = next[0];
      I = next[1];

      histQ.push([t, Q]);
      histI.push([t, I / Math.max(0.5, w0)]);
      if (histQ.length > 220) {
        histQ.shift();
        histI.shift();
      }
    },
    snapshot(params): ExperimentSnapshot {
      const lMh = num(params, 'inductance', 50);
      const cUf = num(params, 'capacitance', 200);
      const lH = lMh * 1e-3;
      const cF = cUf * 1e-6;
      const periodMs = 2 * Math.PI * Math.sqrt(lH * cF) * 1000;
      const freqHz = 1000 / periodMs;

      const eEl = Q * Q;
      const w0 = 1 / Math.sqrt(lH * cF) * 0.025;
      const eMag = (I / w0) * (I / w0);
      const eMax = Math.max(0.2, eEl + eMag);

      const eElFrac = Math.min(1, eEl / eMax);
      const eMagFrac = Math.min(1, eMag / eMax);

      const bodies: SceneBody3D[] = [
        // Bakelite breadboard base + ceramic insulating standoffs + copper busbars
        { id: 'lc-base', kind: 'box', position: [0.1, 0.08, 0], scale: [6.8, 0.16, 2.8], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'lc-iso-c1', kind: 'cylinder', position: [-2.4, 0.48, 0], scale: [0.1, 0.64, 0.1], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'lc-iso-c2', kind: 'cylinder', position: [-1.4, 0.48, 0], scale: [0.1, 0.64, 0.1], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'lc-iso-l', kind: 'cylinder', position: [2.1, 0.46, 0], scale: [0.76, 0.6, 0.76], material: 'darkSteel', layer: 'apparatus' },
        // Connecting copper top & bottom circuit busbars between C and L
        { id: 'lc-bus-top', kind: 'box', position: [0.1, 2.88, 0], scale: [4.6, 0.07, 0.08], material: 'brushedCopper', layer: 'apparatus' },
        { id: 'lc-bus-bot', kind: 'box', position: [0.1, 0.56, 0], scale: [4.6, 0.07, 0.08], material: 'brushedCopper', layer: 'apparatus' },
        // Capacitor plates (left) with bounded oscillating E-field glow
        { id: 'cP', kind: 'box', position: [-2.4, 1.8, 0], scale: [0.16, 2.0, 1.5], material: Q >= 0 ? 'accent:positive' : 'accent:electron', layer: 'apparatus' },
        { id: 'cN', kind: 'box', position: [-1.4, 1.8, 0], scale: [0.16, 2.0, 1.5], material: Q >= 0 ? 'accent:electron' : 'accent:positive', layer: 'apparatus' },
        { id: 'cField', kind: 'box', position: [-1.9, 1.8, 0], scale: [0.72, Math.max(0.1, Math.sqrt(eElFrac) * 1.85), 1.25], material: 'translucent:electric', layer: 'fieldVectors' },
        // Inductor coil (right) with bounded oscillating B-field core (never clips floor!)
        { id: 'bField', kind: 'cylinder', position: [2.1, 1.8, 0], scale: [0.54, Math.max(0.12, Math.sqrt(eMagFrac) * 2.05), 0.54], material: 'glow:magnetic', layer: 'fieldVectors' },
      ];
      for (let k = 0; k < 5; k++) {
        bodies.push({
          id: `coil_${k}`,
          kind: 'torus',
          position: [2.1, 0.96 + k * 0.42, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [0.86, 0.86, 0.86],
          material: 'brushedCopper',
          layer: 'apparatus',
        });
      }
      // Expanding Hertzian dipole radiation rings centered cleanly above bench
      for (let r = 0; r < 3; r++) {
        const rad = 1.4 + ((t * 1.8 + r * 1.8) % 5.0);
        bodies.push({
          id: `hertz_${r}`,
          kind: 'torus',
          position: [0, 2.4, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [rad, rad, 0.28],
          material: 'translucent:electric',
          layer: 'micro',
        });
      }

      const lcVectors: Vector3D[] = [];
      if (Math.abs(Q) > 0.08) {
        lcVectors.push({
          id: 'lc-e',
          origin: [-1.9, 1.8, 0.85],
          dir: [Q >= 0 ? 1 : -1, 0, 0],
          length: Math.max(0.25, Math.abs(Q) * 0.82),
          accent: 'electric',
          label: '\\vec{E}(t)',
          layer: 'fieldVectors',
          formula: 'E_{\\text{el}} = \\frac{1}{2} \\frac{Q^2}{C}',
          magnitudeText: `${Math.round((eEl / eMax) * 100)} % Energie`,
          description: 'Elektrisches Feld im Kondensator — maximal, wenn der Strom I = 0 ist.',
        });
      }
      if (Math.sqrt(eMag) > 0.08) {
        lcVectors.push({
          id: 'lc-b',
          origin: [2.1, 1.8 - Math.sign(I || 1) * 0.65, 0.92],
          dir: [0, Math.sign(I || 1), 0],
          length: Math.min(1.6, Math.max(0.25, Math.sqrt(eMag) * 1.25)),
          accent: 'magnetic',
          label: '\\vec{B}(t)',
          layer: 'fieldVectors',
          formula: 'E_{\\text{mag}} = \\frac{1}{2} L I^2',
          magnitudeText: `${Math.round((eMag / eMax) * 100)} % Energie`,
          description: 'Magnetisches Feld in der Spule — genau 90° phasenverschoben zum E-Feld!',
        });
      }

      return {
        experimentId: 'wave-oscillator',
        time: t,
        bodies,
        vectors: lcVectors,
        trails: [],
        annotations: [
          { id: 'ann-lc-c', position: [-1.9, 3.0, 0], title: 'Kondensator ($C$)', detail: 'Speichert elektrische Feldenergie $E_{\\text{el}} = \\frac{1}{2} C U^2$.' },
          { id: 'ann-lc-l', position: [2.1, 3.1, 0], title: 'Induktionsspule ($L$)', detail: 'Speichert magnetische Feldenergie $E_{\\text{mag}} = \\frac{1}{2} L I^2$; bestimmt mit $C$ die Thomson-Periode $T = 2\\pi\\sqrt{LC}$.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.3, 3.4, 7.6], target: [0, 1.8, 0] },
          { id: 'coil', label: 'Spule & B-Feld', position: [2.8, 2.2, 3.4], target: [2.1, 1.8, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Kondensator → Spule', yAxis: '+y: Spulenachse (B)', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'schematic',
          title: '2D-DIN-Schaltplan (LC-Schwingkreis, Thomson-Schwingung)',
          voltageV: 10,
          resistanceOhm: 0,
          capacitanceMf: cUf * 1e-3,
          inductanceH: lH,
          switchClosed: true,
          hasC: true,
          hasL: true,
          hasMillikan: false,
          hasHall: false,
          uCap: Q * 10,
          iLoop: Math.abs(I),
          bMt: Math.sqrt(eMag) * 100,
        },
        plot: {
          title: 'EM-Schwingkreis: Q(t) [E-Feld] ↔ I(t) [B-Feld]',
          xLabel: 't',
          yLabel: 'Q / I norm.',
          xMin: histQ[0]?.[0] ?? 0,
          xMax: Math.max(5, t),
          yMin: -1.3,
          yMax: 1.3,
          series: [
            { id: 'q', label: 'Ladung Q(t)', accent: 'electric', points: histQ },
            { id: 'i', label: 'Strom I(t)', accent: 'magnetic', points: histI },
          ],
          bars: [
            { label: 'E_el (C)', value: eEl, max: eMax, accent: 'electric' },
            { label: 'E_mag (L)', value: eMag, max: eMax, accent: 'magnetic' },
          ],
        },
        readouts: [
          { label: 'Thomson T = 2π√(LC)', value: periodMs.toFixed(2), unit: 'ms', accent: 'electric' },
          { label: 'Frequenz f₀', value: freqHz.toFixed(1), unit: 'Hz', accent: 'magnetic' },
          { label: 'E_el Anteil', value: `${Math.round((eEl / eMax) * 100)}`, unit: '%', accent: 'electric' },
          { label: 'E_mag Anteil', value: `${Math.round((eMag / eMax) * 100)}`, unit: '%', accent: 'magnetic' },
        ],
        causalStepIndex: eMag > eEl ? 2 : 1,
        statusText: 'Periodische Energieumwandlung: E_el (Kondensator) ↔ E_mag (Spule), Phasenversatz 90°',
        metrics: { periodMs, freqHz, eEl, eMag },
      };
    },
  };
}

/** 2.4 3D-Wellenwanne (Zweiquelleninterferenz, Beugung & Brechung) */
export function createRippleTankRuntime(): ExperimentRuntime {
  let t = 0;
  let lastSplash: { x: number; y: number } | null = null;

  return {
    reset() {
      t = 0;
      lastSplash = null;
    },
    step(dt) {
      t += dt;
    },
    onPointer2D(ev) {
      if (ev.type === 'down' || (ev.type === 'move' && ev.dragging)) {
        lastSplash = { x: ev.normX, y: ev.normY };
      }
      return undefined;
    },
    snapshot(params): ExperimentSnapshot {
      const wavelength = num(params, 'wavelength', 1.4);
      const slitDist = num(params, 'slitDist', 2.8);
      const freq = num(params, 'freq', 1.5);
      const phaseDeg = num(params, 'phaseDeg', 0);
      const damping = num(params, 'damping', 0);
      const mode = str(params, 'waveMode', 'twoSource'); // 'twoSource' | 'singleSlit' | 'doubleSlit' | 'refraction' | 'parabolic'
      const refMedium = str(params, 'refractiveMedium', 'shallow');
      const nMap: Record<string, { n: number; label: string }> = {
        shallow: { n: 1.72, label: 'Flachwasser (c₂/c₁ = 0,58)' },
        water: { n: 1.33, label: 'Luft → Wasser (n = 1,33)' },
        glass: { n: 1.52, label: 'Luft → Kronglas (n = 1,52)' },
        diamond: { n: 2.42, label: 'Luft → Diamant (n = 2,42)' },
      };
      const refInfo = nMap[refMedium] ?? nMap.shallow;

      const gridX = 36;
      const gridZ = 36;
      const width = 9.0;
      const depth = 9.0;
      const heights = new Array<number>(gridX * gridZ);
      const k = (2 * Math.PI) / wavelength;
      const omega = 2 * Math.PI * freq;

      const s1x = mode === 'twoSource' ? -slitDist / 2 : 0;
      const s2x = slitDist / 2;
      const sz = -3.2;

      for (let iz = 0; iz < gridZ; iz++) {
        const z = (iz / (gridZ - 1) - 0.5) * depth;
        for (let ix = 0; ix < gridX; ix++) {
          const x = (ix / (gridX - 1) - 0.5) * width;
          let hVal = 0;
          if (mode === 'refraction') {
            // Exact Snell's law (c2 / c1 = 1 / n => k2 = n * k1) with strict phase continuity at x0 = 0.2!
            const x0 = 0.2;
            const cRatio = 1 / refInfo.n;
            const a1 = 0.48;
            const sinA1 = Math.sin(a1);
            const cosA1 = Math.cos(a1);
            const k2 = k / cRatio;
            const sinA2 = cRatio * sinA1;
            const cosA2 = Math.sqrt(Math.max(0.01, 1 - sinA2 * sinA2));
            const phase =
              x <= x0
                ? k * (x * cosA1 + z * sinA1) - omega * t
                : k * x0 * cosA1 + k2 * (x - x0) * cosA2 + k * z * sinA1 - omega * t;
            hVal = Math.sin(phase) * 0.26;
          } else if (mode === 'twoSource') {
            const r1 = Math.max(0.35, Math.hypot(x - s1x, z - sz));
            const r2 = Math.max(0.35, Math.hypot(x - s2x, z - sz));
            hVal =
              (Math.sin(k * r1 - omega * t) / Math.sqrt(r1) +
                Math.sin(k * r2 - omega * t) / Math.sqrt(r2)) *
              0.42;
          } else {
            // Huygens sum of 5 elementary wavelets across slit width
            for (let m = -2; m <= 2; m++) {
              const ex = (m / 2) * (slitDist * 0.45);
              const r = Math.max(0.35, Math.hypot(x - ex, z - sz));
              hVal += (Math.sin(k * r - omega * t) / Math.sqrt(r)) * 0.17;
            }
          }
          heights[iz * gridX + ix] = hVal;
        }
      }

      // Intensity profile along far edge z = +4.0
      const profile: Array<[number, number]> = [];
      for (let ix = 0; ix < gridX; ix++) {
        const x = (ix / (gridX - 1) - 0.5) * width;
        const r1 = Math.hypot(x - s1x, 4.0 - sz);
        const r2 = Math.hypot(x - s2x, 4.0 - sz);
        const deltaS = Math.abs(r1 - r2);
        const amp = mode === 'twoSource' ? Math.pow(Math.cos((Math.PI * deltaS) / wavelength), 2) : Math.pow(Math.sin(Math.PI * slitDist * 0.4 * (x / 7.5) / wavelength + 1e-6) / (Math.PI * slitDist * 0.4 * (x / 7.5) / wavelength + 1e-6), 2);
        profile.push([x, amp]);
      }

      const bodies: SceneBody3D[] = [
        // Anodized aluminum ripple tank perimeter frame flush on y = 0 + glass bottom basin
        { id: 'rip-floor', kind: 'box', position: [0, 0.08, 0], scale: [9.4, 0.16, 9.4], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'rip-wall-l', kind: 'box', position: [-4.65, 0.56, 0], scale: [0.18, 0.96, 9.48], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'rip-wall-r', kind: 'box', position: [4.65, 0.56, 0], scale: [0.18, 0.96, 9.48], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'rip-wall-b', kind: 'box', position: [0, 0.56, -4.65], scale: [9.14, 0.96, 0.18], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'rip-wall-f', kind: 'box', position: [0, 0.56, 4.65], scale: [9.14, 0.96, 0.18], material: 'brushedAlu', layer: 'apparatus' },
        // Overhead wave-exciter bridge across rear of tank
        { id: 'rip-bridge', kind: 'box', position: [0, 1.56, sz], scale: [9.3, 0.12, 0.24], material: 'darkSteel', layer: 'apparatus' },
      ];
      if (mode === 'twoSource') {
        bodies.push(
          { id: 'src1-rod', kind: 'cylinder', position: [s1x, 1.24, sz], scale: [0.055, 0.62, 0.055], material: 'brass', layer: 'apparatus' },
          { id: 'src2-rod', kind: 'cylinder', position: [s2x, 1.24, sz], scale: [0.055, 0.62, 0.055], material: 'brass', layer: 'apparatus' },
          { id: 'src1', kind: 'sphere', position: [s1x, 0.9, sz], scale: [0.24, 0.24, 0.24], material: 'glow:magnetic', layer: 'apparatus' },
          { id: 'src2', kind: 'sphere', position: [s2x, 0.9, sz], scale: [0.24, 0.24, 0.24], material: 'glow:magnetic', layer: 'apparatus' }
        );
      } else if (mode === 'refraction') {
        bodies.push(
          { id: 'ref-slab', kind: 'box', position: [2.35, 0.36, 0], scale: [4.3, 0.36, 8.8], material: 'dielectricGlass', layer: 'housing' },
          { id: 'ref-edge', kind: 'box', position: [0.2, 0.68, 0], scale: [0.06, 0.22, 8.8], material: 'brass', layer: 'measuring' }
        );
      } else {
        bodies.push(
          { id: 'wallL', kind: 'box', position: [-3.1 - slitDist * 0.2, 0.72, sz], scale: [3.6, 0.72, 0.22], material: 'darkSteel', layer: 'apparatus' },
          { id: 'wallR', kind: 'box', position: [3.1 + slitDist * 0.2, 0.72, sz], scale: [3.6, 0.72, 0.22], material: 'darkSteel', layer: 'apparatus' }
        );
      }

      // Snell's law diagnostics when in refraction mode!
      const alpha1Rad = 0.48;
      const alpha1Deg = (alpha1Rad * 180) / Math.PI;
      const sinBeta2 = Math.min(0.999, Math.sin(alpha1Rad) / refInfo.n);
      const beta2Deg = (Math.asin(sinBeta2) * 180) / Math.PI;
      const snellCurve: Array<[number, number]> = [];
      for (let aDeg = 0; aDeg <= 85; aDeg += 2.5) {
        const sB = Math.min(0.999, Math.sin((aDeg * Math.PI) / 180) / refInfo.n);
        snellCurve.push([aDeg, (Math.asin(sB) * 180) / Math.PI]);
      }

      return {
        experimentId: 'wave-ripple',
        time: t,
        bodies,
        vectors: [
          {
            id: 'rip-c',
            origin: [0, 1.45, -1.6],
            dir: [0, 0, 1],
            length: 1.4,
            accent: 'motion',
            label: '\\vec{c}',
            layer: 'kinematicVectors',
            formula: 'c = \\lambda \\cdot f',
            magnitudeText: `${(wavelength * freq).toFixed(2).replace('.', ',')} cm/s`,
            description: 'Ausbreitungsrichtung der Wasserwellenfronten (senkrecht zu den Wellenbergen).',
          },
        ],
        trails: [],
        annotations: [
          { id: 'ann-rip-src', position: [0, 1.45, sz], title: mode === 'refraction' ? `Grenzfläche (n = ${refInfo.n.toFixed(2).replace('.', ',')})` : mode === 'twoSource' ? 'Kohärente Erreger' : 'Beugungsspalt / Hindernis', detail: mode === 'refraction' ? 'Beim Übergang ins flachere/dichtere Medium sinkt $c_2 = c_1 / n$ und $\\lambda_2 = \\lambda_1 / n$, während $f$ konstant bleibt!' : 'Nach Huygens ist jeder Punkt einer Wellenfront Ausgangspunkt neuer Elementarwellen.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0, 6.2, 6.8], target: [0, 0.7, 0] },
          { id: 'top', label: 'Draufsicht', position: [0, 9.2, 0.01], target: [0, 0.7, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Schirmposition', yAxis: '+y: Wellenamplitude', zAxis: '+z: Ausbreitung (c)' },
        waveSurface: { gridX, gridZ, width, depth, heights, yOffset: 0.7 },
        view2D: {
          kind: 'waveTopDown',
          title: '2D-Wellenwanne (Draufsicht)',
          gridX,
          gridZ,
          heights,
          modeLabel: mode === 'refraction' ? 'Brechung (Snellius)' : mode === 'twoSource' ? 'Zweiquellen-Interferenz' : 'Spaltbeugung (Huygens)',
          wavelength,
          hasRefractionStep: mode === 'refraction',
          phaseRad: (phaseDeg * Math.PI) / 180,
          damping,
          modeOverride: mode === 'parabolic' ? 'parabolic' : mode === 'doubleSlit' ? 'doubleSlit' : undefined,
          splash: lastSplash,
        },
        plot: mode === 'refraction'
          ? {
              title: `Snellius-Brechungsgesetz: β(α) = arcsin(sin α / n) · n = ${refInfo.n.toFixed(2).replace('.', ',')}`,
              xLabel: 'Einfallswinkel α [°]',
              yLabel: 'Brechungswinkel β [°]',
              xMin: 0,
              xMax: 85,
              yMin: 0,
              yMax: 75,
              cursorX: alpha1Deg,
              series: [{ id: 'snell', label: 'Brechungswinkel β(α)', accent: 'magnetic', points: snellCurve }],
            }
          : {
              title: 'Interferenz-Intensität I(x) am oberen Rand (Δs = k·λ)',
              xLabel: 'Position x',
              yLabel: 'I / I₀',
              xMin: -4.5,
              xMax: 4.5,
              yMin: 0,
              yMax: 1.15,
              series: [{ id: 'int', label: 'Intensität I(x)', accent: 'magnetic', points: profile }],
            },
        readouts: mode === 'refraction'
          ? [
              { label: 'Brechzahl $n = c_1/c_2$', value: refInfo.n.toFixed(2).replace('.', ','), unit: '', accent: 'electric' },
              { label: 'Winkel $\\alpha \\to \\beta$', value: `${alpha1Deg.toFixed(1).replace('.', ',')}° → ${beta2Deg.toFixed(1).replace('.', ',')}°`, unit: '', accent: 'magnetic' },
              { label: '$\\lambda_1 \\to \\lambda_2$', value: `${wavelength.toFixed(2).replace('.', ',')} → ${(wavelength / refInfo.n).toFixed(2).replace('.', ',')}`, unit: 'cm', accent: 'motion' },
              { label: 'Tempo $c_2 / c_1$', value: (1 / refInfo.n).toFixed(2).replace('.', ','), unit: '', accent: 'forceEl' },
            ]
          : [
              { label: 'Wellenlänge $\\lambda$', value: wavelength.toFixed(2), unit: 'cm', accent: 'magnetic' },
              { label: 'Abstand $d$', value: slitDist.toFixed(2), unit: 'cm', accent: 'electric' },
              { label: 'Tempo $c = \\lambda\\cdot f$', value: (wavelength * freq).toFixed(2), unit: 'cm/s', accent: 'motion' },
              { label: 'Max. Ordnung $k$', value: String(Math.floor(slitDist / wavelength)), unit: '', accent: 'forceEl' },
            ],
        causalStepIndex: 2,
        statusText:
          mode === 'refraction'
            ? `Snellius-Brechung ($n = ${refInfo.n.toFixed(2).replace('.', ',')}$): $\\frac{\\sin\\alpha}{\\sin\\beta} = \\frac{c_1}{c_2} = \\frac{\\lambda_1}{\\lambda_2} = n$ ($${alpha1Deg.toFixed(1).replace('.', ',')}^\\circ \\to ${beta2Deg.toFixed(1).replace('.', ',')}^\\circ$).`
            : 'Huygens & Überlagerung: Konstruktive Maxima bei $\\Delta s = k\\cdot\\lambda$, Minima bei $\\Delta s = (k - \\tfrac{1}{2})\\cdot\\lambda$.',
        metrics: { wavelength, slitDist, maxOrder: Math.floor(slitDist / wavelength), nRef: refInfo.n, beta2Deg },
      };
    },
  };
}

/** 2.5 Stehende Seilwelle & Polarisation (Gesetz von Malus) */
export function createStandingPolRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const harmonic = Math.round(num(params, 'harmonic', 3));
      const polAngleDeg = num(params, 'polAngle', 35);
      const rad = (polAngleDeg * Math.PI) / 180;
      const malus = Math.cos(rad) * Math.cos(rad);

      const ropePts: Vec3[] = [];
      for (let i = 0; i <= 60; i++) {
        const u = i / 60;
        const x = -4.0 + u * 8.0;
        const y = 2.0 + Math.sin(harmonic * Math.PI * u) * Math.cos(t * 5.0) * 1.1;
        ropePts.push([x, y, 0]);
      }

      const malusCurve: Array<[number, number]> = [];
      for (let a = 0; a <= 180; a += 4) {
        const r = (a * Math.PI) / 180;
        malusCurve.push([a, Math.cos(r) * Math.cos(r)]);
      }

      const bodies: SceneBody3D[] = [
        // Heavy bench pedestals + electromechanical string vibrator (left) + tension pulley & hanging mass (right)
        { id: 'st-bench-l', kind: 'box', position: [-4.0, 0.08, 0], scale: [1.1, 0.16, 1.1], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'st-bench-r', kind: 'box', position: [4.0, 0.08, 0], scale: [1.1, 0.16, 1.1], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'st-vib-box', kind: 'box', position: [-4.0, 0.72, 0], scale: [0.76, 1.12, 0.68], material: 'darkSteel', layer: 'apparatus' },
        { id: 'postL', kind: 'cylinder', position: [-4.0, 1.65, 0], scale: [0.1, 0.82, 0.1], material: 'brass', layer: 'apparatus' },
        { id: 'postR', kind: 'cylinder', position: [4.0, 1.12, 0], scale: [0.14, 1.92, 0.14], material: 'darkSteel', layer: 'apparatus' },
        { id: 'st-pulley', kind: 'cylinder', position: [4.0, 2.0, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.22, 0.12, 0.22], material: 'brass', layer: 'apparatus' },
        { id: 'st-weight', kind: 'cylinder', position: [4.32, 1.05, 0], scale: [0.22, 0.42, 0.22], material: 'brushedCopper', layer: 'apparatus' },
        // Optical rail for Malus polarizers in foreground (z = 2.1) with precision brass goniometer mounts & detector
        { id: 'pol-rail', kind: 'box', position: [0.8, 0.08, 2.1], scale: [6.4, 0.16, 0.72], material: 'bakeliteDark', layer: 'apparatus' },
        ...buildLabStand('pol-st-1', -1.4, 2.1, 0.62, 0.24),
        ...buildLabStand('pol-st-2', 1.4, 2.1, 0.62, 0.24),
        ...buildLabStand('pol-st-det', 3.2, 2.1, 1.25, 0.24),
        { id: 'pol1-ring', kind: 'torus', position: [-1.4, 1.6, 2.1], rotation: [0, Math.PI / 2, 0], scale: [1.05, 1.05, 0.06], material: 'brass', layer: 'apparatus' },
        { id: 'pol1', kind: 'cylinder', position: [-1.4, 1.6, 2.1], rotation: [0, 0, Math.PI / 2], scale: [1.0, 0.07, 1.0], material: 'translucent:magnetic', layer: 'housing' },
        { id: 'pol2-ring', kind: 'torus', position: [1.4, 1.6, 2.1], rotation: [0, Math.PI / 2, 0], scale: [1.05, 1.05, 0.06], material: 'brass', layer: 'apparatus' },
        { id: 'pol2', kind: 'cylinder', position: [1.4, 1.6, 2.1], rotation: [rad, 0, Math.PI / 2], scale: [1.0, 0.07, 1.0], material: 'translucent:electric', layer: 'housing' },
        { id: 'pol2-axis', kind: 'box', position: [1.4, 1.6, 2.1], rotation: [rad, 0, 0], scale: [0.04, 1.95, 0.04], material: 'enamelRed', layer: 'measuring' },
        { id: 'pol-det-box', kind: 'box', position: [3.42, 1.6, 2.1], scale: [0.46, 0.72, 0.68], material: 'darkSteel', layer: 'apparatus' },
        { id: 'polOut', kind: 'sphere', position: [3.16, 1.6, 2.1], scale: [0.16 + malus * 0.32, 0.16 + malus * 0.32, 0.16 + malus * 0.32], material: 'glow:electric', layer: 'apparatus' },
      ];
      // Nodes along standing wave
      for (let n = 0; n <= harmonic; n++) {
        bodies.push({
          id: `node_${n}`,
          kind: 'sphere',
          position: [-4.0 + (n / harmonic) * 8.0, 2.0, 0],
          scale: [0.18, 0.18, 0.18],
          material: 'glow:lorentz',
        });
      }

      return {
        experimentId: 'wave-standing-pol',
        time: t,
        bodies,
        vectors: [
          {
            id: 'pol-e1',
            origin: [-0.2, 1.6, 2.1],
            dir: [0, 1, 0],
            length: 0.9,
            accent: 'magnetic',
            label: '\\vec{E}_1',
            layer: 'fieldVectors',
            formula: 'I(\\alpha) = I_0 \\cdot \\cos^2(\\alpha)',
            magnitudeText: '100 % (linear)',
            description: 'Linear polarisierter E-Feld-Vektor hinter dem ersten Polfilter.',
          },
          {
            id: 'pol-e2',
            origin: [2.2, 1.6, 2.1],
            dir: [0, Math.cos(rad), Math.sin(rad)],
            length: Math.max(0.08, Math.abs(Math.cos(rad)) * 0.9),
            accent: 'electric',
            label: '\\vec{E}_2',
            layer: 'fieldVectors',
            formula: 'E_2 = E_1 \\cdot \\cos(\\alpha)',
            magnitudeText: `${(malus * 100).toFixed(1).replace('.', ',')} % I₀`,
            description: 'Durchgelassene E-Feld-Komponente hinter dem um α gedrehten Analysator (Gesetz von Malus).',
          },
        ],
        trails: [{ id: 'rope', points: ropePts, accent: 'magnetic' }],
        annotations: [
          { id: 'ann-stand', position: [0, 3.2, 0], title: `Stehende Welle (${harmonic}. Harmonische)`, detail: 'Rote Punkte sind feste Schwingungsknoten ($y=0$); dazwischen liegen die Bäuche im Abstand $\\lambda/2$.' },
          { id: 'ann-pol', position: [1.4, 2.7, 2.1], title: `Analysator ($\\alpha = ${polAngleDeg.toFixed(0)}^\\circ$)`, detail: 'Transversalwellen lassen sich polarisieren: bei $\\alpha = 90^\\circ$ vollständige Auslöschung.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 3.0, 8.2], target: [0, 1.9, 0.8] },
          { id: 'pol', label: 'Polfilter (Malus)', position: [0.8, 2.2, 5.2], target: [0.8, 1.6, 2.1] },
        ],
        coordinateLegend: { xAxis: '+x: Ausbreitung', yAxis: '+y: Elongation / E-Feld', zAxis: '+z: Pol-Ebene' },
        plot: {
          title: 'Gesetz von Malus: Transmissions-Intensität I(α) = I₀·cos²(α)',
          xLabel: 'Filterwinkel α [°]',
          yLabel: 'I / I₀',
          xMin: 0,
          xMax: 180,
          yMin: 0,
          yMax: 1.1,
          cursorX: polAngleDeg,
          series: [{ id: 'malus', label: 'cos²(α)', accent: 'electric', points: malusCurve }],
        },
        readouts: [
          { label: 'Harmonische $k$', value: String(harmonic), unit: harmonic === 1 ? '(1 Bauch)' : `(${harmonic} Bäuche)`, accent: 'magnetic' },
          { label: 'Knotenanzahl', value: String(harmonic + 1), unit: '', accent: 'lorentz' },
          { label: 'Polfilter $\\alpha$', value: `${polAngleDeg.toFixed(0)}`, unit: '°', accent: 'electric' },
          { label: 'Malus $I / I_0$', value: `${(malus * 100).toFixed(1)}`, unit: '%', accent: 'forceEl' },
        ],
        causalStepIndex: polAngleDeg > 80 && polAngleDeg < 100 ? 3 : 2,
        statusText: `Stehende Welle (${harmonic === 1 ? '1 Bauch' : `${harmonic} Bäuche`}) + Malus: Bei 90° gekreuzten Polfiltern wird $I = 0$!`,
        metrics: { harmonic, malus },
      };
    },
  };
}

/** 2.6 Laser-Optikbank (Einzelspalt, Doppelspalt, Optisches Gitter) & Michelson-Interferometer */
export function createOpticsRuntime(variant: 'slit' | 'michelson'): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const lambdaNm = num(params, 'wavelengthNm', 532);

      if (variant === 'michelson') {
        const deltaUm = num(params, 'mirrorShiftUm', 0.4); // um
        const cuvetteN = num(params, 'cuvetteN', 1.0); // Klausur-Sonderfall: Glasküvette / Gaszelle im Arm!
        const cuvetteLenUm = 12.0; // scaled optical thickness for clear fringe sweep
        const lambdaUm = lambdaNm * 1e-3;
        const deltaS = 2 * deltaUm + 2 * cuvetteLenUm * Math.max(0, cuvetteN - 1.0);
        const ringsShifted = deltaS / lambdaUm;
        const centerIntensity = Math.pow(Math.cos((Math.PI * deltaS) / lambdaUm), 2);

        const curve: Array<[number, number]> = [];
        for (let r = 0; r <= 3.0; r += 0.06) {
          const phase = (Math.PI * (deltaS + r * r * 0.25)) / lambdaUm;
          curve.push([r, Math.pow(Math.cos(phase), 2)]);
        }

        const bodies: SceneBody3D[] = [
          // Optical breadboard table flush at y = 0
          { id: 'mic-table', kind: 'box', position: [0, 0.1, 0], scale: [8.6, 0.2, 7.2], material: 'bakeliteDark' },
          ...buildLabStand('mic-l-st', -3.6, 0, 1.32, 0.26),
          ...buildLabStand('mic-bs-st', 0, 0, 0.9, 0.26),
          ...buildLabStand('mic-m1-st', 0, -2.9, 0.9, 0.26),
          ...buildLabStand('mic-m2-st', 2.8 + deltaUm * 0.12, 0, 0.9, 0.26),
          { id: 'laser', kind: 'cylinder', position: [-3.6, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [0.24, 1.3, 0.24], material: 'darkSteel' },
          { id: 'splitter', kind: 'box', position: [0, 1.5, 0], rotation: [0, Math.PI / 4, 0], scale: [1.3, 1.15, 0.08], material: 'labGlass' },
          { id: 'mFixed', kind: 'box', position: [0, 1.5, -2.9], scale: [1.25, 1.15, 0.14], material: 'enamelSilver' },
          { id: 'mMove', kind: 'box', position: [2.8 + deltaUm * 0.12, 1.5, 0], rotation: [0, Math.PI / 2, 0], scale: [1.25, 1.15, 0.14], material: 'brushedCopper' },
          { id: 'det', kind: 'cylinder', position: [0, 1.5, 2.95], rotation: [Math.PI / 2, 0, 0], scale: [1.5, 0.12, 1.5], material: 'matteObsidian' },
          { id: 'ring0', kind: 'sphere', position: [0, 1.5, 2.84], scale: [0.35 + centerIntensity * 0.42, 0.35 + centerIntensity * 0.42, 0.06], material: 'glow:electric', spectralNm: lambdaNm },
        ];
        if (cuvetteN > 1.005) {
          bodies.push({
            id: 'mic-cuvette',
            kind: 'box',
            position: [0, 1.5, -1.45],
            scale: [0.85, 0.95, 0.72],
            material: 'dielectricGlass',
          });
        }

        const trails: Trail3D[] = [
          { id: 'arm1', points: [[-2.95, 1.5, 0], [0, 1.5, 0], [0, 1.5, -2.82], [0, 1.5, 2.84]], accent: 'electric', spectralNm: lambdaNm },
          { id: 'arm2', points: [[0, 1.5, 0], [2.72 + deltaUm * 0.12, 1.5, 0], [0, 1.5, 0]], accent: 'electric', spectralNm: lambdaNm },
        ];

        return {
          experimentId: 'wave-michelson',
          time: t,
          bodies,
          vectors: [
            {
              id: 'mic-k1',
              origin: [-1.8, 1.5, 0],
              dir: [1, 0, 0],
              length: 0.95,
              accent: 'electric',
              label: '\\vec{k}_0',
              layer: 'kinematicVectors',
              formula: '\\Delta s = 2 \\cdot \\Delta x = N \\cdot \\lambda',
              magnitudeText: `λ = ${lambdaNm} nm`,
              description: 'Kohärenter Laserstrahl vor dem 45°-Strahlteiler.',
            },
            {
              id: 'mic-dx',
              origin: [2.8 + deltaUm * 0.12, 2.15, 0],
              dir: [1, 0, 0],
              length: Math.max(0.18, Math.abs(deltaUm) * 0.3),
              accent: 'motion',
              label: '\\Delta x',
              layer: 'kinematicVectors',
              formula: '\\Delta N = \\frac{2 \\Delta x}{\\lambda}',
              magnitudeText: `${deltaUm.toFixed(2).replace('.', ',')} µm`,
              description: 'Mikrometer-Verschiebung des beweglichen Spiegels M2 (zählt doppelten Hin- und Rückweg!).',
            },
          ],
          trails,
          annotations: [
            { id: 'ann-bs', position: [0, 2.25, 0], title: 'Halbdurchlässiger Strahlteiler (45°)', detail: 'Teilt den kohärenten Laserstrahl in Referenz- und Messarm.' },
            { id: 'ann-m2', position: [2.8 + deltaUm * 0.12, 2.25, 0], title: 'Mikrometer-Spiegel M2', detail: 'Verschiebung $\\Delta x$ ändert den Gangunterschied wegen Hin- & Rückweg um $\\Delta s = 2 \\cdot \\Delta x$.' },
          ],
          cameraPresets: [
            { id: 'overview', label: 'Gesamt', position: [4.2, 5.4, 6.2], target: [0, 1.3, 0] },
            { id: 'splitter', label: 'Strahlteiler', position: [1.8, 2.8, 2.4], target: [0, 1.5, 0] },
          ],
          coordinateLegend: { xAxis: '+x: Messarm (M2)', yAxis: '+y: Höhe', zAxis: '+z: Detektorachse' },
          view2D: {
            kind: 'screenPattern',
            title: '2D-Michelson-Interferenzringe am Detektorschirm',
            lambdaNm,
            intensities: curve.map((p) => p[1]),
            xRangeMm: 6.0,
            ringsCm: [
              0.9 + ((ringsShifted % 1 + 1) % 1) * 0.55,
              1.65 + ((ringsShifted % 1 + 1) % 1) * 0.55,
            ],
            subtitle: `ΔN = ${ringsShifted.toFixed(2).replace('.', ',')} Ringe · Zentrum I/I₀ = ${Math.round(centerIntensity * 100)} %`,
          },
          plot: {
            title: 'Michelson-Detektor: Radiales Interferenzprofil I(r)',
            xLabel: 'Radius r [mm]',
            yLabel: 'I / I₀',
            xMin: 0,
            xMax: 3,
            yMin: 0,
            yMax: 1.15,
            series: [{ id: 'mic', label: 'I(r)', accent: 'electric', points: curve }],
          },
          readouts: [
            { label: 'Spiegelweg Δx', value: deltaUm.toFixed(2), unit: 'µm', accent: 'electric' },
            { label: 'Küvette n', value: cuvetteN.toFixed(2), unit: cuvetteN > 1.005 ? 'aktiv' : 'Luft', accent: 'magnetic' },
            { label: 'Ringdurchgänge N', value: ringsShifted.toFixed(2), unit: '', accent: 'forceEl' },
            { label: 'Zentrum I/I₀', value: `${Math.round(centerIntensity * 100)}`, unit: '%', accent: 'motion' },
          ],
          causalStepIndex: centerIntensity > 0.7 ? 2 : 1,
          statusText:
            cuvetteN > 1.005
              ? `Küvette (n = ${cuvetteN.toFixed(2)}) im Messarm → optischer Zusatzweg 2·L·(n−1) verschiebt Ringe (ΔN = ${ringsShifted.toFixed(1)})!`
              : 'Verschiebung um λ/2 ändert Gangunterschied um λ → exakt 1 Interferenzring wandert durch!',
          metrics: { ringsShifted, centerIntensity },
        };
      }

      // Laser Optical Bench: Single/Double Slit/Grating + Oblique Incidence + Medium n + White-Light Rainbow!
      const opticMode = str(params, 'opticMode', 'double');
      const dUm = num(params, 'slitDistUm', 12);
      const bUm = num(params, 'slitWidthUm', 3);
      const incidentDeg = num(params, 'incidentDeg', 0); // Klausur-Sonderfall: schräger Lichteinfall!
      const mediumN = num(params, 'mediumN', 1.0); // Klausur-Sonderfall: Medium (Wasser 1,33 / Glas 1,50 -> λ_n = λ/n)!
      const whiteLight = bool(params, 'whiteLight', false);

      const lambdaEffUm = (lambdaNm * 1e-3) / Math.max(1.0, mediumN);
      const sinIn = Math.sin((incidentDeg * Math.PI) / 180);
      const N = opticMode === 'grating' ? 8 : opticMode === 'double' ? 2 : 1;

      const curve: Array<[number, number]> = [];
      const screenIntensities: number[] = [];
      const bodies: SceneBody3D[] = [
        // Machined optical bench rail flush on y = 0 + saddle mounts
        { id: 'bench', kind: 'box', position: [0, 0.12, 0], scale: [9.4, 0.24, 0.9], material: 'darkSteel' },
        ...buildLabStand('opt-l-st', -3.8, 0, 1.32, 0.24),
        ...buildLabStand('opt-s-st', -1.2, 0, 0.56, 0.24),
        ...buildLabStand('opt-sc-st', 3.8, 0, 0.36, 0.28),
        { id: 'laser', kind: 'cylinder', position: [-3.8, 1.5, 0], rotation: [0, (incidentDeg * Math.PI) / 180, Math.PI / 2], scale: [0.24, 1.3, 0.24], material: 'matteObsidian' },
        { id: 'slitPlate', kind: 'box', position: [-1.2, 1.5, 0], scale: [0.1, 1.9, 1.9], material: 'brushedAlu' },
        { id: 'screen', kind: 'box', position: [3.8, 1.5, 0], scale: [0.14, 2.3, 4.6], material: 'matteObsidian' },
      ];

      for (let i = 0; i <= 96; i++) {
        const deg = -22 + (i / 96) * 44;
        const sinA = Math.sin((deg * Math.PI) / 180);
        const sinDiff = sinA - sinIn;
        const beta = (Math.PI * bUm * sinDiff) / lambdaEffUm;
        const env = Math.abs(beta) < 1e-5 ? 1 : Math.pow(Math.sin(beta) / beta, 2);
        let interf = 1;
        if (N > 1) {
          const alpha = (Math.PI * dUm * sinDiff) / lambdaEffUm;
          const denom = Math.sin(alpha);
          interf = Math.abs(denom) < 1e-5 ? 1 : Math.pow(Math.sin(N * alpha) / (N * denom), 2);
        }
        const intensity = env * interf;
        curve.push([deg, intensity]);
        screenIntensities.push(intensity);

        if (i % 4 === 0 && intensity > 0.06) {
          const zScreen = (deg / 22) * 2.1;
          bodies.push({
            id: `fringe_${i}`,
            kind: 'box',
            position: [3.7, 1.5, zScreen],
            scale: [0.05, 0.45 + intensity * 1.35, 0.08],
            material: 'glow:electric',
            spectralNm: whiteLight ? 420 + Math.abs(deg) * 14 : lambdaNm,
          });
        }
      }

      const sin1 = Math.min(0.99, Math.abs(sinIn + lambdaEffUm / (opticMode === 'single' ? bUm : dUm)));
      const deg1 = (Math.asin(sin1) * 180) / Math.PI;

      return {
        experimentId: 'wave-optics',
        time: t,
        bodies,
        vectors: [
          {
            id: 'opt-k',
            origin: [-2.7, 1.5, 0],
            dir: [Math.cos((incidentDeg * Math.PI) / 180), 0, Math.sin((incidentDeg * Math.PI) / 180)],
            length: 1.05,
            accent: 'electric',
            label: '\\vec{k}',
            layer: 'kinematicVectors',
            formula: 'd \\cdot \\sin\\alpha_k = k \\cdot \\lambda',
            magnitudeText: `λ = ${(lambdaNm / mediumN).toFixed(0)} nm`,
            description: 'Ausbreitungsrichtung des einfallenden kohärenten Laserstrahls auf die Spaltblende.',
          },
        ],
        trails: [
          {
            id: 'laserBeam',
            points: [
              [-3.15, 1.5, -Math.tan((incidentDeg * Math.PI) / 180) * 1.95],
              [-1.2, 1.5, 0],
              [3.7, 1.5, Math.tan((incidentDeg * Math.PI) / 180) * 4.9],
            ],
            accent: 'electric',
            spectralNm: lambdaNm,
          },
        ],
        annotations: [
          { id: 'ann-opt-slit', position: [-1.2, 2.6, 0], title: opticMode === 'grating' ? 'Optisches Gitter' : opticMode === 'double' ? 'Doppelspalt' : 'Einzelspalt', detail: `Spaltabstand $d = ${dUm}\\,\\mu\\text{m}$, Spaltbreite $b = ${bUm}\\,\\mu\\text{m}$.` },
          { id: 'ann-opt-scr', position: [3.8, 2.8, 0], title: 'Beugungsschirm', detail: 'Wechsle oben auf „2D“ für die maßstabsgetreue Millimeterskala!' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.6, 3.6, 7.8], target: [0.2, 1.5, 0] },
          { id: 'screen', label: 'Beugungsschirm', position: [1.0, 2.0, 3.8], target: [3.7, 1.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Optische Achse', yAxis: '+y: Höhe', zAxis: '+z: Beugungsbreite' },
        view2D: {
          kind: 'screenPattern',
          title: '2D-Beugungsschirm mit mm-Skala',
          lambdaNm: lambdaNm / mediumN,
          intensities: screenIntensities,
          xRangeMm: 40,
          whiteLight,
          subtitle: whiteLight
            ? 'Weißlicht am Gitter: 0. Max weiß, 1. & 2. Ordnung als Regenbogen (Überlappung Rot 2. mit Violett 3.!)'
            : `λ_eff = λ/n = ${(lambdaNm / mediumN).toFixed(0)} nm · Einfallswinkel θ_in = ${incidentDeg}°`,
        },
        plot: {
          title: `Beugungsintensität I(α) (n = ${mediumN.toFixed(2)}, θ_in = ${incidentDeg}°)`,
          xLabel: 'Winkel α [°]',
          yLabel: 'I / I₀',
          xMin: -22,
          xMax: 22,
          yMin: 0,
          yMax: 1.15,
          series: [{ id: 'opt', label: 'I(α)', accent: 'electric', points: curve }],
        },
        readouts: [
          { label: 'Wellenlänge λ / n', value: (lambdaNm / mediumN).toFixed(0), unit: 'nm', accent: 'electric' },
          { label: opticMode === 'single' ? '1. Minimum α₁' : '1. Maximum α₁', value: deg1.toFixed(2), unit: '°', accent: 'magnetic' },
          { label: 'Schräg-Einfall θ_in', value: `${incidentDeg}`, unit: '°', accent: 'motion' },
          { label: 'Medium n', value: mediumN.toFixed(2), unit: whiteLight ? 'Weißlicht' : 'Laser', accent: 'forceEl' },
        ],
        causalStepIndex: N > 2 ? 3 : 2,
        statusText: whiteLight
          ? 'Weißlicht-Spektralzerlegung (schalte oben auf „2D“ für den echten Farbschirm!): Kurzwelliges Violett wird schwächer gebeugt als Rot!'
          : `Klausur-Sonderfälle aktiv: Schräg-Einfall θ_in = ${incidentDeg}° (d·(sin α − sin θ_in) = k·λ), Medium n = ${mediumN.toFixed(2)} (λ_n = λ/n).`,
        metrics: { deg1, lambdaNm, N },
      };
    },
  };
}

/** 2.7 Doppler-Effekt & Machscher Kegel (Unter-, Trans- und Überschall + Wellenfront-Stauchung!) */
export function createDopplerRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const dopplerMode = str(params, 'dopplerMode', 'acoustic') === 'relativistic' ? 'relativistic' : 'acoustic';
      const fSource = num(params, 'fSource', 440); // Hz (acoustic) or THz (optical)
      const machRaw = num(params, 'mach', 0.45); // v_Q / c_wave
      const vObsMach = num(params, 'vObserver', 0); // observer velocity / c (+ = approaching source)

      if (dopplerMode === 'relativistic') {
        const beta = Math.min(0.95, Math.max(0, machRaw));
        const gamma = lorentzGammaFromBeta(beta);
        const fApproach = fSource * relativisticDopplerRatio(beta, 0); // theta = 0 (approaching -> blueshift)
        const fRecede = fSource * relativisticDopplerRatio(beta, Math.PI); // theta = pi (receding -> redshift)
        const fTransverse = fSource * relativisticDopplerRatio(beta, Math.PI / 2); // theta = 90° -> f_S / gamma!

        const cVis = 1.55;
        const vVis = beta * cVis;
        const cycleSpan = 8.0;
        const srcX = beta < 0.02 ? 0 : -3.8 + ((t * vVis) % cycleSpan);
        const waveY = 1.2;

        const bodies: SceneBody3D[] = [
          { id: 'dop-track', kind: 'box', position: [0, 0.06, 0], scale: [9.4, 0.12, 5.4], material: 'bakeliteDark', layer: 'apparatus' },
          { id: 'dop-src', kind: 'sphere', position: [srcX, waveY, 0], scale: [0.22, 0.22, 0.22], material: 'glow:electric', layer: 'apparatus' },
          // Approaching (+x), Receding (-x), and Transverse (90°, +z) optical detectors
          ...buildLabStand('dop-obs-r-st', 3.9, 0.0, 0.9, 0.2),
          { id: 'dop-obs-r', kind: 'sphere', position: [3.9, 1.15, 0.0], scale: [0.16, 0.16, 0.16], material: 'glow:magnetic', layer: 'apparatus' },
          ...buildLabStand('dop-obs-l-st', -3.9, 0.0, 0.9, 0.2),
          { id: 'dop-obs-l', kind: 'sphere', position: [-3.9, 1.15, 0.0], scale: [0.16, 0.16, 0.16], material: 'glow:lorentz', layer: 'apparatus' },
          ...buildLabStand('dop-obs-t-st', 0.0, 2.2, 0.9, 0.2),
          { id: 'dop-obs-t', kind: 'sphere', position: [0.0, 1.15, 2.2], scale: [0.16, 0.16, 0.16], material: 'accent:forceEl', layer: 'apparatus' },
        ];

        const ringCount = 8;
        // Time dilation stretches the source's emission interval in the lab frame by gamma!
        const dtEmit = 0.42 * gamma;
        for (let k = 0; k < ringCount; k++) {
          const age = (t + k * dtEmit) % (ringCount * dtEmit);
          const rWave = Math.max(0.06, cVis * age);
          const emitX = beta < 0.02 ? 0 : srcX - vVis * age;
          if (emitX < -5.8 || rWave > 4.8) continue;
          bodies.push({
            id: `dop-ring-${k}`,
            kind: 'torus',
            position: [emitX, waveY, 0],
            rotation: [Math.PI / 2, 0, 0],
            scale: [rWave, rWave, 0.055],
            material: 'translucent:electric',
            layer: 'fieldVectors',
          });
        }

        const curveBlue: Array<[number, number]> = [];
        const curveRed: Array<[number, number]> = [];
        const curveTrans: Array<[number, number]> = [];
        for (let b = 0; b <= 0.92; b += 0.02) {
          curveBlue.push([b, relativisticDopplerRatio(b, 0)]);
          curveRed.push([b, relativisticDopplerRatio(b, Math.PI)]);
          curveTrans.push([b, relativisticDopplerRatio(b, Math.PI / 2)]);
        }

        return {
          experimentId: 'wave-doppler',
          time: t,
          bodies,
          vectors: [
            {
              id: 'dop-vq',
              origin: [srcX, waveY + 0.35, 0],
              dir: [1, 0, 0],
              length: Math.max(0.25, Math.min(2.0, beta * 1.6)),
              accent: 'motion',
              label: '\\vec{v}',
              layer: 'kinematicVectors',
              formula: 'f_{\\text{B}} = f_0 \\sqrt{\\frac{1 \\pm \\beta}{1 \\mp \\beta}}',
              magnitudeText: `${beta.toFixed(2).replace('.', ',')} c (γ = ${gamma.toFixed(2).replace('.', ',')})`,
              description: 'Relativistische Quellgeschwindigkeit im Vakuum (stets v < c, kein Mach-Kegel).',
            },
            {
              id: 'dop-c',
              origin: [srcX, waveY, 0.35],
              dir: [0, 0, 1],
              length: 1.0,
              accent: 'electric',
              label: '\\vec{c}',
              layer: 'kinematicVectors',
              formula: 'c = 299\\,792\\,458\\,\\text{m/s}',
              magnitudeText: 'c (invariant)',
              description: 'Lichtgeschwindigkeit im Vakuum — unabhängig vom Bewegungszustand der Quelle.',
            },
          ],
          trails: [],
          annotations: [
            { id: 'ann-dop-src', position: [srcX, waveY + 0.72, 0], title: `Lichtquelle ($\\beta = ${beta.toFixed(2).replace('.', ',')}$)`, detail: `Zeitdilatation dehnt den Sendetakt um $\\gamma = ${gamma.toFixed(2).replace('.', ',')}$.` },
            { id: 'ann-dop-t', position: [0.0, 1.75, 2.2], title: 'Transversal ($90^\\circ$)', detail: `Reine Zeitdilatations-Rotverschiebung: $f_\\perp = f_0 / \\gamma = ${fTransverse.toFixed(0)}\\,\\text{THz}$ (klassisch 0!).` },
          ],
          cameraPresets: [
            { id: 'overview', label: 'Gesamt', position: [0, 6.2, 6.8], target: [0, 1.0, 0] },
            { id: 'top', label: 'Draufsicht', position: [0, 9.5, 0.01], target: [0, 1.0, 0] },
          ],
          coordinateLegend: { xAxis: '+x: Flugrichtung (βc)', yAxis: '+y: Höhe', zAxis: '+z: Transversal-Detektor (90°)' },
          plot: {
            title: 'Relativistischer Doppler-Faktor f_B / f_0 (Blau-, Rot- & Transversal-Shift)',
            xLabel: 'Relativtempo β = v / c',
            yLabel: 'Faktor f_B / f_0',
            xMin: 0,
            xMax: 0.95,
            yMin: 0,
            yMax: 4.5,
            cursorX: beta,
            series: [
              { id: 'rel-blue', label: 'Annäherung √((1+β)/(1−β))', accent: 'magnetic', points: curveBlue },
              { id: 'rel-trans', label: 'Transversal 90° (1/γ)', accent: 'forceEl', points: curveTrans },
              { id: 'rel-red', label: 'Entfernung √((1−β)/(1+β))', accent: 'lorentz', points: curveRed },
            ],
          },
          statusBadge: {
            label: `Relativistischer Licht-Doppler (β = ${beta.toFixed(2).replace('.', ',')})`,
            detail: `Blau ×${(fApproach / fSource).toFixed(2).replace('.', ',')} · Transversal ×${(1 / gamma).toFixed(2).replace('.', ',')} · Rot ×${(fRecede / fSource).toFixed(2).replace('.', ',')}`,
            tone: 'ok',
          },
          readouts: [
            { label: 'Blauverschiebung $f_+$', value: fApproach.toFixed(0), unit: 'THz', accent: 'magnetic' },
            { label: 'Rotverschiebung $f_-$', value: fRecede.toFixed(0), unit: 'THz', accent: 'lorentz' },
            { label: 'Transversal $f_\\perp = f_0/\\gamma$', value: fTransverse.toFixed(0), unit: 'THz', accent: 'forceEl' },
            { label: 'Lorentzfaktor $\\gamma$', value: gamma.toFixed(3).replace('.', ','), unit: '', accent: 'electric' },
          ],
          causalStepIndex: 2,
          statusText: `Relativistischer Doppler-Effekt im Vakuum ($\\beta = ${beta.toFixed(2).replace('.', ',')}$, $\\gamma = ${gamma.toFixed(3).replace('.', ',')}$): selbst bei $90^\\circ$ tritt die rein relativistische Transversal-Rotverschiebung $f_\\perp = f_0/\\gamma$ auf.`,
          metrics: { mach: beta, beta, gamma, fApproach, fRecede, fTransverse, machAngleDeg: 90, isSupersonic: 0 },
        };
      }

      const mach = machRaw;
      const cSound = 343; // m/s in air
      const vQ = mach * cSound;
      const isSupersonic = mach >= 1.0;

      // Full acoustic Doppler with moving source AND moving observer (vObsMach = v_B / c, positive = approaching)
      const fApproach = mach < 0.99 ? (fSource * Math.max(0.05, 1 + vObsMach)) / (1 - mach) : fSource * 50;
      const fRecede = (fSource * Math.max(0.05, 1 - vObsMach)) / (1 + mach);
      const machAngleDeg = isSupersonic ? (Math.asin(1 / mach) * 180) / Math.PI : 90;

      // Source stays stationary for mach < 0.02; otherwise moves with exact vVis = mach * cVis
      const cVis = 1.45;
      const vVis = mach * cVis;
      const cycleSpan = 8.0;
      const srcX = mach < 0.02 ? 0 : -3.8 + ((t * vVis) % cycleSpan);
      const waveY = 1.2;

      const bodies: SceneBody3D[] = [
        // Acoustic propagation plane
        { id: 'dop-track', kind: 'box', position: [0, 0.06, 0], scale: [9.4, 0.12, 5.4], material: 'bakeliteDark', layer: 'apparatus' },
        // Moving emitter source
        { id: 'dop-src', kind: 'sphere', position: [srcX, waveY, 0], scale: [0.22, 0.22, 0.22], material: isSupersonic ? 'glow:lorentz' : 'glow:electric', layer: 'apparatus' },
        // Resting observers ahead (right) and behind (left)
        ...buildLabStand('dop-obs-r-st', 3.9, 0.95, 0.9, 0.2),
        { id: 'dop-obs-r', kind: 'sphere', position: [3.9, 1.15, 0.95], scale: [0.16, 0.16, 0.16], material: 'accent:magnetic', layer: 'apparatus' },
        ...buildLabStand('dop-obs-l-st', -3.9, 0.95, 0.9, 0.2),
        { id: 'dop-obs-l', kind: 'sphere', position: [-3.9, 1.15, 0.95], scale: [0.16, 0.16, 0.16], material: 'accent:forceEl', layer: 'apparatus' },
      ];

      // 8 expanding concentric spherical wavefront rings with exact Mach-cone tangency (r / d = cVis / vVis = 1 / Mach)!
      const ringCount = 8;
      const dtEmit = 0.42;
      for (let k = 0; k < ringCount; k++) {
        const age = (t + k * dtEmit) % (ringCount * dtEmit);
        const rWave = Math.max(0.06, cVis * age);
        const emitX = mach < 0.02 ? 0 : srcX - vVis * age;
        if (emitX < -5.8 || rWave > 4.8) continue;
        bodies.push({
          id: `dop-ring-${k}`,
          kind: 'torus',
          position: [emitX, waveY, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [rWave, rWave, 0.06],
          material: isSupersonic ? 'translucent:lorentz' : 'translucent:magnetic',
          layer: 'fieldVectors',
        });
      }

      const trails: Trail3D[] = [];
      if (isSupersonic) {
        const sinA = 1 / mach;
        const cosA = Math.sqrt(Math.max(0, 1 - sinA * sinA));
        const coneLen = 4.6;
        trails.push(
          {
            id: 'mach-cone-top',
            points: [
              [srcX, waveY, 0],
              [srcX - coneLen * cosA, waveY, coneLen * sinA],
            ],
            accent: 'lorentz',
            layer: 'trajectory',
          },
          {
            id: 'mach-cone-bot',
            points: [
              [srcX, waveY, 0],
              [srcX - coneLen * cosA, waveY, -coneLen * sinA],
            ],
            accent: 'lorentz',
            layer: 'trajectory',
          }
        );
      }

      const freqCurve: Array<[number, number]> = [];
      for (let m = 0; m <= 0.9; m += 0.03) {
        freqCurve.push([m, fSource / (1 - m)]);
      }
      const machAngleCurve: Array<[number, number]> = [];
      for (let m = 1.0; m <= 2.5; m += 0.05) {
        machAngleCurve.push([m, (Math.asin(1 / m) * 180) / Math.PI]);
      }

      return {
        experimentId: 'wave-doppler',
        time: t,
        bodies,
        vectors: [
          {
            id: 'dop-vq',
            origin: [srcX, waveY + 0.35, 0],
            dir: [1, 0, 0],
            length: Math.max(0.25, Math.min(2.0, mach * 1.15)),
            accent: 'motion',
            label: '\\vec{v}_{\\text{Q}}',
            layer: 'kinematicVectors',
            formula: 'f_{\\text{B}} = f_{\\text{S}} \\cdot \\frac{c}{c \\mp v_{\\text{Q}}}',
            magnitudeText: `${vQ.toFixed(0)} m/s (Ma ${mach.toFixed(2).replace('.', ',')})`,
            description: 'Geschwindigkeit der Schallquelle: staucht Wellenfronten in Fahrtrichtung und dehnt sie dahinter.',
          },
          {
            id: 'dop-c',
            origin: [srcX, waveY, 0.35],
            dir: [0, 0, 1],
            length: 1.0,
            accent: 'magnetic',
            label: '\\vec{c}',
            layer: 'kinematicVectors',
            formula: 'c_{\\text{Schall}} \\approx 343\\,\\text{m/s}',
            magnitudeText: '343 m/s',
            description: 'Ausbreitungsgeschwindigkeit der Welle im Medium — unabhängig von der Quellgeschwindigkeit!',
          },
        ],
        trails,
        annotations: [
          { id: 'ann-dop-src', position: [srcX, waveY + 0.72, 0], title: `Quelle (Ma = ${mach.toFixed(2).replace('.', ',')})`, detail: isSupersonic ? `Überschall: Machscher Kegel mit Öffnungswinkel $\\alpha = ${machAngleDeg.toFixed(1).replace('.', ',')}^\\circ$!` : 'Sendet periodisch Kugelwellen mit Frequenz $f_{\\text{S}}$ aus.' },
          { id: 'ann-dop-r', position: [3.9, 1.65, 0.95], title: 'Beobachter voraus', detail: isSupersonic ? 'Hört den Überschallknall beim Durchgang der Stoßfront.' : `Gestauchte Wellenlänge → höhere Frequenz $f_{\\text{B}} = ${fApproach.toFixed(0)}\\,\\text{Hz}$.` },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0, 6.2, 6.8], target: [0, 1.0, 0] },
          { id: 'top', label: 'Draufsicht', position: [0, 9.5, 0.01], target: [0, 1.0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Flugrichtung (v_Q)', yAxis: '+y: Höhe', zAxis: '+z: Wellenfront-Breite' },
        plot: isSupersonic
          ? {
              title: 'Überschall: Mach-Kegelwinkel α(Ma) = arcsin(1 / Ma)',
              xLabel: 'Mach-Zahl Ma = v_Q / c',
              yLabel: 'Halber Kegelwinkel α [°]',
              xMin: 1.0,
              xMax: Math.max(2.5, mach + 0.1),
              yMin: 0,
              yMax: 95,
              cursorX: mach,
              series: [{ id: 'mach-ang', label: 'Mach-Winkel α(Ma) [°]', accent: 'lorentz', points: machAngleCurve }],
            }
          : {
              title: 'Doppler-Frequenz voraus f_B(v_Q/c) = f_S / (1 − v_Q/c)',
              xLabel: 'Mach-Zahl v_Q / c',
              yLabel: 'Frequenz f_B [Hz]',
              xMin: 0,
              xMax: 0.95,
              yMin: fSource * 0.5,
              yMax: Math.min(3200, fSource * 6),
              cursorX: Math.min(0.92, mach),
              series: [{ id: 'fapp', label: 'f_B (Annäherung)', accent: 'electric', points: freqCurve }],
            },
        statusBadge: isSupersonic
          ? { label: `Überschall · Mach-Kegel (Ma ${mach.toFixed(2).replace('.', ',')})`, detail: `α = ${machAngleDeg.toFixed(1).replace('.', ',')}°`, tone: 'alert' }
          : mach > 0.02
            ? { label: `Unterschall-Doppler (Ma ${mach.toFixed(2).replace('.', ',')})`, detail: `Voraus ${fApproach.toFixed(0)} Hz · Dahinter ${fRecede.toFixed(0)} Hz`, tone: 'ok' }
            : { label: 'Ruhende Quelle (f_B = f_S)', detail: `${fSource.toFixed(0)} Hz`, tone: 'neutral' },
        readouts: [
          { label: 'Mach-Zahl $v_{\\text{Q}}/c$', value: mach.toFixed(2), unit: 'Ma', accent: isSupersonic ? 'lorentz' : 'motion' },
          { label: 'Voraus $f_{\\text{B},+}$', value: isSupersonic ? 'Knall!' : fApproach.toFixed(0), unit: isSupersonic ? '' : 'Hz', accent: 'magnetic' },
          { label: 'Dahinter $f_{\\text{B},-}$', value: fRecede.toFixed(0), unit: 'Hz', accent: 'forceEl' },
          { label: 'Mach-Winkel $\\alpha$', value: isSupersonic ? machAngleDeg.toFixed(1) : '—', unit: isSupersonic ? '°' : '', accent: 'electric' },
        ],
        causalStepIndex: isSupersonic ? 2 : 1,
        statusText: isSupersonic
          ? `Überschall ($v_{\\text{Q}} = ${mach.toFixed(2).replace('.', ',')}\\,c$): Quelle überholt ihre eigenen Wellenfronten → Machscher Kegel mit $\\sin\\alpha = c/v_{\\text{Q}}$ ($\\alpha = ${machAngleDeg.toFixed(1).replace('.', ',')}^\\circ$)!`
          : `Doppler-Effekt: Voraus gestaucht ($f = ${fApproach.toFixed(0)}\\,\\text{Hz}$), dahinter gedehnt ($f = ${fRecede.toFixed(0)}\\,\\text{Hz}$).`,
        metrics: { mach, fApproach, fRecede, machAngleDeg },
      };
    },
  };
}
