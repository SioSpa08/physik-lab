import { CONST } from '../constants';
import type { DomainId } from '../curriculum/catalogTypes';
import type { ParamValues } from '../simulations/types';

export interface AbiTask {
  id: string;
  domain: DomainId;
  afb: 'AFB I' | 'AFB II' | 'AFB III';
  topic: string;
  title: string;
  prompt: string;
  expectedValue: number;
  unit: string;
  toleranceRel: number;
  solutionSteps: Array<{ label: string; latex: string }>;
  /** 1-click bridge: loads the exact numerical task scenario directly into the 3D laboratory! */
  labPreset: {
    experimentId: string;
    params: ParamValues;
  };
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Parametric NRW Abitur 2028 Task Generator (AFB I–III) covering EF + IF 1–4.
 * Every generated task calculates exact physical ground truth and links to its 3D lab preset.
 */
export function generateAbiTask(domainFilter: DomainId | 'all' = 'all'): AbiTask {
  const generators: Array<{ domain: DomainId; make: () => AbiTask }> = [
    // EF: Waagerechter Wurf
    {
      domain: 'ef',
      make: () => {
        const h0 = pick([2.0, 3.0, 4.0, 5.0]);
        const v0 = pick([3.0, 4.5, 6.0, 7.5]);
        const tFall = Math.sqrt((2 * h0) / CONST.g);
        const range = v0 * tFall;
        return {
          id: `ef-throw-${Date.now()}`,
          domain: 'ef',
          afb: 'AFB II',
          topic: '0.1 Kinematik — Waagerechter Wurf',
          title: 'Wurfweite einer Wurfmaschine berechnen',
          prompt: `Eine Wurfmaschine schießt eine Stahlkugel aus der Höhe h₀ = ${h0.toFixed(1)} m waagerecht mit v₀ = ${v0.toFixed(1)} m/s ab (g = 9,81 m/s², ohne Luftreibung). Berechne die waagerechte Wurfweite s_max in Metern.`,
          expectedValue: range,
          unit: 'm',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Fallzeit aus dem freien Fall', latex: `t = \\sqrt{\\frac{2 h_0}{g}} = \\sqrt{\\frac{2 \\cdot ${h0.toFixed(1)}}{9{,}81}} \\approx ${tFall.toFixed(2)}\\,\\text{s}` },
            { label: 'Waagerechte Wurfweite', latex: `s_{\\max} = v_0 \\cdot t = ${v0.toFixed(1)} \\cdot ${tFall.toFixed(2)} \\approx ${range.toFixed(2)}\\,\\text{m}` },
          ],
          labPreset: { experimentId: 'ef-throw', params: { height: h0, v0, angleDeg: 0, dragCoeff: 0, wind: 0 } },
        };
      },
    },
    // Relativität: Lichtuhr
    {
      domain: 'rel',
      make: () => {
        const beta = pick([0.6, 0.8, 0.9]);
        const dt0 = pick([2.0, 4.0, 5.0]);
        const gamma = 1 / Math.sqrt(1 - beta * beta);
        const dt = dt0 * gamma;
        return {
          id: `rel-time-${Date.now()}`,
          domain: 'rel',
          afb: 'AFB II',
          topic: '0.4 Relativität — Zeitdilatation',
          title: 'Gedehnte Flugzeit schneller Myonen',
          prompt: `Ein schnelles Myon bewegt sich mit v = ${beta.toFixed(2)}·c auf die Erde zu und hat eine Eigenlebensdauer von Δt₀ = ${dt0.toFixed(1)} µs. Berechne die im Erdsystem gemessene Lebensdauer Δt in µs.`,
          expectedValue: dt,
          unit: 'µs',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Lorentzfaktor γ', latex: `\\gamma = \\frac{1}{\\sqrt{1 - ${beta.toFixed(2)}^2}} \\approx ${gamma.toFixed(3)}` },
            { label: 'Zeitdilatation', latex: `\\Delta t = \\gamma \\cdot \\Delta t_0 = ${gamma.toFixed(3)} \\cdot ${dt0.toFixed(1)}\\,\\mu\\text{s} \\approx ${dt.toFixed(2)}\\,\\mu\\text{s}` },
          ],
          labPreset: { experimentId: 'ef-lightclock', params: { beta } },
        };
      },
    },
    // IF 1: Plattenkondensator Kapazität
    {
      domain: 'if1',
      make: () => {
        const areaCm2 = pick([200, 400, 600]);
        const dMm = pick([6, 10, 12]);
        const epsR = 6.0; // Glas
        const C_pF = CONST.epsilon0 * epsR * ((areaCm2 * 1e-4) / (dMm * 1e-3)) * 1e12;
        return {
          id: `if1-cap-${Date.now()}`,
          domain: 'if1',
          afb: 'AFB I',
          topic: '1.2 Plattenkondensator & Dielektrikum',
          title: 'Kapazität mit Glas-Dielektrikum',
          prompt: `Ein Plattenkondensator (Fläche A = ${areaCm2} cm², Plattenabstand d = ${dMm} mm) wird vollständig mit Glas (ε_r = 6,0) ausgefüllt. Berechne seine Kapazität C in Picofarad (pF).`,
          expectedValue: C_pF,
          unit: 'pF',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Plattenkondensator-Formel', latex: 'C = \\varepsilon_0 \\cdot \\varepsilon_r \\cdot \\frac{A}{d}' },
            { label: 'Einsetzen in SI-Einheiten', latex: `C = 8{,}854\\cdot 10^{-12} \\cdot 6 \\cdot \\frac{${areaCm2}\\cdot 10^{-4}}{${dMm}\\cdot 10^{-3}} \\approx ${C_pF.toFixed(1)}\\,\\text{pF}` },
          ],
          labPreset: {
            experimentId: 'em-capacitor',
            params: { areaCm2, spacingMm: dMm, dielectric: 'glass', insertFrac: 1.0, voltage: 200, lockMode: 'U' },
          },
        };
      },
    },
    // IF 1: Fadenstrahlrohr Radius
    {
      domain: 'if1',
      make: () => {
        const uB = pick([180, 220, 280, 340]);
        const bMt = pick([1.0, 1.4, 1.8, 2.2]);
        const v = Math.sqrt((2 * CONST.e * uB) / CONST.m_e);
        const rCm = ((CONST.m_e * v) / (CONST.e * bMt * 1e-3)) * 100;
        return {
          id: `if1-faden-${Date.now()}`,
          domain: 'if1',
          afb: 'AFB II',
          topic: '1.4 Fadenstrahlrohr — Kreisbahn im B-Feld',
          title: 'Kreisbahnradius eines Elektronenstrahls',
          prompt: `Elektronen werden im Fadenstrahlrohr durch U_B = ${uB} V beschleunigt und treten senkrecht in ein homogenes Magnetfeld B = ${bMt.toFixed(1)} mT ein. Berechne den Radius r der Kreisbahn in cm.`,
          expectedValue: rCm,
          unit: 'cm',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Geschwindigkeit im Längsfeld', latex: `v = \\sqrt{\\frac{2 e U_B}{m_e}} \\approx ${(v / 1e6).toFixed(2)} \\cdot 10^6\\,\\text{m/s}` },
            { label: 'Kreisbahnradius F_L = F_Z', latex: `r = \\frac{m_e v}{e B} \\approx ${rCm.toFixed(2)}\\,\\text{cm}` },
          ],
          labPreset: { experimentId: 'em-fadenstrahl', params: { uAccel: uB, bField: bMt, wienFilter: false } },
        };
      },
    },
    // IF 1: RC-Zeitkonstante & Spannung
    {
      domain: 'if1',
      make: () => {
        const rOhm = pick([50, 100, 150, 200]);
        const cMf = pick([10, 15, 20]);
        const u0 = pick([10, 12, 18]);
        const tau = rOhm * cMf * 1e-3;
        const uAtTau = u0 * (1 - Math.exp(-1));
        return {
          id: `if1-rc-${Date.now()}`,
          domain: 'if1',
          afb: 'AFB II',
          topic: '1.5 RC-Ladevorgang',
          title: 'Kondensatorspannung nach einer Zeitkonstanten',
          prompt: `Ein entladener Kondensator (C = ${cMf} mF) wird über R = ${rOhm} Ω an U₀ = ${u0} V geladen. Welche Spannung U_C liegt genau nach t = τ = ${tau.toFixed(2)} s am Kondensator an (in V)?`,
          expectedValue: uAtTau,
          unit: 'V',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Ladefunktion an der Stelle t = τ', latex: 'U_C(\\tau) = U_0 \\cdot (1 - e^{-1}) \\approx 0{,}632 \\cdot U_0' },
            { label: 'Zahlenwert', latex: `U_C(\\tau) = ${u0}\\,\\text{V} \\cdot 0{,}6321 \\approx ${uAtTau.toFixed(2)}\\,\\text{V}` },
          ],
          labPreset: {
            experimentId: 'em-rc-rl',
            params: { circuitType: 'RC', voltage: u0, resistance: rOhm, capacitanceMf: cMf, switchClosed: true },
          },
        };
      },
    },
    // IF 2: Thomson Schwingkreis
    {
      domain: 'if2',
      make: () => {
        const lMh = pick([20, 50, 80, 100]);
        const cUf = pick([100, 200, 400]);
        const f0 = 1 / (2 * Math.PI * Math.sqrt(lMh * 1e-3 * cUf * 1e-6));
        return {
          id: `if2-lc-${Date.now()}`,
          domain: 'if2',
          afb: 'AFB II',
          topic: '2.2 Elektromagnetischer Schwingkreis',
          title: 'Eigenfrequenz eines LC-Schwingkreises',
          prompt: `Ein idealer Schwingkreis besteht aus einer Spule mit L = ${lMh} mH und einem Kondensator mit C = ${cUf} µF. Berechne die Eigenfrequenz f₀ nach Thomson in Hertz (Hz).`,
          expectedValue: f0,
          unit: 'Hz',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Thomsonsche Gleichung', latex: 'f_0 = \\frac{1}{2\\pi \\sqrt{L \\cdot C}}' },
            { label: 'Einsetzen', latex: `f_0 = \\frac{1}{2\\pi \\sqrt{${lMh}\\cdot 10^{-3} \\cdot ${cUf}\\cdot 10^{-6}}} \\approx ${f0.toFixed(1)}\\,\\text{Hz}` },
          ],
          labPreset: { experimentId: 'wave-oscillator', params: { inductance: lMh, capacitance: cUf, damping: 0.02 } },
        };
      },
    },
    // IF 2: Optisches Gitter
    {
      domain: 'if2',
      make: () => {
        const lambdaNm = pick([450, 532, 633, 650]);
        const dUm = pick([6, 8, 10, 12]);
        const alpha1 = (Math.asin((lambdaNm * 1e-9) / (dUm * 1e-6)) * 180) / Math.PI;
        return {
          id: `if2-gitter-${Date.now()}`,
          domain: 'if2',
          afb: 'AFB II',
          topic: '2.3 Laser-Optikbank — Gitterbeugung',
          title: 'Beugungswinkel 1. Ordnung am Gitter',
          prompt: `Laserlicht der Wellenlänge λ = ${lambdaNm} nm trifft senkrecht auf ein optisches Gitter mit Gitterkonstante d = ${dUm} µm. Berechne den Winkel α₁ des 1. Hauptmaximums in Grad (°).`,
          expectedValue: alpha1,
          unit: '°',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Gittergleichung (k = 1)', latex: '\\sin(\\alpha_1) = \\frac{\\lambda}{d}' },
            { label: 'Arkussinus berechnen', latex: `\\alpha_1 = \\arcsin\\!\\left(\\frac{${lambdaNm}\\cdot 10^{-9}}{${dUm}\\cdot 10^{-6}}\\right) \\approx ${alpha1.toFixed(2)}^\\circ` },
          ],
          labPreset: {
            experimentId: 'wave-optics',
            params: { opticMode: 'grating', wavelengthNm: lambdaNm, slitDistUm: dUm, slitWidthUm: 2.5 },
          },
        };
      },
    },
    // IF 3: Photoeffekt Gegenspannung
    {
      domain: 'if3',
      make: () => {
        const lambdaNm = pick([280, 320, 360, 400]);
        const waEv = 2.14; // Cäsium
        const ePhEv = (CONST.h * CONST.c) / (lambdaNm * 1e-9 * CONST.e);
        const ug = ePhEv - waEv;
        return {
          id: `if3-photo-${Date.now()}`,
          domain: 'if3',
          afb: 'AFB II',
          topic: '3.1 Photoeffekt — Gegenspannungsmethode',
          title: 'Gegenspannung U_g an einer Cäsium-Kathode',
          prompt: `Monochromatisches Licht der Wellenlänge λ = ${lambdaNm} nm beleuchtet eine Cäsium-Fotozelle (Austrittsarbeit W_A = 2,14 eV). Berechne die erforderliche Gegenspannung U_g in Volt (V), um den Fotostrom vollständig zu stoppen.`,
          expectedValue: ug,
          unit: 'V',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Photonenenergie in eV', latex: `E_{\\text{Ph}} = \\frac{h c}{\\lambda \\cdot e} \\approx ${ePhEv.toFixed(2)}\\,\\text{eV}` },
            { label: 'Einsteinsche Gleichung', latex: `U_g = \\frac{E_{\\text{Ph}} - W_A}{e} = ${ePhEv.toFixed(2)} - 2{,}14 = ${ug.toFixed(2)}\\,\\text{V}` },
          ],
          labPreset: {
            experimentId: 'q-photo',
            params: { wavelengthNm: lambdaNm, cathode: 'Cs', counterVoltage: Number(ug.toFixed(2)), intensity: 1.0 },
          },
        };
      },
    },
    // IF 3: Röntgenröhre λ_min
    {
      domain: 'if3',
      make: () => {
        const uKv = pick([25, 35, 45, 55]);
        const lambdaMinPm = ((CONST.h * CONST.c) / (CONST.e * uKv * 1000)) * 1e12;
        return {
          id: `if3-xray-${Date.now()}`,
          domain: 'if3',
          afb: 'AFB I',
          topic: '3.1 Röntgenstrahlung — kurzwellige Grenze',
          title: 'Kurzwellige Grenze λ_min einer Röntgenröhre',
          prompt: `Eine Röntgenröhre wird mit einer Beschleunigungsspannung von U_B = ${uKv} kV betrieben. Berechne die kurzwellige Grenze λ_min des Bremsspektrums in Picometern (pm).`,
          expectedValue: lambdaMinPm,
          unit: 'pm',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Duane-Hunt-Gesetz', latex: '\\lambda_{\\min} = \\frac{h \\cdot c}{e \\cdot U_B}' },
            { label: 'Einsetzen', latex: `\\lambda_{\\min} = \\frac{6{,}626\\cdot 10^{-34} \\cdot 2{,}998\\cdot 10^8}{1{,}602\\cdot 10^{-19} \\cdot ${uKv}\\cdot 10^3} \\approx ${lambdaMinPm.toFixed(1)}\\,\\text{pm}` },
          ],
          labPreset: { experimentId: 'q-xray', params: { uAccelKv: uKv, anode: 'Mo', tubeCurrentMa: 1.0 } },
        };
      },
    },
    // IF 4: Wasserstoff Balmer-Übergang
    {
      domain: 'if4',
      make: () => {
        const nUpper = pick([3, 4, 5]);
        const nLower = 2;
        const dEEv = CONST.E1_H_eV * (1 / (nUpper * nUpper) - 1 / (nLower * nLower));
        const lambdaNm = ((CONST.h * CONST.c) / (dEEv * CONST.e)) * 1e9;
        return {
          id: `if4-bohr-${Date.now()}`,
          domain: 'if4',
          afb: 'AFB II',
          topic: '4.1 Atommodelle — Balmer-Serie',
          title: 'Emissionswellenlänge im Wasserstoffatom',
          prompt: `Ein Elektron im Wasserstoffatom (E_n = −13,6 eV / n²) springt vom Zustand n = ${nUpper} in den Zustand n = 2. Berechne die Wellenlänge λ des emittierten Photons in Nanometern (nm).`,
          expectedValue: lambdaNm,
          unit: 'nm',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Energiedifferenz ΔE', latex: `\\Delta E = E_${nUpper} - E_2 = ${dEEv.toFixed(2)}\\,\\text{eV}` },
            { label: 'Wellenlänge λ = hc / ΔE', latex: `\\lambda = \\frac{h c}{\\Delta E} \\approx ${lambdaNm.toFixed(1)}\\,\\text{nm}` },
          ],
          labPreset: { experimentId: 'nuc-bohr', params: { nUpper, nLower } },
        };
      },
    },
    // IF 4: 1D-Potentialtopf
    {
      domain: 'if4',
      make: () => {
        const n = pick([1, 2, 3]);
        const lNm = pick([0.4, 0.5, 0.8]);
        const lM = lNm * 1e-9;
        const eEv = ((CONST.h * CONST.h * n * n) / (8 * CONST.m_e * lM * lM)) / CONST.e;
        return {
          id: `if4-well-${Date.now()}`,
          domain: 'if4',
          afb: 'AFB III',
          topic: '4.1 1D-Potentialtopf (Quantenmodell)',
          title: 'Energieniveau im 1D-Potentialtopf',
          prompt: `Ein Elektron ist in einem eindimensionalen Potentialtopf der Breite L = ${lNm.toFixed(1)} nm eingeschlossen. Berechne seine Energie E_${n} im Zustand n = ${n} in Elektronenvolt (eV).`,
          expectedValue: eEv,
          unit: 'eV',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Potentialtopf-Formel', latex: 'E_n = \\frac{h^2}{8 m_e L^2} \\cdot n^2' },
            { label: 'Berechnung in eV', latex: `E_${n} = \\frac{(6{,}626\\cdot 10^{-34})^2 \\cdot ${n}^2}{8 \\cdot 9{,}109\\cdot 10^{-31} \\cdot (${lNm}\\cdot 10^{-9})^2 \\cdot e} \\approx ${eEv.toFixed(2)}\\,\\text{eV}` },
          ],
          labPreset: { experimentId: 'nuc-well', params: { quantumN: n, wellWidthNm: lNm } },
        };
      },
    },
    // IF 4: Radioaktiver Zerfall
    {
      domain: 'if4',
      make: () => {
        const tHalf = pick([4.0, 6.0, 8.0]);
        const tWait = tHalf * pick([1.5, 2.0, 2.5]);
        const pctLeft = 100 * Math.pow(0.5, tWait / tHalf);
        return {
          id: `if4-decay-${Date.now()}`,
          domain: 'if4',
          afb: 'AFB II',
          topic: '4.3 Radioaktiver Zerfall',
          title: 'Restanteil radioaktiver Mutterkerne',
          prompt: `Ein kurzlebiges Isotop besitzt die Halbwertszeit T_1/2 = ${tHalf.toFixed(1)} s. Wie viel Prozent (%) der ursprünglichen Mutterkerne sind nach t = ${tWait.toFixed(1)} s noch vorhanden?`,
          expectedValue: pctLeft,
          unit: '%',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Zerfallsgesetz mit Halbwertszeit', latex: '\\frac{N(t)}{N_0} = \\left(\\frac{1}{2}\\right)^{t / T_{1/2}}' },
            { label: 'Prozentwert', latex: `\\frac{N(${tWait.toFixed(1)})}{N_0} = 0{,}5^{${(tWait / tHalf).toFixed(2)}} \\approx ${pctLeft.toFixed(1)}\\,\\%` },
          ],
          labPreset: { experimentId: 'nuc-decay', params: { halfLife: tHalf } },
        };
      },
    },
  ];

  const pool =
    domainFilter === 'all' ? generators : generators.filter((g) => g.domain === domainFilter);
  return pick(pool).make();
}

