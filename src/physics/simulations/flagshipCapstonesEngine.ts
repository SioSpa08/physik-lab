import { CONST } from '../constants';
import { rk45Integrate } from '../integrators/rk45';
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
// 5 NEW FLAGSHIP KOMPLETTSIMULATIONEN:
//   1. cap-powergrid       (Energienetz, 380-kV-Trasse, 50-Hz & Pumpspeicher)
//   2. cap-rocket-orbit    (Raketenstart bis LEO-Orbit: Max-Q & Stufentrennung)
//   3. cap-wind-turbine    (HD-3D Windkraftanlage: Betz-Limit & Generator)
//   4. cap-climate-albedo  (Erdklima: Eis-Albedo-Rückkopplung & Kipppunkte)
//   5. cap-medical-imaging (Röntgen/CT vs. Ultraschall vs. MRT im Vergleich)
// ============================================================================

/** CAP 8: Energienetz, Hochspannung & Pumpspeicherkraftwerk (50-Hz-Regelung & P_V = I²R) */
export function createCapPowergridRuntime(): ExperimentRuntime {
  let t = 0;
  let reservoirPct = 58;
  let freqHz = 50.0;
  let histFreq: Array<[number, number]> = [[0, 50.0]];

  const calc = (params: ParamValues) => {
    const solarMw = Math.max(0, Math.min(600, num(params, 'solarMw', 240)));
    const windMw = Math.max(0, Math.min(700, num(params, 'windMw', 320)));
    const loadMw = Math.max(100, Math.min(950, num(params, 'loadMw', 480)));
    const gridKv = Math.max(110, Math.min(380, num(params, 'gridKv', 380)));
    const autoStorage = bool(params, 'autoStorage', true);

    const pGenMw = solarMw + windMw;
    // 250 km 3-phase transmission line effective resistance R_eff = 22 Ohm:
    // P_loss = (P_trans / U_grid)^2 * R_eff -> drastically smaller at 380 kV than 110 kV!
    // Realistic 250 km 380-kV 4-bundle AC transmission line resistance (~7.0 Ω per phase -> < 15 MW loss at 560 MW!)
    const rLineOhm = 7.0;
    const pTransW = Math.max(10, pGenMw) * 1e6;
    const uLineV = gridKv * 1e3;
    const iLineA = pTransW / (Math.sqrt(3) * uLineV);
    const pLossMw = Math.min(pGenMw * 0.65, (3 * iLineA * iLineA * rLineOhm) / 1e6);

    const rawBalanceMw = pGenMw - pLossMw - loadMw; // > 0 surplus, < 0 deficit
    let storageActionMw = 0; // + = pumping water UP (storing), - = turbine generating
    if (autoStorage) {
      if (rawBalanceMw > 0 && reservoirPct < 99.5) {
        storageActionMw = Math.min(350, rawBalanceMw);
      } else if (rawBalanceMw < 0 && reservoirPct > 0.5) {
        storageActionMw = -Math.min(350, Math.abs(rawBalanceMw));
      }
    }
    const netImbalanceMw = rawBalanceMw - storageActionMw;
    return { solarMw, windMw, loadMw, gridKv, autoStorage, pGenMw, pLossMw, iLineA, storageActionMw, netImbalanceMw };
  };

  return {
    reset() {
      t = 0;
      reservoirPct = 58;
      freqHz = 50.0;
      histFreq = [[0, 50.0]];
    },
    step(dt, params) {
      const c = calc(params);
      const h = Math.min(0.08, dt);
      t += h;
      // Reservoir fills when pumping (eta = 0.85), drains when turbining (1 / 0.90)
      const capMwh = 1600;
      const dRes =
        c.storageActionMw >= 0
          ? ((c.storageActionMw * 0.85 * h * 40) / (capMwh * 3600)) * 100
          : ((c.storageActionMw * 1.11 * h * 40) / (capMwh * 3600)) * 100;
      reservoirPct = Math.max(0, Math.min(100, reservoirPct + dRes * 22));
      // Synchronous grid inertia swing equation: df/dt ∝ netImbalance / H_sys
      const targetFreq = 50.0 + c.netImbalanceMw * 0.0042;
      freqHz += (targetFreq - freqHz) * Math.min(1, h * 2.4);
      freqHz = Math.max(47.5, Math.min(52.5, freqHz));

      if (histFreq.length === 0 || t - histFreq[histFreq.length - 1][0] >= 0.12) {
        histFreq.push([t, freqHz]);
        if (histFreq.length > 160) histFreq.shift();
      }
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const blackout = freqHz < 49.0 || freqHz > 51.0;
      const warn = Math.abs(freqHz - 50.0) > 0.25;
      const lossPct = (c.pLossMw / Math.max(1, c.pGenMw)) * 100;

      return {
        experimentId: 'cap-powergrid',
        time: t,
        bodies: ANCHOR_2D('cap-powergrid'),
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Energienetz 2D', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'grid', label: '50-Hz-Regelung', position: [0, 4, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: 'Erzeuger → 380-kV-Trasse → Speicher & Stadt', yAxis: 'Netzfrequenz f [Hz]' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'Energienetz & Pumpspeicher: Hochspannungsverluste (Verlust ∝ 1/U²) & 50-Hz-Stabilität',
          variant: 'capPowergrid',
          capPowergrid: {
            solarMw: c.solarMw,
            windMw: c.windMw,
            loadMw: c.loadMw,
            gridKv: c.gridKv,
            pLossMw: c.pLossMw,
            storageActionMw: c.storageActionMw,
            reservoirPct,
            freqHz,
            blackout,
            time: t,
          },
        },
        statusBadge: blackout
          ? { label: `NETZ-BLACKOUT! Frequenz ${freqHz.toFixed(2).replace('.', ',')} Hz außerhalb 49–51 Hz!`, detail: 'Lastabwurf / Schutzabschaltung — Pumpspeicher aktivieren oder Erzeugung anpassen!', tone: 'alert' }
          : warn
            ? { label: `Netzfrequenz weicht ab: ${freqHz.toFixed(2).replace('.', ',')} Hz (Soll 50,00 Hz)`, detail: `Leitungsverlust @ ${c.gridKv} kV: ${c.pLossMw.toFixed(1).replace('.', ',')} MW (${lossPct.toFixed(1).replace('.', ',')} %)`, tone: 'warn' }
            : { label: `Netz stabil: ${freqHz.toFixed(2).replace('.', ',')} Hz · Verlust ${c.pLossMw.toFixed(1).replace('.', ',')} MW (${lossPct.toFixed(1).replace('.', ',')} %)`, detail: c.storageActionMw > 5 ? `Pumpspeicher pumpt +${c.storageActionMw.toFixed(0)} MW hoch` : c.storageActionMw < -5 ? `Pumpspeicher speist ${Math.abs(c.storageActionMw).toFixed(0)} MW ein` : 'Erzeugung und Last exakt im Gleichgewicht', tone: 'ok' },
        plot: {
          title: 'Netzfrequenz f(t) [Hz] (Toleranzband 49,8 – 50,2 Hz)',
          xLabel: 'Zeit t [s]',
          yLabel: 'f [Hz]',
          xMin: Math.max(0, t - 20),
          xMax: Math.max(20, t),
          yMin: 48.2,
          yMax: 51.8,
          series: [{ id: 'freq', label: 'f(t) [Hz]', accent: blackout ? 'lorentz' : 'motion', points: histFreq }],
        },
        readouts: [
          { label: 'Frequenz f', value: freqHz.toFixed(2).replace('.', ','), unit: 'Hz', accent: blackout ? 'lorentz' : 'motion' },
          { label: 'Verlust $P_{\\text{V}}$', value: c.pLossMw.toFixed(1).replace('.', ','), unit: 'MW', accent: 'lorentz' },
          { label: 'Pumpspeicher', value: `${reservoirPct.toFixed(0)} % (${c.storageActionMw >= 0 ? '+' : ''}${c.storageActionMw.toFixed(0)})`, unit: 'MW', accent: 'magnetic' },
          { label: 'Trassenstrom I', value: c.iLineA.toFixed(0), unit: 'A', accent: 'electric' },
        ],
        causalStepIndex: blackout ? 2 : 1,
        statusText: `${c.gridKv} kV (${c.iLineA.toFixed(0)} A) → Leitungsverlust ${c.pLossMw.toFixed(1).replace('.', ',')} MW · Speicher ${reservoirPct.toFixed(0)} % · f = ${freqHz.toFixed(2).replace('.', ',')} Hz`,
        metrics: { freqHz, pLossMw: c.pLossMw, reservoirPct, blackout: blackout ? 1 : 0, storageActionMw: c.storageActionMw },
      };
    },
  };
}

