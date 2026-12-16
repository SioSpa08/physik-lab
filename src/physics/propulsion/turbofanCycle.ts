/**
 * Pure SI ISO Station 0-9 Turbofan Gas-Dynamics & ISA Atmosphere Solver.
 * Zero DOM / Three.js dependencies.
 */

export type TurbofanStationId = '0' | '2' | '13' | '19' | '25' | '3' | '4' | '45' | '5' | '9';

export interface IsaState {
  altM: number;
  tempK: number;
  pressurePa: number;
  densityKgM3: number;
  speedOfSoundMs: number;
}

export interface TurbofanInput {
  altitudeKm: number;
  mach0: number;
  bpr: number;
  opr: number;
  fanPi: number;
  tt4K: number;
  mdotTotalKgS: number;
  ideal: boolean;
}

export interface StationState {
  id: TurbofanStationId;
  name: string;
  ptBar: number;
  ttK: number;
  pBar: number;
  tK: number;
  mach: number;
  velocityMs: number;
  entropyJkgK: number;
  formulaLatex: string;
  explanation: string;
}

export interface TurbofanCycleResult {
  isa: IsaState;
  stations: Record<TurbofanStationId, StationState>;
  stationList: StationState[];
  thrustN: number;
  mdotCoreKgS: number;
  mdotBypassKgS: number;
  mdotFuelKgS: number;
  tsfcGkNs: number;
  etaThermal: number;
  etaPropulsive: number;
  etaOverall: number;
  pHpcW: number;
  pHptW: number;
  pFanLpcW: number;
  pLptW: number;
  chokedCore: boolean;
  chokedBypass: boolean;
  overTemp: boolean;
  n1Pct: number;
  n2Pct: number;
}

const R_AIR = 287.058;
const GAMMA_A = 1.4;
const CP_A = 1004.5;
const GAMMA_G = 1.33;
const CP_G = 1150;
const LHV_FUEL = 43.1e6; // J/kg Jet-A1

export function isaAtmosphere(altM: number): IsaState {
  const h = Math.max(0, Math.min(20000, altM));
  const T0 = 288.15;
  const p0 = 101325;
  const L = 0.0065;
  const g = 9.80665;
  let tempK: number;
  let pressurePa: number;
  if (h <= 11000) {
    tempK = T0 - L * h;
    pressurePa = p0 * Math.pow(tempK / T0, g / (L * R_AIR));
  } else {
    const T11 = T0 - L * 11000;
    const p11 = p0 * Math.pow(T11 / T0, g / (L * R_AIR));
    tempK = T11;
    pressurePa = p11 * Math.exp((-g * (h - 11000)) / (R_AIR * T11));
  }
  const densityKgM3 = pressurePa / (R_AIR * tempK);
  const speedOfSoundMs = Math.sqrt(GAMMA_A * R_AIR * tempK);
  return { altM: h, tempK, pressurePa, densityKgM3, speedOfSoundMs };
}

