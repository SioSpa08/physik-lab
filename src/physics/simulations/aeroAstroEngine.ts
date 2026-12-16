import { CONST } from '../constants';
import type {
  ExperimentRuntime,
  ExperimentSnapshot,
  ParamValues,
  SceneBody3D,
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

// ============================================================================
// 08 ASTROPHYSIK & RAUMFAHRT
// ============================================================================

/** 8.1 Raketenstart & Ziolkowski (HD 26-Part 3D Startkomplex + 2D Telemetrie + 4-Kanal-Kaskade!) */
export function createRocketLaunchRuntime(): ExperimentRuntime {
  let t = 0;
  let altM = 0;
  let vMs = 0;
  let aMs2 = 0;
  let massT = 500;
  let stage: 1 | 2 | 3 = 1;
  let maxQKpa = 0;
  let qNowKpa = 0;
  let histH: Array<[number, number]> = [[0, 0]];
  let histV: Array<[number, number]> = [[0, 0]];
  let histA: Array<[number, number]> = [[0, 0]];
  let histM: Array<[number, number]> = [[0, 500]];

  const getRocketCfg = (params: ParamValues) => {
    const m0T = num(params, 'm0T', 500);
    const fuelFrac = num(params, 'fuelFrac', 0.84);
    const vExhaustMs = num(params, 'vExhaustMs', 3100);
    const burnRateTps = num(params, 'burnRateTps', 2.4);
    const twoStage = bool(params, 'twoStage', true);
    const dryMassT = m0T * (1 - fuelFrac);
    const thrustKn = burnRateTps * vExhaustMs;
    const weightKn = m0T * CONST.g;
    const twr0 = thrustKn / Math.max(1, weightKn);
    const invalid =
      twr0 <= 1.02
        ? `Schub-Gewichts-Verhältnis TWR = ${twr0.toFixed(2).replace('.', ',')} ≤ 1: Schub (${(thrustKn / 1000).toFixed(1).replace('.', ',')} MN) reicht nicht zum Abheben! Erhöhe Ausströmtempo oder Massenfluss.`
        : fuelFrac >= 0.96
          ? 'Treibstoffanteil ≥ 96 % lässt keine Strukturmasse übrig.'
          : undefined;
    return { m0T, fuelFrac, vExhaustMs, burnRateTps, twoStage, dryMassT, thrustKn, twr0, invalid };
  };

  return {
    reset(params) {
      const cfg = getRocketCfg(params);
      t = 0;
      altM = 0;
      vMs = 0;
      aMs2 = cfg.invalid ? 0 : (cfg.thrustKn - cfg.m0T * CONST.g) / cfg.m0T;
      massT = cfg.m0T;
      stage = 1;
      maxQKpa = 0;
      qNowKpa = 0;
      histH = [[0, 0]];
      histV = [[0, 0]];
      histA = [[0, aMs2]];
      histM = [[0, massT]];
    },
    step(dt, params) {
      const cfg = getRocketCfg(params);
      if (cfg.invalid || t > 240) return;

      const dtSim = dt * 8.0;
      const sub = 6;
      const h = dtSim / sub;
      const rEarth = 6371000;
      const stage1SepMass = cfg.m0T * 0.34;
      const stage1DropDryT = cfg.twoStage ? cfg.dryMassT * 0.62 : 0;

      for (let i = 0; i < sub; i++) {
        if (cfg.twoStage && stage === 1 && massT <= stage1SepMass) {
          stage = 2;
          massT = Math.max(cfg.dryMassT - stage1DropDryT, massT - stage1DropDryT);
        }
        const effectiveDry = cfg.twoStage && stage >= 2 ? Math.max(5, cfg.dryMassT - stage1DropDryT) : cfg.dryMassT;
        const burning = massT > effectiveDry + 0.2;
        if (!burning) stage = 3;

        const mdot = burning ? (stage === 2 ? cfg.burnRateTps * 0.38 : cfg.burnRateTps) : 0;
        const thrustN = mdot * 1000 * cfg.vExhaustMs;
        const gLocal = CONST.g * Math.pow(rEarth / (rEarth + Math.max(0, altM)), 2);
        const rhoAir = 1.225 * Math.exp(-Math.max(0, altM) / 8500);
        qNowKpa = (0.5 * rhoAir * vMs * vMs) / 1000;
        if (qNowKpa > maxQKpa) maxQKpa = qNowKpa;
        const dragN = 0.5 * rhoAir * vMs * Math.abs(vMs) * 0.32 * 14;

        const massKg = Math.max(1000, massT * 1000);
        aMs2 = (thrustN - dragN) / massKg - gLocal;
        vMs += aMs2 * h;
        altM = Math.max(0, altM + vMs * h);
        if (altM <= 0 && vMs < 0) vMs = 0;
        massT = Math.max(effectiveDry, massT - mdot * h);
        t += h;
      }

      if (histH.length === 0 || t - histH[histH.length - 1][0] >= 1.2) {
        histH.push([t, altM / 1000]);
        histV.push([t, vMs]);
        histA.push([t, aMs2]);
        histM.push([t, massT]);
        if (histH.length > 220) {
          histH.shift();
          histV.shift();
          histA.shift();
          histM.shift();
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const cfg = getRocketCfg(params);
      const idealDeltaV = cfg.twoStage
        ? cfg.vExhaustMs * Math.log(cfg.m0T / (cfg.m0T * 0.34)) +
          cfg.vExhaustMs * Math.log((cfg.m0T * 0.34 - cfg.dryMassT * 0.62) / Math.max(4, cfg.dryMassT * 0.38))
        : cfg.vExhaustMs * Math.log(cfg.m0T / Math.max(5, cfg.dryMassT));
      const burnedOut = stage === 3;
      const rocketY = 0.55 + Math.min(3.5, (altM / 140000) * 3.5);
      const armRetract = Math.min(1, altM / 800);

      // Detailed 26-part orbital launch pad + multi-stage rocket assembly!
      const bodies: SceneBody3D[] = [
        // Concrete launch pad & flame deflector trench
        { id: 'rk-pad', kind: 'box', position: [0, 0.1, 0], scale: [5.2, 0.2, 5.2], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'rk-mount', kind: 'hollowCylinder', position: [0, 0.34, 0], scale: [0.85, 0.32, 0.85], material: 'darkSteel', geo: { innerRadius: 0.68 }, layer: 'apparatus' },
        { id: 'rk-trench-l', kind: 'box', position: [-1.1, 0.28, 0], scale: [0.7, 0.22, 1.5], material: 'ironCore', layer: 'apparatus' },
        { id: 'rk-trench-r', kind: 'box', position: [1.1, 0.28, 0], scale: [0.7, 0.22, 1.5], material: 'ironCore', layer: 'apparatus' },
        // Lattice umbilical launch tower (4 corner steel columns + cross-beams + swing fueling arms)
        { id: 'rk-twr-1', kind: 'cylinder', position: [-1.7, 1.9, -0.32], scale: [0.07, 3.5, 0.07], material: 'enamelRed', layer: 'apparatus' },
        { id: 'rk-twr-2', kind: 'cylinder', position: [-1.7, 1.9, 0.32], scale: [0.07, 3.5, 0.07], material: 'enamelRed', layer: 'apparatus' },
        { id: 'rk-twr-3', kind: 'cylinder', position: [-2.3, 1.9, -0.32], scale: [0.07, 3.5, 0.07], material: 'enamelRed', layer: 'apparatus' },
        { id: 'rk-twr-4', kind: 'cylinder', position: [-2.3, 1.9, 0.32], scale: [0.07, 3.5, 0.07], material: 'enamelRed', layer: 'apparatus' },
        { id: 'rk-twr-b1', kind: 'box', position: [-2.0, 1.1, 0], scale: [0.68, 0.09, 0.72], material: 'darkSteel', layer: 'apparatus' },
        { id: 'rk-twr-b2', kind: 'box', position: [-2.0, 2.2, 0], scale: [0.68, 0.09, 0.72], material: 'darkSteel', layer: 'apparatus' },
        { id: 'rk-twr-b3', kind: 'box', position: [-2.0, 3.3, 0], scale: [0.68, 0.09, 0.72], material: 'darkSteel', layer: 'apparatus' },
        { id: 'rk-arm-lo', kind: 'box', position: [-1.02 - armRetract * 0.45, 1.55, 0], rotation: [0, armRetract * 0.75, 0], scale: [1.2, 0.07, 0.09], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'rk-arm-hi', kind: 'box', position: [-1.02 - armRetract * 0.45, 2.65, 0], rotation: [0, armRetract * 0.85, 0], scale: [1.2, 0.07, 0.09], material: 'brushedAlu', layer: 'apparatus' },
        // Stage 1 booster hull (detaches cleanly in Stage 2!)
        ...(stage === 1 || !cfg.twoStage
          ? [
              { id: 'rk-s1-hull', kind: 'cylinder' as const, position: [0, rocketY + 0.85, 0] as Vec3, scale: [0.34, 1.62, 0.34] as Vec3, material: 'ceramicWhite' as const, layer: 'apparatus' as const },
              { id: 'rk-s1-stripe', kind: 'cylinder' as const, position: [0, rocketY + 0.28, 0] as Vec3, scale: [0.348, 0.22, 0.348] as Vec3, material: 'matteObsidian' as const, layer: 'apparatus' as const },
              // 4 aerodynamically fared booster fins / landing legs
              { id: 'rk-fin-1', kind: 'box' as const, position: [0.38, rocketY + 0.25, 0] as Vec3, scale: [0.18, 0.42, 0.05] as Vec3, material: 'darkSteel' as const, layer: 'apparatus' as const },
              { id: 'rk-fin-2', kind: 'box' as const, position: [-0.38, rocketY + 0.25, 0] as Vec3, scale: [0.18, 0.42, 0.05] as Vec3, material: 'darkSteel' as const, layer: 'apparatus' as const },
              { id: 'rk-fin-3', kind: 'box' as const, position: [0, rocketY + 0.25, 0.38] as Vec3, scale: [0.05, 0.42, 0.18] as Vec3, material: 'darkSteel' as const, layer: 'apparatus' as const },
              { id: 'rk-fin-4', kind: 'box' as const, position: [0, rocketY + 0.25, -0.38] as Vec3, scale: [0.05, 0.42, 0.18] as Vec3, material: 'darkSteel' as const, layer: 'apparatus' as const },
              // 4 rocket engine bells
              { id: 'rk-noz-1', kind: 'cone' as const, position: [0.14, rocketY - 0.04, 0.14] as Vec3, scale: [0.1, 0.22, 0.1] as Vec3, material: 'ironCore' as const, layer: 'apparatus' as const },
              { id: 'rk-noz-2', kind: 'cone' as const, position: [-0.14, rocketY - 0.04, 0.14] as Vec3, scale: [0.1, 0.22, 0.1] as Vec3, material: 'ironCore' as const, layer: 'apparatus' as const },
              { id: 'rk-noz-3', kind: 'cone' as const, position: [0.14, rocketY - 0.04, -0.14] as Vec3, scale: [0.1, 0.22, 0.1] as Vec3, material: 'ironCore' as const, layer: 'apparatus' as const },
              { id: 'rk-noz-4', kind: 'cone' as const, position: [-0.14, rocketY - 0.04, -0.14] as Vec3, scale: [0.1, 0.22, 0.1] as Vec3, material: 'ironCore' as const, layer: 'apparatus' as const },
            ]
          : []),
        // Black carbon interstage ring, Stage 2 upper tank & payload fairing nose cone
        { id: 'rk-interstage', kind: 'cylinder', position: [0, rocketY + 1.76, 0], scale: [0.34, 0.24, 0.34], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'rk-s2-hull', kind: 'cylinder', position: [0, rocketY + 2.24, 0], scale: [0.32, 0.72, 0.32], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'rk-fairing-base', kind: 'cylinder', position: [0, rocketY + 2.75, 0], scale: [0.36, 0.32, 0.36], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'rk-cone', kind: 'cone', position: [0, rocketY + 3.24, 0], scale: [0.36, 0.66, 0.36], material: 'enamelRed', layer: 'apparatus' },
        ...(!burnedOut && !cfg.invalid
          ? [
              { id: 'rk-plume-core', kind: 'cone' as const, position: [0, rocketY + (stage === 2 ? 1.15 : -0.52), 0] as Vec3, rotation: [Math.PI, 0, 0] as Vec3, scale: [0.26, 0.95, 0.26] as Vec3, material: 'tungstenHot' as const, layer: 'micro' as const },
              { id: 'rk-plume-outer', kind: 'cone' as const, position: [0, rocketY + (stage === 2 ? 0.95 : -0.78), 0] as Vec3, rotation: [Math.PI, 0, 0] as Vec3, scale: [0.38, 1.35, 0.38] as Vec3, material: 'glow:lorentz' as const, layer: 'micro' as const },
            ]
          : []),
      ];

      return {
        experimentId: 'ast-rocket',
        time: t,
        bodies,
        vectors: !cfg.invalid
          ? [
              { id: 'rk-thrust', origin: [0.75, rocketY + 1.2, 0], dir: [0, 1, 0], length: burnedOut ? 0.05 : 1.45, accent: 'electric', label: '\\vec{F}_{\\text{Schub}}', layer: 'forceVectors', formula: 'F_{\\text{Schub}} = \\dot{m} \\cdot v_{\\text{Aus}}' },
              { id: 'rk-fg', origin: [-0.75, rocketY + 1.2, 0], dir: [0, -1, 0], length: Math.max(0.25, (massT / cfg.m0T) * 1.05), accent: 'lorentz', label: '\\vec{F}_{\\text{G}}(t)', layer: 'forceVectors', formula: 'F_{\\text{G}} = m(t) \\cdot g(h)' },
            ]
          : [],
        trails: [],
        annotations: [
          { id: 'ann-rk-stg', position: [0.5, rocketY + 1.76, 0], title: stage === 2 ? 'Stufe 2 aktiv (Erststufe abgeworfen!)' : 'Stufen-Trennring', detail: 'Durch Abwurf der leeren Erststufe sinkt die Totmasse und $\\Delta v$ steigt sprunghaft an.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Startkomplex', position: [4.8, 3.4, 8.6], target: [-0.2, 2.0, 0] },
          { id: 'pad', label: 'Triebwerke', position: [2.0, 1.1, 3.5], target: [0, 0.8, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Querachse', yAxis: '+y: Flughöhe h', zAxis: '+z: Tiefe' },
        defaultView: '2d',
        workflowMode: 'run',
        workflowActionLabel: 'Rakete starten (Zündung)',
        validationError: cfg.invalid,
        view2D: {
          kind: 'science2D',
          title: '2D-Raketenstart: Ziolkowski-Gleichung, Stufentrennung & Max-Q',
          variant: 'rocket',
          rocket: {
            altKm: altM / 1000,
            vMs,
            aMs2,
            massT,
            m0T: cfg.m0T,
            dryMassT: cfg.dryMassT,
            stage,
            maxQKpa,
            qNowKpa,
            deltaVMs: idealDeltaV,
            burnedOut,
            time: t,
          },
        },
        statusBadge: cfg.invalid
          ? { label: 'Start blockiert (TWR ≤ 1)', detail: 'Schub kleiner als Gewichtskraft!', tone: 'alert' }
          : burnedOut
            ? { label: `MECO / Brennschluss (${(altM / 1000).toFixed(0)} km)`, detail: `v = ${(vMs / 1000).toFixed(2).replace('.', ',')} km/s`, tone: 'ok' }
            : stage === 2
              ? { label: 'Stufe 2 zündet (Masse abgeworfen!)', detail: `a = ${aMs2.toFixed(1).replace('.', ',')} m/s²`, tone: 'ok' }
              : qNowKpa > 20
                ? { label: `MAX-Q Belastung (${qNowKpa.toFixed(1).replace('.', ',')} kPa)`, detail: 'Höchster Staudruck der Atmosphäre', tone: 'warn' }
                : { label: `Stufe 1 aktiv (TWR ${cfg.twr0.toFixed(2).replace('.', ',')})`, detail: `m = ${massT.toFixed(0)} t`, tone: 'ok' },
        plot: {
          title: 'Raketen-Geschwindigkeit v(t) [m/s] (nichtlinear durch sinkende Masse m(t))',
          xLabel: 'Flugzeit t [s]',
          yLabel: 'Tempo v [m/s]',
          xMin: 0,
          xMax: Math.max(120, t + 5),
          yMin: 0,
          yMax: Math.max(4000, vMs * 1.15),
          cursorX: t,
          series: [{ id: 'rk-v', label: 'v(t) [m/s]', accent: 'motion', points: histV }],
        },
        derivativeCascade: {
          title: 'Raketen-Kaskade: Höhe h(t) → Tempo v(t) → Beschl. a(t) → Masse m(t)',
          xLabel: 'Flugzeit t [s]',
          xMin: 0,
          xMax: Math.max(120, t + 5),
          cursorX: t,
          channels: [
            { title: 'Höhe h(t)', yLabel: 'h [km]', yMin: 0, yMax: Math.max(120, (altM / 1000) * 1.15), accent: 'electric', points: histH, currentValue: `${(altM / 1000).toFixed(1).replace('.', ',')} km` },
            { title: 'Tempo v(t) = ḣ(t)', yLabel: 'v [m/s]', yMin: 0, yMax: Math.max(4000, vMs * 1.15), accent: 'motion', points: histV, currentValue: `${vMs.toFixed(0)} m/s` },
            { title: 'Beschl. a(t) = v̇(t)', yLabel: 'a [m/s²]', yMin: -12, yMax: Math.max(45, aMs2 * 1.2), accent: 'lorentz', points: histA, currentValue: `${aMs2.toFixed(1).replace('.', ',')} m/s²` },
            { title: 'Restmasse m(t)', yLabel: 'm [t]', yMin: 0, yMax: cfg.m0T * 1.05, accent: 'magnetic', points: histM, currentValue: `${massT.toFixed(0)} t` },
          ],
        },
        readouts: [
          { label: 'Flughöhe $h$', value: (altM / 1000).toFixed(1).replace('.', ','), unit: 'km', accent: 'electric' },
          { label: 'Tempo $v$', value: vMs.toFixed(0), unit: 'm/s', accent: 'motion' },
          { label: 'Beschleunigung $a$', value: aMs2.toFixed(1).replace('.', ','), unit: 'm/s²', accent: 'lorentz' },
          { label: 'Ziolkowski $\\Delta v$', value: idealDeltaV.toFixed(0), unit: 'm/s', accent: 'magnetic' },
        ],
        causalStepIndex: burnedOut ? 3 : stage === 2 ? 2 : 1,
        statusText: `Ziolkowski-Gleichung $\\Delta v = v_{\\text{Aus}} \\ln(m_0/m_{\\text{leer}}) = ${idealDeltaV.toFixed(0)}\\,\\text{m/s}$ · Weil $m(t)$ laufend sinkt, steigt $a(t)$ gegen Brennschluss drastisch an!`,
        metrics: { altKm: altM / 1000, vMs, aMs2, massT, idealDeltaV, maxQKpa },
      };
    },
  };
}

/** 8.2 Hertzsprung-Russell-Diagramm (Pure 2D-only!) */
export function createHrdRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const massSolar = num(params, 'massSolar', 1.0);
      const evoStage = str(params, 'setupMode', 'main') as 'main' | 'giant' | 'dwarf';

      let lumSolar = Math.pow(massSolar, 3.5);
      let radiusSolar = Math.pow(massSolar, 0.78);
      let tempK = 5778 * Math.pow(lumSolar / (radiusSolar * radiusSolar), 0.25);
      let stageLabel = 'Hauptreihe (Wasserstoffbrennen)';

      if (evoStage === 'giant') {
        radiusSolar = 35 * Math.pow(massSolar, 0.45);
        tempK = 3650;
        lumSolar = radiusSolar * radiusSolar * Math.pow(tempK / 5778, 4);
        stageLabel = 'Roter Riese (Heliumbrennen)';
      } else if (evoStage === 'dwarf') {
        radiusSolar = 0.012;
        tempK = 14500;
        lumSolar = radiusSolar * radiusSolar * Math.pow(tempK / 5778, 4);
        stageLabel = 'Weißer Zwerg (ausgebrannter Kern)';
      }

      const spectralClass =
        tempK > 30000 ? 'O' : tempK > 10000 ? 'B' : tempK > 7500 ? 'A' : tempK > 6000 ? 'F' : tempK > 5200 ? 'G' : tempK > 3700 ? 'K' : 'M';
      const lifetimeGyr = evoStage === 'main' ? 10 * Math.pow(massSolar, -2.5) : 0.2;

      const msCurve: Array<[number, number]> = [];
      for (let m = 0.2; m <= 12; m += 0.4) {
        msCurve.push([m, Math.log10(Math.pow(m, 3.5))]);
      }

      return {
        experimentId: 'ast-hrd',
        time: t,
        bodies: [{ id: 'hrd-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'HRD', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'detail', label: 'Stern', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Temperatur T (links heiß!)', yAxis: '+y: Leuchtkraft L' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'science2D',
          title: '2D-Hertzsprung-Russell-Diagramm (Spektralklassen O B A F G K M)',
          variant: 'hrd',
          hrd: { massSolar, tempK, lumSolar, radiusSolar, spectralClass, stageLabel },
        },
        statusBadge: { label: `Spektralklasse ${spectralClass} · ${stageLabel.split(' ')[0]}`, detail: `T = ${tempK.toFixed(0)} K · R = ${radiusSolar < 0.1 ? radiusSolar.toFixed(3) : radiusSolar.toFixed(1)} R_☉`, tone: 'ok' },
        plot: {
          title: 'Masse-Leuchtkraft-Beziehung log₁₀(L / L_☉) auf der Hauptreihe',
          xLabel: 'Sternmasse M [M_☉]',
          yLabel: 'log₁₀(L / L_☉)',
          xMin: 0,
          xMax: 12,
          yMin: -3,
          yMax: 4.5,
          cursorX: massSolar,
          series: [{ id: 'ml', label: 'L ∝ M^3,5', accent: 'electric', points: msCurve }],
        },
        readouts: [
          { label: 'Temperatur $T$', value: tempK.toFixed(0), unit: 'K', accent: tempK > 9000 ? 'magnetic' : 'electric' },
          { label: 'Leuchtkraft $L$', value: lumSolar >= 100 ? lumSolar.toFixed(0) : lumSolar < 0.1 ? lumSolar.toFixed(4) : lumSolar.toFixed(2), unit: 'L_☉', accent: 'electric' },
          { label: 'Radius $R$', value: radiusSolar < 0.1 ? radiusSolar.toFixed(3) : radiusSolar.toFixed(2), unit: 'R_☉', accent: 'lorentz' },
          { label: 'Lebensdauer', value: lifetimeGyr >= 1 ? lifetimeGyr.toFixed(1) : (lifetimeGyr * 1000).toFixed(0), unit: lifetimeGyr >= 1 ? 'Mrd. a' : 'Mio. a', accent: 'motion' },
        ],
        causalStepIndex: evoStage === 'main' ? 0 : evoStage === 'giant' ? 1 : 2,
        statusText: `Stefan-Boltzmann-Gesetz $L = 4\\pi R^2 \\sigma T^4$: ${stageLabel} ($T = ${tempK.toFixed(0)}\\,\\text{K}$, Spektralklasse ${spectralClass}).`,
        metrics: { tempK, lumSolar, radiusSolar, massSolar },
      };
    },
  };
}

/** 8.3 Kosmologische Rotverschiebung & Hubble-Gesetz (Pure 2D-only!) */
export function createRedshiftRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const distMpc = num(params, 'distMpc', 180);
      const h0 = num(params, 'h0', 70);
      const vKms = h0 * distMpc;
      const beta = Math.min(0.95, (vKms * 1000) / CONST.c);
      const zRedshift = Math.sqrt((1 + beta) / (1 - beta)) - 1;
      const lambda0Nm = 656.3;
      const lambdaObsNm = lambda0Nm * (1 + zRedshift);
      const hubbleGyr = 977.8 / Math.max(30, h0);

      const hubblePts: Array<[number, number]> = [];
      for (let d = 0; d <= 600; d += 25) {
        hubblePts.push([d, h0 * d]);
      }

      return {
        experimentId: 'ast-redshift',
        time: t,
        bodies: [{ id: 'rs-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Spektroskopie', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'detail', label: 'Hubble', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Wellenlänge λ', yAxis: '+y: Spektrum' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'science2D',
          title: '2D-Spektroskopie: Kosmologische Rotverschiebung der Balmer-Linien',
          variant: 'redshift',
          redshift: { distMpc, h0, vKms, zRedshift, lambdaObsNm },
        },
        statusBadge: { label: `Rotverschiebung z = ${zRedshift.toFixed(3).replace('.', ',')}`, detail: `H_α: 656 → ${lambdaObsNm.toFixed(0)} nm`, tone: zRedshift > 0.1 ? 'warn' : 'ok' },
        plot: {
          title: `Hubble-Lemaître-Gesetz v(d) = H₀ · d (H₀ = ${h0} km/s/Mpc)`,
          xLabel: 'Entfernung d [Mpc]',
          yLabel: 'Fluchtgeschwindigkeit v [km/s]',
          xMin: 0,
          xMax: 600,
          yMin: 0,
          yMax: 48000,
          cursorX: distMpc,
          series: [{ id: 'hubble', label: 'v = H₀ · d', accent: 'lorentz', points: hubblePts }],
        },
        readouts: [
          { label: 'Rotverschiebung $z$', value: zRedshift.toFixed(4).replace('.', ','), unit: '', accent: 'lorentz' },
          { label: 'Fluchttempo $v$', value: vKms.toFixed(0), unit: 'km/s', accent: 'motion' },
          { label: '$\\text{H}_\\alpha$ beobachtet', value: lambdaObsNm.toFixed(1).replace('.', ','), unit: 'nm', accent: 'electric' },
          { label: 'Hubble-Alter $1/H_0$', value: hubbleGyr.toFixed(1).replace('.', ','), unit: 'Mrd. a', accent: 'magnetic' },
        ],
        causalStepIndex: 1,
        statusText: `Durch die Expansion des Raumes werden Lichtwellen gedehnt: Bei $d = ${distMpc}\\,\\text{Mpc}$ verschiebt sich $\\text{H}_\\alpha$ ($656{,}3\\,\\text{nm}$) auf $${lambdaObsNm.toFixed(1).replace('.', ',')}\\,\\text{nm}$ ($z = ${zRedshift.toFixed(3).replace('.', ',')}$).`,
        metrics: { distMpc, zRedshift, vKms, hubbleGyr },
      };
    },
  };
}

/** 8.4 Schwarzschildradius & Gravitationslinse (Pure 2D-only!) */
export function createBlackHoleRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const massSolar = num(params, 'massSolar', 10);
      const impactRs = num(params, 'impactRs', 3.4);
      const rsKm = 2.95325 * massSolar;
      const bCritRs = (3 * Math.sqrt(3)) / 2;
      const captured = impactRs <= bCritRs;
      const deflectRad = captured ? Math.PI : (2 / impactRs) * (1 + 1.15 / Math.max(0.35, impactRs - bCritRs + 0.35));
      const deflectDeg = Math.min(180, (deflectRad * 180) / Math.PI);
      const einsteinRingArcsec = Math.sqrt(massSolar) * 0.9;

      const deflCurve: Array<[number, number]> = [];
      for (let b = 2.65; b <= 10; b += 0.25) {
        const rad = (2 / b) * (1 + 1.15 / Math.max(0.35, b - bCritRs + 0.35));
        deflCurve.push([b, Math.min(180, (rad * 180) / Math.PI)]);
      }

      return {
        experimentId: 'ast-blackhole',
        time: t,
        bodies: [{ id: 'bh-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Gravitationslinse', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'detail', label: 'Horizont', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Lichtstrahl', yAxis: '+y: Stoßparameter b' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'science2D',
          title: '2D-Gravitationslinse: Lichtablenkung am Schwarzschild-Horizont',
          variant: 'blackhole',
          blackhole: { massSolar, rsKm, impactRs, deflectDeg, captured, einsteinRingArcsec, time: t },
        },
        statusBadge: captured
          ? { label: 'PHOTON EINGEFANGEN (b ≤ 2,60 r_S)', detail: 'Überschreitet die Photonensphäre → Ereignishorizont', tone: 'alert' }
          : { label: `Gravitationslinse: Δα = ${deflectDeg.toFixed(1).replace('.', ',')}°`, detail: `r_S = ${rsKm.toFixed(1).replace('.', ',')} km`, tone: 'ok' },
        plot: {
          title: 'Lichtablenkung Δα(b/r_S) am Schwarzen Loch (Einfanggrenze 2,60 r_S)',
          xLabel: 'Stoßparameter b / r_S',
          yLabel: 'Ablenkwinkel Δα [°]',
          xMin: 2.5,
          xMax: 10,
          yMin: 0,
          yMax: 185,
          cursorX: Math.max(2.6, impactRs),
          series: [{ id: 'defl', label: 'Ablenkung Δα [°]', accent: 'electric', points: deflCurve }],
        },
        readouts: [
          { label: 'Schwarzschildradius $r_{\\text{S}}$', value: rsKm.toFixed(1).replace('.', ','), unit: 'km', accent: 'lorentz' },
          { label: 'Photonensphäre $1{,}5\\,r_{\\text{S}}$', value: (1.5 * rsKm).toFixed(1).replace('.', ','), unit: 'km', accent: 'electric' },
          { label: 'Ablenkwinkel $\\Delta\\alpha$', value: captured ? 'Einfang' : deflectDeg.toFixed(1).replace('.', ','), unit: captured ? '' : '°', accent: 'magnetic' },
          { label: 'Stoßparameter $b$', value: impactRs.toFixed(2).replace('.', ','), unit: 'r_S', accent: 'motion' },
        ],
        causalStepIndex: captured ? 2 : 1,
        statusText: captured
          ? `Stoßparameter $b = ${impactRs.toFixed(2).replace('.', ',')}\\,r_{\\text{S}} \\le 2{,}60\\,r_{\\text{S}}$: Das Lichtquant spiralt unumkehrbar in den Ereignishorizont!`
          : `Raumzeitkrümmung lenkt das Licht um $\\Delta\\alpha = ${deflectDeg.toFixed(1).replace('.', ',')}^\\circ$ ab ($r_{\\text{S}} = \\frac{2GM}{c^2} = ${rsKm.toFixed(1).replace('.', ',')}\\,\\text{km}$).`,
        metrics: { rsKm, deflectDeg, captured: captured ? 1 : 0 },
      };
    },
  };
}