/** CAP 9: Raketenstart bis LEO-Orbit (Max-Q Staudruck, Gravity Turn, Stufentrennung & 7,8 km/s Kreisbahn) */
export function createCapRocketOrbitRuntime(): ExperimentRuntime {
  let t = 0;
  let altKm = 0;
  let vxMs = 0;
  let vyMs = 0;
  let pitchDeg = 90; // 90° vertical at liftoff -> 0° horizontal at orbit!
  let stage: 1 | 2 | 'orbit' = 1;
  let failed = false;
  let fuelFrac = 1.0;
  let maxQKpa = 0;
  let qDynKpa = 0;
  let gLoad = 1.0;
  let trajPts: Array<[number, number]> = [[0, 0]];
  let histQ: Array<[number, number]> = [[0, 0]];

  const getCfg = (params: ParamValues) => {
    const thrustKn = Math.max(4500, Math.min(9500, num(params, 'thrustKn', 7200)));
    const ispS = Math.max(260, Math.min(380, num(params, 'ispS', 315)));
    const turnRate = Math.max(0.4, Math.min(1.8, num(params, 'turnRate', 1.0)));
    const throttleMaxQ = bool(params, 'throttleMaxQ', true);
    return { thrustKn, ispS, turnRate, throttleMaxQ };
  };

  return {
    reset() {
      t = 0;
      altKm = 0;
      vxMs = 0;
      vyMs = 0;
      pitchDeg = 90;
      stage = 1;
      failed = false;
      fuelFrac = 1.0;
      maxQKpa = 0;
      qDynKpa = 0;
      gLoad = 1.0;
      trajPts = [[0, 0]];
      histQ = [[0, 0]];
    },
    step(dt, params) {
      if (stage === 'orbit' || failed) return;
      const cfg = getCfg(params);
      const dtAscent = Math.min(0.1, dt) * 18;
      const rE = 6_371_000;
      const segs = 4;
      const hSeg = dtAscent / segs;

      for (let i = 0; i < segs; i++) {
        const inStage1 = stage === 1;
        const maxFuelKg = inStage1 ? 395_000 : 96_000;
        const dryMassKg = inStage1 ? 138_000 : 14_500;
        const baseThrustN = inStage1 ? cfg.thrustKn * 1000 : cfg.thrustKn * 210;
        const effIsp = inStage1 ? cfg.ispS : cfg.ispS * 1.12;

        const deriv = (_tt: number, s: readonly number[]): number[] => {
          const vx = Math.max(0, s[0]);
          const vy = s[1];
          const altM = Math.max(0, s[2]);
          const fuel = Math.max(0, s[3]);
          const pitch = s[4];
          const altCurKm = altM / 1000;

          const rho = 1.225 * Math.exp(-altM / 7600);
          const vTot = Math.hypot(vx, vy);
          const qKpa = (0.5 * rho * vTot * vTot) / 1000;
          const throttle = cfg.throttleMaxQ && qKpa > 24 && inStage1 ? 0.72 : 1.0;
          const massKg = dryMassKg + fuel * maxFuelKg;
          const thrustN = fuel > 0.001 ? baseThrustN * throttle : 0;
          const mDot = thrustN / (effIsp * CONST.g);
          const dFuel = -mDot / maxFuelKg;

          let dPitch = 0;
          if (altCurKm > 1.2) {
            const targetPitch =
              altCurKm > 205
                ? Math.max(-2, Math.min(8, -vy * 0.015))
                : Math.max(0, 90 * Math.exp(-(altCurKm / (54 / cfg.turnRate))));
            dPitch = (targetPitch - pitch) * 0.11;
          }
          const pRad = (pitch * Math.PI) / 180;
          const fDragN = 0.5 * rho * 0.34 * 12 * vTot * vTot;
          const dragX = vTot > 1 ? (fDragN * vx) / vTot : 0;
          const dragY = vTot > 1 ? (fDragN * vy) / vTot : 0;
          const gLocal = CONST.g * Math.pow(rE / (rE + altM), 2);
          const aCent = (vx * vx) / (rE + altM);

          const ax = (thrustN * Math.cos(pRad) - dragX) / massKg - (vx * vy) / (rE + altM);
          const ay = (thrustN * Math.sin(pRad) - dragY) / massKg - (gLocal - aCent);
          return [ax, ay, vy, dFuel, dPitch];
        };

        const res = rk45Integrate(deriv, t, [vxMs, vyMs, altKm * 1000, fuelFrac, pitchDeg], hSeg, {
          rtol: 1e-5,
          atol: 1e-4,
          minH: 0.01,
          maxH: hSeg,
        });
        t = res.t;
        vxMs = Math.max(0, res.y[0]);
        vyMs = res.y[1];
        altKm = Math.max(0, res.y[2] / 1000);
        fuelFrac = Math.max(0, res.y[3]);
        pitchDeg = Math.max(-10, Math.min(90, res.y[4]));

        const altM = altKm * 1000;
        const rho = 1.225 * Math.exp(-altM / 7600);
        const vTot = Math.hypot(vxMs, vyMs);
        qDynKpa = (0.5 * rho * vTot * vTot) / 1000;
        maxQKpa = Math.max(maxQKpa, qDynKpa);
        const throttleNow = cfg.throttleMaxQ && qDynKpa > 24 && inStage1 ? 0.72 : 1.0;
        const massNow = dryMassKg + fuelFrac * maxFuelKg;
        const thrustNow = baseThrustN * throttleNow;
        const pRad = (pitchDeg * Math.PI) / 180;
        const fDragNow = 0.5 * rho * 0.34 * 12 * vTot * vTot;
        const dX = vTot > 1 ? (fDragNow * vxMs) / vTot : 0;
        const dY = vTot > 1 ? (fDragNow * vyMs) / vTot : 0;
        gLoad = Math.hypot(thrustNow * Math.cos(pRad) - dX, thrustNow * Math.sin(pRad) - dY) / (massNow * CONST.g);

        if (altKm <= 0 && t > 8) {
          failed = true;
          vyMs = 0;
          break;
        }
        if (stage === 1 && fuelFrac <= 0.015) {
          stage = 2;
          fuelFrac = 1.0;
        }
        const vCirc = Math.sqrt((CONST.G * 5.972e24) / (rE + Math.max(160_000, altM)));
        if (stage === 2 && vxMs >= vCirc * 0.995 && altKm >= 150) {
          stage = 'orbit';
          vyMs = 0;
          pitchDeg = 0;
          qDynKpa = 0;
          gLoad = 0;
          break;
        }
        if (stage === 2 && fuelFrac <= 0.005) {
          failed = true;
          break;
        }
      }

      const vKms = Math.hypot(vxMs, vyMs) / 1000;
      if (trajPts.length === 0 || Math.hypot(vKms - trajPts[trajPts.length - 1][0], (altKm - trajPts[trajPts.length - 1][1]) / 30) > 0.12) {
        trajPts.push([vKms, altKm]);
        if (trajPts.length > 180) trajPts.shift();
      }
      if (histQ.length === 0 || t - histQ[histQ.length - 1][0] >= 4) {
        histQ.push([t, qDynKpa]);
        if (histQ.length > 160) histQ.shift();
      }
    },
    snapshot(): ExperimentSnapshot {
      const vKms = Math.hypot(vxMs, vyMs) / 1000;
      const orbitReached = stage === 'orbit' && altKm >= 150 && vKms >= 7.3;

      return {
        experimentId: 'cap-rocket-orbit',
        time: t,
        bodies: ANCHOR_2D('cap-rocket-orbit'),
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Aufstieg & Orbit 2D', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'maxq', label: 'Max-Q Staudruck', position: [0, 4, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: 'Startrampe → Max-Q → Stufentrennung → LEO', yAxis: 'Höhe h [km] & v [km/s]' },
        defaultView: '2d',
        only2D: true,
        workflowMode: 'run',
        workflowActionLabel: 'Startsequenz zünden',
        view2D: {
          kind: 'expansion2D',
          title: 'Raketenstart bis LEO-Orbit: Gravity Turn, Max-Q, Stufentrennung & 1. kosmische Geschwindigkeit',
          variant: 'capRocketOrbit',
          capRocketOrbit: {
            stage,
            altKm,
            vKms,
            pitchDeg,
            qDynKpa,
            maxQKpa,
            gLoad,
            fuelPct: fuelFrac * 100,
            orbitReached,
            trajPts,
            time: t,
          },
        },
        statusBadge: orbitReached
          ? { label: `ORBIT ERREICHT (SECO)! h = ${altKm.toFixed(0)} km · v = ${vKms.toFixed(2).replace('.', ',')} km/s`, detail: `Max-Q gemeistert (${maxQKpa.toFixed(1).replace('.', ',')} kPa) · Schwerelosigkeit (0 g)!`, tone: 'ok' }
          : failed
            ? { label: `SUBORBITALER ABBRUCH! Brennschluss bei h = ${altKm.toFixed(0)} km · v = ${vKms.toFixed(2).replace('.', ',')} km/s`, detail: 'Geschwindigkeit unter 7,7 km/s — Schub oder I_sp erhöhen!', tone: 'alert' }
            : qDynKpa > 22
              ? { label: `MAX-Q BELASTUNG! q = ${qDynKpa.toFixed(1).replace('.', ',')} kPa (h = ${altKm.toFixed(1).replace('.', ',')} km)`, detail: `Stufe ${stage} · ${gLoad.toFixed(1).replace('.', ',')} g · Nickwinkel ${pitchDeg.toFixed(0)}°`, tone: 'warn' }
              : { label: `Stufe ${stage} aktiv · h = ${altKm.toFixed(1).replace('.', ',')} km · v = ${vKms.toFixed(2).replace('.', ',')} km/s`, detail: `Treibstoff ${(fuelFrac * 100).toFixed(0)} % · ${gLoad.toFixed(1).replace('.', ',')} g`, tone: 'ok' },
        plot: {
          title: 'Aerodynamischer Staudruck q(t) = ½·ρ(h)·v² [kPa] (Max-Q-Peak!)',
          xLabel: 'Missionszeit t [s]',
          yLabel: 'Staudruck q [kPa]',
          xMin: 0,
          xMax: Math.max(180, t),
          yMin: 0,
          yMax: Math.max(40, maxQKpa * 1.2),
          series: [{ id: 'qdyn', label: 'q(t) [kPa]', accent: 'lorentz', points: histQ }],
        },
        readouts: [
          { label: 'Höhe h', value: altKm.toFixed(1).replace('.', ','), unit: 'km', accent: 'magnetic' },
          { label: 'Tempo v', value: vKms.toFixed(2).replace('.', ','), unit: 'km/s', accent: 'motion' },
          { label: 'Max-Q Peak', value: maxQKpa.toFixed(1).replace('.', ','), unit: 'kPa', accent: 'lorentz' },
          { label: 'Stufe / g-Last', value: `${stage === 'orbit' ? 'LEO' : `St.${stage}`} · ${gLoad.toFixed(1).replace('.', ',')}`, unit: 'g', accent: 'electric' },
        ],
        causalStepIndex: orbitReached ? 2 : stage === 2 ? 1 : 0,
        statusText: `T+${t.toFixed(0)} s · Stufe ${stage} · h = ${altKm.toFixed(1).replace('.', ',')} km, v = ${vKms.toFixed(2).replace('.', ',')} km/s, q = ${qDynKpa.toFixed(1).replace('.', ',')} kPa`,
        metrics: { altKm, vKms, maxQKpa, qDynKpa, orbitReached: orbitReached ? 1 : 0 },
      };
    },
  };
}