export function solveTurbofanCycle(input: TurbofanInput): TurbofanCycleResult {
  const isa = isaAtmosphere(input.altitudeKm * 1000);
  const m0 = Math.max(0, Math.min(2.2, input.mach0));
  const bpr = Math.max(0, Math.min(14, input.bpr));
  const opr = Math.max(4, Math.min(55, input.opr));
  const fanPi = Math.max(1.05, Math.min(2.1, input.fanPi));
  const tt4K = Math.max(900, Math.min(2100, input.tt4K));
  const mdotTotal = Math.max(10, input.mdotTotalKgS);

  const etaC = input.ideal ? 1.0 : 0.88;
  const etaT = input.ideal ? 1.0 : 0.90;
  const etaB = input.ideal ? 1.0 : 0.985;
  const etaM = input.ideal ? 1.0 : 0.99;
  const piBurner = input.ideal ? 1.0 : 0.96;

  const v0 = m0 * isa.speedOfSoundMs;
  const tt0 = isa.tempK * (1 + 0.5 * (GAMMA_A - 1) * m0 * m0);
  const pt0 = isa.pressurePa * Math.pow(tt0 / isa.tempK, GAMMA_A / (GAMMA_A - 1));

  // Station 2: Fan Inlet
  const piInlet = input.ideal ? 1.0 : 0.985;
  const tt2 = tt0;
  const pt2 = pt0 * piInlet;

  // Bypass: Station 13 (Fan exit) -> Station 19 (Bypass nozzle)
  const expA = (GAMMA_A - 1) / GAMMA_A;
  const tt13 = tt2 * (1 + (Math.pow(fanPi, expA) - 1) / etaC);
  const pt13 = pt2 * fanPi;
  const prCritA = Math.pow((GAMMA_A + 1) / 2, GAMMA_A / (GAMMA_A - 1));
  const chokedBypass = pt13 / isa.pressurePa >= prCritA;
  const p19 = chokedBypass ? pt13 / prCritA : isa.pressurePa;
  const t19 = tt13 * Math.pow(p19 / pt13, expA);
  const v19 = Math.sqrt(Math.max(0, 2 * CP_A * (tt13 - t19)));
  const m19 = v19 / Math.sqrt(GAMMA_A * R_AIR * t19);

  // Core: Station 25 (LPC) -> Station 3 (HPC)
  const lpcPi = Math.max(1.2, Math.min(3.5, Math.pow(opr, 0.28)));
  const hpcPi = opr / lpcPi;
  const tt25 = tt2 * (1 + (Math.pow(lpcPi, expA) - 1) / etaC);
  const pt25 = pt2 * lpcPi;
  const tt3 = tt25 * (1 + (Math.pow(hpcPi, expA) - 1) / etaC);
  const pt3 = pt25 * hpcPi;

  const mdotCore = mdotTotal / (1 + bpr);
  const mdotBypass = mdotTotal - mdotCore;
  const mdotFuel = Math.max(0, (mdotCore * CP_G * (tt4K - tt3)) / (LHV_FUEL * etaB));
  const mdotGas = mdotCore + mdotFuel;

  // Station 4: Combustor Exit
  const pt4 = pt3 * piBurner;
  const tt4 = tt4K;

  // Exact shaft power balance: HPT drives HPC; LPT drives Fan + LPC
  const pHpcW = mdotCore * CP_A * (tt3 - tt25);
  const pHptW = pHpcW / etaM;
  const dTtHpt = pHptW / (mdotGas * CP_G);
  const tt45 = Math.max(400, tt4 - dTtHpt);
  const expG = (GAMMA_G - 1) / GAMMA_G;
  const pt45 = pt4 * Math.pow(1 - (tt4 - tt45) / (etaT * tt4), 1 / expG);

  const pFanW = mdotBypass * CP_A * (tt13 - tt2);
  const pLpcW = mdotCore * CP_A * (tt25 - tt2);
  const pFanLpcW = pFanW + pLpcW;
  const pLptW = pFanLpcW / etaM;
  const dTtLpt = pLptW / (mdotGas * CP_G);
  const tt5 = Math.max(350, tt45 - dTtLpt);
  const pt5 = pt45 * Math.pow(1 - (tt45 - tt5) / (etaT * tt45), 1 / expG);

  // Station 9: Core Nozzle
  const prCritG = Math.pow((GAMMA_G + 1) / 2, GAMMA_G / (GAMMA_G - 1));
  const chokedCore = pt5 / isa.pressurePa >= prCritG;
  const p9 = chokedCore ? pt5 / prCritG : isa.pressurePa;
  const t9 = tt5 * Math.pow(p9 / pt5, expG);
  const v9 = Math.sqrt(Math.max(0, 2 * CP_G * (tt5 - t9)));
  const m9 = v9 / Math.sqrt(GAMMA_G * R_AIR * t9);

  const thrustN = Math.max(0, mdotGas * v9 - mdotCore * v0 + mdotBypass * (v19 - v0));
  const tsfcGkNs = thrustN > 10 ? (mdotFuel * 1e6) / thrustN : 0;

  const keJet = 0.5 * mdotGas * (v9 * v9 - v0 * v0) + 0.5 * mdotBypass * (v19 * v19 - v0 * v0);
  const qFuel = Math.max(1, mdotFuel * LHV_FUEL);
  const etaThermal = Math.max(0.01, Math.min(0.85, keJet / qFuel));
  const pThrust = thrustN * Math.max(1, v0);
  const etaPropulsive = v0 > 5 ? Math.max(0.01, Math.min(0.95, pThrust / Math.max(1, keJet))) : 0.25;
  const etaOverall = etaThermal * etaPropulsive;

  const s0 = 0;
  const sCalc = (t: number, p: number, cp: number) => cp * Math.log(t / tt0) - R_AIR * Math.log(p / pt0);

  const mk = (
    id: TurbofanStationId,
    name: string,
    ptPa: number,
    tt: number,
    pPa: number,
    tK: number,
    mach: number,
    vel: number,
    cp: number,
    formulaLatex: string,
    explanation: string,
  ): StationState => ({
    id,
    name,
    ptBar: ptPa / 1e5,
    ttK: tt,
    pBar: pPa / 1e5,
    tK,
    mach,
    velocityMs: vel,
    entropyJkgK: s0 + sCalc(tt, ptPa, cp),
    formulaLatex,
    explanation,
  });

  const stations: Record<TurbofanStationId, StationState> = {
    '0': mk('0', 'Umgebung (ISA)', pt0, tt0, isa.pressurePa, isa.tempK, m0, v0, CP_A, 'T_{t0} = T_0\\left(1 + \\frac{\\gamma-1}{2}M_0^2\\right)', 'Freie Anströmung gemäß ISA-Atmosphäre.'),
    '2': mk('2', 'Fan-Einlauf', pt2, tt2, pt2 * 0.9, tt2 * 0.97, Math.min(0.65, m0 + 0.2), Math.max(60, v0 * 0.85), CP_A, 'p_{t2} = \\pi_{\\text{Einlauf}} \\cdot p_{t0}', 'Verzögerung und Gleichrichtung vor dem Bläser.'),
    '13': mk('13', 'Bypass-Fan-Austritt', pt13, tt13, pt13 * 0.92, tt13 * 0.98, 0.45, 160, CP_A, 'T_{t13} = T_{t2}\\left[1 + \\frac{\\Pi_{\\text{Fan}}^{\\frac{\\gamma-1}{\\gamma}}-1}{\\eta_c}\\right]', 'Kalter Nebenstrom wird vom Fan verdichtet.'),
    '19': mk('19', 'Bypass-Düse', pt13, tt13, p19, t19, m19, v19, CP_A, 'v_{19} = \\sqrt{2 c_p (T_{t13} - T_{19})}', 'Kalter Mantelstrahl erzeugt den Großteil des Schubs.'),
    '25': mk('25', 'Niederdruckverdichter (LPC)', pt25, tt25, pt25 * 0.92, tt25 * 0.98, 0.42, 150, CP_A, 'T_{t25} = T_{t2}\\left[1 + \\frac{\\Pi_{\\text{LPC}}^{\\frac{\\gamma-1}{\\gamma}}-1}{\\eta_c}\\right]', 'Vorverdichtung auf der N1-Welle.'),
    '3': mk('3', 'Hochdruckverdichter (HPC)', pt3, tt3, pt3 * 0.94, tt3 * 0.98, 0.32, 140, CP_A, 'T_{t3} = T_{t25}\\left[1 + \\frac{\\Pi_{\\text{HPC}}^{\\frac{\\gamma-1}{\\gamma}}-1}{\\eta_c}\\right]', 'Maximale Verdichtung vor der Brennkammer.'),
    '4': mk('4', 'Brennkammer (Combustor)', pt4, tt4, pt4 * 0.95, tt4 * 0.99, 0.25, 120, CP_G, '\\dot{Q} = \\dot{m}_K c_{p,g} (T_{t4} - T_{t3})', 'Isobare Wärmezufuhr durch Kerosin-Verbrennung.'),
    '45': mk('45', 'Hochdruckturbine (HPT)', pt45, tt45, pt45 * 0.9, tt45 * 0.96, 0.55, 320, CP_G, 'P_{\\text{HPT}} = \\dot{m}_g c_{p,g}\\Delta T_{\\text{HPT}} = \\frac{P_{\\text{HPC}}}{\\eta_m}', 'Entzieht dem Heißgas exakt die Antriebsleistung des HPC.'),
    '5': mk('5', 'Niederdruckturbine (LPT)', pt5, tt5, pt5 * 0.88, tt5 * 0.95, 0.62, 360, CP_G, 'P_{\\text{LPT}} = \\frac{P_{\\text{Fan}} + P_{\\text{LPC}}}{\\eta_m}', 'Treibt über die koaxiale N1-Welle den großen Fan.'),
    '9': mk('9', 'Kern-Schubdüse', pt5, tt5, p9, t9, m9, v9, CP_G, 'F = \\dot{m}_g v_9 + \\dot{m}_b v_{19} - \\dot{m}_{\\text{ges}} v_0', 'Expansion des Kernstrahls liefert Restschub.'),
  };

  const order: TurbofanStationId[] = ['0', '2', '25', '3', '4', '45', '5', '9'];
  return {
    isa,
    stations,
    stationList: order.map((id) => stations[id]),
    thrustN,
    mdotCoreKgS: mdotCore,
    mdotBypassKgS: mdotBypass,
    mdotFuelKgS: mdotFuel,
    tsfcGkNs,
    etaThermal,
    etaPropulsive,
    etaOverall,
    pHpcW,
    pHptW,
    pFanLpcW,
    pLptW,
    chokedCore,
    chokedBypass,
    overTemp: tt4K > 1850,
    n1Pct: Math.min(108, 45 + ((tt4K - 900) / 1200) * 58),
    n2Pct: Math.min(112, 62 + ((tt4K - 900) / 1200) * 46),
  };
}