/** 8.5 (NEU) Hohmann-Transfer & Kosmische Geschwindigkeiten (Pure 2D-only Orbitalmechanik!) */
export function createHohmannRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const target = str(params, 'target', 'mars') as 'mars' | 'moon' | 'geo';
      // Exact standard gravitational parameters μ = G * M [km³/s²]
      let mu = 1.327124e11; // Sun [km³/s²]
      let r1Km = 1.496e8; // 1 AU
      let r2Km = 2.279e8; // Mars 1.524 AU
      let r1Rel = 0.56;
      let r2Rel = 0.86;
      let targetLabel = 'Erde → Mars (Sonnenorbit)';

      if (target === 'geo') {
        mu = 3.986e5; // Earth
        r1Km = 6771; // LEO 400 km
        r2Km = 42164; // GEO 35 786 km
        r1Rel = 0.30;
        r2Rel = 0.86;
        targetLabel = 'LEO (400 km) → GEO (35 786 km)';
      } else if (target === 'moon') {
        mu = 3.986e5; // Earth
        r1Km = 6671; // LEO 300 km
        r2Km = 384400; // Lunar orbit
        r1Rel = 0.24;
        r2Rel = 0.88;
        targetLabel = 'Erde (LEO) → Mondbahn (384 400 km)';
      }

      const vCirc1Kms = Math.sqrt(mu / r1Km);
      const vEsc1Kms = Math.sqrt((2 * mu) / r1Km);
      const aTrans = 0.5 * (r1Km + r2Km);
      // Vis-viva equation: v = sqrt(mu * (2/r - 1/a))
      const vPeri = Math.sqrt(mu * (2 / r1Km - 1 / aTrans));
      const vApo = Math.sqrt(mu * (2 / r2Km - 1 / aTrans));
      const vCirc2Kms = Math.sqrt(mu / r2Km);
      const dv1Kms = Math.abs(vPeri - vCirc1Kms);
      const dv2Kms = Math.abs(vCirc2Kms - vApo);
      const dvTotalKms = dv1Kms + dv2Kms;
      const transferSec = Math.PI * Math.sqrt(Math.pow(aTrans, 3) / mu);
      const transferDays = transferSec / 86400;

      const phaseFrac = (t * 0.14) % 1;

      const dvCurve: Array<[number, number]> = [];
      for (let ratio = 1.1; ratio <= 6.5; ratio += 0.2) {
        const rr = r1Km * ratio;
        const aa = 0.5 * (r1Km + rr);
        const d1 = Math.sqrt(mu * (2 / r1Km - 1 / aa)) - vCirc1Kms;
        const d2 = Math.sqrt(mu / rr) - Math.sqrt(mu * (2 / rr - 1 / aa));
        dvCurve.push([ratio, Math.abs(d1) + Math.abs(d2)]);
      }

      return {
        experimentId: 'ast-hohmann',
        time: t,
        bodies: [{ id: 'hoh-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Transferbahn', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'detail', label: 'Periapsis', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Bahnebene', yAxis: '+y: Bahnebene' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'science2D',
          title: `2D-Orbitalmechanik: Hohmann-Transfer (${targetLabel})`,
          variant: 'hohmann',
          hohmann: {
            target,
            r1Rel,
            r2Rel,
            dv1Kms,
            dv2Kms,
            vCirc1Kms,
            vEsc1Kms,
            transferDays,
            phaseFrac,
            targetLabel,
            time: t,
          },
        },
        statusBadge: {
          label: `Hohmann-Bedarf Δv_ges = ${dvTotalKms.toFixed(2).replace('.', ',')} km/s`,
          detail: `Transferdauer: ${transferDays >= 2 ? transferDays.toFixed(0) + ' Tage' : (transferDays * 24).toFixed(1).replace('.', ',') + ' Std.'}`,
          tone: 'ok',
        },
        plot: {
          title: 'Gesamter Δv-Bedarf als Funktion des Bahnverhältnisses r₂ / r₁',
          xLabel: 'Bahnverhältnis r₂ / r₁',
          yLabel: 'Δv_ges [km/s]',
          xMin: 1,
          xMax: 6.5,
          yMin: 0,
          yMax: Math.max(8, dvTotalKms * 1.4),
          cursorX: Math.min(6.5, r2Km / r1Km),
          series: [{ id: 'dv', label: 'Hohmann Δv₁ + Δv₂ [km/s]', accent: 'electric', points: dvCurve }],
        },
        readouts: [
          { label: '1. Zündung $\\Delta v_1$', value: dv1Kms.toFixed(2).replace('.', ','), unit: 'km/s', accent: 'electric' },
          { label: '2. Zündung $\\Delta v_2$', value: dv2Kms.toFixed(2).replace('.', ','), unit: 'km/s', accent: 'motion' },
          { label: '1. / 2. kosm. $v$', value: `${vCirc1Kms.toFixed(1)} / ${vEsc1Kms.toFixed(1)}`, unit: 'km/s', accent: 'magnetic' },
          { label: 'Flugzeit $t_{\\text{Trans}}$', value: transferDays >= 2 ? transferDays.toFixed(0) : (transferDays * 24).toFixed(1).replace('.', ','), unit: transferDays >= 2 ? 'Tage' : 'Std.', accent: 'lorentz' },
        ],
        causalStepIndex: phaseFrac < 0.15 ? 0 : phaseFrac > 0.85 ? 2 : 1,
        statusText: `Vis-Viva-Gleichung $v = \\sqrt{\\mu(\\frac{2}{r} - \\frac{1}{a})}$: Zwei kurze Tangential-Zündungen ($\\Delta v_1 = ${dv1Kms.toFixed(2).replace('.', ',')}$, $\\Delta v_2 = ${dv2Kms.toFixed(2).replace('.', ',')}\\,\\text{km/s}$) wechseln treibstoffsparend die Umlaufbahn.`,
        metrics: { dv1Kms, dv2Kms, dvTotalKms, transferDays, vCirc1Kms, vEsc1Kms },
      };
    },
  };
}