/** CAP 10: HD-3D Offshore-Windkraftanlage (Betz-Limit 16/27, Rotor-Pitch, Auto-Fade-Gondel & 3-Phasen-Generator!) */
export function createCapWindTurbineRuntime(): ExperimentRuntime {
  let t = 0;
  let rotorAngle = 0;

  const evalCp = (tsr: number, pitchDeg: number): number => {
    // Classic Heier aerodynamic c_p(lambda, beta) capped strictly below Betz limit 16/27 ≈ 0.5926!
    if (pitchDeg > 60) return 0;
    const invLamI = 1 / Math.max(0.2, tsr + 0.08 * pitchDeg) - 0.035 / (Math.pow(pitchDeg, 3) + 1);
    const raw = 0.5176 * (116 * invLamI - 0.4 * pitchDeg - 5) * Math.exp(-21 * invLamI) + 0.0068 * tsr;
    return Math.max(0, Math.min(0.51, raw));
  };

  const calc = (params: ParamValues) => {
    const windMs = Math.max(1, Math.min(30, num(params, 'windMs', 11)));
    const bladeRadiusM = Math.max(25, Math.min(90, num(params, 'bladeRadiusM', 65)));
    const manualPitchDeg = Math.max(0, Math.min(85, num(params, 'pitchDeg', 2)));
    const stormBrake = windMs >= 25;
    const cutIn = windMs >= 3;
    const pitchDeg = stormBrake ? 85 : manualPitchDeg;
    const areaM2 = Math.PI * bladeRadiusM * bladeRadiusM;
    const pWindMw = (0.5 * 1.225 * areaM2 * Math.pow(windMs, 3)) / 1e6;
    // Generator rated power scales with swept area (~15 MW for 90 m offshore giant!)
    const pRatedMw = 15.0 * Math.pow(bladeRadiusM / 90, 2);
    const rawTsr = cutIn && !stormBrake ? Math.max(0, Math.min(11, 7.6 * Math.max(0, 1 - pitchDeg / 75))) : 0;
    const rawCp = cutIn && !stormBrake && rawTsr > 0.4 ? evalCp(rawTsr, pitchDeg) : 0;
    const etaGen = 0.92;
    const pElecMw = Math.min(pRatedMw, pWindMw * rawCp * etaGen);
    // Effective cp drops above rated wind speed via active pitch regulation!
    const cp = pWindMw > 1e-4 ? Math.min(rawCp, pElecMw / (pWindMw * etaGen)) : 0;
    const tsr = cp > 0.005 ? rawTsr : 0;
    const omegaRadS = cutIn && !stormBrake && cp > 0.005 ? (tsr * windMs) / bladeRadiusM : 0;
    const rpm = (omegaRadS * 60) / (2 * Math.PI);
    const fThrustKn = (0.5 * 1.225 * areaM2 * windMs * windMs * (cp > 0.005 ? 0.72 : 0.08)) / 1000;
    return { windMs, bladeRadiusM, pitchDeg, areaM2, pWindMw, pRatedMw, tsr, cp, pElecMw, omegaRadS, rpm, fThrustKn, stormBrake, cutIn };
  };

  return {
    reset() {
      t = 0;
      rotorAngle = 0;
    },
    step(dt, params) {
      const c = calc(params);
      t += dt;
      rotorAngle += Math.min(5.5, c.omegaRadS * 1.45) * dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = calc(params);
      const hubY = 2.55;
      const hubX = 0.65;
      const bladeLen = 0.95 + ((c.bladeRadiusM - 25) / 65) * 0.78;
      const pitchRad = (c.pitchDeg * Math.PI) / 180;

      const bodies: SceneBody3D[] = [
        // Offshore monopile foundation + circular platform (all bases >= 0!)
        { id: 'wt-sea-base', kind: 'cylinder', position: [0, 0.06, 0], scale: [2.4, 0.12, 2.4], material: 'enamelBlue', layer: 'apparatus' },
        { id: 'wt-foundation', kind: 'cylinder', position: [0, 0.28, 0], scale: [0.46, 0.44, 0.46], material: 'brass', layer: 'apparatus' },
        { id: 'wt-tower-low', kind: 'cylinder', position: [0, 1.38, 0], scale: [0.3, 2.0, 0.3], material: 'ceramicWhite', layer: 'apparatus' },
        { id: 'wt-tower-yaw', kind: 'cylinder', position: [0, 2.38, 0], scale: [0.28, 0.16, 0.28], material: 'darkSteel', layer: 'apparatus' },
        // Auto-Fade Nacelle Housing (becomes glass-transparent when zooming in to inspect generator!)
        { id: 'wt-nacelle-shell', kind: 'box', position: [-0.08, hubY, 0], scale: [1.38, 0.46, 0.5], material: 'labGlass', opacity: 0.34, autoFade: { focusPoint: [-0.08, hubY, 0], nearDist: 2.0, farDist: 4.0, minOpacity: 0.08 }, layer: 'housing' },
        // Internal Drivetrain inside Nacelle on 'apparatus' layer so toggling Micro never hides shaft/gearbox/generator!
        { id: 'wt-main-shaft', kind: 'cylinder', position: [0.22, hubY, 0], rotation: [0, 0, Math.PI / 2], scale: [0.08, 0.85, 0.08], material: 'enamelSilver', layer: 'apparatus' },
        { id: 'wt-gearbox', kind: 'box', position: [-0.04, hubY, 0], scale: [0.28, 0.28, 0.28], material: 'darkSteel', layer: 'apparatus' },
        { id: 'wt-gen-stator', kind: 'hollowCylinder', position: [-0.46, hubY, 0], rotation: [0, 0, Math.PI / 2], scale: [0.34, 0.36, 0.34], material: 'brushedCopper', geo: { innerRadius: 0.65 }, layer: 'apparatus' },
        { id: 'wt-gen-rotor', kind: 'cylinder', position: [-0.46, hubY, 0], rotation: [rotorAngle * 4, 0, Math.PI / 2], scale: [0.2, 0.34, 0.2], material: c.pElecMw > 0.5 ? 'glow:electric' : 'brushedAlu', layer: 'apparatus' },
        // Aerodynamic Spinner Nose Cone
        { id: 'wt-hub-cone', kind: 'cone', position: [hubX + 0.16, hubY, 0], rotation: [0, 0, -Math.PI / 2], scale: [0.26, 0.36, 0.26], material: 'ceramicWhite', layer: 'apparatus' },
      ];

      // 3 Sleek Rotating Rotor Blades pitched dynamically by pitchDeg!
      for (let b = 0; b < 3; b++) {
        const ang = rotorAngle + (b * 2 * Math.PI) / 3;
        const cy = hubY + Math.cos(ang) * (bladeLen * 0.52);
        const cz = Math.sin(ang) * (bladeLen * 0.52);
        bodies.push({
          id: `wt-blade-${b}`,
          kind: 'box',
          position: [hubX, cy, cz],
          rotation: [ang, pitchRad * 0.75, 0],
          scale: [0.032, bladeLen, 0.14],
          material: 'ceramicWhite',
          layer: 'apparatus',
        });
        bodies.push({
          id: `wt-tip-${b}`,
          kind: 'box',
          position: [hubX, hubY + Math.cos(ang) * (bladeLen * 0.94), Math.sin(ang) * (bladeLen * 0.94)],
          rotation: [ang, pitchRad * 0.75, 0],
          scale: [0.035, bladeLen * 0.16, 0.1],
          material: 'enamelRed',
          layer: 'apparatus',
        });
      }

      // Power curve P(v) respecting active pitch angle & rated-power plateau!
      const pCurve: Array<[number, number]> = [];
      const tsrLive = Math.max(0, Math.min(11, 7.6 * Math.max(0, 1 - c.pitchDeg / 75)));
      const cpLive = tsrLive > 0.4 ? evalCp(tsrLive, c.pitchDeg) : 0;
      for (let v = 1; v <= 28; v += 1) {
        if (v < 3 || v >= 25) {
          pCurve.push([v, 0]);
        } else {
          const pw = (0.5 * 1.225 * c.areaM2 * v * v * v) / 1e6;
          pCurve.push([v, Math.min(c.pRatedMw, pw * cpLive * 0.92)]);
        }
      }

      const wtTrails: Trail3D[] = [];
      const wtFlowSpeed = Math.max(0.4, c.windMs * 0.08);
      for (let i = 0; i < 8; i++) {
        const ang0 = (i / 8) * Math.PI * 2;
        const rIn = 0.72 + (i % 2) * 0.38;
        const pts: Vec3[] = [];
        for (let s = 0; s <= 18; s++) {
          const u = s / 18;
          const x = 3.4 - u * 6.8;
          const behind = x < hubX ? Math.min(1, (hubX - x) / 2.6) : 0;
          const r = rIn * (1 + behind * 0.38);
          const swirl = ang0 - behind * 0.65;
          pts.push([x, hubY + Math.sin(swirl) * r, Math.cos(swirl) * r]);
        }
        wtTrails.push({ id: `wt-stream-${i}`, points: pts, accent: i % 2 === 0 ? 'magnetic' : 'electron', layer: 'fieldVectors' });
        for (let k = 0; k < 2; k++) {
          const u = (t * wtFlowSpeed + i * 0.21 + k * 0.5) % 1;
          const x = 3.4 - u * 6.8;
          const behind = x < hubX ? Math.min(1, (hubX - x) / 2.6) : 0;
          const r = rIn * (1 + behind * 0.38);
          const swirl = ang0 - behind * 0.65;
          bodies.push({
            id: `wt-flow-${i}-${k}`,
            kind: 'cylinder',
            position: [x, hubY + Math.sin(swirl) * r, Math.cos(swirl) * r],
            rotation: [0, 0, Math.PI / 2],
            scale: [0.022, 0.26, 0.022],
            material: x > hubX ? 'glow:magnetic' : 'glow:electron',
            layer: 'fieldVectors',
          });
        }
      }

      return {
        experimentId: 'cap-wind-turbine',
        time: t,
        bodies,
        vectors: [
          { id: 'vec-wt-wind', origin: [2.2, hubY, 0], dir: [-1, 0, 0], length: Math.min(1.4, 0.35 + c.windMs * 0.045), accent: 'magnetic', label: '\\vec{v}_{\\text{Wind}}', layer: 'kinematicVectors', magnitudeText: `${c.windMs} m/s` },
          { id: 'vec-wt-thrust', origin: [hubX - 0.15, hubY, 0], dir: [-1, 0, 0], length: Math.min(1.25, 0.2 + c.fThrustKn / 1600), accent: 'lorentz', label: '\\vec{F}_{\\text{Schub}}', layer: 'forceVectors', magnitudeText: `${c.fThrustKn.toFixed(0)} kN` },
        ],
        trails: wtTrails,
        cameraPresets: [
          { id: 'overview', label: 'Windrad 3D Gesamt', position: [3.8, 3.05, 5.4], target: [-0.25, 2.35, 0] },
          { id: 'nacelle', label: 'Gondel & Generator (Zoom)', position: [0.3, 2.9, 1.85], target: [-0.15, hubY, 0] },
          { id: 'front', label: 'Rotor-Frontalansicht', position: [4.8, 2.55, 0.05], target: [0.4, 2.55, 0] },
        ],
        annotations: [
          { id: 'ann-wt-gen', position: [-0.46, hubY + 0.35, 0], title: 'Synchrongenerator (Auto-Fade)', detail: 'Beim Heranzoomen wird die Gondel gläsern und zeigt Getriebe & Kupferspulen!' },
          { id: 'ann-wt-betz', position: [hubX, hubY + bladeLen * 0.65, 0], title: `Betz-Limit ≤ 59,3 %`, detail: `Aktueller Leistungsbeiwert: ${(c.cp * 100).toFixed(1).replace('.', ',')} % (Pitch ${c.pitchDeg}°)` },
        ],
        coordinateLegend: { xAxis: '−x: Windrichtung', yAxis: '+y: Nabenhöhe', zAxis: '±z: Rotorebene' },
        view2D: {
          kind: 'expansion2D',
          title: 'Windkraftanlage: Betz-Strömungsröhre, Leistungsbeiwert & Generator-Ausbeute',
          variant: 'capWindTurbine2d',
          capWindTurbine2d: {
            windMs: c.windMs,
            bladeRadiusM: c.bladeRadiusM,
            pitchDeg: c.pitchDeg,
            cp: c.cp,
            tsr: c.tsr,
            pWindMw: c.pWindMw,
            pElecMw: c.pElecMw,
            rpm: c.rpm,
            stormBrake: c.stormBrake,
            time: t,
          },
        },
        statusBadge: c.stormBrake
          ? { label: `STURM-ABSCHALTUNG (v = ${c.windMs} m/s ≥ 25 m/s)!`, detail: 'Blätter automatisch in 85°-Fahnenstellung gedreht → Schutz vor Überlast!', tone: 'alert' }
          : !c.cutIn
            ? { label: `Unter Einschaltgeschwindigkeit (${c.windMs} < 3 m/s)`, detail: 'Rotor steht still — Windleistung P ∝ v³ zu gering', tone: 'neutral' }
            : { label: `P_el = ${c.pElecMw.toFixed(2).replace('.', ',')} MW · c_p = ${(c.cp * 100).toFixed(1).replace('.', ',')} % (Betz-Max 59,3 %)`, detail: `${c.rpm.toFixed(1).replace('.', ',')} min⁻¹ · λ = ${c.tsr.toFixed(1).replace('.', ',')} · Versorgt ~${Math.round(c.pElecMw * 1100)} Haushalte`, tone: 'ok' },
        plot: {
          title: 'Leistungskennlinie P(v) [MW] (P ∝ v³ bis Sturmabschaltung 25 m/s)',
          xLabel: 'Windgeschwindigkeit v [m/s]',
          yLabel: 'Elektrische Leistung [MW]',
          xMin: 0,
          xMax: 28,
          yMin: 0,
          yMax: Math.max(8, Math.min(20, c.pElecMw * 1.4 + 4)),
          cursorX: c.windMs,
          series: [{ id: 'pwind', label: 'Elektr. Leistung [MW]', accent: 'motion', points: pCurve }],
        },
        readouts: [
          { label: '$P_{\\text{el}}$', value: c.pElecMw.toFixed(2).replace('.', ','), unit: 'MW', accent: 'motion' },
          { label: 'Beiwert $c_{\\text{p}}$', value: (c.cp * 100).toFixed(1).replace('.', ','), unit: '%', accent: 'electric' },
          { label: 'Windleistung', value: c.pWindMw.toFixed(2).replace('.', ','), unit: 'MW', accent: 'magnetic' },
          { label: 'Drehzahl $n$', value: c.rpm.toFixed(1).replace('.', ','), unit: 'min⁻¹', accent: 'neutral' },
        ],
        causalStepIndex: c.stormBrake ? 2 : 1,
        statusText: `v = ${c.windMs} m/s, R = ${c.bladeRadiusM} m → Windleistung ${c.pWindMw.toFixed(2).replace('.', ',')} MW · Wirkungsgrad ${(c.cp * 100).toFixed(1).replace('.', ',')} % → ${c.pElecMw.toFixed(2).replace('.', ',')} MW elektrisch`,
        metrics: { pElecMw: c.pElecMw, cp: c.cp, pWindMw: c.pWindMw, rpm: c.rpm, stormBrake: c.stormBrake ? 1 : 0 },
      };
    },
  };
}

