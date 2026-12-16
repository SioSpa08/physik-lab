import { CONST } from '../constants';
import type { DomainId } from '../curriculum/catalogTypes';
import { parseSiNumberInput } from '../siUnits';
import type { ParamValues } from '../simulations/types';

export type KmkOperator = 'Berechne' | 'Leite her' | 'Skizziere' | 'Beurteile';

export interface AbiTask {
  id: string;
  domain: DomainId;
  afb: 'AFB I' | 'AFB II' | 'AFB III';
  operator: KmkOperator;
  be: number;
  topic: string;
  title: string;
  prompt: string;
  expectedValue: number;
  unit: string;
  toleranceRel: number;
  solutionSteps: Array<{ label: string; latex: string }>;
  /** 1-click bridge: loads the exact numerical task scenario directly into the laboratory! */
  labPreset: {
    experimentId: string;
    params: ParamValues;
  };
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Parametric Oberstufe & Abitur 2028 Task Generator covering ALL 9 disciplines
 * (EF/Mechanik, Relativität, IF 1–4, Thermodynamik, Astrophysik, Aerodynamik & Strömung).
 * Every generated task computes exact physical ground truth and links to its verified lab preset.
 */
export function generateAbiTask(domainFilter: DomainId | 'all' = 'all'): AbiTask {
  const generators: Array<{ domain: DomainId; make: () => AbiTask }> = [
    // 1. EF / Mechanik: Waagerechter Wurf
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
          operator: 'Berechne',
          be: 6,
          topic: '0.1 Kinematik — Waagerechter Wurf',
          title: 'Wurfweite einer Wurfmaschine',
          prompt: `Eine Wurfmaschine schießt eine Stahlkugel aus der Höhe $h_0 = ${h0.toFixed(1).replace('.', ',')}\\,\\text{m}$ waagerecht mit $v_0 = ${v0.toFixed(1).replace('.', ',')}\\,\\text{m/s}$ ab ($g = 9{,}81\\,\\text{m/s}^2$, ohne Luftreibung). Berechne die waagerechte Wurfweite $s_{\\max}$ in Metern.`,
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
    // 2. Relativität: Zeitdilatation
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
          operator: 'Leite her',
          be: 6,
          topic: '0.4 Relativität — Zeitdilatation',
          title: 'Gedehnte Lebensdauer schneller Myonen',
          prompt: `Ein Myon bewegt sich mit $v = ${beta.toFixed(2).replace('.', ',')}\\,c$ auf die Erde zu und hat eine Eigenlebensdauer von $\\Delta t_0 = ${dt0.toFixed(1).replace('.', ',')}\\,\\mu\\text{s}$. Leite den Lorentzfaktor her und berechne die im Erdsystem gemessene Lebensdauer $\\Delta t$ in $\\mu\\text{s}$.`,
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
    // 3. IF 1: Plattenkondensator Kapazität
    {
      domain: 'if1',
      make: () => {
        const areaCm2 = pick([200, 400, 600]);
        const dMm = pick([6, 10, 12]);
        const epsR = 6.0;
        const cPf = CONST.epsilon0 * epsR * ((areaCm2 * 1e-4) / (dMm * 1e-3)) * 1e12;
        return {
          id: `if1-cap-${Date.now()}`,
          domain: 'if1',
          afb: 'AFB I',
          operator: 'Berechne',
          be: 4,
          topic: '1.2 Plattenkondensator & Dielektrikum',
          title: 'Kapazität mit Glas-Dielektrikum',
          prompt: `Ein Plattenkondensator (Fläche $A = ${areaCm2}\\,\\text{cm}^2$, Plattenabstand $d = ${dMm}\\,\\text{mm}$) wird vollständig mit Glas ($\\varepsilon_r = 6{,}0$) ausgefüllt. Berechne seine Kapazität $C$ in Picofarad (pF).`,
          expectedValue: cPf,
          unit: 'pF',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Plattenkondensator-Formel', latex: 'C = \\varepsilon_0 \\cdot \\varepsilon_r \\cdot \\frac{A}{d}' },
            { label: 'Einsetzen in SI-Einheiten', latex: `C = 8{,}854\\cdot 10^{-12} \\cdot 6 \\cdot \\frac{${areaCm2}\\cdot 10^{-4}}{${dMm}\\cdot 10^{-3}} \\approx ${cPf.toFixed(1)}\\,\\text{pF}` },
          ],
          labPreset: {
            experimentId: 'em-capacitor',
            params: { areaCm2, spacingMm: dMm, dielectric: 'glass', insertFrac: 1.0, voltage: 200, lockMode: 'U' },
          },
        };
      },
    },
    // 4. IF 1: Fadenstrahlrohr Radius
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
          operator: 'Leite her',
          be: 8,
          topic: '1.4 Fadenstrahlrohr — Kreisbahn im B-Feld',
          title: 'Kreisbahnradius eines Elektronenstrahls',
          prompt: `Elektronen werden im Fadenstrahlrohr durch $U_{\\text{B}} = ${uB}\\,\\text{V}$ beschleunigt und treten senkrecht in ein homogenes Magnetfeld $B = ${bMt.toFixed(1).replace('.', ',')}\\,\\text{mT}$ ein. Leite $r(U_{\\text{B}}, B)$ her und berechne den Bahnradius $r$ in cm.`,
          expectedValue: rCm,
          unit: 'cm',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Geschwindigkeit im Längsfeld', latex: `v = \\sqrt{\\frac{2 e U_B}{m_e}} \\approx ${(v / 1e6).toFixed(2)} \\cdot 10^6\\,\\text{m/s}` },
            { label: 'Kreisbahnradius F_L = F_Z', latex: `r = \\frac{m_e v}{e B} \\approx ${rCm.toFixed(2)}\\,\\text{cm}` },
          ],
          labPreset: { experimentId: 'em-fadenstrahl', params: { uAccel: uB, bField: bMt, beamMode: 'circle' } },
        };
      },
    },
    // 5. IF 1: RC-Zeitkonstante & Spannung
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
          operator: 'Berechne',
          be: 6,
          topic: '1.5 RC-Ladevorgang',
          title: 'Kondensatorspannung nach einer Zeitkonstanten',
          prompt: `Ein entladener Kondensator ($C = ${cMf}\\,\\text{mF}$) wird über $R = ${rOhm}\\,\\Omega$ an $U_0 = ${u0}\\,\\text{V}$ geladen. Berechne die Spannung $U_C$ nach genau einer Zeitkonstanten $t = \\tau = ${tau.toFixed(2).replace('.', ',')}\\,\\text{s}$ in Volt.`,
          expectedValue: uAtTau,
          unit: 'V',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Ladefunktion bei t = τ', latex: 'U_C(\\tau) = U_0 \\cdot (1 - e^{-1}) \\approx 0{,}632 \\cdot U_0' },
            { label: 'Zahlenwert', latex: `U_C(\\tau) = ${u0}\\,\\text{V} \\cdot 0{,}6321 \\approx ${uAtTau.toFixed(2)}\\,\\text{V}` },
          ],
          labPreset: {
            experimentId: 'em-rc-rl',
            params: { circuitType: 'RC', voltage: u0, resistance: rOhm, capacitanceMf: cMf, switchClosed: true },
          },
        };
      },
    },
    // 6. IF 2: Thomson Schwingkreis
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
          operator: 'Berechne',
          be: 5,
          topic: '2.2 Elektromagnetischer Schwingkreis',
          title: 'Eigenfrequenz eines LC-Schwingkreises',
          prompt: `Ein idealer Schwingkreis besteht aus einer Spule mit $L = ${lMh}\\,\\text{mH}$ und einem Kondensator mit $C = ${cUf}\\,\\mu\\text{F}$. Berechne die Eigenfrequenz $f_0$ nach Thomson in Hertz (Hz).`,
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
    // 7. IF 2: Optisches Gitter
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
          operator: 'Skizziere',
          be: 6,
          topic: '2.3 Laser-Optikbank — Gitterbeugung',
          title: 'Beugungswinkel 1. Ordnung am Gitter',
          prompt: `Laserlicht der Wellenlänge $\\lambda = ${lambdaNm}\\,\\text{nm}$ trifft senkrecht auf ein optisches Gitter mit Gitterkonstante $d = ${dUm}\\,\\mu\\text{m}$. Skizziere den Gangunterschied und berechne den Winkel $\\alpha_1$ des 1. Hauptmaximums in Grad (°).`,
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
    // 8. IF 3: Photoeffekt Gegenspannung
    {
      domain: 'if3',
      make: () => {
        const lambdaNm = pick([280, 320, 360, 400]);
        const waEv = 2.14;
        const ePhEv = (CONST.h * CONST.c) / (lambdaNm * 1e-9 * CONST.e);
        const ug = ePhEv - waEv;
        return {
          id: `if3-photo-${Date.now()}`,
          domain: 'if3',
          afb: 'AFB II',
          operator: 'Berechne',
          be: 6,
          topic: '3.1 Photoeffekt — Gegenspannungsmethode',
          title: 'Gegenspannung U_g an einer Cäsium-Kathode',
          prompt: `Monochromatisches Licht der Wellenlänge $\\lambda = ${lambdaNm}\\,\\text{nm}$ beleuchtet eine Cäsium-Fotozelle (Austrittsarbeit $W_{\\text{A}} = 2{,}14\\,\\text{eV}$). Berechne die erforderliche Gegenspannung $U_g$ in Volt (V).`,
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
    // 9. IF 3: Röntgenröhre λ_min
    {
      domain: 'if3',
      make: () => {
        const uKv = pick([25, 35, 45, 55]);
        const lambdaMinPm = ((CONST.h * CONST.c) / (CONST.e * uKv * 1000)) * 1e12;
        return {
          id: `if3-xray-${Date.now()}`,
          domain: 'if3',
          afb: 'AFB I',
          operator: 'Berechne',
          be: 4,
          topic: '3.1 Röntgenstrahlung — kurzwellige Grenze',
          title: 'Kurzwellige Grenze λ_min (Duane-Hunt)',
          prompt: `Eine Röntgenröhre wird mit einer Beschleunigungsspannung von $U_{\\text{B}} = ${uKv}\\,\\text{kV}$ betrieben. Berechne die kurzwellige Grenze $\\lambda_{\\min}$ des Bremsspektrums in Picometern (pm).`,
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
    // 10. IF 4: Wasserstoff Balmer-Übergang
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
          operator: 'Berechne',
          be: 6,
          topic: '4.1 Atommodelle — Balmer-Serie',
          title: 'Emissionswellenlänge im Wasserstoffatom',
          prompt: `Ein Elektron im Wasserstoffatom ($E_n = -13{,}6\\,\\text{eV} / n^2$) springt von $n = ${nUpper}$ nach $n = 2$. Berechne die Wellenlänge $\\lambda$ des emittierten Photons in Nanometern (nm).`,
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
    // 11. IF 4: 1D-Potentialtopf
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
          operator: 'Beurteile',
          be: 8,
          topic: '4.1 1D-Potentialtopf (Quantenmodell)',
          title: 'Energieniveau im 1D-Potentialtopf',
          prompt: `Ein Elektron ist in einem 1D-Potentialtopf der Breite $L = ${lNm.toFixed(1).replace('.', ',')}\\,\\text{nm}$ eingeschlossen. Berechne seine Energie $E_${n}$ im Zustand $n = ${n}$ in Elektronenvolt (eV) und beurteile den Einfluss der Topfbreite $L$.`,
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
    // 12. IF 4: Radioaktiver Zerfall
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
          operator: 'Berechne',
          be: 5,
          topic: '4.3 Radioaktiver Zerfall',
          title: 'Restanteil radioaktiver Mutterkerne',
          prompt: `Ein kurzlebiges Isotop besitzt die Halbwertszeit $T_{1/2} = ${tHalf.toFixed(1).replace('.', ',')}\\,\\text{s}$. Berechne, wie viel Prozent (\\%) der ursprünglichen Mutterkerne nach $t = ${tWait.toFixed(1).replace('.', ',')}\\,\\text{s}$ noch unzerfallen sind.`,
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
    // 13. Thermodynamik: Wien-Verschiebungsgesetz (Planck-Strahler)
    {
      domain: 'thermo',
      make: () => {
        const tempK = pick([2800, 4200, 5778, 8500]);
        const lambdaMaxNm = (2.897771955e-3 / tempK) * 1e9;
        return {
          id: `thermo-wien-${Date.now()}`,
          domain: 'thermo',
          afb: 'AFB II',
          operator: 'Berechne',
          be: 5,
          topic: 'Thermodynamik — Planck-Strahler & Wien',
          title: 'Strahlungsmaximum nach Wien bestimmen',
          prompt: `Ein idealer Schwarzer Strahler besitzt die Oberflächentemperatur $T = ${tempK}\\,\\text{K}$. Berechne mit dem Wienschen Verschiebungsgesetz ($b = 2{,}898 \\cdot 10^{-3}\\,\\text{m}\\cdot\\text{K}$) die Wellenlänge $\\lambda_{\\max}$ des Intensitätsmaximums in Nanometern (nm).`,
          expectedValue: lambdaMaxNm,
          unit: 'nm',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Wiensches Verschiebungsgesetz', latex: '\\lambda_{\\max} \\cdot T = 2{,}898 \\cdot 10^{-3}\\,\\text{m}\\cdot\\text{K}' },
            { label: 'Auflösen nach λ_max', latex: `\\lambda_{\\max} = \\frac{2{,}898 \\cdot 10^{-3}}{${tempK}} \\approx ${lambdaMaxNm.toFixed(0)}\\,\\text{nm}` },
          ],
          labPreset: { experimentId: 'th-blackbody', params: { tempK, showClassical: true } },
        };
      },
    },
    // 14. Thermodynamik: Ideales Gas (v_rms)
    {
      domain: 'thermo',
      make: () => {
        const tempK = pick([250, 300, 450, 600]);
        const rGas = CONST.NA * CONST.kB;
        const mN2 = 0.028014; // kg/mol
        const vRms = Math.sqrt((3 * rGas * tempK) / mN2);
        return {
          id: `thermo-gas-${Date.now()}`,
          domain: 'thermo',
          afb: 'AFB II',
          operator: 'Berechne',
          be: 6,
          topic: 'Thermodynamik — Kinetische Gastheorie',
          title: 'Effektivgeschwindigkeit von Stickstoffmolekülen',
          prompt: `Stickstoffgas ($\\text{N}_2$, molare Masse $M = 28{,}01\\,\\text{g/mol}$) befindet sich in einem Zylinder bei $T = ${tempK}\\,\\text{K}$. Berechne die mittlere quadratische Teilchengeschwindigkeit $v_{\\text{rms}}$ in m/s.`,
          expectedValue: vRms,
          unit: 'm/s',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Kinetische Gastheorie', latex: 'v_{\\text{rms}} = \\sqrt{\\frac{3 R T}{M}}' },
            { label: 'Einsetzen', latex: `v_{\\text{rms}} = \\sqrt{\\frac{3 \\cdot 8{,}314 \\cdot ${tempK}}{0{,}02801}} \\approx ${vRms.toFixed(0)}\\,\\text{m/s}` },
          ],
          labPreset: { experimentId: 'th-ideal-gas', params: { tempK, volFrac: 0.65, molN: 1.0 } },
        };
      },
    },
    // 15. Astrophysik: Schwarzschildradius
    {
      domain: 'astro',
      make: () => {
        const massSolar = pick([5, 10, 25, 40]);
        const mSun = 1.98847e30;
        const rsKm = ((2 * CONST.G * massSolar * mSun) / (CONST.c * CONST.c)) / 1000;
        return {
          id: `astro-bh-${Date.now()}`,
          domain: 'astro',
          afb: 'AFB II',
          operator: 'Leite her',
          be: 6,
          topic: 'Astrophysik — Schwarzes Loch & Ereignishorizont',
          title: 'Schwarzschildradius eines stellaren Schwarzen Lochs',
          prompt: `Ein stellares Schwarzes Loch besitzt die Masse $M = ${massSolar}\\,M_\\odot$ ($M_\\odot = 1{,}988 \\cdot 10^{30}\\,\\text{kg}$). Leite den Schwarzschildradius über die Fluchtgeschwindigkeit $v_{\\text{Flucht}} = c$ her und berechne $r_{\\text{S}}$ in Kilometern (km).`,
          expectedValue: rsKm,
          unit: 'km',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Fluchtgeschwindigkeit = c', latex: 'v_{\\text{Flucht}} = \\sqrt{\\frac{2 G M}{r_S}} = c \\implies r_S = \\frac{2 G M}{c^2}' },
            { label: 'Zahlenwert', latex: `r_S = \\frac{2 \\cdot 6{,}674\\cdot 10^{-11} \\cdot ${massSolar} \\cdot 1{,}988\\cdot 10^{30}}{(2{,}998\\cdot 10^8)^2} \\approx ${rsKm.toFixed(1)}\\,\\text{km}` },
          ],
          labPreset: { experimentId: 'ast-blackhole', params: { massSolar, impactRs: 3.4 } },
        };
      },
    },
    // 16. Astrophysik: Hubble-Gesetz & Rotverschiebung
    {
      domain: 'astro',
      make: () => {
        const distMpc = pick([50, 100, 180, 300]);
        const h0 = 70;
        const vKms = h0 * distMpc;
        return {
          id: `astro-hubble-${Date.now()}`,
          domain: 'astro',
          afb: 'AFB I',
          operator: 'Berechne',
          be: 4,
          topic: 'Astrophysik — Kosmologische Expansion',
          title: 'Fluchtgeschwindigkeit einer fernen Galaxie',
          prompt: `Eine Galaxie befindet sich in einer Entfernung von $d = ${distMpc}\\,\\text{Mpc}$ (Hubble-Konstante $H_0 = ${h0}\\,\\frac{\\text{km}}{\\text{s}\\cdot\\text{Mpc}}$). Berechne ihre kosmologische Fluchtgeschwindigkeit $v$ in km/s.`,
          expectedValue: vKms,
          unit: 'km/s',
          toleranceRel: 0.03,
          solutionSteps: [
            { label: 'Hubble-Lemaître-Gesetz', latex: 'v = H_0 \\cdot d' },
            { label: 'Einsetzen', latex: `v = ${h0} \\cdot ${distMpc} = ${vKms}\\,\\text{km/s}` },
          ],
          labPreset: { experimentId: 'ast-redshift', params: { distMpc, h0 } },
        };
      },
    },
    // 17. Strömungsmechanik & Aerodynamik: Kontinuitätsgleichung & Venturi-Rohr
    {
      domain: 'aero',
      make: () => {
        const d1Cm = pick([10, 12, 16]);
        const d2Cm = pick([5, 6, 8]);
        const flowLps = pick([12, 16, 20]);
        const a1 = Math.PI * Math.pow((d1Cm * 0.01) / 2, 2);
        const a2 = Math.PI * Math.pow((d2Cm * 0.01) / 2, 2);
        const qM3s = flowLps * 1e-3;
        const v1 = qM3s / a1;
        const v2 = qM3s / a2;
        const deltaPKpa = (0.5 * 1000 * (v2 * v2 - v1 * v1)) / 1000;
        return {
          id: `aero-venturi-${Date.now()}`,
          domain: 'aero',
          afb: 'AFB III',
          operator: 'Beurteile',
          be: 8,
          topic: 'Strömungsmechanik — Bernoulli & Venturi-Düse',
          title: 'Druckabfall in einer Venturi-Engstelle',
          prompt: `Wasser ($\\rho = 1000\\,\\text{kg/m}^3$) strömt mit dem Volumenstrom $\\dot{V} = ${flowLps}\\,\\text{L/s}$ durch ein horizontales Rohr ($d_1 = ${d1Cm}\\,\\text{cm}$), das sich auf $d_2 = ${d2Cm}\\,\\text{cm}$ verengt. Berechne den statischen Druckabfall $\\Delta p = p_1 - p_2$ in kPa und beurteile die Kavitationsgefahr.`,
          expectedValue: deltaPKpa,
          unit: 'kPa',
          toleranceRel: 0.04,
          solutionSteps: [
            { label: 'Kontinuitätsgleichung v = V̇ / A', latex: `v_1 = ${v1.toFixed(2)}\\,\\text{m/s}, \\quad v_2 = ${v2.toFixed(2)}\\,\\text{m/s}` },
            { label: 'Bernoulli-Druckabfall', latex: `\\Delta p = \\frac{1}{2}\\rho (v_2^2 - v_1^2) \\approx ${deltaPKpa.toFixed(2)}\\,\\text{kPa}` },
          ],
          labPreset: { experimentId: 'fluid-venturi', params: { d1Cm, d2Cm, flowLps, p1Kpa: 140 } },
        };
      },
    },
    // 18. Aerodynamik: Ziolkowski-Raketengleichung (oder Windkanal-Dynamik)
    {
      domain: 'aero',
      make: () => {
        const vMs = pick([40, 60, 80]);
        const alphaDeg = pick([4, 6, 8]);
        const chordM = 1.5;
        const spanM = 12;
        const area = chordM * spanM;
        const cl = 2 * Math.PI * ((alphaDeg * Math.PI) / 180) * 0.85;
        const liftKn = (0.5 * 1.225 * vMs * vMs * area * cl) / 1000;
        return {
          id: `aero-lift-${Date.now()}`,
          domain: 'aero',
          afb: 'AFB II',
          operator: 'Berechne',
          be: 6,
          topic: 'Aerodynamik — Tragflächen-Auftrieb',
          title: 'Dynamischer Auftrieb im Windkanal',
          prompt: `Eine Tragfläche ($A = ${area.toFixed(0)}\\,\\text{m}^2$, Auftriebsbeiwert $c_{\\text{A}} = ${cl.toFixed(2).replace('.', ',')}$ bei $\\alpha = ${alphaDeg}^\\circ$) wird auf Meereshöhe ($\\rho = 1{,}225\\,\\text{kg/m}^3$) mit $v = ${vMs}\\,\\text{m/s}$ angeströmt. Berechne die Auftriebskraft $F_{\\text{A}}$ in Kilonewton (kN).`,
          expectedValue: liftKn,
          unit: 'kN',
          toleranceRel: 0.04,
          solutionSteps: [
            { label: 'Auftriebsformel', latex: 'F_A = \\frac{1}{2} \\rho \\cdot v^2 \\cdot A \\cdot c_A' },
            { label: 'Einsetzen', latex: `F_A = \\frac{1}{2} \\cdot 1{,}225 \\cdot ${vMs}^2 \\cdot ${area.toFixed(0)} \\cdot ${cl.toFixed(2)} \\approx ${liftKn.toFixed(2)}\\,\\text{kN}` },
          ],
          labPreset: { experimentId: 'aero-airfoil', params: { appMode: 'glider', alphaDeg, windDirDeg: 0, vMs, chordM, spanM, altitudeKm: 0 } },
        };
      },
    },
  ];

  const filtered =
    domainFilter === 'all' ? generators : generators.filter((g) => g.domain === domainFilter);
  const pool = filtered.length > 0 ? filtered : generators;
  return pick(pool).make();
}

export function evaluateAbiAnswer(
  task: AbiTask,
  rawInput: string
): { correct: boolean; parsed: number | null; relErrPct: number | null; feedback: string } {
  const val = parseSiNumberInput(rawInput);
  if (val === null) {
    return {
      correct: false,
      parsed: null,
      relErrPct: null,
      feedback: 'Bitte gib einen gültigen Zahlenwert ein (z. B. 4,25 oder 2,5k).',
    };
  }
  const denom = Math.max(1e-9, Math.abs(task.expectedValue));
  const relErr = Math.abs(val - task.expectedValue) / denom;
  const correct = relErr <= task.toleranceRel;
  const tolPct = Math.round(task.toleranceRel * 100);
  return {
    correct,
    parsed: val,
    relErrPct: relErr * 100,
    feedback: correct
      ? `Korrekt! (${val.toFixed(2).replace('.', ',')} ${task.unit} liegt innerhalb der Toleranz von ±${tolPct} % um ${task.expectedValue.toFixed(2).replace('.', ',')} ${task.unit}.)`
      : `Abweichung ${(relErr * 100).toFixed(1).replace('.', ',')} % — erwartet werden ca. ${task.expectedValue.toFixed(2).replace('.', ',')} ${task.unit}. Prüfe die Musterlösung oder baue den Versuch direkt im Labor nach.`,
  };
}