// ============================================================================
// 09 AERODYNAMIK & FLUGPHYSIK (PURE INTERACTIVE 2D-ONLY — ZERO TOY 3D BOXES!)
// ============================================================================

/** 9.1 Vollständiger kompressibler 2D-Windkanal & Flügelgeometrie-Labor (Windrichtung, Kompression, Mach & Anwendungsmodi!) */
export function createAirfoilRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    onPointer2D(ev, params) {
      if (ev.type === 'down' || (ev.type === 'move' && ev.dragging)) {
        // Drag left side: tilt incoming wind direction θ_Wind; drag center/right: pitch wing α!
        if (ev.normX < 0.25) {
          const nextWind = Math.round(((0.5 - ev.normY) / 0.36) * 20);
          return { ...params, windDirDeg: Math.max(-20, Math.min(20, nextWind)) };
        }
        const nextAlpha = Math.round((24 - ((ev.normY - 0.14) / 0.72) * 32) * 2) / 2;
        return { ...params, alphaDeg: Math.max(-8, Math.min(24, nextAlpha)) };
      }
    },
    snapshot(params): ExperimentSnapshot {
      const rawApp = str(params, 'appMode', 'lab');
      const appMode: 'lab' | 'glider' | 'airliner' | 'jet' | 'ice3' =
        rawApp === 'glider' || rawApp === 'airliner' || rawApp === 'jet' || rawApp === 'ice3' ? rawApp : 'lab';
      const alphaDeg = num(params, 'alphaDeg', 6);
      const windDirDeg = Math.max(-20, Math.min(20, num(params, 'windDirDeg', 0)));
      const vMs = Math.max(10, Math.min(420, num(params, 'vMs', 70)));
      const camber = num(params, 'camber', appMode === 'jet' ? 0.015 : appMode === 'glider' ? 0.055 : 0.04);
      const flapsDeg = num(params, 'flapsDeg', 0);
      const chordM = Math.max(0.8, Math.min(6.0, num(params, 'chordM', appMode === 'glider' ? 0.9 : appMode === 'airliner' ? 3.6 : appMode === 'jet' ? 4.2 : 2.8)));
      const spanM = Math.max(4, Math.min(65, num(params, 'spanM', appMode === 'glider' ? 20 : appMode === 'airliner' ? 35.8 : appMode === 'jet' ? 11.5 : 18)));
      const altitudeKm = Math.max(0, Math.min(14, num(params, 'altitudeKm', 0)));

      // ISA Standard Atmosphere density ρ(h) & speed of sound a(h), scaled by fluidMedium!
      const rawMedium = str(params, 'fluidMedium', 'air');
      const fluidMedium: 'air' | 'water' | 'helium' | 'oil' | 'co2' =
        rawMedium === 'water' || rawMedium === 'helium' || rawMedium === 'oil' || rawMedium === 'co2' ? rawMedium : 'air';
      const rawVis = str(params, 'visMode', 'dye');
      const visMode: 'dye' | 'vorticity' | 'speed' | 'pressure' =
        rawVis === 'vorticity' || rawVis === 'speed' || rawVis === 'pressure' ? rawVis : 'dye';
      const turbulence = Math.max(0.5, Math.min(15, num(params, 'turbulence', 5.5)));
      const tempK = Math.max(216.65, 288.15 - 6.5 * altitudeKm);
      const baseRho =
        fluidMedium === 'water'
          ? 998
          : fluidMedium === 'oil'
            ? 880
            : fluidMedium === 'helium'
              ? 0.178 * Math.exp(-altitudeKm / 8.5)
              : fluidMedium === 'co2'
                ? 1.98 * Math.exp(-altitudeKm / 8.5)
                : 1.225 * Math.exp(-altitudeKm / 8.5);
      const rho = baseRho;
      const aSound = fluidMedium === 'water' ? 1480 : fluidMedium === 'oil' ? 1400 : Math.sqrt(1.4 * 287.05 * tempK);
      const mach = vMs / aSound;

      // Exact Effective Angle of Attack: wing pitch MINUS incoming wind angle!
      // Positive windDirDeg = updraft coming from below (+α_eff increases!)
      // Wait: if wind blows UP at +θ (from bottom-left to top-right), air hits underside → α_eff = α_Flügel + θ_Wind!
      const alphaEffDeg = alphaDeg + windDirDeg;

      const wingAreaM2 = chordM * spanM;
      const aspectRatio = spanM / chordM;

      // Compressibility: Prandtl-Glauert lift boost below M~0.85, transonic shock dip near M~1, Ackeret supersonic slope above M>1.15!
      const pgFactor = mach < 0.85 ? 1 / Math.sqrt(Math.max(0.24, 1 - mach * mach)) : mach < 1.15 ? 1.55 : 1 / Math.sqrt(mach * mach - 1 + 0.35);
      const compressionRatio = Math.pow(1 + 0.2 * mach * mach, 2.5); // Exact isentropic ρ_stau / ρ_0 (γ = 1.4)!
      const stagnationTempC = tempK * (1 + 0.2 * mach * mach) - 273.15;

      const flapBoost = (flapsDeg / 35) * 0.95;
      const alphaCrit = 15.2 + camber * 42 - (flapsDeg / 35) * 1.8 - Math.max(0, mach - 0.65) * 4;
      const alphaCritNeg = -13.5 + camber * 18;
      const stalled = alphaEffDeg > alphaCrit || alphaEffDeg < alphaCritNeg;

      // Finite-wing 3D lift-curve slope a_3D = a_2D / (1 + a_2D / (pi * e * AR))
      const arCorrection = aspectRatio / (aspectRatio + 2.0);

      const evalCL = (a: number): number => {
        const a0 = -camber * 90 - (flapsDeg / 35) * 6.5;
        const linear = 0.106 * arCorrection * Math.min(1.65, pgFactor) * (a - a0) + flapBoost * 0.25;
        if (a < alphaCritNeg) {
          const under = alphaCritNeg - a;
          const negPeak = Math.max(-1.4, 0.106 * arCorrection * Math.min(1.65, pgFactor) * (alphaCritNeg - a0) + flapBoost * 0.25);
          return Math.min(-0.25, negPeak * Math.exp(-under * 0.16));
        }
        if (a <= alphaCrit) return Math.max(-1.4, Math.min(3.1, linear));
        const over = a - alphaCrit;
        const peak = Math.min(3.1, 0.106 * arCorrection * Math.min(1.65, pgFactor) * (alphaCrit - a0) + flapBoost * 0.25);
        return Math.max(0.32, peak * Math.exp(-over * 0.15) - over * 0.032);
      };
      const evalCD = (a: number): number => {
        const cl = evalCL(a);
        const flapDrag = (flapsDeg / 35) * 0.055;
        const induced = (cl * cl) / (Math.PI * 0.85 * Math.max(2, aspectRatio));
        const waveDrag = mach > 0.78 ? 0.075 * Math.exp(-Math.pow((mach - 1.04) / 0.18, 2)) + (mach > 1.0 ? 0.025 / Math.sqrt(mach * mach - 0.85) : 0) : 0;
        const base = 0.014 + flapDrag + induced + waveDrag;
        if (a > alphaCrit) return base + 0.044 * (a - alphaCrit);
        if (a < alphaCritNeg) return base + 0.038 * (alphaCritNeg - a);
        return base;
      };

      const cL = evalCL(alphaEffDeg);
      const cD = evalCD(alphaEffDeg);
      const qDyn = 0.5 * rho * vMs * vMs;
      const liftKn = (qDyn * wingAreaM2 * cL) / 1000;
      const dragKn = (qDyn * wingAreaM2 * cD) / 1000;
      const glideRatio = liftKn / Math.max(0.1, dragKn);

      const deltaPPa = (liftKn * 1000) / Math.max(0.1, wingAreaM2);
      const vUpperMs = Math.sqrt(Math.max(1, vMs * vMs + (1.35 * Math.max(0, deltaPPa)) / rho));
      const vLowerMs = Math.sqrt(Math.max(1, vMs * vMs - (0.65 * Math.max(0, deltaPPa)) / rho));

      const clCurve: Array<[number, number]> = [];
      for (let a = -18; a <= 26; a += 0.5) {
        clCurve.push([a, evalCL(a)]);
      }

      return {
        experimentId: 'aero-airfoil',
        time: t,
        bodies: [{ id: 'af-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Windkanal', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'profile', label: 'Kompression & Profil', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Windvektor v_Wind', yAxis: '+y: Auftrieb F_A' },
        defaultView: '2d',
        only2D: true,
        interactive2DHint: 'Links ziehen: Windrichtung θ · Mitte ziehen: Flügelwinkel α',
        view2D: {
          kind: 'science2D',
          title: `Kompressibler 2D-Windkanal: Windrichtung, Luftkompression (M = ${mach.toFixed(2).replace('.', ',')}) & Flügelgeometrie`,
          variant: 'airfoil',
          airfoil: {
            appMode,
            alphaDeg,
            windDirDeg,
            alphaEffDeg,
            alphaCrit,
            vMs,
            chordM,
            spanM,
            wingAreaM2,
            aspectRatio,
            altitudeKm,
            mach,
            compressionRatio,
            stagnationTempC,
            flapsDeg,
            cL,
            cD,
            liftKn,
            dragKn,
            glideRatio,
            stalled,
            camber,
            visMode,
            turbulence,
            vUpperMs,
            vLowerMs,
            deltaPPa,
            time: t,
          },
        },
        statusBadge: stalled
          ? { label: `STRÖMUNGSABRISS (STALL · α_eff = ${alphaEffDeg.toFixed(1).replace('.', ',')}° > ${alphaCrit.toFixed(1).replace('.', ',')}°)!`, detail: 'Grenzschicht abgelöst · Wirbelschleppe!', tone: 'alert' }
          : mach >= 0.8
            ? { label: `${mach >= 1 ? 'Überschall-Stoßfront' : 'Transsonische Kompression'} (M = ${mach.toFixed(2).replace('.', ',')})`, detail: `Staupunkt-Dichte ρ_Stau/ρ₀ = ${compressionRatio.toFixed(2).replace('.', ',')}× · T_Stau = ${stagnationTempC.toFixed(0)} °C`, tone: 'warn' }
            : { label: `Laminar (Gleitzahl ${glideRatio.toFixed(1).replace('.', ',')} · Λ = ${aspectRatio.toFixed(1).replace('.', ',')})`, detail: `A = ${wingAreaM2.toFixed(1).replace('.', ',')} m² · F_A = ${liftKn.toFixed(0)} kN · M = ${mach.toFixed(2).replace('.', ',')}`, tone: 'ok' },
        plot: {
          title: `Auftriebspolare c_A(α_eff) (Λ = ${aspectRatio.toFixed(1).replace('.', ',')} · M = ${mach.toFixed(2).replace('.', ',')})`,
          xLabel: 'Effektiver Anstellwinkel α_eff [°]',
          yLabel: 'Auftriebsbeiwert c_A',
          xMin: -18,
          xMax: 26,
          yMin: -1.4,
          yMax: 3.1,
          cursorX: Math.max(-18, Math.min(26, alphaEffDeg)),
          series: [{ id: 'cl-alpha', label: 'c_A(α_eff)', accent: stalled ? 'lorentz' : 'motion', points: clCurve }],
        },
        readouts: [
          { label: 'Auftrieb $F_{\\text{A}}$', value: liftKn.toFixed(0), unit: 'kN', accent: stalled ? 'lorentz' : 'motion' },
          { label: 'Widerstand $F_{\\text{W}}$', value: dragKn.toFixed(1).replace('.', ','), unit: 'kN', accent: 'lorentz' },
          { label: 'Mach / Kompr.', value: `${mach.toFixed(2).replace('.', ',')} / ${compressionRatio.toFixed(2).replace('.', ',')}×`, unit: '', accent: 'electric' },
          { label: 'Fläche $A$ ($\\Lambda$)', value: `${wingAreaM2.toFixed(1).replace('.', ',')} (${aspectRatio.toFixed(1).replace('.', ',')})`, unit: 'm²', accent: 'magnetic' },
        ],
        causalStepIndex: stalled ? 3 : mach > 0.78 ? 2 : 1,
        statusText: stalled
          ? `Kritischer Winkel $\\alpha_{\\text{eff}} = ${alphaEffDeg.toFixed(1).replace('.', ',')}^\\circ$ überschritten: Strömungsabriss!`
          : `Wind ${vMs} m/s ($\\theta = ${windDirDeg >= 0 ? '+' : ''}${windDirDeg}^\\circ$, $M = ${mach.toFixed(2).replace('.', ',')}$) · Kompression $\\rho_{\\text{Stau}}/\\rho_0 = ${compressionRatio.toFixed(2).replace('.', ',')}\\times$ · Flügel ${chordM.toFixed(1).replace('.', ',')}×${spanM.toFixed(0)} m → $F_{\\text{A}} = ${liftKn.toFixed(0)}\\,\\text{kN}$.`,
        metrics: { cL, cD, liftKn, dragKn, mach, compressionRatio, alphaEffDeg, wingAreaM2, stalled: stalled ? 1 : 0 },
      };
    },
  };
}