export function evaluateAbiAnswer(
  task: AbiTask,
  rawInput: string
): { correct: boolean; parsed: number | null; relErrPct: number | null; feedback: string } {
  const cleaned = rawInput.trim().replace(',', '.').replace(/[^\d.eE+-]/g, '');
  const val = Number(cleaned);
  if (!cleaned || !Number.isFinite(val)) {
    return {
      correct: false,
      parsed: null,
      relErrPct: null,
      feedback: 'Bitte gib einen gültigen Zahlenwert ein (z. B. 4,25 oder 4.25).',
    };
  }
  const denom = Math.max(1e-9, Math.abs(task.expectedValue));
  const relErr = Math.abs(val - task.expectedValue) / denom;
  const correct = relErr <= task.toleranceRel;
  return {
    correct,
    parsed: val,
    relErrPct: relErr * 100,
    feedback: correct
      ? `Korrekt! (${val} ${task.unit} liegt innerhalb der Abitur-Rundungstoleranz von ±3 % um ${task.expectedValue.toFixed(2)} ${task.unit}.)`
      : `Abweichung ${(relErr * 100).toFixed(1)} % — erwartet werden ca. ${task.expectedValue.toFixed(2)} ${task.unit}. Öffne den Rechenweg oder baue die Aufgabe direkt im Labor nach!`,
  };
}
