import { CONST } from '../constants';
import {
  classicalVelocityFromVoltage,
  deBroglieWavelength,
  lorentzGammaFromVoltage,
  relativisticVelocityFromVoltage,
} from '../relativity';
import { buildElectronGun, buildLabStand } from './apparatusParts';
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

const WORK_FUNCTIONS_EV: Record<string, { name: string; wa: number; mat: 'brushedAlu' | 'brushedCopper' | 'brass' | 'darkSteel' }> = {
  Cs: { name: 'Cäsium (Cs)', wa: 2.14, mat: 'brass' },
  K: { name: 'Kalium (K)', wa: 2.30, mat: 'brushedAlu' },
  Na: { name: 'Natrium (Na)', wa: 2.75, mat: 'brushedAlu' },
  Zn: { name: 'Zink (Zn)', wa: 4.30, mat: 'darkSteel' },
  Cu: { name: 'Kupfer (Cu)', wa: 4.65, mat: 'brushedCopper' },
};

/** 3.1 Photoeffekt-Labor (Hallwachs & Fotozelle mit Gegenspannungsmethode) */
export function createPhotoEffectRuntime(): ExperimentRuntime {
  let t = 0;
  interface ElectronP {
    x: number;
    y: number;
    z: number;
    vx: number;
    alive: boolean;
  }
  let electrons: ElectronP[] = [];
  let emitAcc = 0;

  return {
    reset() {
      t = 0;
      electrons = [];
      emitAcc = 0;
    },
    step(dt, params) {
      t += dt;
      const lambdaNm = num(params, 'wavelengthNm', 360);
      const cathodeKey = str(params, 'cathode', 'Cs');
      const uCounter = num(params, 'counterVoltage', 0.8);
      const intensity = num(params, 'intensity', 1.0);
      const cathode = WORK_FUNCTIONS_EV[cathodeKey] ?? WORK_FUNCTIONS_EV.Cs;

      const freqHz = CONST.c / (lambdaNm * 1e-9);
      const ePhEv = (CONST.h * freqHz) / CONST.e;
      const eKinEv = Math.max(0, ePhEv - cathode.wa);

      // Deceleration in counter-field from x = -2.0 (cathode) to x = +2.2 (anode)
      // Scale so v0^2 / (2 * |a|) = 4.2 * (eKinEv / uCounter)
      const gap = 4.2;
      const vScale = 2.6;
      const v0 = Math.sqrt(eKinEv) * vScale;
      const aDecel = (uCounter * vScale * vScale) / (2 * gap);

      if (eKinEv > 0.01) {
        emitAcc += dt * (4 + intensity * 10);
        while (emitAcc >= 1) {
          emitAcc -= 1;
          const seed = Math.sin(t * 73.1 + electrons.length * 19.7);
          const seed2 = Math.cos(t * 51.3 + electrons.length * 11.3);
          electrons.push({
            x: -2.0,
            y: 1.5 + seed * 0.55,
            z: seed2 * 0.55,
            vx: v0 * (0.72 + 0.28 * Math.abs(seed)),
            alive: true,
          });
        }
      } else {
        // Below threshold frequency: immediately clear all electrons so zero stale spheres linger!
        electrons = [];
        emitAcc = 0;
      }

      for (const el of electrons) {
        el.vx -= aDecel * dt;
        el.x += el.vx * dt;
        if (el.x >= 2.2 || el.x < -2.1) {
          el.alive = false;
        }
      }
      electrons = electrons.filter((e) => e.alive).slice(-45);
    },
    snapshot(params) {
      const lambdaNm = num(params, 'wavelengthNm', 360);
      const cathodeKey = str(params, 'cathode', 'Cs');
      const uCounter = num(params, 'counterVoltage', 0.8);
      const intensity = num(params, 'intensity', 1.0);
      const cathode = WORK_FUNCTIONS_EV[cathodeKey] ?? WORK_FUNCTIONS_EV.Cs;

      const freqHz = CONST.c / (lambdaNm * 1e-9);
      const freq14 = freqHz / 1e14;
      const ePhEv = (CONST.h * freqHz) / CONST.e;
      const eKinEv = Math.max(0, ePhEv - cathode.wa);
      const fGrenze14 = (cathode.wa * CONST.e) / CONST.h / 1e14;
      const lambdaGrenzeNm = (CONST.h * CONST.c) / (cathode.wa * CONST.e) * 1e9;
      const photocurrentMicroA =
        eKinEv > uCounter ? intensity * 12.5 * Math.min(1, (eKinEv - uCounter) / Math.max(0.25, eKinEv)) : 0;

      const bodies: SceneBody3D[] = [
        // Precision bench stands flush at y = 0 supporting vacuum phototube
        ...buildLabStand('pt-st-l', -1.8, 0, 0.36, 0.34),
        ...buildLabStand('pt-st-r', 1.8, 0, 0.36, 0.34),
        // Authentic HOLLOW vacuum glass phototube + subtle glass rim rings
        {
          id: 'phototube',
          kind: 'hollowCylinder',
          position: [0.1, 1.5, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [1.38, 5.1, 1.38],
          material: 'labGlass',
          geo: { innerRadius: 0.94 },
          layer: 'housing',
          autoFade: { focusPoint: [-2.0, 1.5, 0], nearDist: 1.8, farDist: 4.6, minOpacity: 0.14 },
        },
        {
          id: 'phototube-rim-l',
          kind: 'torus',
          position: [-2.42, 1.5, 0],
          rotation: [0, Math.PI / 2, 0],
          scale: [1.38, 1.38, 0.03],
          material: 'labGlassRim',
          castShadow: false,
          layer: 'housing',
        },
        {
          id: 'phototube-rim-r',
          kind: 'torus',
          position: [2.62, 1.5, 0],
          rotation: [0, Math.PI / 2, 0],
          scale: [1.38, 1.38, 0.03],
          material: 'labGlassRim',
          castShadow: false,
          layer: 'housing',
        },
        // Cathode curved plate + ceramic standoff
        {
          id: 'cathode-plate',
          kind: 'box',
          position: [-2.05, 1.5, 0],
          scale: [0.14, 1.65, 1.5],
          material: cathode.mat,
        },
        {
          id: 'cathode-stem',
          kind: 'cylinder',
          position: [-2.4, 1.5, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [0.06, 0.55, 0.06],
          material: 'brass',
        },
        // Anode ring
        {
          id: 'anode-ring',
          kind: 'torus',
          position: [2.1, 1.5, 0],
          rotation: [0, Math.PI / 2, 0],
          scale: [0.72, 0.72, 0.72],
          material: 'brass',
        },
        // Hg spectral lamp + monochromator filter disc cleanly outside glass wall
        {
          id: 'lamp-body',
          kind: 'cylinder',
          position: [0.4, 3.65, 1.7],
          rotation: [0.6, 0, 0.5],
          scale: [0.28, 0.85, 0.28],
          material: 'darkSteel',
        },
        {
          id: 'lamp-filter',
          kind: 'disc',
          position: [0.15, 3.3, 1.38],
          rotation: [0.6, 0, 0.5],
          scale: [0.26, 0.26, 1],
          material: 'glow:electric',
          spectralNm: lambdaNm,
          castShadow: false,
        },
      ];

      // Incoming photon quanta moving from lamp to cathode
      const photonCount = Math.round(4 + intensity * 4);
      for (let i = 0; i < photonCount; i++) {
        const phase = (t * 1.15 + i / photonCount) % 1;
        const px = 0.2 * (1 - phase) + -2.0 * phase;
        const py = 3.3 * (1 - phase) + (1.5 + Math.sin(i * 2.1) * 0.4) * phase;
        const pz = 1.35 * (1 - phase) + Math.cos(i * 1.7) * 0.35 * phase;
        bodies.push({
          id: `photon-${i}`,
          kind: 'sphere',
          position: [px, py, pz],
          scale: [0.1, 0.1, 0.1],
          material: 'glow:electric',
          spectralNm: lambdaNm,
        });
      }

      // Emitted photoelectrons (strictly suppressed when below threshold frequency!)
      if (eKinEv > 0.01) {
        electrons.forEach((el, idx) => {
          bodies.push({
            id: `pe-${idx}`,
            kind: 'sphere',
            position: [el.x, el.y, el.z],
            scale: [0.085, 0.085, 0.085],
            material: 'glow:electron',
          });
        });
      }

      const vectors: Vector3D[] = [];
      if (uCounter > 0.05) {
        // Braking force F_el = q·E = -e·E must point in -x => E points in +x (from + cathode toward - anode)!
        vectors.push({
          id: 'counter-e-field',
          origin: [-1.2, 2.55, 0],
          dir: [1, 0, 0],
          length: Math.min(2.4, 0.5 + uCounter * 0.45),
          accent: 'electric',
          label: '\\vec{E}_{\\text{G}}',
          layer: 'fieldVectors',
          formula: 'E_{\\text{kin,max}} = h \\cdot f - W_{\\text{A}} = e \\cdot U_{\\text{g}}',
          magnitudeText: `U_g = ${uCounter.toFixed(2).replace('.', ',')} V`,
          description: 'Elektrisches Gegenfeld (Kathode → Anode, +x): übt auf negative Elektronen eine bremsende Kraft −e·E in −x-Richtung aus.',
        });
      }
      if (eKinEv > 0.01) {
        vectors.push({
          id: 'photo-v',
          origin: [-1.4, 1.5, 0],
          dir: [1, 0, 0],
          length: Math.min(1.3, 0.35 + eKinEv * 0.32),
          accent: 'motion',
          label: '\\vec{v}_{\\text{max}}',
          layer: 'kinematicVectors',
          formula: 'v_{\\max} = \\sqrt{\\frac{2 (h f - W_{\\text{A}})}{m_{\\text{e}}}}',
          magnitudeText: `E_kin = ${eKinEv.toFixed(2).replace('.', ',')} eV`,
          description: 'Maximale Austrittsgeschwindigkeit der Fotoelektronen (hängt nur von Frequenz f und Material W_A ab, nicht von der Intensität!).',
        });
      }

      // Einstein line: E_kin(f) = h*f - W_A
      const linePts: Array<[number, number]> = [];
      for (let f14 = 3.0; f14 <= 15.0; f14 += 0.25) {
        const eVal = (CONST.h * f14 * 1e14) / CONST.e - cathode.wa;
        linePts.push([f14, eVal]);
      }

      const causalStepIndex =
        eKinEv <= 0.001 ? 0 : uCounter >= eKinEv ? 3 : 2;

      return {
        experimentId: 'q-photo',
        time: t,
        bodies,
        vectors,
        trails: [
          {
            id: 'light-beam',
            points: [
              [0.2, 3.3, 1.35],
              [-2.0, 1.5, 0],
            ],
            accent: 'electric',
            spectralNm: lambdaNm,
          },
        ],
        annotations: [
          { id: 'ann-ph-cath', position: [-2.0, 2.35, 0], title: `Fotokathode (${cathode.name})`, detail: `Austrittsarbeit $W_{\\text{A}} = ${cathode.wa.toFixed(2).replace('.', ',')}\\,\\text{eV}$ — erst für $h f > W_{\\text{A}}$ treten Elektronen aus.` },
          { id: 'ann-ph-anode', position: [1.6, 2.35, 0], title: 'Ringanode & Gegenfeld', detail: `Gegenspannung $U_{\\text{g}} = ${uCounter.toFixed(2).replace('.', ',')}\\,\\text{V}$ misst $E_{\\text{kin,max}}$ ohne die Intensität zu verändern.` },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 3.4, 7.6], target: [0, 1.6, 0] },
          { id: 'cathode', label: 'Kathode Detail', position: [-1.4, 2.0, 2.8], target: [-1.8, 1.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Kathode → Anode', yAxis: '+y: Höhe', zAxis: '+z: Lichteinfall' },
        statusBadge: eKinEv <= 0.01
          ? { label: 'Unter Grenzfrequenz f_G', detail: `hf = ${ePhEv.toFixed(2).replace('.', ',')} eV < W_A (${cathode.wa.toFixed(2).replace('.', ',')} eV)`, tone: 'alert' }
          : uCounter >= eKinEv
            ? { label: 'Gegenspannung U_g erreicht (I = 0)', detail: `e·U_g ≥ E_kin,max (${eKinEv.toFixed(2).replace('.', ',')} eV)`, tone: 'ok' }
            : { label: 'Fotoemission aktiv', detail: `I = ${photocurrentMicroA.toFixed(1).replace('.', ',')} µA`, tone: 'ok' },
        plot: {
          title: 'Einstein-Gerade E_kin,max(f) = h·f − W_A',
          xLabel: 'Frequenz f [10¹⁴ Hz]',
          yLabel: 'E_kin,max [eV]',
          xMin: 3,
          xMax: 15,
          yMin: -4.8,
          yMax: 4.5,
          cursorX: freq14,
          series: [
            { id: 'einstein', label: `E_kin (${cathodeKey})`, accent: 'electric', points: linePts },
            {
              id: 'counter',
              label: 'e·U_g (Gegenspannung)',
              accent: 'lorentz',
              points: [
                [3, uCounter],
                [15, uCounter],
              ],
            },
          ],
        },
        readouts: [
          { label: 'Photonenenergie E_Ph', value: ePhEv.toFixed(2), unit: 'eV', accent: 'electric' },
          { label: 'E_kin,max = h·f − W_A', value: eKinEv.toFixed(2), unit: 'eV', accent: 'motion' },
          { label: 'Grenzwellenlänge λ_G', value: lambdaGrenzeNm.toFixed(0), unit: 'nm', accent: 'magnetic' },
          { label: 'Fotostrom I', value: photocurrentMicroA.toFixed(1), unit: 'µA', accent: 'electron' },
        ],
        causalStepIndex,
        statusText:
          eKinEv <= 0.001
            ? `Keine Elektronen ausgelöst: E_Ph (${ePhEv.toFixed(2)} eV) < W_A (${cathode.wa.toFixed(2)} eV) — selbst bei hoher Intensität!`
            : uCounter >= eKinEv
              ? `Gegenspannung U_g = ${uCounter.toFixed(2)} V stoppt selbst die schnellsten Elektronen (I = 0 µA) → h bestimmbar.`
              : `Elektronen überwinden Gegenfeld (U_g < ${eKinEv.toFixed(2)} V): Fotostrom I = ${photocurrentMicroA.toFixed(1)} µA.`,
        metrics: { ePhEv, eKinEv, uCounter, photocurrentMicroA, fGrenze14, lambdaNm },
      };
    },
  };
}

const ANODE_DATA: Record<string, { name: string; kAlphaPm: number; kBetaPm: number; eK_keV: number }> = {
  Mo: { name: 'Molybdän (Mo)', kAlphaPm: 71.1, kBetaPm: 63.2, eK_keV: 20.0 },
  Cu: { name: 'Kupfer (Cu)', kAlphaPm: 154.2, kBetaPm: 139.2, eK_keV: 8.98 },
  W: { name: 'Wolfram (W)', kAlphaPm: 21.1, kBetaPm: 18.4, eK_keV: 69.5 },
};

/** 3.1 Röntgenröhre (Bremsspektrum, λ_min und charakteristische Linien) */
export function createXRayRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params) {
      const uKv = num(params, 'uAccelKv', 35);
      const anodeKey = str(params, 'anode', 'Mo');
      const iMa = num(params, 'tubeCurrentMa', 1.0);
      const aluFilterMm = num(params, 'aluFilterMm', 0.0); // Klausur-Sonderfall: Aluminium-Filterfolie (Aufhärtung!)
      const relActive = str(params, 'relMode', 'classical') === 'relativistic' || str(params, '__fidelity', 'ideal') === 'real';
      const anode = ANODE_DATA[anodeKey] ?? ANODE_DATA.Mo;

      const uV = uKv * 1000;
      const gammaRel = relActive ? lorentzGammaFromVoltage(uV) : 1.0;
      const vElectron = relActive ? relativisticVelocityFromVoltage(uV) : classicalVelocityFromVoltage(uV);
      // Exact Duane-Hunt cutoff holds identically classically and relativistically because E_kin = (gamma-1)m_e c^2 = e U_B
      const lambdaMinPm = ((CONST.h * CONST.c) / (CONST.e * uV)) * 1e12;
      const fMaxEHz = (CONST.e * uV) / CONST.h / 1e18;
      const hasCharLines = uKv > anode.eK_keV;

      const xGun = buildElectronGun({
        idPrefix: 'xray-gun',
        cathodeX: -2.55,
        axisY: 1.7,
        heaterV: 4.5 + iMa * 2.2,
        time: t,
        scale: 0.85,
      });

      const bodies: SceneBody3D[] = [
        ...buildLabStand('xr-st-l', -2.3, 0, 0.52, 0.36),
        ...buildLabStand('xr-st-r', 2.0, 0, 0.52, 0.36),
        ...xGun.bodies,
        // Authentic HOLLOW glass X-ray tube (clears electron gun and copper anode cleanly!)
        {
          id: 'xray-tube',
          kind: 'hollowCylinder',
          position: [0, 1.7, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [1.24, 6.4, 1.24],
          material: 'labGlass',
          geo: { innerRadius: 0.94 },
        },
        // 45° water-cooled copper/Mo/W anode block with rear cooling shaft
        {
          id: 'anode-block',
          kind: 'box',
          position: [1.65, 1.7, 0],
          rotation: [0, 0, -Math.PI / 4],
          scale: [1.15, 0.82, 1.0],
          material: 'brushedCopper',
        },
        {
          id: 'anode-shaft',
          kind: 'cylinder',
          position: [2.55, 1.7, 0],
          rotation: [0, 0, Math.PI / 2],
          scale: [0.22, 1.3, 0.22],
          material: 'brushedCopper',
        },
        // Focal spot on anode face
        {
          id: 'focal-spot',
          kind: 'sphere',
          position: [1.18, 1.7, 0],
          scale: [0.13, 0.13, 0.13],
          material: 'glow:lorentz',
        },
        // X-ray exit cone downward from exact focal spot (y = 1.70) down to detector surface (y = 0.18)
        {
          id: 'xray-cone',
          kind: 'cone',
          position: [1.18, 0.94, 0],
          scale: [0.58, 1.52, 0.58],
          material: 'translucent:magnetic',
        },
        // Optional Aluminium Beam-Hardening Filter Foil below tube window!
        ...(aluFilterMm > 0.05
          ? [
              {
                id: 'xray-alu-filter',
                kind: 'box' as const,
                position: [1.18, 0.34, 0] as Vec3,
                scale: [1.1, Math.max(0.04, aluFilterMm * 0.04), 0.9] as Vec3,
                material: 'brushedAlu' as const,
              },
            ]
          : []),
        // Detector flush on bench y = 0
        {
          id: 'xray-detector',
          kind: 'box',
          position: [1.18, 0.09, 0],
          scale: [1.5, 0.18, 1.1],
          material: 'bakeliteDark',
        },
      ];

      // Accelerated electrons streaming cleanly from anode aperture -> focal spot (1.18)
      for (let i = 0; i < 8; i++) {
        const phase = (t * (1.2 + uKv * 0.03) + i / 8) % 1;
        const ex = xGun.anodeExitX + phase * (1.16 - xGun.anodeExitX);
        bodies.push({
          id: `xe-${i}`,
          kind: 'sphere',
          position: [ex, 1.7, 0],
          scale: [0.09, 0.09, 0.09],
          material: 'glow:electron',
        });
      }

      // Emitted X-ray photons moving downward from focal spot (1.64) cleanly onto detector top (0.22)
      for (let i = 0; i < 6; i++) {
        const phase = (t * 1.8 + i / 6) % 1;
        const spread = (i - 2.5) * 0.14 * phase;
        bodies.push({
          id: `xph-${i}`,
          kind: 'sphere',
          position: [1.18 + spread, 1.64 - phase * 1.42, Math.sin(i * 2) * 0.18 * phase],
          scale: [0.08, 0.08, 0.08],
          material: 'glow:magnetic',
        });
      }

      // Compute continuous Kramers Bremsstrahlung + characteristic K_alpha / K_beta + Alu beam-hardening filter!
      const specPts: Array<[number, number]> = [];
      let peakMax = 1;
      const raw: Array<[number, number]> = [];
      for (let lam = 15; lam <= 180; lam += 1.0) {
        let val = 0;
        if (lam > lambdaMinPm) {
          val = iMa * 2500 * ((lam / lambdaMinPm - 1) / (lam * lam));
          if (hasCharLines) {
            const gA = Math.exp(-Math.pow((lam - anode.kAlphaPm) / 2.2, 2)) * 1.45 * iMa;
            const gB = Math.exp(-Math.pow((lam - anode.kBetaPm) / 2.0, 2)) * 0.65 * iMa;
            val += gA + gB;
          }
          // Photoelectric absorption in Aluminium scales ~ lambda^3 (filters out soft long-wavelength X-rays!)
          if (aluFilterMm > 0.01) {
            const muAlu = 0.0000018 * Math.pow(lam, 3);
            val *= Math.exp(-muAlu * aluFilterMm);
          }
        }
        if (val > peakMax) peakMax = val;
        raw.push([lam, val]);
      }
      for (const [lam, val] of raw) {
        specPts.push([lam, (val / peakMax) * 100]);
      }

      return {
        experimentId: 'q-xray',
        time: t,
        bodies,
        vectors: [
          { id: 'x-e-vel', origin: [-1.5, 2.2, 0], dir: [1, 0, 0], length: 1.8, accent: 'motion' },
        ],
        trails: [
          {
            id: 'e-beam-xray',
            points: [
              [-2.1, 1.7, 0],
              [1.18, 1.7, 0],
            ],
            accent: 'electron',
          },
        ],
        annotations: [
          ...xGun.annotations,
          { id: 'ann-x-anode', position: [1.55, 2.25, 0], title: `45°-Bremsanode (${anode.name})`, detail: 'Abgebremste Elektronen erzeugen kontinuierliches Bremsspektrum ($\\lambda_{\\min} = \\frac{hc}{e U_{\\text{B}}}$) + charakteristische $K_\\alpha$/$K_\\beta$-Linien.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 3.2, 7.6], target: [0, 1.5, 0] },
          { id: 'gun', label: 'Glühkathode', position: [-2.1, 2.2, 1.8], target: [-2.3, 1.7, 0] },
          { id: 'anode', label: 'Bremsanode', position: [1.4, 2.2, 2.2], target: [1.3, 1.6, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Elektronenstrahl', yAxis: '+y: Röntgen-Austritt', zAxis: '+z: Tiefe' },
        statusBadge: hasCharLines
          ? { label: `${anodeKey}-Linien K_α / K_β aktiv`, detail: `U_B = ${uKv.toFixed(0)} kV > ${anode.eK_keV} kV`, tone: 'ok' }
          : { label: 'Nur Bremsspektrum', detail: `K-Schale ab U_B > ${anode.eK_keV} kV`, tone: 'neutral' },
        plot: {
          title: `Röntgenspektrum (${anode.name})`,
          xLabel: 'Wellenlänge λ [pm]',
          yLabel: 'Relative Intensität [%]',
          xMin: 10,
          xMax: 180,
          yMin: 0,
          yMax: 108,
          cursorX: lambdaMinPm,
          series: [{ id: 'xray-spec', label: 'Brems- + char. Spektrum', accent: 'magnetic', points: specPts }],
        },
        readouts: [
          { label: 'Grenzwellenlänge $\\lambda_{\\min}$', value: lambdaMinPm.toFixed(1), unit: 'pm', accent: 'magnetic' },
          { label: 'Grenzfrequenz $f_{\\max}$', value: fMaxEHz.toFixed(2), unit: 'EHz', accent: 'electric' },
          { label: '$K_\\alpha / K_\\beta$-Linie', value: hasCharLines ? `${anode.kAlphaPm} / ${anode.kBetaPm}` : 'nicht angeregt', unit: hasCharLines ? 'pm' : '', accent: 'lorentz' },
          {
            label: relActive ? 'Elektronentempo ($\\gamma$)' : 'Elektronenenergie',
            value: relActive
              ? `${(vElectron / CONST.c).toFixed(3).replace('.', ',')} c (${gammaRel.toFixed(3).replace('.', ',')})`
              : uKv.toFixed(1),
            unit: relActive ? '' : 'keV',
            accent: 'electron',
          },
        ],
        causalStepIndex: hasCharLines ? 3 : 2,
        statusText: hasCharLines
          ? `$U_{\\text{B}} = ${uKv.toFixed(0)}\\,\\text{kV} > ${anode.eK_keV}\\,\\text{kV}$: Bremsspektrum ($\\lambda_{\\min} = ${lambdaMinPm.toFixed(1).replace('.', ',')}\\,\\text{pm}$) + $K_\\alpha$/$K_\\beta$ aktiv${relActive ? ` · $v_{\\text{rel}} = ${(vElectron / CONST.c).toFixed(3).replace('.', ',')}\\,c$ ($\\gamma = ${gammaRel.toFixed(3).replace('.', ',')}$)` : ''}.`
          : `Nur Bremsspektrum ($\\lambda_{\\min} = ${lambdaMinPm.toFixed(1).replace('.', ',')}\\,\\text{pm}$). Für $K_\\alpha$/$K_\\beta$ bei ${anodeKey} wird $U_{\\text{B}} > ${anode.eK_keV}\\,\\text{kV}$ benötigt.`,
        metrics: { lambdaMinPm, uKv, hasCharLines: hasCharLines ? 1 : 0, gamma: gammaRel, beta: vElectron / CONST.c },
      };
    },
  };
}

/** 3.2 Materiewellen: Elektronenbeugungsröhre (Debye-Scherrer) & Bragg-Reflexion */
export function createBraggDeBroglieRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const viewMode = str(params, 'viewMode', 'debye'); // 'debye' | 'bragg'
      const uHeater = num(params, 'heaterV', 6.3);
      const beamActive = uHeater >= 2.2;
      const uKv = num(params, 'uAccelKv', 3.6);
      const thetaDeg = num(params, 'angleDeg', 18);
      const dPm = num(params, 'latticePm', 213); // Graphit d1 = 213 pm, d2 = 123 pm
      const relActive = str(params, 'relMode', 'classical') === 'relativistic' || str(params, '__fidelity', 'ideal') === 'real';

      const uV = uKv * 1000;
      const gammaRel = relActive ? lorentzGammaFromVoltage(uV) : 1.0;
      const v = relActive ? relativisticVelocityFromVoltage(uV) : classicalVelocityFromVoltage(uV);
      const lambdaPm = deBroglieWavelength(uV, relActive) * 1e12;

      const bodies: SceneBody3D[] = [];
      const trails: Trail3D[] = [];
      const vectors: Vector3D[] = [];

      if (viewMode === 'debye') {
        const d1 = 213; // pm
        const d2 = 123; // pm
        const Lcm = 13.5;
        // Bragg 2*d*sin(theta) = lambda -> deflection angle 2*theta
        const sinT1 = Math.min(0.45, lambdaPm / (2 * d1));
        const sinT2 = Math.min(0.45, lambdaPm / (2 * d2));
        const r1Cm = Lcm * Math.tan(2 * Math.asin(sinT1));
        const r2Cm = Lcm * Math.tan(2 * Math.asin(sinT2));

        const r1Scene = Math.min(1.28, r1Cm * 0.38);
        const r2Scene = Math.min(1.78, r2Cm * 0.38);
        const bulbRInner = 2.14;
        const xRing1 = 1.2 + Math.sqrt(Math.max(0.16, bulbRInner * bulbRInner - r1Scene * r1Scene));
        const xRing2 = 1.2 + Math.sqrt(Math.max(0.16, bulbRInner * bulbRInner - r2Scene * r2Scene));

        const debGun = buildElectronGun({
          idPrefix: 'deb-gun',
          cathodeX: -3.25,
          axisY: 1.85,
          axisZ: 0,
          heaterV: uHeater,
          uAccel: uV,
          time: t,
          scale: 0.64,
        });

        bodies.push(
          ...buildLabStand('deb-st-l', -3.0, 0, 1.05, 0.36),
          ...buildLabStand('deb-st-r', 1.2, 0, 0.35, 0.44),
          ...debGun.bodies,
          // Evacuated glass neck enclosing the Electron Gun + glass rim outlines
          {
            id: 'deb-glass-neck',
            kind: 'hollowCylinder',
            position: [-2.55, 1.85, 0],
            rotation: [0, 0, Math.PI / 2],
            scale: [0.58, 2.65, 0.58],
            material: 'labGlass',
            geo: { innerRadius: 0.92 },
            layer: 'housing',
            autoFade: { focusPoint: [-3.2, 1.85, 0], nearDist: 1.5, farDist: 4.2, minOpacity: 0.14 },
          },
          {
            id: 'deb-neck-rim',
            kind: 'torus',
            position: [-1.25, 1.85, 0],
            rotation: [0, Math.PI / 2, 0],
            scale: [0.58, 0.58, 0.025],
            material: 'labGlassRim',
            castShadow: false,
            layer: 'housing',
          },
          // Machined brass holder ring + polycrystalline graphite foil (d1 = 213 pm, d2 = 123 pm)
          {
            id: 'graphite-holder',
            kind: 'apertureDisk',
            position: [-1.12, 1.85, 0],
            rotation: [0, 0, Math.PI / 2],
            scale: [0.52, 0.08, 0.52],
            material: 'brass',
            geo: { innerRadius: 0.62 },
            layer: 'apparatus',
          },
          {
            id: 'graphite-foil',
            kind: 'cylinder',
            position: [-1.12, 1.85, 0],
            rotation: [0, 0, Math.PI / 2],
            scale: [0.33, 0.03, 0.33],
            material: 'graphiteDark',
            layer: 'apparatus',
          },
          // Spherical evacuated diffraction bulb + glass rim rings (auto-fades on close-up)
          {
            id: 'tube-bulb',
            kind: 'sphere',
            position: [1.2, 1.85, 0],
            scale: [2.2, 2.2, 2.2],
            material: 'labGlass',
            castShadow: false,
            layer: 'housing',
            autoFade: { focusPoint: [-1.12, 1.85, 0], nearDist: 1.8, farDist: 4.8, minOpacity: 0.14 },
          },
          {
            id: 'tube-bulb-rim',
            kind: 'torus',
            position: [1.2, 1.85, 0],
            scale: [2.2, 2.2, 0.028],
            material: 'labGlassRim',
            castShadow: false,
            layer: 'housing',
          }
        );

        if (beamActive) {
          bodies.push(
            {
              id: 'center-dot',
              kind: 'disc',
              position: [3.26, 1.85, 0],
              rotation: [0, Math.PI / 2, 0],
              scale: [0.12, 0.12, 1],
              material: 'phosphorGlowCore',
              castShadow: false,
            },
            {
              id: 'ring-inner',
              kind: 'torus',
              position: [xRing1, 1.85, 0],
              rotation: [0, Math.PI / 2, 0],
              scale: [r1Scene, r1Scene, 0.22],
              material: 'glow:motion',
              castShadow: false,
            },
            {
              id: 'ring-outer',
              kind: 'torus',
              position: [xRing2, 1.85, 0],
              rotation: [0, Math.PI / 2, 0],
              scale: [r2Scene, r2Scene, 0.2],
              material: 'glow:forceEl',
              castShadow: false,
            }
          );

          trails.push(
            { id: 'beam-in', points: [[debGun.anodeExitX, 1.85, 0], [-1.12, 1.85, 0]], accent: 'electron' },
            { id: 'cone-top1', points: [[-1.12, 1.85, 0], [3.16, 1.85 + r1Scene, 0]], accent: 'motion' },
            { id: 'cone-bot1', points: [[-1.12, 1.85, 0], [3.16, 1.85 - r1Scene, 0]], accent: 'motion' },
            { id: 'cone-top2', points: [[-1.12, 1.85, 0], [3.16, 1.85 + r2Scene, 0]], accent: 'forceEl' },
            { id: 'cone-bot2', points: [[-1.12, 1.85, 0], [3.16, 1.85 - r2Scene, 0]], accent: 'forceEl' }
          );
        }

        const curve1: Array<[number, number]> = [];
        const curve2: Array<[number, number]> = [];
        for (let uk = 1.5; uk <= 6.5; uk += 0.25) {
          const vk = Math.sqrt((2 * CONST.e * uk * 1000) / CONST.m_e);
          const lk = (CONST.h / (CONST.m_e * vk)) * 1e12;
          curve1.push([uk, Lcm * Math.tan(2 * Math.asin(Math.min(0.45, lk / (2 * d1))))]);
          curve2.push([uk, Lcm * Math.tan(2 * Math.asin(Math.min(0.45, lk / (2 * d2))))]);
        }

        return {
          experimentId: 'q-bragg',
          time: t,
          bodies,
          vectors: [
            ...debGun.vectors,
            ...vectors,
            {
              id: 'deb-p',
              origin: [-2.15, 1.85, 0],
              dir: [1, 0, 0],
              length: 0.88,
              accent: 'electron',
              label: '\\vec{p} = \\frac{h}{\\lambda}',
              layer: 'kinematicVectors',
              formula: '\\lambda_{\\text{deBroglie}} = \\frac{h}{\\sqrt{2 m_{\\text{e}} e U_{\\text{B}}}}',
              magnitudeText: `λ = ${lambdaPm.toFixed(1).replace('.', ',')} pm`,
              description: 'Materiewellenlänge der beschleunigten Elektronen: höheres U_B verkürzt λ und verkleinert die Beugungsringe.',
            },
          ],
          trails,
          annotations: [
            ...debGun.annotations,
            { id: 'ann-deb-foil', position: [-1.12, 2.48, 0], title: 'Graphit-Folie (Polykristall)', detail: 'Beugt die Elektronenmateriewellen an den Netzebenen $d_1 = 213\\,\\text{pm}$ und $d_2 = 123\\,\\text{pm}$.', focusPresetId: 'foil' },
            { id: 'ann-deb-scr', position: [3.2, 3.15, 0], title: 'Debye-Scherrer-Ringe', detail: 'Konzentrische Fluoreszenzringe auf dem gewölbten Leuchtschirm (auch als 2D-Frontalansicht).', focusPresetId: 'screen' },
          ],
          cameraPresets: [
            { id: 'overview', label: 'Gesamt', position: [0.4, 3.4, 7.8], target: [0.1, 1.85, 0] },
            { id: 'gun', label: 'Elektronenkanone', position: [-2.6, 2.25, 2.3], target: [-3.1, 1.85, 0] },
            { id: 'foil', label: 'Graphitfolie', position: [-0.8, 2.3, 2.4], target: [-1.12, 1.85, 0] },
            { id: 'screen', label: 'Beugungsringe', position: [5.4, 2.2, 2.8], target: [3.16, 1.85, 0] },
          ],
          coordinateLegend: { xAxis: '+x: Elektronenstrahl', yAxis: '+y: Ringradius (r)', zAxis: '+z: Tiefe' },
          view2D: {
            kind: 'screenPattern',
            title: '2D-Fluoreszenzschirm (Debye-Scherrer-Ringe)',
            lambdaNm: 530,
            intensities: [],
            xRangeMm: 45,
            ringsCm: beamActive ? [r1Cm, r2Cm] : [0, 0],
          },
          plot: {
            title: 'Debye-Scherrer-Ringradien r(U_B) ∝ 1/√U_B',
            xLabel: 'Beschleunigungsspannung U_B [kV]',
            yLabel: 'Ringradius r [cm]',
            xMin: 1.5,
            xMax: 6.5,
            yMin: 0,
            yMax: 4.5,
            cursorX: uKv,
            series: [
              { id: 'r1', label: 'Innerer Ring (d₁ = 213 pm)', accent: 'motion', points: curve1 },
              { id: 'r2', label: 'Äußerer Ring (d₂ = 123 pm)', accent: 'forceEl', points: curve2 },
            ],
          },
          readouts: [
            { label: 'de-Broglie $\\lambda$', value: lambdaPm.toFixed(1).replace('.', ','), unit: 'pm', accent: 'electron' },
            { label: 'Innerer Radius $r_1$', value: beamActive ? r1Cm.toFixed(2).replace('.', ',') : '–', unit: 'cm', accent: 'motion' },
            { label: 'Äußerer Radius $r_2$', value: beamActive ? r2Cm.toFixed(2).replace('.', ',') : '–', unit: 'cm', accent: 'forceEl' },
            { label: 'Geschwindigkeit $v$', value: (v / 1e7).toFixed(2).replace('.', ','), unit: '· 10⁷ m/s', accent: 'electric' },
          ],
          causalStepIndex: !beamActive ? 0 : 2,
          statusText: !beamActive
            ? 'Heizspannung $U_{\\text{H}} < 2{,}2\\,\\text{V}$: Glühkathode zu kalt — keine thermische Elektronenemission.'
            : `Elektronenbeugungsröhre ($U_{\\text{B}} = ${uKv.toFixed(1).replace('.', ',')}\\,\\text{kV}$): $\\lambda = ${lambdaPm.toFixed(1).replace('.', ',')}\\,\\text{pm}$, $r_1 = ${r1Cm.toFixed(2).replace('.', ',')}\\,\\text{cm}$, $r_2 = ${r2Cm.toFixed(2).replace('.', ',')}\\,\\text{cm}$.`,
          metrics: { lambdaPm, r1Cm, r2Cm, uKv, uHeater, gamma: gammaRel },
        };
      }

      // Bragg Crystal Lattice mode with Goniometer turntable + collimator + rotating 2θ detector arm
      const rad = (thetaDeg * Math.PI) / 180;
      const deltaSPm = 2 * dPm * Math.sin(rad);
      const orderK = deltaSPm / Math.max(1, lambdaPm);
      const distToInt = Math.abs(orderK - Math.round(orderK));
      const constructive = Math.round(orderK) >= 1 && distToInt < 0.08;

      const dScene = (dPm / 213) * 0.95;
      bodies.push(
        { id: 'bragg-goniometer', kind: 'cylinder', position: [0, 0.14, 0], scale: [2.7, 0.28, 2.7], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'bragg-stage', kind: 'cylinder', position: [0, 0.38, 0], scale: [1.85, 0.2, 1.85], material: 'brass', layer: 'apparatus' },
        // Incident collimator barrel & 2θ GM detector barrel
        { id: 'bragg-collimator', kind: 'cylinder', position: [-3.4 * Math.cos(rad), 2.0 + 3.4 * Math.sin(rad), 0], rotation: [0, 0, Math.PI / 2 - rad], scale: [0.16, 0.95, 0.16], material: 'darkSteel', layer: 'apparatus' },
        { id: 'bragg-detector', kind: 'cylinder', position: [3.4 * Math.cos(rad), 2.0 + 3.4 * Math.sin(rad), 0], rotation: [0, 0, Math.PI / 2 + rad], scale: [0.2, 0.95, 0.2], material: constructive ? 'glow:motion' : 'brushedCopper', layer: 'apparatus' }
      );
      for (let layer = 0; layer < 3; layer++) {
        const y = 2.0 - layer * dScene;
        for (let ix = -2; ix <= 2; ix++) {
          for (let iz = -1; iz <= 1; iz++) {
            bodies.push({
              id: `atom-${layer}-${ix}-${iz}`,
              kind: 'sphere',
              position: [ix * 0.95, y, iz * 0.95],
              scale: [0.16, 0.16, 0.16],
              material: layer < 2 ? 'brushedAlu' : 'darkSteel',
            });
          }
        }
      }

      // Ray 1 hits top layer at (0, 2.0, 0), Ray 2 hits second layer at (0, 2.0 - dScene, 0)
      const len = 3.2;
      const dx = len * Math.cos(rad);
      const dy = len * Math.sin(rad);
      const rayAccent = constructive ? 'motion' : 'electric';

      trails.push(
        { id: 'bragg-in-1', points: [[-dx, 2.0 + dy, 0], [0, 2.0, 0]], accent: 'magnetic' },
        { id: 'bragg-out-1', points: [[0, 2.0, 0], [dx, 2.0 + dy, 0]], accent: rayAccent },
        { id: 'bragg-in-2', points: [[-dx, 2.0 - dScene + dy, 0], [0, 2.0 - dScene, 0]], accent: 'magnetic' },
        { id: 'bragg-out-2', points: [[0, 2.0 - dScene, 0], [dx, 2.0 - dScene + dy, 0]], accent: rayAccent }
      );

      // Bragg intensity curve I(theta)
      const braggCurve: Array<[number, number]> = [];
      for (let th = 3; th <= 45; th += 0.5) {
        const phi = (2 * Math.PI * 2 * dPm * Math.sin((th * Math.PI) / 180)) / Math.max(1, lambdaPm);
        const N = 6;
        const numSin = Math.sin((N * phi) / 2);
        const denSin = Math.sin(phi / 2);
        const val = Math.abs(denSin) < 1e-4 ? 1 : Math.pow(numSin / (N * denSin), 2);
        braggCurve.push([th, val * 100]);
      }

      return {
        experimentId: 'q-bragg',
        time: t,
        bodies,
        statusBadge: constructive
          ? { label: `Bragg-Maximum (k = ${Math.max(1, Math.round(orderK))})`, detail: `2d·sin θ ≈ ${Math.max(1, Math.round(orderK))}·λ`, tone: 'ok' }
          : { label: 'Keine konstruktive Interferenz', detail: `Δs / λ = ${orderK.toFixed(2).replace('.', ',')}`, tone: 'neutral' },
        vectors: [
          ...vectors,
          {
            id: 'bragg-kin',
            origin: [-dx * 0.72, 2.0 + dy * 0.72, 0],
            dir: [Math.cos(rad), -Math.sin(rad), 0],
            length: 0.95,
            accent: 'magnetic',
            label: '\\vec{k}_{\\text{ein}}',
            layer: 'kinematicVectors',
            formula: '2 \\cdot d \\cdot \\sin\\theta = k \\cdot \\lambda',
            magnitudeText: `θ = ${thetaDeg.toFixed(1).replace('.', ',')}°`,
            description: 'Einfallende Materie-/Röntgenwelle unter Glanzwinkel θ auf die Kristall-Netzebenen.',
          },
          {
            id: 'bragg-kout',
            origin: [dx * 0.22, 2.0 + dy * 0.22, 0],
            dir: [Math.cos(rad), Math.sin(rad), 0],
            length: 0.95,
            accent: rayAccent,
            label: '\\vec{k}_{\\text{ref}}',
            layer: 'kinematicVectors',
            formula: '\\Delta s = 2 d \\sin\\theta',
            magnitudeText: `Δs = ${deltaSPm.toFixed(1).replace('.', ',')} pm`,
            description: constructive
              ? 'Konstruktive Interferenz: Gangunterschied Δs ist ganzzahliges Vielfaches von λ!'
              : 'Destruktive Überlagerung: Gangunterschied passt nicht zur Bragg-Bedingung.',
          },
        ],
        trails,
        annotations: [
          { id: 'ann-bragg-lat', position: [0, 2.35, 0], title: `Netzebenen ($d = ${dPm}\\,\\text{pm}$)`, detail: 'Die untere Welle legt den Umweg $\\Delta s = 2 d \\sin\\theta$ zusätzlich zurück.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.6, 3.6, 7.2], target: [0, 1.6, 0] },
          { id: 'lattice', label: 'Kristallgitter', position: [0, 2.2, 3.6], target: [0, 1.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Netzebene', yAxis: '+y: Ebenenabstand (d)', zAxis: '+z: Tiefe' },
        plot: {
          title: 'Bragg-Reflexion: 2·d·sin(θ) = k·λ',
          xLabel: 'Glanzwinkel θ [°]',
          yLabel: 'Reflexionsintensität [%]',
          xMin: 3,
          xMax: 45,
          yMin: 0,
          yMax: 108,
          cursorX: thetaDeg,
          series: [{ id: 'bragg-i', label: 'I(θ) Kristallgitter', accent: rayAccent, points: braggCurve }],
        },
        readouts: [
          { label: 'Gangunterschied Δs', value: deltaSPm.toFixed(1), unit: 'pm', accent: 'electric' },
          { label: 'Wellenlänge λ', value: lambdaPm.toFixed(1), unit: 'pm', accent: 'magnetic' },
          { label: 'Ordnung Δs / λ', value: orderK.toFixed(2), unit: '', accent: constructive ? 'motion' : 'neutral' },
          { label: 'Interferenz', value: constructive ? `Maximum (k=${Math.round(orderK)})` : 'Auslöschung', unit: '', accent: constructive ? 'motion' : 'lorentz' },
        ],
        causalStepIndex: constructive ? 3 : 1,
        statusText: constructive
          ? `Bragg-Bedingung erfüllt! 2·d·sin(${thetaDeg.toFixed(1)}°) = ${deltaSPm.toFixed(1)} pm ≈ ${Math.round(orderK)}·λ → konstruktive Interferenz.`
          : `Gangunterschied Δs = ${deltaSPm.toFixed(1)} pm ≠ k·λ (${lambdaPm.toFixed(1)} pm). Verändere Glanzwinkel θ bis Δs/λ ganzzahlig ist.`,
        metrics: { lambdaPm, deltaSPm, orderK, constructive: constructive ? 1 : 0, gamma: gammaRel },
      };
    },
  };
}

/** 3.3 Quanten-Doppelspalt (Einzelteilchen Monte-Carlo P ∝ |ψ(x)|²) */
export function createQuantumDoubleSlitRuntime(): ExperimentRuntime {
  let t = 0;
  let rngState = 1337;
  const BINS = 64;
  let bins = new Array<number>(BINS).fill(0);
  let hits: Array<{ z: number; y: number }> = [];
  let totalHits = 0;
  let spawnAcc = 0;
  let lastKey = '';

  const rand = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 0xffffffff;
  };

  const probDensity = (zNorm: number, dUm: number, lambdaNm: number, whichWay: boolean): number => {
    const bUm = Math.max(1.8, dUm * 0.22);
    const sinA = zNorm * 0.085;
    const beta = (Math.PI * bUm * 1e-6 * sinA) / (lambdaNm * 1e-9);
    const sinc = Math.abs(beta) < 1e-5 ? 1 : Math.sin(beta) / beta;
    if (whichWay) {
      // Classical particle sum of two Gaussian/single-slit distributions without interference
      const s1 = Math.exp(-Math.pow((zNorm - 0.16) * 2.4, 2));
      const s2 = Math.exp(-Math.pow((zNorm + 0.16) * 2.4, 2));
      return 0.5 * (s1 + s2);
    }
    const alpha = (Math.PI * dUm * 1e-6 * sinA) / (lambdaNm * 1e-9);
    return Math.pow(Math.cos(alpha) * sinc, 2);
  };

  return {
    reset() {
      t = 0;
      rngState = 1337;
      bins = new Array<number>(BINS).fill(0);
      hits = [];
      totalHits = 0;
      spawnAcc = 0;
    },
    step(dt, params) {
      t += dt;
      const dUm = num(params, 'slitDistUm', 16);
      const lambdaNm = num(params, 'wavelengthNm', 520);
      const rate = num(params, 'rate', 14);
      const whichWay = bool(params, 'whichWay', false);

      const key = `${dUm}|${lambdaNm}|${whichWay}`;
      if (key !== lastKey) {
        lastKey = key;
        bins = new Array<number>(BINS).fill(0);
        hits = [];
        totalHits = 0;
      }

      spawnAcc += dt * rate;
      while (spawnAcc >= 1) {
        spawnAcc -= 1;
        // Rejection sampling on zNorm in [-1, 1]
        for (let attempt = 0; attempt < 25; attempt++) {
          const zNorm = rand() * 2 - 1;
          const p = probDensity(zNorm, dUm, lambdaNm, whichWay);
          if (rand() <= p) {
            const idx = Math.min(BINS - 1, Math.max(0, Math.floor(((zNorm + 1) / 2) * BINS)));
            bins[idx] += 1;
            totalHits += 1;
            if (hits.length < 180) {
              hits.push({ z: zNorm * 2.8, y: 0.7 + rand() * 1.9 });
            } else {
              hits[totalHits % 180] = { z: zNorm * 2.8, y: 0.7 + rand() * 1.9 };
            }
            break;
          }
        }
      }
    },
    snapshot(params) {
      const dUm = num(params, 'slitDistUm', 16);
      const lambdaNm = num(params, 'wavelengthNm', 520);
      const whichWay = bool(params, 'whichWay', false);

      const bodies: SceneBody3D[] = [
        // Precision optical darkroom rail & stands flush at y = 0
        { id: 'qds-rail', kind: 'box', position: [-0.2, 0.08, 0], scale: [9.0, 0.16, 1.2], material: 'bakeliteDark', layer: 'apparatus' },
        ...buildLabStand('qds-em-st', -4.1, 0, 1.4, 0.28),
        ...buildLabStand('qds-att-st', -2.7, 0, 1.1, 0.22),
        ...buildLabStand('qds-sl-st', -1.0, 0, 0.44, 0.28),
        ...buildLabStand('qds-sc-st', 3.6, 0, 0.36, 0.32),
        // Single-quantum attenuated source + neutral-density filter wheel
        { id: 'q-emitter', kind: 'cylinder', position: [-4.1, 1.65, 0], rotation: [0, 0, Math.PI / 2], scale: [0.24, 1.15, 0.24], material: 'darkSteel', layer: 'apparatus' },
        { id: 'q-em-nozzle', kind: 'cylinder', position: [-3.48, 1.65, 0], rotation: [0, 0, Math.PI / 2], scale: [0.13, 0.2, 0.13], material: 'brass', layer: 'apparatus' },
        { id: 'q-atten-wheel', kind: 'cylinder', position: [-2.7, 1.65, 0], rotation: [0, 0, Math.PI / 2], scale: [0.46, 0.07, 0.46], material: 'labGlass', layer: 'housing' },
        { id: 'q-atten-rim', kind: 'torus', position: [-2.7, 1.65, 0], rotation: [0, Math.PI / 2, 0], scale: [0.48, 0.48, 0.04], material: 'brass', layer: 'apparatus' },
        // Double slit precision mask in brushed aluminum frame
        { id: 'slit-frame-t', kind: 'box', position: [-1.0, 2.9, 0], scale: [0.18, 0.14, 5.4], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'slit-frame-b', kind: 'box', position: [-1.0, 0.42, 0], scale: [0.18, 0.14, 5.4], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'slit-top', kind: 'box', position: [-1.0, 1.65, 1.6], scale: [0.12, 2.38, 2.2], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'slit-mid', kind: 'box', position: [-1.0, 1.65, 0], scale: [0.12, 2.38, 0.45], material: 'matteObsidian', layer: 'apparatus' },
        { id: 'slit-bot', kind: 'box', position: [-1.0, 1.65, -1.6], scale: [0.12, 2.38, 2.2], material: 'matteObsidian', layer: 'apparatus' },
        // High-sensitivity CCD/Phosphor detector screen with brushed aluminum bezel
        { id: 'q-screen-frame', kind: 'box', position: [3.66, 1.65, 0], scale: [0.1, 2.82, 6.42], material: 'brushedAlu', layer: 'apparatus' },
        { id: 'q-screen', kind: 'box', position: [3.6, 1.65, 0], scale: [0.14, 2.6, 6.2], material: 'matteObsidian', layer: 'measuring' },
      ];

      // Optional which-way detector coil at upper slit
      if (whichWay) {
        bodies.push({
          id: 'which-way-sensor',
          kind: 'torus',
          position: [-0.85, 1.65, 0.42],
          rotation: [0, Math.PI / 2, 0],
          scale: [0.28, 0.28, 0.28],
          material: 'glow:lorentz',
        });
      }

      // Single flying quantum in flight
      const flight = (t * 1.4) % 1;
      bodies.push({
        id: 'flying-quantum',
        kind: 'sphere',
        position: [-3.5 + flight * 7.0, 1.65, whichWay ? 0.35 : Math.sin(flight * Math.PI * 2) * 0.22],
        scale: [0.12, 0.12, 0.12],
        material: 'glow:electric',
        spectralNm: lambdaNm,
      });

      // Accumulated individual hit dots on detector screen
      hits.forEach((h, i) => {
        bodies.push({
          id: `hit-${i}`,
          kind: 'sphere',
          position: [3.5, h.y, h.z],
          scale: [0.055, 0.055, 0.055],
          material: 'glow:electric',
          spectralNm: lambdaNm,
        });
      });

      const maxBin = Math.max(1, ...bins);
      const histPts: Array<[number, number]> = [];
      const theoryPts: Array<[number, number]> = [];
      for (let i = 0; i < BINS; i++) {
        const zNorm = ((i + 0.5) / BINS) * 2 - 1;
        histPts.push([zNorm * 3.0, (bins[i] / maxBin) * 100]);
        theoryPts.push([zNorm * 3.0, probDensity(zNorm, dUm, lambdaNm, whichWay) * 100]);
      }

      return {
        experimentId: 'q-doubleslit',
        time: t,
        bodies,
        vectors: [
          {
            id: 'qds-p',
            origin: [-3.2, 1.65, 0],
            dir: [1, 0, 0],
            length: 1.05,
            accent: 'motion',
            label: '\\vec{p} = \\frac{h}{\\lambda}',
            layer: 'kinematicVectors',
            formula: 'P(x) \\propto |\\psi_1(x) + \\psi_2(x)|^2',
            magnitudeText: `λ = ${lambdaNm.toFixed(0)} nm`,
            description: 'Einzelquanten treffen lokalisiert auf, doch ihre Auftreffwahrscheinlichkeit folgt dem Wellen-Interferenzmuster.',
          },
        ],
        trails: [],
        annotations: [
          { id: 'ann-qds-slit', position: [-1.0, 3.0, 0], title: 'Doppelspalt ($d$)', detail: whichWay ? 'Welcher-Weg-Detektor misst den Spalt → Interferenz verschwindet sofort!' : 'Ohne Welcher-Weg-Information interferiert jedes einzelne Quant mit sich selbst.' },
          { id: 'ann-qds-scr', position: [3.6, 3.1, 0], title: `Detektorschirm ($N = ${totalHits}$)`, detail: 'Punktuelle Einzel-Treffer bauen statistisch $|\\psi(x)|^2$ auf.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.6, 3.8, 8.2], target: [0, 1.6, 0] },
          { id: 'screen', label: 'Detektorschirm', position: [0.4, 2.0, 4.4], target: [3.5, 1.65, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Flugrichtung', yAxis: '+y: Schirmhöhe', zAxis: '+z: Interferenzachse' },
        view2D: {
          kind: 'screenPattern',
          title: whichWay ? '2D-Detektorschirm: Welcher-Weg (kein Muster)' : `2D-Detektorschirm: Einzelquanten-Muster (N = ${totalHits})`,
          lambdaNm,
          intensities: bins.map((b) => (totalHits > 20 ? b / maxBin : 0)),
          xRangeMm: 30,
          subtitle: whichWay ? 'Klassische Summe zweier Einzelspalte (K = 1, V = 0)' : `N = ${totalHits} Einzelquanten bauen |ψ(x)|² statistisch auf`,
        },
        plot: {
          title: whichWay ? 'Welcher-Weg bekannt: keine Interferenz' : 'Statistischer Aufbau von P(x) ∝ |ψ(x)|²',
          xLabel: 'Schirmposition x [cm]',
          yLabel: 'Treffer / |ψ|² [%]',
          xMin: -3,
          xMax: 3,
          yMin: 0,
          yMax: 108,
          series: [
            { id: 'theory', label: whichWay ? 'Klassische Summe' : '|ψ(x)|² Theorie', accent: 'magnetic', points: theoryPts },
            { id: 'hits', label: `Messpunkte (N=${totalHits})`, accent: 'electric', points: histPts },
          ],
        },
        readouts: [
          { label: 'Detektierte Quanten N', value: `${totalHits}`, unit: '', accent: 'electric' },
          { label: 'Welcher-Weg-Info', value: whichWay ? 'AKTIV' : 'AUS', unit: '', accent: whichWay ? 'lorentz' : 'motion' },
          { label: 'Wellenlänge λ', value: lambdaNm.toFixed(0), unit: 'nm', accent: 'magnetic' },
          { label: 'Komplementarität', value: whichWay ? 'K = 1, V = 0' : 'K = 0, V = 1', unit: '', accent: 'forceEl' },
        ],
        causalStepIndex: whichWay ? 3 : totalHits > 30 ? 2 : 1,
        statusText: whichWay
          ? 'Welcher-Weg-Detektor aktiv: Die Interferenz verschwindet sofort (Komplementaritätsprinzip K² + V² ≤ 1).'
          : `Einzelne Quanten treffen punktuell auf (N = ${totalHits}) — statistisch entsteht das Interferenzmuster |ψ(x)|².`,
        metrics: { totalHits, whichWay: whichWay ? 1 : 0 },
      };
    },
  };
}

/** 3.3 Mach-Zehnder-Interferometer (Delayed Choice) & Heisenberg-Unbestimmtheitsspalt */
export function createMachZehnderHeisenbergRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const setupMode = str(params, 'setupMode', 'machZehnder'); // 'machZehnder' | 'heisenberg'
      const bs2Inserted = bool(params, 'bs2Inserted', true);
      const pathDetector = bool(params, 'pathDetector', false);
      const phaseDeg = num(params, 'phaseShiftDeg', 0);
      const slitWidthUm = num(params, 'slitWidthUm', 5);

      if (setupMode === 'heisenberg') {
        const lambdaNm = 532;
        const pPhoton = CONST.h / (lambdaNm * 1e-9);
        const dxM = slitWidthUm * 1e-6;
        const sinAlpha = Math.min(0.95, (lambdaNm * 1e-9) / dxM);
        const dpMin = CONST.h / (4 * Math.PI * dxM);
        const dpActual = pPhoton * sinAlpha; // = h / dx = 4*pi * dpMin
        const spreadZ = Math.min(2.8, sinAlpha * 10);

        const gapScene = Math.max(0.08, (slitWidthUm / 20) * 1.1);
        const bodies: SceneBody3D[] = [
          // Optical breadboard table & stands flush at y = 0
          { id: 'h-table', kind: 'box', position: [0, 0.08, 0], scale: [9.4, 0.16, 6.8], material: 'bakeliteDark', layer: 'apparatus' },
          ...buildLabStand('h-las-st', -4.0, 0, 1.32, 0.34),
          ...buildLabStand('h-jaw-st-t', -1.0, gapScene + 1.1, 0.42, 0.28),
          ...buildLabStand('h-jaw-st-b', -1.0, -(gapScene + 1.1), 0.42, 0.28),
          { id: 'h-scr-base', kind: 'box', position: [3.6, 0.24, 0], scale: [0.46, 0.18, 6.2], material: 'darkSteel', layer: 'apparatus' },
          { id: 'h-laser', kind: 'cylinder', position: [-4.0, 1.5, 0], rotation: [0, 0, Math.PI / 2], scale: [0.22, 1.0, 0.22], material: 'darkSteel', layer: 'apparatus' },
          { id: 'jaw-top', kind: 'box', position: [-1.0, 1.5, gapScene + 1.1], scale: [0.16, 2.2, 2.1], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'jaw-bot', kind: 'box', position: [-1.0, 1.5, -(gapScene + 1.1)], scale: [0.16, 2.2, 2.1], material: 'brushedAlu', layer: 'apparatus' },
          { id: 'h-screen', kind: 'box', position: [3.6, 1.5, 0], scale: [0.14, 2.4, 6.2], material: 'matteObsidian', layer: 'apparatus' },
          {
            id: 'h-spot',
            kind: 'box',
            position: [3.48, 1.5, 0],
            scale: [0.06, 1.6, Math.max(0.18, spreadZ * 1.4)],
            material: 'glow:motion',
            spectralNm: lambdaNm,
            layer: 'measuring',
          },
        ];

        const distPts: Array<[number, number]> = [];
        for (let z = -3; z <= 3; z += 0.08) {
          const beta = (Math.PI * z) / Math.max(0.2, spreadZ);
          const sinc = Math.abs(beta) < 1e-4 ? 1 : Math.sin(beta) / beta;
          distPts.push([z, sinc * sinc * 100]);
        }

        return {
          experimentId: 'q-machzehnder',
          time: t,
          bodies,
          vectors: [
            {
              id: 'dp-up',
              origin: [-0.8, 1.5, 0],
              dir: [0.9, 0, spreadZ * 0.25],
              length: 2.2,
              accent: 'lorentz',
              label: '+\\Delta p_x',
              layer: 'kinematicVectors',
              formula: '\\Delta x \\cdot \\Delta p_x \\ge \\frac{h}{4\\pi}',
              magnitudeText: `Δx = ${slitWidthUm.toFixed(1).replace('.', ',')} µm`,
              description: 'Je enger der Spalt (kleines Δx), desto breiter streut der Querimpuls Δp_x unvermeidlich auf!',
            },
            {
              id: 'dp-dn',
              origin: [-0.8, 1.5, 0],
              dir: [0.9, 0, -spreadZ * 0.25],
              length: 2.2,
              accent: 'lorentz',
              label: '-\\Delta p_x',
              layer: 'kinematicVectors',
              formula: '\\Delta p_x \\ge \\frac{h}{4\\pi \\Delta x}',
              description: 'Symmetrische Impulsaufweitung nach der Heisenbergschen Unbestimmtheitsrelation.',
            },
          ],
          trails: [
            { id: 'h-in', points: [[-3.5, 1.5, 0], [-1.0, 1.5, 0]], accent: 'motion', spectralNm: lambdaNm },
            { id: 'h-top', points: [[-1.0, 1.5, 0], [3.5, 1.5, spreadZ]], accent: 'motion', spectralNm: lambdaNm },
            { id: 'h-bot', points: [[-1.0, 1.5, 0], [3.5, 1.5, -spreadZ]], accent: 'motion', spectralNm: lambdaNm },
          ],
          cameraPresets: [
            { id: 'overview', label: 'Gesamt', position: [0.5, 4.4, 7.6], target: [0.2, 1.5, 0] },
            { id: 'slit', label: 'Spalt (Δx)', position: [-0.4, 3.0, 3.2], target: [-1.0, 1.5, 0] },
          ],
          coordinateLegend: { xAxis: '+x: Strahlrichtung', yAxis: '+y: Höhe', zAxis: '+z: Spaltbreite (Δx)' },
          plot: {
            title: 'Heisenberg-Unbestimmtheit: Δx · Δp_x ≥ h / (4π)',
            xLabel: 'Impulsstreuung / Schirmposition [cm]',
            yLabel: 'Intensität |ψ|² [%]',
            xMin: -3,
            xMax: 3,
            yMin: 0,
            yMax: 108,
            series: [{ id: 'heis', label: 'Beugungsverteilung Δp_x', accent: 'motion', points: distPts }],
          },
          readouts: [
            { label: 'Ortsunschärfe $\\Delta x$', value: slitWidthUm.toFixed(1), unit: 'µm', accent: 'electric' },
            { label: 'Impulsstreuung $\\Delta p_x$', value: (dpActual * 1e28).toFixed(2), unit: '·10⁻²⁸ Ns', accent: 'lorentz' },
            { label: 'Produkt $\\Delta x \\cdot \\Delta p_x$', value: ((dxM * dpActual) / CONST.hbar).toFixed(2), unit: '·ħ (≥ 0,5)', accent: 'motion' },
            { label: 'Min. $\\Delta p_{\\min} = \\frac{h}{4\\pi\\Delta x}$', value: (dpMin * 1e28).toFixed(2), unit: '·10⁻²⁸ Ns', accent: 'magnetic' },
          ],
          causalStepIndex: slitWidthUm < 4 ? 3 : 2,
          statusText: `Spalt verkleinern (Δx = ${slitWidthUm.toFixed(1)} µm) → Impulsunschärfe Δp_x weitet sich reziprok auf!`,
          metrics: { slitWidthUm, spreadZ, productRatio: (dxM * dpActual) / CONST.hbar },
        };
      }

      // Mach-Zehnder / Delayed-Choice / Quantum Eraser mode!
      const phi = (phaseDeg * Math.PI) / 180;
      const quantumEraser = bool(params, 'quantumEraser', false);
      const interfere = bs2Inserted && (!pathDetector || quantumEraser);
      const pD1 = interfere ? Math.pow(Math.cos(phi / 2), 2) : 0.5;
      const pD2 = interfere ? Math.pow(Math.sin(phi / 2), 2) : 0.5;

      const bodies: SceneBody3D[] = [
        // Precision optical breadboard table & stands supporting every mirror, beam splitter & detector flush at y = 0!
        { id: 'mz-table', kind: 'box', position: [0.1, 0.08, -0.8], scale: [9.4, 0.16, 6.8], material: 'bakeliteDark', layer: 'apparatus' },
        ...buildLabStand('mz-st-src', -3.8, 1.6, 1.1, 0.28),
        ...buildLabStand('mz-st-bs1', -1.8, 1.6, 0.72, 0.26),
        ...buildLabStand('mz-st-m1', -1.8, -1.6, 0.72, 0.26),
        ...buildLabStand('mz-st-m2', 1.8, 1.6, 0.72, 0.26),
        ...buildLabStand('mz-st-ph', 0, -1.6, 0.76, 0.24),
        ...buildLabStand('mz-st-d1', 3.7, -1.6, 0.82, 0.28),
        ...buildLabStand('mz-st-d2', 1.8, -3.5, 0.82, 0.28),
        // Source
        { id: 'mz-src', kind: 'cylinder', position: [-3.8, 1.3, 1.6], rotation: [0, 0, Math.PI / 2], scale: [0.22, 0.9, 0.22], material: 'darkSteel', layer: 'apparatus' },
        // BS1 at (-1.8, 1.3, 1.6): normal (-0.707, 0, -0.707) reflects +x -> -z cleanly!
        { id: 'bs1', kind: 'box', position: [-1.8, 1.3, 1.6], rotation: [0, -Math.PI / 4, 0], scale: [0.08, 1.2, 1.1], material: 'labGlass', layer: 'housing' },
        // Mirror M1 at (-1.8, 1.3, -1.6): reflects -z -> +x cleanly!
        { id: 'm1', kind: 'box', position: [-1.8, 1.3, -1.6], rotation: [0, -Math.PI / 4, 0], scale: [0.12, 1.2, 1.2], material: 'brushedAlu', layer: 'apparatus' },
        // Mirror M2 at (1.8, 1.3, 1.6): reflects +x -> -z cleanly!
        { id: 'm2', kind: 'box', position: [1.8, 1.3, 1.6], rotation: [0, -Math.PI / 4, 0], scale: [0.12, 1.2, 1.2], material: 'brushedAlu', layer: 'apparatus' },
        // Phase plate in upper arm
        { id: 'phase-plate', kind: 'box', position: [0, 1.3, -1.6], scale: [0.22, 1.1, 0.8], material: 'dielectricGlass', layer: 'housing' },
        // Detector D1 (right)
        { id: 'det-d1', kind: 'box', position: [3.7, 1.3, -1.6], scale: [0.45, 1.0, 0.9], material: pD1 > 0.7 ? 'glow:motion' : 'darkSteel', layer: 'apparatus' },
        // Detector D2 (top/back)
        { id: 'det-d2', kind: 'box', position: [1.8, 1.3, -3.5], scale: [0.9, 1.0, 0.45], material: pD2 > 0.7 ? 'glow:electric' : 'darkSteel', layer: 'apparatus' },
      ];

      if (bs2Inserted) {
        bodies.push(
          ...buildLabStand('mz-st-bs2', 1.8, -1.6, 0.72, 0.26),
          {
            id: 'bs2',
            kind: 'box',
            position: [1.8, 1.3, -1.6],
            rotation: [0, -Math.PI / 4, 0],
            scale: [0.08, 1.2, 1.1],
            material: 'labGlass',
            layer: 'housing',
          }
        );
      }
      if (pathDetector) {
        bodies.push(
          ...buildLabStand('mz-st-pd', 0.0, 1.6, 0.72, 0.24),
          {
            id: 'mz-path-det',
            kind: 'box',
            position: [0.0, 1.3, 1.6],
            scale: [0.4, 1.1, 0.65],
            material: 'glow:lorentz',
          }
        );
      }
      if (quantumEraser && pathDetector) {
        bodies.push(
          ...buildLabStand('mz-st-qe', 1.8, -0.35, 0.72, 0.22),
          {
            id: 'mz-eraser',
            kind: 'box',
            position: [1.8, 1.3, -0.35],
            rotation: [0, 0, Math.PI / 4],
            scale: [0.65, 0.9, 0.08],
            material: 'glow:motion',
            layer: 'measuring',
          }
        );
      }

      // Single photon pulse traveling through both arms simultaneously (when interfering) or marked path
      const phasePulse = (t * 0.9) % 1;
      const pArm1: Vec3 =
        phasePulse < 0.5
          ? [-1.8, 1.3, 1.6 - phasePulse * 2 * 3.2]
          : [-1.8 + (phasePulse - 0.5) * 2 * 3.6, 1.3, -1.6];
      const pArm2: Vec3 =
        phasePulse < 0.5
          ? [-1.8 + phasePulse * 2 * 3.6, 1.3, 1.6]
          : [1.8, 1.3, 1.6 - (phasePulse - 0.5) * 2 * 3.2];

      bodies.push({ id: 'ph-arm1', kind: 'sphere', position: pArm1, scale: [0.13, 0.13, 0.13], material: 'glow:magnetic' });
      if (!pathDetector || quantumEraser) {
        bodies.push({ id: 'ph-arm2', kind: 'sphere', position: pArm2, scale: [0.13, 0.13, 0.13], material: 'glow:magnetic' });
      }

      return {
        experimentId: 'q-machzehnder',
        time: t,
        bodies,
        vectors: [
          {
            id: 'mz-k-in',
            origin: [-3.2, 1.3, 1.6],
            dir: [1, 0, 0],
            length: 0.9,
            accent: 'electric',
            label: '\\vec{k}_0',
            layer: 'kinematicVectors',
            formula: 'P(D_1) = \\cos^2(\\Delta\\varphi / 2)',
            magnitudeText: `P(D1) = ${(pD1 * 100).toFixed(0)} %`,
            description: 'Einzelphoton trifft auf den 50:50-Strahlteiler BS1 und geht in eine Superposition beider Pfade.',
          },
        ],
        trails: [
          { id: 'mz-in', points: [[-3.3, 1.3, 1.6], [-1.8, 1.3, 1.6]], accent: 'electric' },
          { id: 'mz-a1', points: [[-1.8, 1.3, 1.6], [-1.8, 1.3, -1.6], [1.8, 1.3, -1.6]], accent: 'magnetic' },
          { id: 'mz-a2', points: [[-1.8, 1.3, 1.6], [1.8, 1.3, 1.6], [1.8, 1.3, -1.6]], accent: pathDetector ? 'lorentz' : 'magnetic' },
          { id: 'mz-out1', points: [[1.8, 1.3, -1.6], [3.5, 1.3, -1.6]], accent: 'motion' },
          { id: 'mz-out2', points: [[1.8, 1.3, -1.6], [1.8, 1.3, -3.3]], accent: 'electric' },
        ],
        annotations: [
          { id: 'ann-mz-bs1', position: [-1.8, 2.15, 1.6], title: 'Strahlteiler BS1', detail: 'Teilt die Wahrscheinlichkeitsamplitude 50:50 auf beide Interferometer-Arme auf.' },
          { id: 'ann-mz-bs2', position: [1.8, 2.15, -1.6], title: bs2Inserted ? 'Strahlteiler BS2 (aktiv)' : 'BS2 entfernt (Delayed Choice)', detail: bs2Inserted ? 'Rekombiniert beide Pfade zu konstruktiver/destruktiver Interferenz.' : 'Ohne BS2 bleibt die Weg-Information erhalten → 50/50 ohne Interferenz.' },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.4, 6.2, 6.4], target: [0, 1.2, 0] },
          { id: 'top', label: 'Draufsicht', position: [0, 8.2, 0.01], target: [0, 1.2, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Arm 2 → D1', yAxis: '+y: Höhe', zAxis: '−z: Arm 1 → D2' },
        view2D: {
          kind: 'rayOptics',
          title: '2D-Mach-Zehnder-Interferometer (Strahlteiler, Spiegel & Detektoren)',
          variant: 'machZehnder',
          machZehnder: {
            whichWay: !interfere,
            phaseShiftDeg: phaseDeg,
            pD1,
            pD2,
            photonPhase: (t * 0.9) % 1,
          },
        },
        plot: {
          title: 'Detektor-Wahrscheinlichkeiten (Koinzidenz)',
          xLabel: 'Detektor',
          yLabel: 'P [%]',
          xMin: 0,
          xMax: 2,
          yMin: 0,
          yMax: 100,
          series: [],
          bars: [
            { label: 'Detektor D1', value: pD1 * 100, max: 100, accent: 'motion' },
            { label: 'Detektor D2', value: pD2 * 100, max: 100, accent: 'electric' },
          ],
        },
        readouts: [
          { label: 'P(Detektor D1)', value: (pD1 * 100).toFixed(1), unit: '%', accent: 'motion' },
          { label: 'P(Detektor D2)', value: (pD2 * 100).toFixed(1), unit: '%', accent: 'electric' },
          { label: '2. Strahlteiler BS2', value: bs2Inserted ? 'IM STRAHL' : 'ENTFERNT', unit: '', accent: 'magnetic' },
          { label: 'Interferenz', value: interfere ? 'KONSTRUKTIV/DESTR.' : 'KEINE (50/50)', unit: '', accent: interfere ? 'forceEl' : 'lorentz' },
        ],
        causalStepIndex: interfere ? 2 : 3,
        statusText: interfere
          ? `Interferenz aktiv (Δφ = ${phaseDeg.toFixed(0)}°): P(D1) = ${(pD1 * 100).toFixed(0)} %, P(D2) = ${(pD2 * 100).toFixed(0)} %.`
          : !bs2Inserted
            ? 'Delayed-Choice: BS2 entfernt → Welcher-Weg eindeutig messbar, Interferenz weg (50 % / 50 %).'
            : 'Welcher-Weg-Detektor im unteren Arm aktiv → Interferenz an BS2 zerstört (50 % / 50 %).',
        metrics: { pD1, pD2, interfere: interfere ? 1 : 0 },
      };
    },
  };
}

/** 3.1 Compton-Effekt (Elastischer Röntgenphoton-Elektron-Stoß: Δλ = (h / (m_e·c))·(1 − cos θ)!) */
export function createComptonRuntime(): ExperimentRuntime {
  let t = 0;

  return {
    reset() {
      t = 0;
    },
    step(dt) {
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const lambdaInPm = num(params, 'lambdaPm', 71.1); // Mo K-alpha X-ray default (71.1 pm)
      const thetaDeg = num(params, 'thetaDeg', 90);
      const thetaRad = (thetaDeg * Math.PI) / 180;

      // Exact Compton wavelength λ_C = h / (m_e * c) ≈ 2.42631 pm
      const lambdaCPm = (CONST.h / (CONST.m_e * CONST.c)) * 1e12;
      const deltaLambdaPm = lambdaCPm * (1 - Math.cos(thetaRad));
      const lambdaOutPm = lambdaInPm + deltaLambdaPm;

      const eInKeV = ((CONST.h * CONST.c) / (lambdaInPm * 1e-12)) / (CONST.e * 1000);
      const eOutKeV = ((CONST.h * CONST.c) / (lambdaOutPm * 1e-12)) / (CONST.e * 1000);
      const eKinElecKeV = Math.max(0, eInKeV - eOutKeV);

      // Recoil electron angle φ from exact relativistic momentum conservation: cot(φ) = (1 + E_in/(m_e c²)) * tan(θ/2)
      const alphaRel = eInKeV / 511.0;
      const phiRad =
        thetaDeg < 0.5
          ? Math.PI / 2
          : Math.atan2(1, (1 + alphaRel) * Math.tan(thetaRad / 2));
      const phiDeg = (phiRad * 180) / Math.PI;

      const cycle = (t * 0.65) % 1;
      const cy = 1.65;

      // Animated wavy incoming X-ray wavepacket (cycle 0..0.48) and outgoing photon + electron (0.48..1.0)
      const inWavePts: Vec3[] = [];
      for (let i = 0; i <= 36; i++) {
        const u = i / 36;
        const x = -4.2 + u * 4.2;
        const amp = Math.sin(u * Math.PI) * 0.14;
        inWavePts.push([x, cy + Math.sin(u * 28 - t * 14) * amp, 0]);
      }

      const outLen = 3.6;
      const outWavePts: Vec3[] = [];
      const freqStretch = lambdaInPm / Math.max(10, lambdaOutPm);
      for (let i = 0; i <= 36; i++) {
        const u = i / 36;
        const dist = u * outLen;
        const perp = Math.sin(u * 26 * freqStretch - t * 14) * 0.16 * Math.sin(u * Math.PI);
        outWavePts.push([
          dist * Math.cos(thetaRad) - perp * Math.sin(thetaRad),
          cy + dist * Math.sin(thetaRad) + perp * Math.cos(thetaRad),
          0,
        ]);
      }

      const eRecoilLen = 3.2;
      const exEnd = eRecoilLen * Math.cos(phiRad);
      const eyEnd = cy - eRecoilLen * Math.sin(phiRad);

      const pFrac = cycle < 0.48 ? cycle / 0.48 : (cycle - 0.48) / 0.52;
      const bodies: SceneBody3D[] = [
        // Precision goniometer rotary table flush at y = 0
        { id: 'cmp-base', kind: 'cylinder', position: [0, 0.08, 0], scale: [3.2, 0.16, 3.2], material: 'bakeliteDark', layer: 'apparatus' },
        { id: 'cmp-scale', kind: 'ring', position: [0, 0.17, 0], rotation: [-Math.PI / 2, 0, 0], scale: [3.0, 3.0, 1], material: 'brass', layer: 'measuring' },
        // X-ray collimator source on left
        ...buildLabStand('cmp-src-st', -4.2, 0, cy - 0.2, 0.3),
        { id: 'cmp-collimator', kind: 'cylinder', position: [-4.2, cy, 0], rotation: [0, 0, Math.PI / 2], scale: [0.24, 1.0, 0.24], material: 'darkSteel', layer: 'apparatus' },
        // Graphite scatter target cylinder at origin (auto-fades to show target electron!)
        {
          id: 'cmp-graphite',
          kind: 'cylinder',
          position: [0, cy, 0],
          scale: [0.34, 0.9, 0.34],
          material: 'graphiteDark',
          layer: 'housing',
          autoFade: { focusPoint: [0, cy, 0], nearDist: 1.5, farDist: 4.5, minOpacity: 0.16 },
        },
        // Rotatable X-ray detector spectrometer positioned at scattering angle θ
        {
          id: 'cmp-det',
          kind: 'cylinder',
          position: [Math.cos(thetaRad) * 3.85, cy + Math.sin(thetaRad) * 3.85, 0],
          rotation: [0, 0, thetaRad - Math.PI / 2],
          scale: [0.22, 0.72, 0.22],
          material: 'brushedAlu',
          layer: 'apparatus',
        },
        // Moving incident/scattered photon & recoiling electron
        cycle < 0.48
          ? {
              id: 'cmp-photon',
              kind: 'sphere',
              position: [-4.0 + pFrac * 4.0, cy, 0],
              scale: [0.13, 0.13, 0.13],
              material: 'glow:magnetic',
              layer: 'micro',
            }
          : {
              id: 'cmp-photon',
              kind: 'sphere',
              position: [pFrac * outLen * Math.cos(thetaRad), cy + pFrac * outLen * Math.sin(thetaRad), 0],
              scale: [0.13, 0.13, 0.13],
              material: 'glow:electric',
              layer: 'micro',
            },
        {
          id: 'cmp-electron',
          kind: 'sphere',
          position:
            cycle < 0.48
              ? [0, cy, 0]
              : [pFrac * exEnd, cy - pFrac * eRecoilLen * Math.sin(phiRad), 0],
          scale: [0.13, 0.13, 0.13],
          material: 'glow:electron',
          layer: 'micro',
        },
      ];

      const shiftCurve: Array<[number, number]> = [];
      for (let deg = 0; deg <= 180; deg += 4) {
        shiftCurve.push([deg, lambdaCPm * (1 - Math.cos((deg * Math.PI) / 180))]);
      }

      const vectors: Vector3D[] = [
        {
          id: 'cmp-pin',
          origin: [-2.4, cy + 0.32, 0],
          dir: [1, 0, 0],
          length: 1.5,
          accent: 'magnetic',
          label: '\\vec{p}_{\\gamma}',
          layer: 'kinematicVectors',
          formula: 'p_{\\gamma} = \\frac{h}{\\lambda}',
          magnitudeText: `E = ${eInKeV.toFixed(2).replace('.', ',')} keV`,
          description: 'Impuls des einfallenden Röntgenphotons vor dem Stoß.',
        },
        {
          id: 'cmp-pout',
          origin: [0, cy, 0],
          dir: [Math.cos(thetaRad), Math.sin(thetaRad), 0],
          length: 1.5 * (eOutKeV / Math.max(0.1, eInKeV)),
          accent: 'electric',
          label: "\\vec{p}'_{\\gamma}",
          layer: 'kinematicVectors',
          formula: "\\Delta\\lambda = \\frac{h}{m_{\\text{e}} c}(1 - \\cos\\theta)",
          magnitudeText: `λ' = ${lambdaOutPm.toFixed(2).replace('.', ',')} pm`,
          description: 'Impuls des gestreuten Photons: kleinerer Betrag, daher größere Wellenlänge λ\' > λ!',
        },
      ];
      if (thetaDeg > 2) {
        // Exact vector momentum conservation: |p_e| / |p_gamma| = sqrt(1 + (E'/E)^2 - 2 (E'/E) cos θ)!
        const pRatio = eOutKeV / Math.max(0.1, eInKeV);
        const peRel = Math.hypot(1 - pRatio * Math.cos(thetaRad), pRatio * Math.sin(thetaRad));
        vectors.push({
          id: 'cmp-pe',
          origin: [0, cy, 0],
          dir: [Math.cos(phiRad), -Math.sin(phiRad), 0],
          length: Math.max(0.24, Math.min(2.8, 1.5 * peRel)),
          accent: 'motion',
          label: '\\vec{p}_{\\text{e}}',
          layer: 'kinematicVectors',
          formula: '\\vec{p}_{\\gamma} = \\vec{p}\'_{\\gamma} + \\vec{p}_{\\text{e}}',
          magnitudeText: `E_kin = ${eKinElecKeV.toFixed(2).replace('.', ',')} keV`,
          description: 'Rückstoßimpuls des getroffenen Elektrons: schließt das Impulsdreieck exakt (p_γ = p\'_γ + p_e).',
        });
      }

      return {
        experimentId: 'q-compton',
        time: t,
        bodies,
        vectors,
        trails: [
          { id: 'cmp-in-w', points: inWavePts, accent: 'magnetic', layer: 'trajectory' },
          { id: 'cmp-out-w', points: outWavePts, accent: 'electric', layer: 'trajectory' },
          { id: 'cmp-ref-axis', points: [[0, cy, 0], [3.4, cy, 0]], accent: 'neutral', layer: 'measuring' },
          ...(thetaDeg > 2
            ? [{ id: 'cmp-e-path', points: [[0, cy, 0] as Vec3, [exEnd, eyEnd, 0] as Vec3], accent: 'electron' as const, layer: 'trajectory' as const }]
            : []),
        ],
        annotations: [
          { id: 'ann-cmp-g', position: [0, cy + 0.72, 0], title: 'Graphit-Streukörper (Stoßzentrum)', detail: 'Quasi-freie Elektronen stoßen elastisch mit Röntgenphotonen ($\\vec{p}_\\gamma = \\vec{p}\'_\\gamma + \\vec{p}_\\text{e}$).' },
          { id: 'ann-cmp-d', position: [Math.cos(thetaRad) * 3.85, cy + Math.sin(thetaRad) * 3.85 + 0.45, 0], title: `Detektor ($\\theta = ${thetaDeg}^\\circ$)`, detail: `Misst die vergrößerte Wellenlänge $\\lambda' = ${lambdaOutPm.toFixed(2).replace('.', ',')}\\,\\text{pm}$ ($\\Delta\\lambda = ${deltaLambdaPm.toFixed(2).replace('.', ',')}\\,\\text{pm}$).` },
        ],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [0.3, 3.0, 8.2], target: [0, cy, 0] },
          { id: 'collision', label: 'Stoßzentrum', position: [0.3, cy + 0.7, 3.0], target: [0, cy, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Einfallsrichtung', yAxis: '+y: Streuebene', zAxis: '+z: Goniometer-Achse' },
        view2D: {
          kind: 'rayOptics',
          title: '2D-Compton-Stoßgeometrie & Impulserhaltung (p_γ = p\'_γ + p_e)',
          variant: 'compton',
          compton: {
            thetaDeg,
            phiDeg,
            lambdaPm: lambdaInPm,
            lambdaPrimePm: lambdaOutPm,
            deltaLambdaPm,
            eRecKev: eKinElecKeV,
          },
        },
        plot: {
          title: 'Compton-Verschiebung Δλ(θ) = λ_C · (1 − cos θ)',
          xLabel: 'Streuwinkel θ [°]',
          yLabel: 'Δλ [pm]',
          xMin: 0,
          xMax: 180,
          yMin: 0,
          yMax: 5.4,
          cursorX: thetaDeg,
          series: [{ id: 'dl', label: 'Δλ(θ) [pm]', accent: 'electric', points: shiftCurve }],
        },
        readouts: [
          { label: 'Verschiebung $\\Delta\\lambda$', value: deltaLambdaPm.toFixed(2), unit: 'pm', accent: 'electric' },
          { label: "Gestreut $\\lambda'$", value: lambdaOutPm.toFixed(2), unit: 'pm', accent: 'magnetic' },
          { label: 'Rückstoß $E_{\\text{kin,e}}$', value: eKinElecKeV.toFixed(2), unit: 'keV', accent: 'motion' },
          { label: 'Elektronenwinkel $\\varphi$', value: phiDeg.toFixed(1), unit: '°', accent: 'electron' },
        ],
        causalStepIndex: thetaDeg > 45 ? 2 : 1,
        statusText: `Compton-Streuung ($\\theta = ${thetaDeg}^\\circ$): $\\Delta\\lambda = \\lambda_{\\text{C}}(1 - \\cos\\theta) = ${deltaLambdaPm.toFixed(2).replace('.', ',')}\\,\\text{pm}$ — direkter Nachweis des Photonenimpulses $p = h/\\lambda$!`,
        metrics: { lambdaInPm, lambdaOutPm, deltaLambdaPm, thetaDeg, eKinElecKeV },
      };
    },
  };
}