/** CAP 11: Erdklima-System — Eis-Albedo-Rückkopplung, CO₂-Strahlungsantrieb & Kipppunkte (1850–2150) */
export function createCapClimateAlbedoRuntime(): ExperimentRuntime {
  let t = 0;
  let year = 1850;
  let tempC = 13.8; // pre-industrial baseline
  let tempHist: Array<[number, number]> = [[1850, 13.8]];

  const SIGMA_SB = 5.670374419e-8;
  const T0_K = 286.95; // 13.8 °C pre-industrial baseline
  const EPS_BASE = ((1 - 0.301) * (1361 / 4)) / (SIGMA_SB * Math.pow(T0_K, 4));

  const evalAlbedo = (tC: number, iceFeedback: boolean) => {
    const iceFrac = iceFeedback
      ? Math.max(0.02, Math.min(0.45, 0.14 - (tC - 13.8) * 0.014))
      : 0.14;
    const albedo = 0.28 + iceFrac * 0.15;
    return { iceFrac, albedo };
  };

  const evalRadiativeFlux = (tK: number, co2Ppm: number, iceFeedback: boolean, solarMul: number) => {
    const tC = tK - 273.15;
    const { iceFrac, albedo } = evalAlbedo(tC, iceFeedback);
    const permafrostTip = tC > 16.3 ? Math.min(1.6, (tC - 16.3) * 0.28) : 0;
    const forcingWm2 = 5.35 * Math.log(co2Ppm / 280) + permafrostTip;
    const sIn = (1361 * solarMul) / 4;
    const absorbedWm2 = (1 - albedo) * sIn;
    const wvFeedback = Math.max(-0.08, Math.min(0.10, (tC - 13.8) * 0.0085));
    const epsEff = Math.max(0.28, Math.min(0.98, EPS_BASE - forcingWm2 / (SIGMA_SB * Math.pow(T0_K, 4)) - wvFeedback));
    const emittedWm2 = epsEff * SIGMA_SB * Math.pow(tK, 4);
    return { iceFrac, albedo, forcingWm2, absorbedWm2, emittedWm2, epsEff, netWm2: absorbedWm2 - emittedWm2 };
  };

  const calcEq = (params: ParamValues, curTempC: number) => {
    const co2Ppm = Math.max(200, Math.min(1200, num(params, 'co2Ppm', 425)));
    const iceFeedback = bool(params, 'iceFeedback', true);
    const solarMul = Math.max(0.96, Math.min(1.04, num(params, 'solarMul', 1.0)));

    const live = evalRadiativeFlux(curTempC + 273.15, co2Ppm, iceFeedback, solarMul);
    let tEqK = curTempC + 273.15;
    for (let it = 0; it < 10; it++) {
      const f0 = evalRadiativeFlux(tEqK, co2Ppm, iceFeedback, solarMul).netWm2;
      if (Math.abs(f0) < 1e-4) break;
      const dT = 0.05;
      const f1 = evalRadiativeFlux(tEqK + dT, co2Ppm, iceFeedback, solarMul).netWm2;
      const dfdT = (f1 - f0) / dT;
      if (Math.abs(dfdT) < 1e-5) break;
      tEqK = Math.max(220, Math.min(340, tEqK + Math.max(-6, Math.min(6, -f0 / dfdT))));
    }
    const tEqC = tEqK - 273.15;
    const tippingActive = curTempC > 16.3 || live.iceFrac < 0.04;
    return {
      co2Ppm,
      iceFeedback,
      solarMul,
      iceFrac: live.iceFrac,
      albedo: live.albedo,
      forcingWm2: live.forcingWm2,
      epsEff: live.epsEff,
      netWm2: live.netWm2,
      tEqC,
      tippingActive,
    };
  };

  return {
    reset() {
      t = 0;
      year = 1850;
      tempC = 13.8;
      tempHist = [[1850, 13.8]];
    },
    step(dt, params) {
      const h = Math.min(0.08, dt);
      t += h;
      const dYears = h * 18;
      const eq = calcEq(params, tempC);
      const dT = (eq.netWm2 / 26.0) * dYears;
      tempC = Math.max(-35, Math.min(55, tempC + dT));
      if (year < 2150) {
        year = Math.min(2150, year + dYears);
        if (tempHist.length === 0 || year - tempHist[tempHist.length - 1][0] >= 3) {
          tempHist.push([year, tempC]);
          if (tempHist.length > 120) tempHist.shift();
        }
      } else if (tempHist.length > 0) {
        tempHist[tempHist.length - 1] = [2150, tempC];
      }
    },
    snapshot(params): ExperimentSnapshot {
      const eq = calcEq(params, tempC);
      const deltaT = tempC - 13.8;

      return {
        experimentId: 'cap-climate-albedo',
        time: t,
        bodies: ANCHOR_2D('cap-climate-albedo'),
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Klimasystem 2D', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'albedo', label: 'Albedo-Feedback', position: [0, 4, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: 'Jahr 1850 → 2150', yAxis: 'Globale Mitteltemperatur T [°C]' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title: 'Erdklima-System: Eis-Albedo-Rückkopplung, CO₂-Strahlungsantrieb & Kipppunkte',
          variant: 'capClimateAlbedo',
          capClimateAlbedo: {
            co2Ppm: eq.co2Ppm,
            albedo: eq.albedo,
            iceFrac: eq.iceFrac,
            tempC,
            forcingWm2: eq.forcingWm2,
            year,
            tippingActive: eq.tippingActive,
            tempHist,
            time: t,
          },
        },
        statusBadge: eq.tippingActive
          ? { label: `KIPPPUNKT ÜBERSCHRITTEN! ΔT = +${deltaT.toFixed(2).replace('.', ',')} °C (Eis-Albedo & Permafrost!)`, detail: `Albedo auf ${eq.albedo.toFixed(3).replace('.', ',')} gesunken · Selbstverstärkende Erwärmung aktiv!`, tone: 'alert' }
          : deltaT > 1.5
            ? { label: `Über 1,5-°C-Grenze: T = ${tempC.toFixed(2).replace('.', ',')} °C (+${deltaT.toFixed(2).replace('.', ',')} °C)`, detail: `CO₂ = ${eq.co2Ppm} ppm · Antrieb ΔF = +${eq.forcingWm2.toFixed(2).replace('.', ',')} W/m²`, tone: 'warn' }
            : { label: `Klima im Stabilitätskorridor: ${tempC.toFixed(2).replace('.', ',')} °C (${deltaT >= 0 ? '+' : ''}${deltaT.toFixed(2).replace('.', ',')} °C)`, detail: `Albedo α = ${eq.albedo.toFixed(3).replace('.', ',')} · Polareis ${(eq.iceFrac * 100).toFixed(0)} %`, tone: 'ok' },
        plot: {
          title: 'Globale Mitteltemperatur T(Jahr) [°C] mit Ozean-Trägheit',
          xLabel: 'Jahr',
          yLabel: 'T [°C]',
          xMin: 1850,
          xMax: 2150,
          yMin: 10,
          yMax: Math.max(22, tempC + 2),
          series: [{ id: 'temp', label: 'T(t) [°C]', accent: eq.tippingActive ? 'lorentz' : 'electric', points: tempHist }],
        },
        readouts: [
          { label: 'Global T (ΔT)', value: `${tempC.toFixed(2).replace('.', ',')} (${deltaT >= 0 ? '+' : ''}${deltaT.toFixed(1).replace('.', ',')})`, unit: '°C', accent: eq.tippingActive ? 'lorentz' : 'electric' },
          { label: 'Albedo α', value: eq.albedo.toFixed(3).replace('.', ','), unit: '', accent: 'magnetic' },
          { label: 'Forcing ΔF', value: `${eq.forcingWm2 >= 0 ? '+' : ''}${eq.forcingWm2.toFixed(2).replace('.', ',')}`, unit: 'W/m²', accent: 'lorentz' },
          { label: 'Polareis-Anteil', value: (eq.iceFrac * 100).toFixed(1).replace('.', ','), unit: '%', accent: 'motion' },
        ],
        causalStepIndex: eq.tippingActive ? 2 : 1,
        statusText: `Jahr ${year.toFixed(0)} · CO₂ = ${eq.co2Ppm} ppm → ΔF = ${eq.forcingWm2.toFixed(2).replace('.', ',')} W/m², Albedo α = ${eq.albedo.toFixed(3).replace('.', ',')} → T = ${tempC.toFixed(2).replace('.', ',')} °C`,
        metrics: { tempC, deltaT, albedo: eq.albedo, forcingWm2: eq.forcingWm2, tippingActive: eq.tippingActive ? 1 : 0 },
      };
    },
  };
}