/**
 * 9.2 Vollständige Flugzeug-Simulation (Pure 2D-only Engineering Lab!):
 * Startlauf (V_Stall, V_1, V_R, V_2 & Steigflug) + Startabbruch (RTO mit Karbonbremsen) + Landung (Anflug, Flare, Rollout)!
 */
export function createAircraftRtoRuntime(): ExperimentRuntime {
  let t = 0;
  let vMs = 0;
  let usedM = 0;
  let altM = 0;
  let vyMs = 0;
  let pitchDeg = 0;
  let brakeTempC = 65;
  let touchdownTime = -1;
  let lastFlightMode = '';
  let lastAircraft = '';
  let phase: 'roll' | 'rotate' | 'climb' | 'abort' | 'approach' | 'flare' | 'rollout' | 'stopped' | 'overrun' = 'roll';
  let histS: Array<[number, number]> = [[0, 0]];
  let histV: Array<[number, number]> = [[0, 0]];
  let histA: Array<[number, number]> = [[0, 0]];

  const FLEET = {
    c172: { label: 'Cessna 172', massKg: 1150, wingArea: 16.2, maxThrustN: 2600, carbonMassKg: 12 },
    a320: { label: 'Airbus A320neo', massKg: 75000, wingArea: 122, maxThrustN: 240000, carbonMassKg: 210 },
    b737: { label: 'Boeing 737-800', massKg: 79000, wingArea: 125, maxThrustN: 242000, carbonMassKg: 225 },
    a350: { label: 'Airbus A350-900', massKg: 255000, wingArea: 442, maxThrustN: 740000, carbonMassKg: 540 },
    b747: { label: 'Boeing 747-8', massKg: 440000, wingArea: 554, maxThrustN: 1180000, carbonMassKg: 890 },
  } as const;

  const getCfg = (params: ParamValues) => {
    const flightMode = str(params, 'flightMode', 'rto') as 'takeoff' | 'rto' | 'landing';
    const rawAc = str(params, 'aircraft', 'a320');
    const aircraft: keyof typeof FLEET =
      rawAc === 'c172' || rawAc === 'b737' || rawAc === 'a350' || rawAc === 'b747' ? rawAc : 'a320';
    const acSpec = FLEET[aircraft];
    const headwindKts = Math.max(-20, Math.min(35, num(params, 'headwindKts', 0)));
    const headwindMs = headwindKts * 0.514444;
    const surface = str(params, 'surface', 'dry') as 'dry' | 'wet' | 'ice';
    const flapsDeg = num(params, 'flapsDeg', flightMode === 'landing' ? 35 : 15);
    const throttlePct = num(params, 'throttlePct', 100);
    const runwayM = num(params, 'runwayM', 2400);
    const reverserOn = bool(params, 'reverserOn', aircraft !== 'c172') && aircraft !== 'c172';
    const spoilersOn = bool(params, 'spoilersOn', aircraft !== 'c172') && aircraft !== 'c172';

    const { massKg, wingArea, maxThrustN, carbonMassKg } = acSpec;
    const mu = surface === 'dry' ? 0.52 : surface === 'wet' ? 0.28 : 0.11;

    // Physically computed aerodynamic V-speeds from W = 0.5 * rho * v_IAS^2 * A * cL_max!
    const cLMax = (aircraft === 'c172' ? 1.45 : 1.65) + (flapsDeg / 35) * (aircraft === 'c172' ? 0.75 : 1.45);
    const vStallMs = Math.sqrt((2 * massKg * CONST.g) / (1.225 * wingArea * cLMax));
    const vStallKts = vStallMs / 0.514444;
    const vRKts = Math.round(vStallKts * 1.22);
    const v2Kts = Math.round(vStallKts * 1.3);
    const v1KtsParam = num(params, 'v1Kts', Math.round(vRKts - 10));
    const v1Kts = Math.min(vRKts - 3, Math.max(Math.round(vStallKts + 5), v1KtsParam));
    const v1Ms = Math.max(5, (v1Kts - headwindKts) * 0.514444);
    const aNominal = Math.max(1.2, (maxThrustN / massKg) * 0.85);
    const startDistM = Math.min(runwayM * 0.65, (v1Ms * v1Ms) / (2 * aNominal));

    return {
      flightMode,
      aircraft,
      aircraftLabel: acSpec.label,
      headwindKts,
      headwindMs,
      surface,
      flapsDeg,
      throttlePct,
      runwayM,
      reverserOn,
      spoilersOn,
      massKg,
      wingArea,
      maxThrustN,
      carbonMassKg,
      mu,
      cLMax,
      vStallKts,
      v1Kts,
      vRKts,
      v2Kts,
      v1Ms,
      startDistM,
    };
  };

  const initForCfg = (cfg: ReturnType<typeof getCfg>) => {
    lastFlightMode = cfg.flightMode;
    lastAircraft = cfg.aircraft;
    t = 0;
    brakeTempC = 75;
    touchdownTime = -1;
    vyMs = 0;
    if (cfg.flightMode === 'takeoff') {
      vMs = 0;
      usedM = 60;
      altM = 0;
      pitchDeg = 0;
      phase = 'roll';
    } else if (cfg.flightMode === 'landing') {
      // Begin final approach at V_Ref = 1.3 * V_Stall (IAS), groundspeed = V_Ref - Headwind!
      const vRefAirMs = cfg.vStallKts * 1.3 * 0.514444;
      vMs = Math.max(14, vRefAirMs - cfg.headwindMs);
      usedM = -350;
      altM = 52;
      vyMs = -vMs * Math.tan((3 * Math.PI) / 180);
      pitchDeg = 2.5;
      phase = 'approach';
    } else {
      // RTO directly at decision speed V_1
      vMs = cfg.v1Ms;
      usedM = cfg.startDistM;
      altM = 0;
      pitchDeg = 0;
      phase = 'abort';
    }
    histS = [[0, Math.max(0, usedM)]];
    histV = [[0, Math.max(0, vMs + cfg.headwindMs) / 0.514444]];
    histA = [[0, 0]];
  };

  return {
    reset(params) {
      initForCfg(getCfg(params));
    },
    step(dt, params) {
      const cfg = getCfg(params);
      if (cfg.flightMode !== lastFlightMode || cfg.aircraft !== lastAircraft) {
        initForCfg(cfg);
      }
      if (phase === 'stopped') return;
      if (phase === 'climb' && altM > 320) return;

      const sub = 4;
      const h = (dt * 2.2) / sub;
      let aShow = 0;

      for (let i = 0; i < sub; i++) {
        const vAirMs = Math.max(0, vMs + cfg.headwindMs); // True airspeed = Groundspeed + Headwind!
        const vKts = vAirMs / 0.514444;
        const qDyn = 0.5 * 1.225 * vAirMs * vAirMs;

        if (cfg.flightMode === 'takeoff') {
          const thrustN = cfg.maxThrustN * (cfg.throttlePct / 100);
          const alphaEff = phase === 'roll' ? 1.5 : pitchDeg;
          const cL = Math.min(cfg.cLMax, 0.25 + (cfg.flapsDeg / 35) * 0.55 + alphaEff * 0.095);
          const cD = 0.025 + (cfg.flapsDeg / 35) * 0.03 + 0.045 * cL * cL;
          const fLiftN = qDyn * cfg.wingArea * cL;
          const fDragN = qDyn * cfg.wingArea * cD;

          if (phase === 'roll' && vKts >= cfg.vRKts) {
            phase = 'rotate';
          }
          if (phase === 'rotate') {
            pitchDeg = Math.min(13.5, pitchDeg + 3.2 * h);
            if (fLiftN > cfg.massKg * CONST.g * 1.02) {
              phase = 'climb';
            }
          }
          if (phase === 'climb') {
            pitchDeg = Math.min(15.0, Math.max(8, pitchDeg + 0.5 * h));
            const aVert = (fLiftN - cfg.massKg * CONST.g) / cfg.massKg;
            vyMs = Math.max(2.0, Math.min(14.5, vyMs + aVert * h));
            altM += vyMs * h;
            const aLong = (thrustN - fDragN - cfg.massKg * CONST.g * Math.sin((pitchDeg * Math.PI) / 180)) / cfg.massKg;
            vMs = Math.max(Math.max(10, cfg.vStallKts * 0.514444 - cfg.headwindMs), vMs + aLong * h);
            usedM += vMs * h;
            aShow = aLong;
          } else {
            const normalN = Math.max(0, cfg.massKg * CONST.g - fLiftN);
            const fRollN = 0.018 * normalN;
            const aLong = (thrustN - fDragN - fRollN) / cfg.massKg;
            vMs = Math.max(0, vMs + aLong * h);
            usedM += vMs * h;
            aShow = aLong;
            if (usedM > cfg.runwayM && altM < 0.5) {
              phase = 'overrun';
            }
          }
        } else if (cfg.flightMode === 'landing' && (phase === 'approach' || phase === 'flare')) {
          usedM += vMs * h;
          if (altM < 12) {
            phase = 'flare';
            pitchDeg = Math.min(7.0, pitchDeg + 2.6 * h);
            vyMs = Math.min(-0.65, vyMs + 1.6 * h);
          }
          altM += vyMs * h;
          if (altM <= 0) {
            altM = 0;
            vyMs = 0;
            pitchDeg = 0;
            touchdownTime = t;
            phase = 'rollout';
          }
          aShow = -0.35;
        } else {
          // Ground deceleration (RTO abort OR Landing rollout!) — per-aircraft wing-area aerodynamics & true airspeed!
          if (vMs <= 0.1) {
            vMs = 0;
            phase = 'stopped';
            break;
          }
          const cLGround = cfg.spoilersOn ? 0.05 : 0.25 + (cfg.flapsDeg / 35) * 0.45;
          const fLiftGroundN = qDyn * cfg.wingArea * cLGround;
          const normalN = Math.max(cfg.massKg * CONST.g * 0.15, cfg.massKg * CONST.g - fLiftGroundN);
          const fBrakeN = cfg.mu * normalN;
          const fRevN = cfg.reverserOn ? cfg.maxThrustN * 0.34 : 0;
          const cDGround = cfg.spoilersOn ? 0.14 : 0.055 + (cfg.flapsDeg / 35) * 0.03;
          const fAeroN = qDyn * cfg.wingArea * cDGround;
          const aDecel = (fBrakeN + fRevN + fAeroN) / cfg.massKg;
          const vNext = Math.max(0, vMs - aDecel * h);
          const ds = 0.5 * (vMs + vNext) * h;
          usedM += ds;
          brakeTempC = Math.min(1650, brakeTempC + (fBrakeN * ds) / (cfg.carbonMassKg * 1150));
          vMs = vNext;
          aShow = -aDecel;
          if (usedM > cfg.runwayM) phase = 'overrun';
        }
        t += h;
      }

      if (histV.length === 0 || t - histV[histV.length - 1][0] >= 0.2) {
        histS.push([t, Math.max(0, usedM)]);
        histV.push([t, Math.max(0, vMs + cfg.headwindMs) / 0.514444]);
        histA.push([t, aShow]);
        if (histV.length > 220) {
          histS.shift();
          histV.shift();
          histA.shift();
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const cfg = getCfg(params);
      if (cfg.flightMode !== lastFlightMode || cfg.aircraft !== lastAircraft) {
        initForCfg(cfg);
      }
      const vAirMs = Math.max(0, vMs + cfg.headwindMs);
      const vNowKts = vAirMs / 0.514444;
      const vGroundKts = vMs / 0.514444;
      const stopped = phase === 'stopped' || (cfg.flightMode !== 'takeoff' && vMs <= 0.1 && altM <= 0);
      const overrun = usedM > cfg.runwayM && altM < 0.5;
      const remM = cfg.runwayM - usedM;
      const qDyn = 0.5 * 1.225 * vAirMs * vAirMs;
      const isBraking = (phase === 'abort' || phase === 'rollout' || phase === 'overrun') && vMs > 0.1;
      const cLAir = Math.min(cfg.cLMax, 0.25 + (cfg.flapsDeg / 35) * 0.55 + Math.max(1.5, pitchDeg) * 0.095);
      const cLGround = cfg.spoilersOn ? 0.05 : 0.25 + (cfg.flapsDeg / 35) * 0.45;
      const fLiftKn = (qDyn * cfg.wingArea * (isBraking ? cLGround : cLAir)) / 1000;
      const fWeightKn = (cfg.massKg * CONST.g) / 1000;
      const fThrustKn = cfg.flightMode === 'takeoff' ? (cfg.maxThrustN * (cfg.throttlePct / 100)) / 1000 : 0;
      const fBrakeKn = isBraking ? (cfg.mu * Math.max(fWeightKn * 0.15, fWeightKn - fLiftKn)) : 0;
      const cDNow = isBraking ? (cfg.spoilersOn ? 0.14 : 0.055 + (cfg.flapsDeg / 35) * 0.03) : (0.025 + (cfg.flapsDeg / 35) * 0.03 + 0.045 * cLAir * cLAir);
      const fDragKn = (qDyn * cfg.wingArea * cDNow) / 1000;
      const climbFpm = vyMs * 196.85;

      const badge = overrun
        ? { label: `RUNWAY OVERRUN (+${Math.abs(remM).toFixed(0)} m über Ende!)`, detail: cfg.flightMode === 'takeoff' ? 'Zu wenig Schub / Bahn zu kurz!' : 'Ab V₁ weiterstarten!', tone: 'alert' as const }
        : phase === 'climb'
          ? { label: `Abgehoben! Steigflug (${altM.toFixed(0)} m · +${climbFpm.toFixed(0)} ft/min)`, detail: `v = ${vNowKts.toFixed(0)} kt ≥ V₂ (${cfg.v2Kts} kt)`, tone: 'ok' as const }
          : stopped
            ? { label: `Sicher gestoppt (Restbahn ${remM.toFixed(0)} m)`, detail: `Karbon-Bremse ${brakeTempC.toFixed(0)} °C`, tone: 'ok' as const }
            : phase === 'approach' || phase === 'flare'
              ? { label: phase === 'flare' ? 'Flare · Aufsetzen!' : `3°-Landeanflug (Höhe ${altM.toFixed(0)} m)`, detail: `V_Ref = ${vNowKts.toFixed(0)} kt (Klappen ${cfg.flapsDeg}°)`, tone: 'neutral' as const }
              : cfg.flightMode === 'takeoff'
                ? { label: vNowKts >= cfg.v1Kts ? `Nach V₁ (${vNowKts.toFixed(0)} kt) → Rotation bei ${cfg.vRKts} kt` : `Startlauf (${vNowKts.toFixed(0)} / V₁ ${cfg.v1Kts} kt)`, detail: `Restbahn ${Math.max(0, remM).toFixed(0)} m`, tone: 'ok' as const }
                : { label: `Vollbremsung (${vNowKts.toFixed(0)} kt · Bremse ${brakeTempC.toFixed(0)} °C)`, detail: `Restbahn ${Math.max(0, remM).toFixed(0)} m`, tone: brakeTempC > 900 ? 'alert' as const : 'warn' as const };

      return {
        experimentId: 'aero-rto-brake',
        time: t,
        bodies: [{ id: 'rto-2d-anchor', kind: 'box', position: [0, 0.08, 0], scale: [1, 0.1, 1], material: 'bakeliteDark', layer: 'apparatus' }],
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Startbahn', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'pfd', label: 'PFD-Speedtape', position: [0, 3, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Startbahn [m]', yAxis: '+y: Höhe [m]' },
        defaultView: '2d',
        only2D: true,
        workflowMode: 'run',
        workflowActionLabel:
          cfg.flightMode === 'takeoff' ? 'Startlauf auslösen' : cfg.flightMode === 'landing' ? 'Landeanflug starten' : 'Startabbruch (RTO) auslösen',
        view2D: {
          kind: 'science2D',
          title: `Flugsimulation (${cfg.aircraftLabel}): ${cfg.flightMode === 'takeoff' ? 'Startlauf (V₁ / Vᵣ / V₂)' : cfg.flightMode === 'landing' ? 'Landeanflug & Bremsung' : 'Startabbruch (RTO) & Karbonbremsen'}`,
          variant: 'aircraftRto',
          aircraftRto: {
            flightMode: cfg.flightMode,
            phase,
            aircraft: cfg.aircraft,
            aircraftLabel: cfg.aircraftLabel,
            headwindKts: cfg.headwindKts,
            surface: cfg.surface,
            flapsDeg: cfg.flapsDeg,
            throttlePct: cfg.throttlePct,
            vStallKts: cfg.vStallKts,
            v1Kts: cfg.v1Kts,
            vRKts: cfg.vRKts,
            v2Kts: cfg.v2Kts,
            vNowKts,
            vGroundKts,
            altM,
            pitchDeg,
            climbFpm,
            runwayM: cfg.runwayM,
            usedM,
            brakeTempC,
            fLiftKn,
            fWeightKn,
            fThrustKn,
            fBrakeKn,
            fDragKn,
            touchdownTime,
            reverserOn: cfg.reverserOn,
            spoilersOn: cfg.spoilersOn,
            overrun,
            stopped,
            time: t,
          },
        },
        statusBadge: badge,
        plot: {
          title: 'Geschwindigkeit v(t) [kt] mit V_Stall / V₁ / V_R / V₂',
          xLabel: 'Zeit t [s]',
          yLabel: 'Geschwindigkeit v [kt]',
          xMin: 0,
          xMax: Math.max(25, t + 2),
          yMin: 0,
          yMax: Math.max(190, cfg.v2Kts * 1.25),
          cursorX: t,
          series: [{ id: 'ac-v', label: 'Tempo v(t) [kt]', accent: overrun ? 'lorentz' : 'motion', points: histV }],
        },
        derivativeCascade: {
          title: 'Flug-Ableitungskaskade: Bahnstrecke s(t) → Tempo v(t) → Längsbeschl. a(t)',
          xLabel: 'Zeit t [s]',
          xMin: 0,
          xMax: Math.max(25, t + 2),
          cursorX: t,
          channels: [
            { title: 'Bahnstrecke s(t)', yLabel: 's [m]', yMin: 0, yMax: Math.max(cfg.runwayM * 1.15, usedM * 1.1), accent: overrun ? 'lorentz' : 'electric', points: histS, currentValue: `${Math.max(0, usedM).toFixed(0)} / ${cfg.runwayM} m` },
            { title: 'Tempo v(t)', yLabel: 'v [kt]', yMin: 0, yMax: Math.max(190, cfg.v2Kts * 1.2), accent: 'motion', points: histV, currentValue: `${vNowKts.toFixed(0)} kt` },
            { title: 'Beschl. a(t)', yLabel: 'a [m/s²]', yMin: -7, yMax: 5, accent: 'lorentz', points: histA, currentValue: `${(histA[histA.length - 1]?.[1] ?? 0).toFixed(2).replace('.', ',')} m/s²` },
          ],
        },
        readouts: [
          { label: 'Tempo $v$ ($V_{\\text{Stall}}$)', value: `${vNowKts.toFixed(0)} (${cfg.vStallKts.toFixed(0)})`, unit: 'kt', accent: 'motion' },
          { label: '$V_1 / V_{\\text{R}} / V_2$', value: `${cfg.v1Kts}/${cfg.vRKts}/${cfg.v2Kts}`, unit: 'kt', accent: 'electric' },
          { label: altM > 1 ? 'Flughöhe $h$' : 'Restbahn', value: altM > 1 ? altM.toFixed(0) : remM.toFixed(0), unit: 'm', accent: overrun ? 'lorentz' : 'magnetic' },
          { label: 'Karbon-Bremse $T$', value: brakeTempC.toFixed(0), unit: '°C', accent: brakeTempC > 850 ? 'lorentz' : 'neutral' },
        ],
        causalStepIndex: overrun ? 3 : phase === 'climb' || stopped ? 2 : 1,
        statusText: overrun
          ? `Runway Overrun! Auf ${cfg.surface === 'ice' ? 'vereister' : cfg.surface === 'wet' ? 'nasser' : 'zu kurzer'} Bahn reicht die Reibung ($\\mu = ${cfg.mu.toFixed(2).replace('.', ',')}$) nicht — nach $V_1$ muss gestartet werden!`
          : cfg.flightMode === 'takeoff'
            ? `Startlauf ($V_{\\text{Stall}} = ${cfg.vStallKts.toFixed(0)}\\,\\text{kt}$, $V_1 = ${cfg.v1Kts}\\,\\text{kt}$, $V_{\\text{R}} = ${cfg.vRKts}\\,\\text{kt}$, $V_2 = ${cfg.v2Kts}\\,\\text{kt}$): Ab $V_{\\text{R}}$ hebt die Nase auf $13{,}5^\\circ$ und $F_{\\text{A}} > F_{\\text{G}}$ trägt die Maschine in den Steigflug!`
            : cfg.flightMode === 'landing'
              ? `Landeanflug bei $V_{\\text{Ref}} = 1{,}3\\,V_{\\text{Stall}}$: Nach dem Aufsetzen vernichten Spoiler den Auftrieb, sodass maximale Normalkraft $F_{\\text{N}}$ auf die Karbonbremsen drückt.`
              : `RTO bei $V_1 = ${cfg.v1Kts}\\,\\text{kt}$: Spoiler maximieren $F_{\\text{N}}$, Karbonbremsen nehmen die gewaltige kinetische Energie auf ($T = ${brakeTempC.toFixed(0)}\\,^\\circ\\text{C}$).`,
        metrics: { usedM, remM, altM, brakeTempC, vStallKts: cfg.vStallKts, vRKts: cfg.vRKts, overrun: overrun ? 1 : 0, stopped: stopped ? 1 : 0, climbed: phase === 'climb' ? 1 : 0 },
      };
    },
  };
}
