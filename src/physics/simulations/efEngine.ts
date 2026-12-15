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
function bool(p: ParamValues, key: string, fallback: boolean): boolean {
  const v = p[key];
  return typeof v === 'boolean' ? v : fallback;
}

/** 0.1 Freier Fall & Fallröhre (Vakuum, Helium, Luft, CO₂, Wasser inkl. Auftrieb & quadratischer Strömungswiderstand + Planeten-g + Lichtschranken) */
export function createFreeFallRuntime(): ExperimentRuntime {
  let t = 0;
  let y = 5.0;
  let v = 0;
  let histY: Array<[number, number]> = [];
  let histV: Array<[number, number]> = [];
  let histA: Array<[number, number]> = [];

  const mediumMap: Record<
    string,
    {
      rho: number; // kg/m^3
      label: string;
      dragScale: number;
      featherV: number; // reference disc terminal speed m/s (0 = floats/buoyant)
      fluidMat?: SceneBody3D['material'];
    }
  > = {
    vacuum: { rho: 0, label: 'Vakuum (0 kg/m³)', dragScale: 0, featherV: 999 },
    helium: { rho: 0.178, label: 'Helium (0,18 kg/m³)', dragScale: 0.025, featherV: 5.4 },
    air: { rho: 1.225, label: 'Luft (1,23 kg/m³)', dragScale: 0.16, featherV: 2.1 },
    co2: { rho: 1.98, label: 'CO₂-Gas (1,98 kg/m³)', dragScale: 0.26, featherV: 1.55, fluidMat: 'translucent:neutral' },
    water: { rho: 998, label: 'Wasser (998 kg/m³ · Auftrieb!)', dragScale: 1.35, featherV: 0.18, fluidMat: 'translucent:magnetic' },
  };

  const resolveMediumKey = (params: ParamValues): string => {
    const raw = params.medium;
    if (typeof raw === 'string' && raw in mediumMap) return raw;
    // Legacy backwards-compatibility with boolean airDrag
    return bool(params, 'airDrag', false) ? 'air' : 'vacuum';
  };

  return {
    reset(params) {
      t = 0;
      y = num(params, 'height', 5.0);
      v = 0;
      const gLoc = num(params, 'gravity', CONST.g);
      const medKey = resolveMediumKey(params);
      const med = mediumMap[medKey] ?? mediumMap.vacuum;
      const buoyancyFrac = Math.min(0.88, med.rho / 7850);
      const a0 = -gLoc * (1 - buoyancyFrac);
      histY = [[0, y]];
      histV = [[0, 0]];
      histA = [[0, a0]];
    },
    step(dt, params) {
      const h0 = num(params, 'height', 5.0);
      const medKey = resolveMediumKey(params);
      const med = mediumMap[medKey] ?? mediumMap.vacuum;
      const m = num(params, 'mass', 0.5);
      const gLoc = num(params, 'gravity', CONST.g);
      // Steel sphere density ~7850 kg/m³ -> exact displaced volume V = m / rhoSteel -> buoyancy F_A = rhoMed * V * g!
      const rhoSteel = 7850;
      const buoyancyFrac = Math.min(0.88, med.rho / rhoSteel);
      const kDrag = medKey === 'vacuum' ? 0 : num(params, 'dragCoeff', med.dragScale);

      if (y <= 0.18 && t > 0.15) {
        t = 0;
        y = h0;
        v = 0;
        histY = [[0, y]];
        histV = [[0, 0]];
        histA = [[0, -gLoc * (1 - buoyancyFrac)]];
        return;
      }

      // 4 RK4 substeps for unconditional stability even in high-drag water; drag ALWAYS opposes velocity (-k/m * vy * |vy|)!
      const substeps = 4;
      const hSub = dt / substeps;
      let state: number[] = [y, v];
      for (let i = 0; i < substeps; i++) {
        state = rk4Step(
          (_tt, s) => {
            const vy = s[1];
            const a = -gLoc * (1 - buoyancyFrac) - (kDrag / Math.max(0.05, m)) * vy * Math.abs(vy);
            return [vy, a];
          },
          t + i * hSub,
          state,
          hSub
        );
        if (state[0] <= 0.18) {
          state[0] = 0.18;
          state[1] = 0;
          break;
        }
      }
      t += dt;
      y = Math.max(0.18, state[0]);
      v = y <= 0.18 ? 0 : state[1];
      const aInst = y <= 0.18 ? 0 : -gLoc * (1 - buoyancyFrac) - (kDrag / Math.max(0.05, m)) * v * Math.abs(v);

      histY.push([t, y]);
      histV.push([t, Math.abs(v)]);
      histA.push([t, Math.abs(aInst)]);
      if (histY.length > 260) {
        histY.shift();
        histV.shift();
        histA.shift();
      }
    },
    snapshot(params) {
      const h0 = num(params, 'height', 5.0);
      const medKey = resolveMediumKey(params);
      const med = mediumMap[medKey] ?? mediumMap.vacuum;
      const hasMedium = medKey !== 'vacuum';
      const m = num(params, 'mass', 0.5);
      const gLoc = num(params, 'gravity', CONST.g);
      const rhoSteel = 7850;
      const buoyancyFrac = Math.min(0.88, med.rho / rhoSteel);
      const kDrag = hasMedium ? num(params, 'dragCoeff', med.dragScale) : 0;
      const tubeH = 4.6;
      const scaleY = (val: number) => 0.18 + (val / Math.max(1, h0)) * (tubeH - 0.36);
      const ballY = scaleY(y);
      const featherY = hasMedium
        ? Math.max(0.18, scaleY(Math.max(0, h0 - Math.min(h0, t * med.featherV))))
        : ballY;

      const fg = m * gLoc;
      const fBuoy = fg * buoyancyFrac;
      const fDrag = kDrag * v * v;
      const aNow = y <= 0.18 ? 0 : Math.max(0, (fg - fBuoy - fDrag) / Math.max(0.05, m));
      const vTerm = kDrag > 1e-4 ? Math.sqrt(Math.max(0, (fg - fBuoy) / kDrag)) : Infinity;
      const atTerminal = hasMedium && Number.isFinite(vTerm) && Math.abs(v) >= vTerm * 0.92 && y > 0.2;
      const tVac = Math.sqrt((2 * h0) / Math.max(0.2, gLoc));

      const bodies: SceneBody3D[] = [
        // Heavy bakelite vacuum base flush at y = 0
        { id: 'base-plate', kind: 'cylinder', position: [0, 0.08, 0], scale: [1.35, 0.16, 1.35], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'vacuum-valve', kind: 'cylinder', position: [1.15, 0.14, 0], rotation: [0, 0, Math.PI / 2], scale: [0.09, 0.35, 0.09], material: 'brass', layer: 'apparatus' },
        // Authentic HOLLOW glass fall tube + crisp glass rim rings
        {
          id: 'fall-tube',
          kind: 'hollowCylinder',
          position: [0, 0.16 + tubeH * 0.5, 0],
          scale: [0.95, tubeH, 0.95],
          material: 'labGlass',
          geo: { innerRadius: 0.93 },
          layer: 'housing',
          autoFade: { focusPoint: [0, ballY, 0], nearDist: 1.6, farDist: 4.4, minOpacity: 0.11 },
        },
        {
          id: 'fall-tube-rim-top',
          kind: 'torus',
          position: [0, 0.16 + tubeH - 0.04, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [0.95, 0.95, 0.14],
          material: 'labGlassRim',
          layer: 'housing',
        },
        {
          id: 'fall-tube-rim-bot',
          kind: 'torus',
          position: [0, 0.22, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [0.95, 0.95, 0.14],
          material: 'labGlassRim',
          layer: 'housing',
        },
        // Top electromagnet release cap
        { id: 'top-cap', kind: 'cylinder', position: [0, 0.16 + tubeH + 0.07, 0], scale: [1.02, 0.14, 1.02], material: 'darkSteel', layer: 'apparatus' },
        // Two optical photogate rings mounted cleanly outside glass
        { id: 'gate-1', kind: 'hollowCylinder', position: [0, 3.2, 0], scale: [1.12, 0.1, 1.12], material: 'brushedAlu', geo: { innerRadius: 0.88 }, layer: 'measuring' },
        { id: 'gate-2', kind: 'hollowCylinder', position: [0, 1.2, 0], scale: [1.12, 0.1, 1.12], material: 'brushedAlu', geo: { innerRadius: 0.88 }, layer: 'measuring' },
        // Falling steel sphere (left) and reference feather/disc (right)
        { id: 'steel-ball', kind: 'sphere', position: [-0.32, ballY, 0], scale: [0.16, 0.16, 0.16], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'feather-disc', kind: 'cylinder', position: [0.32, featherY, 0], scale: [0.16, 0.04, 0.16], material: 'accent:electric', layer: 'apparatus' },
      ];

      // Translucent gas/liquid column inside the hollow tube when filled with water or heavy CO2
      if (med.fluidMat) {
        bodies.push({
          id: 'fall-fluid',
          kind: 'cylinder',
          position: [0, 0.18 + (tubeH - 0.12) * 0.5, 0],
          scale: [0.85, tubeH - 0.14, 0.85],
          material: med.fluidMat,
          layer: 'housing',
          autoFade: { focusPoint: [0, ballY, 0], nearDist: 1.5, farDist: 4.2, minOpacity: 0.08 },
        });
      }

      const vectors: Vector3D[] = [
        {
          id: 'fg',
          origin: [-0.32, ballY, 0],
          dir: [0, -1, 0],
          length: Math.min(1.4, 0.35 + fg * 0.06),
          accent: 'neutral',
          label: '\\vec{F}_{\\text{G}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{G}} = m \\cdot g',
          magnitudeText: `${fg.toFixed(2).replace('.', ',')} N`,
          description: 'Gewichtskraft durch das Gravitationsfeld: wirkt konstant senkrecht nach unten.',
        },
        {
          id: 'vel',
          origin: [-0.32, ballY, 0.24],
          dir: [0, -1, 0],
          length: Math.min(1.5, Math.abs(v) * 0.1),
          accent: 'motion',
          label: '\\vec{v}',
          layer: 'kinematicVectors',
          formula: 'v(t) = g \\cdot t',
          magnitudeText: `${Math.abs(v).toFixed(2).replace('.', ',')} m/s`,
          description: 'Momentangeschwindigkeit der fallenden Kugel: wächst im Vakuum streng linear mit der Zeit.',
        },
      ];
      if (hasMedium && fDrag > 0.04) {
        vectors.push({
          id: 'fair',
          origin: [-0.32, ballY, 0],
          dir: [0, 1, 0],
          length: Math.min(1.3, 0.2 + fDrag * 0.06),
          accent: 'lorentz',
          label: '\\vec{F}_{\\text{W}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{W}} = \\frac{1}{2} c_{\\text{W}} \\rho A v^2',
          magnitudeText: `${fDrag.toFixed(2).replace('.', ',')} N`,
          description: `Strömungswiderstand im Medium ${med.label}: wächst quadratisch mit v bis zur Endgeschwindigkeit.`,
        });
      }
      if (fBuoy > 0.05) {
        vectors.push({
          id: 'fbuoy',
          origin: [-0.14, ballY, 0],
          dir: [0, 1, 0],
          length: Math.min(1.1, 0.18 + fBuoy * 0.12),
          accent: 'magnetic',
          label: '\\vec{F}_{\\text{A}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{A}} = \\rho_{\\text{Med}} \\cdot V \\cdot g',
          magnitudeText: `${fBuoy.toFixed(2).replace('.', ',')} N`,
          description: 'Archimedische Auftriebskraft durch verdrängte Flüssigkeit (besonders in Wasser spürbar!).',
        });
      }

      return {
        experimentId: 'ef-fall',
        time: t,
        bodies,
        vectors,
        trails: [],
        annotations: [
          { id: 'ann-valve', position: [1.25, 0.2, 0], title: `Medium-Ventil: ${med.label}`, detail: 'Vergleiche Vakuum, Helium, Luft, $\\text{CO}_2$ und Wasser direkt in derselben Fallröhre!' },
          { id: 'ann-gate1', position: [1.12, 3.2, 0], title: 'Lichtschranke 1 & 2', detail: 'Misst Durchlaufzeiten $\\Delta t$ zur Bestimmung von $g$ über das $s$-$t^2$-Diagramm.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [5.4, 3.6, 6.2], target: [0, 2.3, 0] },
          { id: 'close', label: 'Körper (Detail)', position: [2.2, Math.max(0.9, ballY), 2.2], target: [0, Math.max(0.8, ballY), 0] },
        ],
        coordinateLegend: { xAxis: '+x: Querachse', yAxis: '+y: Fallhöhe (h)', zAxis: '+z: Tiefe' },
        plot: {
          title: `Fallhöhe y(t) & Tempo v(t) · ${med.label}`,
          xLabel: 'Zeit t [s]',
          yLabel: 'y [m] / v [m/s]',
          xMin: 0,
          xMax: Math.max(2.0, tVac * 1.4, t + 0.2),
          yMin: 0,
          yMax: Math.max(h0 * 1.15, Math.sqrt(2 * gLoc * h0) * 1.1),
          cursorX: t,
          series: [
            { id: 'y', label: 'Höhe y(t) [m]', accent: 'electric', points: histY },
            { id: 'v', label: '|v(t)| [m/s]', accent: 'motion', points: histV },
          ],
        },
        derivativeCascade: {
          title: 'Ableitungskaskade: Höhe y(t) → Geschwindigkeit v(t) → Beschleunigung a(t)',
          xLabel: 'Zeit t [s]',
          xMin: 0,
          xMax: Math.max(2.0, tVac * 1.4, t + 0.2),
          cursorX: t,
          channels: [
            { title: 'Höhe y(t)', yLabel: 'y [m]', yMin: 0, yMax: h0 * 1.12, accent: 'electric', points: histY, currentValue: `${y.toFixed(2).replace('.', ',')} m` },
            { title: 'Tempo |v(t)| = |ẏ(t)|', yLabel: 'v [m/s]', yMin: 0, yMax: Math.max(4, Math.sqrt(2 * gLoc * h0) * 1.1), accent: 'motion', points: histV, currentValue: `${Math.abs(v).toFixed(2).replace('.', ',')} m/s` },
            { title: 'Beschleunigung |a(t)| = |v̇(t)|', yLabel: 'a [m/s²]', yMin: 0, yMax: Math.max(12, gLoc * 1.25), accent: 'magnetic', points: histA, currentValue: `${aNow.toFixed(2).replace('.', ',')} m/s²` },
          ],
        },
        statusBadge: y <= 0.19
          ? { label: 'Aufprall erreicht', detail: 'y = 0 m', tone: 'neutral' }
          : atTerminal
            ? { label: 'Endgeschwindigkeit v_End', detail: `F_W + F_A ≈ F_G (${vTerm.toFixed(2).replace('.', ',')} m/s)`, tone: 'ok' }
            : !hasMedium
              ? { label: 'Freier Fall (Vakuum)', detail: `a = g = ${gLoc.toFixed(2).replace('.', ',')} m/s²`, tone: 'ok' }
              : { label: `Fall im Medium (${medKey === 'water' ? 'Auftrieb + Drag' : 'Drag'})`, detail: `a = ${aNow.toFixed(2).replace('.', ',')} m/s²`, tone: 'neutral' },
        readouts: [
          { label: 'Aktuelle Höhe $y$', value: y.toFixed(2), unit: 'm', accent: 'electric' },
          { label: 'Tempo $|v|$', value: Math.abs(v).toFixed(2), unit: 'm/s', accent: 'motion' },
          { label: 'Beschleunigung $a$', value: aNow.toFixed(2), unit: 'm/s²', accent: 'magnetic' },
          { label: 'Medium-Dichte $\\rho$', value: med.rho.toFixed(med.rho < 10 ? 2 : 0).replace('.', ','), unit: 'kg/m³', accent: 'neutral' },
        ],
        causalStepIndex: y <= 0.2 ? 3 : hasMedium ? 2 : 1,
        statusText: hasMedium
          ? `Medium ${med.label} ($g = ${gLoc.toFixed(2).replace('.', ',')}\\,\\text{m/s}^2$): Strömungswiderstand${fBuoy > 0.05 ? ' & Auftrieb' : ''} bremst die Vergleichsscheibe stark ab.`
          : `Evakuierte Fallröhre ($g = ${gLoc.toFixed(2).replace('.', ',')}\\,\\text{m/s}^2$): Stahlkugel und Feder fallen exakt synchron — unabhängig von der Masse!`,
        metrics: { y, v: Math.abs(v), air: hasMedium ? 1 : 0, fallen: h0 - y, rho: med.rho, aNow },
      };
    },
  };
}

/** 0.1 Luftkissenfahrbahn (mit Umlenkrolle + Anhängemasse m_A!) ODER Vollständiges Wurf-Labor (waagerecht, schräg, senkrecht, Wind & Luftwiderstand!) */
export function createKinematicsRuntime(mode: 'track' | 'throw'): ExperimentRuntime {
  let t = 0;
  let x = -3.8;
  let sPhys = 0;
  let y = 3.0;
  let vx = 4.0;
  let vy = 0;
  let trail: Vec3[] = [];
  let histV: Array<[number, number]> = [];
  let histS: Array<[number, number]> = [];
  let histA: Array<[number, number]> = [];
  let apexY = 3.0;

  const computeTrackDynamics = (mCart: number, mHang: number, mu: number, vCurr: number) => {
    const fHang = mHang * CONST.g;
    const fFricMax = mu * mCart * CONST.g;
    if (mHang <= 1e-6) {
      if (vCurr > 1e-4 && mu > 1e-6) {
        const aDecel = -mu * CONST.g;
        return { a: aDecel, fTension: 0, sticking: false };
      }
      return { a: 0, fTension: 0, sticking: mu > 1e-6 };
    }
    if (Math.abs(vCurr) <= 1e-4 && fHang <= fFricMax) {
      return { a: 0, fTension: fHang, sticking: true };
    }
    const fNet = fHang - fFricMax;
    const a = fNet / Math.max(0.1, mCart + mHang);
    const fTension = Math.max(0, mHang * (CONST.g - a));
    return { a, fTension, sticking: false };
  };

  return {
    reset(params) {
      t = 0;
      if (mode === 'track') {
        sPhys = 0;
        x = -3.6;
        y = 0.72;
        vx = num(params, 'v0', 0.4);
        vy = 0;
        const dyn = computeTrackDynamics(num(params, 'mass', 1.0), num(params, 'hangMass', 0.25), num(params, 'mu', 0.0), vx);
        histV = [[0, vx]];
        histS = [[0, 0]];
        histA = [[0, dyn.a]];
      } else {
        const h0 = num(params, 'height', 2.5);
        const v0 = num(params, 'v0', 7.5);
        const alphaRad = (num(params, 'angleDeg', 35) * Math.PI) / 180;
        x = 0;
        y = h0;
        vx = v0 * Math.cos(alphaRad);
        vy = v0 * Math.sin(alphaRad);
        apexY = h0;
        trail = [[-3.8, 0.12 + h0 * 0.42, 0]];
        histS = [[0, h0]];
      }
    },
    step(dt, params) {
      if (mode === 'track') {
        const mCart = num(params, 'mass', 1.0);
        const mHang = num(params, 'hangMass', 0.25);
        const mu = num(params, 'mu', 0.0);
        const { a } = computeTrackDynamics(mCart, mHang, mu, vx);
        t += dt;
        // If braking to rest under friction, stop cleanly at v = 0 instead of reversing!
        if (a < 0 && vx + a * dt <= 0) {
          const dtStop = vx / Math.max(1e-6, -a);
          sPhys += vx * dtStop + 0.5 * a * dtStop * dtStop;
          vx = 0;
        } else {
          sPhys += vx * dt + 0.5 * a * dt * dt;
          vx = Math.max(0, vx + a * dt);
        }
        x = -3.6 + sPhys * 0.85;
        if (x > 3.2) {
          sPhys = 0;
          x = -3.6;
          vx = num(params, 'v0', 0.4);
          t = 0;
          histV = [[0, vx]];
          histS = [[0, 0]];
          histA = [[0, a]];
          return;
        }
        histV.push([t, vx]);
        histS.push([t, sPhys]);
        histA.push([t, a]);
        if (histV.length > 240) {
          histV.shift();
          histS.shift();
          histA.shift();
        }
        return;
      }

      // FULL PROJECTILE MOTION (horizontal, oblique, upward, downward, wind, quadratic drag, gravity!)
      const h0 = num(params, 'height', 2.5);
      const v0 = num(params, 'v0', 7.5);
      const alphaRad = (num(params, 'angleDeg', 35) * Math.PI) / 180;
      const gLoc = num(params, 'gravity', CONST.g);
      const drag = num(params, 'dragCoeff', 0.02);
      const wind = num(params, 'wind', 0.0);

      if (y <= 0 && t > 0.08) {
        t = 0;
        x = 0;
        y = h0;
        vx = v0 * Math.cos(alphaRad);
        vy = v0 * Math.sin(alphaRad);
        apexY = h0;
        trail = [[-3.8, 0.12 + h0 * 0.42, 0]];
        histS = [[0, h0]];
        return;
      }

      const next = rk4Step(
        (_tt, s) => {
          const vRelX = s[2] - wind;
          const vRelY = s[3];
          const vRelMag = Math.hypot(vRelX, vRelY);
          const ax = -drag * vRelMag * vRelX;
          const ay = -gLoc - drag * vRelMag * vRelY;
          return [s[2], s[3], ax, ay];
        },
        t,
        [x, y, vx, vy],
        dt
      );
      t += dt;
      x = next[0];
      y = Math.max(0, next[1]);
      vx = next[2];
      vy = next[3];
      if (y > apexY) apexY = y;

      const xScene = -3.8 + x * 0.48;
      const yScene = 0.12 + y * 0.42;
      trail.push([Math.min(5.2, Math.max(-5.2, xScene)), yScene, 0]);
      if (trail.length > 180) trail.shift();
      histS.push([x, y]);
      if (histS.length > 220) histS.shift();
    },
    snapshot(params): ExperimentSnapshot {
      if (mode === 'track') {
        const mCart = num(params, 'mass', 1.0);
        const mHang = num(params, 'hangMass', 0.25);
        const mu = num(params, 'mu', 0.0);
        const { a, fTension, sticking } = computeTrackDynamics(mCart, mHang, mu, vx);
        const dropDist = Math.min(1.55, Math.max(0.22, (x + 3.6) * 0.22));
        const weightY = Math.max(0.24, 1.85 - dropDist);

        const bodies: SceneBody3D[] = [
          // Elevated precision air track rail on 2 stands flush at y = 0
          ...buildLabStand('tr-st-l', -3.2, 0, 1.5),
          ...buildLabStand('tr-st-r', 3.0, 0, 1.5),
          { id: 'air-rail', kind: 'box', position: [-0.1, 1.62, 0], scale: [7.4, 0.24, 0.56], material: 'brushedAlu' },
          // Two optical photogates straddling track cleanly
          { id: 'pg1-l', kind: 'box', position: [-1.5, 1.98, 0.36], scale: [0.08, 0.55, 0.08], material: 'darkSteel' },
          { id: 'pg1-r', kind: 'box', position: [-1.5, 1.98, -0.36], scale: [0.08, 0.55, 0.08], material: 'darkSteel' },
          { id: 'pg1-top', kind: 'box', position: [-1.5, 2.26, 0], scale: [0.1, 0.08, 0.8], material: 'darkSteel' },
          { id: 'pg2-l', kind: 'box', position: [1.5, 1.98, 0.36], scale: [0.08, 0.55, 0.08], material: 'darkSteel' },
          { id: 'pg2-r', kind: 'box', position: [1.5, 1.98, -0.36], scale: [0.08, 0.55, 0.08], material: 'darkSteel' },
          { id: 'pg2-top', kind: 'box', position: [1.5, 2.26, 0], scale: [0.1, 0.08, 0.8], material: 'darkSteel' },
          // Glider cart riding flush on top of rail (1.62 + 0.12 = 1.74 -> center at 1.92)
          { id: 'cart-body', kind: 'box', position: [x, 1.92, 0], scale: [0.95, 0.32, 0.52], material: 'accent:electric' },
          { id: 'cart-flag', kind: 'box', position: [x, 2.16, 0], scale: [0.12, 0.16, 0.04], material: 'matteObsidian' },
          // Low-friction brass pulley mounted at right rail end (x = 3.72)
          { id: 'pulley-wheel', kind: 'torus', position: [3.78, 1.88, 0], scale: [0.18, 0.18, 0.25], material: 'brass' },
          // Hanging slotted mass suspended vertically below pulley (x = 3.96)
          { id: 'hang-weight', kind: 'cylinder', position: [3.96, weightY, 0], scale: [0.16, 0.26, 0.16], material: 'brushedCopper' },
        ];

        return {
          experimentId: 'ef-track',
          time: t,
          bodies,
          vectors: [
            {
              id: 'v-vec',
              origin: [x, 2.25, 0],
              dir: [1, 0, 0],
              length: Math.min(1.6, 0.25 + vx * 0.24),
              accent: 'motion',
              label: '\\vec{v}',
              layer: 'kinematicVectors',
              formula: 'v(t) = a \\cdot t + v_0',
              magnitudeText: `${vx.toFixed(2).replace('.', ',')} m/s`,
              description: 'Geschwindigkeit des Luftkissen-Wagens entlang der Schiene.',
            },
            {
              id: 'f-tens',
              origin: [x + 0.5, 1.92, 0],
              dir: [1, 0, 0],
              length: Math.min(1.3, fTension * 0.22),
              accent: 'electric',
              label: '\\vec{F}_{\\text{Seil}}',
              layer: 'forceVectors',
              formula: 'F_{\\text{Seil}} = m_{\\text{W}} \\cdot a + F_{\\text{R}}',
              magnitudeText: `${fTension.toFixed(2).replace('.', ',')} N`,
              description: 'Zugkraft im Seil auf den Wagen — immer kleiner als m_A·g, weil auch die Anhängemasse beschleunigt wird.',
            },
            {
              id: 'f-hang',
              origin: [3.96, weightY - 0.14, 0],
              dir: [0, -1, 0],
              length: Math.min(1.1, mHang * CONST.g * 0.22),
              accent: 'lorentz',
              label: '\\vec{F}_{\\text{G,A}}',
              layer: 'forceVectors',
              formula: 'F_{\\text{G,A}} = m_{\\text{A}} \\cdot g',
              magnitudeText: `${(mHang * CONST.g).toFixed(2).replace('.', ',')} N`,
              description: 'Antreibende Gewichtskraft der Anhängemasse m_A über die Umlenkrolle.',
            },
          ],
          trails: [
            {
              id: 'pulley-string',
              points: [
                [x + 0.48, 1.92, 0],
                [3.78, 2.04, 0],
                [3.96, 1.88, 0],
                [3.96, weightY + 0.13, 0],
              ],
              accent: 'neutral',
            },
          ],
          annotations: [
            { id: 'ann-cart', position: [x, 2.35, 0], title: 'Luftkissen-Wagen (m_W)', detail: 'Schwebt nahezu reibungsfrei; wird zusammen mit m_A beschleunigt.' },
            { id: 'ann-pulley', position: [3.96, weightY + 0.25, 0], title: 'Anhängemasse (m_A)', detail: 'Klausur-Klassiker: Beide Massen werden beschleunigt → a = m_A·g / (m_W + m_A)!' },
          ],
          cameraPresets: [
            { id: 'overview', label: 'Gesamt', position: [0.4, 3.8, 7.6], target: [0.2, 1.5, 0] },
            { id: 'pulley', label: 'Umlenkrolle Detail', position: [3.8, 2.4, 2.6], target: [3.7, 1.6, 0] },
          ],
          coordinateLegend: { xAxis: '+x: Fahrbahn', yAxis: '+y: Höhe', zAxis: '+z: Tiefe' },
          plot: {
            title: 'Luftkissenfahrbahn: v(t) & Weg s(t)',
            xLabel: 'Zeit t [s]',
            yLabel: 'v [m/s] / s [m]',
            xMin: 0,
            xMax: Math.max(3, t + 0.5),
            yMin: 0,
            yMax: Math.max(5, vx * 1.25, sPhys * 1.15),
            cursorX: t,
            series: [
              { id: 'v', label: 'v(t) [m/s]', accent: 'motion', points: histV },
              { id: 's', label: 's(t) [m]', accent: 'electric', points: histS },
            ],
          },
          derivativeCascade: {
            title: 'Kinematik-Ableitungskaskade: s(t) → v(t) → a(t)',
            xLabel: 'Zeit t [s]',
            xMin: 0,
            xMax: Math.max(3, t + 0.5),
            cursorX: t,
            channels: [
              { title: 'Weg s(t)', yLabel: 's [m]', yMin: 0, yMax: Math.max(6, sPhys * 1.2), accent: 'electric', points: histS, currentValue: `${sPhys.toFixed(2).replace('.', ',')} m` },
              { title: 'Geschwindigkeit v(t) = ṡ(t)', yLabel: 'v [m/s]', yMin: 0, yMax: Math.max(5, vx * 1.3), accent: 'motion', points: histV, currentValue: `${vx.toFixed(2).replace('.', ',')} m/s` },
              { title: 'Beschleunigung a(t) = v̇(t)', yLabel: 'a [m/s²]', yMin: -3, yMax: Math.max(5, Math.abs(a) * 1.5), accent: 'lorentz', points: histA, currentValue: `${a.toFixed(2).replace('.', ',')} m/s²` },
            ],
          },
          statusBadge: sticking
            ? { label: 'Haftreibung (Stillstand)', detail: `F_G,A ≤ μ·m_W·g`, tone: 'warn' }
            : mHang <= 1e-6 && a < -0.01
              ? { label: 'Abbremsen durch Reibung', detail: `a = ${a.toFixed(2).replace('.', ',')} m/s²`, tone: 'warn' }
              : Math.abs(a) < 0.01
                ? { label: 'Gleichförmige Bewegung', detail: `a = 0 m/s²`, tone: 'ok' }
                : { label: 'Gleichmäßig beschleunigt', detail: `a = ${a.toFixed(2).replace('.', ',')} m/s²`, tone: 'ok' },
          readouts: [
            { label: 'Beschleunigung $a$', value: a.toFixed(2), unit: 'm/s²', accent: 'electric' },
            { label: 'Tempo $v(t)$', value: vx.toFixed(2), unit: 'm/s', accent: 'motion' },
            { label: 'Seilkraft $F_{\\text{Seil}}$', value: fTension.toFixed(2), unit: 'N', accent: 'lorentz' },
            { label: 'Gesamtmasse $m_{\\text{ges}}$', value: (mCart + mHang).toFixed(2), unit: 'kg', accent: 'neutral' },
          ],
          causalStepIndex: mHang > 0.01 ? 1 : 0,
          statusText:
            mHang <= 1e-6
              ? `Keine Anhängemasse ($m_{\\text{A}} = 0\\,\\text{kg}$): Seilkraft $F_{\\text{Seil}} = 0\\,\\text{N}$, ${a < -0.01 ? `Reibung bremst mit $a = ${a.toFixed(2).replace('.', ',')}\\,\\text{m/s}^2$` : 'gleichförmige Trägheitsbewegung ($a = 0$)'}.`
              : sticking
                ? `Haftreibung verhindert Bewegung: $m_{\\text{A}} g = ${(mHang * CONST.g).toFixed(2).replace('.', ',')}\\,\\text{N} \\le F_{\\text{R}} = ${(mu * mCart * CONST.g).toFixed(2).replace('.', ',')}\\,\\text{N}$ ($F_{\\text{Seil}} = m_{\\text{A}} g$).`
                : `Gekoppeltes System (Umlenkrolle): $a = \\frac{m_{\\text{A}} g - F_{\\text{R}}}{m_{\\text{W}} + m_{\\text{A}}} = ${a.toFixed(2).replace('.', ',')}\\,\\text{m/s}^2$ (Seilkraft $F_{\\text{Seil}} = ${fTension.toFixed(2).replace('.', ',')}\\,\\text{N} < m_{\\text{A}} g$).`,
          metrics: { a, vx, s: x + 3.6, fTension },
        };
      }

      // FULL OBLIQUE + HORIZONTAL + VERTICAL PROJECTILE MOTION LAB
      const h0 = num(params, 'height', 2.5);
      const v0 = num(params, 'v0', 7.5);
      const alphaDeg = num(params, 'angleDeg', 35);
      const alphaRad = (alphaDeg * Math.PI) / 180;
      const gLoc = num(params, 'gravity', CONST.g);
      const drag = num(params, 'dragCoeff', 0.02);
      const wind = num(params, 'wind', 0.0);

      // Analytical vacuum reference trajectory for instant Klausur comparison!
      const v0x = v0 * Math.cos(alphaRad);
      const v0y = v0 * Math.sin(alphaRad);
      const disc = Math.max(0, v0y * v0y + 2 * gLoc * h0);
      const tVacFlight = (v0y + Math.sqrt(disc)) / Math.max(0.2, gLoc);
      const vacRange = v0x * tVacFlight;
      const vacMaxH = v0y > 0 ? h0 + (v0y * v0y) / (2 * gLoc) : h0;

      const vacPts2D: Array<[number, number]> = [];
      const vacPts3D: Vec3[] = [];
      for (let i = 0; i <= 50; i++) {
        const tt = (i / 50) * tVacFlight;
        const px = v0x * tt;
        const py = Math.max(0, h0 + v0y * tt - 0.5 * gLoc * tt * tt);
        vacPts2D.push([px, py]);
        vacPts3D.push([Math.min(5.4, -3.8 + px * 0.48), 0.12 + py * 0.42, -0.18]);
      }

      const mountY = 0.12 + h0 * 0.42;
      const ballXScene = Math.min(5.4, Math.max(-5.2, -3.8 + x * 0.48));
      const ballYScene = 0.12 + y * 0.42;
      const landXScene = Math.min(5.2, -3.8 + vacRange * 0.48);

      const bodies: SceneBody3D[] = [
        // Telescoping aluminum tripod stand flush on y = 0 up to launcher pivot
        ...buildLabStand('launch-stand', -3.8, 0, Math.max(0.22, mountY - 0.14), 0.48),
        // Brass protractor mount housing & elevation angle quadrant
        { id: 'launch-pivot', kind: 'cylinder', position: [-3.8, mountY, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.24, 0.26, 0.24], material: 'brass', layer: 'apparatus' },
        { id: 'launch-breech', kind: 'cylinder', position: [-3.8 - Math.cos(alphaRad) * 0.22, mountY - Math.sin(alphaRad) * 0.22, 0], rotation: [0, 0, alphaRad - Math.PI / 2], scale: [0.16, 0.28, 0.16], material: 'brass', layer: 'apparatus' },
        { id: 'launch-spring', kind: 'helix', position: [-3.8 - Math.cos(alphaRad) * 0.08, mountY - Math.sin(alphaRad) * 0.08, 0], rotation: [0, 0, alphaRad - Math.PI / 2], scale: [0.09, 0.34, 0.09], material: 'enamelSilver', geo: { turns: 6, tubeRadius: 0.12 }, layer: 'apparatus' },
        // Tilting launch barrel aligned to exact angleDeg!
        {
          id: 'launch-barrel',
          kind: 'hollowCylinder',
          position: [-3.8 + Math.cos(alphaRad) * 0.45, mountY + Math.sin(alphaRad) * 0.45, 0],
          rotation: [0, 0, alphaRad - Math.PI / 2],
          scale: [0.14, 0.96, 0.14],
          material: 'darkSteel',
          geo: { innerRadius: 0.72 },
          layer: 'apparatus',
        },
        // Steel projectile ball
        { id: 'proj-ball', kind: 'sphere', position: [ballXScene, ballYScene, 0], scale: [0.15, 0.15, 0.15], material: 'glow:electric', layer: 'apparatus', castShadow: true },
        // Floor distance scale ruler & landing marker flush at y = 0.02
        { id: 'range-scale', kind: 'box', position: [0.7, 0.025, 0], scale: [9.4, 0.05, 0.44], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'vac-target', kind: 'ring', position: [landXScene, 0.058, 0], rotation: [-Math.PI / 2, 0, 0], scale: [0.28, 0.28, 1], material: 'accent:magnetic', layer: 'measuring' },
      ];
      // Brass elevation ticks on launcher protractor (0°..75°) & meter ticks along landing ruler
      for (let d = 0; d <= 75; d += 15) {
        const dr = (d * Math.PI) / 180;
        bodies.push({
          id: `launch-arc-${d}`,
          kind: 'box',
          position: [-3.8 + Math.cos(dr) * 0.56, mountY + Math.sin(dr) * 0.56, 0.14],
          rotation: [0, 0, dr],
          scale: [0.07, 0.02, 0.02],
          material: d === Math.round(alphaDeg / 15) * 15 ? 'enamelRed' : 'brass',
          layer: 'measuring',
        });
      }
      for (let mTick = 0; mTick <= 16; mTick += 2) {
        const mx = -3.8 + mTick * 0.48;
        if (mx > 5.2) break;
        bodies.push({
          id: `range-tick-${mTick}`,
          kind: 'box',
          position: [mx, 0.055, 0.16],
          scale: [0.03, 0.015, 0.12],
          material: 'brass',
          layer: 'measuring',
        });
      }

      const vRes = Math.hypot(vx, vy);
      const vectors: Vector3D[] = [
        {
          id: 'vx',
          origin: [ballXScene, ballYScene, 0],
          dir: [Math.sign(vx || 1), 0, 0],
          length: Math.min(1.4, Math.abs(vx) * 0.14),
          accent: 'motion',
          label: '\\vec{v}_x',
          layer: 'kinematicVectors',
          formula: 'v_x = v_0 \\cdot \\cos\\alpha',
          magnitudeText: `${vx.toFixed(2).replace('.', ',')} m/s`,
          description: 'Horizontale Geschwindigkeitskomponente: ohne Luftreibung streng konstant.',
        },
        {
          id: 'vy',
          origin: [ballXScene, ballYScene, 0],
          dir: [0, Math.sign(vy || -1), 0],
          length: Math.min(1.4, Math.abs(vy) * 0.14),
          accent: 'lorentz',
          label: '\\vec{v}_y',
          layer: 'kinematicVectors',
          formula: 'v_y(t) = v_0 \\sin\\alpha - g \\cdot t',
          magnitudeText: `${vy.toFixed(2).replace('.', ',')} m/s`,
          description: 'Vertikale Geschwindigkeitskomponente: wird durch g konstant nach unten geändert (am Scheitelpunkt 0).',
        },
        {
          id: 'vtot',
          origin: [ballXScene, ballYScene, 0],
          dir: [vx / Math.max(0.01, vRes), vy / Math.max(0.01, vRes), 0],
          length: Math.min(1.6, vRes * 0.14),
          accent: 'electron',
          label: '\\vec{v}',
          layer: 'kinematicVectors',
          detailOnly: true,
          formula: '\\vec{v} = \\vec{v}_x + \\vec{v}_y',
          magnitudeText: `${vRes.toFixed(2).replace('.', ',')} m/s`,
          description: 'Resultierende Bahngeschwindigkeit tangential zur Flugparabel.',
        },
        {
          id: 'fg-proj',
          origin: [ballXScene, ballYScene, 0],
          dir: [0, -1, 0],
          length: 0.65,
          accent: 'neutral',
          label: '\\vec{F}_{\\text{G}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{G}} = m \\cdot g',
          magnitudeText: `g = ${gLoc.toFixed(2).replace('.', ',')} m/s²`,
          description: 'Konstante Gewichtskraft senkrecht nach unten — sie allein krümmt die Flugbahn.',
        },
      ];
      if (Math.abs(wind) > 0.3) {
        vectors.push({
          id: 'wind-v',
          origin: [0, 3.6, -1.2],
          dir: [Math.sign(wind), 0, 0],
          length: Math.min(1.8, Math.abs(wind) * 0.2),
          accent: 'magnetic',
          label: '\\vec{v}_{\\text{Wind}}',
          layer: 'fieldVectors',
        });
      }

      const kindLabel =
        Math.abs(alphaDeg) < 2
          ? 'Waagerechter Wurf'
          : alphaDeg > 78
            ? 'Nahezu senkrechter Wurf'
            : alphaDeg < 0
              ? 'Abwärts-Schrägwurf'
              : 'Schräger Wurf';

      return {
        experimentId: 'ef-throw',
        time: t,
        bodies,
        vectors,
        trails: [
          { id: 'vac-parabola', points: vacPts3D, accent: 'magnetic' },
          { id: 'actual-throw', points: trail, accent: 'electric' },
        ],
        annotations: [
          { id: 'ann-cannon', position: [-3.8, mountY + 0.45, 0], title: `Wurfmaschine (α = ${alphaDeg}°)`, detail: 'Winkel α stufenlos von −45° (abwärts) über 0° (waagerecht) bis +85° (senkrecht) verstellbar.' },
          { id: 'ann-target', position: [landXScene, 0.25, 0], title: 'Vakuum-Zielpunkt', detail: `Theoretische Vakuum-Wurfweite s = ${vacRange.toFixed(2)} m (blaue Kurve) vs. reale Bahn mit Luftreibung/Wind (gelb).` },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 3.6, 11.8], target: [0.3, 1.7, 0] },
          { id: 'launch', label: 'Abwurf', position: [-2.1, mountY + 0.6, 2.6], target: [-3.6, mountY, 0] },
          { id: 'apex', label: 'Scheitelpunkt', position: [Math.min(2.5, -3.8 + vacRange * 0.24), Math.max(2.0, 0.2 + vacMaxH * 0.42), 4.6], target: [Math.min(2.5, -3.8 + vacRange * 0.24), Math.max(1.2, 0.12 + vacMaxH * 0.36), 0] },
        ],
        coordinateLegend: { xAxis: '+x: Wurfweite (s)', yAxis: '+y: Höhe (h)', zAxis: '+z: Querachse' },
        view2D: {
          kind: 'vectorDiagram',
          title: `2D-Stroboskop & Geschwindigkeitszerlegung (${kindLabel})`,
          variant: 'throw',
          throwData: {
            h0,
            v0,
            angleDeg: alphaDeg,
            xNow: x,
            yNow: y,
            vx,
            vy,
            apexY: Math.max(vacMaxH, apexY),
            points: vacPts2D,
          },
        },
        plot: {
          title: `${kindLabel}: Bahnkurve y(x) — Real vs. Vakuum`,
          xLabel: 'Weite x [m]',
          yLabel: 'Höhe y [m]',
          xMin: 0,
          xMax: Math.max(4, vacRange * 1.2),
          yMin: 0,
          yMax: Math.max(3, vacMaxH * 1.2),
          cursorX: x,
          series: [
            { id: 'real', label: 'Reale Bahn y(x) [m]', accent: 'electric', points: histS },
            { id: 'vac', label: 'Vakuum-Parabel [m]', accent: 'magnetic', points: vacPts2D },
          ],
        },
        readouts: [
          { label: 'Wurfweite (Vakuum)', value: vacRange.toFixed(2), unit: 'm', accent: 'magnetic' },
          { label: 'Scheitelhöhe $h_{\\max}$', value: Math.max(vacMaxH, apexY).toFixed(2), unit: 'm', accent: 'electric' },
          { label: 'Flugdauer $t_{\\text{Flug}}$', value: tVacFlight.toFixed(2), unit: 's', accent: 'neutral' },
          { label: 'Tempo $|v(t)|$', value: Math.hypot(vx, vy).toFixed(2), unit: 'm/s', accent: 'motion' },
        ],
        causalStepIndex: vy > 0 ? 1 : 2,
        statusText: `${kindLabel} (α = ${alphaDeg}°, g = ${gLoc.toFixed(2)} m/s², c_w = ${drag.toFixed(2)}, Wind = ${wind.toFixed(1)} m/s): Scheitel ${vacMaxH.toFixed(2)} m, Vakuum-Weite ${vacRange.toFixed(2)} m.`,
        metrics: { range: vacRange, tFlight: tVacFlight, vx, vy: Math.abs(vy), angleDeg: alphaDeg, maxH: vacMaxH },
      };
    },
  };
}

/** 0.1 Schiefe Ebene mit separater Haft- & Gleitreibung (μ_H vs μ_G) & Seilzugkraft unter Winkel β */
export function createInclineRuntime(): ExperimentRuntime {
  let t = 0;
  let sPos = -1.6;
  let v = 0;
  let histV: Array<[number, number]> = [];

  return {
    reset() {
      t = 0;
      sPos = -1.6;
      v = 0;
      histV = [[0, 0]];
    },
    step(dt, params) {
      const deg = num(params, 'angle', 28);
      const rad = (deg * Math.PI) / 180;
      const m = num(params, 'mass', 2.0);
      const muStatic = num(params, 'muStatic', 0.32);
      const muKinetic = num(params, 'mu', 0.22);
      const fPull = num(params, 'pullForce', 0);
      const pullRad = (num(params, 'pullAngle', 0) * Math.PI) / 180;

      const fh = m * CONST.g * Math.sin(rad);
      const fn = Math.max(0, m * CONST.g * Math.cos(rad) - fPull * Math.sin(pullRad));
      const fPullPar = fPull * Math.cos(pullRad); // pulls UP the ramp
      const fNetNoFric = fh - fPullPar; // positive = down ramp

      let a = 0;
      if (Math.abs(v) < 0.02) {
        if (Math.abs(fNetNoFric) <= muStatic * fn) {
          a = 0;
          v = 0;
        } else {
          a = (fNetNoFric - Math.sign(fNetNoFric) * muKinetic * fn) / Math.max(0.2, m);
        }
      } else {
        a = (fNetNoFric - Math.sign(v) * muKinetic * fn) / Math.max(0.2, m);
      }

      t += dt;
      v += a * dt;
      sPos += v * dt * 0.55;
      if (sPos > 2.0 || sPos < -2.2) {
        sPos = -1.6;
        v = 0;
        t = 0;
        histV = [[0, 0]];
        return;
      }
      histV.push([t, v]);
      if (histV.length > 220) histV.shift();
    },
    snapshot(params) {
      const deg = num(params, 'angle', 28);
      const rad = (deg * Math.PI) / 180;
      const m = num(params, 'mass', 2.0);
      const muStatic = num(params, 'muStatic', 0.32);
      const muKinetic = num(params, 'mu', 0.22);
      const fPull = num(params, 'pullForce', 0);
      const pullRad = (num(params, 'pullAngle', 0) * Math.PI) / 180;

      const fg = m * CONST.g;
      const fh = fg * Math.sin(rad);
      const fn = Math.max(0, fg * Math.cos(rad) - fPull * Math.sin(pullRad));
      const frMax = muStatic * fn;
      const frKin = muKinetic * fn;
      const fNetNoFric = fh - fPull * Math.cos(pullRad);
      const sticks = Math.abs(v) < 0.02 && Math.abs(fNetNoFric) <= frMax;
      const a = sticks ? 0 : (fNetNoFric - Math.sign(v || fNetNoFric) * frKin) / Math.max(0.2, m);

      const rampLen = 5.0;
      const pivotX = 2.3;
      const pivotY = 0.14;
      const rampCenterX = pivotX - (rampLen * 0.5) * Math.cos(rad);
      const rampCenterY = pivotY + (rampLen * 0.5) * Math.sin(rad);

      const distFromCenter = sPos;
      const bx = rampCenterX + distFromCenter * Math.cos(rad) + 0.34 * Math.sin(rad);
      const by = rampCenterY - distFromCenter * Math.sin(rad) + 0.34 * Math.cos(rad);

      const topRampX = pivotX - rampLen * Math.cos(rad);
      const topRampY = pivotY + rampLen * Math.sin(rad);
      const bodies: SceneBody3D[] = [
        // Heavy bench base plate flush at y = 0 + brass pivot hinge assembly at right corner
        { id: 'inc-base', kind: 'box', position: [0, 0.06, 0], scale: [6.6, 0.12, 2.3], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'inc-hinge', kind: 'cylinder', position: [pivotX, pivotY, 0], rotation: [Math.PI / 2, 0, 0], scale: [0.12, 1.62, 0.12], material: 'brass', layer: 'apparatus' },
        // Support jack column + brass height-locking collar on left side exactly meeting ramp underside
        ...buildLabStand('inc-jack', rampCenterX - 1.8 * Math.cos(rad), 0, Math.max(0.2, rampCenterY + 1.8 * Math.sin(rad) - 0.12), 0.34),
        { id: 'inc-lock', kind: 'cylinder', position: [rampCenterX - 1.8 * Math.cos(rad), Math.max(0.28, (rampCenterY + 1.8 * Math.sin(rad)) * 0.55), 0], scale: [0.11, 0.12, 0.11], material: 'brass', layer: 'apparatus' },
        // Aluminum inclined plane with machined side guard rails
        { id: 'ramp', kind: 'box', position: [rampCenterX, rampCenterY, 0], rotation: [0, 0, -rad], scale: [rampLen, 0.16, 1.5], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'ramp-rail-f', kind: 'box', position: [rampCenterX, rampCenterY + 0.07, 0.72], rotation: [0, 0, -rad], scale: [rampLen, 0.06, 0.06], material: 'darkSteel', layer: 'apparatus' },
        { id: 'ramp-rail-b', kind: 'box', position: [rampCenterX, rampCenterY + 0.07, -0.72], rotation: [0, 0, -rad], scale: [rampLen, 0.06, 0.06], material: 'darkSteel', layer: 'apparatus' },
        // Precision pulley mounted at upper end of incline
        { id: 'inc-pulley', kind: 'cylinder', position: [topRampX - 0.16 * Math.cos(rad), topRampY + 0.18 + 0.16 * Math.sin(rad), 0], rotation: [Math.PI / 2, 0, 0], scale: [0.18, 0.1, 0.18], material: 'brass', layer: 'apparatus' },
        // Friction test block (copper mass + friction sole pad) resting cleanly on top of ramp surface
        { id: 'block', kind: 'box', position: [bx, by, 0], rotation: [0, 0, -rad], scale: [0.84, 0.46, 0.74], material: 'brushedCopper', layer: 'apparatus', castShadow: true },
        { id: 'block-sole', kind: 'box', position: [bx - 0.25 * Math.sin(rad), by - 0.25 * Math.cos(rad), 0], rotation: [0, 0, -rad], scale: [0.84, 0.05, 0.74], material: 'rubberFoot', layer: 'apparatus' },
      ];
      // Calibrated brass protractor quadrant ticks (0°..50°) near right pivot hinge
      for (let aDeg = 0; aDeg <= 50; aDeg += 10) {
        const ar = (aDeg * Math.PI) / 180;
        bodies.push({
          id: `inc-deg-${aDeg}`,
          kind: 'box',
          position: [pivotX - Math.cos(ar) * 1.15, pivotY + Math.sin(ar) * 1.15, 0.82],
          rotation: [0, 0, -ar],
          scale: [0.09, 0.024, 0.024],
          material: aDeg === Math.round(deg / 10) * 10 ? 'enamelRed' : 'brass',
          layer: 'measuring',
        });
      }

      const fScale = 0.055;
      const vectors: Vector3D[] = [
        {
          id: 'fg',
          origin: [bx, by, 0],
          dir: [0, -1, 0],
          length: fg * fScale,
          accent: 'neutral',
          label: '\\vec{F}_{\\text{G}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{G}} = m \\cdot g',
          magnitudeText: `${fg.toFixed(2).replace('.', ',')} N`,
          description: 'Gesamte Gewichtskraft senkrecht nach unten — zerlegt in Hangabtriebs- und Normalkraft.',
        },
        {
          id: 'fh',
          origin: [bx, by, 0],
          dir: [Math.cos(rad), -Math.sin(rad), 0],
          length: fh * fScale,
          accent: 'electric',
          label: '\\vec{F}_{\\text{H}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{H}} = F_{\\text{G}} \\cdot \\sin\\alpha',
          magnitudeText: `${fh.toFixed(2).replace('.', ',')} N`,
          description: 'Hangabtriebskraft parallel zur Ebene: treibt den Klotz bergab.',
        },
        {
          id: 'fn',
          origin: [bx, by, 0],
          dir: [Math.sin(rad), Math.cos(rad), 0],
          length: fn * fScale,
          accent: 'magnetic',
          label: '\\vec{F}_{\\text{N}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{N}} = F_{\\text{G}} \\cdot \\cos\\alpha',
          magnitudeText: `${fn.toFixed(2).replace('.', ',')} N`,
          description: 'Normalkraft senkrecht zur Ebene: bestimmt direkt die maximale Reibungskraft.',
        },
      ];
      const frMag = sticks ? Math.abs(fNetNoFric) : frKin;
      const frOpposeSign = sticks ? Math.sign(fNetNoFric) : Math.sign(v || fNetNoFric);
      if (frMag > 0.05 && frOpposeSign !== 0) {
        vectors.push({
          id: 'fr',
          origin: [bx, by, 0],
          dir: [-frOpposeSign * Math.cos(rad), frOpposeSign * Math.sin(rad), 0],
          length: Math.min(1.6, frMag * fScale),
          accent: 'lorentz',
          label: '\\vec{F}_{\\text{R}}',
          layer: 'forceVectors',
          formula: sticks ? 'F_{\\text{Haft}} \\le \\mu_{\\text{H}} \\cdot F_{\\text{N}}' : 'F_{\\text{R}} = \\mu_{\\text{G}} \\cdot F_{\\text{N}}',
          magnitudeText: `${frMag.toFixed(2).replace('.', ',')} N`,
          description: sticks
            ? 'Haftreibungskraft entgegen der drohenden Bewegungsrichtung — verhindert das Rutschen, solange |F_H − F_Zug,∥| ≤ μ_H · F_N.'
            : frOpposeSign < 0
              ? 'Gleitreibungskraft bergab (entgegen der Aufwärtsbewegung durch F_Zug).'
              : 'Gleitreibungskraft bergauf (entgegen der Abwärtsbewegung).',
        });
      }
      if (fPull > 0.2) {
        const totalAng = rad + pullRad;
        vectors.push({
          id: 'fpull',
          origin: [bx, by, 0],
          dir: [-Math.cos(totalAng), Math.sin(totalAng), 0],
          length: Math.min(1.8, fPull * fScale),
          accent: 'motion',
          label: '\\vec{F}_{\\text{Zug}}',
          layer: 'forceVectors',
          formula: 'F_{\\text{Zug,}\\parallel} = F_{\\text{Zug}} \\cdot \\cos\\beta',
          magnitudeText: `${fPull.toFixed(1).replace('.', ',')} N`,
          description: 'Externe Zugkraft schräg nach oben — entlastet bei β > 0 zugleich die Normalkraft.',
        });
      }

      return {
        experimentId: 'ef-incline',
        time: t,
        bodies,
        vectors,
        trails: [],
        annotations: [
          { id: 'ann-blk', position: [bx, by + 0.55, 0], title: 'Kräftezerlegung am Klotz', detail: `Haftgrenze $F_{\\text{H,max}} = ${frMax.toFixed(1).replace('.', ',')}\\,\\text{N}$ vs. Hangabtrieb $F_{\\text{H}} = ${fh.toFixed(1).replace('.', ',')}\\,\\text{N}$.` },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.3, 3.6, 9.2], target: [0.0, 1.8, 0] },
          { id: 'block', label: 'Klotz & Kräfte', position: [bx + 0.6, by + 0.8, 3.0], target: [bx, by, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Horizontal', yAxis: '+y: Vertikal', zAxis: '+z: Tiefe' },
        view2D: {
          kind: 'vectorDiagram',
          title: '2D-Kräfteparallelogramm an der schiefen Ebene',
          variant: 'incline',
          incline: {
            angleDeg: deg,
            fg,
            fh,
            fn,
            fr: sticks ? Math.abs(fNetNoFric) : frKin,
            mu: sticks ? muStatic : muKinetic,
            sliding: !sticks,
          },
        },
        plot: {
          title: 'Kräftebilanz an der schiefen Ebene',
          xLabel: 'Kraftkomponente',
          yLabel: 'F [N]',
          xMin: 0,
          xMax: 4,
          yMin: 0,
          yMax: Math.max(25, fg * 1.1),
          series: [],
          bars: [
            { label: 'F_G', value: fg, max: Math.max(25, fg * 1.1), accent: 'neutral' },
            { label: 'F_H', value: fh, max: Math.max(25, fg * 1.1), accent: 'electric' },
            { label: 'F_N', value: fn, max: Math.max(25, fg * 1.1), accent: 'magnetic' },
            { label: 'F_R', value: sticks ? Math.abs(fNetNoFric) : frKin, max: Math.max(25, fg * 1.1), accent: 'lorentz' },
          ],
        },
        statusBadge: sticks
          ? { label: 'Haftreibung (Stillstand)', detail: `|F_H − F_Zug,∥| ≤ μ_H·F_N`, tone: 'ok' }
          : { label: 'Gleitbewegung aktiv', detail: `a = ${a.toFixed(2).replace('.', ',')} m/s²`, tone: 'warn' },
        readouts: [
          { label: 'Hangabtrieb $F_{\\text{H}}$', value: fh.toFixed(2), unit: 'N', accent: 'electric' },
          { label: 'Normalkraft $F_{\\text{N}}$', value: fn.toFixed(2), unit: 'N', accent: 'magnetic' },
          { label: 'Haft-/Gleitreibung', value: sticks ? `${Math.abs(fNetNoFric).toFixed(1)} (Haft)` : `${frKin.toFixed(1)} (Gleit)`, unit: 'N', accent: 'lorentz' },
          { label: 'Beschleunigung $a$', value: a.toFixed(2), unit: 'm/s²', accent: 'motion' },
        ],
        causalStepIndex: sticks ? 2 : 3,
        statusText: sticks
          ? `Haftreibung hält Klotz fest (|F_H − F_Zug| ≤ μ_H·F_N = ${frMax.toFixed(1)} N).`
          : `Gleitbewegung (μ_G = ${muKinetic.toFixed(2)}): a = ${a.toFixed(2)} m/s² (Zugkraft F_Zug = ${fPull.toFixed(1)} N unter β = ${num(params, 'pullAngle', 0)}°).`,
        metrics: { fh, fn, fr: frKin, a },
      };
    },
  };
}

/** 0.2 Stoß-Labor mit stufenloser Stoßzahl k (0 = unelastisch, 0..1 = teilelastisch, 1 = elastisch!) */
export function createCollisionRuntime(): ExperimentRuntime {
  let t = 0;
  let x1 = -2.4;
  let x2 = 1.6;
  let v1 = 3.2;
  let v2 = -1.0;
  let collided = false;
  let eKinInit = 0;

  return {
    reset(params) {
      t = 0;
      x1 = -2.4;
      x2 = 1.6;
      v1 = num(params, 'v1', 3.2);
      v2 = num(params, 'v2', -1.0);
      collided = false;
      const m1 = num(params, 'm1', 1.5);
      const m2 = num(params, 'm2', 2.0);
      eKinInit = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;
    },
    step(dt, params) {
      const m1 = num(params, 'm1', 1.5);
      const m2 = num(params, 'm2', 2.0);
      const kRest = num(params, 'restitution', 1.0); // 0 = inelastic, 1 = elastic!

      t += dt;
      x1 += v1 * dt * 0.55;
      x2 += v2 * dt * 0.55;

      // Exact bumper clearance distance = 1.18 (0.55 half-width × 2 + 0.08 bumper)
      if (!collided && x2 - x1 <= 1.18 && v1 > v2) {
        collided = true;
        const v1New = (m1 * v1 + m2 * v2 - m2 * kRest * (v1 - v2)) / (m1 + m2);
        const v2New = (m1 * v1 + m2 * v2 + m1 * kRest * (v1 - v2)) / (m1 + m2);
        v1 = v1New;
        v2 = v2New;
      }

      if (x1 < -4.2 || x2 > 4.2 || t > 7.0) {
        this.reset(params);
      }
    },
    snapshot(params) {
      const m1 = num(params, 'm1', 1.5);
      const m2 = num(params, 'm2', 2.0);
      const kRest = num(params, 'restitution', 1.0);
      const pTot = m1 * v1 + m2 * v2;
      const eKin = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;
      const deltaE = Math.max(0, eKinInit - eKin);

      const bodies: SceneBody3D[] = [
        ...buildLabStand('col-st-l', -3.6, 0, 0.36, 0.34),
        ...buildLabStand('col-st-r', 3.6, 0, 0.36, 0.34),
        // Precision triangular air-track rail + rubber end stops
        { id: 'col-rail', kind: 'box', position: [0, 0.44, 0], scale: [8.8, 0.16, 0.92], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'col-stop-l', kind: 'box', position: [-4.32, 0.68, 0], scale: [0.16, 0.36, 0.84], material: 'rubberFoot', layer: 'apparatus' },
        { id: 'col-stop-r', kind: 'box', position: [4.32, 0.68, 0], scale: [0.16, 0.36, 0.84], material: 'rubberFoot', layer: 'apparatus' },
        // Twin optical photogate measurement bridges straddling the air track
        { id: 'col-g1-l', kind: 'box', position: [-1.8, 1.02, 0.56], scale: [0.1, 1.0, 0.08], material: 'darkSteel', layer: 'measuring' },
        { id: 'col-g1-r', kind: 'box', position: [-1.8, 1.02, -0.56], scale: [0.1, 1.0, 0.08], material: 'darkSteel', layer: 'measuring' },
        { id: 'col-g1-t', kind: 'box', position: [-1.8, 1.5, 0], scale: [0.12, 0.08, 1.2], material: 'darkSteel', layer: 'measuring' },
        { id: 'col-g2-l', kind: 'box', position: [1.8, 1.02, 0.56], scale: [0.1, 1.0, 0.08], material: 'darkSteel', layer: 'measuring' },
        { id: 'col-g2-r', kind: 'box', position: [1.8, 1.02, -0.56], scale: [0.1, 1.0, 0.08], material: 'darkSteel', layer: 'measuring' },
        { id: 'col-g2-t', kind: 'box', position: [1.8, 1.5, 0], scale: [0.12, 0.08, 1.2], material: 'darkSteel', layer: 'measuring' },
        // Precision air-track gliders with mass weight posts & interchangeable elastic/inelastic bumpers
        { id: 'cart-1', kind: 'box', position: [x1, 0.82, 0], scale: [1.0, 0.54, 0.68], material: 'accent:electric', layer: 'apparatus', castShadow: true },
        { id: 'cart-1-flag', kind: 'box', position: [x1, 1.22, 0], scale: [0.14, 0.26, 0.04], material: 'darkSteel', layer: 'measuring' },
        {
          id: 'bumper-1',
          kind: kRest > 0.25 ? 'helix' : 'cylinder',
          position: [x1 + 0.56, 0.82, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: kRest > 0.25 ? [0.1, 0.14, 0.1] : [0.12, 0.12, 0.12],
          material: kRest > 0.25 ? 'enamelSilver' : 'rubberFoot',
          geo: kRest > 0.25 ? { turns: 5, tubeRadius: 0.14 } : undefined,
          layer: 'apparatus',
        },
        { id: 'cart-2', kind: 'box', position: [x2, 0.82, 0], scale: [1.0, 0.54, 0.68], material: 'accent:magnetic', layer: 'apparatus', castShadow: true },
        { id: 'cart-2-flag', kind: 'box', position: [x2, 1.22, 0], scale: [0.14, 0.26, 0.04], material: 'darkSteel', layer: 'measuring' },
        { id: 'bumper-2', kind: 'cylinder', position: [x2 - 0.54, 0.82, 0], rotation: [0, 0, Math.PI / 2], scale: [0.12, 0.08, 0.12], material: kRest > 0.25 ? 'brass' : 'rubberFoot', layer: 'apparatus' },
      ];
      for (let gx = -3.6; gx <= 3.6; gx += 0.9) {
        bodies.push({
          id: `col-tick-${gx.toFixed(1)}`,
          kind: 'box',
          position: [gx, 0.525, 0.42],
          scale: [0.025, 0.014, 0.1],
          material: 'brass',
          layer: 'measuring',
        });
      }

      const vectors: Vector3D[] = [];
      if (Math.abs(v1) > 0.05) {
        vectors.push({
          id: 'p1',
          origin: [x1, 1.28, 0],
          dir: [Math.sign(v1), 0, 0],
          length: Math.min(1.6, Math.abs(v1) * 0.35),
          accent: 'motion',
          label: '\\vec{p}_1',
          layer: 'kinematicVectors',
          formula: 'p_1 = m_1 \\cdot v_1',
          magnitudeText: `${(m1 * v1).toFixed(2).replace('.', ',')} Ns`,
          description: 'Impuls des ersten Wagens: ändert sich beim Stoß exakt um −Δp des zweiten Wagens.',
        });
      }
      if (Math.abs(v2) > 0.05) {
        vectors.push({
          id: 'p2',
          origin: [x2, 1.28, 0],
          dir: [Math.sign(v2), 0, 0],
          length: Math.min(1.6, Math.abs(v2) * 0.35),
          accent: 'lorentz',
          label: '\\vec{p}_2',
          layer: 'kinematicVectors',
          formula: 'p_2 = m_2 \\cdot v_2',
          magnitudeText: `${(m2 * v2).toFixed(2).replace('.', ',')} Ns`,
          description: 'Impuls des zweiten Wagens: Gesamtimpuls p₁ + p₂ bleibt bei jedem Stoß erhalten.',
        });
      }

      const barMax = Math.max(12, eKinInit * 1.2, Math.abs(pTot) * 1.4);
      const kindStr = kRest >= 0.98 ? 'Elastisch (k = 1)' : kRest <= 0.02 ? 'Vollkommen unelastisch (k = 0)' : `Teilelastisch (k = ${kRest.toFixed(2)})`;

      return {
        experimentId: 'ef-collision',
        time: t,
        bodies,
        vectors,
        trails: [],
        annotations: [
          { id: 'ann-col-c1', position: [x1, 1.45, 0], title: `Wagen 1 ($m_1 = ${m1.toFixed(1).replace('.', ',')}\\,\\text{kg}$)`, detail: 'Federstoßdämpfer überträgt beim elastischen Stoß nahezu die gesamte kinetische Energie.' },
          { id: 'ann-col-c2', position: [x2, 1.45, 0], title: `Wagen 2 ($m_2 = ${m2.toFixed(1).replace('.', ',')}\\,\\text{kg}$)`, detail: 'Bei Stoßzahl $k = 0$ koppeln beide Wagen (unelastisch): $E_{\\text{kin}}$ sinkt, Impuls $p$ bleibt exakt konstant!' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0, 3.2, 7.6], target: [0, 0.9, 0] },
          { id: 'impact', label: 'Stoßzone', position: [(x1 + x2) * 0.5, 1.8, 3.2], target: [(x1 + x2) * 0.5, 0.85, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Stoßachse', yAxis: '+y: Höhe', zAxis: '+z: Tiefe' },
        plot: {
          title: `Impuls- & Energiebilanz (${kindStr})`,
          xLabel: 'Erhaltungsgröße',
          yLabel: 'Wert',
          xMin: 0,
          xMax: 3,
          yMin: 0,
          yMax: barMax,
          series: [],
          bars: [
            { label: 'Impuls |p_ges| [Ns]', value: Math.abs(pTot), max: barMax, accent: 'motion' },
            { label: 'E_kin [J]', value: eKin, max: barMax, accent: 'electric' },
            { label: 'ΔE Wärme [J]', value: deltaE, max: barMax, accent: 'lorentz' },
          ],
        },
        readouts: [
          { label: 'Gesamtimpuls p_ges', value: pTot.toFixed(2), unit: 'Ns', accent: 'motion' },
          { label: 'Kinetische Energie', value: eKin.toFixed(2), unit: 'J', accent: 'electric' },
          { label: 'Umgewandelt ΔE', value: deltaE.toFixed(2), unit: 'J', accent: 'lorentz' },
          { label: 'Wagen v₁ / v₂', value: `${v1.toFixed(1)} / ${v2.toFixed(1)}`, unit: 'm/s', accent: 'magnetic' },
        ],
        causalStepIndex: collided ? 2 : 0,
        statusText: collided
          ? `${kindStr}: Gesamtimpuls p = ${pTot.toFixed(2)} Ns exakt erhalten, ΔE_kin = ${deltaE.toFixed(2)} J in Verformung/Wärme.`
          : `Vor dem Stoß (k = ${kRest.toFixed(2)}): p_ges = ${pTot.toFixed(2)} Ns, E_kin = ${eKin.toFixed(2)} J.`,
        metrics: { pTot, eKin, deltaE, collided: collided ? 1 : 0 },
      };
    },
  };
}

/** 0.3 Kreisbewegung, Kepler 1–3 & Fluchtgeschwindigkeit (Kreis / Ellipse / Parabel / Hyperbel!) */
export function createCircleKeplerRuntime(): ExperimentRuntime {
  const GM = 14.0;
  let t = 0;
  let px = 3.0;
  let pz = 0;
  let vx = 0;
  let vz = 2.16;
  let trail: Vec3[] = [];
  let histSpeed: Array<[number, number]> = [];

  return {
    reset(params) {
      t = 0;
      const r0 = num(params, 'radius', 3.0);
      const vFactor = num(params, 'vFactor', 0.85); // 1.0 = circle, sqrt(2) = escape!
      const vCirc = Math.sqrt(GM / Math.max(0.8, r0));
      px = r0;
      pz = 0;
      vx = 0;
      vz = vCirc * vFactor;
      trail = [[px, 1.0, pz]];
      histSpeed = [[0, vz]];
    },
    step(dt, params) {
      const next = rk4Step(
        (_tt, s) => {
          const r2 = s[0] * s[0] + s[1] * s[1];
          const r = Math.max(0.55, Math.sqrt(r2));
          const acc = -GM / (r * r * r);
          return [s[2], s[3], acc * s[0], acc * s[1]];
        },
        t,
        [px, pz, vx, vz],
        dt
      );
      t += dt;
      px = next[0];
      pz = next[1];
      vx = next[2];
      vz = next[3];

      if (Math.hypot(px, pz) > 10.5) {
        this.reset(params);
        return;
      }

      trail.push([px, 1.0, pz]);
      if (trail.length > 260) trail.shift();
      histSpeed.push([t, Math.hypot(vx, vz)]);
      if (histSpeed.length > 200) histSpeed.shift();
    },
    snapshot(params) {
      const m = num(params, 'mass', 1.0);
      const r0 = num(params, 'radius', 3.0);
      const vFactor = num(params, 'vFactor', 0.85);
      const r = Math.hypot(px, pz);
      const speed = Math.hypot(vx, vz);
      const fz = (m * speed * speed) / Math.max(0.3, r);
      const eSpec = 0.5 * speed * speed - GM / Math.max(0.4, r);
      const orbitType =
        eSpec >= 0.05
          ? 'Hyperbel (Entkommen > v_Flucht)'
          : eSpec > -0.05
            ? 'Parabel (Fluchtgeschwindigkeit √2·v_K)'
            : Math.abs(vFactor - 1.0) < 0.03
              ? 'Kreisbahn (ε ≈ 0)'
              : 'Ellipsenbahn (Kepler 1–3)';

      const aSemi = eSpec < -0.05 ? -GM / (2 * eSpec) : r0;
      const period = eSpec < -0.05 ? 2 * Math.PI * Math.sqrt((aSemi * aSemi * aSemi) / GM) : Infinity;
      const keplerConst = Number.isFinite(period) ? (period * period) / Math.pow(aSemi, 3) : 0;

      const bodies: SceneBody3D[] = [
        // Precision museum Orrery pedestal & brass solar spindle flush at y = 0
        { id: 'orb-base', kind: 'cylinder', position: [0, 0.07, 0], scale: [1.05, 0.14, 1.05], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'orb-spindle', kind: 'cylinder', position: [0, 0.48, 0], scale: [0.07, 0.72, 0.07], material: 'brass', layer: 'apparatus' },
        // Glowing central star + translucent solar corona shell
        { id: 'central-star', kind: 'sphere', position: [0, 1.0, 0], scale: [0.54, 0.54, 0.54], material: 'tungstenHot', layer: 'apparatus' },
        { id: 'star-corona', kind: 'sphere', position: [0, 1.0, 0], scale: [0.7, 0.7, 0.7], material: 'translucent:electric', layer: 'housing' },
        // Orbiting planet + equatorial ring + tiny orbiting moon indicator
        { id: 'planet', kind: 'sphere', position: [px, 1.0, pz], scale: [0.22, 0.22, 0.22], material: 'accent:magnetic', layer: 'apparatus', castShadow: true },
        { id: 'planet-ring', kind: 'torus', position: [px, 1.0, pz], rotation: [Math.PI / 2.4, 0.3, 0], scale: [0.34, 0.34, 0.035], material: 'brass', layer: 'apparatus' },
        { id: 'planet-moon', kind: 'sphere', position: [px + Math.cos(t * 4.5) * 0.42, 1.04, pz + Math.sin(t * 4.5) * 0.42], scale: [0.055, 0.055, 0.055], material: 'ceramicWhite', layer: 'micro' },
        // Graduated ecliptic brass reference ring at radius r0
        { id: 'ref-circle', kind: 'torus', position: [0, 1.0, 0], rotation: [Math.PI / 2, 0, 0], scale: [r0, r0, 0.045], material: 'brass', layer: 'measuring' },
        { id: 'ref-outer', kind: 'torus', position: [0, 1.0, 0], rotation: [Math.PI / 2, 0, 0], scale: [r0 * 1.35, r0 * 1.35, 0.025], material: 'wireframeCage', layer: 'measuring' },
      ];
      // 12 ecliptic 30°-azimuth brass graduation ticks around r0
      for (let k = 0; k < 12; k++) {
        const ang = (k / 12) * Math.PI * 2;
        bodies.push({
          id: `orb-tick-${k}`,
          kind: 'box',
          position: [Math.cos(ang) * r0, 1.0, Math.sin(ang) * r0],
          rotation: [0, -ang, 0],
          scale: [k % 3 === 0 ? 0.22 : 0.12, 0.03, 0.03],
          material: k === 0 ? 'enamelRed' : 'brass',
          layer: 'measuring',
        });
      }

      return {
        experimentId: 'ef-circle-kepler',
        time: t,
        bodies,
        vectors: [
          {
            id: 'v-orb',
            origin: [px, 1.0, pz],
            dir: [vx, 0, vz],
            length: Math.min(1.6, speed * 0.42),
            accent: 'motion',
            label: '\\vec{v}',
            layer: 'kinematicVectors',
            formula: 'v_{\\text{K}} = \\sqrt{\\frac{G \\cdot M}{r}}',
            magnitudeText: `${speed.toFixed(2).replace('.', ',')} (rel.)`,
            description: 'Momentane Bahngeschwindigkeit tangential zur Bahn: wächst in Sonnennähe (Perihel) wegen des 2. Kepler-Gesetzes.',
          },
          {
            id: 'fg-orb',
            origin: [px, 1.0, pz],
            dir: [-px, 0, -pz],
            length: Math.min(1.6, (GM / Math.max(0.6, r * r)) * 0.45),
            accent: 'lorentz',
            label: '\\vec{F}_{\\text{G}} = \\vec{F}_{\\text{Z}}',
            layer: 'forceVectors',
            formula: 'F_{\\text{G}} = G \\frac{M \\cdot m}{r^2}',
            magnitudeText: `${fz.toFixed(2).replace('.', ',')} N`,
            description: 'Gravitationskraft zeigt stets radial zum Zentralkörper und liefert die notwendige Zentripetalkraft.',
          },
        ],
        trails: [{ id: 'orbit-trail', points: trail, accent: 'magnetic' }],
        annotations: [
          { id: 'ann-star', position: [0, 1.95, 0], title: 'Zentralkörper (Brennpunkt)', detail: 'Nach dem 1. Kepler-Gesetz steht das Zentralgestirn in einem Brennpunkt der Bahnellipse.' },
          { id: 'ann-planet', position: [px * 1.12, 1.38, pz * 1.12], title: `Satellit ($r = ${r.toFixed(2).replace('.', ',')}\\,\\text{AE}$)`, detail: 'Im Perihel ist die Gravitationskraft am größten und der Körper am schnellsten.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0, 6.2, 7.6], target: [0, 1.0, 0] },
          { id: 'top', label: 'Draufsicht', position: [0, 9.5, 0.01], target: [0, 1.0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Bahnebene', yAxis: '+y: Drehimpulsachse', zAxis: '+z: Bahnebene' },
        plot: {
          title: 'Bahngeschwindigkeit v(t) (2. Kepler-Flächensatz)',
          xLabel: 'Zeit t [s]',
          yLabel: 'Tempo v [AE/s]',
          xMin: Math.max(0, t - 10),
          xMax: Math.max(10, t),
          yMin: 0,
          yMax: Math.max(5.0, speed * 1.3),
          series: [{ id: 'v', label: 'Bahngeschwindigkeit v(t) [AE/s]', accent: 'motion', points: histSpeed }],
        },
        statusBadge: eSpec >= 0.05
          ? { label: 'Hyperbelbahn (Entkommen)', detail: 'v₀ > v_Flucht', tone: 'alert' }
          : eSpec > -0.05
            ? { label: 'Fluchtgeschwindigkeit erreicht', detail: 'v₀ ≈ √2 · v_Kreis', tone: 'warn' }
            : Math.abs(vFactor - 1.0) < 0.03
              ? { label: 'Kreisbahn (ε ≈ 0)', detail: 'F_G = F_Z konstant', tone: 'ok' }
              : { label: 'Gebundene Ellipse', detail: 'Kepler 1–3 aktiv', tone: 'ok' },
        readouts: [
          { label: 'Bahnform', value: `${orbitType.split(' ')[0]} (${vFactor.toFixed(2).replace('.', ',')}×)`, unit: '', accent: 'electric' },
          { label: 'Abstand $r(t)$', value: r.toFixed(2), unit: 'AE', accent: 'magnetic' },
          { label: 'Zentripetalkraft $F_{\\text{Z}}$', value: fz.toFixed(2), unit: 'N', accent: 'lorentz' },
          { label: 'Kepler $T^2 / a^3$', value: keplerConst > 0 ? keplerConst.toFixed(3) : 'offen', unit: keplerConst > 0 ? 's²/AE³' : '', accent: 'motion' },
        ],
        causalStepIndex: eSpec >= 0 ? 2 : 1,
        statusText: `${orbitType} — bei $v_0 = \\sqrt{2} \\cdot v_{\\text{Kreis}}$ ($1{,}41\\times$) erreicht der Körper exakt die Fluchtgeschwindigkeit!`,
        metrics: { r, speed, fz, keplerConst, vFactor },
      };
    },
  };
}

/** 0.4 Relativität: Lichtuhr & Zeitdilatation (exakte c-Kinematik, Pythagoras-Dreieck, Lorentz-Kontraktion & Bezugssystemwechsel) */
export function createLightClockRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params) {
      const beta = Math.max(0, Math.min(0.985, num(params, 'beta', 0.6)));
      const frame = (str(params, 'frame', 'lab') === 'ship' ? 'ship' : 'lab') as 'lab' | 'ship';
      const gamma = 1 / Math.sqrt(Math.max(1e-4, 1 - beta * beta));

      // Exact optical geometry: mirror gap L = 2.4 u, visual light speed cVis = 2.4 u/s
      // => 1 half-trip in rest frame = L / cVis = 1.0 s, 1 half-trip in moving clock = gamma * 1.0 s!
      const L = 2.4;
      const yBot = 0.65;
      const yTop = yBot + L;
      const cVis = 2.4;
      const halfTRest = L / cVis; // 1.0 s
      const halfTMov = gamma * halfTRest;

      // Moving clock sweeps across x in [-1.6, +4.4] (span = 6.0 u = 2.5 * L)
      const dirSign = frame === 'lab' ? 1 : -1;
      const cycleSpan = 6.0;
      const xStart = frame === 'lab' ? -1.6 : 4.4;
      const restX = frame === 'lab' ? -3.4 : 2.6;
      const isMoving = beta >= 0.015;

      const tCycle = isMoving ? cycleSpan / (beta * cVis) : 8.0;
      const tWrap = t % tCycle;
      const sweepFrac = isMoving ? tWrap / tCycle : 0;

      const halfTripsRest = tWrap / halfTRest;
      const halfTripsMov = tWrap / halfTMov;

      const trianglePos = (halfTrips: number): { y: number; norm: number; vySign: number } => {
        const seg = Math.floor(halfTrips);
        const frac = halfTrips - seg;
        const goingUp = seg % 2 === 0;
        const norm = goingUp ? frac : 1 - frac;
        return {
          y: yBot + norm * L,
          norm,
          vySign: goingUp ? 1 : -1,
        };
      };

      const restState = trianglePos(halfTripsRest);
      const movState = trianglePos(halfTripsMov);
      const xMov = isMoving ? xStart + dirSign * beta * cVis * tWrap : frame === 'lab' ? 1.2 : -1.2;

      // Exact velocity components of the moving photon: sqrt(vx^2 + vy^2) === cVis!
      const vxPhoton = isMoving ? dirSign * beta * cVis : 0;
      const vyPhoton = (movState.vySign * cVis) / gamma;

      // True Lorentz contraction along direction of motion (L perpendicular stays invariant!)
      const mirrorW0 = 1.16;
      const mirrorWMov = mirrorW0 / gamma;
      const postOffsetRest = 0.54;
      const postOffsetMov = mirrorWMov * 0.46;

      // Exact reflection vertices for the live traced zigzag trail (0..tWrap)
      const activeZigPts: Vec3[] = [];
      const fullPreviewPts: Vec3[] = [];
      const dxHalf = beta * gamma * L; // Exact horizontal travel during 1 half-trip!

      if (isMoving && dxHalf > 0.02) {
        activeZigPts.push([xStart, yBot, 0]);
        const completed = Math.floor(halfTripsMov);
        for (let k = 1; k <= completed; k++) {
          const xk = xStart + dirSign * k * dxHalf;
          const yk = k % 2 === 1 ? yTop : yBot;
          activeZigPts.push([xk, yk, 0]);
        }
        activeZigPts.push([xMov, movState.y, 0]);

        // Full analytical preview across sweep window
        fullPreviewPts.push([xStart, yBot, -0.04]);
        const maxSegs = Math.ceil(cycleSpan / dxHalf) + 1;
        for (let k = 1; k <= maxSegs; k++) {
          const dist = k * dxHalf;
          if (dist >= cycleSpan) {
            const prevDist = (k - 1) * dxHalf;
            const f = (cycleSpan - prevDist) / dxHalf;
            const prevUp = (k - 1) % 2 === 0;
            const yEnd = prevUp ? yBot + f * L : yTop - f * L;
            fullPreviewPts.push([xStart + dirSign * cycleSpan, yEnd, -0.04]);
            break;
          }
          fullPreviewPts.push([xStart + dirSign * dist, k % 2 === 1 ? yTop : yBot, -0.04]);
        }
      } else {
        activeZigPts.push([xMov, yBot, 0], [xMov, movState.y, 0]);
      }

      const bodies: SceneBody3D[] = [
        // Reference optical floor rail
        { id: 'lc-rail', kind: 'box', position: [0.4, 0.08, 0], scale: [9.4, 0.16, 1.8], material: 'bakeliteDark', layer: 'apparatus' },
        // Resting light clock (Eigenzeit Δt₀)
        { id: 'c1-bot', kind: 'box', position: [restX, yBot - 0.05, 0], scale: [mirrorW0, 0.1, 0.88], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'c1-top', kind: 'box', position: [restX, yTop + 0.05, 0], scale: [mirrorW0, 0.1, 0.88], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'c1-post-l', kind: 'cylinder', position: [restX - postOffsetRest, yBot + L * 0.5, -0.34], scale: [0.032, L + 0.1, 0.032], material: 'darkSteel', layer: 'apparatus' },
        { id: 'c1-post-r', kind: 'cylinder', position: [restX + postOffsetRest, yBot + L * 0.5, -0.34], scale: [0.032, L + 0.1, 0.032], material: 'darkSteel', layer: 'apparatus' },
        { id: 'c1-photon', kind: 'sphere', position: [restX, restState.y, 0], scale: [0.13, 0.13, 0.13], material: 'glow:electric', layer: 'apparatus' },
        // Moving light clock (Lorentz-contracted mirror width W0 / γ, invariant height L!)
        { id: 'c2-bot', kind: 'box', position: [xMov, yBot - 0.05, 0], scale: [mirrorWMov, 0.1, 0.88], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'c2-top', kind: 'box', position: [xMov, yTop + 0.05, 0], scale: [mirrorWMov, 0.1, 0.88], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'c2-post-l', kind: 'cylinder', position: [xMov - postOffsetMov, yBot + L * 0.5, -0.34], scale: [0.028, L + 0.1, 0.028], material: 'darkSteel', layer: 'apparatus' },
        { id: 'c2-post-r', kind: 'cylinder', position: [xMov + postOffsetMov, yBot + L * 0.5, -0.34], scale: [0.028, L + 0.1, 0.028], material: 'darkSteel', layer: 'apparatus' },
        { id: 'c2-photon', kind: 'sphere', position: [xMov, movState.y, 0], scale: [0.13, 0.13, 0.13], material: 'glow:magnetic', layer: 'apparatus' },
      ];

      const trails: Trail3D[] = [
        // Vertical reference light path in resting clock
        { id: 'rest-beam', points: [[restX, yBot, 0], [restX, yTop, 0]], accent: 'electric', layer: 'trajectory' },
        // Exact live traced zigzag of the moving photon
        { id: 'light-zigzag', points: activeZigPts, accent: 'magnetic', layer: 'trajectory' },
      ];
      if (fullPreviewPts.length >= 2) {
        trails.push({ id: 'light-preview', points: fullPreviewPts, accent: 'neutral', layer: 'measuring' });
      }

      // Exact Pythagoras right triangle on first half-leg!
      if (isMoving && dxHalf > 0.12) {
        const triDx = Math.min(cycleSpan, dxHalf);
        const triScale = triDx / dxHalf;
        const xTriEnd = xStart + dirSign * triDx;
        const yTriTop = yBot + triScale * L;
        trails.push(
          { id: 'tri-leg-x', points: [[xStart, yBot, 0.04], [xTriEnd, yBot, 0.04]], accent: 'motion', layer: 'measuring' },
          { id: 'tri-leg-l', points: [[xTriEnd, yBot, 0.04], [xTriEnd, yTriTop, 0.04]], accent: 'electric', layer: 'measuring' }
        );
      }

      const vectors: Vector3D[] = [
        {
          id: 'rest-photon-c',
          origin: [restX, restState.y, 0.18],
          dir: [0, restState.vySign, 0],
          length: 0.72,
          accent: 'electric',
          label: '\\vec{c}_0',
          layer: 'kinematicVectors',
          thickness: 0.85,
          formula: 'L = \\frac{c \\cdot \\Delta t_0}{2}',
          magnitudeText: '1,00 c',
          description: 'Lichtpuls in der ruhenden Uhr bewegt sich senkrecht mit exakt c.',
        },
        {
          id: 'photon-c',
          origin: [xMov, movState.y, 0.18],
          dir: [vxPhoton / cVis, vyPhoton / cVis, 0],
          length: 0.72,
          accent: 'magnetic',
          label: '\\vec{c}',
          layer: 'kinematicVectors',
          thickness: 0.85,
          formula: '|\\vec{c}| = \\sqrt{v_x^2 + v_y^2} = c = \\text{konst.}',
          magnitudeText: '1,00 c',
          description: 'Der diagonale Lichtpuls hat exakt denselben Betrag c — daher sinkt seine Vertikalkomponente auf c / γ.',
        },
      ];
      if (isMoving) {
        vectors.push({
          id: 'ship-v',
          origin: [xMov, yBot - 0.28, 0.45],
          dir: [dirSign, 0, 0],
          length: Math.max(0.28, beta * 1.45),
          accent: 'motion',
          label: '\\vec{v}',
          layer: 'kinematicVectors',
          thickness: 0.85,
          formula: '\\Delta t = \\frac{\\Delta t_0}{\\sqrt{1 - v^2/c^2}}',
          magnitudeText: `${beta.toFixed(2).replace('.', ',')} c`,
          description: 'Relativgeschwindigkeit zwischen beiden Bezugssystemen — die Spiegel kontrahieren in Flugrichtung auf L₀ / γ.',
        });
      }

      const gammaCurve: Array<[number, number]> = [];
      for (let b = 0; b <= 0.98; b += 0.02) {
        gammaCurve.push([b, 1 / Math.sqrt(Math.max(1e-4, 1 - b * b))]);
      }

      return {
        experimentId: 'ef-lightclock',
        time: t,
        bodies,
        vectors,
        trails,
        view2D: {
          kind: 'lightClock',
          title: '2D-Pythagoras-Herleitung: Zeitdilatation an der Lichtuhr',
          beta,
          gamma,
          frame,
          yRestNorm: restState.norm,
          yMovNorm: movState.norm,
          halfTripsMov,
          halfTripsRest,
          sweepFrac,
        },
        annotations: [
          {
            id: 'ann-rest',
            position: [restX, yTop + 0.45, 0],
            title: frame === 'lab' ? 'Ruhende Lichtuhr (Labor · $\\Delta t_0$)' : 'Ruhende Lichtuhr (Schiff · $\\Delta t_0$)',
            detail: `Senkrechter Lichtweg $L = \\frac{1}{2} c \\Delta t_0$ · bisher ${(halfTripsRest * 0.5).toFixed(2).replace('.', ',')} Ticks.`,
          },
          {
            id: 'ann-mov',
            position: [xMov, yTop + 0.45, 0],
            title: `Bewegte Lichtuhr ($\\gamma = ${gamma.toFixed(2).replace('.', ',')}$)`,
            detail: `Diagonaler Weg $\\frac{1}{2} c \\Delta t = \\gamma \\cdot L$ bei konstantem $c$ · ${(halfTripsMov * 0.5).toFixed(2).replace('.', ',')} Ticks.`,
          },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 2.5, 8.6], target: [0.4, 1.8, 0] },
          { id: 'pythagoras', label: 'Pythagoras-Dreieck', position: [xStart + dirSign * Math.min(2.2, dxHalf * 0.5), 1.9, 5.2], target: [xStart + dirSign * Math.min(2.2, dxHalf * 0.5), 1.85, 0] },
          { id: 'moving', label: 'Bewegte Uhr', position: [xMov + 0.4, 2.0, 3.8], target: [xMov, 1.85, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Flugrichtung (v)', yAxis: '+y: Spiegelabstand (L)', zAxis: '+z: Tiefe' },
        plot: {
          title: 'Lorentzfaktor γ(β) = 1 / √(1 − β²)',
          xLabel: 'Geschwindigkeit β = v / c',
          yLabel: 'Lorentzfaktor γ',
          xMin: 0,
          xMax: 1.0,
          yMin: 1,
          yMax: 5.5,
          cursorX: beta,
          series: [{ id: 'gamma', label: 'γ(v/c)', accent: 'magnetic', points: gammaCurve }],
        },
        readouts: [
          { label: 'Lorentzfaktor γ', value: gamma.toFixed(3), unit: '', accent: 'magnetic' },
          { label: 'Ticks (ruhend / bewegt)', value: `${(halfTripsRest * 0.5).toFixed(1)} / ${(halfTripsMov * 0.5).toFixed(1)}`, unit: '', accent: 'electric' },
          { label: 'Längenkontraktion', value: (100 / gamma).toFixed(1), unit: '% L₀', accent: 'motion' },
          { label: 'Myonen-Lebensdauer', value: (2.2 * gamma).toFixed(1), unit: 'µs', accent: 'lorentz' },
        ],
        causalStepIndex: beta > 0.5 ? 3 : 1,
        statusText: `$c = \\text{konstant} \\Rightarrow v_y = \\frac{c}{\\gamma} = ${(100 / gamma).toFixed(0)}\\,\\%\\,c$ · bewegte Uhr läuft um Faktor $\\gamma = ${gamma.toFixed(2).replace('.', ',')}$ langsamer (2D-Ansicht zeigt das Pythagoras-Dreieck).`,
        metrics: {
          beta,
          gamma,
          vxNorm: vxPhoton / cVis,
          vyNorm: Math.abs(vyPhoton) / cVis,
          cNorm: Math.hypot(vxPhoton, vyPhoton) / cVis,
          ticksRest: halfTripsRest * 0.5,
          ticksMov: halfTripsMov * 0.5,
        },
      };
    },
  };
}