/** CAP 12: Medizinische Bildgebung — Röntgen/CT, Ultraschall & 3-T-MRT im direkten Physik-Vergleich */
export function createCapMedicalImagingRuntime(): ExperimentRuntime {
  let t = 0;

  const calc = (params: ParamValues) => {
    const rawMod = str(params, 'modality', 'xray');
    const modality: 'xray' | 'ultrasound' | 'mri' =
      rawMod === 'ultrasound' || rawMod === 'mri' ? rawMod : 'xray';
    const kvPeak = Math.max(40, Math.min(140, num(params, 'kvPeak', 80)));
    const freqMhz = Math.max(2, Math.min(15, num(params, 'freqMhz', 5)));
    const b0Tesla = Math.max(0.5, Math.min(7.0, num(params, 'b0Tesla', 3.0)));

    // 1) X-Ray Beer-Lambert I/I_0 = exp(-mu(E) * d): Photoeffect μ ∝ Z^3 / E^3!
    const eScale = Math.pow(60 / kvPeak, 2.2);
    const boneAtten = 1 - Math.exp(-0.55 * eScale * 3.0); // dense Ca (Z=20)
    const tissueAtten = 1 - Math.exp(-0.18 * Math.pow(60 / kvPeak, 0.8) * 3.0);
    const lungAtten = 1 - Math.exp(-0.04 * 3.0);

    // 2) Ultrasound acoustic impedance reflection R = ((Z2-Z1)/(Z2+Z1))^2 (tissue 1.63 vs bone 7.8 MRayl)
    const zTissue = 1.63;
    const zBone = 7.8;
    const usReflectPct = Math.pow((zBone - zTissue) / (zBone + zTissue), 2) * 100; // ~42.8 %
    const usPenetrationCm = Math.max(3, Math.min(24, 34 / freqMhz));

    // 3) MRI 1H Larmor resonance f = 42.577 MHz/T & SNR ∝ B_0!
    const larmorMhz = 42.577 * b0Tesla;
    const mriContrast = Math.min(1.0, 0.45 + b0Tesla * 0.14);

    const doseMsv = modality === 'xray' ? Number((0.08 + (kvPeak / 140) * 1.4).toFixed(2)) : 0;
    const resolutionMm =
      modality === 'xray'
        ? 0.25
        : modality === 'ultrasound'
          ? Number((1.54 / freqMhz).toFixed(2)) // λ = c_tissue / f (1540 m/s)
          : Number((1.6 / Math.sqrt(b0Tesla)).toFixed(2));

    return { modality, kvPeak, freqMhz, b0Tesla, boneAtten, tissueAtten, lungAtten, usReflectPct, usPenetrationCm, larmorMhz, mriContrast, doseMsv, resolutionMm };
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
        experimentId: 'cap-medical-imaging',
        time: t,
        bodies: ANCHOR_2D('cap-medical-imaging'),
        vectors: [],
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Diagnose-Scanner 2D', position: [0, 5, 0.01], target: [0, 0, 0] },
          { id: 'compare', label: 'Kontrastvergleich', position: [0, 4, 0.01], target: [0, 0, 0] },
        ],
        coordinateLegend: { xAxis: 'Körper-Phantom (Knochen, Muskel, Lunge, Hirn)', yAxis: 'Kontrast / Transmission' },
        defaultView: '2d',
        only2D: true,
        view2D: {
          kind: 'expansion2D',
          title:
            c.modality === 'xray'
              ? `Röntgen / CT (${c.kvPeak} kV): Photoeffekt-Schwächung I = I₀·e^(−μ·d)`
              : c.modality === 'ultrasound'
                ? `Ultraschall (${c.freqMhz} MHz): Akustische Impedanz Z = ρ·c & Echo-Reflexion`
                : `Magnetresonanztomografie (${c.b0Tesla.toFixed(1).replace('.', ',')} T): Protonen-Larmor ${c.larmorMhz.toFixed(1).replace('.', ',')} MHz`,
          variant: 'capMedicalImaging',
          capMedicalImaging: {
            modality: c.modality,
            kvPeak: c.kvPeak,
            freqMhz: c.freqMhz,
            b0Tesla: c.b0Tesla,
            boneAtten: c.boneAtten,
            tissueAtten: c.tissueAtten,
            lungAtten: c.lungAtten,
            usReflectPct: c.usReflectPct,
            mriContrast: c.mriContrast,
            doseMsv: c.doseMsv,
            resolutionMm: c.resolutionMm,
            time: t,
          },
        },
        statusBadge:
          c.modality === 'xray'
            ? { label: `Röntgen / CT (${c.kvPeak} kV): Knochen-Kontrast stark · Dosis ${c.doseMsv.toFixed(2).replace('.', ',')} mSv`, detail: `Absorption: Knochen ${(c.boneAtten * 100).toFixed(0)} % vs. Weichteil ${(c.tissueAtten * 100).toFixed(0)} % (μ ∝ Z³ / E³)`, tone: 'warn' }
            : c.modality === 'ultrasound'
              ? { label: `Ultraschall (${c.freqMhz} MHz): Strahlungsfrei (0 mSv) · Auflösung ${c.resolutionMm.toFixed(2).replace('.', ',')} mm`, detail: `Eindringtiefe ~${c.usPenetrationCm.toFixed(0)} cm · Knochen-Echo ${c.usReflectPct.toFixed(0)} % (Schallschatten!)`, tone: 'ok' }
              : { label: `MRT (${c.b0Tesla.toFixed(1).replace('.', ',')} T): Maximaler Weichteilkontrast · Strahlungsfrei (0 mSv)!`, detail: `¹H-Larmorfrequenz f_L = ${c.larmorMhz.toFixed(1).replace('.', ',')} MHz · Auflösung ${c.resolutionMm.toFixed(2).replace('.', ',')} mm`, tone: 'ok' },
        plot: {
          title: 'Physikalischer Gewebe-Kontrast im gewählten Verfahren [%]',
          xLabel: 'Gewebeart',
          yLabel: 'Signal / Kontrast [%]',
          xMin: 0,
          xMax: 4,
          yMin: 0,
          yMax: 105,
          series: [],
          bars:
            c.modality === 'xray'
              ? [
                  { label: 'Knochen', value: c.boneAtten * 100, max: 100, accent: 'electric' },
                  { label: 'Muskel', value: c.tissueAtten * 100, max: 100, accent: 'magnetic' },
                  { label: 'Lunge', value: c.lungAtten * 100, max: 100, accent: 'neutral' },
                ]
              : c.modality === 'ultrasound'
                ? [
                    { label: 'Luft-Spalt', value: 99.9, max: 100, accent: 'lorentz' },
                    { label: 'Knochen', value: c.usReflectPct, max: 100, accent: 'electric' },
                    { label: 'Organ-Grenzfl.', value: 18, max: 100, accent: 'motion' },
                  ]
                : [
                    { label: 'Hirn/Weichteil', value: c.mriContrast * 100, max: 100, accent: 'motion' },
                    { label: 'Wasser/Liquor', value: Math.min(100, c.mriContrast * 92), max: 100, accent: 'magnetic' },
                    { label: 'Knochen (arm an H)', value: 14, max: 100, accent: 'neutral' },
                  ],
        },
        readouts: [
          { label: 'Strahlendosis', value: c.doseMsv.toFixed(2).replace('.', ','), unit: 'mSv', accent: c.doseMsv > 0 ? 'lorentz' : 'motion' },
          { label: 'Auflösung', value: c.resolutionMm.toFixed(2).replace('.', ','), unit: 'mm', accent: 'electric' },
          { label: c.modality === 'xray' ? 'Knochen-Abs.' : c.modality === 'ultrasound' ? 'Tiefe' : 'Larmor $f_{\\text{L}}$', value: c.modality === 'xray' ? (c.boneAtten * 100).toFixed(0) : c.modality === 'ultrasound' ? c.usPenetrationCm.toFixed(0) : c.larmorMhz.toFixed(1).replace('.', ','), unit: c.modality === 'xray' ? '%' : c.modality === 'ultrasound' ? 'cm' : 'MHz', accent: 'magnetic' },
          { label: 'Ionisierend?', value: c.modality === 'xray' ? 'Ja (Röntgen)' : 'Nein', unit: '', accent: c.modality === 'xray' ? 'lorentz' : 'motion' },
        ],
        causalStepIndex: 1,
        statusText: `${c.modality === 'xray' ? 'Röntgen / CT' : c.modality === 'ultrasound' ? 'Ultraschall' : 'MRT (Kernspin)'}: Auflösung ${c.resolutionMm.toFixed(2).replace('.', ',')} mm · Dosis ${c.doseMsv.toFixed(2).replace('.', ',')} mSv`,
        metrics: { doseMsv: c.doseMsv, resolutionMm: c.resolutionMm, boneAtten: c.boneAtten, usReflectPct: c.usReflectPct, larmorMhz: c.larmorMhz },
      };
    },
  };
}
